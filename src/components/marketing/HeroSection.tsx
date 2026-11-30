import { ArrowRight, Play, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GENERATED_ASSETS } from '../../config/assets';
import { HERO_ATTRIBUTES } from '../../services/mock/landingData';
import { ResilientImage } from '../common/ResilientImage';

export function HeroSection() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section
      id="topo"
      className="relative overflow-hidden border-b border-slate-800/80 bg-[#090B0E]"
    >
      <div className="absolute inset-0">
        <ResilientImage
          src={GENERATED_ASSETS.heroBroadcastHub}
          alt="Centro contemporâneo de inteligência esportiva e análise de dados em tempo real"
          className="h-full w-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#090B0E]/85 via-[#090B0E]/75 to-[#090B0E]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#090B0E] via-[#090B0E]/85 to-transparent"
        />
      </div>

      <div className="relative mx-auto max-w-[1280px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-cyan-400">
              Plataforma de Inteligência Esportiva e Broadcasting com IA
            </p>

            <h1 className="mt-4 max-w-2xl text-[clamp(2rem,3.8vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-white">
              OS ESPORTES ACONTECEM. A INTELIGÊNCIA INTERPRETA.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Uma nova geração de broadcasting esportivo. Dados em tempo real transformados em
              narração, comentários e análises por Inteligência Artificial.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => scrollTo('plataforma')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                Conhecer a plataforma
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => scrollTo('demonstracao')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-slate-700 bg-[#11161D]/90 px-5 py-2.5 text-sm font-medium text-slate-100 whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-slate-500 hover:bg-[#161D26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Play className="h-3.5 w-3.5 text-lime-400" aria-hidden="true" />
                Explorar demonstração
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-800/80 pt-6 text-xs font-medium text-slate-300 sm:text-sm">
              {HERO_ATTRIBUTES.map((attr, index) => (
                <span key={attr} className="inline-flex items-center gap-3">
                  {index > 0 ? (
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                  ) : null}
                  <span>{attr}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="rounded-lg border border-slate-800 bg-[#0E131A]/95 p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800/90 pb-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <Radio className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  <span>Interpretação em cadeia · Demonstração</span>
                </div>
                <Link
                  to="/studio"
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  Abrir Studio →
                </Link>
              </div>

              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-3 text-xs">
                  <span className="text-slate-400">Evento capturado (simulação)</span>
                  <span className="font-[family-name:var(--font-mono)] tabular-nums text-lime-400">
                    64:18 · Recuperação setor 3
                  </span>
                </div>

                <div className="grid grid-cols-12 items-center gap-3 py-1">
                  <div className="col-span-5 text-xs text-slate-400">Campo vetorial</div>
                  <div className="col-span-7">
                    <svg
                      viewBox="0 0 220 74"
                      aria-label="Representação vetorial ilustrativa de lance interpretado por IA"
                      className="w-full rounded border border-slate-800 bg-[#090D12]"
                    >
                      <rect x="6" y="6" width="208" height="62" fill="none" stroke="#1E293B" strokeWidth="1" />
                      <line x1="110" y1="6" x2="110" y2="68" stroke="#1E293B" strokeWidth="1" />
                      <circle cx="110" cy="37" r="14" fill="none" stroke="#1E293B" strokeWidth="1" />
                      <path
                        d="M 54 46 Q 108 24 166 30"
                        fill="none"
                        stroke="#22D3EE"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                      />
                      <circle cx="54" cy="46" r="3.5" fill="#94A3B8" />
                      <circle cx="166" cy="30" r="4.5" fill="#A3E635" />
                    </svg>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-slate-800/80 pt-3.5 text-xs">
                  <div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="font-semibold text-cyan-300">PLAY · Narrador</span>
                      <span className="font-[family-name:var(--font-mono)] tabular-nums">01</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-200">
                      Pressão coordenada recupera a posse no campo ofensivo e abre espaço diagonal.
                    </p>
                  </div>

                  <div className="border-t border-slate-800/60 pt-2.5">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="font-semibold text-lime-300">TACTIC · Analista</span>
                      <span className="font-[family-name:var(--font-mono)] tabular-nums">02</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-300">
                      Compactação entre linhas reduziu opções centrais e forçou passe lateral.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
