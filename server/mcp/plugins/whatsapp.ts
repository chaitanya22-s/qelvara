import crypto from 'node:crypto';
import { getConfig } from '../../config.js';
import { Contact, McpPluginAdapter, MessageDraft } from '../types.js';

export const whatsappPlugin: McpPluginAdapter = {
  id: 'whatsapp',
  name: 'WhatsApp',
  tagline: 'Draft & send WhatsApp messages after user sign-off',
  version: '1.1.0',
  accent: '#22C55E',
  capabilities: ['drafts.compose', 'messages.send_confirmed', 'contacts.resolve'],
  envKeys: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
  tools: [
    {
      name: 'whatsapp_compose_draft',
      pluginId: 'whatsapp',
      description:
        'Compose a WhatsApp message draft to a named contact or phone number. Stores the draft for user review; never sends without explicit user confirmation.',
      inputSchema: {
        type: 'object',
        properties: {
          recipientName: { type: 'string', description: 'Person name' },
          recipientPhone: { type: 'string', description: 'Optional phone number with country code' },
          body: { type: 'string', description: 'Concise WhatsApp message text' },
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
        'Send a confirmed WhatsApp draft. REQUIRES draftId and user-approved confirmToken.',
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
  isLiveConfigured: () => Boolean(getConfig().whatsappAccessToken && getConfig().whatsappPhoneNumberId),
  resolveTarget: (contact: Contact | null, rawTarget?: string) => {
    if (rawTarget && /\d{7,}/.test(rawTarget.replace(/\D/g, ''))) return rawTarget.trim();
    if (contact?.phone) return contact.phone;
    return rawTarget?.trim() || 'Phone number required';
  },
  deliver: async (draft: MessageDraft) => {
    const cfg = getConfig();
    if (cfg.whatsappAccessToken && cfg.whatsappPhoneNumberId) {
      const toDigits = draft.recipientTarget.replace(/\D/g, '');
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
        throw new Error(`WhatsApp Cloud API error (${res.status}): ${errText.slice(0, 240)}`);
      }
      const data = (await res.json()) as { messages?: { id?: string }[] };
      return {
        externalId: data.messages?.[0]?.id || `wa-${crypto.randomUUID().slice(0, 8)}`,
        mode: 'live',
        note: 'Dispatched via WhatsApp Business Cloud API.',
      };
    }

    return {
      externalId: `sbx-wa-${crypto.randomBytes(4).toString('hex')}`,
      mode: 'sandbox',
      note: 'Sandbox delivery recorded locally. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env for live WhatsApp delivery.',
    };
  },
};
