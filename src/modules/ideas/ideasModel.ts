import type { EpistemicStatus } from '../../core-model/epistemic';
import type { LabId } from '../../core-model/types';

export type IdeaNodeType =
  | 'concept'
  | 'thesis'
  | 'question'
  | 'hypothesis'
  | 'argument'
  | 'counterargument'
  | 'observation'
  | 'source'
  | 'contradiction'
  | 'refinement'
  | 'experiment'
  | 'decision'
  | 'new_problem'
  | 'historical_change';

export const IDEA_NODE_LABELS: Record<IdeaNodeType, { label: string; color: string }> = {
  concept: { label: 'Понятие', color: '#2563eb' },
  thesis: { label: 'Тезис', color: '#0d9488' },
  question: { label: 'Вопрос', color: '#6366f1' },
  hypothesis: { label: 'Гипотеза', color: '#64748b' },
  argument: { label: 'Аргумент', color: '#16a34a' },
  counterargument: { label: 'Контраргумент', color: '#dc2626' },
  observation: { label: 'Наблюдение', color: '#0284c7' },
  source: { label: 'Источник', color: '#1d4ed8' },
  contradiction: { label: 'Противоречие', color: '#ea580c' },
  refinement: { label: 'Уточнение', color: '#059669' },
  experiment: { label: 'Эксперимент', color: '#0f766e' },
  decision: { label: 'Решение', color: '#475569' },
  new_problem: { label: 'Новая постановка задачи', color: '#9333ea' },
  historical_change: { label: 'Историческое изменение', color: '#b45309' },
};

export type DialecticStage =
  | 'none'
  | 'initial_concept'
  | 'development'
  | 'opposite'
  | 'contradiction'
  | 'restructuring';

export interface IdeaNode {
  id: string;
  type: IdeaNodeType;
  title: string;
  content: string;
  author: string;
  date: string;
  version: number;
  status: 'draft' | 'active' | 'contested' | 'resolved' | 'archived';
  subjectiveConfidence: number; // 0..100 субъективная оценка
  epistemicStatus: EpistemicStatus;
  group: string;
  x: number;
  y: number;
  dialecticStage?: DialecticStage;
  fallacyNote?: string;
  linkedLabId?: LabId;
  linkedRef?: string;
  sourceCitation?: string;
}

export type IdeaRelationType =
  | 'supports'
  | 'contradicts'
  | 'refines'
  | 'derives_from'
  | 'historically_precedes'
  | 'verified_by';

export interface IdeaEdge {
  id: string;
  fromId: string;
  toId: string;
  type: IdeaRelationType;
  label: string;
  weight: number;
}

export interface IdeaAtlasVersion {
  versionId: string;
  label: string;
  createdAt: string;
  nodes: IdeaNode[];
  edges: IdeaEdge[];
}

export interface IdeasAtlasState {
  title: string;
  mode: 'graph' | 'outline' | 'dialectic' | 'argumentation' | 'chronology';
  nodes: IdeaNode[];
  edges: IdeaEdge[];
  versions: IdeaAtlasVersion[];
  selectedNodeId: string | null;
  filterType: IdeaNodeType | 'all';
}

export interface IdeaTemplateMeta {
  id: string;
  title: string;
  description: string;
  builder: () => IdeasAtlasState;
}

function makeNode(
  id: string,
  type: IdeaNodeType,
  title: string,
  content: string,
  x: number,
  y: number,
  extra: Partial<IdeaNode> = {}
): IdeaNode {
  return {
    id,
    type,
    title,
    content,
    author: extra.author ?? 'Исследователь',
    date: extra.date ?? '2026-11-16',
    version: extra.version ?? 1,
    status: extra.status ?? 'active',
    subjectiveConfidence: extra.subjectiveConfidence ?? 70,
    epistemicStatus: extra.epistemicStatus ?? 'USER_HYPOTHESIS',
    group: extra.group ?? 'Основная нить',
    x,
    y,
    ...extra,
  };
}

