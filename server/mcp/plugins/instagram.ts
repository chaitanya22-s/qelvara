import crypto from 'node:crypto';
import { getConfig, isInstagramLive } from '../../config.js';
import { Contact, McpPluginAdapter, MessageDraft } from '../types.js';

export const instagramPlugin: McpPluginAdapter = {
  id: 'instagram',
  name: 'Instagram',
  tagline: 'Real DMs via Meta Graph API (IGSID) or direct Instagram profile handoff',
  version: '2.0.0',
  accent: '#E1306C',
  capabilities: ['drafts.compose', 'direct_messages.send_confirmed', 'graph_api.send', 'instagram.handoff'],
  envKeys: ['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_IG_USER_ID'],
  tools: [
    {
      name: 'instagram_compose_draft',
      pluginId: 'instagram',
      description:
        'Compose an Instagram Direct Message draft for a @username or numeric IGSID. Always awaits explicit user confirmation before sending.',
      inputSchema: {
        type: 'object',
        properties: {
          recipientName: { type: 'string', description: 'Person name' },
          recipientHandle: { type: 'string', description: 'Instagram @username (for handoff) or numeric IGSID (for Graph API send)' },
          body: { type: 'string', description: 'Instagram DM text' },
        },
        required: ['recipientName', 'body'],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        requiresConfirmation: true,
      },
    },
    {
      name: 'instagram_send_confirmed_draft',
      pluginId: 'instagram',
      description:
        'Send a confirmed Instagram DM draft via Graph API. REQUIRES draftId and user-approved confirmToken.',
      inputSchema: {
        type: 'object',
        properties: {
          draftId: { type: 'string', description: 'Draft ID returned by instagram_compose_draft' },
          confirmToken: { type: 'string', description: 'Confirmation token unlocked only by user action' },
        },
        required: ['draftId', 'confirmToken'],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        requiresConfirmation: true,
      },
    },
  ],
  isLiveConfigured: isInstagramLive,
  resolveTarget: (contact: Contact | null, rawTarget?: string) => {
    const clean = (rawTarget || '').trim();
    if (clean) {
      if (/^\d{8,}$/.test(clean)) return clean;
      return clean.startsWith('@') ? clean : `@${clean.replace(/\s+/g, '')}`;
    }
    if (contact?.instagram) {
      return contact.instagram.startsWith('@') || /^\d{8,}$/.test(contact.instagram)
        ? contact.instagram
        : `@${contact.instagram}`;
    }
    return '';
  },
  buildHandoffUrl: (draft) => {
    const handle = (draft.recipientTarget || '').trim().replace(/^@/, '');
    if (handle && !/^\d{8,}$/.test(handle)) {
      return `https://www.instagram.com/${encodeURIComponent(handle)}/`;
    }
    return 'https://www.instagram.com/direct/inbox/';
  },
  deliver: async (draft: MessageDraft) => {
    const target = draft.recipientTarget.trim();
    if (!target) {
      throw new Error('Please edit the draft and enter an Instagram @username or numeric recipient ID (IGSID).');
    }

    const cfg = getConfig();
    if (cfg.instagramAccessToken && cfg.instagramIgUserId) {
      if (!/^\d{8,}$/.test(target)) {
        throw new Error(
          `Meta Graph API requires a numeric Instagram-Scoped ID (IGSID), not "${target}". Update the target to an IGSID, or use Copy & Open Instagram to message @${target.replace(/^@/, '')}.`
        );
      }
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.instagramIgUserId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.instagramAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            recipient: { id: target },
            message: { text: draft.body },
          }),
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Instagram Graph API error (${res.status}): ${errText.slice(0, 260)}`);
      }
      const data = (await res.json()) as { message_id?: string };
      return {
        externalId: data.message_id || `ig-${crypto.randomUUID().slice(0, 8)}`,
        mode: 'live',
        note: 'DM sent live via Instagram Messaging API.',
      };
    }

    const handoffUrl = instagramPlugin.buildHandoffUrl(draft);
    return {
      mode: 'handoff',
      handoffUrl,
      note: 'Instagram Graph API credentials are not configured, so no DM was sent by the server. Click "Copy & Open Instagram" to paste and send in real Instagram.',
    };
  },
  testConnection: async () => {
    const cfg = getConfig();
    if (!cfg.instagramAccessToken || !cfg.instagramIgUserId) {
      return { ok: false, detail: 'Missing INSTAGRAM_ACCESS_TOKEN or INSTAGRAM_IG_USER_ID.' };
    }
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.instagramIgUserId)}?fields=username,name`,
      { headers: { Authorization: `Bearer ${cfg.instagramAccessToken}` } }
    );
    if (!res.ok) {
      const err = await res.text();
      return { ok: false, detail: `Instagram Graph API check failed (${res.status}): ${err.slice(0, 180)}` };
    }
    const info = (await res.json()) as { username?: string; name?: string };
    return {
      ok: true,
      detail: `Connected to Instagram Graph API as @${info.username || info.name || cfg.instagramIgUserId}.`,
    };
  },
};
