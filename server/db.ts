import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getConfig, isSupabaseConfigured } from './config.js';
import { DEFAULT_HELPDESK_KB, HelpdeskTicket, KbArticle } from './helpdesk.js';
import { Contact, McpAuditEntry, MessageDraft, PluginId } from './mcp/types.js';
import { AppState, Conversation, StoredMessage } from './store.js';

let client: SupabaseClient | null = null;

export function getDb(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    const cfg = getConfig();
    client = createClient(cfg.supabaseUrl, cfg.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

function logDbError(op: string, err: unknown) {
  console.error(`[Supabase] ${op} failed:`, err instanceof Error ? err.message : err);
}

export async function hydrateFromSupabase(): Promise<AppState | null> {
  const db = getDb();
  if (!db) return null;

  const [convRes, msgRes, tktRes, kbRes, dftRes, cntRes, plgRes, audRes, ctrRes] = await Promise.all([
    db.from('qelvara_conversations').select('*').order('updated_at', { ascending: false }),
    db.from('qelvara_messages').select('*').order('timestamp', { ascending: true }),
    db.from('qelvara_tickets').select('*').order('created_at', { ascending: false }),
    db.from('qelvara_kb_articles').select('*'),
    db.from('qelvara_drafts').select('*').order('created_at', { ascending: false }),
    db.from('qelvara_contacts').select('*'),
    db.from('qelvara_plugin_settings').select('*'),
    db.from('qelvara_audit_log').select('*').order('timestamp', { ascending: false }).limit(200),
    db.from('qelvara_counters').select('*').eq('name', 'ticket').maybeSingle(),
  ]);

  const firstErr =
    convRes.error || msgRes.error || tktRes.error || kbRes.error || dftRes.error || cntRes.error || plgRes.error || audRes.error || ctrRes.error;
  if (firstErr) {
    throw new Error(`Supabase hydration error: ${firstErr.message}`);
  }

  const messagesByConv = new Map<string, StoredMessage[]>();
  for (const row of msgRes.data || []) {
    const msg: StoredMessage = {
      id: row.id,
      role: row.role,
      content: row.content,
      mode: row.mode,
      timestamp: row.timestamp,
      provider: row.provider || undefined,
      model: row.model || undefined,
      error: Boolean(row.error),
      errorCode: row.error_code || undefined,
      analysis: row.analysis || undefined,
      draftIds: row.draft_ids || undefined,
      ticketIds: row.ticket_ids || undefined,
      toolEvents: row.tool_events || undefined,
      viaVoice: Boolean(row.via_voice),
    };
    const list = messagesByConv.get(row.conversation_id) || [];
    list.push(msg);
    messagesByConv.set(row.conversation_id, list);
  }

  const conversations: Conversation[] = (convRes.data || []).map((row) => ({
    id: row.id,
    title: row.title,
    mode: row.mode,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages: messagesByConv.get(row.id) || [],
  }));

  if (conversations.length === 0) {
    const now = new Date().toISOString();
    const initial: Conversation = {
      id: 'conv-main',
      title: 'New Conversation',
      mode: 'chat',
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    conversations.push(initial);
    dbSyncConversation(initial);
  }

  let kb: KbArticle[] = (kbRes.data || []).map((row) => ({
    id: row.id,
    category: row.category,
    topic: row.topic,
    title: row.title,
    summary: row.summary,
    steps: Array.isArray(row.steps) ? row.steps : [],
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    slaNote: row.sla_note,
  }));

  if (kb.length === 0) {
    kb = DEFAULT_HELPDESK_KB;
    for (const art of kb) dbSyncKbArticle(art);
  }

  const tickets: HelpdeskTicket[] = (tktRes.data || []).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    topic: row.topic,
    priority: row.priority,
    status: row.status,
    requester: row.requester,
    assignee: row.assignee,
    slaTarget: row.sla_target,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const drafts: MessageDraft[] = (dftRes.data || []).map((row) => ({
    id: row.id,
    pluginId: row.plugin_id,
    recipientName: row.recipient_name,
    recipientTarget: row.recipient_target,
    subject: row.subject || undefined,
    body: row.body,
    status: row.status,
    confirmToken: row.confirm_token,
    deliveryMode: row.delivery_mode,
    handoffUrl: row.handoff_url || undefined,
    externalMessageId: row.external_message_id || undefined,
    errorMessage: row.error_message || undefined,
    conversationId: row.conversation_id || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sentAt: row.sent_at || undefined,
  }));

  const contacts: Contact[] = (cntRes.data || []).map((row) => ({
    id: row.id,
    name: row.name,
    role: row.role,
    department: row.department,
    email: row.email,
    phone: row.phone,
    instagram: row.instagram,
  }));

  const enabledPlugins: Record<PluginId, boolean> = { gmail: true, whatsapp: true, instagram: true };
  for (const row of plgRes.data || []) {
    if (row.plugin_id in enabledPlugins) {
      enabledPlugins[row.plugin_id as PluginId] = Boolean(row.enabled);
    }
  }

  const auditLog: McpAuditEntry[] = (audRes.data || []).map((row) => ({
    id: row.id,
    timestamp: row.timestamp,
    pluginId: row.plugin_id,
    method: row.method,
    toolName: row.tool_name || undefined,
    status: row.status,
    summary: row.summary,
    metadata: row.metadata || undefined,
  }));

  const ticketCounter = typeof ctrRes.data?.value === 'number' ? ctrRes.data.value : 1001;

  return {
    conversations,
    tickets,
    kb,
    drafts,
    contacts,
    enabledPlugins,
    auditLog,
    ticketCounter,
  };
}

export function dbSyncConversation(conv: Pick<Conversation, 'id' | 'title' | 'mode' | 'createdAt' | 'updatedAt'>) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_conversations')
    .upsert({
      id: conv.id,
      title: conv.title,
      mode: conv.mode,
      created_at: conv.createdAt,
      updated_at: conv.updatedAt,
    })
    .then(({ error }) => {
      if (error) logDbError('upsert conversation', error);
    });
}

export function dbDeleteConversation(id: string) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_conversations')
    .delete()
    .eq('id', id)
    .then(({ error }) => {
      if (error) logDbError('delete conversation', error);
    });
}

export function dbSyncMessage(conversationId: string, msg: StoredMessage) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_messages')
    .upsert({
      id: msg.id,
      conversation_id: conversationId,
      role: msg.role,
      content: msg.content,
      mode: msg.mode,
      provider: msg.provider || null,
      model: msg.model || null,
      error: Boolean(msg.error),
      error_code: msg.errorCode || null,
      analysis: msg.analysis || null,
      draft_ids: msg.draftIds || null,
      ticket_ids: msg.ticketIds || null,
      tool_events: msg.toolEvents || null,
      via_voice: Boolean(msg.viaVoice),
      timestamp: msg.timestamp,
    })
    .then(({ error }) => {
      if (error) logDbError('upsert message', error);
    });
}

