import type { EpistemicStatus } from '../core-model/epistemic';

export type StudentKind = 'symbolic_rule' | 'external_llm' | 'hybrid';

export interface StudentProfile {
  id: string;
  name: string;
  kind: StudentKind;
  goal: string;
  allowedTools: string[];
  stepLimit: number;
  memory: string[];
  learnedRules: string[];
  attemptsCount: number;
  successCount: number;
  repeatedErrors: number;
  lastScore: number; // 0..100
}

export interface StudentReasoningTrace {
  step: number;
  action: string;
  observation: string;
  updatedMemory?: string;
}

export interface StudentAttemptResult {
  packetId?: string;
  studentId: string;
  taskId: string;
  hypothesis: string;
  explanation: string;
  clarifyingQuestion?: string;
  predictedFormula?: string;
  r2Score?: number;
  rmse?: number;
  passed: boolean;
  score: number; // 0..100
  epistemicStatus: EpistemicStatus;
  learningModeNote: string;
  trace: StudentReasoningTrace[];
}

export interface DebateOutcome {
  topic: string;
  agentAName: string;
  agentAPosition: string;
  agentAEvidenceRefs: string[];
  agentBName: string;
  agentBPosition: string;
  agentBEvidenceRefs: string[];
  arbiterVerdict: string;
  winnerDeclared: boolean;
  winnerName: string | null;
  reason: string;
}

/**
 * Проводит настоящую линейную регрессию y = slope * x + intercept по данным точкам.
 */
export function fitLinearLeastSquares(
  xs: number[],
  ys: number[]
): { slope: number; intercept: number; r2: number; rmse: number } {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) {
    return { slope: 0, intercept: ys[0] ?? 0, r2: 0, rmse: 0 };
  }
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    num += dx * (ys[i] - meanY);
    den += dx * dx;
  }
  const slope = den > 1e-12 ? num / den : 0;
  const intercept = meanY - slope * meanX;

  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const pred = slope * xs[i] + intercept;
    ssRes += (ys[i] - pred) ** 2;
    ssTot += (ys[i] - meanY) ** 2;
  }
  const r2 = ssTot > 1e-12 && den > 1e-12 ? 1 - ssRes / ssTot : 0;
  const rmse = Math.sqrt(ssRes / n);
  return {
    slope: Number(slope.toFixed(6)),
    intercept: Number(intercept.toFixed(6)),
    r2: Number(r2.toFixed(6)),
    rmse: Number(rmse.toFixed(6)),
  };
}

/**
 * Символический локальный ИИ-ученик: решает задачи на основе анализа данных,
 * проверяемых правил и обновляемой внешней памяти (без изменения весов LLM).
 */
