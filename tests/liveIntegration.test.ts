import assert from 'node:assert/strict';
import test from 'node:test';
import { createSportsDataIntegrationHub } from '../server/integrations/hub.js';
import { ExternalEntityMapper } from '../server/integrations/normalizers/entityMapper.js';
import { EventNormalizer } from '../server/integrations/normalizers/eventNormalizer.js';
import { TimestampNormalizer } from '../server/integrations/normalizers/timestampNormalizer.js';
import { ApiFootballAdapter } from '../server/integrations/providers/apiFootballAdapter.js';
import { SportmonksAdapter } from '../server/integrations/providers/sportmonksAdapter.js';
import { SportradarAdapter } from '../server/integrations/providers/sportradarAdapter.js';
import { WebhookVerifier } from '../server/integrations/security/webhookVerifier.js';
import {
  HISTORICAL_TEST_MATCH_METADATA,
  HISTORICAL_TEST_RAW_FEED,
} from '../server/core/feeds/historicalTestFeed.js';
import { PerMatchLockCoordinator, SportsIntelligenceRuntime } from '../server/core/sportsIntelligenceRuntime.js';

test('Etapa A/B: Adaptadores comerciais sem credenciais permanecem estritamente NOT_CONFIGURED (sem falso positivo LIVE)', async () => {
  const prevAf = process.env.API_FOOTBALL_KEY;
  const prevSm = process.env.SPORTMONKS_API_TOKEN;
  const prevSr = process.env.SPORTRADAR_API_KEY;
  delete process.env.API_FOOTBALL_KEY;
  delete process.env.SPORTMONKS_API_TOKEN;
  delete process.env.SPORTRADAR_API_KEY;

  try {
    const mapper = new ExternalEntityMapper();
    const af = new ApiFootballAdapter(mapper);
    const sm = new SportmonksAdapter(mapper);
    const sr = new SportradarAdapter();

    assert.equal(af.isConfigured(), false);
    assert.equal(af.getConnectionStatus(), 'NOT_CONFIGURED');
    assert.equal(af.capabilities.supportsEventCoordinatesXY, false);

    assert.equal(sm.isConfigured(), false);
    assert.equal(sm.getConnectionStatus(), 'NOT_CONFIGURED');

    assert.equal(sr.isConfigured(), false);
    assert.equal(sr.getConnectionStatus(), 'NOT_CONFIGURED');

    const afHealth = await af.checkHealth();
    assert.equal(afHealth.connectionStatus, 'NOT_CONFIGURED');
    assert.equal(afHealth.errorCode, 'MISSING_CREDENTIAL');
  } finally {
    if (prevAf !== undefined) process.env.API_FOOTBALL_KEY = prevAf;
    if (prevSm !== undefined) process.env.SPORTMONKS_API_TOKEN = prevSm;
    if (prevSr !== undefined) process.env.SPORTRADAR_API_KEY = prevSr;
  }
});

test('Etapa B: ProviderRegistry não executa failover silencioso ao selecionar provedor não configurado', async () => {
  const prevAf = process.env.API_FOOTBALL_KEY;
  delete process.env.API_FOOTBALL_KEY;

  try {
    const hub = createSportsDataIntegrationHub();
    const summary = hub.registry.setActiveProvider('api-football');
    assert.equal(summary.providerId, 'api-football');
    assert.equal(summary.connectionStatus, 'NOT_CONFIGURED');

    await assert.rejects(
      () => hub.ingestionService.pollActiveProviderForMatch(hub.runtime.matchId),
      /não está configurado/i,
    );
  } finally {
    if (prevAf !== undefined) process.env.API_FOOTBALL_KEY = prevAf;
  }
});

test('Etapa C1: ExternalEntityMapper nunca associa entidades por nome semelhante (UNRESOLVED/AMBIGUOUS explícitos)', () => {
  const mapper = new ExternalEntityMapper();
  const unresolved = mapper.resolve(
    'api-football',
    'TEAM',
    '9999',
    'Atlético Metropolitano',
  );
  assert.ok(unresolved);
  assert.equal(unresolved.mappingStatus, 'UNRESOLVED');
  assert.equal(unresolved.canonicalId, null);

  const resolved = mapper.registerExplicitMapping({
    providerId: 'api-football',
    entityType: 'TEAM',
    externalId: '101',
    canonicalId: 'team-met',
    externalLabel: 'Atlético Metropolitano',
  });
  assert.equal(resolved.mappingStatus, 'RESOLVED');
  assert.equal(resolved.canonicalId, 'team-met');

  const conflict = mapper.registerExplicitMapping({
    providerId: 'api-football',
    entityType: 'TEAM',
    externalId: '101',
    canonicalId: 'team-lit',
  });
  assert.equal(conflict.mappingStatus, 'AMBIGUOUS');
  assert.equal(conflict.canonicalId, null);
});

