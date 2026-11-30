import { useState } from 'react';
import { Layers } from 'lucide-react';
import { ARCHITECTURE_LAYERS } from '../../services/mock/landingData';

export function ArchitectureSection() {
  const [activeId, setActiveId] = useState(ARCHITECTURE_LAYERS[0].id);
  const activeLayer =
    ARCHITECTURE_LAYERS.find((layer) => layer.id === activeId) ?? ARCHITECTURE_LAYERS[0];

  return (
    <section
      id="tecnologia"
      className="border-b border-slate-800/80 bg-[#090B0E] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-wide text-lime-400">
              Arquitetura tecnológica
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Inteligência construída para escalar.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              O núcleo tecnológico foi desenhado de maneira modular para atender múltiplas
              modalidades esportivas e canais de distribuição sem acoplamento entre ingestão de
              dados, cognição por IA e composição de transmissão.
            </p>

            <div className="mt-8 rounded-lg border border-slate-800 bg-[#0F141B] p-6">
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>{activeLayer.layerLabel}</span>
              </div>
              <h3 className="mt-3 text-lg font-semibold text-white">{activeLayer.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {activeLayer.description}
              </p>
              <div className="mt-4 border-t border-slate-800 pt-3 font-[family-name:var(--font-mono)] text-xs text-slate-400">
                {activeLayer.contractSummary}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="divide-y divide-slate-800/80 overflow-hidden rounded-lg border border-slate-800 bg-[#0E131A]">
              {ARCHITECTURE_LAYERS.map((layer, index) => {
                const isSelected = layer.id === activeLayer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveId(layer.id)}
                    className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                      isSelected ? 'bg-[#141C26]' : 'hover:bg-[#111720]'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-slate-500">
                        0{index + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {layer.name}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {layer.layerLabel}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-medium shrink-0 ${
                        isSelected ? 'text-cyan-400' : 'text-slate-500'
                      }`}
                    >
                      {isSelected ? 'Selecionado' : 'Inspecionar'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
