import { createHash } from 'node:crypto';
import type { CanonicalEventType, RawFeedEvent } from '../../../src/types/intelligence.js';
import type {
  ExternalEventAction,
  ExternalEventKind,
  ExternalMatchEvent,
  ProviderId,
} from '../../../src/types/liveDataIntegration.js';
import type { ExternalEntityMapper } from './entityMapper.js';
import { TimestampNormalizer } from './timestampNormalizer.js';

export interface ExternalRawEventInput {
  providerId: ProviderId;
  providerEventId: string;
  matchExternalId: string;
  sequenceHint?: number;
  action?: ExternalEventAction;
  correctionReference?: string;
  rawType: string;
  rawDetail?: string;
  teamExternalId: string;
  teamName?: string;
  athleteExternalId?: string;
  athleteName?: string;
  assistAthleteExternalId?: string;
  assistAthleteName?: string;
  occurredAt?: string | number | null;
  providerUpdatedAt?: string | number | null;
  sourceTimezone?: string;
  periodHint?: number | string | null;
  elapsedMinutes?: number | null;
  extraMinutes?: number | null;
  seconds?: number | null;
  statusCode?: string | null;
  x?: number | null;
  y?: number | null;
  xg?: number | null;
  scoreSnapshot?: { home: number; away: number };
  note?: string;
  rawPayloadSnippet?: Record<string, unknown>;
}

export interface EventNormalizationOutput {
  externalEvent: ExternalMatchEvent;
  rawFeedEvent: RawFeedEvent | null;
  canonicalMatchId: string | null;
  canonicalTeamId: string | null;
  canonicalAthleteId: string | undefined;
  missingFields: string[];
  unresolvedEntities: Array<{ entityType: 'MATCH' | 'TEAM' | 'ATHLETE'; externalId: string }>;
  normalizationError?: string;
}

const RAW_TYPE_MAP: Array<{ match: RegExp; kind: ExternalEventKind; canonical: CanonicalEventType | null }> = [
  { match: /^(kickoff|kick_off|match_started)$/i, kind: 'KICKOFF', canonical: 'KICKOFF' },
  { match: /^(own_goal|goal_own)$/i, kind: 'OWN_GOAL', canonical: 'GOAL' },
  { match: /^(penalty_goal|penalty_scored|goal_penalty)$/i, kind: 'PENALTY_GOAL', canonical: 'GOAL' },
  { match: /^(goal|normal_goal)$/i, kind: 'GOAL', canonical: 'GOAL' },
  { match: /^(shot_saved|save|goalkeeper_save|shot_on_target|on_target)$/i, kind: 'SHOT_SAVED', canonical: 'SHOT_SAVED' },
  { match: /^(shot_off_target|missed_shot|woodwork|shot_blocked|penalty_missed)$/i, kind: 'SHOT_OFF_TARGET', canonical: 'SHOT_OFF_TARGET' },
  { match: /^(pass_sequence|passes|build_up|ball_progression)$/i, kind: 'PASS_SEQUENCE', canonical: 'PASS_SEQUENCE' },
  { match: /^(recovery|ball_recovery|interception|tackle_won)$/i, kind: 'RECOVERY', canonical: 'RECOVERY' },
  { match: /^(corner|corner_kick)$/i, kind: 'CORNER', canonical: 'CORNER' },
  { match: /^(yellow_card|yellow|card_yellow)$/i, kind: 'YELLOW_CARD', canonical: 'YELLOW_CARD' },
  { match: /^(second_yellow|second_yellow_card|red_card|red|card_red)$/i, kind: 'RED_CARD', canonical: 'YELLOW_CARD' },
  { match: /^(foul|free_kick_conceded)$/i, kind: 'FOUL', canonical: 'FOUL' },
  { match: /^(offside)$/i, kind: 'OFFSIDE', canonical: 'FOUL' },
  { match: /^(substitution|subst|sub)$/i, kind: 'SUBSTITUTION', canonical: 'TACTICAL_SHIFT' },
  { match: /^(tactical_shift|formation_change)$/i, kind: 'TACTICAL_SHIFT', canonical: 'TACTICAL_SHIFT' },
  { match: /^(halftime|half_time|period_1_end)$/i, kind: 'HALFTIME', canonical: 'HALFTIME' },
  { match: /^(fulltime|full_time|match_ended)$/i, kind: 'FULLTIME', canonical: 'FULLTIME' },
  { match: /^(var|var_review|goal_cancelled)$/i, kind: 'VAR_REVIEW', canonical: 'TACTICAL_SHIFT' },
];

export class EventNormalizer {
  private readonly timestamps = new TimestampNormalizer();
  private readonly entityMapper: ExternalEntityMapper;

  constructor(entityMapper: ExternalEntityMapper) {
    this.entityMapper = entityMapper;
  }

  computePayloadHash(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
  }

