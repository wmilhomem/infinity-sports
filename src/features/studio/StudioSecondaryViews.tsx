import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BRAND } from '../../config/brand';
import { I18N_DICTIONARIES } from '../../config/i18n';
import { MODALITIES_SHOWCASE } from '../../services/mock/landingData';
import type { DemoMatchSummary, LocaleCode, StudioOverviewPayload } from '../../types/sports';
import { SimulationNotice } from '../../components/common/SimulationNotice';

export function StudioModalitiesView() {
  return (
    <div className="space-y-6">
      <SimulationNotice text="Ontologias esportivas e métricas configuradas para demonstração." />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {MODALITIES_SHOWCASE.map((mod) => (
          <div key={mod.slug} className="rounded-lg border border-slate-800 bg-[#0E131A] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">{mod.name}</h2>
              <span className="font-[family-name:var(--font-mono)] text-xs text-lime-400">
                Configurado
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">{mod.summary}</p>
            <div className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-300">
              {mod.metrics.join(' · ')}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StudioCompetitionsView({ matches }: { matches: DemoMatchSummary[] }) {
  return (
    <div className="space-y-6">
      <SimulationNotice text="Competições ilustrativas vinculadas aos fluxos de demonstração." />
      <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#0E131A]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0A0E14] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Competição (Simulação)</th>
              <th className="px-4 py-3 font-medium">Modalidade</th>
              <th className="px-4 py-3 font-medium">Confronto ativo</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {matches.map((m) => (
              <tr key={m.id} className="hover:bg-[#121821]">
                <td className="px-4 py-3 font-medium text-white">{m.competition}</td>
                <td className="px-4 py-3 text-slate-300">{m.sportLabel}</td>
                <td className="px-4 py-3 text-slate-300">
                  {m.homeTeam} vs {m.awayTeam}
                </td>
                <td className="px-4 py-3 text-cyan-300">{m.state}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function StudioTransmissionsView({ onOpenStudio }: { onOpenStudio: () => void }) {
  const channels = [
    {
      id: 'ch-1',
      name: 'Canal Virtual 01 · Equipe Azul vs Equipe Vermelha',
      format: 'VIRTUAL FIELD + AI STUDIO',
      status: 'Em demonstração',
    },
    {
      id: 'ch-2',
      name: 'Feed Estatístico Multiesportivo',
      format: 'SPORTS ANALYTICS',
      status: 'Pronto para prévia',
    },
    {
      id: 'ch-3',
      name: 'Pipeline Broadcast Híbrido',
      format: 'LIVE BROADCAST (Requer sinal licenciado)',
      status: 'Aguardando integração externa',
    },
  ];

  return (
    <div className="space-y-6">
      <SimulationNotice text="Canais e saídas de distribuição demonstrativos. Não há transmissão HLS/FFmpeg externa ativa nesta versão." />
      <div className="space-y-3">
        {channels.map((ch) => (
          <div
            key={ch.id}
            className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-[#0E131A] p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h2 className="text-sm font-semibold text-white">{ch.name}</h2>
              <div className="mt-1 text-xs text-slate-400">
                {ch.format} · {ch.status}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenStudio}
              className="rounded-md border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Abrir no Estúdio
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StudioAnalyticsView({ data }: { data: StudioOverviewPayload }) {
  const modalityDistribution = [
    { sport: 'Futebol', events: 42 },
    { sport: 'Basquete', events: 34 },
    { sport: 'Tênis', events: 27 },
    { sport: 'Vôlei', events: 22 },
    { sport: 'Automobilismo', events: 14 },
  ];

  return (
    <div className="space-y-6">
      <SimulationNotice text="Indicadores analíticos gerados exclusivamente a partir de cenários simulados." />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5">
          <h2 className="text-sm font-semibold text-white">
            Eventos processados por modalidade (Simulação)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={modalityDistribution}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="sport" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0F15',
                    borderColor: '#1E293B',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Bar dataKey="events" name="Eventos" fill="#22D3EE" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5">
          <h2 className="text-sm font-semibold text-white">
            Evolução de comentários gerados (Simulação)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data.throughputSeries}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="window" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0F15',
                    borderColor: '#1E293B',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="commentariesGenerated"
                  name="Comentários"
                  stroke="#A3E635"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudioSettingsView() {
  const [selectedLocale, setSelectedLocale] = useState<LocaleCode>('pt-BR');
  const activeDict = I18N_DICTIONARIES[selectedLocale];

  return (
    <div className="space-y-6">
      <SimulationNotice text="Configurações estruturais da fundação do produto. Nenhuma credencial externa é solicitada ou armazenada no cliente." />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Identidade de marca centralizada</h2>
          <dl className="space-y-3 text-xs">
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <dt className="text-slate-400">Nome da plataforma</dt>
              <dd className="font-semibold text-white">{BRAND.name}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-800/80 pb-2">
              <dt className="text-slate-400">Categoria</dt>
              <dd className="text-slate-200">{BRAND.category}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Foco inicial</dt>
              <dd className="text-slate-200">{BRAND.marketFocus}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">
            Estrutura preparada para internacionalização
          </h2>
          <p className="text-xs text-slate-400">
            Interface padrão em Português Brasileiro com dicionários preparados para Inglês e
            Espanhol.
          </p>
          <div className="flex flex-wrap gap-2">
            {(['pt-BR', 'en', 'es'] as LocaleCode[]).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setSelectedLocale(loc)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                  selectedLocale === loc
                    ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                    : 'border-slate-800 bg-[#0A0E14] text-slate-300'
                }`}
              >
                {I18N_DICTIONARIES[loc].label}
              </button>
            ))}
          </div>
          <div className="rounded-md border border-slate-800 bg-[#0A0E14] p-3 text-xs text-slate-300">
            Prévia de aviso ({activeDict.locale}): {activeDict.demoMatchDisclaimer}
          </div>
        </div>
      </div>
    </div>
  );
}
