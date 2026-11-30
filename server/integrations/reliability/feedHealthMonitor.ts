import type {
  FeedLatencyMetrics,
  FeedReliabilityCounters,
  ProviderConnectionStatus,
  ProviderHealthMetrics,
  ProviderId,
} from '../../../src/types/liveDataIntegration.js';
import type { ProviderRegistry } from '../registry/providerRegistry.js';

export class FeedHealthMonitor {
  private readonly registry: ProviderRegistry;
  private readonly staleAfterMs: number;
  private readonly countersByMatch = new Map<string, FeedReliabilityCounters>();
  private readonly latencyByMatch = new Map<string, FeedLatencyMetrics>();
  private readonly healthStateByProvider = new Map<
    ProviderId,
    {
      consecutiveFailures: number;
      lastHeartbeatAt: string | null;
      lastErrorCode: string | null;
      lastErrorDetail: string | null;
      rateLimitRemaining: number | null;
      rateLimitResetAt: string | null;
      wasDisconnected: boolean;
      overrideStatus?: ProviderConnectionStatus;
    }
  >();

  constructor(registry: ProviderRegistry, staleAfterMs = 60_000) {
    this.registry = registry;
    this.staleAfterMs = staleAfterMs;
  }

  private ensureCounters(matchId: string): FeedReliabilityCounters {
    let existing = this.countersByMatch.get(matchId);
    if (!existing) {
      existing = {
        eventsReceivedCount: 0,
        eventsNormalizedCount: 0,
        eventsDeduplicatedCount: 0,
        lateEventsCount: 0,
        correctedEventsCount: 0,
        canceledEventsCount: 0,
        rejectedEventsCount: 0,
        eventGapCount: 0,
        reconnectCount: 0,
        unresolvedEntitiesCount: 0,
      };
      this.countersByMatch.set(matchId, existing);
    }
    return existing;
  }

  private ensureLatency(matchId: string): FeedLatencyMetrics {
    let existing = this.latencyByMatch.get(matchId);
    if (!existing) {
      existing = {
        providerToServerMs: null,
        serverNormalizationMs: 0,
        ingestionToStateMs: 0,
        stateToNarrativeMs: 0,
        lastUpdatedAt: null,
      };
      this.latencyByMatch.set(matchId, existing);
    }
    return existing;
  }

  private ensureProviderState(providerId: ProviderId) {
    let st = this.healthStateByProvider.get(providerId);
    if (!st) {
      st = {
        consecutiveFailures: 0,
        lastHeartbeatAt: null,
        lastErrorCode: null,
        lastErrorDetail: null,
        rateLimitRemaining: null,
        rateLimitResetAt: null,
        wasDisconnected: false,
      };
      this.healthStateByProvider.set(providerId, st);
    }
    return st;
  }

  incrementCounter(
    matchId: string,
    key: keyof FeedReliabilityCounters,
    delta = 1,
  ): void {
    const counters = this.ensureCounters(matchId);
    counters[key] += delta;
  }

  setUnresolvedEntitiesCount(matchId: string, count: number): void {
    const counters = this.ensureCounters(matchId);
    counters.unresolvedEntitiesCount = Math.max(0, count);
  }

  recordLatency(matchId: string, patch: Partial<FeedLatencyMetrics>): void {
    const current = this.ensureLatency(matchId);
    this.latencyByMatch.set(matchId, {
      ...current,
      ...patch,
      lastUpdatedAt: patch.lastUpdatedAt ?? new Date().toISOString(),
    });
  }

  recordProviderSuccess(
    providerId: ProviderId,
    matchId?: string,
    rateLimitRemaining: number | null = null,
  ): void {
    const st = this.ensureProviderState(providerId);
    if (st.wasDisconnected) {
      st.wasDisconnected = false;
      if (matchId) {
        this.incrementCounter(matchId, 'reconnectCount', 1);
      }
    }
    st.consecutiveFailures = 0;
    st.lastHeartbeatAt = new Date().toISOString();
    st.lastErrorCode = null;
    st.lastErrorDetail = null;
    st.overrideStatus = 'CONNECTED';
    if (rateLimitRemaining !== null) {
      st.rateLimitRemaining = rateLimitRemaining;
    }
  }

