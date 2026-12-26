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
    title: 'Create an IT ticket',
    prompt: 'Create an urgent IT ticket — conference room WiFi keeps disconnecting during calls',
  },
  {
    mode: 'helpdesk' as AssistantMode,
    badge: 'HR Policy',
    icon: Ticket,
    title: 'Check leave policy',
    prompt: 'How many annual, sick, and casual leaves do employees receive?',
  },
  {
    mode: 'analysis' as AssistantMode,
    badge: 'Problem Analysis',
    icon: BrainCircuit,
    title: 'Step-by-step analysis',
    prompt: 'Analyze step by step how to optimize an O(n²) array lookup algorithm into O(n)',
  },
  {
    mode: 'mcp' as AssistantMode,
    badge: 'WhatsApp MCP',
    icon: MessageCircle,
    title: 'Draft a WhatsApp message',
    prompt: 'Send a WhatsApp message to Team saying I will join standup in 10 minutes',
  },
  {
    mode: 'mcp' as AssistantMode,
    badge: 'Gmail MCP',
    icon: Mail,
    title: 'Draft a Gmail email',
    prompt: 'Email alex@example.com about Friday sprint review saying please share the agenda',
  },
  {
    mode: 'mcp' as AssistantMode,
    badge: 'Instagram MCP',
    icon: Instagram,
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
      <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {!config.geminiConfigured && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F3BF4C]/70 bg-[#362E3E] px-5 py-4 text-xs text-[#F7F5F9]">
              <div className="flex items-center gap-3">
                <KeyRound className="h-4 w-4 shrink-0 text-[#F3BF4C]" />
                <span className="text-[#C8C0D0]">
                  Add your <code className="font-mono text-[#F3BF4C]">GEMINI_API_KEY</code> for live Gemini streaming, Problem Analysis, and Gemini Live voice.
                </span>
              </div>
              <button
                onClick={onOpenSettings}
                className="gold-btn shrink-0 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Add Key
              </button>
            </div>
          )}

          {isEmpty && (
            <div className="animate-in-soft py-4">
              <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                <BrandMark className="h-14 w-14 shrink-0" />
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6B587C] bg-[#362E3E] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">
                    <Sparkles className="h-3 w-3" />
                    {mode === 'analysis' ? 'Problem Analysis' : 'Real-Time AI Assistant'}
                  </span>
                  <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F7F5F9] sm:text-[34px]">
                    {mode === 'analysis'
                      ? 'Break down any problem step by step.'
                      : 'Ask a question, get an answer like a boon.'}
                  </h1>
                </div>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {STARTER_CARDS.map((card) => (
                  <button
                    key={card.title}
                    onClick={() => {
                      onChangeMode(card.mode);
                      submit(card.prompt, card.mode);
                    }}
                    className="glass-card group rounded-2xl p-5 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F3BF4C]">
                        <card.icon className="h-3.5 w-3.5" />
                        {card.badge}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#C8C0D0]/60 transition group-hover:text-[#F3BF4C]" />
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-[#F7F5F9]">{card.title}</p>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#C8C0D0]">{card.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`animate-in-soft flex gap-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && <BrandMark className="mt-1 h-8 w-8 shrink-0" />}

                <div className={`min-w-0 ${isUser ? 'max-w-[82%]' : 'flex-1 max-w-[92%]'}`}>
                  <div className={`mb-1.5 flex items-center gap-2 text-[11px] text-[#C8C0D0]/80 ${isUser ? 'justify-end' : ''}`}>
                    <span className="font-semibold text-[#F7F5F9]">{isUser ? 'You' : 'QELVARA'}</span>
                    {msg.viaVoice && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#6B587C]/60 bg-[#362E3E] px-1.5 py-0.5 text-[10px] text-[#F3BF4C]">
                        <Mic className="h-2.5 w-2.5" /> voice
                      </span>
                    )}
                    {!isUser && msg.model && (
                      <span className="rounded-md bg-[#362E3E] px-1.5 py-0.5 font-mono text-[10px] text-[#C8C0D0]">
                        {msg.model}
                      </span>
                    )}
                    <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>

                  {!isUser && msg.toolEvents && msg.toolEvents.length > 0 && (
                    <div className="mb-2.5 flex flex-wrap gap-2">
                      {msg.toolEvents.map((evt, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10.5px] ${
                            evt.status === 'awaiting_confirmation' || evt.status === 'error'
                              ? 'border-[#F3BF4C]/70 bg-[#F3BF4C]/12 text-[#F3BF4C]'
                              : 'border-[#6B587C]/70 bg-[#362E3E] text-[#C8C0D0]'
                          }`}
                        >
                          <Wrench className="h-3 w-3" />
                          {evt.name}: {evt.summary}
                        </span>
                      ))}
                    </div>
                  )}

                  <div
                    className={
                      isUser
                        ? 'rounded-2xl rounded-tr-sm border border-[#6B587C] bg-[#6B587C]/45 px-5 py-3.5 text-sm leading-relaxed text-[#F7F5F9]'
                        : msg.error
                          ? 'rounded-2xl rounded-tl-sm border border-[#F3BF4C] bg-[#362E3E] px-5 py-4'
                          : 'rounded-2xl rounded-tl-sm border border-[#6B587C]/55 bg-[#362E3E]/85 px-5 py-4'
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
                            className="gold-btn mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Configure GEMINI_API_KEY
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {!isUser && msg.ticketIds && msg.ticketIds.length > 0 && (
                    <div className="mt-3 space-y-2.5">
                      {msg.ticketIds.map((tid) => {
                        const t = ticketById.get(tid);
                        if (!t) return null;
                        return (
                          <div key={tid} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#6B587C] bg-[#362E3E] px-5 py-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                              <Ticket className="h-5 w-5 shrink-0 text-[#F3BF4C]" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-mono font-bold text-[#F3BF4C]">{t.id}</span>
                                  <span className="rounded bg-[#2C2830] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#F7F5F9]">
                                    {t.priority}
                                  </span>
                                  <span className="text-[#C8C0D0]">{t.category} · {t.status}</span>
                                </div>
                                <p className="mt-0.5 truncate text-xs font-medium text-[#F7F5F9]">{t.title}</p>
                              </div>
                            </div>
                            <button onClick={onOpenHelpdesk} className="gold-btn inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold">
                              Open Dashboard <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!isUser && msg.analysis && <AnalysisCard analysis={msg.analysis} />}

                  {!isUser && msg.draftIds && msg.draftIds.length > 0 && (
                    <div className="mt-3">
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

      {/* Composer */}
      <div className="shrink-0 border-t border-[#6B587C]/45 bg-[#2C2830] px-5 pt-4 pb-5 sm:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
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
                className={`rounded-full border px-3.5 py-1 text-[11px] font-semibold transition ${
                  mode === m.id
                    ? 'border-[#F3BF4C] bg-[#F3BF4C] text-[#231F27]'
                    : 'border-[#6B587C]/60 bg-[#362E3E] text-[#C8C0D0] hover:border-[#F3BF4C]/70 hover:text-[#F7F5F9]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-end gap-2.5 rounded-2xl border border-[#6B587C]/75 bg-[#362E3E] p-2.5 transition focus-within:border-[#F3BF4C]">
            <button
              onClick={onOpenVoice}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#6B587C] bg-[#2C2830] text-[#F3BF4C] transition hover:border-[#F3BF4C]"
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
                  ? 'Ask about leave, salary, WiFi, password — or create a ticket…'
                  : mode === 'analysis'
                    ? 'Paste a problem statement for step-by-step analysis…'
                    : mode === 'mcp'
                      ? 'Say "Email name@domain.com…" or "WhatsApp +91…"'
                      : 'Ask QELVARA anything…'
              }
              className="max-h-36 flex-1 resize-none bg-transparent py-2.5 text-sm text-[#F7F5F9] placeholder:text-[#C8C0D0]/65 focus:outline-none"
            />

            {isStreaming ? (
              <button
                onClick={onStop}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#F3BF4C] bg-[#231F27] px-4 text-xs font-semibold text-[#F3BF4C] transition hover:bg-[#6B587C]/30"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                onClick={() => submit()}
                disabled={!input.trim()}
                className="gold-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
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
