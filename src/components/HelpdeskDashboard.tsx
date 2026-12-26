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
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-7 overflow-y-auto px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F3BF4C]">
            <Headphones className="h-3.5 w-3.5" />
            Live HR &amp; IT Helpdesk
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#F7F5F9]">
            Support Ticket Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#C8C0D0]">
            Real-time tickets synced instantly over WebSocket across all open tabs.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="gold-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          New Ticket
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Open Queue', value: openCount, icon: Clock },
          { label: 'In Progress', value: inProgressCount, icon: Activity },
          { label: 'Active Urgent', value: urgentCount, icon: AlertCircle, accent: true },
          { label: 'Resolved', value: resolvedCount, icon: CheckCircle2 },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className={`rounded-2xl border p-5 ${
              kpi.accent && kpi.value > 0
                ? 'border-[#F3BF4C] bg-[#362E3E]'
                : 'border-[#6B587C]/60 bg-[#362E3E]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#C8C0D0]">
                {kpi.label}
              </span>
              <kpi.icon className={`h-4 w-4 ${kpi.accent && kpi.value > 0 ? 'text-[#F3BF4C]' : 'text-[#C8C0D0]'}`} />
            </div>
            <p className={`mt-3 font-display text-3xl font-bold ${kpi.accent && kpi.value > 0 ? 'text-[#F3BF4C]' : 'text-[#F7F5F9]'}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-7 lg:grid-cols-[1fr_330px]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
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
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    filter === chip.id
                      ? 'border-[#F3BF4C] bg-[#F3BF4C] text-[#231F27]'
                      : 'border-[#6B587C]/60 bg-[#362E3E] text-[#C8C0D0] hover:border-[#F3BF4C]/70 hover:text-[#F7F5F9]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#C8C0D0]/70" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tickets…"
                className="w-48 rounded-full border border-[#6B587C]/70 bg-[#362E3E] py-2 pr-4 pl-9 text-xs text-[#F7F5F9] placeholder:text-[#C8C0D0]/65 focus:border-[#F3BF4C] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3.5">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#6B587C]/55 bg-[#362E3E] p-12 text-center text-sm text-[#C8C0D0]">
                {tickets.length === 0
                  ? 'No tickets yet. Click "New Ticket" above or ask QELVARA in Chat/Voice.'
                  : 'No tickets match your current filter or search.'}
              </div>
            ) : (
              filtered.map((ticket) => (
                <div
                  key={ticket.id}
                  className={`animate-in-soft rounded-2xl border border-[#6B587C]/65 bg-[#362E3E] p-5 transition hover:border-[#6B587C] ${
                    flashedTicketIds.has(ticket.id) ? 'ticket-flash' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-bold text-[#F3BF4C]">{ticket.id}</span>
                        <span className="rounded-md border border-[#6B587C] bg-[#2C2830] px-2.5 py-0.5 text-[10.5px] font-semibold uppercase text-[#C8C0D0]">
                          {ticket.category} · {ticket.topic}
                        </span>
                        <span className="text-[11px] text-[#C8C0D0]/75">SLA: {ticket.slaTarget}</span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-[#F7F5F9]">{ticket.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#C8C0D0]">{ticket.description}</p>
                    </div>

                    <button
                      onClick={() => onDeleteTicket(ticket.id)}
                      className="rounded-lg p-1.5 text-[#C8C0D0]/70 transition hover:bg-[#2C2830] hover:text-[#F3BF4C]"
                      title="Delete ticket"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#6B587C]/40 pt-3.5">
                    <div className="text-xs text-[#C8C0D0]">
                      Requester: <span className="text-[#F7F5F9]">{ticket.requester}</span> · Assigned:{' '}
                      <span className="text-[#F7F5F9]">{ticket.assignee}</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <select
                        value={ticket.priority}
                        onChange={(e) => onUpdateTicket(ticket.id, { priority: e.target.value as TicketPriority })}
                        aria-label="Ticket priority"
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase focus:outline-none ${
                          ticket.priority === 'urgent'
                            ? 'border-[#F3BF4C] bg-[#F3BF4C]/18 text-[#F3BF4C]'
                            : 'border-[#6B587C] bg-[#2C2830] text-[#F7F5F9]'
                        }`}
                      >
                        <option value="low" className="bg-[#231F27]">Low</option>
                        <option value="medium" className="bg-[#231F27]">Medium</option>
                        <option value="high" className="bg-[#231F27]">High</option>
                        <option value="urgent" className="bg-[#231F27]">Urgent</option>
                      </select>

                      <select
                        value={ticket.status}
                        onChange={(e) => onUpdateTicket(ticket.id, { status: e.target.value as TicketStatus })}
                        aria-label="Ticket status"
                        className={`rounded-lg border px-3 py-1 text-[11px] font-semibold focus:outline-none ${
                          ticket.status === 'resolved'
                            ? 'border-[#F3BF4C] bg-[#F3BF4C] text-[#231F27]'
                            : 'border-[#6B587C] bg-[#2C2830] text-[#F7F5F9]'
                        }`}
                      >
                        <option value="open" className="bg-[#231F27] text-[#F7F5F9]">Open</option>
                        <option value="in_progress" className="bg-[#231F27] text-[#F7F5F9]">In Progress</option>
                        <option value="resolved" className="bg-[#231F27] text-[#F7F5F9]">Resolved</option>
                        <option value="closed" className="bg-[#231F27] text-[#C8C0D0]">Closed</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Policy Base */}
        <aside className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">
              <BookOpen className="h-3.5 w-3.5" />
              Policy Knowledge Base
            </div>
            <button
              onClick={() => setKbModalOpen(true)}
              className="rounded-lg border border-[#6B587C] bg-[#362E3E] px-2.5 py-1 text-[11px] font-semibold text-[#F7F5F9] hover:border-[#F3BF4C] hover:text-[#F3BF4C]"
            >
              + Add
            </button>
          </div>
          <div className="space-y-3">
            {kb.map((article) => (
              <div key={article.id} className="rounded-2xl border border-[#6B587C]/55 bg-[#362E3E] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#C8C0D0]">
                    {article.category} · {article.topic}
                  </span>
                  <button
                    onClick={() => onDeleteKbArticle(article.id)}
                    className="rounded p-0.5 text-[#C8C0D0]/60 hover:text-[#F3BF4C]"
                    title="Delete article"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <h4 className="mt-1.5 text-xs font-semibold text-[#F7F5F9]">{article.title}</h4>
                <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-[#C8C0D0]">{article.summary}</p>
                <button
                  onClick={() => onAskHelpdesk(`Tell me about our ${article.topic.toLowerCase()} policy (${article.category})`)}
                  className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F3BF4C] hover:underline"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231F27]/85 p-5 backdrop-blur-sm">
          <form onSubmit={handleSubmit} className="animate-in-soft w-full max-w-md overflow-hidden rounded-2xl border border-[#6B587C] bg-[#2C2830] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#6B587C]/50 bg-[#362E3E] px-6 py-4">
              <h2 className="font-display text-base font-semibold text-[#F7F5F9]">Create Support Ticket</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-[#C8C0D0] hover:bg-[#6B587C]/35">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Summary Title</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Office WiFi disconnects on 4th floor" className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 text-xs text-[#F7F5F9] placeholder:text-[#C8C0D0]/60 focus:border-[#F3BF4C] focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3 py-2.5 text-xs text-[#F7F5F9]">
                    <option value="IT" className="bg-[#231F27]">IT Support</option>
                    <option value="HR" className="bg-[#231F27]">HR &amp; Payroll</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Priority</label>
                  <select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3 py-2.5 text-xs text-[#F7F5F9]">
                    <option value="low" className="bg-[#231F27]">Low</option>
                    <option value="medium" className="bg-[#231F27]">Medium</option>
                    <option value="high" className="bg-[#231F27]">High</option>
                    <option value="urgent" className="bg-[#231F27]">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Requester</label>
                <input value={requester} onChange={(e) => setRequester(e.target.value)} placeholder="Your name" className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 text-xs text-[#F7F5F9] placeholder:text-[#C8C0D0]/60 focus:border-[#F3BF4C] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Details</label>
                <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue…" className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 text-xs text-[#F7F5F9] placeholder:text-[#C8C0D0]/60 focus:border-[#F3BF4C] focus:outline-none" />
              </div>
              {formError && <p className="text-xs text-[#F3BF4C]">{formError}</p>}
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#6B587C]/50 bg-[#231F27] px-6 py-4">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-[#6B587C] px-4 py-2 text-xs text-[#C8C0D0] hover:text-[#F7F5F9]">Cancel</button>
              <button type="submit" disabled={submitting} className="gold-btn rounded-xl px-5 py-2 text-xs font-semibold">
                {submitting ? 'Creating…' : 'Create Ticket'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add KB Article Modal */}
      {kbModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231F27]/85 p-5 backdrop-blur-sm">
          <form onSubmit={handleCreateKb} className="animate-in-soft w-full max-w-md overflow-hidden rounded-2xl border border-[#6B587C] bg-[#2C2830] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#6B587C]/50 bg-[#362E3E] px-6 py-4">
              <h2 className="font-display text-base font-semibold text-[#F7F5F9]">Add Policy Article</h2>
              <button type="button" onClick={() => setKbModalOpen(false)} className="rounded-lg p-1 text-[#C8C0D0] hover:bg-[#6B587C]/35">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-6 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <select value={kbCat} onChange={(e) => setKbCat(e.target.value as TicketCategory)} className="rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3 py-2.5 text-[#F7F5F9]">
                  <option value="IT" className="bg-[#231F27]">IT</option>
                  <option value="HR" className="bg-[#231F27]">HR</option>
                </select>
                <select value={kbTopic} onChange={(e) => setKbTopic(e.target.value as KbArticle['topic'])} className="rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3 py-2.5 text-[#F7F5F9]">
                  <option value="Leave" className="bg-[#231F27]">Leave</option>
                  <option value="Salary" className="bg-[#231F27]">Salary</option>
                  <option value="WiFi" className="bg-[#231F27]">WiFi</option>
                  <option value="Password" className="bg-[#231F27]">Password</option>
                  <option value="VPN" className="bg-[#231F27]">VPN</option>
                  <option value="Hardware" className="bg-[#231F27]">Hardware</option>
                  <option value="Benefits" className="bg-[#231F27]">Benefits</option>
                  <option value="Other" className="bg-[#231F27]">Other</option>
                </select>
              </div>
              <input required placeholder="Article title" value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 text-[#F7F5F9] placeholder:text-[#C8C0D0]/60 focus:border-[#F3BF4C] focus:outline-none" />
              <textarea required rows={3} placeholder="Policy summary / instructions" value={kbSummary} onChange={(e) => setKbSummary(e.target.value)} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 text-[#F7F5F9] placeholder:text-[#C8C0D0]/60 focus:border-[#F3BF4C] focus:outline-none" />
              <input placeholder="Keywords (comma separated)" value={kbKeywords} onChange={(e) => setKbKeywords(e.target.value)} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 text-[#F7F5F9] placeholder:text-[#C8C0D0]/60 focus:border-[#F3BF4C] focus:outline-none" />
              {kbError && <p className="text-[#F3BF4C]">{kbError}</p>}
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#6B587C]/50 bg-[#231F27] px-6 py-4">
              <button type="button" onClick={() => setKbModalOpen(false)} className="rounded-xl border border-[#6B587C] px-4 py-2 text-xs text-[#C8C0D0]">Cancel</button>
              <button type="submit" className="gold-btn rounded-xl px-5 py-2 text-xs font-semibold">Save Article</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
