import { performance } from 'node:perf_hooks';
import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  ContextualEvidence,
  ContextualIntelligenceSnapshot,
  EventValidationLog,
  IntelligenceCoreSnapshot,
  OrchestrationBundle,
  PendingFailure,
  PendingFailureStatus,
  RawFeedEvent,
  StructuredLogEntry,
} from '../../src/types/intelligence.js';
import { MultiAgentOrchestrator } from './agents/orchestrator.js';
import { BroadcastSyncEngine } from './broadcast/broadcastSyncEngine.js';
import { createInitialMatchState } from './canonical/models.js';
import { ContextualIntelligenceCoordinator } from './contextual/contextualIntelligenceCoordinator.js';
import { EventEngine } from './events/eventEngine.js';
import {
  HISTORICAL_TEST_MATCH_METADATA,
  HISTORICAL_TEST_RAW_FEED,
} from './feeds/historicalTestFeed.js';
import { SportsIntelligenceEngine } from './intelligence/intelligenceEngine.js';
import { StructuredLogger } from './observability/structuredLogger.js';
import { MatchStateEngine } from './state/matchStateEngine.js';
import { TTSService, type TTSSynthesizeOptions } from './tts/ttsService.js';

/**
 * Coordenador leve de exclusão mútua por matchId.
 * Garantia estritamente local ao processo Node.js (in-memory);
 * não coordena múltiplas instâncias/réplicas distribuídas.
 */
export class PerMatchLockCoordinator {
  private readonly queues = new Map<string, Promise<void>>();
  private readonly pendingCounts = new Map<string, number>();

  runExclusive<T>(matchId: string, fn: () => Promise<T> | T): Promise<T> {
    this.pendingCounts.set(matchId, (this.pendingCounts.get(matchId) ?? 0) + 1);
    const previous = this.queues.get(matchId) ?? Promise.resolve();

    const execution = previous.then(async () => {
      try {
        return await fn();
      } finally {
        const nextCount = (this.pendingCounts.get(matchId) ?? 1) - 1;
        if (nextCount <= 0) {
          this.pendingCounts.delete(matchId);
        } else {
          this.pendingCounts.set(matchId, nextCount);
        }
      }
    });

    const tail = execution.then(
      () => undefined,
      () => undefined,
    );

    const trackedTail = tail.finally(() => {
      if (this.queues.get(matchId) === trackedTail) {
        this.queues.delete(matchId);
      }
    });

    this.queues.set(matchId, trackedTail);
    return execution;
  }

  hasPendingLock(matchId: string): boolean {
    return (this.pendingCounts.get(matchId) ?? 0) > 0;
  }
}

const sharedMatchCoordinator = new PerMatchLockCoordinator();

function extractErrorCode(err: unknown): string {
  if (!(err instanceof Error)) return 'UNKNOWN_ERROR';
  const msg = err.message;
  if (msg.includes('GEMINI_API_KEY')) return 'MISSING_API_KEY';
  if (err.name === 'AbortError' || err.name === 'TimeoutError' || msg.includes('aborted') || msg.includes('timeout')) {
    return 'TIMEOUT';
  }
  if (msg.includes('400') || msg.includes('INVALID_ARGUMENT') || msg.includes('inválido')) {
    return 'INVALID_REQUEST';
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
    return 'UPSTREAM_UNAVAILABLE';
  }
  return 'RUNTIME_ERROR';
}

export class SportsIntelligenceRuntime {
  private readonly metadata: CanonicalMatchMetadata;
  private readonly initialRawFeed: RawFeedEvent[];
  private readonly coordinator: PerMatchLockCoordinator;
  private eventEngine: EventEngine;
  private readonly stateEngine: MatchStateEngine;
  private readonly intelligenceEngine: SportsIntelligenceEngine;
  private readonly contextualCoordinator: ContextualIntelligenceCoordinator;
  private readonly orchestrator: MultiAgentOrchestrator;
  private readonly ttsService = new TTSService();
  private readonly broadcastSync: BroadcastSyncEngine;
  private readonly logger = new StructuredLogger(300);

