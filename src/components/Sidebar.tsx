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
  }[] = [
    { id: 'chat', label: 'QELVARA Chat', subtitle: 'Streaming & voice', icon: Sparkles },
    {
      id: 'helpdesk',
      label: 'HR / IT Helpdesk',
      subtitle: 'Tickets & policies',
      icon: Headphones,
      badge: openTicketsCount,
    },
    { id: 'analysis', label: 'Problem Analysis', subtitle: 'Step-by-step solver', icon: BrainCircuit },
    {
      id: 'mcp',
      label: 'MCP Plugin Hub',
      subtitle: 'Gmail · WhatsApp · IG',
      icon: Blocks,
      badge: pendingDraftsCount,
    },
  ];

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-[#231F27]/75 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[284px] shrink-0 flex-col border-r border-[#6B587C]/55 bg-[#362E3E] transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#6B587C]/45 px-5 py-5">
          <BrandLogo />
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[#C8C0D0] hover:bg-[#6B587C]/35 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pt-5 pb-3">
          <button
            onClick={() => {
              onNewConversation();
              onCloseMobile();
            }}
            className="gold-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold tracking-wide"
          >
            <Plus className="h-4 w-4" />
            New Conversation
          </button>
        </div>

        <nav className="space-y-1.5 px-4 py-3">
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C8C0D0]/75">
            Workspace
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
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 text-left transition ${
                  active
                    ? 'border-[#F3BF4C] bg-[#F3BF4C]/14 text-[#F7F5F9]'
                    : 'border-transparent text-[#C8C0D0] hover:border-[#6B587C]/60 hover:bg-[#6B587C]/25 hover:text-[#F7F5F9]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <item.icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#F3BF4C]' : 'text-[#C8C0D0]/80'}`} />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold">{item.label}</div>
                    <div className="truncate text-[11px] text-[#C8C0D0]/75">{item.subtitle}</div>
                  </div>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="shrink-0 rounded-full bg-[#F3BF4C] px-2 py-0.5 font-mono text-[10px] font-bold text-[#231F27]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-2 flex min-h-0 flex-1 flex-col border-t border-[#6B587C]/45 px-4 pt-4">
          <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C8C0D0]/75">
            Recent Threads
          </p>
          <div className="flex-1 space-y-1 overflow-y-auto pr-1">
            {conversations.length === 0 ? (
              <p className="px-2 py-3 text-xs text-[#C8C0D0]/70">No threads yet.</p>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === activeConversationId && (activeView === 'chat' || activeView === 'analysis');
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center justify-between gap-1 rounded-xl px-3 py-2.5 text-xs transition ${
                      isSelected
                        ? 'bg-[#2C2830] text-[#F7F5F9] border border-[#6B587C]/70'
                        : 'text-[#C8C0D0] border border-transparent hover:bg-[#6B587C]/25 hover:text-[#F7F5F9]'
                    }`}
                  >
                    <button
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <MessageSquare className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[#F3BF4C]' : 'opacity-65'}`} />
                      <span className="truncate">{conv.title}</span>
                    </button>
                    {conversations.length > 1 && (
                      <button
                        onClick={() => onDeleteConversation(conv.id)}
                        className="rounded p-1 text-[#C8C0D0]/70 opacity-0 transition hover:bg-[#6B587C]/45 hover:text-[#F3BF4C] group-hover:opacity-100"
                        aria-label="Delete thread"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="border-t border-[#6B587C]/45 bg-[#2C2830]/60 p-4">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C8C0D0]/75">
            MCP Connectors
          </p>
          <div className="grid grid-cols-3 gap-2">
            {plugins.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  onSelectView('mcp');
                  onCloseMobile();
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#6B587C]/55 bg-[#362E3E] py-1.5 text-[10.5px] font-medium text-[#F7F5F9] transition hover:border-[#F3BF4C]"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${p.enabled ? 'bg-[#F3BF4C]' : 'bg-[#6B587C]'}`} />
                {p.id === 'instagram' ? 'IG' : p.id === 'whatsapp' ? 'WA' : 'Mail'}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