export function runSymbolicStudentAttempt(
  student: StudentProfile,
  taskKind: 'ohms_law' | 'cellular_rules' | 'city_tariff' | 'bayes_fallacy' | 'guided_vs_discovery',
  inputData: Record<string, unknown>,
  teacherFeedback?: string
): { updatedStudent: StudentProfile; result: StudentAttemptResult } {
  const nextStudent: StudentProfile = {
    ...student,
    memory: [...student.memory],
    learnedRules: [...student.learnedRules],
  };
  const trace: StudentReasoningTrace[] = [];

  if (teacherFeedback && teacherFeedback.trim().length > 0) {
    const fb = `Подсказка учителя: ${teacherFeedback.trim()}`;
    nextStudent.memory.push(fb);
    trace.push({
      step: 1,
      action: 'Чтение обратной связи учителя',
      observation: 'Обновлена внешняя память правил и подсказок (веса модели не изменяются).',
      updatedMemory: fb,
    });
  }

  if (taskKind === 'ohms_law') {
    const points = (inputData.measurements as Array<{ u: number; i: number }>) || [];
    trace.push({
      step: trace.length + 1,
      action: 'Чтение только измерений (U, I) через read-only инструмент',
      observation: `Получено ${points.length} точек измерений без доступа к схеме или номиналу резистора.`,
    });

    if (points.length < 2 || new Set(points.map(point => point.u)).size < 2 || points.some(point => !Number.isFinite(point.u) || !Number.isFinite(point.i))) {
      nextStudent.attemptsCount += 1;
      nextStudent.repeatedErrors += 1;
      return {
        updatedStudent: nextStudent,
        result: {
          studentId: student.id,
          taskId: 'ohms_law',
          hypothesis: 'Недостаточно точек для вывода зависимости I(U).',
          explanation: 'Для оценки пропорциональности нужно минимум 2–3 измерения при разных напряжениях.',
          clarifyingQuestion: 'Можно ли добавить ещё 2 измерения при другом напряжении U?',
          passed: false,
          score: 25,
          epistemicStatus: 'AI_OUTPUT',
          learningModeNote: 'Локальный символический режим: обновлена только внешняя память.',
          trace,
        },
      };
    }

    const xs = points.map((p) => p.u);
    const ys = points.map((p) => p.i);
    const fit = fitLinearLeastSquares(xs, ys);
    const estimatedR = Math.abs(fit.slope) > 1e-6 ? Number((1 / fit.slope).toFixed(3)) : Infinity;

    const hasZeroInterceptBias = Math.abs(fit.intercept) < 0.05;
    const isGoodFit = fit.r2 > 0.98 && hasZeroInterceptBias && fit.slope > 1e-6;
    const ruleStr = `I ≈ (1 / ${estimatedR}) * U (R²=${fit.r2.toFixed(4)})`;
    trace.push({
      step: trace.length + 1,
      action: 'Индуктивная линейная регрессия МНК по измерениям',
      observation: `Наклон dI/dU = ${fit.slope} А/В, смещение = ${fit.intercept} А, R² = ${fit.r2}. Оценка R ≈ ${estimatedR} Ом.`,
      updatedMemory: isGoodFit ? ruleStr : undefined,
    });

    const score = isGoodFit ? 96 : fit.r2 > 0.9 ? 74 : 45;
    nextStudent.attemptsCount += 1;
    if (isGoodFit) {
      nextStudent.successCount += 1;
      if (!nextStudent.learnedRules.includes(ruleStr)) {
        nextStudent.learnedRules.push(ruleStr);
      }
    } else {
      nextStudent.repeatedErrors += 1;
    }
    nextStudent.lastScore = score;

    return {
      updatedStudent: nextStudent,
      result: {
        studentId: student.id,
        taskId: 'ohms_law',
        hypothesis: isGoodFit ? `Ток линейно пропорционален напряжению: I = U / R при оценённом R ≈ ${estimatedR} Ом.` : 'Измерения не подтверждают прямую пропорциональность I и U для положительного сопротивления.',
        explanation:
          `Проведена регрессия по ${points.length} измерениям (R²=${fit.r2}, RMSE=${fit.rmse} А). ` +
          (Math.abs(fit.intercept) >= 0.05
            ? 'Замечено ненулевое смещение; требуется проверить систематическую ошибку или ноль прибора.'
            : !isGoodFit ? 'Проверьте наклон прямой и разброс измерений.' : 'Прямая проходит близко к (0, 0), что согласуется с законом Ома для участка цепи.'),
        clarifyingQuestion:
          points.length < 4 ? 'Сохранится ли линейность при увеличении U вдвое (не нагреется ли элемент)?' : undefined,
        predictedFormula: isGoodFit ? `I = U / ${estimatedR}` : undefined,
        r2Score: fit.r2,
        rmse: fit.rmse,
        passed: isGoodFit,
        score,
        epistemicStatus: 'AI_OUTPUT',
        learningModeNote: 'Обучение = пополнение базы правил и памяти примеров агента (без модификации нейросетевых весов).',
        trace,
      },
    };
  }

  if (taskKind === 'cellular_rules') {
    const samples = (inputData.transitions as Array<{ self: number; neighbors: number; next: number }>) || [];
    const birthSet = new Set<number>();
    const surviveSet = new Set<number>();
    const contradictions: string[] = [];

    const seenMap = new Map<string, number>();
    for (const s of samples) {
      const key = `${s.self}:${s.neighbors}`;
      if (seenMap.has(key) && seenMap.get(key) !== s.next) {
        contradictions.push(`Недетерминированный пример для (${key})`);
      }
      seenMap.set(key, s.next);
      if (s.next === 1) {
        if (s.self === 0) birthSet.add(s.neighbors);
        else surviveSet.add(s.neighbors);
      }
    }

    const bStr = [...birthSet].sort((a, b) => a - b).join('');
    const sStr = [...surviveSet].sort((a, b) => a - b).join('');
    const ruleFormula = `B${bStr || '-'}/S${sStr || '-'}`;
    trace.push({
      step: trace.length + 1,
      action: 'Табличная индукция локальных переходов (self, neighbors) → next',
      observation: `Проанализировано ${samples.length} наблюдений. Выведено правило: ${ruleFormula}.`,
      updatedMemory: `Правило КА: ${ruleFormula}`,
    });

    const passed = contradictions.length === 0 && samples.length >= 6;
    const score = passed ? 92 : 55;
    nextStudent.attemptsCount += 1;
    if (passed) {
      nextStudent.successCount += 1;
      nextStudent.learnedRules.push(`КА: ${ruleFormula}`);
    }
    nextStudent.lastScore = score;

    return {
      updatedStudent: nextStudent,
      result: {
        studentId: student.id,
        taskId: 'cellular_rules',
        hypothesis: `Клеточный автомат описывается правилом ${ruleFormula}.`,
        explanation:
          contradictions.length > 0
            ? `Обнаружены противоречия в примерах: ${contradictions.join('; ')}.`
            : `Для мёртвой клетки рождение происходит при ${[...birthSet].join(', ') || 'отсутствии'} соседях; живая выживает при ${[...surviveSet].join(', ') || 'отсутствии'}.`,
        predictedFormula: ruleFormula,
        passed,
        score,
        epistemicStatus: 'AI_OUTPUT',
        learningModeNote: 'Символическая таблица правил пополнена из примеров.',
        trace,
      },
    };
  }

  if (taskKind === 'city_tariff') {
    const tariffBefore = Number(inputData.tariffBefore ?? 100);
    const tariffAfter = Number(inputData.tariffAfter ?? 145);
    const collectionBefore = Number(inputData.collectionBefore ?? 0.94);
    const collectionAfter = Number(inputData.collectionAfter ?? 0.78);
    const debtAfter = Number(inputData.debtAfter ?? 18000);

    trace.push({
      step: trace.length + 1,
      action: 'Сравнение ветвей «Живого города»',
      observation: `Тариф ${tariffBefore} → ${tariffAfter}; собираемость ${(collectionBefore * 100).toFixed(1)}% → ${(collectionAfter * 100).toFixed(1)}%; долг = ${debtAfter} у.е.`,
    });

    const elasticFailure = tariffAfter > tariffBefore && collectionAfter < collectionBefore;
    const rule = elasticFailure
      ? 'В этой паре прогонов при повышенном тарифе итоговая собираемость ниже.'
      : 'В этой паре прогонов снижение собираемости при повышении тарифа не наблюдалось.';
    nextStudent.attemptsCount += 1;
    nextStudent.successCount += 1;
    nextStudent.learnedRules.push(rule);
    nextStudent.lastScore = 90;

    return {
      updatedStudent: nextStudent,
      result: {
        studentId: student.id,
        taskId: 'city_tariff',
        hypothesis: rule,
        explanation:
          `${rule} ВАЖНО (оговорка о модельности): вывод относится только к сценарной модели «Живого города» при заданном пороге дохода и не является прогнозом реального муниципалитета.`,
        passed: true,
        score: 90,
        epistemicStatus: 'AI_OUTPUT',
        learningModeNote: 'Вывод сформирован с проверкой явного ограничения: симуляция ≠ реальный город.',
        trace,
      },
    };
  }

  if (taskKind === 'bayes_fallacy') {
    const baseRate = Number(inputData.baseRate ?? 0.02);
    const sensitivity = Number(inputData.sensitivity ?? 0.95);
    const falsePositive = Number(inputData.falsePositive ?? 0.05);
    const exactPosterior =
      (baseRate * sensitivity) / (baseRate * sensitivity + (1 - baseRate) * falsePositive);

    const hasTeacherWarning = nextStudent.memory.some((m) =>
      m.toLowerCase().includes('априор') || m.toLowerCase().includes('базов')
    );
    // Без подсказки первый проход ученика может показать ошибку базового процента (путаницу P(H|E) и P(E|H)), а после обучения — исправиться!
    const makesBaseRateMistake = student.attemptsCount === 0 && !hasTeacherWarning;
    const reported = makesBaseRateMistake ? sensitivity : exactPosterior;
    const passed = !makesBaseRateMistake;
    const score = passed ? 98 : 35;

    trace.push({
      step: trace.length + 1,
      action: makesBaseRateMistake
        ? 'Наивная оценка без учёта априорной вероятности P(H)'
        : 'Применение полной формулы Байеса с нормировкой P(E)',
      observation: makesBaseRateMistake
        ? `Ученик ошибочно принял чувствительность ${(sensitivity * 100).toFixed(1)}% за апостериорную вероятность.`
        : `P(H|E) = (${baseRate}×${sensitivity}) / (${baseRate}×${sensitivity} + ${(1 - baseRate).toFixed(2)}×${falsePositive}) = ${(exactPosterior * 100).toFixed(2)}%.`,
      updatedMemory: passed ? 'Всегда учитывать базовый процент P(H) при инверсии вероятности.' : undefined,
    });

    nextStudent.attemptsCount += 1;
    if (passed) {
      nextStudent.successCount += 1;
      nextStudent.learnedRules.push('Не путать P(E|H) и P(H|E): учитывать априорный базовый процент.');
    } else {
      nextStudent.repeatedErrors += 1;
    }
    nextStudent.lastScore = score;

    return {
      updatedStudent: nextStudent,
      result: {
        studentId: student.id,
        taskId: 'bayes_fallacy',
        hypothesis: `Оценка вероятности события при положительном тесте: ${(reported * 100).toFixed(2)}%.`,
        explanation: makesBaseRateMistake
          ? 'Допущена классическая ошибка базового процента (base-rate fallacy): проигнорировано, что событие редко (база 2%). Дайте ученику обратную связь об априорной вероятности и повторите попытку!'
          : `Точный расчёт по формуле Байеса: ${(exactPosterior * 100).toFixed(2)}%. При редкой базе даже точный тест даёт много ложных срабатываний.`,
        passed,
        score,
        epistemicStatus: 'AI_OUTPUT',
        learningModeNote: passed
          ? 'Ошибка исправлена через обновление правила в памяти (без дообучения весов).'
          : 'Зафиксирована диагностическая ошибка базового процента для учебного разбора.',
        trace,
      },
    };
  }

  // guided_vs_discovery
  const stepBudget = Number(inputData.stepBudget ?? student.stepLimit);
  const guided = Boolean(inputData.guided ?? student.memory.length > 0);
  const stepsUsed = guided ? Math.min(stepBudget, 3) : Math.min(stepBudget, 7);
  const score = guided ? 94 : stepBudget >= 6 ? 82 : 48;
  const passed = score >= 75;

  trace.push({
    step: 1,
    action: guided ? 'Последовательное обучение с подсказками шагов' : 'Самостоятельный перебор гипотез',
    observation: `Использовано шагов: ${stepsUsed} из ${stepBudget}. Результат: ${score}/100.`,
  });

  nextStudent.attemptsCount += 1;
  if (passed) nextStudent.successCount += 1;
  else nextStudent.repeatedErrors += 1;
  nextStudent.lastScore = score;

  return {
    updatedStudent: nextStudent,
    result: {
      studentId: student.id,
      taskId: 'guided_vs_discovery',
      hypothesis: guided
        ? 'Пошаговое преподавание сокращает число шагов поиска с 7 до 3.'
        : 'Самостоятельный поиск требует больше шагов и чувствителен к лимиту бюджета.',
      explanation: `Затрачено шагов: ${stepsUsed}/${stepBudget}. Перенос правил работает при сохранении условий применимости.`,
      passed,
      score,
      epistemicStatus: 'AI_OUTPUT',
      learningModeNote: 'Сравнение стратегий обучения на уровне внешней памяти и числа шагов.',
      trace,
    },
  };
}

