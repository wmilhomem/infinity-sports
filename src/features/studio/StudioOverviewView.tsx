import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Clock } from 'lucide-react';
import type { StudioOverviewPayload } from '../../types/sports';
import { SimulationNotice } from '../../components/common/SimulationNotice';

interface StudioOverviewViewProps {
  data: StudioOverviewPayload;
  onNavigateTab: (tab: string) => void;
}

export function StudioOverviewView({ data, onNavigateTab }: StudioOverviewViewProps) {
  const kpis = [
    {
      label: 'Eventos em andamento',
      value: String(data.ongoingCount),
      note: 'Simulação ativa',
    },
    {
      label: 'Eventos programados',
      value: String(data.scheduledCount),
      note: 'Grade demonstrativa',
    },
    {
      label: 'Modalidades disponíveis',
      value: String(data.modalitiesCount),
      note: 'Esquemas configurados',
    },
    {
      label: 'Agentes operacionais',
      value: `${data.activeAgentsCount}/${data.totalAgentsCount}`,
      note: 'Orquestração simulada',
    },
  ];

  return (
    <div className="space-y-6">
      <SimulationNotice text={data.simulationNotice} />

      <div className="flex flex-col gap-3 rounded-lg border border-cyan-500/30 bg-[#0F1722] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Sports Intelligence Core · Partida Teste Histórica Ativa
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Inspecione o Event Engine, o estado canônico validado (Match State Engine), os
            comentários coordenados por ORION/PLAY/TACTIC/METRIC com validação FACTCHECK e síntese
            de voz TTS.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('core')}
          className="rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 hover:bg-cyan-300"
        >
          Abrir Intelligence Core
        </button>
      </div>

      {/* Top KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-lg border border-slate-800 bg-[#0E131A] p-5"
          >
            <div className="text-xs font-medium text-slate-400">{kpi.label}</div>
            <div className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums text-white">
              {kpi.value}
            </div>
            <div className="mt-1 text-xs text-slate-500">{kpi.note}</div>
          </div>
        ))}
      </div>

      {/* Main Grid: Throughput Chart + Agents Snapshot */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3.5">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Volume de eventos interpretados (Simulação)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Relação entre eventos recebidos e comentários gerados na última janela
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Ver Analytics →
            </button>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.throughputSeries}
                margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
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
                <Area
                  type="monotone"
                  dataKey="eventsProcessed"
                  name="Eventos processados"
                  stroke="#22D3EE"
                  fill="#22D3EE"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="commentariesGenerated"
                  name="Comentários gerados"
                  stroke="#A3E635"
                  fill="#A3E635"
                  fillOpacity={0.1}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3.5">
            <h2 className="text-sm font-semibold text-white">Estado dos agentes</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('agentes')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Gerenciar →
            </button>
          </div>

          <ul className="mt-3 divide-y divide-slate-800/80">
            {data.agents.slice(0, 6).map((agent) => (
              <li key={agent.id} className="flex items-center justify-between py-2.5 text-xs">
                <div className="min-w-0">
                  <span className="font-[family-name:var(--font-mono)] font-semibold text-white">
                    {agent.name}
                  </span>
                  <span className="mx-2 text-slate-600">·</span>
                  <span className="text-slate-400">{agent.role}</span>
                </div>
                <span
                  className={`shrink-0 font-medium ${
                    agent.status === 'Disponível'
                      ? 'text-lime-400'
                      : agent.status === 'Em processamento'
                        ? 'text-cyan-400'
                        : 'text-amber-400'
                  }`}
                >
                  {agent.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom Grid: Recent Activities + Module Status */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-6">
          <h2 className="border-b border-slate-800/80 pb-3 text-sm font-semibold text-white">
            Últimas atividades (Simulação)
          </h2>
          <ul className="mt-3 divide-y divide-slate-800/80">
            {data.recentActivities.map((act) => (
              <li key={act.id} className="py-3 text-xs">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-medium text-cyan-300">{act.module}</span>
                  <span className="font-[family-name:var(--font-mono)] tabular-nums">
                    {act.timestamp}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-slate-300">{act.summary}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-6">
          <h2 className="border-b border-slate-800/80 pb-3 text-sm font-semibold text-white">
            Status dos módulos da arquitetura
          </h2>
          <ul className="mt-3 divide-y divide-slate-800/80">
            {data.modules.map((mod) => {
              const isNominal = mod.status.startsWith('Nominal');
              return (
                <li key={mod.id} className="flex items-start justify-between gap-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-white">{mod.name}</div>
                    <p className="mt-0.5 text-slate-400">{mod.description}</p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 font-medium ${
                      isNominal ? 'text-lime-400' : 'text-amber-300'
                    }`}
                  >
                    {isNominal ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{mod.status}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
