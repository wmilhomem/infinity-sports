import assert from 'node:assert/strict';
import test from 'node:test';
import { MultiAgentOrchestrator } from '../server/core/agents/orchestrator.js';
import { BroadcastSyncEngine } from '../server/core/broadcast/broadcastSyncEngine.js';
import { createInitialMatchState } from '../server/core/canonical/models.js';
import { ContextualIntelligenceCoordinator } from '../server/core/contextual/contextualIntelligenceCoordinator.js';
import { EventEngine } from '../server/core/events/eventEngine.js';
import {
  HISTORICAL_TEST_MATCH_METADATA,
  HISTORICAL_TEST_RAW_FEED,
} from '../server/core/feeds/historicalTestFeed.js';
import { SportsIntelligenceEngine } from '../server/core/intelligence/intelligenceEngine.js';
import {
  PerMatchLockCoordinator,
  SportsIntelligenceRuntime,
} from '../server/core/sportsIntelligenceRuntime.js';
import { MatchStateEngine } from '../server/core/state/matchStateEngine.js';
import { TTSService } from '../server/core/tts/ttsService.js';
import type {
  CanonicalMatchMetadata,
  ContextualIntelligenceSnapshot,
  RawFeedEvent,
} from '../src/types/intelligence.js';

const META = HISTORICAL_TEST_MATCH_METADATA;

function runPipeline(
  rawEvents: RawFeedEvent[],
  metadata: CanonicalMatchMetadata = META,
) {
  const eventEngine = new EventEngine(metadata);
  const stateEngine = new MatchStateEngine(metadata);
  const contextual = new ContextualIntelligenceCoordinator(metadata);
  const intel = new SportsIntelligenceEngine(metadata);
  const orchestrator = new MultiAgentOrchestrator(metadata);
  const tts = new TTSService();
  const broadcast = new BroadcastSyncEngine(metadata);

  const { accepted } = eventEngine.ingestBatch(rawEvents);
  let prevState = createInitialMatchState(metadata);
  let state = prevState;
  let lastCtx: ContextualIntelligenceSnapshot = contextual.getSnapshot();

  for (const ev of accepted) {
    prevState = state;
    state = stateEngine.applyEvent(prevState, ev);
    lastCtx = contextual.processEvent(ev, state).snapshot;
  }

  const lastEvent = accepted[accepted.length - 1];
  const brief = lastEvent
    ? intel.analyzeTransition(prevState, lastEvent, state, lastCtx)
    : null;
  const bundle =
    lastEvent && brief
      ? orchestrator.orchestrateDeterministic(lastEvent, state, brief, lastCtx)
      : null;
  const queue = bundle ? tts.buildTtsQueue(bundle, brief?.priorityLevel) : [];
  const frame = broadcast.composeFrame(state, bundle, queue);

  return {
    accepted,
    prevState,
    state,
    lastEvent,
    contextual: lastCtx,
    brief,
    bundle,
    queue,
    frame,
    orchestrator,
  };
}

// Teste 1 — Sequência ofensiva completa
test('Teste 1 — Sequência ofensiva completa: recuperação -> passes -> progressão -> terço final -> finalização', () => {
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't1-1',
      period: 1,
      minute: 10,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[2].id, // Bruno Almeida
      rawType: 'RECOVERY',
      x: 28,
      y: 78,
      note: 'Recuperação na lateral direita defensiva.',
    },
    {
      sourceEventId: 't1-2',
      period: 1,
      minute: 10,
      second: 14,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[3].id, // Gabriel Souza
      rawType: 'PASS_SEQUENCE',
      x: 56,
      y: 76,
      note: 'Troca rápida de passes avançando pelo corredor direito.',
    },
    {
      sourceEventId: 't1-3',
      period: 1,
      minute: 10,
      second: 28,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[4].id, // Mateus Ribeiro
      rawType: 'PASS_SEQUENCE',
      x: 76,
      y: 74,
      note: 'Entrada no terço ofensivo direito.',
    },
    {
      sourceEventId: 't1-4',
      period: 1,
      minute: 10,
      second: 38,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[5].id, // Pedro Henrique
      rawType: 'SHOT_SAVED',
      x: 89,
      y: 55,
      xg: 0.24,
      note: 'Finalização dentro da área defendida pelo goleiro.',
    },
  ];

  const res = runPipeline(feed);
  assert.equal(res.contextual.sequences.length, 1);
  const seq = res.contextual.sequences[0];
  assert.equal(seq.teamId, META.homeTeam.id);
  assert.deepEqual(seq.eventIds, ['t1-1', 't1-2', 't1-3', 't1-4']);
  assert.equal(seq.result, 'FINALIZACAO_DEFENDIDA');
  assert.equal(seq.isComplete, true);
  assert.ok(seq.stats.territorialGain !== null && seq.stats.territorialGain > 50);
  assert.equal(seq.endZone, 'Terço Final');
  assert.ok(seq.corridorsUsed.includes('Direita'));
  assert.ok(
    seq.sequenceType === 'CONTRA_ATAQUE_CONCLUIDO' ||
      seq.sequenceType === 'ATAQUE_ORGANIZADO',
  );
  assert.ok(
    res.contextual.patterns.some(
      (p) => p.patternType === 'ATAQUE_COM_FINALIZACAO' && p.classificationStatus === 'CONFIRMED',
    ),
  );
});

