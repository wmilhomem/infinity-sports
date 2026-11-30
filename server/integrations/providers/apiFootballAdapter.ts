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

const API_FOOTBALL_ORIGIN = 'https://v3.football.api-sports.io';

interface ApiFootballFixtureResponseItem {
  fixture?: {
    id?: number;
    date?: string;
    timestamp?: number;
    status?: { short?: string; elapsed?: number | null; extra?: number | null };
  };
  league?: { id?: number; name?: string; country?: string; season?: number };
  teams?: {
    home?: { id?: number; name?: string };
    away?: { id?: number; name?: string };
  };
  goals?: { home?: number | null; away?: number | null };
}

interface ApiFootballEventItem {
  time?: { elapsed?: number | null; extra?: number | null };
  team?: { id?: number; name?: string };
  player?: { id?: number | null; name?: string | null };
  assist?: { id?: number | null; name?: string | null };
  type?: string;
  detail?: string;
  comments?: string | null;
}

export class ApiFootballAdapter implements SportsDataProviderAdapter {
  readonly providerId = 'api-football' as const;
  readonly displayName = 'API-FOOTBALL (v3 REST)';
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
    supportsCorrectionReferences: false,
    supportsCancellations: false,
    documentedMinPollingIntervalMs: 15_000,
    maxRequestsPerMinuteDocumented: 30,
    notes:
      'REST polling v3. Eventos cobrem gols, cartões, substituições e VAR com minuto/acréscimos, sem coordenadas espaciais X/Y nem passes individuais.',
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

  private getApiKey(): string | undefined {
    const raw = process.env.API_FOOTBALL_KEY?.trim();
    return raw && raw.length > 0 ? raw : undefined;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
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
    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.lastStatus = 'NOT_CONFIGURED';
      throw new Error('API_FOOTBALL_KEY não configurada no servidor.');
    }
    if (!pathAndQuery.startsWith('/')) {
      throw new Error('Caminho de endpoint inválido para API-FOOTBALL.');
    }

    const url = new URL(pathAndQuery, API_FOOTBALL_ORIGIN);
    if (url.origin !== API_FOOTBALL_ORIGIN) {
      throw new Error('Origem bloqueada por proteção SSRF.');
    }

    const t0 = performance.now();
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'x-apisports-key': apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    const latencyMs = Number((performance.now() - t0).toFixed(2));

    const remainingHeader = response.headers.get('x-ratelimit-requests-remaining');
    const rateLimitRemaining =
      remainingHeader !== null && Number.isFinite(Number(remainingHeader))
        ? Number(remainingHeader)
        : null;

    if (response.status === 401 || response.status === 403) {
      this.lastStatus = 'AUTH_ERROR';
      throw new Error(`Falha de autenticação no provedor API-FOOTBALL (HTTP ${response.status}).`);
    }

    if (!response.ok) {
      this.lastStatus = 'UNAVAILABLE';
      throw new Error(`API-FOOTBALL indisponível (HTTP ${response.status}).`);
    }

    const payload = (await response.json()) as { response?: T; errors?: Record<string, string> | unknown[] };
    if (payload.errors && !Array.isArray(payload.errors) && Object.keys(payload.errors).length > 0) {
      const msg = Object.values(payload.errors).join('; ');
      if (msg.toLowerCase().includes('token') || msg.toLowerCase().includes('key')) {
        this.lastStatus = 'AUTH_ERROR';
      } else {
        this.lastStatus = 'UNAVAILABLE';
      }
      throw new Error(`Erro reportado pelo provedor API-FOOTBALL: ${msg}`);
    }