export function buildCommodityTemplate(): IdeasAtlasState {
  // 22 узла: удовлетворяет критерию «20+ узлов, контраргументы, связи с источниками и вычислениями»
  const nodes: IdeaNode[] = [
    makeNode('n1', 'concept', 'Благо / Продукт труда', 'Исходное понятие полезного предмета, удовлетворяющего потребность.', 80, 80, { dialecticStage: 'initial_concept', date: 'IV в. до н.э.', group: 'Основания' }),
    makeNode('n2', 'historical_change', 'Регулярный обмен излишками', 'Переход от случайного бартера к воспроизводимому обмену между общинами.', 290, 80, { dialecticStage: 'development', date: 'Античность–Средневековье', epistemicStatus: 'HISTORICAL_FACT', sourceCitation: 'Аристотель, Политика I.9', group: 'Историческая эволюция' }),
    makeNode('n3', 'concept', 'Потребительная стоимость', 'Способность вещи удовлетворять конкретную человеческую потребность.', 140, 210, { dialecticStage: 'development', group: 'Двойственность' }),
    makeNode('n4', 'concept', 'Меновая стоимость', 'Количественная пропорция, в которой одна вещь обменивается на другую.', 380, 210, { dialecticStage: 'opposite', group: 'Двойственность' }),
    makeNode('n5', 'contradiction', 'Противоречие полезности и цены', 'Вода жизненно необходима, но дёшева; алмаз малополезен в быту, но дорог.', 260, 330, { dialecticStage: 'contradiction', status: 'contested', group: 'Двойственность' }),
    makeNode('n6', 'source', 'А. Смит (1776): парадокс воды и алмазов', 'Классическая формулировка различия value in use и value in exchange.', 50, 330, { epistemicStatus: 'HISTORICAL_FACT', date: '1776', sourceCitation: 'Smith, Wealth of Nations, Book I, Ch. IV', group: 'Источники' }),
    makeNode('n7', 'thesis', 'Трудовая гипотеза стоимости', 'Пропорции долгосрочного обмена тяготеют к общественно необходимому труду.', 510, 120, { group: 'Классика' }),
    makeNode('n8', 'argument', 'Воспроизводимость издержек производства', 'Для воспроизводимых благ конкуренция сдвигает цену к издержкам.', 720, 120, { group: 'Классика' }),
    makeNode('n9', 'counterargument', 'Исключения: редкие и уникальные блага', 'Антиквариат и земля не воспроизводятся трудом, но имеют цену.', 720, 240, { group: 'Критика' }),
    makeNode('n10', 'refinement', 'Маржиналистское уточнение: предельная полезность', 'Ценность последней доступной единицы объясняет парадокс воды и алмазов.', 490, 340, { dialecticStage: 'restructuring', date: '1871', group: 'Маржинализм' }),
    makeNode('n11', 'source', 'К. Менгер / У. Джевонс / Л. Вальрас (1871–1874)', 'Формулировка субъективной предельной полезности.', 490, 460, { epistemicStatus: 'HISTORICAL_FACT', date: '1871', sourceCitation: 'Menger, Grundsätze der Volkswirtschaftslehre (1871)', group: 'Источники' }),
    makeNode('n12', 'contradiction', 'Симметрия vs Асимметрия спроса и предложения', 'В краткосрочном периоде доминирует спрос, в долгосрочном — издержки воспроизводства.', 720, 370, { dialecticStage: 'contradiction', status: 'contested', group: 'Синтез' }),
    makeNode('n13', 'refinement', 'Модель «ножниц Маршалла»', 'Цена равновесия определяется пересечением кривых предельной полезности и издержек.', 930, 260, { dialecticStage: 'restructuring', date: '1890', group: 'Синтез' }),
    makeNode('n14', 'historical_change', 'Цифровой товар (нулевые предельные издержки)', 'Копирование ПО и данных разрушает связь цены с затратами на копию.', 930, 400, { epistemicStatus: 'HISTORICAL_FACT', date: '1995–2026', group: 'Современность' }),
    makeNode('n15', 'question', 'Как ценообразуются блага с ненулевым сетевым эффектом?', 'Если ценность растёт от числа пользователей, стандартное убывание полезности нарушается.', 930, 520, { group: 'Современность' }),
    makeNode('n16', 'hypothesis', 'Товар — не вещь, а воспроизводимое социальное отношение доступа', 'В постиндустриальной экономике объектом обмена всё чаще становится право доступа или подписка.', 680, 520, { subjectiveConfidence: 65, group: 'Современность' }),
    makeNode('n17', 'observation', 'Симуляция тарифа ЖКХ в «Живом городе»', 'При неэластичном спросе рост тарифа не снижает потребление, но растит долги.', 240, 480, { epistemicStatus: 'SOCIO_ECONOMIC_SIMULATION', linkedLabId: 'city', linkedRef: 'city:tariff_hike', group: 'Связи с лабораториями' }),
    makeNode('n18', 'experiment', 'Модель равновесия и кооперации в «Закономерностях»', 'Динамика кооперации при разных матрицах выигрышей.', 240, 590, { epistemicStatus: 'MATH_PHYSICAL_MODEL', linkedLabId: 'patterns', linkedRef: 'patterns:agent_cooperation', group: 'Связи с лабораториями' }),
    makeNode('n19', 'decision', 'Разделять товары воспроизводимые, уникальные и сетевые', 'В моделях ценообразования не смешивать режим издержек и режим лицензии.', 480, 590, { group: 'Выводы' }),
    makeNode('n20', 'new_problem', 'Оценка коммунальной услуги: товар или инфраструктурное право?', 'Пограничный статус благ с естественной монополией.', 60, 540, { group: 'Выводы' }),
    makeNode('n21', 'argument', 'Наличие естественной монополии исключает свободную конкуренцию', 'Пользователь не может произвольно сменить теплосеть в доме.', 60, 650, { group: 'Выводы' }),
    makeNode('n22', 'counterargument', 'Без ценового сигнала растут скрытые дефициты и износ сетей', 'Заниженный ниже себестоимости тариф ведёт к недоремонту инфраструктуры.', 310, 690, { group: 'Выводы' }),
  ];

  const edges: IdeaEdge[] = [
    { id: 'e1', fromId: 'n1', toId: 'n2', type: 'historically_precedes', label: 'переход к обмену', weight: 1 },
    { id: 'e2', fromId: 'n2', toId: 'n3', type: 'derives_from', label: 'свойство полезности', weight: 0.9 },
    { id: 'e3', fromId: 'n2', toId: 'n4', type: 'derives_from', label: 'пропорция обмена', weight: 0.9 },
    { id: 'e4', fromId: 'n3', toId: 'n5', type: 'contradicts', label: 'сталкивается с меновой', weight: 1 },
    { id: 'e5', fromId: 'n4', toId: 'n5', type: 'contradicts', label: 'парадокс ценности', weight: 1 },
    { id: 'e6', fromId: 'n6', toId: 'n5', type: 'supports', label: 'исторический пример', weight: 1 },
    { id: 'e7', fromId: 'n4', toId: 'n7', type: 'derives_from', label: 'объяснение пропорций', weight: 0.8 },
    { id: 'e8', fromId: 'n8', toId: 'n7', type: 'supports', label: 'подтверждает', weight: 0.85 },
    { id: 'e9', fromId: 'n9', toId: 'n7', type: 'contradicts', label: 'ограничивает', weight: 0.9 },
    { id: 'e10', fromId: 'n5', toId: 'n10', type: 'refines', label: 'переопределение', weight: 0.95 },
    { id: 'e11', fromId: 'n11', toId: 'n10', type: 'supports', label: 'источник', weight: 1 },
    { id: 'e12', fromId: 'n7', toId: 'n12', type: 'contradicts', label: 'спор школ', weight: 0.85 },
    { id: 'e13', fromId: 'n10', toId: 'n12', type: 'contradicts', label: 'спор школ', weight: 0.85 },
    { id: 'e14', fromId: 'n12', toId: 'n13', type: 'refines', label: 'синтез периодов', weight: 0.9 },
    { id: 'e15', fromId: 'n13', toId: 'n14', type: 'contradicts', label: 'новые ограничения', weight: 0.8 },
    { id: 'e16', fromId: 'n14', toId: 'n15', type: 'derives_from', label: 'порождает вопрос', weight: 0.9 },
    { id: 'e17', fromId: 'n15', toId: 'n16', type: 'refines', label: 'гипотеза', weight: 0.7 },
    { id: 'e18', fromId: 'n17', toId: 'n20', type: 'verified_by', label: 'даёт наблюдение', weight: 0.85 },
    { id: 'e19', fromId: 'n18', toId: 'n19', type: 'verified_by', label: 'расчёт', weight: 0.8 },
    { id: 'e20', fromId: 'n20', toId: 'n21', type: 'supports', label: 'аргумент за регулирование', weight: 0.9 },
    { id: 'e21', fromId: 'n21', toId: 'n22', type: 'contradicts', label: 'риск недоинвестирования', weight: 0.9 },
    { id: 'e22', fromId: 'n16', toId: 'n19', type: 'refines', label: 'классификация', weight: 0.8 },
  ];

  return {
    title: 'Развитие понятия «товар» (22 узла)',
    mode: 'graph',
    nodes,
    edges,
    versions: [
      {
        versionId: 'v1',
        label: 'v1 — Исходная карта (22 узла)',
        createdAt: new Date().toISOString(),
        nodes: JSON.parse(JSON.stringify(nodes)) as IdeaNode[],
        edges: JSON.parse(JSON.stringify(edges)) as IdeaEdge[],
      },
    ],
    selectedNodeId: 'n5',
    filterType: 'all',
  };
}

