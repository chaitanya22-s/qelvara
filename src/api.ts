import {
  AssistantMode,
  BootstrapPayload,
  Contact,
  Conversation,
  HelpdeskTicket,
  KbArticle,
  McpPluginManifest,
  MessageDraft,
  PluginId,
  PublicConfig,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from './types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string; detail?: string }).error || (data as { detail?: string }).detail || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<BootstrapPayload>('/api/bootstrap'),
  updateConfig: (body: { geminiApiKey?: string; geminiModel?: string; geminiLiveModel?: string; persist?: boolean }) =>
    request<PublicConfig>('/api/config', { method: 'POST', body: JSON.stringify(body) }),
  testGemini: () =>
    request<{ ok: boolean; latencyMs: number; model: string; reply?: string; error?: string }>('/api/config/test', {
      method: 'POST',
    }),

  createConversation: (mode: AssistantMode, title?: string) =>
    request<Conversation>('/api/conversations', { method: 'POST', body: JSON.stringify({ mode, title }) }),
  deleteConversation: (id: string) => request<{ ok: boolean }>(`/api/conversations/${id}`, { method: 'DELETE' }),

  createTicket: (body: {
    title: string;
    description: string;
    category?: TicketCategory;
    priority?: TicketPriority;
    requester?: string;
  }) => request<HelpdeskTicket>('/api/tickets', { method: 'POST', body: JSON.stringify(body) }),
  updateTicket: (
    id: string,
    body: {
      title?: string;
      description?: string;
      category?: TicketCategory;
      status?: TicketStatus;
      priority?: TicketPriority;
      assignee?: string;
    }
  ) => request<HelpdeskTicket>(`/api/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteTicket: (id: string) => request<{ ok: boolean }>(`/api/tickets/${id}`, { method: 'DELETE' }),

  createKbArticle: (body: Omit<KbArticle, 'id'>) =>
    request<KbArticle>('/api/helpdesk/kb', { method: 'POST', body: JSON.stringify(body) }),
  deleteKbArticle: (id: string) => request<{ ok: boolean }>(`/api/helpdesk/kb/${id}`, { method: 'DELETE' }),

  togglePlugin: (id: PluginId, enabled: boolean) =>
    request<McpPluginManifest>(`/api/mcp/plugins/${id}`, { method: 'PATCH', body: JSON.stringify({ enabled }) }),
  configurePlugin: (id: PluginId, creds: Record<string, string | boolean | undefined>) =>
    request<{ status: PublicConfig; plugin: McpPluginManifest }>(`/api/mcp/plugins/${id}/config`, {
      method: 'POST',
      body: JSON.stringify(creds),
    }),
  testPlugin: (id: PluginId) =>
    request<{ ok: boolean; detail: string }>(`/api/mcp/plugins/${id}/test`, { method: 'POST' }),

  composeDraft: (body: {
    pluginId: PluginId;
    recipientName: string;
    recipientTarget?: string;
    subject?: string;
    body: string;
  }) => request<MessageDraft>('/api/mcp/drafts', { method: 'POST', body: JSON.stringify(body) }),
  updateDraft: (
    id: string,
    body: { recipientName?: string; recipientTarget?: string; subject?: string; body?: string }
  ) => request<MessageDraft>(`/api/mcp/drafts/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  confirmDraft: (id: string) =>
    request<{ draft: MessageDraft; note: string }>(`/api/mcp/drafts/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ confirmed: true }),
    }),
  cancelDraft: (id: string) =>
    request<MessageDraft>(`/api/mcp/drafts/${id}/cancel`, { method: 'POST' }),

  createContact: (body: Omit<Contact, 'id'>) =>
    request<Contact>('/api/contacts', { method: 'POST', body: JSON.stringify(body) }),
  deleteContact: (id: string) => request<{ ok: boolean }>(`/api/contacts/${id}`, { method: 'DELETE' }),
};

export function getWsUrl(path: '/ws' | '/ws/live'): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}
