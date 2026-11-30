import type {
  CanonicalEvent,
  CanonicalEventType,
  CanonicalMatchMetadata,
  EventValidationLog,
  RawFeedEvent,
} from '../../../src/types/intelligence.js';
import { formatMatchClock } from '../canonical/models.js';

const ALLOWED_EVENT_TYPES = new Set<CanonicalEventType>([
  'KICKOFF',
  'PASS_SEQUENCE',
  'RECOVERY',
  'SHOT_OFF_TARGET',
  'SHOT_SAVED',
  'GOAL',
  'CORNER',
  'FOUL',
  'YELLOW_CARD',
  'TACTICAL_SHIFT',
  'HALFTIME',
  'FULLTIME',
]);

function sanitizeUntrustedText(value: unknown, maxLength = 240): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export class EventEngine {
  private readonly metadata: CanonicalMatchMetadata;
  private readonly seenSourceIds = new Set<string>();
  private readonly seenSemanticKeys = new Set<string>();
  private lastAcceptedTotalSeconds = -1;
  private lastAcceptedPeriod: 1 | 2 = 1;
  private nextSequence = 1;

  constructor(metadata: CanonicalMatchMetadata) {
    this.metadata = metadata;
  }

  ingestBatch(rawEvents: RawFeedEvent[]): {
    accepted: CanonicalEvent[];
    auditLogs: EventValidationLog[];
  } {
    const accepted: CanonicalEvent[] = [];
    const auditLogs: EventValidationLog[] = [];

    for (const raw of rawEvents) {
      const result = this.validateAndNormalize(raw);
      auditLogs.push(result.log);
      if (result.event) {
        accepted.push(result.event);
      }
    }

    return { accepted, auditLogs };
  }

  /**
   * Reconstrução determinística a partir de histórico bruto:
   * filtra inválidos e duplicados, ordena cronologicamente eventos atrasados legítimos
   * e normaliza em sequência monotônica.
   */
  reconstructFromHistory(rawEvents: RawFeedEvent[]): {
    accepted: CanonicalEvent[];
    auditLogs: EventValidationLog[];
  } {
    const sorted = [...rawEvents].sort((a, b) => {
      if (a.period !== b.period) return (a.period ?? 1) - (b.period ?? 1);
      if (a.minute !== b.minute) return (a.minute ?? 0) - (b.minute ?? 0);
      return (a.second ?? 0) - (b.second ?? 0);
    });
    const replayEngine = new EventEngine(this.metadata);
    return replayEngine.ingestBatch(sorted);
  }

  validateAndNormalize(raw: RawFeedEvent): {
    event: CanonicalEvent | null;
    log: EventValidationLog;
  } {
    if (!raw || typeof raw !== 'object') {
      return {
        event: null,
        log: this.makeLog('desconhecido', '00:00', 'INVALID', 'REJECTED_INVALID', 'Payload nulo ou não estruturado.'),
      };
    }

    const safePeriod = raw.period === 1 || raw.period === 2 ? raw.period : null;
    const safeMin = typeof raw.minute === 'number' && Number.isFinite(raw.minute) ? raw.minute : null;
    const safeSec = typeof raw.second === 'number' && Number.isFinite(raw.second) ? raw.second : null;

    if (
      safePeriod === null ||
      safeMin === null ||
      safeSec === null ||
      safeMin < 0 ||
      safeMin > 130 ||
      safeSec < 0 ||
      safeSec > 59 ||
      (safePeriod === 1 && safeMin > 60) ||
      (safePeriod === 2 && safeMin < 45)
    ) {
      return {
        event: null,
        log: this.makeLog(
          String(raw.sourceEventId || 'desconhecido'),
          `${raw.minute ?? '??'}:${raw.second ?? '??'}`,
          String(raw.rawType),
          'REJECTED_INVALID',
          'Timestamp inválido ou incompatível com o período da partida.',
        ),
      };
    }

    const clock = formatMatchClock(safePeriod, safeMin, safeSec);

    if (!raw.sourceEventId || typeof raw.sourceEventId !== 'string' || raw.sourceEventId.trim().length === 0) {
      return {
        event: null,
        log: this.makeLog('desconhecido', clock.clockDisplay, String(raw.rawType), 'REJECTED_INVALID', 'Identificador de origem ausente ou inválido.'),
      };
    }

    if (!ALLOWED_EVENT_TYPES.has(raw.rawType)) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          String(raw.rawType),
          'REJECTED_INVALID',
          `Tipo de evento '${String(raw.rawType)}' não reconhecido pelo modelo canônico.`,
        ),
      };
    }

    const xProvided = raw.x !== undefined && raw.x !== null;
    const yProvided = raw.y !== undefined && raw.y !== null;
    const hasCoordinates = xProvided && yProvided;

    if (xProvided !== yProvided) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          raw.rawType,
          'REJECTED_INVALID',
          'Coordenadas espaciais parciais inválidas (informe X e Y ou omita ambos).',
        ),
      };
    }

    if (
      hasCoordinates &&
      (typeof raw.x !== 'number' ||
        typeof raw.y !== 'number' ||
        !Number.isFinite(raw.x) ||
        !Number.isFinite(raw.y) ||
        raw.x < 0 ||
        raw.x > 100 ||
        raw.y < 0 ||
        raw.y > 100)
    ) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          raw.rawType,
          'REJECTED_INVALID',
          'Coordenadas espaciais fora do intervalo canônico (0–100).',
        ),
      };
    }

    const rawXg = raw.xg ?? 0;
    if (typeof rawXg !== 'number' || !Number.isFinite(rawXg) || rawXg < 0 || rawXg > 1) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          raw.rawType,
          'REJECTED_INVALID',
          'Valor de xG fora do intervalo válido (0.00–1.00).',
        ),
      };
    }

    const team =
      raw.teamId === this.metadata.homeTeam.id
        ? this.metadata.homeTeam
        : raw.teamId === this.metadata.awayTeam.id
          ? this.metadata.awayTeam
          : null;

    if (!team) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          raw.rawType,
          'REJECTED_INVALID',
          `Equipe '${raw.teamId}' não pertence ao modelo canônico da partida.`,
        ),
      };
    }

    const athlete = raw.athleteId
      ? team.athletes.find((a) => a.id === raw.athleteId)
      : undefined;

    if (raw.athleteId && !athlete) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          raw.rawType,
          'REJECTED_INVALID',
          `Atleta '${raw.athleteId}' não encontrado na escalação de ${team.name}.`,
        ),
      };
    }

    // Idempotency #1: exact sourceEventId
    if (this.seenSourceIds.has(raw.sourceEventId)) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          raw.rawType,
          'REJECTED_DUPLICATE',
          `Evento duplicado bloqueado por idempotência (${raw.sourceEventId}).`,
        ),
      };
    }

    const safeX = hasCoordinates ? (raw.x as number) : null;
    const safeY = hasCoordinates ? (raw.y as number) : null;

    // Idempotency #2: semantic fingerprint (different ID, identical event)
    const semanticKey = `${safePeriod}|${clock.totalSeconds}|${team.id}|${raw.rawType}|${athlete?.id ?? ''}|${safeX !== null ? Math.round(safeX) : 'NA'}|${safeY !== null ? Math.round(safeY) : 'NA'}`;
    if (this.seenSemanticKeys.has(semanticKey)) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          clock.clockDisplay,
          raw.rawType,
          'REJECTED_DUPLICATE',
          `Duplicata semântica bloqueada (conteúdo equivalente já processado em ${clock.clockDisplay}).`,
        ),
      };
    }

    // Monotonic order check (distinguishing late packet requiring replay)
    const isEarlierPeriod = safePeriod < this.lastAcceptedPeriod;
    const isEarlierClock =
      safePeriod === this.lastAcceptedPeriod &&
      clock.totalSeconds < this.lastAcceptedTotalSeconds;

    if (isEarlierPeriod || isEarlierClock) {
      return {
        event: null,
        log: this.makeLog(
          raw.sourceEventId,
          `${safePeriod}T ${clock.clockDisplay}`,
          raw.rawType,
          'REJECTED_OUT_OF_ORDER',
          `Evento atrasado ou fora de ordem (${safePeriod}T ${clock.clockDisplay} anterior ao ponteiro atual; exige replay ordenado para reconciliação).`,
        ),
      };
    }

    const orientationKnown = this.metadata.attackOrientationKnown !== false;
    let zone: CanonicalEvent['zone'] = 'Indeterminada';
    let corridor: CanonicalEvent['corridor'] = 'Indeterminado';

    if (hasCoordinates && safeX !== null && safeY !== null) {
      if (orientationKnown) {
        const attackingX = team.id === this.metadata.homeTeam.id ? safeX : 100 - safeX;
        zone = attackingX >= 67 ? 'Terço Final' : attackingX >= 34 ? 'Meio' : 'Defesa';
      }
      corridor = safeY < 33 ? 'Esquerda' : safeY > 67 ? 'Direita' : 'Centro';
    }

    const normalized: CanonicalEvent = {
      sequence: this.nextSequence++,
      sourceEventId: raw.sourceEventId.trim(),
      period: safePeriod,
      minute: safeMin,
      second: safeSec,
      totalSeconds: clock.totalSeconds,
      clockDisplay: clock.clockDisplay,
      teamId: team.id,
      teamName: team.name,
      athleteId: athlete?.id,
      athleteName: athlete?.name,
      type: raw.rawType,
      x: safeX,
      y: safeY,
      hasCoordinates,
      zone,
      corridor,
      xg: Number(rawXg.toFixed(2)),
      note: sanitizeUntrustedText(raw.note),
      isValidated: true,
    };

    this.seenSourceIds.add(normalized.sourceEventId);
    this.seenSemanticKeys.add(semanticKey);
    this.lastAcceptedPeriod = safePeriod;
    this.lastAcceptedTotalSeconds = clock.totalSeconds;

    return {
      event: normalized,
      log: this.makeLog(
        normalized.sourceEventId,
        `${safePeriod}T ${clock.clockDisplay}`,
        normalized.type,
        'ACCEPTED',
        `Normalizado na sequência #${normalized.sequence} (${zone} · ${corridor}).`,
      ),
    };
  }

  private makeLog(
    sourceEventId: string,
    clockLabel: string,
    rawType: string,
    status: EventValidationLog['status'],
    reason: string,
  ): EventValidationLog {
    return {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sourceEventId,
      clockLabel,
      rawType,
      status,
      reason,
    };
  }
}