export function buildProbabilityTemplate(): IdeasAtlasState {
  const nodes: IdeaNode[] = [
    makeNode('p1', 'concept', 'Случайность и шанс', 'Азартные игры и оценка благоприятных исходов.', 80, 90, { date: 'XVI–XVII вв.', dialecticStage: 'initial_concept' }),
    makeNode('p2', 'source', 'Переписка Паскаля и Ферма (1654)', 'Задача о разделении ставки — рождение математического ожидания.', 300, 90, { epistemicStatus: 'HISTORICAL_FACT', date: '1654', sourceCitation: 'Pascal–Fermat Correspondence, 1654' }),
    makeNode('p3', 'thesis', 'Частотная интерпретация вероятности', 'Вероятность как предел относительной частоты при бесконечных повторениях.', 140, 240, { dialecticStage: 'development' }),
    makeNode('p4', 'thesis', 'Байесовская (субъективная/эпистемическая) интерпретация', 'Вероятность как мера рациональной степени уверенности при заданной информации.', 420, 240, { dialecticStage: 'opposite' }),
    makeNode('p5', 'contradiction', 'Единичное уникальное событие', 'Частотный подход не может прямо присвоить вероятность неповторимому историческому событию.', 280, 360, { dialecticStage: 'contradiction', status: 'contested' }),
    makeNode('p6', 'refinement', 'Аксиоматика Колмогорова (1933)', 'Теория меры объединяет математический аппарат для обеих интерпретаций.', 560, 360, { epistemicStatus: 'HISTORICAL_FACT', date: '1933', dialecticStage: 'restructuring', sourceCitation: 'Колмогоров А. Н., Основные понятия теории вероятностей (1933)' }),
    makeNode('p7', 'experiment', 'Байесовское обновление в «Закономерностях»', 'Численная проверка нормировки апостериорных гипотез.', 280, 480, { epistemicStatus: 'MATH_PHYSICAL_MODEL', linkedLabId: 'patterns', linkedRef: 'patterns:bayes_update' }),
  ];
  const edges: IdeaEdge[] = [
    { id: 'pe1', fromId: 'p1', toId: 'p2', type: 'historically_precedes', label: 'формализация', weight: 1 },
    { id: 'pe2', fromId: 'p2', toId: 'p3', type: 'derives_from', label: 'линия частотности', weight: 0.9 },
    { id: 'pe3', fromId: 'p2', toId: 'p4', type: 'derives_from', label: 'линия Лапласа–Байеса', weight: 0.9 },
    { id: 'pe4', fromId: 'p3', toId: 'p5', type: 'contradicts', label: 'ограничение частоты', weight: 1 },
    { id: 'pe5', fromId: 'p5', toId: 'p6', type: 'refines', label: 'аксиоматическое снятие', weight: 1 },
    { id: 'pe6', fromId: 'p7', toId: 'p4', type: 'verified_by', label: 'модель', weight: 0.9 },
  ];
  return {
    title: 'История понятия «вероятность»',
    mode: 'dialectic',
    nodes,
    edges,
    versions: [{ versionId: 'v1', label: 'v1 — Базовая версия', createdAt: new Date().toISOString(), nodes, edges }],
    selectedNodeId: 'p5',
    filterType: 'all',
  };
}

