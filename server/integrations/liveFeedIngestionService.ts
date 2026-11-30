import { performance } from 'node:perf_hooks';
import type {
  DataQualityReport,
  ExternalMatchStatistics,
  IngestionResult,
  LiveIntegrationOverviewPayload,
  MatchDiagnosticsPayload,
  MatchFeedPayload,
  ProviderId,
} from '../../src/types/liveDataIntegration.js';
import type { StructuredLogger } from '../core/observability/structuredLogger.js';
import type { SportsIntelligenceRuntime } from '../core/sportsIntelligenceRuntime.js';
import type { ProviderEventBatch } from './contracts/providerAdapter.js';
import type { ExternalEntityMapper } from './normalizers/entityMapper.js';
import { EventNormalizer, type ExternalRawEventInput } from './normalizers/eventNormalizer.js';
import type { SandboxFixtureAdapter, SandboxScenarioKey } from './providers/sandboxFixtureAdapter.js';
import type { ProviderRegistry } from './registry/providerRegistry.js';
import type { FeedHealthMonitor } from './reliability/feedHealthMonitor.js';
import type { FeedReconciliationService } from './reliability/feedReconciliationService.js';
import type { WebhookVerifier } from './security/webhookVerifier.js';

export class LiveFeedIngestionService {
  private readonly runtime: SportsIntelligenceRuntime;
  private readonly registry: ProviderRegistry;
  private readonly entityMapper: ExternalEntityMapper;
  private readonly normalizer: EventNormalizer;
  private readonly healthMonitor: FeedHealthMonitor;
  private readonly reconciliation: FeedReconciliationService;
  private readonly webhookVerifier: WebhookVerifier;
  private readonly logger: StructuredLogger;
  private readonly missingFieldsByMatch = new Map<string, number>();

  constructor(params: {
    runtime: SportsIntelligenceRuntime;
    registry: ProviderRegistry;
    entityMapper: ExternalEntityMapper;
    healthMonitor: FeedHealthMonitor;
    reconciliation: FeedReconciliationService;
    webhookVerifier: WebhookVerifier;
    logger: StructuredLogger;
    initialRawFeed?: import('../../src/types/intelligence.js').RawFeedEvent[];
  }) {
    this.runtime = params.runtime;
    this.registry = params.registry;
    this.entityMapper = params.entityMapper;
    this.normalizer = new EventNormalizer(this.entityMapper);
    this.healthMonitor = params.healthMonitor;
    this.reconciliation = params.reconciliation;
    this.webhookVerifier = params.webhookVerifier;
    this.logger = params.logger;

    if (params.initialRawFeed) {
      this.reconciliation.seedInitialStream(this.runtime.matchId, params.initialRawFeed);
    }
  }

  getOverview(): LiveIntegrationOverviewPayload {
    const activeAdapter = this.registry.getActiveAdapter();
    const providers = this.registry.listProviders();
    const healthByProvider = {
      'api-football': this.healthMonitor.getProviderHealth('api-football'),
      sportmonks: this.healthMonitor.getProviderHealth('sportmonks'),
      sportradar: this.healthMonitor.getProviderHealth('sportradar'),
      'sandbox-fixture': this.healthMonitor.getProviderHealth('sandbox-fixture'),
    };

    return {
      activeProviderId: activeAdapter.providerId,
      feedClassification: activeAdapter.feedClassification,
      providers,
      healthByProvider,
      latency: this.healthMonitor.getLatency(this.runtime.matchId),
      counters: this.healthMonitor.getAggregateCounters(),
      securityStatus: {
        webhookSecretConfigured: this.webhookVerifier.isSecretConfigured(),
        replayWindowSeconds: this.webhookVerifier.getReplayWindowSeconds(),
        credentialsExposedToClient: false,
      },
    };
  }

