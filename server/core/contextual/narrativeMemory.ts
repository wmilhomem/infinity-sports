import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  ContextualMemoryItem,
  ContextualNarrativeMemorySnapshot,
  EventSequenceRecord,
  MemoryEntryCategory,
  PossessionRecord,
  RecurrentPlayerSummary,
  TacticalPatternRecord,
  TerritorialAnalysis,
} from '../../../src/types/intelligence.js';

interface PlayerAccumulator {
  athleteId: string;
  athleteName: string;
  teamId: string;
  teamName: string;
  offensiveActions: number;
  totalActions: number;
  sequenceIds: Set<string>;
}

export class ContextualNarrativeMemory {
  private readonly metadata: CanonicalMatchMetadata;
  private readonly maxItems: number;
  private items: ContextualMemoryItem[] = [];
  private nextItemNum = 1;

  private players = new Map<string, PlayerAccumulator>();
  private countedAttackSequenceIds = new Set<string>();
  private homeAttackSequences = 0;
  private awayAttackSequences = 0;
  private homeHighRecoveries = 0;
  private awayHighRecoveries = 0;
  private lastTacticalShift = new Map<string, { clock: string; sequence: number; eventId: string }>();
  private postShiftEventsCount = new Map<string, number>();

  constructor(metadata: CanonicalMatchMetadata, maxItems = 20) {
    this.metadata = metadata;
    this.maxItems = maxItems;
  }

  reset(): void {
    this.items = [];
    this.nextItemNum = 1;
    this.players.clear();
    this.countedAttackSequenceIds.clear();
    this.homeAttackSequences = 0;
    this.awayAttackSequences = 0;
    this.homeHighRecoveries = 0;
    this.awayHighRecoveries = 0;
    this.lastTacticalShift.clear();
    this.postShiftEventsCount.clear();
  }

  private markCategoryTeamStale(category: MemoryEntryCategory, teamId?: string): void {
    for (const item of this.items) {
      if (
        item.category === category &&
        (teamId === undefined || item.teamId === teamId) &&
        item.scope === 'ATUAL'
      ) {
        item.scope = 'HISTORICO';
        item.isStale = true;
      }
    }
  }

  private addItem(entry: Omit<ContextualMemoryItem, 'id' | 'matchId'>): void {
    // Evita inserir duplicata exata consecutiva
    const duplicate = this.items.find(
      (i) =>
        i.category === entry.category &&
        i.statement === entry.statement &&
        i.stateVersion === entry.stateVersion,
    );
    if (duplicate) return;

    const item: ContextualMemoryItem = {
      id: `mem-${String(this.nextItemNum++).padStart(3, '0')}`,
      matchId: this.metadata.matchId,
      ...entry,
    };

    this.items.push(item);
    if (this.items.length > this.maxItems) {
      this.items.splice(0, this.items.length - this.maxItems);
    }
  }

  private buildTeamComparisonSummary(): string {
    const home = this.metadata.homeTeam.shortCode;
    const away = this.metadata.awayTeam.shortCode;
    return `${home}: ${this.homeAttackSequences} seq. ofensivas / ${this.homeHighRecoveries} retomadas altas · ${away}: ${this.awayAttackSequences} seq. ofensivas / ${this.awayHighRecoveries} retomadas altas.`;
  }

