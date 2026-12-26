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
        text: `Saved ${credPlugin} credentials${persistEnv ? ' to local .env' : ' in server memory'}. Click Test Connection to verify.`,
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
        ? 'Phone with country code'
        : '@username or numeric IGSID';

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-7 overflow-y-auto px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F3BF4C]">
            <Blocks className="h-3.5 w-3.5" />
            Model Context Protocol · Confirmation Gate
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#F7F5F9]">MCP Plugin Hub</h1>
          <p className="mt-1 text-sm text-[#C8C0D0]">
            Draft messages across Gmail, WhatsApp, and Instagram — nothing dispatches until you confirm.
          </p>
        </div>

        <button
          onClick={() => setTab('compose')}
          className="gold-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          Compose Draft
        </button>
      </div>

      {/* Plugin Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {plugins.map((plugin) => {
          const Icon = ICONS[plugin.id];
          return (
            <div key={plugin.id} className="rounded-2xl border border-[#6B587C]/65 bg-[#362E3E] p-5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#6B587C] bg-[#2C2830] text-[#F3BF4C]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F7F5F9]">{plugin.name}</h3>
                    <p className="font-mono text-[10.5px] text-[#C8C0D0]/75">v{plugin.version}</p>
                  </div>
                </div>

                <button
                  onClick={() => onTogglePlugin(plugin.id, !plugin.enabled)}
                  className={`relative h-6 w-11 rounded-full border transition ${
                    plugin.enabled ? 'border-[#F3BF4C] bg-[#F3BF4C]' : 'border-[#6B587C] bg-[#2C2830]'
                  }`}
                  aria-label={`Toggle ${plugin.name} plugin`}
                >
                  <span
                    className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all ${
                      plugin.enabled ? 'left-[22px] bg-[#231F27]' : 'left-0.5 bg-[#C8C0D0]'
                    }`}
                  />
                </button>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#C8C0D0]">{plugin.tagline}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#6B587C]/40 pt-3.5">
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                  plugin.mode === 'live'
                    ? 'border-[#F3BF4C] bg-[#F3BF4C]/18 text-[#F3BF4C]'
                    : 'border-[#6B587C] bg-[#2C2830] text-[#C8C0D0]'
                }`}>
                  {plugin.mode === 'live' ? 'Live API' : 'Handoff Link'}
                </span>
                <button
                  onClick={() => openConnectorModal(plugin.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#6B587C] bg-[#2C2830] px-3 py-1.5 text-[11px] font-medium text-[#F7F5F9] transition hover:border-[#F3BF4C] hover:text-[#F3BF4C]"
                >
                  <Settings2 className="h-3 w-3" />
                  Configure
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#6B587C]/45 pb-3.5">
        {[
          { id: 'drafts', label: `Drafts (${pendingDrafts.length} pending)`, icon: Send },
          { id: 'compose', label: 'Compose', icon: Plus },
          { id: 'contacts', label: `Contacts (${contacts.length})`, icon: Users },
          { id: 'audit', label: `Audit Log (${auditLog.length})`, icon: Terminal },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              tab === item.id
                ? 'border-[#F3BF4C] bg-[#F3BF4C] text-[#231F27]'
                : 'border-[#6B587C]/55 bg-[#362E3E] text-[#C8C0D0] hover:border-[#F3BF4C]/70 hover:text-[#F7F5F9]'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'drafts' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">
              Pending Confirmation ({pendingDrafts.length})
            </h2>
            {pendingDrafts.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-[#6B587C]/55 bg-[#362E3E] p-10 text-center text-sm text-[#C8C0D0]">
                No pending drafts. Click <strong className="text-[#F7F5F9]">Compose Draft</strong> above or tell QELVARA in chat who to message.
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
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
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
        <form onSubmit={handleCompose} className="max-w-2xl space-y-5 rounded-2xl border border-[#6B587C]/65 bg-[#362E3E] p-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#F3BF4C]">
            <ShieldCheck className="h-4 w-4" />
            Creates a draft first — nothing sends until you review and confirm.
          </div>

          <div className="grid grid-cols-3 gap-3">
            {(['gmail', 'whatsapp', 'instagram'] as PluginId[]).map((pid) => {
              const Icon = ICONS[pid];
              const active = selectedPlugin === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setSelectedPlugin(pid)}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-semibold capitalize transition ${
                    active
                      ? 'border-[#F3BF4C] bg-[#F3BF4C] text-[#231F27]'
                      : 'border-[#6B587C]/70 bg-[#2C2830] text-[#C8C0D0] hover:text-[#F7F5F9]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {pid}
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Recipient Name</label>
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
                placeholder="Enter name"
                className="w-full rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3.5 py-2.5 text-xs text-[#F7F5F9] focus:border-[#F3BF4C] focus:outline-none"
              />
              <datalist id="qelvara-contacts">
                {contacts.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">{targetHint}</label>
              <input
                value={recipientTarget}
                onChange={(e) => setRecipientTarget(e.target.value)}
                placeholder={selectedPlugin === 'gmail' ? 'you@gmail.com' : selectedPlugin === 'whatsapp' ? '+919876543210' : '@handle'}
                className="w-full rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3.5 py-2.5 font-mono text-xs text-[#F3BF4C] focus:border-[#F3BF4C] focus:outline-none"
              />
            </div>
          </div>

          {selectedPlugin === 'gmail' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Email Subject</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject line"
                className="w-full rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3.5 py-2.5 text-xs text-[#F7F5F9] focus:border-[#F3BF4C] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Message</label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message…"
              className="w-full rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3.5 py-2.5 text-xs text-[#F7F5F9] focus:border-[#F3BF4C] focus:outline-none"
            />
          </div>

          {composeError && <p className="text-xs text-[#F3BF4C]">{composeError}</p>}

          <button type="submit" disabled={composing} className="gold-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            {composing ? 'Creating Draft…' : 'Create Draft for Review'}
          </button>
        </form>
      )}

      {tab === 'contacts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#C8C0D0]">Stored locally in <code className="text-[#F3BF4C]">data/state.json</code>.</p>
            <button
              onClick={() => setNewContactOpen((v) => !v)}
              className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Contact
            </button>
          </div>

          {newContactOpen && (
            <form onSubmit={handleAddContact} className="space-y-3 rounded-2xl border border-[#6B587C] bg-[#362E3E] p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input required placeholder="Full Name" value={cName} onChange={(e) => setCName(e.target.value)} className="rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3 py-2 text-xs text-[#F7F5F9]" />
                <input type="email" placeholder="email@domain.com" value={cEmail} onChange={(e) => setCEmail(e.target.value)} className="rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3 py-2 text-xs text-[#F7F5F9]" />
                <input placeholder="+919876543210" value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3 py-2 text-xs text-[#F7F5F9]" />
                <input placeholder="@instagram" value={cIg} onChange={(e) => setCIg(e.target.value)} className="rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3 py-2 text-xs text-[#F7F5F9]" />
                <div className="flex gap-2">
                  <input placeholder="Role" value={cRole} onChange={(e) => setCRole(e.target.value)} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-3 py-2 text-xs text-[#F7F5F9]" />
                  <button type="submit" className="gold-btn rounded-xl px-4 text-xs font-semibold">Save</button>
                </div>
              </div>
              {contactError && <p className="text-xs text-[#F3BF4C]">{contactError}</p>}
            </form>
          )}

          {contacts.length === 0 ? (
            <div className="rounded-2xl border border-[#6B587C]/55 bg-[#362E3E] p-10 text-center text-sm text-[#C8C0D0]">
              No saved contacts yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {contacts.map((c) => (
                <div key={c.id} className="rounded-2xl border border-[#6B587C]/60 bg-[#362E3E] p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-semibold text-[#F7F5F9]">{c.name}</h4>
                      <p className="text-xs text-[#C8C0D0]">{c.role}</p>
                    </div>
                    <button onClick={() => onDeleteContact(c.id)} className="rounded p-1 text-[#C8C0D0]/65 hover:text-[#F3BF4C]" title="Delete contact">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-3.5 space-y-1.5 font-mono text-[11px] text-[#C8C0D0]">
                    {c.email && <div className="flex items-center gap-2 truncate"><Mail className="h-3 w-3 text-[#F3BF4C] shrink-0" />{c.email}</div>}
                    {c.phone && <div className="flex items-center gap-2 truncate"><MessageCircle className="h-3 w-3 text-[#F3BF4C] shrink-0" />{c.phone}</div>}
                    {c.instagram && <div className="flex items-center gap-2 truncate"><Instagram className="h-3 w-3 text-[#F3BF4C] shrink-0" />{c.instagram}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="overflow-hidden rounded-2xl border border-[#6B587C]/65 bg-[#362E3E]">
          <div className="border-b border-[#6B587C]/45 bg-[#231F27] px-5 py-3 text-[11px] font-mono text-[#C8C0D0]">
            POST /api/mcp/rpc · Protocol MCP 2025-03-26
          </div>
          <div className="max-h-[420px] divide-y divide-[#6B587C]/35 overflow-y-auto">
            {auditLog.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    entry.status === 'blocked' || entry.status === 'error' || entry.status === 'awaiting_confirmation'
                      ? 'bg-[#F3BF4C]/18 text-[#F3BF4C] border border-[#F3BF4C]/50'
                      : 'bg-[#2C2830] text-[#F7F5F9] border border-[#6B587C]/60'
                  }`}>
                    {entry.status.replace('_', ' ')}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-[#F3BF4C]">
                    {entry.pluginId}/{entry.toolName || entry.method}
                  </span>
                  <span className="truncate text-[#C8C0D0]">{entry.summary}</span>
                </div>
                <span className="font-mono text-[10px] text-[#C8C0D0]/70">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {credPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231F27]/85 p-5 backdrop-blur-sm">
          <div className="animate-in-soft w-full max-w-md overflow-hidden rounded-2xl border border-[#6B587C] bg-[#2C2830] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#6B587C]/50 bg-[#362E3E] px-6 py-4">
              <h2 className="font-display text-base font-semibold capitalize text-[#F7F5F9]">Configure {credPlugin}</h2>
              <button onClick={() => setCredPlugin(null)} className="rounded-lg p-1 text-[#C8C0D0] hover:bg-[#6B587C]/35">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-6 text-xs">
              {credPlugin === 'gmail' && (
                <>
                  <p className="text-[#C8C0D0]">Use a Gmail App Password (SMTP) or OAuth2 token (<code className="text-[#F3BF4C]">gmail.send</code>).</p>
                  <input placeholder="GMAIL_USER (yourname@gmail.com)" value={credFields.gmailUser || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailUser: e.target.value }))} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 text-[#F7F5F9]" />
                  <input type="password" placeholder="GMAIL_APP_PASSWORD (16-char)" value={credFields.gmailAppPassword || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailAppPassword: e.target.value }))} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-[#F7F5F9]" />
                  <input type="password" placeholder="OR GMAIL_ACCESS_TOKEN" value={credFields.gmailAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailAccessToken: e.target.value }))} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-[#F7F5F9]" />
                </>
              )}
              {credPlugin === 'whatsapp' && (
                <>
                  <p className="text-[#C8C0D0]">From Meta Developer Console → WhatsApp Cloud API.</p>
                  <input placeholder="WHATSAPP_PHONE_NUMBER_ID" value={credFields.whatsappPhoneNumberId || ''} onChange={(e) => setCredFields((f) => ({ ...f, whatsappPhoneNumberId: e.target.value }))} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-[#F7F5F9]" />
                  <input type="password" placeholder="WHATSAPP_ACCESS_TOKEN" value={credFields.whatsappAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, whatsappAccessToken: e.target.value }))} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-[#F7F5F9]" />
                </>
              )}
              {credPlugin === 'instagram' && (
                <>
                  <p className="text-[#C8C0D0]">From Meta Graph API (requires numeric IGSID recipient).</p>
                  <input placeholder="INSTAGRAM_IG_USER_ID" value={credFields.instagramIgUserId || ''} onChange={(e) => setCredFields((f) => ({ ...f, instagramIgUserId: e.target.value }))} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-[#F7F5F9]" />
                  <input type="password" placeholder="INSTAGRAM_ACCESS_TOKEN" value={credFields.instagramAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, instagramAccessToken: e.target.value }))} className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-[#F7F5F9]" />
                </>
              )}
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#C8C0D0]">
                <input type="checkbox" checked={persistEnv} onChange={(e) => setPersistEnv(e.target.checked)} className="accent-[#F3BF4C]" />
                Persist to local <code className="text-[#F3BF4C]">.env</code> (gitignored)
              </label>
              {credStatus && (
                <div className="rounded-xl border border-[#F3BF4C] bg-[#362E3E] px-3.5 py-2.5 text-[#F7F5F9]">
                  {credStatus.text}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#6B587C]/50 bg-[#231F27] px-6 py-4">
              <button onClick={testConnector} disabled={credBusy !== null} className="inline-flex items-center gap-1.5 rounded-xl border border-[#6B587C] bg-[#362E3E] px-3.5 py-2 text-xs font-medium text-[#F7F5F9] hover:border-[#F3BF4C] disabled:opacity-50">
                {credBusy === 'test' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5 text-[#F3BF4C]" />}
                Test Connection
              </button>
              <div className="flex gap-2">
                <button onClick={() => setCredPlugin(null)} className="rounded-xl border border-[#6B587C] px-3.5 py-2 text-xs text-[#C8C0D0]">Close</button>
                <button onClick={saveConnectorCreds} disabled={credBusy !== null} className="gold-btn rounded-xl px-4 py-2 text-xs font-semibold">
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
