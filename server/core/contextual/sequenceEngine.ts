import type {
  CanonicalCorridor,
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  ConfidenceLevel,
  ContextualEvidence,
  EventSequenceRecord,
  PossessionRecord,
  SequenceCategory,
  SequenceOutcome,
} from '../../../src/types/intelligence.js';

export class EventSequenceEngine {
  private readonly metadata: CanonicalMatchMetadata;
  private readonly processedEventIds = new Set<string>();
  private activeSequence: EventSequenceRecord | null = null;
  private sequences: EventSequenceRecord[] = [];
  private sequenceEventsMap = new Map<string, CanonicalEvent[]>();
  private nextSeqNum = 1;

  constructor(metadata: CanonicalMatchMetadata) {
    this.metadata = metadata;
  }

  reset(): void {
    this.processedEventIds.clear();
    this.activeSequence = null;
    this.sequences = [];
    this.sequenceEventsMap.clear();
    this.nextSeqNum = 1;
  }

  getActiveSequence(): EventSequenceRecord | null {
    return this.activeSequence ? { ...this.activeSequence } : null;
  }

  getSequences(): EventSequenceRecord[] {
    return this.sequences.map((s) => ({ ...s }));
  }

  getSequenceEventsMap(): Map<string, CanonicalEvent[]> {
    return this.sequenceEventsMap;
  }

  private toAttackingX(event: CanonicalEvent): number | null {
    if (!event.hasCoordinates || event.x === null || this.metadata.attackOrientationKnown === false) {
      return null;
    }
    return event.teamId === this.metadata.homeTeam.id ? event.x : 100 - event.x;
  }

  private computeTerritorialGain(events: CanonicalEvent[]): number | null {
    const coords = events
      .map((e) => this.toAttackingX(e))
      .filter((v): v is number => v !== null);
    if (coords.length < 2) return coords.length === 1 ? 0 : null;
    return Number((coords[coords.length - 1] - coords[0]).toFixed(1));
  }

  private classifySequence(
    events: CanonicalEvent[],
    gain: number | null,
    result: SequenceOutcome,
    isComplete: boolean,
  ): SequenceCategory {
    const types = events.map((e) => e.type);
    const hasRecovery = types.includes('RECOVERY');
    const hasPass = types.includes('PASS_SEQUENCE');
    const hasShot = types.some((t) => t === 'SHOT_SAVED' || t === 'SHOT_OFF_TARGET' || t === 'GOAL');
    const hasTacticalShift = types.includes('TACTICAL_SHIFT');
    const duration =
      events.length > 1
        ? events[events.length - 1].totalSeconds - events[0].totalSeconds
        : 0;

    if (!isComplete && events.length === 1 && !hasRecovery && !hasPass) {
      return types[0] === 'KICKOFF' ? 'REINICIO' : types[0] === 'CORNER' ? 'BOLA_PARADA' : 'INCOMPLETA';
    }

    if (result === 'TRANSICAO_INTERROMPIDA') {
      return 'TRANSICAO_INTERROMPIDA';
    }

    if (hasRecovery && hasShot) {
      return duration <= 45 || events.length <= 3
        ? 'CONTRA_ATAQUE_CONCLUIDO'
        : 'ATAQUE_ORGANIZADO';
    }

    if (hasTacticalShift && hasRecovery) {
      return 'PRESSAO_E_RETOMADA';
    }

    if (hasShot || (gain !== null && gain >= 10 && events.some((e) => e.zone === 'Terço Final'))) {
      return hasRecovery ? 'TRANSICAO_OFENSIVA' : 'ATAQUE_ORGANIZADO';
    }

    if (hasRecovery && gain !== null && gain >= 10) {
      return 'TRANSICAO_OFENSIVA';
    }

    if (hasPass && !hasShot && (gain === null || gain < 10)) {
      return 'CIRCULACAO_SEM_PROGRESSAO';
    }

    if (result === 'INTERROMPIDA_POR_FALTA') {
      return 'DISPUTA_E_INTERRUPCAO';
    }

    if (types.includes('CORNER')) {
      return 'BOLA_PARADA';
    }

    return isComplete ? 'DISPUTA_E_INTERRUPCAO' : 'INCOMPLETA';
  }

