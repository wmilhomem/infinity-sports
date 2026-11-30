import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import type { OrchestrationBundle, TTSCue } from '../../../src/types/intelligence.js';

export const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
export const GEMINI_TTS_API_VERSION = 'v1alpha';
export const DEFAULT_TTS_TIMEOUT_MS = 12000;

const VOICE_PROFILES: Record<
  'PLAY' | 'TACTIC' | 'METRIC',
  { voiceName: string; style: string; rate: number }
> = {
  PLAY: {
    voiceName: 'Fenrir',
    style: 'Energetic, clear Brazilian sports play-by-play announcer',
    rate: 1.06,
  },
  TACTIC: {
    voiceName: 'Charon',
    style: 'Calm, authoritative tactical football analyst',
    rate: 0.98,
  },
  METRIC: {
    voiceName: 'Kore',
    style: 'Precise, objective sports data statistician',
    rate: 1.0,
  },
};

const PRIORITY_WEIGHT: Record<'ALTA' | 'MEDIA' | 'ROTINA', number> = {
  ALTA: 0,
  MEDIA: 1,
  ROTINA: 2,
};

export interface ValidatedWavResult {
  buffer: Buffer;
  byteLength: number;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
}

export interface TTSSynthesizeOptions {
  timeoutMs?: number;
  clientFactory?: (apiKey: string) => {
    models: {
      generateContent: (
        params: GenerateContentParameters,
      ) => Promise<GenerateContentResponse>;
    };
  };
}

export function sanitizeTtsText(text: string): string {
  return text.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function buildTtsRequestPayload(
  cleanText: string,
  agent: 'PLAY' | 'TACTIC' | 'METRIC',
  abortSignal?: AbortSignal,
): GenerateContentParameters {
  const profile = VOICE_PROFILES[agent] ?? VOICE_PROFILES.PLAY;
  return {
    model: GEMINI_TTS_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: {
              style: profile.style,
            },
          },
        ],
      },
    ],
    config: {
      ...(abortSignal ? { abortSignal } : {}),
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: profile.voiceName },
        },
      },
    },
  };
}

export function validateBase64Wav(base64Audio: string): ValidatedWavResult {
  const normalized = base64Audio.replace(/\s+/g, '');
  if (!normalized || normalized.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    throw new Error('Áudio TTS recebido não é uma string Base64 válida.');
  }

  const buffer = Buffer.from(normalized, 'base64');
  if (buffer.length <= 44) {
    throw new Error('Áudio WAV TTS vazio ou incompleto (<= 44 bytes).');
  }

  const riff = buffer.subarray(0, 4).toString('ascii');
  const wave = buffer.subarray(8, 12).toString('ascii');
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    throw new Error(`Cabeçalho WAV inválido recebido do serviço TTS (${riff}/${wave}).`);
  }

  const channels = buffer.readUInt16LE(22);
  const sampleRate = buffer.readUInt32LE(24);
  const bitsPerSample = buffer.readUInt16LE(34);
  if (channels < 1 || sampleRate < 8000 || bitsPerSample < 8) {
    throw new Error('Metadados PCM inválidos no cabeçalho WAV retornado.');
  }

  return {
    buffer,
    byteLength: buffer.length,
    sampleRate,
    channels,
    bitsPerSample,
  };
}

export function prioritizeTtsQueue(cues: TTSCue[]): TTSCue[] {
  return cues
    .map((cue, index) => ({ cue, index }))
    .sort((a, b) => {
      const pa = PRIORITY_WEIGHT[a.cue.priority ?? 'ROTINA'];
      const pb = PRIORITY_WEIGHT[b.cue.priority ?? 'ROTINA'];
      if (pa !== pb) return pa - pb;
      return a.index - b.index;
    })
    .map((entry) => entry.cue);
}

export class TTSService {
  buildTtsQueue(
    bundle: OrchestrationBundle,
    priorityLevel: 'ALTA' | 'MEDIA' | 'ROTINA' = 'ROTINA',
  ): TTSCue[] {
    const verifiedCues = bundle.turns
      .filter(
        (turn) =>
          turn.factCheck.verified &&
          turn.text.trim().length > 0 &&
          !(turn.evidence?.isStale ?? false),
      )
      .map((turn) => {
        const profile = VOICE_PROFILES[turn.agent];
        return {
          id: `tts-${turn.id}`,
          agent: turn.agent,
          speaker: turn.agentLabel,
          voiceProfile: profile.voiceName,
          rate: profile.rate,
          text: turn.text,
          priority: priorityLevel,
        };
      });

    return prioritizeTtsQueue(verifiedCues);
  }

  async synthesizeGeminiWav(
    text: string,
    agent: 'PLAY' | 'TACTIC' | 'METRIC',
    options: TTSSynthesizeOptions = {},
  ): Promise<{
    audioBase64: string;
    mimeType: string;
    voiceName: string;
    byteLength: number;
    sampleRate: number;
  }> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'GEMINI_API_KEY não configurada no servidor. Use a reprodução por voz do navegador ou configure a chave em Settings > Secrets.',
      );
    }

    const cleanText = sanitizeTtsText(text);
    if (!cleanText || cleanText.length > 1000) {
      throw new Error('Texto inválido para síntese de voz (1 a 1000 caracteres).');
    }

    const profile = VOICE_PROFILES[agent] ?? VOICE_PROFILES.PLAY;
    const timeoutMs =
      typeof options.timeoutMs === 'number' && options.timeoutMs > 0
        ? options.timeoutMs
        : DEFAULT_TTS_TIMEOUT_MS;

    const ai = options.clientFactory
      ? options.clientFactory(apiKey)
      : new GoogleGenAI({
          apiKey,
          apiVersion: GEMINI_TTS_API_VERSION,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

    const requestPayload = buildTtsRequestPayload(
      cleanText,
      agent,
      AbortSignal.timeout(timeoutMs),
    );

    const response = await ai.models.generateContent(requestPayload);

    const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const base64Audio = inlineData?.data?.trim();

    if (!base64Audio) {
      throw new Error('O serviço Gemini TTS não retornou dados de áudio.');
    }

    const mimeType = inlineData?.mimeType || 'audio/wav';
    if (!mimeType.toLowerCase().includes('wav')) {
      throw new Error(`Formato de áudio inesperado do Gemini TTS: ${mimeType}.`);
    }

    const wavInfo = validateBase64Wav(base64Audio);

    return {
      audioBase64: base64Audio,
      mimeType,
      voiceName: profile.voiceName,
      byteLength: wavInfo.byteLength,
      sampleRate: wavInfo.sampleRate,
    };
  }
}
