import { GENERATED_ASSETS } from '../../config/assets';
import type { SportSlug } from '../../types/sports';

export interface PipelineStage {
  index: string;
  code: string;
  title: string;
  description: string;
  detail: string;
}

export interface ModalityShowcase {
  slug: SportSlug;
  name: string;
  image?: string;
  metrics: string[];
  summary: string;
}

export interface BroadcastFormatItem {
  id: 'live' | 'virtual' | 'studio' | 'analytics';
  code: string;
  title: string;
  description: string;
  capability: string;
}

export interface ArchitectureLayer {
  id: string;
  name: string;
  layerLabel: string;
  description: string;
  contractSummary: string;
}

export const HERO_ATTRIBUTES = [
  'Inteligência multiesportiva',
  'Narração e comentários por IA',
  'Broadcasting automatizado',
];

export const PRESENTATION_PILLARS = [
  {
    code: 'Intelligence',
    title: 'Dados estruturados, análises estatísticas e interpretação contextual',
    description:
      'Recebimento contínuo de eventos esportivos, normalização em esquema único e leitura tática automatizada para múltiplas modalidades.',
  },
  {
    code: 'Broadcasting',
    title: 'Narração, comentaristas virtuais e produção audiovisual automatizada',
    description:
      'Agentes especializados transformam acontecimentos em ritmo editorial, roteiro prosódico e composição gráfica em tempo real.',
  },
  {
    code: 'Experience',
    title: 'Experiências esportivas interativas e distribuição multicanal',
    description:
      'Entregue campos virtuais, estúdios automatizados, painéis analíticos e feeds estruturados em plataformas próprias ou parceiras.',
  },
];

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    index: '01',
    code: 'Data Ingestion',
    title: 'Ingestão de dados autorizados',
    description: 'Recebimento de dados esportivos de fornecedores autorizados.',
    detail:
      'Adaptadores isolados por provedor recebem telemetria, placares, coordenadas espaciais e eventos oficiais com validação de esquema.',
  },
  {
    index: '02',
    code: 'Event Processing',
    title: 'Normalização de eventos',
    description: 'Identificação e normalização dos acontecimentos.',
    detail:
      'Cada lance é classificado, deduplicado e convertido em um modelo de domínio uniforme, independente da modalidade.',
  },
  {
    index: '03',
    code: 'Sports Intelligence',
    title: 'Interpretação tática e estatística',
    description: 'Interpretação estatística, contextual e tática.',
    detail:
      'Motores analíticos calculam pressão, posse, eficiência e variações de cenário antes da formulação narrativa.',
  },
  {
    index: '04',
    code: 'AI Commentary',
    title: 'Produção editorial multiagente',
    description: 'Produção de narração e comentários especializados.',
    detail:
      'Narrador, comentarista tático, analista estatístico e validador factual atuam de forma coordenada e sem sobreposição.',
  },
  {
    index: '05',
    code: 'Broadcast Engine',
    title: 'Composição audiovisual híbrida',
    description: 'Composição audiovisual, vozes e gráficos.',
    detail:
      'Sincronização de cenas virtuais, placares dinâmicos, lower-thirds e preparação de voz sintética em camadas modulares.',
  },
  {
    index: '06',
    code: 'Distribution',
    title: 'Distribuição multicanal',
    description: 'Publicação em canais digitais e plataformas próprias.',
    detail:
      'Saídas preparadas para streaming digital, portais esportivos, aplicativos móveis, embeds white-label e APIs.',
  },
];

export const MODALITIES_SHOWCASE: ModalityShowcase[] = [
  {
    slug: 'futebol',
    name: 'Futebol',
    image: GENERATED_ASSETS.sports.futebol,
    metrics: ['Gols', 'Assistências', 'Finalizações', 'Posse', 'Pressão', 'Desempenho individual'],
    summary:
      'Leitura de compactação, transições ofensivas, zonas de pressão e construção de jogadas por setor.',
  },
  {
    slug: 'basquete',
    name: 'Basquete',
    image: GENERATED_ASSETS.sports.basquete,
    metrics: ['Pontos', 'Rebotes', 'Assistências', 'Eficiência', 'Aproveitamento'],
    summary:
      'Análise de ritmo de posse, arremessos por zona da quadra, sequências de pontuação e ajustes defensivos.',
  },
  {
    slug: 'tenis',
    name: 'Tênis',
    image: GENERATED_ASSETS.sports.tenis,
    metrics: ['Games', 'Sets', 'Aces', 'Break points', 'Desempenho no saque'],
    summary:
      'Monitoramento ponto a ponto de variação de serviço, devoluções vencedoras e momentos decisivos de quebra.',
  },
  {
    slug: 'automobilismo',
    name: 'Automobilismo',
    image: GENERATED_ASSETS.sports.automobilismo,
    metrics: ['Voltas', 'Tempos', 'Ultrapassagens', 'Pit stops', 'Estratégias'],
    summary:
      'Interpretação de ritmo por stint, janelas de parada, desgaste estratégico e evolução de intervalos na pista.',
  },
  {
    slug: 'volei',
    name: 'Vôlei',
    image: GENERATED_ASSETS.sports.volei,
    metrics: ['Pontos', 'Sets', 'Saques', 'Bloqueios', 'Eficiência ofensiva'],
    summary:
      'Leitura de distribuição de levantamento, eficiência de virada de bola, sequência de saque e leitura de bloqueio.',
  },
  {
    slug: 'outras',
    name: 'Outras modalidades',
    metrics: ['Módulos adaptáveis', 'Esquema extensível', 'Telemetria customizada'],
    summary:
      'Módulos de inteligência adaptáveis a diferentes modalidades, com ontologias configuráveis por regra de disputa.',
  },
];

