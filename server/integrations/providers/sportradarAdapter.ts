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

/**
 * Adaptador Enterprise preparado para Sportradar Soccer API v4 / Live Data Feeds.
 * Exige contrato comercial e credencial SPORTRADAR_API_KEY no servidor;
 * sem chave configurada permanece estritamente em NOT_CONFIGURED.
 */
export class SportradarAdapter implements SportsDataProviderAdapter {
  readonly providerId = 'sportradar' as const;
  readonly displayName = 'Sportradar Soccer (Enterprise v4)';
  readonly tier = 'ENTERPRISE_STREAM' as const;
  readonly ingestionMode = 'WEBHOOK_PUSH' as const;
  readonly feedClassification = 'LIVE' as const;
  readonly isRealExternalProvider = true;

  readonly capabilities: ProviderCapabilities = {
    supportsLivePolling: true,
    supportsWebhooks: true,
    supportsWebSocket: true,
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
      'Adaptador preparado para contrato Enterprise (Sportradar). Capacidades de push/XY/xG dependem do pacote licenciado e permanecem NÃO VERIFICADAS sem sandbox/chave ativa.',
  };

  isConfigured(): boolean {
    const key = process.env.SPORTRADAR_API_KEY?.trim();
    return Boolean(key && key.length > 0);
  }

  getConnectionStatus(): ProviderConnectionStatus {
    return this.isConfigured() ? 'DISCONNECTED' : 'NOT_CONFIGURED';
  }

  async checkHealth(): Promise<ProviderHealthCheckResult> {
    return {
      providerId: this.providerId,
      connectionStatus: this.getConnectionStatus(),
      checkedAt: new Date().toISOString(),
      latencyMs: null,
      isConfigured: this.isConfigured(),
      rateLimitRemaining: null,
      rateLimitResetAt: null,
      errorCode: this.isConfigured() ? 'UNVERIFIED_SANDBOX' : 'MISSING_CREDENTIAL',
      detail: this.isConfigured()
        ? 'Chave presente, porém stream Enterprise Sportradar exige provisionamento de endpoint/trial licenciado.'
        : 'Credencial SPORTRADAR_API_KEY não configurada (licenciamento comercial requerido).',
    };
  }

  async fetchCompetitions(): Promise<ExternalCompetition[]> {
    throw new Error('SportradarAdapter requer contrato comercial e endpoint licenciado configurado.');
  }

  async fetchLiveMatches(): Promise<ExternalMatch[]> {
    throw new Error('SportradarAdapter requer contrato comercial e endpoint licenciado configurado.');
  }

  async fetchMatchEvents(): Promise<ProviderEventBatch> {
    throw new Error('SportradarAdapter requer contrato comercial e endpoint licenciado configurado.');
  }

  async fetchMatchStatistics(): Promise<ExternalMatchStatistics | null> {
    throw new Error('SportradarAdapter requer contrato comercial e endpoint licenciado configurado.');
  }

  async fetchMatchLineups(): Promise<ExternalLineup[]> {
    throw new Error('SportradarAdapter requer contrato comercial e endpoint licenciado configurado.');
  }
}