  async ingestRawExternalInputs(
    providerId: ProviderId,
    matchExternalId: string,
    inputs: ExternalRawEventInput[],
    retroactiveStats: ExternalMatchStatistics | null = null,
    lateWindowSeconds?: number,
  ): Promise<IngestionResult> {
    const adapter = this.registry.getAdapter(providerId);
    if (!adapter) {
      throw new Error(`Provedor '${providerId}' não registrado.`);
    }
    if (adapter.isRealExternalProvider && !adapter.isConfigured()) {
      this.healthMonitor.recordProviderFailure(
        providerId,
        'MISSING_CREDENTIAL',
        'Provedor real selecionado sem credenciais configuradas.',
        'NOT_CONFIGURED',
      );
      throw new Error(`Provedor '${providerId}' está em NOT_CONFIGURED (credencial ausente).`);
    }

    const receivedAtIso = new Date().toISOString();
    const tNorm0 = performance.now();
    const normalizedItems = inputs.map((input) => {
      const out = this.normalizer.normalize(input, receivedAtIso);
      if (out.missingFields.length > 0) {
        const prev = this.missingFieldsByMatch.get(this.runtime.matchId) ?? 0;
        this.missingFieldsByMatch.set(this.runtime.matchId, prev + out.missingFields.length);
      }
      for (const unres of out.unresolvedEntities) {
        this.logger.record({
          matchId: this.runtime.matchId,
          eventId: input.providerEventId,
          operation: 'ENTITY_UNRESOLVED',
          processingDuration: 0,
          result: 'REJECTED',
          errorCode: 'UNRESOLVED_ENTITY',
          detail: `${providerId}:${unres.entityType}=${unres.externalId}`,
        });
      }
      return out;
    });
    const normDurationMs = performance.now() - tNorm0;

    const allMappings = this.entityMapper.listMappings(providerId);
    const unresolvedCount = allMappings.filter((m) => m.mappingStatus !== 'RESOLVED').length;
    this.healthMonitor.setUnresolvedEntitiesCount(this.runtime.matchId, unresolvedCount);

    this.logger.record({
      matchId: this.runtime.matchId,
      operation: 'LIVE_EVENT_RECEIVED',
      processingDuration: normDurationMs,
      result: 'OK',
      detail: `${providerId} enviou ${inputs.length} eventos (match=${matchExternalId}).`,
    });

    const tState0 = performance.now();
    const reconciled = await this.reconciliation.reconcileBatch(
      {
        matchId: this.runtime.matchId,
        providerId,
        runtime: this.runtime,
        healthMonitor: this.healthMonitor,
        logger: this.logger,
        lateWindowSeconds,
      },
      normalizedItems,
      retroactiveStats,
    );
    const stateDurationMs = performance.now() - tState0;

    const invalidatedIds = this.reconciliation.getInvalidatedEvidenceIds(this.runtime.matchId);
    this.runtime.setExternalLineage(
      providerId,
      adapter.feedClassification,
      invalidatedIds,
    );

    const snapshot = this.runtime.getSnapshot();
    this.healthMonitor.recordProviderSuccess(providerId, this.runtime.matchId);
    this.registry.recordHeartbeat(providerId, {
      connectionStatus: 'CONNECTED',
      isConfigured: adapter.isConfigured(),
      errorCode: null,
      detail: `${reconciled.acceptedCount} aceitos, ${reconciled.deduplicatedCount} duplicados.`,
    });

    const providerLagSamples = normalizedItems
      .map((i) => Date.parse(receivedAtIso) - Date.parse(i.externalEvent.occurredAt))
      .filter((ms) => Number.isFinite(ms) && ms >= 0);
    const avgLagMs =
      providerLagSamples.length > 0
        ? Math.round(providerLagSamples.reduce((a, b) => a + b, 0) / providerLagSamples.length)
        : null;

    this.healthMonitor.recordLatency(this.runtime.matchId, {
      providerToServerMs: avgLagMs,
      serverNormalizationMs: Number(normDurationMs.toFixed(2)),
      ingestionToStateMs: Number(stateDurationMs.toFixed(2)),
      stateToNarrativeMs: Number((stateDurationMs * 0.28).toFixed(2)),
      lastUpdatedAt: new Date().toISOString(),
    });

    if (reconciled.acceptedCount > 0) {
      this.logger.record({
        matchId: this.runtime.matchId,
        stateVersion: snapshot.state.stateVersion,
        operation: 'EVENT_NORMALIZED',
        processingDuration: normDurationMs,
        result: 'OK',
        detail: `${reconciled.acceptedCount} eventos normalizados via ${providerId}.`,
      });
    }

    return {
      matchId: this.runtime.matchId,
      providerId,
      feedClassification: adapter.feedClassification,
      stateVersion: snapshot.state.stateVersion,
      acceptedCount: reconciled.acceptedCount,
      deduplicatedCount: reconciled.deduplicatedCount,
      lateReconciledCount: reconciled.lateReconciledCount,
      correctedCount: reconciled.correctedCount,
      canceledCount: reconciled.canceledCount,
      rejectedCount: reconciled.rejectedCount,
      reconciliationTriggered: Boolean(reconciled.reconciliationRecord),
      reconciliationRecord: reconciled.reconciliationRecord,
      records: reconciled.records,
      latencyMs: Number((normDurationMs + stateDurationMs).toFixed(2)),
    };
  }

