import type {
  CanonicalEvent,
  CanonicalEventType,
  StructuredLogEntry,
} from './intelligence.js';

export type ProviderId =
  | 'api-football'
  | 'sportmonks'
  | 'sportradar'
  | 'sandbox-fixture';

export type FeedClassification = 'LIVE' | 'SIMULAÇÃO' | 'HISTÓRICO' | 'DEMO';

export type ProviderConnectionStatus =
  | 'CONNECTED'
  | 'CONNECTED_STALE'
  | 'UPDATING'
  | 'LATE'
  | 'RECONNECTING'
  | 'DISCONNECTED'
  | 'NOT_CONFIGURED'
  | 'UNAVAILABLE'
  | 'AUTH_ERROR';

export type IngestionMode = 'POLLING_REST' | 'WEBHOOK_PUSH' | 'WEBSOCKET' | 'FIXTURE_REPLAY';

export interface ProviderCapabilities {
  supportsLivePolling: boolean;
  supportsWebhooks: boolean;
  supportsWebSocket: boolean;
  supportsEventCoordinatesXY: boolean;
  supportsExpectedGoalsXG: boolean;
  supportsLineups: boolean;
  supportsMatchStatistics: boolean;
  supportsPlayByPlayEvents: boolean;
  supportsStoppageTime: boolean;
  supportsExtraTimeAndPenalties: boolean;
  supportsCorrectionReferences: boolean;
  supportsCancellations: boolean;
  documentedMinPollingIntervalMs: number;
  maxRequestsPerMinuteDocumented?: number;
  notes: string;
}

export interface ProviderSummary {
  providerId: ProviderId;
  displayName: string;
  tier: 'FREE_SANDBOX' | 'COMMERCIAL_REST' | 'ENTERPRISE_STREAM';
  feedClassification: FeedClassification;
  isRealExternalProvider: boolean;
  isConfigured: boolean;
  isActive: boolean;
  ingestionMode: IngestionMode;
  connectionStatus: ProviderConnectionStatus;
  capabilities: ProviderCapabilities;
  lastCheckedAt: string;
  lastSuccessfulFetchAt: string | null;
  lastEventAt: string | null;
  statusDetail: string;
}

export type ExternalEntityType =
  | 'COMPETITION'
  | 'SEASON'
  | 'MATCH'
  | 'TEAM'
  | 'ATHLETE'
  | 'EVENT';

export type EntityMappingStatus = 'RESOLVED' | 'UNRESOLVED' | 'AMBIGUOUS';

export interface ExternalEntityReference {
  providerId: ProviderId;
  entityType: ExternalEntityType;
  externalId: string;
  canonicalId: string | null;
  externalLabel?: string;
  mappingStatus: EntityMappingStatus;
  firstSeenAt: string;
  lastSeenAt: string;
  reason?: string;
}

export interface ExternalCompetition {
  providerId: ProviderId;
  externalId: string;
  name: string;
  country: string;
  seasonYear: number;
}

export interface ExternalSeason {
  providerId: ProviderId;
  externalId: string;
  competitionExternalId: string;
  year: number;
  current: boolean;
}

export interface ExternalTeam {
  providerId: ProviderId;
  externalId: string;
  canonicalId: string | null;
  name: string;
  shortCode?: string;
}

export interface ExternalAthlete {
  providerId: ProviderId;
  externalId: string;
  canonicalId: string | null;
  teamExternalId: string;
  name: string;
  shirtNumber?: number;
  position?: string;
}

export interface ExternalLineup {
  providerId: ProviderId;
  matchExternalId: string;
  teamExternalId: string;
  formation?: string;
  starters: ExternalAthlete[];
  substitutes: ExternalAthlete[];
}

export type ExternalMatchClockPhase =
  | 'PRE_MATCH'
  | 'FIRST_HALF'
  | 'STOPPAGE_1T'
  | 'HALFTIME'
  | 'SECOND_HALF'
  | 'STOPPAGE_2T'
  | 'EXTRA_TIME_1'
  | 'EXTRA_TIME_2'
  | 'PENALTIES'
  | 'FINISHED';

