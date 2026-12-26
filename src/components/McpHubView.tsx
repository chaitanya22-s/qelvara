import { useState } from 'react';
import {
  Blocks,
  CheckCircle2,
  Instagram,
  Mail,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Terminal,
  UserPlus,
  Users,
} from 'lucide-react';
import { Contact, McpAuditEntry, McpPluginManifest, MessageDraft, PluginId } from '../types';
import { DraftConfirmCard } from './DraftConfirmCard';

interface McpHubViewProps {
  plugins: McpPluginManifest[];
  drafts: MessageDraft[];
  contacts: Contact[];
  auditLog: McpAuditEntry[];
  onTogglePlugin: (id: PluginId, enabled: boolean) => Promise<void>;
  onComposeDraft: (payload: {
    pluginId: PluginId;
    recipientName: string;
    recipientTarget?: string;
    subject?: string;
    body: string;
  }) => Promise<void>;
  onUpdateDraft: (
    id: string,
    updates: { recipientName?: string; recipientTarget?: string; subject?: string; body?: string }
  ) => Promise<void>;
  onConfirmDraft: (id: string) => Promise<{ note: string }>;
  onCancelDraft: (id: string) => Promise<void>;
  onCreateContact: (payload: Omit<Contact, 'id'>) => Promise<void>;
}

const ICONS: Record<PluginId, typeof Mail> = {
  gmail: Mail,
  whatsapp: MessageCircle,
  instagram: Instagram,
};

