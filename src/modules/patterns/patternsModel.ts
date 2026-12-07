import { compileExpression, evaluateAst } from '../../simulation/expressionEngine';
import { summarizeMonteCarlo, type MonteCarloSummary } from '../../simulation/experimentEngine';
import { SeededPRNG } from '../../simulation/prng';

export type PatternModelKind =
  | 'cellular_automaton'
  | 'markov_chain'
  | 'bayes_update'
  | 'monte_carlo'
  | 'logistic_map'
  | 'lotka_volterra'
  | 'sir_epidemic'
  | 'agent_cooperation'
  | 'threshold_network';

export interface CellularAutomatonState {
  rows: number;
  cols: number;
  grid: number[][]; // 0 or 1
  birthDigits: number[];
  surviveDigits: number[];
  stepCount: number;
  aliveCount: number;
  densityHistory: Array<{ step: number; alive: number; density: number }>;
  customFilterFormula: string; // Безопасная формула от n (соседи) и self (0/1)
  useCustomFormula: boolean;
}

export interface MarkovChainState {
  states: string[];
  matrix: number[][]; // row-stochastic: sum_j matrix[i][j] === 1
  distribution: number[]; // current probability distribution
  stepCount: number;
  history: Array<{ step: number; distribution: number[] }>;
  absorbingIndices: number[];
  stationaryApprox: number[] | null;
}

export interface BayesHypothesis {
  id: string;
  label: string;
  prior: number;
  likelihoodPos: number; // P(E+ | H)
  likelihoodNeg: number; // P(E- | H)
}

export interface BayesState {
  hypotheses: BayesHypothesis[];
  evidenceHistory: Array<{ step: number; evidence: '+' | '-'; posteriors: number[] }>;
}

export interface MonteCarloState {
  observed?: number[];
  repeats: number;
  sampleSize: number;
  trueMean: number;
  trueStd: number;
  samples: number[];
  histogram: Array<{ binLabel: string; count: number; from: number; to: number }>;
  summary: MonteCarloSummary | null;
}

export interface LogisticState {
  r: number;
  x0: number;
  steps: number;
  series: Array<{ step: number; x: number }>;
  bifurcation: Array<{ r: number; xs: number[] }>;
}

export interface LotkaVolterraState {
  alpha: number;
  beta: number;
  delta: number;
  gamma: number;
  dt: number;
  prey: number;
  predator: number;
  series: Array<{ step: number; t: number; prey: number; predator: number }>;
}

export interface SirState {
  totalN: number;
  beta: number;
  gamma: number;
  dt: number;
  S: number;
  I: number;
  R: number;
  series: Array<{ step: number; t: number; S: number; I: number; R: number }>;
}

export interface CoopAgent {
  id: number;
  strategy: 'cooperate' | 'defect' | 'tit_for_tat';
  score: number;
  lastCooperated: boolean;
}

export interface AgentCoopState {
  prngState?: number;
  agents: CoopAgent[];
  temptation: number; // T = 5
  reward: number; // R = 3
  punishment: number; // P = 1
  sucker: number; // S = 0
  cooperationRate: number;
  stepCount: number;
  history: Array<{ step: number; cooperationRate: number; coopCount: number; tftCount: number; defectCount: number }>;
}

export interface ThresholdNode {
  id: number;
  label: string;
  threshold: number; // 0..1
  active: boolean;
  neighbors: number[];
}

export interface ThresholdNetworkState {
  nodes: ThresholdNode[];
  stepCount: number;
  activeCount: number;
  history: Array<{ step: number; activeCount: number; activeShare: number }>;
}

export interface PatternsLabState {
  activeModel: PatternModelKind;
  seed: number;
  customFormulaCheck: string;
  cellular: CellularAutomatonState;
  markov: MarkovChainState;
  bayes: BayesState;
  monteCarlo: MonteCarloState;
  logistic: LogisticState;
  lotkaVolterra: LotkaVolterraState;
  sir: SirState;
  cooperation: AgentCoopState;
  thresholdNet: ThresholdNetworkState;
}

export interface PatternPreset {
  id: string;
  title: string;
  model: PatternModelKind;
  description: string;
}