  update(params: {
    event: CanonicalEvent;
    nextState: CanonicalMatchState;
    territorial: TerritorialAnalysis;
    activeSequence: EventSequenceRecord | null;
    closedSequence: EventSequenceRecord | null;
    activePossession: PossessionRecord | null;
    newlyEvaluatedPatterns: TacticalPatternRecord[];
  }): ContextualNarrativeMemorySnapshot {
    const {
      event,
      nextState,
      territorial,
      activeSequence,
      closedSequence,
      newlyEvaluatedPatterns,
    } = params;

    const targetSeq = closedSequence ?? activeSequence;
    const isHome = event.teamId === this.metadata.homeTeam.id;

    // Ao mudar de período (HALFTIME / 2º tempo KICKOFF), contexto recente anterior vira HISTORICO
    if (event.type === 'HALFTIME' || (event.type === 'KICKOFF' && event.period === 2)) {
      for (const item of this.items) {
        if (item.scope === 'ATUAL') {
          item.scope = 'HISTORICO';
        }
      }
    }

    // 1. Rastreamento fiel de jogador recorrente (somente quando athleteId está presente no feed)
    if (event.athleteId && event.athleteName) {
      const existing = this.players.get(event.athleteId) ?? {
        athleteId: event.athleteId,
        athleteName: event.athleteName,
        teamId: event.teamId,
        teamName: event.teamName,
        offensiveActions: 0,
        totalActions: 0,
        sequenceIds: new Set<string>(),
      };
      existing.totalActions += 1;
      const isOffensiveAction =
        event.type === 'PASS_SEQUENCE' ||
        event.type === 'SHOT_SAVED' ||
        event.type === 'SHOT_OFF_TARGET' ||
        event.type === 'GOAL' ||
        event.type === 'CORNER' ||
        (event.type === 'RECOVERY' && territorial.currentZone === 'Terço Final');
      if (isOffensiveAction) {
        existing.offensiveActions += 1;
      }
      if (targetSeq) {
        existing.sequenceIds.add(targetSeq.sequenceId);
      }
      this.players.set(event.athleteId, existing);

      if (existing.offensiveActions >= 2 && existing.sequenceIds.size >= 2) {
        this.markCategoryTeamStale('TENDENCIA_ESTATISTICA', event.teamId);
        this.addItem({
          category: 'TENDENCIA_ESTATISTICA',
          scope: 'ATUAL',
          teamId: event.teamId,
          teamName: event.teamName,
          athleteId: existing.athleteId,
          athleteName: existing.athleteName,
          statement: `${existing.athleteName} participou de ${existing.offensiveActions} ações ofensivas em ${existing.sequenceIds.size} sequências distintas de ${existing.teamName}.`,
          sourceEventIds: [event.sourceEventId],
          stateVersion: nextState.stateVersion,
          isStale: false,
          confidence: 'ALTA',
        });
      }
    }

    // 2. Contabilização de sequências ofensivas e retomadas altas por equipe
    if (
      targetSeq &&
      !this.countedAttackSequenceIds.has(targetSeq.sequenceId) &&
      (targetSeq.sequenceType === 'ATAQUE_ORGANIZADO' ||
        targetSeq.sequenceType === 'TRANSICAO_OFENSIVA' ||
        targetSeq.sequenceType === 'CONTRA_ATAQUE_CONCLUIDO' ||
        targetSeq.stats.shots > 0 ||
        targetSeq.endZone === 'Terço Final')
    ) {
      this.countedAttackSequenceIds.add(targetSeq.sequenceId);
      if (isHome) {
        this.homeAttackSequences += 1;
      } else {
        this.awayAttackSequences += 1;
      }
    }

    if (event.type === 'RECOVERY' && territorial.orientationKnown && territorial.currentZone === 'Terço Final') {
      if (isHome) {
        this.homeHighRecoveries += 1;
      } else {
        this.awayHighRecoveries += 1;
      }
    }

    // 3. Registro de fatos observados em acontecimentos-chave
    if (event.type === 'GOAL') {
      this.markCategoryTeamStale('FATO_OBSERVADO', event.teamId);
      this.addItem({
        category: 'FATO_OBSERVADO',
        scope: 'ATUAL',
        teamId: event.teamId,
        teamName: event.teamName,
        athleteId: event.athleteId,
        athleteName: event.athleteName,
        statement: `Aos ${event.clockDisplay}, ${event.athleteName ?? event.teamName} concluiu sequência (${targetSeq?.sequenceId ?? 'direta'}) em gol no setor ${event.zone}.`,
        sourceEventIds: targetSeq ? [...targetSeq.eventIds] : [event.sourceEventId],
        stateVersion: nextState.stateVersion,
        isStale: false,
        confidence: 'ALTA',
      });
    } else if (closedSequence && closedSequence.result === 'TRANSICAO_INTERROMPIDA') {
      this.addItem({
        category: 'FATO_OBSERVADO',
        scope: 'ATUAL',
        teamId: closedSequence.teamId,
        teamName: closedSequence.teamName,
        statement: `Sequência ${closedSequence.sequenceId} (${closedSequence.teamName}) encerrada como transição interrompida antes da finalização.`,
        sourceEventIds: [...closedSequence.eventIds],
        stateVersion: nextState.stateVersion,
        isStale: false,
        confidence: closedSequence.confidence,
      });
    }

    // 4. Tendência estatística de corredor dominante (somente com >= 3 ações no corredor)
    const teamCorr = isHome
      ? territorial.corridorOccupancy.home
      : territorial.corridorOccupancy.away;
    if (
      territorial.currentCorridor !== 'Indeterminado' &&
      teamCorr[territorial.currentCorridor] >= 3
    ) {
      this.markCategoryTeamStale('TENDENCIA_ESTATISTICA', event.teamId);
      this.addItem({
        category: 'TENDENCIA_ESTATISTICA',
        scope: 'ATUAL',
        teamId: event.teamId,
        teamName: event.teamName,
        statement: `${event.teamName} concentra ${teamCorr[territorial.currentCorridor]} ações registradas pelo corredor ${territorial.currentCorridor}.`,
        sourceEventIds: [event.sourceEventId],
        stateVersion: nextState.stateVersion,
        isStale: false,
        confidence: 'MEDIA',
      });
    }

    // 5. Padrões detectados vs informações não confirmadas
    for (const pat of newlyEvaluatedPatterns) {
      if (pat.classificationStatus === 'INCONCLUSIVE' || pat.classificationStatus === 'REJECTED') {
        this.addItem({
          category: 'NAO_CONFIRMADO',
          scope: 'ATUAL',
          teamId: pat.teamId,
          teamName: pat.teamName,
          statement: `Padrão ${pat.patternType} não confirmado (${pat.classificationStatus}): ${pat.evidence.limitation ?? pat.evidence.confidenceBasis}`,
          sourceEventIds: [...pat.eventReferences],
          stateVersion: nextState.stateVersion,
          isStale: false,
          confidence: pat.confidence,
        });
      } else {
        this.markCategoryTeamStale('PADRAO_DETECTADO', pat.teamId);
        this.addItem({
          category: 'PADRAO_DETECTADO',
          scope: 'ATUAL',
          teamId: pat.teamId,
          teamName: pat.teamName,
          statement: `${pat.teamName}: padrão ${pat.patternType} (${pat.classificationStatus}) entre ${pat.startTimestamp} e ${pat.endTimestamp}.`,
          sourceEventIds: [...pat.eventReferences],
          stateVersion: nextState.stateVersion,
          isStale: false,
          confidence: pat.confidence,
        });
      }
    }

    // 6. Hipótese interpretativa após TACTICAL_SHIFT (sem afirmar causalidade!)
    if (event.type === 'TACTICAL_SHIFT') {
      this.lastTacticalShift.set(event.teamId, {
        clock: event.clockDisplay,
        sequence: event.sequence,
        eventId: event.sourceEventId,
      });
      this.postShiftEventsCount.set(event.teamId, 0);
    } else if (this.lastTacticalShift.has(event.teamId)) {
      const shift = this.lastTacticalShift.get(event.teamId)!;
      const count = (this.postShiftEventsCount.get(event.teamId) ?? 0) + 1;
      this.postShiftEventsCount.set(event.teamId, count);

      if (
        count <= 3 &&
        (event.type === 'RECOVERY' || event.type === 'GOAL' || event.type === 'SHOT_SAVED')
      ) {
        this.markCategoryTeamStale('HIPOTESE_INTERPRETATIVA', event.teamId);
        this.addItem({
          category: 'HIPOTESE_INTERPRETATIVA',
          scope: 'ATUAL',
          teamId: event.teamId,
          teamName: event.teamName,
          statement: `Hipótese interpretativa: após reorganização tática aos ${shift.clock}, observou-se mudança temporal com ação (${event.type}) aos ${event.clockDisplay} — correlação temporal sem causalidade direta comprovada.`,
          sourceEventIds: [shift.eventId, event.sourceEventId],
          stateVersion: nextState.stateVersion,
          isStale: false,
          confidence: 'MEDIA',
        });
      }
    }

    return this.getSnapshot(nextState.stateVersion);
  }

  getSnapshot(stateVersion: number): ContextualNarrativeMemorySnapshot {
    const recurrentPlayers: RecurrentPlayerSummary[] = Array.from(this.players.values())
      .filter((p) => p.offensiveActions >= 2 || (p.sequenceIds.size >= 2 && p.offensiveActions >= 1))
      .sort((a, b) => b.offensiveActions - a.offensiveActions || b.totalActions - a.totalActions)
      .slice(0, 6)
      .map((p) => ({
        athleteId: p.athleteId,
        athleteName: p.athleteName,
        teamId: p.teamId,
        teamName: p.teamName,
        offensiveActions: p.offensiveActions,
        totalActions: p.totalActions,
        sequenceIds: Array.from(p.sequenceIds),
      }));

    return {
      matchId: this.metadata.matchId,
      stateVersion,
      items: this.items.map((i) => ({ ...i })),
      recurrentPlayers,
      teamComparison: {
        homeAttackSequences: this.homeAttackSequences,
        awayAttackSequences: this.awayAttackSequences,
        homeHighRecoveries: this.homeHighRecoveries,
        awayHighRecoveries: this.awayHighRecoveries,
        summary: this.buildTeamComparisonSummary(),
      },
    };
  }
}
