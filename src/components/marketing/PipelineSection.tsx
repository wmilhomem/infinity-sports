import { useState } from 'react';
import {
  Activity,
  BrainCircuit,
  Cpu,
  Database,
  Mic,
  Radio,
} from 'lucide-react';
import { PIPELINE_STAGES } from '../../services/mock/landingData';

const STAGE_ICONS = [Database, Cpu, BrainCircuit, Mic, Radio, Activity];

export function PipelineSection() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const activeStage = PIPELINE_STAGES[selectedIndex];

  return (
    <section id="como-funciona" className="border-b border-slate-800/80 bg-[#090B0E] py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-lime-400">
            Fluxo operacional
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Da informação à transmissão inteligente.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
            Selecione qualquer etapa do pipeline para inspecionar como dados brutos são
            convertidos em conteúdo audiovisual automatizado.
          </p>
        </div>

        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {PIPELINE_STAGES.map((stage, idx) => {
            const Icon = STAGE_ICONS[idx] ?? Database;
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={stage.code}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`group flex flex-col justify-between rounded-lg border p-5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  isSelected
                    ? 'border-cyan-400/60 bg-[#121A24]'
                    : 'border-slate-800 bg-[#0E1218] hover:border-slate-700 hover:bg-[#11161E]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-[family-name:var(--font-mono)] text-xs font-medium tabular-nums text-slate-400">
                      {stage.index}
                    </span>
                    <Icon
                      className={`h-4 w-4 transition-colors duration-150 ${
                        isSelected
                          ? 'text-cyan-400'
                          : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-white">
                    {stage.code}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {stage.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 rounded-lg border border-slate-800 bg-[#0F141B] p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-cyan-400">
                Etapa {activeStage.index}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <h3 className="text-base font-semibold text-white">
                {activeStage.title}
              </h3>
            </div>
            <span className="text-xs text-slate-400">{activeStage.code}</span>
          </div>
          <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-slate-300">
            {activeStage.detail}
          </p>
        </div>
      </div>
    </section>
  );
}
