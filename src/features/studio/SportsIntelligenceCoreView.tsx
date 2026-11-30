import {
  AlertTriangle,
  CheckCircle2,
  FastForward,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SimulationNotice } from '../../components/common/SimulationNotice';
import { useIntelligenceCore } from '../../hooks/useIntelligenceCore';
import { ContextualIntelligencePanel } from './ContextualIntelligencePanel';

export function SportsIntelligenceCoreView() {
  const {
    snapshot,
    loading,
    busyAction,
    error,
    actionMessage,
    lastValidation,
    activeSpeakingSpeaker,
    reload,
    stepNext,
    jumpTo,
    reset,
    testInjectEvent,
    triggerGeminiEnrichment,
    speakBrowserTts,
    playQueueBrowser,
    cancelAudio,
    playGeminiTts,
  } = useIntelligenceCore();

  if (loading && !snapshot) {
    return (
      <div className="space-y-4">
        <div className="h-12 animate-pulse rounded-md bg-slate-800/60" />
        <div className="h-64 animate-pulse rounded-lg border border-slate-800 bg-[#0E131A]" />
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="rounded-lg border border-rose-500/40 bg-[#140F12] p-6 text-sm text-slate-200">
        <p>{error || 'Não foi possível inicializar o Sports Intelligence Core.'}</p>
        <button
          type="button"
          onClick={reload}
          className="mt-4 rounded-md bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
        >
          Recarregar núcleo
        </button>
      </div>
    );
  }

  const {
    metadata,
    state,
    brief,
    contextual,
    orchestration,
    broadcastPacket,
    timeline,
    auditLogs,
  } = snapshot;

  const isFinished = snapshot.cursor >= snapshot.totalValidEvents;

  const handleInjectDuplicate = () => {
    void testInjectEvent({
      sourceEventId: 'raw-001',
      period: 1,
      minute: 1,
      second: 10,
      teamId: metadata.homeTeam.id,
      rawType: 'PASS_SEQUENCE',
      x: 52,
      y: 45,
      note: 'Teste manual de evento duplicado.',
    });
  };

  const handleInjectOutOfOrder = () => {
    void testInjectEvent({
      sourceEventId: `raw-stale-${Date.now()}`,
      period: 1,
      minute: 0,
      second: 1,
      teamId: metadata.awayTeam.id,
      rawType: 'SHOT_SAVED',
      x: 20,
      y: 50,
      xg: 0.12,
      note: 'Teste manual de pacote atrasado fora de ordem.',
    });
  };

  const handleInjectValidEvent = () => {
    const nextMin = Math.min(90, state.period === 2 ? Math.max(46, Math.floor(state.clockSeconds / 60) + 1) : Math.floor(state.clockSeconds / 60) + 1);
    void testInjectEvent({
      sourceEventId: `raw-custom-${Date.now()}`,
      period: state.period,
      minute: nextMin,
      second: 15,
      teamId: metadata.homeTeam.id,
      athleteId: metadata.homeTeam.athletes[4]?.id,
      rawType: 'SHOT_SAVED',
      x: 87,
      y: 48,
      xg: 0.27,
      note: 'Finalização injetada via feed de teste após tabela no meio-campo.',
    });
  };

  return (
    <div className="space-y-6">
      <SimulationNotice
        text={`${metadata.sourceLabel} · Partida de validação: ${metadata.homeTeam.name} vs ${metadata.awayTeam.name}. Todos os agentes consomem o mesmo estado validado (v${state.stateVersion}).`}
      />

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-950/25 px-4 py-3 text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {actionMessage ? (
        <div className="flex items-center gap-2.5 rounded-md border border-lime-500/40 bg-lime-950/20 px-4 py-2.5 text-xs text-lime-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-lime-400" aria-hidden="true" />
          <span>{actionMessage}</span>
        </div>
      ) : null}

      {/* Replay & Event Engine Controls */}
      <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-xs text-slate-400">
              {metadata.competition} · {metadata.venue}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="text-base font-bold text-white">{metadata.homeTeam.name}</span>
              <span className="rounded border border-slate-700 bg-[#090C11] px-3 py-1 font-[family-name:var(--font-mono)] text-lg font-bold tabular-nums text-cyan-300">
                {state.score.home} : {state.score.away}
              </span>
              <span className="text-base font-bold text-white">{metadata.awayTeam.name}</span>
              <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-slate-300">
                {broadcastPacket.scoreboard.periodLabel} · {state.clockDisplay} · Estado v
                {state.stateVersion}
                {snapshot.sourceLineage
                  ? ` · Fonte: ${snapshot.sourceLineage.providerId} (${snapshot.sourceLineage.feedClassification})`
                  : ''}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isFinished || busyAction !== null}
              onClick={() => void stepNext(1)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Próximo evento
            </button>

            <button
              type="button"
              disabled={isFinished || busyAction !== null}
              onClick={() => void stepNext(3)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#090C11] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              <FastForward className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              Avançar 3
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void reset()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reiniciar
            </button>
          </div>
        </div>

        {/* Timeline Scrubber */}
        <div className="border-t border-slate-800/80 pt-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Progresso do feed validado: evento{' '}
              <span className="font-[family-name:var(--font-mono)] tabular-nums text-white">
                {snapshot.cursor}/{snapshot.totalValidEvents}
              </span>
            </span>
            <span>Fase tática: {state.tacticalPhase}</span>
          </div>
          <input
            type="range"
            min={0}
            max={snapshot.totalValidEvents}
            value={snapshot.cursor}
            aria-label="Navegar pelos eventos validados da partida"
            onChange={(e) => void jumpTo(Number(e.target.value))}
            className="mt-2 w-full accent-cyan-400 cursor-pointer"
          />
        </div>
      </div>

      {/* Middle Section: Validated State + Multi-Agent Grounded Commentary */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Authoritative Match State & Pitch */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-white">
                Match State Engine (Fonte Única)
              </h2>
              <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-lime-400">
                v{state.stateVersion} · Seq #{state.lastSequence}
              </span>
            </div>

            <svg
              viewBox="0 0 400 220"
              aria-label="Posição da bola, terços, corredores e trajetória contextual no estado validado"
              className="w-full rounded border border-slate-800 bg-[#091017]"
            >
              <rect x="14" y="14" width="372" height="192" fill="none" stroke="#1E293B" strokeWidth="1.5" />
              {/* Divisões de terços (34% e 67%) */}
              <line
                x1={(0.34 * 372 + 14).toFixed(1)}
                y1="14"
                x2={(0.34 * 372 + 14).toFixed(1)}
                y2="206"
                stroke="#1E293B"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <line
                x1={(0.67 * 372 + 14).toFixed(1)}
                y1="14"
                x2={(0.67 * 372 + 14).toFixed(1)}
                y2="206"
                stroke="#1E293B"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              {/* Divisões de corredores (33% e 67% em Y) */}
              <line
                x1="14"
                y1={(0.33 * 192 + 14).toFixed(1)}
                x2="386"
                y2={(0.33 * 192 + 14).toFixed(1)}
                stroke="#16202E"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <line
                x1="14"
                y1={(0.67 * 192 + 14).toFixed(1)}
                x2="386"
                y2={(0.67 * 192 + 14).toFixed(1)}
                stroke="#16202E"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <line x1="200" y1="14" x2="200" y2="206" stroke="#1E293B" strokeWidth="1.5" />
              <circle cx="200" cy="110" r="30" fill="none" stroke="#1E293B" strokeWidth="1.5" />
              <rect x="14" y="58" width="52" height="104" fill="none" stroke="#1E293B" strokeWidth="1.5" />
              <rect x="334" y="58" width="52" height="104" fill="none" stroke="#1E293B" strokeWidth="1.5" />

              {/* Trajetórias reais de sequências com coordenadas */}
              {contextual?.territorial.sequencePaths.slice(-2).map((path, pathIdx) => {
                if (path.points.length < 2) return null;
                const isLatest =
                  pathIdx === contextual.territorial.sequencePaths.slice(-2).length - 1;
                const ptsAttr = path.points
                  .map(
                    (pt) =>
                      `${((pt.x / 100) * 372 + 14).toFixed(1)},${((pt.y / 100) * 192 + 14).toFixed(1)}`,
                  )
                  .join(' ');
                const strokeColor =
                  path.teamId === metadata.homeTeam.id ? '#22D3EE' : '#FB7185';
                return (
                  <g key={path.sequenceId} opacity={isLatest ? 0.9 : 0.4}>
                    <polyline
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isLatest ? '2' : '1.25'}
                      strokeDasharray={isLatest ? undefined : '3 3'}
                      points={ptsAttr}
                    />
                    {path.points.map((pt) => (
                      <circle
                        key={`${path.sequenceId}-${pt.sequence}`}
                        cx={(pt.x / 100) * 372 + 14}
                        cy={(pt.y / 100) * 192 + 14}
                        r="2.8"
                        fill={strokeColor}
                      />
                    ))}
                  </g>
                );
              })}

              <circle
                cx={(state.ball.x / 100) * 372 + 14}
                cy={(state.ball.y / 100) * 192 + 14}
                r="20"
                fill="#22D3EE"
                fillOpacity="0.16"
              />
              <circle
                cx={(state.ball.x / 100) * 372 + 14}
                cy={(state.ball.y / 100) * 192 + 14}
                r="5.5"
                fill="#22D3EE"
              />
            </svg>
            {contextual?.territorial.limitation ? (
              <p className="text-[11px] text-amber-300">
                {contextual.territorial.limitation}
              </p>
            ) : null}

            {/* Tabular Match Stats */}
            <table className="w-full text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-1.5 text-left font-medium">{metadata.homeTeam.shortCode}</th>
                  <th className="py-1.5 text-center font-medium">Métrica validada</th>
                  <th className="py-1.5 text-right font-medium">{metadata.awayTeam.shortCode}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-[family-name:var(--font-mono)] tabular-nums">
                <tr>
                  <td className="py-2 text-cyan-300">{state.possessionPct.home}%</td>
                  <td className="py-2 text-center font-[family-name:var(--font-sans)] text-slate-400">
                    Posse de bola
                  </td>
                  <td className="py-2 text-right text-rose-300">{state.possessionPct.away}%</td>
                </tr>
                <tr>
                  <td className="py-2 text-cyan-300">
                    {state.stats.home.shots} ({state.stats.home.shotsOnTarget})
                  </td>
                  <td className="py-2 text-center font-[family-name:var(--font-sans)] text-slate-400">
                    Finalizações (no alvo)
                  </td>
                  <td className="py-2 text-right text-rose-300">
                    {state.stats.away.shots} ({state.stats.away.shotsOnTarget})
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-cyan-300">{state.stats.home.xg.toFixed(2)}</td>
                  <td className="py-2 text-center font-[family-name:var(--font-sans)] text-slate-400">
                    Gols esperados (xG)
                  </td>
                  <td className="py-2 text-right text-rose-300">{state.stats.away.xg.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="py-2 text-cyan-300">{state.stats.home.recoveries}</td>
                  <td className="py-2 text-center font-[family-name:var(--font-sans)] text-slate-400">
                    Recuperações
                  </td>
                  <td className="py-2 text-right text-rose-300">{state.stats.away.recoveries}</td>
                </tr>
                <tr>
                  <td className="py-2 text-cyan-300">{state.stats.home.pressureIndex}</td>
                  <td className="py-2 text-center font-[family-name:var(--font-sans)] text-slate-400">
                    Índice de pressão
                  </td>
                  <td className="py-2 text-right text-rose-300">
                    {state.stats.away.pressureIndex}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Narrative Continuity */}
            <div className="border-t border-slate-800 pt-3 text-xs space-y-1.5">
              <div className="font-semibold text-slate-300">Continuidade narrativa</div>
              <p className="text-slate-300 leading-relaxed">
                {state.narrativeContinuity.lastKeyMoment}
              </p>
              {state.narrativeContinuity.scoringSequence.length > 0 ? (
                <div className="pt-1 text-[11px] text-slate-400">
                  Gols: {state.narrativeContinuity.scoringSequence.join(' · ')}
                </div>
              ) : null}
            </div>
          </div>

          {/* Momentum Evolution */}
          <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5">
            <h3 className="text-xs font-semibold text-white">
              Evolução do índice de pressão
            </h3>
            <div className="mt-3 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={state.momentumSeries}
                  margin={{ top: 6, right: 8, left: -22, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="minuteLabel" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0F15',
                      borderColor: '#1E293B',
                      fontSize: '12px',
                      color: '#F1F5F9',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="home"
                    name={metadata.homeTeam.shortCode}
                    stroke="#22D3EE"
                    fill="#22D3EE"
                    fillOpacity={0.14}
                  />
                  <Area
                    type="monotone"
                    dataKey="away"
                    name={metadata.awayTeam.shortCode}
                    stroke="#FB7185"
                    fill="#FB7185"
                    fillOpacity={0.1}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right: Intelligence Brief + Multi-Agent Orchestration + TTS + Broadcast Sync */}
        <div className="space-y-6 lg:col-span-7">
          {brief ? (
            <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <h2 className="text-sm font-semibold text-white">
                  Sports Intelligence Engine · Síntese do evento
                </h2>
                <span className="font-[family-name:var(--font-mono)] text-xs text-cyan-400">
                  Prioridade {brief.priorityLevel} · Estado v{brief.stateVersion}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-200">{brief.eventSummary}</p>
              <p className="text-xs leading-relaxed text-slate-400">
                {brief.tacticalInterpretation}
              </p>
              <p className="font-[family-name:var(--font-mono)] text-[11px] leading-relaxed text-slate-300">
                {brief.statisticalDelta}
              </p>
            </div>
          ) : null}

          {/* Multi-Agent Orchestration */}
          <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-4">
            <div className="flex flex-col gap-3 border-b border-slate-800 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Orquestração Multiagente (ORION → PLAY · TACTIC · METRIC)
                </h2>
                {orchestration ? (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Ordem: {orchestration.turnOrder.join(' → ')} · Modo:{' '}
                    {orchestration.generationMode === 'gemini'
                      ? 'Gemini (Servidor)'
                      : 'Motor Determinístico'}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={!brief || busyAction !== null}
                onClick={() => void triggerGeminiEnrichment()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === 'gemini' ? 'Gerando...' : 'Gerar síntese com Gemini'}
              </button>
            </div>

            {orchestration ? (
              <div className="space-y-3">
                {orchestration.turns.map((turn) => (
                  <div
                    key={turn.id}
                    className="rounded-md border border-slate-800 bg-[#0A0E14] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          turn.agent === 'PLAY'
                            ? 'text-cyan-300'
                            : turn.agent === 'TACTIC'
                              ? 'text-lime-300'
                              : 'text-slate-200'
                        }`}
                      >
                        {turn.agentLabel}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                          turn.factCheck.verified ? 'text-lime-400' : 'text-amber-300'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        {turn.factCheck.verified
                          ? `FACTCHECK v${turn.factCheck.checkedAgainstVersion}`
                          : 'Revisão requerida'}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-100">{turn.text}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                      <span>Fatos base: {turn.groundedFacts.join(' · ')}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            speakBrowserTts(
                              turn.text,
                              turn.agent === 'PLAY' ? 1.06 : turn.agent === 'TACTIC' ? 0.98 : 1,
                              turn.agentLabel,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
                        >
                          <Volume2 className="h-3 w-3 text-cyan-400" aria-hidden="true" />
                          Ouvir (Navegador)
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void playGeminiTts(turn.text, turn.agent)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Volume2 className="h-3 w-3 text-lime-400" aria-hidden="true" />
                          {busyAction === `tts-${turn.agent}` ? 'Sintetizando...' : 'WAV (Gemini TTS)'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Avance para o primeiro evento para gerar comentários coordenados.
              </p>
            )}
          </div>

          {/* Broadcast Sync Frame */}
          <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 text-xs">
              <span className="font-semibold text-white">
                Broadcast Sync Engine · Pacote sincronizado
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-[family-name:var(--font-mono)] text-slate-400">
                  {broadcastPacket.frameId} · {broadcastPacket.ttsQueue.length} falas na fila
                </span>
                <button
                  type="button"
                  disabled={broadcastPacket.ttsQueue.length === 0}
                  onClick={() => playQueueBrowser(broadcastPacket.ttsQueue)}
                  className="inline-flex items-center gap-1 rounded border border-cyan-500/40 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-50"
                >
                  <Volume2 className="h-3 w-3" aria-hidden="true" />
                  Reproduzir fila
                </button>
                {activeSpeakingSpeaker ? (
                  <button
                    type="button"
                    onClick={cancelAudio}
                    className="rounded border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Parar áudio ({activeSpeakingSpeaker})
                  </button>
                ) : null}
              </div>
            </div>
            <div className="rounded-md border border-slate-800 bg-[#090D12] p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-cyan-300">
                <span>
                  [{broadcastPacket.scoreboard.homeCode} {broadcastPacket.scoreboard.homeScore} –{' '}
                  {broadcastPacket.scoreboard.awayScore} {broadcastPacket.scoreboard.awayCode}]
                </span>
                <span>{activeSpeakingSpeaker || broadcastPacket.lowerThird.agent}</span>
              </div>
              <div className="font-medium text-white">{broadcastPacket.lowerThird.headline}</div>
              <p className="text-slate-400 line-clamp-2">{broadcastPacket.lowerThird.subline}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Contextual Intelligence Section (A-F) */}
      {contextual ? (
        <ContextualIntelligencePanel
          metadata={metadata}
          contextual={contextual}
          orchestration={orchestration}
          broadcastPacket={broadcastPacket}
        />
      ) : null}

      {/* Bottom Section: Event Engine Validation Audit & Timeline */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Event Engine · Auditoria de ingestão e validação
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Testa deduplicação, ordenação cronológica e integridade do modelo canônico.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleInjectValidEvent}
                className="rounded border border-cyan-500/40 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/10"
              >
                + Evento válido
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleInjectDuplicate}
                className="rounded border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
              >
                Testar duplicata
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleInjectOutOfOrder}
                className="rounded border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
              >
                Testar fora de ordem
              </button>
            </div>
          </div>

          {lastValidation ? (
            <div
              className={`rounded border px-3 py-2 text-xs ${
                lastValidation.status === 'ACCEPTED'
                  ? 'border-lime-500/40 bg-lime-950/20 text-lime-200'
                  : 'border-amber-500/40 bg-amber-950/20 text-amber-200'
              }`}
            >
              Última injeção ({lastValidation.status}): {lastValidation.reason}
            </div>
          ) : null}

          <div className="max-h-64 overflow-y-auto">
            <ul className="divide-y divide-slate-800/80 text-xs">
              {[...auditLogs].reverse().map((log) => (
                <li key={log.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="font-[family-name:var(--font-mono)] text-slate-200">
                      {log.sourceEventId} · {log.rawType} ({log.clockLabel})
                    </div>
                    <p className="mt-0.5 text-slate-400">{log.reason}</p>
                  </div>
                  <span
                    className={`shrink-0 font-[family-name:var(--font-mono)] text-[11px] font-semibold ${
                      log.status === 'ACCEPTED' ? 'text-lime-400' : 'text-amber-300'
                    }`}
                  >
                    {log.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 lg:col-span-6 space-y-3">
          <h2 className="border-b border-slate-800 pb-3 text-sm font-semibold text-white">
            Cronologia normalizada até o estado atual
          </h2>
          <div className="max-h-72 overflow-y-auto">
            <ul className="divide-y divide-slate-800/80 text-xs">
              {timeline.map((ev) => (
                <li key={ev.sequence} className="flex items-start gap-3 py-2.5">
                  <span className="font-[family-name:var(--font-mono)] tabular-nums text-cyan-400 shrink-0">
                    #{ev.sequence} · {ev.clockDisplay}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium text-white">
                      {ev.teamName}
                      {ev.athleteName ? ` · ${ev.athleteName}` : ''} — {ev.type}
                    </div>
                    <p className="mt-0.5 text-slate-400">{ev.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