export function McpHubView({
  plugins,
  drafts,
  contacts,
  auditLog,
  onTogglePlugin,
  onComposeDraft,
  onUpdateDraft,
  onConfirmDraft,
  onCancelDraft,
  onCreateContact,
}: McpHubViewProps) {
  const [tab, setTab] = useState<'drafts' | 'compose' | 'contacts' | 'audit'>('drafts');
  const [selectedPlugin, setSelectedPlugin] = useState<PluginId>('gmail');
  const [recipientName, setRecipientName] = useState(contacts[0]?.name || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [composing, setComposing] = useState(false);

  const [newContactOpen, setNewContactOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cIg, setCIg] = useState('');
  const [cRole, setCRole] = useState('Colleague');

  const pendingDrafts = drafts.filter((d) => d.status === 'pending_confirmation');
  const historyDrafts = drafts.filter((d) => d.status !== 'pending_confirmation');

  const handleCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim() || !body.trim()) return;
    setComposing(true);
    try {
      await onComposeDraft({
        pluginId: selectedPlugin,
        recipientName: recipientName.trim(),
        subject: selectedPlugin === 'gmail' ? subject.trim() || 'Quick note from QELVARA' : undefined,
        body: body.trim(),
      });
      setSubject('');
      setBody('');
      setTab('drafts');
    } finally {
      setComposing(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cEmail.trim() || !cPhone.trim() || !cIg.trim()) return;
    await onCreateContact({
      name: cName.trim(),
      role: cRole.trim() || 'Colleague',
      department: 'Workspace',
      email: cEmail.trim(),
      phone: cPhone.trim(),
      instagram: cIg.trim(),
    });
    setCName('');
    setCEmail('');
    setCPhone('');
    setCIg('');
    setNewContactOpen(false);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-5 overflow-y-auto px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Blocks className="h-3.5 w-3.5" />
            Model Context Protocol · Confirmation-Gated Messaging
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">MCP Plugin Hub</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Gmail, WhatsApp, and Instagram plugins run behind a strict server-side draft approval gate — nothing is ever sent without your confirmation.
          </p>
        </div>

        <button
          onClick={() => setTab('compose')}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          Compose Draft
        </button>
      </div>

      {/* Plugin Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        {plugins.map((plugin) => {
          const Icon = ICONS[plugin.id];
          return (
            <div key={plugin.id} className="glass-card flex flex-col rounded-2xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/70"
                    style={{ backgroundColor: `${plugin.accent}20`, color: plugin.accent }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">{plugin.name}</h3>
                    <p className="font-mono text-[10.5px] text-slate-500">
                      v{plugin.version} · {plugin.protocol}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => onTogglePlugin(plugin.id, !plugin.enabled)}
                  className={`relative h-6 w-11 rounded-full border transition ${
                    plugin.enabled ? 'border-cyan-400/60 bg-cyan-500/30' : 'border-slate-700 bg-slate-800'
                  }`}
                  aria-label={`Toggle ${plugin.name} plugin`}
                >
                  <span
                    className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all ${
                      plugin.enabled ? 'left-[22px] bg-cyan-300' : 'left-0.5 bg-slate-400'
                    }`}
                  />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-400">{plugin.tagline}</p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    plugin.mode === 'live'
                      ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {plugin.mode === 'live' ? 'Live API' : 'Sandbox Delivery'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/70 px-2 py-0.5 text-[10px] text-slate-300">
                  <ShieldCheck className="h-3 w-3 text-cyan-400" />
                  Confirm Gate
                </span>
              </div>

              <div className="mt-3 border-t border-slate-800/80 pt-2.5 text-[10.5px] font-mono text-slate-500">
                Tools: {plugin.tools.map((t) => t.name.replace(`${plugin.id}_`, '')).join(', ')}
              </div>
            </div>
          );
        })}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-2.5">
        {[
          { id: 'drafts', label: `Drafts & Sent (${pendingDrafts.length} pending)`, icon: Send },
          { id: 'compose', label: 'Compose Message', icon: Plus },
          { id: 'contacts', label: `Contacts (${contacts.length})`, icon: Users },
          { id: 'audit', label: `MCP Audit Log (${auditLog.length})`, icon: Terminal },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              tab === item.id
                ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
                : 'border-transparent text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'drafts' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Pending User Confirmation ({pendingDrafts.length})
            </h2>
            {pendingDrafts.length === 0 ? (
              <div className="glass-card mt-2 rounded-2xl p-8 text-center text-xs text-slate-400">
                No drafts awaiting confirmation. Ask QELVARA in chat (e.g. <em>&ldquo;WhatsApp Priya saying I&rsquo;ll be 10 mins late&rdquo;</em>) or click <strong>Compose Draft</strong>.
              </div>
            ) : (
              pendingDrafts.map((d) => (
                <DraftConfirmCard
                  key={d.id}
                  draft={d}
                  onUpdate={onUpdateDraft}
                  onConfirm={onConfirmDraft}
                  onCancel={onCancelDraft}
                />
              ))
            )}
          </div>

          {historyDrafts.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                History ({historyDrafts.length})
              </h2>
              {historyDrafts.map((d) => (
                <DraftConfirmCard
                  key={d.id}
                  draft={d}
                  onUpdate={onUpdateDraft}
                  onConfirm={onConfirmDraft}
                  onCancel={onCancelDraft}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'compose' && (
        <form onSubmit={handleCompose} className="glass-card max-w-2xl space-y-4 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            This creates a reviewable draft — it will NOT send until you click Confirm &amp; Send.
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['gmail', 'whatsapp', 'instagram'] as PluginId[]).map((pid) => {
              const Icon = ICONS[pid];
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setSelectedPlugin(pid)}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold capitalize transition ${
                    selectedPlugin === pid
                      ? 'border-cyan-400/60 bg-cyan-500/18 text-white'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {pid}
                </button>
              );
            })}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Recipient Name (matches Contacts directory)</label>
            <input
              list="qelvara-contacts"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g., Priya Sharma"
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
            />
            <datalist id="qelvara-contacts">
              {contacts.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          {selectedPlugin === 'gmail' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Email Subject</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Friday Sprint Review Agenda"
                className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Message</label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the message you'd like QELVARA to queue for confirmation…"
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={composing}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {composing ? 'Preparing Draft…' : 'Create Draft for Review'}
          </button>
        </form>
      )}

      {tab === 'contacts' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              onClick={() => setNewContactOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Contact
            </button>
          </div>

          {newContactOpen && (
            <form onSubmit={handleAddContact} className="glass-card grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-5">
              <input required placeholder="Full Name" value={cName} onChange={(e) => setCName(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
              <input required type="email" placeholder="email@domain.com" value={cEmail} onChange={(e) => setCEmail(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
              <input required placeholder="+91 98..." value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
              <input required placeholder="@instagram" value={cIg} onChange={(e) => setCIg(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
              <div className="flex gap-2">
                <input placeholder="Role" value={cRole} onChange={(e) => setCRole(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
                <button type="submit" className="rounded-lg bg-cyan-500 px-3 text-xs font-semibold text-slate-950">Save</button>
              </div>
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {contacts.map((c) => (
              <div key={c.id} className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-white">{c.name}</h4>
                    <p className="text-[11px] text-slate-400">{c.role} · {c.department}</p>
                  </div>
                </div>
                <div className="mt-3 space-y-1 font-mono text-[11px] text-slate-300">
                  <div className="flex items-center gap-2 truncate"><Mail className="h-3 w-3 text-rose-400 shrink-0" />{c.email}</div>
                  <div className="flex items-center gap-2 truncate"><MessageCircle className="h-3 w-3 text-emerald-400 shrink-0" />{c.phone}</div>
                  <div className="flex items-center gap-2 truncate"><Instagram className="h-3 w-3 text-pink-400 shrink-0" />{c.instagram}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="glass-card overflow-hidden rounded-2xl">
          <div className="border-b border-slate-800 px-4 py-2.5 text-[11px] font-mono text-slate-400">
            Endpoint: POST /api/mcp/rpc · Protocol: MCP 2025-03-26
          </div>
          <div className="max-h-[420px] divide-y divide-slate-800/70 overflow-y-auto">
            {auditLog.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      entry.status === 'ok'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : entry.status === 'awaiting_confirmation'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {entry.status.replace('_', ' ')}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-cyan-300">
                    {entry.pluginId}/{entry.toolName || entry.method}
                  </span>
                  <span className="truncate text-slate-300">{entry.summary}</span>
                </div>
                <span className="font-mono text-[10px] text-slate-500">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
