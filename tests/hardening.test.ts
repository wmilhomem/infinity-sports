import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialMatchState } from '../server/core/canonical/models.js';
import { HISTORICAL_TEST_MATCH_METADATA } from '../server/core/feeds/historicalTestFeed.js';
import { SportsIntelligenceEngine } from '../server/core/intelligence/intelligenceEngine.js';
import { StructuredLogger } from '../server/core/observability/structuredLogger.js';
import {
  PerMatchLockCoordinator,
  SportsIntelligenceRuntime,
} from '../server/core/sportsIntelligenceRuntime.js';
import {
  buildTtsRequestPayload,
  GEMINI_TTS_MODEL,
  prioritizeTtsQueue,
  TTSService,
  validateBase64Wav,
} from '../server/core/tts/ttsService.js';
import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  OrchestrationBundle,
  RawFeedEvent,
  TTSCue,
} from '../src/types/intelligence.js';

const META = HISTORICAL_TEST_MATCH_METADATA;

function makeValidWavBase64(pcmBytes = 64): string {
  const buf = Buffer.alloc(44 + pcmBytes);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + pcmBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(24000, 24); // 24kHz
  buf.writeUInt32LE(48000, 28); // byteRate
  buf.writeUInt16LE(2, 32); // blockAlign
  buf.writeUInt16LE(16, 34); // 16-bit
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(pcmBytes, 40);
  return buf.toString('base64');
}

function makeAltMatchMetadata(matchId: string): CanonicalMatchMetadata {
  return {
    ...META,
    matchId,
    homeTeam: {
      ...META.homeTeam,
      id: `${matchId}-home`,
      name: 'Clube Aurora',
      shortCode: 'AUR',
      athletes: META.homeTeam.athletes.map((a) => ({
        ...a,
        teamId: `${matchId}-home`,
      })),
    },
    awayTeam: {
      ...META.awayTeam,
      id: `${matchId}-away`,
      name: 'União Central',
      shortCode: 'UNC',
      athletes: META.awayTeam.athletes.map((a) => ({
        ...a,
        teamId: `${matchId}-away`,
      })),
    },
  };
}

function makeAltFeed(meta: CanonicalMatchMetadata): RawFeedEvent[] {
  return [
    {
      sourceEventId: 'alt-001',
      period: 1,
      minute: 0,
      second: 0,
      teamId: meta.homeTeam.id,
      rawType: 'KICKOFF',
      x: 50,
      y: 50,
      note: 'Início partida paralela.',
    },
    {
      sourceEventId: 'alt-002',
      period: 1,
      minute: 4,
      second: 12,
      teamId: meta.homeTeam.id,
      rawType: 'PASS_SEQUENCE',
      x: 62,
      y: 44,
      note: 'Troca de passes no meio.',
    },
    {
      sourceEventId: 'alt-003',
      period: 1,
      minute: 9,
      second: 30,
      teamId: meta.awayTeam.id,
      rawType: 'RECOVERY',
      x: 38,
      y: 55,
      note: 'Retomada visitante.',
    },
  ];
}

// --- 1. TESTES UNITÁRIOS DE TTS (REQUISIÇÃO, WAV, ERROS, TIMEOUT, CREDENCIAL) ---

test('TTS Unit: construção do payload para gemini-3.8-flash-lite-tts', () => {
  const payload = buildTtsRequestPayload('Gol confirmado aos 19 minutos!', 'PLAY');
  assert.equal(payload.model, GEMINI_TTS_MODEL);
  assert.ok(Array.isArray(payload.contents));
  const firstContent = payload.contents[0] as {
    role: string;
    parts: Array<{ text: string; speechMetadata?: { style?: string } }>;
  };
  assert.equal(firstContent.role, 'user');
  assert.equal(firstContent.parts[0].text, 'Gol confirmado aos 19 minutos!');
  assert.ok(firstContent.parts[0].speechMetadata?.style?.includes('announcer'));
  assert.deepEqual(payload.config?.responseModalities, ['AUDIO']);
  const speechConfig = payload.config?.speechConfig as
    | { voiceConfig?: { prebuiltVoiceConfig?: { voiceName?: string } } }
    | undefined;
  assert.equal(speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName, 'Fenrir');
});

