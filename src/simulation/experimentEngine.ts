import type { EpistemicStatus } from '../core-model/epistemic';
import type { Experiment, ExperimentRun } from '../core-model/types';
import { SeededPRNG } from './prng';

export interface MonteCarloSummary {
  metric: string;
  n: number;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  ci95Low: number;
  ci95High: number;
  statisticallyJustified: boolean;
  note: string;
}

export interface ParametricSweepResult {
  parameterName: string;
  values: number[];
  runs: ExperimentRun[];
}

export function summarizeMonteCarlo(metric: string, samples: number[]): MonteCarloSummary {
  const n = samples.length;
  if (n === 0) {
    return {
      metric,
      n: 0,
      mean: 0,
      stdDev: 0,
      min: 0,
      max: 0,
      ci95Low: 0,
      ci95High: 0,
      statisticallyJustified: false,
      note: 'Недостаточно наблюдений для расчёта доверительного интервала.',
    };
  }

  const mean = samples.reduce((acc, v) => acc + v, 0) / n;
  const variance =
    n > 1 ? samples.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  const se = n > 0 ? stdDev / Math.sqrt(n) : 0;

  // Two-sided 95% Student quantiles for 1..29 degrees of freedom.
  const student = [0,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086,2.080,2.074,2.069,2.064,2.060,2.056,2.052,2.048,2.045];
  const crit = n <= 30 ? student[n - 1] : 1.96;
  const justified = n >= 10;

  return {
    metric,
    n,
    mean,
    stdDev,
    min: Math.min(...samples),
    max: Math.max(...samples),
    ci95Low: mean - crit * se,
    ci95High: mean + crit * se,
    statisticallyJustified: justified,
    note: justified
      ? `Доверительный интервал 95% построен по ${n} независимым прогонам (множитель ${crit}).`
      : `Выборка мала (n=${n} < 10): доверительный интервал носит ориентировочный характер.`,
  };
}

export function runMonteCarloExperiment(
  id: string,
  labId: Experiment['labId'],
  title: string,
  dependentVariable: string,
  baseSeed: number,
  repeats: number,
  parameters: Record<string, number | string>,
  epistemicStatus: EpistemicStatus,
  assumptions: string[],
  limitations: string[],
  runner: (prng: SeededPRNG, runIndex: number) => {
    metrics: Record<string, number>;
    series?: Array<{ step: number; values: Record<string, number> }>;
  }
): { experiment: Experiment; summary: MonteCarloSummary } {
  const runs: ExperimentRun[] = [];
  const samples: number[] = [];

  for (let i = 0; i < repeats; i++) {
    const runSeed = (baseSeed + i * 2654435761) >>> 0;
    const prng = new SeededPRNG(runSeed);
    const out = runner(prng, i);
    runs.push({
      runIndex: i,
      seed: runSeed,
      parameters,
      metrics: out.metrics,
      series: out.series,
    });
    if (typeof out.metrics[dependentVariable] === 'number') {
      samples.push(out.metrics[dependentVariable]);
    }
  }

  return {
    experiment: {
      id,
      labId,
      title,
      dependentVariable,
      parameters,
      repeats,
      seed: baseSeed,
      runs,
      epistemicStatus,
      assumptions,
      limitations,
    },
    summary: summarizeMonteCarlo(dependentVariable, samples),
  };
}

export function runParametricSweep(
  parameterName: string,
  start: number,
  end: number,
  steps: number,
  baseSeed: number,
  runner: (paramValue: number, prng: SeededPRNG) => Record<string, number>
): ParametricSweepResult {
  const count = Math.max(2, steps);
  const values: number[] = [];
  const runs: ExperimentRun[] = [];

  for (let i = 0; i < count; i++) {
    const val = start + ((end - start) * i) / (count - 1);
    const rounded = Number(val.toFixed(6));
    values.push(rounded);
    const prng = new SeededPRNG(baseSeed);
    const metrics = runner(rounded, prng);
    runs.push({
      runIndex: i,
      seed: baseSeed,
      parameters: { [parameterName]: rounded },
      metrics,
    });
  }

  return { parameterName, values, runs };
}
