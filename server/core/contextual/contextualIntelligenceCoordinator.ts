import { performance } from 'node:perf_hooks';
import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  ContextualEvidence,
  ContextualIntelligenceSnapshot,
  TerritorialAnalysis,
} from '../../../src/types/intelligence.js';
import type { StructuredLogger } from '../observability/structuredLogger.js';
import { ContextualNarrativeMemory } from './narrativeMemory.js';
import { TacticalPatternDetectionEngine } from './patternEngine.js';
import { PossessionIntelligenceEngine } from './possessionEngine.js';
import { EventSequenceEngine } from './sequenceEngine.js';
import {
  DEFAULT_TERRITORIAL_CONFIG,
  TerritorialIntelligenceEngine,
  type TerritorialConfig,
} from './territorialEngine.js';

export interface ContextualStepTimings {
  possessionMs: number;
  sequenceMs: number;
  territorialMs: number;
  patternMs: number;
  memoryMs: number;
}

export interface ContextualStepResult {
  snapshot: ContextualIntelligenceSnapshot;
  timings: ContextualStepTimings;
}

export class ContextualIntelligenceCoordinator {
  private readonly metadata: CanonicalMatchMetadata;
  private readonly possessionEngine: PossessionIntelligenceEngine;
  private readonly sequenceEngine: EventSequenceEngine;
  private readonly territorialEngine: TerritorialIntelligenceEngine;
  private readonly patternEngine: TacticalPatternDetectionEngine;
  private readonly narrativeMemory: ContextualNarrativeMemory;
  private latestSnapshot: ContextualIntelligenceSnapshot;

  constructor(
    metadata: CanonicalMatchMetadata,
    territorialConfig: TerritorialConfig = DEFAULT_TERRITORIAL_CONFIG,
  ) {
    this.metadata = metadata;
    this.possessionEngine = new PossessionIntelligenceEngine(metadata);
    this.sequenceEngine = new EventSequenceEngine(metadata);
    this.territorialEngine = new TerritorialIntelligenceEngine(metadata, territorialConfig);
    this.patternEngine = new TacticalPatternDetectionEngine(metadata);
    this.narrativeMemory = new ContextualNarrativeMemory(metadata);
    this.latestSnapshot = this.createEmptySnapshot(0);
  }

  private createEmptySnapshot(stateVersion: number): ContextualIntelligenceSnapshot {
    const emptyTerritorial: TerritorialAnalysis = {
      matchId: this.metadata.matchId,
      stateVersion,
      eventId: '',
      orientationKnown: this.metadata.attackOrientationKnown !== false,
      currentZone: 'Indeterminada',
      currentCorridor: 'Indeterminado',
      inPenaltyArea: false,
      progressionType: 'INDETERMINADO',
      corridorShift: null,
      attackingDelta: null,
      zoneOccupancy: {
        home: { Defesa: 0, Meio: 0, 'Terço Final': 0 },
        away: { Defesa: 0, Meio: 0, 'Terço Final': 0 },
      },
      corridorOccupancy: {
        home: { Esquerda: 0, Centro: 0, Direita: 0 },
        away: { Esquerda: 0, Centro: 0, Direita: 0 },
      },
      sequencePaths: [],
      evidence: {
        evidenceId: `ev-terr-init-v${stateVersion}`,
        matchId: this.metadata.matchId,
        stateVersion,
        sourceEventIds: [],
        sourceSequences: [],
        metricsUsed: {},
        classificationRule: 'INITIAL_STATE',
        confidence: 'INDETERMINADA',
        confidenceScore: 0,
        confidenceBasis: 'Aguardando primeiro evento validado.',
        factCheckStatus: 'VERIFIED',
      },
    };

    return {
      activePossession: null,
      possessionHistory: [],
      activeSequence: null,
      sequences: [],
      territorial: emptyTerritorial,
      patterns: [],
      memory: this.narrativeMemory.getSnapshot(stateVersion),
      evidences: [],
    };
  }

  reset(): void {
    this.possessionEngine.reset();
    this.sequenceEngine.reset();
    this.territorialEngine.reset();
    this.patternEngine.reset();
    this.narrativeMemory.reset();
    this.latestSnapshot = this.createEmptySnapshot(0);
  }

  getSnapshot(): ContextualIntelligenceSnapshot {
    return this.latestSnapshot;
  }

