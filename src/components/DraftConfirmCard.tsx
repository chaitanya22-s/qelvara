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
  { label: string; openLabel: string; targetLabel: string; placeholder: string; icon: typeof Mail }
> = {
  gmail: {
    label: 'Gmail',
    openLabel: 'Open in Gmail',
    targetLabel: 'Email Address',
    placeholder: 'name@domain.com',
    icon: Mail,
  },
  whatsapp: {
    label: 'WhatsApp',
    openLabel: 'Open in WhatsApp',
    targetLabel: 'Phone (with country code)',
    placeholder: '+919876543210',
    icon: MessageCircle,
  },
  instagram: {
    label: 'Instagram',
    openLabel: 'Copy & Open Instagram',
    targetLabel: 'Instagram @handle or IGSID',
    placeholder: '@username or numeric IGSID',
    icon: Instagram,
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
      className={`animate-in-soft my-4 overflow-hidden rounded-2xl border bg-[#362E3E] ${
        draft.status === 'pending_confirmation' || draft.status === 'failed'
          ? 'border-[#F3BF4C]'
          : 'border-[#6B587C]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#6B587C]/50 bg-[#2C2830]/60 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#6B587C] bg-[#362E3E] px-2.5 py-1 text-xs font-semibold text-[#F7F5F9]">
            <Icon className="h-3.5 w-3.5 text-[#F3BF4C]" />
            {meta.label} MCP
          </span>
          <span className="font-mono text-[11px] text-[#C8C0D0]/80">{draft.id}</span>
        </div>

        {draft.status === 'pending_confirmation' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3BF4C] px-3 py-1 text-[10.5px] font-bold tracking-wide text-[#231F27]">
            <ShieldCheck className="h-3.5 w-3.5" />
            AWAITING CONFIRMATION
          </span>
        )}
        {draft.status === 'sent' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3BF4C] bg-[#F3BF4C]/18 px-3 py-1 text-[10.5px] font-semibold text-[#F3BF4C]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            SENT · LIVE
          </span>
        )}
        {draft.status === 'handed_off' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6B587C] bg-[#2C2830] px-3 py-1 text-[10.5px] font-semibold text-[#F7F5F9]">
            <ExternalLink className="h-3.5 w-3.5 text-[#F3BF4C]" />
            READY IN {meta.label.toUpperCase()}
          </span>
        )}
        {draft.status === 'cancelled' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6B587C]/60 bg-[#2C2830] px-3 py-1 text-[10.5px] font-semibold text-[#C8C0D0]">
            <XCircle className="h-3.5 w-3.5" />
            CANCELLED
          </span>
        )}
        {draft.status === 'failed' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3BF4C] bg-[#231F27] px-3 py-1 text-[10.5px] font-semibold text-[#F3BF4C]">
            <AlertTriangle className="h-3.5 w-3.5" />
            SEND FAILED
          </span>
        )}
      </div>

      <div className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
              Recipient
            </label>
            {editing ? (
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full rounded-xl border border-[#6B587C] bg-[#2C2830] px-3 py-2 text-sm text-[#F7F5F9] focus:border-[#F3BF4C] focus:outline-none"
              />
            ) : (
              <p className="text-sm font-medium text-[#F7F5F9]">{draft.recipientName}</p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
              {meta.targetLabel}
            </label>
            {editing ? (
              <input
                value={recipientTarget}
                onChange={(e) => setRecipientTarget(e.target.value)}
                placeholder={meta.placeholder}
                className="w-full rounded-xl border border-[#6B587C] bg-[#2C2830] px-3 py-2 font-mono text-xs text-[#F3BF4C] placeholder:text-[#C8C0D0]/55 focus:border-[#F3BF4C] focus:outline-none"
              />
            ) : (
              <p className={`font-mono text-xs ${draft.recipientTarget ? 'text-[#F7F5F9]' : 'text-[#F3BF4C]'}`}>
                {draft.recipientTarget || `Missing — click Edit to add ${meta.placeholder}`}
              </p>
            )}
          </div>
        </div>

        {draft.pluginId === 'gmail' && (
          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
              Subject
            </label>
            {editing ? (
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-[#6B587C] bg-[#2C2830] px-3 py-2 text-sm text-[#F7F5F9] focus:border-[#F3BF4C] focus:outline-none"
              />
            ) : (
              <p className="text-sm font-medium text-[#F7F5F9]">{draft.subject}</p>
            )}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
            Message Draft
          </label>
          {editing ? (
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-xl border border-[#6B587C] bg-[#2C2830] px-3.5 py-2.5 text-sm leading-relaxed text-[#F7F5F9] focus:border-[#F3BF4C] focus:outline-none"
            />
          ) : (
            <div className="whitespace-pre-wrap rounded-xl border border-[#6B587C]/55 bg-[#2C2830] px-4 py-3 text-sm leading-relaxed text-[#F7F5F9]">
              {draft.body}
            </div>
          )}
        </div>

        {(feedback || draft.externalMessageId || error || draft.errorMessage) && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs ${
              error || draft.errorMessage
                ? 'border-[#F3BF4C] bg-[#231F27] text-[#F3BF4C]'
                : 'border-[#6B587C] bg-[#2C2830] text-[#F7F5F9]'
            }`}
          >
            {error || draft.errorMessage || (
              <>
                {feedback}
                {draft.externalMessageId && (
                  <span className="ml-1.5 font-mono text-[11px] text-[#F3BF4C]">
                    ({draft.externalMessageId})
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {draft.status === 'handed_off' && draft.handoffUrl && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#6B587C]/45 pt-4">
            <span className="text-xs text-[#C8C0D0]">
              Send straight from your real {meta.label} account:
            </span>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(draft.body).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#6B587C] bg-[#2C2830] px-3.5 py-2 text-xs font-medium text-[#F7F5F9] hover:border-[#F3BF4C]"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied' : 'Copy Text'}
              </button>
              <button
                onClick={handleOpenHandoff}
                className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {meta.openLabel}
              </button>
            </div>
          </div>
        )}

        {isActionable && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#6B587C]/45 pt-4">
            <span className="text-xs text-[#C8C0D0]">
              {draft.deliveryMode === 'live'
                ? `Live ${meta.label} API ready · Confirm to send`
                : `No server token · Confirm to generate ${meta.label} link`}
            </span>
            <div className="flex items-center gap-2.5">
              {editing ? (
                <button
                  onClick={handleSave}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#6B587C] bg-[#2C2830] px-3.5 py-2 text-xs font-semibold text-[#F7F5F9] hover:border-[#F3BF4C] disabled:opacity-50"
                >
                  {busy === 'save' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Save Edit
                </button>
              ) : (
                <button
                  onClick={() => setEditing(true)}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#6B587C] bg-[#2C2830] px-3.5 py-2 text-xs font-medium text-[#F7F5F9] hover:border-[#F3BF4C] disabled:opacity-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
              <button
                onClick={handleCancel}
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#6B587C]/70 bg-transparent px-3.5 py-2 text-xs font-medium text-[#C8C0D0] hover:border-[#6B587C] hover:text-[#F7F5F9] disabled:opacity-50"
              >
                {busy === 'cancel' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                disabled={busy !== null}
                className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                {busy === 'send' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : draft.deliveryMode === 'live' ? <Send className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                {draft.deliveryMode === 'live' ? 'Confirm & Send' : 'Confirm & Prepare Link'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
