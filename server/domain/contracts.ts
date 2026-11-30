import type {
  AgentProfile,
  DemoMatchSummary,
  DemoRequestPayload,
  DemoRequestRecord,
  SportSlug,
  StudioModuleStatus,
} from '../../src/types/sports.js';

/**
 * Contratos arquiteturais para futura integração com:
 * - PostgreSQL / Cloud SQL (persistência relacional)
 * - FastAPI / Redis / Event Bus (camada de inteligência assíncrona)
 * - Provedores oficiais de dados esportivos licenciados
 */
export interface SportsDataAdapter {
  readonly adapterName: string;
  readonly isSimulation: boolean;
  listMatches(sport?: SportSlug): Promise<DemoMatchSummary[]>;
  getMatchById(matchId: string): Promise<DemoMatchSummary | null>;
}

export interface AgentOrchestratorPort {
  listAgents(): Promise<AgentProfile[]>;
  listModules(): Promise<StudioModuleStatus[]>;
}

export interface DemoRequestRepository {
  save(payload: DemoRequestPayload): Promise<DemoRequestRecord>;
  listAll(): Promise<DemoRequestRecord[]>;
}