export function buildPropertyTemplate(): IdeasAtlasState {
  const nodes: IdeaNode[] = [
    makeNode('pr1', 'concept', 'Владение (фактический контроль)', 'Физическое удержание вещи без правового титула.', 100, 100, { dialecticStage: 'initial_concept' }),
    makeNode('pr2', 'concept', 'Право собственности (пучок правомочий)', 'Владение, пользование и распоряжение, признанные нормой.', 360, 100, { dialecticStage: 'development' }),
    makeNode('pr3', 'contradiction', 'Исключительность vs Общее благо / Инфраструктура', 'Абсолютное право собственника может блокировать общедоступные сети и проход.', 230, 240, { dialecticStage: 'contradiction', status: 'contested' }),
    makeNode('pr4', 'refinement', 'Общая долевая собственность в МКД', 'Сочетание индивидуальной квартиры и неделимого общего имущества дома.', 480, 240, { dialecticStage: 'restructuring' }),
    makeNode('pr5', 'experiment', 'Сценарий управления МКД в «Живом городе»', 'Сравнение ТСЖ и частной УК на сохранность сетей.', 230, 380, { epistemicStatus: 'SOCIO_ECONOMIC_SIMULATION', linkedLabId: 'city', linkedRef: 'city:mkd_governance' }),
  ];
  const edges: IdeaEdge[] = [
    { id: 'pre1', fromId: 'pr1', toId: 'pr2', type: 'historically_precedes', label: 'институционализация', weight: 1 },
    { id: 'pre2', fromId: 'pr2', toId: 'pr3', type: 'contradicts', label: 'конфликт интересов', weight: 1 },
    { id: 'pre3', fromId: 'pr3', toId: 'pr4', type: 'refines', label: 'разделение режимов', weight: 0.9 },
    { id: 'pre4', fromId: 'pr5', toId: 'pr4', type: 'verified_by', label: 'симуляция', weight: 0.85 },
  ];
  return {
    title: 'Исследование понятия «собственность»',
    mode: 'graph',
    nodes,
    edges,
    versions: [{ versionId: 'v1', label: 'v1 — Базовая версия', createdAt: new Date().toISOString(), nodes, edges }],
    selectedNodeId: 'pr3',
    filterType: 'all',
  };
}