test('Etapa C2: TimestampNormalizer normaliza UTC, acréscimos, intervalo, prorrogação e pênaltis', () => {
  const ts = new TimestampNormalizer();
  const utc = ts.normalizeUtc('2026-04-12T19:15:30-03:00', '2026-04-12T22:15:35.000Z', 'America/Sao_Paulo');
  assert.equal(utc.valid, true);
  assert.equal(utc.utcIso, '2026-04-12T22:15:30.000Z');

  const stoppage1 = ts.normalizeMatchClock({ periodHint: 1, elapsedMinutes: 45, extraMinutes: 3, statusCode: '1H' });
  assert.equal(stoppage1.phase, 'STOPPAGE_1T');
  assert.equal(stoppage1.period, 1);
  assert.equal(stoppage1.minute, 48);
  assert.equal(stoppage1.display, "45+3'");

  const ht = ts.normalizeMatchClock({ statusCode: 'HT' });
  assert.equal(ht.phase, 'HALFTIME');

  const et = ts.normalizeMatchClock({ periodHint: 3, elapsedMinutes: 102, statusCode: 'ET' });
  assert.equal(et.phase, 'EXTRA_TIME_1');
  assert.equal(et.period, 2);

  const pen = ts.normalizeMatchClock({ statusCode: 'PEN' });
  assert.equal(pen.phase, 'PENALTIES');
});

test('Etapa C3: EventNormalizer traduz eventos sem fabricar coordenadas X/Y ou atletas ausentes', () => {
  const mapper = new ExternalEntityMapper();
  mapper.seedCanonicalMatchBindings('api-football', HISTORICAL_TEST_MATCH_METADATA, 'ext-m1');
  const normalizer = new EventNormalizer(mapper);

  const out = normalizer.normalize(
    {
      providerId: 'api-football',
      providerEventId: 'ev-no-xy',
      matchExternalId: 'ext-m1',
      rawType: 'Goal',
      rawDetail: 'Normal Goal',
      teamExternalId: 'team-met',
      elapsedMinutes: 64,
      seconds: 10,
      statusCode: '2H',
    },
    '2026-04-12T20:20:00.000Z',
  );

  assert.ok(out.rawFeedEvent);
  assert.equal(out.rawFeedEvent.rawType, 'GOAL');
  assert.equal(out.rawFeedEvent.x, null);
  assert.equal(out.rawFeedEvent.y, null);
  assert.equal(out.rawFeedEvent.athleteId, undefined);
  assert.ok(out.missingFields.includes('coordinates_xy'));
  assert.ok(out.missingFields.includes('athleteExternalId'));
});

test('Etapa D/E1: Deduplicação idempotente, evento atrasado e rejeição acima da janela de tolerância', async () => {
  const hub = createSportsDataIntegrationHub();
  await hub.runtime.jumpTo(14); // Avança até 83:47 (raw-015)

  // 1. Progressão normal + duplicata exata
  const firstBatch = await hub.ingestionService.ingestRawExternalInputs(
    'sandbox-fixture',
    hub.runtime.matchId,
    [
      {
        providerId: 'sandbox-fixture',
        providerEventId: 'dup-check-1',
        matchExternalId: hub.runtime.matchId,
        sequenceHint: 1,
        rawType: 'PASS_SEQUENCE',
        teamExternalId: 'team-met',
        athleteExternalId: 'met-08',
        periodHint: 2,
        elapsedMinutes: 85,
        seconds: 10,
        statusCode: '2H',
        x: 70,
        y: 42,
      },
    ],
  );
  assert.equal(firstBatch.acceptedCount, 1);

  const dupBatch = await hub.ingestionService.ingestRawExternalInputs(
    'sandbox-fixture',
    hub.runtime.matchId,
    [
      {
        providerId: 'sandbox-fixture',
        providerEventId: 'dup-check-1',
        matchExternalId: hub.runtime.matchId,
        sequenceHint: 2,
        rawType: 'PASS_SEQUENCE',
        teamExternalId: 'team-met',
        athleteExternalId: 'met-08',
        periodHint: 2,
        elapsedMinutes: 85,
        seconds: 10,
        statusCode: '2H',
        x: 70,
        y: 42,
      },
    ],
  );
  assert.equal(dupBatch.acceptedCount, 0);
  assert.equal(dupBatch.deduplicatedCount, 1);

  // 2. Evento atrasado dentro da janela reconciliado cronologicamente
  const lateRes = await hub.ingestionService.runSandboxScenario('late_event');
  assert.equal(lateRes.lateReconciledCount, 1);
  assert.equal(lateRes.reconciliationTriggered, true);
  assert.ok(lateRes.reconciliationRecord);

  // 3. Evento atrasado além de janela estrita (lateWindowSeconds = 60) rejeitado explicitamente
  const tooLateRes = await hub.ingestionService.ingestRawExternalInputs(
    'sandbox-fixture',
    hub.runtime.matchId,
    [
      {
        providerId: 'sandbox-fixture',
        providerEventId: 'too-late-1',
        matchExternalId: hub.runtime.matchId,
        sequenceHint: 5, // gap intencional (2 -> 5 => gap=2)
        rawType: 'SHOT_SAVED',
        teamExternalId: 'team-lit',
        periodHint: 1,
        elapsedMinutes: 10,
        seconds: 0,
        statusCode: '1H',
      },
    ],
    null,
    60,
  );
  assert.equal(tooLateRes.rejectedCount, 1);
  const diag = hub.ingestionService.getMatchDiagnostics(hub.runtime.matchId);
  assert.equal(diag.counters.eventGapCount, 2);
});

