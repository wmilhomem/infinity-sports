import { useState } from 'react';
import { Eye, EyeOff, Layout, Mic, Plus, RotateCcw } from 'lucide-react';
import { useMatchSimulation } from '../../hooks/useMatchSimulation';
import { SimulationNotice } from '../../components/common/SimulationNotice';

type SceneMode = 'campo-placar' | 'estudio-ia' | 'analytics-split' | 'campo-cheio';

const SCENE_MODES: Array<{ id: SceneMode; label: string }> = [
  { id: 'campo-placar', label: 'Campo + Placar' },
  { id: 'estudio-ia', label: 'Estúdio IA' },
  { id: 'analytics-split', label: 'Analytics Split' },
  { id: 'campo-cheio', label: 'Campo Virtual' },
];

export function BroadcastStudioView() {
  const { simulation, triggerEvent, resetSimulation } = useMatchSimulation();
  const [scene, setScene] = useState<SceneMode>('campo-placar');
  const [showScorebug, setShowScorebug] = useState(true);
  const [showLowerThird, setShowLowerThird] = useState(true);
  const [activeSpeakerIndex, setActiveSpeakerIndex] = useState(0);

  const activeCommentary =
    simulation.commentaries[activeSpeakerIndex] ?? simulation.commentaries[0];

  return (
    <div className="space-y-6">
      <SimulationNotice text="Prévia visual de produção audiovisual do Estúdio (Demonstração). Controles operam exclusivamente sobre dados simulados." />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Program Canvas */}
        <div className="space-y-4 lg:col-span-8">
          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#080B10]">
            {/* Program Header */}
            <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#0D1219] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-medium text-slate-200">
                <Layout className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                <span>Prévia de Saída · Cena: {SCENE_MODES.find((s) => s.id === scene)?.label}</span>
              </div>
              <span className="font-[family-name:var(--font-mono)] text-slate-400">
                SIMULAÇÃO · 16:9
              </span>
            </div>

            {/* 16:9 Broadcast Viewport */}
            <div className="relative aspect-video w-full bg-[#090E14] p-4 sm:p-6 flex flex-col justify-between">
              {/* Top Scorebug */}
              {showScorebug ? (
                <div className="z-10 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center overflow-hidden rounded border border-slate-700/80 bg-[#0B1017]/95 text-xs font-semibold">
                    <span className="border-r border-slate-800 bg-cyan-500/15 px-3 py-1.5 text-cyan-300">
                      AZUL
                    </span>
                    <span className="px-3 py-1.5 font-[family-name:var(--font-mono)] tabular-nums text-white">
                      {simulation.stats.blueScore} – {simulation.stats.redScore}
                    </span>
                    <span className="border-l border-slate-800 bg-rose-500/15 px-3 py-1.5 text-rose-300">
                      VERMELHA
                    </span>
                    <span className="border-l border-slate-800 px-3 py-1.5 font-[family-name:var(--font-mono)] tabular-nums text-slate-300">
                      {simulation.clockDisplay}
                    </span>
                  </div>

                  <span className="font-[family-name:var(--font-mono)] text-[11px] text-slate-400">
                    DEMONSTRAÇÃO SIMULADA
                  </span>
                </div>
              ) : (
                <div />
              )}

              {/* Center Scene Content */}
              <div className="my-auto py-3">
                {scene === 'estudio-ia' ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {simulation.commentaries.map((c, idx) => (
                      <div
                        key={c.id}
                        className={`rounded border p-3 text-xs ${
                          idx === activeSpeakerIndex
                            ? 'border-cyan-400/70 bg-[#101924]'
                            : 'border-slate-800 bg-[#0C1118]/90'
                        }`}
                      >
                        <div className="font-[family-name:var(--font-mono)] text-[11px] font-semibold text-cyan-300">
                          {c.agentCode} · {c.speakerLabel}
                        </div>
                        <p className="mt-2 line-clamp-4 leading-relaxed text-slate-200">
                          {c.text}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : scene === 'analytics-split' ? (
                  <div className="grid items-center gap-4 sm:grid-cols-2">
                    <svg
                      viewBox="0 0 300 180"
                      aria-label="Campo virtual dividido com dados"
                      className="w-full rounded border border-slate-800 bg-[#0A1118]"
                    >
                      <rect x="10" y="10" width="280" height="160" fill="none" stroke="#1E293B" />
                      <line x1="150" y1="10" x2="150" y2="170" stroke="#1E293B" />
                      <circle cx="150" cy="90" r="24" fill="none" stroke="#1E293B" />
                      <circle
                        cx={(simulation.ballPosition.x / 100) * 280 + 10}
                        cy={(simulation.ballPosition.y / 100) * 160 + 10}
                        r="6"
                        fill="#22D3EE"
                      />
                    </svg>
                    <div className="space-y-2 rounded border border-slate-800 bg-[#0C1219] p-3 text-xs font-[family-name:var(--font-mono)] tabular-nums">
                      <div className="flex justify-between text-slate-300">
                        <span>Posse</span>
                        <span>
                          {simulation.stats.bluePossession}% / {simulation.stats.redPossession}%
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>Finalizações</span>
                        <span>
                          {simulation.stats.blueShots} / {simulation.stats.redShots}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>Pressão</span>
                        <span>
                          {simulation.stats.bluePressureIndex} / {simulation.stats.redPressureIndex}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>xG</span>
                        <span>
                          {simulation.stats.expectedGoalsBlue.toFixed(2)} /{' '}
                          {simulation.stats.expectedGoalsRed.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <svg
                    viewBox="0 0 500 230"
                    aria-label="Campo virtual principal da transmissão simulada"
                    className="mx-auto max-h-64 w-full rounded border border-slate-800/90 bg-[#0A1118]"
                  >
                    <rect x="18" y="16" width="464" height="198" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                    <line x1="250" y1="16" x2="250" y2="214" stroke="#1E293B" strokeWidth="1.5" />
                    <circle cx="250" cy="115" r="34" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                    <rect x="18" y="60" width="62" height="110" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                    <rect x="420" y="60" width="62" height="110" fill="none" stroke="#1E293B" strokeWidth="1.5" />
                    <circle
                      cx={(simulation.ballPosition.x / 100) * 464 + 18}
                      cy={(simulation.ballPosition.y / 100) * 198 + 16}
                      r="22"
                      fill="#22D3EE"
                      fillOpacity="0.14"
                    />
                    <circle
                      cx={(simulation.ballPosition.x / 100) * 464 + 18}
                      cy={(simulation.ballPosition.y / 100) * 198 + 16}
                      r="6"
                      fill="#22D3EE"
                    />
                  </svg>
                )}
              </div>

              {/* Lower-Third On-Air Talent / Commentator Identification */}
              {showLowerThird && activeCommentary ? (
                <div className="z-10 rounded border border-slate-700/80 bg-[#0B1017]/95 px-4 py-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                      <Mic className="h-3 w-3" aria-hidden="true" />
                      {activeCommentary.agentCode} · {activeCommentary.speakerLabel}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] tabular-nums text-slate-400">
                      {activeCommentary.minute}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-200">{activeCommentary.text}</p>
                </div>
              ) : (
                <div />
              )}
            </div>
          </div>

          {/* Timeline Strip */}
          <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-4">
            <h3 className="text-xs font-semibold tracking-wide text-slate-300">
              Linha do tempo sincronizada
            </h3>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {simulation.timeline.map((item) => (
                <div
                  key={item.id}
                  className="min-w-[210px] rounded-md border border-slate-800 bg-[#0A0E14] p-3 text-xs"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-medium text-cyan-300">{item.team}</span>
                    <span className="font-[family-name:var(--font-mono)] tabular-nums">
                      {item.minute}
                    </span>
                  </div>
                  <div className="mt-1.5 font-semibold text-white">{item.title}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Controls Deck */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Controles visuais de cenas</h2>
              <p className="mt-1 text-xs text-slate-400">
                Alterne a composição da transmissão demonstrativa em tempo real.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {SCENE_MODES.map((item) => {
                const active = scene === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScene(item.id)}
                    className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                        : 'border-slate-800 bg-[#0A0E14] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-4">
              <div className="text-xs font-medium text-slate-300">Camadas gráficas</div>
              <button
                type="button"
                onClick={() => setShowScorebug((v) => !v)}
                className="flex min-h-[40px] w-full items-center justify-between rounded-md border border-slate-800 bg-[#0A0E14] px-3 text-xs text-slate-200 hover:border-slate-700"
              >
                <span>Placar superior</span>
                {showScorebug ? (
                  <Eye className="h-3.5 w-3.5 text-lime-400" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowLowerThird((v) => !v)}
                className="flex min-h-[40px] w-full items-center justify-between rounded-md border border-slate-800 bg-[#0A0E14] px-3 text-xs text-slate-200 hover:border-slate-700"
              >
                <span>Identificação de voz (Lower-Third)</span>
                {showLowerThird ? (
                  <Eye className="h-3.5 w-3.5 text-lime-400" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-4">
              <div className="text-xs font-medium text-slate-300">Voz em destaque na cena</div>
              <div className="space-y-1.5">
                {simulation.commentaries.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveSpeakerIndex(idx)}
                    className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-xs ${
                      activeSpeakerIndex === idx
                        ? 'border-cyan-400/60 bg-[#131C28] text-white'
                        : 'border-slate-800 bg-[#0A0E14] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>
                      {c.agentCode} · {c.speakerLabel}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] text-[11px]">
                      {activeSpeakerIndex === idx ? 'No ar' : 'Selecionar'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => triggerEvent('auto')}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-md bg-cyan-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Simular lance
              </button>
              <button
                type="button"
                onClick={resetSimulation}
                className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                aria-label="Reiniciar cena"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
