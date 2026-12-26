import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BrainCircuit,
  Headphones,
  Instagram,
  KeyRound,
  Mail,
  MessageCircle,
  Mic,
  Send,
  Sparkles,
  Square,
  Ticket,
  Wrench,
} from 'lucide-react';
import { AssistantMode, ChatMessage, HelpdeskTicket, MessageDraft, PublicConfig } from '../types';
import { MarkdownContent } from '../utils/markdown';
import { AnalysisCard } from './AnalysisCard';
import { BrandMark } from './BrandLogo';
import { DraftConfirmCard } from './DraftConfirmCard';

interface ChatViewProps {
  mode: AssistantMode;
  config: PublicConfig;
  onChangeMode: (m: AssistantMode) => void;
  messages: ChatMessage[];
  drafts: MessageDraft[];
  tickets: HelpdeskTicket[];
  isStreaming: boolean;
  onSend: (prompt: string, forceMode?: AssistantMode) => void;
  onStop: () => void;
  onOpenVoice: () => void;
  onOpenSettings: () => void;
  onOpenHelpdesk: () => void;
  onUpdateDraft: (
    id: string,
    updates: { recipientName?: string; recipientTarget?: string; subject?: string; body?: string }
  ) => Promise<void>;
  onConfirmDraft: (id: string) => Promise<{ draft: MessageDraft; note: string }>;
  onCancelDraft: (id: string) => Promise<void>;
}

const STARTER_CARDS = [
  {
    mode: 'helpdesk' as AssistantMode,
    badge: 'HR / IT Helpdesk',
    icon: Headphones,
    accent: 'text-cyan-300',
    title: 'Create a real IT ticket',
    prompt: 'Create an urgent IT ticket — conference room WiFi keeps disconnecting during calls',
  },
  {
    mode: 'helpdesk' as AssistantMode,
    badge: 'HR Policy',
    icon: Ticket,
    accent: 'text-violet-300',
    title: 'Look up leave policy',
    prompt: 'How many annual, sick, and casual leaves do employees receive?',
  },
  {
    mode: 'analysis' as AssistantMode,
    badge: 'Problem Analysis',
    icon: BrainCircuit,
    accent: 'text-amber-300',
    title: 'Analyze a problem (Gemini)',
    prompt: 'Analyze step by step how to optimize an O(n²) array lookup algorithm into O(n)',
  },
  {
    mode: 'mcp' as AssistantMode,
    badge: 'WhatsApp MCP',
    icon: MessageCircle,
    accent: 'text-emerald-300',
    title: 'Draft a WhatsApp message',
    prompt: 'Send a WhatsApp message to Team saying I will join standup in 10 minutes',
  },
  {
    mode: 'mcp' as AssistantMode,
    badge: 'Gmail MCP',
    icon: Mail,
    accent: 'text-rose-300',
    title: 'Draft a Gmail email',
    prompt: 'Email alex@example.com about Friday sprint review saying please share the agenda',
  },
  {
    mode: 'mcp' as AssistantMode,
    badge: 'Instagram MCP',
    icon: Instagram,
    accent: 'text-pink-300',
    title: 'Draft an Instagram DM',
    prompt: 'DM @username on Instagram saying congrats on the launch!',
  },
];

