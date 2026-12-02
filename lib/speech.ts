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

function getTtsEndpoint(): string | null {
  return process.env.NEXT_PUBLIC_TTS_API_URL?.trim() || null;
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

export function getTtsVoices(language: IndianLanguageCode): TtsVoiceOptions {
  return TTS_VOICES[language];
}

export function getTtsLanguage(voiceId: string): string {
  return (
    CITY_SUMMARY_LANGUAGES.find(({ code }) =>
      TTS_VOICES[code].some((voice) => voice.id === voiceId),
    )?.speechLang ?? 'en-IN'
  );
}

function speakWithBrowser(text: string, voiceId: string, signal?: AbortSignal): SpeechPlayback {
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
  const utterance = new SpeechSynthesisUtterance(text);
  const languageTag = getTtsLanguage(voiceId);
  utterance.lang = languageTag;
  const languageVoice = synthesis
    .getVoices()
    .find((voice) => voice.lang.toLowerCase() === languageTag.toLowerCase());
  if (languageVoice) utterance.voice = languageVoice;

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
  activeBrowserSpeechStop = stop;
  try {
    synthesis.speak(utterance);
  } catch (error) {
    stop();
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
  if (!endpoint) return speakWithBrowser(text, voice, signal);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice }),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Cannot reach the TTS server. Start it or check its configured URL.');
  }

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `The TTS server returned status ${response.status}.`);
  }

  const blob = await response.blob();
  if (blob.size === 0) throw new Error('The TTS server returned empty audio.');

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
