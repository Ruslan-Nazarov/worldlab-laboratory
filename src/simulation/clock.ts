import type { Clock, ClockUnit, LabId } from '../core-model/types';

export const LAB_DEFAULT_CLOCK_UNIT: Record<LabId, { unit: ClockUnit; stepSize: number; label: string }> = {
  city: { unit: 'economic_months', stepSize: 1, label: 'Экономический месяц' },
  patterns: { unit: 'discrete_steps', stepSize: 1, label: 'Дискретный шаг' },
  ideas: { unit: 'discrete_steps', stepSize: 1, label: 'Версия / шаг анализа' },
  'ai-school': { unit: 'discrete_steps', stepSize: 1, label: 'Учебный шаг' },
  epochs: { unit: 'historical_years', stepSize: 1, label: 'Исторический год' },
  physics: { unit: 'physical_seconds', stepSize: 0.02, label: 'Физические секунды (с)' },
};

export function createClockForLab(labId: LabId, initialTime = 0): Clock {
  const cfg = LAB_DEFAULT_CLOCK_UNIT[labId];
  return {
    unit: cfg.unit,
    currentTime: initialTime,
    stepSize: cfg.stepSize,
    tickCount: 0,
    label: cfg.label,
  };
}

export function advanceClock(clock: Clock, steps = 1): Clock {
  const tickCount = clock.tickCount + steps;
  const currentTime = Number((clock.currentTime + clock.stepSize * steps).toFixed(6));
  return {
    ...clock,
    tickCount,
    currentTime,
  };
}

export interface ClockAdapter {
  fromUnit: ClockUnit;
  toUnit: ClockUnit;
  ratioLabel: string;
  description: string;
  convert: (value: number) => number;
}

/**
 * Явные адаптеры времени между модулями.
 * Произвольное смешивание часов запрещено — требуется явный выбор адаптера.
 */
export const EXPLICIT_CLOCK_ADAPTERS: ClockAdapter[] = [
  {
    fromUnit: 'economic_months',
    toUnit: 'discrete_steps',
    ratioLabel: '1 месяц → 1 дискретный шаг модели',
    description: 'Дискретизация помесячной экономической динамики в шаги агентной модели.',
    convert: (months) => Math.round(months),
  },
  {
    fromUnit: 'economic_months',
    toUnit: 'historical_years',
    ratioLabel: '12 месяцев = 1 модельный год',
    description: 'Агрегация помесячной симуляции города к годовому историческому масштабу (условно).',
    convert: (months) => months / 12,
  },
  {
    fromUnit: 'historical_years',
    toUnit: 'economic_months',
    ratioLabel: '1 год → 12 модельных месяцев',
    description: 'Развёртка годовых исторических условий в помесячный сценарий города.',
    convert: (years) => years * 12,
  },
  {
    fromUnit: 'physical_seconds',
    toUnit: 'discrete_steps',
    ratioLabel: '1 шаг = Δt секунд (по умолчанию 0.02 с)',
    description: 'Перевод временной серии физического эксперимента в индекс измерений.',
    convert: (sec) => Math.round(sec / 0.02),
  },
];

export function findClockAdapter(from: ClockUnit, to: ClockUnit): ClockAdapter | null {
  if (from === to) {
    return {
      fromUnit: from,
      toUnit: to,
      ratioLabel: '1 : 1 (одинаковые часы)',
      description: 'Прямое соответствие временных шкал без преобразования.',
      convert: (v) => v,
    };
  }
  return EXPLICIT_CLOCK_ADAPTERS.find((a) => a.fromUnit === from && a.toUnit === to) ?? null;
}

export function formatClockValue(clock: Clock): string {
  switch (clock.unit) {
    case 'physical_seconds':
      return `${clock.currentTime.toFixed(2)} с (шаг ${clock.tickCount})`;
    case 'economic_months':
      return `Месяц ${Math.round(clock.currentTime)} (год ${(clock.currentTime / 12).toFixed(1)})`;
    case 'historical_years':
      return `${Math.round(clock.currentTime)} г.`;
    case 'discrete_steps':
    default:
      return `Шаг ${clock.tickCount}`;
  }
}
