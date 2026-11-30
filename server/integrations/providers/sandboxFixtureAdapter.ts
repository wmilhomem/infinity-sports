import type { CanonicalMatchMetadata } from '../../../src/types/intelligence.js';
import type {
  ExternalCompetition,
  ExternalLineup,
  ExternalMatch,
  ExternalMatchStatistics,
  ProviderCapabilities,
  ProviderConnectionStatus,
} from '../../../src/types/liveDataIntegration.js';
import { HISTORICAL_TEST_MATCH_METADATA } from '../../core/feeds/historicalTestFeed.js';
import type {
  ProviderEventBatch,
  ProviderHealthCheckResult,
  SportsDataProviderAdapter,
} from '../contracts/providerAdapter.js';
import type { ExternalEntityMapper } from '../normalizers/entityMapper.js';
import { EventNormalizer, type ExternalRawEventInput } from '../normalizers/eventNormalizer.js';

export type SandboxScenarioKey =
  | 'normal_progression'
  | 'late_event'
  | 'correction_event'
  | 'canceled_event'
  | 'no_coordinates_event'
  | 'retroactive_stats';

/**
 * Adaptador determinístico de Sandbox/Fixture para validação reproduzível de ingestão,
 * normalização, reconciliação, webhook e qualidade de dados.
 *
 * REGRA DE INTEGRIDADE:
 * Classificado estritamente como SIMULAÇÃO / FIXTURE — nunca como feed LIVE comercial.
 */
export class SandboxFixtureAdapter implements SportsDataProviderAdapter {
  readonly providerId = 'sandbox-fixture' as const;
  readonly displayName = 'Sandbox Fixture Adapter (Simulação Controlada)';
  readonly tier = 'FREE_SANDBOX' as const;
  readonly ingestionMode = 'FIXTURE_REPLAY' as const;
  readonly feedClassification = 'SIMULAÇÃO' as const;
  readonly isRealExternalProvider = false;

  readonly capabilities: ProviderCapabilities = {
    supportsLivePolling: true,
    supportsWebhooks: true,
    supportsWebSocket: false,
    supportsEventCoordinatesXY: true,
    supportsExpectedGoalsXG: true,
    supportsLineups: true,
    supportsMatchStatistics: true,
    supportsPlayByPlayEvents: true,
    supportsStoppageTime: true,
    supportsExtraTimeAndPenalties: true,
    supportsCorrectionReferences: true,
    supportsCancellations: true,
    documentedMinPollingIntervalMs: 1_000,
    notes:
      'Fixture determinística local (SIMULAÇÃO) para testar cenários de integração, eventos atrasados, correções, cancelamentos e ausência de coordenadas.',
  };

  private readonly metadata: CanonicalMatchMetadata;
  private readonly entityMapper: ExternalEntityMapper;
  private readonly normalizer: EventNormalizer;
  private scenarioCursor = 0;

  constructor(
    entityMapper: ExternalEntityMapper,
    metadata: CanonicalMatchMetadata = HISTORICAL_TEST_MATCH_METADATA,
  ) {
    this.entityMapper = entityMapper;
    this.metadata = metadata;
    this.normalizer = new EventNormalizer(entityMapper);
    this.entityMapper.seedCanonicalMatchBindings(
      this.providerId,
      this.metadata,
      this.metadata.matchId,
    );
  }

  isConfigured(): boolean {
    return true;
  }

  getConnectionStatus(): ProviderConnectionStatus {
    return 'CONNECTED';
  }

  async checkHealth(): Promise<ProviderHealthCheckResult> {
    return {
      providerId: this.providerId,
      connectionStatus: 'CONNECTED',
      checkedAt: new Date().toISOString(),
      latencyMs: 1,
      isConfigured: true,
      rateLimitRemaining: null,
      rateLimitResetAt: null,
      errorCode: null,
      detail: 'Sandbox Fixture Adapter pronto (dados estritamente classificados como SIMULAÇÃO).',
    };
  }

