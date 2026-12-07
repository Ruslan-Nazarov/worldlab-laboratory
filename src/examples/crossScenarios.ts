import type { CrossLabPacket, LabId, World } from '../core-model/types';
import { attachSourceSnapshot, buildCrossLabPacket } from '../persistence/crossLabAdapter';
import { createInitialCityState, stepCitySimulation, type CityState } from '../modules/city/cityModel';
import { runMonteCarloPatterns, stepAgentCooperation, updateBayesWithEvidence, type PatternsLabState } from '../modules/patterns/patternsModel';
import { buildProbabilityTemplate, type IdeasAtlasState, type IdeaNode } from '../modules/ideas/ideasModel';
import { executeAiSchoolTask, type AiSchoolState } from '../modules/ai-school/aiSchoolModel';
import type { EpochsLabState } from '../modules/epochs/epochsModel';
import { solveDcCircuit, type PhysicsLabState } from '../modules/physics/physicsModel';
import { SeededPRNG } from '../simulation/prng';

export interface CrossScenarioStep {
  stepNumber: number;
  labId: LabId;
  actionTitle: string;
  explanation: string;
}

export interface CrossScenarioDefinition {
  id: 'scenario-a' | 'scenario-b' | 'scenario-c' | 'scenario-d' | 'scenario-e';
  code: string;
  title: string;
  subtitle: string;
  labsInvolved: LabId[];
  steps: CrossScenarioStep[];
}

export const CROSS_SCENARIOS: CrossScenarioDefinition[] = [
  {
    id: 'scenario-a',
    code: 'Сценарий А',
    title: '«Город и тариф»',
    subtitle: 'Живой город → Лаборатория закономерностей → Атлас мысли → Школа ИИ',
    labsInvolved: ['city', 'patterns', 'ideas', 'ai-school'],
    steps: [
      { stepNumber: 1, labId: 'city', actionTitle: 'Создать город и повысить тариф ЖКХ (+45%)', explanation: 'Прогон 6 месяцев на базовом (100 у.е.) и повышенном (145 у.е.) тарифе для измерения собираемости и долгов.' },
      { stepNumber: 2, labId: 'patterns', actionTitle: 'Перенести два ряда в «Закономерности»', explanation: 'Анализ распределения сборов методом Монте-Карло.' },
      { stepNumber: 3, labId: 'ideas', actionTitle: 'Сформулировать и уточнить тезис в «Атласе мысли»', explanation: 'Добавление наблюдения с контраргументом о неэластичности и долге.' },
      { stepNumber: 4, labId: 'ai-school', actionTitle: 'Дать ИИ-ученику задачу объяснить результат', explanation: 'Ученик даёт объяснение с обязательной оговоркой о модельности города.' },
    ],
  },
  {
    id: 'scenario-b',
    code: 'Сценарий Б',
    title: '«Как ученик открывает закон»',
    subtitle: 'Физический театр → Школа ИИ → Атлас мысли',
    labsInvolved: ['physics', 'ai-school', 'ideas'],
    steps: [
      { stepNumber: 1, labId: 'physics', actionTitle: 'Собрать цепь DC и собрать пары (U, I)', explanation: 'Снятие измерений для R₁ = 10 Ом при U = 2, 4, 6, 8 В.' },
      { stepNumber: 2, labId: 'ai-school', actionTitle: 'Передать ТОЛЬКО измерения ИИ-ученику', explanation: 'Ученик регрессией выводит I = U/10 без доступа к номиналу резистора.' },
      { stepNumber: 3, labId: 'physics', actionTitle: 'Изменить сопротивление (R₁ = 20 Ом) и перепроверить', explanation: 'Повторная передача измерений проверяет обобщение закона Ома.' },
      { stepNumber: 4, labId: 'ideas', actionTitle: 'Зафиксировать развитие гипотезы в «Атласе мысли»', explanation: 'Добавление узлов эксперимента и подтверждённой зависимости.' },
    ],
  },
  {
    id: 'scenario-c',
    code: 'Сценарий В',
    title: '«Эпоха и город»',
    subtitle: 'Машина эпох (2000 г.) → Живой город (модельные предположения)',
    labsInvolved: ['epochs', 'city'],
    steps: [
      { stepNumber: 1, labId: 'epochs', actionTitle: 'Выбрать документированный контекст 2000 года', explanation: 'Карточка 2000 г. с источником о высокой инфляции и износе теплосетей.' },
      { stepNumber: 2, labId: 'city', actionTitle: 'Создать сценарий города с явной пометкой допущений', explanation: 'Сравнение исторически мотивированного фона и альтернативного инвестиционного решения.' },
    ],
  },
  {
    id: 'scenario-d',
    code: 'Сценарий Г',
    title: '«От правил к обществу»',
    subtitle: 'Лаборатория закономерностей → Школа ИИ → Живой город → Атлас мысли',
    labsInvolved: ['patterns', 'ai-school', 'city', 'ideas'],
    steps: [
      { stepNumber: 1, labId: 'patterns', actionTitle: 'Запустить агентную модель кооперации', explanation: 'Измерение доли кооператоров за 10 шагов.' },
      { stepNumber: 2, labId: 'ai-school', actionTitle: 'Объяснить локальные правила в «Школе ИИ»', explanation: 'Анализ влияния взаимности на общую устойчивость.' },
      { stepNumber: 3, labId: 'city', actionTitle: 'Перенести уровень кооперации в дисциплину жителей города', explanation: 'Обновление cooperativeDiscipline домохозяйств и сравнение собираемости.' },
      { stepNumber: 4, labId: 'ideas', actionTitle: 'Сохранить карту аргументов в «Атласе мысли»', explanation: 'Фиксация выводов и ограничений переноса.' },
    ],
  },
  {
    id: 'scenario-e',
    code: 'Сценарий Д',
    title: '«История идеи»',
    subtitle: 'Машина эпох → Атлас мысли → Лаборатория закономерностей / Физический театр',
    labsInvolved: ['epochs', 'ideas', 'patterns'],
    steps: [
      { stepNumber: 1, labId: 'epochs', actionTitle: 'Собрать датированные карточки (1900, 1950, 1980)', explanation: 'Выбор фактов науки и вычислений с источниками.' },
      { stepNumber: 2, labId: 'ideas', actionTitle: 'Построить хронологический граф «Вероятность»', explanation: 'Связь исторических источников с формулировкой аксиом.' },
      { stepNumber: 3, labId: 'patterns', actionTitle: 'Проверить теорему Байеса на действующей модели', explanation: 'Непосредственный расчёт обновления вероятностей.' },
    ],
  },
];

