import type {
  ExternalCompetition,
  ExternalLineup,
  ExternalMatch,
  ExternalMatchEvent,
  ExternalMatchStatistics,
  FeedClassification,
  IngestionMode,
  ProviderCapabilities,
  ProviderConnectionStatus,
  ProviderId,
} from '../../../src/types/liveDataIntegration.js';

export interface ProviderHealthCheckResult {
  providerId: ProviderId;
  connectionStatus: ProviderConnectionStatus;
  checkedAt: string;
  latencyMs: number | null;
  isConfigured: boolean;
  rateLimitRemaining: number | null;
  rateLimitResetAt: string | null;
  errorCode: string | null;
  detail: string;
}

export interface ProviderEventBatch {
  providerId: ProviderId;
  matchExternalId: string;
  fetchedAt: string;
  events: ExternalMatchEvent[];
  statistics?: ExternalMatchStatistics | null;
  lineups?: ExternalLineup[];
  feedClassification: FeedClassification;
  rateLimitRemaining?: number | null;
}

export interface SportsDataProviderAdapter {
  readonly providerId: ProviderId;
  readonly displayName: string;
  readonly tier: 'FREE_SANDBOX' | 'COMMERCIAL_REST' | 'ENTERPRISE_STREAM';
  readonly ingestionMode: IngestionMode;
  readonly feedClassification: FeedClassification;
  readonly isRealExternalProvider: boolean;
  readonly capabilities: ProviderCapabilities;

  isConfigured(): boolean;
  getConnectionStatus(): ProviderConnectionStatus;
  checkHealth(): Promise<ProviderHealthCheckResult>;

  fetchCompetitions(): Promise<ExternalCompetition[]>;
  fetchLiveMatches(): Promise<ExternalMatch[]>;
  fetchMatchEvents(matchExternalId: string): Promise<ProviderEventBatch>;
  fetchMatchStatistics(matchExternalId: string): Promise<ExternalMatchStatistics | null>;
  fetchMatchLineups(matchExternalId: string): Promise<ExternalLineup[]>;

  parseWebhookPayload?(rawBody: unknown, receivedAtIso: string): ProviderEventBatch | null;
}