test('TTS Unit: validação de áudio WAV Base64 válido e rejeição de payloads corrompidos', () => {
  const validB64 = makeValidWavBase64(128);
  const parsed = validateBase64Wav(validB64);
  assert.equal(parsed.byteLength, 44 + 128);
  assert.equal(parsed.sampleRate, 24000);
  assert.equal(parsed.channels, 1);
  assert.equal(parsed.bitsPerSample, 16);

  assert.throws(() => validateBase64Wav('***invalid-base64***'), /Base64/);
  assert.throws(() => validateBase64Wav(Buffer.from('RIFF').toString('base64')), /<= 44/);
  const notWav = Buffer.alloc(64);
  notWav.write('NOTW', 0, 'ascii');
  assert.throws(() => validateBase64Wav(notWav.toString('base64')), /Cabeçalho WAV inválido/);
});

test('TTS Unit (simulado): sucesso com WAV válido, erro HTTP, resposta vazia, timeout e credencial ausente', async () => {
  const tts = new TTSService();
  const prevKey = process.env.GEMINI_API_KEY;

  // 1) Credencial ausente
  delete process.env.GEMINI_API_KEY;
  await assert.rejects(() => tts.synthesizeGeminiWav('Teste', 'PLAY'), /GEMINI_API_KEY/);

  process.env.GEMINI_API_KEY = 'test-fake-local-key';
  try {
    // 2) Sucesso simulado com WAV válido
    const okResult = await tts.synthesizeGeminiWav('Teste válido de narração.', 'METRIC', {
      clientFactory: () => ({
        models: {
          generateContent: async () =>
            ({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        inlineData: {
                          mimeType: 'audio/wav',
                          data: makeValidWavBase64(96),
                        },
                      },
                    ],
                  },
                },
              ],
            }) as never,
        },
      }),
    });
    assert.equal(okResult.mimeType, 'audio/wav');
    assert.equal(okResult.voiceName, 'Kore');
    assert.equal(okResult.byteLength, 140);
    assert.equal(okResult.sampleRate, 24000);

    // 3) Resposta vazia nunca é tratada como sucesso
    await assert.rejects(
      () =>
        tts.synthesizeGeminiWav('Teste vazio', 'PLAY', {
          clientFactory: () => ({
            models: {
              generateContent: async () => ({ candidates: [] }) as never,
            },
          }),
        }),
      /não retornou dados de áudio/,
    );

    // 4) Erro HTTP externo propagado explicitamente
    await assert.rejects(
      () =>
        tts.synthesizeGeminiWav('Teste erro HTTP', 'TACTIC', {
          clientFactory: () => ({
            models: {
              generateContent: async () => {
                throw new Error('503 UNAVAILABLE');
              },
            },
          }),
        }),
      /503 UNAVAILABLE/,
    );

    // 5) Timeout controlado via AbortSignal
    await assert.rejects(
      () =>
        tts.synthesizeGeminiWav('Teste timeout', 'PLAY', {
          timeoutMs: 25,
          clientFactory: () => ({
            models: {
              generateContent: (params) =>
                new Promise((_resolve, reject) => {
                  const keepAlive = setTimeout(() => {}, 1000);
                  const sig = params.config?.abortSignal;
                  if (sig) {
                    sig.addEventListener('abort', () => {
                      clearTimeout(keepAlive);
                      const err = new Error('The operation was aborted due to timeout');
                      err.name = 'TimeoutError';
                      reject(err);
                    });
                  }
                }),
            },
          }),
        }),
      /aborted|timeout/i,
    );
  } finally {
    if (prevKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = prevKey;
    }
  }
});

// --- 2. TESTES DE FILA DE VOZ ---