  async fetchCompetitions(): Promise<ExternalCompetition[]> {
    return [
      {
        providerId: this.providerId,
        externalId: 'comp-sandbox-2026',
        name: this.metadata.competition,
        country: 'Brasil',
        seasonYear: 2026,
      },
    ];
  }

  async fetchLiveMatches(): Promise<ExternalMatch[]> {
    const nowIso = new Date().toISOString();
    return [
      {
        providerId: this.providerId,
        externalId: this.metadata.matchId,
        canonicalMatchId: this.metadata.matchId,
        competition: {
          providerId: this.providerId,
          externalId: 'comp-sandbox-2026',
          name: this.metadata.competition,
          country: 'Brasil',
          seasonYear: 2026,
        },
        homeTeam: {
          providerId: this.providerId,
          externalId: this.metadata.homeTeam.id,
          canonicalId: this.metadata.homeTeam.id,
          name: this.metadata.homeTeam.name,
          shortCode: this.metadata.homeTeam.shortCode,
        },
        awayTeam: {
          providerId: this.providerId,
          externalId: this.metadata.awayTeam.id,
          canonicalId: this.metadata.awayTeam.id,
          name: this.metadata.awayTeam.name,
          shortCode: this.metadata.awayTeam.shortCode,
        },
        status: 'LIVE',
        clock: {
          phase: 'SECOND_HALF',
          period: 2,
          minute: 60,
          second: 0,
          stoppageMinute: 0,
          display: '60:00',
        },
        score: { home: 1, away: 1 },
        kickoffAtUtc: '2026-04-12T19:00:00.000Z',
        providerUpdatedAt: nowIso,
        feedClassification: 'SIMULAÇÃO',
      },
    ];
  }

