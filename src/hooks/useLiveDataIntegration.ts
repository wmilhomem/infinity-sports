import { useCallback, useEffect, useState } from 'react';
import {
  fetchIntegrationsOverview,
  fetchMatchDiagnostics,
  fetchMatchLiveFeed,
  pollActiveProvider,
  runSandboxIntegrationScenario,
  switchActiveProvider,
  type SandboxScenarioAction,
} from '../services/api/integrationsClient';
import type {
  LiveIntegrationOverviewPayload,
  MatchDiagnosticsPayload,
  MatchFeedPayload,
  ProviderId,
} from '../types/liveDataIntegration';

const DEFAULT_CORE_MATCH_ID = 'hist-fut-2026-001';

export function useLiveDataIntegration(matchId = DEFAULT_CORE_MATCH_ID) {
  const [overview, setOverview] = useState<LiveIntegrationOverviewPayload | null>(null);
  const [feed, setFeed] = useState<MatchFeedPayload | null>(null);
  const [diagnostics, setDiagnostics] = useState<MatchDiagnosticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, fd, diag] = await Promise.all([
        fetchIntegrationsOverview(),
        fetchMatchLiveFeed(matchId),
        fetchMatchDiagnostics(matchId),
      ]);
      setOverview(ov);
      setFeed(fd);
      setDiagnostics(diag);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao carregar telemetria de integração.',
      );
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const selectProvider = useCallback(
    async (providerId: ProviderId) => {
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const res = await switchActiveProvider(providerId);
        setOverview(res.overview);
        const [fd, diag] = await Promise.all([
          fetchMatchLiveFeed(matchId),
          fetchMatchDiagnostics(matchId),
        ]);
        setFeed(fd);
        setDiagnostics(diag);
        setNotice(`Provedor ativo alterado para ${providerId}.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao alternar provedor.');
      } finally {
        setBusy(false);
      }
    },
    [matchId],
  );

  const triggerScenario = useCallback(
    async (scenario: SandboxScenarioAction) => {
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const res = await runSandboxIntegrationScenario(matchId, scenario);
        setOverview(res.overview);
        setFeed(res.feed);
        setDiagnostics(res.diagnostics);
        setNotice(
          `Cenário ${scenario} executado (Estado v${res.result.stateVersion} · ${res.result.acceptedCount} aceitos, ${res.result.lateReconciledCount} atrasados reconciliados, ${res.result.correctedCount} corrigidos, ${res.result.canceledCount} cancelados).`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao executar cenário sandbox.');
      } finally {
        setBusy(false);
      }
    },
    [matchId],
  );

  const triggerPoll = useCallback(async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await pollActiveProvider(matchId);
      setOverview(res.overview);
      setFeed(res.feed);
      setDiagnostics(res.diagnostics);
      setNotice(
        `Coleta no provedor ativo concluída (${res.result.acceptedCount} eventos processados, estado v${res.result.stateVersion}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Provedor externo não configurado.');
      await reload();
    } finally {
      setBusy(false);
    }
  }, [matchId, reload]);

  return {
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
  };
}
