import type {
  AgentProfile,
  DemoMatchSummary,
  DemoRequestPayload,
  SportSlug,
  StudioOverviewPayload,
} from '../../types/sports';

export async function fetchStudioOverview(): Promise<StudioOverviewPayload> {
  const response = await fetch('/api/studio/overview');
  if (!response.ok) {
    throw new Error('Falha ao carregar dados demonstrativos do estúdio.');
  }
  return response.json();
}

export async function fetchStudioMatches(sport?: SportSlug): Promise<DemoMatchSummary[]> {
  const query = sport ? `?sport=${encodeURIComponent(sport)}` : '';
  const response = await fetch(`/api/studio/matches${query}`);
  if (!response.ok) {
    throw new Error('Falha ao listar partidas demonstrativas.');
  }
  const data = (await response.json()) as { matches: DemoMatchSummary[] };
  return data.matches;
}

export async function fetchStudioAgents(): Promise<AgentProfile[]> {
  const response = await fetch('/api/studio/agents');
  if (!response.ok) {
    throw new Error('Falha ao carregar agentes de IA.');
  }
  const data = (await response.json()) as { agents: AgentProfile[] };
  return data.agents;
}

export async function submitDemoRequest(
  payload: DemoRequestPayload,
): Promise<{ success: boolean; message: string; requestId: string }> {
  const response = await fetch('/api/demo-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as {
    success?: boolean;
    message?: string;
    requestId?: string;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || 'Não foi possível enviar sua solicitação.');
  }

  return {
    success: Boolean(data.success),
    message: data.message || 'Solicitação recebida.',
    requestId: data.requestId || '',
  };
}