/**
 * Независимая оценка дебатов двух агентов по историческим источникам.
 * Строго запрещает объявлять искусственного победителя при недостатке подтверждённых источников.
 */
export function evaluateAgentDebate(
  topic: string,
  agentAName: string,
  agentAPosition: string,
  agentAEvidence: Array<{ id: string; verified: boolean }>,
  agentBName: string,
  agentBPosition: string,
  agentBEvidence: Array<{ id: string; verified: boolean }>
): DebateOutcome {
  const verifiedA = agentAEvidence.filter((e) => e.verified);
  const verifiedB = agentBEvidence.filter((e) => e.verified);

  if (verifiedA.length === 0 && verifiedB.length === 0) {
    return {
      topic,
      agentAName,
      agentAPosition,
      agentAEvidenceRefs: agentAEvidence.map((e) => e.id),
      agentBName,
      agentBPosition,
      agentBEvidenceRefs: agentBEvidence.map((e) => e.id),
      arbiterVerdict: 'Недостаточно проверяемых источников: победитель не объявлен.',
      winnerDeclared: false,
      winnerName: null,
      reason: 'Ни одна из сторон не представила подтверждённых первоисточников.',
    };
  }

  if (Math.abs(verifiedA.length - verifiedB.length) <= 1) {
    return {
      topic,
      agentAName,
      agentAPosition,
      agentAEvidenceRefs: agentAEvidence.map((e) => e.id),
      agentBName,
      agentBPosition,
      agentBEvidenceRefs: agentBEvidence.map((e) => e.id),
      arbiterVerdict:
        'Недостаточно данных для однозначного объявления победителя (опоры на источники сопоставимы).',
      winnerDeclared: false,
      winnerName: null,
      reason: `Подтверждённых ссылок у ${agentAName}: ${verifiedA.length}, у ${agentBName}: ${verifiedB.length}. Требуется дополнительный источник или разграничение факторов.`,
    };
  }

  const winner = verifiedA.length > verifiedB.length ? agentAName : agentBName;
  return {
    topic,
    agentAName,
    agentAPosition,
    agentAEvidenceRefs: agentAEvidence.map((e) => e.id),
    agentBName,
    agentBPosition,
    agentBEvidenceRefs: agentBEvidence.map((e) => e.id),
    arbiterVerdict: `По числу подтверждённых источников более обоснована позиция: ${winner} (с сохранением оговорок).`,
    winnerDeclared: true,
    winnerName: winner,
    reason: `Подтверждённых ссылок: ${verifiedA.length} против ${verifiedB.length}.`,
  };
}