/**
 * Выполняет сквозной сценарий целиком на копии мира (полностью воспроизводимо и интерактивно).
 * Возвращает обновлённый мир, сформированный пакет межлабораторного переноса и целевую лабораторию для показа результата.
 */
export function executeCrossScenario(
  world: World,
  scenarioId: CrossScenarioDefinition['id']
): { updatedWorld: World; packets: CrossLabPacket[]; targetLab: LabId; summaryLog: string[] } {
  const nextWorld: World = JSON.parse(JSON.stringify(world)) as World;
  if (['scenario-a','scenario-b','scenario-d'].includes(scenarioId) && nextWorld.labStates['ai-school'].paused) {
    throw new Error('Возобновите обучение в Школе ИИ перед запуском этого примера.');
  }
  const prng = new SeededPRNG(nextWorld.seed);
  const packets: CrossLabPacket[] = [];
  const summaryLog: string[] = [];

  if (scenarioId === 'scenario-a') {
    let baseCity = createInitialCityState(nextWorld.seed);
    let hikedCity = createInitialCityState(nextWorld.seed);
    hikedCity.parameters.utilityTariff = 145;
    const alternativeRandom = prng.clone();

    for (let m = 0; m < 6; m++) {
      baseCity = stepCitySimulation(baseCity, prng);
      hikedCity = stepCitySimulation(hikedCity, alternativeRandom);
    }
    nextWorld.labStates.city = hikedCity;

    const pkt1 = buildCrossLabPacket(
      'city_rules_to_patterns',
      'Сценарий А: собираемость при тарифе 100 vs 145 у.е.',
      'SOCIO_ECONOMIC_SIMULATION',
      'MATH_PHYSICAL_MODEL',
      [
        { sourceField: 'collectionRate', sourceUnit: 'доля 0..1', targetField: 'trueMean', targetUnit: '%' },
        { sourceField: 'collectionRate history', sourceUnit: 'доля', targetField: 'noiseStd', targetUnit: 'п.п.' },
      ],
      {
        seed: world.seed, tariffBefore: baseCity.parameters.utilityTariff, tariffAfter: hikedCity.parameters.utilityTariff,
        baseCollectionRate: baseCity.collectionRate,
        hikedCollectionRate: hikedCity.collectionRate,
        baseSeries: baseCity.history.map((h) => h.collectionRate),
        hikedSeries: hikedCity.history.map((h) => h.collectionRate),
      }
    );
    attachSourceSnapshot(nextWorld, pkt1);
    packets.push(pkt1);

    const patterns = nextWorld.labStates.patterns as PatternsLabState;
    patterns.activeModel = 'monte_carlo';
    const differences = hikedCity.history.slice(1).map((row, i) => (row.collectionRate - baseCity.history[i + 1].collectionRate) * 100);
    const avg = differences.reduce((a,b) => a+b,0) / differences.length;
    const spread = Math.sqrt(differences.reduce((s,x) => s+(x-avg)**2,0) / differences.length);
    patterns.monteCarlo = runMonteCarloPatterns(nextWorld.seed, 150, differences.length, avg, spread, differences);
    pkt1.data.pairedDifferencesPp = differences;
    pkt1.unitMapping = [{sourceField:'hikedSeries − baseSeries',sourceUnit:'доля',targetField:'pairedDifferencesPp',targetUnit:'п.п.'}];
    patterns.monteCarlo.summary!.note = 'Интервал среднего по повторным выборкам месяцев. Месяцы не являются независимыми опытами города.';

    const ideas = nextWorld.labStates.ideas as IdeasAtlasState;
    const obsNode: IdeaNode = {
      id: `n-scen-a-${Date.now()}`,
      type: 'observation',
      title: `Сценарий А: собираемость составила ${(hikedCity.collectionRate * 100).toFixed(1)}%`,
      content: `При тарифе 145 у.е. за 6 мес. долг вырос до ${Math.round(
        hikedCity.households.reduce((s, h) => s + h.utilityDebt, 0)
      )} у.е. (база: ${(baseCity.collectionRate * 100).toFixed(1)}%).`,
      author: 'Сценарий А',
      date: new Date().toISOString().slice(0,10),
      version: 1,
      status: 'active',
      subjectiveConfidence: 85,
      epistemicStatus: 'SOCIO_ECONOMIC_SIMULATION',
      group: 'Сценарий А',
      x: 540,
      y: 660,
      linkedLabId: 'city', linkedRef: pkt1.id,
    };
    ideas.nodes.push(obsNode);
    ideas.selectedNodeId = obsNode.id;

    let ai = nextWorld.labStates['ai-school'] as AiSchoolState;
    ai = executeAiSchoolTask(ai, 'city_tariff', ai.students[0].id, 'Укажи оговорку о модельности города.', {
      tariffBefore: baseCity.parameters.utilityTariff, tariffAfter: hikedCity.parameters.utilityTariff,
      collectionBefore: baseCity.collectionRate, collectionAfter: hikedCity.collectionRate,
      debtAfter: Math.round(hikedCity.households.reduce((s, h) => s + h.utilityDebt, 0)),
    });
    if (ai.attempts[0]?.taskId === 'city_tariff') ai.attempts[0].packetId = pkt1.id;
    nextWorld.labStates['ai-school'] = ai;

    summaryLog.push(
      `1. Живой город: 6 мес. прогона (тариф 100 → 145). Собираемость: ${(baseCity.collectionRate * 100).toFixed(1)}% → ${(hikedCity.collectionRate * 100).toFixed(1)}%.`,
      `2. Закономерности: Парные различия по месяцам, интервал среднего пересчёта (п.п.) = [${patterns.monteCarlo.summary?.ci95Low.toFixed(1)}, ${patterns.monteCarlo.summary?.ci95High.toFixed(1)}].`,
      '3. Атлас мысли: добавлен узел наблюдения.',
      '4. Школа ИИ: ученик дал интерпретацию с оговоркой о модельности.'
    );
    nextWorld.crossLinks.push(...packets);
    nextWorld.activeLab = 'ai-school';
    return { updatedWorld: nextWorld, packets, targetLab: 'ai-school', summaryLog };
  }

  if (scenarioId === 'scenario-b') {
    const physics = nextWorld.labStates.physics as PhysicsLabState;
    physics.activeDomain = 'circuits';
    physics.circuits.topology = 'single_resistor';
    Object.assign(physics.circuits, { emfV: 8, internalROhm: 0, switchClosed: true, r1Ohm: 10 });
    let ai = nextWorld.labStates['ai-school'];
    ai.customMeasurements = [2,4,6,8].map(u => ({u, i: solveDcCircuit('single_resistor', true, u, 0, 10, 20, 30).totalCurrentA}));
    physics.circuits.lastSolve = solveDcCircuit('single_resistor', true, 8, 0, 10, 20, 30);
    physics.circuits.measurementsTable = ai.customMeasurements.map(({u, i}, index) => ({
      id: index + 1, voltageSourceV:u, voltageLoadV:u, currentTotalA:i, rTotalOhm:10, powerW:u*i, timestamp:`00:0${index + 1}`
    }));
    const first = buildCrossLabPacket('physics_measurements_to_ai', 'Первая серия измерений', 'MATH_PHYSICAL_MODEL', 'AI_OUTPUT',
      [{sourceField:'U,I',sourceUnit:'В, А',targetField:'measurements',targetUnit:'В, А'}], {measurements: ai.customMeasurements, seed: world.seed});
    attachSourceSnapshot(nextWorld, first);
    packets.push(first);
    ai = executeAiSchoolTask(ai, 'ohms_law', ai.students[0].id, '');
    if (ai.attempts[0]?.taskId === 'ohms_law') ai.attempts[0].packetId = first.id;
    Object.assign(physics.circuits, {r1Ohm: 20, emfV: 10, internalROhm: 0, switchClosed: true});
    const measurements = [2, 4, 6, 8, 10].map((v, idx) => {
      const sol = solveDcCircuit('single_resistor', true, v, 0, 20, 20, 30);
      return {
        id: idx + 1,
        voltageSourceV: v,
        rTotalOhm: 20,
        currentTotalA: sol.totalCurrentA,
        voltageLoadV: sol.nodeVoltagesV.U_load ?? v,
        powerW: Number((v * sol.totalCurrentA).toFixed(4)),
        timestamp: `00:0${idx + 1}`,
      };
    });
    physics.circuits.measurementsTable = measurements;
    physics.circuits.lastSolve = solveDcCircuit('single_resistor', true, 10, 0, 20, 20, 30);

    const pkt = buildCrossLabPacket(
      'physics_measurements_to_ai',
      'Сценарий Б: только измерения (U, I) без номинала R₁=20 Ом',
      'MATH_PHYSICAL_MODEL',
      'AI_OUTPUT',
      [
        { sourceField: 'voltageLoadV', sourceUnit: 'В', targetField: 'u', targetUnit: 'В' },
        { sourceField: 'currentTotalA', sourceUnit: 'А', targetField: 'i', targetUnit: 'А' },
      ],
      { seed: world.seed, measurements: measurements.map((m) => ({ u: m.voltageLoadV, i: m.currentTotalA })) }
    );
    attachSourceSnapshot(nextWorld, pkt);
    packets.push(pkt);

    ai.customMeasurements = measurements.map((m) => ({ u: m.voltageLoadV, i: m.currentTotalA }));
    ai = executeAiSchoolTask(ai, 'ohms_law', ai.students[0].id, 'Проверь пропорциональность через (0,0).');
    nextWorld.labStates['ai-school'] = ai;

    const ideas = nextWorld.labStates.ideas as IdeasAtlasState;
    if (ai.attempts[0]?.taskId === 'ohms_law') ai.attempts[0].packetId = pkt.id;
    const hypNode: IdeaNode = {
      id: `n-scen-b-${Date.now()}`,
      type: 'experiment',
      title: `Сценарий Б: ИИ открыл ${ai.attempts[0]?.predictedFormula ?? 'I = U / 20'}`,
      content: `По 5 измерениям (U, I) при скрытом R=20 Ом символический ученик получил R²=${ai.attempts[0]?.r2Score ?? 1}.`,
      author: 'Сценарий Б',
      date: new Date().toISOString().slice(0,10),
      version: 1,
      status: 'resolved',
      subjectiveConfidence: 96,
      epistemicStatus: 'AI_OUTPUT',
      group: 'Сценарий Б',
      x: 780,
      y: 660,
      linkedLabId: 'ai-school', linkedRef: pkt.id,
    };
    ideas.nodes.push(hypNode);

    summaryLog.push(
      '1. Физический театр: сняты 4 пары для 10 Ом и 5 пар для 20 Ом.',
      '2. Школа ИИ: переданы ТОЛЬКО измерения без скрытой формулы.',
      `3. Ученик вывел: ${ai.attempts[0]?.predictedFormula} (R² = ${ai.attempts[0]?.r2Score}).`,
      '4. Атлас мысли: зафиксировано развитие гипотезы.'
    );
    nextWorld.crossLinks.push(...packets);
    nextWorld.activeLab = 'ai-school';
    return { updatedWorld: nextWorld, packets, targetLab: 'ai-school', summaryLog };
  }

  if (scenarioId === 'scenario-c') {
    const epochs = nextWorld.labStates.epochs as EpochsLabState;
    epochs.selectedYear = 2000;
    epochs.selectedCardId = 'ep-2000-city-rf';
    const card = epochs.cards.find((c) => c.id === 'ep-2000-city-rf');
    if (!card || card.verificationStatus !== 'confirmed_by_source') throw new Error('Для сценария требуется проверенная карточка городского контекста 2000 года.');

    const pkt = buildCrossLabPacket(
      'epoch_fact_to_city',
      'Сценарий В: исторический фон 2000 года → предпосылка города',
      'HISTORICAL_FACT',
      'SOCIO_ECONOMIC_SIMULATION',
      [
        { sourceField: 'macroContext2000', sourceUnit: 'исторический год', targetField: 'inflationMonthly', targetUnit: 'доля/мес' },
      ],
      { cardTitle: card?.title, year: 2000, sourceTitle: card?.sourceTitle }
    );
    attachSourceSnapshot(nextWorld, pkt);
    packets.push(pkt);

    let histCity = createInitialCityState(nextWorld.seed);
    histCity.cityName = 'Модельный город (предпосылки 2000 г.)';
    histCity.parameters.historical2000Mode = true;
    histCity.parameters.inflationMonthly = 0.015;
    histCity.parameters.unemploymentShock = 0.11;
    histCity.events.unshift({
      month: 0,
      category: 'epoch',
      message: 'Применён перенос из «Машины эпох» (2000 г.): заданы лишь сценарные предпосылки, не точная реконструкция.',
    });
    for (let m = 0; m < 4; m++) {
      histCity = stepCitySimulation(histCity, prng);
    }
    nextWorld.labStates.city = histCity;

    summaryLog.push(
      '1. Машина эпох: выбрана подтверждённая карточка контекста 2000 г.',
      '2. Живой город: запущен сценарий с явной пометкой «модельное предположение, не точная реконструкция».'
    );
    nextWorld.crossLinks.push(...packets);
    nextWorld.activeLab = 'city';
    return { updatedWorld: nextWorld, packets, targetLab: 'city', summaryLog };
  }

  if (scenarioId === 'scenario-d') {
    const patterns = nextWorld.labStates.patterns as PatternsLabState;
    patterns.activeModel = 'agent_cooperation';
    let coop = patterns.cooperation;
    for (let i = 0; i < 10; i++) {
      coop = stepAgentCooperation(coop, prng);
    }
    patterns.cooperation = coop;

    const pkt = buildCrossLabPacket(
      'patterns_rule_to_city',
      `Сценарий Г: доля кооперации ${(coop.cooperationRate * 100).toFixed(1)}% → дисциплина домохозяйств`,
      'MATH_PHYSICAL_MODEL',
      'SOCIO_ECONOMIC_SIMULATION',
      [
        { sourceField: 'cooperationRate', sourceUnit: 'доля 0..1', targetField: 'cooperativeDiscipline', targetUnit: 'коэфф. 0..1' },
      ],
      { cooperationRate: coop.cooperationRate }
    );
    attachSourceSnapshot(nextWorld, pkt);
    packets.push(pkt);

    let city = nextWorld.labStates.city as CityState;
    city.households.forEach((h) => {
      h.cooperativeDiscipline = Math.max(0.4, Math.min(0.99, coop.cooperationRate));
    });
    city = stepCitySimulation(city, prng);
    nextWorld.labStates.city = city;

    const conclusion = `После 10 шагов кооперация ${(coop.cooperationRate*100).toFixed(1)}%; после переноса собираемость ${(city.collectionRate*100).toFixed(1)}%. Это модельное соответствие, причинность требует контрольного прогона.`;
    const school = nextWorld.labStates['ai-school'];
    const student = school.students.find(s => s.id === school.selectedStudentId) ?? school.students[0];
    student.memory.push(conclusion);
    student.attemptsCount += 1;
    school.attempts.unshift({ studentId: student.id, packetId: pkt.id, taskId:'cooperation_transfer',
      hypothesis:'В этой модели кооперация влияет на готовность домохозяйств оплачивать услуги.',
      explanation:conclusion, passed:true, score:85, epistemicStatus:'AI_OUTPUT', learningModeNote:'Символический разбор результатов прогона',
      trace:[{ step:1, action:'Чтение выходных данных', observation:conclusion }] });

    const atlas = nextWorld.labStates.ideas;
    atlas.nodes.push({ ...atlas.nodes[0], id: crypto.randomUUID(), type: 'observation', title: 'Кооперация и платежи', content: conclusion,
      author: 'Сценарий Г', date: new Date().toISOString().slice(0,10), epistemicStatus: 'SOCIO_ECONOMIC_SIMULATION', linkedLabId: 'city', linkedRef: pkt.id });
    pkt.data = {...pkt.data, seed: world.seed, collectionRate: city.collectionRate};
    summaryLog.push(
      `1. Закономерности: за 10 шагов доля кооперации агентов составила ${(coop.cooperationRate * 100).toFixed(1)}%.`,
      `2. Живой город: правило перенесено в дисциплину домохозяйств, собираемость = ${(city.collectionRate * 100).toFixed(1)}%.`
    );
    nextWorld.crossLinks.push(...packets);
    nextWorld.activeLab = 'city';
    return { updatedWorld: nextWorld, packets, targetLab: 'city', summaryLog };
  }

  // scenario-e: История идеи
  const epochs = nextWorld.labStates.epochs as EpochsLabState;
  epochs.mode = 'decade';
  epochs.selectedYear = 1950;
  const probAtlas = buildProbabilityTemplate();
  nextWorld.labStates.ideas = probAtlas;

  const cards = [1900,1950,1980].flatMap(year => epochs.cards.filter(c => c.year === year && c.verificationStatus === 'confirmed_by_source').slice(0,1));
  if (cards.length !== 3) throw new Error('Нужна хотя бы одна проверенная карточка для каждого года: 1900, 1950 и 1980.');
  const pat = nextWorld.labStates.patterns;
  pat.activeModel = 'bayes_update';
  pat.bayes = updateBayesWithEvidence(pat.bayes, '+');
  const pkt = buildCrossLabPacket(
    'epoch_cards_to_ideas',
    'Сценарий Д: хронология «Вероятность» (эпохи → Атлас мысли → Закономерности)',
    'HISTORICAL_FACT',
    'USER_HYPOTHESIS',
    [{ sourceField: 'year', sourceUnit: 'год', targetField: 'date', targetUnit: 'хронология' }],
    { cards: cards.map(c => ({id:c.id, year:c.year, source:c.sourceTitle})), posteriors: pat.bayes.hypotheses.map(h => h.prior), seed: world.seed }
  );
  for (const card of cards) {
    probAtlas.nodes.push({ ...probAtlas.nodes[0], id: crypto.randomUUID(), type: 'source', title: card.title, date: card.dateLabel,
      content: card.description, sourceCitation: card.sourceTitle, epistemicStatus: card.epistemicStatus, linkedLabId: 'epochs', linkedRef: pkt.id });
  }
  attachSourceSnapshot(nextWorld, pkt);
  packets.push(pkt);

  summaryLog.push(
    '1. Машина эпох: отобраны карточки развития вычислений и науки.',
    '2. Атлас мысли: открыт диалектический граф «История понятия вероятность».',
    '3. Выполнено байесовское обновление в «Закономерностях».'
  );
  nextWorld.crossLinks.push(...packets);
  nextWorld.activeLab = 'ideas';
  return { updatedWorld: nextWorld, packets, targetLab: 'ideas', summaryLog };
}