  private buildEvidence(
    seq: EventSequenceRecord,
    events: CanonicalEvent[],
    stateVersion: number,
  ): ContextualEvidence {
    const coordsCount = events.filter((e) => e.hasCoordinates).length;
    const allHaveCoords = coordsCount === events.length;
    const confidence: ConfidenceLevel = !allHaveCoords
      ? 'BAIXA'
      : seq.isComplete && events.length >= 2
        ? 'ALTA'
        : events.length >= 2 || seq.result === 'GOL'
          ? 'ALTA'
          : 'MEDIA';

    const confidenceScore =
      confidence === 'ALTA' ? 0.88 : confidence === 'MEDIA' ? 0.68 : 0.42;

    return {
      evidenceId: `ev-${seq.sequenceId}-v${stateVersion}`,
      matchId: this.metadata.matchId,
      stateVersion,
      sourceEventIds: [...seq.eventIds],
      sourceSequences: [...seq.eventSequences],
      sequenceId: seq.sequenceId,
      metricsUsed: {
        eventos: seq.stats.eventCount,
        passes: seq.stats.passSequences,
        finalizacoes: seq.stats.shots,
        xgTotal: seq.stats.xgTotal,
        ganhoTerritorial: seq.stats.territorialGain ?? 'INDETERMINADO',
      },
      classificationRule: `SEQUENCE_CLASSIFIER(${seq.sequenceType} -> ${seq.result})`,
      confidence,
      confidenceScore,
      confidenceBasis: allHaveCoords
        ? 'Sequência sustentada por eventos ordenados com coordenadas espaciais.'
        : 'Um ou mais eventos sem coordenadas; análise territorial parcial.',
      limitation: allHaveCoords
        ? undefined
        : 'Coordenadas ausentes em parte dos eventos desta sequência.',
      factCheckStatus: 'VERIFIED',
    };
  }

  private finalizeActive(
    endEvent: CanonicalEvent,
    result: SequenceOutcome,
    possessionState: EventSequenceRecord['possessionState'],
    stateVersion: number,
  ): EventSequenceRecord | null {
    if (!this.activeSequence) return null;
    const seqEvents = this.sequenceEventsMap.get(this.activeSequence.sequenceId) ?? [];
    const gain = this.computeTerritorialGain(seqEvents);
    const seqType = this.classifySequence(seqEvents, gain, result, true);

    const finalized: EventSequenceRecord = {
      ...this.activeSequence,
      endClock: endEvent.clockDisplay,
      endSeconds: endEvent.totalSeconds,
      durationSeconds: Math.max(0, endEvent.totalSeconds - this.activeSequence.startSeconds),
      possessionState,
      sequenceType: seqType,
      result,
      isComplete: true,
      stats: {
        ...this.activeSequence.stats,
        territorialGain: gain,
      },
    };
    const ev = this.buildEvidence(finalized, seqEvents, stateVersion);
    finalized.confidence = ev.confidence;
    finalized.confidenceScore = ev.confidenceScore;
    finalized.evidence = ev;

    const idx = this.sequences.findIndex((s) => s.sequenceId === finalized.sequenceId);
    if (idx >= 0) {
      this.sequences[idx] = finalized;
    } else {
      this.sequences.push(finalized);
    }
    this.pruneSequences();
    this.activeSequence = null;
    return finalized;
  }

  private pruneSequences(): void {
    const maxRetained = 20;
    if (this.sequences.length > maxRetained) {
      const removed = this.sequences.splice(0, this.sequences.length - maxRetained);
      for (const rem of removed) {
        this.sequenceEventsMap.delete(rem.sequenceId);
      }
    }
  }

