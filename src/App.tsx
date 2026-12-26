import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, getWsUrl } from './api';
import { ChatView } from './components/ChatView';
import { HelpdeskDashboard } from './components/HelpdeskDashboard';
import { HistoryView } from './components/HistoryView';
import { HomeOverview } from './components/HomeOverview';
import { McpHubView } from './components/McpHubView';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { VoiceView } from './components/VoiceOverlay';
import {
  ActiveView,
  AssistantMode,
  ChatMessage,
  Contact,
  Conversation,
  HelpdeskTicket,
  KbArticle,
  McpAuditEntry,
  McpPluginManifest,
  MessageDraft,
  PublicConfig,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from './types';

export function App() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<PublicConfig>({
    geminiConfigured: false,
    geminiModel: 'gemini-3-flash-preview',
    geminiLiveModel: 'gemini-3.8-live',
    availableModels: [{ id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' }],
    connectors: { gmail: 'handoff', whatsapp: 'handoff', instagram: 'handoff' },
  });
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [chatMode, setChatMode] = useState<AssistantMode>('chat');
  const [showThread, setShowThread] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [tickets, setTickets] = useState<HelpdeskTicket[]>([]);
  const [flashedTicketIds, setFlashedTicketIds] = useState<Set<string>>(new Set());
  const [kb, setKb] = useState<KbArticle[]>([]);
  const [plugins, setPlugins] = useState<McpPluginManifest[]>([]);
  const [drafts, setDrafts] = useState<MessageDraft[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [auditLog, setAuditLog] = useState<McpAuditEntry[]>([]);

  const [wsConnected, setWsConnected] = useState(false);
  const [activeStreamId, setActiveStreamId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; strong?: boolean } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const activeStreamRef = useRef<string | null>(null);
  activeStreamRef.current = activeStreamId;

  const showToast = useCallback((text: string, strong = false) => {
    setToast({ text, strong });
    setTimeout(() => setToast((curr) => (curr?.text === text ? null : curr)), 3600);
  }, []);

  const flashTicket = useCallback((id: string) => {
    setFlashedTicketIds((prev) => new Set(prev).add(id));
    setTimeout(() => {
      setFlashedTicketIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 3200);
  }, []);

  useEffect(() => {
    api
      .bootstrap()
      .then((data) => {
        setConfig(data.config);
        setConversations(data.conversations);
        setActiveConvId(data.conversations[0]?.id || '');
        setTickets(data.tickets);
        setKb(data.kb);
        setPlugins(data.plugins);
        setDrafts(data.drafts);
        setContacts(data.contacts);
        setAuditLog(data.auditLog);
      })
      .catch((err) => showToast(`Connection error: ${err.message}`, true))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    let closedByEffect = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const ws = new WebSocket(getWsUrl('/ws'));
      wsRef.current = ws;

      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByEffect) reconnectTimer = window.setTimeout(connect, 1800);
      };

      ws.onmessage = (event) => {
        let frame: { type: string; payload: Record<string, unknown> };
        try {
          frame = JSON.parse(event.data);
        } catch {
          return;
        }
        const { type, payload } = frame;

        if (type === 'ws:connected' && payload?.status) {
          setConfig(payload.status as PublicConfig);
        } else if (type === 'config:updated') {
          setConfig(payload as unknown as PublicConfig);
        } else if (type === 'conversation:created') {
          const conv = payload as unknown as Conversation;
          setConversations((prev) => (prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]));
        } else if (type === 'conversation:deleted') {
          const id = String(payload.id);
          setConversations((prev) => prev.filter((c) => c.id !== id));
        } else if (type === 'ticket:created') {
          const ticket = payload as unknown as HelpdeskTicket;
          setTickets((prev) => (prev.some((t) => t.id === ticket.id) ? prev : [ticket, ...prev]));
          flashTicket(ticket.id);
          showToast(`Ticket ${ticket.id} created (${ticket.category} · ${ticket.priority})`);
        } else if (type === 'ticket:updated') {
          const ticket = payload as unknown as HelpdeskTicket;
          setTickets((prev) => prev.map((t) => (t.id === ticket.id ? ticket : t)));
          flashTicket(ticket.id);
        } else if (type === 'ticket:deleted') {
          const id = String(payload.id);
          setTickets((prev) => prev.filter((t) => t.id !== id));
        } else if (type === 'kb:updated') {
          setKb(payload as unknown as KbArticle[]);
        } else if (type === 'draft:created') {
          const draft = payload as unknown as MessageDraft;
          setDrafts((prev) => (prev.some((d) => d.id === draft.id) ? prev : [draft, ...prev]));
          showToast(`${draft.pluginId} draft ready for confirmation`, true);
        } else if (type === 'draft:updated' || type === 'draft:sent' || type === 'draft:cancelled') {
          const draft = payload as unknown as MessageDraft;
          setDrafts((prev) => prev.map((d) => (d.id === draft.id ? draft : d)));
          if (type === 'draft:sent') showToast(`Sent live via ${draft.pluginId}`);
        } else if (type === 'mcp:plugin_toggled') {
          const updated = payload as unknown as McpPluginManifest;
          setPlugins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        } else if (type === 'mcp:audit') {
          const entry = payload as unknown as McpAuditEntry;
          setAuditLog((prev) => [entry, ...prev].slice(0, 200));
        } else if (type === 'contacts:updated') {
          setContacts(payload as unknown as Contact[]);
        } else if (type === 'chat:start') {
          const { conversationId, conversationTitle, userMessage, assistantMessageId, streamId, mode } = payload as {
            conversationId: string;
            conversationTitle: string;
            userMessage: ChatMessage;
            assistantMessageId: string;
            streamId: string;
            mode: AssistantMode;
          };
          setActiveStreamId(streamId);
          setActiveConvId(conversationId);
          const placeholder: ChatMessage = {
            id: assistantMessageId,
            role: 'assistant',
            content: '',
            mode,
            timestamp: new Date().toISOString(),
            streaming: true,
            toolEvents: [],
            draftIds: [],
            ticketIds: [],
          };
          setConversations((prev) => {
            const exists = prev.some((c) => c.id === conversationId);
            if (!exists) {
              return [
                {
                  id: conversationId,
                  title: conversationTitle,
                  mode,
                  createdAt: userMessage.timestamp,
                  updatedAt: userMessage.timestamp,
                  messages: [userMessage, placeholder],
                },
                ...prev,
              ];
            }
            return prev.map((c) =>
              c.id === conversationId
                ? { ...c, title: conversationTitle || c.title, updatedAt: userMessage.timestamp, messages: [...c.messages, userMessage, placeholder] }
                : c
            );
          });
        } else if (type === 'chat:delta') {
          const { conversationId, messageId, delta } = payload as { conversationId: string; messageId: string; delta: string };
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, content: m.content + delta } : m)) }
                : c
            )
          );
        } else if (type === 'chat:tool_event') {
          const { conversationId, messageId, event: evt } = payload as {
            conversationId: string;
            messageId: string;
            event: { name: string; status: string; summary: string };
          };
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, toolEvents: [...(m.toolEvents || []), evt] } : m)) }
                : c
            )
          );
        } else if (type === 'chat:draft') {
          const { conversationId, messageId, draft } = payload as { conversationId: string; messageId: string; draft: MessageDraft };
          setDrafts((prev) => (prev.some((d) => d.id === draft.id) ? prev : [draft, ...prev]));
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === messageId ? { ...m, draftIds: Array.from(new Set([...(m.draftIds || []), draft.id])) } : m
                    ),
                  }
                : c
            )
          );
        } else if (type === 'chat:ticket') {
          const { conversationId, messageId, ticket } = payload as { conversationId: string; messageId: string; ticket: HelpdeskTicket };
          setTickets((prev) => (prev.some((t) => t.id === ticket.id) ? prev : [ticket, ...prev]));
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === messageId ? { ...m, ticketIds: Array.from(new Set([...(m.ticketIds || []), ticket.id])) } : m
                    ),
                  }
                : c
            )
          );
        } else if (type === 'chat:analysis') {
          const { conversationId, messageId, analysis } = payload as { conversationId: string; messageId: string; analysis: ChatMessage['analysis'] };
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, analysis } : m)) }
                : c
            )
          );
        } else if (type === 'chat:done') {
          const { conversationId, message } = payload as { conversationId: string; message: ChatMessage };
          setActiveStreamId(null);
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? { ...c, messages: c.messages.map((m) => (m.id === message.id ? { ...message, streaming: false } : m)) }
                : c
            )
          );
        } else if (type === 'chat:error') {
          const { conversationId, messageId, error } = payload as { conversationId: string; messageId: string; error: string };
          setActiveStreamId(null);
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, content: `Error: ${error}`, error: true, streaming: false } : m)) }
                : c
            )
          );
        }
      };
    };

    connect();
    return () => {
      closedByEffect = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [flashTicket, showToast]);

  const sendPrompt = useCallback(
    (prompt: string, opts?: { viaVoice?: boolean; forceMode?: AssistantMode; openChat?: boolean }) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        showToast('WebSocket reconnecting… please retry.', true);
        return;
      }
      const modeToUse = opts?.forceMode || chatMode;
      if (opts?.forceMode) setChatMode(opts.forceMode);
      if (opts?.openChat) {
        setActiveView('chat');
        setShowThread(true);
      }
      wsRef.current.send(
        JSON.stringify({
          type: 'chat:send',
          conversationId: activeConvId || undefined,
          prompt,
          mode: modeToUse,
          viaVoice: Boolean(opts?.viaVoice),
        })
      );
    },
    [activeConvId, chatMode, showToast]
  );

  const stopStream = () => {
    if (activeStreamRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat:stop', streamId: activeStreamRef.current }));
    }
    setActiveStreamId(null);
  };

  const handleNewChat = async () => {
    try {
      const conv = await api.createConversation('chat', 'New Conversation');
      setConversations((prev) => (prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]));
      setActiveConvId(conv.id);
      setChatMode('chat');
      setShowThread(false);
      setActiveView('chat');
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), true);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await api.deleteConversation(id);
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeConvId === id) {
          setActiveConvId(next[0]?.id || '');
          setShowThread(false);
        }
        return next;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), true);
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeConvId) || conversations[0];
  const lastAssistantMsg = [...(activeConversation?.messages || [])]
    .reverse()
    .find((m) => m.role === 'assistant');

  const openTickets = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress');
  const urgentTickets = openTickets.filter((t) => t.priority === 'urgent');
  const pendingDrafts = drafts.filter((d) => d.status === 'pending_confirmation' || d.status === 'failed');

  if (loading) {
    return (
      <div className="qelvara-canvas flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-[#35251C]">
          <Loader2 className="h-7 w-7 animate-spin" />
          <p className="font-display text-lg tracking-wide">Loading QELVARA…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="qelvara-canvas flex h-full overflow-hidden text-[#35251C]">
      <Sidebar
        open={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          if (v === 'chat') setShowThread(false);
        }}
        onNewChat={handleNewChat}
        onOpenSettings={() => setSettingsOpen(true)}
        openTicketsCount={openTickets.length}
        pendingDraftsCount={pendingDrafts.length}
        wsConnected={wsConnected}
        config={config}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onJumpToTickets={() => setActiveView('tickets')}
          onJumpToCompose={() => setActiveView('compose')}
          urgentTickets={urgentTickets}
          pendingDrafts={pendingDrafts}
        />

        <div className="min-h-0 flex-1 overflow-hidden">
          {activeView === 'chat' && !showThread && (
            <HomeOverview
              config={config}
              conversations={conversations}
              tickets={tickets}
              drafts={drafts}
              auditLog={auditLog}
              searchQuery={searchQuery}
              onSendPrompt={(prompt, forceMode) => sendPrompt(prompt, { forceMode, openChat: true })}
              onOpenVoice={() => setActiveView('voice')}
              onOpenTickets={() => setActiveView('tickets')}
              onOpenCompose={() => setActiveView('compose')}
              onOpenHistory={() => setActiveView('history')}
              onOpenConversation={(id) => {
                setActiveConvId(id);
                setShowThread(true);
              }}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeView === 'chat' && showThread && (
            <ChatView
              mode={chatMode}
              config={config}
              messages={activeConversation?.messages || []}
              drafts={drafts}
              tickets={tickets}
              isStreaming={activeStreamId !== null}
              onChangeMode={setChatMode}
              onSend={(p, forceMode) => sendPrompt(p, { forceMode })}
              onStop={stopStream}
              onBackHome={() => setShowThread(false)}
              onOpenVoice={() => setActiveView('voice')}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenTickets={() => setActiveView('tickets')}
              onUpdateDraft={async (id, updates) => {
                await api.updateDraft(id, updates);
              }}
              onConfirmDraft={async (id) => api.confirmDraft(id)}
              onCancelDraft={async (id) => {
                await api.cancelDraft(id);
              }}
            />
          )}

          {activeView === 'voice' && (
            <VoiceView
              active={activeView === 'voice'}
              config={config}
              latestAssistantReply={
                lastAssistantMsg
                  ? { id: lastAssistantMsg.id, text: lastAssistantMsg.content, streaming: lastAssistantMsg.streaming }
                  : null
              }
              onSendVoicePrompt={(text) => sendPrompt(text, { viaVoice: true })}
              onOpenHistory={() => setActiveView('history')}
            />
          )}

          {activeView === 'tickets' && (
            <HelpdeskDashboard
              tickets={tickets}
              kb={kb}
              flashedTicketIds={flashedTicketIds}
              onCreateTicket={async (payload: {
                title: string;
                description: string;
                category: TicketCategory;
                priority: TicketPriority;
                requester: string;
              }) => {
                await api.createTicket(payload);
              }}
              onUpdateTicket={async (id: string, updates: { status?: TicketStatus; priority?: TicketPriority; title?: string; description?: string; assignee?: string }) => {
                try {
                  await api.updateTicket(id, updates);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : String(err), true);
                }
              }}
              onDeleteTicket={async (id) => {
                try {
                  await api.deleteTicket(id);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : String(err), true);
                }
              }}
              onCreateKbArticle={async (payload) => {
                await api.createKbArticle(payload);
              }}
              onDeleteKbArticle={async (id) => {
                try {
                  await api.deleteKbArticle(id);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : String(err), true);
                }
              }}
              onAskHelpdesk={(q) => sendPrompt(q, { forceMode: 'helpdesk', openChat: true })}
            />
          )}

          {activeView === 'compose' && (
            <McpHubView
              plugins={plugins}
              config={config}
              drafts={drafts}
              contacts={contacts}
              auditLog={auditLog}
              onTogglePlugin={async (id, enabled) => {
                try {
                  await api.togglePlugin(id, enabled);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : String(err), true);
                }
              }}
              onConfigurePlugin={async (id, creds) => {
                const res = await api.configurePlugin(id, creds);
                setConfig(res.status);
              }}
              onTestPlugin={(id) => api.testPlugin(id)}
              onComposeDraft={async (payload) => {
                await api.composeDraft(payload);
              }}
              onUpdateDraft={async (id, updates) => {
                await api.updateDraft(id, updates);
              }}
              onConfirmDraft={async (id) => api.confirmDraft(id)}
              onCancelDraft={async (id) => {
                await api.cancelDraft(id);
              }}
              onCreateContact={async (payload) => {
                await api.createContact(payload);
              }}
              onDeleteContact={async (id) => {
                try {
                  await api.deleteContact(id);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : String(err), true);
                }
              }}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              conversations={conversations}
              searchQuery={searchQuery}
              onSelectConversation={(id) => {
                setActiveConvId(id);
                setShowThread(true);
                setActiveView('chat');
              }}
              onNewChat={handleNewChat}
              onDeleteConversation={handleDeleteConversation}
            />
          )}
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onSave={async (payload) => {
          const updated = await api.updateConfig(payload);
          setConfig(updated);
        }}
      />

      {toast && (
        <div
          className={`animate-in-soft fixed right-5 bottom-5 z-50 rounded-full px-5 py-2.5 text-xs font-medium shadow-lg ${
            toast.strong
              ? 'bg-[#35251C] text-[#FFFBF2]'
              : 'border border-[#B59F8E] bg-[#FFFBF2] text-[#35251C]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
