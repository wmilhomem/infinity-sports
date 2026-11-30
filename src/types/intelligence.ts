export type AthleteRole = 'GOL' | 'DEF' | 'MEI' | 'ATA';

export interface CanonicalAthlete {
  id: string;
  name: string;
  number: number;
  role: AthleteRole;
  teamId: string;
}

export interface CanonicalTeam {
  id: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  formation: string;
  athletes: CanonicalAthlete[];
}

export interface CanonicalMatchMetadata {
  matchId: string;
  competition: string;
  venue: string;
  matchDate: string;
  sourceLabel: string;
  isHistoricalTestFeed: true;
  attackOrientationKnown?: boolean;
  homeTeam: CanonicalTeam;
  awayTeam: CanonicalTeam;
}

export type CanonicalEventType =
  | 'KICKOFF'
  | 'PASS_SEQUENCE'
  | 'RECOVERY'
  | 'SHOT_OFF_TARGET'
  | 'SHOT_SAVED'
  | 'GOAL'
  | 'CORNER'
  | 'FOUL'
  | 'YELLOW_CARD'
  | 'TACTICAL_SHIFT'
  | 'HALFTIME'
  | 'FULLTIME';

export type CanonicalZone = 'Defesa' | 'Meio' | 'Terço Final' | 'Indeterminada';
export type CanonicalCorridor = 'Esquerda' | 'Centro' | 'Direita' | 'Indeterminado';

export interface RawFeedEvent {
  sourceEventId: string;
  period: 1 | 2;
  minute: number;
  second: number;
  teamId: string;
  athleteId?: string;
  rawType: CanonicalEventType;
  x?: number | null;
  y?: number | null;
  xg?: number;
  note?: string;
}

export interface CanonicalEvent {
  sequence: number;
  sourceEventId: string;
  period: 1 | 2;
  minute: number;
  second: number;
  totalSeconds: number;
  clockDisplay: string;
  teamId: string;
  teamName: string;
  athleteId?: string;
  athleteName?: string;
  type: CanonicalEventType;
  x: number | null;
  y: number | null;
  hasCoordinates: boolean;
  zone: CanonicalZone;
  corridor: CanonicalCorridor;
  xg: number;
  note: string;
  isValidated: true;
}

export type EventValidationStatus =
  | 'ACCEPTED'
  | 'REJECTED_DUPLICATE'
  | 'REJECTED_OUT_OF_ORDER'
  | 'REJECTED_INVALID';

export interface EventValidationLog {
  id: string;
  sourceEventId: string;
  clockLabel: string;
  rawType: string;
  status: EventValidationStatus;
  reason: string;
}

export interface TeamMatchMetrics {
  shots: number;
  shotsOnTarget: number;
  passes: number;
  recoveries: number;
  corners: number;
  fouls: number;
  yellowCards: number;
  xg: number;
  pressureIndex: number;
}

export type TacticalPhase =
  | 'Pré-jogo'
  | 'Construção'
  | 'Transição Ofensiva'
  | 'Pressão Alta'
  | 'Bola Parada'
  | 'Bloco Defensivo';

export interface CanonicalMatchState {
  matchId: string;
  stateVersion: number;
  lastSequence: number;
  period: 1 | 2;
  clockSeconds: number;
  clockDisplay: string;
  status: 'PRE_MATCH' | 'FIRST_HALF' | 'HALFTIME' | 'SECOND_HALF' | 'FINISHED';
  score: {
    home: number;
    away: number;
  };
  possessionTeamId: string;
  possessionPct: {
    home: number;
    away: number;
  };
  stats: {
    home: TeamMatchMetrics;
    away: TeamMatchMetrics;
  };
  tacticalPhase: TacticalPhase;
  ball: {
    x: number;
    y: number;
  };
  momentumSeries: Array<{
    minuteLabel: string;
    home: number;
    away: number;
  }>;
  narrativeContinuity: {
    lastKeyMoment: string;
    scoringSequence: string[];
    streaks: string[];
  };
  processedEventIds: string[];
}

export type ConfidenceLevel = 'ALTA' | 'MEDIA' | 'BAIXA' | 'INDETERMINADA';

export interface ContextualEvidence {
  evidenceId: string;
  matchId: string;
  stateVersion: number;
  sourceEventIds: string[];
  sourceSequences: number[];
  sequenceId?: string;
  metricsUsed: Record<string, string | number>;
  classificationRule: string;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  confidenceBasis: string;
  limitation?: string;
  factCheckStatus?: 'VERIFIED' | 'FLAGGED' | 'PENDING';
  providerId?: string;
  externalEventIds?: string[];
  isStale?: boolean;
}

