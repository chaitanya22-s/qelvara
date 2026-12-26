import {
  Blocks,
  BrainCircuit,
  Headphones,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ActiveView, Conversation, McpPluginManifest } from '../types';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  conversations: Conversation[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  openTicketsCount: number;
  pendingDraftsCount: number;
  plugins: McpPluginManifest[];
}

export function Sidebar({
  open,
  onCloseMobile,
  activeView,
  onSelectView,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  openTicketsCount,
  pendingDraftsCount,
  plugins,
}: SidebarProps) {
  const navItems: {
    id: ActiveView;
    label: string;
    subtitle: string;
    icon: typeof MessageSquare;
    badge?: number;
    badgeTone?: string;
  }[] = [
    { id: 'chat', label: 'QELVARA Chat', subtitle: 'Real-time streaming & voice', icon: Sparkles },
    {
      id: 'helpdesk',
      label: 'HR / IT Helpdesk',
      subtitle: 'Live tickets & policies',
      icon: Headphones,
      badge: openTicketsCount,
      badgeTone: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/35',
    },
    { id: 'analysis', label: 'Problem Analysis', subtitle: 'Step-by-step solver', icon: BrainCircuit },
    {
      id: 'mcp',
      label: 'MCP Plugin Hub',
      subtitle: 'Gmail · WhatsApp · IG',
      icon: Blocks,
      badge: pendingDraftsCount,
      badgeTone: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
    },
  ];

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] shrink-0 flex-col border-r border-slate-800/80 bg-[#080c15]/96 backdrop-blur-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/70 px-4 py-4">
          <BrandLogo />
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="px-3 pt-3 pb-2">
          <button
            onClick={() => {
              onNewConversation();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-gradient-to-r from-cyan-500/15 to-amber-500/10 px-3 py-2.5 text-xs font-semibold text-white transition hover:border-cyan-400/60 hover:from-cyan-500/22 hover:to-amber-500/18"
          >
            <Plus className="h-3.5 w-3.5 text-cyan-300" />
            New Conversation
          </button>
        </div>

        {/* Primary Modes */}
        <nav className="space-y-1 px-3 py-2">
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Workspace Modes
          </p>
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-cyan-500/35 bg-slate-800/75 text-white shadow-sm'
                    : 'border-transparent text-slate-400 hover:bg-slate-900/70 hover:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <item.icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-500'}`} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{item.label}</div>
                    <div className="truncate text-[10.5px] text-slate-500">{item.subtitle}</div>
                  </div>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${item.badgeTone}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Conversations History */}
        <div className="mt-2 flex min-h-0 flex-1 flex-col border-t border-slate-800/70 px-3 pt-3">
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Recent Threads
          </p>
          <div className="flex-1 space-y-1 overflow-y-auto pr-1">
            {conversations.map((conv) => {
              const isSelected = conv.id === activeConversationId && (activeView === 'chat' || activeView === 'analysis');
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition ${
                    isSelected ? 'bg-slate-800/80 text-white' : 'text-slate-400 hover:bg-slate-900/70 hover:text-slate-200'
                  }`}
                >
                  <button
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    <span className="truncate">{conv.title}</span>
                  </button>
                  {conversations.length > 1 && (
                    <button
                      onClick={() => onDeleteConversation(conv.id)}
                      className="rounded p-1 text-slate-500 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100"
                      aria-label="Delete thread"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* MCP Mini Status Footer */}
        <div className="border-t border-slate-800/70 bg-slate-950/50 p-3">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            MCP Connectors
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {plugins.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  onSelectView('mcp');
                  onCloseMobile();
                }}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 py-1 text-[10px] font-medium capitalize text-slate-300 transition hover:border-slate-600"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${p.enabled ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                {p.id === 'instagram' ? 'IG' : p.id === 'whatsapp' ? 'WA' : 'Mail'}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
