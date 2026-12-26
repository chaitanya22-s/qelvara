export type AssistantMode = 'chat' | 'helpdesk' | 'analysis' | 'mcp';
export type ActiveView = 'chat' | 'voice' | 'tickets' | 'compose' | 'history' | 'settings';
export type PluginId = 'gmail' | 'whatsapp' | 'instagram';
export type TicketCategory = 'HR' | 'IT';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type DraftStatus = 'pending_confirmation' | 'sent' | 'handed_off' | 'cancelled' | 'failed';

export interface PublicConfig {
  database?: 'supabase' | 'local-json';
  geminiConfigured: boolean;
  geminiModel: string;
  geminiLiveModel: string;
  availableModels: { id: string; label: string }[];
  connectors: Record<PluginId, 'live' | 'handoff'>;
  connectorDetails?: {
    gmail: { authType: 'oauth' | 'smtp' | 'none'; account: string };
    whatsapp: { phoneNumberIdSet: boolean; tokenSet: boolean };
    instagram: { igUserIdSet: boolean; tokenSet: boolean };
  };
}

export interface AnalysisStep {
  stepNumber: number;
  title: string;
  explanation: string;
  keyTakeaway: string;
  snippet?: string;
}

export interface ProblemAnalysis {
  title: string;
  domain: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  problemStatement: string;
  understanding: string;
  constraints: string[];
  rootFactors: string[];
  steps: AnalysisStep[];
  alternatives: { approach: string; pros: string; cons: string }[];
  complexityOrRisks: string;
  verificationChecklist: string[];
  finalAnswer: string;
}

export interface ToolEvent {
  name: string;
  status: string;
  summary: string;
}

export interface ChatMessage {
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
  toolEvents?: ToolEvent[];
  viaVoice?: boolean;
  streaming?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  mode: AssistantMode;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface HelpdeskTicket {
  id: string;
  title: string;
  description: string;
  category: TicketCategory;
  topic: 'Leave' | 'Salary' | 'WiFi' | 'Password' | 'VPN' | 'Hardware' | 'Benefits' | 'Other';
  priority: TicketPriority;
  status: TicketStatus;
  requester: string;
  assignee: string;
  slaTarget: string;
  createdAt: string;
  updatedAt: string;
}

export interface KbArticle {
  id: string;
  category: TicketCategory;
  topic: HelpdeskTicket['topic'];
  title: string;
  summary: string;
  steps: string[];
  keywords: string[];
  slaNote: string;
}

export interface McpToolSchema {
  name: string;
  pluginId: PluginId;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required: string[];
  };
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    requiresConfirmation: boolean;
  };
}

export interface McpPluginManifest {
  id: PluginId;
  name: string;
  tagline: string;
  version: string;
  protocol: string;
  enabled: boolean;
  mode: 'live' | 'handoff';
  accent: string;
  capabilities: string[];
  tools: McpToolSchema[];
  envKeys: string[];
}

export interface MessageDraft {
  id: string;
  pluginId: PluginId;
  recipientName: string;
  recipientTarget: string;
  subject?: string;
  body: string;
  status: DraftStatus;
  deliveryMode: 'live' | 'handoff';
  handoffUrl?: string;
  externalMessageId?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  conversationId?: string;
}

export interface Contact {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  instagram: string;
}

export interface McpAuditEntry {
  id: string;
  timestamp: string;
  pluginId: PluginId | 'registry';
  method: string;
  toolName?: string;
  status: 'ok' | 'blocked' | 'error' | 'awaiting_confirmation' | 'handoff';
  summary: string;
  metadata?: Record<string, unknown>;
}

export interface BootstrapPayload {
  config: PublicConfig;
  conversations: Conversation[];
  tickets: HelpdeskTicket[];
  kb: KbArticle[];
  plugins: McpPluginManifest[];
  drafts: MessageDraft[];
  contacts: Contact[];
  auditLog: McpAuditEntry[];
}
