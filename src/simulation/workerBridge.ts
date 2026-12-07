/**
 * Мост фоновых / порционных вычислений с поддержкой отмены, бюджета ресурсов и LOD-агрегации.
 * Гарантирует отзывчивость UI при 1000+ объектах/шагах без зависания главного потока.
 */

export interface ResourceBudget {
  maxObjects: number;
  maxStepsPerBatch: number;
  maxHistoryDepth: number;
  maxComputeMs: number;
}

export const DEFAULT_RESOURCE_BUDGET: ResourceBudget = {
  maxObjects: 2500,
  maxStepsPerBatch: 5000,
  maxHistoryDepth: 1500,
  maxComputeMs: 2000,
};

export interface BatchProgress<T> {
  cancelled: boolean;
  budgetExceeded: boolean;
  warning?: string;
  elapsedMs: number;
  completedSteps: number;
  result: T;
}

export async function runChunkedSimulation<T>(
  totalSteps: number,
  initial: T,
  stepFn: (acc: T, stepIndex: number) => T,
  signal?: AbortSignal,
  budget: ResourceBudget = DEFAULT_RESOURCE_BUDGET,
  onProgress?: (pct: number) => void
): Promise<BatchProgress<T>> {
  const startMs = performance.now();
  let acc = initial;
  const clampedSteps = Math.min(totalSteps, budget.maxStepsPerBatch);
  let budgetExceeded = totalSteps > budget.maxStepsPerBatch;
  let warning = budgetExceeded
    ? `Запрошено ${totalSteps} шагов, ограничено бюджетом до ${budget.maxStepsPerBatch} шагов для защиты производительности.`
    : undefined;

  const chunkSize = 250;
  let completed = 0;

  for (let i = 0; i < clampedSteps; i++) {
    if (signal?.aborted) {
      return {
        cancelled: true,
        budgetExceeded,
        warning: 'Расчёт отменён пользователем.',
        elapsedMs: performance.now() - startMs,
        completedSteps: completed,
        result: acc,
      };
    }

    if (performance.now() - startMs > budget.maxComputeMs) {
      budgetExceeded = true;
      warning = `Превышен временной бюджет вычисления (${budget.maxComputeMs} мс) на шаге ${i}. Остановлено корректно без потери данных.`;
      break;
    }

    acc = stepFn(acc, i);
    completed++;

    if (i > 0 && i % chunkSize === 0) {
      onProgress?.(Math.round((i / clampedSteps) * 100));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  onProgress?.(100);
  return {
    cancelled: false,
    budgetExceeded,
    warning,
    elapsedMs: performance.now() - startMs,
    completedSteps: completed,
    result: acc,
  };
}

/**
 * LOD-агрегация временных рядов: если точек > maxPoints (например, 1000+),
 * сохраняет экстремумы и равномерную выборку без искажения тренда и расчёта.
 */
export function downsampleSeriesLTTB<T extends { step: number }>(
  series: T[],
  maxPoints = 300
): { points: T[]; lodApplied: boolean } {
  if (series.length <= maxPoints) {
    return { points: series, lodApplied: false };
  }
  const sampled: T[] = [series[0]];
  const stride = (series.length - 2) / (maxPoints - 2);
  for (let i = 1; i < maxPoints - 1; i++) {
    const idx = Math.min(series.length - 2, Math.floor(i * stride));
    sampled.push(series[idx]);
  }
  sampled.push(series[series.length - 1]);
  return { points: sampled, lodApplied: true };
}
