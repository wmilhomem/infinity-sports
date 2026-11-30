import type {
  IngestionResult,
  LiveIntegrationOverviewPayload,
  MatchDiagnosticsPayload,
  MatchFeedPayload,
  ProviderId,
} from '../../types/liveDataIntegration';

export type SandboxScenarioAction =
  | 'normal_progression'
  | 'late_event'
  | 'correction_event'
  | 'canceled_event'
  | 'no_coordinates_event'
  | 'retroactive_stats';

export async function fetchIntegrationsOverview(): Promise<LiveIntegrationOverviewPayload> {
  const res = await fetch('/api/integrations/overview');
  if (!res.ok) {
    throw new Error('Falha ao carregar fontes de dados esportivos.');
  }
  return res.json();
}

export async function fetchMatchLiveFeed(matchId: string): Promise<MatchFeedPayload> {
  const res = await fetch(`/api/integrations/matches/${encodeURIComponent(matchId)}/feed`);
  if (!res.ok) {
    throw new Error('Falha ao carregar feed normalizado da partida.');
  }
  return res.json();
}

export async function fetchMatchDiagnostics(matchId: string): Promise<MatchDiagnosticsPayload> {
  const res = await fetch(`/api/integrations/matches/${encodeURIComponent(matchId)}/diagnostics`);
  if (!res.ok) {
    throw new Error('Falha ao carregar diagnóstico e qualidade do feed.');
  }
  return res.json();
}

export async function switchActiveProvider(providerId: ProviderId): Promise<{
  overview: LiveIntegrationOverviewPayload;
}> {
  const res = await fetch('/api/integrations/providers/active', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ providerId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao selecionar provedor.');
  }
  return data;
}

export async function runSandboxIntegrationScenario(
  matchId: string,
  scenario: SandboxScenarioAction,
): Promise<{
  result: IngestionResult;
  feed: MatchFeedPayload;
  diagnostics: MatchDiagnosticsPayload;
  overview: LiveIntegrationOverviewPayload;
}> {
  const res = await fetch(`/api/integrations/matches/${encodeURIComponent(matchId)}/ingest-sandbox`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao executar cenário de ingestão.');
  }
  return data;
}

export async function pollActiveProvider(matchId: string): Promise<{
  result: IngestionResult;
  feed: MatchFeedPayload;
  diagnostics: MatchDiagnosticsPayload;
  overview: LiveIntegrationOverviewPayload;
}> {
  const res = await fetch(`/api/integrations/matches/${encodeURIComponent(matchId)}/poll`, {
    method: 'POST',
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao consultar provedor ativo.');
  }
  return data;
}