export interface ExternalMatchClock {
  phase: ExternalMatchClockPhase;
  period: 1 | 2;
  minute: number;
  second: number;
  stoppageMinute: number;
  display: string;
  precisionLossNote?: string;
}

export type ExternalMatchStatus =
  | 'SCHEDULED'
  | 'LIVE'
  | 'HALFTIME'
  | 'EXTRA_TIME'
  | 'PENALTIES'
  | 'FINISHED'
  | 'SUSPENDED'
  | 'POSTPONED'
  | 'CANCELED';

export interface ExternalMatch {
  providerId: ProviderId;
  externalId: string;
  canonicalMatchId: string | null;
  competition: ExternalCompetition;
  homeTeam: ExternalTeam;
  awayTeam: ExternalTeam;
  status: ExternalMatchStatus;
  clock: ExternalMatchClock;
  score: {
    home: number;
    away: number;
  };
  kickoffAtUtc: string;
  providerUpdatedAt: string | null;
  feedClassification: FeedClassification;
}

export type ExternalEventAction = 'NEW' | 'UPDATE' | 'CORRECTION' | 'CANCEL';

export type ExternalEventKind =
  | 'KICKOFF'
  | 'PASS_SEQUENCE'
  | 'BALL_PROGRESSION'
  | 'RECOVERY'
  | 'INTERCEPTION'
  | 'SHOT_ON_TARGET'
  | 'SHOT_OFF_TARGET'
  | 'SHOT_SAVED'
  | 'GOAL'
  | 'OWN_GOAL'
  | 'PENALTY_GOAL'
  | 'PENALTY_MISSED'
  | 'CORNER'
  | 'FOUL'
  | 'YELLOW_CARD'
  | 'SECOND_YELLOW_CARD'
  | 'RED_CARD'
  | 'SUBSTITUTION'
  | 'OFFSIDE'
  | 'TACTICAL_SHIFT'
  | 'HALFTIME'
  | 'FULLTIME'
  | 'VAR_REVIEW';

export interface ExternalMatchEvent {
  providerId: ProviderId;
  providerEventId: string;
  matchExternalId: string;
  sequenceHint?: number;
  action: ExternalEventAction;
  correctionReference?: string;
  rawType: string;
  normalizedKind: ExternalEventKind;
  canonicalType: CanonicalEventType | null;
  teamExternalId: string;
  teamName: string;
  athleteExternalId?: string;
  athleteName?: string;
  assistAthleteExternalId?: string;
  assistAthleteName?: string;
  occurredAt: string;
  receivedAt: string;
  processedAt: string | null;
  providerUpdatedAt: string | null;
  sourceTimezone: string;
  clock: ExternalMatchClock;
  x: number | null;
  y: number | null;
  xg: number | null;
  scoreSnapshot?: {
    home: number;
    away: number;
  };
  note: string;
  payloadHash: string;
  rawPayloadSnippet?: Record<string, unknown>;
}

export interface ExternalMatchStatistics {
  providerId: ProviderId;
  matchExternalId: string;
  updatedAtUtc: string;
  isRetroactiveAdjustment: boolean;
  home: {
    shots?: number;
    shotsOnTarget?: number;
    possessionPct?: number;
    passes?: number;
    corners?: number;
    fouls?: number;
    yellowCards?: number;
    xg?: number;
  };
  away: {
    shots?: number;
    shotsOnTarget?: number;
    possessionPct?: number;
    passes?: number;
    corners?: number;
    fouls?: number;
    yellowCards?: number;
    xg?: number;
  };
}

export interface FeedLatencyMetrics {
  providerToServerMs: number | null;
  serverNormalizationMs: number;
  ingestionToStateMs: number;
  stateToNarrativeMs: number;
  lastUpdatedAt: string | null;
}

export interface FeedReliabilityCounters {
  eventsReceivedCount: number;
  eventsNormalizedCount: number;
  eventsDeduplicatedCount: number;
  lateEventsCount: number;
  correctedEventsCount: number;
  canceledEventsCount: number;
  rejectedEventsCount: number;
  eventGapCount: number;
  reconnectCount: number;
  unresolvedEntitiesCount: number;
}

