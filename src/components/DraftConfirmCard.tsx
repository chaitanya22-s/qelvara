import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Instagram,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { MessageDraft, PluginId } from '../types';

const PLUGIN_META: Record<
  PluginId,
  { label: string; openLabel: string; targetLabel: string; placeholder: string; icon: typeof Mail; badgeClass: string; headerBg: string }
> = {
  gmail: {
    label: 'Gmail',
    openLabel: 'Open in Gmail',
    targetLabel: 'Email Address',
    placeholder: 'name@domain.com',
    icon: Mail,
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    headerBg: 'from-rose-500/12 via-transparent to-transparent',
  },
  whatsapp: {
    label: 'WhatsApp',
    openLabel: 'Open in WhatsApp',
    targetLabel: 'Phone (with country code)',
    placeholder: '+919876543210',
    icon: MessageCircle,
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    headerBg: 'from-emerald-500/12 via-transparent to-transparent',
  },
  instagram: {
    label: 'Instagram',
    openLabel: 'Copy & Open Instagram',
    targetLabel: 'Instagram @handle or IGSID',
    placeholder: '@username or numeric IGSID',
    icon: Instagram,
    badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    headerBg: 'from-pink-500/12 via-transparent to-transparent',
  },
};

interface DraftConfirmCardProps {
  draft: MessageDraft;
  onUpdate: (
    id: string,
    updates: { recipientName?: string; recipientTarget?: string; subject?: string; body?: string }
  ) => Promise<void>;
  onConfirm: (id: string) => Promise<{ draft: MessageDraft; note: string }>;
  onCancel: (id: string) => Promise<void>;
}

