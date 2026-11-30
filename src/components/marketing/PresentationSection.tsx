import { BRAND } from '../../config/brand';
import { PRESENTATION_PILLARS } from '../../services/mock/landingData';

export function PresentationSection() {
  return (
    <section id="plataforma" className="border-b border-slate-800/80 bg-[#0B0E13] py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-cyan-400">
              Visão da plataforma
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Mais do que transmitir. Entender o jogo.
            </h2>
          </div>
          <div className="lg:col-span-6">
            <p className="text-base leading-relaxed text-slate-300">
              A {BRAND.name} transforma informações esportivas em inteligência contextualizada.
              Nossa tecnologia interpreta acontecimentos, identifica padrões, analisa desempenhos e
              converte dados em experiências de transmissão mais ricas e informativas.
            </p>
          </div>
        </div>

        <div className="mt-14 grid gap-px overflow-hidden rounded-lg border border-slate-800/90 bg-slate-800/80 md:grid-cols-3">
          {PRESENTATION_PILLARS.map((pillar, index) => (
            <article key={pillar.code} className="bg-[#10151C] p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                  <span className="font-[family-name:var(--font-mono)] text-cyan-400">
                    0{index + 1} · {pillar.code.toUpperCase()}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-white">
                  {pillar.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-400">
                  {pillar.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
