import { useCallback, useEffect, useRef, useState } from 'react';
import {
  enrichStepWithGemini,
  fetchIntelligenceState,
  injectRawFeedEvent,
  jumpIntelligenceStep,
  resetIntelligenceMatch,
  stepIntelligenceEvent,
  synthesizeTtsWav,
} from '../services/api/intelligenceClient';
import type {
  EventValidationLog,
  IntelligenceCoreSnapshot,
  RawFeedEvent,
  TTSCue,
} from '../types/intelligence';

export function useIntelligenceCore() {
  const [snapshot, setSnapshot] = useState<IntelligenceCoreSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [lastValidation, setLastValidation] = useState<EventValidationLog | null>(null);
  const [activeSpeakingSpeaker, setActiveSpeakingSpeaker] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueEpochRef = useRef(0);

  const cancelAudio = useCallback(() => {
    queueEpochRef.current += 1;
    setActiveSpeakingSpeaker(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIntelligenceState();
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar o núcleo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      cancelAudio();
    };
  }, [load, cancelAudio]);

  const stepNext = useCallback(
    async (count = 1) => {
      cancelAudio();
      setBusyAction('step');
      setError(null);
      setActionMessage(null);
      try {
        const data = await stepIntelligenceEvent(count);
        setSnapshot(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao avançar evento.');
      } finally {
        setBusyAction(null);
      }
    },
    [cancelAudio],
  );

  const jumpTo = useCallback(
    async (stepIndex: number) => {
      cancelAudio();
      setBusyAction('jump');
      setError(null);
      setActionMessage(null);
      try {
        const data = await jumpIntelligenceStep(stepIndex);
        setSnapshot(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao navegar na linha do tempo.');
      } finally {
        setBusyAction(null);
      }
    },
    [cancelAudio],
  );

  const reset = useCallback(async () => {
    cancelAudio();
    setBusyAction('reset');
    setError(null);
    setLastValidation(null);
    setActionMessage('Partida reiniciada para o início do 1º tempo.');
    try {
      const data = await resetIntelligenceMatch();
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao reiniciar partida.');
    } finally {
      setBusyAction(null);
    }
  }, [cancelAudio]);

  const testInjectEvent = useCallback(
    async (raw: RawFeedEvent) => {
      cancelAudio();
      setBusyAction('inject');
      setError(null);
      setActionMessage(null);
      try {
        const result = await injectRawFeedEvent(raw);
        setSnapshot(result.snapshot);
        setLastValidation(result.validation);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao injetar evento.');
      } finally {
        setBusyAction(null);
      }
    },
    [cancelAudio],
  );

  const triggerGeminiEnrichment = useCallback(async () => {
    cancelAudio();
    setBusyAction('gemini');
    setError(null);
    setActionMessage(null);
    try {
      const data = await enrichStepWithGemini();
      setSnapshot(data);
      setActionMessage('Comentários gerados via Gemini e verificados pelo agente FACTCHECK.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao acionar Gemini.');
    } finally {
      setBusyAction(null);
    }
  }, [cancelAudio]);

  const speakBrowserTts = useCallback(
    (text: string, rate = 1, speakerLabel = 'Voz local') => {
      setError(null);
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setError('Síntese de voz do navegador indisponível neste dispositivo.');
        return;
      }
      cancelAudio();
      const epoch = queueEpochRef.current;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'pt-BR';
      utterance.rate = rate;
      utterance.onstart = () => {
        if (queueEpochRef.current === epoch) {
          setActiveSpeakingSpeaker(speakerLabel);
        }
      };
      utterance.onend = () => {
        if (queueEpochRef.current === epoch) {
          setActiveSpeakingSpeaker(null);
        }
      };
      utterance.onerror = () => {
        if (queueEpochRef.current === epoch) {
          setActiveSpeakingSpeaker(null);
        }
      };
      window.speechSynthesis.speak(utterance);
    },
    [cancelAudio],
  );

  const playQueueBrowser = useCallback(
    (cues: TTSCue[]) => {
      setError(null);
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setError('Síntese de voz do navegador indisponível neste dispositivo.');
        return;
      }
      if (cues.length === 0) return;

      cancelAudio();
      const epoch = queueEpochRef.current;
      const priorityRank = { ALTA: 0, MEDIA: 1, ROTINA: 2 } as const;
      const ordered = [...cues].sort(
        (a, b) =>
          priorityRank[a.priority ?? 'ROTINA'] - priorityRank[b.priority ?? 'ROTINA'],
      );

      const speakAt = (idx: number) => {
        if (queueEpochRef.current !== epoch || idx >= ordered.length) {
          if (queueEpochRef.current === epoch) {
            setActiveSpeakingSpeaker(null);
          }
          return;
        }
        const cue = ordered[idx];
        const cleanText = cue.text.trim();
        if (!cleanText) {
          speakAt(idx + 1);
          return;
        }
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = 'pt-BR';
        utterance.rate = cue.rate;
        utterance.onstart = () => {
          if (queueEpochRef.current === epoch) {
            setActiveSpeakingSpeaker(cue.speaker);
          }
        };
        utterance.onend = () => {
          speakAt(idx + 1);
        };
        utterance.onerror = () => {
          // Falha em um turno não deve travar os turnos restantes da fila
          if (queueEpochRef.current === epoch) {
            speakAt(idx + 1);
          }
        };
        window.speechSynthesis.speak(utterance);
      };

      speakAt(0);
    },
    [cancelAudio],
  );

  const playGeminiTts = useCallback(
    async (text: string, agent: 'PLAY' | 'TACTIC' | 'METRIC') => {
      cancelAudio();
      const epoch = queueEpochRef.current;
      const actionKey = `tts-${agent}`;
      setBusyAction(actionKey);
      setError(null);
      setActionMessage(null);
      try {
        const result = await synthesizeTtsWav(text, agent);
        if (queueEpochRef.current !== epoch) {
          return;
        }
        const audio = new Audio(`data:${result.mimeType};base64,${result.audioBase64}`);
        audioRef.current = audio;
        setActiveSpeakingSpeaker(`${agent} · WAV`);
        audio.onended = () => {
          if (queueEpochRef.current === epoch) {
            audioRef.current = null;
            setActiveSpeakingSpeaker(null);
          }
        };
        audio.onerror = () => {
          if (queueEpochRef.current === epoch) {
            audioRef.current = null;
            setActiveSpeakingSpeaker(null);
            setError('Falha ao decodificar o áudio WAV recebido. Reprodução local do navegador disponível.');
          }
        };
        await audio.play();
        if (queueEpochRef.current === epoch) {
          setActionMessage(`Áudio WAV sintetizado com voz ${result.voiceName} (${agent}).`);
        }
      } catch (err) {
        if (queueEpochRef.current === epoch) {
          setActiveSpeakingSpeaker(null);
          setError(err instanceof Error ? err.message : 'Erro ao reproduzir áudio TTS.');
        }
      } finally {
        setBusyAction((prev) => (prev === actionKey ? null : prev));
      }
    },
    [cancelAudio],
  );

  return {
    snapshot,
    loading,
    busyAction,
    error,
    actionMessage,
    lastValidation,
    activeSpeakingSpeaker,
    reload: load,
    stepNext,
    jumpTo,
    reset,
    testInjectEvent,
    triggerGeminiEnrichment,
    speakBrowserTts,
    playQueueBrowser,
    cancelAudio,
    playGeminiTts,
  };
}
