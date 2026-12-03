import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefetchSpeech, speakText } from '@/lib/speech';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('speech audio prefetch', () => {
  it('reuses cached audio for the same text and voice', async () => {
    vi.stubEnv('NEXT_PUBLIC_TTS_API_URL', 'https://tts.example.test/tts');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['audio']),
    });
    vi.stubGlobal('fetch', fetchMock);
    const text = `AQI ${Date.now()} 12 µg/m³`;

    await prefetchSpeech(text, 'ta-IN-ValluvarNeural');
    await prefetchSpeech(text, 'ta-IN-ValluvarNeural');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].body).toContain('air quality index');
  });
});

describe('browser speech playback', () => {
  it.each([
    { available: ['hi-IN', 'en-IN'], expected: 'hi-IN' },
    { available: ['en-IN', 'fr-FR'], expected: 'en-IN' },
    { available: ['fr-FR'], expected: 'fr-FR' },
  ])('waits for voices and falls back to $expected', async ({ available, expected }) => {
    vi.stubEnv('NEXT_PUBLIC_TTS_API_URL', '');

    class MockUtterance extends EventTarget {
      lang = '';
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      pitch = 1;
      constructor(readonly text: string) {
        super();
      }
    }

    let voices: SpeechSynthesisVoice[] = [];
    const calls: { action: string; at: number; voice?: string | null }[] = [];
    const synthesis = Object.assign(new EventTarget(), {
      getVoices: () => voices,
      cancel: () => calls.push({ action: 'cancel', at: Date.now() }),
      resume: () => calls.push({ action: 'resume', at: Date.now() }),
      pause: () => {},
      speak: (utterance: MockUtterance) =>
        calls.push({
          action: 'speak',
          at: Date.now(),
          voice: utterance.voice?.lang ?? null,
        }),
    });

    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    vi.stubGlobal('window', {
      speechSynthesis: synthesis,
      setTimeout,
      clearTimeout,
    });

    setTimeout(() => {
      voices = available.map((lang) => ({
        default: false,
        lang,
        localService: true,
        name: `${lang} voice`,
        voiceURI: lang,
      }));
      synthesis.dispatchEvent(new Event('voiceschanged'));
    }, 10);

    const playback = await speakText('Tamil city air summary', 'ta-IN-PallaviNeural');
    const cancelCall = calls.find(({ action }) => action === 'cancel');
    const resumeCall = calls.find(({ action }) => action === 'resume');
    const speakCall = calls.find(({ action }) => action === 'speak');

    expect(calls.map(({ action }) => action)).toEqual(['cancel', 'resume', 'speak']);
    expect(speakCall?.voice).toBe(expected);
    expect(speakCall!.at - cancelCall!.at).toBeGreaterThanOrEqual(45);
    expect(resumeCall!.at).toBeGreaterThanOrEqual(cancelCall!.at);
    playback.stop();
  });
});
