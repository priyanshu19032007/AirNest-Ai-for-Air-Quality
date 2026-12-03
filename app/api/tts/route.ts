import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const MAX_TEXT_LENGTH = 2000;
const MAX_CHUNK_LENGTH = 180;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX = 20;
const GOOGLE_TTS_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const LANGUAGE_CODES = [
  'en',
  'hinglish',
  'as',
  'bn',
  'brx',
  'doi',
  'gu',
  'hi',
  'kn',
  'ks',
  'kok',
  'mai',
  'ml',
  'mni',
  'mr',
  'ne',
  'or',
  'pa',
  'sa',
  'sat',
  'sd',
  'ta',
  'te',
  'ur',
  'bho',
] as const;

type TtsLanguageCode = (typeof LANGUAGE_CODES)[number];

const GOOGLE_TTS_LANGUAGES: Record<TtsLanguageCode, string> = {
  en: 'en-IN',
  hinglish: 'en-IN',
  as: 'bn',
  bn: 'bn',
  brx: 'hi',
  doi: 'hi',
  gu: 'gu',
  hi: 'hi',
  kn: 'kn',
  ks: 'ur',
  kok: 'mr',
  mai: 'hi',
  ml: 'ml',
  mni: 'bn',
  mr: 'mr',
  ne: 'ne',
  or: 'bn',
  pa: 'pa',
  sa: 'hi',
  sat: 'bn',
  sd: 'ur',
  ta: 'ta',
  te: 'te',
  ur: 'ur',
  bho: 'hi',
};

const TtsRequestSchema = z.object({
  text: z.string().max(MAX_TEXT_LENGTH),
  lang: z.enum(LANGUAGE_CODES),
});

const rateBuckets = new Map<string, number[]>();

class TtsProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly offline = false,
  ) {
    super(message);
  }
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) ?? []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS,
  );
  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  return false;
}

function splitText(text: string): string[] {
  const words = text.trim().split(/\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const word of words) {
    const characters = Array.from(word);
    while (characters.length > MAX_CHUNK_LENGTH) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      chunks.push(characters.splice(0, MAX_CHUNK_LENGTH).join(''));
    }

    const remaining = characters.join('');
    if (!remaining) continue;
    if (!current) {
      current = remaining;
    } else if (Array.from(`${current} ${remaining}`).length <= MAX_CHUNK_LENGTH) {
      current += ` ${remaining}`;
    } else {
      chunks.push(current);
      current = remaining;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

async function fetchSpeechChunk(
  text: string,
  language: string,
  signal: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  const url = new URL('https://translate.google.com/translate_tts');
  url.searchParams.set('ie', 'UTF-8');
  url.searchParams.set('client', 'tw-ob');
  url.searchParams.set('tl', language);
  url.searchParams.set('q', text);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.8',
        Referer: 'https://translate.google.com/',
        'User-Agent': GOOGLE_TTS_USER_AGENT,
      },
      cache: 'no-store',
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new TtsProviderError('The speech provider is unreachable.', 503, true);
  }

  if (!response.ok) {
    await response.body?.cancel();
    const unavailable = response.status >= 500;
    throw new TtsProviderError(
      unavailable
        ? 'The speech provider is unavailable.'
        : 'The speech provider could not create audio.',
      unavailable ? 503 : 502,
      unavailable,
    );
  }
  if (!response.headers.get('content-type')?.includes('audio/')) {
    await response.body?.cancel();
    throw new TtsProviderError('The speech provider could not create audio.', 502);
  }
  if (!response.body) {
    throw new TtsProviderError('The speech provider returned no audio.', 502);
  }
  return response.body;
}

function providerErrorResponse(error: TtsProviderError) {
  return NextResponse.json(
    { error: error.message },
    {
      status: error.status,
      headers: error.offline ? { 'X-AirNest-TTS-Offline': 'true' } : undefined,
    },
  );
}

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'local';
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Too many speech requests. Please try again shortly.' },
      {
        status: 429,
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = TtsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Provide valid text and a supported language code.' },
      {
        status: 400,
      },
    );
  }

  const text = parsed.data.text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (!text) {
    return NextResponse.json({ error: 'Text must not be blank.' }, { status: 400 });
  }

  const chunks = splitText(text);
  if (chunks.length === 0) {
    return NextResponse.json({ error: 'Text must not be blank.' }, { status: 400 });
  }

  const language = GOOGLE_TTS_LANGUAGES[parsed.data.lang];
  let firstAudio: ReadableStream<Uint8Array>;
  try {
    firstAudio = await fetchSpeechChunk(chunks[0], language, request.signal);
  } catch (error) {
    if (error instanceof TtsProviderError) return providerErrorResponse(error);
    if (request.signal.aborted) throw error;
    return NextResponse.json({ error: 'Speech request was interrupted.' }, { status: 503 });
  }

  const audioStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (let index = 0; index < chunks.length; index += 1) {
          const audio =
            index === 0
              ? firstAudio
              : await fetchSpeechChunk(chunks[index], language, request.signal);
          const reader = audio.getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              controller.enqueue(value);
            }
          } finally {
            reader.releaseLock();
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  return new Response(audioStream, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'audio/mpeg',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
