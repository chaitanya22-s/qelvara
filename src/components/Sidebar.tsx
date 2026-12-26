import {
  AudioLines,
  History,
  Mail,
  MessageSquare,
  Plus,
  Settings,
  Ticket,
  X,
} from 'lucide-react';
import { ActiveView, PublicConfig } from '../types';
import { BrandLogo, BrandMark } from './BrandLogo';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
  openTicketsCount: number;
  pendingDraftsCount: number;
  wsConnected: boolean;
  config: PublicConfig;
}

export function Sidebar({
  open,
  onCloseMobile,
  activeView,
  onSelectView,
  onNewChat,
  onOpenSettings,
  openTicketsCount,
  pendingDraftsCount,
  wsConnected,
  config,
}: SidebarProps) {
  const menuItems: {
    id: ActiveView;
    label: string;
    icon: typeof MessageSquare;
    badge?: number;
  }[] = [
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'voice', label: 'Voice', icon: AudioLines },
    { id: 'tickets', label: 'Tickets', icon: Ticket, badge: openTicketsCount },
    { id: 'compose', label: 'Compose', icon: Mail, badge: pendingDraftsCount },
    { id: 'history', label: 'History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNav = (id: ActiveView) => {
    if (id === 'settings') {
      onOpenSettings();
    } else {
      onSelectView(id);
    }
    onCloseMobile();
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-[#35251C]/35 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[256px] shrink-0 flex-col justify-between border-r border-[#A68F7D] bg-[#B59F8E] px-4 py-6 transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Logo */}
          <div className="flex items-center justify-between px-2 pb-6">
            <BrandLogo />
            <button
              onClick={onCloseMobile}
              className="rounded-xl p-1.5 text-[#35251C] hover:bg-[#FFFBF2]/30 lg:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Espresso CTA */}
          <button
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="espresso-btn flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>

          {/* Menu */}
          <nav className="mt-6 space-y-1.5">
            {menuItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm transition ${
                    active
                      ? 'bg-[#FFFBF2] font-semibold text-[#35251C] shadow-[0_8px_20px_-10px_rgba(53,37,28,0.28)]'
                      : 'font-medium text-[#35251C]/90 hover:bg-[#FFFBF2]/30 hover:text-[#35251C]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <item.icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.8} />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#35251C] px-1.5 font-mono text-[10px] font-semibold text-[#FFFBF2]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Real Live Status Card (no fake usage numbers) */}
        <div className="space-y-3 pt-4">
          <div className="rounded-2xl border border-[#FFFBF2]/30 bg-[#FFFBF2]/18 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#35251C]">
              <span className={`h-2 w-2 rounded-full ${wsConnected && config.geminiConfigured ? 'bg-[#35251C]' : 'bg-[#FFFBF2]'}`} />
              <span>{config.geminiConfigured ? 'Gemini Connected' : 'Gemini Key Needed'}</span>
            </div>
            <p className="mt-1 truncate font-mono text-[11px] text-[#35251C]/80">
              {config.geminiConfigured ? config.geminiModel : 'Open Settings to connect'}
            </p>
            <button
              onClick={onOpenSettings}
              className="mt-2.5 text-[11px] font-semibold text-[#35251C] underline-offset-4 hover:underline"
            >
              Manage engine →
            </button>
          </div>

          <button
            onClick={onOpenSettings}
            className="flex w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition hover:bg-[#FFFBF2]/25"
          >
            <BrandMark className="h-9 w-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-[#35251C]">Workspace</div>
              <div className="truncate text-[11px] text-[#35251C]/75">
                {wsConnected ? 'Real-time sync active' : 'Reconnecting…'}
              </div>
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
