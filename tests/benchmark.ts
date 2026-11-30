import { performance } from 'node:perf_hooks';
import { MultiAgentOrchestrator } from '../server/core/agents/orchestrator.js';
import { BroadcastSyncEngine } from '../server/core/broadcast/broadcastSyncEngine.js';
import { createInitialMatchState } from '../server/core/canonical/models.js';
import { ContextualNarrativeMemory } from '../server/core/contextual/narrativeMemory.js';
import { TacticalPatternDetectionEngine } from '../server/core/contextual/patternEngine.js';
import { PossessionIntelligenceEngine } from '../server/core/contextual/possessionEngine.js';
import { EventSequenceEngine } from '../server/core/contextual/sequenceEngine.js';
import { TerritorialIntelligenceEngine } from '../server/core/contextual/territorialEngine.js';
import { EventEngine } from '../server/core/events/eventEngine.js';
import {
  HISTORICAL_TEST_MATCH_METADATA,
  HISTORICAL_TEST_RAW_FEED,
} from '../server/core/feeds/historicalTestFeed.js';
import { SportsIntelligenceEngine } from '../server/core/intelligence/intelligenceEngine.js';
import { MatchStateEngine } from '../server/core/state/matchStateEngine.js';
import { TTSService } from '../server/core/tts/ttsService.js';
import type { ContextualIntelligenceSnapshot } from '../src/types/intelligence.js';

function stats(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / sorted.length;
  const median = sorted[Math.floor(sorted.length / 2)];
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  const max = sorted[sorted.length - 1];
  return {
    n: samples.length,
    meanMs: Number(mean.toFixed(4)),
    medianMs: Number(median.toFixed(4)),
    p95Ms: Number(p95.toFixed(4)),
    maxMs: Number(max.toFixed(4)),
  };
}

const META = HISTORICAL_TEST_MATCH_METADATA;
const ITERATIONS = 100;

const ingestTimes: number[] = [];
const stateTimes: number[] = [];
const possessionTimes: number[] = [];
const sequenceTimes: number[] = [];
const territorialTimes: number[] = [];
const patternTimes: number[] = [];
const memoryTimes: number[] = [];
const intelTimes: number[] = [];
const orchTimes: number[] = [];
const factTimes: number[] = [];
const ttsQueueTimes: number[] = [];
const broadcastTimes: number[] = [];