test('Fila de Voz: prioriza eventos críticos, filtra FACTCHECK reprovado e preserva ordem estável', () => {
  const tts = new TTSService();
  const bundle: OrchestrationBundle = {
    stateVersion: 5,
    coordinator: 'ORION',
    turnOrder: ['PLAY', 'TACTIC', 'METRIC'],
    turns: [
      {
        id: 't1',
        agent: 'PLAY',
        agentLabel: 'PLAY · Narrador',
        clockDisplay: '19:08',
        text: 'Gol confirmado!',
        groundedFacts: ['Placar 1-0'],
        factCheck: { verified: true, checkedAgainstVersion: 5, notes: 'OK' },
      },
      {
        id: 't2',
        agent: 'TACTIC',
        agentLabel: 'TACTIC · Analista',
        clockDisplay: '19:08',
        text: 'Fala inventada fora do placar 8 x 0',
        groundedFacts: [],
        factCheck: { verified: false, checkedAgainstVersion: 5, notes: 'Reprovada' },
      },
      {
        id: 't3',
        agent: 'METRIC',
        agentLabel: 'METRIC · Estatístico',
        clockDisplay: '19:08',
        text: 'xG acumulado 0.60.',
        groundedFacts: ['xG 0.60'],
        factCheck: { verified: true, checkedAgainstVersion: 5, notes: 'OK' },
      },
    ],
    factCheckSummary: { passed: false, verifiedCount: 2, flaggedCount: 1 },
    generationMode: 'deterministic',
  };

  const queue = tts.buildTtsQueue(bundle, 'ALTA');
  assert.equal(queue.length, 2);
  assert.equal(queue[0].agent, 'PLAY');
  assert.equal(queue[0].priority, 'ALTA');
  assert.equal(queue[1].agent, 'METRIC');

  const mixed: TTSCue[] = [
    { id: 'r1', agent: 'METRIC', speaker: 'M', voiceProfile: 'Kore', rate: 1, text: 'Rotina', priority: 'ROTINA' },
    { id: 'm1', agent: 'TACTIC', speaker: 'T', voiceProfile: 'Charon', rate: 1, text: 'Media', priority: 'MEDIA' },
    { id: 'a1', agent: 'PLAY', speaker: 'P', voiceProfile: 'Fenrir', rate: 1, text: 'Gol crítico!', priority: 'ALTA' },
  ];
  const prioritized = prioritizeTtsQueue(mixed);
  assert.deepEqual(
    prioritized.map((c) => c.id),
    ['a1', 'm1', 'r1'],
  );
});

// --- 3. TESTE P3 — INTERPRETAÇÃO DO ÍNDICE DE PRESSÃO ---

