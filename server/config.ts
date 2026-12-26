import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

export interface RuntimeConfig {
  port: number;
  clientOrigin: string;
  geminiApiKey: string;
  geminiModel: string;
  geminiLiveModel: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  gmailUser: string;
  gmailAppPassword: string;
  gmailAccessToken: string;
  gmailFromEmail: string;
  whatsappAccessToken: string;
  whatsappPhoneNumberId: string;
  instagramAccessToken: string;
  instagramIgUserId: string;
}

const config: RuntimeConfig = {
  port: Number(process.env.PORT || 8787),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  geminiApiKey: (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-3-flash-preview').trim(),
  geminiLiveModel: (process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live').trim(),
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  gmailUser: (process.env.GMAIL_USER || '').trim(),
  gmailAppPassword: (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim(),
  gmailAccessToken: (process.env.GMAIL_ACCESS_TOKEN || '').trim(),
  gmailFromEmail: (process.env.GMAIL_FROM_EMAIL || '').trim(),
  whatsappAccessToken: (process.env.WHATSAPP_ACCESS_TOKEN || '').trim(),
  whatsappPhoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
  instagramAccessToken: (process.env.INSTAGRAM_ACCESS_TOKEN || '').trim(),
  instagramIgUserId: (process.env.INSTAGRAM_IG_USER_ID || '').trim(),
};

export function getConfig(): RuntimeConfig {
  return config;
}

export function hasGeminiKey(): boolean {
  return config.geminiApiKey.length > 0;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(config.supabaseUrl && config.supabaseServiceRoleKey);
}

export function isGmailLive(): boolean {
  return Boolean(config.gmailAccessToken || (config.gmailUser && config.gmailAppPassword));
}

export function isWhatsappLive(): boolean {
  return Boolean(config.whatsappAccessToken && config.whatsappPhoneNumberId);
}

export function isInstagramLive(): boolean {
  return Boolean(config.instagramAccessToken && config.instagramIgUserId);
}

const ENV_FILE = path.resolve(process.cwd(), '.env');

function persistEnvUpdates(entries: Record<string, string>) {
  try {
    const existingLines = fs.existsSync(ENV_FILE)
      ? fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)
      : [];
    const map = new Map<string, string>();
    const order: string[] = [];

    for (const line of existingLines) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) {
        map.set(m[1], m[2]);
        if (!order.includes(m[1])) order.push(m[1]);
      }
    }

    for (const [k, v] of Object.entries(entries)) {
      map.set(k, v);
      if (!order.includes(k)) order.push(k);
    }

    const out = order.map((k) => `${k}=${map.get(k) ?? ''}`).join('\n') + '\n';
    fs.writeFileSync(ENV_FILE, out, 'utf8');
  } catch (err) {
    console.error('Failed to persist .env:', err);
  }
}

export function updateRuntimeConfig(partial: {
  geminiApiKey?: string;
  geminiModel?: string;
  geminiLiveModel?: string;
  persist?: boolean;
}): void {
  const envPatch: Record<string, string> = {};
  if (typeof partial.geminiApiKey === 'string') {
    config.geminiApiKey = partial.geminiApiKey.trim();
    envPatch.GEMINI_API_KEY = config.geminiApiKey;
  }
  if (typeof partial.geminiModel === 'string' && partial.geminiModel.trim()) {
    config.geminiModel = partial.geminiModel.trim();
    envPatch.GEMINI_MODEL = config.geminiModel;
  }
  if (typeof partial.geminiLiveModel === 'string' && partial.geminiLiveModel.trim()) {
    config.geminiLiveModel = partial.geminiLiveModel.trim();
    envPatch.GEMINI_LIVE_MODEL = config.geminiLiveModel;
  }
  if (partial.persist && Object.keys(envPatch).length > 0) {
    persistEnvUpdates(envPatch);
  }
}

export function updatePluginCredentials(
  pluginId: 'gmail' | 'whatsapp' | 'instagram',
  creds: Record<string, string | undefined>,
  persist = false
): void {
  const envPatch: Record<string, string> = {};
  if (pluginId === 'gmail') {
    if (typeof creds.gmailUser === 'string') {
      config.gmailUser = creds.gmailUser.trim();
      envPatch.GMAIL_USER = config.gmailUser;
    }
    if (typeof creds.gmailAppPassword === 'string') {
      config.gmailAppPassword = creds.gmailAppPassword.replace(/\s+/g, '').trim();
      envPatch.GMAIL_APP_PASSWORD = config.gmailAppPassword;
    }
    if (typeof creds.gmailAccessToken === 'string') {
      config.gmailAccessToken = creds.gmailAccessToken.trim();
      envPatch.GMAIL_ACCESS_TOKEN = config.gmailAccessToken;
    }
    if (typeof creds.gmailFromEmail === 'string') {
      config.gmailFromEmail = creds.gmailFromEmail.trim();
      envPatch.GMAIL_FROM_EMAIL = config.gmailFromEmail;
    }
  } else if (pluginId === 'whatsapp') {
    if (typeof creds.whatsappAccessToken === 'string') {
      config.whatsappAccessToken = creds.whatsappAccessToken.trim();
      envPatch.WHATSAPP_ACCESS_TOKEN = config.whatsappAccessToken;
    }
    if (typeof creds.whatsappPhoneNumberId === 'string') {
      config.whatsappPhoneNumberId = creds.whatsappPhoneNumberId.trim();
      envPatch.WHATSAPP_PHONE_NUMBER_ID = config.whatsappPhoneNumberId;
    }
  } else if (pluginId === 'instagram') {
    if (typeof creds.instagramAccessToken === 'string') {
      config.instagramAccessToken = creds.instagramAccessToken.trim();
      envPatch.INSTAGRAM_ACCESS_TOKEN = config.instagramAccessToken;
    }
    if (typeof creds.instagramIgUserId === 'string') {
      config.instagramIgUserId = creds.instagramIgUserId.trim();
      envPatch.INSTAGRAM_IG_USER_ID = config.instagramIgUserId;
    }
  }
  if (persist && Object.keys(envPatch).length > 0) {
    persistEnvUpdates(envPatch);
  }
}

export function getPublicConfigStatus() {
  return {
    database: isSupabaseConfigured() ? 'supabase' : 'local-json',
    geminiConfigured: hasGeminiKey(),
    geminiModel: config.geminiModel,
    geminiLiveModel: config.geminiLiveModel,
    availableModels: [
      { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview (Fast · Default)' },
      { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite (Ultra Fast)' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
      { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
      { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview (Deep)' },
    ],
    connectors: {
      gmail: isGmailLive() ? 'live' : 'handoff',
      whatsapp: isWhatsappLive() ? 'live' : 'handoff',
      instagram: isInstagramLive() ? 'live' : 'handoff',
    },
    connectorDetails: {
      gmail: {
        authType: config.gmailAccessToken ? 'oauth' : config.gmailUser && config.gmailAppPassword ? 'smtp' : 'none',
        account: config.gmailUser || config.gmailFromEmail || '',
      },
      whatsapp: {
        phoneNumberIdSet: Boolean(config.whatsappPhoneNumberId),
        tokenSet: Boolean(config.whatsappAccessToken),
      },
      instagram: {
        igUserIdSet: Boolean(config.instagramIgUserId),
        tokenSet: Boolean(config.instagramAccessToken),
      },
    },
  };
}