export type PossessionPhase =
  | 'CONSTRUCAO'
  | 'CIRCULACAO'
  | 'PROGRESSAO'
  | 'TRANSICAO_OFENSIVA'
  | 'TRANSICAO_DEFENSIVA'
  | 'ATAQUE'
  | 'INTERRUPCAO'
  | 'INDETERMINADO';

export interface PossessionRecord {
  possessionId: string;
  matchId: string;
  teamId: string;
  teamName: string;
  startClock: string;
  endClock: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  eventIds: string[];
  eventSequences: number[];
  startZone: CanonicalZone;
  endZone: CanonicalZone;
  territorialDelta: number | null;
  effectiveControl: 'CONTROLLED' | 'CONTESTED' | 'TRANSITION' | 'INTERRUPTED' | 'INDETERMINATE';
  gamePhase: PossessionPhase;
  hasTerritorialProgression: boolean;
  isLateralCirculationOnly: boolean;
  attackSequenceActive: boolean;
  interruptionType?: 'FOUL' | 'YELLOW_CARD' | 'CORNER' | 'HALFTIME' | 'FULLTIME' | 'POSSESSION_LOST';
  outcome:
    | 'EM_ANDAMENTO'
    | 'FINALIZACAO'
    | 'GOL'
    | 'PERDA_DE_POSSE'
    | 'INTERROMPIDA_FALTA'
    | 'INTERROMPIDA_ESCANTEIO'
    | 'ENCERRAMENTO_PERIODO'
    | 'INDETERMINADO';
  classificationStatus: 'CONFIRMED' | 'PROBABLE' | 'INCONCLUSIVE';
  evidence: ContextualEvidence;
}

export type SequenceCategory =
  | 'ATAQUE_ORGANIZADO'
  | 'TRANSICAO_OFENSIVA'
  | 'CONTRA_ATAQUE_CONCLUIDO'
  | 'TRANSICAO_INTERROMPIDA'
  | 'CIRCULACAO_SEM_PROGRESSAO'
  | 'PRESSAO_E_RETOMADA'
  | 'DISPUTA_E_INTERRUPCAO'
  | 'BOLA_PARADA'
  | 'REINICIO'
  | 'INCOMPLETA';

export type SequenceOutcome =
  | 'GOL'
  | 'FINALIZACAO_DEFENDIDA'
  | 'FINALIZACAO_FORA'
  | 'TRANSICAO_INTERROMPIDA'
  | 'PERDA_DE_POSSE'
  | 'INTERROMPIDA_POR_FALTA'
  | 'ESCANTEIO_CONQUISTADO'
  | 'EM_ANDAMENTO'
  | 'INDETERMINADO';

export interface EventSequenceRecord {
  sequenceId: string;
  matchId: string;
  possessionId: string;
  teamId: string;
  teamName: string;
  participantIds: string[];
  participantNames: string[];
  eventIds: string[];
  eventSequences: number[];
  startClock: string;
  endClock: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  possessionState: 'ATIVA' | 'ENCERRADA' | 'INTERROMPIDA';
  startZone: CanonicalZone;
  endZone: CanonicalZone;
  corridorsUsed: CanonicalCorridor[];
  sequenceType: SequenceCategory;
  result: SequenceOutcome;
  stats: {
    eventCount: number;
    passSequences: number;
    shots: number;
    xgTotal: number;
    territorialGain: number | null;
  };
  isComplete: boolean;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  evidence: ContextualEvidence;
}

export interface TerritorialSequencePath {
  sequenceId: string;
  teamId: string;
  teamName: string;
  points: Array<{
    x: number;
    y: number;
    sequence: number;
    clockDisplay: string;
    type: CanonicalEventType;
  }>;
}

export interface TerritorialAnalysis {
  matchId: string;
  stateVersion: number;
  eventId: string;
  orientationKnown: boolean;
  limitation?: string;
  currentZone: CanonicalZone;
  currentCorridor: CanonicalCorridor;
  inPenaltyArea: boolean;
  progressionType:
    | 'PROGRESSAO_OFENSIVA'
    | 'CIRCULACAO_LATERAL'
    | 'RECUO_TERRITORIAL'
    | 'ESTATICO'
    | 'INDETERMINADO';
  corridorShift: { from: CanonicalCorridor; to: CanonicalCorridor } | null;
  attackingDelta: number | null;
  zoneOccupancy: {
    home: Record<'Defesa' | 'Meio' | 'Terço Final', number>;
    away: Record<'Defesa' | 'Meio' | 'Terço Final', number>;
  };
  corridorOccupancy: {
    home: Record<'Esquerda' | 'Centro' | 'Direita', number>;
    away: Record<'Esquerda' | 'Centro' | 'Direita', number>;
  };
  sequencePaths: TerritorialSequencePath[];
  evidence: ContextualEvidence;
}