  private validEvents: CanonicalEvent[] = [];
  private auditLogs: EventValidationLog[] = [];
  private cursor = 1; // Inicia no Kickoff (1º evento validado)
  private mutationEpoch = 0;
  private timelineMaterialized = false;
  private geminiOverrideByCursor = new Map<number, OrchestrationBundle>();

  // Cache incremental de estado e contexto até cachedCursor
  private cachedCursor = 0;
  private cachedPrevState: CanonicalMatchState;
  private cachedState: CanonicalMatchState;

  // Linhagem externa do feed ativo (rastreabilidade até provedor/evidência)
  private externalProviderId = 'historical-test-feed';
  private externalFeedClassification: 'LIVE' | 'SIMULAÇÃO' | 'HISTÓRICO' | 'DEMO' = 'HISTÓRICO';
  private invalidatedEvidenceIds = new Set<string>();

  constructor(
    metadata: CanonicalMatchMetadata = HISTORICAL_TEST_MATCH_METADATA,
    rawFeed: RawFeedEvent[] = HISTORICAL_TEST_RAW_FEED,
    coordinator: PerMatchLockCoordinator = sharedMatchCoordinator,
  ) {
    this.metadata = metadata;
    this.initialRawFeed = rawFeed;
    this.coordinator = coordinator;
    this.eventEngine = new EventEngine(this.metadata);
    this.stateEngine = new MatchStateEngine(this.metadata);
    this.intelligenceEngine = new SportsIntelligenceEngine(this.metadata);
    this.contextualCoordinator = new ContextualIntelligenceCoordinator(this.metadata);
    this.orchestrator = new MultiAgentOrchestrator(this.metadata);
    this.broadcastSync = new BroadcastSyncEngine(this.metadata);
    this.cachedPrevState = createInitialMatchState(this.metadata);
    this.cachedState = createInitialMatchState(this.metadata);
    this.initializeFromHistoricalFeed();
  }

  // Fila de falas pendentes: rastreia falas geradas aguardando transmissao
  private pendingFailures: PendingFailure[] = [];
  private transmittedFailures: PendingFailure[] = [];
  private failureSequence = 0;

  enqueuePendingFailure(input: {
    turnId: string;
    agent: 'PLAY' | 'TACTIC' | 'METRIC';
    evidenceIds: string[];
    stateVersion: number;
    status: PendingFailureStatus;
  }): PendingFailure {
    const failure: PendingFailure = {
      failureId: `pf-${++this.failureSequence}`,
      turnId: input.turnId,
      agent: input.agent,
      evidenceIds: [...input.evidenceIds],
      stateVersion: input.stateVersion,
      status: input.status,
    };
    if (failure.status === 'QUEUED') {
      this.pendingFailures.push(failure);
    } else {
      this.transmittedFailures.push(failure);
    }
    return failure;
  }

  markFailureTransmitted(failureId: string): void {
    const failure = this.pendingFailures.find((f) => f.failureId === failureId);
    if (!failure) {
      return;
    }
    failure.status = 'TRANSMITTED';
    this.pendingFailures = this.pendingFailures.filter((f) => f !== failure);
    this.transmittedFailures.push(failure);
  }

  getPendingFailures(): PendingFailure[] {
    return this.pendingFailures.filter((f) => f.status === 'QUEUED');
  }

  getTransmittedFailures(): PendingFailure[] {
    return this.transmittedFailures.filter((f) => f.status === 'TRANSMITTED');
  }

  invalidatePendingFailuresForEvidence(evidenceIds: string[], stateVersion?: number): PendingFailure[] {
    const invalidated: PendingFailure[] = [];
    const remaining: PendingFailure[] = [];
    for (const failure of this.pendingFailures) {
      const affected = failure.evidenceIds.some((id) => evidenceIds.includes(id));
      const staleByVersion = stateVersion === undefined || failure.stateVersion < stateVersion;
      if (affected && staleByVersion) {
        invalidated.push(failure);
      } else {
        remaining.push(failure);
      }
    }
    this.pendingFailures = remaining;
    return invalidated;
  }

  get matchId(): string {
    return this.metadata.matchId;
  }