  private openSequence(
    event: CanonicalEvent,
    possessionId: string,
    stateVersion: number,
  ): EventSequenceRecord {
    const seqId = `seq-${String(this.nextSeqNum++).padStart(3, '0')}`;
    const corridors: CanonicalCorridor[] =
      event.corridor !== 'Indeterminado' ? [event.corridor] : [];

    const seq: EventSequenceRecord = {
      sequenceId: seqId,
      matchId: this.metadata.matchId,
      possessionId,
      teamId: event.teamId,
      teamName: event.teamName,
      participantIds: event.athleteId ? [event.athleteId] : [],
      participantNames: event.athleteName ? [event.athleteName] : [],
      eventIds: [event.sourceEventId],
      eventSequences: [event.sequence],
      startClock: event.clockDisplay,
      endClock: event.clockDisplay,
      startSeconds: event.totalSeconds,
      endSeconds: event.totalSeconds,
      durationSeconds: 0,
      possessionState: 'ATIVA',
      startZone: event.zone,
      endZone: event.zone,
      corridorsUsed: corridors,
      sequenceType: 'INCOMPLETA',
      result: 'EM_ANDAMENTO',
      stats: {
        eventCount: 1,
        passSequences: event.type === 'PASS_SEQUENCE' ? 1 : 0,
        shots:
          event.type === 'SHOT_SAVED' ||
          event.type === 'SHOT_OFF_TARGET' ||
          event.type === 'GOAL'
            ? 1
            : 0,
        xgTotal: event.xg,
        territorialGain: event.hasCoordinates ? 0 : null,
      },
      isComplete: false,
      confidence: event.hasCoordinates ? 'MEDIA' : 'BAIXA',
      confidenceScore: event.hasCoordinates ? 0.68 : 0.42,
      evidence: {} as ContextualEvidence,
    };

    this.sequenceEventsMap.set(seqId, [event]);
    seq.sequenceType = this.classifySequence([event], seq.stats.territorialGain, 'EM_ANDAMENTO', false);
    seq.evidence = this.buildEvidence(seq, [event], stateVersion);
    this.sequences.push(seq);
    this.pruneSequences();
    this.activeSequence = seq;
    return seq;
  }