// Teste 2 — Posse sem progressão
test('Teste 2 — Posse sem progressão: passes laterais e recuos não inventam contra-ataque', () => {
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't2-1',
      period: 1,
      minute: 14,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[1].id,
      rawType: 'PASS_SEQUENCE',
      x: 42,
      y: 25,
      note: 'Circulação defensiva na esquerda.',
    },
    {
      sourceEventId: 't2-2',
      period: 1,
      minute: 14,
      second: 18,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[2].id,
      rawType: 'PASS_SEQUENCE',
      x: 40,
      y: 72,
      note: 'Inversão lateral para o lado direito sem avanço.',
    },
    {
      sourceEventId: 't2-3',
      period: 1,
      minute: 14,
      second: 32,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[1].id,
      rawType: 'PASS_SEQUENCE',
      x: 30,
      y: 48,
      note: 'Recuo ao zagueiro central.',
    },
  ];

  const res = runPipeline(feed);
  const pos = res.contextual.activePossession!;
  assert.ok(pos);
  assert.equal(pos.hasTerritorialProgression, false);
  assert.equal(pos.isLateralCirculationOnly, true);
  assert.equal(res.contextual.activeSequence?.sequenceType, 'CIRCULACAO_SEM_PROGRESSAO');
  assert.equal(res.contextual.territorial.progressionType, 'RECUO_TERRITORIAL');
  assert.ok(
    !res.contextual.patterns.some(
      (p) =>
        p.patternType === 'CONTRA_ATAQUE_POTENCIAL' ||
        p.patternType === 'CONTRA_ATAQUE_CONCLUIDO' ||
        p.patternType === 'PROGRESSAO_DIRETA',
    ),
  );
  assert.ok(
    res.contextual.patterns.some(
      (p) => p.patternType === 'CIRCULACAO_DE_BOLA' && p.classificationStatus === 'CONFIRMED',
    ),
  );
});

// Teste 3 — Transição ofensiva
test('Teste 3 — Transição ofensiva: recuperação + avanço rápido entrega contexto aos agentes', () => {
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't3-1',
      period: 1,
      minute: 22,
      second: 10,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[3].id,
      rawType: 'RECOVERY',
      x: 35,
      y: 50,
      note: 'Desarme no campo defensivo.',
    },
    {
      sourceEventId: 't3-2',
      period: 1,
      minute: 22,
      second: 22,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[4].id,
      rawType: 'PASS_SEQUENCE',
      x: 72,
      y: 78,
      note: 'Ligação vertical rápida pelo corredor direito.',
    },
  ];

  const res = runPipeline(feed);
  const seq = res.contextual.activeSequence!;
  assert.equal(seq.sequenceType, 'TRANSICAO_OFENSIVA');
  assert.deepEqual(seq.eventIds, ['t3-1', 't3-2']);
  assert.ok(
    res.contextual.patterns.some(
      (p) =>
        (p.patternType === 'TRANSICAO_OFENSIVA' ||
          p.patternType === 'CONTRA_ATAQUE_POTENCIAL') &&
        p.classificationStatus === 'CONFIRMED',
    ),
  );
  assert.ok(res.brief?.sequenceId === seq.sequenceId);
  assert.ok(res.bundle?.turns.every((t) => t.contextOrigin?.includes(seq.sequenceId)));
  assert.ok(res.bundle?.factCheckSummary.passed);
});

