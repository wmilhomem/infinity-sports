import { ArrowRight } from 'lucide-react';
import { ENTERPRISE_AUDIENCES, ENTERPRISE_OFFERINGS } from '../../services/mock/landingData';

export function EnterpriseSection() {
  const scrollToContact = () => {
    const el = document.getElementById('contato');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section
      id="empresas"
      className="border-b border-slate-800/80 bg-[#0B0E13] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-cyan-400">
              Soluções B2B e licenciamento
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              A inteligência esportiva também é uma infraestrutura.
            </h2>
          </div>
          <div className="lg:col-span-5 lg:text-right">
            <button
              type="button"
              onClick={scrollToContact}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-lime-400 px-5 py-2.5 text-sm font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-lime-400"
            >
              Solicitar apresentação empresarial
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-slate-800/80 py-4 text-xs font-medium text-slate-300 sm:text-sm">
          {ENTERPRISE_OFFERINGS.map((offering, index) => (
            <span key={offering} className="inline-flex items-center gap-4">
              {index > 0 ? (
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
              ) : null}
              <span>{offering}</span>
            </span>
          ))}
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ENTERPRISE_AUDIENCES.map((audience, idx) => (
            <article
              key={audience.title}
              className="rounded-lg border border-slate-800/90 bg-[#10151C] p-6"
            >
              <span className="font-[family-name:var(--font-mono)] text-xs text-slate-500">
                0{idx + 1}
              </span>
              <h3 className="mt-3 text-base font-semibold text-white">{audience.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {audience.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