export function dbSyncTicket(ticket: HelpdeskTicket) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_tickets')
    .upsert({
      id: ticket.id,
      title: ticket.title,
      description: ticket.description,
      category: ticket.category,
      topic: ticket.topic,
      priority: ticket.priority,
      status: ticket.status,
      requester: ticket.requester,
      assignee: ticket.assignee,
      sla_target: ticket.slaTarget,
      created_at: ticket.createdAt,
      updated_at: ticket.updatedAt,
    })
    .then(({ error }) => {
      if (error) logDbError('upsert ticket', error);
    });
}

export function dbDeleteTicket(id: string) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_tickets')
    .delete()
    .eq('id', id)
    .then(({ error }) => {
      if (error) logDbError('delete ticket', error);
    });
}

export function dbSyncTicketCounter(value: number) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_counters')
    .upsert({ name: 'ticket', value })
    .then(({ error }) => {
      if (error) logDbError('upsert ticket counter', error);
    });
}

export function dbSyncKbArticle(article: KbArticle) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_kb_articles')
    .upsert({
      id: article.id,
      category: article.category,
      topic: article.topic,
      title: article.title,
      summary: article.summary,
      steps: article.steps,
      keywords: article.keywords,
      sla_note: article.slaNote,
    })
    .then(({ error }) => {
      if (error) logDbError('upsert kb', error);
    });
}

export function dbDeleteKbArticle(id: string) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_kb_articles')
    .delete()
    .eq('id', id)
    .then(({ error }) => {
      if (error) logDbError('delete kb', error);
    });
}

export function dbSyncDraft(draft: MessageDraft) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_drafts')
    .upsert({
      id: draft.id,
      plugin_id: draft.pluginId,
      recipient_name: draft.recipientName,
      recipient_target: draft.recipientTarget,
      subject: draft.subject || null,
      body: draft.body,
      status: draft.status,
      confirm_token: draft.confirmToken,
      delivery_mode: draft.deliveryMode,
      handoff_url: draft.handoffUrl || null,
      external_message_id: draft.externalMessageId || null,
      error_message: draft.errorMessage || null,
      conversation_id: draft.conversationId || null,
      created_at: draft.createdAt,
      updated_at: draft.updatedAt,
      sent_at: draft.sentAt || null,
    })
    .then(({ error }) => {
      if (error) logDbError('upsert draft', error);
    });
}

export function dbSyncContact(contact: Contact) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_contacts')
    .upsert(contact)
    .then(({ error }) => {
      if (error) logDbError('upsert contact', error);
    });
}

export function dbDeleteContact(id: string) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_contacts')
    .delete()
    .eq('id', id)
    .then(({ error }) => {
      if (error) logDbError('delete contact', error);
    });
}

export function dbSyncPluginEnabled(pluginId: PluginId, enabled: boolean) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_plugin_settings')
    .upsert({ plugin_id: pluginId, enabled })
    .then(({ error }) => {
      if (error) logDbError('upsert plugin setting', error);
    });
}

export function dbSyncAudit(entry: McpAuditEntry) {
  const db = getDb();
  if (!db) return;
  db.from('qelvara_audit_log')
    .upsert({
      id: entry.id,
      timestamp: entry.timestamp,
      plugin_id: entry.pluginId,
      method: entry.method,
      tool_name: entry.toolName || null,
      status: entry.status,
      summary: entry.summary,
      metadata: entry.metadata || null,
    })
    .then(({ error }) => {
      if (error) logDbError('upsert audit', error);
    });
}
