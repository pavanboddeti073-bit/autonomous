import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const requestSchema = z.object({
  message: z.string().min(1).max(4000),
  language: z.enum(['auto', 'en', 'te', 'hi', 'ta', 'kn', 'ml', 'ur']).default('auto'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string(),
      })
    )
    .max(20)
    .default([]),
});

const LANGUAGE_NAMES: Record<string, string> = {
  auto: 'the same language as the user message (auto-detected among English, Telugu, Hindi, Tamil, Kannada, Malayalam, Urdu)',
  en: 'English',
  te: 'Telugu (తెలుగు)',
  hi: 'Hindi (हिन्दी)',
  ta: 'Tamil (தமிழ்)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  ur: 'Urdu (اردو)',
};

// Simple in-memory per-IP rate limiter
const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) return false;
  entry.count += 1;
  return true;
}

async function fetchVerifiedContext(requestUrl: string) {
  const apiBase =
    process.env.API_SERVICE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    new URL(requestUrl).origin;
  try {
    const [supRes, roadRes] = await Promise.all([
      fetch(new URL('/api/v1/suppliers', apiBase), { cache: 'no-store' }),
      fetch(new URL('/api/v1/road-conditions', apiBase), { cache: 'no-store' }),
    ]);
    const supJson = supRes.ok ? ((await supRes.json()) as { data?: unknown[] }) : { data: [] };
    const roadJson = roadRes.ok ? ((await roadRes.json()) as { data?: unknown[] }) : { data: [] };
    return {
      suppliers: (supJson.data ?? []).slice(0, 6),
      roadConditions: (roadJson.data ?? []).slice(0, 8),
    };
  } catch {
    return { suppliers: [], roadConditions: [] };
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded. Please wait a minute before retrying.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: 'Invalid request payload.' },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        success: false,
        error: 'GEMINI_API_KEY is not configured on the server.',
      },
      { status: 503 }
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  const { message, language, history } = parsed.data;
  const verifiedContext = await fetchVerifiedContext(req.url);

  const systemInstruction = `You are the ResQSwarm Multilingual Emergency Assistant.
Respond in: ${LANGUAGE_NAMES[language]}.
Support English, Telugu, Hindi, Tamil, Kannada, Malayalam, and Urdu, including mixed-language messages.
Use simple, clear language that ordinary citizens can understand.
Preserve proper names, phone numbers, addresses, and location names without mistranslating them.

EMERGENCY SAFETY RULES (MANDATORY):
1. Never pretend to be an official emergency service. Advise contacting local emergency services (e.g. 112 in India) when in immediate life-threatening danger.
2. Never invent emergency phone numbers, supplier stock, vehicle locations, road conditions, or rescue teams.
3. Only reference verified application data provided below; clearly state when information is unverified, DEMO DATA, or unavailable.
4. Never claim help or vehicles have been dispatched. Human approval is required for critical operations.
5. Help users understand how to submit an emergency report (/emergency/report), check the Risk Map (/map), or translate emergency messages.

VERIFIED RESQSWARM CONTEXT:
${JSON.stringify(verifiedContext)}`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const contents = [
      ...history.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    const candidateModels = Array.from(
      new Set([model, 'gemini-3.5-flash-lite', 'gemini-3.5-flash'])
    );

    let lastErr: unknown = null;
    for (const candidateModel of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: candidateModel,
          contents,
          config: {
            systemInstruction,
            temperature: 0.3,
          },
        });

        const reply =
          response.text?.trim() ||
          'I could not generate a response right now. If you are in immediate danger, please contact local emergency services.';

        return NextResponse.json({
          success: true,
          data: {
            reply,
            model: candidateModel,
            language,
            disclaimer: 'Advisory only. Not an official emergency dispatch confirmation.',
          },
        });
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr ?? new Error('All Gemini models failed');
  } catch (err) {
    console.error('Gemini assistant error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      {
        success: false,
        error: 'Unable to reach Gemini AI service right now. Please check your server GEMINI_API_KEY or try again.',
      },
      { status: 502 }
    );
  }
}