  buildScenarioBatch(
    scenario: SandboxScenarioKey,
    matchExternalId: string = this.metadata.matchId,
  ): ProviderEventBatch {
    const fetchedAt = new Date().toISOString();
    this.scenarioCursor += 1;

    const makeExternal = (raw: ExternalRawEventInput) =>
      this.normalizer.normalize(raw, fetchedAt).externalEvent;

    if (scenario === 'late_event') {
      return {
        providerId: this.providerId,
        matchExternalId,
        fetchedAt,
        feedClassification: 'SIMULAÇÃO',
        events: [
          makeExternal({
            providerId: this.providerId,
            providerEventId: `sbx-late-${this.scenarioCursor}`,
            matchExternalId,
            action: 'NEW',
            rawType: 'RECOVERY',
            teamExternalId: this.metadata.homeTeam.id,
            teamName: this.metadata.homeTeam.name,
            athleteExternalId: this.metadata.homeTeam.athletes[3]?.id,
            athleteName: this.metadata.homeTeam.athletes[3]?.name,
            occurredAt: fetchedAt,
            periodHint: 1,
            elapsedMinutes: 23,
            seconds: 12,
            statusCode: '1H',
            x: 68,
            y: 44,
            note: 'Recuperação no terço ofensivo recebida com atraso do provedor (requer reconciliação).',
          }),
        ],
      };
    }

    if (scenario === 'correction_event') {
      return {
        providerId: this.providerId,
        matchExternalId,
        fetchedAt,
        feedClassification: 'SIMULAÇÃO',
        events: [
          makeExternal({
            providerId: this.providerId,
            providerEventId: `sbx-corr-${this.scenarioCursor}`,
            matchExternalId,
            action: 'CORRECTION',
            correctionReference: 'raw-005',
            rawType: 'GOAL',
            teamExternalId: this.metadata.homeTeam.id,
            teamName: this.metadata.homeTeam.name,
            athleteExternalId: this.metadata.homeTeam.athletes[4]?.id,
            athleteName: this.metadata.homeTeam.athletes[4]?.name,
            occurredAt: fetchedAt,
            providerUpdatedAt: fetchedAt,
            periodHint: 1,
            elapsedMinutes: 19,
            seconds: 8,
            statusCode: '1H',
            x: 91,
            y: 48,
            xg: 0.42,
            note: 'Correção oficial de autoria do gol para Mateus Ribeiro pelo provedor.',
          }),
        ],
      };
    }

    if (scenario === 'canceled_event') {
      return {
        providerId: this.providerId,
        matchExternalId,
        fetchedAt,
        feedClassification: 'SIMULAÇÃO',
        events: [
          makeExternal({
            providerId: this.providerId,
            providerEventId: `sbx-cancel-${this.scenarioCursor}`,
            matchExternalId,
            action: 'CANCEL',
            correctionReference: 'raw-012',
            rawType: 'VAR_REVIEW',
            teamExternalId: this.metadata.awayTeam.id,
            teamName: this.metadata.awayTeam.name,
            occurredAt: fetchedAt,
            providerUpdatedAt: fetchedAt,
            periodHint: 2,
            elapsedMinutes: 58,
            seconds: 19,
            statusCode: '2H',
            note: 'Anulação do evento raw-012 após revisão de impedimento pelo provedor.',
          }),
        ],
      };
    }

    if (scenario === 'no_coordinates_event') {
      return {
        providerId: this.providerId,
        matchExternalId,
        fetchedAt,
        feedClassification: 'SIMULAÇÃO',
        events: [
          makeExternal({
            providerId: this.providerId,
            providerEventId: `sbx-noxy-${this.scenarioCursor}`,
            matchExternalId,
            action: 'NEW',
            rawType: 'SHOT_ON_TARGET',
            teamExternalId: this.metadata.homeTeam.id,
            teamName: this.metadata.homeTeam.name,
            athleteExternalId: this.metadata.homeTeam.athletes[5]?.id,
            athleteName: this.metadata.homeTeam.athletes[5]?.name,
            occurredAt: fetchedAt,
            periodHint: 2,
            elapsedMinutes: 86,
            seconds: 22,
            statusCode: '2H',
            xg: 0.21,
            note: 'Finalização no alvo reportada por provedor REST sem coordenadas espaciais X/Y.',
          }),
        ],
      };
    }

    if (scenario === 'retroactive_stats') {
      return {
        providerId: this.providerId,
        matchExternalId,
        fetchedAt,
        feedClassification: 'SIMULAÇÃO',
        events: [],
        statistics: {
          providerId: this.providerId,
          matchExternalId,
          updatedAtUtc: fetchedAt,
          isRetroactiveAdjustment: true,
          home: {
            shots: 5,
            shotsOnTarget: 4,
            possessionPct: 58,
            passes: 412,
            corners: 2,
            xg: 1.49,
          },
          away: {
            shots: 3,
            shotsOnTarget: 2,
            possessionPct: 42,
            passes: 298,
            corners: 1,
            xg: 0.61,
          },
        },
      };
    }

    // normal_progression (após 90:45 para progressão cronológica monotônica)
    const minute = Math.min(125, 90 + this.scenarioCursor);
    return {
      providerId: this.providerId,
      matchExternalId,
      fetchedAt,
      feedClassification: 'SIMULAÇÃO',
      events: [
        makeExternal({
          providerId: this.providerId,
          providerEventId: `sbx-prog-${this.scenarioCursor}`,
          matchExternalId,
          action: 'NEW',
          rawType: 'PASS_SEQUENCE',
          teamExternalId: this.metadata.homeTeam.id,
          teamName: this.metadata.homeTeam.name,
          athleteExternalId: this.metadata.homeTeam.athletes[3]?.id,
          athleteName: this.metadata.homeTeam.athletes[3]?.name,
          occurredAt: fetchedAt,
          periodHint: 2,
          elapsedMinutes: 90,
          extraMinutes: this.scenarioCursor,
          seconds: 50,
          statusCode: '2H',
          x: 74,
          y: 35,
          note: `Progressão controlada nos acréscimos (${minute}:50) em sequência da partida (Simulação).`,
        }),
      ],
    };
  }

