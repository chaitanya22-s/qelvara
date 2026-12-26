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
        // stopped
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
      setErrorMsg('Web Speech API is unavailable in this browser. Try Chrome/Edge or type below.');
      setStatus('error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      startVisualizer(stream);
    } catch (err) {
      setErrorMsg(`Microphone access failed (${err instanceof Error ? err.message : 'permission denied'}). You can still type below.`);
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
          // stopped intentionally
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
            setLiveEvents((prev) => [`${d.pluginId.toUpperCase()} draft ${d.id} awaiting confirmation`, ...prev].slice(0, 4));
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
          // ignore
        }
      };

      ws.onopen = () => {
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
  const orbScale = 1 + audioLevel * 0.3;
  const statusLabel: Record<VoiceStatus, string> = {
    idle: 'Ready to converse',
    connecting: 'Connecting Gemini Live…',
    listening: 'Listening… speak naturally',
    thinking: 'Processing response…',
    speaking: 'QELVARA is speaking…',
    error: 'Voice error',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231F27]/88 p-5 backdrop-blur-md">
      <div className="animate-in-soft relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#6B587C] bg-[#2C2830] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#6B587C]/50 bg-[#362E3E] px-7 py-5">
          <div className="flex items-center gap-3">
            <Radio className={`h-4 w-4 ${isActive ? 'text-[#F3BF4C] animate-pulse' : 'text-[#C8C0D0]'}`} />
            <div>
              <h2 className="font-display text-base font-semibold text-[#F7F5F9]">Voice Studio</h2>
              <p className="text-xs text-[#C8C0D0]">{statusLabel[status]}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex rounded-xl border border-[#6B587C]/60 bg-[#2C2830] p-1 text-[11px]">
              <button
                onClick={() => {
                  stopEverything();
                  setEngine('browser');
                }}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  engine === 'browser' ? 'bg-[#F3BF4C] text-[#231F27]' : 'text-[#C8C0D0] hover:text-[#F7F5F9]'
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
                className={`rounded-lg px-3 py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  engine === 'gemini-live' ? 'bg-[#F3BF4C] text-[#231F27]' : 'text-[#C8C0D0] hover:text-[#F7F5F9]'
                }`}
              >
                Gemini Live
              </button>
            </div>
            <button onClick={onClose} className="rounded-xl p-1.5 text-[#C8C0D0] transition hover:bg-[#6B587C]/35 hover:text-[#F7F5F9]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center px-7 py-9">
          <div className="relative flex h-44 w-44 items-center justify-center">
            <div
              className="absolute inset-0 rounded-full border border-[#6B587C]/70 transition-transform duration-100"
              style={{ transform: `scale(${orbScale * 1.1})` }}
            />
            <div
              className={`absolute inset-4 rounded-full transition-transform duration-100 ${
                isActive ? 'bg-[#F3BF4C]/22 blur-xl' : 'bg-[#6B587C]/25 blur-xl'
              }`}
              style={{ transform: `scale(${orbScale})` }}
            />
            <button
              onClick={handleToggleCall}
              className={`relative flex h-28 w-28 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                isActive
                  ? 'border-[#F3BF4C] bg-[#362E3E] shadow-[0_0_40px_rgba(243,191,76,0.28)] orb-breathe'
                  : 'border-[#6B587C] bg-[#362E3E] hover:border-[#F3BF4C]'
              }`}
              aria-label={isActive ? 'Stop voice session' : 'Start voice session'}
            >
              <Mic className={`h-10 w-10 ${isActive ? 'text-[#F3BF4C]' : 'text-[#C8C0D0]'}`} />
            </button>
          </div>

          <p className="mt-4 text-xs text-[#C8C0D0]">
            {isActive
              ? 'Tap the orb or End Voice to stop'
              : `Tap Start Voice for ${engine === 'gemini-live' ? 'Gemini Live bidirectional PCM audio' : 'live Web Speech over /ws'}`}
          </p>

          {errorMsg && (
            <div className="mt-5 flex w-full items-center gap-2.5 rounded-xl border border-[#F3BF4C] bg-[#362E3E] px-4 py-3 text-xs text-[#F7F5F9]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#F3BF4C]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {liveEvents.length > 0 && (
            <div className="mt-4 flex w-full flex-wrap gap-2">
              {liveEvents.map((ev, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-[#6B587C] bg-[#362E3E] px-3 py-1 text-[11px] text-[#F7F5F9]">
                  <CheckCircle2 className="h-3 w-3 text-[#F3BF4C]" /> {ev}
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 grid w-full gap-4 sm:grid-cols-2">
            <div className="min-h-[96px] rounded-2xl border border-[#6B587C]/60 bg-[#362E3E] p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C8C0D0]">You said</p>
              <p className="mt-2 text-xs leading-relaxed text-[#F7F5F9]">
                {userTranscript || 'Waiting for speech or prompt below…'}
              </p>
            </div>
            <div className="min-h-[96px] rounded-2xl border border-[#6B587C] bg-[#362E3E] p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F3BF4C]">QELVARA</p>
              <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-[#F7F5F9]">
                {assistantTranscript ? stripMarkdownForSpeech(assistantTranscript) : 'New spoken replies appear here.'}
              </p>
            </div>
          </div>

          <div className="mt-7 flex items-center gap-3.5">
            <button
              onClick={() => setMuted((m) => !m)}
              className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                muted
                  ? 'border-[#F3BF4C] bg-[#F3BF4C]/20 text-[#F3BF4C]'
                  : 'border-[#6B587C] bg-[#362E3E] text-[#F7F5F9] hover:border-[#F3BF4C]'
              }`}
              title={muted ? 'Unmute mic' : 'Mute mic'}
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              onClick={handleToggleCall}
              className={
                isActive
                  ? 'inline-flex h-11 items-center gap-2 rounded-full border border-[#F3BF4C] bg-[#231F27] px-7 text-xs font-semibold text-[#F3BF4C] transition hover:bg-[#362E3E]'
                  : 'gold-btn inline-flex h-11 items-center gap-2 rounded-full px-7 text-xs font-semibold'
              }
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
                  ? 'border-[#F3BF4C] bg-[#362E3E] text-[#F3BF4C]'
                  : 'border-[#6B587C] bg-[#362E3E] text-[#C8C0D0]'
              }`}
              title={ttsEnabled ? 'Disable spoken replies' : 'Enable spoken replies'}
            >
              {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-2.5 border-t border-[#6B587C]/50 bg-[#231F27] px-6 py-4">
          <input
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Or type a message inside the live voice session…"
            className="flex-1 rounded-xl border border-[#6B587C]/70 bg-[#2C2830] px-4 py-2.5 text-xs text-[#F7F5F9] placeholder:text-[#C8C0D0]/65 focus:border-[#F3BF4C] focus:outline-none"
          />
          <button
            type="submit"
            className="gold-btn inline-flex h-10 w-10 items-center justify-center rounded-xl"
            aria-label="Send voice prompt"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
