import crypto from 'node:crypto';
import { getConfig, isWhatsappLive } from '../../config.js';
import { Contact, McpPluginAdapter, MessageDraft } from '../types.js';

export const whatsappPlugin: McpPluginAdapter = {
  id: 'whatsapp',
  name: 'WhatsApp',
  tagline: 'Real delivery via WhatsApp Business Cloud API or direct wa.me handoff link',
  version: '2.0.0',
  accent: '#22C55E',
  capabilities: ['drafts.compose', 'messages.send_confirmed', 'cloud_api.send', 'wa_me.handoff'],
  envKeys: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
  tools: [
    {
      name: 'whatsapp_compose_draft',
      pluginId: 'whatsapp',
      description:
        'Compose a WhatsApp message draft to a contact or phone number. Stores the draft for user review; never sends automatically.',
      inputSchema: {
        type: 'object',
        properties: {
          recipientName: { type: 'string', description: 'Person name' },
          recipientPhone: { type: 'string', description: 'International phone number with country code (e.g. +919876543210)' },
          body: { type: 'string', description: 'WhatsApp message text' },
        },
        required: ['recipientName', 'body'],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        requiresConfirmation: true,
      },
    },
    {
      name: 'whatsapp_send_confirmed_draft',
      pluginId: 'whatsapp',
      description:
        'Send a confirmed WhatsApp draft via Cloud API. REQUIRES draftId and user-approved confirmToken.',
      inputSchema: {
        type: 'object',
        properties: {
          draftId: { type: 'string', description: 'Draft ID returned by whatsapp_compose_draft' },
          confirmToken: { type: 'string', description: 'Confirmation token unlocked only by user action' },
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
  isLiveConfigured: isWhatsappLive,
  resolveTarget: (contact: Contact | null, rawTarget?: string) => {
    if (rawTarget && rawTarget.replace(/\D/g, '').length >= 7) return rawTarget.trim();
    if (contact?.phone) return contact.phone;
    return rawTarget?.trim() || '';
  },
  buildHandoffUrl: (draft) => {
    const digits = (draft.recipientTarget || '').replace(/\D/g, '');
    const text = encodeURIComponent(draft.body || '');
    return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
  },
  deliver: async (draft: MessageDraft) => {
    const toDigits = draft.recipientTarget.replace(/\D/g, '');
    if (toDigits.length < 8) {
      throw new Error('Please edit the draft and enter a valid phone number with country code (at least 8 digits, e.g. +919876543210).');
    }

    const cfg = getConfig();
    if (cfg.whatsappAccessToken && cfg.whatsappPhoneNumberId) {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.whatsappPhoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.whatsappAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: toDigits,
            type: 'text',
            text: { body: draft.body },
          }),
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`WhatsApp Cloud API error (${res.status}): ${errText.slice(0, 260)}`);
      }
      const data = (await res.json()) as { messages?: { id?: string }[] };
      return {
        externalId: data.messages?.[0]?.id || `wa-${crypto.randomUUID().slice(0, 8)}`,
        mode: 'live',
        note: 'Message sent live via WhatsApp Business Cloud API.',
      };
    }

    const handoffUrl = whatsappPlugin.buildHandoffUrl(draft);
    return {
      mode: 'handoff',
      handoffUrl,
      note: 'WhatsApp Cloud API credentials are not configured, so no message was sent by the server. Click "Open in WhatsApp" to send this exact pre-filled message in real WhatsApp.',
    };
  },
  testConnection: async () => {
    const cfg = getConfig();
    if (!cfg.whatsappAccessToken || !cfg.whatsappPhoneNumberId) {
      return { ok: false, detail: 'Missing WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID.' };
    }
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.whatsappPhoneNumberId)}?fields=display_phone_number,verified_name`,
      { headers: { Authorization: `Bearer ${cfg.whatsappAccessToken}` } }
    );
    if (!res.ok) {
      const err = await res.text();
      return { ok: false, detail: `WhatsApp Cloud API check failed (${res.status}): ${err.slice(0, 180)}` };
    }
    const info = (await res.json()) as { display_phone_number?: string; verified_name?: string };
    return {
      ok: true,
      detail: `Connected to WhatsApp Cloud API: ${info.verified_name || 'Business'} (${info.display_phone_number || cfg.whatsappPhoneNumberId}).`,
    };
  },
};