// Teste 4 — Transição interrompida
test('Teste 4 — Transição interrompida: recuperação + progressão + perda antes de finalizar', () => {
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't4-1',
      period: 1,
      minute: 30,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[2].id,
      rawType: 'RECOVERY',
      x: 30,
      y: 50,
      note: 'Recuperação limpa.',
    },
    {
      sourceEventId: 't4-2',
      period: 1,
      minute: 30,
      second: 15,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[4].id,
      rawType: 'PASS_SEQUENCE',
      x: 68,
      y: 48,
      note: 'Avanço rápido até a entrada do terço final.',
    },
    {
      sourceEventId: 't4-3',
      period: 1,
      minute: 30,
      second: 24,
      teamId: META.awayTeam.id,
      athleteId: META.awayTeam.athletes[1].id,
      rawType: 'RECOVERY',
      x: 29,
      y: 52,
      note: 'Zagueiro visitante intercepta antes da conclusão.',
    },
  ];

  const res = runPipeline(feed);
  const closedSeq = res.contextual.sequences.find((s) => s.sequenceId === 'seq-001')!;
  assert.ok(closedSeq);
  assert.equal(closedSeq.isComplete, true);
  assert.equal(closedSeq.result, 'TRANSICAO_INTERROMPIDA');
  assert.equal(closedSeq.stats.shots, 0);
  assert.ok(
    res.contextual.patterns.some(
      (p) =>
        p.patternType === 'TRANSICAO_INTERROMPIDA' && p.classificationStatus === 'CONFIRMED',
    ),
  );
  assert.ok(
    !res.contextual.patterns.some((p) => p.patternType === 'ATAQUE_COM_FINALIZACAO'),
  );
});

// Teste 5 — Pressão e recuperação
test('Teste 5 — Pressão e recuperação: distingue recuperação recuada de pressão alta e recusa inferência sem coords', () => {
  // 5a: Recuperação no campo defensivo NÃO gera PRESSAO_ALTA
  const lowRecoveryRes = runPipeline([
    {
      sourceEventId: 't5-low',
      period: 1,
      minute: 5,
      second: 10,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[1].id,
      rawType: 'RECOVERY',
      x: 20,
      y: 50,
      note: 'Corte defensivo próximo à própria área.',
    },
  ]);
  assert.ok(
    lowRecoveryRes.contextual.patterns.some(
      (p) =>
        p.patternType === 'RECUPERACAO_CAMPO_DEFENSIVO' &&
        p.classificationStatus === 'CONFIRMED',
    ),
  );
  assert.ok(
    !lowRecoveryRes.contextual.patterns.some((p) => p.patternType === 'PRESSAO_ALTA'),
  );

  // 5b: Recuperação no terço ofensivo gera PRESSAO_ALTA CONFIRMED
  const highRecoveryRes = runPipeline([
    {
      sourceEventId: 't5-high',
      period: 1,
      minute: 18,
      second: 10,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[5].id,
      rawType: 'RECOVERY',
      x: 78,
      y: 45,
      note: 'Pressão no zagueiro e roubada de bola na saída adversária.',
    },
  ]);
  assert.ok(
    highRecoveryRes.contextual.patterns.some(
      (p) => p.patternType === 'PRESSAO_ALTA' && p.classificationStatus === 'CONFIRMED',
    ),
  );

  // 5c: Recuperação sem coordenadas marca PRESSAO_ALTA como INCONCLUSIVE
  const noCoordsRecoveryRes = runPipeline([
    {
      sourceEventId: 't5-nocoord',
      period: 1,
      minute: 25,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[3].id,
      rawType: 'RECOVERY',
      note: 'Recuperação sem dados de posição.',
    },
  ]);
  const inconclusive = noCoordsRecoveryRes.contextual.patterns.find(
    (p) => p.patternType === 'PRESSAO_ALTA',
  );
  assert.ok(inconclusive);
  assert.equal(inconclusive.classificationStatus, 'INCONCLUSIVE');
  assert.equal(inconclusive.confidence, 'INDETERMINADA');
});