  getLogger(): StructuredLogger {
    return this.logger;
  }

  setExternalLineage(
    providerId: string,
    feedClassification: 'LIVE' | 'SIMULAÇÃO' | 'HISTÓRICO' | 'DEMO',
    invalidatedEvidenceIds?: string[],
  ): void {
    this.externalProviderId = providerId;
    this.externalFeedClassification = feedClassification;
    if (invalidatedEvidenceIds) {
      for (const id of invalidatedEvidenceIds) {
        this.invalidatedEvidenceIds.add(id);
      }
    }
  }

  private canonicalStateChanged(before: CanonicalMatchState): boolean {
    const after = this.cachedState;
    const signature = (state: CanonicalMatchState): string =>
      JSON.stringify({
        period: state.period,
        clockSeconds: state.clockSeconds,
        clockDisplay: state.clockDisplay,
        status: state.status,
        score: state.score,
        possessionTeamId: state.possessionTeamId,
        possessionPct: state.possessionPct,
        tacticalPhase: state.tacticalPhase,
        ball: state.ball,
        narrative: {
          lastKeyMoment: state.narrativeContinuity.lastKeyMoment,
          scoringSequence: state.narrativeContinuity.scoringSequence,
          streaks: state.narrativeContinuity.streaks,
        },
      });
    const beforeSignature = signature(before);
    const afterSignature = signature(after);
    return beforeSignature !== afterSignature;
  }
  private resetIncrementalCache(): void {
    this.cachedCursor = 0;
    this.cachedPrevState = createInitialMatchState(this.metadata);
    this.cachedState = createInitialMatchState(this.metadata);
    this.contextualCoordinator.reset();
  }

  private syncCacheToCursor(recordPipelineTrace = false): void {
    if (this.cursor < this.cachedCursor) {
      this.resetIncrementalCache();
    }

    for (let i = this.cachedCursor; i < this.cursor; i++) {
      const event = this.validEvents[i];
      if (!event) break;
      const isTargetEvent = recordPipelineTrace && i === this.cursor - 1;

      const tStateStart = performance.now();
      this.cachedPrevState = this.cachedState;
      this.cachedState = this.stateEngine.applyEvent(this.cachedPrevState, event);
      const stateDuration = performance.now() - tStateStart;

      if (isTargetEvent) {
        this.logger.record({
          matchId: this.metadata.matchId,
          eventId: event.sourceEventId,
          stateVersion: this.cachedState.stateVersion,
          operation: 'STATE_TRANSITION',
          processingDuration: stateDuration,
          result: 'OK',
        });
      }

      this.contextualCoordinator.processEvent(
        event,
        this.cachedState,
        isTargetEvent ? this.logger : undefined,
      );
      this.cachedCursor = i + 1;
    }
  }

  private initializeFromHistoricalFeed() {
    const t0 = performance.now();
    this.eventEngine = new EventEngine(this.metadata);
    const { accepted, auditLogs } = this.eventEngine.ingestBatch(this.initialRawFeed);
    this.validEvents = accepted;
    this.auditLogs = auditLogs;
    this.cursor = Math.min(1, accepted.length);
    this.mutationEpoch += 1;
    this.geminiOverrideByCursor.clear();
    this.resetIncrementalCache();
    this.syncCacheToCursor(false);

    const duration = performance.now() - t0;
    this.logger.record({
      matchId: this.metadata.matchId,
      eventId: accepted[0]?.sourceEventId,
      stateVersion: this.cursor,
      operation: 'EVENT_INGEST',
      processingDuration: duration,
      result: 'OK',
      detail: `Lote inicial: ${accepted.length} aceitos, ${auditLogs.length - accepted.length} rejeitados.`,
    });
  }

