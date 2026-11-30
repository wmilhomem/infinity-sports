import { Router } from 'express';
import type { ProviderId } from '../../src/types/liveDataIntegration.js';
import type { SportsDataIntegrationHub } from '../integrations/hub.js';
import type { SandboxScenarioKey } from '../integrations/providers/sandboxFixtureAdapter.js';

const VALID_PROVIDER_IDS = new Set<ProviderId>([
  'api-football',
  'sportmonks',
  'sportradar',
  'sandbox-fixture',
]);

const VALID_SANDBOX_SCENARIOS = new Set<SandboxScenarioKey>([
  'normal_progression',
  'late_event',
  'correction_event',
  'canceled_event',
  'no_coordinates_event',
  'retroactive_stats',
]);

function validateMatchIdParam(matchId: string, activeMatchId: string): boolean {
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(matchId)) return false;
  return matchId === activeMatchId;
}

export function createIntegrationsRouter(hub: SportsDataIntegrationHub): Router {
  const router = Router();
  const webhookCallsWindow: number[] = [];

  const checkWebhookRateLimit = (): boolean => {
    const now = Date.now();
    while (webhookCallsWindow.length > 0 && now - webhookCallsWindow[0] > 60_000) {
      webhookCallsWindow.shift();
    }
    if (webhookCallsWindow.length >= 60) {
      return false;
    }
    webhookCallsWindow.push(now);
    return true;
  };

  router.get('/overview', (_req, res) => {
    res.json(hub.ingestionService.getOverview());
  });

  router.post('/providers/active', async (req, res) => {
    const providerId = req.body?.providerId;
    if (typeof providerId !== 'string' || !VALID_PROVIDER_IDS.has(providerId as ProviderId)) {
      res.status(400).json({ error: 'Identificador de provedor inválido.' });
      return;
    }
    const summary = hub.registry.setActiveProvider(providerId as ProviderId);
    const health = await hub.registry.checkProviderHealth(providerId as ProviderId);
    res.json({
      summary,
      health,
      overview: hub.ingestionService.getOverview(),
    });
  });

  router.post('/providers/:providerId/health-check', async (req, res) => {
    const providerId = req.params.providerId;
    if (!VALID_PROVIDER_IDS.has(providerId as ProviderId)) {
      res.status(400).json({ error: 'Provedor inválido.' });
      return;
    }
    const health = await hub.registry.checkProviderHealth(providerId as ProviderId);
    res.json({
      health,
      overview: hub.ingestionService.getOverview(),
    });
  });

  router.get('/matches/:matchId/feed', (req, res) => {
    if (!validateMatchIdParam(req.params.matchId, hub.runtime.matchId)) {
      res.status(404).json({ error: 'Partida não encontrada para o matchId informado.' });
      return;
    }
    res.json(hub.ingestionService.getMatchFeed(req.params.matchId));
  });

  router.get('/matches/:matchId/diagnostics', (req, res) => {
    if (!validateMatchIdParam(req.params.matchId, hub.runtime.matchId)) {
      res.status(404).json({ error: 'Partida não encontrada para o matchId informado.' });
      return;
    }
    res.json(hub.ingestionService.getMatchDiagnostics(req.params.matchId));
  });

  router.post('/matches/:matchId/ingest-sandbox', async (req, res) => {
    if (!validateMatchIdParam(req.params.matchId, hub.runtime.matchId)) {
      res.status(404).json({ error: 'Partida não encontrada para o matchId informado.' });
      return;
    }
    const scenario = req.body?.scenario;
    if (
      typeof scenario !== 'string' ||
      !VALID_SANDBOX_SCENARIOS.has(scenario as SandboxScenarioKey)
    ) {
      res.status(400).json({ error: 'Cenário de sandbox inválido.' });
      return;
    }

    const result = await hub.ingestionService.runSandboxScenario(scenario as SandboxScenarioKey);
    res.json({
      result,
      feed: hub.ingestionService.getMatchFeed(req.params.matchId),
      diagnostics: hub.ingestionService.getMatchDiagnostics(req.params.matchId),
      overview: hub.ingestionService.getOverview(),
    });
  });

  router.post('/matches/:matchId/poll', async (req, res) => {
    if (!validateMatchIdParam(req.params.matchId, hub.runtime.matchId)) {
      res.status(404).json({ error: 'Partida não encontrada para o matchId informado.' });
      return;
    }
    try {
      const result = await hub.ingestionService.pollActiveProviderForMatch(req.params.matchId);
      res.json({
        result,
        feed: hub.ingestionService.getMatchFeed(req.params.matchId),
        diagnostics: hub.ingestionService.getMatchDiagnostics(req.params.matchId),
        overview: hub.ingestionService.getOverview(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao consultar provedor externo.';
      const status = message.includes('NOT_CONFIGURED') || message.includes('não está configurado') ? 412 : 502;
      res.status(status).json({ error: message });
    }
  });

  router.get('/logs', (req, res) => {
    const rawLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(200, Math.floor(rawLimit)))
      : 50;
    res.json({
      matchId: hub.runtime.matchId,
      logs: hub.logger.getRecent(limit),
    });
  });

  router.post('/webhook/:providerId', async (req, res) => {
    if (!checkWebhookRateLimit()) {
      res.status(429).json({ error: 'Rate limit de webhook excedido.' });
      return;
    }
    const providerId = req.params.providerId;
    if (!VALID_PROVIDER_IDS.has(providerId as ProviderId)) {
      res.status(400).json({ error: 'Provedor de webhook inválido.' });
      return;
    }

    const rawBody = req.rawBody;
    if (!rawBody || !Buffer.isBuffer(rawBody)) {
      res.status(400).json({
        errorCode: 'RAW_BODY_MISSING',
        error:
          'Corpo bruto do webhook ausente (parser JSON nao capturou os bytes originais); verificacao de assinatura impossivel.',
      });
      return;
    }
    if (rawBody.length > 131_072) {
      res.status(413).json({ error: 'Payload de webhook excede o limite de 128KB.' });
      return;
    }

    const outcome = await hub.ingestionService.processWebhook({
      providerId: providerId as ProviderId,
      rawPayload: rawBody,
      parsedBody: req.body,
      signatureHeader: req.header('x-infinity-signature'),
      timestampHeader: req.header('x-infinity-timestamp'),
      nonceHeader: req.header('x-infinity-nonce'),
    });

    if (!outcome.verified) {
      res.status(outcome.statusCode).json({
        verified: false,
        errorCode: outcome.errorCode,
        error: outcome.reason,
      });
      return;
    }

    res.status(202).json({
      verified: true,
      message: outcome.reason,
      ingestion: outcome.ingestion,
    });
  });

  return router;
}
