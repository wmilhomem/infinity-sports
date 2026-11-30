import type {
  BroadcastSyncPacket,
  CanonicalMatchMetadata,
  CanonicalMatchState,
  OrchestrationBundle,
  TTSCue,
} from '../../../src/types/intelligence.js';

export class BroadcastSyncEngine {
  private readonly metadata: CanonicalMatchMetadata;

  constructor(metadata: CanonicalMatchMetadata) {
    this.metadata = metadata;
  }

  composeFrame(
    state: CanonicalMatchState,
    orchestration: OrchestrationBundle | null,
    ttsQueue: TTSCue[],
  ): BroadcastSyncPacket {
    const possessionTeamName =
      state.possessionTeamId === this.metadata.homeTeam.id
        ? this.metadata.homeTeam.name
        : this.metadata.awayTeam.name;

    const isReleasableTurn = (t: OrchestrationBundle['turns'][number]): boolean =>
      t.factCheck.verified &&
      !(t.evidence?.isStale ?? false) &&
      (t.evidence === undefined || t.factCheck.checkedAgainstVersion === t.evidence.stateVersion);

    const verifiedTurn = orchestration?.turns.find(isReleasableTurn);
    const periodLabel =
      state.status === 'PRE_MATCH'
        ? 'Pré-jogo'
        : state.status === 'HALFTIME'
          ? 'Intervalo'
          : state.status === 'FINISHED'
            ? 'Encerrado'
            : `${state.period}º Tempo`;

    return {
      frameId: `frame-v${state.stateVersion}`,
      stateVersion: state.stateVersion,
      clockDisplay: state.clockDisplay,
      scoreboard: {
        homeCode: this.metadata.homeTeam.shortCode,
        awayCode: this.metadata.awayTeam.shortCode,
        homeScore: state.score.home,
        awayScore: state.score.away,
        periodLabel,
      },
      virtualPitch: {
        ballX: state.ball.x,
        ballY: state.ball.y,
        possessionTeamName,
        tacticalPhase: state.tacticalPhase,
      },
      lowerThird: {
        agent: verifiedTurn ? verifiedTurn.agentLabel : 'ORION · Coordenação',
        headline: state.narrativeContinuity.lastKeyMoment,
        subline: verifiedTurn
          ? verifiedTurn.text
          : state.narrativeContinuity.lastKeyMoment,
      },
      ttsQueue,
    };
  }
}
