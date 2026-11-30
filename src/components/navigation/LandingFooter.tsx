import { useState } from 'react';
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../config/brand';
import { BrandMark } from '../common/BrandMark';

type LegalModalKind = 'privacy' | 'terms' | null;

export function LandingFooter() {
  const [legalModal, setLegalModal] = useState<LegalModalKind>(null);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="border-t border-slate-800/80 bg-[#080A0D] py-14">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <BrandMark />
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              {BRAND.category}. {BRAND.valueProposition}
            </p>
            <p className="text-xs text-slate-500">{BRAND.marketFocus}</p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-300">
              Navegação
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('plataforma')}
                  className="hover:text-white transition-colors"
                >
                  Plataforma
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('como-funciona')}
                  className="hover:text-white transition-colors"
                >
                  Como funciona
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('modalidades')}
                  className="hover:text-white transition-colors"
                >
                  Modalidades
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('tecnologia')}
                  className="hover:text-white transition-colors"
                >
                  Tecnologia
                </button>
              </li>
              <li>
                <Link to="/studio" className="hover:text-cyan-300 transition-colors">
                  Ambiente Studio
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-300">
              Institucional e Contato
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('contato')}
                  className="hover:text-white transition-colors"
                >
                  Solicitar demonstração empresarial
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-white transition-colors"
                >
                  Política de privacidade
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-white transition-colors"
                >
                  Termos de uso
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-800/70 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {BRAND.copyrightYear} {BRAND.copyrightOwner}. Todos os direitos reservados.
          </p>
          <p>
            Ambiente demonstrativo · Sem uso de marcas comerciais ou transmissões de terceiros.
          </p>
        </div>
      </div>

      {legalModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-800 bg-[#10141A] p-6 text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 id="legal-modal-title" className="text-lg font-semibold text-white">
                {legalModal === 'privacy' ? 'Política de privacidade' : 'Termos de uso'}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Fechar janela"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    A {BRAND.name} coleta exclusivamente as informações fornecidas de maneira
                    voluntária no formulário de solicitação de demonstração empresarial (nome,
                    e-mail corporativo, organização, segmento e mensagem).
                  </p>
                  <p>
                    Nesta primeira versão demonstrativa, nenhuma conta pessoal é criada e
                    nenhum dado é compartilhado com serviços externos de terceiros.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Este ambiente apresenta a proposta arquitetural, a interface institucional e
                    o protótipo navegável da plataforma {BRAND.name}.
                  </p>
                  <p>
                    Todas as partidas, placares, estatísticas e falas de agentes exibidas nesta
                    versão são simulações ilustrativas e não constituem transmissões oficiais ao
                    vivo nem dados de provedores externos licenciados.
                  </p>
                </>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-md bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </footer>
  );
}