export const PATTERN_PRESETS: PatternPreset[] = [
  {
    id: 'ca_order',
    title: '1. Возникновение порядка из локальных правил (Жизнь B3/S23)',
    model: 'cellular_automaton',
    description: 'Клеточный автомат с планером и случайным посевом; можно менять правила рождения/выживания и формулу.',
  },
  {
    id: 'markov_absorbing',
    title: '2. Марковская цепь с поглощающими состояниями',
    model: 'markov_chain',
    description: 'Переходы между 4 состояниями (включая поглощающее), проверка нормировки строк и распределений.',
  },
  {
    id: 'bayes_belief',
    title: '3. Байесовское изменение убеждения',
    model: 'bayes_update',
    description: 'Дискретные гипотезы с наглядной нормировкой апостериорного распределения при поступлении свидетельств.',
  },
  {
    id: 'mc_bootstrap',
    title: '4. Доверительный интервал методом повторных выборок (Монте-Карло)',
    model: 'monte_carlo',
    description: 'Генерация повторных выборок по seed, гистограмма оценок и 95% ДИ.',
  },
  {
    id: 'sir_model',
    title: '5. Эпидемиологическая SIR-схема',
    model: 'sir_epidemic',
    description: 'Численное интегрирование РК4 с сохранением S + I + R = N и измерением пика заболеваемости.',
  },
  {
    id: 'agent_coop',
    title: '6. Эволюция сотрудничества у агентов',
    model: 'agent_cooperation',
    description: 'Итерированная игра агентов (Кооператор / Око за око / Отступник) с эволюцией долей стратегий.',
  },
  {
    id: 'logistic_bifurcation',
    title: '7. Бифуркация логистического отображения',
    model: 'logistic_map',
    description: 'Переход от устойчивой точки к периодичности и детерминированному хаосу при изменении параметра r.',
  },
];

