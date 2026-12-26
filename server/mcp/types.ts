export type PluginId = 'gmail' | 'whatsapp' | 'instagram';

export type DraftStatus = 'pending_confirmation' | 'sent' | 'handed_off' | 'cancelled' | 'failed';

export interface Contact {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  instagram: string;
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
  confirmToken: string;
  deliveryMode: 'live' | 'handoff';
  handoffUrl?: string;
  externalMessageId?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  conversationId?: string;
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

export interface McpPluginAdapter {
  id: PluginId;
  name: string;
  tagline: string;
  version: string;
  accent: string;
  capabilities: string[];
  envKeys: string[];
  tools: McpToolSchema[];
  isLiveConfigured: () => boolean;
  resolveTarget: (contact: Contact | null, rawTarget?: string) => string;
  buildHandoffUrl: (draft: Pick<MessageDraft, 'recipientTarget' | 'subject' | 'body'>) => string;
  deliver: (draft: MessageDraft) => Promise<{ externalId?: string; mode: 'live' | 'handoff'; handoffUrl?: string; note: string }>;
  testConnection: () => Promise<{ ok: boolean; detail: string }>;
}