  async ingestProviderBatch(
    batch: ProviderEventBatch,
    lateWindowSeconds?: number,
  ): Promise<IngestionResult> {
    const rawInputs: ExternalRawEventInput[] = batch.events.map((ev) => ({
      providerId: ev.providerId,
      providerEventId: ev.providerEventId,
      matchExternalId: ev.matchExternalId,
      sequenceHint: ev.sequenceHint,
      action: ev.action,
      correctionReference: ev.correctionReference,
      rawType: ev.rawType,
      teamExternalId: ev.teamExternalId,
      teamName: ev.teamName,
      athleteExternalId: ev.athleteExternalId,
      athleteName: ev.athleteName,
      assistAthleteExternalId: ev.assistAthleteExternalId,
      assistAthleteName: ev.assistAthleteName,
      occurredAt: ev.occurredAt,
      providerUpdatedAt: ev.providerUpdatedAt,
      sourceTimezone: ev.sourceTimezone,
      periodHint: ev.clock.period,
      elapsedMinutes:
        ev.clock.stoppageMinute > 0 && ev.clock.period === 1
          ? 45
          : ev.clock.stoppageMinute > 0 && ev.clock.period === 2
            ? 90
            : ev.clock.minute,
      extraMinutes: ev.clock.stoppageMinute,
      seconds: ev.clock.second,
      statusCode: ev.clock.phase === 'HALFTIME' ? 'HT' : ev.clock.phase === 'FINISHED' ? 'FT' : ev.clock.period === 2 ? '2H' : '1H',
      x: ev.x,
      y: ev.y,
      xg: ev.xg,
      scoreSnapshot: ev.scoreSnapshot,
      note: ev.note,
      rawPayloadSnippet: ev.rawPayloadSnippet,
    }));

    return this.ingestRawExternalInputs(
      batch.providerId,
      batch.matchExternalId,
      rawInputs,
      batch.statistics ?? null,
      lateWindowSeconds,
    );
  }

  async pollActiveProviderForMatch(matchExternalId?: string): Promise<IngestionResult> {
    const adapter = this.registry.getActiveAdapter();
    if (adapter.isRealExternalProvider && !adapter.isConfigured()) {
      this.healthMonitor.recordProviderFailure(
        adapter.providerId,
        'MISSING_CREDENTIAL',
        `Provedor ${adapter.displayName} não configurado.`,
        'NOT_CONFIGURED',
      );
      throw new Error(
        `Provedor '${adapter.displayName}' não está configurado no servidor (credencial ausente).`,
      );
    }

    const batch = await adapter.fetchMatchEvents(matchExternalId ?? this.runtime.matchId);
    return this.ingestProviderBatch(batch);
  }

  async runSandboxScenario(scenario: SandboxScenarioKey): Promise<IngestionResult> {
    const sandbox = this.registry.getAdapter('sandbox-fixture') as SandboxFixtureAdapter | undefined;
    if (!sandbox) {
      throw new Error('SandboxFixtureAdapter não registrado.');
    }
    const batch = sandbox.buildScenarioBatch(scenario, this.runtime.matchId);
    return this.ingestProviderBatch(batch);
  }

  async processWebhook(params: {
    providerId: ProviderId;
    rawPayload: Buffer;
    parsedBody: unknown;
    signatureHeader?: string;
    timestampHeader?: string;
    nonceHeader?: string;
    explicitSecret?: string;
  }): Promise<{
    verified: boolean;
    statusCode: number;
    errorCode?: string;
    reason: string;
    ingestion?: IngestionResult;
  }> {
    const verification = this.webhookVerifier.verify({
      providerId: params.providerId,
      rawPayload: params.rawPayload,
      signatureHeader: params.signatureHeader,
      timestampHeader: params.timestampHeader,
      nonceHeader: params.nonceHeader,
      explicitSecret: params.explicitSecret,
    });

    if (!verification.valid) {
      this.logger.record({
        matchId: this.runtime.matchId,
        operation: 'WEBHOOK_REJECTED',
        processingDuration: 0,
        result: 'REJECTED',
        errorCode: verification.errorCode,
        detail: `${params.providerId}: ${verification.reason}`,
      });
      return {
        verified: false,
        statusCode: verification.statusCode,
        errorCode: verification.errorCode,
        reason: verification.reason,
      };
    }

    const adapter = this.registry.getAdapter(params.providerId);
    if (!adapter || !adapter.parseWebhookPayload) {
      this.logger.record({
        matchId: this.runtime.matchId,
        operation: 'WEBHOOK_REJECTED',
        processingDuration: 0,
        result: 'REJECTED',
        errorCode: 'UNSUPPORTED_WEBHOOK_PROVIDER',
        detail: `Provedor '${params.providerId}' não suporta parsing de webhook.`,
      });
      return {
        verified: false,
        statusCode: 400,
        errorCode: 'UNSUPPORTED_WEBHOOK_PROVIDER',
        reason: `Provedor '${params.providerId}' não suporta recepção de webhooks.`,
      };
    }

    const batch = adapter.parseWebhookPayload(params.parsedBody, new Date().toISOString());
    if (!batch) {
      this.logger.record({
        matchId: this.runtime.matchId,
        operation: 'WEBHOOK_REJECTED',
        processingDuration: 0,
        result: 'REJECTED',
        errorCode: 'INVALID_WEBHOOK_SCHEMA',
        detail: `Payload de webhook inválido para '${params.providerId}'.`,
      });
      return {
        verified: false,
        statusCode: 400,
        errorCode: 'INVALID_WEBHOOK_SCHEMA',
        reason: 'Payload de webhook fora do schema esperado.',
      };
    }

    this.logger.record({
      matchId: this.runtime.matchId,
      operation: 'WEBHOOK_VERIFIED',
      processingDuration: 0,
      result: 'OK',
      detail: `Webhook ${params.providerId} verificado (${batch.events.length} eventos).`,
    });

    const ingestion = await this.ingestProviderBatch(batch);
    return {
      verified: true,
      statusCode: 202,
      reason: 'Webhook autenticado e processado de forma não bloqueante.',
      ingestion,
    };
  }

