import { useState } from 'react';
import type {
  BroadcastSyncPacket,
  CanonicalMatchMetadata,
  ContextualIntelligenceSnapshot,
  OrchestrationBundle,
} from '../../types/intelligence';

type ContextualTab =
  | 'sequences'
  | 'possessions'
  | 'territorial'
  | 'patterns'
  | 'memory'
  | 'commentary';

interface ContextualIntelligencePanelProps {
  metadata: CanonicalMatchMetadata;
  contextual: ContextualIntelligenceSnapshot;
  orchestration: OrchestrationBundle | null;
  broadcastPacket: BroadcastSyncPacket;
}

const TABS: Array<{ id: ContextualTab; label: string }> = [
  { id: 'sequences', label: 'A. Sequências' },
  { id: 'possessions', label: 'B. Posses' },
  { id: 'territorial', label: 'C. Territorial' },
  { id: 'patterns', label: 'D. Padrões Táticos' },
  { id: 'memory', label: 'E. Memória' },
  { id: 'commentary', label: 'F. Comentários & Evidências' },
];

export function ContextualIntelligencePanel({
  metadata,
  contextual,
  orchestration,
  broadcastPacket,
}: ContextualIntelligencePanelProps) {
  const [activeTab, setActiveTab] = useState<ContextualTab>('sequences');

  const queuedCueIds = new Set(broadcastPacket.ttsQueue.map((c) => c.id));
  const focusSeq =
    contextual.activeSequence ??
    (contextual.sequences.length > 0
      ? contextual.sequences[contextual.sequences.length - 1]
      : null);

  const displayPossessions = contextual.activePossession
    ? [contextual.activePossession, ...[...contextual.possessionHistory].reverse()]
    : [...contextual.possessionHistory].reverse();

  return (
    <section
      aria-label="Contextual Intelligence"
      className="rounded-lg border border-slate-800 bg-[#0E131A] p-5 space-y-4"
    >
      {/* Header & Top Summary Telemetry Strip */}
      <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Contextual Intelligence</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Compreensão de sequências, dinâmica de posse, ocupação territorial, padrões táticos e evidências rastreáveis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-[family-name:var(--font-mono)] text-xs tabular-nums text-slate-300">
          <span>
            Seq:{' '}
            <strong className="text-cyan-300">
              {focusSeq ? `${focusSeq.sequenceId} (${focusSeq.sequenceType})` : 'Aguardando'}
            </strong>
          </span>
          <span className="text-slate-600">·</span>
          <span>
            Território:{' '}
            <strong className="text-white">{contextual.territorial.progressionType}</strong>
          </span>
          <span className="text-slate-600">·</span>
          <span>
            Padrões:{' '}
            <strong className="text-lime-300">{contextual.patterns.length}</strong>
          </span>
          <span className="text-slate-600">·</span>
          <span>
            Evidências:{' '}
            <strong className="text-slate-200">{contextual.evidences.length}</strong>
          </span>
        </div>
      </div>

      {/* Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Dimensões da inteligência contextual"
        className="flex flex-wrap gap-1 border-b border-slate-800 pb-3"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'bg-[#090D12] text-slate-300 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* A. Sequências de jogo */}
      {activeTab === 'sequences' ? (
        <div className="space-y-3">
          {contextual.sequences.length === 0 ? (
            <p className="text-xs text-slate-400">
              Nenhuma sequência registrada até este momento.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3 font-medium">ID / Equipe</th>
                    <th className="py-2 pr-3 font-medium">Janela</th>
                    <th className="py-2 pr-3 font-medium">Classificação</th>
                    <th className="py-2 pr-3 font-medium">Resultado</th>
                    <th className="py-2 pr-3 font-medium">Eventos / Participantes</th>
                    <th className="py-2 text-right font-medium">Confiança</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {[...contextual.sequences].reverse().slice(0, 8).map((seq) => (
                    <tr key={seq.sequenceId} className="align-top">
                      <td className="py-2.5 pr-3">
                        <div className="font-[family-name:var(--font-mono)] font-semibold text-cyan-300">
                          {seq.sequenceId}
                        </div>
                        <div className="text-slate-300">{seq.teamName}</div>
                        <div className="text-[11px] text-slate-500">
                          {seq.startZone} → {seq.endZone}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-[family-name:var(--font-mono)] tabular-nums text-slate-300">
                        <div>
                          {seq.startClock} – {seq.endClock}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {seq.durationSeconds}s · {seq.possessionState}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-[family-name:var(--font-mono)] text-slate-200">
                        <div>{seq.sequenceType}</div>
                        <div className="text-[11px] text-slate-400">
                          Ganho:{' '}
                          {seq.stats.territorialGain !== null
                            ? `${seq.stats.territorialGain > 0 ? '+' : ''}${seq.stats.territorialGain}`
                            : 'INDET.'}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-[family-name:var(--font-mono)] text-slate-200">
                        {seq.result}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        <div className="font-[family-name:var(--font-mono)] text-[11px] text-slate-400">
                          {seq.eventIds.join(', ')}
                        </div>
                        {seq.participantNames.length > 0 ? (
                          <div className="mt-0.5 text-[11px] text-slate-300">
                            {seq.participantNames.join(' · ')}
                          </div>
                        ) : (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Sem atleta individualizado
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-[family-name:var(--font-mono)] tabular-nums">
                        <span
                          className={
                            seq.confidence === 'ALTA'
                              ? 'text-lime-400'
                              : seq.confidence === 'MEDIA'
                                ? 'text-cyan-300'
                                : 'text-amber-300'
                          }
                        >
                          {seq.confidence} ({Math.round(seq.confidenceScore * 100)}%)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* B. Inteligência de posse */}
      {activeTab === 'possessions' ? (
        <div className="space-y-3">
          {displayPossessions.length === 0 ? (
            <p className="text-xs text-slate-400">
              Nenhuma posse registrada até este momento.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Posse / Equipe</th>
                    <th className="py-2 pr-3 font-medium">Duração</th>
                    <th className="py-2 pr-3 font-medium">Zonas</th>
                    <th className="py-2 pr-3 font-medium">Fase & Controle</th>
                    <th className="py-2 pr-3 font-medium">Progressão</th>
                    <th className="py-2 text-right font-medium">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {displayPossessions.slice(0, 8).map((pos) => (
                    <tr key={pos.possessionId} className="align-top">
                      <td className="py-2.5 pr-3">
                        <div className="font-[family-name:var(--font-mono)] font-semibold text-cyan-300">
                          {pos.possessionId}
                        </div>
                        <div className="text-slate-200">{pos.teamName}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-[family-name:var(--font-mono)] tabular-nums text-slate-300">
                        <div>{pos.durationSeconds}s</div>
                        <div className="text-[11px] text-slate-500">
                          {pos.startClock}–{pos.endClock}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {pos.startZone} → {pos.endZone}
                      </td>
                      <td className="py-2.5 pr-3 font-[family-name:var(--font-mono)] text-slate-200">
                        <div>{pos.gamePhase}</div>
                        <div className="text-[11px] text-slate-400">
                          {pos.effectiveControl} · {pos.classificationStatus}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-[family-name:var(--font-mono)] tabular-nums text-slate-300">
                        {pos.territorialDelta === null ? (
                          <span className="text-amber-300">Indeterminada</span>
                        ) : pos.hasTerritorialProgression ? (
                          <span className="text-lime-300">
                            Ofensiva (+{pos.territorialDelta})
                          </span>
                        ) : pos.isLateralCirculationOnly ? (
                          <span className="text-slate-300">
                            Circulação lateral ({pos.territorialDelta})
                          </span>
                        ) : (
                          <span>Delta {pos.territorialDelta}</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-[family-name:var(--font-mono)] text-slate-200">
                        {pos.outcome}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* C. Inteligência territorial */}
      {activeTab === 'territorial' ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded border border-slate-800 bg-[#090D12] p-4 lg:col-span-5 space-y-2.5 text-xs">
            <div className="font-semibold text-white">Leitura espacial atual</div>
            <dl className="grid grid-cols-2 gap-y-2 font-[family-name:var(--font-mono)] tabular-nums">
              <dt className="font-[family-name:var(--font-sans)] text-slate-400">Orientação</dt>
              <dd className={contextual.territorial.orientationKnown ? 'text-lime-400' : 'text-amber-300'}>
                {contextual.territorial.orientationKnown ? 'Conhecida' : 'Indeterminada'}
              </dd>
              <dt className="font-[family-name:var(--font-sans)] text-slate-400">Zona atual</dt>
              <dd className="text-slate-100">{contextual.territorial.currentZone}</dd>
              <dt className="font-[family-name:var(--font-sans)] text-slate-400">Corredor</dt>
              <dd className="text-slate-100">{contextual.territorial.currentCorridor}</dd>
              <dt className="font-[family-name:var(--font-sans)] text-slate-400">Progressão</dt>
              <dd className="text-cyan-300">{contextual.territorial.progressionType}</dd>
              <dt className="font-[family-name:var(--font-sans)] text-slate-400">Dentro da área</dt>
              <dd className="text-slate-100">
                {contextual.territorial.inPenaltyArea ? 'Sim' : 'Não'}
              </dd>
              <dt className="font-[family-name:var(--font-sans)] text-slate-400">Mudança corredor</dt>
              <dd className="text-slate-100">
                {contextual.territorial.corridorShift
                  ? `${contextual.territorial.corridorShift.from} → ${contextual.territorial.corridorShift.to}`
                  : 'Estável'}
              </dd>
            </dl>
            {contextual.territorial.limitation ? (
              <p className="border-t border-slate-800 pt-2 text-[11px] text-amber-300">
                Limitação: {contextual.territorial.limitation}
              </p>
            ) : null}
          </div>

          <div className="rounded border border-slate-800 bg-[#090D12] p-4 lg:col-span-7 space-y-3 text-xs">
            <div className="font-semibold text-white">
              Ocupação acumulada por terços e corredores (eventos com coordenadas)
            </div>
            <div className="grid gap-4 sm:grid-cols-2 font-[family-name:var(--font-mono)] tabular-nums">
              <div>
                <div className="mb-1.5 font-[family-name:var(--font-sans)] font-medium text-cyan-300">
                  {metadata.homeTeam.shortCode} · Zonas / Corredores
                </div>
                <div className="space-y-1 text-slate-300">
                  <div>
                    Def {contextual.territorial.zoneOccupancy.home.Defesa} · Meio{' '}
                    {contextual.territorial.zoneOccupancy.home.Meio} · Terço Fin{' '}
                    {contextual.territorial.zoneOccupancy.home['Terço Final']}
                  </div>
                  <div className="text-slate-400">
                    Esq {contextual.territorial.corridorOccupancy.home.Esquerda} · Cen{' '}
                    {contextual.territorial.corridorOccupancy.home.Centro} · Dir{' '}
                    {contextual.territorial.corridorOccupancy.home.Direita}
                  </div>
                </div>
              </div>
              <div>
                <div className="mb-1.5 font-[family-name:var(--font-sans)] font-medium text-rose-300">
                  {metadata.awayTeam.shortCode} · Zonas / Corredores
                </div>
                <div className="space-y-1 text-slate-300">
                  <div>
                    Def {contextual.territorial.zoneOccupancy.away.Defesa} · Meio{' '}
                    {contextual.territorial.zoneOccupancy.away.Meio} · Terço Fin{' '}
                    {contextual.territorial.zoneOccupancy.away['Terço Final']}
                  </div>
                  <div className="text-slate-400">
                    Esq {contextual.territorial.corridorOccupancy.away.Esquerda} · Cen{' '}
                    {contextual.territorial.corridorOccupancy.away.Centro} · Dir{' '}
                    {contextual.territorial.corridorOccupancy.away.Direita}
                  </div>
                </div>
              </div>
            </div>
            <div className="border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
              Trajetórias plotadas no campo acima:{' '}
              {contextual.territorial.sequencePaths
                .filter((p) => p.points.length > 0)
                .map((p) => `${p.sequenceId} (${p.points.length} pts)`)
                .join(' · ') || 'Sem coordenadas disponíveis para plotagem.'}
            </div>
          </div>
        </div>
      ) : null}

      {/* D. Padrões táticos */}
      {activeTab === 'patterns' ? (
        <div className="space-y-2.5">
          {contextual.patterns.length === 0 ? (
            <p className="text-xs text-slate-400">
              Nenhum padrão tático avaliado até este momento.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {[...contextual.patterns].reverse().slice(0, 8).map((pat) => (
                <div
                  key={pat.patternId}
                  className="rounded border border-slate-800 bg-[#090D12] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[family-name:var(--font-mono)] font-semibold text-white">
                      {pat.patternType}
                    </span>
                    <span
                      className={`font-[family-name:var(--font-mono)] text-[11px] font-semibold ${
                        pat.classificationStatus === 'CONFIRMED'
                          ? 'text-lime-400'
                          : pat.classificationStatus === 'PROBABLE'
                            ? 'text-cyan-300'
                            : pat.classificationStatus === 'INCONCLUSIVE'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                      }`}
                    >
                      {pat.classificationStatus} · {pat.confidence} (
                      {Math.round(pat.confidenceScore * 100)}%)
                    </span>
                  </div>
                  <div className="text-slate-300">
                    {pat.teamName} · {pat.category} · {pat.startTimestamp}–{pat.endTimestamp}
                  </div>
                  <p className="text-[11px] text-slate-400">{pat.evidence.confidenceBasis}</p>
                  <div className="font-[family-name:var(--font-mono)] text-[11px] text-slate-500">
                    Eventos: {pat.eventReferences.join(', ')}
                    {pat.sequenceId ? ` · ${pat.sequenceId}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* E. Memória contextual */}
      {activeTab === 'memory' ? (
        <div className="space-y-4 text-xs">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded border border-slate-800 bg-[#090D12] p-3.5 lg:col-span-5 space-y-2">
              <div className="font-semibold text-white">Comparação entre equipes</div>
              <p className="font-[family-name:var(--font-mono)] text-[11px] tabular-nums text-cyan-300">
                {contextual.memory.teamComparison.summary}
              </p>
              <div className="border-t border-slate-800 pt-2">
                <div className="font-semibold text-slate-200 mb-1">
                  Jogadores recorrentes confirmados
                </div>
                {contextual.memory.recurrentPlayers.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Nenhum atleta acumulou múltiplas ações ofensivas ainda.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {contextual.memory.recurrentPlayers.map((rp) => (
                      <li
                        key={rp.athleteId}
                        className="flex items-center justify-between text-slate-300"
                      >
                        <span>
                          {rp.athleteName} ({rp.teamName})
                        </span>
                        <span className="font-[family-name:var(--font-mono)] tabular-nums text-lime-300">
                          {rp.offensiveActions} ofens. / {rp.sequenceIds.length} seq.
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="rounded border border-slate-800 bg-[#090D12] p-3.5 lg:col-span-7 space-y-2">
              <div className="font-semibold text-white">
                Registros de memória (Fatos, Tendências, Hipóteses e Não confirmados)
              </div>
              {contextual.memory.items.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Aguardando eventos relevantes para consolidar memória contextual.
                </p>
              ) : (
                <ul className="max-h-56 divide-y divide-slate-800/70 overflow-y-auto">
                  {[...contextual.memory.items].reverse().map((item) => (
                    <li key={item.id} className="py-2 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[11px]">
                        <span
                          className={
                            item.category === 'HIPOTESE_INTERPRETATIVA'
                              ? 'text-amber-300'
                              : item.category === 'NAO_CONFIRMADO'
                                ? 'text-rose-300'
                                : item.category === 'PADRAO_DETECTADO'
                                  ? 'text-lime-300'
                                  : 'text-cyan-300'
                          }
                        >
                          {item.category}
                        </span>
                        <span className="text-slate-500">
                          {item.scope}
                          {item.isStale ? ' · SUPERADO' : ''} · v{item.stateVersion} ·{' '}
                          {item.sourceEventIds.join(', ')}
                        </span>
                      </div>
                      <p className="text-slate-200">{item.statement}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* F. Comentários contextualizados & Evidências */}
      {activeTab === 'commentary' ? (
        <div className="space-y-3 text-xs">
          {!orchestration ? (
            <p className="text-slate-400">
              Avance para ao menos 1 evento para visualizar a rastreabilidade dos comentários.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-[#090D12] px-3.5 py-2 font-[family-name:var(--font-mono)] text-[11px]">
                <span className="text-slate-300">
                  ORION · Necessidade editorial:{' '}
                  <strong className="text-cyan-300">
                    {orchestration.commentaryNecessity ?? 'RECOMENDADO'}
                  </strong>
                </span>
                <span className="text-slate-400">
                  Aprovados: {orchestration.factCheckSummary.verifiedCount}/
                  {orchestration.turns.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {orchestration.turns.map((turn) => {
                  const ttsQueued = queuedCueIds.has(`tts-${turn.id}`);
                  return (
                    <div
                      key={turn.id}
                      className="rounded border border-slate-800 bg-[#090D12] p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-white">{turn.agentLabel}</span>
                        <div className="flex items-center gap-3 font-[family-name:var(--font-mono)] text-[11px]">
                          <span
                            className={
                              turn.factCheck.verified ? 'text-lime-400' : 'text-rose-400'
                            }
                          >
                            FACTCHECK: {turn.factCheck.verified ? 'APROVADO' : 'BLOQUEADO'}
                          </span>
                          <span className={ttsQueued ? 'text-cyan-300' : 'text-slate-500'}>
                            TTS: {ttsQueued ? 'Na fila de voz' : 'Retido'}
                          </span>
                        </div>
                      </div>
                      <p className="text-slate-200">{turn.text}</p>
                      <div className="font-[family-name:var(--font-mono)] text-[11px] text-slate-400">
                        Origem: {turn.contextOrigin ?? 'Evento individual'}
                        {turn.evidence
                          ? ` · Evidência ${turn.evidence.evidenceId} (${turn.evidence.classificationRule}) · Conf. ${turn.evidence.confidence}`
                          : ''}
                      </div>
                      {!turn.factCheck.verified ? (
                        <div className="text-[11px] text-amber-300">
                          Motivo FACTCHECK: {turn.factCheck.notes}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
