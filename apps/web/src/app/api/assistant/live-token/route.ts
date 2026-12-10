import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const liveModel = process.env.GEMINI_LIVE_MODEL?.trim() || 'gemini-3.8-live';

  if (!apiKey) {
    return NextResponse.json(
      {
        success: false,
        liveSupported: false,
        fallbackMode: 'unavailable',
        error: 'GEMINI_API_KEY is not configured on the server.',
      },
      { status: 503 }
    );
  }

  try {
    // Attempt to mint a short-lived ephemeral token for browser Gemini Live WebSocket
    // without ever exposing the permanent GEMINI_API_KEY to the client.
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1alpha' } });
    const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const tokenResp = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        liveConnectConstraints: {
          model: liveModel,
          config: {
            responseModalities: ['AUDIO' as never],
          },
        },
      },
    });

    if (tokenResp?.name) {
      return NextResponse.json({
        success: true,
        liveSupported: true,
        ephemeralToken: tokenResp.name,
        model: liveModel,
      });
    }
  } catch {
    // Ephemeral token endpoint may not be enabled for all keys/regions;
    // gracefully fall back to the secure server-side /api/assistant + WebAudio voice bridge.
  }

  return NextResponse.json({
    success: true,
    liveSupported: false,
    fallbackMode: 'server-voice-bridge',
    model: liveModel,
  });
}
