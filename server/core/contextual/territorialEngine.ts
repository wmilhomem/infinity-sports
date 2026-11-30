import type {
  CanonicalCorridor,
  CanonicalEvent,
  CanonicalMatchMetadata,
  CanonicalZone,
  ConfidenceLevel,
  ContextualEvidence,
  EventSequenceRecord,
  TerritorialAnalysis,
  TerritorialSequencePath,
} from '../../../src/types/intelligence.js';

export interface TerritorialConfig {
  defensiveThirdMaxX: number;
  midThirdMaxX: number;
  penaltyAreaMinAttackingX: number;
  penaltyAreaMinY: number;
  penaltyAreaMaxY: number;
  leftCorridorMaxY: number;
  rightCorridorMinY: number;
  progressionMinDelta: number;
  retreatMinDelta: number;
}

export const DEFAULT_TERRITORIAL_CONFIG: TerritorialConfig = {
  defensiveThirdMaxX: 34,
  midThirdMaxX: 67,
  penaltyAreaMinAttackingX: 83,
  penaltyAreaMinY: 21,
  penaltyAreaMaxY: 79,
  leftCorridorMaxY: 33,
  rightCorridorMinY: 67,
  progressionMinDelta: 10,
  retreatMinDelta: -8,
};

export class TerritorialIntelligenceEngine {
  private readonly metadata: CanonicalMatchMetadata;
  private readonly config: TerritorialConfig;

  private zoneOccupancy = {
    home: { Defesa: 0, Meio: 0, 'Terço Final': 0 },
    away: { Defesa: 0, Meio: 0, 'Terço Final': 0 },
  };
  private corridorOccupancy = {
    home: { Esquerda: 0, Centro: 0, Direita: 0 },
    away: { Esquerda: 0, Centro: 0, Direita: 0 },
  };
  private lastAttackingXByTeam = new Map<string, number>();
  private lastCorridorByTeam = new Map<string, CanonicalCorridor>();

  constructor(
    metadata: CanonicalMatchMetadata,
    config: TerritorialConfig = DEFAULT_TERRITORIAL_CONFIG,
  ) {
    this.metadata = metadata;
    this.config = config;
  }

  reset(): void {
    this.zoneOccupancy = {
      home: { Defesa: 0, Meio: 0, 'Terço Final': 0 },
      away: { Defesa: 0, Meio: 0, 'Terço Final': 0 },
    };
    this.corridorOccupancy = {
      home: { Esquerda: 0, Centro: 0, Direita: 0 },
      away: { Esquerda: 0, Centro: 0, Direita: 0 },
    };
    this.lastAttackingXByTeam.clear();
    this.lastCorridorByTeam.clear();
  }

  toAttackingX(x: number, teamId: string): number {
    return teamId === this.metadata.homeTeam.id ? x : 100 - x;
  }

