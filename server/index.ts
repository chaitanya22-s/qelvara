import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { getConfig, getPublicConfigStatus, updatePluginCredentials, updateRuntimeConfig } from './config.js';
import {
  dbDeleteContact,
  dbDeleteConversation,
  dbDeleteKbArticle,
  dbDeleteTicket,
  dbSyncContact,
  dbSyncConversation,
  dbSyncKbArticle,
  dbSyncMessage,
  dbSyncTicket,
} from './db.js';
import { attachGeminiLiveProxy, runAssistantTurn, testGeminiConnection } from './gemini.js';
import { HelpdeskTicket, inferTicketMetadata, KbArticle, TicketCategory, TicketPriority, TicketStatus } from './helpdesk.js';
import {
  addAudit,
  broadcastPluginManifest,
  cancelDraft,
  composeDraft,
  confirmAndSendDraft,
  handleMcpJsonRpc,
  listPlugins,
  setMcpBroadcaster,
  testPluginConnection,
  togglePlugin,
  updateDraft,
} from './mcp/registry.js';
import { PluginId } from './mcp/types.js';
import { AssistantMode, Conversation, getNextTicketId, getState, initStore, persistState, sanitizeDraftForClient, StoredMessage } from './store.js';

const cfg = getConfig();
const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '2mb' }));

const server = http.createServer(app);
const chatWss = new WebSocketServer({ noServer: true });
const liveWss = new WebSocketServer({ noServer: true });

const clients = new Set<WebSocket>();
const activeControllers = new Map<string, AbortController>();

function broadcast(type: string, payload: unknown) {
  const frame = JSON.stringify({ type, payload, ts: Date.now() });
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(frame);
    }
  }
}

setMcpBroadcaster(broadcast);

function createSupportTicket(input: {
  title: string;
  description: string;
  category?: TicketCategory;
  priority?: TicketPriority;
  requester?: string;
}): HelpdeskTicket {
  const inferred = inferTicketMetadata(`${input.title} ${input.description}`);
  const category = input.category || inferred.category;
  const now = new Date().toISOString();
  const ticket: HelpdeskTicket = {
    id: getNextTicketId(),
    title: input.title.trim() || 'Support Request',
    description: input.description.trim() || input.title.trim(),
    category,
    topic: inferred.topic,
    priority: input.priority || inferred.priority,
    status: 'open',
    requester: input.requester?.trim() || 'Workspace User',
    assignee: category === 'HR' ? 'HR Desk' : 'IT Helpdesk',
    slaTarget: inferred.slaTarget,
    createdAt: now,
    updatedAt: now,
  };
  const s = getState();
  s.tickets.unshift(ticket);
  persistState();
  dbSyncTicket(ticket);
  broadcast('ticket:created', ticket);
  return ticket;
}

// --- REST API ---
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'qelvara',
    connectedClients: clients.size,
    status: getPublicConfigStatus(),
  });
});

app.get('/api/bootstrap', (_req, res) => {
  const s = getState();
  res.json({
    config: getPublicConfigStatus(),
    conversations: s.conversations,
    tickets: s.tickets,
    kb: s.kb,
    plugins: listPlugins(),
    drafts: s.drafts.map(sanitizeDraftForClient),
    contacts: s.contacts,
    auditLog: s.auditLog,
  });
});

app.get('/api/config', (_req, res) => {
  res.json(getPublicConfigStatus());
});