export const BROADCAST_FORMATS: BroadcastFormatItem[] = [
  {
    id: 'live',
    code: 'LIVE BROADCAST',
    title: 'Transmissão com imagens esportivas devidamente licenciadas',
    description:
      'Camada inteligente sobreposta ao sinal autorizado com placares dinâmicos, leitura tática e narração sincronizada.',
    capability: 'Overlay gráfico + narração automatizada',
  },
  {
    id: 'virtual',
    code: 'VIRTUAL FIELD',
    title: 'Representação gráfica e animação de eventos esportivos',
    description:
      'Reconstrução vetorial da arena com movimentação de lances, zonas de calor e eventos minuto a minuto sem depender de vídeo.',
    capability: 'Baixa latência + cobertura multiesportiva',
  },
  {
    id: 'studio',
    code: 'AI STUDIO',
    title: 'Apresentadores e comentaristas virtuais',
    description:
      'Mesa redonda automatizada com alternância de vozes, pautas em tempo real e validação factual antes de ir ao ar.',
    capability: 'Orquestração multiagente + curadoria editorial',
  },
  {
    id: 'analytics',
    code: 'SPORTS ANALYTICS',
    title: 'Gráficos, indicadores, mapas e análises visuais',
    description:
      'Painéis visuais de alta densidade para segundas telas, portais esportivos, comissões técnicas e emissoras.',
    capability: 'Séries temporais + indicadores tabulares',
  },
];

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    id: 'data-hub',
    name: 'Sports Data Hub',
    layerLabel: 'Camada 01 · Conectividade',
    description:
      'Abstrai provedores de dados esportivos licenciados através de adaptadores padronizados e tolerantes a falhas.',
    contractSummary: 'Interface SportsDataAdapter · Preparada para múltiplos feeds',
  },
  {
    id: 'event-engine',
    name: 'Event Processing Engine',
    layerLabel: 'Camada 02 · Processamento',
    description:
      'Processa fluxos de eventos em alta frequência, valida integridade temporal e padroniza eventos por modalidade.',
    contractSummary: 'Pipeline assíncrono · Deduplicação e ordenação cronológica',
  },
  {
    id: 'analytics-engine',
    name: 'Sports Analytics Engine',
    layerLabel: 'Camada 03 · Cálculo',
    description:
      'Executa modelos estatísticos e táticos determinísticos para gerar indicadores comparativos e tendências.',
    contractSummary: 'Cálculo tabular · Séries históricas e indicadores de pressão',
  },
  {
    id: 'multi-agent',
    name: 'Multi-Agent AI',
    layerLabel: 'Camada 04 · Cognição',
    description:
      'Orquestra nove agentes especializados (ORION, PLAY, TACTIC, METRIC, ATHLETE, CONTEXT, EDITOR, VOICE e FACTCHECK).',
    contractSummary: 'Arquitetura Python / FastAPI futura · Validação factual em cadeia',
  },
  {
    id: 'voice-engine',
    name: 'Voice Engine',
    layerLabel: 'Camada 05 · Síntese',
    description:
      'Prepara marcações prosódicas, ritmo e controle de pronúncia para motores de síntese de voz.',
    contractSummary: 'Camada TTS desacoplada · Suporte previsto a múltiplos idiomas',
  },
  {
    id: 'broadcast-engine',
    name: 'Broadcast Engine',
    layerLabel: 'Camada 06 · Produção',
    description:
      'Combina cenas gráficas, placares, campo virtual e roteiros em composições prontas para exibição.',
    contractSummary: 'Preparado para FFmpeg, OBS e WebSockets em etapas futuras',
  },
  {
    id: 'distribution-hub',
    name: 'Distribution Hub',
    layerLabel: 'Camada 07 · Entrega',
    description:
      'Distribui transmissões, embeds white-label e APIs de inteligência para portais, emissoras e plataformas digitais.',
    contractSummary: 'HLS, APIs REST/Streaming e embeds multi-tenant',
  },
];

export const ENTERPRISE_AUDIENCES = [
  {
    title: 'Federações esportivas',
    description:
      'Amplie a cobertura oficial de divisões de base, torneios regionais e competições com produção automatizada escalável.',
  },
  {
    title: 'Organizadores de competições',
    description:
      'Padronize a entrega de estatísticas, narração e pacotes gráficos para todas as partidas da sua liga.',
  },
  {
    title: 'Clubes',
    description:
      'Crie canais próprios de acompanhamento em tempo real, análises de desempenho e experiências digitais para torcedores.',
  },
  {
    title: 'Portais esportivos',
    description:
      'Incorpore minutos a minuto inteligentes, campos virtuais e comentários contextualizados com integração modular.',
  },
  {
    title: 'Emissoras',
    description:
      'Apoie equipes editoriais com insights estatísticos em segundos, grafismos automáticos e cobertura complementar digital.',
  },
  {
    title: 'Plataformas digitais',
    description:
      'Consuma APIs de inteligência esportiva e experiências white-label prontas para operar em múltiplas modalidades.',
  },
];

export const ENTERPRISE_OFFERINGS = [
  'Narração automatizada multiesportiva',
  'Produção audiovisual híbrida e virtual',
  'Licenciamento tecnológico modular',
  'APIs de inteligência esportiva',
  'Soluções white-label configuráveis',
];