export function createInitialPatternsState(seed = 1337): PatternsLabState {
  const prng = new SeededPRNG(seed);

  // 1. Cellular Automaton (24x32) with Glider + sparse random field
  const rows = 20;
  const cols = 28;
  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0));
  // Glider
  const glider = [
    [1, 2],
    [2, 3],
    [3, 1],
    [3, 2],
    [3, 3],
  ];
  for (const [r, c] of glider) grid[r][c] = 1;
  for (let r = 6; r < rows - 2; r++) {
    for (let c = 6; c < cols - 2; c++) {
      if (prng.bernoulli(0.22)) grid[r][c] = 1;
    }
  }
  const aliveInit = grid.flat().reduce((a, b) => a + b, 0);

  // 2. Markov chain (4 states, state 3 absorbing)
  const markovMatrix = [
    [0.5, 0.35, 0.15, 0.0],
    [0.2, 0.4, 0.25, 0.15],
    [0.05, 0.25, 0.4, 0.3],
    [0.0, 0.0, 0.0, 1.0],
  ];
  const initDist = [1, 0, 0, 0];

  // 3. Bayes
  const bayesHypotheses: BayesHypothesis[] = [
    { id: 'h1', label: 'H1: Причина — редкая неисправность (база 10%)', prior: 0.1, likelihoodPos: 0.9, likelihoodNeg: 0.1 },
    { id: 'h2', label: 'H2: Причина — плановая нагрузка (база 60%)', prior: 0.6, likelihoodPos: 0.25, likelihoodNeg: 0.75 },
    { id: 'h3', label: 'H3: Случайный шум датчика (база 30%)', prior: 0.3, likelihoodPos: 0.15, likelihoodNeg: 0.85 },
  ];

  // 4. Monte Carlo
  const mcState = runMonteCarloPatterns(seed, 200, 30, 50, 12);

  // 5. Logistic
  const logistic = computeLogistic(3.72, 0.25, 60);

  // 6. Lotka-Volterra
  const lv: LotkaVolterraState = {
    alpha: 0.9,
    beta: 0.04,
    delta: 0.015,
    gamma: 0.6,
    dt: 0.05,
    prey: 40,
    predator: 12,
    series: [{ step: 0, t: 0, prey: 40, predator: 12 }],
  };

  // 7. SIR
  const sir: SirState = {
    totalN: 1000,
    beta: 0.35,
    gamma: 0.12,
    dt: 0.25,
    S: 990,
    I: 10,
    R: 0,
    series: [{ step: 0, t: 0, S: 990, I: 10, R: 0 }],
  };

  // 8. Agent Cooperation (30 agents)
  const strategies: CoopAgent['strategy'][] = ['cooperate', 'tit_for_tat', 'defect'];
  const agents: CoopAgent[] = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    strategy: strategies[i % 3],
    score: 0,
    lastCooperated: i % 3 !== 2,
  }));

  // 9. Threshold network (12 nodes ring + shortcuts)
  const nodes: ThresholdNode[] = Array.from({ length: 12 }, (_, i) => ({
    id: i,
    label: `Узел ${i + 1}`,
    threshold: i < 2 ? 0.0 : Number((0.2 + ((i * 7) % 5) * 0.12).toFixed(2)),
    active: i < 2,
    neighbors: [(i + 1) % 12, (i + 11) % 12, (i + 4) % 12],
  }));

  return {
    activeModel: 'cellular_automaton',
    seed,
    customFormulaCheck: '(self == 1 && (n == 2 || n == 3)) || (self == 0 && n == 3)',
    cellular: {
      rows,
      cols,
      grid,
      birthDigits: [3],
      surviveDigits: [2, 3],
      stepCount: 0,
      aliveCount: aliveInit,
      densityHistory: [{ step: 0, alive: aliveInit, density: Number((aliveInit / (rows * cols)).toFixed(4)) }],
      customFilterFormula: '(self == 1 && (n == 2 || n == 3)) || (self == 0 && n == 3)',
      useCustomFormula: false,
    },
    markov: {
      states: ['Норма', 'Нагрузка', 'Деградация', 'Отказ (поглощ.)'],
      matrix: markovMatrix,
      distribution: [...initDist],
      stepCount: 0,
      history: [{ step: 0, distribution: [...initDist] }],
      absorbingIndices: detectAbsorbingStates(markovMatrix),
      stationaryApprox: computeStationaryDistribution(markovMatrix),
    },
    bayes: {
      hypotheses: bayesHypotheses,
      evidenceHistory: [{ step: 0, evidence: '+', posteriors: bayesHypotheses.map((h) => h.prior) }],
    },
    monteCarlo: mcState,
    logistic,
    lotkaVolterra: lv,
    sir,
    cooperation: {
      agents,
      temptation: 5,
      reward: 3,
      punishment: 1,
      sucker: 0,
      cooperationRate: 0.6667,
      stepCount: 0,
      history: [{ step: 0, cooperationRate: 0.6667, coopCount: 10, tftCount: 10, defectCount: 10 }],
    },
    thresholdNet: {
      nodes,
      stepCount: 0,
      activeCount: 2,
      history: [{ step: 0, activeCount: 2, activeShare: Number((2 / 12).toFixed(4)) }],
    },
  };
}

export function stepCellularAutomaton(ca: CellularAutomatonState): CellularAutomatonState {
  const { rows, cols, grid, birthDigits, surviveDigits, useCustomFormula, customFilterFormula } = ca;
  const nextGrid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0));
  let alive = 0;

  const ast = useCustomFormula ? compileExpression(customFilterFormula) : null;
  // There are only 18 distinct inputs for a Moore neighbourhood.
  const rule = ast ? Array.from({ length: 18 }, (_, index) => {
    const value = evaluateAst(ast, { self: Math.floor(index / 9), n: index % 9 });
    if (!Number.isFinite(value)) throw new Error('Формула КА дала неопределённое значение.');
    return Number(value !== 0);
  }) : null;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let neighbors = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = (r + dr + rows) % rows;
          const nc = (c + dc + cols) % cols;
          neighbors += grid[nr][nc];
        }
      }
      const self = grid[r][c];
      let nextVal = 0;
      if (rule) {
        nextVal = rule[self * 9 + neighbors];
      } else {
        if (self === 1) {
          nextVal = surviveDigits.includes(neighbors) ? 1 : 0;
        } else {
          nextVal = birthDigits.includes(neighbors) ? 1 : 0;
        }
      }
      nextGrid[r][c] = nextVal;
      alive += nextVal;
    }
  }

  const stepCount = ca.stepCount + 1;
  return {
    ...ca,
    grid: nextGrid,
    stepCount,
    aliveCount: alive,
    densityHistory: [
      ...ca.densityHistory.slice(-200),
      { step: stepCount, alive, density: Number((alive / (rows * cols)).toFixed(4)) },
    ],
  };
}

