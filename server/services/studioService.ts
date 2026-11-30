import type { DemoMatchSummary, SportSlug, StudioOverviewPayload } from '../../src/types/sports.js';
import { DemoSportsAdapter } from '../adapters/demoSportsAdapter.js';
import { SERVER_CONFIG } from '../config/env.js';

export class StudioService {
  private readonly adapter = new DemoSportsAdapter();

  async getOverview(): Promise<StudioOverviewPayload> {
    const [matches, agents, modules] = await Promise.all([
      this.adapter.listMatches(),
      this.adapter.listAgents(),
      this.adapter.listModules(),
    ]);

    const ongoingCount = matches.filter((m) => m.state.startsWith('Em andamento')).length;
    const scheduledCount = matches.filter((m) => m.state.startsWith('Programado')).length;
    const activeAgentsCount = agents.filter(
      (a) => a.status === 'Disponível' || a.status === 'Em processamento',
    ).length;

    return {
      isSimulation: true,
      simulationNotice: `Dados demonstrativos da plataforma ${SERVER_CONFIG.brandName}. Não representam eventos reais ao vivo.`,
      ongoingCount,
      scheduledCount,
      modalitiesCount: 6,
      activeAgentsCount,
      totalAgentsCount: agents.length,
      matches,
      agents,
      modules,
      recentActivities: [
        {
          id: 'act-1',
          timestamp: '64:18',
          module: 'PLAY · Narrador',
          summary: 'Narração gerada para recuperação ofensiva na partida Equipe Azul vs Equipe Vermelha (Simulação).',
        },
        {
          id: 'act-2',
          timestamp: '64:12',
          module: 'TACTIC · Analista',
          summary: 'Leitura de compactação entre linhas atualizada para o corredor direito (Simulação).',
        },
        {
          id: 'act-3',
          timestamp: '63:50',
          module: 'FACTCHECK · Validação',
          summary: 'Consistência de placar e contagem de finalizações verificada antes da exibição (Simulação).',
        },
        {
          id: 'act-4',
          timestamp: '62:30',
          module: 'ORION · Coordenador',
          summary: 'Prioridade editorial alternada entre síntese estatística e cena do campo virtual (Simulação).',
        },
      ],
      throughputSeries: [
        { window: 'T-25m', eventsProcessed: 18, commentariesGenerated: 12 },
        { window: 'T-20m', eventsProcessed: 24, commentariesGenerated: 16 },
        { window: 'T-15m', eventsProcessed: 31, commentariesGenerated: 22 },
        { window: 'T-10m', eventsProcessed: 27, commentariesGenerated: 19 },
        { window: 'T-5m', eventsProcessed: 36, commentariesGenerated: 25 },
        { window: 'Atual', eventsProcessed: 42, commentariesGenerated: 29 },
      ],
    };
  }

  async getMatches(sport?: SportSlug): Promise<DemoMatchSummary[]> {
    return this.adapter.listMatches(sport);
  }

  async getAgents() {
    return this.adapter.listAgents();
  }
}
