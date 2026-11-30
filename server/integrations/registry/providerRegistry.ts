import type {
  ProviderId,
  ProviderSummary,
} from '../../../src/types/liveDataIntegration.js';
import type { StructuredLogger } from '../../core/observability/structuredLogger.js';
import type {
  ProviderHealthCheckResult,
  SportsDataProviderAdapter,
} from '../contracts/providerAdapter.js';

export class ProviderRegistry {
  private readonly adapters = new Map<ProviderId, SportsDataProviderAdapter>();
  private readonly lastChecks = new Map<ProviderId, ProviderHealthCheckResult>();
  private activeProviderId: ProviderId = 'sandbox-fixture';
  private readonly logger?: StructuredLogger;

  constructor(logger?: StructuredLogger) {
    this.logger = logger;
  }

  register(adapter: SportsDataProviderAdapter, makeActive = false): void {
    this.adapters.set(adapter.providerId, adapter);
    this.lastChecks.set(adapter.providerId, {
      providerId: adapter.providerId,
      connectionStatus: adapter.getConnectionStatus(),
      checkedAt: new Date().toISOString(),
      latencyMs: null,
      isConfigured: adapter.isConfigured(),
      rateLimitRemaining: null,
      rateLimitResetAt: null,
      errorCode: adapter.isConfigured() ? null : 'MISSING_CREDENTIAL',
      detail: adapter.isConfigured()
        ? `${adapter.displayName} registrado.`
        : `${adapter.displayName} registrado em estado NOT_CONFIGURED.`,
    });

    if (makeActive) {
      this.activeProviderId = adapter.providerId;
    }

    this.logger?.record({
      matchId: 'global',
      operation: 'PROVIDER_REGISTER',
      processingDuration: 0,
      result: 'OK',
      detail: `${adapter.providerId} (${adapter.tier}) · configurado=${adapter.isConfigured()}`,
    });
  }

  getAdapter(providerId: ProviderId): SportsDataProviderAdapter | undefined {
    return this.adapters.get(providerId);
  }

  getActiveProviderId(): ProviderId {
    return this.activeProviderId;
  }

  getActiveAdapter(): SportsDataProviderAdapter {
    const active = this.adapters.get(this.activeProviderId);
    if (!active) {
      throw new Error(`Provedor ativo '${this.activeProviderId}' não registrado.`);
    }
    return active;
  }

  /**
   * Seleciona o provedor ativo sem failover silencioso.
   * Permite selecionar provedores não configurados para inspeção diagnóstica explícita,
   * mas qualquer tentativa de ingestão real falha de modo explícito (NOT_CONFIGURED).
   */
  setActiveProvider(providerId: ProviderId): ProviderSummary {
    const adapter = this.adapters.get(providerId);
    if (!adapter) {
      throw new Error(`Provedor '${providerId}' não está registrado no hub.`);
    }
    this.activeProviderId = providerId;
    const summary = this.getProviderSummary(providerId)!;
    this.logger?.record({
      matchId: 'global',
      operation: 'PROVIDER_REGISTER',
      processingDuration: 0,
      result: adapter.isConfigured() ? 'OK' : 'REJECTED',
      errorCode: adapter.isConfigured() ? undefined : 'NOT_CONFIGURED',
      detail: `Provedor ativo alterado para ${providerId} (${summary.connectionStatus}).`,
    });
    return summary;
  }

  async checkProviderHealth(providerId: ProviderId): Promise<ProviderHealthCheckResult> {
    const adapter = this.adapters.get(providerId);
    if (!adapter) {
      throw new Error(`Provedor '${providerId}' não registrado.`);
    }
    const result = await adapter.checkHealth();
    this.lastChecks.set(providerId, result);
    this.logger?.record({
      matchId: 'global',
      operation: 'PROVIDER_HEALTH_CHECK',
      processingDuration: result.latencyMs ?? 0,
      result: result.connectionStatus === 'CONNECTED' ? 'OK' : 'REJECTED',
      errorCode: result.errorCode ?? undefined,
      detail: `${providerId}: ${result.connectionStatus} (${result.detail})`,
    });
    return result;
  }

  recordHeartbeat(
    providerId: ProviderId,
    patch: Partial<ProviderHealthCheckResult>,
  ): void {
    const current = this.lastChecks.get(providerId);
    if (!current) return;
    this.lastChecks.set(providerId, {
      ...current,
      ...patch,
      checkedAt: patch.checkedAt ?? new Date().toISOString(),
    });
  }

  getProviderSummary(providerId: ProviderId): ProviderSummary | null {
    const adapter = this.adapters.get(providerId);
    if (!adapter) return null;
    const last = this.lastChecks.get(providerId);
    return {
      providerId: adapter.providerId,
      displayName: adapter.displayName,
      tier: adapter.tier,
      feedClassification: adapter.feedClassification,
      isRealExternalProvider: adapter.isRealExternalProvider,
      isConfigured: adapter.isConfigured(),
      isActive: this.activeProviderId === adapter.providerId,
      ingestionMode: adapter.ingestionMode,
      connectionStatus: last?.connectionStatus ?? adapter.getConnectionStatus(),
      capabilities: adapter.capabilities,
      lastCheckedAt: last?.checkedAt ?? new Date().toISOString(),
      lastSuccessfulFetchAt:
        last?.connectionStatus === 'CONNECTED' ? last.checkedAt : null,
      lastEventAt: null,
      statusDetail: last?.detail ?? adapter.capabilities.notes,
    };
  }

  listProviders(): ProviderSummary[] {
    return Array.from(this.adapters.keys())
      .map((id) => this.getProviderSummary(id)!)
      .filter(Boolean);
  }
}
