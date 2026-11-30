import { useState, type FormEvent } from 'react';
import { CheckCircle2, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { submitDemoRequest } from '../../services/api/studioClient';
import type { DemoRequestPayload } from '../../types/sports';

const SEGMENTS: DemoRequestPayload['segment'][] = [
  'Federação esportiva',
  'Organizador de competições',
  'Clube',
  'Portal esportivo',
  'Emissora',
  'Plataforma digital',
];

export function FinalCtaAndContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [segment, setSegment] = useState<DemoRequestPayload['segment']>('Federação esportiva');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    message: string;
    requestId: string;
  } | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await submitDemoRequest({
        name,
        email,
        organization,
        segment,
        message,
      });
      setSubmittedInfo({
        message: response.message,
        requestId: response.requestId,
      });
      setName('');
      setEmail('');
      setOrganization('');
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Verifique os campos preenchidos e tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contato" className="bg-[#090B0E] py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-cyan-400">
              Próximo passo
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              O futuro do broadcasting esportivo começa com inteligência.
            </h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300">
              Conheça uma nova maneira de interpretar, produzir e distribuir experiências
              esportivas.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#formulario-demonstracao"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('demo-name')?.focus();
                }}
                className="inline-flex min-h-[44px] items-center rounded-md bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-cyan-300"
              >
                Solicitar demonstração
              </a>
              <Link
                to="/studio"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 whitespace-nowrap shrink-0 hover:bg-slate-800/70"
              >
                Explorar ambiente /studio
                <ArrowUpRight className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div
              id="formulario-demonstracao"
              className="rounded-lg border border-slate-800 bg-[#0E131A] p-6 sm:p-8"
            >
              <h3 className="text-lg font-semibold text-white">
                Solicitar demonstração institucional
              </h3>
              <p className="mt-1.5 text-xs text-slate-400">
                Preencha os dados da sua organização para agendar uma apresentação técnica e
                comercial.
              </p>

              {submittedInfo ? (
                <div className="mt-6 rounded-md border border-lime-500/40 bg-lime-950/20 p-5 text-sm text-slate-200">
                  <div className="flex items-center gap-2 font-semibold text-lime-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Solicitação registrada</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {submittedInfo.message}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedInfo(null)}
                    className="mt-4 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Enviar nova solicitação
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="demo-name" className="block text-xs font-medium text-slate-300">
                        Nome completo
                      </label>
                      <input
                        id="demo-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Seu nome"
                        className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#090C10] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="demo-email" className="block text-xs font-medium text-slate-300">
                        E-mail corporativo
                      </label>
                      <input
                        id="demo-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nome@organizacao.com.br"
                        className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#090C10] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="demo-organization"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Organização
                      </label>
                      <input
                        id="demo-organization"
                        type="text"
                        required
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="Federação, clube ou empresa"
                        className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#090C10] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="demo-segment"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Segmento
                      </label>
                      <select
                        id="demo-segment"
                        value={segment}
                        onChange={(e) =>
                          setSegment(e.target.value as DemoRequestPayload['segment'])
                        }
                        className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#090C10] px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                      >
                        {SEGMENTS.map((seg) => (
                          <option key={seg} value={seg}>
                            {seg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="demo-message"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Contexto da operação
                    </label>
                    <textarea
                      id="demo-message"
                      rows={3}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Conte quais modalidades, formatos de transmissão ou integrações de API deseja avaliar."
                      className="mt-1.5 w-full rounded-md border border-slate-700 bg-[#090C10] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  {error ? (
                    <p role="alert" className="text-xs font-medium text-rose-400">
                      {error}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-300 disabled:opacity-60"
                  >
                    {submitting ? 'Enviando solicitação...' : 'Solicitar demonstração'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
