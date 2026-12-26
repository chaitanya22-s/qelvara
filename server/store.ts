import fs from 'node:fs';
import path from 'node:path';
import { dbSyncTicketCounter, hydrateFromSupabase } from './db.js';
import { DEFAULT_HELPDESK_KB, HelpdeskTicket, KbArticle } from './helpdesk.js';
import { ProblemAnalysis } from './analyzer.js';
import { Contact, McpAuditEntry, MessageDraft, PluginId } from './mcp/types.js';

export type AssistantMode = 'chat' | 'helpdesk' | 'analysis' | 'mcp';

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AssistantMode;
  timestamp: string;
  provider?: 'gemini' | 'action-router' | 'system';
  model?: string;
  error?: boolean;
  errorCode?: string;
  analysis?: ProblemAnalysis;
  draftIds?: string[];
  ticketIds?: string[];
  toolEvents?: { name: string; status: string; summary: string }[];
  viaVoice?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  mode: AssistantMode;
  createdAt: string;
  updatedAt: string;
  messages: StoredMessage[];
}

export interface AppState {
  conversations: Conversation[];
  tickets: HelpdeskTicket[];
  kb: KbArticle[];
  drafts: MessageDraft[];
  contacts: Contact[];
  enabledPlugins: Record<PluginId, boolean>;
  auditLog: McpAuditEntry[];
  ticketCounter: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

function createInitialState(): AppState {
  const now = new Date().toISOString();
  return {
    conversations: [
      {
        id: 'conv-main',
        title: 'New Conversation',
        mode: 'chat',
        createdAt: now,
        updatedAt: now,
        messages: [],
      },
    ],
    tickets: [],
    kb: DEFAULT_HELPDESK_KB,
    drafts: [],
    contacts: [],
    enabledPlugins: {
      gmail: true,
      whatsapp: true,
      instagram: true,
    },
    auditLog: [
      {
        id: 'aud-init',
        timestamp: now,
        pluginId: 'registry',
        method: 'initialize',
        status: 'ok',
        summary: 'QELVARA MCP Host initialized with Gmail, WhatsApp, and Instagram plugins (human confirmation gate enforced).',
      },
    ],
    ticketCounter: 1001,
  };
}

let state: AppState | null = null;
let saveTimer: NodeJS.Timeout | null = null;

export function getState(): AppState {
  if (state) return state;
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<AppState>;
      const fallback = createInitialState();
      state = {
        conversations: Array.isArray(parsed.conversations) ? parsed.conversations : fallback.conversations,
        tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
        kb: Array.isArray(parsed.kb) && parsed.kb.length > 0 ? parsed.kb : fallback.kb,
        drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
        contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
        enabledPlugins: {
          gmail: parsed.enabledPlugins?.gmail ?? true,
          whatsapp: parsed.enabledPlugins?.whatsapp ?? true,
          instagram: parsed.enabledPlugins?.instagram ?? true,
        },
        auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : fallback.auditLog,
        ticketCounter: typeof parsed.ticketCounter === 'number' ? parsed.ticketCounter : 1001,
      };
      return state;
    }
  } catch (err) {
    console.warn('Could not read state.json, starting fresh:', err);
  }
  state = createInitialState();
  persistStateNow();
  return state;
}

export function persistState(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    persistStateNow();
  }, 100);
}

export function persistStateNow(): void {
  if (!state) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist state.json:', err);
  }
}

export async function initStore(): Promise<'supabase' | 'local-json'> {
  try {
    const dbState = await hydrateFromSupabase();
    if (dbState) {
      state = dbState;
      return 'supabase';
    }
  } catch (err) {
    console.error('[Store] Supabase unavailable, falling back to local JSON:', err instanceof Error ? err.message : err);
  }
  getState();
  return 'local-json';
}

export function getNextTicketId(): string {
  const s = getState();
  const id = `QLV-${s.ticketCounter}`;
  s.ticketCounter += 1;
  persistState();
  dbSyncTicketCounter(s.ticketCounter);
  return id;
}

export function sanitizeDraftForClient(draft: MessageDraft) {
  const { confirmToken: _hidden, ...publicDraft } = draft;
  return publicDraft;
}
