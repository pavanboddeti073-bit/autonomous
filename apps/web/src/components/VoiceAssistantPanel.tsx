'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export type VoiceStatus = 'Ready' | 'Listening' | 'Processing' | 'Speaking' | 'Disconnected';

export const VOICE_LANGUAGES = [
  { code: 'auto', label: 'Auto Detect', bcp47: 'en-IN' },
  { code: 'en', label: 'English (India)', bcp47: 'en-IN' },
  { code: 'te', label: 'Telugu (తెలుగు)', bcp47: 'te-IN' },
  { code: 'hi', label: 'Hindi (हिन्दी)', bcp47: 'hi-IN' },
  { code: 'ta', label: 'Tamil (தமிழ்)', bcp47: 'ta-IN' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)', bcp47: 'kn-IN' },
  { code: 'ml', label: 'Malayalam (മലയാളം)', bcp47: 'ml-IN' },
  { code: 'ur', label: 'Urdu (اردو)', bcp47: 'ur-IN' },
] as const;

export function VoiceAssistantPanel({
  language,
  onLanguageChange,
}: {
  language: string;
  onLanguageChange: (lang: string) => void;
}) {
  const { token } = useAuthStore();
  const [status, setStatus] = useState<VoiceStatus>('Ready');
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [error, setError] = useState('');
  const [connectionMode, setConnectionMode] = useState<'ephemeral-live' | 'server-voice-bridge' | ''>('');
  const [confirmDraft, setConfirmDraft] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const stopAllMedia = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => stopAllMedia();
  }, [stopAllMedia]);

  const drawWaveform = (analyser: AnalyserNode) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      analyser.getByteTimeDomainData(dataArray);
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 2;
      ctx.strokeStyle = status === 'Speaking' ? '#21D6A0' : '#21C7F3';
      ctx.beginPath();

      const sliceWidth = canvas.width / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
      animFrameRef.current = requestAnimationFrame(render);
    };
    render();
  };

  const speakText = (text: string, langCode: string) => {
    if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setStatus('Ready');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const matched = VOICE_LANGUAGES.find((l) => l.code === langCode);
    utter.lang = matched?.bcp47 || 'en-IN';
    utter.onstart = () => setStatus('Speaking');
    utter.onend = () => setStatus('Ready');
    utter.onerror = () => setStatus('Ready');
    window.speechSynthesis.speak(utter);
  };

  const handleVoiceQuery = async (spokenText: string) => {
    setStatus('Processing');
    setTranscript(spokenText);
    setError('');
    setSubmittedNotice('');

    const lower = spokenText.toLowerCase();
    if (
      lower.includes('flood') ||
      lower.includes('water') ||
      lower.includes('help') ||
      lower.includes('emergency') ||
      spokenText.includes('వరద') ||
      spokenText.includes('నీరు') ||
      spokenText.includes('बाढ़')
    ) {
      setConfirmDraft(spokenText);
    }

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: spokenText, language }),
      });
      const json = (await res.json()) as { success: boolean; data?: { reply: string }; error?: string };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Voice assistant request failed');
      }
      setAiReply(json.data.reply);
      speakText(json.data.reply, language);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setStatus('Disconnected');
    }
  };

  const startListening = async () => {
    setError('');
    if (status === 'Listening') return;

    try {
      // Request microphone permission ONLY when user taps microphone
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      drawWaveform(analyser);

      // Request short-lived token from server (never exposes permanent GEMINI_API_KEY)
      const tokRes = await fetch('/api/assistant/live-token', { method: 'POST' });
      const tokJson = (await tokRes.json()) as { liveSupported?: boolean };
      setConnectionMode(tokJson.liveSupported ? 'ephemeral-live' : 'server-voice-bridge');

      const win = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } }; length: number } }) => void;
          onerror: (e: { error: string }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } }; length: number } }) => void;
          onerror: (e: { error: string }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
      };

      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!SpeechRec) {
        setError('Browser SpeechRecognition is unavailable. Please switch to Text Mode.');
        setStatus('Disconnected');
        return;
      }

      const rec = new SpeechRec();
      recognitionRef.current = rec;
      const matched = VOICE_LANGUAGES.find((l) => l.code === language);
      rec.lang = matched?.bcp47 || 'en-IN';
      rec.interimResults = false;
      setStatus('Listening');
      setPaused(false);

      rec.onresult = (event) => {
        const spoken = event.results[0]?.[0]?.transcript;
        if (spoken) {
          handleVoiceQuery(spoken);
        }
      };
      rec.onerror = (ev) => {
        setError(`Microphone/speech error: ${ev.error}`);
        setStatus('Ready');
      };
      rec.start();
    } catch {
      setError('Microphone permission denied or unavailable. Enable microphone access or switch to Text Mode.');
      setStatus('Disconnected');
    }
  };

  const interruptAi = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setStatus('Ready');
  };

  const togglePause = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  };

  const endConversation = () => {
    stopAllMedia();
    setStatus('Disconnected');
    setConfirmDraft(null);
  };

  const submitConfirmedVoiceReport = async () => {
    if (!confirmDraft) return;
    if (!token) {
      setError('Please sign in first to submit an emergency report.');
      return;
    }
    try {
      await apiFetch('/incidents', {
        method: 'POST',
        token,
        body: JSON.stringify({
          title: `Voice Emergency Report (${language.toUpperCase()})`,
          description: confirmDraft,
          originalLanguage: ['en', 'te', 'hi'].includes(language) ? language : 'en',
          category: 'other',
          locationLabel: 'Reported via Voice Assistant',
          contactPreference: 'in_app',
        }),
      });
      setSubmittedNotice('Emergency report submitted to ResQSwarm (awaiting official verification).');
      setConfirmDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit voice report');
    }
  };

  return (
    <div className="bg-panel border border-borderc rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
              status === 'Listening'
                ? 'bg-emergency/20 text-emergency'
                : status === 'Speaking'
                ? 'bg-success/20 text-success'
                : status === 'Processing'
                ? 'bg-primary/20 text-cyan'
                : status === 'Disconnected'
                ? 'bg-warning/20 text-warning'
                : 'bg-panel-alt text-cyan border border-borderc'
            }`}
          >
            {status}
          </span>
          {connectionMode && (
            <span className="text-[10px] text-muted uppercase">{connectionMode}</span>
          )}
        </div>

        <select
          aria-label="Voice assistant language"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          className="px-2.5 py-1 bg-panel-alt border border-borderc rounded-lg text-xs text-ink"
        >
          {VOICE_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      {/* Large Animated Mic + Waveform */}
      <div className="flex flex-col items-center justify-center py-4 space-y-4">
        <button
          type="button"
          onClick={status === 'Speaking' ? interruptAi : startListening}
          aria-label={status === 'Listening' ? 'Listening' : 'Start speaking'}
          className={`relative w-24 h-24 rounded-full flex items-center justify-center transition shadow-glow ${
            status === 'Listening'
              ? 'bg-emergency text-white shadow-glow-red animate-pulse'
              : status === 'Speaking'
              ? 'bg-success text-bg'
              : 'bg-gradient-to-br from-primary to-cyan text-white hover:scale-105'
          }`}
        >
          {status === 'Listening' ? <Mic className="w-10 h-10" /> : <Mic className="w-9 h-9" />}
        </button>

        <p className="text-xs text-muted text-center">
          {status === 'Speaking'
            ? 'Tap microphone to interrupt AI and speak'
            : 'Tap microphone to speak in English, Telugu, Hindi, Tamil, Kannada, Malayalam, or Urdu'}
        </p>

        <canvas
          ref={canvasRef}
          width={320}
          height={54}
          className="w-full max-w-md h-14 rounded-lg border border-borderc bg-bg"
        />
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-panel-alt border border-borderc text-xs text-ink hover:border-primary"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-warning" /> : <Volume2 className="w-3.5 h-3.5 text-cyan" />}
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <button
          type="button"
          onClick={togglePause}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-panel-alt border border-borderc text-xs text-ink hover:border-primary"
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button
          type="button"
          onClick={endConversation}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emergency/15 border border-emergency/40 text-xs text-emergency hover:bg-emergency/25"
        >
          <PhoneOff className="w-3.5 h-3.5" /> End Voice
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-emergency/10 border border-emergency/30 text-xs text-emergency">
          {error}
        </div>
      )}

      {transcript && (
        <div className="p-3 rounded-lg bg-panel-alt border border-borderc text-xs space-y-1">
          <div className="text-[10px] uppercase text-muted font-bold">You said</div>
          <div className="text-ink">{transcript}</div>
        </div>
      )}

      {aiReply && (
        <div className="p-3 rounded-lg bg-primary/10 border border-primary/30 text-xs space-y-1">
          <div className="text-[10px] uppercase text-cyan font-bold">ResQSwarm AI</div>
          <div className="text-ink leading-relaxed">{aiReply}</div>
        </div>
      )}

      {confirmDraft && (
        <div className="p-3 rounded-lg bg-warning/10 border border-warning/40 text-xs space-y-2">
          <div className="font-bold text-warning flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> Confirm Emergency Report Submission?
          </div>
          <p className="text-muted">
            Voice reports are treated as user-submitted drafts and are not verified facts until reviewed.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={submitConfirmedVoiceReport}
              className="px-3 py-1.5 rounded bg-emergency text-white font-semibold"
            >
              Confirm & Submit Report
            </button>
            <button
              type="button"
              onClick={() => setConfirmDraft(null)}
              className="px-3 py-1.5 rounded bg-panel-alt border border-borderc text-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {submittedNotice && (
        <div className="p-3 rounded-lg bg-success/10 border border-success/30 text-xs text-success">
          {submittedNotice}
        </div>
      )}

      <div className="text-[10px] text-muted flex items-center gap-1.5">
        <MicOff className="w-3 h-3" /> Microphone audio is processed in-session and not stored permanently.
      </div>
    </div>
  );
}
