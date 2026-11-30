import type {
  MatchStats,
  SimulationCommentary,
  TimelineEvent,
} from '../../types/sports';

export type SimulationScenarioKind = 'auto' | 'goal' | 'attack' | 'tactic' | 'recovery';

export interface MatchSimulationState {
  minuteNumeric: number;
  clockDisplay: string;
  stats: MatchStats;
  ballPosition: { x: number; y: number };
  lastPossessionTeam: 'Equipe Azul' | 'Equipe Vermelha';
  timeline: TimelineEvent[];
  commentaries: SimulationCommentary[];
  stepCount: number;
}

const INITIAL_TIMELINE: TimelineEvent[] = [
  {
    id: 'init-1',
    minute: '14:20',
    team: 'Equipe Azul',
    type: 'goal',
    title: 'Gol em infiltração pelo corredor interno',
    description:
      'Equipe Azul rompe a primeira linha de pressão e conclui na entrada da pequena área.',
    pitchX: 86,
    pitchY: 41,
  },
  {
    id: 'init-2',
    minute: '32:05',
    team: 'Equipe Vermelha',
    type: 'tactic',
    title: 'Ajuste de marcação em bloco médio',
    description:
      'Equipe Vermelha reduz espaços entre zaga e meio-campo para conter avanços centrais.',
    pitchX: 38,
    pitchY: 54,
  },
  {
    id: 'init-3',
    minute: '49:44',
    team: 'Equipe Vermelha',
    type: 'goal',
    title: 'Empate após transição em velocidade',
    description:
      'Recuperação no terço defensivo gera contra-ataque vertical finalizado no canto direito.',
    pitchX: 15,
    pitchY: 62,
  },
];

const INITIAL_COMMENTARIES: SimulationCommentary[] = [
  {
    id: 'comm-init-1',
    speaker: 'NARRADOR',
    speakerLabel: 'Narrador',
    agentCode: 'PLAY',
    minute: '49:44',
    text: 'Transição veloz da Equipe Vermelha pelo lado direito, bola alçada na área e conclusão firme para empatar o confronto demonstrativo.',
  },
  {
    id: 'comm-init-2',
    speaker: 'COMENTARISTA_TATICO',
    speakerLabel: 'Comentarista Tático',
    agentCode: 'TACTIC',
    minute: '49:50',
    text: 'A subida simultânea dos laterais da Equipe Azul deixou o corredor descoberto; o bloco médio da Equipe Vermelha explorou exatamente essa distância entre linhas.',
  },
  {
    id: 'comm-init-3',
    speaker: 'ANALISTA_ESTATISTICO',
    speakerLabel: 'Analista Estatístico',
    agentCode: 'METRIC',
    minute: '49:56',
    text: 'Foi a quarta finalização da Equipe Vermelha em menos de 12 segundos após recuperação. A posse segue em 56% para a Equipe Azul, mas o índice de pressão se equilibrou.',
  },
];

export function createInitialMatchSimulation(): MatchSimulationState {
  return {
    minuteNumeric: 54,
    clockDisplay: '54:12',
    stats: {
      blueScore: 1,
      redScore: 1,
      bluePossession: 56,
      redPossession: 44,
      blueShots: 8,
      redShots: 6,
      bluePressureIndex: 64,
      redPressureIndex: 58,
      bluePassesCompleted: 294,
      redPassesCompleted: 231,
      expectedGoalsBlue: 1.38,
      expectedGoalsRed: 1.12,
    },
    ballPosition: { x: 61, y: 46 },
    lastPossessionTeam: 'Equipe Azul',
    timeline: INITIAL_TIMELINE,
    commentaries: INITIAL_COMMENTARIES,
    stepCount: 0,
  };
}

interface EventTemplate {
  type: TimelineEvent['type'];
  team: 'Equipe Azul' | 'Equipe Vermelha';
  title: string;
  description: string;
  pitchX: number;
  pitchY: number;
  narrator: string;
  tactic: string;
  analyst: string;
  scoreDeltaBlue: number;
  scoreDeltaRed: number;
  shotsDeltaBlue: number;
  shotsDeltaRed: number;
  xgDeltaBlue: number;
  xgDeltaRed: number;
  possessionShift: number;
  pressureBlue: number;
  pressureRed: number;
}