export function buildTariffContradictionsTemplate(): IdeasAtlasState {
  const nodes: IdeaNode[] = [
    makeNode('t1', 'thesis', 'Тариф должен покрывать полные издержки и ремонт сетей', 'Иначе сети деградируют и растут аварии.', 120, 100),
    makeNode('t2', 'counterargument', 'Резкий рост тарифа снижает платёжеспособность бедных семей', 'Растёт задолженность, падает фактическая собираемость.', 420, 100),
    makeNode('t3', 'contradiction', 'Финансовая устойчивость ЖКХ vs Социальная доступность', 'Повышение цены не гарантирует роста сборов без адресных субсидий.', 270, 240, { status: 'contested' }),
    makeNode('t4', 'observation', 'Симуляция «Живой город»: рост тарифа +45% снижает собираемость', 'Зарегистрировано снижение удовлетворённости и рост долга.', 120, 380, { epistemicStatus: 'SOCIO_ECONOMIC_SIMULATION', linkedLabId: 'city' }),
    makeNode('t5', 'decision', 'Комбинированная политика: экономически обоснованный тариф + адресная субсидия', 'Позволяет сохранить ремонтный пул при защите уязвимых групп.', 420, 380),
  ];
  const edges: IdeaEdge[] = [
    { id: 'te1', fromId: 't1', toId: 't3', type: 'contradicts', label: 'требование ремонта', weight: 1 },
    { id: 'te2', fromId: 't2', toId: 't3', type: 'contradicts', label: 'бюджетное ограничение', weight: 1 },
    { id: 'te3', fromId: 't4', toId: 't2', type: 'supports', label: 'численное подтверждение', weight: 0.9 },
    { id: 'te4', fromId: 't3', toId: 't5', type: 'refines', label: 'компромиссная мера', weight: 0.9 },
  ];
  return {
    title: 'Карта противоречий городского тарифа',
    mode: 'argumentation',
    nodes,
    edges,
    versions: [{ versionId: 'v1', label: 'v1 — Базовая версия', createdAt: new Date().toISOString(), nodes, edges }],
    selectedNodeId: 't3',
    filterType: 'all',
  };
}

