import { describe, expect, it } from 'vitest';
import { createNewWorld } from '../src/examples/starterContent';
import { executeCrossScenario } from '../src/examples/crossScenarios';
import {
  buildCommodityTemplate,
  exportAtlasToMarkdown,
  exportAtlasToSvg,
} from '../src/modules/ideas/ideasModel';
import {
  evaluateAgentDebate,
  runSymbolicStudentAttempt,
  type StudentProfile,
} from '../src/ai/studentEngine';
import { createDefaultLlmConfig, invokeExternalLlmSafely } from '../src/ai/llmBridge';

describe('Сквозные сценарии, Атлас мысли и Школа ИИ', () => {
  it('Все пять сквозных сценариев (А, Б, В, Г, Д) выполняются с валидными CrossLabPacket', () => {
    const baseWorld = createNewWorld('Тестовый мир сценариев', '', 2026);
    const ids = ['scenario-a', 'scenario-b', 'scenario-c', 'scenario-d', 'scenario-e'] as const;

    for (const id of ids) {
      const res = executeCrossScenario(baseWorld, id);
      expect(res.packets.length).toBeGreaterThan(0);
      expect(res.summaryLog.length).toBeGreaterThan(1);
      expect(res.updatedWorld.crossLinks.length).toBeGreaterThan(0);
      expect(res.packets[0].warning.length).toBeGreaterThan(15);
    }
  });

  it('Атлас мысли содержит 20+ узлов в шаблоне, экспортируется в Markdown и SVG', () => {
    const atlas = buildCommodityTemplate();
    expect(atlas.nodes.length).toBeGreaterThanOrEqual(20);
    expect(atlas.edges.length).toBeGreaterThanOrEqual(20);

    const md = exportAtlasToMarkdown(atlas);
    expect(md).toContain('# Развитие понятия «товар»');
    expect(md).toContain('## Смысловые связи');

    const svg = exportAtlasToSvg(atlas);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  it('Школа ИИ: символический ученик открывает закон Ома без формулы, исправляет ошибку Байеса после подсказки, арбитр честен', async () => {
    const student: StudentProfile = {
      id: 's1',
      name: 'Эйлер',
      kind: 'symbolic_rule',
      goal: 'Изучать законы по данным',
      allowedTools: ['read_observations'],
      stepLimit: 6,
      memory: [],
      learnedRules: [],
      attemptsCount: 0,
      successCount: 0,
      repeatedErrors: 0,
      lastScore: 0,
    };

    // 1. Закон Ома по одним измерениям (R=25 Ом)
    const ohmRun = runSymbolicStudentAttempt(student, 'ohms_law', {
      measurements: [
        { u: 5, i: 0.2 },
        { u: 10, i: 0.4 },
        { u: 15, i: 0.6 },
        { u: 20, i: 0.8 },
      ],
    });
    expect(ohmRun.result.passed).toBe(true);
    expect(ohmRun.result.r2Score).toBeGreaterThan(0.99);
    expect(ohmRun.result.predictedFormula).toContain('25');

    // 2. Ошибка базового процента на первой попытке и исправление после подсказки
    const bayesErr = runSymbolicStudentAttempt(student, 'bayes_fallacy', {
      baseRate: 0.02,
      sensitivity: 0.95,
      falsePositive: 0.05,
    });
    expect(bayesErr.result.passed).toBe(false);

    const bayesFixed = runSymbolicStudentAttempt(
      bayesErr.updatedStudent,
      'bayes_fallacy',
      { baseRate: 0.02, sensitivity: 0.95, falsePositive: 0.05 },
      'Учти априорную вероятность (базовый процент 2%)'
    );
    expect(bayesFixed.result.passed).toBe(true);

    // 3. Дебаты без искусственного победителя при равных источниках
    const debate = evaluateAgentDebate(
      'Событие 2000',
      'Агент А',
      'Позиция А',
      [{ id: 'src1', verified: true }],
      'Агент Б',
      'Позиция Б',
      [{ id: 'src2', verified: true }]
    );
    expect(debate.winnerDeclared).toBe(false);
    expect(debate.winnerName).toBeNull();

    // 4. Запрет сетевого вызова без явного согласия пользователя
    const cfg = createDefaultLlmConfig();
    const blocked = await invokeExternalLlmSafely(cfg, 'Тест');
    expect(blocked.ok).toBe(false);
  });
});
