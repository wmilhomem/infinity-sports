import { HISTORICAL_TEST_MATCH_METADATA, HISTORICAL_TEST_RAW_FEED } from '../core/feeds/historicalTestFeed.js';
import type { StructuredLogger } from '../core/observability/structuredLogger.js';
import { SportsIntelligenceRuntime } from '../core/sportsIntelligenceRuntime.js';
import { LiveFeedIngestionService } from './liveFeedIngestionService.js';
import { ExternalEntityMapper } from './normalizers/entityMapper.js';
import { ApiFootballAdapter } from './providers/apiFootballAdapter.js';
import { SandboxFixtureAdapter } from './providers/sandboxFixtureAdapter.js';
import { SportmonksAdapter } from './providers/sportmonksAdapter.js';
import { SportradarAdapter } from './providers/sportradarAdapter.js';
import { ProviderRegistry } from './registry/providerRegistry.js';
import { FeedHealthMonitor } from './reliability/feedHealthMonitor.js';
import { FeedReconciliationService } from './reliability/feedReconciliationService.js';
import { WebhookVerifier } from './security/webhookVerifier.js';

export interface SportsDataIntegrationHub {
  runtime: SportsIntelligenceRuntime;
  entityMapper: ExternalEntityMapper;
  registry: ProviderRegistry;
  healthMonitor: FeedHealthMonitor;
  reconciliation: FeedReconciliationService;
  webhookVerifier: WebhookVerifier;
  ingestionService: LiveFeedIngestionService;
  logger: StructuredLogger;
}

export function createSportsDataIntegrationHub(
  runtime: SportsIntelligenceRuntime = new SportsIntelligenceRuntime(),
): SportsDataIntegrationHub {
  const logger = runtime.getLogger();
  const entityMapper = new ExternalEntityMapper();
  const registry = new ProviderRegistry(logger);
  const healthMonitor = new FeedHealthMonitor(registry, 90_000);
  const reconciliation = new FeedReconciliationService();
  const webhookVerifier = new WebhookVerifier(300);

  const apiFootball = new ApiFootballAdapter(entityMapper);
  const sportmonks = new SportmonksAdapter(entityMapper);
  const sportradar = new SportradarAdapter();
  const sandbox = new SandboxFixtureAdapter(entityMapper, HISTORICAL_TEST_MATCH_METADATA);

  registry.register(sandbox, true);
  registry.register(apiFootball, false);
  registry.register(sportmonks, false);
  registry.register(sportradar, false);

  healthMonitor.recordProviderSuccess('sandbox-fixture', runtime.matchId);
  runtime.setExternalLineage('sandbox-fixture', 'SIMULAÇÃO');

  const ingestionService = new LiveFeedIngestionService({
    runtime,
    registry,
    entityMapper,
    healthMonitor,
    reconciliation,
    webhookVerifier,
    logger,
    initialRawFeed: HISTORICAL_TEST_RAW_FEED,
  });

  return {
    runtime,
    entityMapper,
    registry,
    healthMonitor,
    reconciliation,
    webhookVerifier,
    ingestionService,
    logger,
  };
}
