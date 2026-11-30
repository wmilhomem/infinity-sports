import { Router } from 'express';
import type {
  PatternClassificationStatus,
  RawFeedEvent,
} from '../../src/types/intelligence.js';
import { SportsIntelligenceRuntime } from '../core/sportsIntelligenceRuntime.js';

function mapExternalErrorStatus(err: unknown): { status: number; message: string } {
  const message =
    err instanceof Error
      ? err.message
      : 'Erro ao processar integração externa.';
  const isTimeout =
    (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) ||
    message.toLowerCase().includes('timeout') ||
    message.toLowerCase().includes('aborted');

  if (message.includes('GEMINI_API_KEY') || message.includes('inválido')) {
    return { status: 400, message };
  }
  if (isTimeout) {
    return { status: 504, message };
  }
  return { status: 502, message };
}

function validateOptionalMatchId(
  queryMatchId: unknown,
  activeMatchId: string,
): { valid: boolean; error?: string; status?: number } {
  if (queryMatchId === undefined) return { valid: true };
  if (typeof queryMatchId !== 'string' || !/^[a-zA-Z0-9_-]{3,64}$/.test(queryMatchId)) {
    return { valid: false, status: 400, error: 'Parâmetro matchId inválido.' };
  }
  if (queryMatchId !== activeMatchId) {
    return { valid: false, status: 404, error: 'Partida não encontrada para o matchId informado.' };
  }
  return { valid: true };
}

const VALID_PATTERN_STATUSES = new Set<PatternClassificationStatus>([
  'CONFIRMED',
  'PROBABLE',
  'INCONCLUSIVE',
  'REJECTED',
]);

