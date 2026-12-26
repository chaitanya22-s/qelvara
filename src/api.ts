import {
  AssistantMode,
  BootstrapPayload,
  Contact,
  Conversation,
  HelpdeskTicket,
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
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<BootstrapPayload>('/api/bootstrap'),
  updateConfig: (body: { geminiApiKey?: string; geminiModel?: string; geminiLiveModel?: string }) =>
    request<PublicConfig>('/api/config', { method: 'POST', body: JSON.stringify(body) }),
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
  updateTicket: (id: string, body: { status?: TicketStatus; priority?: TicketPriority; assignee?: string }) =>
    request<HelpdeskTicket>(`/api/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteTicket: (id: string) => request<{ ok: boolean }>(`/api/tickets/${id}`, { method: 'DELETE' }),

  togglePlugin: (id: PluginId, enabled: boolean) =>
    request<McpPluginManifest>(`/api/mcp/plugins/${id}`, { method: 'PATCH', body: JSON.stringify({ enabled }) }),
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
};

export function getWsUrl(path: '/ws' | '/ws/live'): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}