  processEvent(
    event: CanonicalEvent,
    nextState: CanonicalMatchState,
    logger?: StructuredLogger,
  ): ContextualStepResult {
    // 4. Atualização das posses
    const tPos0 = performance.now();
    const posRes = this.possessionEngine.update(event, nextState);
    const possessionMs = performance.now() - tPos0;

    if (logger) {
      const posEv = posRes.activePossession ?? posRes.possessionHistory[posRes.possessionHistory.length - 1];
      logger.record({
        matchId: this.metadata.matchId,
        eventId: event.sourceEventId,
        stateVersion: nextState.stateVersion,
        operation: 'POSSESSION_UPDATE',
        processingDuration: possessionMs,
        result: 'OK',
        confidence: posEv?.evidence.confidence ?? 'INDETERMINADA',
        detail: posEv
          ? `${posEv.possessionId} (${posEv.gamePhase} · ${posEv.outcome})`
          : 'Sem posse ativa',
      });
    }

    // 5. Atualização das sequências de eventos
    const tSeq0 = performance.now();
    const seqRes = this.sequenceEngine.update(
      event,
      nextState,
      posRes.currentEventPossession ?? posRes.activePossession,
    );
    const sequenceMs = performance.now() - tSeq0;
    const focusSeq = seqRes.closedSequence ?? seqRes.currentSequence;

    if (logger) {
      logger.record({
        matchId: this.metadata.matchId,
        eventId: event.sourceEventId,
        sequenceId: focusSeq?.sequenceId,
        stateVersion: nextState.stateVersion,
        operation: seqRes.operation,
        processingDuration: sequenceMs,
        result: 'OK',
        confidence: focusSeq?.confidence ?? 'INDETERMINADA',
        detail: focusSeq
          ? `${focusSeq.sequenceType} (${focusSeq.result})`
          : 'Sequência encerrada',
      });
    }

    // 6. Análise territorial
    const tTerr0 = performance.now();
    const territorial = this.territorialEngine.analyze(
      event,
      nextState.stateVersion,
      this.sequenceEngine.getSequences(),
      this.sequenceEngine.getSequenceEventsMap(),
    );
    const territorialMs = performance.now() - tTerr0;

    if (logger) {
      logger.record({
        matchId: this.metadata.matchId,
        eventId: event.sourceEventId,
        sequenceId: focusSeq?.sequenceId,
        stateVersion: nextState.stateVersion,
        operation: 'TERRITORIAL_ANALYSIS',
        processingDuration: territorialMs,
        result: 'OK',
        confidence: territorial.evidence.confidence,
        detail: `${territorial.currentZone} / ${territorial.currentCorridor} (${territorial.progressionType})`,
      });
    }

    // 7. Detecção de padrões táticos
    const tPat0 = performance.now();
    const patRes = this.patternEngine.detect({
      event,
      nextState,
      territorial,
      currentSequence: seqRes.currentSequence,
      closedSequence: seqRes.closedSequence,
      possessionHistory: posRes.possessionHistory,
      activePossession: posRes.activePossession,
    });
    const patternMs = performance.now() - tPat0;

    if (logger) {
      for (const pat of patRes.newlyEvaluated) {
        const rejectedOrInconclusive =
          pat.classificationStatus === 'REJECTED' || pat.classificationStatus === 'INCONCLUSIVE';
        logger.record({
          matchId: this.metadata.matchId,
          eventId: event.sourceEventId,
          sequenceId: pat.sequenceId,
          stateVersion: nextState.stateVersion,
          operation: rejectedOrInconclusive ? 'PATTERN_REJECTED' : 'PATTERN_DETECTED',
          processingDuration: patternMs,
          result: pat.classificationStatus === 'REJECTED' ? 'REJECTED' : 'OK',
          confidence: pat.confidence,
          detail: `${pat.patternType} [${pat.classificationStatus}]`,
        });
      }
    }

    // 8. Atualização da memória contextual
    const tMem0 = performance.now();
    const memory = this.narrativeMemory.update({
      event,
      nextState,
      territorial,
      activeSequence: seqRes.currentSequence,
      closedSequence: seqRes.closedSequence,
      activePossession: posRes.activePossession,
      newlyEvaluatedPatterns: patRes.newlyEvaluated,
    });
    const memoryMs = performance.now() - tMem0;

    if (logger) {
      logger.record({
        matchId: this.metadata.matchId,
        eventId: event.sourceEventId,
        sequenceId: focusSeq?.sequenceId,
        stateVersion: nextState.stateVersion,
        operation: 'CONTEXT_MEMORY_UPDATED',
        processingDuration: memoryMs,
        result: 'OK',
        detail: `${memory.items.length} itens · ${memory.recurrentPlayers.length} jogadores recorrentes`,
      });
    }

    // 9. Produção de evidências estruturadas rastreáveis
    const evidenceMap = new Map<string, ContextualEvidence>();
    evidenceMap.set(territorial.evidence.evidenceId, territorial.evidence);
    if (posRes.activePossession) {
      evidenceMap.set(
        posRes.activePossession.evidence.evidenceId,
        posRes.activePossession.evidence,
      );
    }
    for (const pos of posRes.possessionHistory.slice(-5)) {
      evidenceMap.set(pos.evidence.evidenceId, pos.evidence);
    }
    for (const seq of this.sequenceEngine.getSequences().slice(-6)) {
      evidenceMap.set(seq.evidence.evidenceId, seq.evidence);
    }
    for (const pat of patRes.allPatterns.slice(-8)) {
      evidenceMap.set(pat.evidence.evidenceId, pat.evidence);
    }

    const snapshot: ContextualIntelligenceSnapshot = {
      activePossession: posRes.activePossession,
      possessionHistory: posRes.possessionHistory,
      activeSequence: seqRes.currentSequence,
      sequences: this.sequenceEngine.getSequences(),
      territorial,
      patterns: patRes.allPatterns,
      memory,
      evidences: Array.from(evidenceMap.values()).slice(-20),
    };

    this.latestSnapshot = snapshot;

    return {
      snapshot,
      timings: {
        possessionMs,
        sequenceMs,
        territorialMs,
        patternMs,
        memoryMs,
      },
    };
  }
}
