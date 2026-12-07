import {
  evaluateAgentDebate,
  runSymbolicStudentAttempt,
  type DebateOutcome,
  type StudentAttemptResult,
  type StudentProfile,
} from '../../ai/studentEngine';
import { createDefaultLlmConfig, type LlmBridgeConfig } from '../../ai/llmBridge';

export type AiSchoolTaskId =
  | 'ohms_law'
  | 'cellular_rules'
  | 'city_tariff'
  | 'epoch_debate'
  | 'guided_vs_discovery'
  | 'bayes_fallacy';

export interface AiSchoolPreset {
  id: AiSchoolTaskId;
  title: string;
  description: string;
  inputPreview: string;
}

export const AI_SCHOOL_PRESETS: AiSchoolPreset[] = [
  {
    id: 'ohms_law',
    title: '1. Ученики изучают закон Ома по измерениям',
    description: 'Передача таблицы (U, I) без формулы и номинала резистора; ученик выводит зависимость I = U/R.',
    inputPreview: 'Измерения: (2В, 0.2А), (4В, 0.4А), (6В, 0.6А), (8В, 0.8А)',
  },
  {
    id: 'cellular_rules',
    title: '2. Два агента выводят правила клеточного автомата',
    description: 'Индукция правила B/S по выборке локальных переходов «состояние + число соседей → следующее состояние».',
    inputPreview: 'Переходы: (0,3)→1, (1,2)→1, (1,3)→1, (1,1)→0, (1,4)→0, (0,2)→0',
  },
  {
    id: 'city_tariff',
    title: '3. Ученик интерпретирует модельный тариф города',
    description: 'Анализ изменения собираемости и долгов при повышении тарифа с обязательной оговоркой о модельности.',
    inputPreview: 'Тариф 100→145 у.е., собираемость 94%→78%, долг 18000 у.е.',
  },
  {
    id: 'epoch_debate',
    title: '4. Дебаты об исторической причинности по источникам',
    description: 'Два агента спорят по карточкам эпохи 2000 года; арбитр отказывается назначать победителя при нехватке источников.',
    inputPreview: 'Тема: причины распространения цифровой музыки в 2000 г.',
  },
  {
    id: 'guided_vs_discovery',
    title: '5. Сравнение последовательного преподавания и самостоятельного поиска',
    description: 'Иллюстрация заранее заданных оценок стратегий при одинаковом лимите шагов (с подсказками учителя vs самостоятельный поиск).',
    inputPreview: 'Лимит шагов: 5; сравнение числа шагов и процента успеха.',
  },
  {
    id: 'bayes_fallacy',
    title: '6. Ученик объясняет вероятностную ошибку',
    description: 'Демонстрация ошибки базового процента на первой попытке и исправление после подсказки об априорной вероятности.',
    inputPreview: 'База P(H)=2%, чувствительность P(E|H)=95%, ложноположит.=5%.',
  },
];

export interface AiSchoolState {
  activeTask: AiSchoolTaskId;
  students: StudentProfile[];
  selectedStudentId: string;
  teacherFeedback: string;
  paused: boolean;
  readOnlyLabsPolicy: boolean;
  customMeasurements: Array<{ u: number; i: number }>;
  attempts: StudentAttemptResult[];
  lastDebate: DebateOutcome | null;
  llmConfig: LlmBridgeConfig;
}

