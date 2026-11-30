import type { StructuredLogEntry } from '../../../src/types/intelligence.js';

function sanitizeLogDetail(value?: string): string | undefined {
  if (!value) return undefined;
  return value
    .replace(/AIza[0-9A-Za-z\-_]{12,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, 220);
}

export class StructuredLogger {
  private readonly maxEntries: number;
  private readonly entries: StructuredLogEntry[] = [];

  constructor(maxEntries = 300) {
    this.maxEntries = maxEntries;
  }

  record(entry: Omit<StructuredLogEntry, 'timestamp'> & { timestamp?: string }): StructuredLogEntry {
    const normalized: StructuredLogEntry = {
      timestamp: entry.timestamp ?? new Date().toISOString(),
      matchId: entry.matchId,
      eventId: entry.eventId,
      sequenceId: entry.sequenceId,
      stateVersion: entry.stateVersion,
      agentId: entry.agentId,
      operation: entry.operation,
      processingDuration: Number(Math.max(0, entry.processingDuration).toFixed(3)),
      result: entry.result,
      confidence: entry.confidence,
      errorCode: entry.errorCode,
      detail: sanitizeLogDetail(entry.detail),
    };

    this.entries.push(normalized);
    if (this.entries.length > this.maxEntries) {
      this.entries.splice(0, this.entries.length - this.maxEntries);
    }

    return normalized;
  }

  getRecent(limit = 50): StructuredLogEntry[] {
    const safeLimit = Math.max(1, Math.min(this.maxEntries, Math.floor(limit)));
    return this.entries.slice(-safeLimit);
  }

  clear(): void {
    this.entries.length = 0;
  }
}