export type TacticalPatternType =
  | 'CONSTRUCAO_CURTA'
  | 'PROGRESSAO_DIRETA'
  | 'ATAQUE_CORREDOR_ESQUERDO'
  | 'ATAQUE_CORREDOR_DIREITO'
  | 'PROGRESSAO_CENTRAL'
  | 'CIRCULACAO_DE_BOLA'
  | 'ATAQUE_COM_FINALIZACAO'
  | 'SEQUENCIA_OFENSIVA_INTERROMPIDA'
  | 'RECUPERACAO_CAMPO_DEFENSIVO'
  | 'PRESSAO_ALTA'
  | 'PRESSAO_APOS_PERDA'
  | 'RECUO_DEFENSIVO'
  | 'RECUPERACAO_ERRO_ADVERSARIO'
  | 'INTERRUPCAO_DE_PROGRESSAO'
  | 'PERDA_SOB_PRESSAO'
  | 'TRANSICAO_OFENSIVA'
  | 'TRANSICAO_DEFENSIVA'
  | 'CONTRA_ATAQUE_POTENCIAL'
  | 'CONTRA_ATAQUE_CONCLUIDO'
  | 'TRANSICAO_INTERROMPIDA';

export type PatternClassificationStatus =
  | 'CONFIRMED'
  | 'PROBABLE'
  | 'INCONCLUSIVE'
  | 'REJECTED';

export interface TacticalPatternRecord {
  patternId: string;
  matchId: string;
  teamId: string;
  teamName: string;
  category: 'OFENSIVO' | 'DEFENSIVO' | 'TRANSICAO';
  patternType: TacticalPatternType;
  startTimestamp: string;
  endTimestamp: string;
  eventReferences: string[];
  sequenceId?: string;
  evidence: ContextualEvidence;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  classificationStatus: PatternClassificationStatus;
}

export type MemoryEntryCategory =
  | 'FATO_OBSERVADO'
  | 'TENDENCIA_ESTATISTICA'
  | 'PADRAO_DETECTADO'
  | 'HIPOTESE_INTERPRETATIVA'
  | 'NAO_CONFIRMADO';

export interface ContextualMemoryItem {
  id: string;
  matchId: string;
  category: MemoryEntryCategory;
  scope: 'ATUAL' | 'HISTORICO';
  teamId?: string;
  teamName?: string;
  athleteId?: string;
  athleteName?: string;
  statement: string;
  sourceEventIds: string[];
  stateVersion: number;
  isStale: boolean;
  confidence: ConfidenceLevel;
}

export interface RecurrentPlayerSummary {
  athleteId: string;
  athleteName: string;
  teamId: string;
  teamName: string;
  offensiveActions: number;
  totalActions: number;
  sequenceIds: string[];
}

export interface ContextualNarrativeMemorySnapshot {
  matchId: string;
  stateVersion: number;
  items: ContextualMemoryItem[];
  recurrentPlayers: RecurrentPlayerSummary[];
  teamComparison: {
    homeAttackSequences: number;
    awayAttackSequences: number;
    homeHighRecoveries: number;
    awayHighRecoveries: number;
    summary: string;
  };
}

export interface ContextualIntelligenceSnapshot {
  activePossession: PossessionRecord | null;
  possessionHistory: PossessionRecord[];
  activeSequence: EventSequenceRecord | null;
  sequences: EventSequenceRecord[];
  territorial: TerritorialAnalysis;
  patterns: TacticalPatternRecord[];
  memory: ContextualNarrativeMemorySnapshot;
  evidences: ContextualEvidence[];
}

export interface IntelligenceBrief {
  stateVersion: number;
  eventSequence: number;
  eventSummary: string;
  tacticalInterpretation: string;
  statisticalDelta: string;
  continuityReferences: string[];
  priorityLevel: 'ALTA' | 'MEDIA' | 'ROTINA';
  sequenceId?: string;
  contextualSummary?: string;
}

export interface FactCheckVerdict {
  verified: boolean;
  checkedAgainstVersion: number;
  notes: string;
}

export interface OrchestratedUtterance {
  id: string;
  agent: 'PLAY' | 'TACTIC' | 'METRIC';
  agentLabel: string;
  clockDisplay: string;
  text: string;
  groundedFacts: string[];
  factCheck: FactCheckVerdict;
  contextOrigin?: string;
  evidence?: ContextualEvidence;
  providerId?: string;
  externalEventIds?: string[];
  evidenceIds?: string[];
}

