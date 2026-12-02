import type { IndianLanguageCode } from '@/lib/indianLanguages';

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

function getTtsEndpoint(): string {
  const configuredEndpoint = process.env.NEXT_PUBLIC_TTS_API_URL?.trim();
  if (configuredEndpoint) return configuredEndpoint;
  if (process.env.NODE_ENV === 'development') return 'http://localhost:8000/tts';
  throw new Error(
    'Language speech is not configured for this deployment. Set NEXT_PUBLIC_TTS_API_URL to a reachable TTS endpoint.',
  );
}

export interface SpeechPlayback {
  audio: HTMLAudioElement;
  stop: () => void;
}

export function getTtsVoices(language: IndianLanguageCode): TtsVoiceOptions {
  return TTS_VOICES[language];
}

export async function speakText(
  text: string,
  voice: string,
  signal?: AbortSignal,
): Promise<SpeechPlayback> {
  const endpoint = getTtsEndpoint();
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

  return { audio, stop: dispose };
}
