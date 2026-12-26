import { Menu, Mic, Settings, Wifi, WifiOff } from 'lucide-react';
import { ActiveView, PublicConfig } from '../types';

interface TopBarProps {
  activeView: ActiveView;
  wsConnected: boolean;
  config: PublicConfig;
  pendingDraftsCount: number;
  onOpenSidebar: () => void;
  onOpenVoice: () => void;
  onOpenSettings: () => void;
  onJumpToMcp: () => void;
}

const VIEW_LABELS: Record<ActiveView, { title: string; subtitle: string }> = {
  chat: { title: 'QELVARA Chat', subtitle: 'Real-time WebSocket streaming & Gemini intelligence' },
  helpdesk: { title: 'HR / IT Helpdesk', subtitle: 'Live ticket dashboard & editable policy base' },
  analysis: { title: 'Problem Analysis', subtitle: 'Structured step-by-step reasoning' },
  mcp: { title: 'MCP Plugin Hub', subtitle: 'Gmail · WhatsApp · Instagram confirmation gate' },
};

export function TopBar({
  activeView,
  wsConnected,
  config,
  pendingDraftsCount,
  onOpenSidebar,
  onOpenVoice,
  onOpenSettings,
  onJumpToMcp,
}: TopBarProps) {
  const info = VIEW_LABELS[activeView];
  return (
    <header className="flex h-[72px] shrink-0 items-center justify-between gap-4 border-b border-[#6B587C]/45 bg-[#2C2830] px-5 sm:px-8">
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          onClick={onOpenSidebar}
          className="rounded-xl border border-[#6B587C]/60 bg-[#362E3E] p-2 text-[#F7F5F9] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-semibold tracking-tight text-[#F7F5F9] sm:text-lg">
            {info.title}
          </h2>
          <p className="hidden truncate text-xs text-[#C8C0D0]/85 sm:block">{info.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {pendingDraftsCount > 0 && (
          <button
            onClick={onJumpToMcp}
            className="hidden items-center gap-2 rounded-full border border-[#F3BF4C] bg-[#F3BF4C]/12 px-3.5 py-1.5 text-[11px] font-semibold text-[#F3BF4C] transition hover:bg-[#F3BF4C]/22 md:inline-flex"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#F3BF4C] animate-pulse" />
            {pendingDraftsCount} draft{pendingDraftsCount > 1 ? 's' : ''} to confirm
          </button>
        )}

        <button
          onClick={onOpenSettings}
          className={`hidden items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-medium transition sm:inline-flex ${
            config.geminiConfigured
              ? 'border-[#6B587C] bg-[#362E3E] text-[#F7F5F9] hover:border-[#F3BF4C]'
              : 'border-[#F3BF4C] bg-[#F3BF4C]/15 text-[#F3BF4C]'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${config.geminiConfigured ? 'bg-[#F3BF4C]' : 'bg-[#C8C0D0]'}`} />
          {config.geminiConfigured ? config.geminiModel : 'Add Gemini Key'}
        </button>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
            wsConnected
              ? 'border-[#6B587C]/70 bg-[#362E3E] text-[#C8C0D0]'
              : 'border-[#F3BF4C]/70 bg-[#231F27] text-[#F3BF4C]'
          }`}
        >
          {wsConnected ? <Wifi className="h-3 w-3 text-[#F3BF4C]" /> : <WifiOff className="h-3 w-3 text-[#F3BF4C]" />}
          <span className="hidden md:inline">{wsConnected ? 'Live' : 'Offline'}</span>
        </span>

        <button
          onClick={onOpenVoice}
          className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <Mic className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Voice</span>
        </button>

        <button
          onClick={onOpenSettings}
          className="rounded-xl border border-[#6B587C]/60 bg-[#362E3E] p-2.5 text-[#C8C0D0] transition hover:border-[#F3BF4C] hover:text-[#F3BF4C]"
          aria-label="Engine settings"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
