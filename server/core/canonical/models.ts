import type {
  CanonicalMatchMetadata,
  CanonicalMatchState,
  TeamMatchMetrics,
} from '../../../src/types/intelligence.js';

export function createEmptyTeamMetrics(): TeamMatchMetrics {
  return {
    shots: 0,
    shotsOnTarget: 0,
    passes: 0,
    recoveries: 0,
    corners: 0,
    fouls: 0,
    yellowCards: 0,
    xg: 0,
    pressureIndex: 50,
  };
}

export function createInitialMatchState(
  metadata: CanonicalMatchMetadata,
): CanonicalMatchState {
  return {
    matchId: metadata.matchId,
    stateVersion: 0,
    lastSequence: 0,
    period: 1,
    clockSeconds: 0,
    clockDisplay: '00:00',
    status: 'PRE_MATCH',
    score: {
      home: 0,
      away: 0,
    },
    possessionTeamId: metadata.homeTeam.id,
    possessionPct: {
      home: 50,
      away: 50,
    },
    stats: {
      home: createEmptyTeamMetrics(),
      away: createEmptyTeamMetrics(),
    },
    tacticalPhase: 'Pré-jogo',
    ball: { x: 50, y: 50 },
    momentumSeries: [{ minuteLabel: "0'", home: 50, away: 50 }],
    narrativeContinuity: {
      lastKeyMoment: 'Equipes alinhadas no gramado aguardando o apito inicial.',
      scoringSequence: [],
      streaks: [],
    },
    processedEventIds: [],
  };
}

export function formatMatchClock(period: 1 | 2, minute: number, second: number): {
  totalSeconds: number;
  clockDisplay: string;
} {
  const safeMin = Math.max(0, Math.floor(minute));
  const safeSec = Math.max(0, Math.min(59, Math.floor(second)));
  const totalSeconds = (period === 2 ? Math.max(45, safeMin) : safeMin) * 60 + safeSec;
  const clockDisplay = `${String(safeMin).padStart(2, '0')}:${String(safeSec).padStart(2, '0')}`;
  return { totalSeconds, clockDisplay };
}
