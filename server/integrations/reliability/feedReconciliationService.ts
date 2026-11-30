import type { RawFeedEvent } from '../../../src/types/intelligence.js';
import type {
  ExternalMatchEvent,
  ExternalMatchStatistics,
  LiveFeedEventRecord,
  ProviderId,
  ReconciliationRecord,
} from '../../../src/types/liveDataIntegration.js';
import type { StructuredLogger } from '../../core/observability/structuredLogger.js';
import type { SportsIntelligenceRuntime } from '../../core/sportsIntelligenceRuntime.js';
import type { FeedHealthMonitor } from './feedHealthMonitor.js';

export interface ReconciliationContext {
  matchId: string;
  providerId: ProviderId;
  runtime: SportsIntelligenceRuntime;
  healthMonitor: FeedHealthMonitor;
  logger: StructuredLogger;
  lateWindowSeconds?: number;
}

/**
 * Gerencia idempotência, detecção de lacunas de sequência, eventos atrasados,
 * correções do provedor, cancelamentos e estatísticas retroativas sem
 * sobrescrever silenciosamente a trilha de auditoria.
 */
export class FeedReconciliationService {
  private readonly matchRawStreams = new Map<string, Map<string, RawFeedEvent>>();
  private readonly seenProviderKeys = new Map<string, Set<string>>();
  private readonly seenPayloadHashes = new Map<string, Map<string, string>>();
  private readonly lastSequenceHint = new Map<string, number>();
  private readonly reconciliationsByMatch = new Map<string, ReconciliationRecord[]>();
  private readonly feedRecordsByMatch = new Map<string, LiveFeedEventRecord[]>();
  private readonly invalidatedEvidenceIdsByMatch = new Map<string, Set<string>>();
  private readonly retroactiveStatsByMatch = new Map<string, ExternalMatchStatistics>();
  private readonly canceledSourceIds = new Map<string, Set<string>>();

  seedInitialStream(matchId: string, initialRawFeed: RawFeedEvent[]): void {
    const stream = new Map<string, RawFeedEvent>();
    for (const raw of initialRawFeed) {
      if (!stream.has(raw.sourceEventId)) {
        stream.set(raw.sourceEventId, raw);
      }
    }
    this.matchRawStreams.set(matchId, stream);
    this.canceledSourceIds.set(matchId, new Set());
    if (!this.seenProviderKeys.has(matchId)) {
      this.seenProviderKeys.set(matchId, new Set());
    }
    if (!this.seenPayloadHashes.has(matchId)) {
      this.seenPayloadHashes.set(matchId, new Map());
    }
    if (!this.reconciliationsByMatch.has(matchId)) {
      this.reconciliationsByMatch.set(matchId, []);
    }
    if (!this.feedRecordsByMatch.has(matchId)) {
      this.feedRecordsByMatch.set(matchId, []);
    }
    if (!this.invalidatedEvidenceIdsByMatch.has(matchId)) {
      this.invalidatedEvidenceIdsByMatch.set(matchId, new Set());
    }
  }

  private appendFeedRecord(matchId: string, record: LiveFeedEventRecord): void {
    const list = this.feedRecordsByMatch.get(matchId) ?? [];
    list.push(record);
    if (list.length > 250) {
      list.splice(0, list.length - 250);
    }
    this.feedRecordsByMatch.set(matchId, list);
  }

  getFeedRecords(matchId: string, limit = 80): LiveFeedEventRecord[] {
    const list = this.feedRecordsByMatch.get(matchId) ?? [];
    return [...list].slice(-limit).reverse();
  }

  getReconciliations(matchId: string): ReconciliationRecord[] {
    return [...(this.reconciliationsByMatch.get(matchId) ?? [])].reverse();
  }

  getInvalidatedEvidenceIds(matchId: string): string[] {
    return Array.from(this.invalidatedEvidenceIdsByMatch.get(matchId) ?? []);
  }

  getRetroactiveStats(matchId: string): ExternalMatchStatistics | null {
    return this.retroactiveStatsByMatch.get(matchId) ?? null;
  }

