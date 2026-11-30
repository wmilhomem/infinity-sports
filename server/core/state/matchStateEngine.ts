import type {
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  TacticalPhase,
} from '../../../src/types/intelligence.js';
import { createInitialMatchState } from '../canonical/models.js';

export class MatchStateEngine {
  private readonly metadata: CanonicalMatchMetadata;

  constructor(metadata: CanonicalMatchMetadata) {
    this.metadata = metadata;
  }

  reduceSequence(events: CanonicalEvent[]): CanonicalMatchState {
    let state = createInitialMatchState(this.metadata);
    for (const event of events) {
      state = this.applyEvent(state, event);
    }
    return state;
  }

  applyEvent(
    prev: CanonicalMatchState,
    event: CanonicalEvent,
  ): CanonicalMatchState {
    if (prev.processedEventIds.includes(event.sourceEventId)) {
      return prev;
    }

    const isHome = event.teamId === this.metadata.homeTeam.id;
    const opponentTeamId = isHome ? this.metadata.awayTeam.id : this.metadata.homeTeam.id;
    const homeMetrics = { ...prev.stats.home };
    const awayMetrics = { ...prev.stats.away };
    const activeMetrics = isHome ? homeMetrics : awayMetrics;
    const rivalMetrics = isHome ? awayMetrics : homeMetrics;

    let homeScore = prev.score.home;
    let awayScore = prev.score.away;
    let status = prev.status;
    let tacticalPhase: TacticalPhase = prev.tacticalPhase;
    let nextPossessionTeamId = event.teamId;
    const scoringSequence = [...prev.narrativeContinuity.scoringSequence];
    let lastKeyMoment = prev.narrativeContinuity.lastKeyMoment;

    switch (event.type) {
      case 'KICKOFF':
        status = event.period === 1 ? 'FIRST_HALF' : 'SECOND_HALF';
        tacticalPhase = 'Construção';
        lastKeyMoment = `${event.clockDisplay} — Bola rolando no ${event.period}º tempo.`;
        break;

      case 'PASS_SEQUENCE':
        activeMetrics.passes += 11;
        activeMetrics.pressureIndex = Math.min(90, activeMetrics.pressureIndex + 4);
        rivalMetrics.pressureIndex = Math.max(20, rivalMetrics.pressureIndex - 3);
        tacticalPhase = 'Construção';
        break;

      case 'RECOVERY':
        activeMetrics.recoveries += 1;
        activeMetrics.passes += 4;
        activeMetrics.pressureIndex = Math.min(90, activeMetrics.pressureIndex + 6);
        tacticalPhase = event.zone === 'Terço Final' ? 'Pressão Alta' : 'Transição Ofensiva';
        lastKeyMoment = `${event.clockDisplay} — Recuperação de ${event.teamName} no setor ${event.zone}.`;
        break;

      case 'SHOT_OFF_TARGET':
        activeMetrics.shots += 1;
        activeMetrics.passes += 5;
        activeMetrics.xg = Number((activeMetrics.xg + event.xg).toFixed(2));
        activeMetrics.pressureIndex = Math.min(92, activeMetrics.pressureIndex + 5);
        tacticalPhase = 'Transição Ofensiva';
        break;

      case 'SHOT_SAVED':
        activeMetrics.shots += 1;
        activeMetrics.shotsOnTarget += 1;
        activeMetrics.passes += 6;
        activeMetrics.xg = Number((activeMetrics.xg + event.xg).toFixed(2));
        activeMetrics.pressureIndex = Math.min(94, activeMetrics.pressureIndex + 7);
        tacticalPhase = 'Pressão Alta';
        lastKeyMoment = `${event.clockDisplay} — Finalização no alvo de ${event.athleteName ?? event.teamName} (xG ${event.xg.toFixed(2)}).`;
        break;

      case 'GOAL':
        activeMetrics.shots += 1;
        activeMetrics.shotsOnTarget += 1;
        activeMetrics.passes += 5;
        activeMetrics.xg = Number((activeMetrics.xg + event.xg).toFixed(2));
        activeMetrics.pressureIndex = Math.min(96, activeMetrics.pressureIndex + 9);
        rivalMetrics.pressureIndex = Math.max(25, rivalMetrics.pressureIndex - 6);
        if (isHome) {
          homeScore += 1;
        } else {
          awayScore += 1;
        }
        tacticalPhase = 'Transição Ofensiva';
        const goalDesc = `${event.clockDisplay} — Gol de ${event.athleteName ?? event.teamName} (${event.teamName}) · Placar ${homeScore}–${awayScore}`;
        scoringSequence.push(goalDesc);
        lastKeyMoment = goalDesc;
        break;

      case 'CORNER':
        activeMetrics.corners += 1;
        tacticalPhase = 'Bola Parada';
        break;

      case 'FOUL':
        activeMetrics.fouls += 1;
        tacticalPhase = 'Bloco Defensivo';
        // Falta cometida por event.teamId concede posse à equipe adversária
        nextPossessionTeamId = opponentTeamId;
        break;

      case 'YELLOW_CARD':
        activeMetrics.fouls += 1;
        activeMetrics.yellowCards += 1;
        tacticalPhase = 'Bloco Defensivo';
        nextPossessionTeamId = opponentTeamId;
        lastKeyMoment = `${event.clockDisplay} — Cartão amarelo para ${event.athleteName ?? event.teamName}.`;
        break;

      case 'TACTICAL_SHIFT':
        activeMetrics.pressureIndex = Math.min(88, activeMetrics.pressureIndex + 8);
        tacticalPhase = 'Pressão Alta';
        nextPossessionTeamId = prev.possessionTeamId;
        lastKeyMoment = `${event.clockDisplay} — Ajuste tático de ${event.teamName}: ${event.note}`;
        break;

      case 'HALFTIME':
        status = 'HALFTIME';
        tacticalPhase = 'Pré-jogo';
        nextPossessionTeamId = prev.possessionTeamId;
        lastKeyMoment = `${event.clockDisplay} — Intervalo com placar ${homeScore}–${awayScore}.`;
        break;

      case 'FULLTIME':
        status = 'FINISHED';
        tacticalPhase = 'Bloco Defensivo';
        nextPossessionTeamId = prev.possessionTeamId;
        lastKeyMoment = `${event.clockDisplay} — Fim de jogo: ${this.metadata.homeTeam.name} ${homeScore} × ${awayScore} ${this.metadata.awayTeam.name}.`;
        break;
    }

    const totalPasses = Math.max(1, homeMetrics.passes + awayMetrics.passes);
    const homePoss =
      homeMetrics.passes === 0 && awayMetrics.passes === 0
        ? 50
        : Math.max(32, Math.min(68, Math.round((homeMetrics.passes / totalPasses) * 100)));

    const streaks: string[] = [];
    if (homeMetrics.shotsOnTarget >= 2) {
      streaks.push(
        `${this.metadata.homeTeam.shortCode} acumula ${homeMetrics.shotsOnTarget} finalizações no alvo (xG ${homeMetrics.xg.toFixed(2)})`,
      );
    }
    if (awayMetrics.shotsOnTarget >= 1) {
      streaks.push(
        `${this.metadata.awayTeam.shortCode} registra ${awayMetrics.shotsOnTarget} no alvo (xG ${awayMetrics.xg.toFixed(2)})`,
      );
    }
    if (homeMetrics.recoveries + awayMetrics.recoveries > 0) {
      streaks.push(
        `Recuperações acumuladas: ${this.metadata.homeTeam.shortCode} ${homeMetrics.recoveries} × ${awayMetrics.recoveries} ${this.metadata.awayTeam.shortCode}`,
      );
    }

    const momentumSeries = [...prev.momentumSeries];
    if (
      event.minute > 0 &&
      momentumSeries[momentumSeries.length - 1]?.minuteLabel !== `${event.minute}'`
    ) {
      momentumSeries.push({
        minuteLabel: `${event.minute}'`,
        home: homeMetrics.pressureIndex,
        away: awayMetrics.pressureIndex,
      });
    }

    return {
      matchId: prev.matchId,
      stateVersion: prev.stateVersion + 1,
      lastSequence: event.sequence,
      period: event.period,
      clockSeconds: event.totalSeconds,
      clockDisplay: event.clockDisplay,
      status,
      score: {
        home: homeScore,
        away: awayScore,
      },
      possessionTeamId: nextPossessionTeamId,
      possessionPct: {
        home: homePoss,
        away: 100 - homePoss,
      },
      stats: {
        home: homeMetrics,
        away: awayMetrics,
      },
      tacticalPhase,
      ball:
        event.hasCoordinates && event.x !== null && event.y !== null
          ? {
              x: event.x,
              y: event.y,
            }
          : { ...prev.ball },
      momentumSeries: momentumSeries.slice(-10),
      narrativeContinuity: {
        lastKeyMoment,
        scoringSequence,
        streaks,
      },
      processedEventIds: [...prev.processedEventIds, event.sourceEventId],
    };
  }
}
