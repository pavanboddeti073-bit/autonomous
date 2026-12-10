'use client';

import { useState } from 'react';
import { Bot, MessageSquare, Mic, RotateCcw, Send, Trash2, X } from 'lucide-react';
import { VOICE_LANGUAGES, VoiceAssistantPanel } from '@/components/VoiceAssistantPanel';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export function FloatingAiAssistant() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [language, setLanguage] = useState('auto');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: 'Hello! I am ResQSwarm AI. Ask in English, Telugu, Hindi, Tamil, Kannada, Malayalam, or Urdu. In immediate danger, always contact local emergency services.',
    },
  ]);

  const sendMessage = async (msgText: string) => {
    const trimmed = msgText.trim();
    if (!trimmed || loading) return;
    const nextHistory = [...turns, { role: 'user' as const, text: trimmed }];
    setTurns(nextHistory);
    setInput('');
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: turns.slice(-8),
        }),
      });
      const json = (await res.json()) as { success: boolean; data?: { reply: string }; error?: string };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Unable to reach Gemini assistant');
      }
      setTurns((prev) => [...prev, { role: 'assistant', text: json.data!.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-[900]">
      {!open ? (
        <button
          type="button"
          aria-label="Open ResQSwarm AI Assistant"
          onClick={() => setOpen(true)}
          className="h-12 sm:h-14 px-4 rounded-full bg-gradient-to-r from-primary to-cyan text-white font-bold text-xs shadow-glow flex items-center gap-2 hover:scale-105 transition"
        >
          <Bot className="w-5 h-5" />
          <span className="hidden sm:inline">AI Assistant</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-1.5rem)] sm:w-[390px] max-h-[calc(100dvh-1.5rem)] bg-panel border border-primary/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="p-3 bg-sidebar border-b border-borderc flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-cyan" />
              <span className="font-bold text-xs text-ink">ResQSwarm Gemini AI</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode((m) => (m === 'text' ? 'voice' : 'text'))}
                className="px-2 py-1 rounded bg-panel-alt border border-borderc text-[11px] text-cyan inline-flex items-center gap-1"
              >
                {mode === 'text' ? <Mic className="w-3 h-3" /> : <MessageSquare className="w-3 h-3" />}
                {mode === 'text' ? 'Voice' : 'Text'}
              </button>
              <button
                type="button"
                aria-label="Clear chat"
                onClick={() =>
                  setTurns([
                    {
                      role: 'assistant',
                      text: 'Chat cleared. How can I assist you?',
                    },
                  ])
                }
                className="p-1 text-muted hover:text-ink"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Close AI Assistant"
                onClick={() => setOpen(false)}
                className="p-1 text-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {mode === 'voice' ? (
            <div className="p-3 overflow-y-auto">
              <VoiceAssistantPanel language={language} onLanguageChange={setLanguage} />
            </div>
          ) : (
            <>
              <div className="px-3 py-2 bg-panel-alt/60 border-b border-borderc flex items-center justify-between">
                <span className="text-[11px] text-muted">Language</span>
                <select
                  aria-label="Assistant language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="px-2 py-1 bg-panel border border-borderc rounded text-xs text-ink"
                >
                  {VOICE_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-1 p-3 space-y-2.5 overflow-y-auto min-h-[150px] max-h-[45dvh]">
                {turns.map((t, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl text-xs max-w-[88%] whitespace-pre-wrap ${
                      t.role === 'user'
                        ? 'ml-auto bg-primary text-white'
                        : 'bg-panel-alt border border-borderc text-ink'
                    }`}
                  >
                    {t.text}
                  </div>
                ))}
                {loading && (
                  <div className="p-2.5 rounded-xl text-xs bg-panel-alt border border-borderc text-cyan w-32 animate-pulse">
                    Thinking...
                  </div>
                )}
                {error && (
                  <div className="p-2.5 rounded-xl text-xs bg-emergency/10 border border-emergency/30 text-emergency flex items-center justify-between gap-2">
                    <span>{error}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const lastUser = [...turns].reverse().find((t) => t.role === 'user');
                        if (lastUser) sendMessage(lastUser.text);
                      }}
                      className="inline-flex items-center gap-1 underline shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" /> Retry
                    </button>
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="p-2.5 border-t border-borderc bg-sidebar flex gap-2"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask in any language..."
                  className="flex-1 px-3 py-1.5 bg-panel border border-borderc rounded-lg text-xs text-ink"
                />
                <button
                  type="submit"
                  disabled={loading}
                  aria-label="Send message"
                  className="px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