  recordProviderFailure(
    providerId: ProviderId,
    errorCode: string,
    detail: string,
    status: ProviderConnectionStatus = 'UNAVAILABLE',
  ): void {
    const st = this.ensureProviderState(providerId);
    st.consecutiveFailures += 1;
    st.lastErrorCode = errorCode;
    st.lastErrorDetail = detail;
    st.overrideStatus = status;
    if (status === 'DISCONNECTED' || status === 'UNAVAILABLE' || status === 'RECONNECTING') {
      st.wasDisconnected = true;
    }
  }

  markReconnecting(providerId: ProviderId): void {
    const st = this.ensureProviderState(providerId);
    st.wasDisconnected = true;
    st.overrideStatus = 'RECONNECTING';
  }

  getProviderHealth(
    providerId: ProviderId,
    nowMs = Date.now(),
  ): ProviderHealthMetrics {
    const adapter = this.registry.getAdapter(providerId);
    const st = this.ensureProviderState(providerId);

    if (!adapter || !adapter.isConfigured()) {
      return {
        providerId,
        connectionStatus: 'NOT_CONFIGURED',
        uptimeScorePct: 0,
        consecutiveFailures: st.consecutiveFailures,
        staleAfterMs: this.staleAfterMs,
        isStale: false,
        lastHeartbeatAt: st.lastHeartbeatAt,
        lastErrorCode: 'MISSING_CREDENTIAL',
        lastErrorDetail: 'Credenciais externas ausentes no servidor.',
        rateLimitRemaining: null,
        rateLimitResetAt: null,
      };
    }

    const lastMs = st.lastHeartbeatAt ? Date.parse(st.lastHeartbeatAt) : NaN;
    const isStale =
      Number.isFinite(lastMs) && nowMs - lastMs > this.staleAfterMs;

    let connectionStatus: ProviderConnectionStatus =
      st.overrideStatus ?? adapter.getConnectionStatus();

    if (connectionStatus === 'CONNECTED' && isStale) {
      connectionStatus = 'CONNECTED_STALE';
    }

    const uptimeScorePct =
      connectionStatus === 'CONNECTED'
        ? 100
        : connectionStatus === 'CONNECTED_STALE' || connectionStatus === 'LATE'
          ? 75
          : connectionStatus === 'RECONNECTING'
            ? 50
            : Math.max(0, 100 - st.consecutiveFailures * 25);

    return {
      providerId,
      connectionStatus,
      uptimeScorePct,
      consecutiveFailures: st.consecutiveFailures,
      staleAfterMs: this.staleAfterMs,
      isStale,
      lastHeartbeatAt: st.lastHeartbeatAt,
      lastErrorCode: st.lastErrorCode,
      lastErrorDetail: st.lastErrorDetail,
      rateLimitRemaining: st.rateLimitRemaining,
      rateLimitResetAt: st.rateLimitResetAt,
    };
  }

  getCounters(matchId: string): FeedReliabilityCounters {
    return { ...this.ensureCounters(matchId) };
  }

  getAggregateCounters(): FeedReliabilityCounters {
    const total: FeedReliabilityCounters = {
      eventsReceivedCount: 0,
      eventsNormalizedCount: 0,
      eventsDeduplicatedCount: 0,
      lateEventsCount: 0,
      correctedEventsCount: 0,
      canceledEventsCount: 0,
      rejectedEventsCount: 0,
      eventGapCount: 0,
      reconnectCount: 0,
      unresolvedEntitiesCount: 0,
    };
    for (const c of this.countersByMatch.values()) {
      total.eventsReceivedCount += c.eventsReceivedCount;
      total.eventsNormalizedCount += c.eventsNormalizedCount;
      total.eventsDeduplicatedCount += c.eventsDeduplicatedCount;
      total.lateEventsCount += c.lateEventsCount;
      total.correctedEventsCount += c.correctedEventsCount;
      total.canceledEventsCount += c.canceledEventsCount;
      total.rejectedEventsCount += c.rejectedEventsCount;
      total.eventGapCount += c.eventGapCount;
      total.reconnectCount += c.reconnectCount;
      total.unresolvedEntitiesCount += c.unresolvedEntitiesCount;
    }
    return total;
  }

  getLatency(matchId: string): FeedLatencyMetrics {
    return { ...this.ensureLatency(matchId) };
  }
}