  private resolveTargetSourceKey(
    stream: Map<string, RawFeedEvent>,
    providerId: ProviderId,
    correctionReference: string,
  ): string | null {
    if (stream.has(correctionReference)) return correctionReference;
    const namespaced = `${providerId}:${correctionReference}`;
    if (stream.has(namespaced)) return namespaced;
    return null;
  }

  async reconcileBatch(
    ctx: ReconciliationContext,
    items: Array<{
      externalEvent: ExternalMatchEvent;
      rawFeedEvent: RawFeedEvent | null;
      normalizationError?: string;
    }>,
    retroactiveStats?: ExternalMatchStatistics | null,
  ): Promise<{
    acceptedCount: number;
    deduplicatedCount: number;
    lateReconciledCount: number;
    correctedCount: number;
    canceledCount: number;
    rejectedCount: number;
    reconciliationRecord: ReconciliationRecord | null;
    records: LiveFeedEventRecord[];
  }> {
    const { matchId, providerId, runtime, healthMonitor, logger } = ctx;
    const lateWindowSeconds = ctx.lateWindowSeconds ?? 5400;

    if (!this.matchRawStreams.has(matchId)) {
      this.seedInitialStream(matchId, []);
    }

    const stream = this.matchRawStreams.get(matchId)!;
    const seenKeys = this.seenProviderKeys.get(matchId)!;
    const seenHashes = this.seenPayloadHashes.get(matchId)!;
    const canceledSet = this.canceledSourceIds.get(matchId)!;
    const invalidatedSet = this.invalidatedEvidenceIdsByMatch.get(matchId)!;
    const reconciliations = this.reconciliationsByMatch.get(matchId)!;

    let acceptedCount = 0;
    let deduplicatedCount = 0;
    let lateReconciledCount = 0;
    let correctedCount = 0;
    let canceledCount = 0;
    let rejectedCount = 0;
    let needsHistoricalReplay = false;
    const replayReasons: ReconciliationRecord['reason'][] = [];
    const affectedEventIds: string[] = [];
    const records: LiveFeedEventRecord[] = [];
    const beforeSnapshot = runtime.getSnapshot();
    const stateVersionBefore = beforeSnapshot.state.stateVersion;
    const currentClockSeconds = beforeSnapshot.state.clockSeconds;
    let maxStreamClockSeconds = currentClockSeconds;
    for (const existingRaw of stream.values()) {
      const sec =
        (existingRaw.period === 2 ? Math.max(45, existingRaw.minute) : existingRaw.minute) * 60 +
        existingRaw.second;
      if (sec > maxStreamClockSeconds) {
        maxStreamClockSeconds = sec;
      }
    }

    for (const item of items) {
      const ext = item.externalEvent;
      const providerKey = `${ext.providerId}:${ext.providerEventId}`;
      const processedAt = new Date().toISOString();
      ext.processedAt = processedAt;

      healthMonitor.incrementCounter(matchId, 'eventsReceivedCount', 1);

      // Detecção de lacuna de sequência declarada pelo provedor
      if (typeof ext.sequenceHint === 'number') {
        const prevHint = this.lastSequenceHint.get(`${matchId}:${providerId}`);
        if (prevHint !== undefined && ext.sequenceHint > prevHint + 1) {
          const gap = ext.sequenceHint - prevHint - 1;
          healthMonitor.incrementCounter(matchId, 'eventGapCount', gap);
          logger.record({
            matchId,
            eventId: providerKey,
            stateVersion: stateVersionBefore,
            operation: 'RECONCILIATION_RUN',
            processingDuration: 0,
            result: 'REJECTED',
            errorCode: 'SEQUENCE_GAP',
            detail: `Lacuna detectada na sequência do provedor (${prevHint} -> ${ext.sequenceHint}, gap=${gap}).`,
          });
        }
        if (prevHint === undefined || ext.sequenceHint > prevHint) {
          this.lastSequenceHint.set(`${matchId}:${providerId}`, ext.sequenceHint);
        }
      }

      // 1. Rejeição explícita por erro de normalização / entidade não resolvida
      if (item.normalizationError || !item.rawFeedEvent) {
        rejectedCount += 1;
        healthMonitor.incrementCounter(matchId, 'rejectedEventsCount', 1);
        const isUnresolved = item.normalizationError?.includes('UNRESOLVED') ?? false;
        const rec: LiveFeedEventRecord = {
          id: `lfe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          providerId,
          providerEventId: ext.providerEventId,
          canonicalEventId: null,
          canonicalSequence: null,
          canonicalEvent: null,
          externalKind: ext.normalizedKind,
          action: ext.action,
          correctionReference: ext.correctionReference,
          matchId,
          teamId: null,
          teamName: ext.teamName,
          athleteId: null,
          athleteName: ext.athleteName,
          clockDisplay: ext.clock.display,
          occurredAt: ext.occurredAt,
          receivedAt: ext.receivedAt,
          processedAt,
          processingStatus: isUnresolved ? 'UNRESOLVED_ENTITY' : 'REJECTED',
          feedClassification: beforeSnapshot.metadata.isHistoricalTestFeed ? 'SIMULAÇÃO' : 'LIVE',
          hasCoordinates: ext.x !== null && ext.y !== null,
          reason: item.normalizationError ?? 'Falha ao normalizar evento externo.',
        };
        records.push(rec);
        this.appendFeedRecord(matchId, rec);
        continue;
      }

      // 2. Idempotência por chave externa + payload hash (exceto UPDATE/CORRECTION com novo hash)
      const prevHash = seenHashes.get(providerKey);
      if (
        seenKeys.has(providerKey) &&
        (ext.action === 'NEW' || prevHash === ext.payloadHash)
      ) {
        deduplicatedCount += 1;
        healthMonitor.incrementCounter(matchId, 'eventsDeduplicatedCount', 1);
        logger.record({
          matchId,
          eventId: providerKey,
          stateVersion: stateVersionBefore,
          operation: 'EVENT_DEDUPLICATED',
          processingDuration: 0,
          result: 'REJECTED',
          errorCode: 'DUPLICATE_EVENT',
          detail: `Evento duplicado ${providerKey} bloqueado antes da mutação de estado.`,
        });
        const rec: LiveFeedEventRecord = {
          id: `lfe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          providerId,
          providerEventId: ext.providerEventId,
          canonicalEventId: providerKey,
          canonicalSequence: null,
          canonicalEvent: null,
          externalKind: ext.normalizedKind,
          action: ext.action,
          correctionReference: ext.correctionReference,
          matchId,
          teamId: item.rawFeedEvent.teamId,
          teamName: ext.teamName,
          athleteId: item.rawFeedEvent.athleteId ?? null,
          athleteName: ext.athleteName,
          clockDisplay: ext.clock.display,
          occurredAt: ext.occurredAt,
          receivedAt: ext.receivedAt,
          processedAt,
          processingStatus: 'DEDUPLICATED',
          feedClassification: beforeSnapshot.metadata.isHistoricalTestFeed ? 'SIMULAÇÃO' : 'LIVE',
          hasCoordinates: ext.x !== null && ext.y !== null,
          reason: `Duplicata idempotente ignorada (${providerKey}).`,
        };
        records.push(rec);
        this.appendFeedRecord(matchId, rec);
        continue;
      }

      // 3. Cancelamento de evento previamente ingerido
      if (ext.action === 'CANCEL' && ext.correctionReference) {
        const targetKey = this.resolveTargetSourceKey(
          stream,
          providerId,
          ext.correctionReference,
        );
        seenKeys.add(providerKey);
        seenHashes.set(providerKey, ext.payloadHash);

        if (targetKey) {
          stream.delete(targetKey);
          canceledSet.add(targetKey);
          canceledCount += 1;
          healthMonitor.incrementCounter(matchId, 'canceledEventsCount', 1);
          needsHistoricalReplay = true;
          replayReasons.push('CANCELLATION');
          affectedEventIds.push(targetKey, providerKey);

          for (const ev of beforeSnapshot.contextual?.evidences ?? []) {
            if (ev.sourceEventIds.includes(targetKey)) {
              invalidatedSet.add(ev.evidenceId);
            }
          }

          logger.record({
            matchId,
            eventId: providerKey,
            stateVersion: stateVersionBefore,
            operation: 'CORRECTION_APPLIED',
            processingDuration: 0,
            result: 'OK',
            detail: `Cancelamento aplicado ao evento ${targetKey} (ref=${ext.correctionReference}).`,
          });

          const rec: LiveFeedEventRecord = {
            id: `lfe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            providerId,
            providerEventId: ext.providerEventId,
            canonicalEventId: targetKey,
            canonicalSequence: null,
            canonicalEvent: null,
            externalKind: ext.normalizedKind,
            action: 'CANCEL',
            correctionReference: ext.correctionReference,
            matchId,
            teamId: item.rawFeedEvent.teamId,
            teamName: ext.teamName,
            athleteId: item.rawFeedEvent.athleteId ?? null,
            athleteName: ext.athleteName,
            clockDisplay: ext.clock.display,
            occurredAt: ext.occurredAt,
            receivedAt: ext.receivedAt,
            processedAt,
            processingStatus: 'CANCELED',
            feedClassification: beforeSnapshot.metadata.isHistoricalTestFeed ? 'SIMULAÇÃO' : 'LIVE',
            hasCoordinates: ext.x !== null && ext.y !== null,
            reason: `Evento ${targetKey} anulado pelo provedor; estado reconstruído sem ocultar histórico.`,
          };
          records.push(rec);
          this.appendFeedRecord(matchId, rec);
          continue;
        }
      }

      // 4. Correção / atualização de evento existente
      if (
        (ext.action === 'CORRECTION' || ext.action === 'UPDATE') &&
        ext.correctionReference
      ) {
        const targetKey = this.resolveTargetSourceKey(
          stream,
          providerId,
          ext.correctionReference,
        );
        seenKeys.add(providerKey);
        seenHashes.set(providerKey, ext.payloadHash);

        if (targetKey) {
          stream.set(targetKey, {
            ...item.rawFeedEvent,
            sourceEventId: targetKey,
          });
          correctedCount += 1;
          healthMonitor.incrementCounter(matchId, 'correctedEventsCount', 1);
          needsHistoricalReplay = true;
          replayReasons.push('CORRECTION');
          affectedEventIds.push(targetKey, providerKey);

          for (const ev of beforeSnapshot.contextual?.evidences ?? []) {
            if (ev.sourceEventIds.includes(targetKey)) {
              invalidatedSet.add(ev.evidenceId);
            }
          }

          logger.record({
            matchId,
            eventId: providerKey,
            stateVersion: stateVersionBefore,
            operation: 'CORRECTION_APPLIED',
            processingDuration: 0,
            result: 'OK',
            detail: `Correção aplicada sobre ${targetKey} por ${providerKey}.`,
          });

          const rec: LiveFeedEventRecord = {
            id: `lfe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            providerId,
            providerEventId: ext.providerEventId,
            canonicalEventId: targetKey,
            canonicalSequence: null,
            canonicalEvent: null,
            externalKind: ext.normalizedKind,
            action: ext.action,
            correctionReference: ext.correctionReference,
            matchId,
            teamId: item.rawFeedEvent.teamId,
            teamName: ext.teamName,
            athleteId: item.rawFeedEvent.athleteId ?? null,
            athleteName: ext.athleteName,
            clockDisplay: ext.clock.display,
            occurredAt: ext.occurredAt,
            receivedAt: ext.receivedAt,
            processedAt,
            processingStatus: 'CORRECTED',
            feedClassification: beforeSnapshot.metadata.isHistoricalTestFeed ? 'SIMULAÇÃO' : 'LIVE',
            hasCoordinates: ext.x !== null && ext.y !== null,
            reason: `Correção oficial aplicada sobre ${targetKey}; evidências anteriores marcadas como obsoletas.`,
          };
          records.push(rec);
          this.appendFeedRecord(matchId, rec);
          continue;
        }
      }

      // 5. Evento novo — verificar se chegou atrasado / fora da ordem cronológica atual
      const raw = item.rawFeedEvent;
      if (canceledSet.has(raw.sourceEventId)) {
        deduplicatedCount += 1;
        continue;
      }

      const eventTotalSec = (raw.period === 2 ? Math.max(45, raw.minute) : raw.minute) * 60 + raw.second;
      const lagSeconds = maxStreamClockSeconds - eventTotalSec;
      const isOutOfOrder = lagSeconds > 0;

      if (isOutOfOrder && lagSeconds > lateWindowSeconds) {
        rejectedCount += 1;
        healthMonitor.incrementCounter(matchId, 'rejectedEventsCount', 1);
        healthMonitor.incrementCounter(matchId, 'lateEventsCount', 1);
        logger.record({
          matchId,
          eventId: raw.sourceEventId,
          stateVersion: stateVersionBefore,
          operation: 'LATE_EVENT_DETECTED',
          processingDuration: 0,
          result: 'REJECTED',
          errorCode: 'LATE_WINDOW_EXCEEDED',
          detail: `Evento atrasado em ${lagSeconds}s excedeu janela máxima (${lateWindowSeconds}s).`,
        });
        const rec: LiveFeedEventRecord = {
          id: `lfe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          providerId,
          providerEventId: ext.providerEventId,
          canonicalEventId: raw.sourceEventId,
          canonicalSequence: null,
          canonicalEvent: null,
          externalKind: ext.normalizedKind,
          action: ext.action,
          matchId,
          teamId: raw.teamId,
          teamName: ext.teamName,
          athleteId: raw.athleteId ?? null,
          athleteName: ext.athleteName,
          clockDisplay: ext.clock.display,
          occurredAt: ext.occurredAt,
          receivedAt: ext.receivedAt,
          processedAt,
          processingStatus: 'REJECTED',
          feedClassification: beforeSnapshot.metadata.isHistoricalTestFeed ? 'SIMULAÇÃO' : 'LIVE',
          hasCoordinates: ext.x !== null && ext.y !== null,
          reason: `Evento fora da janela de tolerância de atraso (${lagSeconds}s > ${lateWindowSeconds}s).`,
        };
        records.push(rec);
        this.appendFeedRecord(matchId, rec);
        continue;
      }

      seenKeys.add(providerKey);
      seenHashes.set(providerKey, ext.payloadHash);
      stream.set(raw.sourceEventId, raw);
      healthMonitor.incrementCounter(matchId, 'eventsNormalizedCount', 1);

      if (isOutOfOrder) {
        lateReconciledCount += 1;
        healthMonitor.incrementCounter(matchId, 'lateEventsCount', 1);
        needsHistoricalReplay = true;
        replayReasons.push('LATE_EVENT');
        affectedEventIds.push(raw.sourceEventId);

        for (const ev of beforeSnapshot.contextual?.evidences ?? []) {
          invalidatedSet.add(ev.evidenceId);
        }

        logger.record({
          matchId,
          eventId: raw.sourceEventId,
          stateVersion: stateVersionBefore,
          operation: 'LATE_EVENT_DETECTED',
          processingDuration: 0,
          result: 'OK',
          detail: `Evento atrasado (${ext.clock.display}, lag=${lagSeconds}s) aceito na janela e encaminhado para replay.`,
        });
      }

      acceptedCount += 1;
      records.push({
        id: `lfe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        providerId,
        providerEventId: ext.providerEventId,
        canonicalEventId: raw.sourceEventId,
        canonicalSequence: null,
        canonicalEvent: null,
        externalKind: ext.normalizedKind,
        action: ext.action,
        matchId,
        teamId: raw.teamId,
        teamName: ext.teamName,
        athleteId: raw.athleteId ?? null,
        athleteName: ext.athleteName,
        clockDisplay: ext.clock.display,
        occurredAt: ext.occurredAt,
        receivedAt: ext.receivedAt,
        processedAt,
        processingStatus: isOutOfOrder ? 'LATE_RECONCILED' : 'NORMALIZED',
        feedClassification: beforeSnapshot.metadata.isHistoricalTestFeed ? 'SIMULAÇÃO' : 'LIVE',
        hasCoordinates: ext.x !== null && ext.y !== null,
        reason: isOutOfOrder
          ? `Evento atrasado (${lagSeconds}s) reconciliado cronologicamente.`
          : `Evento normalizado e pronto para o MatchStateEngine.`,
      });
    }

    // 6. Atualização retroativa de estatísticas pelo provedor
    let retroactiveRecord: ReconciliationRecord | null = null;
    if (retroactiveStats) {
      this.retroactiveStatsByMatch.set(matchId, retroactiveStats);
      if (retroactiveStats.isRetroactiveAdjustment) {
        retroactiveRecord = {
          reconciliationId: `rec-stat-${Date.now()}`,
          matchId,
          providerId,
          reason: 'RETROACTIVE_STATS',
          affectedEventIds: [],
          stateVersionBefore,
          stateVersionAfter: runtime.getSnapshot().state.stateVersion,
          invalidatedEvidenceIds: [],
          detail: `Ajuste retroativo de estatísticas agregado (posse ${retroactiveStats.home.possessionPct ?? '?'}%/${retroactiveStats.away.possessionPct ?? '?'}%, xG ${retroactiveStats.home.xg ?? '?'} vs ${retroactiveStats.away.xg ?? '?'}).`,
          timestamp: new Date().toISOString(),
        };
        reconciliations.push(retroactiveRecord);
        logger.record({
          matchId,
          stateVersion: stateVersionBefore,
          operation: 'RECONCILIATION_RUN',
          processingDuration: 0,
          result: 'OK',
          detail: retroactiveRecord.detail,
        });
      }
    }

    // 7. Aplica eventos no SportsIntelligenceRuntime sob PerMatchLockCoordinator
    let reconciliationRecord: ReconciliationRecord | null = retroactiveRecord;
    let finalSnapshot = beforeSnapshot;

    if (needsHistoricalReplay) {
      finalSnapshot = await runtime.reconstructFromHistory(Array.from(stream.values()));
      reconciliationRecord = {
        reconciliationId: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        matchId,
        providerId,
        reason: replayReasons[0] ?? 'OUT_OF_ORDER',
        affectedEventIds,
        stateVersionBefore,
        stateVersionAfter: finalSnapshot.state.stateVersion,
        invalidatedEvidenceIds: Array.from(invalidatedSet),
        detail: `Replay determinístico executado (${stream.size} eventos ordenados). Estado avançou v${stateVersionBefore} -> v${finalSnapshot.state.stateVersion}.`,
        timestamp: new Date().toISOString(),
      };
      reconciliations.push(reconciliationRecord);
      logger.record({
        matchId,
        eventId: affectedEventIds[0],
        stateVersion: finalSnapshot.state.stateVersion,
        operation: 'RECONCILIATION_RUN',
        processingDuration: 0,
        result: 'OK',
        detail: reconciliationRecord.detail,
      });
    } else if (acceptedCount > 0) {
      for (const item of items) {
        if (!item.rawFeedEvent || item.normalizationError) continue;
        const providerKey = `${item.externalEvent.providerId}:${item.externalEvent.providerEventId}`;
        if (!seenKeys.has(providerKey)) continue;
        const rec = records.find(
          (r) =>
            r.providerEventId === item.externalEvent.providerEventId &&
            r.processingStatus === 'NORMALIZED',
        );
        if (rec) {
          const injected = await runtime.injectRawEvent(item.rawFeedEvent);
          finalSnapshot = injected.snapshot;
          if (injected.validation.status !== 'ACCEPTED') {
            rec.processingStatus = 'REJECTED';
            rec.reason = injected.validation.reason;
            acceptedCount = Math.max(0, acceptedCount - 1);
            rejectedCount += 1;
          }
        }
      }
    }

    // Anexa referência canônica final nos registros do feed
    for (const rec of records) {
      if (rec.canonicalEventId) {
        const matchedCanonical = finalSnapshot.timeline.find(
          (ev) => ev.sourceEventId === rec.canonicalEventId,
        );
        if (matchedCanonical) {
          rec.canonicalSequence = matchedCanonical.sequence;
          rec.canonicalEvent = matchedCanonical;
        }
      }
      if (rec.processingStatus === 'NORMALIZED' || rec.processingStatus === 'LATE_RECONCILED') {
        this.appendFeedRecord(matchId, rec);
      }
    }

    return {
      acceptedCount,
      deduplicatedCount,
      lateReconciledCount,
      correctedCount,
      canceledCount,
      rejectedCount,
      reconciliationRecord,
      records,
    };
  }
}