export function normalizeMarkovRow(row: number[]): number[] {
  const sum = row.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 0) {
    return row.map((_, idx) => (idx === 0 ? 1 : 0));
  }
  const normalized = row.map((v) => Math.max(0, v) / sum);
  // Коррекция ошибки округления в последний ненулевой элемент, чтобы сумма строго = 1
  const diff = 1 - normalized.reduce((a, b) => a + b, 0);
  const lastNonZero = normalized.reduce((acc, v, i) => (v > 0 ? i : acc), 0);
  normalized[lastNonZero] = Number((normalized[lastNonZero] + diff).toFixed(10));
  return normalized;
}

export function detectAbsorbingStates(matrix: number[][]): number[] {
  const res: number[] = [];
  for (let i = 0; i < matrix.length; i++) {
    if (Math.abs(matrix[i][i] - 1) < 1e-9) {
      res.push(i);
    }
  }
  return res;
}

export function computeStationaryDistribution(matrix: number[][], iters = 120): number[] | null {
  const n = matrix.length;
  if (n === 0) return null;
  let dist = Array.from({ length: n }, () => 1 / n);
  for (let k = 0; k < iters; k++) {
    const next = Array.from({ length: n }, () => 0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        next[j] += dist[i] * matrix[i][j];
      }
    }
    // A lazy chain has the same stationary distributions and removes periodic oscillation.
    dist = next.map((v, i) => (v + dist[i]) / 2);
  }
  if (dist.some((v, j) => Math.abs(dist.reduce((s, p, i) => s + p * matrix[i][j], 0) - v) > 1e-6)) return null;
  return dist.map((v) => Number(v.toFixed(6)));
}

export function stepMarkovChain(mc: MarkovChainState): MarkovChainState {
  const n = mc.matrix.length;
  const nextDist = Array.from({ length: n }, () => 0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      nextDist[j] += mc.distribution[i] * mc.matrix[i][j];
    }
  }
  // Нормировка для исключения накопления floating-point дрейфа
  const sum = nextDist.reduce((a, b) => a + b, 0);
  const normalized = nextDist.map((v) => v / (sum || 1));
  const stepCount = mc.stepCount + 1;
  return {
    ...mc,
    distribution: normalized,
    stepCount,
    history: [...mc.history.slice(-100), { step: stepCount, distribution: normalized }],
  };
}

export function updateBayesWithEvidence(state: BayesState, evidence: '+' | '-'): BayesState {
  const unnormalized = state.hypotheses.map((h) => {
    const likelihood = evidence === '+' ? h.likelihoodPos : h.likelihoodNeg;
    return h.prior * likelihood;
  });
  const marginal = unnormalized.reduce((a, b) => a + b, 0);
  if (marginal <= 1e-12) {
    return state;
  }
  const nextHypotheses = state.hypotheses.map((h, i) => ({
    ...h,
    prior: unnormalized[i] / marginal,
  }));
  const step = state.evidenceHistory.length;
  return {
    hypotheses: nextHypotheses,
    evidenceHistory: [
      ...state.evidenceHistory,
      { step, evidence, posteriors: nextHypotheses.map((h) => h.prior) },
    ],
  };
}

