import type { LabStates, World, Snapshot } from '../core-model/types';
import { createClockForLab } from './clock';
import { SeededPRNG } from './prng';
import { stepCitySimulation } from '../modules/city/cityModel';
import { stepMechanics, solveDcCircuit } from '../modules/physics/physicsModel';
import { stepAgentCooperation, stepCellularAutomaton, stepMarkovChain, stepSirModel, stepLotkaVolterra, stepThresholdNetwork, type PatternsLabState } from '../modules/patterns/patternsModel';

export function worldMetrics({city, patterns, physics}: LabStates): Record<string, number> {
  return {
    city_budget: Math.round(city.municipalBudget),
    city_collection_pct: city.collectionRate * 100,
    city_quality_pct: city.avgServiceQuality,
    patterns_coop_pct: patterns.cooperation.cooperationRate * 100,
    physics_total_energy_J: physics.mechanics.totalEnergyJ,
    physics_current_A: physics.circuits.lastSolve.totalCurrentA,
  };
}

function generator(seed: number, position?: number) {
  const random = new SeededPRNG(seed);
  if (position !== undefined) random.setState(position);
  return random;
}

export function advanceCity(city: LabStates['city'], seed: number, count: number) {
  const random = generator(seed, city.prngState);
  for (let i = 0; i < count; i++) city = stepCitySimulation(city, random);
  return city;
}

export function advancePatterns(state: PatternsLabState, seed: number, count: number) {
  const next = { ...state };
  const random = generator(seed, state.cooperation.prngState);
  for (let i = 0; i < count; i++) {
    switch (state.activeModel) {
      case 'cellular_automaton': next.cellular = stepCellularAutomaton(next.cellular); break;
      case 'markov_chain': next.markov = stepMarkovChain(next.markov); break;
      case 'lotka_volterra': next.lotkaVolterra = stepLotkaVolterra(next.lotkaVolterra); break;
      case 'sir_epidemic': next.sir = stepSirModel(next.sir); break;
      case 'agent_cooperation': next.cooperation = stepAgentCooperation(next.cooperation, random); break;
      case 'threshold_network': next.thresholdNet = stepThresholdNetwork(next.thresholdNet); break;
    }
  }
  return next;
}

export function canAdvance(world: World) {
  return world.activeLab === 'city' ||
    (world.activeLab === 'physics' && world.labStates.physics.activeDomain === 'mechanics') ||
    (world.activeLab === 'patterns' && !['bayes_update', 'monte_carlo', 'logistic_map'].includes(world.labStates.patterns.activeModel));
}

export function advanceWorld(world: World): World {
  const labs = { ...world.labStates };
  if (!canAdvance(world)) return world;
  if (world.activeLab === 'city') labs.city = advanceCity(labs.city, world.seed, 1);
  if (world.activeLab === 'physics') labs.physics = { ...labs.physics, mechanics: stepMechanics(labs.physics.mechanics, 1) };
  if (world.activeLab === 'patterns') labs.patterns = advancePatterns(labs.patterns, world.seed, 1);
  return { ...world, labStates: labs, updatedAt: new Date().toISOString() };
}

export function worldClock(world: World) {
  const { city, patterns: p, physics, epochs, ideas } = world.labStates;
  const steps = { cellular_automaton: p.cellular.stepCount, markov_chain: p.markov.stepCount, sir_epidemic: p.sir.series.at(-1)?.step ?? 0,
    lotka_volterra: p.lotkaVolterra.series.at(-1)?.step ?? 0, agent_cooperation: p.cooperation.stepCount, threshold_network: p.thresholdNet.stepCount,
    bayes_update: p.bayes.evidenceHistory.length, monte_carlo: p.monteCarlo.repeats, logistic_map: p.logistic.steps };
  const value = {city: city.month, physics: physics.mechanics.timeS, epochs: epochs.selectedYear, ideas: ideas.versions.length,
    'ai-school': world.labStates['ai-school'].attempts.length, patterns: steps[p.activeModel]}[world.activeLab];
  const clock = createClockForLab(world.activeLab, value);
  clock.tickCount = Math.round(value / (world.activeLab === 'physics' ? physics.mechanics.dt : 1));
  return clock;
}

export function captureWorld(world: World, label: string): Snapshot {
  return { id: crypto.randomUUID(), branchId: world.activeBranchId, label, createdAt: new Date().toISOString(),
    clock: worldClock(world), seed: world.seed, prngState: (world.activeLab === 'patterns' ? world.labStates.patterns.cooperation.prngState : world.labStates.city.prngState) ?? world.seed,
    labId: world.activeLab, state: structuredClone(world.labStates), metricsSummary: worldMetrics(world.labStates) };
}

export function restoreWorld(world: World, snapshot: Snapshot): World {
  const saved = structuredClone(snapshot.state) as LabStates | LabStates['city'];
  // Version 1.0 initial snapshots contain only the city. Keep other labs intact.
  const labStates = 'city' in saved ? saved : { ...world.labStates, city: saved };
  return { ...world, seed: snapshot.seed, labStates, activeBranchId: snapshot.branchId, activeLab: snapshot.labId, updatedAt: new Date().toISOString() };
}

export function compareParameter(world: World, alternative: number) {
  const lab = world.activeLab;
  if (!Number.isFinite(alternative) || alternative <= 0 || (lab !== 'city' && lab !== 'physics')) throw new Error('Введите положительное значение параметра.');
  const baseline = captureWorld(world, 'Общая исходная точка');
  const base = lab === 'city' ? world.labStates.city.parameters.utilityTariff : world.labStates.physics.circuits.r1Ohm;
  const unit = lab === 'city' ? 'тариф' : 'R₁, Ом';
  const branches = world.branches.map(b => b.id === world.activeBranchId ? {...b,snapshots:[...b.snapshots,baseline]} : b);
  let selected = world;
  for (const [index, value] of [base, alternative].entries()) {
    const run = restoreWorld(world, baseline);
    const id = crypto.randomUUID();
    run.activeBranchId = id;
    if (lab === 'city') {
      const city = run.labStates.city;
      city.parameters.utilityTariff = value;
      run.labStates.city = advanceCity(city, run.seed, 6);
    } else {
      const circuit = run.labStates.physics.circuits;
      circuit.r1Ohm = value;
      circuit.lastSolve = solveDcCircuit(circuit.topology, circuit.switchClosed, circuit.emfV, circuit.internalROhm, value, circuit.r2Ohm, circuit.r3Ohm);
    }
    branches.push({id, name: `${index ? 'Опыт' : 'Контроль'}: ${unit} = ${value}`, createdAt: new Date().toISOString(),
      parentBranchId: world.activeBranchId, createdFromSnapshotId: baseline.id, description:'Сравнение одного параметра',
      snapshots:[{...baseline, id:crypto.randomUUID(),branchId:id}, captureWorld(run, 'Результат опыта')]});
    selected = run;
  }
  return { world: {...selected, branches}, controlId: branches[branches.length-2].id };
}
