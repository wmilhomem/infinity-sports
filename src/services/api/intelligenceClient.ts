import type {
  EventValidationLog,
  IntelligenceCoreSnapshot,
  RawFeedEvent,
} from '../../types/intelligence';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Falha na comunicação com o Sports Intelligence Core.');
  }
  return data;
}

export async function fetchIntelligenceState(): Promise<IntelligenceCoreSnapshot> {
  const response = await fetch('/api/intelligence/state');
  return parseJsonOrThrow<IntelligenceCoreSnapshot>(response);
}

export async function stepIntelligenceEvent(
  count = 1,
): Promise<IntelligenceCoreSnapshot> {
  const response = await fetch('/api/intelligence/step', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ count }),
  });
  return parseJsonOrThrow<IntelligenceCoreSnapshot>(response);
}

export async function jumpIntelligenceStep(
  stepIndex: number,
): Promise<IntelligenceCoreSnapshot> {
  const response = await fetch('/api/intelligence/jump', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stepIndex }),
  });
  return parseJsonOrThrow<IntelligenceCoreSnapshot>(response);
}

export async function resetIntelligenceMatch(): Promise<IntelligenceCoreSnapshot> {
  const response = await fetch('/api/intelligence/reset', {
    method: 'POST',
  });
  return parseJsonOrThrow<IntelligenceCoreSnapshot>(response);
}

export async function injectRawFeedEvent(
  raw: RawFeedEvent,
): Promise<{ validation: EventValidationLog; snapshot: IntelligenceCoreSnapshot }> {
  const response = await fetch('/api/intelligence/inject', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(raw),
  });
  return parseJsonOrThrow<{
    validation: EventValidationLog;
    snapshot: IntelligenceCoreSnapshot;
  }>(response);
}

export async function enrichStepWithGemini(): Promise<IntelligenceCoreSnapshot> {
  const response = await fetch('/api/intelligence/gemini-commentary', {
    method: 'POST',
  });
  return parseJsonOrThrow<IntelligenceCoreSnapshot>(response);
}

export async function synthesizeTtsWav(
  text: string,
  agent: 'PLAY' | 'TACTIC' | 'METRIC',
): Promise<{ audioBase64: string; mimeType: string; voiceName: string }> {
  const response = await fetch('/api/intelligence/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, agent }),
  });
  return parseJsonOrThrow<{ audioBase64: string; mimeType: string; voiceName: string }>(
    response,
  );
}
