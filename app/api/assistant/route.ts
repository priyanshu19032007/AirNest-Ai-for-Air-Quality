import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import { CITY_SUMMARY_LANGUAGES } from '@/lib/indianLanguages';
import {
  buildAssistantSystemPrompt,
  buildContextualFallbackResponse,
  isQuickSocialQuery,
} from '@/lib/prompts';
import {
  ASSISTANT_RESPONSE_JSON_SCHEMA,
  AssistantRequestSchema,
  AssistantStructuredResponseSchema,
  type AssistantStructuredResponse,
} from '@/lib/schema';

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const CLAUDE_MODEL = 'claude-sonnet-4-6';
const geminiClients = new Map<string, GoogleGenAI>();

function getGeminiClient(apiKey: string): GoogleGenAI {
  let client = geminiClients.get(apiKey);
  if (!client) {
    // Low retry count + crisp timeout prevents 30s+ stalls on rate limits or hiccups
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: 8000, retryOptions: { attempts: 1 } },
    });
    geminiClients.set(apiKey, client);
  }
  return client;
}

// Simple sliding-window in-memory rate limiter (20 requests / 5 minutes per IP)
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX = 20;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  return false;
}

function sanitizeText(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse JSON from model response');
  }
}

function streamEvent(payload: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`);
}

function getConfiguredKeys() {
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  const anthropicKey = (process.env.ANTHROPIC_API_KEY || '').trim();
  return { geminiKey, anthropicKey };
}

/**
 * Reports safe server-side GenAI readiness metadata (never returns raw API keys).
 */
export async function GET() {
  const { geminiKey, anthropicKey } = getConfiguredKeys();
  const activeProvider = geminiKey ? 'gemini' : anthropicKey ? 'anthropic' : 'local-engine';
  const model =
    activeProvider === 'gemini'
      ? GEMINI_MODEL
      : activeProvider === 'anthropic'
        ? CLAUDE_MODEL
        : 'contextual-air-engine';

  return NextResponse.json(
    {
      activeProvider,
      geminiConfigured: Boolean(geminiKey),
      anthropicConfigured: Boolean(anthropicKey),
      model,
    },
    { status: 200 },
  );
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a couple of minutes before asking again.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = AssistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request payload.', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const {
    messages,
    profile,
    air,
    locale,
    exposureContext,
    preferredProvider = 'auto',
    responseLanguage,
  } = parsed.data;
  const selectedResponseLanguage = CITY_SUMMARY_LANGUAGES.find(
    (language) => language.code === responseLanguage,
  );

  const cleanMessages = messages.map((m) => ({
    role: m.role,
    content: sanitizeText(m.content),
  }));
  const latestUserQuery =
    [...cleanMessages].reverse().find((m) => m.role === 'user')?.content ?? '';

  const { geminiKey, anthropicKey } = getConfiguredKeys();

  const useGemini =
    Boolean(geminiKey) &&
    (preferredProvider === 'gemini' || (preferredProvider === 'auto' && Boolean(geminiKey)));
  const useAnthropic =
    Boolean(anthropicKey) &&
    !useGemini &&
    (preferredProvider === 'anthropic' || preferredProvider === 'auto');

  const sseHeaders = {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  };

  // Instant zero-latency path for greetings/acks (even when Gemini is connected) + fast offline engine
  const quickSocial = isQuickSocialQuery(latestUserQuery);
  if (quickSocial || (!useGemini && !useAnthropic)) {
    const fallback = buildContextualFallbackResponse({
      query: latestUserQuery,
      air,
      profile,
      locale,
      exposureContext,
      responseLanguage: selectedResponseLanguage?.code,
    });
    const instantSource = quickSocial
      ? useGemini
        ? 'gemini-instant'
        : useAnthropic
          ? 'claude-instant'
          : 'offline-fallback'
      : 'offline-fallback';

    const stream = new ReadableStream({
      async start(controller) {
        if (quickSocial) {
          controller.enqueue(streamEvent({ type: 'delta', text: fallback.answer }));
        } else {
          const words = fallback.answer.split(' ');
          for (let i = 0; i < words.length; i += 6) {
            const chunk = words.slice(i, i + 6).join(' ') + (i + 6 < words.length ? ' ' : '');
            controller.enqueue(streamEvent({ type: 'delta', text: chunk }));
            await new Promise((r) => setTimeout(r, 6));
          }
        }
        controller.enqueue(
          streamEvent({
            type: 'final',
            data: fallback,
            source: instantSource,
          }),
        );
        controller.close();
      },
    });

    return new Response(stream, { headers: sseHeaders });
  }

  const systemPrompt = buildAssistantSystemPrompt({
    air,
    profile,
    locale,
    exposureContext,
    responseLanguage: selectedResponseLanguage?.code,
  });

  const stream = new ReadableStream({
    async start(controller) {
      let accumulated = '';
      let activeSource = useGemini ? 'gemini' : 'claude';

      try {
        if (useGemini) {
          const ai = getGeminiClient(geminiKey);
          const interactionStream = await ai.interactions.create({
            model: GEMINI_MODEL,
            input: cleanMessages.map((m) => ({
              type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
              content: [{ type: 'text' as const, text: m.content }],
            })),
            system_instruction: systemPrompt,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: ASSISTANT_RESPONSE_JSON_SCHEMA,
            },
            generation_config: {
              temperature: 0.35,
              max_output_tokens: 650,
            },
            stream: true,
          });

          for await (const event of interactionStream) {
            if (event.event_type === 'step.delta' && event.delta.type === 'text') {
              const text = event.delta.text;
              accumulated += text;
              controller.enqueue(streamEvent({ type: 'delta', text }));
            }
          }
        } else {
          const client = new Anthropic({ apiKey: anthropicKey });
          const messageStream = client.messages.stream({
            model: CLAUDE_MODEL,
            max_tokens: 900,
            temperature: 0.35,
            system: systemPrompt,
            messages: cleanMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          });

          for await (const event of messageStream) {
            if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
              const text = event.delta.text;
              accumulated += text;
              controller.enqueue(streamEvent({ type: 'delta', text }));
            }
          }
        }

        const rawJson = extractJsonObject(accumulated);
        const validated = AssistantStructuredResponseSchema.safeParse(rawJson);

        const finalPayload: AssistantStructuredResponse = validated.success
          ? validated.data
          : buildContextualFallbackResponse({
              query: latestUserQuery,
              air,
              profile,
              locale,
              exposureContext,
              responseLanguage: selectedResponseLanguage?.code,
            });

        controller.enqueue(
          streamEvent({
            type: 'final',
            data: finalPayload,
            source: validated.success ? activeSource : `${activeSource}-repaired`,
          }),
        );
      } catch {
        // If Gemini fails when Anthropic fallback key also exists, try Anthropic cleanly
        if (useGemini && anthropicKey) {
          try {
            activeSource = 'claude';
            let claudeAcc = '';
            const client = new Anthropic({ apiKey: anthropicKey });
            const messageStream = client.messages.stream({
              model: CLAUDE_MODEL,
              max_tokens: 900,
              temperature: 0.35,
              system: systemPrompt,
              messages: cleanMessages.map((m) => ({
                role: m.role,
                content: m.content,
              })),
            });
            for await (const event of messageStream) {
              if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
                claudeAcc += event.delta.text;
                controller.enqueue(streamEvent({ type: 'delta', text: event.delta.text }));
              }
            }
            const rawJson = extractJsonObject(claudeAcc);
            const validated = AssistantStructuredResponseSchema.safeParse(rawJson);
            if (validated.success) {
              controller.enqueue(
                streamEvent({ type: 'final', data: validated.data, source: activeSource }),
              );
              controller.close();
              return;
            }
          } catch {
            // fall through to offline-fallback
          }
        }

        const fallback = buildContextualFallbackResponse({
          query: latestUserQuery,
          air,
          profile,
          locale,
          exposureContext,
          responseLanguage: selectedResponseLanguage?.code,
        });
        controller.enqueue(
          streamEvent({
            type: 'final',
            data: fallback,
            source: 'offline-fallback',
          }),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: sseHeaders });
}
