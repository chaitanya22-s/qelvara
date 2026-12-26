import crypto from 'node:crypto';
import { dbSyncAudit, dbSyncDraft, dbSyncPluginEnabled } from '../db.js';
import { getState, persistState, sanitizeDraftForClient } from '../store.js';
import { matchContact } from './contacts.js';
import { gmailPlugin } from './plugins/gmail.js';
import { whatsappPlugin } from './plugins/whatsapp.js';
import { instagramPlugin } from './plugins/instagram.js';
import {
  McpAuditEntry,
  McpPluginAdapter,
  McpPluginManifest,
  McpToolSchema,
  MessageDraft,
  PluginId,
} from './types.js';

const ADAPTERS: Record<PluginId, McpPluginAdapter> = {
  gmail: gmailPlugin,
  whatsapp: whatsappPlugin,
  instagram: instagramPlugin,
};

type EventEmitterFn = (type: string, payload: unknown) => void;
let broadcast: EventEmitterFn = () => {};

export function setMcpBroadcaster(fn: EventEmitterFn) {
  broadcast = fn;
}

export function addAudit(entry: Omit<McpAuditEntry, 'id' | 'timestamp'>): McpAuditEntry {
  const record: McpAuditEntry = {
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const s = getState();
  s.auditLog.unshift(record);
  if (s.auditLog.length > 200) s.auditLog.length = 200;
  persistState();
  dbSyncAudit(record);
  broadcast('mcp:audit', record);
  return record;
}

export function listPlugins(): McpPluginManifest[] {
  const s = getState();
  return (Object.values(ADAPTERS) as McpPluginAdapter[]).map((adapter) => ({
    id: adapter.id,
    name: adapter.name,
    tagline: adapter.tagline,
    version: adapter.version,
    protocol: 'MCP 2025-03-26',
    enabled: s.enabledPlugins[adapter.id],
    mode: adapter.isLiveConfigured() ? 'live' : 'handoff',
    accent: adapter.accent,
    capabilities: adapter.capabilities,
    tools: adapter.tools,
    envKeys: adapter.envKeys,
  }));
}

export function broadcastPluginManifest(pluginId: PluginId) {
  const manifest = listPlugins().find((p) => p.id === pluginId);
  if (manifest) broadcast('mcp:plugin_toggled', manifest);
}

export function listTools(onlyEnabled = true): McpToolSchema[] {
  const s = getState();
  const out: McpToolSchema[] = [];
  for (const adapter of Object.values(ADAPTERS)) {
    if (!onlyEnabled || s.enabledPlugins[adapter.id]) {
      out.push(...adapter.tools);
    }
  }
  return out;
}

export function togglePlugin(pluginId: PluginId, enabled: boolean): McpPluginManifest {
  const s = getState();
  if (!(pluginId in ADAPTERS)) {
    throw new Error(`Unknown MCP plugin: ${pluginId}`);
  }
  s.enabledPlugins[pluginId] = enabled;
  persistState();
  dbSyncPluginEnabled(pluginId, enabled);
  addAudit({
    pluginId,
    method: 'plugin/toggle',
    status: 'ok',
    summary: `${ADAPTERS[pluginId].name} plugin ${enabled ? 'enabled' : 'disabled'}.`,
  });
  const manifest = listPlugins().find((p) => p.id === pluginId)!;
  broadcast('mcp:plugin_toggled', manifest);
  return manifest;
}

export async function testPluginConnection(pluginId: PluginId): Promise<{ ok: boolean; detail: string }> {
  const adapter = ADAPTERS[pluginId];
  if (!adapter) throw new Error(`Unknown MCP plugin: ${pluginId}`);
  try {
    const result = await adapter.testConnection();
    addAudit({
      pluginId,
      method: 'plugin/test',
      status: result.ok ? 'ok' : 'error',
      summary: result.detail,
    });
    return result;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    addAudit({
      pluginId,
      method: 'plugin/test',
      status: 'error',
      summary: `Connection test failed: ${detail}`,
    });
    return { ok: false, detail };
  }
}

export interface ComposeDraftInput {
  pluginId: PluginId;
  recipientName: string;
  recipientTarget?: string;
  subject?: string;
  body: string;
  conversationId?: string;
}

export function composeDraft(input: ComposeDraftInput): MessageDraft {
  const s = getState();
  const adapter = ADAPTERS[input.pluginId];
  if (!adapter) throw new Error(`Unsupported plugin: ${input.pluginId}`);

  if (!s.enabledPlugins[input.pluginId]) {
    addAudit({
      pluginId: input.pluginId,
      method: 'tools/call',
      toolName: `${input.pluginId}_compose_draft`,
      status: 'blocked',
      summary: `Blocked draft compose because ${adapter.name} plugin is disabled.`,
    });
    throw new Error(`${adapter.name} MCP plugin is currently disabled. Enable it in the MCP Hub first.`);
  }

  const contact =
    matchContact(s.contacts, input.recipientTarget || '') ||
    matchContact(s.contacts, input.recipientName);
  const resolvedName = contact?.name || input.recipientName.trim() || 'Recipient';
  const resolvedTarget = adapter.resolveTarget(contact, input.recipientTarget);
  const subject = input.pluginId === 'gmail' ? (input.subject?.trim() || 'Message') : undefined;
  const body = input.body.trim();

  const now = new Date().toISOString();
  const draft: MessageDraft = {
    id: `dft-${crypto.randomBytes(4).toString('hex')}`,
    pluginId: input.pluginId,
    recipientName: resolvedName,
    recipientTarget: resolvedTarget,
    subject,
    body,
    status: 'pending_confirmation',
    confirmToken: crypto.randomBytes(16).toString('hex'),
    deliveryMode: adapter.isLiveConfigured() ? 'live' : 'handoff',
    handoffUrl: adapter.buildHandoffUrl({ recipientTarget: resolvedTarget, subject, body }),
    createdAt: now,
    updatedAt: now,
    conversationId: input.conversationId,
  };

  s.drafts.unshift(draft);
  persistState();
  dbSyncDraft(draft);

  addAudit({
    pluginId: input.pluginId,
    method: 'tools/call',
    toolName: `${input.pluginId}_compose_draft`,
    status: 'awaiting_confirmation',
    summary: `Draft ${draft.id} prepared for ${draft.recipientName}${draft.recipientTarget ? ` (${draft.recipientTarget})` : ' (target needed)'} — awaiting user confirmation.`,
    metadata: { draftId: draft.id, plugin: input.pluginId, deliveryMode: draft.deliveryMode },
  });

  broadcast('draft:created', sanitizeDraftForClient(draft));
  return draft;
}

export function updateDraft(
  draftId: string,
  updates: { recipientName?: string; recipientTarget?: string; subject?: string; body?: string }
): MessageDraft {
  const s = getState();
  const draft = s.drafts.find((d) => d.id === draftId);
  if (!draft) throw new Error(`Draft not found: ${draftId}`);
  if (draft.status !== 'pending_confirmation' && draft.status !== 'failed') {
    throw new Error(`Draft ${draftId} can no longer be edited (status: ${draft.status}).`);
  }
  const adapter = ADAPTERS[draft.pluginId];
  if (typeof updates.recipientName === 'string' && updates.recipientName.trim()) {
    draft.recipientName = updates.recipientName.trim();
  }
  if (typeof updates.recipientTarget === 'string') {
    draft.recipientTarget = updates.recipientTarget.trim();
  }
  if (draft.pluginId === 'gmail' && typeof updates.subject === 'string') {
    draft.subject = updates.subject.trim();
  }
  if (typeof updates.body === 'string' && updates.body.trim()) {
    draft.body = updates.body.trim();
  }
  draft.status = 'pending_confirmation';
  draft.errorMessage = undefined;
  draft.deliveryMode = adapter.isLiveConfigured() ? 'live' : 'handoff';
  draft.handoffUrl = adapter.buildHandoffUrl(draft);
  draft.updatedAt = new Date().toISOString();
  persistState();
  dbSyncDraft(draft);
  broadcast('draft:updated', sanitizeDraftForClient(draft));
  return draft;
}

export function cancelDraft(draftId: string): MessageDraft {
  const s = getState();
  const draft = s.drafts.find((d) => d.id === draftId);
  if (!draft) throw new Error(`Draft not found: ${draftId}`);
  if (draft.status !== 'pending_confirmation' && draft.status !== 'failed') {
    throw new Error(`Draft ${draftId} is already ${draft.status}.`);
  }
  draft.status = 'cancelled';
  draft.updatedAt = new Date().toISOString();
  persistState();
  dbSyncDraft(draft);

  addAudit({
    pluginId: draft.pluginId,
    method: 'draft/cancel',
    status: 'ok',
    summary: `User cancelled draft ${draft.id} to ${draft.recipientName}. Message was NOT sent.`,
    metadata: { draftId: draft.id },
  });

  broadcast('draft:cancelled', sanitizeDraftForClient(draft));
  return draft;
}

export async function confirmAndSendDraft(
  draftId: string,
  options: { userConfirmedViaUi?: boolean; confirmToken?: string }
): Promise<{ draft: MessageDraft; note: string }> {
  const s = getState();
  const draft = s.drafts.find((d) => d.id === draftId);
  if (!draft) throw new Error(`Draft not found: ${draftId}`);

  if (draft.status !== 'pending_confirmation' && draft.status !== 'failed') {
    throw new Error(`Draft ${draftId} cannot be sent (status: ${draft.status}).`);
  }

  const tokenOk = Boolean(options.confirmToken && options.confirmToken === draft.confirmToken);
  if (!options.userConfirmedViaUi && !tokenOk) {
    addAudit({
      pluginId: draft.pluginId,
      method: 'tools/call',
      toolName: `${draft.pluginId}_send_confirmed_draft`,
      status: 'blocked',
      summary: `SAFETY GATE: Blocked unconfirmed send attempt for draft ${draft.id}. Explicit user confirmation required.`,
      metadata: { draftId: draft.id },
    });
    throw new Error('Human-in-the-loop gate: explicit user confirmation is required before sending.');
  }

  const adapter = ADAPTERS[draft.pluginId];
  if (!s.enabledPlugins[draft.pluginId]) {
    throw new Error(`${adapter.name} plugin is disabled.`);
  }

  try {
    const result = await adapter.deliver(draft);
    draft.deliveryMode = result.mode;
    draft.handoffUrl = result.handoffUrl || draft.handoffUrl;
    draft.errorMessage = undefined;
    draft.updatedAt = new Date().toISOString();

    if (result.mode === 'live') {
      draft.status = 'sent';
      draft.externalMessageId = result.externalId;
      draft.sentAt = draft.updatedAt;
      persistState();
      dbSyncDraft(draft);

      addAudit({
        pluginId: draft.pluginId,
        method: 'tools/call',
        toolName: `${draft.pluginId}_send_confirmed_draft`,
        status: 'ok',
        summary: `Sent LIVE to ${draft.recipientName} (${draft.recipientTarget}) [${result.externalId}].`,
        metadata: { draftId: draft.id, externalId: result.externalId, mode: 'live' },
      });

      broadcast('draft:sent', sanitizeDraftForClient(draft));
    } else {
      draft.status = 'handed_off';
      persistState();
      dbSyncDraft(draft);

      addAudit({
        pluginId: draft.pluginId,
        method: 'tools/call',
        toolName: `${draft.pluginId}_send_confirmed_draft`,
        status: 'handoff',
        summary: `No live API credentials configured — prepared direct ${adapter.name} handoff link for ${draft.recipientName} (${draft.recipientTarget}).`,
        metadata: { draftId: draft.id, mode: 'handoff' },
      });

      broadcast('draft:updated', sanitizeDraftForClient(draft));
    }

    return { draft, note: result.note };
  } catch (err) {
    draft.status = 'failed';
    draft.errorMessage = err instanceof Error ? err.message : String(err);
    draft.updatedAt = new Date().toISOString();
    persistState();
    dbSyncDraft(draft);

    addAudit({
      pluginId: draft.pluginId,
      method: 'tools/call',
      toolName: `${draft.pluginId}_send_confirmed_draft`,
      status: 'error',
      summary: `Failed sending draft ${draft.id}: ${draft.errorMessage}`,
      metadata: { draftId: draft.id },
    });

    broadcast('draft:updated', sanitizeDraftForClient(draft));
    throw err;
  }
}

export async function handleMcpJsonRpc(body: {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}) {
  const id = body.id ?? null;
  const method = body.method || '';
  const params = body.params || {};

  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          serverInfo: { name: 'qelvara-mcp-host', version: '2.0.0' },
          capabilities: { tools: { listChanged: true }, resources: { listChanged: false } },
        },
      };
    }

    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: listTools(true) } };
    }

    if (method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            { uri: 'qelvara://contacts', name: 'Contacts Directory', mimeType: 'application/json' },
            { uri: 'qelvara://drafts', name: 'Pending & Dispatched Drafts', mimeType: 'application/json' },
          ],
        },
      };
    }

    if (method === 'tools/call') {
      const toolName = String(params.name || '');
      const args = (params.arguments as Record<string, unknown>) || {};

      if (toolName === 'gmail_compose_draft') {
        const draft = composeDraft({
          pluginId: 'gmail',
          recipientName: String(args.recipientName || ''),
          recipientTarget: args.recipientEmail ? String(args.recipientEmail) : undefined,
          subject: String(args.subject || 'Message'),
          body: String(args.body || ''),
        });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ status: 'awaiting_confirmation', draft: sanitizeDraftForClient(draft) }, null, 2) }],
          },
        };
      }

      if (toolName === 'whatsapp_compose_draft') {
        const draft = composeDraft({
          pluginId: 'whatsapp',
          recipientName: String(args.recipientName || ''),
          recipientTarget: args.recipientPhone ? String(args.recipientPhone) : undefined,
          body: String(args.body || ''),
        });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ status: 'awaiting_confirmation', draft: sanitizeDraftForClient(draft) }, null, 2) }],
          },
        };
      }

      if (toolName === 'instagram_compose_draft') {
        const draft = composeDraft({
          pluginId: 'instagram',
          recipientName: String(args.recipientName || ''),
          recipientTarget: args.recipientHandle ? String(args.recipientHandle) : undefined,
          body: String(args.body || ''),
        });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ status: 'awaiting_confirmation', draft: sanitizeDraftForClient(draft) }, null, 2) }],
          },
        };
      }

      if (/_send_confirmed_draft$/.test(toolName)) {
        const draftId = String(args.draftId || '');
        const confirmToken = args.confirmToken ? String(args.confirmToken) : undefined;
        const { draft, note } = await confirmAndSendDraft(draftId, { confirmToken });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ status: draft.status, mode: draft.deliveryMode, note, draft: sanitizeDraftForClient(draft) }, null, 2) }],
          },
        };
      }

      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown MCP tool: ${toolName}` } };
    }

    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
  } catch (err) {
    return { jsonrpc: '2.0', id, error: { code: -32000, message: err instanceof Error ? err.message : String(err) } };
  }
}