export function createInitialAiSchoolState(): AiSchoolState {
  const students: StudentProfile[] = [
    {
      id: 'stu-sym-1',
      name: 'Эйлер-1 (Символический)',
      kind: 'symbolic_rule',
      goal: 'Находить точные закономерности по данным без домыслов',
      allowedTools: ['read_observations', 'least_squares_fit', 'rule_induction'],
      stepLimit: 8,
      memory: [],
      learnedRules: [],
      attemptsCount: 0,
      successCount: 0,
      repeatedErrors: 0,
      lastScore: 0,
    },
    {
      id: 'stu-hyb-2',
      name: 'Аналитик-2 (Смешанный)',
      kind: 'hybrid',
      goal: 'Сопоставлять вычисления с текстовыми ограничениями и источниками',
      allowedTools: ['read_observations', 'least_squares_fit', 'source_check'],
      stepLimit: 5,
      memory: ['Всегда проверять единицы СИ и априорные вероятности.'],
      learnedRules: [],
      attemptsCount: 0,
      successCount: 0,
      repeatedErrors: 0,
      lastScore: 0,
    },
  ];

  const defaultMeasurements = [
    { u: 2, i: 0.2 },
    { u: 4, i: 0.4 },
    { u: 6, i: 0.6 },
    { u: 8, i: 0.8 },
    { u: 10, i: 1.0 },
  ];

  const firstRun = runSymbolicStudentAttempt(students[0], 'ohms_law', {
    measurements: defaultMeasurements,
  });
  students[0] = firstRun.updatedStudent;

  return {
    activeTask: 'ohms_law',
    students,
    selectedStudentId: students[0].id,
    teacherFeedback: '',
    paused: false,
    readOnlyLabsPolicy: true,
    customMeasurements: defaultMeasurements,
    attempts: [firstRun.result],
    lastDebate: evaluateAgentDebate(
      'Причины массового распространения цифровой музыки к 2000 году',
      'Эйлер-1 (Символический)',
      'Ключевую роль сыграла стандартизация сжатия MP3 (MPEG-1 Audio Layer III) и удешевление ПК.',
      [{ id: 'epoch-2000-mp3', verified: true }],
      'Аналитик-2 (Смешанный)',
      'Решающим фактором стала доступность P2P-обмена (Napster) и домашних интернет-каналов.',
      [{ id: 'epoch-2000-p2p', verified: true }]
    ),
    llmConfig: createDefaultLlmConfig(),
  };
}

export function executeAiSchoolTask(
  state: AiSchoolState,
  taskId: AiSchoolTaskId,
  studentId: string,
  feedback: string,
  observations?: Record<string, unknown>
): AiSchoolState {
  if (state.paused) return state;

  const idx = state.students.findIndex((s) => s.id === studentId);
  if (idx < 0) return state;
  const student = state.students[idx];

  if (taskId === 'epoch_debate') {
    const debate = evaluateAgentDebate(
      observations ? String(observations.topic ?? 'Обсуждение выбранных источников') : 'Историческая причинность на материалах 2000 года',
      state.students[0].name,
      observations ? String(observations.positionA) : 'Технологическая готовность стандартов сжатия и оборудования определила переход.',
      observations ? (observations.sources as Array<{id:string;verified:boolean}>).filter((_, i) => i % 2 === 0) : [{ id: 'src-iso-mpeg', verified: true }],
      state.students[1]?.name ?? 'Оппонент',
      observations ? String(observations.positionB) : 'Институциональные и сетевые изменения спроса запустили массовое распространение.',
      observations ? (observations.sources as Array<{id:string;verified:boolean}>).filter((_, i) => i % 2 === 1) : [{ id: 'src-network-adoption', verified: true }]
    );
    return {
      ...state,
      activeTask: taskId,
      lastDebate: debate,
    };
  }

  let inputData: Record<string, unknown> = {};
  if (taskId === 'ohms_law') {
    inputData = { measurements: state.customMeasurements };
  } else if (taskId === 'cellular_rules') {
    inputData = {
      transitions: [
        { self: 0, neighbors: 3, next: 1 },
        { self: 0, neighbors: 2, next: 0 },
        { self: 1, neighbors: 2, next: 1 },
        { self: 1, neighbors: 3, next: 1 },
        { self: 1, neighbors: 1, next: 0 },
        { self: 1, neighbors: 4, next: 0 },
      ],
    };
  } else if (taskId === 'city_tariff') {
    inputData = {
      tariffBefore: 100,
      tariffAfter: 145,
      collectionBefore: 0.94,
      collectionAfter: 0.78,
      debtAfter: 18400,
    };
  } else if (taskId === 'bayes_fallacy') {
    inputData = { baseRate: 0.02, sensitivity: 0.95, falsePositive: 0.05 };
  } else if (taskId === 'guided_vs_discovery') {
    inputData = { stepBudget: student.stepLimit, guided: student.memory.length > 0 };
  }

  const { updatedStudent, result } = runSymbolicStudentAttempt(
    student,
    taskId,
    observations ?? inputData,
    feedback
  );

  const nextStudents = [...state.students];
  nextStudents[idx] = updatedStudent;

  return {
    ...state,
    activeTask: taskId,
    students: nextStudents,
    attempts: [result, ...state.attempts].slice(0, 40),
  };
}
