import { useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  History,
  Mail,
  MessageSquare,
  Mic,
  Ticket,
} from 'lucide-react';
import {
  AssistantMode,
  Conversation,
  HelpdeskTicket,
  McpAuditEntry,
  MessageDraft,
  PublicConfig,
} from '../types';

interface HomeOverviewProps {
  config: PublicConfig;
  conversations: Conversation[];
  tickets: HelpdeskTicket[];
  drafts: MessageDraft[];
  auditLog: McpAuditEntry[];
  searchQuery: string;
  onSendPrompt: (prompt: string, mode?: AssistantMode) => void;
  onOpenVoice: () => void;
  onOpenTickets: () => void;
  onOpenCompose: () => void;
  onOpenHistory: () => void;
  onOpenConversation: (id: string) => void;
  onOpenSettings: () => void;
}

const EQ_BARS = [16, 26, 40, 22, 52, 34, 60, 28, 44, 24, 36, 18];

export function HomeOverview({
  config,
  conversations,
  tickets,
  drafts,
  auditLog,
  searchQuery,
  onSendPrompt,
  onOpenVoice,
  onOpenTickets,
  onOpenCompose,
  onOpenHistory,
  onOpenConversation,
  onOpenSettings,
}: HomeOverviewProps) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<AssistantMode>('chat');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    onSendPrompt(text, mode);
  };

  const openTickets = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress');
  const pendingDrafts = drafts.filter((d) => d.status === 'pending_confirmation' || d.status === 'failed');
  const activeThreads = conversations.filter((c) => c.messages.length > 0);

  // Real chronological Recent Activity feed (ZERO dummy data!)
  type ActivityItem = {
    id: string;
    kind: 'ticket' | 'draft' | 'chat' | 'audit';
    title: string;
    detail: string;
    timestamp: string;
    onClick: () => void;
  };

  const activity: ActivityItem[] = [
    ...tickets.map((t) => ({
      id: `act-t-${t.id}`,
      kind: 'ticket' as const,
      title: `${t.id} — ${t.title}`,
      detail: `${t.category} · ${t.priority} priority · ${t.status.replace('_', ' ')}`,
      timestamp: t.updatedAt,
      onClick: onOpenTickets,
    })),
    ...drafts.map((d) => ({
      id: `act-d-${d.id}`,
      kind: 'draft' as const,
      title: `${d.pluginId.charAt(0).toUpperCase() + d.pluginId.slice(1)} draft to ${d.recipientName}`,
      detail: d.status.replace('_', ' '),
      timestamp: d.updatedAt,
      onClick: onOpenCompose,
    })),
    ...activeThreads.map((c) => ({
      id: `act-c-${c.id}`,
      kind: 'chat' as const,
      title: c.title,
      detail: `${c.messages.length} message${c.messages.length === 1 ? '' : 's'}`,
      timestamp: c.updatedAt,
      onClick: () => onOpenConversation(c.id),
    })),
    ...auditLog.slice(0, 4).map((a) => ({
      id: `act-a-${a.id}`,
      kind: 'audit' as const,
      title: a.summary,
      detail: `${a.pluginId} · ${a.method}`,
      timestamp: a.timestamp,
      onClick: onOpenCompose,
    })),
  ]
    .filter((item) => {
      const q = searchQuery.trim().toLowerCase();
      return !q || item.title.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q);
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  const iconForKind = (kind: ActivityItem['kind']) => {
    if (kind === 'ticket') return Ticket;
    if (kind === 'draft' || kind === 'audit') return Mail;
    return MessageSquare;
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-8 overflow-y-auto px-5 py-8 sm:px-8 sm:py-10">
      {/* Greeting + Large Rounded Chat Input */}
      <section className="animate-in-soft">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[#35251C] sm:text-[42px]">
          Good morning, how can I help?
        </h1>
        <p className="mt-2 text-sm text-[#665043]">
          Ask a question, get an answer like a boon.
          {!config.geminiConfigured && (
            <>
              {' '}
              <button onClick={onOpenSettings} className="font-semibold text-[#35251C] underline underline-offset-4">
                Connect your Gemini key →
              </button>
            </>
          )}
        </p>

        {/* Large rounded input with mic & espresso send */}
        <form onSubmit={handleSubmit} className="mt-6">
          <div className="cream-card flex items-center gap-3 rounded-full p-2.5 pl-6">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask QELVARA anything — stream answers, analyze problems, create tickets, or draft messages…"
              className="flex-1 bg-transparent py-2.5 text-sm text-[#35251C] placeholder:text-[#665043]/70 focus:outline-none"
            />
            <button
              type="button"
              onClick={onOpenVoice}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7DACB] bg-[#FFF6E8] text-[#35251C] transition hover:bg-[#B59F8E]/30"
              title="Open Voice Assistant"
              aria-label="Open Voice Assistant"
            >
              <Mic className="h-[18px] w-[18px]" />
            </button>
            <button
              type="submit"
              disabled={!input.trim()}
              className="espresso-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              aria-label="Send message"
            >
              <ArrowUp className="h-[18px] w-[18px]" />
            </button>
          </div>

          {/* Minimal mode pills */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2 pl-2">
            {(
              [
                { id: 'chat', label: 'General Chat' },
                { id: 'analysis', label: 'Problem Analysis' },
                { id: 'helpdesk', label: 'HR / IT Helpdesk' },
                { id: 'mcp', label: 'Compose Message' },
              ] as { id: AssistantMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  mode === m.id
                    ? 'bg-[#35251C] text-[#FFFBF2]'
                    : 'bg-[#FFFBF2] border border-[#E7DACB] text-[#665043] hover:border-[#B59F8E] hover:text-[#35251C]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </form>
      </section>

      {/* 4 Cards in a Row */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Voice Assistant with glowing orb */}
        <button
          onClick={onOpenVoice}
          className="cocoa-card group flex min-h-[250px] flex-col items-center justify-between rounded-3xl p-6 text-center transition hover:brightness-[0.98]"
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-display text-sm font-semibold text-[#35251C]">Voice Assistant</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#35251C]/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#35251C]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#35251C]" />
              {config.geminiConfigured ? 'Live' : 'Browser'}
            </span>
          </div>

          <div className="voice-orb-glow orb-breathe my-3 flex h-28 w-28 items-center justify-center rounded-full">
            <div className="flex h-16 items-center gap-[3px]">
              {EQ_BARS.map((h, idx) => (
                <span
                  key={idx}
                  className="eq-bar-anim w-[2.5px] rounded-full bg-[#FFFBF2]"
                  style={{ height: `${Math.round(h * 0.72)}px`, animationDelay: `${idx * 0.09}s` }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#35251C]">Tap to speak with Gemini</p>
            <p className="text-[11px] text-[#35251C]/75">
              {config.geminiConfigured ? config.geminiLiveModel : 'Web Speech fallback'}
            </p>
          </div>
        </button>

        {/* 2. Smart Tickets */}
        <button
          onClick={onOpenTickets}
          className="cream-card cream-card-interactive flex min-h-[250px] flex-col justify-between rounded-3xl p-6 text-left"
        >
          <div className="flex w-full items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5ECE0] text-[#35251C]">
              <Ticket className="h-[18px] w-[18px]" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#665043]" />
          </div>

          <div className="my-4">
            <h3 className="font-display text-xl font-semibold text-[#35251C]">Smart Tickets</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#665043]">
              HR &amp; IT support synced live across every open session.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-[#E7DACB] pt-3.5 text-xs">
            <span className="font-semibold text-[#35251C]">
              {openTickets.length} active
            </span>
            <span className="text-[#665043]">{tickets.length} total</span>
          </div>
        </button>

        {/* 3. Compose Message */}
        <button
          onClick={onOpenCompose}
          className="cream-card cream-card-interactive flex min-h-[250px] flex-col justify-between rounded-3xl p-6 text-left"
        >
          <div className="flex w-full items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5ECE0] text-[#35251C]">
              <Mail className="h-[18px] w-[18px]" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#665043]" />
          </div>

          <div className="my-4">
            <h3 className="font-display text-xl font-semibold text-[#35251C]">Compose Message</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#665043]">
              Draft Gmail, WhatsApp, and Instagram replies behind confirmation.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-[#E7DACB] pt-3.5 text-xs">
            <span className="font-semibold text-[#35251C]">
              {pendingDrafts.length} pending
            </span>
            <span className="text-[#665043]">MCP gate on</span>
          </div>
        </button>

        {/* 4. History */}
        <button
          onClick={onOpenHistory}
          className="cream-card cream-card-interactive flex min-h-[250px] flex-col justify-between rounded-3xl p-6 text-left"
        >
          <div className="flex w-full items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5ECE0] text-[#35251C]">
              <History className="h-[18px] w-[18px]" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#665043]" />
          </div>

          <div className="my-4">
            <h3 className="font-display text-xl font-semibold text-[#35251C]">History</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#665043]">
              Resume previous conversations, analyses, and drafted threads.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-[#E7DACB] pt-3.5 text-xs">
            <span className="font-semibold text-[#35251C]">
              {activeThreads.length} saved
            </span>
            <span className="text-[#665043]">Live archive</span>
          </div>
        </button>
      </section>

      {/* Bottom: Recent Activity List */}
      <section className="cream-card rounded-3xl p-6 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#35251C]">Recent Activity</h2>
            <p className="mt-0.5 text-xs text-[#665043]">Live events from chat, tickets, and MCP plugins</p>
          </div>
          <span className="rounded-full bg-[#F5ECE0] px-3 py-1 font-mono text-[11px] font-medium text-[#665043]">
            {activity.length} item{activity.length === 1 ? '' : 's'}
          </span>
        </div>

        {activity.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E7DACB] bg-[#FFF6E8]/70 px-6 py-8 text-center text-xs text-[#665043]">
            No activity yet — ask a question above, create a ticket, or compose a draft to see real updates stream here.
          </div>
        ) : (
          <div className="divide-y divide-[#E7DACB]">
            {activity.map((item) => {
              const Icon = iconForKind(item.kind);
              return (
                <button
                  key={item.id}
                  onClick={item.onClick}
                  className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition hover:bg-[#FFF6E8]/70 rounded-xl px-2 -mx-2"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F5ECE0] text-[#35251C]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#35251C]">{item.title}</p>
                      <p className="mt-0.5 truncate text-xs text-[#665043]">{item.detail}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden text-[11px] text-[#665043] sm:inline">
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="rounded-full border border-[#E7DACB] bg-[#FFF6E8] px-3 py-1 text-[10.5px] font-semibold capitalize text-[#35251C]">
                      {item.kind}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