test('Intelligence Engine (P3): avalia superioridade da equipe, do adversário, equilíbrio e dados inválidos', () => {
  const intel = new SportsIntelligenceEngine(META);
  const basePrev = createInitialMatchState(META);

  const awayEvent: CanonicalEvent = {
    sequence: 7,
    sourceEventId: 'p3-away',
    period: 1,
    minute: 31,
    second: 54,
    totalSeconds: 1914,
    clockDisplay: '31:54',
    teamId: META.awayTeam.id,
    teamName: META.awayTeam.name,
    type: 'YELLOW_CARD',
    x: 42,
    y: 18,
    zone: 'Meio',
    corridor: 'Esquerda',
    xg: 0,
    hasCoordinates: true,
    note: 'Falta tática.',
    isValidated: true,
  };

  // Caso 1: Adversário (Atlético Metropolitano) lidera pressão (70 vs 47 -> diff -23)
  const oppLeadsState = {
    ...basePrev,
    stateVersion: 7,
    stats: {
      home: { ...basePrev.stats.home, pressureIndex: 70 },
      away: { ...basePrev.stats.away, pressureIndex: 47 },
    },
  };
  const briefOppLeads = intel.analyzeTransition(basePrev, awayEvent, oppLeadsState);
  assert.ok(
    briefOppLeads.statisticalDelta.includes('Atlético Metropolitano lidera o índice de pressão (70 vs 47)'),
    briefOppLeads.statisticalDelta,
  );

  // Caso 2: Equipe do evento (Esporte Clube Litoral) lidera pressão (75 vs 60 -> diff +15)
  const teamLeadsState = {
    ...basePrev,
    stateVersion: 8,
    stats: {
      home: { ...basePrev.stats.home, pressureIndex: 60 },
      away: { ...basePrev.stats.away, pressureIndex: 75 },
    },
  };
  const briefTeamLeads = intel.analyzeTransition(basePrev, awayEvent, teamLeadsState);
  assert.ok(
    briefTeamLeads.statisticalDelta.includes('Esporte Clube Litoral lidera o índice de pressão (75 vs 60)'),
    briefTeamLeads.statisticalDelta,
  );

  // Caso 3: Diferença absoluta < 8 -> equilíbrio relativo
  const balancedState = {
    ...basePrev,
    stateVersion: 9,
    stats: {
      home: { ...basePrev.stats.home, pressureIndex: 64 },
      away: { ...basePrev.stats.away, pressureIndex: 69 },
    },
  };
  const briefBalanced = intel.analyzeTransition(basePrev, awayEvent, balancedState);
  assert.ok(
    briefBalanced.statisticalDelta.includes('Equilíbrio relativo de pressão (64 vs 69)'),
    briefBalanced.statisticalDelta,
  );

  // Caso 4: Indicador inválido/NaN -> não inventa interpretação
  const invalidState = {
    ...basePrev,
    stateVersion: 10,
    stats: {
      home: { ...basePrev.stats.home, pressureIndex: Number.NaN },
      away: { ...basePrev.stats.away, pressureIndex: 60 },
    },
  };
  const briefInvalid = intel.analyzeTransition(basePrev, awayEvent, invalidState);
  assert.ok(!briefInvalid.statisticalDelta.includes('pressão'));
});

// --- 4. TESTES DE CONCORRÊNCIA E SERIALIZAÇÃO POR PARTIDA (8 CENÁRIOS) ---

test('Concorrência: 10 steps simultâneos na mesma partida mantêm ordem exata e stateVersion sequencial', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const runtime = new SportsIntelligenceRuntime(undefined, undefined, coordinator);

  const snapshots = await Promise.all(
    Array.from({ length: 10 }, () => runtime.stepNext(1)),
  );

  const cursors = snapshots.map((s) => s.cursor);
  const versions = snapshots.map((s) => s.state.stateVersion);
  assert.deepEqual(cursors, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(versions, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(runtime.isLocked(), false);
});

test('Concorrência: inject simultâneo com step e duplicata concorrente preservam integridade', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const runtime = new SportsIntelligenceRuntime(undefined, undefined, coordinator);

  // Avança até o fim dos 16 eventos primeiro
  await runtime.jumpTo(16);

  const dupPayload: RawFeedEvent = {
    sourceEventId: 'conc-inj-001',
    period: 2,
    minute: 91,
    second: 10,
    teamId: META.homeTeam.id,
    athleteId: META.homeTeam.athletes[4].id,
    rawType: 'SHOT_SAVED',
    x: 88,
    y: 48,
    xg: 0.25,
    note: 'Finalização concorrente nos acréscimos.',
  };

  // Dispara injeção duplicada concorrente + step simultâneo
  const [injA, injB, stepAfter] = await Promise.all([
    runtime.injectRawEvent(dupPayload),
    runtime.injectRawEvent(dupPayload),
    runtime.stepNext(1),
  ]);

  assert.equal(injA.validation.status, 'ACCEPTED');
  assert.equal(injB.validation.status, 'REJECTED_DUPLICATE');
  assert.equal(stepAfter.totalValidEvents, 17);
  assert.equal(stepAfter.state.stateVersion, 17);
  assert.equal(stepAfter.cursor, 17);
});