  async fetchMatchEvents(matchExternalId: string): Promise<ProviderEventBatch> {
    return this.buildScenarioBatch('normal_progression', matchExternalId);
  }

  async fetchMatchStatistics(matchExternalId: string): Promise<ExternalMatchStatistics | null> {
    return this.buildScenarioBatch('retroactive_stats', matchExternalId).statistics ?? null;
  }

  async fetchMatchLineups(matchExternalId: string): Promise<ExternalLineup[]> {
    return [
      {
        providerId: this.providerId,
        matchExternalId,
        teamExternalId: this.metadata.homeTeam.id,
        formation: this.metadata.homeTeam.formation,
        starters: this.metadata.homeTeam.athletes.map((a) => ({
          providerId: this.providerId,
          externalId: a.id,
          canonicalId: a.id,
          teamExternalId: this.metadata.homeTeam.id,
          name: a.name,
          shirtNumber: a.number,
          position: a.role,
        })),
        substitutes: [],
      },
      {
        providerId: this.providerId,
        matchExternalId,
        teamExternalId: this.metadata.awayTeam.id,
        formation: this.metadata.awayTeam.formation,
        starters: this.metadata.awayTeam.athletes.map((a) => ({
          providerId: this.providerId,
          externalId: a.id,
          canonicalId: a.id,
          teamExternalId: this.metadata.awayTeam.id,
          name: a.name,
          shirtNumber: a.number,
          position: a.role,
        })),
        substitutes: [],
      },
    ];
  }

  parseWebhookPayload(rawBody: unknown, receivedAtIso: string): ProviderEventBatch | null {
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return null;
    }
    const body = rawBody as {
      matchExternalId?: unknown;
      events?: unknown;
    };
    if (typeof body.matchExternalId !== 'string' || !Array.isArray(body.events)) {
      return null;
    }

    const events = body.events
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const input: ExternalRawEventInput = {
          providerId: this.providerId,
          providerEventId:
            typeof item.providerEventId === 'string'
              ? item.providerEventId
              : `wh-${Date.now()}-${idx}`,
          matchExternalId: body.matchExternalId as string,
          action:
            item.action === 'CORRECTION' || item.action === 'CANCEL' || item.action === 'UPDATE'
              ? item.action
              : 'NEW',
          correctionReference:
            typeof item.correctionReference === 'string' ? item.correctionReference : undefined,
          rawType: typeof item.rawType === 'string' ? item.rawType : 'PASS_SEQUENCE',
          teamExternalId: typeof item.teamExternalId === 'string' ? item.teamExternalId : '',
          teamName: typeof item.teamName === 'string' ? item.teamName : undefined,
          athleteExternalId:
            typeof item.athleteExternalId === 'string' ? item.athleteExternalId : undefined,
          athleteName: typeof item.athleteName === 'string' ? item.athleteName : undefined,
          occurredAt:
            typeof item.occurredAt === 'string' || typeof item.occurredAt === 'number'
              ? item.occurredAt
              : receivedAtIso,
          periodHint: typeof item.period === 'number' ? item.period : 2,
          elapsedMinutes: typeof item.minute === 'number' ? item.minute : 60,
          extraMinutes: typeof item.extraMinutes === 'number' ? item.extraMinutes : 0,
          seconds: typeof item.second === 'number' ? item.second : 0,
          statusCode: item.period === 1 ? '1H' : '2H',
          x: typeof item.x === 'number' ? item.x : null,
          y: typeof item.y === 'number' ? item.y : null,
          xg: typeof item.xg === 'number' ? item.xg : null,
          note: typeof item.note === 'string' ? item.note : undefined,
        };
        return this.normalizer.normalize(input, receivedAtIso).externalEvent;
      });

    return {
      providerId: this.providerId,
      matchExternalId: body.matchExternalId,
      fetchedAt: receivedAtIso,
      events,
      feedClassification: 'SIMULAÇÃO',
    };
  }
}
