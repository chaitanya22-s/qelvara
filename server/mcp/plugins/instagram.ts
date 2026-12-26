import crypto from 'node:crypto';
import { getConfig } from '../../config.js';
import { Contact, McpPluginAdapter, MessageDraft } from '../types.js';

export const instagramPlugin: McpPluginAdapter = {
  id: 'instagram',
  name: 'Instagram',
  tagline: 'Compose & confirm Instagram DMs via Meta Graph MCP',
  version: '1.0.4',
  accent: '#E1306C',
  capabilities: ['drafts.compose', 'direct_messages.send_confirmed', 'handles.resolve'],
  envKeys: ['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_IG_USER_ID'],
  tools: [
    {
      name: 'instagram_compose_draft',
      pluginId: 'instagram',
      description:
        'Compose an Instagram Direct Message draft for a named contact or @handle. Always awaits explicit user confirmation before sending.',
      inputSchema: {
        type: 'object',
        properties: {
          recipientName: { type: 'string', description: 'Person name' },
          recipientHandle: { type: 'string', description: 'Optional @username or IG scoped ID override' },
          body: { type: 'string', description: 'Instagram DM body text' },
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
      name: 'instagram_send_confirmed_draft',
      pluginId: 'instagram',
      description:
        'Send a confirmed Instagram DM draft. REQUIRES draftId and user-approved confirmToken.',
      inputSchema: {
        type: 'object',
        properties: {
          draftId: { type: 'string', description: 'Draft ID returned by instagram_compose_draft' },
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
  isLiveConfigured: () => Boolean(getConfig().instagramAccessToken && getConfig().instagramIgUserId),
  resolveTarget: (contact: Contact | null, rawTarget?: string) => {
    if (rawTarget && rawTarget.trim().startsWith('@')) return rawTarget.trim();
    if (contact?.instagram) return contact.instagram;
    if (rawTarget?.trim()) {
      const cleaned = rawTarget.trim().replace(/\s+/g, '').toLowerCase();
      return cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
    }
    return '@unknown';
  },
  deliver: async (draft: MessageDraft) => {
    const cfg = getConfig();
    if (cfg.instagramAccessToken && cfg.instagramIgUserId) {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.instagramIgUserId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.instagramAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            recipient: { id: draft.recipientTarget.replace(/^@/, '') },
            message: { text: draft.body },
          }),
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Instagram Graph API error (${res.status}): ${errText.slice(0, 240)}`);
      }
      const data = (await res.json()) as { message_id?: string };
      return {
        externalId: data.message_id || `ig-${crypto.randomUUID().slice(0, 8)}`,
        mode: 'live',
        note: 'Dispatched via Instagram Messaging API.',
      };
    }

    return {
      externalId: `sbx-ig-${crypto.randomBytes(4).toString('hex')}`,
      mode: 'sandbox',
      note: 'Sandbox delivery recorded locally. Add INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_IG_USER_ID in .env for live Instagram DM delivery.',
    };
  },
};