test('Concorrência: reset concorrente com step/inject não corrompe estado', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const runtime = new SportsIntelligenceRuntime(undefined, undefined, coordinator);

  await runtime.jumpTo(10);

  const [stepRes, resetRes, postResetStep] = await Promise.all([
    runtime.stepNext(1),
    runtime.reset(),
    runtime.stepNext(1),
  ]);

  assert.equal(stepRes.cursor, 11);
  assert.equal(resetRes.cursor, 1);
  assert.equal(resetRes.state.stateVersion, 1);
  assert.equal(postResetStep.cursor, 2);
  assert.equal(postResetStep.state.stateVersion, 2);
});

test('Concorrência: duas partidas independentes executam em paralelo sem bloqueio cruzado', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const metaA = makeAltMatchMetadata('match-parallel-a');
  const metaB = makeAltMatchMetadata('match-parallel-b');
  const runtimeA = new SportsIntelligenceRuntime(metaA, makeAltFeed(metaA), coordinator);
  const runtimeB = new SportsIntelligenceRuntime(metaB, makeAltFeed(metaB), coordinator);

  const order: string[] = [];

  // Partida A segura seu lock por 100ms
  const slowA = runtimeA.runExclusive(async () => {
    order.push('A-start');
    await new Promise((r) => setTimeout(r, 100));
    order.push('A-end');
    return 'A-done';
  });

  // Partida B deve completar antes de A terminar
  const fastB = runtimeB.stepNext(1).then((snap) => {
    order.push('B-done');
    return snap;
  });

  const [resA, resB] = await Promise.all([slowA, fastB]);
  assert.equal(resA, 'A-done');
  assert.equal(resB.cursor, 2);
  assert.ok(order.indexOf('B-done') < order.indexOf('A-end'), `Ordem observada: ${order.join(',')}`);
});

test('Concorrência: falha em operação protegida libera o lock e não trava a partida', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const runtime = new SportsIntelligenceRuntime(undefined, undefined, coordinator);

  await assert.rejects(
    () =>
      runtime.runExclusive(async () => {
        await new Promise((r) => setTimeout(r, 10));
        throw new Error('FALHA_SIMULADA_LOCK');
      }),
    /FALHA_SIMULADA_LOCK/,
  );

  // Lock deve estar imediatamente liberado para operações seguintes
  assert.equal(runtime.isLocked(), false);
  const nextSnap = await runtime.stepNext(2);
  assert.equal(nextSnap.cursor, 3);
  assert.equal(nextSnap.state.stateVersion, 3);
  assert.equal(runtime.isLocked(), false);
});

// --- 5. OBSERVABILIDADE ESTRUTURADA ---

test('Observabilidade: rastreia evento ponta a ponta sem expor segredos', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const runtime = new SportsIntelligenceRuntime(undefined, undefined, coordinator);
  await runtime.stepNext(1);

  const logs = runtime.getObservabilityLogs(30);
  const ops = new Set(logs.map((l) => l.operation));
  assert.ok(ops.has('EVENT_INGEST'));
  assert.ok(ops.has('STATE_TRANSITION'));
  assert.ok(ops.has('INTELLIGENCE_ANALYZE'));
  assert.ok(ops.has('AGENT_ORCHESTRATE'));
  assert.ok(ops.has('FACTCHECK_VERIFY'));
  assert.ok(ops.has('TTS_QUEUE_BUILD'));
  assert.ok(ops.has('BROADCAST_SYNC'));
  assert.ok(ops.has('RUNTIME_STEP'));

  for (const entry of logs) {
    assert.equal(entry.matchId, runtime.matchId);
    assert.ok(typeof entry.timestamp === 'string' && entry.timestamp.length > 0);
    assert.ok(typeof entry.processingDuration === 'number' && entry.processingDuration >= 0);
    assert.ok(entry.result === 'OK' || entry.result === 'REJECTED' || entry.result === 'ERROR');
  }

  const logger = new StructuredLogger(10);
  const redacted = logger.record({
    matchId: 'm-sec',
    operation: 'TTS_SYNTHESIZE',
    processingDuration: 12.3,
    result: 'ERROR',
    errorCode: 'UNAUTHORIZED',
    detail: 'Falha com token Bearer abcdef12345 e chave AIzaSyDummySecretValue123456',
  });
  assert.ok(!redacted.detail?.includes('abcdef12345'));
  assert.ok(!redacted.detail?.includes('AIzaSyDummySecretValue'));
  assert.ok(redacted.detail?.includes('[REDACTED'));
});

