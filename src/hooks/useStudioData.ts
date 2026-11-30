import { useCallback, useEffect, useState } from 'react';
import { fetchStudioOverview } from '../services/api/studioClient';
import type { StudioOverviewPayload } from '../types/sports';

export function useStudioData() {
  const [data, setData] = useState<StudioOverviewPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchStudioOverview();
      setData(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar dados demonstrativos da plataforma.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
