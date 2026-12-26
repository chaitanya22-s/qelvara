import { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Shield, Sparkles, Wifi, X } from 'lucide-react';
import { api } from '../api';
import { PublicConfig } from '../types';

interface SettingsModalProps {
  open: boolean;
  config: PublicConfig;
  onClose: () => void;
  onSave: (payload: { geminiApiKey?: string; geminiModel?: string; geminiLiveModel?: string; persist?: boolean }) => Promise<void>;
}

export function SettingsModal({ open, config, onClose, onSave }: SettingsModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState(config.geminiModel);
  const [liveModel, setLiveModel] = useState(config.geminiLiveModel);
  const [persistEnv, setPersistEnv] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg(null);
    setErrMsg(null);
    setTestResult(null);
    try {
      await onSave({
        ...(apiKey.trim() ? { geminiApiKey: apiKey.trim() } : {}),
        geminiModel: model,
        geminiLiveModel: liveModel,
        persist: persistEnv,
      });
      setApiKey('');
      setSavedMsg(persistEnv ? 'Saved to local .env & active server.' : 'Updated in server memory.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setErrMsg(null);
    try {
      if (apiKey.trim()) {
        await onSave({ geminiApiKey: apiKey.trim(), geminiModel: model, geminiLiveModel: liveModel, persist: persistEnv });
        setApiKey('');
      }
      const res = await api.testGemini();
      setTestResult({
        ok: true,
        text: `Connected to ${res.model} in ${res.latencyMs}ms (reply: "${res.reply}").`,
      });
    } catch (err) {
      setTestResult({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setTesting(false);
    }
  };

  const handleClearKey = async () => {
    setSaving(true);
    setTestResult(null);
    try {
      await onSave({ geminiApiKey: '', persist: persistEnv });
      setSavedMsg('Cleared Gemini API key.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231F27]/85 p-5 backdrop-blur-sm">
      <div className="animate-in-soft w-full max-w-lg overflow-hidden rounded-2xl border border-[#6B587C] bg-[#2C2830] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#6B587C]/50 bg-[#362E3E] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#F3BF4C]" />
            <h2 className="font-display text-base font-semibold text-[#F7F5F9]">Engine Settings</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-[#C8C0D0] transition hover:bg-[#6B587C]/35 hover:text-[#F7F5F9]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
            config.geminiConfigured ? 'border-[#6B587C] bg-[#362E3E] text-[#F7F5F9]' : 'border-[#F3BF4C] bg-[#362E3E] text-[#F3BF4C]'
          }`}>
            <div className="flex items-center gap-2.5">
              {config.geminiConfigured ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F3BF4C]" /> : <AlertCircle className="h-4 w-4 shrink-0 text-[#F3BF4C]" />}
              <span>
                {config.geminiConfigured
                  ? `GEMINI_API_KEY active (${config.geminiModel})`
                  : 'GEMINI_API_KEY missing'}
              </span>
            </div>
            {config.geminiConfigured && (
              <button onClick={handleClearKey} className="shrink-0 rounded px-2 py-0.5 text-[11px] font-medium text-[#C8C0D0] hover:text-[#F3BF4C]">
                Clear
              </button>
            )}
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C8C0D0]">
              <KeyRound className="h-3.5 w-3.5 text-[#F3BF4C]" />
              Google Gemini API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={config.geminiConfigured ? '•••••••••••••••• (enter new key to replace)' : 'AIzaSy...'}
              className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-xs text-[#F7F5F9] placeholder:text-[#C8C0D0]/55 focus:border-[#F3BF4C] focus:outline-none"
            />
            <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[11px] text-[#C8C0D0]">
              <input type="checkbox" checked={persistEnv} onChange={(e) => setPersistEnv(e.target.checked)} className="accent-[#F3BF4C]" />
              Persist to local <code className="text-[#F3BF4C]">.env</code> (gitignored)
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Chat Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3 py-2.5 text-xs text-[#F7F5F9] focus:border-[#F3BF4C] focus:outline-none"
              >
                {config.availableModels.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#231F27]">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#C8C0D0]">Live Voice Model</label>
              <input
                value={liveModel}
                onChange={(e) => setLiveModel(e.target.value)}
                className="w-full rounded-xl border border-[#6B587C]/70 bg-[#362E3E] px-3.5 py-2.5 font-mono text-xs text-[#F3BF4C] focus:border-[#F3BF4C] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#6B587C]/55 bg-[#362E3E] p-4">
            <p className="mb-3 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">
              <Shield className="h-3.5 w-3.5 text-[#F3BF4C]" />
              MCP Connectors
            </p>
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              {(['gmail', 'whatsapp', 'instagram'] as const).map((p) => (
                <div key={p} className="rounded-xl border border-[#6B587C]/60 bg-[#2C2830] py-2.5">
                  <div className="font-semibold capitalize text-[#F7F5F9]">{p}</div>
                  <div className="mt-0.5 text-[10px] font-semibold uppercase text-[#F3BF4C]">
                    {config.connectors[p] === 'live' ? 'Live API' : 'Handoff'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {testResult && (
            <div className={`rounded-xl border px-4 py-2.5 text-xs ${
              testResult.ok ? 'border-[#6B587C] bg-[#362E3E] text-[#F7F5F9]' : 'border-[#F3BF4C] bg-[#231F27] text-[#F3BF4C]'
            }`}>
              {testResult.text}
            </div>
          )}
          {savedMsg && <p className="text-xs text-[#F3BF4C]">{savedMsg}</p>}
          {errMsg && <p className="text-xs text-[#F3BF4C]">{errMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#6B587C]/50 bg-[#231F27] px-6 py-4">
          <button
            onClick={handleTest}
            disabled={testing || (!config.geminiConfigured && !apiKey.trim())}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#6B587C] bg-[#362E3E] px-4 py-2 text-xs font-medium text-[#F7F5F9] transition hover:border-[#F3BF4C] disabled:opacity-40"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5 text-[#F3BF4C]" />}
            Test Connection
          </button>
          <div className="flex gap-2.5">
            <button onClick={onClose} className="rounded-xl border border-[#6B587C] px-4 py-2 text-xs font-medium text-[#C8C0D0] hover:text-[#F7F5F9]">
              Close
            </button>
            <button onClick={handleSave} disabled={saving} className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