// Teste 6 — Jogador recorrente
test('Teste 6 — Jogador recorrente identificado em múltiplas sequências sem atribuir ações de terceiros', () => {
  const starId = META.homeTeam.athletes[4].id; // Mateus Ribeiro
  const otherId = META.homeTeam.athletes[6].id; // Thiago Martins
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't6-1',
      period: 1,
      minute: 8,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: starId,
      rawType: 'PASS_SEQUENCE',
      x: 65,
      y: 40,
      note: 'Passe vertical na construção.',
    },
    {
      sourceEventId: 't6-2',
      period: 1,
      minute: 8,
      second: 15,
      teamId: META.homeTeam.id,
      athleteId: starId,
      rawType: 'SHOT_OFF_TARGET',
      x: 84,
      y: 42,
      xg: 0.11,
      note: 'Chute de fora da área.',
    },
    {
      sourceEventId: 't6-3',
      period: 1,
      minute: 15,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: starId,
      rawType: 'PASS_SEQUENCE',
      x: 72,
      y: 62,
      note: 'Nova participação ofensiva pela meia-direita.',
    },
    {
      sourceEventId: 't6-4',
      period: 1,
      minute: 15,
      second: 10,
      teamId: META.homeTeam.id,
      athleteId: otherId,
      rawType: 'GOAL',
      x: 90,
      y: 50,
      xg: 0.4,
      note: 'Conclusão do companheiro.',
    },
  ];

  const res = runPipeline(feed);
  const recurrent = res.contextual.memory.recurrentPlayers.find(
    (p) => p.athleteId === starId,
  );
  assert.ok(recurrent);
  assert.equal(recurrent.offensiveActions, 3);
  assert.equal(recurrent.sequenceIds.length, 2);

  // Thiago Martins só teve 1 ação registrada, logo não deve aparecer como recorrente nem receber ações extras
  assert.ok(
    !res.contextual.memory.recurrentPlayers.some((p) => p.athleteId === otherId),
  );
});

// Teste 7 — Dados incompletos
test('Teste 7 — Dados incompletos: eventos sem coordenadas ou sem athleteId processados com limitação explícita', () => {
  const noOrientMeta: CanonicalMatchMetadata = {
    ...META,
    attackOrientationKnown: false,
  };
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't7-1',
      period: 1,
      minute: 12,
      second: 0,
      teamId: META.homeTeam.id,
      rawType: 'PASS_SEQUENCE',
      note: 'Evento sem coordenadas e sem identificação de atleta.',
    },
  ];

  const res = runPipeline(feed, noOrientMeta);
  assert.equal(res.accepted[0].hasCoordinates, false);
  assert.equal(res.accepted[0].zone, 'Indeterminada');
  assert.equal(res.accepted[0].corridor, 'Indeterminado');
  assert.equal(res.contextual.territorial.progressionType, 'INDETERMINADO');
  assert.ok(res.contextual.territorial.limitation);
  assert.equal(res.contextual.territorial.sequencePaths[0]?.points.length ?? 0, 0);
  assert.equal(res.contextual.activePossession?.classificationStatus, 'INCONCLUSIVE');
  assert.ok(res.bundle?.factCheckSummary.passed);
});

// Teste 8 — Eventos duplicados
test('Teste 8 — Eventos duplicados: preserva idempotência e impede duplicação de sequências', () => {
  const coordinator = new ContextualIntelligenceCoordinator(META);
  const eventEngine = new EventEngine(META);
  const stateEngine = new MatchStateEngine(META);

  const raw: RawFeedEvent = {
    sourceEventId: 't8-ev',
    period: 1,
    minute: 7,
    second: 20,
    teamId: META.homeTeam.id,
    athleteId: META.homeTeam.athletes[3].id,
    rawType: 'PASS_SEQUENCE',
    x: 60,
    y: 45,
    note: 'Troca de passes.',
  };

  const first = eventEngine.validateAndNormalize(raw);
  const dup = eventEngine.validateAndNormalize(raw);
  assert.ok(first.event);
  assert.equal(dup.event, null);
  assert.equal(dup.log.status, 'REJECTED_DUPLICATE');

  const state = stateEngine.applyEvent(createInitialMatchState(META), first.event);
  coordinator.processEvent(first.event, state);
  // Mesmo se processEvent recebesse o mesmo CanonicalEvent duas vezes, EventSequenceEngine é idempotente
  const secondRun = coordinator.processEvent(first.event, state);
  assert.equal(secondRun.snapshot.sequences.length, 1);
  assert.equal(secondRun.snapshot.sequences[0].eventIds.length, 1);
});