export function createIntelligenceRouter(
  sharedRuntime: SportsIntelligenceRuntime = new SportsIntelligenceRuntime(),
): Router {
  const router = Router();
  const runtime = sharedRuntime;

  // Sliding-window rate limit for external Gemini / TTS endpoints (max 20 req / 60s)
  const externalCallTimestamps: number[] = [];
  const checkExternalRateLimit = (): boolean => {
    const now = Date.now();
    while (externalCallTimestamps.length > 0 && now - externalCallTimestamps[0] > 60_000) {
      externalCallTimestamps.shift();
    }
    if (externalCallTimestamps.length >= 20) {
      return false;
    }
    externalCallTimestamps.push(now);
    return true;
  };

  router.get('/state', (_req, res) => {
    res.json(runtime.getSnapshot());
  });

  // Endpoints somente leitura para Contextual Intelligence (não adquirem lock de mutação)
  router.get('/sequences', (req, res) => {
    const check = validateOptionalMatchId(req.query.matchId, runtime.matchId);
    if (!check.valid) {
      res.status(check.status ?? 400).json({ error: check.error });
      return;
    }
    const { matchId, stateVersion, contextual } = runtime.getContextualSnapshot();
    res.json({
      matchId,
      stateVersion,
      activeSequence: contextual.activeSequence,
      sequences: contextual.sequences,
    });
  });

  router.get('/possessions', (req, res) => {
    const check = validateOptionalMatchId(req.query.matchId, runtime.matchId);
    if (!check.valid) {
      res.status(check.status ?? 400).json({ error: check.error });
      return;
    }
    const { matchId, stateVersion, contextual } = runtime.getContextualSnapshot();
    res.json({
      matchId,
      stateVersion,
      activePossession: contextual.activePossession,
      possessionHistory: contextual.possessionHistory,
    });
  });

  router.get('/patterns', (req, res) => {
    const check = validateOptionalMatchId(req.query.matchId, runtime.matchId);
    if (!check.valid) {
      res.status(check.status ?? 400).json({ error: check.error });
      return;
    }
    const statusParam = req.query.status;
    if (
      statusParam !== undefined &&
      (typeof statusParam !== 'string' ||
        !VALID_PATTERN_STATUSES.has(statusParam as PatternClassificationStatus))
    ) {
      res.status(400).json({ error: 'Parâmetro status inválido.' });
      return;
    }
    const { matchId, stateVersion, contextual } = runtime.getContextualSnapshot();
    const patterns = statusParam
      ? contextual.patterns.filter((p) => p.classificationStatus === statusParam)
      : contextual.patterns;
    res.json({
      matchId,
      stateVersion,
      patterns,
    });
  });

  router.get('/memory', (req, res) => {
    const check = validateOptionalMatchId(req.query.matchId, runtime.matchId);
    if (!check.valid) {
      res.status(check.status ?? 400).json({ error: check.error });
      return;
    }
    const { matchId, stateVersion, contextual } = runtime.getContextualSnapshot();
    res.json({
      matchId,
      stateVersion,
      memory: contextual.memory,
    });
  });

  router.get('/evidences', (req, res) => {
    const check = validateOptionalMatchId(req.query.matchId, runtime.matchId);
    if (!check.valid) {
      res.status(check.status ?? 400).json({ error: check.error });
      return;
    }
    const eventId = req.query.eventId;
    const sequenceId = req.query.sequenceId;
    if (
      eventId !== undefined &&
      (typeof eventId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(eventId))
    ) {
      res.status(400).json({ error: 'Parâmetro eventId inválido.' });
      return;
    }
    if (
      sequenceId !== undefined &&
      (typeof sequenceId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(sequenceId))
    ) {
      res.status(400).json({ error: 'Parâmetro sequenceId inválido.' });
      return;
    }
    res.json(
      runtime.getEvidences({
        eventId: typeof eventId === 'string' ? eventId : undefined,
        sequenceId: typeof sequenceId === 'string' ? sequenceId : undefined,
      }),
    );
  });

  router.get('/logs', (req, res) => {
    const rawLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(200, Math.floor(rawLimit)))
      : 50;
    res.json({
      matchId: runtime.matchId,
      logs: runtime.getObservabilityLogs(limit),
    });
  });

  router.post('/step', async (req, res) => {
    const count = Number(req.body?.count ?? 1);
    const snapshot = await runtime.stepNext(Number.isFinite(count) ? count : 1);
    res.json(snapshot);
  });

  router.post('/jump', async (req, res) => {
    const stepIndex = Number(req.body?.stepIndex ?? 0);
    if (!Number.isFinite(stepIndex)) {
      res.status(400).json({ error: 'Índice de passo inválido.' });
      return;
    }
    const snapshot = await runtime.jumpTo(stepIndex);
    res.json(snapshot);
  });

  router.post('/reset', async (_req, res) => {
    const snapshot = await runtime.reset();
    res.json(snapshot);
  });

  router.post('/inject', async (req, res) => {
    const raw = req.body as Partial<RawFeedEvent> | undefined;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      res.status(400).json({ error: 'Payload de evento inválido.' });
      return;
    }
    if (
      typeof raw.sourceEventId !== 'string' ||
      typeof raw.teamId !== 'string' ||
      typeof raw.rawType !== 'string'
    ) {
      res.status(400).json({ error: 'Campos obrigatórios ausentes ou com tipo inválido.' });
      return;
    }
    const result = await runtime.injectRawEvent(raw as RawFeedEvent);
    res.json(result);
  });

  router.post('/gemini-commentary', async (_req, res) => {
    if (!checkExternalRateLimit()) {
      res.status(429).json({
        error: 'Limite temporário de requisições Gemini atingido. Aguarde alguns segundos.',
      });
      return;
    }
    try {
      const snapshot = await runtime.enrichCurrentWithGemini();
      res.json(snapshot);
    } catch (err) {
      const { status, message } = mapExternalErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  router.post('/tts', async (req, res) => {
    if (!checkExternalRateLimit()) {
      res.status(429).json({
        error: 'Limite temporário de requisições TTS atingido. Aguarde alguns segundos.',
      });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    const agent =
      req.body?.agent === 'TACTIC' || req.body?.agent === 'METRIC'
        ? req.body.agent
        : 'PLAY';

    try {
      const audio = await runtime.synthesizeSpeech(text, agent);
      res.json(audio);
    } catch (err) {
      const { status, message } = mapExternalErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  return router;
}
