import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  History,
  Mic,
  MicOff,
  Pause,
  Send,
  Volume2,
  VolumeX,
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

interface VoiceViewProps {
  active: boolean;
  config: PublicConfig;
  latestAssistantReply: { id: string; text: string; streaming?: boolean } | null;
  onSendVoicePrompt: (text: string) => void;
  onOpenHistory: () => void;
}

type VoiceStatus = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error';

const EQ_BARS = [18, 30, 48, 28, 62, 42, 72, 36, 56, 30, 46, 24, 38, 20];

export function VoiceView({
  active,
  config,
  latestAssistantReply,
  onSendVoicePrompt,
  onOpenHistory,
}: VoiceViewProps) {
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
    if (active) {
      baselineMsgIdRef.current = latestAssistantReply?.id || null;
      lastSpokenMsgIdRef.current = latestAssistantReply?.id || null;
      setEngine(config.geminiConfigured ? 'gemini-live' : 'browser');
    } else {
      stopEverything();
    }
    return () => stopEverything();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!active || engine !== 'browser' || !latestAssistantReply) return;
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
      utterance.rate = 1.03;
      utterance.onstart = () => setStatus('speaking');
      utterance.onend = () => setStatus(recognitionRef.current ? 'listening' : 'idle');
      window.speechSynthesis.speak(utterance);
    } else {
      setStatus(recognitionRef.current ? 'listening' : 'idle');
    }
  }, [active, engine, latestAssistantReply, ttsEnabled]);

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
          // stopped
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
            setLiveEvents((prev) => [`Ticket ${t.id} created (${t.category})`, ...prev].slice(0, 4));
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
          startBrowserVoice('Switched to Browser WS fallback (real mic + live Gemini voice reply) because /ws/live failed.');
        }, 120);
      };
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Microphone permission denied.');
      setStatus('error');
    }
  };

  const handleSpeak = () => {
    if (engine === 'gemini-live') startGeminiLive();
    else startBrowserVoice();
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

  const isActive = status !== 'idle' && status !== 'error';
  const orbScale = 1 + audioLevel * 0.28;
  const statusLabel: Record<VoiceStatus, string> = {
    idle: 'Ready when you are',
    connecting: 'Connecting Gemini Live…',
    listening: 'Listening… speak naturally',
    thinking: 'Thinking…',
    speaking: 'Speaking…',
    error: 'Voice issue',
  };

  return (
    <div className="mx-auto grid h-full w-full max-w-5xl gap-6 overflow-y-auto px-5 py-8 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
      {/* Main Cocoa Butter Voice Studio Card matching reference screenshot */}
      <div className="cocoa-card flex flex-col items-center rounded-3xl p-8 text-center">
        <div className="flex w-full items-center justify-between">
          <h1 className="font-display text-2xl font-semibold text-[#35251C]">Voice Assistant</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#35251C] px-3 py-1 text-[11px] font-medium text-[#FFFBF2]">
            <span className={`h-1.5 w-1.5 rounded-full bg-[#FFFBF2] ${isActive ? 'animate-pulse' : ''}`} />
            {isActive ? 'Live' : 'Ready'}
          </span>
        </div>

        {/* Engine Switcher */}
        <div className="mt-5 flex rounded-full bg-[#35251C]/15 p-1 text-xs">
          <button
            onClick={() => {
              stopEverything();
              setEngine('gemini-live');
            }}
            disabled={!config.geminiConfigured}
            className={`rounded-full px-4 py-1.5 font-semibold transition disabled:opacity-40 ${
              engine === 'gemini-live' ? 'bg-[#35251C] text-[#FFFBF2]' : 'text-[#35251C]'
            }`}
          >
            Gemini Live
          </button>
          <button
            onClick={() => {
              stopEverything();
              setEngine('browser');
            }}
            className={`rounded-full px-4 py-1.5 font-semibold transition ${
              engine === 'browser' ? 'bg-[#35251C] text-[#FFFBF2]' : 'text-[#35251C]'
            }`}
          >
            Browser WS
          </button>
        </div>

        {/* Glowing Orb with Waveform Bars */}
        <div className="relative my-10 flex h-56 w-56 items-center justify-center">
          <div
            className="absolute inset-0 rounded-full border border-[#FFFBF2]/35 transition-transform duration-100"
            style={{ transform: `scale(${orbScale * 1.08})` }}
          />
          <button
            onClick={isActive ? stopEverything : handleSpeak}
            className={`voice-orb-glow relative flex h-44 w-44 items-center justify-center rounded-full transition-transform duration-100 ${
              isActive ? 'orb-breathe' : ''
            }`}
            style={{ transform: `scale(${orbScale})` }}
            aria-label={isActive ? 'Pause voice' : 'Start voice'}
          >
            <div className="flex h-20 items-center gap-[4px]">
              {EQ_BARS.map((h, i) => (
                <span
                  key={i}
                  className={`w-[3px] rounded-full bg-[#FFFBF2] ${isActive ? 'eq-bar-anim' : ''}`}
                  style={{
                    height: `${isActive ? Math.min(72, Math.round(h * (0.65 + audioLevel))) : Math.round(h * 0.5)}px`,
                    animationDelay: `${i * 0.08}s`,
                  }}
                />
              ))}
            </div>
          </button>
        </div>

        <h2 className="font-display text-2xl font-semibold text-[#35251C]">Voice Assistant</h2>
        <p className="mt-1 text-xs text-[#35251C]/80">{statusLabel[status]}</p>

        {/* Speak / Pause / History Circle Buttons */}
        <div className="mt-7 flex items-center gap-6">
          <button onClick={handleSpeak} className="flex flex-col items-center gap-2">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFFBF2] text-[#35251C] shadow-md transition hover:scale-105">
              <Mic className="h-5 w-5" />
            </span>
            <span className="text-xs font-medium text-[#35251C]">Speak</span>
          </button>

          <button onClick={stopEverything} className="flex flex-col items-center gap-2">
            <span className="espresso-btn flex h-14 w-14 items-center justify-center rounded-full">
              <Pause className="h-5 w-5" />
            </span>
            <span className="text-xs font-medium text-[#35251C]">Pause</span>
          </button>

          <button onClick={onOpenHistory} className="flex flex-col items-center gap-2">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFFBF2] text-[#35251C] shadow-md transition hover:scale-105">
              <History className="h-5 w-5" />
            </span>
            <span className="text-xs font-medium text-[#35251C]">History</span>
          </button>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={() => setMuted((m) => !m)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBF2]/75 px-3.5 py-1.5 text-[11px] font-medium text-[#35251C]"
          >
            {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {muted ? 'Muted' : 'Mic On'}
          </button>
          <button
            onClick={() => {
              setTtsEnabled((v) => !v);
              if (ttsEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBF2]/75 px-3.5 py-1.5 text-[11px] font-medium text-[#35251C]"
          >
            {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {ttsEnabled ? 'Audio On' : 'Audio Off'}
          </button>
        </div>
      </div>

      {/* Transcript & Live Input Panel */}
      <div className="flex flex-col gap-5">
        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#B59F8E] bg-[#FFFBF2] p-4 text-xs text-[#35251C]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#35251C]" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="cream-card rounded-3xl p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#665043]">You said</p>
          <p className="mt-2 min-h-[56px] text-sm leading-relaxed text-[#35251C]">
            {userTranscript || 'Tap Speak and ask anything, or type below to send inside the live voice session.'}
          </p>
        </div>

        <div className="cream-card rounded-3xl p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#665043]">Qelvara reply</p>
          <p className="mt-2 min-h-[72px] text-sm leading-relaxed text-[#35251C]">
            {assistantTranscript ? stripMarkdownForSpeech(assistantTranscript) : 'Spoken replies stream and play back here.'}
          </p>
          {liveEvents.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E7DACB] pt-3">
              {liveEvents.map((ev, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5 rounded-full bg-[#F5ECE0] px-3 py-1 text-[11px] font-medium text-[#35251C]">
                  <CheckCircle2 className="h-3 w-3" /> {ev}
                </span>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="cream-card flex items-center gap-2 rounded-full p-2 pl-5">
          <input
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Send a prompt in this live voice session…"
            className="flex-1 bg-transparent py-2 text-xs text-[#35251C] placeholder:text-[#665043]/70 focus:outline-none"
          />
          <button type="submit" className="espresso-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full" aria-label="Send voice prompt">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
