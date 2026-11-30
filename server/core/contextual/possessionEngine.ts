import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  ConfidenceLevel,
  ContextualEvidence,
  PossessionPhase,
  PossessionRecord,
} from '../../../src/types/intelligence.js';

export class PossessionIntelligenceEngine {
  private readonly metadata: CanonicalMatchMetadata;
  private activePossession: PossessionRecord | null = null;
  private history: PossessionRecord[] = [];
  private nextId = 1;
  private startAttackingX: number | null = null;
  private lastAttackingX: number | null = null;
  private hasObservedForwardProgress = false;

  constructor(metadata: CanonicalMatchMetadata) {
    this.metadata = metadata;
  }

  reset(): void {
    this.activePossession = null;
    this.history = [];
    this.nextId = 1;
    this.startAttackingX = null;
    this.lastAttackingX = null;
    this.hasObservedForwardProgress = false;
  }

  getActivePossession(): PossessionRecord | null {
    return this.activePossession ? { ...this.activePossession } : null;
  }

  getHistory(): PossessionRecord[] {
    return this.history.map((item) => ({ ...item }));
  }

  private toAttackingX(event: CanonicalEvent): number | null {
    if (!event.hasCoordinates || event.x === null || this.metadata.attackOrientationKnown === false) {
      return null;
    }
    return event.teamId === this.metadata.homeTeam.id ? event.x : 100 - event.x;
  }

  private closeActivePossession(
    outcome: PossessionRecord['outcome'],
    endEvent: CanonicalEvent,
    stateVersion: number,
    interruptionType?: PossessionRecord['interruptionType'],
  ): void {
    if (!this.activePossession) return;
    const closed: PossessionRecord = {
      ...this.activePossession,
      endClock: endEvent.clockDisplay,
      endSeconds: endEvent.totalSeconds,
      durationSeconds: Math.max(0, endEvent.totalSeconds - this.activePossession.startSeconds),
      outcome,
      interruptionType,
      effectiveControl:
        outcome === 'PERDA_DE_POSSE' || outcome === 'INTERROMPIDA_FALTA'
          ? 'INTERRUPTED'
          : this.activePossession.effectiveControl,
      evidence: this.buildEvidence(this.activePossession, stateVersion),
    };
    this.history.push(closed);
    if (this.history.length > 15) {
      this.history.shift();
    }
    this.activePossession = null;
    this.startAttackingX = null;
    this.lastAttackingX = null;
    this.hasObservedForwardProgress = false;
  }

  private openPossession(event: CanonicalEvent, stateVersion: number): PossessionRecord {
    const atkX = this.toAttackingX(event);
    this.startAttackingX = atkX;
    this.lastAttackingX = atkX;
    this.hasObservedForwardProgress = false;

    const initialPhase: PossessionPhase =
      event.type === 'RECOVERY'
        ? 'CONSTRUCAO'
        : event.type === 'PASS_SEQUENCE'
          ? 'CIRCULACAO'
          : event.type === 'CORNER'
            ? 'ATAQUE'
            : 'CONSTRUCAO';

    const record: PossessionRecord = {
      possessionId: `pos-${String(this.nextId++).padStart(3, '0')}`,
      matchId: this.metadata.matchId,
      teamId: event.teamId,
      teamName: event.teamName,
      startClock: event.clockDisplay,
      endClock: event.clockDisplay,
      startSeconds: event.totalSeconds,
      endSeconds: event.totalSeconds,
      durationSeconds: 0,
      eventIds: [event.sourceEventId],
      eventSequences: [event.sequence],
      startZone: event.zone,
      endZone: event.zone,
      territorialDelta: atkX !== null ? 0 : null,
      effectiveControl: event.hasCoordinates ? 'CONTROLLED' : 'INDETERMINATE',
      gamePhase: initialPhase,
      hasTerritorialProgression: false,
      isLateralCirculationOnly: event.type === 'PASS_SEQUENCE',
      attackSequenceActive: event.type === 'CORNER',
      outcome: 'EM_ANDAMENTO',
      classificationStatus: event.hasCoordinates ? 'CONFIRMED' : 'INCONCLUSIVE',
      evidence: {} as ContextualEvidence,
    };
    record.evidence = this.buildEvidence(record, stateVersion);
    return record;
  }

  private buildEvidence(
    pos: PossessionRecord,
    stateVersion: number,
  ): ContextualEvidence {
    const hasCoords = pos.territorialDelta !== null;
    const confidence: ConfidenceLevel = hasCoords
      ? pos.eventIds.length >= 2
        ? 'ALTA'
        : 'MEDIA'
      : 'INDETERMINADA';
    const confidenceScore =
      confidence === 'ALTA' ? 0.88 : confidence === 'MEDIA' ? 0.7 : 0.4;

    return {
      evidenceId: `ev-${pos.possessionId}-v${stateVersion}`,
      matchId: this.metadata.matchId,
      stateVersion,
      sourceEventIds: [...pos.eventIds],
      sourceSequences: [...pos.eventSequences],
      metricsUsed: {
        eventosNaPosse: pos.eventIds.length,
        duracaoSegundos: pos.durationSeconds,
        deltaTerritorial: pos.territorialDelta ?? 'INDETERMINADO',
        progressoOfensivo: pos.hasTerritorialProgression ? 1 : 0,
      },
      classificationRule:
        'POSSESSION_STATE_MACHINE(delta>=10 => progressao; passes_laterais_sem_delta => circulacao)',
      confidence,
      confidenceScore,
      confidenceBasis: hasCoords
        ? 'Baseado em sequência de eventos validados e variação espacial em coordenadas.'
        : 'Coordenadas ausentes limitam a classificação de progressão territorial.',
      limitation: hasCoords
        ? undefined
        : 'Sem coordenadas espaciais para confirmar ganho territorial.',
      factCheckStatus: 'VERIFIED',
    };
  }

