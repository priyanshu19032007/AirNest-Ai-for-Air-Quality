import { CITY_SUMMARY_LANGUAGES, type IndianLanguageCode } from '@/lib/indianLanguages';

export type TtsVoiceStyle = 'Male' | 'Female' | 'Default';

export interface TtsVoiceOption {
  id: string;
  gender: TtsVoiceStyle;
  name: string;
}

type TtsVoiceOptions = readonly [TtsVoiceOption, ...TtsVoiceOption[]];

const TTS_VOICES: Record<IndianLanguageCode, TtsVoiceOptions> = {
  en: [
    { id: 'en-IN-PrabhatNeural', gender: 'Male', name: 'Prabhat' },
    { id: 'en-IN-NeerjaNeural', gender: 'Female', name: 'Neerja' },
  ],
  as: [{ id: 'facebook/mms-tts-asm', gender: 'Default', name: 'Default Native Voice' }],
  hi: [
    { id: 'hi-IN-MadhurNeural', gender: 'Male', name: 'Madhur' },
    { id: 'hi-IN-SwaraNeural', gender: 'Female', name: 'Swara' },
  ],
  mr: [
    { id: 'mr-IN-ManoharNeural', gender: 'Male', name: 'Manohar' },
    { id: 'mr-IN-AarohiNeural', gender: 'Female', name: 'Aarohi' },
  ],
  ta: [
    { id: 'ta-IN-ValluvarNeural', gender: 'Male', name: 'Valluvar' },
    { id: 'ta-IN-PallaviNeural', gender: 'Female', name: 'Pallavi' },
  ],
  te: [
    { id: 'te-IN-MohanNeural', gender: 'Male', name: 'Mohan' },
    { id: 'te-IN-ShrutiNeural', gender: 'Female', name: 'Shruti' },
  ],
  bn: [
    { id: 'bn-IN-BashkarNeural', gender: 'Male', name: 'Bashkar' },
    { id: 'bn-IN-TanishaaNeural', gender: 'Female', name: 'Tanishaa' },
  ],
  brx: [{ id: 'facebook/mms-tts-brx', gender: 'Default', name: 'Default Native Voice' }],
  doi: [{ id: 'facebook/mms-tts-doi', gender: 'Default', name: 'Default Native Voice' }],
  gu: [
    { id: 'gu-IN-NiranjanNeural', gender: 'Male', name: 'Niranjan' },
    { id: 'gu-IN-DhwaniNeural', gender: 'Female', name: 'Dhwani' },
  ],
  kn: [
    { id: 'kn-IN-GaganNeural', gender: 'Male', name: 'Gagan' },
    { id: 'kn-IN-SapnaNeural', gender: 'Female', name: 'Sapna' },
  ],
  ks: [{ id: 'facebook/mms-tts-kas', gender: 'Default', name: 'Default Native Voice' }],
  kok: [{ id: 'facebook/mms-tts-kok', gender: 'Default', name: 'Default Native Voice' }],
  mai: [{ id: 'facebook/mms-tts-mai', gender: 'Default', name: 'Default Native Voice' }],
  ml: [
    { id: 'ml-IN-MidhunNeural', gender: 'Male', name: 'Midhun' },
    { id: 'ml-IN-SobhanaNeural', gender: 'Female', name: 'Sobhana' },
  ],
  mni: [{ id: 'facebook/mms-tts-mni', gender: 'Default', name: 'Default Native Voice' }],
  ur: [
    { id: 'ur-IN-SalmanNeural', gender: 'Male', name: 'Salman' },
    { id: 'ur-IN-GulNeural', gender: 'Female', name: 'Gul' },
  ],
  ne: [{ id: 'gtts:ne', gender: 'Default', name: 'Google TTS' }],
  or: [{ id: 'facebook/mms-tts-ory', gender: 'Default', name: 'Default Native Voice' }],
  pa: [{ id: 'gtts:pa', gender: 'Default', name: 'Google TTS' }],
  sa: [{ id: 'facebook/mms-tts-san', gender: 'Default', name: 'Default Native Voice' }],
  sat: [{ id: 'facebook/mms-tts-sat', gender: 'Default', name: 'Default Native Voice' }],
  sd: [{ id: 'facebook/mms-tts-snd', gender: 'Default', name: 'Default Native Voice' }],
};

