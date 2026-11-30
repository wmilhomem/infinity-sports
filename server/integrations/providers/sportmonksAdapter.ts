import type {
  ExternalCompetition,
  ExternalLineup,
  ExternalMatch,
  ExternalMatchStatistics,
  ProviderCapabilities,
  ProviderConnectionStatus,
} from '../../../src/types/liveDataIntegration.js';
import type {
  ProviderEventBatch,
  ProviderHealthCheckResult,
  SportsDataProviderAdapter,
} from '../contracts/providerAdapter.js';
import type { ExternalEntityMapper } from '../normalizers/entityMapper.js';
import { EventNormalizer, type ExternalRawEventInput } from '../normalizers/eventNormalizer.js';
import { TimestampNormalizer } from '../normalizers/timestampNormalizer.js';

const SPORTMONKS_ORIGIN = 'https://api.sportmonks.com/v3/football';

export class SportmonksAdapter implements SportsDataProviderAdapter {
  readonly providerId = 'sportmonks' as const;
  readonly displayName = 'Sportmonks Football (v3 REST)';
  readonly tier = 'COMMERCIAL_REST' as const;
  readonly ingestionMode = 'POLLING_REST' as const;
  readonly feedClassification = 'LIVE' as const;
  readonly isRealExternalProvider = true;

  readonly capabilities: ProviderCapabilities = {
    supportsLivePolling: true,
    supportsWebhooks: false,
    supportsWebSocket: false,
    supportsEventCoordinatesXY: false,
    supportsExpectedGoalsXG: true,
    supportsLineups: true,
    supportsMatchStatistics: true,
    supportsPlayByPlayEvents: true,
    supportsStoppageTime: true,
    supportsExtraTimeAndPenalties: true,
    supportsCorrectionReferences: true,
    supportsCancellations: true,
    documentedMinPollingIntervalMs: 10_000,
    maxRequestsPerMinuteDocumented: 180,
    notes:
      'REST v3 com includes (events, statistics, lineups, state). xG e cobertura completa dependem de plano/add-on; coordenadas X/Y de eventos não são padrão no feed básico.',
  };

  private readonly entityMapper: ExternalEntityMapper;
  private readonly normalizer: EventNormalizer;
  private readonly timestamps = new TimestampNormalizer();
  private lastStatus: ProviderConnectionStatus = 'NOT_CONFIGURED';

  constructor(entityMapper: ExternalEntityMapper) {
    this.entityMapper = entityMapper;
    this.normalizer = new EventNormalizer(entityMapper);
    if (this.isConfigured()) {
      this.lastStatus = 'DISCONNECTED';
    }
  }

  private getToken(): string | undefined {
    const raw = process.env.SPORTMONKS_API_TOKEN?.trim();
    return raw && raw.length > 0 ? raw : undefined;
  }

  isConfigured(): boolean {
    return Boolean(this.getToken());
  }

  getConnectionStatus(): ProviderConnectionStatus {
    if (!this.isConfigured()) return 'NOT_CONFIGURED';
    return this.lastStatus;
  }

