import { useState } from 'react';
import {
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
  const [tab, setTab] = useState<'compose' | 'drafts' | 'contacts' | 'audit'>('compose');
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
    setCredFields({ gmailUser: config.connectorDetails?.gmail.account || '' });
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
      ? 'Email (name@domain.com)'
      : selectedPlugin === 'whatsapp'
        ? 'Phone with country code'
        : '@username or numeric IGSID';

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-7 overflow-y-auto px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#35251C]">Compose</h1>
          <p className="mt-1 text-sm text-[#665043]">
            Draft Gmail, WhatsApp, and Instagram messages behind a strict user confirmation gate.
          </p>
        </div>
        <button onClick={() => setTab('compose')} className="espresso-btn inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-semibold">
          <Plus className="h-4 w-4" />
          New Draft
        </button>
      </div>

      {/* MCP Plugin Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {plugins.map((plugin) => {
          const Icon = ICONS[plugin.id];
          return (
            <div key={plugin.id} className="cream-card rounded-3xl p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5ECE0] text-[#35251C]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#35251C]">{plugin.name}</h3>
                    <p className="font-mono text-[10.5px] text-[#665043]">v{plugin.version}</p>
                  </div>
                </div>
                <button
                  onClick={() => onTogglePlugin(plugin.id, !plugin.enabled)}
                  className={`relative h-6 w-11 rounded-full border transition ${
                    plugin.enabled ? 'border-[#35251C] bg-[#35251C]' : 'border-[#E7DACB] bg-[#F5ECE0]'
                  }`}
                  aria-label={`Toggle ${plugin.name}`}
                >
                  <span
                    className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all ${
                      plugin.enabled ? 'left-[22px] bg-[#FFFBF2]' : 'left-0.5 bg-[#B59F8E]'
                    }`}
                  />
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#665043]">{plugin.tagline}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[#E7DACB] pt-3">
                <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase ${
                  plugin.mode === 'live' ? 'bg-[#35251C] text-[#FFFBF2]' : 'bg-[#F5ECE0] text-[#665043]'
                }`}>
                  {plugin.mode === 'live' ? 'Live API' : 'Handoff'}
                </span>
                <button
                  onClick={() => openConnectorModal(plugin.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFF6E8] px-3 py-1 text-[11px] font-medium text-[#35251C] hover:border-[#B59F8E]"
                >
                  <Settings2 className="h-3 w-3" /> Configure
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E7DACB] pb-3.5">
        {[
          { id: 'compose', label: 'Compose', icon: Plus },
          { id: 'drafts', label: `Drafts (${pendingDrafts.length} pending)`, icon: Send },
          { id: 'contacts', label: `Contacts (${contacts.length})`, icon: Users },
          { id: 'audit', label: `Audit Log (${auditLog.length})`, icon: Terminal },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              tab === item.id
                ? 'bg-[#35251C] text-[#FFFBF2]'
                : 'bg-[#FFFBF2] border border-[#E7DACB] text-[#665043] hover:text-[#35251C]'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'compose' && (
        <form onSubmit={handleCompose} className="cream-card max-w-2xl space-y-5 rounded-3xl p-7">
          <div className="flex items-center gap-2 text-xs font-medium text-[#665043]">
            <ShieldCheck className="h-4 w-4 text-[#35251C]" />
            Creates a draft first — nothing is sent until you explicitly confirm.
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(['gmail', 'whatsapp', 'instagram'] as PluginId[]).map((pid) => {
              const Icon = ICONS[pid];
              const active = selectedPlugin === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setSelectedPlugin(pid)}
                  className={`flex items-center justify-center gap-2 rounded-2xl py-3 text-xs font-semibold capitalize transition ${
                    active ? 'espresso-btn' : 'border border-[#E7DACB] bg-[#FFF6E8] text-[#665043] hover:text-[#35251C]'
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
              <label className="mb-1.5 block text-xs font-medium text-[#665043]">Recipient Name</label>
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
                className="w-full rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-2.5 text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none"
              />
              <datalist id="qelvara-contacts">
                {contacts.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#665043]">{targetHint}</label>
              <input
                value={recipientTarget}
                onChange={(e) => setRecipientTarget(e.target.value)}
                placeholder={selectedPlugin === 'gmail' ? 'you@gmail.com' : selectedPlugin === 'whatsapp' ? '+919876543210' : '@handle'}
                className="w-full rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-2.5 font-mono text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none"
              />
            </div>
          </div>

          {selectedPlugin === 'gmail' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#665043]">Subject</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject"
                className="w-full rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-2.5 text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#665043]">Message</label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Start writing your message…"
              className="w-full rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-3 text-sm text-[#35251C] focus:border-[#B59F8E] focus:outline-none"
            />
          </div>

          {composeError && <p className="text-xs font-medium text-[#35251C]">{composeError}</p>}

          <div className="flex justify-end">
            <button type="submit" disabled={composing} className="espresso-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              {composing ? 'Creating…' : 'Create Draft'}
            </button>
          </div>
        </form>
      )}

      {tab === 'drafts' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#665043]">
              Pending Confirmation ({pendingDrafts.length})
            </h2>
            {pendingDrafts.length === 0 ? (
              <div className="cream-card mt-3 rounded-3xl p-10 text-center text-sm text-[#665043]">
                No drafts awaiting confirmation.
              </div>
            ) : (
              pendingDrafts.map((d) => (
                <DraftConfirmCard key={d.id} draft={d} onUpdate={onUpdateDraft} onConfirm={onConfirmDraft} onCancel={onCancelDraft} />
              ))
            )}
          </div>
          {historyDrafts.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#665043]">
                Sent &amp; Cancelled ({historyDrafts.length})
              </h2>
              {historyDrafts.map((d) => (
                <DraftConfirmCard key={d.id} draft={d} onUpdate={onUpdateDraft} onConfirm={onConfirmDraft} onCancel={onCancelDraft} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'contacts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#665043]">Saved locally in <code className="font-mono text-[#35251C]">data/state.json</code>.</p>
            <button onClick={() => setNewContactOpen((v) => !v)} className="espresso-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold">
              <UserPlus className="h-3.5 w-3.5" /> Add Contact
            </button>
          </div>

          {newContactOpen && (
            <form onSubmit={handleAddContact} className="cream-card space-y-3 rounded-3xl p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input required placeholder="Full Name" value={cName} onChange={(e) => setCName(e.target.value)} className="rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 text-xs text-[#35251C]" />
                <input type="email" placeholder="email@domain.com" value={cEmail} onChange={(e) => setCEmail(e.target.value)} className="rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 text-xs text-[#35251C]" />
                <input placeholder="+919876543210" value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 text-xs text-[#35251C]" />
                <input placeholder="@instagram" value={cIg} onChange={(e) => setCIg(e.target.value)} className="rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 text-xs text-[#35251C]" />
                <div className="flex gap-2">
                  <input placeholder="Role" value={cRole} onChange={(e) => setCRole(e.target.value)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 text-xs text-[#35251C]" />
                  <button type="submit" className="espresso-btn rounded-xl px-4 text-xs font-semibold">Save</button>
                </div>
              </div>
              {contactError && <p className="text-xs font-medium text-[#35251C]">{contactError}</p>}
            </form>
          )}

          {contacts.length === 0 ? (
            <div className="cream-card rounded-3xl p-10 text-center text-sm text-[#665043]">No saved contacts yet.</div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {contacts.map((c) => (
                <div key={c.id} className="cream-card rounded-3xl p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-semibold text-[#35251C]">{c.name}</h4>
                      <p className="text-xs text-[#665043]">{c.role}</p>
                    </div>
                    <button onClick={() => onDeleteContact(c.id)} className="rounded p-1 text-[#665043]/60 hover:text-[#35251C]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-3 space-y-1.5 font-mono text-[11px] text-[#665043]">
                    {c.email && <div className="flex items-center gap-2 truncate"><Mail className="h-3 w-3 text-[#35251C] shrink-0" />{c.email}</div>}
                    {c.phone && <div className="flex items-center gap-2 truncate"><MessageCircle className="h-3 w-3 text-[#35251C] shrink-0" />{c.phone}</div>}
                    {c.instagram && <div className="flex items-center gap-2 truncate"><Instagram className="h-3 w-3 text-[#35251C] shrink-0" />{c.instagram}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="cream-card overflow-hidden rounded-3xl">
          <div className="border-b border-[#E7DACB] bg-[#F5ECE0] px-5 py-3 font-mono text-[11px] text-[#665043]">
            POST /api/mcp/rpc · Protocol MCP 2025-03-26
          </div>
          <div className="max-h-[420px] divide-y divide-[#E7DACB] overflow-y-auto">
            {auditLog.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    entry.status === 'blocked' || entry.status === 'awaiting_confirmation'
                      ? 'bg-[#35251C] text-[#FFFBF2]'
                      : 'bg-[#F5ECE0] text-[#35251C]'
                  }`}>
                    {entry.status.replace('_', ' ')}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-medium text-[#35251C]">
                    {entry.pluginId}/{entry.toolName || entry.method}
                  </span>
                  <span className="truncate text-[#665043]">{entry.summary}</span>
                </div>
                <span className="font-mono text-[10px] text-[#665043]">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {credPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#35251C]/40 p-5 backdrop-blur-xs">
          <div className="cream-card animate-in-soft w-full max-w-md overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#E7DACB] px-6 py-4">
              <h2 className="font-display text-lg font-semibold capitalize text-[#35251C]">Configure {credPlugin}</h2>
              <button onClick={() => setCredPlugin(null)} className="rounded-lg p-1 text-[#665043] hover:bg-[#F5ECE0]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-6 text-xs">
              {credPlugin === 'gmail' && (
                <>
                  <p className="text-[#665043]">Use a Gmail App Password (SMTP) or OAuth2 token (<code className="text-[#35251C]">gmail.send</code>).</p>
                  <input placeholder="GMAIL_USER (yourname@gmail.com)" value={credFields.gmailUser || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailUser: e.target.value }))} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-[#35251C]" />
                  <input type="password" placeholder="GMAIL_APP_PASSWORD (16-char)" value={credFields.gmailAppPassword || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailAppPassword: e.target.value }))} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 font-mono text-[#35251C]" />
                  <input type="password" placeholder="OR GMAIL_ACCESS_TOKEN" value={credFields.gmailAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, gmailAccessToken: e.target.value }))} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 font-mono text-[#35251C]" />
                </>
              )}
              {credPlugin === 'whatsapp' && (
                <>
                  <p className="text-[#665043]">From Meta Developer Console → WhatsApp Cloud API.</p>
                  <input placeholder="WHATSAPP_PHONE_NUMBER_ID" value={credFields.whatsappPhoneNumberId || ''} onChange={(e) => setCredFields((f) => ({ ...f, whatsappPhoneNumberId: e.target.value }))} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 font-mono text-[#35251C]" />
                  <input type="password" placeholder="WHATSAPP_ACCESS_TOKEN" value={credFields.whatsappAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, whatsappAccessToken: e.target.value }))} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 font-mono text-[#35251C]" />
                </>
              )}
              {credPlugin === 'instagram' && (
                <>
                  <p className="text-[#665043]">From Meta Graph API (requires numeric IGSID recipient).</p>
                  <input placeholder="INSTAGRAM_IG_USER_ID" value={credFields.instagramIgUserId || ''} onChange={(e) => setCredFields((f) => ({ ...f, instagramIgUserId: e.target.value }))} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 font-mono text-[#35251C]" />
                  <input type="password" placeholder="INSTAGRAM_ACCESS_TOKEN" value={credFields.instagramAccessToken || ''} onChange={(e) => setCredFields((f) => ({ ...f, instagramAccessToken: e.target.value }))} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 font-mono text-[#35251C]" />
                </>
              )}
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#665043]">
                <input type="checkbox" checked={persistEnv} onChange={(e) => setPersistEnv(e.target.checked)} className="accent-[#35251C]" />
                Persist to local <code className="text-[#35251C]">.env</code> (gitignored)
              </label>
              {credStatus && (
                <div className="rounded-xl border border-[#B59F8E] bg-[#FFF6E8] px-3.5 py-2.5 text-[#35251C]">
                  {credStatus.text}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7DACB] bg-[#FFF6E8] px-6 py-4">
              <button onClick={testConnector} disabled={credBusy !== null} className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-4 py-2 text-xs font-medium text-[#35251C] disabled:opacity-50">
                {credBusy === 'test' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
                Test
              </button>
              <div className="flex gap-2">
                <button onClick={() => setCredPlugin(null)} className="rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-4 py-2 text-xs text-[#665043]">Close</button>
                <button onClick={saveConnectorCreds} disabled={credBusy !== null} className="espresso-btn rounded-full px-5 py-2 text-xs font-semibold">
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