const DEFAULT_BROWSER_SPEECH_LANGUAGES = new Set(['en', 'hi', 'mr']);
const browserSpeechVoices: SpeechSynthesisVoice[] = [];
const ttsAudioCache = new Map<string, Blob>();
const ttsAudioRequests = new Map<string, Promise<Blob>>();
const MAX_CACHED_TTS_AUDIO = 12;
const VOICE_LOAD_TIMEOUT_MS = 1000;
const SPEECH_START_DELAY_MS = 50;
let browserVoiceListenerAttached = false;

function getTtsEndpoint(): string {
  return process.env.NEXT_PUBLIC_TTS_API_URL?.trim() || '/api/tts';
}

export type SpeechPlaybackEvent = 'ended' | 'error';

export interface SpeechPlayback {
  addEventListener(
    type: SpeechPlaybackEvent,
    listener: EventListener,
    options?: AddEventListenerOptions,
  ): void;
  play: () => Promise<void>;
  pause: () => void;
  stop: () => void;
}

let activeBrowserSpeechStop: (() => void) | null = null;

class TtsOfflineError extends Error {}

export function getTtsVoices(language: IndianLanguageCode): TtsVoiceOptions {
  return TTS_VOICES[language];
}

function getLanguageForVoice(voiceId: string): (typeof CITY_SUMMARY_LANGUAGES)[number] | undefined {
  return CITY_SUMMARY_LANGUAGES.find(({ code }) =>
    TTS_VOICES[code].some((voice) => voice.id === voiceId),
  );
}

export function getTtsLanguage(voiceId: string): string {
  return getLanguageForVoice(voiceId)?.speechLang ?? 'en-IN';
}

export function normalizeRegionalSpeechText(text: string): string {
  return text
    .replace(/[µμ]g\s*\/\s*m(?:³|3)/gi, ' micrograms per cubic meter ')
    .replace(/km\s*\/\s*h/gi, ' kilometers per hour ')
    .replace(/°\s*C/gi, ' degrees Celsius ')
    .replace(/\bAQI\b/gi, 'air quality index')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\s*·\s*/g, ', ')
    .replace(/[–—]/g, ', ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function prepareSpeechText(text: string, voiceId: string): string {
  const language = getLanguageForVoice(voiceId);
  return language && !DEFAULT_BROWSER_SPEECH_LANGUAGES.has(language.code)
    ? normalizeRegionalSpeechText(text)
    : text;
}

function updateBrowserSpeechVoices() {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return;
  browserSpeechVoices.splice(0, browserSpeechVoices.length, ...window.speechSynthesis.getVoices());
}

async function waitForBrowserSpeechVoices(signal?: AbortSignal) {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return;

  preloadBrowserSpeechVoices();
  if (browserSpeechVoices.length > 0 || !window.speechSynthesis.addEventListener) return;

  await new Promise<void>((resolve, reject) => {
    const synthesis = window.speechSynthesis;
    let settled = false;
    const finish = (error?: DOMException) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      synthesis.removeEventListener('voiceschanged', onVoicesChanged);
      signal?.removeEventListener('abort', onAbort);
      if (error) reject(error);
      else resolve();
    };
    const onVoicesChanged = () => {
      updateBrowserSpeechVoices();
      if (browserSpeechVoices.length > 0) finish();
    };
    const onAbort = () => finish(new DOMException('Speech playback was cancelled.', 'AbortError'));
    const timeoutId = window.setTimeout(() => finish(), VOICE_LOAD_TIMEOUT_MS);

    synthesis.addEventListener('voiceschanged', onVoicesChanged);
    signal?.addEventListener('abort', onAbort, { once: true });
    if (signal?.aborted) onAbort();
    else onVoicesChanged();
  });
}