  private buildSnapshot(recordPipelineTrace = false): IntelligenceCoreSnapshot {
    this.syncCacheToCursor(recordPipelineTrace);

    const activeEvents = this.validEvents.slice(0, this.cursor);
    const currentEvent =
      activeEvents.length > 0 ? activeEvents[activeEvents.length - 1] : null;
    const prevState = this.cachedPrevState;
    const nextState = this.cachedState;
    const contextual = this.contextualCoordinator.getSnapshot();

    const tIntelStart = performance.now();
    const brief = currentEvent
      ? this.intelligenceEngine.analyzeTransition(prevState, currentEvent, nextState, contextual)
      : null;
    const intelDuration = performance.now() - tIntelStart;

    if (recordPipelineTrace && currentEvent && brief) {
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: currentEvent.sourceEventId,
        sequenceId: brief.sequenceId,
        stateVersion: nextState.stateVersion,
        operation: 'INTELLIGENCE_ANALYZE',
        processingDuration: intelDuration,
        result: 'OK',
        detail: `Prioridade ${brief.priorityLevel}`,
      });
    }

    let orchestration: OrchestrationBundle | null = null;
    if (currentEvent && brief) {
      const cachedGemini = this.geminiOverrideByCursor.get(this.cursor);
      const tOrchStart = performance.now();
      orchestration =
        cachedGemini ??
        this.orchestrator.orchestrateDeterministic(currentEvent, nextState, brief, contextual);
      const orchDuration = performance.now() - tOrchStart;

      if (recordPipelineTrace && !cachedGemini) {
        const focusSeq =
          contextual.activeSequence ??
          contextual.sequences[contextual.sequences.length - 1];
        this.logger.record({
          matchId: this.metadata.matchId,
          eventId: currentEvent.sourceEventId,
          sequenceId: focusSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          agentId: orchestration.coordinator,
          operation: 'AGENT_ORCHESTRATE',
          processingDuration: orchDuration,
          result: 'OK',
          detail: `Ordem ${orchestration.turnOrder.join('->')}`,
        });
        this.logger.record({
          matchId: this.metadata.matchId,
          eventId: currentEvent.sourceEventId,
          sequenceId: focusSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          agentId: 'ORION',
          operation: 'CONTEXTUAL_NARRATIVE_GENERATED',
          processingDuration: orchDuration,
          result: 'OK',
          confidence: focusSeq?.confidence ?? contextual.territorial.evidence.confidence,
          detail: `Necessidade: ${orchestration.commentaryNecessity ?? 'RECOMENDADO'}`,
        });
        this.logger.record({
          matchId: this.metadata.matchId,
          eventId: currentEvent.sourceEventId,
          sequenceId: focusSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          agentId: 'FACTCHECK',
          operation: 'FACTCHECK_VERIFY',
          processingDuration: orchDuration,
          result: orchestration.factCheckSummary.passed ? 'OK' : 'REJECTED',
          detail: `${orchestration.factCheckSummary.verifiedCount}/${orchestration.turns.length} falas verificadas.`,
        });
        this.logger.record({
          matchId: this.metadata.matchId,
          eventId: currentEvent.sourceEventId,
          sequenceId: focusSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          agentId: 'FACTCHECK',
          operation: 'CONTEXTUAL_FACTCHECK',
          processingDuration: orchDuration,
          result: orchestration.factCheckSummary.passed ? 'OK' : 'REJECTED',
          confidence: focusSeq?.confidence ?? 'MEDIA',
          detail: orchestration.factCheckSummary.passed
            ? 'Evidências e sequências validadas'
            : `${orchestration.factCheckSummary.flaggedCount} falas sinalizadas`,
        });
      }
    }

    const staleEvidenceIds = new Set<string>();
    if (orchestration) {
      for (const turn of orchestration.turns) {
        const evidenceId = turn.evidence?.evidenceId;
        if (evidenceId && (turn.evidence?.isStale || this.invalidatedEvidenceIds.has(evidenceId))) {
          staleEvidenceIds.add(evidenceId);
        }
      }
      if (staleEvidenceIds.size > 0) {
        this.invalidatePendingFailuresForEvidence([...staleEvidenceIds], nextState.stateVersion);
      }
    }

    const tQueueStart = performance.now();
    const ttsQueue = orchestration
      ? this.ttsService.buildTtsQueue(orchestration, brief?.priorityLevel ?? 'ROTINA')
      : [];
    const queueDuration = performance.now() - tQueueStart;

    if (recordPipelineTrace && currentEvent && orchestration) {
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: currentEvent.sourceEventId,
        sequenceId: brief?.sequenceId,
        stateVersion: nextState.stateVersion,
        agentId: 'VOICE',
        operation: 'TTS_QUEUE_BUILD',
        processingDuration: queueDuration,
        result: 'OK',
        detail: `${ttsQueue.length} falas priorizadas (${brief?.priorityLevel ?? 'ROTINA'}).`,
      });
    }

    const tBroadcastStart = performance.now();
    const broadcastPacket = this.broadcastSync.composeFrame(
      nextState,
      orchestration,
      ttsQueue,
    );
    const broadcastDuration = performance.now() - tBroadcastStart;

    const evidenceIds = contextual.evidences.map((ev) => ev.evidenceId);
    for (const ev of contextual.evidences) {
      ev.providerId = this.externalProviderId;
      ev.externalEventIds = [...ev.sourceEventIds];
      if (this.invalidatedEvidenceIds.has(ev.evidenceId)) {
        ev.isStale = true;
      }
    }
    if (orchestration) {
      for (const turn of orchestration.turns) {
        turn.providerId = this.externalProviderId;
        if (turn.evidence) {
          turn.evidence.providerId = this.externalProviderId;
        }
      }
    }

    const externalEventIds = currentEvent ? [currentEvent.sourceEventId] : [];
    const sourceLineage = {
      providerId: this.externalProviderId,
      feedClassification: this.externalFeedClassification,
      externalEventIds,
      evidenceIds,
    };
    broadcastPacket.sourceLineage = {
      ...sourceLineage,
      isReconciled: this.invalidatedEvidenceIds.size > 0,
    };

    if (recordPipelineTrace && currentEvent) {
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: currentEvent.sourceEventId,
        stateVersion: nextState.stateVersion,
        agentId: 'BROADCAST',
        operation: 'BROADCAST_SYNC',
        processingDuration: broadcastDuration,
        result: 'OK',
        detail: broadcastPacket.frameId,
      });
    }

    return {
      metadata: this.metadata,
      cursor: this.cursor,
      totalValidEvents: this.validEvents.length,
      currentEvent,
      state: nextState,
      brief,
      contextual,
      orchestration,
      broadcastPacket,
      timeline: [...activeEvents].reverse(),
      auditLogs: this.auditLogs,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      observabilityLogs: this.logger.getRecent(40),
      sourceLineage,
    };
  }

  getSnapshot(): IntelligenceCoreSnapshot {
    return this.buildSnapshot(false);
  }

  // Consultas somente leitura (sem lock de mutação)
  getContextualSnapshot(): {
    matchId: string;
    stateVersion: number;
    contextual: ContextualIntelligenceSnapshot;
  } {
    this.syncCacheToCursor(false);
    return {
      matchId: this.metadata.matchId,
      stateVersion: this.cachedState.stateVersion,
      contextual: this.contextualCoordinator.getSnapshot(),
    };
  }

  getEvidences(filters?: { eventId?: string; sequenceId?: string }): {
    matchId: string;
    stateVersion: number;
    evidences: ContextualEvidence[];
  } {
    const { matchId, stateVersion, contextual } = this.getContextualSnapshot();
    let evidences = contextual.evidences;
    if (filters?.eventId) {
      evidences = evidences.filter((ev) => ev.sourceEventIds.includes(filters.eventId!));
    }
    if (filters?.sequenceId) {
      evidences = evidences.filter((ev) => ev.sequenceId === filters.sequenceId);
    }
    return { matchId, stateVersion, evidences };
  }

  getObservabilityLogs(limit = 50): StructuredLogEntry[] {
    return this.logger.getRecent(limit);
  }

  runExclusive<T>(fn: () => Promise<T> | T): Promise<T> {
    return this.coordinator.runExclusive(this.metadata.matchId, fn);
  }

  isLocked(): boolean {
    return this.coordinator.hasPendingLock(this.metadata.matchId);
  }

  stepNext(count = 1): Promise<IntelligenceCoreSnapshot> {
    return this.runExclusive(() => {
      const t0 = performance.now();
      const safeCount = Math.max(1, Math.min(5, Math.floor(count)));
      this.cursor = Math.min(this.validEvents.length, this.cursor + safeCount);
      const snapshot = this.buildSnapshot(true);
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: snapshot.currentEvent?.sourceEventId,
        sequenceId: snapshot.brief?.sequenceId,
        stateVersion: snapshot.state.stateVersion,
        operation: 'RUNTIME_STEP',
        processingDuration: performance.now() - t0,
        result: 'OK',
        detail: `Cursor ${this.cursor}/${this.validEvents.length}`,
      });
      snapshot.observabilityLogs = this.logger.getRecent(40);
      return snapshot;
    });
  }

  jumpTo(stepIndex: number): Promise<IntelligenceCoreSnapshot> {
    return this.runExclusive(() => {
      const t0 = performance.now();
      const safeIndex = Math.max(0, Math.min(this.validEvents.length, Math.floor(stepIndex)));
      this.cursor = safeIndex;
      const snapshot = this.buildSnapshot(true);
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: snapshot.currentEvent?.sourceEventId,
        sequenceId: snapshot.brief?.sequenceId,
        stateVersion: snapshot.state.stateVersion,
        operation: 'RUNTIME_JUMP',
        processingDuration: performance.now() - t0,
        result: 'OK',
        detail: `Salto para cursor ${this.cursor}`,
      });
      snapshot.observabilityLogs = this.logger.getRecent(40);
      return snapshot;
    });
  }

  reset(): Promise<IntelligenceCoreSnapshot> {
    return this.runExclusive(() => {
      const t0 = performance.now();
      this.timelineMaterialized = true;
      this.initializeFromHistoricalFeed();
      const snapshot = this.buildSnapshot(true);
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: snapshot.currentEvent?.sourceEventId,
        stateVersion: snapshot.state.stateVersion,
        operation: 'RUNTIME_RESET',
        processingDuration: performance.now() - t0,
        result: 'OK',
      });
      snapshot.observabilityLogs = this.logger.getRecent(40);
      return snapshot;
    });
  }

  reconstructFromHistory(rawBatch: RawFeedEvent[]): Promise<IntelligenceCoreSnapshot> {
    return this.runExclusive(() => {
      const t0 = performance.now();
      this.eventEngine = new EventEngine(this.metadata);
      const { accepted, auditLogs } = this.eventEngine.reconstructFromHistory(rawBatch);
      this.validEvents = accepted;
      this.auditLogs = auditLogs;
      this.cursor = accepted.length;
      this.mutationEpoch += 1;
      this.geminiOverrideByCursor.clear();
      const hadMaterializedTimeline = this.timelineMaterialized;
      const stateBeforeReconstruct = this.cachedState;
      this.resetIncrementalCache();
      this.syncCacheToCursor(false);
      this.timelineMaterialized = true;
      if (hadMaterializedTimeline && this.canonicalStateChanged(stateBeforeReconstruct)) {
        const nextVersion = Math.max(stateBeforeReconstruct.stateVersion, this.cachedState.stateVersion) + 1;
        this.cachedState = { ...this.cachedState, stateVersion: nextVersion };
      }

      const snapshot = this.buildSnapshot(true);
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: snapshot.currentEvent?.sourceEventId,
        sequenceId: snapshot.brief?.sequenceId,
        stateVersion: snapshot.state.stateVersion,
        operation: 'EVENT_INGEST',
        processingDuration: performance.now() - t0,
        result: 'OK',
        detail: `Reconstrução histórica: ${accepted.length} eventos validados.`,
      });
      snapshot.observabilityLogs = this.logger.getRecent(40);
      return snapshot;
    });
  }

  injectRawEvent(raw: RawFeedEvent): Promise<{
    validation: EventValidationLog;
    snapshot: IntelligenceCoreSnapshot;
  }> {
    return this.runExclusive(() => {
      const t0 = performance.now();
      const { event, log } = this.eventEngine.validateAndNormalize(raw);
      this.auditLogs = [...this.auditLogs, log];
      if (event) {
        this.validEvents = [...this.validEvents, event];
        this.cursor = this.validEvents.length;
        this.timelineMaterialized = true;
      }

      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: log.sourceEventId,
        stateVersion: event ? this.validEvents.length : this.cursor,
        operation: 'EVENT_INGEST',
        processingDuration: performance.now() - t0,
        result: event ? 'OK' : 'REJECTED',
        errorCode: event ? undefined : log.status,
        detail: log.reason,
      });

      const snapshot = this.buildSnapshot(Boolean(event));
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: log.sourceEventId,
        sequenceId: snapshot.brief?.sequenceId,
        stateVersion: snapshot.state.stateVersion,
        operation: 'RUNTIME_INJECT',
        processingDuration: performance.now() - t0,
        result: event ? 'OK' : 'REJECTED',
        errorCode: event ? undefined : log.status,
      });
      snapshot.observabilityLogs = this.logger.getRecent(40);

      return {
        validation: log,
        snapshot,
      };
    });
  }

  async enrichCurrentWithGemini(): Promise<IntelligenceCoreSnapshot> {
    const captured = await this.runExclusive(() => {
      const snap = this.buildSnapshot(false);
      if (!snap.currentEvent || !snap.brief) {
        throw new Error('Avance ao menos 1 evento validado antes de acionar o Gemini.');
      }
      return {
        currentEvent: snap.currentEvent,
        state: snap.state,
        brief: snap.brief,
        contextual: snap.contextual,
        targetCursor: this.cursor,
        epochAtStart: this.mutationEpoch,
      };
    });

    const t0 = performance.now();
    let bundle: OrchestrationBundle;
    try {
      bundle = await this.orchestrator.orchestrateWithGemini(
        captured.currentEvent,
        captured.state,
        captured.brief,
        captured.contextual,
      );
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: captured.currentEvent.sourceEventId,
        sequenceId: captured.brief.sequenceId,
        stateVersion: captured.state.stateVersion,
        agentId: bundle.coordinator,
        operation: 'GEMINI_ENRICH',
        processingDuration: performance.now() - t0,
        result: 'OK',
        detail: `FACTCHECK ${bundle.factCheckSummary.verifiedCount}/${bundle.turns.length}`,
      });
    } catch (err) {
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: captured.currentEvent.sourceEventId,
        sequenceId: captured.brief.sequenceId,
        stateVersion: captured.state.stateVersion,
        agentId: 'ORION',
        operation: 'GEMINI_ENRICH',
        processingDuration: performance.now() - t0,
        result: 'ERROR',
        errorCode: extractErrorCode(err),
      });
      throw err;
    }

    return this.runExclusive(() => {
      if (
        this.mutationEpoch === captured.epochAtStart &&
        captured.targetCursor <= this.validEvents.length
      ) {
        this.geminiOverrideByCursor.set(captured.targetCursor, bundle);
      }
      return this.buildSnapshot(false);
    });
  }

  async synthesizeSpeech(
    text: string,
    agent: 'PLAY' | 'TACTIC' | 'METRIC',
    options?: TTSSynthesizeOptions,
  ) {
    const t0 = performance.now();
    const snap = this.buildSnapshot(false);
    try {
      const result = await this.ttsService.synthesizeGeminiWav(text, agent, options);
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: snap.currentEvent?.sourceEventId,
        sequenceId: snap.brief?.sequenceId,
        stateVersion: snap.state.stateVersion,
        agentId: agent,
        operation: 'TTS_SYNTHESIZE',
        processingDuration: performance.now() - t0,
        result: 'OK',
        detail: `${result.mimeType} ${result.byteLength}B ${result.sampleRate}Hz`,
      });
      return result;
    } catch (err) {
      this.logger.record({
        matchId: this.metadata.matchId,
        eventId: snap.currentEvent?.sourceEventId,
        sequenceId: snap.brief?.sequenceId,
        stateVersion: snap.state.stateVersion,
        agentId: agent,
        operation: 'TTS_SYNTHESIZE',
        processingDuration: performance.now() - t0,
        result: 'ERROR',
        errorCode: extractErrorCode(err),
      });
      throw err;
    }
  }
}