const SCENARIO_TEMPLATES: EventTemplate[] = [
  {
    type: 'attack',
    team: 'Equipe Azul',
    title: 'Finalização perigosa após triangulação',
    description: 'Equipe Azul cria superioridade numérica pela esquerda e exige defesa difícil.',
    pitchX: 88,
    pitchY: 32,
    narrator:
      'Triangulação rápida da Equipe Azul na entrada da área! Passe em profundidade encontra o atacante livre, que finaliza firme para grande defesa.',
    tactic:
      'Observe o movimento de atração do meia central: ao puxar o marcador, ele abre a linha de passe diagonal nas costas do lateral.',
    analyst:
      'Oitava ação ofensiva da Equipe Azul no terço final. O índice de pressão sobe para 72 pontos e a expectativa de gol acumulada avança +0,24.',
    scoreDeltaBlue: 0,
    scoreDeltaRed: 0,
    shotsDeltaBlue: 1,
    shotsDeltaRed: 0,
    xgDeltaBlue: 0.24,
    xgDeltaRed: 0,
    possessionShift: 2,
    pressureBlue: 72,
    pressureRed: 54,
  },
  {
    type: 'goal',
    team: 'Equipe Azul',
    title: 'Gol em pressão pós-perda',
    description: 'Recuperação alta na intermediária resulta em finalização colocada no canto.',
    pitchX: 91,
    pitchY: 52,
    narrator:
      'Recuperação no campo ofensivo! A Equipe Azul retoma a bola, acelera pelo centro e bate colocado no ângulo inferior para assumir a liderança do placar.',
    tactic:
      'A compactação imediata após a perda impediu qualquer linha de passe segura na saída adversária — execução precisa do gatilho de pressão alta.',
    analyst:
      'Eficiência ofensiva elevada: 34% das finalizações da Equipe Azul nos últimos 10 minutos originaram-se em retomadas no campo de ataque.',
    scoreDeltaBlue: 1,
    scoreDeltaRed: 0,
    shotsDeltaBlue: 1,
    shotsDeltaRed: 0,
    xgDeltaBlue: 0.37,
    xgDeltaRed: 0,
    possessionShift: 1,
    pressureBlue: 76,
    pressureRed: 51,
  },
  {
    type: 'tactic',
    team: 'Equipe Vermelha',
    title: 'Reorganização para saída com três jogadores',
    description: 'Equipe Vermelha recua volante entre os zagueiros para superar pressão alta.',
    pitchX: 32,
    pitchY: 48,
    narrator:
      'A Equipe Vermelha ajusta a postura em campo, trabalha a bola com paciência desde a defesa e busca quebrar a linha de pressão rival.',
    tactic:
      'Com o volante afundando entre os dois zagueiros, a equipe forma uma base de três na saída e libera os alas para ganhar amplitude no meio.',
    analyst:
      'Nos últimos 4 minutos após o ajuste, a taxa de sucesso na primeira fase de construção subiu de 68% para 86%, reduzindo perdas perigosas.',
    scoreDeltaBlue: 0,
    scoreDeltaRed: 0,
    shotsDeltaBlue: 0,
    shotsDeltaRed: 0,
    xgDeltaBlue: 0,
    xgDeltaRed: 0.04,
    possessionShift: -2,
    pressureBlue: 65,
    pressureRed: 63,
  },
  {
    type: 'recovery',
    team: 'Equipe Vermelha',
    title: 'Interceptação no meio e contra-ataque vertical',
    description: 'Corte limpo no círculo central gera aceleração imediata até a meia-lua.',
    pitchX: 24,
    pitchY: 39,
    narrator:
      'Interceptação cirúrgica no meio-campo! A Equipe Vermelha dispara em velocidade pela faixa central e arrisca de média distância rente à trave.',
    tactic:
      'Leitura antecipada da linha de passe interior. Ao fechar o eixo central, a equipe transformou defesa em ataque com apenas três toques.',
    analyst:
      'Esta foi a décima primeira recuperação no setor intermediário. A velocidade média de progressão atingiu 6,4 metros por segundo.',
    scoreDeltaBlue: 0,
    scoreDeltaRed: 0,
    shotsDeltaBlue: 0,
    shotsDeltaRed: 1,
    xgDeltaBlue: 0,
    xgDeltaRed: 0.19,
    possessionShift: -1,
    pressureBlue: 62,
    pressureRed: 67,
  },
  {
    type: 'goal',
    team: 'Equipe Vermelha',
    title: 'Gol de bola parada ensaiada',
    description: 'Movimentação coordenada na área abre espaço na primeira trave.',
    pitchX: 12,
    pitchY: 44,
    narrator:
      'Cobrança precisa na primeira trave, desvio antecipado e bola no fundo da rede! A Equipe Vermelha volta a balançar as redes nesta simulação.',
    tactic:
      'Bloqueio móvel no centro da área liberou o atacante para atacar o espaço curto da primeira trave antes da recomposição defensiva.',
    analyst:
      'Segunda oportunidade clara criada em bolas paradas nesta partida. O equilíbrio estatístico volta ao confronto com diferença mínima de posse.',
    scoreDeltaBlue: 0,
    scoreDeltaRed: 1,
    shotsDeltaBlue: 0,
    shotsDeltaRed: 1,
    xgDeltaBlue: 0,
    xgDeltaRed: 0.41,
    possessionShift: -1,
    pressureBlue: 60,
    pressureRed: 71,
  },
];

