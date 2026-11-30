import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Cpu, PauseCircle } from 'lucide-react';
import type { AgentProfile, AgentStatus } from '../../types/sports';
import { SimulationNotice } from '../../components/common/SimulationNotice';

interface IntelligenceAgentsViewProps {
  agents: AgentProfile[];
  mode: 'intelligence' | 'agents';
}

const STATUS_FILTERS: Array<'Todos' | AgentStatus> = [
  'Todos',
  'Disponível',
  'Em processamento',
  'Aguardando dados',
  'Desativado',
];

export function IntelligenceAgentsView({ agents, mode }: IntelligenceAgentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'Todos' | AgentStatus>('Todos');
  const [selectedAgentId, setSelectedAgentId] = useState(agents[0]?.id ?? 'ORION');

  const filteredAgents = useMemo(() => {
    if (statusFilter === 'Todos') return agents;
    return agents.filter((a) => a.status === statusFilter);
  }, [agents, statusFilter]);

  const activeAgent =
    filteredAgents.find((a) => a.id === selectedAgentId) ?? filteredAgents[0] ?? null;

  const getStatusDisplay = (status: AgentStatus) => {
    switch (status) {
      case 'Disponível':
        return { icon: CheckCircle2, color: 'text-lime-400' };
      case 'Em processamento':
        return { icon: Cpu, color: 'text-cyan-400' };
      case 'Aguardando dados':
        return { icon: Clock, color: 'text-amber-300' };
      case 'Desativado':
        return { icon: PauseCircle, color: 'text-slate-500' };
    }
  };

  return (
    <div className="space-y-6">
      <SimulationNotice
        text={
          mode === 'intelligence'
            ? 'Arquitetura de Inteligência Multiagente (Demonstração). Estados ilustrativos sem execução externa.'
            : 'Catálogo operacional dos 9 agentes especializados (Demonstração).'
        }
      />

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0E131A] p-1 w-fit">
        {STATUS_FILTERS.map((status) => {
          const isActive = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              {status}
            </button>
          );
        })}
      </div>

      {filteredAgents.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-8 text-center">
          <p className="text-sm text-slate-300">
            Nenhum agente com o estado "{statusFilter}" na simulação atual.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('Todos')}
            className="mt-4 rounded-md bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
          >
            Exibir todos os agentes
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* 9 Agents Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {filteredAgents.map((agent) => {
              const statusMeta = getStatusDisplay(agent.status);
              const StatusIcon = statusMeta.icon;
              const isSelected = activeAgent?.id === agent.id;

              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => setSelectedAgentId(agent.id)}
                  className={`rounded-lg border p-5 text-left transition-colors ${
                    isSelected
                      ? 'border-cyan-400/60 bg-[#131B25]'
                      : 'border-slate-800 bg-[#0E131A] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[family-name:var(--font-mono)] text-sm font-bold text-white">
                      {agent.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusMeta.color}`}
                    >
                      <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{agent.status}</span>
                    </span>
                  </div>

                  <div className="mt-1 text-xs font-medium text-cyan-300">{agent.role}</div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                    {agent.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Agent Inspector */}
          {activeAgent ? (
            <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-4 h-fit space-y-4">
              <div className="border-b border-slate-800 pb-3">
                <div className="text-xs text-slate-400">Inspeção de agente (Simulação)</div>
                <h2 className="mt-1 font-[family-name:var(--font-mono)] text-xl font-bold text-white">
                  {activeAgent.name}
                </h2>
                <div className="text-xs font-medium text-cyan-400">{activeAgent.role}</div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-slate-500">Estado atual</div>
                  <div className="mt-0.5 font-medium text-slate-100">{activeAgent.status}</div>
                </div>
                <div>
                  <div className="text-slate-500">Especialidade</div>
                  <div className="mt-0.5 text-slate-200">{activeAgent.specialty}</div>
                </div>
                <div>
                  <div className="text-slate-500">Última ação demonstrativa</div>
                  <div className="mt-0.5 leading-relaxed text-slate-300">
                    {activeAgent.lastAction}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3 text-xs text-slate-400">
                Orquestrado por <span className="font-semibold text-white">ORION</span> ·
                Validação cruzada via <span className="font-semibold text-white">FACTCHECK</span>.
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