// Teste 9 — Reconstrução histórica
test('Teste 9 — Reconstrução histórica produz sequências, padrões e memória idênticos ao fluxo ordenado', async () => {
  const cleanFeed = HISTORICAL_TEST_RAW_FEED.filter(
    (e) => e.sourceEventId !== 'raw-anomaly-late',
  );
  // Remove a duplicata proposital para garantir que a ordem reversa mantenha a mesma nota no evento raw-005
  const seen = new Set<string>();
  const uniqueCleanFeed = cleanFeed.filter((e) => {
    if (seen.has(e.sourceEventId)) return false;
    seen.add(e.sourceEventId);
    return true;
  });

  // Execução ordenada direta
  const ordered = runPipeline(uniqueCleanFeed);

  // Execução via runtime com histórico embaralhado sendo reconstruído
  const shuffled = [...uniqueCleanFeed].reverse();
  const runtime = new SportsIntelligenceRuntime();
  const reconstructedSnap = await runtime.reconstructFromHistory(shuffled);

  assert.equal(reconstructedSnap.state.stateVersion, ordered.state.stateVersion);
  assert.deepEqual(reconstructedSnap.state.score, ordered.state.score);
  assert.deepEqual(
    reconstructedSnap.contextual?.sequences.map((s) => ({
      id: s.sequenceId,
      type: s.sequenceType,
      result: s.result,
      events: s.eventIds,
    })),
    ordered.contextual.sequences.map((s) => ({
      id: s.sequenceId,
      type: s.sequenceType,
      result: s.result,
      events: s.eventIds,
    })),
  );
  assert.deepEqual(
    reconstructedSnap.contextual?.patterns.map((p) => ({
      type: p.patternType,
      status: p.classificationStatus,
      team: p.teamId,
    })),
    ordered.contextual.patterns.map((p) => ({
      type: p.patternType,
      status: p.classificationStatus,
      team: p.teamId,
    })),
  );
  assert.deepEqual(
    reconstructedSnap.contextual?.memory.teamComparison,
    ordered.contextual.memory.teamComparison,
  );
});

// Teste 10 — FACTCHECK contextual
test('Teste 10 — FACTCHECK contextual bloqueia todas as afirmações sem sustentação antes do TTS', () => {
  // Cenário base: circulação lateral sem progressão e sem pressão alta confirmada
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't10-1',
      period: 1,
      minute: 15,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[1].id, // Rafael Costa
      rawType: 'PASS_SEQUENCE',
      x: 42,
      y: 25,
      note: 'Circulação defensiva na esquerda.',
    },
    {
      sourceEventId: 't10-2',
      period: 1,
      minute: 15,
      second: 14,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[2].id, // Bruno Almeida
      rawType: 'PASS_SEQUENCE',
      x: 41,
      y: 72,
      note: 'Troca lateral sem avanço.',
    },
  ];
  const res = runPipeline(feed);
  const { orchestrator, state, lastEvent, contextual } = res;
  assert.ok(lastEvent);

  const negativeCases = [
    {
      label: 'Sequência inexistente',
      text: 'Na sequência seq-999 a equipe manteve a posse.',
    },
    {
      label: 'Jogador incorreto (não participou da partida)',
      text: 'Pedro Henrique finalizou com perigo neste lance.',
    },
    {
      label: 'Equipe incorreta no lance atual',
      text: 'Sequência atual do Esporte Clube Litoral no setor Meio.',
    },
    {
      label: 'Progressão territorial falsa em circulação lateral',
      text: 'Houve grande progressão territorial até o ataque.',
    },
    {
      label: 'Classificação tática sem evidência (pressão alta)',
      text: 'A pressão alta sufocou o adversário agora.',
    },
    {
      label: 'Estatística divergente de finalizações',
      text: 'O time já soma 9 finalizações até o momento.',
    },
    {
      label: 'Hipótese causal apresentada como fato',
      text: 'A mudança tática causou o domínio absoluto e garantiu o gol.',
    },
  ];

  for (const c of negativeCases) {
    const verdict = orchestrator.verifyUtterance(c.text, state, lastEvent, contextual);
    assert.equal(verdict.verified, false, `Deveria bloquear: ${c.label} -> ${verdict.notes}`);
  }

  // Garante que uma fala reprovada contextualmente jamais entra na fila de TTS nem no lowerThird
  const tts = new TTSService();
  const broadcast = new BroadcastSyncEngine(META);
  const poisonedBundle = {
    ...res.bundle!,
    turns: res.bundle!.turns.map((turn, idx) =>
      idx === 0
        ? {
            ...turn,
            text: negativeCases[4].text,
            factCheck: orchestrator.verifyUtterance(
              negativeCases[4].text,
              state,
              lastEvent,
              contextual,
            ),
          }
        : turn,
    ),
  };
  const queue = tts.buildTtsQueue(poisonedBundle);
  assert.equal(queue.some((q) => q.text.includes('pressão alta')), false);
  const frame = broadcast.composeFrame(state, poisonedBundle, queue);
  assert.equal(frame.lowerThird.subline.includes('pressão alta'), false);
});

