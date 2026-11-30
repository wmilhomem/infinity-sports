import type {
  AgentProfile,
  DemoMatchSummary,
  SportSlug,
  StudioModuleStatus,
} from '../../src/types/sports.js';
import type { AgentOrchestratorPort, SportsDataAdapter } from '../domain/contracts.js';

const DEMO_MATCHES: DemoMatchSummary[] = [
  {
    id: 'sim-fut-001',
    sport: 'futebol',
    sportLabel: 'Futebol',
    competition: 'Série Demonstrativa Nacional',
    homeTeam: 'Equipe Azul',
    awayTeam: 'Equipe Vermelha',
    homeScore: 2,
    awayScore: 1,
    clock: '64:18',
    period: '2º Tempo',
    state: 'Em andamento (Simulação)',
    possessionHome: 57,
    possessionAway: 43,
    eventsCount: 18,
    activeAgents: ['ORION', 'PLAY', 'TACTIC', 'METRIC', 'FACTCHECK'],
    isSimulation: true,
    timeline: [
      {
        id: 'ev-1',
        minute: '12:04',
        team: 'Equipe Azul',
        type: 'goal',
        title: 'Gol em transição rápida',
        description: 'Equipe Azul explora corredor esquerdo após recuperação no meio-campo.',
        pitchX: 86,
        pitchY: 38,
      },
      {
        id: 'ev-2',
        minute: '38:42',
        team: 'Equipe Vermelha',
        type: 'goal',
        title: 'Empate em bola parada',
        description: 'Cobrança ensaiada encontra finalização limpa na segunda trave.',
        pitchX: 14,
        pitchY: 54,
      },
      {
        id: 'ev-3',
        minute: '58:15',
        team: 'Equipe Azul',
        type: 'goal',
        title: 'Virada após pressão alta',
        description: 'Bloco adiantado força erro de saída e gera finalização de dentro da área.',
        pitchX: 88,
        pitchY: 49,
      },
    ],
    momentumSeries: [
      { minute: "0'", homeMomentum: 52, awayMomentum: 48 },
      { minute: "15'", homeMomentum: 64, awayMomentum: 36 },
      { minute: "30'", homeMomentum: 49, awayMomentum: 51 },
      { minute: "45'", homeMomentum: 44, awayMomentum: 56 },
      { minute: "60'", homeMomentum: 68, awayMomentum: 32 },
    ],
    metrics: [
      { label: 'Posse de bola', homeValue: '57%', awayValue: '43%' },
      { label: 'Finalizações', homeValue: '11', awayValue: '7' },
      { label: 'No alvo', homeValue: '5', awayValue: '3' },
      { label: 'Índice de pressão', homeValue: '74', awayValue: '51' },
      { label: 'Passes certos', homeValue: '348', awayValue: '261' },
    ],
  },
  {
    id: 'sim-bas-002',
    sport: 'basquete',
    sportLabel: 'Basquete',
    competition: 'Circuito Demonstrativo de Quadra',
    homeTeam: 'Equipe Norte',
    awayTeam: 'Equipe Sul',
    homeScore: 78,
    awayScore: 74,
    clock: '04:22',
    period: '4º Quarto',
    state: 'Em andamento (Simulação)',
    possessionHome: 51,
    possessionAway: 49,
    eventsCount: 34,
    activeAgents: ['ORION', 'PLAY', 'METRIC', 'ATHLETE', 'VOICE'],
    isSimulation: true,
    timeline: [
      {
        id: 'ev-b1',
        minute: 'Q3 02:10',
        team: 'Equipe Norte',
        type: 'attack',
        title: 'Sequência de 8 pontos sem resposta',
        description: 'Pick-and-roll central abre arremessos livres no perímetro.',
        pitchX: 72,
        pitchY: 32,
      },
      {
        id: 'ev-b2',
        minute: 'Q4 06:45',
        team: 'Equipe Sul',
        type: 'tactic',
        title: 'Ajuste para defesa por zona 2-3',
        description: 'Equipe Sul fecha o garrafão para reduzir infiltrações.',
        pitchX: 28,
        pitchY: 50,
      },
    ],
    momentumSeries: [
      { minute: 'Q1', homeMomentum: 54, awayMomentum: 46 },
      { minute: 'Q2', homeMomentum: 47, awayMomentum: 53 },
      { minute: 'Q3', homeMomentum: 61, awayMomentum: 39 },
      { minute: 'Q4', homeMomentum: 55, awayMomentum: 45 },
    ],
    metrics: [
      { label: 'Aproveitamento FG', homeValue: '49,2%', awayValue: '46,8%' },
      { label: 'Rebotes totais', homeValue: '34', awayValue: '31' },
      { label: 'Assistências', homeValue: '21', awayValue: '18' },
      { label: 'Bolas de 3 pts', homeValue: '10/24', awayValue: '8/22' },
    ],
  },
  {
    id: 'sim-ten-003',
    sport: 'tenis',
    sportLabel: 'Tênis',
    competition: 'Torneio Aberto Simulado',
    homeTeam: 'Atleta A (Simulação)',
    awayTeam: 'Atleta B (Simulação)',
    homeScore: 2,
    awayScore: 1,
    clock: '1h42m',
    period: '3º Set · 4–3',
    state: 'Em andamento (Simulação)',
    possessionHome: 54,
    possessionAway: 46,
    eventsCount: 27,
    activeAgents: ['ORION', 'PLAY', 'METRIC', 'CONTEXT'],
    isSimulation: true,
    timeline: [
      {
        id: 'ev-t1',
        minute: 'Set 2',
        team: 'Equipe Vermelha',
        type: 'recovery',
        title: 'Quebra de serviço no 7º game',
        description: 'Devolução profunda no segundo saque neutraliza subida à rede.',
        pitchX: 20,
        pitchY: 42,
      },
      {
        id: 'ev-t2',
        minute: 'Set 3',
        team: 'Equipe Azul',
        type: 'attack',
        title: 'Confirmação de saque sem perder pontos',
        description: 'Três primeiros saques abertos garantem vantagem no placar.',
        pitchX: 80,
        pitchY: 60,
      },
    ],
    momentumSeries: [
      { minute: 'Set 1', homeMomentum: 62, awayMomentum: 38 },
      { minute: 'Set 2', homeMomentum: 41, awayMomentum: 59 },
      { minute: 'Set 3', homeMomentum: 58, awayMomentum: 42 },
    ],
    metrics: [
      { label: '1º Saque em quadra', homeValue: '68%', awayValue: '61%' },
      { label: 'Aces', homeValue: '9', awayValue: '6' },
      { label: 'Break points', homeValue: '3/7', awayValue: '2/5' },
      { label: 'Winners', homeValue: '29', awayValue: '24' },
    ],
  },
  {
    id: 'sim-aut-004',
    sport: 'automobilismo',
    sportLabel: 'Automobilismo',
    competition: 'Endurance Simulado 240km',
    homeTeam: 'Escuderia Delta #14',
    awayTeam: 'Escuderia Ômega #07',
    homeScore: 1,
    awayScore: 2,
    clock: 'Volta 31/48',
    period: 'Stint 2',
    state: 'Programado (Simulação)',
    possessionHome: 50,
    possessionAway: 50,
    eventsCount: 14,
    activeAgents: ['ORION', 'METRIC', 'CONTEXT', 'EDITOR'],
    isSimulation: true,
    timeline: [
      {
        id: 'ev-a1',
        minute: 'Volta 19',
        team: 'Equipe Azul',
        type: 'tactic',
        title: 'Janela de pit stop antecipada (undercut)',
        description: 'Troca para composto médio reduz diferença para 1,4 segundos.',
        pitchX: 50,
        pitchY: 50,
      },
    ],
    momentumSeries: [
      { minute: 'V10', homeMomentum: 48, awayMomentum: 52 },
      { minute: 'V20', homeMomentum: 57, awayMomentum: 43 },
      { minute: 'V30', homeMomentum: 53, awayMomentum: 47 },
    ],
    metrics: [
      { label: 'Melhor volta', homeValue: '1:28.412', awayValue: '1:28.605' },
      { label: 'Pit stops', homeValue: '1 (2,6s)', awayValue: '1 (2,9s)' },
      { label: 'Ultrapassagens', homeValue: '4', awayValue: '2' },
    ],
  },
  {
    id: 'sim-vol-005',
    sport: 'volei',
    sportLabel: 'Vôlei',
    competition: 'Supercopa Demonstrativa',
    homeTeam: 'Seleção Leste',
    awayTeam: 'Seleção Oeste',
    homeScore: 2,
    awayScore: 2,
    clock: 'Set 5 · 11–10',
    period: 'Tie-break',
    state: 'Programado (Simulação)',
    possessionHome: 52,
    possessionAway: 48,
    eventsCount: 22,
    activeAgents: ['ORION', 'PLAY', 'TACTIC', 'VOICE'],
    isSimulation: true,
    timeline: [
      {
        id: 'ev-v1',
        minute: 'Set 4',
        team: 'Equipe Vermelha',
        type: 'recovery',
        title: 'Sequência de dois bloqueios simples',
        description: 'Leitura rápida na saída de rede força quinto set.',
        pitchX: 45,
        pitchY: 35,
      },
    ],
    momentumSeries: [
      { minute: 'S1', homeMomentum: 58, awayMomentum: 42 },
      { minute: 'S2', homeMomentum: 45, awayMomentum: 55 },
      { minute: 'S3', homeMomentum: 60, awayMomentum: 40 },
      { minute: 'S4', homeMomentum: 44, awayMomentum: 56 },
    ],
    metrics: [
      { label: 'Eficiência ofensiva', homeValue: '54%', awayValue: '51%' },
      { label: 'Pontos de bloqueio', homeValue: '11', awayValue: '13' },
      { label: 'Aces no saque', homeValue: '6', awayValue: '5' },
    ],
  },
];