    this.lastStatus = 'CONNECTED';
    return {
      data: (payload.response ?? ([] as unknown as T)) as T,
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
        detail: 'Credencial API_FOOTBALL_KEY ausente em process.env (provedor real não configurado).',
      };
    }

    try {
      const res = await this.requestJson<unknown>('/status');
      return {
        providerId: this.providerId,
        connectionStatus: 'CONNECTED',
        checkedAt,
        latencyMs: res.latencyMs,
        isConfigured: true,
        rateLimitRemaining: res.rateLimitRemaining,
        rateLimitResetAt: null,
        errorCode: null,
        detail: 'Handshake /status confirmado com API-FOOTBALL v3.',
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
        detail: err instanceof Error ? err.message : 'Erro ao consultar /status da API-FOOTBALL.',
      };
    }
  }

  async fetchCompetitions(): Promise<ExternalCompetition[]> {
    const res = await this.requestJson<
      Array<{ league?: { id?: number; name?: string }; country?: { name?: string }; seasons?: Array<{ year?: number; current?: boolean }> }>
    >('/leagues?current=true');

    return res.data.slice(0, 25).map((item) => {
      const currentSeason = item.seasons?.find((s) => s.current) ?? item.seasons?.[0];
      return {
        providerId: this.providerId,
        externalId: String(item.league?.id ?? ''),
        name: String(item.league?.name ?? 'Competição sem nome'),
        country: String(item.country?.name ?? 'Internacional'),
        seasonYear: Number(currentSeason?.year ?? new Date().getUTCFullYear()),
      };
    });
  }

  async fetchLiveMatches(): Promise<ExternalMatch[]> {
    const nowIso = new Date().toISOString();
    const res = await this.requestJson<ApiFootballFixtureResponseItem[]>('/fixtures?live=all');

    return res.data.map((item) => {
      const extMatchId = String(item.fixture?.id ?? '');
      const homeExtId = String(item.teams?.home?.id ?? '');
      const awayExtId = String(item.teams?.away?.id ?? '');
      const matchMap = this.entityMapper.resolve(this.providerId, 'MATCH', extMatchId);
      const homeMap = this.entityMapper.resolve(this.providerId, 'TEAM', homeExtId, item.teams?.home?.name);
      const awayMap = this.entityMapper.resolve(this.providerId, 'TEAM', awayExtId, item.teams?.away?.name);

      const clock = this.timestamps.normalizeMatchClock({
        elapsedMinutes: item.fixture?.status?.elapsed ?? 0,
        extraMinutes: item.fixture?.status?.extra ?? 0,
        statusCode: item.fixture?.status?.short ?? 'LIVE',
      });

      return {
        providerId: this.providerId,
        externalId: extMatchId,
        canonicalMatchId: matchMap?.canonicalId ?? null,
        competition: {
          providerId: this.providerId,
          externalId: String(item.league?.id ?? ''),
          name: item.league?.name ?? 'Competição',
          country: item.league?.country ?? 'Internacional',
          seasonYear: item.league?.season ?? new Date().getUTCFullYear(),
        },
        homeTeam: {
          providerId: this.providerId,
          externalId: homeExtId,
          canonicalId: homeMap?.canonicalId ?? null,
          name: item.teams?.home?.name ?? homeExtId,
        },
        awayTeam: {
          providerId: this.providerId,
          externalId: awayExtId,
          canonicalId: awayMap?.canonicalId ?? null,
          name: item.teams?.away?.name ?? awayExtId,
        },
        status: clock.phase === 'HALFTIME' ? 'HALFTIME' : clock.phase === 'FINISHED' ? 'FINISHED' : 'LIVE',
        clock,
        score: {
          home: Number(item.goals?.home ?? 0),
          away: Number(item.goals?.away ?? 0),
        },
        kickoffAtUtc: this.timestamps.normalizeUtc(item.fixture?.date ?? item.fixture?.timestamp, nowIso).utcIso,
        providerUpdatedAt: nowIso,
        feedClassification: 'LIVE',
      };
    });
  }

  async fetchMatchEvents(matchExternalId: string): Promise<ProviderEventBatch> {
    if (!/^\d+$/.test(matchExternalId.trim())) {
      throw new Error('Identificador de fixture API-FOOTBALL inválido.');
    }
    const fetchedAt = new Date().toISOString();
    const res = await this.requestJson<ApiFootballEventItem[]>(
      `/fixtures/events?fixture=${encodeURIComponent(matchExternalId.trim())}`,
    );

    const events = res.data.map((ev, index) => {
      const elapsed = ev.time?.elapsed ?? 0;
      const extra = ev.time?.extra ?? 0;
      const teamExtId = String(ev.team?.id ?? 'unknown-team');
      const playerExtId = ev.player?.id ? String(ev.player.id) : undefined;
      const syntheticProviderEventId = `af-${matchExternalId}-${index}-${elapsed}-${extra}-${teamExtId}-${ev.type ?? 'ev'}`;

      const input: ExternalRawEventInput = {
        providerId: this.providerId,
        providerEventId: syntheticProviderEventId,
        matchExternalId,
        sequenceHint: index + 1,
        action: 'NEW',
        rawType: String(ev.type ?? 'Event'),
        rawDetail: ev.detail,
        teamExternalId: teamExtId,
        teamName: ev.team?.name,
        athleteExternalId: playerExtId,
        athleteName: ev.player?.name ?? undefined,
        assistAthleteExternalId: ev.assist?.id ? String(ev.assist.id) : undefined,
        assistAthleteName: ev.assist?.name ?? undefined,
        occurredAt: fetchedAt,
        providerUpdatedAt: fetchedAt,
        elapsedMinutes: elapsed,
        extraMinutes: extra,
        seconds: 0,
        statusCode: elapsed > 45 ? '2H' : '1H',
        note: ev.comments ?? ev.detail ?? ev.type,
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
      throw new Error('Identificador de fixture API-FOOTBALL inválido.');
    }
    const fetchedAt = new Date().toISOString();
    const res = await this.requestJson<
      Array<{ team?: { id?: number }; statistics?: Array<{ type?: string; value?: string | number | null }> }>
    >(`/fixtures/statistics?fixture=${encodeURIComponent(matchExternalId.trim())}`);

    if (!res.data || res.data.length < 2) return null;

    const parseStats = (statsList: Array<{ type?: string; value?: string | number | null }> = []) => {
      const findNum = (label: string): number | undefined => {
        const found = statsList.find((s) => s.type?.toLowerCase() === label.toLowerCase());
        if (!found || found.value === null || found.value === undefined) return undefined;
        const cleaned = String(found.value).replace('%', '').trim();
        const num = Number(cleaned);
        return Number.isFinite(num) ? num : undefined;
      };
      return {
        shots: findNum('Total Shots'),
        shotsOnTarget: findNum('Shots on Goal'),
        possessionPct: findNum('Ball Possession'),
        passes: findNum('Total passes'),
        corners: findNum('Corner Kicks'),
        fouls: findNum('Fouls'),
        yellowCards: findNum('Yellow Cards'),
        xg: findNum('expected_goals'),
      };
    };

    return {
      providerId: this.providerId,
      matchExternalId,
      updatedAtUtc: fetchedAt,
      isRetroactiveAdjustment: false,
      home: parseStats(res.data[0]?.statistics),
      away: parseStats(res.data[1]?.statistics),
    };
  }

  async fetchMatchLineups(matchExternalId: string): Promise<ExternalLineup[]> {
    if (!/^\d+$/.test(matchExternalId.trim())) {
      throw new Error('Identificador de fixture API-FOOTBALL inválido.');
    }
    const res = await this.requestJson<
      Array<{
        team?: { id?: number };
        formation?: string;
        startXI?: Array<{ player?: { id?: number; name?: string; number?: number; pos?: string } }>;
        substitutes?: Array<{ player?: { id?: number; name?: string; number?: number; pos?: string } }>;
      }>
    >(`/fixtures/lineups?fixture=${encodeURIComponent(matchExternalId.trim())}`);

    return res.data.map((entry) => {
      const teamExtId = String(entry.team?.id ?? '');
      const mapPlayer = (p?: { id?: number; name?: string; number?: number; pos?: string }) => {
        const extId = String(p?.id ?? '');
        const resolved = this.entityMapper.resolve(this.providerId, 'ATHLETE', extId, p?.name);
        return {
          providerId: this.providerId,
          externalId: extId,
          canonicalId: resolved?.canonicalId ?? null,
          teamExternalId: teamExtId,
          name: p?.name ?? 'Atleta',
          shirtNumber: p?.number,
          position: p?.pos,
        };
      };
      return {
        providerId: this.providerId,
        matchExternalId,
        teamExternalId: teamExtId,
        formation: entry.formation,
        starters: (entry.startXI ?? []).map((item) => mapPlayer(item.player)),
        substitutes: (entry.substitutes ?? []).map((item) => mapPlayer(item.player)),
      };
    });
  }
}