function findBrowserSpeechVoice(languageTag: string) {
  const normalizeTag = (tag: string) => tag.toLowerCase().replace(/_/g, '-');
  const preferNaturalVoice = (voices: SpeechSynthesisVoice[]) =>
    voices.find((voice) => /natural|neural/i.test(`${voice.name} ${voice.voiceURI}`)) ?? voices[0];
  const findByLanguage = (tag: string) => {
    const normalizedTag = normalizeTag(tag);
    const sameLanguageVoices = browserSpeechVoices.filter(
      (voice) => normalizeTag(voice.lang).split('-')[0] === normalizedTag.split('-')[0],
    );
    const exactVoices = sameLanguageVoices.filter(
      (voice) => normalizeTag(voice.lang) === normalizedTag,
    );
    return preferNaturalVoice(exactVoices) ?? preferNaturalVoice(sameLanguageVoices);
  };

  return (
    findByLanguage(languageTag) ??
    findByLanguage('hi-IN') ??
    findByLanguage('en-IN') ??
    browserSpeechVoices[0]
  );
}

export function preloadBrowserSpeechVoices() {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return;

  updateBrowserSpeechVoices();
  if (browserVoiceListenerAttached) return;
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', updateBrowserSpeechVoices);
    browserVoiceListenerAttached = true;
  }
}

function getAudioCacheKey(endpoint: string, text: string, voice: string) {
  return JSON.stringify([endpoint, voice, text]);
}

function cacheTtsAudio(key: string, blob: Blob) {
  ttsAudioCache.delete(key);
  ttsAudioCache.set(key, blob);
  while (ttsAudioCache.size > MAX_CACHED_TTS_AUDIO) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey === undefined) break;
    ttsAudioCache.delete(oldestKey);
  }
}

async function fetchTtsAudio(
  endpoint: string,
  text: string,
  voice: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const language = getLanguageForVoice(voice);
  if (!language) throw new Error('The selected speech voice is not supported.');

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        endpoint === '/api/tts' ? { text, lang: language.code } : { text, voice },
      ),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new TtsOfflineError('Cannot reach the speech service.');
  }

  if (!response.ok) {
    const detail = await response.text();
    if (endpoint === '/api/tts' && response.headers.get('x-airnest-tts-offline') === 'true') {
      throw new TtsOfflineError(detail || 'The speech service is offline.');
    }
    throw new Error(detail || `The TTS server returned status ${response.status}.`);
  }

  let blob: Blob;
  try {
    blob = await response.blob();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (endpoint === '/api/tts') {
      throw new TtsOfflineError('The speech service stopped while creating the audio.');
    }
    throw error;
  }
  if (blob.size === 0) throw new Error('The TTS server returned empty audio.');
  return blob;
}

function getTtsAudio(endpoint: string, text: string, voice: string, signal?: AbortSignal) {
  const key = getAudioCacheKey(endpoint, text, voice);
  const cached = ttsAudioCache.get(key);
  if (cached) {
    cacheTtsAudio(key, cached);
    return Promise.resolve(cached);
  }

  const existingRequest = ttsAudioRequests.get(key);
  if (existingRequest) return existingRequest;

  const request = fetchTtsAudio(endpoint, text, voice, signal)
    .then((blob) => {
      cacheTtsAudio(key, blob);
      return blob;
    })
    .finally(() => {
      ttsAudioRequests.delete(key);
    });
  ttsAudioRequests.set(key, request);
  return request;
}

export async function prefetchSpeech(text: string, voice: string): Promise<void> {
  const endpoint = getTtsEndpoint();
  await getTtsAudio(endpoint, prepareSpeechText(text, voice), voice);
}

async function waitBeforeSpeaking(signal?: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (error?: DOMException) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      if (error) reject(error);
      else resolve();
    };
    const onAbort = () => finish(new DOMException('Speech playback was cancelled.', 'AbortError'));
    const timeoutId = window.setTimeout(() => finish(), SPEECH_START_DELAY_MS);

    signal?.addEventListener('abort', onAbort, { once: true });
    if (signal?.aborted) onAbort();
  });
}

