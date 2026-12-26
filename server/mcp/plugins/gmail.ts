import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { getConfig, isGmailLive } from '../../config.js';
import { Contact, McpPluginAdapter, MessageDraft } from '../types.js';

function encodeBase64Url(str: string): string {
  return Buffer.from(str, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const gmailPlugin: McpPluginAdapter = {
  id: 'gmail',
  name: 'Gmail',
  tagline: 'Real email delivery via Gmail SMTP / OAuth2 REST API or pre-filled Gmail compose',
  version: '2.0.0',
  accent: '#EA4335',
  capabilities: ['drafts.compose', 'messages.send_confirmed', 'smtp.send', 'oauth.gmail_send'],
  envKeys: ['GMAIL_USER', 'GMAIL_APP_PASSWORD', 'GMAIL_ACCESS_TOKEN'],
  tools: [
    {
      name: 'gmail_compose_draft',
      pluginId: 'gmail',
      description:
        'Compose a Gmail email draft for a recipient. Always stores the draft in pending_confirmation state; never sends automatically.',
      inputSchema: {
        type: 'object',
        properties: {
          recipientName: { type: 'string', description: 'Person name or recipient label' },
          recipientEmail: { type: 'string', description: 'Valid email address (e.g. name@domain.com)' },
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
        'Send a confirmed Gmail draft via SMTP/API. REQUIRES draftId and user-issued confirmToken.',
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
  isLiveConfigured: isGmailLive,
  resolveTarget: (contact: Contact | null, rawTarget?: string) => {
    if (rawTarget && rawTarget.includes('@')) return rawTarget.trim();
    if (contact?.email) return contact.email;
    return rawTarget?.trim() || '';
  },
  buildHandoffUrl: (draft) => {
    const params = new URLSearchParams({
      view: 'cm',
      fs: '1',
      to: draft.recipientTarget || '',
      su: draft.subject || '',
      body: draft.body || '',
    });
    return `https://mail.google.com/mail/?${params.toString()}`;
  },
  deliver: async (draft: MessageDraft) => {
    if (!EMAIL_RE.test(draft.recipientTarget)) {
      throw new Error('Please edit the draft and enter a valid recipient email address (e.g. name@domain.com).');
    }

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
        throw new Error(`Gmail API error (${res.status}): ${errText.slice(0, 260)}`);
      }
      const data = (await res.json()) as { id?: string };
      return {
        externalId: data.id || `gmail-${crypto.randomUUID().slice(0, 8)}`,
        mode: 'live',
        note: 'Email sent live via Gmail REST API.',
      };
    }

    if (cfg.gmailUser && cfg.gmailAppPassword) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: cfg.gmailUser,
          pass: cfg.gmailAppPassword,
        },
      });
      const info = await transporter.sendMail({
        from: cfg.gmailFromEmail || cfg.gmailUser,
        to: draft.recipientTarget,
        subject: draft.subject || 'Message from QELVARA',
        text: draft.body,
      });
      return {
        externalId: info.messageId,
        mode: 'live',
        note: `Email delivered live via Gmail SMTP (${cfg.gmailUser}).`,
      };
    }

    const handoffUrl = gmailPlugin.buildHandoffUrl(draft);
    return {
      mode: 'handoff',
      handoffUrl,
      note: 'Direct Gmail credentials are not configured, so no email was sent by the server. Click "Open in Gmail" to send the pre-filled email from your real Gmail account, or configure Gmail SMTP/OAuth in MCP Hub.',
    };
  },
  testConnection: async () => {
    const cfg = getConfig();
    if (cfg.gmailAccessToken) {
      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
        headers: { Authorization: `Bearer ${cfg.gmailAccessToken}` },
      });
      if (!res.ok) {
        const err = await res.text();
        return { ok: false, detail: `Gmail OAuth check failed (${res.status}): ${err.slice(0, 180)}` };
      }
      const profile = (await res.json()) as { emailAddress?: string };
      return { ok: true, detail: `Connected to Gmail REST API as ${profile.emailAddress || 'authenticated user'}.` };
    }
    if (cfg.gmailUser && cfg.gmailAppPassword) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: cfg.gmailUser, pass: cfg.gmailAppPassword },
      });
      await transporter.verify();
      return { ok: true, detail: `Gmail SMTP login verified for ${cfg.gmailUser}.` };
    }
    return {
      ok: false,
      detail: 'No Gmail credentials configured yet. Add GMAIL_USER + GMAIL_APP_PASSWORD or GMAIL_ACCESS_TOKEN.',
    };
  },
};