  update(
    event: CanonicalEvent,
    nextState: CanonicalMatchState,
  ): {
    activePossession: PossessionRecord | null;
    currentEventPossession: PossessionRecord | null;
    possessionHistory: PossessionRecord[];
    closedPrevious: boolean;
  } {
    let closedPrevious = false;
    let closedByTerminal: PossessionRecord | null = null;

    // Intervalo ou encerramento da partida fecham qualquer posse ativa
    if (event.type === 'HALFTIME' || event.type === 'FULLTIME') {
      if (this.activePossession) {
        this.closeActivePossession('ENCERRAMENTO_PERIODO', event, nextState.stateVersion, event.type);
        closedPrevious = true;
      }
      return {
        activePossession: null,
        currentEventPossession: null,
        possessionHistory: this.getHistory(),
        closedPrevious,
      };
    }

    // Falta ou cartão amarelo: interrompem a posse atual
    if (event.type === 'FOUL' || event.type === 'YELLOW_CARD') {
      if (this.activePossession) {
        this.closeActivePossession('INTERROMPIDA_FALTA', event, nextState.stateVersion, event.type);
        closedPrevious = true;
      }
      return {
        activePossession: null,
        currentEventPossession: null,
        possessionHistory: this.getHistory(),
        closedPrevious,
      };
    }

    // Mudança de equipe em relação à posse ativa -> perda de posse anterior
    if (this.activePossession && this.activePossession.teamId !== event.teamId) {
      this.closeActivePossession('PERDA_DE_POSSE', event, nextState.stateVersion, 'POSSESSION_LOST');
      closedPrevious = true;
    }

    if (!this.activePossession) {
      this.activePossession = this.openPossession(event, nextState.stateVersion);
    } else {
      // Atualiza posse existente
      const atkX = this.toAttackingX(event);
      this.activePossession.eventIds.push(event.sourceEventId);
      this.activePossession.eventSequences.push(event.sequence);
      this.activePossession.endClock = event.clockDisplay;
      this.activePossession.endSeconds = event.totalSeconds;
      this.activePossession.durationSeconds = Math.max(
        0,
        event.totalSeconds - this.activePossession.startSeconds,
      );
      if (event.zone !== 'Indeterminada') {
        this.activePossession.endZone = event.zone;
      }

      if (atkX !== null && this.startAttackingX !== null) {
        const netDelta = Number((atkX - this.startAttackingX).toFixed(1));
        const stepDelta =
          this.lastAttackingX !== null ? Number((atkX - this.lastAttackingX).toFixed(1)) : 0;
        this.activePossession.territorialDelta = netDelta;

        if (netDelta >= 10 || stepDelta >= 12 || event.zone === 'Terço Final') {
          this.hasObservedForwardProgress = true;
        }
        this.lastAttackingX = atkX;
      }

      const startedWithRecovery = this.activePossession.eventIds.length >= 2 &&
        this.activePossession.gamePhase === 'CONSTRUCAO';

      this.activePossession.hasTerritorialProgression = this.hasObservedForwardProgress;
      this.activePossession.isLateralCirculationOnly =
        !this.hasObservedForwardProgress && event.type === 'PASS_SEQUENCE';

      if (
        event.type === 'SHOT_SAVED' ||
        event.type === 'SHOT_OFF_TARGET' ||
        event.type === 'GOAL'
      ) {
        this.activePossession.gamePhase = 'ATAQUE';
        this.activePossession.attackSequenceActive = true;
        this.activePossession.effectiveControl = 'CONTROLLED';
      } else if (this.hasObservedForwardProgress) {
        this.activePossession.gamePhase = startedWithRecovery
          ? 'TRANSICAO_OFENSIVA'
          : 'PROGRESSAO';
        this.activePossession.effectiveControl = 'TRANSITION';
        this.activePossession.attackSequenceActive = event.zone === 'Terço Final';
      } else if (event.type === 'PASS_SEQUENCE') {
        this.activePossession.gamePhase = 'CIRCULACAO';
        this.activePossession.effectiveControl = 'CONTROLLED';
      }

      this.activePossession.classificationStatus =
        this.activePossession.territorialDelta !== null ? 'CONFIRMED' : 'INCONCLUSIVE';
      this.activePossession.evidence = this.buildEvidence(
        this.activePossession,
        nextState.stateVersion,
      );
    }

    // Eventos terminais da posse (Gol / Finalização / Escanteio)
    if (event.type === 'GOAL') {
      this.closeActivePossession('GOL', event, nextState.stateVersion);
      closedPrevious = true;
      closedByTerminal = this.history[this.history.length - 1] ?? null;
    } else if (event.type === 'SHOT_SAVED' || event.type === 'SHOT_OFF_TARGET') {
      this.closeActivePossession('FINALIZACAO', event, nextState.stateVersion);
      closedPrevious = true;
      closedByTerminal = this.history[this.history.length - 1] ?? null;
    } else if (event.type === 'CORNER') {
      this.closeActivePossession('INTERROMPIDA_ESCANTEIO', event, nextState.stateVersion, 'CORNER');
      closedPrevious = true;
      closedByTerminal = this.history[this.history.length - 1] ?? null;
    }

    const activeSnapshot = this.getActivePossession();
    return {
      activePossession: activeSnapshot,
      currentEventPossession: activeSnapshot ?? (closedByTerminal ? { ...closedByTerminal } : null),
      possessionHistory: this.getHistory(),
      closedPrevious,
    };
  }
}
