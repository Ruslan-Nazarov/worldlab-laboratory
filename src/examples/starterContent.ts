import { worldMetrics } from '../simulation/worldControls';
import type { Evidence, Hypothesis, JournalEntry, LabId, World, Workspace } from '../core-model/types';
import { createClockForLab } from '../simulation/clock';
import { createInitialCityState } from '../modules/city/cityModel';
import { createInitialPatternsState } from '../modules/patterns/patternsModel';
import { buildCommodityTemplate } from '../modules/ideas/ideasModel';
import { createInitialAiSchoolState } from '../modules/ai-school/aiSchoolModel';
import { createInitialEpochsState } from '../modules/epochs/epochsModel';
import { createInitialPhysicsState } from '../modules/physics/physicsModel';

export function createDefaultEvidences(): Evidence[] {
  return [
    {
      id: 'ev-smith-1776',
      kind: 'источник',
      title: 'А. Смит — Исследование о природе и причинах богатства народов (1776)',
      attribution: 'Adam Smith, Book I, Ch. IV',
      date: '1776',
      reliabilityNote: 'Первоисточник экономической классики (парадокс ценности воды и алмазов).',
      epistemicStatus: 'HISTORICAL_FACT',
      linkedLabId: 'ideas',
    },
    {
      id: 'ev-city-2000-rosstat',
      kind: 'источник',
      title: 'Макроэкономический фон ЖКХ и инфляции 2000 года',
      attribution: 'Российский статистический ежегодник, 2001 (агрегированный контекст)',
      date: '2001',
      reliabilityNote: 'Используется в «Машине эпох» как исторический контекст; в «Живом городе» задаёт лишь модельные предпосылки.',
      epistemicStatus: 'HISTORICAL_FACT',
      linkedLabId: 'epochs',
    },
    {
      id: 'ev-ohm-sim',
      kind: 'эксперимент',
      title: 'Серия измерений тока и напряжения (U = 2..10 В, R = 10 Ом)',
      attribution: 'Физический театр — стенд постоянного тока',
      date: '2026-11-16',
      reliabilityNote: 'Точный численный расчёт для идеального омического участка без нагрева.',
      epistemicStatus: 'MATH_PHYSICAL_MODEL',
      linkedLabId: 'physics',
    },
  ];
}

export function createDefaultHypotheses(): Hypothesis[] {
  return [
    {
      id: 'hyp-tariff-elasticity',
      statement: 'Повышение коммунального тарифа без адресных субсидий снижает общую собираемость платежей и ухудшает состояние сетей в среднесрочном периоде.',
      status: 'untested',
      confidence: 65,
      evidenceIds: [],
      counterArgumentIds: [],
      labId: 'city',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'hyp-ohm-discovery',
      statement: 'Символический ИИ-ученик способен восстановить линейный закон I = U/R с точностью R² > 0.99 только по таблице измерений (U, I).',
      status: 'supported',
      confidence: 92,
      evidenceIds: ['ev-ohm-sim'],
      counterArgumentIds: [],
      labId: 'ai-school',
      createdAt: new Date().toISOString(),
    },
  ];
}

export function createDefaultJournal(): JournalEntry[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'j-start-1',
      title: 'Методика разграничения факта, модели и вывода ИИ',
      bodyMarkdown:
        'В проекте «Лаборатория миров» каждый результат маркируется по достоверности:\n\n' +
        '- **Исторический факт** (`Машина эпох`): событие 1900/1950/1980/2000/2001 г. с указанием источника.\n' +
        '- **Математическая/физическая модель** (`Физический театр`, `Закономерности`): точное вычисление в рамках заданных уравнений, шага $\\Delta t$ и `seed`.\n' +
        '- **Социально-экономическая симуляция** (`Живой город`): сценарная иллюстрация балансов при модельных нормах права.\n' +
        '- **Вывод ИИ** (`Школа ИИ`): гипотеза символического или подключённого агента, подлежащая перепроверке.',
      formula: 'I = U / R;   T = 2*PI*sqrt(L/g)',
      tags: ['методология', 'достоверность', 'старт'],
      classification: 'факт',
      epistemicStatus: 'HISTORICAL_FACT',
      linkedLabId: 'ideas',
      linkedEvidenceIds: ['ev-ohm-sim'],
      backlinks: ['hyp-ohm-discovery'],
      version: 1,
      history: [{ version: 1, updatedAt: now, bodyMarkdown: 'Первичная методологическая запись.' }],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createNewWorld(
  name: string,
  description = 'Исследовательский мир со всеми шестью взаимосвязанными лабораториями.',
  seed = 2026,
  activeLab: LabId = 'city'
): World {
  const now = new Date().toISOString();
  const cityState = createInitialCityState(seed);
  const patternsState = createInitialPatternsState(seed);
  const ideasState = buildCommodityTemplate();
  const aiSchoolState = createInitialAiSchoolState();
  const epochsState = createInitialEpochsState();
  const physicsState = createInitialPhysicsState();

  const labStates = { city: cityState, physics: physicsState, patterns: patternsState, ideas: ideasState, epochs: epochsState, 'ai-school': aiSchoolState };
  const initialSnapshot = {
    id: `snap-init-${seed}`,
    branchId: 'main',
    label: 'Стартовое состояние мира',
    createdAt: now,
    clock: createClockForLab(activeLab, 0),
    seed,
    prngState: seed,
    labId: activeLab,
    state: structuredClone(labStates),
    metricsSummary: worldMetrics(labStates),
  };

  return {
    id: `world-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name,
    description,
    schemaVersion: '1.0.0',
    engineVersion: '1.1.0',
    createdAt: now,
    updatedAt: now,
    seed,
    activeLab,
    activeBranchId: 'main',
    branches: [
      {
        id: 'main',
        name: 'Основная ветка (main)',
        createdAt: now,
        description: 'Базовая исследовательская линия мира.',
        snapshots: [initialSnapshot],
      },
    ],
    scenes: {
      city: {
        id: 'scene-city',
        labId: 'city',
        title: 'Изометрическая карта и баланс города',
        kind: 'map',
        clock: createClockForLab('city', 0),
        entities: [],
        relations: [],
        rules: [],
        events: [],
      },
      physics: {
        id: 'scene-physics',
        labId: 'physics',
        title: 'Стенды измерений СИ',
        kind: 'apparatus',
        clock: createClockForLab('physics', 0),
        entities: [],
        relations: [],
        rules: [],
        events: [],
      },
    },
    labStates,
    observations: [],
    hypotheses: createDefaultHypotheses(),
    evidences: createDefaultEvidences(),
    journal: createDefaultJournal(),
    crossLinks: [],
  };
}

export function createStarterWorkspace(): Workspace {
  const starterWorld = createNewWorld(
    'Стартовый исследовательский мир «Лаборатория миров»',
    'Демонстрационный мир со всеми шестью активными лабораториями, готовыми экспериментами и сквозными связями.',
    2026,
    'city'
  );
  return {
    id: 'ws-default',
    name: 'Локальная исследовательская библиотека',
    theme: 'light',
    reduceMotion: false,
    uiScale: 1,
    activeWorldId: starterWorld.id,
    worlds: [starterWorld],
    favoriteCrossLinks: ['scenario-a', 'scenario-b'],
    externalApiConsent: false,
    apiRequestLimit: 10,
    apiCostLimitUsd: 0.25,
  };
}