test('Etapa E2: Correção do provedor, cancelamento de evento e estatísticas retroativas', async () => {
  const hub = createSportsDataIntegrationHub();
  await hub.runtime.jumpTo(14); // 2 x 1 no placar antes do cancelamento

  const cancelRes = await hub.ingestionService.runSandboxScenario('canceled_event');
  assert.equal(cancelRes.canceledCount, 1);
  assert.equal(cancelRes.reconciliationTriggered, true);

  const afterCancel = hub.runtime.getSnapshot();
  // raw-012 era o gol do Litoral aos 58:19; após cancelamento o placar volta para 2 x 0
  assert.equal(afterCancel.state.score.home, 2);
  assert.equal(afterCancel.state.score.away, 0);

  const corrRes = await hub.ingestionService.runSandboxScenario('correction_event');
  assert.equal(corrRes.correctedCount, 1);
  const afterCorr = hub.runtime.getSnapshot();
  const correctedGoal = afterCorr.timeline.find((e) => e.sourceEventId === 'raw-005');
  assert.equal(correctedGoal?.athleteId, 'met-10');

  const retroRes = await hub.ingestionService.runSandboxScenario('retroactive_stats');
  assert.equal(retroRes.reconciliationRecord?.reason, 'RETROACTIVE_STATS');
  const feed = hub.ingestionService.getMatchFeed(hub.runtime.matchId);
  assert.equal(feed.retroactiveStats?.isRetroactiveAdjustment, true);
});

test('Etapa E2.1: Corre??o que altera o estado can?nico gera nova vers?o monot?nica de stateVersion', async () => {
  const hub = createSportsDataIntegrationHub();
  await hub.runtime.reset();
  await hub.runtime.jumpTo(14);

  const cancelRes = await hub.ingestionService.runSandboxScenario('canceled_event');
  assert.equal(cancelRes.canceledCount, 1);

  const beforeCorr = hub.runtime.getSnapshot();
  const corrRes = await hub.ingestionService.runSandboxScenario('correction_event');
  assert.equal(corrRes.correctedCount, 1);

  const afterCorr = hub.runtime.getSnapshot();
  const correctedGoal = afterCorr.timeline.find((e) => e.sourceEventId === 'raw-005');
  assert.equal(correctedGoal?.athleteId, 'met-10');

  assert.ok(
    afterCorr.state.stateVersion > beforeCorr.state.stateVersion,
    'stateVersion deveria avancar apos correcao efetiva (v' + beforeCorr.state.stateVersion + ' -> v' + afterCorr.state.stateVersion + ')',
  );
});