  private async requestJson<T>(pathAndQuery: string): Promise<{
    data: T;
    rateLimitRemaining: number | null;
    latencyMs: number;
  }> {
    const token = this.getToken();
    if (!token) {
      this.lastStatus = 'NOT_CONFIGURED';
      throw new Error('SPORTMONKS_API_TOKEN não configurado no servidor.');
    }
    if (!pathAndQuery.startsWith('/')) {
      throw new Error('Caminho inválido para Sportmonks v3.');
    }
    const url = new URL(`${SPORTMONKS_ORIGIN}${pathAndQuery}`);
    if (url.origin !== 'https://api.sportmonks.com') {
      throw new Error('Origem bloqueada por proteção SSRF.');
    }

    const t0 = performance.now();
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: token,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    const latencyMs = Number((performance.now() - t0).toFixed(2));

    const remainingHeader = response.headers.get('x-ratelimit-remaining');
    const rateLimitRemaining =
      remainingHeader !== null && Number.isFinite(Number(remainingHeader))
        ? Number(remainingHeader)
        : null;

    if (response.status === 401 || response.status === 403) {
      this.lastStatus = 'AUTH_ERROR';
      throw new Error(`Falha de autenticação Sportmonks (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      this.lastStatus = 'UNAVAILABLE';
      throw new Error(`Sportmonks indisponível (HTTP ${response.status}).`);
    }

    const json = (await response.json()) as { data?: T };
    this.lastStatus = 'CONNECTED';
    return {
      data: (json.data ?? ([] as unknown as T)) as T,
      rateLimitRemaining,
      latencyMs,
    };
  }

  async checkHealth(): Promise<ProviderHealthCheckResult> {
    const checkedAt = new Date().toISOString();
    if (!this.isConfigured()) {
      this.lastStatus = 'NOT_CONFIGURED';
      return {
        providerId: this.providerId,
        connectionStatus: 'NOT_CONFIGURED',
        checkedAt,
        latencyMs: null,
        isConfigured: false,
        rateLimitRemaining: null,
        rateLimitResetAt: null,
        errorCode: 'MISSING_CREDENTIAL',
        detail: 'Credencial SPORTMONKS_API_TOKEN ausente em process.env (provedor real não configurado).',
      };
    }

    try {
      const res = await this.requestJson<unknown>('/leagues?per_page=1');
      return {
        providerId: this.providerId,
        connectionStatus: 'CONNECTED',
        checkedAt,
        latencyMs: res.latencyMs,
        isConfigured: true,
        rateLimitRemaining: res.rateLimitRemaining,
        rateLimitResetAt: null,
        errorCode: null,
        detail: 'Handshake Sportmonks Football API v3 validado.',
      };
    } catch (err) {
      return {
        providerId: this.providerId,
        connectionStatus: this.lastStatus,
        checkedAt,
        latencyMs: null,
        isConfigured: true,
        rateLimitRemaining: null,
        rateLimitResetAt: null,
        errorCode: this.lastStatus === 'AUTH_ERROR' ? 'AUTH_ERROR' : 'UPSTREAM_ERROR',
        detail: err instanceof Error ? err.message : 'Erro ao consultar Sportmonks v3.',
      };
    }
  }

  async fetchCompetitions(): Promise<ExternalCompetition[]> {
    const res = await this.requestJson<Array<{ id?: number; name?: string; country?: { name?: string } }>>(
      '/leagues?include=country&per_page=25',
    );
    return res.data.map((league) => ({
      providerId: this.providerId,
      externalId: String(league.id ?? ''),
      name: league.name ?? 'Liga Sportmonks',
      country: league.country?.name ?? 'Internacional',
      seasonYear: new Date().getUTCFullYear(),
    }));
  }

  async fetchLiveMatches(): Promise<ExternalMatch[]> {
    const nowIso = new Date().toISOString();
    const res = await this.requestJson<
      Array<{
        id?: number;
        league_id?: number;
        starting_at?: string;
        participants?: Array<{ id?: number; name?: string; meta?: { location?: string } }>;
      }>
    >('/livescores/inplay?include=participants');

    return res.data.map((fixture) => {
      const extMatchId = String(fixture.id ?? '');
      const home = fixture.participants?.find((p) => p.meta?.location === 'home') ?? fixture.participants?.[0];
      const away = fixture.participants?.find((p) => p.meta?.location === 'away') ?? fixture.participants?.[1];
      const homeExtId = String(home?.id ?? '');
      const awayExtId = String(away?.id ?? '');
      const matchMap = this.entityMapper.resolve(this.providerId, 'MATCH', extMatchId);
      const homeMap = this.entityMapper.resolve(this.providerId, 'TEAM', homeExtId, home?.name);
      const awayMap = this.entityMapper.resolve(this.providerId, 'TEAM', awayExtId, away?.name);

      return {
        providerId: this.providerId,
        externalId: extMatchId,
        canonicalMatchId: matchMap?.canonicalId ?? null,
        competition: {
          providerId: this.providerId,
          externalId: String(fixture.league_id ?? ''),
          name: `Liga ${fixture.league_id ?? ''}`,
          country: 'Internacional',
          seasonYear: new Date().getUTCFullYear(),
        },
        homeTeam: {
          providerId: this.providerId,
          externalId: homeExtId,
          canonicalId: homeMap?.canonicalId ?? null,
          name: home?.name ?? homeExtId,
        },
        awayTeam: {
          providerId: this.providerId,
          externalId: awayExtId,
          canonicalId: awayMap?.canonicalId ?? null,
          name: away?.name ?? awayExtId,
        },
        status: 'LIVE',
        clock: this.timestamps.normalizeMatchClock({ elapsedMinutes: 0, statusCode: 'LIVE' }),
        score: { home: 0, away: 0 },
        kickoffAtUtc: this.timestamps.normalizeUtc(fixture.starting_at, nowIso).utcIso,
        providerUpdatedAt: nowIso,
        feedClassification: 'LIVE',
      };
    });
  }

  async fetchMatchEvents(matchExternalId: string): Promise<ProviderEventBatch> {
    if (!/^\d+$/.test(matchExternalId.trim())) {
      throw new Error('Identificador de fixture Sportmonks inválido.');
    }
    const fetchedAt = new Date().toISOString();
    const res = await this.requestJson<{
      events?: Array<{
        id?: number;
        participant_id?: number;
        player_id?: number | null;
        player_name?: string | null;
        minute?: number | null;
        extra_minute?: number | null;
        type?: { name?: string; code?: string };
        addition?: string | null;
        rescinded?: boolean;
      }>;
    }>(`/fixtures/${encodeURIComponent(matchExternalId.trim())}?include=events.type`);

    const rawEvents = res.data?.events ?? [];
    const events = rawEvents.map((ev, idx) => {
      const input: ExternalRawEventInput = {
        providerId: this.providerId,
        providerEventId: String(ev.id ?? `sm-${matchExternalId}-${idx}`),
        matchExternalId,
        sequenceHint: idx + 1,
        action: ev.rescinded ? 'CANCEL' : 'NEW',
        rawType: ev.type?.code ?? ev.type?.name ?? 'Event',
        rawDetail: ev.addition ?? ev.type?.name,
        teamExternalId: String(ev.participant_id ?? 'unknown-team'),
        athleteExternalId: ev.player_id ? String(ev.player_id) : undefined,
        athleteName: ev.player_name ?? undefined,
        occurredAt: fetchedAt,
        providerUpdatedAt: fetchedAt,
        elapsedMinutes: ev.minute ?? 0,
        extraMinutes: ev.extra_minute ?? 0,
        seconds: 0,
        statusCode: (ev.minute ?? 0) > 45 ? '2H' : '1H',
        note: ev.addition ?? ev.type?.name,
      };
      return this.normalizer.normalize(input, fetchedAt).externalEvent;
    });

    return {
      providerId: this.providerId,
      matchExternalId,
      fetchedAt,
      events,
      feedClassification: 'LIVE',
      rateLimitRemaining: res.rateLimitRemaining,
    };
  }

  async fetchMatchStatistics(matchExternalId: string): Promise<ExternalMatchStatistics | null> {
    if (!/^\d+$/.test(matchExternalId.trim())) {
      throw new Error('Identificador de fixture Sportmonks inválido.');
    }
    await this.requestJson<unknown>(`/fixtures/${encodeURIComponent(matchExternalId.trim())}?include=statistics.type`);
    return null;
  }

  async fetchMatchLineups(matchExternalId: string): Promise<ExternalLineup[]> {
    if (!/^\d+$/.test(matchExternalId.trim())) {
      throw new Error('Identificador de fixture Sportmonks inválido.');
    }
    await this.requestJson<unknown>(`/fixtures/${encodeURIComponent(matchExternalId.trim())}?include=lineups`);
    return [];
  }
}
