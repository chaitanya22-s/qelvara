import { useState } from 'react';
import { KeyRound, Loader2, Shield, Sparkles, X, CheckCircle2 } from 'lucide-react';
import { PublicConfig } from '../types';

interface SettingsModalProps {
  open: boolean;
  config: PublicConfig;
  onClose: () => void;
  onSave: (payload: { geminiApiKey?: string; geminiModel?: string; geminiLiveModel?: string }) => Promise<void>;
}

export function SettingsModal({ open, config, onClose, onSave }: SettingsModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState(config.geminiModel);
  const [liveModel, setLiveModel] = useState(config.geminiLiveModel);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg(null);
    setErrMsg(null);
    try {
      await onSave({
        ...(apiKey.trim() ? { geminiApiKey: apiKey.trim() } : {}),
        geminiModel: model,
        geminiLiveModel: liveModel,
      });
      setApiKey('');
      setSavedMsg('Runtime configuration updated.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    setSaving(true);
    try {
      await onSave({ geminiApiKey: '' });
      setSavedMsg('Cleared runtime key — reverted to Local Engine.');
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
          {/* Status */}
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
              config.geminiConfigured
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {config.geminiConfigured
                  ? `Live Gemini Connected (${config.geminiModel})`
                  : 'Running on QELVARA Local Engine (Demo Mode)'}
              </span>
            </div>
            {config.geminiConfigured && (
              <button
                onClick={handleClearKey}
                className="rounded px-2 py-0.5 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
              >
                Clear Key
              </button>
            )}
          </div>

          {/* API Key */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
              Gemini API Key (kept in server memory only)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={config.geminiConfigured ? '•••••••••••••••• (enter new key to replace)' : 'AIza... (leave empty for Local Engine)'}
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              For permanent configuration, set <code className="text-slate-400">GEMINI_API_KEY</code> in <code className="text-slate-400">.env</code>. Never commit keys to Git.
            </p>
          </div>

          {/* Models */}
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

          {/* MCP connector status */}
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              MCP Plugin Connectors
            </p>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {(['gmail', 'whatsapp', 'instagram'] as const).map((p) => (
                <div key={p} className="rounded-lg border border-slate-800 bg-slate-900/60 py-2">
                  <div className="font-medium capitalize text-white">{p}</div>
                  <div
                    className={`mt-0.5 text-[10px] font-semibold uppercase ${
                      config.connectors[p] === 'live' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {config.connectors[p]}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {savedMsg && <p className="text-xs text-emerald-300">{savedMsg}</p>}
          {errMsg && <p className="text-xs text-rose-300">{errMsg}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-800 bg-slate-950/40 px-5 py-3.5">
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
  );
}
