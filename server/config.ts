import dotenv from 'dotenv';

dotenv.config();

export interface RuntimeConfig {
  port: number;
  clientOrigin: string;
  geminiApiKey: string;
  geminiModel: string;
  geminiLiveModel: string;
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
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  geminiLiveModel: (process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live').trim(),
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

export function updateRuntimeConfig(partial: {
  geminiApiKey?: string;
  geminiModel?: string;
  geminiLiveModel?: string;
}): void {
  if (typeof partial.geminiApiKey === 'string') {
    config.geminiApiKey = partial.geminiApiKey.trim();
  }
  if (typeof partial.geminiModel === 'string' && partial.geminiModel.trim()) {
    config.geminiModel = partial.geminiModel.trim();
  }
  if (typeof partial.geminiLiveModel === 'string' && partial.geminiLiveModel.trim()) {
    config.geminiLiveModel = partial.geminiLiveModel.trim();
  }
}

export function getPublicConfigStatus() {
  return {
    geminiConfigured: hasGeminiKey(),
    geminiModel: config.geminiModel,
    geminiLiveModel: config.geminiLiveModel,
    availableModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Balanced)' },
      { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Deep)' },
      { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview' },
    ],
    connectors: {
      gmail: Boolean(config.gmailAccessToken) ? 'live' : 'sandbox',
      whatsapp: Boolean(config.whatsappAccessToken && config.whatsappPhoneNumberId) ? 'live' : 'sandbox',
      instagram: Boolean(config.instagramAccessToken && config.instagramIgUserId) ? 'live' : 'sandbox',
    },
  };
}
