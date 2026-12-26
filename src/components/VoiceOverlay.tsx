import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getWsUrl } from '../api';
import {
  createBrowserSpeechRecognition,
  downsampleToPcm16Base64,
  PcmAudioPlayer,
  SpeechRecognitionLike,
} from '../audio/voiceEngine';
import { HelpdeskTicket, MessageDraft, PublicConfig } from '../types';
import { stripMarkdownForSpeech } from '../utils/markdown';

interface VoiceOverlayProps {
  open: boolean;
  config: PublicConfig;
  latestAssistantReply: { id: string; text: string; streaming?: boolean } | null;
  onClose: () => void;
  onSendVoicePrompt: (text: string) => void;
}

type VoiceStatus = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error';

export function VoiceOverlay({
  open,
  config,
  latestAssistantReply,
  onClose,
  onSendVoicePrompt,
}: VoiceOverlayProps) {
  const [engine, setEngine] = useState<'gemini-live' | 'browser'>(
    config.geminiConfigured ? 'gemini-live' : 'browser'
  );
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [muted, setMuted] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [userTranscript, setUserTranscript] = useState('');
  const [assistantTranscript, setAssistantTranscript] = useState('');
  const [liveEvents, setLiveEvents] = useState<string[]>([]);
  const [manualText, setManualText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const liveWsRef = useRef<WebSocket | null>(null);
  const liveReadyRef = useRef(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const zeroGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // Snapshot message id present when Voice Studio opens so old replies are NEVER re-spoken!
  const baselineMsgIdRef = useRef<string | null>(null);
  const lastSpokenMsgIdRef = useRef<string | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const stopEverything = () => {
    liveReadyRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (zeroGainRef.current) {
      zeroGainRef.current.disconnect();
      zeroGainRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      try {
        rec.stop();
      } catch {
        // already stopped
      }
    }
    if (liveWsRef.current) {
      liveWsRef.current.close();
      liveWsRef.current = null;
    }
    playerRef.current?.close();
    playerRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setAudioLevel(0);
    setStatus('idle');
  };

  useEffect(() => {
    if (open) {
      // Capture baseline message ID when opened — never speak stale chat history
      baselineMsgIdRef.current = latestAssistantReply?.id || null;
      lastSpokenMsgIdRef.current = latestAssistantReply?.id || null;
      setUserTranscript('');
      setAssistantTranscript('');
      setLiveEvents([]);
      setErrorMsg(null);
      setEngine(config.geminiConfigured ? 'gemini-live' : 'browser');
    } else {
      stopEverything();
    }
    return () => stopEverything();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Speak only strictly NEW assistant replies generated after Voice Studio opened
  useEffect(() => {
    if (!open || engine !== 'browser' || !latestAssistantReply) return;
    if (latestAssistantReply.id === baselineMsgIdRef.current) return;

    setAssistantTranscript(latestAssistantReply.text);
    if (latestAssistantReply.streaming) {
      setStatus('thinking');
      return;
    }
    if (lastSpokenMsgIdRef.current === latestAssistantReply.id) return;
    lastSpokenMsgIdRef.current = latestAssistantReply.id;

    if (ttsEnabled && 'speechSynthesis' in window && latestAssistantReply.text) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(stripMarkdownForSpeech(latestAssistantReply.text).slice(0, 600));
      utterance.rate = 1.04;
      utterance.onstart = () => setStatus('speaking');
      utterance.onend = () => setStatus(recognitionRef.current ? 'listening' : 'idle');
      window.speechSynthesis.speak(utterance);
    } else {
      setStatus(recognitionRef.current ? 'listening' : 'idle');
    }
  }, [open, engine, latestAssistantReply, ttsEnabled]);

  const startVisualizer = (stream: MediaStream) => {
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    source.connect(analyser);
    audioCtxRef.current = ctx;
    analyserRef.current = analyser;
    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      setAudioLevel(Math.min(1, sum / (data.length * 140)));
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
    return { ctx, source };
  };

  const startBrowserVoice = async (notice?: string) => {
    stopEverything();
    setErrorMsg(notice || null);
    setUserTranscript('');
    const rec = createBrowserSpeechRecognition();
    if (!rec) {
      setErrorMsg('Web Speech API is unavailable in this browser. Try Chrome/Edge or type a message below.');
      setStatus('error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      startVisualizer(stream);
    } catch (err) {
      setErrorMsg(
        `Microphone access failed (${err instanceof Error ? err.message : 'permission denied'}). You can still type below.`
      );
    }

    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      if (mutedRef.current) return;
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalChunk += transcript;
        else interim += transcript;
      }
      if (interim) setUserTranscript(interim);
      if (finalChunk.trim()) {
        setUserTranscript(finalChunk.trim());
        setStatus('thinking');
        onSendVoicePrompt(finalChunk.trim());
      }
    };
    rec.onerror = (evt) => {
      if (evt.error !== 'no-speech' && evt.error !== 'aborted') {
        setErrorMsg(`Voice recognition error: ${evt.error}`);
      }
    };
    rec.onend = () => {
      if (recognitionRef.current === rec) {
        try {
          rec.start();
        } catch {
          // ended intentionally
        }
      }
    };
    recognitionRef.current = rec;
    try {
      rec.start();
      setStatus('listening');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start speech recognition.');
      setStatus('error');
    }
  };

  const startGeminiLive = async () => {
    stopEverything();
    setErrorMsg(null);
    setUserTranscript('');
    setAssistantTranscript('');
    setLiveEvents([]);
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      mediaStreamRef.current = stream;
      const { ctx, source } = startVisualizer(stream);

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      playerRef.current = new PcmAudioPlayer();
      const ws = new WebSocket(getWsUrl('/ws/live'));
      liveWsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'live:ready') {
            liveReadyRef.current = true;
            setStatus('listening');
            setLiveEvents((prev) => [`Connected to ${msg.model}`, ...prev].slice(0, 4));
          } else if (msg.type === 'live:audio' && msg.data) {
            setStatus('speaking');
            playerRef.current?.playBase64Pcm24k(msg.data);
          } else if (msg.type === 'live:input_transcript' && msg.text) {
            setUserTranscript((prev) => `${prev} ${msg.text}`.trim());
          } else if (msg.type === 'live:output_transcript' && msg.text) {
            setAssistantTranscript((prev) => `${prev} ${msg.text}`.trim());
          } else if (msg.type === 'live:ticket' && msg.ticket) {
            const t = msg.ticket as HelpdeskTicket;
            setLiveEvents((prev) => [`Ticket ${t.id} created (${t.category} · ${t.priority})`, ...prev].slice(0, 4));
          } else if (msg.type === 'live:draft' && msg.draft) {
            const d = msg.draft as MessageDraft;
            setLiveEvents((prev) => [`${d.pluginId.toUpperCase()} draft ${d.id} awaiting confirmation in MCP Hub`, ...prev].slice(0, 4));
          } else if (msg.type === 'live:interrupted') {
            playerRef.current?.stopAll();
            setStatus('listening');
          } else if (msg.type === 'live:turn_complete') {
            setStatus('listening');
          } else if (msg.type === 'live:closed') {
            liveReadyRef.current = false;
            setStatus('idle');
          } else if (msg.type === 'live:error') {
            liveReadyRef.current = false;
            setErrorMsg(msg.message || 'Gemini Live connection failed.');
            setStatus('error');
          }
        } catch {
          // ignore malformed frame
        }
      };

      ws.onopen = () => {
        // Connect ScriptProcessor through a zero-gain node so Chromium fires onaudioprocess with zero audio feedback
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        const zeroGain = ctx.createGain();
        zeroGain.gain.value = 0;
        processorRef.current = processor;
        zeroGainRef.current = zeroGain;

        processor.onaudioprocess = (e) => {
          if (mutedRef.current || !liveReadyRef.current || ws.readyState !== WebSocket.OPEN) return;
          const b64 = downsampleToPcm16Base64(e.inputBuffer.getChannelData(0), ctx.sampleRate, 16000);
          ws.send(JSON.stringify({ type: 'audio', data: b64 }));
        };
        source.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(ctx.destination);
      };

      ws.onerror = () => {
        liveReadyRef.current = false;
        setEngine('browser');
        setTimeout(() => {
          startBrowserVoice('Switched to Browser WS fallback (real mic + live Gemini voice reply) because /ws/live failed to connect.');
        }, 120);
      };
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Microphone permission denied.');
      setStatus('error');
    }
  };

  const handleToggleCall = () => {
    if (status === 'listening' || status === 'connecting' || status === 'thinking' || status === 'speaking') {
      stopEverything();
    } else if (engine === 'gemini-live') {
      startGeminiLive();
    } else {
      startBrowserVoice();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = manualText.trim();
    if (!text) return;
    setManualText('');
    setUserTranscript(text);
    if (engine === 'gemini-live' && liveReadyRef.current && liveWsRef.current?.readyState === WebSocket.OPEN) {
      liveWsRef.current.send(JSON.stringify({ type: 'text', text }));
    } else {
      setStatus('thinking');
      onSendVoicePrompt(text);
    }
  };

  if (!open) return null;

  const isActive = status !== 'idle' && status !== 'error';
  const orbScale = 1 + audioLevel * 0.34;
  const statusLabel: Record<VoiceStatus, string> = {
    idle: 'Ready to converse',
    connecting: 'Awaiting Gemini Live setupComplete…',
    listening: 'Listening… speak naturally',
    thinking: 'Processing via WebSocket…',
    speaking: 'QELVARA is speaking…',
    error: 'Voice error',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060b]/88 p-4 backdrop-blur-xl">
      <div className="animate-in-soft relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-cyan-500/25 bg-gradient-to-b from-[#0f1628] via-[#090e1a] to-[#060911] shadow-2xl shadow-cyan-950/30">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Radio className={`h-4 w-4 ${isActive ? 'text-cyan-400 animate-pulse' : 'text-slate-400'}`} />
            <div>
              <h2 className="font-display text-base font-semibold text-white">QELVARA Voice Studio</h2>
              <p className="text-[11px] text-slate-400">{statusLabel[status]}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-slate-800 bg-slate-900/80 p-0.5 text-[11px]">
              <button
                onClick={() => {
                  stopEverything();
                  setEngine('browser');
                }}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  engine === 'browser' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-white'
                }`}
              >
                Browser WS
              </button>
              <button
                onClick={() => {
                  stopEverything();
                  setEngine('gemini-live');
                }}
                disabled={!config.geminiConfigured}
                title={config.geminiConfigured ? 'Native Gemini Live PCM audio' : 'Add GEMINI_API_KEY in Settings first'}
                className={`rounded-lg px-2.5 py-1 font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  engine === 'gemini-live' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-white'
                }`}
              >
                Gemini Live
              </button>
            </div>
            <button onClick={onClose} className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center px-6 py-7">
          <div className="relative flex h-44 w-44 items-center justify-center">
            <div
              className="absolute inset-0 rounded-full border border-cyan-400/20 transition-transform duration-100"
              style={{ transform: `scale(${orbScale * 1.12})` }}
            />
            <div
              className="absolute inset-3 rounded-full bg-gradient-to-br from-cyan-400/30 via-sky-500/20 to-amber-400/25 blur-xl transition-transform duration-100"
              style={{ transform: `scale(${orbScale})` }}
            />
            <button
              onClick={handleToggleCall}
              className={`relative flex h-28 w-28 items-center justify-center rounded-full border transition-all duration-200 ${
                isActive
                  ? 'border-cyan-300/70 bg-gradient-to-br from-cyan-500/35 via-slate-900 to-amber-500/30 shadow-[0_0_50px_rgba(34,211,238,0.35)] orb-breathe'
                  : 'border-slate-700 bg-gradient-to-br from-slate-800/90 to-slate-950 hover:border-cyan-400/60'
              }`}
              aria-label={isActive ? 'Stop voice session' : 'Start voice session'}
            >
              <Mic className={`h-10 w-10 ${isActive ? 'text-cyan-200' : 'text-slate-300'}`} />
            </button>
          </div>

          <p className="mt-3 text-xs text-slate-400">
            {isActive
              ? 'Click the orb or End Voice to stop'
              : `Tap Start Voice for ${engine === 'gemini-live' ? 'Gemini Live bidirectional PCM audio' : 'live Web Speech over /ws'}`}
          </p>

          {errorMsg && (
            <div className="mt-4 flex w-full items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {liveEvents.length > 0 && (
            <div className="mt-3 flex w-full flex-wrap gap-1.5">
              {liveEvents.map((ev, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" /> {ev}
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 grid w-full gap-3 sm:grid-cols-2">
            <div className="min-h-[84px] rounded-2xl border border-slate-800 bg-[#060911] p-3.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">You said</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {userTranscript || 'Waiting for speech or prompt below…'}
              </p>
            </div>
            <div className="min-h-[84px] rounded-2xl border border-cyan-500/20 bg-[#060a14] p-3.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-cyan-400">QELVARA</p>
              <p className="mt-1.5 line-clamp-4 text-xs leading-relaxed text-cyan-50/90">
                {assistantTranscript ? stripMarkdownForSpeech(assistantTranscript) : 'New spoken replies appear here.'}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              onClick={() => setMuted((m) => !m)}
              className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                muted
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-500'
              }`}
              title={muted ? 'Unmute mic' : 'Mute mic'}
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              onClick={handleToggleCall}
              className={`inline-flex h-11 items-center gap-2 rounded-full px-6 text-xs font-semibold transition ${
                isActive
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-gradient-to-r from-cyan-500 to-amber-500 text-slate-950 hover:brightness-110'
              }`}
            >
              {isActive ? (
                <>
                  <PhoneOff className="h-4 w-4" /> End Voice
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" /> Start Voice
                </>
              )}
            </button>
            <button
              onClick={() => {
                setTtsEnabled((v) => !v);
                if (ttsEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                ttsEnabled
                  ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-400'
              }`}
              title={ttsEnabled ? 'Disable spoken replies' : 'Enable spoken replies'}
            >
              {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-2 border-t border-slate-800/80 bg-[#070b14] px-5 py-3.5">
          <input
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Or type a message inside the live voice session…"
            className="flex-1 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-200 transition hover:bg-cyan-500/35"
            aria-label="Send voice prompt"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
