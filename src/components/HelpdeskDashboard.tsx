import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Headphones,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { HelpdeskTicket, KbArticle, TicketCategory, TicketPriority, TicketStatus } from '../types';

interface HelpdeskDashboardProps {
  tickets: HelpdeskTicket[];
  kb: KbArticle[];
  flashedTicketIds: Set<string>;
  onCreateTicket: (payload: {
    title: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    requester: string;
  }) => Promise<void>;
  onUpdateTicket: (
    id: string,
    updates: { status?: TicketStatus; priority?: TicketPriority; title?: string; description?: string; assignee?: string }
  ) => Promise<void>;
  onDeleteTicket: (id: string) => Promise<void>;
  onCreateKbArticle: (payload: Omit<KbArticle, 'id'>) => Promise<void>;
  onDeleteKbArticle: (id: string) => Promise<void>;
  onAskHelpdesk: (question: string) => void;
}

const PRIORITY_STYLE: Record<TicketPriority, string> = {
  low: 'border-slate-600/50 bg-slate-800/70 text-slate-300',
  medium: 'border-sky-500/35 bg-sky-500/12 text-sky-300',
  high: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  urgent: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
};

const STATUS_STYLE: Record<TicketStatus, string> = {
  open: 'border-cyan-500/35 bg-cyan-500/12 text-cyan-200',
  in_progress: 'border-amber-500/40 bg-amber-500/12 text-amber-200',
  resolved: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200',
  closed: 'border-slate-600/40 bg-slate-800/60 text-slate-400',
};