  classifyExternalType(
    rawType: string,
    rawDetail?: string,
  ): { kind: ExternalEventKind; canonical: CanonicalEventType | null } {
    const combined = `${rawType}_${rawDetail ?? ''}`.trim();
    const direct = RAW_TYPE_MAP.find((entry) => entry.match.test(rawType.trim()));
    if (direct) {
      return { kind: direct.kind, canonical: direct.canonical };
    }

    const lower = combined.toLowerCase();
    if (lower.includes('own goal')) return { kind: 'OWN_GOAL', canonical: 'GOAL' };
    if (lower.includes('penalty') && lower.includes('goal')) return { kind: 'PENALTY_GOAL', canonical: 'GOAL' };
    if (lower.includes('penalty') && lower.includes('miss')) return { kind: 'PENALTY_MISSED', canonical: 'SHOT_OFF_TARGET' };
    if (lower.includes('goal') && !lower.includes('cancel')) return { kind: 'GOAL', canonical: 'GOAL' };
    if (lower.includes('yellow')) return { kind: 'YELLOW_CARD', canonical: 'YELLOW_CARD' };
    if (lower.includes('red card') || lower.includes('red')) return { kind: 'RED_CARD', canonical: 'YELLOW_CARD' };
    if (lower.includes('subst')) return { kind: 'SUBSTITUTION', canonical: 'TACTICAL_SHIFT' };
    if (lower.includes('corner')) return { kind: 'CORNER', canonical: 'CORNER' };
    if (lower.includes('offside')) return { kind: 'OFFSIDE', canonical: 'FOUL' };
    if (lower.includes('foul')) return { kind: 'FOUL', canonical: 'FOUL' };
    if (lower.includes('shot') && (lower.includes('target') || lower.includes('save'))) {
      return { kind: 'SHOT_SAVED', canonical: 'SHOT_SAVED' };
    }
    if (lower.includes('shot')) return { kind: 'SHOT_OFF_TARGET', canonical: 'SHOT_OFF_TARGET' };
    if (lower.includes('recover') || lower.includes('intercept')) return { kind: 'RECOVERY', canonical: 'RECOVERY' };
    if (lower.includes('pass') || lower.includes('progress')) return { kind: 'PASS_SEQUENCE', canonical: 'PASS_SEQUENCE' };
    if (lower.includes('half')) return { kind: 'HALFTIME', canonical: 'HALFTIME' };
    if (lower.includes('full')) return { kind: 'FULLTIME', canonical: 'FULLTIME' };
    if (lower.includes('var')) return { kind: 'VAR_REVIEW', canonical: 'TACTICAL_SHIFT' };

    return { kind: 'BALL_PROGRESSION', canonical: null };
  }

  normalize(
    input: ExternalRawEventInput,
    receivedAtIso: string,
  ): EventNormalizationOutput {
    const missingFields: string[] = [];
    const unresolvedEntities: Array<{ entityType: 'MATCH' | 'TEAM' | 'ATHLETE'; externalId: string }> = [];

    const occurred = this.timestamps.normalizeUtc(
      input.occurredAt,
      receivedAtIso,
      input.sourceTimezone ?? 'UTC',
    );
    if (!occurred.valid) {
      missingFields.push('occurredAt');
    }

    const updated = input.providerUpdatedAt
      ? this.timestamps.normalizeUtc(
          input.providerUpdatedAt,
          receivedAtIso,
          input.sourceTimezone ?? 'UTC',
        )
      : null;

    const clock = this.timestamps.normalizeMatchClock({
      periodHint: input.periodHint,
      elapsedMinutes: input.elapsedMinutes,
      extraMinutes: input.extraMinutes,
      seconds: input.seconds,
      statusCode: input.statusCode,
    });
    if (input.elapsedMinutes === null || input.elapsedMinutes === undefined) {
      missingFields.push('elapsedMinutes');
    }

    const { kind, canonical } = this.classifyExternalType(input.rawType, input.rawDetail);

    const hasValidCoords =
      typeof input.x === 'number' &&
      typeof input.y === 'number' &&
      Number.isFinite(input.x) &&
      Number.isFinite(input.y) &&
      input.x >= 0 &&
      input.x <= 100 &&
      input.y >= 0 &&
      input.y <= 100;

    if (!hasValidCoords) {
      missingFields.push('coordinates_xy');
    }

    if (!input.athleteExternalId) {
      missingFields.push('athleteExternalId');
    }

    const matchMap = this.entityMapper.resolve(
      input.providerId,
      'MATCH',
      input.matchExternalId,
      undefined,
      receivedAtIso,
    );
    const teamMap = this.entityMapper.resolve(
      input.providerId,
      'TEAM',
      input.teamExternalId,
      input.teamName,
      receivedAtIso,
    );
    const athleteMap = input.athleteExternalId
      ? this.entityMapper.resolve(
          input.providerId,
          'ATHLETE',
          input.athleteExternalId,
          input.athleteName,
          receivedAtIso,
        )
      : null;

    if (!matchMap || matchMap.mappingStatus !== 'RESOLVED' || !matchMap.canonicalId) {
      unresolvedEntities.push({ entityType: 'MATCH', externalId: input.matchExternalId });
    }
    if (!teamMap || teamMap.mappingStatus !== 'RESOLVED' || !teamMap.canonicalId) {
      unresolvedEntities.push({ entityType: 'TEAM', externalId: input.teamExternalId });
    }
    if (
      input.athleteExternalId &&
      (!athleteMap || athleteMap.mappingStatus !== 'RESOLVED' || !athleteMap.canonicalId)
    ) {
      unresolvedEntities.push({ entityType: 'ATHLETE', externalId: input.athleteExternalId });
    }

    const noteParts: string[] = [];
    if (input.note && input.note.trim().length > 0) {
      noteParts.push(input.note.trim());
    } else if (input.rawDetail && input.rawDetail.trim().length > 0) {
      noteParts.push(`${input.rawType}: ${input.rawDetail.trim()}`);
    } else {
      noteParts.push(`Evento externo ${kind}`);
    }
    if (kind === 'RED_CARD' || kind === 'SUBSTITUTION' || kind === 'OFFSIDE' || kind === 'OWN_GOAL') {
      noteParts.push(`[Origem: ${kind}]`);
    }
    if (!hasValidCoords) {
      noteParts.push('[Sem coordenadas X/Y no provedor]');
    }

    const safeNote = noteParts
      .join(' ')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 230);