test('Fila de Voz: omite falas sustentadas por evidencia obsoleta apos reconciliacao', () => {
  const tts = new TTSService();
  const bundle: OrchestrationBundle = {
    stateVersion: 9,
    coordinator: 'ORION',
    turnOrder: ['PLAY', 'TACTIC', 'METRIC'],
    turns: [
      {
        id: 't-stale',
        agent: 'PLAY',
        agentLabel: 'PLAY - Narrador',
        clockDisplay: '58:19',
        text: 'Gol confirmado!',
        groundedFacts: ['Placar 2-1'],
        contextOrigin: 'seq-002',
        evidence: {
          evidenceId: 'ev-stale',
          matchId: 'hist-fut-2026-001',
          stateVersion: 8,
          sourceEventIds: ['raw-012'],
          sourceSequences: [12],
          metricsUsed: {},
          classificationRule: 'X',
          confidence: 'ALTA',
          confidenceScore: 0.9,
          confidenceBasis: 'Y',
          factCheckStatus: 'VERIFIED',
          isStale: true,
        },
        factCheck: { verified: true, checkedAgainstVersion: 8, notes: 'OK' },
      },
      {
        id: 't-fresh',
        agent: 'TACTIC',
        agentLabel: 'TACTIC - Analista',
        clockDisplay: '58:20',
        text: 'Pressao alta registrada.',
        groundedFacts: [],
        contextOrigin: 'seq-003',
        evidence: {
          evidenceId: 'ev-fresh',
          matchId: 'hist-fut-2026-001',
          stateVersion: 9,
          sourceEventIds: ['raw-013'],
          sourceSequences: [13],
          metricsUsed: {},
          classificationRule: 'X',
          confidence: 'ALTA',
          confidenceScore: 0.9,
          confidenceBasis: 'Y',
          factCheckStatus: 'VERIFIED',
        },
        factCheck: { verified: true, checkedAgainstVersion: 9, notes: 'OK' },
      },
    ],
    factCheckSummary: { passed: true, verifiedCount: 2, flaggedCount: 0 },
    generationMode: 'deterministic',
  };

  const queue = tts.buildTtsQueue(bundle, 'ALTA');
  assert.equal(queue.length, 1);
  assert.equal(queue[0].id, 'tts-t-fresh');
});

test('Invalidacao de falas: evidencia obsoleta invalida falas pendentes e preserva transmitidas', () => {
  const runtime = new SportsIntelligenceRuntime();
  const f1 = runtime.enqueuePendingFailure({
    turnId: 't-stale',
    agent: 'PLAY',
    evidenceIds: ['ev-stale'],
    stateVersion: 8,
    status: 'QUEUED',
  });
  const f2 = runtime.enqueuePendingFailure({
    turnId: 't-fresh',
    agent: 'TACTIC',
    evidenceIds: ['ev-fresh'],
    stateVersion: 9,
    status: 'QUEUED',
  });

  const cancelled = runtime.invalidatePendingFailuresForEvidence(['ev-stale'], 9);
  assert.equal(cancelled.length, 1);
  assert.equal(cancelled[0].failureId, f1.failureId);

  const pending = runtime.getPendingFailures();
  assert.equal(pending.length, 1);
  assert.equal(pending[0].failureId, f2.failureId);

  const f3 = runtime.enqueuePendingFailure({
    turnId: 't-old',
    agent: 'METRIC',
    evidenceIds: ['ev-old'],
    stateVersion: 7,
    status: 'TRANSMITTED',
  });
  const cancelled2 = runtime.invalidatePendingFailuresForEvidence(['ev-old'], 9);
  assert.equal(cancelled2.length, 0);
  assert.equal(runtime.getTransmittedFailures().length, 1);
});