test('Etapa D/Segurança: WebhookVerifier valida HMAC-SHA256, fail-closed e bloqueia replay/adulteração', async () => {
  const hub = createSportsDataIntegrationHub();
  const verifier = new WebhookVerifier(300);
  const testSecret = 'infinity-sports-webhook-test-secret-2026';
  const bodyObj = {
    matchExternalId: hub.runtime.matchId,
    events: [
      {
        providerEventId: 'wh-ev-001',
        rawType: 'PASS_SEQUENCE',
        teamExternalId: 'team-met',
        athleteExternalId: 'met-08',
        period: 2,
        minute: 88,
        second: 5,
        x: 72,
        y: 38,
      },
    ],
  };
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-unique-001';
  const validSig = verifier.signPayload(rawPayload, nowSec, nonce, testSecret);

  // Fail-closed sem segredo configurado
  const prevSecret = process.env.SPORTS_WEBHOOK_SECRET;
  delete process.env.SPORTS_WEBHOOK_SECRET;
  try {
    const noSecret = await hub.ingestionService.processWebhook({
      providerId: 'sandbox-fixture',
      rawPayload,
      parsedBody: bodyObj,
      signatureHeader: validSig,
      timestampHeader: String(nowSec),
      nonceHeader: nonce,
    });
    assert.equal(noSecret.verified, false);
    assert.equal(noSecret.statusCode, 503);
  } finally {
    if (prevSecret !== undefined) process.env.SPORTS_WEBHOOK_SECRET = prevSecret;
  }

  // Assinatura adulterada -> 401
  const badSig = await hub.ingestionService.processWebhook({
    providerId: 'sandbox-fixture',
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: 'sha256=deadbeef',
    timestampHeader: String(nowSec),
    nonceHeader: 'nonce-bad',
    explicitSecret: testSecret,
  });
  assert.equal(badSig.verified, false);
  assert.equal(badSig.statusCode, 401);

  // Assinatura válida -> 202 + ingestão
  const okRes = await hub.ingestionService.processWebhook({
    providerId: 'sandbox-fixture',
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: validSig,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: testSecret,
  });
  assert.equal(okRes.verified, true);
  assert.equal(okRes.statusCode, 202);
  assert.equal(okRes.ingestion?.acceptedCount, 1);

  // Replay do mesmo nonce -> 409
  const replayRes = await hub.ingestionService.processWebhook({
    providerId: 'sandbox-fixture',
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: validSig,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: testSecret,
  });
  assert.equal(replayRes.verified, false);
  assert.equal(replayRes.statusCode, 409);
});

test('Etapa E3: FeedHealthMonitor detecta staleness (CONNECTED_STALE) e contabiliza reconnects', () => {
  const hub = createSportsDataIntegrationHub();
  hub.healthMonitor.recordProviderSuccess('sandbox-fixture', hub.runtime.matchId);
  const fresh = hub.healthMonitor.getProviderHealth('sandbox-fixture', Date.now());
  assert.equal(fresh.connectionStatus, 'CONNECTED');
  assert.equal(fresh.isStale, false);

  const stale = hub.healthMonitor.getProviderHealth(
    'sandbox-fixture',
    Date.now() + 120_000,
  );
  assert.equal(stale.connectionStatus, 'CONNECTED_STALE');
  assert.equal(stale.isStale, true);

  hub.healthMonitor.markReconnecting('sandbox-fixture');
  hub.healthMonitor.recordProviderSuccess('sandbox-fixture', hub.runtime.matchId);
  const counters = hub.healthMonitor.getCounters(hub.runtime.matchId);
  assert.equal(counters.reconnectCount, 1);
});

test('Etapa F: Linhagem contextual, proteção contra ausência de X/Y no FACTCHECK e isolamento entre partidas', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const runtimeA = new SportsIntelligenceRuntime(
    HISTORICAL_TEST_MATCH_METADATA,
    HISTORICAL_TEST_RAW_FEED.slice(0, 4),
    coordinator,
  );
  const runtimeB = new SportsIntelligenceRuntime(
    { ...HISTORICAL_TEST_MATCH_METADATA, matchId: 'hist-fut-2026-002' },
    HISTORICAL_TEST_RAW_FEED.slice(0, 2),
    coordinator,
  );

  const hubA = createSportsDataIntegrationHub(runtimeA);
  const hubB = createSportsDataIntegrationHub(runtimeB);

  const noXy = await hubA.ingestionService.runSandboxScenario('no_coordinates_event');
  assert.equal(noXy.acceptedCount, 1);

  const snapA = hubA.runtime.getSnapshot();
  const snapB = hubB.runtime.getSnapshot();

  assert.notEqual(snapA.state.stateVersion, snapB.state.stateVersion);
  assert.equal(snapA.sourceLineage?.providerId, 'sandbox-fixture');
  assert.equal(snapA.broadcastPacket.sourceLineage?.providerId, 'sandbox-fixture');
  assert.ok(snapA.orchestration?.turns.every((t) => t.factCheck.verified));
});
