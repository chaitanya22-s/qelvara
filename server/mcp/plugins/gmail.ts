import crypto from 'node:crypto';
import { getConfig } from '../../config.js';
import { Contact, McpPluginAdapter, MessageDraft } from '../types.js';

function encodeBase64Url(str: string): string {
  return Buffer.from(str, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export const gmailPlugin: McpPluginAdapter = {
  id: 'gmail',
  name: 'Gmail',
  tagline: 'Compose & send emails with mandatory draft confirmation',
  version: '1.2.0',
  accent: '#EA4335',
  capabilities: ['drafts.compose', 'messages.send_confirmed', 'contacts.resolve'],
  envKeys: ['GMAIL_ACCESS_TOKEN', 'GMAIL_FROM_EMAIL'],
  tools: [
    {
      name: 'gmail_compose_draft',
      pluginId: 'gmail',
      description:
        'Compose a Gmail email draft for a named contact or email address. Always stores the draft in pending_confirmation state and returns a preview; never sends automatically.',
      inputSchema: {
        type: 'object',
        properties: {
          recipientName: { type: 'string', description: 'Person name or recipient label' },
          recipientEmail: { type: 'string', description: 'Optional explicit email address override' },
          subject: { type: 'string', description: 'Clear email subject line' },
          body: { type: 'string', description: 'Complete email body text' },
        },
        required: ['recipientName', 'subject', 'body'],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        requiresConfirmation: true,
      },
    },
    {
      name: 'gmail_send_confirmed_draft',
      pluginId: 'gmail',
      description:
        'Send a previously created Gmail draft. REQUIRES a valid draftId and user-issued confirmToken obtained only after explicit user confirmation.',
      inputSchema: {
        type: 'object',
        properties: {
          draftId: { type: 'string', description: 'Draft ID returned by gmail_compose_draft' },
          confirmToken: { type: 'string', description: 'One-time token unlocked only by explicit user confirmation' },
        },
        required: ['draftId', 'confirmToken'],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        requiresConfirmation: true,
      },
    },
  ],
  isLiveConfigured: () => Boolean(getConfig().gmailAccessToken),
  resolveTarget: (contact: Contact | null, rawTarget?: string) => {
    if (rawTarget && rawTarget.includes('@')) return rawTarget.trim();
    if (contact?.email) return contact.email;
    return rawTarget?.trim() || 'unknown@example.com';
  },
  deliver: async (draft: MessageDraft) => {
    const cfg = getConfig();
    if (cfg.gmailAccessToken) {
      const fromLine = cfg.gmailFromEmail ? `From: ${cfg.gmailFromEmail}\r\n` : '';
      const rawMime = `${fromLine}To: ${draft.recipientTarget}\r\nSubject: ${draft.subject || 'Message from QELVARA'}\r\nContent-Type: text/plain; charset="UTF-8"\r\n\r\n${draft.body}`;
      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.gmailAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encodeBase64Url(rawMime) }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gmail API error (${res.status}): ${errText.slice(0, 240)}`);
      }
      const data = (await res.json()) as { id?: string };
      return {
        externalId: data.id || `gmail-${crypto.randomUUID().slice(0, 8)}`,
        mode: 'live',
        note: 'Dispatched via Gmail REST API.',
      };
    }

    return {
      externalId: `sbx-gmail-${crypto.randomBytes(4).toString('hex')}`,
      mode: 'sandbox',
      note: 'Sandbox delivery recorded locally. Add GMAIL_ACCESS_TOKEN in .env for real Gmail API delivery.',
    };
  },
};
