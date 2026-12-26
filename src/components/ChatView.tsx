import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  KeyRound,
  Mic,
  RotateCcw,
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
  messages: ChatMessage[];
  drafts: MessageDraft[];
  tickets: HelpdeskTicket[];
  isStreaming: boolean;
  onChangeMode: (m: AssistantMode) => void;
  onSend: (prompt: string, forceMode?: AssistantMode) => void;
  onStop: () => void;
  onBackHome: () => void;
  onOpenVoice: () => void;
  onOpenSettings: () => void;
  onOpenTickets: () => void;
  onUpdateDraft: (
    id: string,
    updates: { recipientName?: string; recipientTarget?: string; subject?: string; body?: string }
  ) => Promise<void>;
  onConfirmDraft: (id: string) => Promise<{ draft: MessageDraft; note: string }>;
  onCancelDraft: (id: string) => Promise<void>;
}

export function ChatView({
  mode,
  config,
  messages,
  drafts,
  tickets,
  isStreaming,
  onChangeMode,
  onSend,
  onStop,
  onBackHome,
  onOpenVoice,
  onOpenSettings,
  onOpenTickets,
  onUpdateDraft,
  onConfirmDraft,
  onCancelDraft,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.content, drafts.length]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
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

  const lastUserPromptFor = (idx: number) => {
    for (let j = idx - 1; j >= 0; j--) {
      if (messages[j].role === 'user') return messages[j].content;
    }
    return null;
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col px-4 py-6 sm:px-8">
      <div className="cream-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7DACB] px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFF6E8] px-3 py-1 text-xs font-medium text-[#35251C] transition hover:bg-[#F5ECE0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Overview
            </button>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#B59F8E]" />
              <span className="font-display text-lg font-semibold text-[#35251C]">AI Chat</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'chat', label: 'General' },
                { id: 'analysis', label: 'Analysis' },
                { id: 'helpdesk', label: 'Tickets' },
                { id: 'mcp', label: 'Compose' },
              ] as { id: AssistantMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => onChangeMode(m.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  mode === m.id
                    ? 'bg-[#35251C] text-[#FFFBF2]'
                    : 'bg-[#FFF6E8] text-[#665043] hover:text-[#35251C]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stream */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          <div className="space-y-6">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const retryPrompt = !isUser ? lastUserPromptFor(idx) : null;
              return (
                <div
                  key={msg.id}
                  className={`animate-in-soft flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && <BrandMark className="mt-0.5 h-9 w-9 shrink-0" />}

                  <div className={`min-w-0 ${isUser ? 'max-w-[78%]' : 'flex-1 max-w-[88%]'}`}>
                    <div className={`mb-1.5 flex items-center gap-2 text-[11px] text-[#665043] ${isUser ? 'justify-end' : ''}`}>
                      <span className="font-semibold text-[#35251C]">{isUser ? 'You' : 'Qelvara'}</span>
                      <span>
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {msg.viaVoice && (
                        <span className="rounded-full bg-[#F5ECE0] px-2 py-0.5 text-[10px] font-medium text-[#35251C]">
                          voice
                        </span>
                      )}
                      {!isUser && msg.model && (
                        <span className="rounded-full bg-[#FFF6E8] px-2 py-0.5 font-mono text-[10px] text-[#665043]">
                          {msg.model}
                        </span>
                      )}
                    </div>

                    {!isUser && msg.toolEvents && msg.toolEvents.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {msg.toolEvents.map((evt, eIdx) => (
                          <span
                            key={eIdx}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFF6E8] px-2.5 py-0.5 font-mono text-[10px] text-[#665043]"
                          >
                            <Wrench className="h-2.5 w-2.5 text-[#35251C]" />
                            {evt.name}: {evt.summary}
                          </span>
                        ))}
                      </div>
                    )}

                    <div
                      className={
                        isUser
                          ? 'rounded-2xl rounded-tr-sm bg-[#B59F8E] px-5 py-3.5 text-sm leading-relaxed text-[#35251C]'
                          : msg.error
                            ? 'rounded-2xl rounded-tl-sm border border-[#B59F8E] bg-[#FFF6E8] px-5 py-4'
                            : 'rounded-2xl rounded-tl-sm border border-[#E7DACB] bg-[#F5ECE0] px-5 py-4'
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
                              className="espresso-btn mt-3.5 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Add GEMINI_API_KEY
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {!isUser && !msg.streaming && (
                      <div className="mt-2 flex items-center gap-3 pl-1 text-[11px] text-[#665043]">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(msg.content).catch(() => {});
                            setCopiedId(msg.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="inline-flex items-center gap-1 transition hover:text-[#35251C]"
                        >
                          {copiedId === msg.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedId === msg.id ? 'Copied' : 'Copy'}
                        </button>
                        {retryPrompt && (
                          <button
                            onClick={() => submit(retryPrompt, msg.mode)}
                            disabled={isStreaming}
                            className="inline-flex items-center gap-1 transition hover:text-[#35251C] disabled:opacity-40"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Regenerate
                          </button>
                        )}
                      </div>
                    )}

                    {!isUser && msg.ticketIds && msg.ticketIds.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {msg.ticketIds.map((tid) => {
                          const t = ticketById.get(tid);
                          if (!t) return null;
                          return (
                            <div
                              key={tid}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <Ticket className="h-4 w-4 shrink-0 text-[#35251C]" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 text-xs">
                                    <span className="font-mono font-bold text-[#35251C]">{t.id}</span>
                                    <span className="rounded-full bg-[#35251C] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#FFFBF2]">
                                      {t.priority}
                                    </span>
                                    <span className="text-[#665043]">{t.category} · {t.status}</span>
                                  </div>
                                  <p className="truncate text-xs font-medium text-[#35251C]">{t.title}</p>
                                </div>
                              </div>
                              <button
                                onClick={onOpenTickets}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#35251C] hover:underline"
                              >
                                View ticket <ArrowUpRight className="h-3.5 w-3.5" />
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

        {/* Bottom Input Bar */}
        <div className="border-t border-[#E7DACB] bg-[#FFFBF2] px-5 py-4 sm:px-7">
          {!config.geminiConfigured && (
            <p className="mb-2 text-[11px] text-[#665043]">
              Tip: add your <code className="font-mono text-[#35251C]">GEMINI_API_KEY</code> in Settings for live Gemini streaming replies.
            </p>
          )}
          <div className="flex items-end gap-2.5 rounded-full border border-[#E7DACB] bg-[#FFF6E8] p-1.5 pl-5 focus-within:border-[#B59F8E]">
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
                    ? 'Describe a problem for step-by-step Gemini analysis…'
                    : mode === 'mcp'
                      ? 'Tell QELVARA who to email, WhatsApp, or DM on Instagram…'
                      : 'Ask Qelvara anything…'
              }
              className="max-h-32 flex-1 resize-none bg-transparent py-2.5 text-sm text-[#35251C] placeholder:text-[#665043]/70 focus:outline-none"
            />
            <button
              onClick={onOpenVoice}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E7DACB] bg-[#FFFBF2] text-[#35251C] transition hover:bg-[#F5ECE0]"
              title="Voice Assistant"
            >
              <Mic className="h-4 w-4" />
            </button>
            {isStreaming ? (
              <button
                onClick={onStop}
                className="espresso-btn flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop
              </button>
            ) : (
              <button
                onClick={() => submit()}
                disabled={!input.trim()}
                className="espresso-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                aria-label="Send message"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
