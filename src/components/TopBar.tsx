import { useState } from 'react';
import { Bell, Calendar, Menu, Search, User } from 'lucide-react';
import { HelpdeskTicket, MessageDraft } from '../types';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenSidebar: () => void;
  onOpenSettings: () => void;
  onJumpToTickets: () => void;
  onJumpToCompose: () => void;
  urgentTickets: HelpdeskTicket[];
  pendingDrafts: MessageDraft[];
}

export function TopBar({
  searchQuery,
  onSearchChange,
  onOpenSidebar,
  onOpenSettings,
  onJumpToTickets,
  onJumpToCompose,
  urgentTickets,
  pendingDrafts,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const alertCount = urgentTickets.length + pendingDrafts.length;

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <header className="relative z-20 flex h-[76px] shrink-0 items-center justify-between gap-4 border-b border-[#E7DACB] bg-[#FFF6E8] px-5 sm:px-8">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          className="rounded-xl border border-[#E7DACB] bg-[#FFFBF2] p-2.5 text-[#35251C] shadow-xs lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Pill Search Bar */}
        <div className="relative flex w-56 items-center sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#665043]" />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search anything…"
            className="w-full rounded-full border border-[#E7DACB] bg-[#FFFBF2] py-2.5 pr-12 pl-10 text-xs text-[#35251C] placeholder:text-[#665043]/70 shadow-[0_2px_10px_-4px_rgba(53,37,28,0.12)] focus:border-[#B59F8E] focus:outline-none"
          />
          <span className="pointer-events-none absolute right-3 rounded-md border border-[#E7DACB] bg-[#FFF6E8] px-1.5 py-0.5 font-mono text-[10px] text-[#665043]">
            ⌘K
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Notifications Bell */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E7DACB] bg-[#FFFBF2] text-[#35251C] shadow-xs transition hover:border-[#B59F8E]"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {alertCount > 0 && (
              <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#FFFBF2] bg-[#35251C]" />
            )}
          </button>

          {notifOpen && (
            <div className="animate-in-soft cream-card absolute right-0 mt-2 w-72 rounded-2xl p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#35251C]">Notifications</span>
                <span className="font-mono text-[10px] text-[#665043]">{alertCount} active</span>
              </div>
              {alertCount === 0 ? (
                <p className="py-3 text-xs text-[#665043]">All caught up — no urgent tickets or pending drafts.</p>
              ) : (
                <div className="space-y-2">
                  {pendingDrafts.slice(0, 3).map((d) => (
                    <button
                      key={d.id}
                      onClick={() => {
                        setNotifOpen(false);
                        onJumpToCompose();
                      }}
                      className="w-full rounded-xl bg-[#FFF6E8] px-3 py-2 text-left text-xs transition hover:bg-[#F5ECE0]"
                    >
                      <div className="font-semibold text-[#35251C] capitalize">{d.pluginId} draft awaiting review</div>
                      <div className="truncate text-[11px] text-[#665043]">{d.recipientName}</div>
                    </button>
                  ))}
                  {urgentTickets.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setNotifOpen(false);
                        onJumpToTickets();
                      }}
                      className="w-full rounded-xl bg-[#FFF6E8] px-3 py-2 text-left text-xs transition hover:bg-[#F5ECE0]"
                    >
                      <div className="font-semibold text-[#35251C]">{t.id} · Urgent</div>
                      <div className="truncate text-[11px] text-[#665043]">{t.title}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Date Pill */}
        <div className="hidden items-center gap-2 rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-4 py-2 text-xs font-medium text-[#35251C] shadow-xs sm:inline-flex">
          <Calendar className="h-3.5 w-3.5 text-[#665043]" />
          <span>{todayLabel}</span>
        </div>

        {/* Profile Button */}
        <button
          onClick={onOpenSettings}
          className="espresso-btn flex h-10 w-10 items-center justify-center rounded-full"
          title="Profile & Engine Settings"
          aria-label="Profile & Engine Settings"
        >
          <User className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