const DEMO_AGENTS: AgentProfile[] = [
  {
    id: 'ORION',
    name: 'ORION',
    role: 'Coordenador',
    description:
      'Orquestra o roteamento de eventos entre agentes, define prioridades editoriais e sincroniza o tempo de resposta da transmissão.',
    status: 'Disponível',
    specialty: 'Orquestração multiagente e fila de eventos',
    lastAction: 'Priorizou evento de gol na simulação Equipe Azul vs Equipe Vermelha',
    isSimulation: true,
  },
  {
    id: 'PLAY',
    name: 'PLAY',
    role: 'Narrador',
    description:
      'Converte lances normalizados em narração fluida, adaptando ritmo, entonação textual e vocabulário à modalidade em curso.',
    status: 'Em processamento',
    specialty: 'Narração dinâmica em tempo real',
    lastAction: 'Sintetizando descrição de transição ofensiva no segundo tempo',
    isSimulation: true,
  },
  {
    id: 'TACTIC',
    name: 'TACTIC',
    role: 'Analista tático',
    description:
      'Interpreta formações, compactação entre linhas, zonas de pressão e ajustes estratégicos a partir de coordenadas espaciais.',
    status: 'Disponível',
    specialty: 'Leitura espacial, posicionamento e estratégia',
    lastAction: 'Identificou subida de bloco da Equipe Azul para zona 3',
    isSimulation: true,
  },
  {
    id: 'METRIC',
    name: 'METRIC',
    role: 'Estatístico',
    description:
      'Calcula séries históricas, probabilidades de evento, médias móveis de posse e indicadores comparativos em formato tabular.',
    status: 'Disponível',
    specialty: 'Modelagem estatística e séries temporais',
    lastAction: 'Atualizou índice de pressão e contagem de passes da partida',
    isSimulation: true,
  },
  {
    id: 'ATHLETE',
    name: 'ATHLETE',
    role: 'Especialista em atletas',
    description:
      'Monitora carga de participação, sequência individual, duelos diretos e histórico de desempenho por função.',
    status: 'Aguardando dados',
    specialty: 'Desempenho individual e comparações de função',
    lastAction: 'Aguardando telemetria individual autorizada no fluxo de demonstração',
    isSimulation: true,
  },
  {
    id: 'CONTEXT',
    name: 'CONTEXT',
    role: 'Contextualização',
    description:
      'Enriquece a narrativa com histórico da competição, cenários de classificação e impacto do resultado no torneio.',
    status: 'Disponível',
    specialty: 'Contexto de campeonato e narrativa editorial',
    lastAction: 'Preparou síntese de impacto na tabela simulada',
    isSimulation: true,
  },
  {
    id: 'EDITOR',
    name: 'EDITOR',
    role: 'Produtor editorial',
    description:
      'Seleciona quais insights entram no ar, equilibra tempo de fala entre narrador e comentaristas e evita redundâncias.',
    status: 'Em processamento',
    specialty: 'Curadoria editorial e ritmo de transmissão',
    lastAction: 'Alternando janela entre comentário tático e gráfico estatístico',
    isSimulation: true,
  },
  {
    id: 'VOICE',
    name: 'VOICE',
    role: 'Gestão de voz',
    description:
      'Prepara perfis vocais, pausas prosódicas, pronúncia de nomes esportivos e marcações para futura camada TTS.',
    status: 'Aguardando dados',
    specialty: 'Direção vocal e marcação prosódica',
    lastAction: 'Em espera para síntese de áudio na camada de transmissão futura',
    isSimulation: true,
  },
  {
    id: 'FACTCHECK',
    name: 'FACTCHECK',
    role: 'Validação factual',
    description:
      'Confere consistência numérica entre narração gerada e evento estruturado antes da exibição em tela.',
    status: 'Disponível',
    specialty: 'Auditoria factual e consistência de placar',
    lastAction: 'Validou placar 2–1 e contagem de finalizações sem divergência',
    isSimulation: true,
  },
];

