import { captureWorld } from '../simulation/worldControls';
import type { CrossLabPacket, LabId, World } from '../core-model/types';
import { validateCrossLabPacket } from '../core-model/validators';

export interface TransferBlueprint {
  payloadType: CrossLabPacket['payloadType'];
  sourceLab: LabId;
  targetLab: LabId;
  title: string;
  description: string;
  defaultWarning: string;
}

export const CROSS_LAB_BLUEPRINTS: TransferBlueprint[] = [
  {
    payloadType: 'city_rules_to_patterns',
    sourceLab: 'city',
    targetLab: 'patterns',
    title: 'Экономические показатели/правила города → Лаборатория закономерностей',
    description: 'Перенос временных рядов или правил тарифообразования в стохастический/динамический анализ (Монте-Карло / корреляции).',
    defaultWarning:
      'Социально-экономическая симуляция переводится в абстрактную математическую модель. Реальные правовые и бюджетные ограничения при абстрагировании могут быть упрощены.',
  },
  {
    payloadType: 'model_series_to_ideas',
    sourceLab: 'patterns',
    targetLab: 'ideas',
    title: 'Результаты расчёта модели → Атлас мысли',
    description: 'Создание узла «Наблюдение / Расчёт» в графе идей с привязкой к параметрам, seed и единицам.',
    defaultWarning:
      'Числовой результат модели переносится как воспроизводимое расчётное свидетельство (не абсолютная эмпирическая истина).',
  },
  {
    payloadType: 'epoch_fact_to_city',
    sourceLab: 'epochs',
    targetLab: 'city',
    title: 'Исторический факт эпохи → Предпосылка сценария «Живого города»',
    description: 'Задание стартовых условий или внешнего шока в городе на основе документированного события (например, год 2000).',
    defaultWarning:
      'ВНИМАНИЕ: Исторический факт используется лишь как сценарная предпосылка моделирования города, а НЕ как автоматически доказанный причинный закон.',
  },
  {
    payloadType: 'physics_measurements_to_ai',
    sourceLab: 'physics',
    targetLab: 'ai-school',
    title: 'Измерения физической установки → Задача для ИИ-ученика',
    description: 'Передача таблицы измерений (напряжение/ток, период/длина и т.д.) БЕЗ раскрытия скрытых формул установки.',
    defaultWarning:
      'ИИ-ученик получает только наблюдаемые измерения с погрешностью; его гипотеза имеет статус «Вывод ИИ» и требует проверки.',
  },
  {
    payloadType: 'ai_debate_to_ideas',
    sourceLab: 'ai-school',
    targetLab: 'ideas',
    title: 'Аргументы и дебаты ИИ-учеников → Карта аргументов в Атласе мысли',
    description: 'Импорт тезисов, посылок и контраргументов двух агентов в структурированный граф.',
    defaultWarning:
      'Позиции агентов помечаются статусом «Вывод ИИ»; отсутствие формального противоречия не означает истинность вывода.',
  },
  {
    payloadType: 'patterns_rule_to_city',
    sourceLab: 'patterns',
    targetLab: 'city',
    title: 'Правило кооперации агентов → Поведение домохозяйств города',
    description: 'Перенос порога кооперации/соблюдения правил из агентной модели в платёжную дисциплину и участие в управлении МКД.',
    defaultWarning:
      'Математическое правило кооперации адаптируется к социально-экономической модели с введением допущения о линейном отклике домохозяйств.',
  },
  {
    payloadType: 'epoch_cards_to_ideas',
    sourceLab: 'epochs',
    targetLab: 'ideas',
    title: 'Карточки эпохи → Хронология понятия в Атласе мысли',
    description: 'Преобразование датированных исторических карточек и источников в эволюционную цепь идей.',
    defaultWarning:
      'Хронологическое следование событий в Атласе не означает автоматической причинно-следственной связи (post hoc ≠ propter hoc).',
  },
  {
    payloadType: 'epoch_sources_to_ai',
    sourceLab: 'epochs',
    targetLab: 'ai-school',
    title: 'Исторические источники → Материал для дебатов ИИ-учеников',
    description: 'Передача карточек эпохи и источников в режим дебатов об исторической причинности.',
    defaultWarning:
      'Ученикам передаются только карточки с их текущим статусом проверки. При нехватке данных арбитр откажется объявлять победителя.',
  },
];

export function buildCrossLabPacket(
  payloadType: CrossLabPacket['payloadType'],
  title: string,
  sourceStatus: CrossLabPacket['sourceStatus'],
  targetStatus: CrossLabPacket['targetStatus'],
  unitMapping: CrossLabPacket['unitMapping'],
  data: Record<string, unknown>,
  customWarning?: string
): CrossLabPacket {
  const blueprint = CROSS_LAB_BLUEPRINTS.find((b) => b.payloadType === payloadType);
  if (!blueprint) {
    throw new Error(`Неизвестный тип межлабораторного переноса: ${payloadType}`);
  }
  const packet: CrossLabPacket = {
    id: `xfer-${crypto.randomUUID()}`,
    sourceLab: blueprint.sourceLab,
    targetLab: blueprint.targetLab,
    title: title || blueprint.title,
    payloadType,
    sourceStatus,
    targetStatus,
    warning: customWarning || blueprint.defaultWarning,
    unitMapping,
    data,
    createdAt: new Date().toISOString(),
  };

  const validation = validateCrossLabPacket(packet);
  if (!validation.valid) {
    throw new Error(`Некорректный пакет переноса: ${validation.errors.join('; ')}`);
  }

  return packet;
}

/** Both transfer paths work on a private world copy. Capture the source before it can change. */
export function attachSourceSnapshot(world: World, packet: CrossLabPacket): void {
  const branch = world.branches.find(item => item.id === world.activeBranchId);
  if (!branch) throw new Error('Не найдена ветвь исходного опыта.');
  const snapshot = captureWorld({ ...world, activeLab: packet.sourceLab }, packet.title);
  branch.snapshots.push(snapshot);
  packet.sourceSnapshotId = snapshot.id;
  packet.data.seed = world.seed;
}