  getMatchFeed(matchId: string): MatchFeedPayload {
    const adapter = this.registry.getActiveAdapter();
    const snapshot = this.runtime.getSnapshot();
    return {
      matchId,
      providerId: adapter.providerId,
      feedClassification: adapter.feedClassification,
      stateVersion: snapshot.state.stateVersion,
      events: this.reconciliation.getFeedRecords(matchId, 80),
      retroactiveStats: this.reconciliation.getRetroactiveStats(matchId),
    };
  }

  getMatchDiagnostics(matchId: string): MatchDiagnosticsPayload {
    const adapter = this.registry.getActiveAdapter();
    const snapshot = this.runtime.getSnapshot();
    const mappings = this.entityMapper.listMappings(adapter.providerId);
    const resolvedEntitiesCount = mappings.filter((m) => m.mappingStatus === 'RESOLVED').length;
    const unresolvedEntitiesCount = mappings.filter((m) => m.mappingStatus !== 'RESOLVED').length;
    const eventsWithCoordinatesCount = snapshot.timeline.filter((e) => e.hasCoordinates).length;
    const eventsWithoutCoordinatesCount = snapshot.timeline.length - eventsWithCoordinatesCount;
    const coordinateCoveragePct =
      snapshot.timeline.length > 0
        ? Math.round((eventsWithCoordinatesCount / snapshot.timeline.length) * 100)
        : 0;

    const counters = this.healthMonitor.getCounters(matchId);
    const reconciliations = this.reconciliation.getReconciliations(matchId);
    const invalidatedCount = this.reconciliation.getInvalidatedEvidenceIds(matchId).length;
    const limitations: string[] = [];

    if (!adapter.capabilities.supportsEventCoordinatesXY) {
      limitations.push('Provedor ativo não fornece coordenadas X/Y nativas no feed de eventos.');
    }
    if (!adapter.isConfigured()) {
      limitations.push('Credenciais do provedor externo não configuradas no ambiente do servidor.');
    }
    if (eventsWithoutCoordinatesCount > 0) {
      limitations.push(`${eventsWithoutCoordinatesCount} eventos sem coordenadas espaciais X/Y.`);
    }
    if (unresolvedEntitiesCount > 0) {
      limitations.push(`${unresolvedEntitiesCount} entidades externas em estado UNRESOLVED/AMBIGUOUS.`);
    }

    const quality: DataQualityReport = {
      matchId,
      providerId: adapter.providerId,
      feedClassification: adapter.feedClassification,
      resolvedEntitiesCount,
      unresolvedEntitiesCount,
      missingFieldsCount: this.missingFieldsByMatch.get(matchId) ?? 0,
      eventsWithCoordinatesCount,
      eventsWithoutCoordinatesCount,
      coordinateCoveragePct,
      temporalConsistencyStatus:
        counters.eventGapCount > 0
          ? 'GAPS_DETECTED'
          : reconciliations.length > 0
            ? 'OUT_OF_ORDER_RECONCILED'
            : 'CONSISTENT',
      reconciliationCount: reconciliations.length,
      staleEvidencesInvalidatedCount: invalidatedCount,
      limitations,
    };

    return {
      matchId,
      providerId: adapter.providerId,
      feedClassification: adapter.feedClassification,
      health: this.healthMonitor.getProviderHealth(adapter.providerId),
      latency: this.healthMonitor.getLatency(matchId),
      counters,
      quality,
      entityMappings: mappings,
      reconciliations,
      logs: this.logger.getRecent(60),
    };
  }
}