export function runMonteCarloPatterns(
  seed: number,
  repeats: number,
  sampleSize: number,
  trueMean: number,
  trueStd: number,
  observed?: number[]
): MonteCarloState {
  const prng = new SeededPRNG(seed);
  const means: number[] = [];
  for (let r = 0; r < repeats; r++) {
    let sum = 0;
    for (let k = 0; k < sampleSize; k++) {
      sum += observed?.length ? prng.pick(observed) : prng.gaussian(trueMean, trueStd);
    }
    means.push(sum / sampleSize);
  }

  const summary = summarizeMonteCarlo('Выборочное среднее', means);
  const minVal = Math.min(...means);
  const maxVal = Math.max(...means);
  const binCount = 10;
  const span = Math.max(1e-6, maxVal - minVal);
  const binWidth = span / binCount;

  const histogram = Array.from({ length: binCount }, (_, b) => {
    const from = minVal + b * binWidth;
    const to = minVal + (b + 1) * binWidth;
    const count = means.filter((m) =>
      b === binCount - 1 ? m >= from && m <= to : m >= from && m < to
    ).length;
    return {
      binLabel: `${from.toFixed(1)}–${to.toFixed(1)}`,
      count,
      from,
      to,
    };
  });

  return {
    repeats,
    sampleSize,
    trueMean,
    trueStd,
    observed,
    samples: means,
    histogram,
    summary,
  };
}

export function computeLogistic(r: number, x0: number, steps: number): LogisticState {
  const series: Array<{ step: number; x: number }> = [{ step: 0, x: x0 }];
  let x = x0;
  for (let i = 1; i <= steps; i++) {
    x = r * x * (1 - x);
    series.push({ step: i, x: Number(x.toFixed(6)) });
  }

  const bifurcation: Array<{ r: number; xs: number[] }> = [];
  for (let rr = 2.5; rr <= 4.0; rr += 0.03) {
    let bx = 0.25;
    for (let k = 0; k < 120; k++) bx = rr * bx * (1 - bx);
    const tail: number[] = [];
    for (let k = 0; k < 24; k++) {
      bx = rr * bx * (1 - bx);
      tail.push(Number(bx.toFixed(4)));
    }
    bifurcation.push({ r: Number(rr.toFixed(2)), xs: tail });
  }

  return { r, x0, steps, series, bifurcation };
}

export function stepLotkaVolterra(lv: LotkaVolterraState, steps = 1): LotkaVolterraState {
  let { prey, predator } = lv;
  const { alpha, beta, delta, gamma, dt } = lv;
  const nextSeries = [...lv.series];

  const deriv = (x: number, y: number): [number, number] => [
    alpha * x - beta * x * y,
    delta * x * y - gamma * y,
  ];

  for (let s = 0; s < steps; s++) {
    // РК4 для сохранения фазового инварианта без численной раскачки
    const [k1x, k1y] = deriv(prey, predator);
    const [k2x, k2y] = deriv(prey + 0.5 * dt * k1x, predator + 0.5 * dt * k1y);
    const [k3x, k3y] = deriv(prey + 0.5 * dt * k2x, predator + 0.5 * dt * k2y);
    const [k4x, k4y] = deriv(prey + dt * k3x, predator + dt * k3y);

    prey = Math.max(0.001, prey + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x));
    predator = Math.max(0.001, predator + (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y));

    const last = nextSeries[nextSeries.length - 1];
    nextSeries.push({
      step: last.step + 1,
      t: Number((last.t + dt).toFixed(4)),
      prey: Number(prey.toFixed(4)),
      predator: Number(predator.toFixed(4)),
    });
  }

  return {
    ...lv,
    prey,
    predator,
    series: nextSeries.slice(-400),
  };
}

export function stepSirModel(sir: SirState, steps = 1): SirState {
  let { S, I, R } = sir;
  const { totalN, beta, gamma, dt } = sir;
  const nextSeries = [...sir.series];

  const deriv = (s: number, i: number): [number, number, number] => {
    const inf = (beta * s * i) / totalN;
    const rec = gamma * i;
    return [-inf, inf - rec, rec];
  };

  for (let k = 0; k < steps; k++) {
    const [k1s, k1i, k1r] = deriv(S, I);
    const [k2s, k2i, k2r] = deriv(S + 0.5 * dt * k1s, I + 0.5 * dt * k1i);
    const [k3s, k3i, k3r] = deriv(S + 0.5 * dt * k2s, I + 0.5 * dt * k2i);
    const [k4s, k4i, k4r] = deriv(S + dt * k3s, I + dt * k3i);

    S = Math.max(0, S + (dt / 6) * (k1s + 2 * k2s + 2 * k3s + k4s));
    I = Math.max(0, I + (dt / 6) * (k1i + 2 * k2i + 2 * k3i + k4i));
    R = Math.max(0, R + (dt / 6) * (k1r + 2 * k2r + 2 * k3r + k4r));
    // Сохранение суммарной популяции N
    const sum = S + I + R;
    if (sum > 0) {
      const scale = totalN / sum;
      S *= scale;
      I *= scale;
      R *= scale;
    }

    const last = nextSeries[nextSeries.length - 1];
    nextSeries.push({
      step: last.step + 1,
      t: Number((last.t + dt).toFixed(4)),
      S: Number(S.toFixed(4)),
      I: Number(I.toFixed(4)),
      R: Number(R.toFixed(4)),
    });
  }

  return {
    ...sir,
    S,
    I,
    R,
    series: nextSeries.slice(-400),
  };
}

