import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  ConfidenceLevel,
  ContextualEvidence,
  EventSequenceRecord,
  PatternClassificationStatus,
  PossessionRecord,
  TacticalPatternRecord,
  TacticalPatternType,
  TerritorialAnalysis,
} from '../../../src/types/intelligence.js';

export class TacticalPatternDetectionEngine {
  private readonly metadata: CanonicalMatchMetadata;
  private detectedPatterns: TacticalPatternRecord[] = [];
  private nextPatternNum = 1;
  private lastTacticalShiftByTeam = new Map<string, CanonicalEvent>();

  constructor(metadata: CanonicalMatchMetadata) {
    this.metadata = metadata;
  }

  reset(): void {
    this.detectedPatterns = [];
    this.nextPatternNum = 1;
    this.lastTacticalShiftByTeam.clear();
  }

  getPatterns(): TacticalPatternRecord[] {
    return this.detectedPatterns.map((p) => ({ ...p }));
  }

  private toAttackingX(event: CanonicalEvent): number | null {
    if (!event.hasCoordinates || event.x === null || this.metadata.attackOrientationKnown === false) {
      return null;
    }
    return event.teamId === this.metadata.homeTeam.id ? event.x : 100 - event.x;
  }

  private pushPattern(pattern: TacticalPatternRecord): void {
    const existingIdx = this.detectedPatterns.findIndex(
      (p) =>
        p.patternType === pattern.patternType &&
        p.teamId === pattern.teamId &&
        p.sequenceId !== undefined &&
        p.sequenceId === pattern.sequenceId,
    );
    if (existingIdx >= 0) {
      this.detectedPatterns[existingIdx] = pattern;
    } else {
      this.detectedPatterns.push(pattern);
      if (this.detectedPatterns.length > 18) {
        this.detectedPatterns.shift();
      }
    }
  }

  private createPattern(
    params: {
      teamId: string;
      teamName: string;
      category: TacticalPatternRecord['category'];
      patternType: TacticalPatternType;
      startTimestamp: string;
      endTimestamp: string;
      eventReferences: string[];
      sourceSequences: number[];
      sequenceId?: string;
      stateVersion: number;
      rule: string;
      confidence: ConfidenceLevel;
      confidenceScore: number;
      confidenceBasis: string;
      status: PatternClassificationStatus;
      metricsUsed: Record<string, string | number>;
      limitation?: string;
    },
  ): TacticalPatternRecord {
    const patternId = `pat-${String(this.nextPatternNum++).padStart(3, '0')}`;
    const evidence: ContextualEvidence = {
      evidenceId: `ev-${patternId}-v${params.stateVersion}`,
      matchId: this.metadata.matchId,
      stateVersion: params.stateVersion,
      sourceEventIds: params.eventReferences,
      sourceSequences: params.sourceSequences,
      sequenceId: params.sequenceId,
      metricsUsed: params.metricsUsed,
      classificationRule: params.rule,
      confidence: params.confidence,
      confidenceScore: params.confidenceScore,
      confidenceBasis: params.confidenceBasis,
      limitation: params.limitation,
      factCheckStatus: params.status === 'REJECTED' ? 'FLAGGED' : 'VERIFIED',
    };

    return {
      patternId,
      matchId: this.metadata.matchId,
      teamId: params.teamId,
      teamName: params.teamName,
      category: params.category,
      patternType: params.patternType,
      startTimestamp: params.startTimestamp,
      endTimestamp: params.endTimestamp,
      eventReferences: params.eventReferences,
      sequenceId: params.sequenceId,
      evidence,
      confidence: params.confidence,
      confidenceScore: params.confidenceScore,
      classificationStatus: params.status,
    };
  }

