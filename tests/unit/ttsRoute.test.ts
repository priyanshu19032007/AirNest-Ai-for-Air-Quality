import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/tts/route';

afterEach(() => {
  vi.unstubAllGlobals();
});

let requestIpCounter = 1;

function makeRequest(
  lang: string,
  text = 'AirNest speech check',
  ip = `192.0.2.${requestIpCounter++}`,
) {
  return new NextRequest('http://localhost/api/tts', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify({ lang, text }),
  });
}

describe('POST /api/tts', () => {
  it.each([
    { lang: 'en', providerLanguage: 'en-IN' },
    { lang: 'hinglish', providerLanguage: 'en-IN' },
    { lang: 'as', providerLanguage: 'bn' },
    { lang: 'bn', providerLanguage: 'bn' },
    { lang: 'brx', providerLanguage: 'hi' },
    { lang: 'doi', providerLanguage: 'hi' },
    { lang: 'gu', providerLanguage: 'gu' },
    { lang: 'hi', providerLanguage: 'hi' },
    { lang: 'kn', providerLanguage: 'kn' },
    { lang: 'ks', providerLanguage: 'ur' },
    { lang: 'kok', providerLanguage: 'mr' },
    { lang: 'mai', providerLanguage: 'hi' },
    { lang: 'ml', providerLanguage: 'ml' },
    { lang: 'mni', providerLanguage: 'bn' },
    { lang: 'mr', providerLanguage: 'mr' },
    { lang: 'ne', providerLanguage: 'ne' },
    { lang: 'or', providerLanguage: 'bn' },
    { lang: 'pa', providerLanguage: 'pa' },
    { lang: 'sa', providerLanguage: 'hi' },
    { lang: 'sat', providerLanguage: 'bn' },
    { lang: 'sd', providerLanguage: 'ur' },
    { lang: 'ta', providerLanguage: 'ta' },
    { lang: 'te', providerLanguage: 'te' },
    { lang: 'ur', providerLanguage: 'ur' },
    { lang: 'bho', providerLanguage: 'hi' },
  ])('maps $lang to provider language $providerLanguage', async ({ lang, providerLanguage }) => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'content-type': 'audio/mpeg' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await POST(makeRequest(lang));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('audio/mpeg');
    expect(new URL(fetchMock.mock.calls[0][0].toString()).searchParams.get('tl')).toBe(
      providerLanguage,
    );
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('splits long text into safe chunks and streams their audio in order', async () => {
    const requestedTexts: string[] = [];
    const fetchMock = vi.fn().mockImplementation(async (input: URL) => {
      requestedTexts.push(new URL(input.toString()).searchParams.get('q') ?? '');
      return new Response(new Uint8Array([requestedTexts.length]), {
        headers: { 'content-type': 'audio/mpeg' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await POST(makeRequest('ta', 'air '.repeat(100), '192.0.2.240'));
    const audio = new Uint8Array(await response.arrayBuffer());

    expect(response.status).toBe(200);
    expect(requestedTexts.length).toBeGreaterThan(1);
    expect(requestedTexts.every((chunk) => Array.from(chunk).length <= 180)).toBe(true);
    expect(audio).toEqual(new Uint8Array(requestedTexts.map((_, index) => index + 1)));
  });

  it('rejects unsupported languages and oversized text', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const unsupported = await POST(makeRequest('xx', 'Hello', '192.0.2.241'));
    const oversized = await POST(makeRequest('en', 'a'.repeat(2001), '192.0.2.242'));

    expect(unsupported.status).toBe(400);
    expect(oversized.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marks provider network failures so the client can use browser speech', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network unavailable')));

    const response = await POST(makeRequest('hi', 'नमस्ते', '192.0.2.243'));

    expect(response.status).toBe(503);
    expect(response.headers.get('x-airnest-tts-offline')).toBe('true');
  });

  it('marks upstream server errors as offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Unavailable', { status: 503 })));

    const response = await POST(makeRequest('hi', 'नमस्ते'));

    expect(response.status).toBe(503);
    expect(response.headers.get('x-airnest-tts-offline')).toBe('true');
  });
});
