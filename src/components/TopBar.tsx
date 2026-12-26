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
  chat: { title: 'Real-Time AI Assistant', subtitle: 'WebSocket Streaming · Helpdesk · Analysis · MCP' },
  helpdesk: { title: 'HR / IT Helpdesk', subtitle: 'Live ticket dashboard & instant policy lookup' },
  analysis: { title: 'Problem Analysis Mode', subtitle: 'Structured step-by-step reasoning & verification' },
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
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-800/75 bg-[#080c15]/80 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenSidebar}
          className="rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-slate-300 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate font-display text-sm font-semibold text-white sm:text-base">{info.title}</h2>
          <p className="hidden truncate text-[11px] text-slate-400 sm:block">{info.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {pendingDraftsCount > 0 && (
          <button
            onClick={onJumpToMcp}
            className="hidden items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25 md:inline-flex"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
            {pendingDraftsCount} draft{pendingDraftsCount > 1 ? 's' : ''} awaiting confirm
          </button>
        )}

        {/* Engine Pill */}
        <button
          onClick={onOpenSettings}
          className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition sm:inline-flex ${
            config.geminiConfigured
              ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
          }`}
          title="Click to configure Gemini API key & models"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${config.geminiConfigured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {config.geminiConfigured ? config.geminiModel : 'Local Engine'}
        </button>

        {/* WS Status Pill */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            wsConnected
              ? 'border-cyan-500/35 bg-cyan-500/12 text-cyan-200'
              : 'border-rose-500/35 bg-rose-500/12 text-rose-200'
          }`}
        >
          {wsConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          <span className="hidden md:inline">{wsConnected ? 'WS Live' : 'Offline'}</span>
        </span>

        {/* Voice Studio Button */}
        <button
          onClick={onOpenVoice}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-md shadow-cyan-500/15 transition hover:brightness-110"
        >
          <Mic className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Voice</span>
        </button>

        {/* Settings */}
        <button
          onClick={onOpenSettings}
          className="rounded-xl border border-slate-800 bg-slate-900/75 p-2 text-slate-300 transition hover:border-slate-600 hover:text-white"
          aria-label="Engine settings"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