    const payloadHash = this.computePayloadHash({
      providerEventId: input.providerEventId,
      matchExternalId: input.matchExternalId,
      action: input.action ?? 'NEW',
      rawType: input.rawType,
      rawDetail: input.rawDetail,
      teamExternalId: input.teamExternalId,
      athleteExternalId: input.athleteExternalId,
      elapsedMinutes: input.elapsedMinutes,
      extraMinutes: input.extraMinutes,
      x: hasValidCoords ? input.x : null,
      y: hasValidCoords ? input.y : null,
      xg: input.xg ?? null,
    });

    const externalEvent: ExternalMatchEvent = {
      providerId: input.providerId,
      providerEventId: input.providerEventId.trim(),
      matchExternalId: input.matchExternalId.trim(),
      sequenceHint: input.sequenceHint,
      action: input.action ?? 'NEW',
      correctionReference: input.correctionReference,
      rawType: input.rawType,
      normalizedKind: kind,
      canonicalType: canonical,
      teamExternalId: input.teamExternalId,
      teamName: input.teamName ?? teamMap?.externalLabel ?? input.teamExternalId,
      athleteExternalId: input.athleteExternalId,
      athleteName: input.athleteName ?? athleteMap?.externalLabel,
      assistAthleteExternalId: input.assistAthleteExternalId,
      assistAthleteName: input.assistAthleteName,
      occurredAt: occurred.utcIso,
      receivedAt: receivedAtIso,
      processedAt: null,
      providerUpdatedAt: updated ? updated.utcIso : null,
      sourceTimezone: occurred.sourceTimezone,
      clock,
      x: hasValidCoords ? (input.x as number) : null,
      y: hasValidCoords ? (input.y as number) : null,
      xg:
        typeof input.xg === 'number' && Number.isFinite(input.xg) && input.xg >= 0 && input.xg <= 1
          ? Number(input.xg.toFixed(2))
          : null,
      scoreSnapshot: input.scoreSnapshot,
      note: safeNote,
      payloadHash,
      rawPayloadSnippet: input.rawPayloadSnippet,
    };

    if (!canonical) {
      return {
        externalEvent,
        rawFeedEvent: null,
        canonicalMatchId: matchMap?.canonicalId ?? null,
        canonicalTeamId: teamMap?.canonicalId ?? null,
        canonicalAthleteId: athleteMap?.canonicalId ?? undefined,
        missingFields,
        unresolvedEntities,
        normalizationError: `Tipo de evento externo '${input.rawType}' sem mapeamento canônico seguro.`,
      };
    }

    if (!matchMap?.canonicalId || !teamMap?.canonicalId) {
      return {
        externalEvent,
        rawFeedEvent: null,
        canonicalMatchId: matchMap?.canonicalId ?? null,
        canonicalTeamId: teamMap?.canonicalId ?? null,
        canonicalAthleteId: athleteMap?.canonicalId ?? undefined,
        missingFields,
        unresolvedEntities,
        normalizationError: 'Partida ou equipe sem mapeamento canônico explícito (UNRESOLVED).',
      };
    }

    // Nunca descarta o evento se o atleta for opcional/não resolvido, mas omite athleteId especulativo
    const rawFeedEvent: RawFeedEvent = {
      sourceEventId: `${input.providerId}:${input.providerEventId.trim()}`,
      period: clock.period,
      minute: clock.minute,
      second: clock.second,
      teamId: teamMap.canonicalId,
      athleteId: athleteMap?.canonicalId ?? undefined,
      rawType: canonical,
      x: hasValidCoords ? (input.x as number) : null,
      y: hasValidCoords ? (input.y as number) : null,
      xg: externalEvent.xg ?? undefined,
      note: safeNote,
    };

    return {
      externalEvent,
      rawFeedEvent,
      canonicalMatchId: matchMap.canonicalId,
      canonicalTeamId: teamMap.canonicalId,
      canonicalAthleteId: athleteMap?.canonicalId ?? undefined,
      missingFields,
      unresolvedEntities,
    };
  }
}