export function HelpdeskDashboard({
  tickets,
  kb,
  flashedTicketIds,
  onCreateTicket,
  onUpdateTicket,
  onDeleteTicket,
  onCreateKbArticle,
  onDeleteKbArticle,
  onAskHelpdesk,
}: HelpdeskDashboardProps) {
  const [filter, setFilter] = useState<'all' | 'HR' | 'IT' | 'open' | 'in_progress' | 'resolved'>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategory>('IT');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [requester, setRequester] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [kbModalOpen, setKbModalOpen] = useState(false);
  const [kbTitle, setKbTitle] = useState('');
  const [kbSummary, setKbSummary] = useState('');
  const [kbCat, setKbCat] = useState<TicketCategory>('IT');
  const [kbTopic, setKbTopic] = useState<KbArticle['topic']>('Other');
  const [kbKeywords, setKbKeywords] = useState('');
  const [kbError, setKbError] = useState<string | null>(null);

  const openCount = tickets.filter((t) => t.status === 'open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'in_progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;
  const urgentCount = tickets.filter((t) => t.priority === 'urgent' && t.status !== 'resolved' && t.status !== 'closed').length;

  const filtered = tickets.filter((t) => {
    const matchesFilter =
      filter === 'all' ? true : filter === 'HR' || filter === 'IT' ? t.category === filter : t.status === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.id.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.requester.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 2 || description.trim().length < 2) {
      setFormError('Enter a clear title and description.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateTicket({
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        requester: requester.trim() || 'Workspace User',
      });
      setTitle('');
      setDescription('');
      setRequester('');
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateKb = async (e: React.FormEvent) => {
    e.preventDefault();
    setKbError(null);
    if (!kbTitle.trim() || !kbSummary.trim()) {
      setKbError('Title and summary are required.');
      return;
    }
    try {
      await onCreateKbArticle({
        category: kbCat,
        topic: kbTopic,
        title: kbTitle.trim(),
        summary: kbSummary.trim(),
        steps: [kbSummary.trim()],
        keywords: kbKeywords
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean),
        slaNote: 'Standard SLA applies.',
      });
      setKbTitle('');
      setKbSummary('');
      setKbKeywords('');
      setKbModalOpen(false);
    } catch (err) {
      setKbError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-5 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
            <Headphones className="h-3.5 w-3.5" />
            Live HR &amp; IT Helpdesk
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              WS LIVE
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Support Ticket Dashboard</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Real persistent tickets synced instantly over WebSocket across all open tabs.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-cyan-500/15 transition hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          New Support Ticket
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Open Queue', value: openCount, icon: Clock, tone: 'text-cyan-300 border-cyan-500/20' },
          { label: 'In Progress', value: inProgressCount, icon: Activity, tone: 'text-amber-300 border-amber-500/20' },
          { label: 'Active Urgent', value: urgentCount, icon: AlertCircle, tone: 'text-rose-300 border-rose-500/25' },
          { label: 'Resolved', value: resolvedCount, icon: CheckCircle2, tone: 'text-emerald-300 border-emerald-500/20' },
        ].map((kpi) => (
          <div key={kpi.label} className={`glass-card rounded-2xl border p-4 ${kpi.tone}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{kpi.label}</span>
              <kpi.icon className="h-4 w-4 opacity-85" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-white">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${tickets.length})` },
                  { id: 'HR', label: 'HR' },
                  { id: 'IT', label: 'IT' },
                  { id: 'open', label: 'Open' },
                  { id: 'in_progress', label: 'In Progress' },
                  { id: 'resolved', label: 'Resolved' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  onClick={() => setFilter(chip.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    filter === chip.id
                      ? 'border-cyan-400/50 bg-cyan-500/18 text-cyan-100'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tickets…"
                className="w-44 rounded-full border border-slate-800 bg-slate-900/70 py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {filtered.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
                {tickets.length === 0
                  ? 'No tickets yet. Create one with "New Support Ticket" above or ask QELVARA in Chat/Voice.'
                  : 'No tickets match your current filter/search.'}
              </div>
            ) : (
              filtered.map((ticket) => (
                <div
                  key={ticket.id}
                  className={`glass-card animate-in-soft rounded-2xl p-4 ${
                    flashedTicketIds.has(ticket.id) ? 'ticket-flash' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-cyan-300">{ticket.id}</span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            ticket.category === 'HR'
                              ? 'border-violet-500/35 bg-violet-500/15 text-violet-200'
                              : 'border-cyan-500/30 bg-cyan-500/12 text-cyan-200'
                          }`}
                        >
                          {ticket.category} · {ticket.topic}
                        </span>
                        <span className="text-[11px] text-slate-500">SLA: {ticket.slaTarget}</span>
                      </div>
                      <h3 className="mt-1.5 font-medium text-white">{ticket.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{ticket.description}</p>
                    </div>

                    <button
                      onClick={() => onDeleteTicket(ticket.id)}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
                      title="Delete ticket"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                    <div className="text-[11px] text-slate-400">
                      Requester: <span className="text-slate-200">{ticket.requester}</span> · Assigned:{' '}
                      <span className="text-slate-200">{ticket.assignee}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={ticket.priority}
                        onChange={(e) => onUpdateTicket(ticket.id, { priority: e.target.value as TicketPriority })}
                        aria-label="Ticket priority"
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold uppercase focus:outline-none ${PRIORITY_STYLE[ticket.priority]}`}
                      >
                        <option value="low" className="bg-slate-950 text-slate-200">Low</option>
                        <option value="medium" className="bg-slate-950 text-sky-300">Medium</option>
                        <option value="high" className="bg-slate-950 text-amber-300">High</option>
                        <option value="urgent" className="bg-slate-950 text-rose-300">Urgent</option>
                      </select>

                      <select
                        value={ticket.status}
                        onChange={(e) => onUpdateTicket(ticket.id, { status: e.target.value as TicketStatus })}
                        aria-label="Ticket status"
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold focus:outline-none ${STATUS_STYLE[ticket.status]}`}
                      >
                        <option value="open" className="bg-slate-950 text-cyan-200">Open</option>
                        <option value="in_progress" className="bg-slate-950 text-amber-200">In Progress</option>
                        <option value="resolved" className="bg-slate-950 text-emerald-200">Resolved</option>
                        <option value="closed" className="bg-slate-950 text-slate-400">Closed</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Editable Policy Knowledge Base */}
        <aside className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <BookOpen className="h-3.5 w-3.5" />
              Policy Knowledge Base
            </div>
            <button
              onClick={() => setKbModalOpen(true)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] text-slate-200 hover:border-cyan-400/50"
            >
              + Add
            </button>
          </div>
          <div className="space-y-2.5">
            {kb.map((article) => (
              <div key={article.id} className="glass-card rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-cyan-300">
                    {article.category} · {article.topic}
                  </span>
                  <button
                    onClick={() => onDeleteKbArticle(article.id)}
                    className="rounded p-0.5 text-slate-600 hover:text-rose-300"
                    title="Delete article"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <h4 className="mt-1 text-xs font-semibold text-white">{article.title}</h4>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{article.summary}</p>
                <button
                  onClick={() => onAskHelpdesk(`Tell me about our ${article.topic.toLowerCase()} policy (${article.category})`)}
                  className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300 transition hover:text-amber-200"
                >
                  <MessageSquare className="h-3 w-3" />
                  Ask QELVARA
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Create Ticket Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleSubmit} className="animate-in-soft w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-[#0d1322] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-white">Create Support Ticket</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Summary Title</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Office WiFi disconnects on 4th floor" className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white">
                    <option value="IT">IT Support</option>
                    <option value="HR">HR &amp; Payroll</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Priority</label>
                  <select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Requester</label>
                <input value={requester} onChange={(e) => setRequester(e.target.value)} placeholder="Your name" className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Details</label>
                <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue…" className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white" />
              </div>
              {formError && <p className="text-xs text-rose-300">{formError}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-800 px-5 py-3">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800">Cancel</button>
              <button type="submit" disabled={submitting} className="rounded-xl bg-gradient-to-r from-cyan-500 to-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50">
                {submitting ? 'Creating…' : 'Create Ticket'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add KB Article Modal */}
      {kbModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreateKb} className="animate-in-soft w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-[#0d1322] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-white">Add Policy Article</h2>
              <button type="button" onClick={() => setKbModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <select value={kbCat} onChange={(e) => setKbCat(e.target.value as TicketCategory)} className="rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-white">
                  <option value="IT">IT</option>
                  <option value="HR">HR</option>
                </select>
                <select value={kbTopic} onChange={(e) => setKbTopic(e.target.value as KbArticle['topic'])} className="rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-white">
                  <option value="Leave">Leave</option>
                  <option value="Salary">Salary</option>
                  <option value="WiFi">WiFi</option>
                  <option value="Password">Password</option>
                  <option value="VPN">VPN</option>
                  <option value="Hardware">Hardware</option>
                  <option value="Benefits">Benefits</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <input required placeholder="Article title" value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-white" />
              <textarea required rows={3} placeholder="Policy summary / instructions" value={kbSummary} onChange={(e) => setKbSummary(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-white" />
              <input placeholder="Keywords (comma separated)" value={kbKeywords} onChange={(e) => setKbKeywords(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-white" />
              {kbError && <p className="text-rose-300">{kbError}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-800 px-5 py-3">
              <button type="button" onClick={() => setKbModalOpen(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950">Save Article</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