app.post('/api/config', (req, res) => {
  const schema = z.object({
    geminiApiKey: z.string().optional(),
    geminiModel: z.string().optional(),
    geminiLiveModel: z.string().optional(),
    persist: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  updateRuntimeConfig(parsed.data);
  const status = getPublicConfigStatus();
  broadcast('config:updated', status);
  res.json(status);
});

app.post('/api/config/test', async (_req, res) => {
  const result = await testGeminiConnection();
  res.status(result.ok ? 200 : 400).json(result);
});

// Conversations
app.post('/api/conversations', (req, res) => {
  const mode = (['chat', 'helpdesk', 'analysis', 'mcp'].includes(req.body?.mode) ? req.body.mode : 'chat') as AssistantMode;
  const now = new Date().toISOString();
  const conv: Conversation = {
    id: `conv-${crypto.randomBytes(4).toString('hex')}`,
    title: String(req.body?.title || 'New Conversation'),
    mode,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  const s = getState();
  s.conversations.unshift(conv);
  persistState();
  dbSyncConversation(conv);
  broadcast('conversation:created', conv);
  res.status(201).json(conv);
});

app.delete('/api/conversations/:id', (req, res) => {
  const s = getState();
  s.conversations = s.conversations.filter((c) => c.id !== req.params.id);
  persistState();
  dbDeleteConversation(req.params.id);
  broadcast('conversation:deleted', { id: req.params.id });
  res.json({ ok: true });
});

// Helpdesk tickets
app.get('/api/tickets', (_req, res) => {
  res.json(getState().tickets);
});

app.post('/api/tickets', (req, res) => {
  const schema = z.object({
    title: z.string().min(2).max(160),
    description: z.string().min(2).max(2000),
    category: z.enum(['HR', 'IT']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    requester: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  const ticket = createSupportTicket(parsed.data);
  res.status(201).json(ticket);
});

app.patch('/api/tickets/:id', (req, res) => {
  const schema = z.object({
    title: z.string().min(2).max(160).optional(),
    description: z.string().min(2).max(2000).optional(),
    category: z.enum(['HR', 'IT']).optional(),
    status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    assignee: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  const s = getState();
  const ticket = s.tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (parsed.data.title) ticket.title = parsed.data.title.trim();
  if (parsed.data.description) ticket.description = parsed.data.description.trim();
  if (parsed.data.category) ticket.category = parsed.data.category as TicketCategory;
  if (parsed.data.status) ticket.status = parsed.data.status as TicketStatus;
  if (parsed.data.priority) ticket.priority = parsed.data.priority as TicketPriority;
  if (parsed.data.assignee) ticket.assignee = parsed.data.assignee.trim();
  ticket.updatedAt = new Date().toISOString();
  persistState();
  dbSyncTicket(ticket);
  broadcast('ticket:updated', ticket);
  res.json(ticket);
});

app.delete('/api/tickets/:id', (req, res) => {
  const s = getState();
  const before = s.tickets.length;
  s.tickets = s.tickets.filter((t) => t.id !== req.params.id);
  if (s.tickets.length === before) return res.status(404).json({ error: 'Ticket not found' });
  persistState();
  dbDeleteTicket(req.params.id);
  broadcast('ticket:deleted', { id: req.params.id });
  res.json({ ok: true });
});

// Editable Knowledge Base
app.get('/api/helpdesk/kb', (_req, res) => {
  res.json(getState().kb);
});

app.post('/api/helpdesk/kb', (req, res) => {
  const schema = z.object({
    category: z.enum(['HR', 'IT']),
    topic: z.enum(['Leave', 'Salary', 'WiFi', 'Password', 'VPN', 'Hardware', 'Benefits', 'Other']),
    title: z.string().min(3).max(160),
    summary: z.string().min(5).max(800),
    steps: z.array(z.string().min(1)).default([]),
    keywords: z.array(z.string().min(1)).default([]),
    slaNote: z.string().default('Responds within 1 business day.'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  const article: KbArticle = { id: `kb-${crypto.randomBytes(3).toString('hex')}`, ...parsed.data };
  const s = getState();
  s.kb.unshift(article);
  persistState();
  dbSyncKbArticle(article);
  broadcast('kb:updated', s.kb);
  res.status(201).json(article);
});

app.delete('/api/helpdesk/kb/:id', (req, res) => {
  const s = getState();
  const before = s.kb.length;
  s.kb = s.kb.filter((a) => a.id !== req.params.id);
  if (s.kb.length === before) return res.status(404).json({ error: 'Article not found' });
  persistState();
  dbDeleteKbArticle(req.params.id);
  broadcast('kb:updated', s.kb);
  res.json({ ok: true });
});

// MCP Plugins, Credentials, Testing, Drafts & Contacts
app.get('/api/mcp/plugins', (_req, res) => {
  res.json(listPlugins());
});

app.patch('/api/mcp/plugins/:id', (req, res) => {
  const id = req.params.id as PluginId;
  const enabled = Boolean(req.body?.enabled);
  try {
    const manifest = togglePlugin(id, enabled);
    res.json(manifest);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/mcp/plugins/:id/config', (req, res) => {
  const id = req.params.id as PluginId;
  if (!['gmail', 'whatsapp', 'instagram'].includes(id)) {
    return res.status(400).json({ error: `Unknown plugin: ${id}` });
  }
  const persist = Boolean(req.body?.persist);
  const creds: Record<string, string | undefined> = {
    gmailUser: req.body?.gmailUser,
    gmailAppPassword: req.body?.gmailAppPassword,
    gmailAccessToken: req.body?.gmailAccessToken,
    gmailFromEmail: req.body?.gmailFromEmail,
    whatsappAccessToken: req.body?.whatsappAccessToken,
    whatsappPhoneNumberId: req.body?.whatsappPhoneNumberId,
    instagramAccessToken: req.body?.instagramAccessToken,
    instagramIgUserId: req.body?.instagramIgUserId,
  };
  updatePluginCredentials(id, creds, persist);
  broadcastPluginManifest(id);
  const status = getPublicConfigStatus();
  broadcast('config:updated', status);
  addAudit({
    pluginId: id,
    method: 'plugin/config',
    status: 'ok',
    summary: `Updated ${id} connector credentials (mode: ${status.connectors[id]}${persist ? ', saved to .env' : ', in-memory'}).`,
  });
  res.json({ status, plugin: listPlugins().find((p) => p.id === id) });
});

app.post('/api/mcp/plugins/:id/test', async (req, res) => {
  const id = req.params.id as PluginId;
  if (!['gmail', 'whatsapp', 'instagram'].includes(id)) {
    return res.status(400).json({ error: `Unknown plugin: ${id}` });
  }
  const result = await testPluginConnection(id);
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/mcp/rpc', async (req, res) => {
  const rpcRes = await handleMcpJsonRpc(req.body || {});
  res.json(rpcRes);
});

app.get('/api/mcp/drafts', (_req, res) => {
  res.json(getState().drafts.map(sanitizeDraftForClient));
});

app.post('/api/mcp/drafts', (req, res) => {
  const schema = z.object({
    pluginId: z.enum(['gmail', 'whatsapp', 'instagram']),
    recipientName: z.string().min(1),
    recipientTarget: z.string().optional(),
    subject: z.string().optional(),
    body: z.string().min(1),
    conversationId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  try {
    const draft = composeDraft(parsed.data);
    res.status(201).json(sanitizeDraftForClient(draft));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.patch('/api/mcp/drafts/:id', (req, res) => {
  const schema = z.object({
    recipientName: z.string().optional(),
    recipientTarget: z.string().optional(),
    subject: z.string().optional(),
    body: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  try {
    const draft = updateDraft(req.params.id, parsed.data);
    res.json(sanitizeDraftForClient(draft));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/mcp/drafts/:id/confirm', async (req, res) => {
  if (req.body?.confirmed !== true) {
    addAudit({
      pluginId: 'registry',
      method: 'draft/confirm',
      status: 'blocked',
      summary: `Blocked send for draft ${req.params.id}: missing explicit confirmed=true flag.`,
    });
    return res.status(409).json({ error: 'Explicit user confirmation (confirmed: true) is required.' });
  }
  try {
    const result = await confirmAndSendDraft(req.params.id, { userConfirmedViaUi: true });
    res.json({ draft: sanitizeDraftForClient(result.draft), note: result.note });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/mcp/drafts/:id/cancel', (req, res) => {
  try {
    const draft = cancelDraft(req.params.id);
    res.json(sanitizeDraftForClient(draft));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/mcp/audit', (_req, res) => {
  res.json(getState().auditLog);
});

app.get('/api/contacts', (_req, res) => {
  res.json(getState().contacts);
});

app.post('/api/contacts', (req, res) => {
  const schema = z.object({
    name: z.string().min(1),
    role: z.string().default('Contact'),
    department: z.string().default(''),
    email: z.string().email().or(z.literal('')).default(''),
    phone: z.string().default(''),
    instagram: z.string().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  if (!parsed.data.email && !parsed.data.phone && !parsed.data.instagram) {
    return res.status(400).json({ error: 'Provide at least one channel (email, phone, or Instagram handle).' });
  }
  const ig = parsed.data.instagram.trim();
  const contact = {
    id: `c-${crypto.randomBytes(3).toString('hex')}`,
    ...parsed.data,
    instagram: ig ? (ig.startsWith('@') || /^\d{8,}$/.test(ig) ? ig : `@${ig}`) : '',
  };
  const s = getState();
  s.contacts.push(contact);
  persistState();
  dbSyncContact(contact);
  broadcast('contacts:updated', s.contacts);
  res.status(201).json(contact);
});

app.delete('/api/contacts/:id', (req, res) => {
  const s = getState();
  const before = s.contacts.length;
  s.contacts = s.contacts.filter((c) => c.id !== req.params.id);
  if (s.contacts.length === before) return res.status(404).json({ error: 'Contact not found' });
  persistState();
  dbDeleteContact(req.params.id);
  broadcast('contacts:updated', s.contacts);
  res.json({ ok: true });
});

// Serve compiled SPA
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      return res.status(404).end();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// --- WebSocket Routing ---
server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  if (url.pathname === '/ws') {
    chatWss.handleUpgrade(request, socket, head, (ws) => chatWss.emit('connection', ws, request));
  } else if (url.pathname === '/ws/live') {
    liveWss.handleUpgrade(request, socket, head, (ws) => liveWss.emit('connection', ws, request));
  } else {
    socket.destroy();
  }
});

chatWss.on('connection', (ws) => {
  clients.add(ws);
  ws.send(JSON.stringify({ type: 'ws:connected', payload: { status: getPublicConfigStatus() } }));

  ws.on('message', async (raw) => {
    let msg: {
      type?: string;
      conversationId?: string;
      prompt?: string;
      mode?: AssistantMode;
      viaVoice?: boolean;
      streamId?: string;
    };
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
      return;
    }

    if (msg.type === 'chat:stop' && msg.streamId) {
      activeControllers.get(msg.streamId)?.abort();
      activeControllers.delete(msg.streamId);
      return;
    }

    if (msg.type === 'chat:send' && typeof msg.prompt === 'string' && msg.prompt.trim()) {
      const s = getState();
      const mode: AssistantMode = ['chat', 'helpdesk', 'analysis', 'mcp'].includes(msg.mode || '')
        ? (msg.mode as AssistantMode)
        : 'chat';

      let conv = s.conversations.find((c) => c.id === msg.conversationId);
      if (!conv) {
        const now = new Date().toISOString();
        conv = {
          id: msg.conversationId || `conv-${crypto.randomBytes(4).toString('hex')}`,
          title: msg.prompt.trim().slice(0, 44),
          mode,
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
        s.conversations.unshift(conv);
        broadcast('conversation:created', conv);
      } else if (conv.messages.length === 0 || conv.title === 'New Conversation') {
        conv.title = msg.prompt.trim().slice(0, 44);
      }

      const userMsg: StoredMessage = {
        id: `msg-${crypto.randomBytes(4).toString('hex')}`,
        role: 'user',
        content: msg.prompt.trim(),
        mode,
        timestamp: new Date().toISOString(),
        viaVoice: Boolean(msg.viaVoice),
      };
      conv.messages.push(userMsg);
      conv.updatedAt = userMsg.timestamp;
      conv.mode = mode;
      persistState();
      dbSyncConversation(conv);
      dbSyncMessage(conv.id, userMsg);

      const assistantMsgId = `msg-${crypto.randomBytes(4).toString('hex')}`;
      const streamId = msg.streamId || assistantMsgId;
      const controller = new AbortController();
      activeControllers.set(streamId, controller);

      ws.send(
        JSON.stringify({
          type: 'chat:start',
          payload: {
            conversationId: conv.id,
            conversationTitle: conv.title,
            userMessage: userMsg,
            assistantMessageId: assistantMsgId,
            streamId,
            mode,
          },
        })
      );

      const collectedDraftIds: string[] = [];
      const collectedTicketIds: string[] = [];
      const collectedToolEvents: { name: string; status: string; summary: string }[] = [];
      let collectedAnalysis: StoredMessage['analysis'];

      try {
        const result = await runAssistantTurn(
          userMsg.content,
          mode,
          conv.messages.slice(0, -1),
          {
            signal: controller.signal,
            onDelta: (chunk) => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'chat:delta',
                    payload: { conversationId: conv!.id, messageId: assistantMsgId, delta: chunk },
                  })
                );
              }
            },
            onToolEvent: (evt) => {
              collectedToolEvents.push(evt);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'chat:tool_event',
                    payload: { conversationId: conv!.id, messageId: assistantMsgId, event: evt },
                  })
                );
              }
            },
            onTicket: (ticket) => {
              collectedTicketIds.push(ticket.id);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'chat:ticket',
                    payload: { conversationId: conv!.id, messageId: assistantMsgId, ticket },
                  })
                );
              }
            },
            onDraft: (draft) => {
              collectedDraftIds.push(draft.id);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'chat:draft',
                    payload: { conversationId: conv!.id, messageId: assistantMsgId, draft },
                  })
                );
              }
            },
            onAnalysis: (analysis) => {
              collectedAnalysis = analysis;
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'chat:analysis',
                    payload: { conversationId: conv!.id, messageId: assistantMsgId, analysis },
                  })
                );
              }
            },
            createTicket: (args) => createSupportTicket(args),
            createDraft: (args) => sanitizeDraftForClient(composeDraft({ ...args, conversationId: conv!.id })),
          }
        );

        const assistantMsg: StoredMessage = {
          id: assistantMsgId,
          role: 'assistant',
          content: result.text,
          mode,
          timestamp: new Date().toISOString(),
          provider: result.provider,
          model: result.model,
          error: result.error,
          errorCode: result.errorCode,
          analysis: collectedAnalysis,
          draftIds: collectedDraftIds.length ? collectedDraftIds : undefined,
          ticketIds: collectedTicketIds.length ? collectedTicketIds : undefined,
          toolEvents: collectedToolEvents.length ? collectedToolEvents : undefined,
          viaVoice: Boolean(msg.viaVoice),
        };
        conv.messages.push(assistantMsg);
        conv.updatedAt = assistantMsg.timestamp;
        persistState();
        dbSyncConversation(conv);
        dbSyncMessage(conv.id, assistantMsg);

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'chat:done',
              payload: { conversationId: conv.id, message: assistantMsg, aborted: controller.signal.aborted },
            })
          );
        }
      } catch (err) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'chat:error',
              payload: {
                conversationId: conv.id,
                messageId: assistantMsgId,
                error: err instanceof Error ? err.message : String(err),
              },
            })
          );
        }
      } finally {
        activeControllers.delete(streamId);
      }
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
  });
});

liveWss.on('connection', (ws) => {
  attachGeminiLiveProxy(ws, {
    createTicket: createSupportTicket,
    createDraft: (args) => sanitizeDraftForClient(composeDraft(args)),
  });
});

(async () => {
  const dbMode = await initStore();
  server.listen(cfg.port, '0.0.0.0', () => {
    console.log(`\n✦ QELVARA Server listening on http://0.0.0.0:${cfg.port}`);
    console.log(`  Database:       ${dbMode.toUpperCase()}`);
    console.log(`  WebSocket Chat: ws://localhost:${cfg.port}/ws`);
    console.log(`  WebSocket Live: ws://localhost:${cfg.port}/ws/live`);
    console.log(`  MCP JSON-RPC:   http://localhost:${cfg.port}/api/mcp/rpc`);
    console.log(`  Gemini Mode:    ${cfg.geminiApiKey ? `LIVE (${cfg.geminiModel})` : 'KEY NOT SET (open Settings to connect)'}\n`);
  });
})();