export function buildHypothesisEvolutionTemplate(): IdeasAtlasState {
  const nodes: IdeaNode[] = [
    makeNode('h1', 'question', 'Зависит ли период маятника от массы груза?', 'Исходный исследовательский вопрос.', 100, 100),
    makeNode('h2', 'hypothesis', 'Первичная гипотеза: более тяжёлый маятник качается быстрее', 'Интуитивное предположение до опыта.', 340, 100, { status: 'contested', subjectiveConfidence: 60 }),
    makeNode('h3', 'experiment', 'Замер в «Физическом театре» при m=1 кг и m=5 кг', 'При L=1 м измерен T ≈ 2.007 с в обоих случаях.', 340, 240, { epistemicStatus: 'MATH_PHYSICAL_MODEL', linkedLabId: 'physics' }),
    makeNode('h4', 'refinement', 'Уточнённая гипотеза: T = 2π√(L/g) не зависит от массы (при малых углах)', 'При больших углах появляется поправка на нелинейность sin(θ).', 340, 380, { status: 'resolved', subjectiveConfidence: 95 }),
  ];
  const edges: IdeaEdge[] = [
    { id: 'he1', fromId: 'h1', toId: 'h2', type: 'derives_from', label: 'попытка ответа', weight: 0.8 },
    { id: 'he2', fromId: 'h3', toId: 'h2', type: 'contradicts', label: 'опровержение опыта', weight: 1 },
    { id: 'he3', fromId: 'h3', toId: 'h4', type: 'supports', label: 'новый вывод', weight: 1 },
  ];
  return {
    title: 'Эволюция собственной гипотезы',
    mode: 'chronology',
    nodes,
    edges,
    versions: [{ versionId: 'v1', label: 'v1 — Базовая версия', createdAt: new Date().toISOString(), nodes, edges }],
    selectedNodeId: 'h2',
    filterType: 'all',
  };
}

