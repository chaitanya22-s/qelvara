import { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, Shield, Sparkles, Wifi, X, AlertCircle } from 'lucide-react';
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
      setSavedMsg(persistEnv ? 'Saved to local .env (gitignored) & active server.' : 'Active in server memory.');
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
        text: `Connected to ${res.model} in ${res.latencyMs}ms (response: "${res.reply}").`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="animate-in-soft w-full max-w-lg overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0d1322] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-white">QELVARA Engine Settings</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
              config.geminiConfigured
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {config.geminiConfigured ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
              <span>
                {config.geminiConfigured
                  ? `GEMINI_API_KEY configured (${config.geminiModel})`
                  : 'GEMINI_API_KEY missing — add your key to enable live AI chat, analysis & Gemini Live voice'}
              </span>
            </div>
            {config.geminiConfigured && (
              <button
                onClick={handleClearKey}
                className="ml-2 shrink-0 rounded px-2 py-0.5 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
              >
                Clear
              </button>
            )}
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
              Google Gemini API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={config.geminiConfigured ? '•••••••••••••••• (enter new key to replace)' : 'AIzaSy...'}
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
            />
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-slate-400">
              <input
                type="checkbox"
                checked={persistEnv}
                onChange={(e) => setPersistEnv(e.target.checked)}
                className="accent-cyan-400"
              />
              Persist to local <code className="text-slate-300">.env</code> file (gitignored, never pushed)
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Streaming Chat Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
              >
                {config.availableModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Gemini Live Voice Model</label>
              <input
                value={liveModel}
                onChange={(e) => setLiveModel(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              MCP Connectors (Configure credentials in MCP Hub)
            </p>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {(['gmail', 'whatsapp', 'instagram'] as const).map((p) => (
                <div key={p} className="rounded-lg border border-slate-800 bg-slate-900/60 py-2">
                  <div className="font-medium capitalize text-white">{p}</div>
                  <div
                    className={`mt-0.5 text-[10px] font-semibold uppercase ${
                      config.connectors[p] === 'live' ? 'text-emerald-400' : 'text-cyan-300'
                    }`}
                  >
                    {config.connectors[p] === 'live' ? 'Live API' : 'Handoff Link'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {testResult && (
            <div
              className={`rounded-xl border px-3.5 py-2 text-xs ${
                testResult.ok
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
              }`}
            >
              {testResult.text}
            </div>
          )}
          {savedMsg && <p className="text-xs text-emerald-300">{savedMsg}</p>}
          {errMsg && <p className="text-xs text-rose-300">{errMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/40 px-5 py-3.5">
          <button
            onClick={handleTest}
            disabled={testing || (!config.geminiConfigured && !apiKey.trim())}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/12 px-3.5 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-40"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
            Test Connection
          </button>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Close
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Save Configuration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