async function speakWithBrowser(
  text: string,
  voiceId: string,
  signal?: AbortSignal,
): Promise<SpeechPlayback> {
  if (
    typeof window === 'undefined' ||
    typeof window.speechSynthesis === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    throw new Error('Built-in speech is not supported in this browser.');
  }
  if (signal?.aborted) {
    throw new DOMException('Speech playback was cancelled.', 'AbortError');
  }

  const synthesis = window.speechSynthesis;
  const language = getLanguageForVoice(voiceId);
  if (!language) throw new Error('The selected speech voice is not supported.');

  await waitForBrowserSpeechVoices(signal);
  if (signal?.aborted) {
    throw new DOMException('Speech playback was cancelled.', 'AbortError');
  }

  const utterance = new SpeechSynthesisUtterance(prepareSpeechText(text, voiceId));
  const languageTag = getTtsLanguage(voiceId);
  utterance.lang = languageTag;
  const languageVoice = findBrowserSpeechVoice(languageTag);
  if (languageVoice) utterance.voice = languageVoice;
  if (!DEFAULT_BROWSER_SPEECH_LANGUAGES.has(language.code)) {
    utterance.rate = 0.92;
    utterance.pitch = 1;
  }

  const events = new EventTarget();
  let settled = false;
  const cleanup = () => signal?.removeEventListener('abort', stop);
  const stop = () => {
    if (settled) return;
    settled = true;
    cleanup();
    if (activeBrowserSpeechStop === stop) activeBrowserSpeechStop = null;
    synthesis.cancel();
  };
  const finish = (type: SpeechPlaybackEvent) => {
    if (settled) return;
    settled = true;
    cleanup();
    if (activeBrowserSpeechStop === stop) activeBrowserSpeechStop = null;
    events.dispatchEvent(new Event(type));
  };

  utterance.addEventListener('end', () => finish('ended'), { once: true });
  utterance.addEventListener('error', () => finish('error'), { once: true });
  signal?.addEventListener('abort', stop, { once: true });

  activeBrowserSpeechStop?.();
  synthesis.cancel();
  activeBrowserSpeechStop = stop;
  try {
    synthesis.resume();
    await waitBeforeSpeaking(signal);
    if (signal?.aborted) {
      throw new DOMException('Speech playback was cancelled.', 'AbortError');
    }
    synthesis.speak(utterance);
  } catch (error) {
    stop();
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new Error(
      error instanceof Error
        ? `Browser speech could not start: ${error.message}`
        : 'Browser speech could not start.',
    );
  }

  return {
    addEventListener: (type, listener, options) => events.addEventListener(type, listener, options),
    play: async () => synthesis.resume(),
    pause: () => synthesis.pause(),
    stop,
  };
}

export async function speakText(
  text: string,
  voice: string,
  signal?: AbortSignal,
): Promise<SpeechPlayback> {
  const endpoint = getTtsEndpoint();

  const speechText = prepareSpeechText(text, voice);
  let blob: Blob;
  try {
    blob = await getTtsAudio(endpoint, speechText, voice, signal);
  } catch (error) {
    if (endpoint === '/api/tts' && error instanceof TtsOfflineError && !signal?.aborted) {
      return speakWithBrowser(text, voice, signal);
    }
    throw error;
  }
  if (signal?.aborted) {
    throw new DOMException('Speech playback was cancelled.', 'AbortError');
  }

  const audioUrl = URL.createObjectURL(blob);
  const audio = new Audio(audioUrl);
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(audioUrl);
  };
  audio.addEventListener('ended', dispose, { once: true });
  audio.addEventListener('error', dispose, { once: true });

  try {
    await audio.play();
  } catch (error) {
    dispose();
    if (error instanceof Error) {
      throw new Error(`Could not play audio from the TTS server: ${error.message}`);
    }
    throw error;
  }

  return {
    addEventListener: (type, listener, options) => audio.addEventListener(type, listener, options),
    play: () => audio.play(),
    pause: () => audio.pause(),
    stop: dispose,
  };
}