for (let i = 0; i < ITERATIONS; i++) {
  const eventEngine = new EventEngine(META);
  const stateEngine = new MatchStateEngine(META);
  const possessionEngine = new PossessionIntelligenceEngine(META);
  const sequenceEngine = new EventSequenceEngine(META);
  const territorialEngine = new TerritorialIntelligenceEngine(META);
  const patternEngine = new TacticalPatternDetectionEngine(META);
  const narrativeMemory = new ContextualNarrativeMemory(META);
  const intelEngine = new SportsIntelligenceEngine(META);
  const orchestrator = new MultiAgentOrchestrator(META);
  const ttsService = new TTSService();
  const broadcastSync = new BroadcastSyncEngine(META);

  const t0 = performance.now();
  const { accepted } = eventEngine.ingestBatch(HISTORICAL_TEST_RAW_FEED);
  const t1 = performance.now();
  ingestTimes.push(t1 - t0);

  let prev = createInitialMatchState(META);
  let curr = prev;
  for (let idx = 0; idx < 4; idx++) {
    prev = curr;
    curr = stateEngine.applyEvent(prev, accepted[idx]);
    const pRes = possessionEngine.update(accepted[idx], curr);
    const sRes = sequenceEngine.update(
      accepted[idx],
      curr,
      pRes.currentEventPossession ?? pRes.activePossession,
    );
    const terr = territorialEngine.analyze(
      accepted[idx],
      curr.stateVersion,
      sequenceEngine.getSequences(),
      sequenceEngine.getSequenceEventsMap(),
    );
    const patRes = patternEngine.detect({
      event: accepted[idx],
      nextState: curr,
      territorial: terr,
      currentSequence: sRes.currentSequence,
      closedSequence: sRes.closedSequence,
      possessionHistory: pRes.possessionHistory,
      activePossession: pRes.activePossession,
    });
    narrativeMemory.update({
      event: accepted[idx],
      nextState: curr,
      territorial: terr,
      activeSequence: sRes.currentSequence,
      closedSequence: sRes.closedSequence,
      activePossession: pRes.activePossession,
      newlyEvaluatedPatterns: patRes.newlyEvaluated,
    });
  }

  const ev = accepted[4]; // Evento de gol aos 19:08
  const tState0 = performance.now();
  prev = curr;
  curr = stateEngine.applyEvent(prev, ev);
  stateTimes.push(performance.now() - tState0);

  const tPos0 = performance.now();
  const posRes = possessionEngine.update(ev, curr);
  possessionTimes.push(performance.now() - tPos0);

  const tSeq0 = performance.now();
  const seqRes = sequenceEngine.update(
    ev,
    curr,
    posRes.currentEventPossession ?? posRes.activePossession,
  );
  sequenceTimes.push(performance.now() - tSeq0);

  const tTerr0 = performance.now();
  const territorial = territorialEngine.analyze(
    ev,
    curr.stateVersion,
    sequenceEngine.getSequences(),
    sequenceEngine.getSequenceEventsMap(),
  );
  territorialTimes.push(performance.now() - tTerr0);

  const tPat0 = performance.now();
  const patRes = patternEngine.detect({
    event: ev,
    nextState: curr,
    territorial,
    currentSequence: seqRes.currentSequence,
    closedSequence: seqRes.closedSequence,
    possessionHistory: posRes.possessionHistory,
    activePossession: posRes.activePossession,
  });
  patternTimes.push(performance.now() - tPat0);

  const tMem0 = performance.now();
  const memory = narrativeMemory.update({
    event: ev,
    nextState: curr,
    territorial,
    activeSequence: seqRes.currentSequence,
    closedSequence: seqRes.closedSequence,
    activePossession: posRes.activePossession,
    newlyEvaluatedPatterns: patRes.newlyEvaluated,
  });
  memoryTimes.push(performance.now() - tMem0);

  const contextualSnapshot: ContextualIntelligenceSnapshot = {
    activePossession: posRes.activePossession,
    possessionHistory: posRes.possessionHistory,
    activeSequence: seqRes.currentSequence,
    sequences: sequenceEngine.getSequences(),
    territorial,
    patterns: patRes.allPatterns,
    memory,
    evidences: [territorial.evidence],
  };

  const tIntel0 = performance.now();
  const brief = intelEngine.analyzeTransition(prev, ev, curr, contextualSnapshot);
  intelTimes.push(performance.now() - tIntel0);

  const tOrch0 = performance.now();
  const bundle = orchestrator.orchestrateDeterministic(ev, curr, brief, contextualSnapshot);
  orchTimes.push(performance.now() - tOrch0);

  const tFact0 = performance.now();
  for (const u of bundle.turns) {
    orchestrator.verifyUtterance(u.text, curr, ev, contextualSnapshot);
  }
  factTimes.push(performance.now() - tFact0);

  const tQueue0 = performance.now();
  const queue = ttsService.buildTtsQueue(bundle);
  ttsQueueTimes.push(performance.now() - tQueue0);

  const tBroadcast0 = performance.now();
  broadcastSync.composeFrame(curr, bundle, queue);
  broadcastTimes.push(performance.now() - tBroadcast0);
}

console.log(
  JSON.stringify(
    {
      environment: `Node ${process.version} (${process.platform}/${process.arch})`,
      iterations: ITERATIONS,
      note: 'Medições locais incrementais determinísticas sem chamadas externas Gemini.',
      stages: {
        eventIngestionBatch18: stats(ingestTimes),
        stateProcessingTransition: stats(stateTimes),
        possessionUpdate: stats(possessionTimes),
        sequenceFormation: stats(sequenceTimes),
        territorialAnalysis: stats(territorialTimes),
        patternDetection: stats(patternTimes),
        contextualMemoryUpdate: stats(memoryTimes),
        intelligenceAnalysis: stats(intelTimes),
        agentOrchestrationContextual: stats(orchTimes),
        contextualFactcheck3Utterances: stats(factTimes),
        ttsQueueBuild: stats(ttsQueueTimes),
        broadcastSyncCompose: stats(broadcastTimes),
      },
    },
    null,
    2,
  ),
);