export function ChatView({
  mode,
  config,
  onChangeMode,
  messages,
  drafts,
  tickets,
  isStreaming,
  onSend,
  onStop,
  onOpenVoice,
  onOpenSettings,
  onOpenHelpdesk,
  onUpdateDraft,
  onConfirmDraft,
  onCancelDraft,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.content, drafts.length]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  const submit = (text?: string, forceMode?: AssistantMode) => {
    const val = (text ?? input).trim();
    if (!val || isStreaming) return;
    if (text === undefined) setInput('');
    onSend(val, forceMode);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const draftById = new Map(drafts.map((d) => [d.id, d]));
  const ticketById = new Map(tickets.map((t) => [t.id, t]));
  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {!config.geminiConfigured && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Add your <code className="font-mono text-amber-200">GEMINI_API_KEY</code> for live Gemini streaming, Problem Analysis &amp; Gemini Live voice. Tickets, KB &amp; MCP drafts already work live.
                </span>
              </div>
              <button
                onClick={onOpenSettings}
                className="shrink-0 rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-300"
              >
                Add Key
              </button>
            </div>
          )}

          {isEmpty && (
            <div className="animate-in-soft rounded-3xl border border-slate-800/80 bg-gradient-to-br from-[#0e1526]/90 via-[#0a0f1c]/85 to-[#11121c]/85 p-6 sm:p-8">
              <div className="flex items-center gap-4">
                <BrandMark className="h-14 w-14 shrink-0" />
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-amber-300">
                    <Sparkles className="h-3 w-3" />
                    {mode === 'analysis' ? 'Problem Analysis Mode' : 'Real-Time AI Assistant'}
                  </div>
                  <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl text-gradient-boon">
                    {mode === 'analysis' ? 'Break down any problem step by step.' : 'Ask a question, get an answer like a boon.'}
                  </h1>
                </div>
              </div>

              <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {STARTER_CARDS.map((card) => (
                  <button
                    key={card.title}
                    onClick={() => {
                      onChangeMode(card.mode);
                      submit(card.prompt, card.mode);
                    }}
                    className="glass-card group rounded-2xl p-3.5 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1.5 text-[10.5px] font-semibold ${card.accent}`}>
                        <card.icon className="h-3.5 w-3.5" />
                        {card.badge}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-600 transition group-hover:text-cyan-300" />
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-white">{card.title}</p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{card.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`animate-in-soft flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && <BrandMark className="mt-1 h-8 w-8 shrink-0" />}

                <div className={`min-w-0 ${isUser ? 'max-w-[82%]' : 'flex-1 max-w-[92%]'}`}>
                  <div className={`mb-1 flex items-center gap-2 text-[10.5px] text-slate-500 ${isUser ? 'justify-end' : ''}`}>
                    <span className="font-semibold text-slate-400">{isUser ? 'You' : 'QELVARA'}</span>
                    {msg.viaVoice && (
                      <span className="inline-flex items-center gap-1 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[9.5px] font-medium text-cyan-300">
                        <Mic className="h-2.5 w-2.5" /> voice
                      </span>
                    )}
                    {!isUser && msg.model && (
                      <span className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-400">
                        {msg.model}
                      </span>
                    )}
                    <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>

                  {!isUser && msg.toolEvents && msg.toolEvents.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {msg.toolEvents.map((evt, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-mono text-[10px] ${
                            evt.status === 'awaiting_confirmation'
                              ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                              : evt.status === 'error'
                                ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                                : 'border-cyan-500/25 bg-cyan-500/8 text-cyan-200'
                          }`}
                        >
                          <Wrench className="h-2.5 w-2.5" />
                          {evt.name}: {evt.summary}
                        </span>
                      ))}
                    </div>
                  )}

                  <div
                    className={
                      isUser
                        ? 'rounded-2xl rounded-tr-sm border border-cyan-500/30 bg-gradient-to-br from-cyan-500/20 to-sky-600/15 px-4 py-2.5 text-sm leading-relaxed text-white'
                        : msg.error
                          ? 'rounded-2xl rounded-tl-sm border border-amber-500/40 bg-amber-500/10 px-4 py-3'
                          : 'rounded-2xl rounded-tl-sm border border-slate-800/90 bg-[#0c1220]/90 px-4 py-3'
                    }
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <>
                        <MarkdownContent content={msg.content} streaming={msg.streaming} />
                        {msg.errorCode === 'GEMINI_KEY_REQUIRED' && (
                          <button
                            onClick={onOpenSettings}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Configure GEMINI_API_KEY
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {!isUser && msg.ticketIds && msg.ticketIds.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {msg.ticketIds.map((tid) => {
                        const t = ticketById.get(tid);
                        if (!t) return null;
                        return (
                          <div key={tid} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <Ticket className="h-5 w-5 shrink-0 text-cyan-300" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-mono font-bold text-cyan-200">{t.id}</span>
                                  <span className="rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">{t.priority}</span>
                                  <span className="text-slate-400">{t.category} · {t.status}</span>
                                </div>
                                <p className="truncate text-xs font-medium text-white">{t.title}</p>
                              </div>
                            </div>
                            <button onClick={onOpenHelpdesk} className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/25">
                              Open Dashboard <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!isUser && msg.analysis && <AnalysisCard analysis={msg.analysis} />}

                  {!isUser && msg.draftIds && msg.draftIds.length > 0 && (
                    <div className="mt-2">
                      {msg.draftIds.map((did) => {
                        const d = draftById.get(did);
                        if (!d) return null;
                        return (
                          <DraftConfirmCard
                            key={d.id}
                            draft={d}
                            onUpdate={onUpdateDraft}
                            onConfirm={onConfirmDraft}
                            onCancel={onCancelDraft}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-800/75 bg-[#070b14]/90 px-4 pt-2.5 pb-4 backdrop-blur-xl sm:px-6">
        <div className="mx-auto max-w-4xl">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'chat', label: 'General' },
                { id: 'helpdesk', label: 'HR / IT Helpdesk' },
                { id: 'analysis', label: 'Problem Analysis' },
                { id: 'mcp', label: 'MCP Messaging' },
              ] as { id: AssistantMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => onChangeMode(m.id)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                  mode === m.id
                    ? 'border-cyan-400/50 bg-cyan-500/18 text-cyan-100'
                    : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-end gap-2 rounded-2xl border border-slate-700/70 bg-[#0d1322] p-2 shadow-xl shadow-black/30 focus-within:border-cyan-400/55">
            <button
              onClick={onOpenVoice}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900 text-cyan-300 transition hover:border-cyan-400/50 hover:bg-cyan-500/15"
              title="Start live voice conversation"
            >
              <Mic className="h-4 w-4" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                mode === 'helpdesk'
                  ? 'Ask about leave, salary, WiFi, password — or say "Create a ticket for..."'
                  : mode === 'analysis'
                    ? 'Paste any problem statement for live Gemini step-by-step analysis…'
                    : mode === 'mcp'
                      ? 'Say "Email name@domain.com about..." or "WhatsApp +91... saying..."'
                      : 'Ask QELVARA anything — real-time WebSocket streaming…'
              }
              className="max-h-36 flex-1 resize-none bg-transparent py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />

            {isStreaming ? (
              <button
                onClick={onStop}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-500/20 px-3.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/30"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                onClick={() => submit()}
                disabled={!input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-amber-500 text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
