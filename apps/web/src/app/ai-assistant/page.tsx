'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bot, MessageSquare, Mic, Send, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { VOICE_LANGUAGES, VoiceAssistantPanel } from '@/components/VoiceAssistantPanel';

interface AssistantTurn {
  role: 'user' | 'assistant';
  text: string;
  disclaimer?: string;
}

export default function AiAssistantPage() {
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [language, setLanguage] = useState('auto');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<AssistantTurn[]>([
    {
      role: 'assistant',
      text: 'Hello! I am the ResQSwarm Multilingual Gemini Assistant. Ask me in English, Telugu, Hindi, Tamil, Kannada, Malayalam, or Urdu.',
      disclaimer: 'Advisory only. Contact local emergency services if in immediate danger.',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function sendQuestion(question: string) {
    if (!question.trim() || loading) return;
    setTurns((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          language,
          history: turns.slice(-10).map((t) => ({ role: t.role, text: t.text })),
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { reply: string; disclaimer?: string };
        error?: string;
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Unable to reach Gemini AI assistant');
      }
      setTurns((prev) => [
        ...prev,
        { role: 'assistant', text: json.data!.reply, disclaimer: json.data!.disclaimer },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-panel border border-borderc rounded-xl p-4">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2 text-ink">
              <Bot className="w-5 h-5 text-cyan" /> Multilingual Gemini AI & Voice Assistant
            </h1>
            <p className="text-xs text-muted">
              Supports English, Telugu, Hindi, Tamil, Kannada, Malayalam & Urdu. Never replaces official emergency services.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'text' ? 'bg-primary text-white' : 'bg-panel-alt border border-borderc text-muted'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Text Chat
            </button>
            <button
              type="button"
              onClick={() => setMode('voice')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'voice' ? 'bg-primary text-white' : 'bg-panel-alt border border-borderc text-muted'
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> Real-Time Voice
            </button>
            <Link href="/emergency/report" className="text-xs font-semibold text-emergency hover:underline ml-2">
              + Report Emergency
            </Link>
          </div>
        </div>

        {mode === 'voice' ? (
          <VoiceAssistantPanel language={language} onLanguageChange={setLanguage} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {[
                  'Where can I find drinking water?',
                  'మా గ్రామంలో వరద నీరు వచ్చింది, సహాయం కావాలి',
                  'बाढ़ के दौरान क्या सावधानियां बरतें?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => sendQuestion(q)}
                    className="px-3 py-1.5 rounded-full bg-panel border border-borderc text-xs font-medium text-ink hover:border-primary"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Select chat language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="px-2.5 py-1.5 bg-panel border border-borderc rounded-lg text-xs text-ink"
                >
                  {VOICE_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setTurns([{ role: 'assistant', text: 'Conversation cleared. How can I help?' }])
                  }
                  className="p-2 rounded-lg bg-panel border border-borderc text-muted hover:text-ink"
                  aria-label="Clear chat"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="bg-panel rounded-2xl border border-borderc p-4 space-y-3 min-h-[380px] flex flex-col">
              <div className="flex-1 space-y-3 overflow-y-auto">
                {turns.map((t, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl text-sm max-w-[85%] whitespace-pre-wrap ${
                      t.role === 'user'
                        ? 'ml-auto bg-primary text-white'
                        : 'bg-panel-alt border border-borderc text-ink'
                    }`}
                  >
                    <div>{t.text}</div>
                    {t.disclaimer && <div className="text-[11px] text-muted mt-1.5">{t.disclaimer}</div>}
                  </div>
                ))}
                {loading && (
                  <div className="p-3 rounded-xl text-xs bg-panel-alt border border-borderc text-cyan w-40 animate-pulse">
                    Gemini is thinking...
                  </div>
                )}
                {error && (
                  <div role="alert" className="p-3 rounded-xl text-xs bg-emergency/10 border border-emergency/30 text-emergency">
                    {error}
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion(input);
                }}
                className="flex gap-2 pt-2 border-t border-borderc"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask in English, Telugu, Hindi, Tamil, Kannada, Malayalam, or Urdu..."
                  className="flex-1 px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold inline-flex items-center gap-1"
                >
                  <Send className="w-4 h-4" /> Ask
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
