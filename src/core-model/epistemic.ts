export type EpistemicStatus =
  | 'HISTORICAL_FACT'
  | 'MATH_PHYSICAL_MODEL'
  | 'SOCIO_ECONOMIC_SIMULATION'
  | 'AI_OUTPUT'
  | 'USER_HYPOTHESIS';

export type VerificationStatus =
  | 'confirmed_by_source'
  | 'model_assumption'
  | 'unverified';

export interface EpistemicMeta {
  status: EpistemicStatus;
  label: string;
  shortLabel: string;
  description: string;
  warning: string;
  badgeColor: string;
}

export const EPISTEMIC_CATALOG: Record<EpistemicStatus, EpistemicMeta> = {
  HISTORICAL_FACT: {
    status: 'HISTORICAL_FACT',
    label: 'Исторический факт',
    shortLabel: 'Факт',
    description: 'Утверждение с проверяемым источником и атрибуцией.',
    warning: 'Проверяйте контекст и границы применимости первоисточника.',
    badgeColor: '#2563eb',
  },
  MATH_PHYSICAL_MODEL: {
    status: 'MATH_PHYSICAL_MODEL',
    label: 'Математическая / физическая модель',
    shortLabel: 'Модель',
    description: 'Результат вычисления при явно указанных допущениях и единицах СИ/модели.',
    warning: 'Верно исключительно в рамках принятых допущений и шага интегрирования.',
    badgeColor: '#0d9488',
  },
  SOCIO_ECONOMIC_SIMULATION: {
    status: 'SOCIO_ECONOMIC_SIMULATION',
    label: 'Социально-экономическая симуляция',
    shortLabel: 'Симуляция',
    description: 'Сценарная иллюстрация причинных связей, не прогноз реального города.',
    warning: 'Учебная/сценарная модель. Не заменяет реальный бюджет, право или прогноз.',
    badgeColor: '#d97706',
  },
  AI_OUTPUT: {
    status: 'AI_OUTPUT',
    label: 'Вывод ИИ',
    shortLabel: 'Вывод ИИ',
    description: 'Ответ символического агента или языковой модели, требующий верификации.',
    warning: 'ИИ может ошибаться или обобщать на неполных данных. Проверяйте расчётом.',
    badgeColor: '#7c3aed',
  },
  USER_HYPOTHESIS: {
    status: 'USER_HYPOTHESIS',
    label: 'Пользовательская гипотеза',
    shortLabel: 'Гипотеза',
    description: 'Исследовательское предположение, подлежащее проверке экспериментом или источником.',
    warning: 'Не подтверждено до проведения сопоставления с данными или источником.',
    badgeColor: '#64748b',
  },
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  confirmed_by_source: 'Подтверждено источником',
  model_assumption: 'Модельное предположение',
  unverified: 'Проверка не выполнена',
};
