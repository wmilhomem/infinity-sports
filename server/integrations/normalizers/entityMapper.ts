import type { CanonicalMatchMetadata } from '../../../src/types/intelligence.js';
import type {
  ExternalEntityReference,
  ExternalEntityType,
  ProviderId,
} from '../../../src/types/liveDataIntegration.js';

/**
 * Mapeador determinístico de entidades externas (providerId + entityType + externalId)
 * para IDs canônicos da Infinity Sports.
 *
 * REGRA DE INTEGRIDADE:
 * Nunca faz associação especulativa apenas por nome semelhante de clube ou jogador.
 * Entidades sem vínculo explícito permanecem em estado UNRESOLVED (ou AMBIGUOUS).
 */
export class ExternalEntityMapper {
  private readonly mappings = new Map<string, ExternalEntityReference>();

  private key(providerId: ProviderId, entityType: ExternalEntityType, externalId: string): string {
    return `${providerId}::${entityType}::${externalId.trim()}`;
  }

  registerExplicitMapping(params: {
    providerId: ProviderId;
    entityType: ExternalEntityType;
    externalId: string;
    canonicalId: string;
    externalLabel?: string;
    timestampIso?: string;
  }): ExternalEntityReference {
    const nowIso = params.timestampIso ?? new Date().toISOString();
    const k = this.key(params.providerId, params.entityType, params.externalId);
    const existing = this.mappings.get(k);

    if (
      existing &&
      existing.mappingStatus === 'RESOLVED' &&
      existing.canonicalId &&
      existing.canonicalId !== params.canonicalId
    ) {
      const ambiguous: ExternalEntityReference = {
        ...existing,
        canonicalId: null,
        mappingStatus: 'AMBIGUOUS',
        lastSeenAt: nowIso,
        reason: `Conflito explícito: externalId '${params.externalId}' apontou para '${existing.canonicalId}' e '${params.canonicalId}'.`,
      };
      this.mappings.set(k, ambiguous);
      return ambiguous;
    }

    const record: ExternalEntityReference = {
      providerId: params.providerId,
      entityType: params.entityType,
      externalId: params.externalId.trim(),
      canonicalId: params.canonicalId,
      externalLabel: params.externalLabel,
      mappingStatus: 'RESOLVED',
      firstSeenAt: existing?.firstSeenAt ?? nowIso,
      lastSeenAt: nowIso,
    };
    this.mappings.set(k, record);
    return record;
  }

  /**
   * Vincula IDs canônicos nativos do sandbox/histórico para testes reproduzíveis.
   */
  seedCanonicalMatchBindings(providerId: ProviderId, metadata: CanonicalMatchMetadata, externalMatchId: string): void {
    const now = new Date().toISOString();
    this.registerExplicitMapping({
      providerId,
      entityType: 'MATCH',
      externalId: externalMatchId,
      canonicalId: metadata.matchId,
      externalLabel: `${metadata.homeTeam.name} vs ${metadata.awayTeam.name}`,
      timestampIso: now,
    });

    this.registerExplicitMapping({
      providerId,
      entityType: 'TEAM',
      externalId: metadata.homeTeam.id,
      canonicalId: metadata.homeTeam.id,
      externalLabel: metadata.homeTeam.name,
      timestampIso: now,
    });
    this.registerExplicitMapping({
      providerId,
      entityType: 'TEAM',
      externalId: metadata.awayTeam.id,
      canonicalId: metadata.awayTeam.id,
      externalLabel: metadata.awayTeam.name,
      timestampIso: now,
    });

    for (const athlete of [...metadata.homeTeam.athletes, ...metadata.awayTeam.athletes]) {
      this.registerExplicitMapping({
        providerId,
        entityType: 'ATHLETE',
        externalId: athlete.id,
        canonicalId: athlete.id,
        externalLabel: athlete.name,
        timestampIso: now,
      });
    }
  }

  resolve(
    providerId: ProviderId,
    entityType: ExternalEntityType,
    externalId: string | undefined | null,
    externalLabel?: string,
    timestampIso?: string,
  ): ExternalEntityReference | null {
    if (!externalId || externalId.trim().length === 0) {
      return null;
    }
    const cleanExternalId = externalId.trim();
    const nowIso = timestampIso ?? new Date().toISOString();
    const k = this.key(providerId, entityType, cleanExternalId);
    const existing = this.mappings.get(k);

    if (existing) {
      const updated: ExternalEntityReference = {
        ...existing,
        externalLabel: externalLabel ?? existing.externalLabel,
        lastSeenAt: nowIso,
      };
      this.mappings.set(k, updated);
      return updated;
    }

    const unresolved: ExternalEntityReference = {
      providerId,
      entityType,
      externalId: cleanExternalId,
      canonicalId: null,
      externalLabel,
      mappingStatus: 'UNRESOLVED',
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      reason: `Entidade ${entityType} '${cleanExternalId}' do provedor '${providerId}' sem mapeamento explícito; não inferida por nome.`,
    };
    this.mappings.set(k, unresolved);
    return unresolved;
  }

  listMappings(providerId?: ProviderId): ExternalEntityReference[] {
    const all = Array.from(this.mappings.values());
    return providerId ? all.filter((m) => m.providerId === providerId) : all;
  }

  clearProvider(providerId: ProviderId): void {
    for (const [k, v] of this.mappings.entries()) {
      if (v.providerId === providerId) {
        this.mappings.delete(k);
      }
    }
  }
}