export interface ProviderHealthMetrics {
  providerId: ProviderId;
  connectionStatus: ProviderConnectionStatus;
  uptimeScorePct: number;
  consecutiveFailures: number;
  staleAfterMs: number;
  isStale: boolean;
  lastHeartbeatAt: string | null;
  lastErrorCode: string | null;
  lastErrorDetail: string | null;
  rateLimitRemaining: number | null;
  rateLimitResetAt: string | null;
}

export interface DataQualityReport {
  matchId: string;
  providerId: ProviderId;
  feedClassification: FeedClassification;
  resolvedEntitiesCount: number;
  unresolvedEntitiesCount: number;
  missingFieldsCount: number;
  eventsWithCoordinatesCount: number;
  eventsWithoutCoordinatesCount: number;
  coordinateCoveragePct: number;
  temporalConsistencyStatus: 'CONSISTENT' | 'OUT_OF_ORDER_RECONCILED' | 'GAPS_DETECTED';
  reconciliationCount: number;
  staleEvidencesInvalidatedCount: number;
  limitations: string[];
}

export interface ReconciliationRecord {
  reconciliationId: string;
  matchId: string;
  providerId: ProviderId;
  reason:
    | 'LATE_EVENT'
    | 'OUT_OF_ORDER'
    | 'CORRECTION'
    | 'CANCELLATION'
    | 'RETROACTIVE_STATS'
    | 'RECONNECT_GAP_FILL';
  affectedEventIds: string[];
  stateVersionBefore: number;
  stateVersionAfter: number;
  invalidatedEvidenceIds: string[];
  detail: string;
  timestamp: string;
}

export interface LiveFeedEventRecord {
  id: string;
  providerId: ProviderId;
  providerEventId: string;
  canonicalEventId: string | null;
  canonicalSequence: number | null;
  canonicalEvent: CanonicalEvent | null;
  externalKind: ExternalEventKind;
  action: ExternalEventAction;
  correctionReference?: string;
  matchId: string;
  teamId: string | null;
  teamName: string;
  athleteId?: string | null;
  athleteName?: string;
  clockDisplay: string;
  occurredAt: string;
  receivedAt: string;
  processedAt: string;
  processingStatus:
    | 'NORMALIZED'
    | 'DEDUPLICATED'
    | 'LATE_RECONCILED'
    | 'CORRECTED'
    | 'CANCELED'
    | 'UNRESOLVED_ENTITY'
    | 'REJECTED';
  feedClassification: FeedClassification;
  hasCoordinates: boolean;
  reason: string;
}

export interface IngestionResult {
  matchId: string;
  providerId: ProviderId;
  feedClassification: FeedClassification;
  stateVersion: number;
  acceptedCount: number;
  deduplicatedCount: number;
  lateReconciledCount: number;
  correctedCount: number;
  canceledCount: number;
  rejectedCount: number;
  reconciliationTriggered: boolean;
  reconciliationRecord: ReconciliationRecord | null;
  records: LiveFeedEventRecord[];
  latencyMs: number;
}

export interface LiveIntegrationOverviewPayload {
  activeProviderId: ProviderId;
  feedClassification: FeedClassification;
  providers: ProviderSummary[];
  healthByProvider: Record<ProviderId, ProviderHealthMetrics>;
  latency: FeedLatencyMetrics;
  counters: FeedReliabilityCounters;
  securityStatus: {
    webhookSecretConfigured: boolean;
    replayWindowSeconds: number;
    credentialsExposedToClient: false;
  };
}

export interface MatchFeedPayload {
  matchId: string;
  providerId: ProviderId;
  feedClassification: FeedClassification;
  stateVersion: number;
  events: LiveFeedEventRecord[];
  retroactiveStats: ExternalMatchStatistics | null;
}

export interface MatchDiagnosticsPayload {
  matchId: string;
  providerId: ProviderId;
  feedClassification: FeedClassification;
  health: ProviderHealthMetrics;
  latency: FeedLatencyMetrics;
  counters: FeedReliabilityCounters;
  quality: DataQualityReport;
  entityMappings: ExternalEntityReference[];
  reconciliations: ReconciliationRecord[];
  logs: StructuredLogEntry[];
}