export function buildAiDebateComparisonTemplate(): IdeasAtlasState {
  const nodes: IdeaNode[] = [
    makeNode('a1', 'question', 'Почему в 2000 году распространилась цифровая музыка?', 'Вопрос для сравнительного анализа.', 250, 80),
    makeNode('a2', 'argument', 'Ученик А (Технологический фактор): появление стандарта MP3 и массового ПК', 'Снижение порога копирования и передачи.', 100, 230, { epistemicStatus: 'AI_OUTPUT' }),
    makeNode('a3', 'argument', 'Ученик Б (Сетевой и экономический фактор): P2P-сети и снижение цен на накопители', 'Сетевой эффект ускорил переход быстрее правовых моделей.', 420, 230, { epistemicStatus: 'AI_OUTPUT' }),
    makeNode('a4', 'source', 'Карточка эпохи 2000: распространение широкополосного доступа и MP3', 'Требуется проверка дат и региональных отличий.', 250, 360, { epistemicStatus: 'HISTORICAL_FACT', linkedLabId: 'epochs' }),
    makeNode('a5', 'new_problem', 'Недостаточно данных для выделения единственной причины', 'Оба фактора действовали совместно; нужна статистика по странам.', 250, 490, { status: 'contested' }),
  ];
  const edges: IdeaEdge[] = [
    { id: 'ae1', fromId: 'a2', toId: 'a1', type: 'supports', label: 'позиция А', weight: 0.8 },
    { id: 'ae2', fromId: 'a3', toId: 'a1', type: 'supports', label: 'позиция Б', weight: 0.8 },
    { id: 'ae3', fromId: 'a4', toId: 'a2', type: 'supports', label: 'источник', weight: 0.7 },
    { id: 'ae4', fromId: 'a4', toId: 'a3', type: 'supports', label: 'источник', weight: 0.7 },
    { id: 'ae5', fromId: 'a2', toId: 'a5', type: 'refines', label: 'недостаточность', weight: 0.8 },
    { id: 'ae6', fromId: 'a3', toId: 'a5', type: 'refines', label: 'недостаточность', weight: 0.8 },
  ];
  return {
    title: 'Сравнительная карта аргументов двух ИИ-учеников',
    mode: 'argumentation',
    nodes,
    edges,
    versions: [{ versionId: 'v1', label: 'v1 — Базовая версия', createdAt: new Date().toISOString(), nodes, edges }],
    selectedNodeId: 'a5',
    filterType: 'all',
  };
}

export const IDEA_TEMPLATES: IdeaTemplateMeta[] = [
  { id: 'commodity', title: '1. Развитие понятия «товар» (22 узла)', description: 'Полноразмерный диалектический и экономический граф с источниками и связями с лабораториями.', builder: buildCommodityTemplate },
  { id: 'probability', title: '2. История понятия «вероятность»', description: 'От переписки Паскаля и Ферма до частотного/байесовского спора и Колмогорова.', builder: buildProbabilityTemplate },
  { id: 'property', title: '3. Исследование понятия «собственность»', description: 'Пучок правомочий, общее имущество МКД и конфликты инфраструктуры.', builder: buildPropertyTemplate },
  { id: 'tariff', title: '4. Карта противоречий городского тарифа', description: 'Аргументационный разбор баланса между ремонтом сетей и доступностью ЖКХ.', builder: buildTariffContradictionsTemplate },
  { id: 'hypothesis', title: '5. Эволюция собственной гипотезы', description: 'Путь от интуитивного предположения к опровержению и уточнённой физической формуле.', builder: buildHypothesisEvolutionTemplate },
  { id: 'ai_debate', title: '6. Сравнительная карта аргументов ИИ-учеников', description: 'Сопоставление двух версий с оговоркой о недостаточности данных.', builder: buildAiDebateComparisonTemplate },
];

export interface FormalStructureReport {
  unsupportedTheses: string[];
  contestedContradictions: string[];
  fallacyWarnings: string[];
  disclaimer: string;
}

/**
 * Проверка формальной связности графа аргументов (без заявления об абсолютной истинности тезисов).
 */
export function analyzeArgumentGraph(atlas: IdeasAtlasState): FormalStructureReport {
  const unsupportedTheses: string[] = [];
  const contestedContradictions: string[] = [];
  const fallacyWarnings: string[] = [];

  for (const node of atlas.nodes) {
    if (node.type === 'thesis' || node.type === 'decision') {
      const incomingSupport = atlas.edges.filter(
        (e) => e.toId === node.id && (e.type === 'supports' || e.type === 'verified_by')
      );
      if (incomingSupport.length === 0) {
        unsupportedTheses.push(`Узел «${node.title}» не имеет входящих поддерживающих аргументов или измерений.`);
      }
    }
    if (node.type === 'contradiction' && node.status !== 'resolved') {
      contestedContradictions.push(`Открытое противоречие: «${node.title}» (допустимо в диалектике).`);
    }
    if (node.fallacyNote && node.fallacyNote.trim().length > 0) {
      fallacyWarnings.push(`Узел «${node.title}»: ${node.fallacyNote}`);
    }
  }

  return {
    unsupportedTheses,
    contestedContradictions,
    fallacyWarnings,
    disclaimer:
      'Проверка оценивает только структурную связность графа (наличие посылок, источников и открытых возражений) и НЕ доказывает эмпирическую истинность посылок.',
  };
}

