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
      setTestResult({ ok: true, text: `Connected to ${res.model} in ${res.latencyMs}ms (reply: "${res.reply}").` });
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#35251C]/40 p-5 backdrop-blur-xs">
      <div className="cream-card animate-in-soft w-full max-w-lg overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#E7DACB] px-6 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#35251C]" />
            <h2 className="font-display text-lg font-semibold text-[#35251C]">Settings</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-[#665043] hover:bg-[#F5ECE0]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex items-center justify-between rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-3 text-xs text-[#35251C]">
            <div className="flex items-center gap-2.5">
              {config.geminiConfigured ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
              <span>{config.geminiConfigured ? `GEMINI_API_KEY active (${config.geminiModel})` : 'GEMINI_API_KEY missing'}</span>
            </div>
            {config.geminiConfigured && (
              <button onClick={handleClearKey} className="text-[11px] font-medium text-[#665043] hover:text-[#35251C]">
                Clear
              </button>
            )}
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#665043]">
              <KeyRound className="h-3.5 w-3.5 text-[#35251C]" /> Google Gemini API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={config.geminiConfigured ? '•••••••••••••••• (enter new key to replace)' : 'AIzaSy...'}
              className="w-full rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-4 py-2.5 font-mono text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none"
            />
            <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[11px] text-[#665043]">
              <input type="checkbox" checked={persistEnv} onChange={(e) => setPersistEnv(e.target.checked)} className="accent-[#35251C]" />
              Persist to local <code className="font-mono text-[#35251C]">.env</code> (gitignored)
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#665043]">Chat Model</label>
              <select value={model} onChange={(e) => setModel(e.target.value)} className="w-full rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none">
                {config.availableModels.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#665043]">Live Voice Model</label>
              <input value={liveModel} onChange={(e) => setLiveModel(e.target.value)} className="w-full rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] px-3.5 py-2.5 font-mono text-xs text-[#35251C] focus:border-[#B59F8E] focus:outline-none" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7DACB] bg-[#FFF6E8] p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#665043]">
              <Shield className="h-3.5 w-3.5 text-[#35251C]" /> MCP Connectors
            </p>
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              {(['gmail', 'whatsapp', 'instagram'] as const).map((p) => (
                <div key={p} className="rounded-xl border border-[#E7DACB] bg-[#FFFBF2] py-2.5">
                  <div className="font-semibold capitalize text-[#35251C]">{p}</div>
                  <div className="mt-0.5 text-[10px] font-medium uppercase text-[#665043]">
                    {config.connectors[p] === 'live' ? 'Live API' : 'Handoff'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {testResult && <div className="rounded-xl border border-[#B59F8E] bg-[#F5ECE0] px-4 py-2.5 text-xs text-[#35251C]">{testResult.text}</div>}
          {savedMsg && <p className="text-xs font-medium text-[#35251C]">{savedMsg}</p>}
          {errMsg && <p className="text-xs font-medium text-[#35251C]">{errMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7DACB] bg-[#FFF6E8] px-6 py-4">
          <button
            onClick={handleTest}
            disabled={testing || (!config.geminiConfigured && !apiKey.trim())}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-4 py-2 text-xs font-medium text-[#35251C] disabled:opacity-40"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
            Test Connection
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-full border border-[#E7DACB] bg-[#FFFBF2] px-4 py-2 text-xs text-[#665043]">Close</button>
            <button onClick={handleSave} disabled={saving} className="espresso-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
