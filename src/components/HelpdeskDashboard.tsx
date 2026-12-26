import { useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  MessageSquare,
  Plus,
  Search,
  Ticket,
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
          <h1 className="font-display text-3xl font-semibold text-[#35251C]">Tickets</h1>
          <p className="mt-1 text-sm text-[#665043]">
            Live HR &amp; IT support synced across every connected tab.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="espresso-btn inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          New Ticket
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Open', value: openCount },
          { label: 'In Progress', value: inProgressCount },
          { label: 'Urgent', value: urgentCount, dark: urgentCount > 0 },
          { label: 'Resolved', value: resolvedCount },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className={`rounded-3xl border p-5 ${
              kpi.dark
                ? 'border-[#35251C] bg-[#35251C] text-[#FFFBF2]'
                : 'cream-card text-[#35251C]'
            }`}
          >
            <span className={`text-xs font-medium ${kpi.dark ? 'text-[#FFF6E8]/80' : 'text-[#665043]'}`}>
              {kpi.label}
            </span>
            <p className="mt-2 font-display text-3xl font-semibold">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Ticket List Card */}
        <div className="cream-card rounded-3xl p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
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
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    filter === chip.id
                      ? 'bg-[#35251C] text-[#FFFBF2]'
                      : 'bg-[#FFF6E8] text-[#665043] hover:text-[#35251C]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#665043]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter tickets…"
                className="w-44 rounded-full border border-[#E7DACB] bg-[#FFF6E8] py-1.5 pr-3 pl-8 text-xs text-[#35251C] placeholder:text-[#665043]/70 focus:border-[#B59F8E] focus:outline-none"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E7DACB] bg-[#FFF6E8]/70 p-10 text-center text-sm text-[#665043]">
              {tickets.length === 0
                ? 'No tickets yet. Click "New Ticket" or ask QELVARA in Chat/Voice.'
                : 'No tickets match your current filter.'}
            </div>
          ) : (
            <div className="divide-y divide-[#E7DACB]">
              {filtered.map((ticket) => (
                <div
                  key={ticket.id}
                  className={`animate-in-soft rounded-2xl py-4 px-2 -mx-2 transition hover:bg-[#FFF6E8]/70 ${
                    flashedTicketIds.has(ticket.id) ? 'ticket-flash bg-[#FFF6E8]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5ECE0] text-[#35251C]">
                        <Ticket className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#35251C]">{ticket.id}</span>
                          <span className="rounded-full bg-[#F5ECE0] px-2 py-0.5 text-[10px] font-medium text-[#665043]">
                            {ticket.category} · {ticket.topic}
                          </span>
                          <span className="text-[11px] text-[#665043]">SLA: {ticket.slaTarget}</span>
                        </div>
                        <h3 className="mt-1 text-sm font-semibold text-[#35251C]">{ticket.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#665043]">{ticket.description}</p>
                        <p className="mt-1.5 text-[11px] text-[#665043]">
                          Requester: {ticket.requester} · Assigned: {ticket.assignee}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={ticket.priority}
                        onChange={(e) => onUpdateTicket(ticket.id, { priority: e.target.value as TicketPriority })}
                        aria-label="Ticket priority"
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize focus:outline-none ${
                          ticket.priority === 'urgent' || ticket.priority === 'high'
                            ? 'bg-[#35251C] text-[#FFFBF2]'
                            : ticket.priority === 'medium'
                              ? 'bg-[#B59F8E]/45 text-[#35251C]'
                              : 'bg-[#FFF6E8] border border-[#E7DACB] text-[#665043]'
                        }`}
                      >
                        <option value="low" className="bg-[#FFFBF2] text-[#35251C]">Low</option>
                        <option value="medium" className="bg-[#FFFBF2] text-[#35251C]">Medium</option>
                        <option value="high" className="bg-[#FFFBF2] text-[#35251C]">High</option>
                        <option value="urgent" className="bg-[#FFFBF2] text-[#35251C]">Urgent</option>
                      </select>

                      <select
                        value={ticket.status}
                        onChange={(e) => onUpdateTicket(ticket.id, { status: e.target.value as TicketStatus })}
                        aria-label="Ticket status"
                        className="rounded-full border border-[#E7DACB] bg-[#FFF6E8] px-3 py-1 text-[11px] font-medium text-[#35251C] focus:outline-none"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>

                      <button
                        onClick={() => onDeleteTicket(ticket.id)}
                        className="rounded-full p-1.5 text-[#665043]/60 hover:bg-[#F5ECE0] hover:text-[#35251C]"
                        title="Delete ticket"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Editable Knowledge Base */}
        <aside className="flex flex-col gap-4">
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#35251C]">
              <BookOpen className="h-4 w-4 text-[#665043]" />
              Policy Knowledge Base
            </span>
            <button
              onClick={() => setKbModalOpen(true)}
              className="rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-3 py-1 text-[11px] font-semibold text-[#35251C] hover:border-[#B59F8E]"
            >
              + Add
            </button>
          </div>
          <div className="space-y-3">
            {kb.map((article) => (
              <div key={article.id} className="cream-card rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">
                    {article.category} · {article.topic}
                  </span>
                  <button
                    onClick={() => onDeleteKbArticle(article.id)}
                    className="rounded p-0.5 text-[#665043]/60 hover:text-[#35251C]"
                    title="Delete article"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <h4 className="mt-1 text-xs font-semibold text-[#35251C]">{article.title}</h4>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#665043]">{article.summary}</p>
                <button
                  onClick={() => onAskHelpdesk(`Tell me about our ${article.topic.toLowerCase()} policy (${article.category})`)}
                  className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#35251C] hover:underline"
                >
                  <MessageSquare className="h-3 w-3" /> Ask Qelvara <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#35251C]/40 p-5 backdrop-blur-xs">
          <form onSubmit={handleSubmit} className="cream-card animate-in-soft w-full max-w-md overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#E7DACB] px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-[#35251C]">New Ticket</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-[#665043] hover:bg-[#F5ECE0]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665043]">Title</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Office WiFi disconnects on 4th floor" className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#665043]">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2.5 text-xs text-[#35251C]">
                    <option value="IT">IT Support</option>
                    <option value="HR">HR &amp; Payroll</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#665043]">Priority</label>
                  <select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2.5 text-xs text-[#35251C]">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665043]">Requester</label>
                <input value={requester} onChange={(e) => setRequester(e.target.value)} placeholder="Your name" className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#665043]">Details</label>
                <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue…" className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none" />
              </div>
              {formError && <p className="text-xs text-[#35251C] font-medium">{formError}</p>}
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#E7DACB] bg-[#FFF6E8] px-6 py-4">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-4 py-2 text-xs text-[#665043]">Cancel</button>
              <button type="submit" disabled={submitting} className="espresso-btn rounded-full px-5 py-2 text-xs font-semibold">
                {submitting ? 'Creating…' : 'Create Ticket'}
              </button>
            </div>
          </form>
        </div>
      )}

      {kbModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#35251C]/40 p-5 backdrop-blur-xs">
          <form onSubmit={handleCreateKb} className="cream-card animate-in-soft w-full max-w-md overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#E7DACB] px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-[#35251C]">Add Policy Article</h2>
              <button type="button" onClick={() => setKbModalOpen(false)} className="rounded-lg p-1 text-[#665043] hover:bg-[#F5ECE0]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-6 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <select value={kbCat} onChange={(e) => setKbCat(e.target.value as TicketCategory)} className="rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2.5 text-[#35251C]">
                  <option value="IT">IT</option>
                  <option value="HR">HR</option>
                </select>
                <select value={kbTopic} onChange={(e) => setKbTopic(e.target.value as KbArticle['topic'])} className="rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2.5 text-[#35251C]">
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
              <input required placeholder="Article title" value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-[#35251C]" />
              <textarea required rows={3} placeholder="Policy summary / instructions" value={kbSummary} onChange={(e) => setKbSummary(e.target.value)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-[#35251C]" />
              <input placeholder="Keywords (comma separated)" value={kbKeywords} onChange={(e) => setKbKeywords(e.target.value)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-[#35251C]" />
              {kbError && <p className="text-[#35251C] font-medium">{kbError}</p>}
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#E7DACB] bg-[#FFF6E8] px-6 py-4">
              <button type="button" onClick={() => setKbModalOpen(false)} className="rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-4 py-2 text-xs text-[#665043]">Cancel</button>
              <button type="submit" className="espresso-btn rounded-full px-5 py-2 text-xs font-semibold">Save Article</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
