import { useCallback, useState } from 'react';
import {
  createInitialMatchSimulation,
  simulateNextMatchEvent,
  type MatchSimulationState,
  type SimulationScenarioKind,
} from '../domain/simulation/matchSimulator';

export function useMatchSimulation() {
  const [simulation, setSimulation] = useState<MatchSimulationState>(() =>
    createInitialMatchSimulation(),
  );

  const triggerEvent = useCallback((scenario: SimulationScenarioKind = 'auto') => {
    setSimulation((prev) => simulateNextMatchEvent(prev, scenario));
  }, []);

  const resetSimulation = useCallback(() => {
    setSimulation(createInitialMatchSimulation());
  }, []);

  return {
    simulation,
    triggerEvent,
    resetSimulation,
  };
}