  analyze(
    event: CanonicalEvent,
    stateVersion: number,
    sequences: EventSequenceRecord[],
    sequenceEventsMap: Map<string, CanonicalEvent[]>,
  ): TerritorialAnalysis {
    const orientationKnown = this.metadata.attackOrientationKnown !== false;
    const isHome = event.teamId === this.metadata.homeTeam.id;
    const side = isHome ? 'home' : 'away';

    let currentZone: CanonicalZone = event.zone;
    let currentCorridor: CanonicalCorridor = event.corridor;
    let inPenaltyArea = false;
    let attackingDelta: number | null = null;
    let progressionType: TerritorialAnalysis['progressionType'] = 'INDETERMINADO';
    let corridorShift: TerritorialAnalysis['corridorShift'] = null;
    let limitation: string | undefined;

    if (!event.hasCoordinates || event.x === null || event.y === null) {
      currentZone = 'Indeterminada';
      currentCorridor = 'Indeterminado';
      limitation = 'Evento sem coordenadas espaciais (X/Y); análise territorial mantida como indeterminada.';
    } else if (!orientationKnown) {
      currentZone = 'Indeterminada';
      currentCorridor = event.corridor;
      limitation = 'Orientação de ataque das equipes não informada no modelo da partida; progressão vertical não inferida.';
    } else {
      const attackingX = this.toAttackingX(event.x, event.teamId);
      const concreteZone =
        attackingX >= this.config.midThirdMaxX
          ? 'Terço Final'
          : attackingX >= this.config.defensiveThirdMaxX
            ? 'Meio'
            : 'Defesa';
      const concreteCorridor =
        event.y < this.config.leftCorridorMaxY
          ? 'Esquerda'
          : event.y > this.config.rightCorridorMinY
            ? 'Direita'
            : 'Centro';

      currentZone = concreteZone;
      currentCorridor = concreteCorridor;
      this.zoneOccupancy[side][concreteZone] += 1;
      this.corridorOccupancy[side][concreteCorridor] += 1;

      inPenaltyArea =
        attackingX >= this.config.penaltyAreaMinAttackingX &&
        event.y >= this.config.penaltyAreaMinY &&
        event.y <= this.config.penaltyAreaMaxY;

      const prevAttackingX = this.lastAttackingXByTeam.get(event.teamId);
      if (prevAttackingX !== undefined) {
        attackingDelta = Number((attackingX - prevAttackingX).toFixed(1));
        if (attackingDelta >= this.config.progressionMinDelta) {
          progressionType = 'PROGRESSAO_OFENSIVA';
        } else if (attackingDelta <= this.config.retreatMinDelta) {
          progressionType = 'RECUO_TERRITORIAL';
        } else if (
          this.lastCorridorByTeam.get(event.teamId) &&
          this.lastCorridorByTeam.get(event.teamId) !== currentCorridor
        ) {
          progressionType = 'CIRCULACAO_LATERAL';
        } else {
          progressionType = 'ESTATICO';
        }
      } else {
        progressionType = 'ESTATICO';
      }

      const prevCorr = this.lastCorridorByTeam.get(event.teamId);
      if (prevCorr && prevCorr !== 'Indeterminado' && prevCorr !== currentCorridor) {
        corridorShift = { from: prevCorr, to: currentCorridor };
      }

      this.lastAttackingXByTeam.set(event.teamId, attackingX);
      this.lastCorridorByTeam.set(event.teamId, currentCorridor);
    }

    const sequencePaths: TerritorialSequencePath[] = sequences.slice(-5).map((seq) => {
      const seqEvents = sequenceEventsMap.get(seq.sequenceId) ?? [];
      return {
        sequenceId: seq.sequenceId,
        teamId: seq.teamId,
        teamName: seq.teamName,
        points: seqEvents
          .filter((ev) => ev.hasCoordinates && ev.x !== null && ev.y !== null)
          .map((ev) => ({
            x: ev.x as number,
            y: ev.y as number,
            sequence: ev.sequence,
            clockDisplay: ev.clockDisplay,
            type: ev.type,
          })),
      };
    });

    const confidence: ConfidenceLevel =
      !event.hasCoordinates || !orientationKnown ? 'INDETERMINADA' : 'ALTA';
    const confidenceScore = confidence === 'ALTA' ? 0.9 : 0.35;

    const evidence: ContextualEvidence = {
      evidenceId: `ev-terr-v${stateVersion}`,
      matchId: this.metadata.matchId,
      stateVersion,
      sourceEventIds: [event.sourceEventId],
      sourceSequences: [event.sequence],
      metricsUsed: {
        hasCoordinates: event.hasCoordinates ? 1 : 0,
        orientationKnown: orientationKnown ? 1 : 0,
        attackingDelta: attackingDelta ?? 'INDETERMINADO',
        inPenaltyArea: inPenaltyArea ? 1 : 0,
      },
      classificationRule:
        'TERRITORIAL_CONFIG(def<=34, meio<67, fin>=67, progDelta>=10, recuoDelta<=-8)',
      confidence,
      confidenceScore,
      confidenceBasis:
        confidence === 'ALTA'
          ? 'Coordenadas canônicas válidas e orientação de ataque conhecida.'
          : 'Dados espaciais ou orientação de ataque ausentes.',
      limitation,
      factCheckStatus: 'VERIFIED',
    };

    return {
      matchId: this.metadata.matchId,
      stateVersion,
      eventId: event.sourceEventId,
      orientationKnown,
      limitation,
      currentZone,
      currentCorridor,
      inPenaltyArea,
      progressionType,
      corridorShift,
      attackingDelta,
      zoneOccupancy: {
        home: { ...this.zoneOccupancy.home },
        away: { ...this.zoneOccupancy.away },
      },
      corridorOccupancy: {
        home: { ...this.corridorOccupancy.home },
        away: { ...this.corridorOccupancy.away },
      },
      sequencePaths,
      evidence,
    };
  }
}