  update(
    event: CanonicalEvent,
    nextState: CanonicalMatchState,
    activePossession: PossessionRecord | null,
  ): {
    operation: 'SEQUENCE_CREATED' | 'SEQUENCE_UPDATED' | 'SEQUENCE_CLOSED';
    currentSequence: EventSequenceRecord | null;
    closedSequence: EventSequenceRecord | null;
  } {
    if (this.processedEventIds.has(event.sourceEventId)) {
      return {
        operation: 'SEQUENCE_UPDATED',
        currentSequence: this.getActiveSequence(),
        closedSequence: null,
      };
    }
    this.processedEventIds.add(event.sourceEventId);

    const possessionId = activePossession?.possessionId ?? `pos-ext-${nextState.stateVersion}`;
    let closedSequence: EventSequenceRecord | null = null;

    // Intervalo / Fim de jogo encerram sequência ativa
    if (event.type === 'HALFTIME' || event.type === 'FULLTIME') {
      if (this.activeSequence) {
        closedSequence = this.finalizeActive(event, 'INDETERMINADO', 'ENCERRADA', nextState.stateVersion);
      }
      return {
        operation: 'SEQUENCE_CLOSED',
        currentSequence: closedSequence,
        closedSequence,
      };
    }

    // Faltas ou cartões interrompem sequência em curso
    if (event.type === 'FOUL' || event.type === 'YELLOW_CARD') {
      if (this.activeSequence) {
        const prevEvents = this.sequenceEventsMap.get(this.activeSequence.sequenceId) ?? [];
        const gain = this.computeTerritorialGain(prevEvents);
        const wasTransition =
          prevEvents.some((e) => e.type === 'RECOVERY') && (gain === null || gain >= 10);
        closedSequence = this.finalizeActive(
          event,
          wasTransition ? 'TRANSICAO_INTERROMPIDA' : 'INTERROMPIDA_POR_FALTA',
          'INTERROMPIDA',
          nextState.stateVersion,
        );
        return {
          operation: 'SEQUENCE_CLOSED',
          currentSequence: closedSequence,
          closedSequence,
        };
      }
      const solo = this.openSequence(event, possessionId, nextState.stateVersion);
      const done = this.finalizeActive(event, 'INTERROMPIDA_POR_FALTA', 'INTERROMPIDA', nextState.stateVersion);
      return {
        operation: 'SEQUENCE_CLOSED',
        currentSequence: done ?? solo,
        closedSequence: done,
      };
    }

    // Troca de equipe em posse -> encerra sequência anterior (transição interrompida ou perda de posse)
    if (this.activeSequence && this.activeSequence.teamId !== event.teamId) {
      const prevEvents = this.sequenceEventsMap.get(this.activeSequence.sequenceId) ?? [];
      const gain = this.computeTerritorialGain(prevEvents);
      const wasTransition =
        prevEvents.some((e) => e.type === 'RECOVERY') &&
        ((gain !== null && gain >= 10) ||
          (prevEvents.length >= 2 && prevEvents.some((e) => e.zone === 'Terço Final')));

      closedSequence = this.finalizeActive(
        event,
        wasTransition ? 'TRANSICAO_INTERROMPIDA' : 'PERDA_DE_POSSE',
        'ENCERRADA',
        nextState.stateVersion,
      );
    }

    // Nova sequência se não houver ativa ou mudou posse
    let operation: 'SEQUENCE_CREATED' | 'SEQUENCE_UPDATED' | 'SEQUENCE_CLOSED' = 'SEQUENCE_UPDATED';
    if (!this.activeSequence || this.activeSequence.possessionId !== possessionId) {
      if (this.activeSequence && this.activeSequence.possessionId !== possessionId) {
        closedSequence = this.finalizeActive(event, 'INDETERMINADO', 'ENCERRADA', nextState.stateVersion);
      }
      this.openSequence(event, possessionId, nextState.stateVersion);
      operation = 'SEQUENCE_CREATED';
    } else {
      // Atualiza sequência ativa incrementalmente
      const seqEvents = this.sequenceEventsMap.get(this.activeSequence.sequenceId) ?? [];
      seqEvents.push(event);
      this.sequenceEventsMap.set(this.activeSequence.sequenceId, seqEvents);

      if (event.athleteId && !this.activeSequence.participantIds.includes(event.athleteId)) {
        this.activeSequence.participantIds.push(event.athleteId);
      }
      if (event.athleteName && !this.activeSequence.participantNames.includes(event.athleteName)) {
        this.activeSequence.participantNames.push(event.athleteName);
      }
      if (
        event.corridor !== 'Indeterminado' &&
        !this.activeSequence.corridorsUsed.includes(event.corridor)
      ) {
        this.activeSequence.corridorsUsed.push(event.corridor);
      }
      if (event.zone !== 'Indeterminada') {
        this.activeSequence.endZone = event.zone;
      }

      this.activeSequence.eventIds.push(event.sourceEventId);
      this.activeSequence.eventSequences.push(event.sequence);
      this.activeSequence.endClock = event.clockDisplay;
      this.activeSequence.endSeconds = event.totalSeconds;
      this.activeSequence.durationSeconds = Math.max(
        0,
        event.totalSeconds - this.activeSequence.startSeconds,
      );
      this.activeSequence.stats.eventCount += 1;
      if (event.type === 'PASS_SEQUENCE') {
        this.activeSequence.stats.passSequences += 1;
      }
      if (
        event.type === 'SHOT_SAVED' ||
        event.type === 'SHOT_OFF_TARGET' ||
        event.type === 'GOAL'
      ) {
        this.activeSequence.stats.shots += 1;
      }
      this.activeSequence.stats.xgTotal = Number(
        (this.activeSequence.stats.xgTotal + event.xg).toFixed(2),
      );
      const gain = this.computeTerritorialGain(seqEvents);
      this.activeSequence.stats.territorialGain = gain;
      this.activeSequence.sequenceType = this.classifySequence(seqEvents, gain, 'EM_ANDAMENTO', false);
      const ev = this.buildEvidence(this.activeSequence, seqEvents, nextState.stateVersion);
      this.activeSequence.confidence = ev.confidence;
      this.activeSequence.confidenceScore = ev.confidenceScore;
      this.activeSequence.evidence = ev;
    }

    // Eventos terminais que fecham a sequência atual
    if (event.type === 'GOAL') {
      const closed = this.finalizeActive(event, 'GOL', 'ENCERRADA', nextState.stateVersion);
      return { operation: 'SEQUENCE_CLOSED', currentSequence: closed, closedSequence: closed };
    }
    if (event.type === 'SHOT_SAVED') {
      const closed = this.finalizeActive(
        event,
        'FINALIZACAO_DEFENDIDA',
        'ENCERRADA',
        nextState.stateVersion,
      );
      return { operation: 'SEQUENCE_CLOSED', currentSequence: closed, closedSequence: closed };
    }
    if (event.type === 'SHOT_OFF_TARGET') {
      const closed = this.finalizeActive(
        event,
        'FINALIZACAO_FORA',
        'ENCERRADA',
        nextState.stateVersion,
      );
      return { operation: 'SEQUENCE_CLOSED', currentSequence: closed, closedSequence: closed };
    }
    if (event.type === 'CORNER') {
      const closed = this.finalizeActive(
        event,
        'ESCANTEIO_CONQUISTADO',
        'INTERROMPIDA',
        nextState.stateVersion,
      );
      return { operation: 'SEQUENCE_CLOSED', currentSequence: closed, closedSequence: closed };
    }

    return {
      operation,
      currentSequence: this.getActiveSequence(),
      closedSequence,
    };
  }
}
