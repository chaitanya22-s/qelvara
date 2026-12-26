import { useState } from 'react';
import {
  Blocks,
  CheckCircle2,
  Instagram,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  Send,
  Settings2,
  ShieldCheck,
  Terminal,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { Contact, McpAuditEntry, McpPluginManifest, MessageDraft, PluginId, PublicConfig } from '../types';
import { DraftConfirmCard } from './DraftConfirmCard';

interface McpHubViewProps {
  plugins: McpPluginManifest[];
  config: PublicConfig;
  drafts: MessageDraft[];
  contacts: Contact[];
  auditLog: McpAuditEntry[];
  onTogglePlugin: (id: PluginId, enabled: boolean) => Promise<void>;
  onConfigurePlugin: (id: PluginId, creds: Record<string, string | boolean | undefined>) => Promise<void>;
  onTestPlugin: (id: PluginId) => Promise<{ ok: boolean; detail: string }>;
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
  onConfirmDraft: (id: string) => Promise<{ draft: MessageDraft; note: string }>;
  onCancelDraft: (id: string) => Promise<void>;
  onCreateContact: (payload: Omit<Contact, 'id'>) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
}

const ICONS: Record<PluginId, typeof Mail> = {
  gmail: Mail,
  whatsapp: MessageCircle,
  instagram: Instagram,
};

export function McpHubView({
  plugins,
  config,
  drafts,
  contacts,
  auditLog,
  onTogglePlugin,
  onConfigurePlugin,
  onTestPlugin,
  onComposeDraft,
  onUpdateDraft,
  onConfirmDraft,
  onCancelDraft,
  onCreateContact,
  onDeleteContact,
}: McpHubViewProps) {
  const [tab, setTab] = useState<'drafts' | 'compose' | 'contacts' | 'audit'>('drafts');
  const [selectedPlugin, setSelectedPlugin] = useState<PluginId>('gmail');
  const [recipientName, setRecipientName] = useState('');
  const [recipientTarget, setRecipientTarget] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [composing, setComposing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);

  const [newContactOpen, setNewContactOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cIg, setCIg] = useState('');
  const [cRole, setCRole] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);

  // Connector Credentials Modal
  const [credPlugin, setCredPlugin] = useState<PluginId | null>(null);
  const [persistEnv, setPersistEnv] = useState(false);
  const [credFields, setCredFields] = useState<Record<string, string>>({});
  const [credBusy, setCredBusy] = useState<'save' | 'test' | null>(null);
  const [credStatus, setCredStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const pendingDrafts = drafts.filter((d) => d.status === 'pending_confirmation' || d.status === 'failed');
  const historyDrafts = drafts.filter((d) => d.status !== 'pending_confirmation' && d.status !== 'failed');

  const handleCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposeError(null);
    if (!recipientName.trim() || !body.trim()) {
      setComposeError('Recipient name and message body are required.');
      return;
    }
    setComposing(true);
    try {
      await onComposeDraft({
        pluginId: selectedPlugin,
        recipientName: recipientName.trim(),
        recipientTarget: recipientTarget.trim() || undefined,
        subject: selectedPlugin === 'gmail' ? subject.trim() || 'Message' : undefined,
        body: body.trim(),
      });
      setRecipientName('');
      setRecipientTarget('');
      setSubject('');
      setBody('');
      setTab('drafts');
    } catch (err) {
      setComposeError(err instanceof Error ? err.message : String(err));
    } finally {
      setComposing(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (!cName.trim()) {
      setContactError('Name is required.');
      return;
    }
    if (!cEmail.trim() && !cPhone.trim() && !cIg.trim()) {
      setContactError('Provide at least one of email, phone, or Instagram handle.');
      return;
    }
    try {
      await onCreateContact({
        name: cName.trim(),
        role: cRole.trim() || 'Contact',
        department: '',
        email: cEmail.trim(),
        phone: cPhone.trim(),
        instagram: cIg.trim(),
      });
      setCName('');
      setCEmail('');
      setCPhone('');
      setCIg('');
      setCRole('');
      setNewContactOpen(false);
    } catch (err) {
      setContactError(err instanceof Error ? err.message : String(err));
    }
  };

  const openConnectorModal = (pid: PluginId) => {
    setCredPlugin(pid);
    setCredStatus(null);
    setCredFields({
      gmailUser: config.connectorDetails?.gmail.account || '',
    });
  };

  const saveConnectorCreds = async () => {
    if (!credPlugin) return;
    setCredBusy('save');
    setCredStatus(null);
    try {
      const payload: Record<string, string | boolean | undefined> = { persist: persistEnv };
      for (const [k, v] of Object.entries(credFields)) {
        if (v !== undefined && v.trim() !== '') payload[k] = v.trim();
      }
      await onConfigurePlugin(credPlugin, payload);
      setCredStatus({
        ok: true,
        text: `Saved ${credPlugin} credentials${persistEnv ? ' to local .env' : ' in server memory'}. Click Test Connection to verify live.`,
      });
    } catch (err) {
      setCredStatus({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setCredBusy(null);
    }
  };

  const testConnector = async () => {
    if (!credPlugin) return;
    setCredBusy('test');
    setCredStatus(null);
    try {
      const payload: Record<string, string | boolean | undefined> = { persist: persistEnv };
      let hasAny = false;
      for (const [k, v] of Object.entries(credFields)) {
        if (v && v.trim()) {
          payload[k] = v.trim();
          hasAny = true;
        }
      }
      if (hasAny) await onConfigurePlugin(credPlugin, payload);
      const res = await onTestPlugin(credPlugin);
      setCredStatus({ ok: res.ok, text: res.detail });
    } catch (err) {
      setCredStatus({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setCredBusy(null);
    }
  };

  const targetHint =
    selectedPlugin === 'gmail'
      ? 'Email (e.g. name@domain.com)'
      : selectedPlugin === 'whatsapp'
        ? 'Phone with country code (e.g. +919876543210)'
        : '@username or numeric IGSID';

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-5 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Blocks className="h-3.5 w-3.5" />
            Model Context Protocol · Human Confirmation Gate
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">MCP Plugin Hub</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Connect live Gmail SMTP/OAuth, WhatsApp Cloud API, or Instagram Graph API — or use real one-click handoff links. Nothing is ever sent without confirmation.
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

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      plugin.mode === 'live'
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                        : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                    }`}
                  >
                    {plugin.mode === 'live' ? 'Live API' : 'Handoff Link'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/70 px-2 py-0.5 text-[10px] text-slate-300">
                    <ShieldCheck className="h-3 w-3 text-amber-400" />
                    Confirm Gate
                  </span>
                </div>
                <button
                  onClick={() => openConnectorModal(plugin.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
                >
                  <Settings2 className="h-3 w-3" />
                  Configure
                </button>
              </div>

              <div className="mt-3 border-t border-slate-800/80 pt-2.5 text-[10.5px] font-mono text-slate-500">
                Tools: {plugin.tools.map((t) => t.name.replace(`${plugin.id}_`, '')).join(', ')}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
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

      {tab === 'drafts' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Pending User Confirmation ({pendingDrafts.length})
            </h2>
            {pendingDrafts.length === 0 ? (
              <div className="glass-card mt-2 rounded-2xl p-8 text-center text-xs text-slate-400">
                No pending drafts yet. Click <strong>Compose Draft</strong> above or tell QELVARA in chat who to message.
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
            Creates a draft first — nothing is dispatched until you review and confirm.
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

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Recipient Name</label>
              <input
                list="qelvara-contacts"
                required
                value={recipientName}
                onChange={(e) => {
                  setRecipientName(e.target.value);
                  const matched = contacts.find((c) => c.name.toLowerCase() === e.target.value.toLowerCase());
                  if (matched) {
                    setRecipientTarget(
                      selectedPlugin === 'gmail' ? matched.email : selectedPlugin === 'whatsapp' ? matched.phone : matched.instagram
                    );
                  }
                }}
                placeholder="Enter real name"
                className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
              />
              <datalist id="qelvara-contacts">
                {contacts.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">{targetHint}</label>
              <input
                value={recipientTarget}
                onChange={(e) => setRecipientTarget(e.target.value)}
                placeholder={selectedPlugin === 'gmail' ? 'you@gmail.com' : selectedPlugin === 'whatsapp' ? '+919876543210' : '@handle'}
                className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>
          </div>

          {selectedPlugin === 'gmail' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Email Subject</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject line"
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
              placeholder="Write your real message…"
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          {composeError && <p className="text-xs text-rose-300">{composeError}</p>}

          <button
            type="submit"
            disabled={composing}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {composing ? 'Creating Draft…' : 'Create Draft for Review'}
          </button>
        </form>
      )}

      {tab === 'contacts' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">Saved locally in <code className="text-slate-300">data/state.json</code> (never pushed to Git).</p>
            <button
              onClick={() => setNewContactOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Contact
            </button>
          </div>

          {newContactOpen && (
            <form onSubmit={handleAddContact} className="glass-card space-y-3 rounded-2xl p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input required placeholder="Full Name" value={cName} onChange={(e) => setCName(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
                <input type="email" placeholder="email@domain.com" value={cEmail} onChange={(e) => setCEmail(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="+919876543210" value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="@instagram" value={cIg} onChange={(e) => setCIg(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
                <div className="flex gap-2">
                  <input placeholder="Role (opt)" value={cRole} onChange={(e) => setCRole(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white" />
                  <button type="submit" className="rounded-lg bg-cyan-500 px-3 text-xs font-semibold text-slate-950">Save</button>
                </div>
              </div>
              {contactError && <p className="text-xs text-rose-300">{contactError}</p>}
            </form>
          )}

          {contacts.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
              No saved contacts yet. Add your real contacts above so QELVARA resolves names automatically.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {contacts.map((c) => (
                <div key={c.id} className="glass-card rounded-2xl p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-medium text-white">{c.name}</h4>
                      <p className="text-[11px] text-slate-400">{c.role}</p>
                    </div>
                    <button
                      onClick={() => onDeleteContact(c.id)}
                      className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                      title="Delete contact"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-3 space-y-1 font-mono text-[11px] text-slate-300">
                    {c.email && <div className="flex items-center gap-2 truncate"><Mail className="h-3 w-3 text-rose-400 shrink-0" />{c.email}</div>}
                    {c.phone && <div className="flex items-center gap-2 truncate"><MessageCircle className="h-3 w-3 text-emerald-400 shrink-0" />{c.phone}</div>}
                    {c.instagram && <div className="flex items-center gap-2 truncate"><Instagram className="h-3 w-3 text-pink-400 shrink-0" />{c.instagram}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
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
                          : entry.status === 'handoff'
                            ? 'bg-cyan-500/15 text-cyan-200'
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

      {/* Live Connector Credentials Modal */}
      {credPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="animate-in-soft w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-[#0d1322] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <h2 className="font-display text-base font-semibold capitalize text-white">Configure {credPlugin} Live API</h2>
              <button onClick={() => setCredPlugin(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              {credPlugin === 'gmail' && (
                <>
                  <p className="text-slate-400">Use a Gmail App Password (easiest, real SMTP) <strong>or</strong> an OAuth2 access token with <code className="text-slate-300">gmail.send</code> scope.</p>
                  <input placeholder="GMAIL_USER (yourname@gmail.com)" value={credFields.gmailUser || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailUser: e.target.value }))} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-white" />
                  <input type="password" placeholder="GMAIL_APP_PASSWORD (16-char Google App Password)" value={credFields.gmailAppPassword || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailAppPassword: e.target.value }))} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-white" />
                  <input type="password" placeholder="OR GMAIL_ACCESS_TOKEN (OAuth2)" value={credFields.gmailAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailAccessToken: e.target.value }))} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-white" />
                </>
              )}
              {credPlugin === 'whatsapp' && (
                <>
                  <p className="text-slate-400">From Meta Developer Console → WhatsApp Business Cloud API.</p>
                  <input placeholder="WHATSAPP_PHONE_NUMBER_ID" value={credFields.whatsappPhoneNumberId || ''} onChange={(e) => setCredFields((f) => ({ ...f, whatsappPhoneNumberId: e.target.value }))} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-white" />
                  <input type="password" placeholder="WHATSAPP_ACCESS_TOKEN" value={credFields.whatsappAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, whatsappAccessToken: e.target.value }))} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-white" />
                </>
              )}
              {credPlugin === 'instagram' && (
                <>
                  <p className="text-slate-400">From Meta Graph API (Instagram Professional account + numeric IGSID recipients).</p>
                  <input placeholder="INSTAGRAM_IG_USER_ID" value={credFields.instagramIgUserId || ''} onChange={(e) => setCredFields((f) => ({ ...f, instagramIgUserId: e.target.value }))} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-white" />
                  <input type="password" placeholder="INSTAGRAM_ACCESS_TOKEN" value={credFields.instagramAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, instagramAccessToken: e.target.value }))} className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-white" />
                </>
              )}
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-400">
                <input type="checkbox" checked={persistEnv} onChange={(e) => setPersistEnv(e.target.checked)} className="accent-cyan-400" />
                Persist to local <code className="text-slate-300">.env</code> (gitignored)
              </label>
              {credStatus && (
                <div className={`rounded-xl border px-3 py-2 ${credStatus.ok ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200' : 'border-rose-500/35 bg-rose-500/10 text-rose-200'}`}>
                  {credStatus.text}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-5 py-3">
              <button onClick={testConnector} disabled={credBusy !== null} className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/12 px-3 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50">
                {credBusy === 'test' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
                Test Connection
              </button>
              <div className="flex gap-2">
                <button onClick={() => setCredPlugin(null)} className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300">Close</button>
                <button onClick={saveConnectorCreds} disabled={credBusy !== null} className="rounded-xl bg-gradient-to-r from-cyan-500 to-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50">
                  {credBusy === 'save' ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
