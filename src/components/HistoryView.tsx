import { ArrowUpRight, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { Conversation } from '../types';

interface HistoryViewProps {
  conversations: Conversation[];
  searchQuery: string;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
}

export function HistoryView({
  conversations,
  searchQuery,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
}: HistoryViewProps) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = conversations.filter(
    (c) =>
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.messages.some((m) => m.content.toLowerCase().includes(q))
  );

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-6 overflow-y-auto px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#35251C]">History</h1>
          <p className="mt-1 text-sm text-[#665043]">
            Browse and resume your real saved conversations.
          </p>
        </div>
        <button
          onClick={onNewChat}
          className="espresso-btn inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="cream-card rounded-3xl p-12 text-center">
          <MessageSquare className="mx-auto h-7 w-7 text-[#B59F8E]" />
          <p className="mt-3 text-sm font-medium text-[#35251C]">
            {conversations.length === 0 ? 'No conversations yet.' : 'No threads match your search.'}
          </p>
          <p className="mt-1 text-xs text-[#665043]">Start a new chat to begin talking with QELVARA.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((conv) => {
            const lastMsg = conv.messages[conv.messages.length - 1];
            return (
              <div
                key={conv.id}
                className="cream-card cream-card-interactive flex flex-col justify-between rounded-3xl p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5ECE0] text-[#35251C]">
                        <MessageSquare className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-sm text-[#35251C]">{conv.title}</h3>
                        <p className="text-[11px] text-[#665043]">
                          {conv.messages.length} message{conv.messages.length === 1 ? '' : 's'} ·{' '}
                          {new Date(conv.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => onDeleteConversation(conv.id)}
                      className="rounded-lg p-1.5 text-[#665043]/60 transition hover:bg-[#F5ECE0] hover:text-[#35251C]"
                      title="Delete conversation"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#665043]">
                    {lastMsg ? lastMsg.content.slice(0, 140) : 'Empty conversation — click to open.'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E7DACB] pt-3">
                  <span className="rounded-full bg-[#F5ECE0] px-2.5 py-0.5 text-[10.5px] font-medium capitalize text-[#665043]">
                    {conv.mode}
                  </span>
                  <button
                    onClick={() => onSelectConversation(conv.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#35251C] hover:underline"
                  >
                    Open <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
