import { Activity, AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { useLiveDataIntegration } from '../../hooks/useLiveDataIntegration';
import type { ProviderConnectionStatus } from '../../types/liveDataIntegration';
import type { SandboxScenarioAction } from '../../services/api/integrationsClient';

function formatStatusLabel(status: ProviderConnectionStatus): {
  label: string;
  tone: string;
} {
  switch (status) {
    case 'CONNECTED':
      return { label: 'CONNECTED', tone: 'text-lime-400' };
    case 'CONNECTED_STALE':
      return { label: 'CONNECTED_STALE', tone: 'text-amber-300' };
    case 'UPDATING':
      return { label: 'UPDATING', tone: 'text-cyan-300' };
    case 'LATE':
      return { label: 'LATE', tone: 'text-amber-300' };
    case 'RECONNECTING':
      return { label: 'RECONNECTING', tone: 'text-amber-300' };
    case 'NOT_CONFIGURED':
      return { label: 'NOT_CONFIGURED', tone: 'text-slate-400' };
    case 'AUTH_ERROR':
      return { label: 'AUTH_ERROR', tone: 'text-rose-400' };
    default:
      return { label: status, tone: 'text-rose-300' };
  }
}

const SANDBOX_ACTIONS: Array<{ id: SandboxScenarioAction; label: string }> = [
  { id: 'normal_progression', label: '+ Progressão normal' },
  { id: 'late_event', label: 'Testar evento atrasado' },
  { id: 'correction_event', label: 'Testar correção' },
  { id: 'canceled_event', label: 'Testar cancelamento' },
  { id: 'no_coordinates_event', label: 'Testar sem X/Y' },
  { id: 'retroactive_stats', label: 'Estatística retroativa' },
];

export function LiveIntegrationPanel() {
  const {
    overview,
    feed,
    diagnostics,
    loading,
    busy,
    error,
    notice,
    reload,
    selectProvider,
    triggerScenario,
    triggerPoll,
  } = useLiveDataIntegration();

  if (loading && !overview) {
    return (
      <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 text-xs text-slate-400">
        Carregando hub de fontes de dados esportivos...
      </div>
    );
  }

  if (!overview || !diagnostics || !feed) {
    return null;
  }

  return (
    <section
      aria-label="Live Sports Data Integration Hub"
      className="space-y-5 rounded-lg border border-slate-800 bg-[#0E131A] p-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <Activity className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>Live Sports Data Integration R1</span>
            <span>·</span>
            <span className="font-[family-name:var(--font-mono)] text-amber-300">
              ORIGEM ATUAL: {overview.feedClassification}
            </span>
          </div>
          <h2 className="mt-1 text-base font-bold text-white">
            Fontes Externas, Feed Normalizado, Diagnóstico e Qualidade de Dados
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerPoll()}
            className="min-h-[36px] rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
          >
            Executar coleta no provedor ativo
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void reload()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Atualizar
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-amber-500/40 bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-center gap-2 rounded border border-lime-500/40 bg-lime-950/20 px-3.5 py-2 text-xs text-lime-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-lime-400" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* 1. Live Data Sources */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Live Data Sources · Provedores registrados
          </h3>
          <span className="font-[family-name:var(--font-mono)] text-[11px] text-slate-400">
            Webhook HMAC: {overview.securityStatus.webhookSecretConfigured ? 'Configurado' : 'Não configurado (fail-closed)'} · Replay {overview.securityStatus.replayWindowSeconds}s
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {overview.providers.map((provider) => {
            const st = formatStatusLabel(provider.connectionStatus);
            const health = overview.healthByProvider[provider.providerId];
            return (
              <div
                key={provider.providerId}
                className={`rounded-md border p-3.5 text-xs space-y-2 ${
                  provider.isActive
                    ? 'border-cyan-500/60 bg-[#121923]'
                    : 'border-slate-800 bg-[#090D12]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">{provider.displayName}</div>
                    <div className="mt-0.5 font-[family-name:var(--font-mono)] text-[11px] text-slate-400">
                      {provider.ingestionMode} · {provider.feedClassification}
                    </div>
                  </div>
                  <span className={`font-[family-name:var(--font-mono)] text-[11px] font-semibold ${st.tone}`}>
                    {st.label}
                  </span>
                </div>

                <div className="font-[family-name:var(--font-mono)] text-[11px] text-slate-300 space-y-0.5 tabular-nums">
                  <div>
                    Credencial: {provider.isConfigured ? 'Configurada' : 'Ausente (NOT_CONFIGURED)'}
                  </div>
                  <div>
                    X/Y nativo: {provider.capabilities.supportsEventCoordinatesXY ? 'Sim' : 'Não'} · xG: {provider.capabilities.supportsExpectedGoalsXG ? 'Sim' : 'Não'}
                  </div>
                  <div>
                    Saúde: {health?.uptimeScorePct ?? 0}% · Polling min {Math.round(provider.capabilities.documentedMinPollingIntervalMs / 1000)}s
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 line-clamp-2">{provider.statusDetail}</p>

                <button
                  type="button"
                  disabled={busy || provider.isActive}
                  onClick={() => void selectProvider(provider.providerId)}
                  className="w-full rounded border border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  {provider.isActive ? 'Provedor ativo no hub' : 'Selecionar provedor'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sandbox Controlled Integration Triggers */}
      <div className="rounded-md border border-slate-800 bg-[#090D12] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-200">
            Testes reproduzíveis no Sandbox Fixture (Simulação controlada)
          </span>
          <span className="font-[family-name:var(--font-mono)] text-[11px] text-slate-400">
            Partida: {diagnostics.matchId} · Estado v{feed.stateVersion}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {SANDBOX_ACTIONS.map((action) => (
            <button
              key={action.id}
              type="button"
              disabled={busy}
              onClick={() => void triggerScenario(action.id)}
              className="rounded border border-slate-700 bg-[#0E131A] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Feed Diagnostics & 3. Data Quality */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-md border border-slate-800 bg-[#090D12] p-4 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Feed Diagnostics · Confiabilidade & Latência
            </h3>
            <span className="font-[family-name:var(--font-mono)] text-[11px] text-cyan-300 tabular-nums">
              Norm {diagnostics.latency.serverNormalizationMs.toFixed(2)}ms · State {diagnostics.latency.ingestionToStateMs.toFixed(2)}ms
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3 font-[family-name:var(--font-mono)] tabular-nums">
            <div>
              <div className="text-[11px] text-slate-400">Recebidos</div>
              <div className="text-sm font-semibold text-white">{diagnostics.counters.eventsReceivedCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Normalizados</div>
              <div className="text-sm font-semibold text-lime-400">{diagnostics.counters.eventsNormalizedCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Duplicados</div>
              <div className="text-sm font-semibold text-amber-300">{diagnostics.counters.eventsDeduplicatedCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Atrasados</div>
              <div className="text-sm font-semibold text-amber-300">{diagnostics.counters.lateEventsCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Corrigidos / Cancelados</div>
              <div className="text-sm font-semibold text-cyan-300">
                {diagnostics.counters.correctedEventsCount} / {diagnostics.counters.canceledEventsCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Gaps / Reconnects</div>
              <div className="text-sm font-semibold text-rose-300">
                {diagnostics.counters.eventGapCount} / {diagnostics.counters.reconnectCount}
              </div>
            </div>
          </div>

          {diagnostics.reconciliations.length > 0 ? (
            <div className="border-t border-slate-800 pt-2.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">
                Reconciliações recentes ({diagnostics.reconciliations.length})
              </div>
              <ul className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-slate-400">
                {diagnostics.reconciliations.slice(0, 5).map((rec) => (
                  <li key={rec.reconciliationId} className="font-[family-name:var(--font-mono)]">
                    <span className="text-cyan-300">{rec.reason}</span> · v{rec.stateVersionBefore}→v{rec.stateVersionAfter} · {rec.detail}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="rounded-md border border-slate-800 bg-[#090D12] p-4 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Data Quality · Mapeamento & Consistência
            </h3>
            <span className="font-[family-name:var(--font-mono)] text-[11px] text-lime-400">
              {diagnostics.quality.temporalConsistencyStatus}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3 font-[family-name:var(--font-mono)] tabular-nums">
            <div>
              <div className="text-[11px] text-slate-400">Entidades resolvidas</div>
              <div className="text-sm font-semibold text-lime-400">
                {diagnostics.quality.resolvedEntitiesCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Não resolvidas</div>
              <div className="text-sm font-semibold text-amber-300">
                {diagnostics.quality.unresolvedEntitiesCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Cobertura X/Y</div>
              <div className="text-sm font-semibold text-cyan-300">
                {diagnostics.quality.coordinateCoveragePct}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Campos ausentes</div>
              <div className="text-sm font-semibold text-slate-200">
                {diagnostics.quality.missingFieldsCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Evidências invalidadas</div>
              <div className="text-sm font-semibold text-amber-300">
                {diagnostics.quality.staleEvidencesInvalidatedCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Reconciliações</div>
              <div className="text-sm font-semibold text-white">
                {diagnostics.quality.reconciliationCount}
              </div>
            </div>
          </div>

          {diagnostics.quality.limitations.length > 0 ? (
            <div className="border-t border-slate-800 pt-2.5 text-[11px] text-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Limitações declaradas de qualidade
              </div>
              {diagnostics.quality.limitations.map((lim) => (
                <div key={lim} className="text-slate-300">
                  · {lim}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* 4. Live Match Feed */}
      <div className="rounded-md border border-slate-800 bg-[#090D12] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Live Match Feed · Eventos externos normalizados ({feed.events.length})
          </h3>
          <span className="font-[family-name:var(--font-mono)] text-[11px] text-slate-400">
            Origem: {feed.providerId} · Classificação: {feed.feedClassification}
          </span>
        </div>

        {feed.events.length === 0 ? (
          <p className="text-xs text-slate-400">
            Nenhum evento externo ingerido ainda nesta sessão. Acione um dos cenários acima para inspecionar occurredAt, receivedAt e normalização em tempo real.
          </p>
        ) : (
          <div className="max-h-56 overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] text-slate-400">
                <tr>
                  <th className="py-2 pr-3 font-medium">Relógio</th>
                  <th className="py-2 pr-3 font-medium">Evento</th>
                  <th className="py-2 pr-3 font-medium">Equipe / Atleta</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">occurredAt → receivedAt</th>
                  <th className="py-2 font-medium">Origem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {feed.events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 pr-3 font-[family-name:var(--font-mono)] tabular-nums text-cyan-300">
                      {ev.clockDisplay}
                    </td>
                    <td className="py-2 pr-3 text-white">
                      {ev.externalKind} ({ev.action})
                    </td>
                    <td className="py-2 pr-3 text-slate-300">
                      {ev.teamName}
                      {ev.athleteName ? ` · ${ev.athleteName}` : ''}
                    </td>
                    <td className="py-2 pr-3 font-[family-name:var(--font-mono)] text-[11px] text-lime-400">
                      {ev.processingStatus}
                    </td>
                    <td className="py-2 pr-3 font-[family-name:var(--font-mono)] text-[11px] tabular-nums text-slate-400">
                      {ev.occurredAt.slice(11, 19)} → {ev.receivedAt.slice(11, 19)}
                    </td>
                    <td className="py-2 font-[family-name:var(--font-mono)] text-[11px] text-amber-300">
                      {ev.feedClassification}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
