import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  ContextualIntelligenceSnapshot,
  IntelligenceBrief,
} from '../../../src/types/intelligence.js';

export class SportsIntelligenceEngine {
  private readonly metadata: CanonicalMatchMetadata;

  constructor(metadata: CanonicalMatchMetadata) {
    this.metadata = metadata;
  }

  analyzeTransition(
    prevState: CanonicalMatchState,
    event: CanonicalEvent,
    nextState: CanonicalMatchState,
    contextual?: ContextualIntelligenceSnapshot,
  ): IntelligenceBrief {
    const isHome = event.teamId === this.metadata.homeTeam.id;
    const teamMetrics = isHome ? nextState.stats.home : nextState.stats.away;
    const rivalMetrics = isHome ? nextState.stats.away : nextState.stats.home;
    const prevTeamMetrics = isHome ? prevState.stats.home : prevState.stats.away;

    const actor = event.athleteName ? `${event.athleteName} (${event.teamName})` : event.teamName;

    const eventSummary = `${event.clockDisplay} (${event.period}ºT): ${this.describeEventType(event)} envolvendo ${actor} no setor ${event.zone}, corredor ${event.corridor}.`;

    const tacticalInterpretation = this.buildTacticalInterpretation(event, nextState);

    const xgDelta = (teamMetrics.xg - prevTeamMetrics.xg).toFixed(2);
    const teamPressure = teamMetrics?.pressureIndex;
    const rivalPressure = rivalMetrics?.pressureIndex;
    const rivalName = isHome ? this.metadata.awayTeam.name : this.metadata.homeTeam.name;

    let pressureNote = '';
    if (
      typeof teamPressure === 'number' &&
      Number.isFinite(teamPressure) &&
      typeof rivalPressure === 'number' &&
      Number.isFinite(rivalPressure)
    ) {
      const pressureDiff = teamPressure - rivalPressure;
      if (pressureDiff >= 8) {
        pressureNote = ` ${event.teamName} lidera o índice de pressão (${teamPressure} vs ${rivalPressure}).`;
      } else if (pressureDiff <= -8) {
        pressureNote = ` ${rivalName} lidera o índice de pressão (${rivalPressure} vs ${teamPressure}).`;
      } else {
        pressureNote = ` Equilíbrio relativo de pressão (${nextState.stats.home.pressureIndex} vs ${nextState.stats.away.pressureIndex}).`;
      }
    }

    const statisticalDelta = `Placar validado ${this.metadata.homeTeam.shortCode} ${nextState.score.home}–${nextState.score.away} ${this.metadata.awayTeam.shortCode}. Posse ${nextState.possessionPct.home}% / ${nextState.possessionPct.away}%. Finalizações de ${event.teamName}: ${teamMetrics.shots} (${teamMetrics.shotsOnTarget} no alvo), xG acumulado ${teamMetrics.xg.toFixed(2)} (+${xgDelta}).${pressureNote}`;

    const continuityReferences: string[] = [];
    if (prevState.narrativeContinuity.scoringSequence.length > 0) {
      continuityReferences.push(
        `Histórico de gols até aqui: ${prevState.narrativeContinuity.scoringSequence.join(' | ')}`,
      );
    } else {
      continuityReferences.push('Nenhum gol registrado anteriormente nesta partida.');
    }
    if (prevState.narrativeContinuity.lastKeyMoment) {
      continuityReferences.push(
        `Momento anterior: ${prevState.narrativeContinuity.lastKeyMoment}`,
      );
    }

    let sequenceId: string | undefined;
    let contextualSummary: string | undefined;
    if (contextual) {
      const focusSeq =
        contextual.activeSequence ??
        (contextual.sequences.length > 0
          ? contextual.sequences[contextual.sequences.length - 1]
          : null);
      sequenceId = focusSeq?.sequenceId;

      const latestConfirmedPattern = [...contextual.patterns]
        .reverse()
        .find(
          (p) =>
            p.classificationStatus === 'CONFIRMED' || p.classificationStatus === 'PROBABLE',
        );

      const parts: string[] = [];
      if (focusSeq) {
        parts.push(
          `Sequência ${focusSeq.sequenceId}: ${focusSeq.sequenceType} (${focusSeq.result}, ${focusSeq.stats.eventCount} eventos)`,
        );
      }
      if (contextual.territorial.limitation) {
        parts.push(`Limitação espacial: ${contextual.territorial.limitation}`);
      } else {
        parts.push(
          `Território: ${contextual.territorial.progressionType} em ${contextual.territorial.currentZone}`,
        );
      }
      if (latestConfirmedPattern) {
        parts.push(
          `Padrão: ${latestConfirmedPattern.patternType} [${latestConfirmedPattern.classificationStatus}]`,
        );
      }
      contextualSummary = parts.join(' · ');
    }

    const priorityLevel: IntelligenceBrief['priorityLevel'] =
      event.type === 'GOAL' || event.type === 'TACTICAL_SHIFT' || event.type === 'FULLTIME'
        ? 'ALTA'
        : event.type === 'SHOT_SAVED' || event.type === 'YELLOW_CARD' || event.type === 'HALFTIME'
          ? 'MEDIA'
          : 'ROTINA';

    return {
      stateVersion: nextState.stateVersion,
      eventSequence: event.sequence,
      eventSummary,
      tacticalInterpretation,
      statisticalDelta,
      continuityReferences,
      priorityLevel,
      sequenceId,
      contextualSummary,
    };
  }

  private describeEventType(event: CanonicalEvent): string {
    switch (event.type) {
      case 'KICKOFF':
        return 'Início de etapa';
      case 'PASS_SEQUENCE':
        return 'Sequência sustentada de passes';
      case 'RECOVERY':
        return 'Recuperação de posse';
      case 'SHOT_OFF_TARGET':
        return 'Finalização para fora';
      case 'SHOT_SAVED':
        return 'Finalização no alvo defendida';
      case 'GOAL':
        return 'Gol confirmado';
      case 'CORNER':
        return 'Escanteio conquistado';
      case 'FOUL':
        return 'Falta assinalada';
      case 'YELLOW_CARD':
        return 'Cartão amarelo aplicado';
      case 'TACTICAL_SHIFT':
        return 'Reorganização tática em campo';
      case 'HALFTIME':
        return 'Encerramento do primeiro tempo';
      case 'FULLTIME':
        return 'Apito final da partida';
    }
  }

  private buildTacticalInterpretation(
    event: CanonicalEvent,
    state: CanonicalMatchState,
  ): string {
    switch (event.type) {
      case 'GOAL':
        return `Fase ${state.tacticalPhase}: ataque pelo corredor ${event.corridor} superou a última linha defensiva dentro do ${event.zone}.`;
      case 'TACTICAL_SHIFT':
        return `${event.teamName} alterou o comportamento sem bola para ${state.tacticalPhase}, buscando recuperar mais perto da meta adversária.`;
      case 'RECOVERY':
        return `Retomada no ${event.zone} (${event.corridor}) encurta a distância até o gol adversário e acelera a transição.`;
      case 'SHOT_SAVED':
      case 'SHOT_OFF_TARGET':
        return `Progressão pelo corredor ${event.corridor} gerou janela de finalização em ${state.tacticalPhase}.`;
      case 'YELLOW_CARD':
        return `Infração no corredor ${event.corridor} interrompeu progressão e condiciona os duelos defensivos desse setor.`;
      default:
        return `Partida em fase ${state.tacticalPhase} com circulação registrada no corredor ${event.corridor}.`;
    }
  }
}
