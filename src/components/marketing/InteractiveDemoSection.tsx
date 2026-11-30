import { useState } from 'react';
import { BarChart3, Compass, Mic, Plus, RotateCcw } from 'lucide-react';
import type { SimulationScenarioKind } from '../../domain/simulation/matchSimulator';
import { useMatchSimulation } from '../../hooks/useMatchSimulation';
import { DEFAULT_LOCALE, I18N_DICTIONARIES } from '../../config/i18n';
import { SimulationNotice } from '../common/SimulationNotice';

const SCENARIO_OPTIONS: Array<{ id: SimulationScenarioKind; label: string }> = [
  { id: 'auto', label: 'Sequência automática' },
  { id: 'goal', label: 'Gol' },
  { id: 'attack', label: 'Ataque perigoso' },
  { id: 'tactic', label: 'Ajuste tático' },
  { id: 'recovery', label: 'Recuperação' },
];

export function InteractiveDemoSection() {
  const { simulation, triggerEvent, resetSimulation } = useMatchSimulation();
  const [scenario, setScenario] = useState<SimulationScenarioKind>('auto');
  const disclaimer = I18N_DICTIONARIES[DEFAULT_LOCALE].demoMatchDisclaimer;

  const getSpeakerStyle = (speaker: 'NARRADOR' | 'COMENTARISTA_TATICO' | 'ANALISTA_ESTATISTICO') => {
    if (speaker === 'NARRADOR') {
      return {
        border: 'border-cyan-500/40',
        label: 'text-cyan-300',
        icon: Mic,
      };
    }
    if (speaker === 'COMENTARISTA_TATICO') {
      return {
        border: 'border-lime-500/40',
        label: 'text-lime-300',
        icon: Compass,
      };
    }
    return {
      border: 'border-slate-600',
      label: 'text-slate-200',
      icon: BarChart3,
    };
  };

  return (
    <section
      id="demonstracao"
      className="border-b border-slate-800/80 bg-[#090B0E] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-lime-400">
              Experiência interativa
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Veja como a inteligência transforma uma partida.
            </h2>
          </div>

          <SimulationNotice text={disclaimer} />
        </div>

        <div className="mt-10 rounded-lg border border-slate-800 bg-[#0E131A] p-4 sm:p-6">
          {/* Scoreboard + Controls */}
          <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-sm bg-cyan-400" aria-hidden="true" />
                <span className="text-sm font-semibold text-white sm:text-base">
                  Equipe Azul
                </span>
              </div>

              <div className="flex items-center gap-3 rounded-md border border-slate-800 bg-[#090C11] px-4 py-2 font-[family-name:var(--font-mono)] tabular-nums">
                <span className="text-xl font-bold text-cyan-300">
                  {simulation.stats.blueScore}
                </span>
                <span className="text-slate-600">:</span>
                <span className="text-xl font-bold text-rose-400">
                  {simulation.stats.redScore}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-white sm:text-base">
                  Equipe Vermelha
                </span>
                <span className="h-3 w-3 rounded-sm bg-rose-400" aria-hidden="true" />
              </div>

              <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-slate-400">
                2º Tempo · {simulation.clockDisplay}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="sim-scenario" className="sr-only">
                Tipo de acontecimento
              </label>
              <select
                id="sim-scenario"
                value={scenario}
                onChange={(e) => setScenario(e.target.value as SimulationScenarioKind)}
                className="min-h-[40px] rounded-md border border-slate-700 bg-[#090C11] px-3 text-xs font-medium text-slate-200 focus:border-cyan-400 focus:outline-none"
              >
                {SCENARIO_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => triggerEvent(scenario)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Simular novo acontecimento
              </button>

              <button
                type="button"
                onClick={resetSimulation}
                aria-label="Reiniciar simulação"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reiniciar
              </button>
            </div>
          </div>

          {/* Main Grid: Virtual Pitch + Stats + Timeline & Commentary */}
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Left Column: Virtual Pitch + Tabular Stats */}
            <div className="space-y-6 lg:col-span-5">
              <div>
                <div className="mb-2.5 flex items-center justify-between text-xs text-slate-400">
                  <span>Campo virtual · Posse atual: {simulation.lastPossessionTeam}</span>
                  <span className="font-[family-name:var(--font-mono)] tabular-nums">
                    X:{simulation.ballPosition.x} Y:{simulation.ballPosition.y}
                  </span>
                </div>
                <svg
                  viewBox="0 0 400 250"
                  aria-label="Campo virtual ilustrativo com posição do último acontecimento"
                  className="w-full rounded-md border border-slate-800 bg-[#0A1118]"
                >
                  {/* Pitch markings */}
                  <rect x="14" y="14" width="372" height="222" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                  <line x1="200" y1="14" x2="200" y2="236" stroke="#1E293B" strokeWidth="1.5" />
                  <circle cx="200" cy="125" r="34" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                  <circle cx="200" cy="125" r="2.5" fill="#334155" />
                  {/* Penalty areas */}
                  <rect x="14" y="65" width="54" height="120" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                  <rect x="332" y="65" width="54" height="120" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                  <rect x="14" y="95" width="20" height="60" fill="none" stroke="#1E293B" strokeWidth="1.2" />
                  <rect x="366" y="95" width="20" height="60" fill="none" stroke="#1E293B" strokeWidth="1.2" />

                  {/* Tactical zone highlight */}
                  <circle
                    cx={(simulation.ballPosition.x / 100) * 372 + 14}
                    cy={(simulation.ballPosition.y / 100) * 222 + 14}
                    r="26"
                    fill={simulation.lastPossessionTeam === 'Equipe Azul' ? '#22D3EE' : '#FB7185'}
                    fillOpacity="0.14"
                  />
                  {/* Ball / Event marker */}
                  <circle
                    cx={(simulation.ballPosition.x / 100) * 372 + 14}
                    cy={(simulation.ballPosition.y / 100) * 222 + 14}
                    r="6"
                    fill={simulation.lastPossessionTeam === 'Equipe Azul' ? '#22D3EE' : '#FB7185'}
                  />
                </svg>
              </div>

              {/* Statistical Indicators */}
              <div className="rounded-md border border-slate-800 bg-[#0A0E13] p-4">
                <h3 className="text-xs font-semibold tracking-wide text-slate-300">
                  Indicadores estatísticos (Simulação)
                </h3>
                <div className="mt-4 space-y-3 text-xs">
                  {[
                    {
                      label: 'Posse de bola',
                      blue: `${simulation.stats.bluePossession}%`,
                      red: `${simulation.stats.redPossession}%`,
                      bluePct: simulation.stats.bluePossession,
                    },
                    {
                      label: 'Finalizações',
                      blue: String(simulation.stats.blueShots),
                      red: String(simulation.stats.redShots),
                      bluePct:
                        (simulation.stats.blueShots /
                          Math.max(1, simulation.stats.blueShots + simulation.stats.redShots)) *
                        100,
                    },
                    {
                      label: 'Índice de pressão',
                      blue: String(simulation.stats.bluePressureIndex),
                      red: String(simulation.stats.redPressureIndex),
                      bluePct:
                        (simulation.stats.bluePressureIndex /
                          Math.max(
                            1,
                            simulation.stats.bluePressureIndex + simulation.stats.redPressureIndex,
                          )) *
                        100,
                    },
                    {
                      label: 'Passes completos',
                      blue: String(simulation.stats.bluePassesCompleted),
                      red: String(simulation.stats.redPassesCompleted),
                      bluePct:
                        (simulation.stats.bluePassesCompleted /
                          Math.max(
                            1,
                            simulation.stats.bluePassesCompleted +
                              simulation.stats.redPassesCompleted,
                          )) *
                        100,
                    },
                    {
                      label: 'Gols esperados (xG)',
                      blue: simulation.stats.expectedGoalsBlue.toFixed(2),
                      red: simulation.stats.expectedGoalsRed.toFixed(2),
                      bluePct:
                        (simulation.stats.expectedGoalsBlue /
                          Math.max(
                            0.1,
                            simulation.stats.expectedGoalsBlue + simulation.stats.expectedGoalsRed,
                          )) *
                        100,
                    },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <div className="flex items-center justify-between font-[family-name:var(--font-mono)] tabular-nums">
                        <span className="text-cyan-300">{stat.blue}</span>
                        <span className="font-[family-name:var(--font-sans)] text-slate-400">
                          {stat.label}
                        </span>
                        <span className="text-rose-300">{stat.red}</span>
                      </div>
                      <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="bg-cyan-400 transition-all duration-200"
                          style={{ width: `${stat.bluePct}%` }}
                        />
                        <div
                          className="bg-rose-400 transition-all duration-200"
                          style={{ width: `${100 - stat.bluePct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Narration + Commentary Agents + Event Timeline */}
            <div className="space-y-6 lg:col-span-7">
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-300">
                  Painel de narração e comentários por IA
                </h3>
                <div className="mt-3 space-y-3">
                  {simulation.commentaries.map((item) => {
                    const style = getSpeakerStyle(item.speaker);
                    const Icon = style.icon;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-md border bg-[#0A0E13] p-4 ${style.border}`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <Icon className={`h-3.5 w-3.5 ${style.label}`} aria-hidden="true" />
                            <span className={`font-semibold ${style.label}`}>
                              {item.speakerLabel}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <span className="font-[family-name:var(--font-mono)] text-slate-400">
                              {item.agentCode}
                            </span>
                          </div>
                          <span className="font-[family-name:var(--font-mono)] tabular-nums text-slate-500">
                            {item.minute}
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-slate-200">
                          {item.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Timeline */}
              <div className="rounded-md border border-slate-800 bg-[#0A0E13] p-4">
                <h3 className="text-xs font-semibold tracking-wide text-slate-300">
                  Linha do tempo de eventos
                </h3>
                <ul className="mt-3 divide-y divide-slate-800/80">
                  {simulation.timeline.map((ev) => (
                    <li key={ev.id} className="flex items-start gap-3 py-2.5 text-xs">
                      <span className="font-[family-name:var(--font-mono)] tabular-nums text-slate-400 shrink-0 pt-0.5">
                        {ev.minute}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold ${
                              ev.team === 'Equipe Azul' ? 'text-cyan-300' : 'text-rose-300'
                            }`}
                          >
                            {ev.team}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="font-medium text-slate-100">{ev.title}</span>
                        </div>
                        <p className="mt-0.5 text-slate-400">{ev.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