export function exportAtlasToMarkdown(atlas: IdeasAtlasState): string {
  const lines: string[] = [
    `# ${atlas.title}`,
    '',
    `> Режим: ${atlas.mode} | Узлов: ${atlas.nodes.length} | Связей: ${atlas.edges.length}`,
    '',
    '## Узлы карты',
    '',
  ];

  for (const n of atlas.nodes) {
    const typeLabel = IDEA_NODE_LABELS[n.type]?.label ?? n.type;
    lines.push(`### [${n.id}] (${typeLabel}) ${n.title}`);
    lines.push(`- **Статус:** ${n.status} | **Субъективная уверенность:** ${n.subjectiveConfidence}% | **Достоверность:** ${n.epistemicStatus}`);
    lines.push(`- **Группа:** ${n.group} | **Дата:** ${n.date} | **Версия:** v${n.version}`);
    if (n.sourceCitation) lines.push(`- **Источник:** ${n.sourceCitation}`);
    if (n.linkedLabId) lines.push(`- **Связь с лабораторией:** ${n.linkedLabId} (${n.linkedRef ?? 'ссылка'})`);
    if (n.fallacyNote) lines.push(`- **Логическое замечание:** ${n.fallacyNote}`);
    lines.push('');
    lines.push(n.content);
    lines.push('');
  }

  lines.push('## Смысловые связи', '');
  for (const e of atlas.edges) {
    const fromTitle = atlas.nodes.find((n) => n.id === e.fromId)?.title ?? e.fromId;
    const toTitle = atlas.nodes.find((n) => n.id === e.toId)?.title ?? e.toId;
    lines.push(`- **${fromTitle}** —[${e.type}: ${e.label}]→ **${toTitle}**`);
  }

  return lines.join('\n');
}

export function exportAtlasToSvg(atlas: IdeasAtlasState): string {
  const width = 1120;
  const height = 780;
  const escapeXml = (s: string): string =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const edgeSvgs = atlas.edges
    .map((e) => {
      const a = atlas.nodes.find((n) => n.id === e.fromId);
      const b = atlas.nodes.find((n) => n.id === e.toId);
      if (!a || !b) return '';
      const stroke = e.type === 'contradicts' ? '#dc2626' : e.type === 'verified_by' ? '#0d9488' : '#64748b';
      return `<line x1="${a.x + 85}" y1="${a.y + 24}" x2="${b.x + 85}" y2="${b.y + 24}" stroke="${stroke}" stroke-width="1.8" marker-end="url(#arrow)" />`;
    })
    .join('\n');

  const nodeSvgs = atlas.nodes
    .map((n) => {
      const col = IDEA_NODE_LABELS[n.type]?.color ?? '#334155';
      const title = escapeXml(n.title.slice(0, 28));
      const kind = escapeXml(IDEA_NODE_LABELS[n.type]?.label ?? n.type);
      return `<g transform="translate(${n.x}, ${n.y})">
        <rect width="170" height="48" rx="6" fill="#ffffff" stroke="${col}" stroke-width="2" />
        <text x="8" y="16" font-family="sans-serif" font-size="10" fill="${col}" font-weight="bold">${kind}</text>
        <text x="8" y="33" font-family="sans-serif" font-size="11" fill="#0f172a">${title}</text>
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
      <path d="M0,0 L0,6 L7,3 z" fill="#475569" />
    </marker>
  </defs>
  <rect width="100%" height="100%" fill="#f8fafc" />
  <text x="20" y="28" font-family="sans-serif" font-size="16" font-weight="bold" fill="#0f172a">${escapeXml(atlas.title)}</text>
  ${edgeSvgs}
  ${nodeSvgs}
</svg>`;
}