const DEMO_MODULES: StudioModuleStatus[] = [
  {
    id: 'mod-data-hub',
    name: 'Sports Data Hub',
    layer: 'Ingestão',
    status: 'Nominal (Demonstração)',
    description: 'Adaptador local de demonstração ativo; pronto para conectores licenciados.',
  },
  {
    id: 'mod-event-proc',
    name: 'Event Processing Engine',
    layer: 'Normalização',
    status: 'Nominal (Demonstração)',
    description: 'Padronização de eventos esportivos em esquema unificado multiesportivo.',
  },
  {
    id: 'mod-analytics',
    name: 'Sports Analytics Engine',
    layer: 'Inteligência',
    status: 'Nominal (Demonstração)',
    description: 'Cálculo determinístico de posse, pressão e séries de momentum.',
  },
  {
    id: 'mod-multiagent',
    name: 'Multi-Agent AI',
    layer: 'Orquestração',
    status: 'Nominal (Demonstração)',
    description: '9 agentes configurados com estados monitorados para demonstração.',
  },
  {
    id: 'mod-voice',
    name: 'Voice Engine',
    layer: 'Áudio',
    status: 'Em espera (Demonstração)',
    description: 'Contrato de saída preparado para futura integração com motores TTS.',
  },
  {
    id: 'mod-broadcast',
    name: 'Broadcast Engine',
    layer: 'Produção',
    status: 'Nominal (Demonstração)',
    description: 'Composição visual de cenas, placares, campo virtual e lower-thirds.',
  },
];

export class DemoSportsAdapter implements SportsDataAdapter, AgentOrchestratorPort {
  readonly adapterName = 'demo-sports-adapter';
  readonly isSimulation = true;

  async listMatches(sport?: SportSlug): Promise<DemoMatchSummary[]> {
    if (!sport || sport === 'outras') {
      return DEMO_MATCHES;
    }
    return DEMO_MATCHES.filter((match) => match.sport === sport);
  }

  async getMatchById(matchId: string): Promise<DemoMatchSummary | null> {
    return DEMO_MATCHES.find((match) => match.id === matchId) ?? null;
  }

  async listAgents(): Promise<AgentProfile[]> {
    return DEMO_AGENTS;
  }

  async listModules(): Promise<StudioModuleStatus[]> {
    return DEMO_MODULES;
  }
}