// Teste 11 — Continuidade narrativa
test('Teste 11 — Continuidade narrativa evita redundância e diferencia contexto atual de histórico', () => {
  const feed: RawFeedEvent[] = [
    {
      sourceEventId: 't11-1',
      period: 1,
      minute: 10,
      second: 0,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[1].id,
      rawType: 'PASS_SEQUENCE',
      x: 42,
      y: 50,
      note: 'Circulação inicial.',
    },
    {
      sourceEventId: 't11-2',
      period: 1,
      minute: 10,
      second: 12,
      teamId: META.homeTeam.id,
      athleteId: META.homeTeam.athletes[2].id,
      rawType: 'PASS_SEQUENCE',
      x: 43,
      y: 52,
      note: 'Mais passes sem progressão.',
    },
  ];

  const circRes = runPipeline(feed);
  assert.equal(circRes.bundle?.commentaryNecessity, 'OPCIONAL_REDUNDANTE');

  // Evolução completa da partida histórica -> memória marca itens antigos de 1ºT como HISTORICO
  const fullRes = runPipeline(HISTORICAL_TEST_RAW_FEED);
  const hasHistorical = fullRes.contextual.memory.items.some((i) => i.scope === 'HISTORICO');
  const hasCurrent = fullRes.contextual.memory.items.some((i) => i.scope === 'ATUAL');
  assert.equal(hasHistorical, true);
  assert.equal(hasCurrent, true);
  assert.ok(fullRes.contextual.memory.items.length <= 20);
});

// Teste 12 — Regressão e concorrência
test('Teste 12 — Concorrência e regressão: múltiplas operações simultâneas preservam snapshot contextual consistente', async () => {
  const coordinator = new PerMatchLockCoordinator();
  const runtimeA = new SportsIntelligenceRuntime(undefined, undefined, coordinator);
  const runtimeB = new SportsIntelligenceRuntime(undefined, undefined, new PerMatchLockCoordinator());

  // Avança concorrentemente 5 passos em runtimeA enquanto lê contexto
  const steps = Array.from({ length: 5 }, () => runtimeA.stepNext(1));
  const readDuringWrites = runtimeA.getContextualSnapshot();
  assert.ok(readDuringWrites.contextual.territorial);
  await Promise.all(steps);

  // Compara resultado final com execução sequencial equivalente em runtimeB (cursor 1 + 5 = 6)
  await runtimeB.jumpTo(6);
  const snapA = runtimeA.getSnapshot();
  const snapB = runtimeB.getSnapshot();

  assert.equal(snapA.cursor, 6);
  assert.equal(snapA.state.stateVersion, snapB.state.stateVersion);
  assert.deepEqual(
    snapA.contextual?.sequences.map((s) => s.sequenceId),
    snapB.contextual?.sequences.map((s) => s.sequenceId),
  );
  assert.deepEqual(
    snapA.contextual?.memory.teamComparison,
    snapB.contextual?.memory.teamComparison,
  );
  assert.equal(runtimeA.isLocked(), false);
});