export function simulateNextMatchEvent(
  prev: MatchSimulationState,
  scenario: SimulationScenarioKind = 'auto',
): MatchSimulationState {
  const candidates =
    scenario === 'auto'
      ? SCENARIO_TEMPLATES
      : SCENARIO_TEMPLATES.filter((item) => item.type === scenario);

  const pool = candidates.length > 0 ? candidates : SCENARIO_TEMPLATES;
  const template = pool[prev.stepCount % pool.length];

  const nextMinuteNum = Math.min(90, prev.minuteNumeric + 3);
  const seconds = String((prev.stepCount * 17 + 23) % 60).padStart(2, '0');
  const nextClock = `${String(nextMinuteNum).padStart(2, '0')}:${seconds}`;

  const nextBluePossession = Math.max(
    38,
    Math.min(68, prev.stats.bluePossession + template.possessionShift),
  );
  const nextRedPossession = 100 - nextBluePossession;

  const newEvent: TimelineEvent = {
    id: `sim-ev-${Date.now()}-${prev.stepCount}`,
    minute: nextClock,
    team: template.team,
    type: template.type,
    title: template.title,
    description: template.description,
    pitchX: template.pitchX,
    pitchY: template.pitchY,
  };

  const newCommentaries: SimulationCommentary[] = [
    {
      id: `comm-n-${Date.now()}-${prev.stepCount}`,
      speaker: 'NARRADOR',
      speakerLabel: 'Narrador',
      agentCode: 'PLAY',
      minute: nextClock,
      text: template.narrator,
    },
    {
      id: `comm-t-${Date.now()}-${prev.stepCount}`,
      speaker: 'COMENTARISTA_TATICO',
      speakerLabel: 'Comentarista Tático',
      agentCode: 'TACTIC',
      minute: nextClock,
      text: template.tactic,
    },
    {
      id: `comm-a-${Date.now()}-${prev.stepCount}`,
      speaker: 'ANALISTA_ESTATISTICO',
      speakerLabel: 'Analista Estatístico',
      agentCode: 'METRIC',
      minute: nextClock,
      text: template.analyst,
    },
  ];

  return {
    minuteNumeric: nextMinuteNum,
    clockDisplay: nextClock,
    stats: {
      blueScore: prev.stats.blueScore + template.scoreDeltaBlue,
      redScore: prev.stats.redScore + template.scoreDeltaRed,
      bluePossession: nextBluePossession,
      redPossession: nextRedPossession,
      blueShots: prev.stats.blueShots + template.shotsDeltaBlue,
      redShots: prev.stats.redShots + template.shotsDeltaRed,
      bluePressureIndex: template.pressureBlue,
      redPressureIndex: template.pressureRed,
      bluePassesCompleted:
        prev.stats.bluePassesCompleted + (template.team === 'Equipe Azul' ? 14 : 7),
      redPassesCompleted:
        prev.stats.redPassesCompleted + (template.team === 'Equipe Vermelha' ? 14 : 7),
      expectedGoalsBlue: Number(
        (prev.stats.expectedGoalsBlue + template.xgDeltaBlue).toFixed(2),
      ),
      expectedGoalsRed: Number(
        (prev.stats.expectedGoalsRed + template.xgDeltaRed).toFixed(2),
      ),
    },
    ballPosition: { x: template.pitchX, y: template.pitchY },
    lastPossessionTeam: template.team,
    timeline: [newEvent, ...prev.timeline].slice(0, 7),
    commentaries: newCommentaries,
    stepCount: prev.stepCount + 1,
  };
}