export interface OrchestrationBundle {
  stateVersion: number;
  coordinator: 'ORION';
  turnOrder: Array<'PLAY' | 'TACTIC' | 'METRIC'>;
  commentaryNecessity?: 'OBRIGATORIO' | 'RECOMENDADO' | 'OPCIONAL_REDUNDANTE';
  turns: OrchestratedUtterance[];
  factCheckSummary: {
    passed: boolean;
    verifiedCount: number;
    flaggedCount: number;
  };
  generationMode: 'deterministic' | 'gemini';
}

export type PendingFailureStatus = 'QUEUED' | 'TRANSMITTED';

export interface PendingFailure {
  failureId: string;
  turnId: string;
  agent: 'PLAY' | 'TACTIC' | 'METRIC';
  evidenceIds: string[];
  stateVersion: number;
  status: PendingFailureStatus;
}

export interface TTSCue {
  id: string;
  agent: 'PLAY' | 'TACTIC' | 'METRIC';
  speaker: string;
  voiceProfile: string;
  rate: number;
  text: string;
  priority?: 'ALTA' | 'MEDIA' | 'ROTINA';
}

export type StructuredLogOperation =
  | 'EVENT_INGEST'
  | 'STATE_TRANSITION'
  | 'INTELLIGENCE_ANALYZE'
  | 'POSSESSION_UPDATE'
  | 'SEQUENCE_CREATED'
  | 'SEQUENCE_UPDATED'
  | 'SEQUENCE_CLOSED'
  | 'TERRITORIAL_ANALYSIS'
  | 'PATTERN_DETECTED'
  | 'PATTERN_REJECTED'
  | 'CONTEXT_MEMORY_UPDATED'
  | 'CONTEXTUAL_NARRATIVE_GENERATED'
  | 'CONTEXTUAL_FACTCHECK'
  | 'AGENT_ORCHESTRATE'
  | 'FACTCHECK_VERIFY'
  | 'TTS_QUEUE_BUILD'
  | 'TTS_SYNTHESIZE'
  | 'BROADCAST_SYNC'
  | 'RUNTIME_STEP'
  | 'RUNTIME_JUMP'
  | 'RUNTIME_RESET'
  | 'RUNTIME_INJECT'
  | 'GEMINI_ENRICH'
  | 'PROVIDER_REGISTER'
  | 'PROVIDER_HEALTH_CHECK'
  | 'ENTITY_MAPPED'
  | 'ENTITY_UNRESOLVED'
  | 'LIVE_EVENT_RECEIVED'
  | 'EVENT_NORMALIZED'
  | 'EVENT_DEDUPLICATED'
  | 'LATE_EVENT_DETECTED'
  | 'CORRECTION_APPLIED'
  | 'RECONCILIATION_RUN'
  | 'WEBHOOK_VERIFIED'
  | 'WEBHOOK_REJECTED';

export interface StructuredLogEntry {
  timestamp: string;
  matchId: string;
  eventId?: string;
  sequenceId?: string;
  stateVersion?: number;
  agentId?: string;
  operation: StructuredLogOperation;
  processingDuration: number;
  result: 'OK' | 'REJECTED' | 'ERROR';
  confidence?: ConfidenceLevel;
  errorCode?: string;
  detail?: string;
}

export interface BroadcastSyncPacket {
  frameId: string;
  stateVersion: number;
  clockDisplay: string;
  scoreboard: {
    homeCode: string;
    awayCode: string;
    homeScore: number;
    awayScore: number;
    periodLabel: string;
  };
  virtualPitch: {
    ballX: number;
    ballY: number;
    possessionTeamName: string;
    tacticalPhase: TacticalPhase;
  };
  lowerThird: {
    agent: string;
    headline: string;
    subline: string;
  };
  ttsQueue: TTSCue[];
  sourceLineage?: {
    providerId: string;
    feedClassification: 'LIVE' | 'SIMULAÇÃO' | 'HISTÓRICO' | 'DEMO';
    externalEventIds: string[];
    evidenceIds: string[];
    isReconciled: boolean;
  };
}

export interface IntelligenceCoreSnapshot {
  metadata: CanonicalMatchMetadata;
  cursor: number;
  totalValidEvents: number;
  currentEvent: CanonicalEvent | null;
  state: CanonicalMatchState;
  brief: IntelligenceBrief | null;
  contextual?: ContextualIntelligenceSnapshot;
  orchestration: OrchestrationBundle | null;
  broadcastPacket: BroadcastSyncPacket;
  timeline: CanonicalEvent[];
  auditLogs: EventValidationLog[];
  geminiConfigured: boolean;
  observabilityLogs?: StructuredLogEntry[];
  sourceLineage?: {
    providerId: string;
    feedClassification: 'LIVE' | 'SIMULAÇÃO' | 'HISTÓRICO' | 'DEMO';
    externalEventIds: string[];
    evidenceIds: string[];
  };
}