export function stepAgentCooperation(coop: AgentCoopState, prng: SeededPRNG): AgentCoopState {
  const agents = coop.agents.map((a) => ({ ...a, score: 0 }));
  const n = agents.length;
  let coopActions = 0;
  let totalActions = 0;

  // Круговой турнир с 4 соседями на каждого агента (2 раунда)
  for (let i = 0; i < n; i++) {
    for (const offset of [1, 2]) {
      const j = (i + offset) % n;
      const a = agents[i];
      const b = agents[j];

      const actA =
        a.strategy === 'cooperate'
          ? true
          : a.strategy === 'defect'
          ? false
          : b.lastCooperated;
      const actB =
        b.strategy === 'cooperate'
          ? true
          : b.strategy === 'defect'
          ? false
          : a.lastCooperated;

      if (actA) coopActions++;
      if (actB) coopActions++;
      totalActions += 2;

      if (actA && actB) {
        a.score += coop.reward;
        b.score += coop.reward;
      } else if (actA && !actB) {
        a.score += coop.sucker;
        b.score += coop.temptation;
      } else if (!actA && actB) {
        a.score += coop.temptation;
        b.score += coop.sucker;
      } else {
        a.score += coop.punishment;
        b.score += coop.punishment;
      }
      a.lastCooperated = actA;
      b.lastCooperated = actB;
    }
  }

  // Эволюционное обновление: слабые агенты перенимают стратегию более успешного соседа (репликаторная динамика)
  const nextStrategies = agents.map((a, i) => {
    const neighbor = agents[(i + (prng.bernoulli(0.5) ? 1 : n - 1)) % n];
    if (neighbor.score > a.score && prng.bernoulli(0.65)) {
      return neighbor.strategy;
    }
    return a.strategy;
  });

  agents.forEach((a, i) => {
    a.strategy = nextStrategies[i];
  });

  const coopCount = agents.filter((a) => a.strategy === 'cooperate').length;
  const tftCount = agents.filter((a) => a.strategy === 'tit_for_tat').length;
  const defectCount = agents.filter((a) => a.strategy === 'defect').length;
  const rate = Number((totalActions > 0 ? coopActions / totalActions : 0).toFixed(4));
  const stepCount = coop.stepCount + 1;

  return {
    ...coop,
    prngState: prng.getState(),
    agents,
    cooperationRate: rate,
    stepCount,
    history: [
      ...coop.history.slice(-150),
      { step: stepCount, cooperationRate: rate, coopCount, tftCount, defectCount },
    ],
  };
}

export function stepThresholdNetwork(net: ThresholdNetworkState): ThresholdNetworkState {
  const nextNodes = net.nodes.map((node) => {
    if (node.active) return { ...node };
    const activeNeighbors = node.neighbors.filter((id) => net.nodes[id]?.active).length;
    const share = node.neighbors.length > 0 ? activeNeighbors / node.neighbors.length : 0;
    return {
      ...node,
      active: share >= node.threshold,
    };
  });
  const activeCount = nextNodes.filter((n) => n.active).length;
  const stepCount = net.stepCount + 1;
  return {
    nodes: nextNodes,
    stepCount,
    activeCount,
    history: [
      ...net.history.slice(-100),
      { step: stepCount, activeCount, activeShare: Number((activeCount / nextNodes.length).toFixed(4)) },
    ],
  };
}
