import type {
  ExternalMatchClock,
  ExternalMatchClockPhase,
} from '../../../src/types/liveDataIntegration.js';

export interface RawClockInput {
  periodHint?: number | string | null;
  elapsedMinutes?: number | null;
  extraMinutes?: number | null;
  seconds?: number | null;
  statusCode?: string | null;
}

export interface NormalizedUtcTimestamp {
  utcIso: string;
  sourceTimezone: string;
  valid: boolean;
}

/**
 * Normaliza timestamps externos para UTC ISO-8601 e converte relógios
 * heterogêneos (tempo regulamentar, acréscimos, intervalo, prorrogação, pênaltis)
 * para ExternalMatchClock sem inventar segundos ou períodos inexistentes.
 */
export class TimestampNormalizer {
  normalizeUtc(
    rawTimestamp: string | number | null | undefined,
    fallbackIso: string,
    sourceTimezone = 'UTC',
  ): NormalizedUtcTimestamp {
    if (typeof rawTimestamp === 'number' && Number.isFinite(rawTimestamp)) {
      const ms = rawTimestamp > 1e12 ? rawTimestamp : rawTimestamp * 1000;
      const d = new Date(ms);
      if (!Number.isNaN(d.getTime())) {
        return {
          utcIso: d.toISOString(),
          sourceTimezone,
          valid: true,
        };
      }
    }

    if (typeof rawTimestamp === 'string' && rawTimestamp.trim().length > 0) {
      const trimmed = rawTimestamp.trim();
      const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed);
      const parsed = new Date(hasZone ? trimmed : `${trimmed}Z`);
      if (!Number.isNaN(parsed.getTime())) {
        return {
          utcIso: parsed.toISOString(),
          sourceTimezone: hasZone ? sourceTimezone : `${sourceTimezone} (assumido UTC)`,
          valid: true,
        };
      }
    }

    return {
      utcIso: fallbackIso,
      sourceTimezone: 'UTC (fallback_receivedAt)',
      valid: false,
    };
  }

  normalizeMatchClock(input: RawClockInput): ExternalMatchClock {
    const statusUpper = String(input.statusCode ?? '').trim().toUpperCase();
    const rawElapsed =
      typeof input.elapsedMinutes === 'number' && Number.isFinite(input.elapsedMinutes)
        ? Math.max(0, Math.floor(input.elapsedMinutes))
        : 0;
    const rawExtra =
      typeof input.extraMinutes === 'number' && Number.isFinite(input.extraMinutes)
        ? Math.max(0, Math.floor(input.extraMinutes))
        : 0;
    const rawSeconds =
      typeof input.seconds === 'number' && Number.isFinite(input.seconds)
        ? Math.max(0, Math.min(59, Math.floor(input.seconds)))
        : 0;

    let phase: ExternalMatchClockPhase = 'FIRST_HALF';
    let period: 1 | 2 = 1;
    let precisionLossNote: string | undefined;

    if (statusUpper === 'NS' || statusUpper === 'PRE' || statusUpper === 'PRE_MATCH') {
      return {
        phase: 'PRE_MATCH',
        period: 1,
        minute: 0,
        second: 0,
        stoppageMinute: 0,
        display: '00:00',
      };
    }

    if (statusUpper === 'HT' || statusUpper === 'HALFTIME') {
      return {
        phase: 'HALFTIME',
        period: 1,
        minute: 45,
        second: 0,
        stoppageMinute: 0,
        display: 'INT 45:00',
      };
    }

    if (statusUpper === 'FT' || statusUpper === 'FULLTIME' || statusUpper === 'FINISHED') {
      return {
        phase: 'FINISHED',
        period: 2,
        minute: Math.max(90, rawElapsed),
        second: rawSeconds,
        stoppageMinute: rawExtra,
        display: rawExtra > 0 ? `90+${rawExtra}'` : '90:00 (FIM)',
      };
    }

    if (statusUpper === 'PEN' || statusUpper === 'PENALTIES') {
      precisionLossNote =
        'Disputa por pênaltis mapeada para período 2 no núcleo canônico de 2 tempos.';
      return {
        phase: 'PENALTIES',
        period: 2,
        minute: 120,
        second: rawSeconds,
        stoppageMinute: 0,
        display: 'PÊNALTIS',
        precisionLossNote,
      };
    }

    const periodHintNum =
      typeof input.periodHint === 'number'
        ? input.periodHint
        : typeof input.periodHint === 'string'
          ? parseInt(input.periodHint, 10)
          : NaN;

    const isExtraTime =
      statusUpper === 'ET' ||
      statusUpper === 'AET' ||
      periodHintNum === 3 ||
      periodHintNum === 4 ||
      rawElapsed > 90;

    if (isExtraTime) {
      const minute = Math.min(130, Math.max(91, rawElapsed + rawExtra));
      const isSecondET = periodHintNum === 4 || rawElapsed > 105;
      phase = isSecondET ? 'EXTRA_TIME_2' : 'EXTRA_TIME_1';
      period = 2;
      precisionLossNote =
        'Prorrogação mapeada no período 2 do EventEngine (limite canônico 130 min).';
      return {
        phase,
        period,
        minute,
        second: rawSeconds,
        stoppageMinute: rawExtra,
        display: rawExtra > 0 ? `${rawElapsed}+${rawExtra}' (PRO)` : `${rawElapsed}' (PRO)`,
        precisionLossNote,
      };
    }

    const isSecondHalf =
      statusUpper === '2H' ||
      statusUpper === 'SECOND_HALF' ||
      periodHintNum === 2 ||
      (Number.isNaN(periodHintNum) && rawElapsed > 45 && statusUpper !== '1H');

    if (isSecondHalf) {
      period = 2;
      if (rawExtra > 0 && rawElapsed >= 90) {
        phase = 'STOPPAGE_2T';
        return {
          phase,
          period,
          minute: Math.min(130, 90 + rawExtra),
          second: rawSeconds,
          stoppageMinute: rawExtra,
          display: `90+${rawExtra}'`,
        };
      }
      const clampedMin = Math.max(45, Math.min(130, rawElapsed));
      phase = 'SECOND_HALF';
      return {
        phase,
        period,
        minute: clampedMin,
        second: rawSeconds,
        stoppageMinute: rawExtra,
        display: `${String(clampedMin).padStart(2, '0')}:${String(rawSeconds).padStart(2, '0')}`,
      };
    }

    // 1º tempo / acréscimos do 1º tempo
    period = 1;
    if (rawExtra > 0 && rawElapsed >= 45) {
      phase = 'STOPPAGE_1T';
      const clampedStoppage = Math.min(60, 45 + rawExtra);
      return {
        phase,
        period,
        minute: clampedStoppage,
        second: rawSeconds,
        stoppageMinute: rawExtra,
        display: `45+${rawExtra}'`,
      };
    }

    const clamped1T = Math.min(60, rawElapsed);
    if (rawElapsed > 45 && rawExtra === 0) {
      phase = 'STOPPAGE_1T';
      return {
        phase,
        period,
        minute: clamped1T,
        second: rawSeconds,
        stoppageMinute: clamped1T - 45,
        display: `45+${clamped1T - 45}'`,
      };
    }

    return {
      phase: 'FIRST_HALF',
      period: 1,
      minute: clamped1T,
      second: rawSeconds,
      stoppageMinute: 0,
      display: `${String(clamped1T).padStart(2, '0')}:${String(rawSeconds).padStart(2, '0')}`,
    };
  }
}