export function DraftConfirmCard({ draft, onUpdate, onConfirm, onCancel }: DraftConfirmCardProps) {
  const meta = PLUGIN_META[draft.pluginId];
  const Icon = meta.icon;

  const missingTarget = !draft.recipientTarget.trim();
  const [editing, setEditing] = useState(missingTarget && draft.status === 'pending_confirmation');
  const [recipientName, setRecipientName] = useState(draft.recipientName);
  const [recipientTarget, setRecipientTarget] = useState(draft.recipientTarget);
  const [subject, setSubject] = useState(draft.subject || '');
  const [body, setBody] = useState(draft.body);
  const [busy, setBusy] = useState<'save' | 'send' | 'cancel' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRecipientName(draft.recipientName);
    setRecipientTarget(draft.recipientTarget);
    setSubject(draft.subject || '');
    setBody(draft.body);
  }, [draft.recipientName, draft.recipientTarget, draft.subject, draft.body]);

  const isActionable = draft.status === 'pending_confirmation' || draft.status === 'failed';

  const handleSave = async () => {
    setBusy('save');
    setError(null);
    try {
      await onUpdate(draft.id, {
        recipientName,
        recipientTarget,
        subject: draft.pluginId === 'gmail' ? subject : undefined,
        body,
      });
      setEditing(false);
      setFeedback('Draft saved — awaiting confirmation.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const handleConfirm = async () => {
    setBusy('send');
    setError(null);
    try {
      if (editing) {
        await onUpdate(draft.id, {
          recipientName,
          recipientTarget,
          subject: draft.pluginId === 'gmail' ? subject : undefined,
          body,
        });
        setEditing(false);
      }
      const res = await onConfirm(draft.id);
      setFeedback(res.note);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const handleCancel = async () => {
    setBusy('cancel');
    setError(null);
    try {
      await onCancel(draft.id);
      setFeedback('Draft cancelled — message was not sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const handleOpenHandoff = () => {
    if (draft.pluginId === 'instagram') {
      navigator.clipboard.writeText(draft.body).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    if (draft.handoffUrl) {
      window.open(draft.handoffUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      className={`animate-in-soft my-3 overflow-hidden rounded-2xl border bg-[#0c1220]/95 shadow-lg shadow-black/30 ${
        draft.status === 'sent'
          ? 'border-emerald-500/40'
          : draft.status === 'handed_off'
            ? 'border-cyan-500/40'
            : draft.status === 'failed'
              ? 'border-rose-500/45'
              : draft.status === 'cancelled'
                ? 'border-slate-700/50'
                : 'border-amber-400/40'
      }`}
    >
      {/* Header */}
      <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-gradient-to-r ${meta.headerBg} px-4 py-2.5`}>
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}>
            <Icon className="h-3.5 w-3.5" />
            {meta.label} MCP
          </span>
          <span className="font-mono text-[11px] text-slate-500">{draft.id}</span>
        </div>

        {draft.status === 'pending_confirmation' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            AWAITING CONFIRMATION
          </span>
        )}
        {draft.status === 'sent' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            SENT · LIVE
          </span>
        )}
        {draft.status === 'handed_off' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">
            <ExternalLink className="h-3.5 w-3.5" />
            READY TO OPEN IN {meta.label.toUpperCase()}
          </span>
        )}
        {draft.status === 'cancelled' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/50 bg-slate-800/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-400">
            <XCircle className="h-3.5 w-3.5" />
            CANCELLED
          </span>
        )}
        {draft.status === 'failed' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            SEND FAILED
          </span>
        )}
      </div>

      {/* Body */}
      <div className="space-y-3 p-4">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
              Recipient
            </label>
            {editing ? (
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            ) : (
              <p className="text-sm font-medium text-white">{draft.recipientName}</p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
              {meta.targetLabel}
            </label>
            {editing ? (
              <input
                value={recipientTarget}
                onChange={(e) => setRecipientTarget(e.target.value)}
                placeholder={meta.placeholder}
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 font-mono text-xs text-cyan-200 placeholder:text-slate-600 focus:border-cyan-400/60 focus:outline-none"
              />
            ) : (
              <p className={`font-mono text-xs ${draft.recipientTarget ? 'text-cyan-300' : 'text-amber-300'}`}>
                {draft.recipientTarget || `Missing — click Edit to add ${meta.placeholder}`}
              </p>
            )}
          </div>
        </div>

        {draft.pluginId === 'gmail' && (
          <div>
            <label className="mb-1 block text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
              Subject
            </label>
            {editing ? (
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            ) : (
              <p className="text-sm font-medium text-slate-100">{draft.subject}</p>
            )}
          </div>
        )}

        <div>
          <label className="mb-1 block text-[10.5px] font-medium uppercase tracking-wider text-slate-500">
            Message Draft
          </label>
          {editing ? (
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm leading-relaxed text-white focus:border-cyan-400/60 focus:outline-none"
            />
          ) : (
            <div className="whitespace-pre-wrap rounded-xl border border-slate-800/90 bg-[#070b14] px-3.5 py-2.5 text-sm leading-relaxed text-slate-200">
              {draft.body}
            </div>
          )}
        </div>

        {(feedback || draft.externalMessageId || error || draft.errorMessage) && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs ${
              error || draft.errorMessage
                ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                : draft.status === 'handed_off'
                  ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-100'
                  : 'border-emerald-500/25 bg-emerald-500/8 text-emerald-200/90'
            }`}
          >
            {error || draft.errorMessage || (
              <>
                {feedback}
                {draft.externalMessageId && (
                  <span className="ml-1.5 font-mono text-[11px] text-emerald-300">
                    ({draft.externalMessageId})
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {/* Handoff Real Link Bar */}
        {draft.status === 'handed_off' && draft.handoffUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
            <span className="text-[11px] text-slate-400">
              Direct API not configured — send straight from your real {meta.label} account:
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(draft.body).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs text-slate-200 hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied!' : 'Copy Text'}
              </button>
              <button
                onClick={handleOpenHandoff}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:brightness-110"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {meta.openLabel}
              </button>
            </div>
          </div>
        )}

        {/* Pending Action Bar */}
        {isActionable && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
            <span className="text-[11px] text-slate-400">
              {draft.deliveryMode === 'live'
                ? `Live ${meta.label} API ready · Confirm to send immediately`
                : `No server ${meta.label} token · Confirm to generate real ${meta.label} handoff link`}
            </span>
            <div className="flex items-center gap-2">
              {editing ? (
                <button
                  onClick={handleSave}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  {busy === 'save' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Save Edit
                </button>
              ) : (
                <button
                  onClick={() => setEditing(true)}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
              <button
                onClick={handleCancel}
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                {busy === 'cancel' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 shadow-md shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
              >
                {busy === 'send' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : draft.deliveryMode === 'live' ? <Send className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                {draft.deliveryMode === 'live' ? 'Confirm & Send' : `Confirm & Prepare Link`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
