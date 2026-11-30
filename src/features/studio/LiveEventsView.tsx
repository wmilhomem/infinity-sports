import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Search } from 'lucide-react';
import type { DemoMatchSummary, SportSlug } from '../../types/sports';
import { SimulationNotice } from '../../components/common/SimulationNotice';
import { LiveIntegrationPanel } from './LiveIntegrationPanel';

interface LiveEventsViewProps {
  matches: DemoMatchSummary[];
  onOpenStudio: (matchId: string) => void;
}

const SPORT_FILTERS: Array<{ id: 'todas' | SportSlug; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'futebol', label: 'Futebol' },
  { id: 'basquete', label: 'Basquete' },
  { id: 'tenis', label: 'Tênis' },
  { id: 'automobilismo', label: 'Automobilismo' },
  { id: 'volei', label: 'Vôlei' },
];

export function LiveEventsView({ matches, onOpenStudio }: LiveEventsViewProps) {
  const [selectedSport, setSelectedSport] = useState<'todas' | SportSlug>('todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState<string>(matches[0]?.id ?? '');

  const filteredMatches = useMemo(() => {
    return matches.filter((match) => {
      const sportMatch = selectedSport === 'todas' || match.sport === selectedSport;
      const q = searchQuery.trim().toLowerCase();
      const textMatch =
        !q ||
        match.homeTeam.toLowerCase().includes(q) ||
        match.awayTeam.toLowerCase().includes(q) ||
        match.competition.toLowerCase().includes(q) ||
        match.sportLabel.toLowerCase().includes(q);
      return sportMatch && textMatch;
    });
  }, [matches, selectedSport, searchQuery]);

  const activeMatch =
    filteredMatches.find((m) => m.id === selectedMatchId) ?? filteredMatches[0] ?? null;

  return (
    <div className="space-y-6">
      <SimulationNotice text="Lista de partidas demonstrativas simuladas. Não representa transmissão oficial ao vivo." />

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0E131A] p-1">
          {SPORT_FILTERS.map((filter) => {
            const active = selectedSport === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setSelectedSport(filter.id)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar equipe ou competição..."
            aria-label="Filtrar eventos por equipe ou competição"
            className="min-h-[40px] w-full rounded-md border border-slate-800 bg-[#0E131A] pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {filteredMatches.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-8 text-center">
          <p className="text-sm text-slate-300">
            Nenhum evento demonstrativo encontrado para o filtro selecionado.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSport('todas');
              setSearchQuery('');
            }}
            className="mt-4 rounded-md bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Match List */}
          <div className="space-y-3 lg:col-span-5">
            {filteredMatches.map((match) => {
              const isSelected = activeMatch?.id === match.id;
              return (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => setSelectedMatchId(match.id)}
                  className={`w-full rounded-lg border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-cyan-400/60 bg-[#121923]'
                      : 'border-slate-800 bg-[#0E131A] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {match.sportLabel} · {match.competition}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] tabular-nums text-cyan-300">
                      {match.clock}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="space-y-1 text-sm font-semibold text-white">
                      <div>{match.homeTeam}</div>
                      <div>{match.awayTeam}</div>
                    </div>
                    <div className="space-y-1 text-right font-[family-name:var(--font-mono)] text-base font-bold tabular-nums text-white">
                      <div>{match.homeScore}</div>
                      <div>{match.awayScore}</div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
                    <span>{match.state}</span>
                    <span>{match.eventsCount} eventos</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Match Details Inspector */}
          {activeMatch ? (
            <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-7 space-y-6">
              <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    {activeMatch.sportLabel} · {activeMatch.competition} · {activeMatch.period}
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-white">
                    {activeMatch.homeTeam}{' '}
                    <span className="font-[family-name:var(--font-mono)] tabular-nums text-cyan-300">
                      {activeMatch.homeScore} – {activeMatch.awayScore}
                    </span>{' '}
                    {activeMatch.awayTeam}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenStudio(activeMatch.id)}
                  className="rounded-md bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 hover:bg-cyan-300"
                >
                  Abrir no Estúdio
                </button>
              </div>

              {/* Statistical Table */}
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-300">
                  Estatísticas comparativas (Simulação)
                </h3>
                <div className="mt-3 overflow-hidden rounded-md border border-slate-800">
                  <table className="w-full text-xs">
                    <thead className="bg-[#0A0E14] text-slate-400">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">{activeMatch.homeTeam}</th>
                        <th className="px-3 py-2 text-center font-medium">Indicador</th>
                        <th className="px-3 py-2 text-right font-medium">{activeMatch.awayTeam}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {activeMatch.metrics.map((metric) => (
                        <tr key={metric.label} className="bg-[#0E131A]">
                          <td className="px-3 py-2.5 font-[family-name:var(--font-mono)] tabular-nums text-cyan-300">
                            {metric.homeValue}
                          </td>
                          <td className="px-3 py-2.5 text-center text-slate-300">{metric.label}</td>
                          <td className="px-3 py-2.5 text-right font-[family-name:var(--font-mono)] tabular-nums text-slate-200">
                            {metric.awayValue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Momentum Chart */}
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-300">
                  Índice de momentum por período (Simulação)
                </h3>
                <div className="mt-3 h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={activeMatch.momentumSeries}
                      margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="minute" stroke="#64748B" fontSize={11} />
                      <YAxis stroke="#64748B" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B0F15',
                          borderColor: '#1E293B',
                          fontSize: '12px',
                          color: '#F1F5F9',
                        }}
                      />
                      <Bar dataKey="homeMomentum" name={activeMatch.homeTeam} fill="#22D3EE" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="awayMomentum" name={activeMatch.awayTeam} fill="#64748B" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Chronology */}
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-300">
                  Cronologia de eventos
                </h3>
                <ul className="mt-3 divide-y divide-slate-800/80">
                  {activeMatch.timeline.map((item) => (
                    <li key={item.id} className="flex items-start gap-3 py-2.5 text-xs">
                      <span className="font-[family-name:var(--font-mono)] tabular-nums text-slate-400 shrink-0">
                        {item.minute}
                      </span>
                      <div>
                        <span className="font-semibold text-white">{item.title}</span>
                        <p className="mt-0.5 text-slate-400">{item.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <LiveIntegrationPanel />
    </div>
  );
}
