import { Link } from 'react-router-dom';
import { MODALITIES_SHOWCASE } from '../../services/mock/landingData';
import { ResilientImage } from '../common/ResilientImage';

export function ModalitiesSection() {
  return (
    <section id="modalidades" className="border-b border-slate-800/80 bg-[#0B0E13] py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-cyan-400">
              Cobertura multiesportiva
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Uma inteligência para cada modalidade.
            </h2>
          </div>
          <Link
            to="/studio"
            className="text-sm font-medium text-cyan-400 whitespace-nowrap shrink-0 hover:text-cyan-300 transition-colors"
          >
            Ver cobertura no Studio →
          </Link>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {MODALITIES_SHOWCASE.map((item) => (
            <article
              key={item.slug}
              className="group overflow-hidden rounded-lg border border-slate-800/90 bg-[#10151C] flex flex-col"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#090C10]">
                {item.image ? (
                  <ResilientImage
                    src={item.image}
                    alt={`Ambiente esportivo representando a modalidade ${item.name}`}
                    title={item.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#0B1017] p-6">
                    <svg
                      viewBox="0 0 280 180"
                      aria-label="Módulos adaptáveis para múltiplas modalidades esportivas"
                      className="h-full w-full"
                    >
                      <rect
                        x="16"
                        y="16"
                        width="248"
                        height="148"
                        rx="6"
                        fill="none"
                        stroke="#1E293B"
                        strokeWidth="1.2"
                      />
                      <circle cx="90" cy="90" r="36" fill="none" stroke="#22D3EE" strokeWidth="1.2" strokeOpacity="0.65" />
                      <rect x="148" y="54" width="84" height="72" fill="none" stroke="#A3E635" strokeWidth="1.2" strokeOpacity="0.6" />
                      <line x1="16" y1="90" x2="264" y2="90" stroke="#1E293B" strokeDasharray="4 4" />
                      <circle cx="90" cy="90" r="4" fill="#22D3EE" />
                      <circle cx="190" cy="90" r="4" fill="#A3E635" />
                    </svg>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10151C] via-[#10151C]/20 to-transparent"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <h3 className="text-lg font-semibold text-white">{item.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {item.summary}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-800/80 pt-4 text-xs leading-relaxed text-slate-300">
                  <span className="text-slate-500">Indicadores: </span>
                  {item.metrics.join(' · ')}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
