import type {
  AirSnapshot,
  AssistantProvider,
  AssistantStructuredResponse,
  ExposureContext,
  Locale,
  UserProfile,
} from './schema';

export interface AiEngineStatus {
  activeProvider: 'gemini' | 'anthropic' | 'local-engine';
  geminiConfigured: boolean;
  anthropicConfigured: boolean;
  model: string;
}

/**
 * Extracts readable answer text while structured JSON streams token-by-token.
 */
export function extractLiveAnswerPreview(rawStream: string): string {
  const trimmed = rawStream.trim();
  if (!trimmed.startsWith('{')) return trimmed;
  const match = trimmed.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!match) return '';
  return match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

export async function fetchAiEngineStatus(): Promise<AiEngineStatus> {
  try {
    const res = await fetch('/api/assistant', { cache: 'no-store' });
    if (res.ok) {
      return (await res.json()) as AiEngineStatus;
    }
  } catch {
    // fallback below
  }
  return {
    activeProvider: 'local-engine',
    geminiConfigured: false,
    anthropicConfigured: false,
    model: 'contextual-air-engine',
  };
}

export function formatAiSourceLabel(source?: string): string {
  if (!source) return 'Smart Air Engine';
  if (source === 'gemini-instant') return 'Gemini Flash-Lite • Instant';
  if (source.startsWith('gemini')) return 'Gemini 3.5 Flash-Lite';
  if (source === 'claude-instant') return 'Claude AI • Instant';
  if (source.startsWith('claude')) return 'Claude AI';
  return 'Local Smart Engine';
}

export async function streamAssistantReply(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  profile: UserProfile;
  air: AirSnapshot;
  locale: Locale;
  responseLanguage?: string;
  exposureContext?: ExposureContext;
  preferredProvider?: AssistantProvider;
  onDelta?: (partialAnswer: string) => void;
}): Promise<{ data: AssistantStructuredResponse | null; source: string; streamedText: string }> {
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: params.messages,
      profile: params.profile,
      air: params.air,
      locale: params.locale,
      responseLanguage: params.responseLanguage,
      exposureContext: params.exposureContext,
      preferredProvider: params.preferredProvider ?? 'auto',
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Assistant returned ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulatedRaw = '';
  let finalData: AssistantStructuredResponse | null = null;
  let finalSource = 'offline-fallback';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const ev of events) {
      const line = ev.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const payload = JSON.parse(jsonStr) as {
        type: 'delta' | 'final';
        text?: string;
        data?: AssistantStructuredResponse;
        source?: string;
      };
      if (payload.type === 'delta' && payload.text) {
        accumulatedRaw += payload.text;
        params.onDelta?.(extractLiveAnswerPreview(accumulatedRaw));
      } else if (payload.type === 'final' && payload.data) {
        finalData = payload.data;
        finalSource = payload.source ?? 'offline-fallback';
      }
    }
  }

  return {
    data: finalData,
    source: finalSource,
    streamedText: extractLiveAnswerPreview(accumulatedRaw),
  };
}
