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
  gmail: { label: 'Gmail', openLabel: 'Open in Gmail', targetLabel: 'Email Address', placeholder: 'name@domain.com', icon: Mail },
  whatsapp: { label: 'WhatsApp', openLabel: 'Open in WhatsApp', targetLabel: 'Phone (country code)', placeholder: '+919876543210', icon: MessageCircle },
  instagram: { label: 'Instagram', openLabel: 'Copy & Open Instagram', targetLabel: 'Instagram @handle or IGSID', placeholder: '@username or IGSID', icon: Instagram },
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
      setFeedback('Draft updated — awaiting confirmation.');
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
    if (draft.handoffUrl) window.open(draft.handoffUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="cream-card animate-in-soft my-3 overflow-hidden rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7DACB] bg-[#F5ECE0]/70 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-3 py-1 text-xs font-semibold text-[#35251C]">
            <Icon className="h-3.5 w-3.5" />
            {meta.label} MCP
          </span>
          <span className="font-mono text-[11px] text-[#665043]">{draft.id}</span>
        </div>

        {draft.status === 'pending_confirmation' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#35251C] px-3 py-1 text-[10.5px] font-semibold text-[#FFFBF2]">
            <ShieldCheck className="h-3.5 w-3.5" /> Awaiting confirmation
          </span>
        )}
        {draft.status === 'sent' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#35251C] px-3 py-1 text-[10.5px] font-semibold text-[#FFFBF2]">
            <CheckCircle2 className="h-3.5 w-3.5" /> Sent live
          </span>
        )}
        {draft.status === 'handed_off' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B59F8E]/40 px-3 py-1 text-[10.5px] font-semibold text-[#35251C]">
            <ExternalLink className="h-3.5 w-3.5" /> Ready in {meta.label}
          </span>
        )}
        {draft.status === 'cancelled' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-3 py-1 text-[10.5px] font-medium text-[#665043]">
            <XCircle className="h-3.5 w-3.5" /> Cancelled
          </span>
        )}
        {draft.status === 'failed' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#35251C] px-3 py-1 text-[10.5px] font-semibold text-[#FFFBF2]">
            <AlertTriangle className="h-3.5 w-3.5" /> Send failed
          </span>
        )}
      </div>

      <div className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">Recipient</label>
            {editing ? (
              <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 text-sm text-[#35251C] focus:border-[#B59F8E] focus:outline-none" />
            ) : (
              <p className="text-sm font-semibold text-[#35251C]">{draft.recipientName}</p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">{meta.targetLabel}</label>
            {editing ? (
              <input value={recipientTarget} onChange={(e) => setRecipientTarget(e.target.value)} placeholder={meta.placeholder} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 font-mono text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none" />
            ) : (
              <p className="font-mono text-xs text-[#35251C]">
                {draft.recipientTarget || `Missing — click Edit to add ${meta.placeholder}`}
              </p>
            )}
          </div>
        </div>

        {draft.pluginId === 'gmail' && (
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">Subject</label>
            {editing ? (
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3 py-2 text-sm text-[#35251C]" />
            ) : (
              <p className="text-sm font-medium text-[#35251C]">{draft.subject}</p>
            )}
          </div>
        )}

        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">Message</label>
          {editing ? (
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-sm text-[#35251C]" />
          ) : (
            <div className="whitespace-pre-wrap rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-3 text-sm leading-relaxed text-[#35251C]">
              {draft.body}
            </div>
          )}
        </div>

        {(feedback || draft.externalMessageId || error || draft.errorMessage) && (
          <div className="rounded-xl border border-[#E7DACB] bg-[#F5ECE0] px-4 py-2.5 text-xs text-[#35251C]">
            {error || draft.errorMessage || (
              <>
                {feedback}
                {draft.externalMessageId && <span className="ml-1.5 font-mono text-[11px]">({draft.externalMessageId})</span>}
              </>
            )}
          </div>
        )}

        {draft.status === 'handed_off' && draft.handoffUrl && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7DACB] pt-4">
            <span className="text-xs text-[#665043]">Send straight from your real {meta.label} account:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(draft.body).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2 text-xs font-medium text-[#35251C]"
              >
                <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy'}
              </button>
              <button onClick={handleOpenHandoff} className="espresso-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold">
                <ExternalLink className="h-3.5 w-3.5" /> {meta.openLabel}
              </button>
            </div>
          </div>
        )}

        {isActionable && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7DACB] pt-4">
            <span className="text-xs text-[#665043]">
              {draft.deliveryMode === 'live' ? `Live ${meta.label} API ready` : `Prepares real ${meta.label} link`}
            </span>
            <div className="flex items-center gap-2">
              {editing ? (
                <button onClick={handleSave} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-full border border-[#B59F8E] bg-[#FFF6E8] px-3.5 py-2 text-xs font-semibold text-[#35251C]">
                  {busy === 'save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save
                </button>
              ) : (
                <button onClick={() => setEditing(true)} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2 text-xs font-medium text-[#35251C]">
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              )}
              <button onClick={handleCancel} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-[#665043] hover:text-[#35251C]">
                {busy === 'cancel' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />} Cancel
              </button>
              <button onClick={handleConfirm} disabled={busy !== null} className="espresso-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold">
                {busy === 'send' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : draft.deliveryMode === 'live' ? <Send className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                {draft.deliveryMode === 'live' ? 'Confirm & Send' : 'Confirm & Open Link'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
