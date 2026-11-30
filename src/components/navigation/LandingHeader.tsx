import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DEFAULT_LOCALE, I18N_DICTIONARIES } from '../../config/i18n';
import { BrandMark } from '../common/BrandMark';

export function LandingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const copy = I18N_DICTIONARIES[DEFAULT_LOCALE].nav;

  const navItems = [
    { href: '#plataforma', label: copy.platform },
    { href: '#inteligencia', label: copy.intelligence },
    { href: '#modalidades', label: copy.modalities },
    { href: '#tecnologia', label: copy.technology },
    { href: '#empresas', label: copy.enterprise },
  ];

  const handleAnchorClick = (href: string) => {
    setMobileOpen(false);
    const id = href.replace('#', '');
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090B0E]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 rounded-sm"
        >
          <BrandMark />
        </a>

        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                handleAnchorClick(item.href);
              }}
              className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-5 shrink-0">
          <Link
            to="/studio"
            className="text-sm font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400"
          >
            {copy.enterStudio}
          </Link>
          <a
            href="#contato"
            onClick={(e) => {
              e.preventDefault();
              handleAnchorClick('#contato');
            }}
            className="rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            {copy.requestDemo}
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-800 text-slate-200 lg:hidden hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-slate-800 bg-[#0D1117] px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Menu móvel">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleAnchorClick(item.href);
                }}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-slate-200 hover:bg-slate-800/60"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-slate-800 pt-3">
              <Link
                to="/studio"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-md border border-slate-700 px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
              >
                {copy.enterStudio} no Studio
              </Link>
              <a
                href="#contato"
                onClick={(e) => {
                  e.preventDefault();
                  handleAnchorClick('#contato');
                }}
                className="flex min-h-[44px] items-center justify-center rounded-md bg-cyan-400 px-4 text-sm font-semibold text-slate-950 hover:bg-cyan-300"
              >
                {copy.requestDemo}
              </a>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
