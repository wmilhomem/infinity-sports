export type LocaleCode = 'pt-BR' | 'en' | 'es';

export type SportSlug =
  | 'futebol'
  | 'basquete'
  | 'tenis'
  | 'automobilismo'
  | 'volei'
  | 'outras';

export type AgentStatus =
  | 'Disponível'
  | 'Em processamento'
  | 'Aguardando dados'
  | 'Desativado';

export type AgentRoleKey =
  | 'ORION'
  | 'PLAY'
  | 'TACTIC'
  | 'METRIC'
  | 'ATHLETE'
  | 'CONTEXT'
  | 'EDITOR'
  | 'VOICE'
  | 'FACTCHECK';

export interface AgentProfile {
  id: AgentRoleKey;
  name: string;
  role: string;
  description: string;
  status: AgentStatus;
  specialty: string;
  lastAction: string;
  isSimulation: boolean;
}

export type CommentarySpeaker = 'NARRADOR' | 'COMENTARISTA_TATICO' | 'ANALISTA_ESTATISTICO';

export interface SimulationCommentary {
  id: string;
  speaker: CommentarySpeaker;
  speakerLabel: string;
  agentCode: string;
  minute: string;
  text: string;
}

export interface TimelineEvent {
  id: string;
  minute: string;
  team: string;
  type: 'goal' | 'attack' | 'tactic' | 'recovery' | 'kickoff';
  title: string;
  description: string;
  pitchX: number;
  pitchY: number;
}

export interface MatchStats {
  blueScore: number;
  redScore: number;
  bluePossession: number;
  redPossession: number;
  blueShots: number;
  redShots: number;
  bluePressureIndex: number;
  redPressureIndex: number;
  bluePassesCompleted: number;
  redPassesCompleted: number;
  expectedGoalsBlue: number;
  expectedGoalsRed: number;
}

export interface DemoMatchSummary {
  id: string;
  sport: SportSlug;
  sportLabel: string;
  competition: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  clock: string;
  period: string;
  state: 'Em andamento (Simulação)' | 'Programado (Simulação)' | 'Encerrado (Simulação)';
  possessionHome: number;
  possessionAway: number;
  eventsCount: number;
  activeAgents: AgentRoleKey[];
  timeline: TimelineEvent[];
  momentumSeries: Array<{
    minute: string;
    homeMomentum: number;
    awayMomentum: number;
  }>;
  metrics: Array<{
    label: string;
    homeValue: string;
    awayValue: string;
  }>;
  isSimulation: true;
}

export interface StudioModuleStatus {
  id: string;
  name: string;
  layer: string;
  status: 'Nominal (Demonstração)' | 'Em espera (Demonstração)';
  description: string;
}

export interface StudioOverviewPayload {
  isSimulation: true;
  simulationNotice: string;
  ongoingCount: number;
  scheduledCount: number;
  modalitiesCount: number;
  activeAgentsCount: number;
  totalAgentsCount: number;
  matches: DemoMatchSummary[];
  agents: AgentProfile[];
  modules: StudioModuleStatus[];
  recentActivities: Array<{
    id: string;
    timestamp: string;
    module: string;
    summary: string;
  }>;
  throughputSeries: Array<{
    window: string;
    eventsProcessed: number;
    commentariesGenerated: number;
  }>;
}

export interface DemoRequestPayload {
  name: string;
  email: string;
  organization: string;
  segment:
    | 'Federação esportiva'
    | 'Organizador de competições'
    | 'Clube'
    | 'Portal esportivo'
    | 'Emissora'
    | 'Plataforma digital';
  message: string;
}

export interface DemoRequestRecord extends DemoRequestPayload {
  id: string;
  createdAt: string;
}
