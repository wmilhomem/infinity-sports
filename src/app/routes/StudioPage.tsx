import { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bot,
  BrainCircuit,
  Clapperboard,
  Cpu,
  LayoutDashboard,
  Menu,
  Radio,
  Settings,
  Trophy,
  Tv,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../../components/common/BrandMark';
import { useStudioData } from '../../hooks/useStudioData';
import { BroadcastStudioView } from '../../features/studio/BroadcastStudioView';
import { IntelligenceAgentsView } from '../../features/studio/IntelligenceAgentsView';
import { LiveEventsView } from '../../features/studio/LiveEventsView';
import { SportsIntelligenceCoreView } from '../../features/studio/SportsIntelligenceCoreView';
import { StudioOverviewView } from '../../features/studio/StudioOverviewView';
import {
  StudioAnalyticsView,
  StudioCompetitionsView,
  StudioModalitiesView,
  StudioSettingsView,
  StudioTransmissionsView,
} from '../../features/studio/StudioSecondaryViews';

type StudioTabId =
  | 'overview'
  | 'core'
  | 'eventos'
  | 'modalidades'
  | 'competicoes'
  | 'inteligencia'
  | 'agentes'
  | 'estudio'
  | 'transmissoes'
  | 'analytics'
  | 'configuracoes';

const STUDIO_NAV: Array<{
  id: StudioTabId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'core', label: 'Intelligence Core', icon: Cpu },
  { id: 'eventos', label: 'Eventos ao vivo', icon: Radio },
  { id: 'modalidades', label: 'Modalidades', icon: Activity },
  { id: 'competicoes', label: 'Competições', icon: Trophy },
  { id: 'inteligencia', label: 'Inteligência IA', icon: BrainCircuit },
  { id: 'agentes', label: 'Agentes', icon: Bot },
  { id: 'estudio', label: 'Estúdio', icon: Clapperboard },
  { id: 'transmissoes', label: 'Transmissões', icon: Tv },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
];

export function StudioPage() {
  const [activeTab, setActiveTab] = useState<StudioTabId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { data, loading, error, reload } = useStudioData();

  const currentNav = STUDIO_NAV.find((n) => n.id === activeTab) ?? STUDIO_NAV[0];

  const handleSelectTab = (tab: StudioTabId) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#090B0E] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/90 bg-[#0B0E14] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <Link to="/" className="focus-visible:outline-2 focus-visible:outline-cyan-400">
            <BrandMark />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Menu do Studio">
          {STUDIO_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex min-h-[40px] w-full items-center gap-3 rounded-md px-3 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#141D28] text-cyan-300'
                    : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-3">
          <Link
            to="/"
            className="flex min-h-[40px] w-full items-center gap-2 rounded-md border border-slate-800 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800/60 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voltar ao site</span>
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-slate-800 bg-[#0B0E14]">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <BrandMark />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Fechar menu lateral"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3" aria-label="Menu lateral móvel">
              {STUDIO_NAV.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-md px-3 text-left text-xs font-medium ${
                      active
                        ? 'bg-[#141D28] text-cyan-300'
                        : 'text-slate-300 hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-3">
              <Link
                to="/"
                className="flex min-h-[44px] items-center gap-2 rounded-md border border-slate-800 px-3 text-xs font-medium text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Voltar ao site</span>
              </Link>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#090B0E]/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu do Studio"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-800 text-slate-300 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
              <span className="text-slate-400">Studio</span>
              <span aria-hidden="true" className="text-slate-600">
                /
              </span>
              <h1 className="font-semibold text-white truncate">{currentNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Página institucional</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {loading ? (
            <div className="space-y-4">
              <div className="h-10 w-full animate-pulse rounded-md bg-slate-800/60" />
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="h-28 animate-pulse rounded-lg border border-slate-800 bg-[#0E131A]"
                  />
                ))}
              </div>
            </div>
          ) : error || !data ? (
            <div className="rounded-lg border border-rose-500/40 bg-[#140F12] p-6 text-sm text-slate-200">
              <p>{error || 'Erro ao carregar o ambiente demonstrativo.'}</p>
              <button
                type="button"
                onClick={reload}
                className="mt-4 rounded-md bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <StudioOverviewView
                  data={data}
                  onNavigateTab={(tab) => handleSelectTab(tab as StudioTabId)}
                />
              )}
              {activeTab === 'core' && <SportsIntelligenceCoreView />}
              {activeTab === 'eventos' && (
                <LiveEventsView
                  matches={data.matches}
                  onOpenStudio={() => handleSelectTab('estudio')}
                />
              )}
              {activeTab === 'modalidades' && <StudioModalitiesView />}
              {activeTab === 'competicoes' && <StudioCompetitionsView matches={data.matches} />}
              {activeTab === 'inteligencia' && (
                <IntelligenceAgentsView agents={data.agents} mode="intelligence" />
              )}
              {activeTab === 'agentes' && (
                <IntelligenceAgentsView agents={data.agents} mode="agents" />
              )}
              {activeTab === 'estudio' && <BroadcastStudioView />}
              {activeTab === 'transmissoes' && (
                <StudioTransmissionsView onOpenStudio={() => handleSelectTab('estudio')} />
              )}
              {activeTab === 'analytics' && <StudioAnalyticsView data={data} />}
              {activeTab === 'configuracoes' && <StudioSettingsView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