  detect(params: {
    event: CanonicalEvent;
    nextState: CanonicalMatchState;
    territorial: TerritorialAnalysis;
    currentSequence: EventSequenceRecord | null;
    closedSequence: EventSequenceRecord | null;
    possessionHistory: PossessionRecord[];
    activePossession: PossessionRecord | null;
  }): {
    newlyEvaluated: TacticalPatternRecord[];
    allPatterns: TacticalPatternRecord[];
  } {
    const {
      event,
      nextState,
      territorial,
      currentSequence,
      closedSequence,
      possessionHistory,
    } = params;
    const newlyEvaluated: TacticalPatternRecord[] = [];
    const targetSeq = closedSequence ?? currentSequence;

    if (event.type === 'TACTICAL_SHIFT') {
      this.lastTacticalShiftByTeam.set(event.teamId, event);
    }

    // 1. Padrões Defensivos em Recuperação e Pressão
    if (event.type === 'RECOVERY') {
      const atkX = this.toAttackingX(event);

      if (!event.hasCoordinates || atkX === null) {
        const inconclusive = this.createPattern({
          teamId: event.teamId,
          teamName: event.teamName,
          category: 'DEFENSIVO',
          patternType: 'PRESSAO_ALTA',
          startTimestamp: event.clockDisplay,
          endTimestamp: event.clockDisplay,
          eventReferences: [event.sourceEventId],
          sourceSequences: [event.sequence],
          sequenceId: targetSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'PRESSAO_ALTA requer coordenadas válidas e orientação de ataque conhecida.',
          confidence: 'INDETERMINADA',
          confidenceScore: 0.35,
          confidenceBasis: 'Critério explícito: ausência de posição espacial impede inferir altura da pressão.',
          status: 'INCONCLUSIVE',
          metricsUsed: { hasCoordinates: 0 },
          limitation: 'Sem coordenadas para distinguir pressão alta de recuperação recuada.',
        });
        this.pushPattern(inconclusive);
        newlyEvaluated.push(inconclusive);
      } else if (atkX >= 67) {
        const highPress = this.createPattern({
          teamId: event.teamId,
          teamName: event.teamName,
          category: 'DEFENSIVO',
          patternType: 'PRESSAO_ALTA',
          startTimestamp: event.clockDisplay,
          endTimestamp: event.clockDisplay,
          eventReferences: [event.sourceEventId],
          sourceSequences: [event.sequence],
          sequenceId: targetSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'PRESSAO_ALTA: recuperação no terço ofensivo (attackingX >= 67).',
          confidence: 'ALTA',
          confidenceScore: 0.88,
          confidenceBasis: 'Recuperação localizada diretamente no terço ofensivo do adversário.',
          status: 'CONFIRMED',
          metricsUsed: { attackingX: atkX },
        });
        this.pushPattern(highPress);
        newlyEvaluated.push(highPress);
      } else if (atkX >= 55 && this.lastTacticalShiftByTeam.has(event.teamId)) {
        const shiftEv = this.lastTacticalShiftByTeam.get(event.teamId)!;
        const highPressProb = this.createPattern({
          teamId: event.teamId,
          teamName: event.teamName,
          category: 'DEFENSIVO',
          patternType: 'PRESSAO_ALTA',
          startTimestamp: shiftEv.clockDisplay,
          endTimestamp: event.clockDisplay,
          eventReferences: [shiftEv.sourceEventId, event.sourceEventId],
          sourceSequences: [shiftEv.sequence, event.sequence],
          sequenceId: targetSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'PRESSAO_ALTA provável: TACTICAL_SHIFT prévio + recuperação avançada (attackingX >= 55).',
          confidence: 'MEDIA',
          confidenceScore: 0.72,
          confidenceBasis: 'Correlação temporal com ajuste tático e retomada no campo de ataque.',
          status: 'PROBABLE',
          metricsUsed: { attackingX: atkX },
        });
        this.pushPattern(highPressProb);
        newlyEvaluated.push(highPressProb);
      } else if (atkX < 34) {
        const defRec = this.createPattern({
          teamId: event.teamId,
          teamName: event.teamName,
          category: 'DEFENSIVO',
          patternType: 'RECUPERACAO_CAMPO_DEFENSIVO',
          startTimestamp: event.clockDisplay,
          endTimestamp: event.clockDisplay,
          eventReferences: [event.sourceEventId],
          sourceSequences: [event.sequence],
          sequenceId: targetSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'RECUPERACAO_CAMPO_DEFENSIVO: retomada com attackingX < 34.',
          confidence: 'ALTA',
          confidenceScore: 0.9,
          confidenceBasis: 'Coordenadas posicionam a retomada no primeiro terço defensivo.',
          status: 'CONFIRMED',
          metricsUsed: { attackingX: atkX },
        });
        this.pushPattern(defRec);
        newlyEvaluated.push(defRec);
      }

      // Pressão após perda: mesma equipe recuperou em <= 45s após ter perdido a posse
      const lastLostBySameTeam = [...possessionHistory]
        .reverse()
        .find((p) => p.teamId === event.teamId && p.outcome === 'PERDA_DE_POSSE');
      if (
        lastLostBySameTeam &&
        event.totalSeconds - lastLostBySameTeam.endSeconds <= 45 &&
        atkX !== null &&
        atkX >= 45
      ) {
        const counterPress = this.createPattern({
          teamId: event.teamId,
          teamName: event.teamName,
          category: 'DEFENSIVO',
          patternType: 'PRESSAO_APOS_PERDA',
          startTimestamp: lastLostBySameTeam.endClock,
          endTimestamp: event.clockDisplay,
          eventReferences: [
            lastLostBySameTeam.eventIds[lastLostBySameTeam.eventIds.length - 1],
            event.sourceEventId,
          ],
          sourceSequences: [event.sequence],
          sequenceId: targetSeq?.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'PRESSAO_APOS_PERDA: retomada <= 45s após perda anterior em attackingX >= 45.',
          confidence: 'MEDIA',
          confidenceScore: 0.74,
          confidenceBasis: 'Janela curta (<= 45s) entre perda e recuperação avançada.',
          status: 'PROBABLE',
          metricsUsed: {
            elapsedSinceLoss: event.totalSeconds - lastLostBySameTeam.endSeconds,
            attackingX: atkX,
          },
        });
        this.pushPattern(counterPress);
        newlyEvaluated.push(counterPress);
      }
    }

    // 2. Recuo Territorial
    if (territorial.progressionType === 'RECUO_TERRITORIAL') {
      const retreat = this.createPattern({
        teamId: event.teamId,
        teamName: event.teamName,
        category: 'DEFENSIVO',
        patternType: 'RECUO_DEFENSIVO',
        startTimestamp: event.clockDisplay,
        endTimestamp: event.clockDisplay,
        eventReferences: [event.sourceEventId],
        sourceSequences: [event.sequence],
        sequenceId: targetSeq?.sequenceId,
        stateVersion: nextState.stateVersion,
        rule: 'RECUO_DEFENSIVO: variação espacial <= -8 unidades em direção à própria meta.',
        confidence: 'MEDIA',
        confidenceScore: 0.7,
        confidenceBasis: 'Delta espacial negativo comprovado pelas coordenadas.',
        status: 'CONFIRMED',
        metricsUsed: { attackingDelta: territorial.attackingDelta ?? 0 },
      });
      this.pushPattern(retreat);
      newlyEvaluated.push(retreat);
    }

    // 3. Padrões Ofensivos e de Transição baseados na sequência
    if (targetSeq) {
      const gain = targetSeq.stats.territorialGain;
      const hasShot = targetSeq.stats.shots > 0;

      if (targetSeq.sequenceType === 'CIRCULACAO_SEM_PROGRESSAO') {
        const circ = this.createPattern({
          teamId: targetSeq.teamId,
          teamName: targetSeq.teamName,
          category: 'OFENSIVO',
          patternType: 'CIRCULACAO_DE_BOLA',
          startTimestamp: targetSeq.startClock,
          endTimestamp: targetSeq.endClock,
          eventReferences: targetSeq.eventIds,
          sourceSequences: targetSeq.eventSequences,
          sequenceId: targetSeq.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'CIRCULACAO_DE_BOLA: passes sem progressão vertical significativa (ganho < 10) e sem finalização.',
          confidence: targetSeq.confidence,
          confidenceScore: 0.85,
          confidenceBasis: 'Variação territorial insuficiente para caracterizar ataque vertical.',
          status: 'CONFIRMED',
          metricsUsed: {
            territorialGain: gain ?? 'INDETERMINADO',
            passes: targetSeq.stats.passSequences,
          },
        });
        this.pushPattern(circ);
        newlyEvaluated.push(circ);
      }

      if (
        (targetSeq.sequenceType === 'TRANSICAO_OFENSIVA' ||
          targetSeq.sequenceType === 'CONTRA_ATAQUE_CONCLUIDO') &&
        gain !== null &&
        gain >= 10
      ) {
        const pType: TacticalPatternType =
          targetSeq.sequenceType === 'CONTRA_ATAQUE_CONCLUIDO'
            ? 'CONTRA_ATAQUE_CONCLUIDO'
            : targetSeq.durationSeconds <= 30 && gain >= 18 && !targetSeq.isComplete
              ? 'CONTRA_ATAQUE_POTENCIAL'
              : 'TRANSICAO_OFENSIVA';

        const transPattern = this.createPattern({
          teamId: targetSeq.teamId,
          teamName: targetSeq.teamName,
          category: 'TRANSICAO',
          patternType: pType,
          startTimestamp: targetSeq.startClock,
          endTimestamp: targetSeq.endClock,
          eventReferences: targetSeq.eventIds,
          sourceSequences: targetSeq.eventSequences,
          sequenceId: targetSeq.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: `${pType}: retomada seguida de ganho territorial >= 10 unidades.`,
          confidence: 'ALTA',
          confidenceScore: 0.86,
          confidenceBasis: 'Continuidade entre recuperação e avanço territorial em coordenadas.',
          status: 'CONFIRMED',
          metricsUsed: { territorialGain: gain, durationSeconds: targetSeq.durationSeconds },
        });
        this.pushPattern(transPattern);
        newlyEvaluated.push(transPattern);
      }

      if (targetSeq.result === 'TRANSICAO_INTERROMPIDA') {
        const interrupted = this.createPattern({
          teamId: targetSeq.teamId,
          teamName: targetSeq.teamName,
          category: 'TRANSICAO',
          patternType: 'TRANSICAO_INTERROMPIDA',
          startTimestamp: targetSeq.startClock,
          endTimestamp: targetSeq.endClock,
          eventReferences: targetSeq.eventIds,
          sourceSequences: targetSeq.eventSequences,
          sequenceId: targetSeq.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'TRANSICAO_INTERROMPIDA: transição ofensiva encerrada por falta ou perda antes da finalização.',
          confidence: 'ALTA',
          confidenceScore: 0.86,
          confidenceBasis: 'Sequência encerrada sem finalização após mudança de posse ou falta.',
          status: 'CONFIRMED',
          metricsUsed: { shots: targetSeq.stats.shots },
        });
        this.pushPattern(interrupted);
        newlyEvaluated.push(interrupted);
      }

      if (hasShot) {
        const attackShot = this.createPattern({
          teamId: targetSeq.teamId,
          teamName: targetSeq.teamName,
          category: 'OFENSIVO',
          patternType: 'ATAQUE_COM_FINALIZACAO',
          startTimestamp: targetSeq.startClock,
          endTimestamp: targetSeq.endClock,
          eventReferences: targetSeq.eventIds,
          sourceSequences: targetSeq.eventSequences,
          sequenceId: targetSeq.sequenceId,
          stateVersion: nextState.stateVersion,
          rule: 'ATAQUE_COM_FINALIZACAO: sequência concluída com SHOT_SAVED, SHOT_OFF_TARGET ou GOAL.',
          confidence: 'ALTA',
          confidenceScore: 0.92,
          confidenceBasis: 'Evento terminal de finalização confirmado no modelo canônico.',
          status: 'CONFIRMED',
          metricsUsed: { shots: targetSeq.stats.shots, xgTotal: targetSeq.stats.xgTotal },
        });
        this.pushPattern(attackShot);
        newlyEvaluated.push(attackShot);
      }

      // Ataque por corredor ou progressão central quando há entrada no terço final ou ganho >= 10
      if (
        (targetSeq.endZone === 'Terço Final' || (gain !== null && gain >= 10)) &&
        targetSeq.corridorsUsed.length > 0
      ) {
        const lastCorridor = targetSeq.corridorsUsed[targetSeq.corridorsUsed.length - 1];
        const corridorPattern: TacticalPatternType | null =
          lastCorridor === 'Esquerda'
            ? 'ATAQUE_CORREDOR_ESQUERDO'
            : lastCorridor === 'Direita'
              ? 'ATAQUE_CORREDOR_DIREITO'
              : lastCorridor === 'Centro'
                ? 'PROGRESSAO_CENTRAL'
                : null;
        if (corridorPattern) {
          const corrPat = this.createPattern({
            teamId: targetSeq.teamId,
            teamName: targetSeq.teamName,
            category: 'OFENSIVO',
            patternType: corridorPattern,
            startTimestamp: targetSeq.startClock,
            endTimestamp: targetSeq.endClock,
            eventReferences: targetSeq.eventIds,
            sourceSequences: targetSeq.eventSequences,
            sequenceId: targetSeq.sequenceId,
            stateVersion: nextState.stateVersion,
            rule: `${corridorPattern}: sequência com ganho territorial ou chegada ao terço final pelo corredor ${lastCorridor}.`,
            confidence: 'ALTA',
            confidenceScore: 0.84,
            confidenceBasis: 'Coordenadas Y e zona final confirmam utilização do corredor.',
            status: 'CONFIRMED',
            metricsUsed: {
              territorialGain: gain ?? 'INDETERMINADO',
              corredores: targetSeq.corridorsUsed.join(','),
            },
          });
          this.pushPattern(corrPat);
          newlyEvaluated.push(corrPat);
        }
      }
    }

    if (event.type === 'FOUL' || event.type === 'YELLOW_CARD') {
      const inter = this.createPattern({
        teamId: event.teamId,
        teamName: event.teamName,
        category: 'DEFENSIVO',
        patternType: 'INTERRUPCAO_DE_PROGRESSAO',
        startTimestamp: event.clockDisplay,
        endTimestamp: event.clockDisplay,
        eventReferences: [event.sourceEventId],
        sourceSequences: [event.sequence],
        sequenceId: closedSequence?.sequenceId ?? targetSeq?.sequenceId,
        stateVersion: nextState.stateVersion,
        rule: 'INTERRUPCAO_DE_PROGRESSAO: infração disciplinar ou falta interrompendo posse em curso.',
        confidence: 'ALTA',
        confidenceScore: 0.86,
        confidenceBasis: 'Evento de falta/cartão encerrou a sequência ativa.',
        status: 'CONFIRMED',
        metricsUsed: { eventType: event.type },
      });
      this.pushPattern(inter);
      newlyEvaluated.push(inter);
    }

    return {
      newlyEvaluated,
      allPatterns: this.getPatterns(),
    };
  }
}
