import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_TICKETS, HelpdeskTicket } from './helpdesk.js';
import { ProblemAnalysis } from './analyzer.js';
import { DEFAULT_CONTACTS } from './mcp/contacts.js';
import { Contact, McpAuditEntry, MessageDraft, PluginId } from './mcp/types.js';

export type AssistantMode = 'chat' | 'helpdesk' | 'analysis' | 'mcp';

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AssistantMode;
  timestamp: string;
  provider?: 'gemini' | 'local';
  model?: string;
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
        id: 'conv-welcome',
        title: 'Welcome to QELVARA',
        mode: 'chat',
        createdAt: now,
        updatedAt: now,
        messages: [
          {
            id: 'msg-welcome',
            role: 'assistant',
            mode: 'chat',
            provider: 'local',
            timestamp: now,
            content:
              'Welcome to **QELVARA** — *Ask a question, get an answer like a boon.*\n\nI stream responses in real time over WebSockets and unify four capabilities in one dark workspace:\n\n- **Real-Time Chat & Voice**: Instant streaming answers with hands-free voice conversations.\n- **HR & IT Helpdesk**: Leave, salary, WiFi, and password guidance plus live support ticket creation.\n- **Problem Analysis**: Structured step-by-step decomposition for technical, algorithmic, or strategic questions.\n- **MCP Plugin Hub (Gmail, WhatsApp, Instagram)**: Compose messages to anyone by name, inspect the draft, and send **only after you confirm**.\n\nTry a quick prompt below or open the **Voice Console** in the top bar.',
          },
        ],
      },
    ],
    tickets: DEFAULT_TICKETS,
    drafts: [],
    contacts: DEFAULT_CONTACTS,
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
        summary: 'QELVARA MCP Host booted with Gmail, WhatsApp, and Instagram plugins (human confirmation gate enforced).',
      },
    ],
    ticketCounter: 1043,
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
        conversations: Array.isArray(parsed.conversations) && parsed.conversations.length ? parsed.conversations : fallback.conversations,
        tickets: Array.isArray(parsed.tickets) ? parsed.tickets : fallback.tickets,
        drafts: Array.isArray(parsed.drafts) ? parsed.drafts : fallback.drafts,
        contacts: Array.isArray(parsed.contacts) && parsed.contacts.length ? parsed.contacts : fallback.contacts,
        enabledPlugins: {
          gmail: parsed.enabledPlugins?.gmail ?? true,
          whatsapp: parsed.enabledPlugins?.whatsapp ?? true,
          instagram: parsed.enabledPlugins?.instagram ?? true,
        },
        auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : fallback.auditLog,
        ticketCounter: typeof parsed.ticketCounter === 'number' ? parsed.ticketCounter : fallback.ticketCounter,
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
  }, 150);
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

export function getNextTicketId(): string {
  const s = getState();
  const id = `QLV-${s.ticketCounter}`;
  s.ticketCounter += 1;
  persistState();
  return id;
}

export function sanitizeDraftForClient(draft: MessageDraft) {
  // Never expose raw confirmToken to list APIs unless needed; actually client uses confirm endpoint by draftId
  // Keeping confirmToken server-side guarantees an LLM or untrusted script cannot auto-send without hitting the human UI confirm endpoint.
  const { confirmToken: _hidden, ...publicDraft } = draft;
  return publicDraft;
}
