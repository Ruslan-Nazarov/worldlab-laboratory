import type { VerificationStatus } from '../../core-model/epistemic';
import { SeededPRNG } from '../../simulation/prng';

export type BuildingKind =
  | 'residential'
  | 'heating_plant'
  | 'water_station'
  | 'power_substation'
  | 'enterprise'
  | 'school_clinic'
  | 'park_street';

export interface CityTile {
  id: string;
  gx: number;
  gy: number;
  kind: BuildingKind;
  name: string;
  condition: number; // 0..100 %
  capacity: number;
  load: number;
  activeFailure: boolean;
  failureSeverity: number; // 0..1
}

export interface HouseholdGroup {
  id: 'low' | 'mid' | 'high';
  label: string;
  count: number;
  avgWage: number; // у.е./мес
  employmentRate: number; // 0..1
  savings: number; // суммарные накопления группы
  utilityDebt: number; // задолженность по ЖКХ
  satisfaction: number; // 0..100
  serviceAccess: number; // 0..100
  cooperativeDiscipline: number; // 0..1 (может обновляться из Закономерностей)
}

export interface CityParameters {
  utilityTariff: number; // у.е. на домохозяйство в месяц
  inflationMonthly: number; // доля, например 0.005
  unemploymentShock: number; // 0..0.35
  subsidyThresholdIncome: number; // порог для субсидии
  subsidyShare: number; // доля компенсации тарифа (0..0.8)
  infraInvestPerMonth: number; // вложения в ремонт сетей (у.е./мес)
  resourceScarcity: number; // 0..0.5 (дефицит топлива/воды)
  historical2000Mode: boolean;
}

export interface LegalNorm {
  id: string;
  title: string;
  scope: 'tariff' | 'mkd_management' | 'subsidy' | 'sanctions';
  description: string;
  active: boolean;
  tariffCap: number;
  mandatoryRepairShare: number; // доля сбора, идущая на ремонт
  mkdMode: 'municipal' | 'private_uk' | 'hoa_coop';
  disputePenaltyRate: number;
  verificationStatus: VerificationStatus;
  disclaimer: string;
}

export interface RoleAgentState {
  role: 'Мэр' | 'Житель' | 'Управляющая организация' | 'Предприниматель' | 'Регулятор';
  state: string;
  lastAction: string;
}

export interface CityLedger {
  month: number;
  totalHouseholdIncome: number;
  totalTaxesCollected: number;
  totalUtilityBilled: number;
  totalUtilityPaid: number;
  totalSubsidiesPaid: number;
  totalRepairSpent: number;
  totalConsumptionSpent: number;
  externalResourceCost: number;
  netBalanceCheck: number; // Должен сходиться до 0 (в пределах округления 1e-4)
}

export interface CityEventLog {
  month: number;
  category: 'policy' | 'failure' | 'economy' | 'legal' | 'epoch';
  message: string;
}

export interface CityState {
  prngState?: number;
  cityName: string;
  month: number;
  seed: number;
  tiles: CityTile[];
  households: HouseholdGroup[];
  municipalBudget: number;
  utilityCompanyBalance: number;
  enterpriseBalance: number;
  externalWorldReserve: number; // Для строго замкнутого баланса денежных потоков
  initialSystemMoney: number;
  parameters: CityParameters;
  legalNorms: LegalNorm[];
  agents: RoleAgentState[];
  enterpriseJobs: number;
  enterprisePriceIndex: number;
  avgServiceQuality: number;
  avgSatisfaction: number;
  collectionRate: number;
  history: Array<{
    month: number;
    municipalBudget: number;
    avgServiceQuality: number;
    avgSatisfaction: number;
    collectionRate: number;
    totalDebt: number;
    totalSavings: number;
    failuresCount: number;
  }>;
  lastLedger: CityLedger;
  events: CityEventLog[];
}

export interface CityPreset {
  id: string;
  title: string;
  description: string;
  patch: Partial<CityParameters>;
  normOverrides?: Partial<LegalNorm>;
  triggerHeatingFailure?: boolean;
}

export const CITY_PRESETS: CityPreset[] = [
  {
    id: 'tariff_hike',
    title: '1. Повышение коммунального тарифа',
    description: 'Резкий рост тарифа (+45%) без расширения субсидий: проверка собираемости, долгов и бюджета семей.',
    patch: { utilityTariff: 145, subsidyShare: 0.1, unemploymentShock: 0.04, historical2000Mode: false },
  },
  {
    id: 'heating_failure',
    title: '2. Авария на теплосети',
    description: 'Повреждение магистральной котельной: падение качества отопления, аварийный ремонт и скорость восстановления.',
    patch: { utilityTariff: 105, infraInvestPerMonth: 2800, historical2000Mode: false },
    triggerHeatingFailure: true,
  },
  {
    id: 'unemployment_wave',
    title: '3. Рост безработицы',
    description: 'Шок занятости (+18%): сокращение потребления, налоговых доходов города и оборота предприятий.',
    patch: { unemploymentShock: 0.18, utilityTariff: 105, historical2000Mode: false },
  },
  {
    id: 'targeted_subsidies',
    title: '4. Субсидии уязвимым домохозяйствам',
    description: 'Компенсация 55% тарифа для группы низкого дохода при повышенном тарифе: оценка распределительного эффекта.',
    patch: { utilityTariff: 135, subsidyShare: 0.55, subsidyThresholdIncome: 460, historical2000Mode: false },
  },
  {
    id: 'mkd_governance',
    title: '5. Новое правило управления МКД',
    description: 'Переход на кооперативное управление (ТСЖ) с обязательным резервом 35% на капремонт.',
    patch: { utilityTariff: 110, infraInvestPerMonth: 1600, historical2000Mode: false },
    normOverrides: { mkdMode: 'hoa_coop', mandatoryRepairShare: 0.35 },
  },
  {
    id: 'historical_2000',
    title: '6. Исторический режим города 2000 года',
    description: 'Сценарная модель с параметрами высокой инфляции, износа сетей и неплатежей конца 1990-х — 2000 г. (не точная реконструкция).',
    patch: {
      utilityTariff: 95,
      inflationMonthly: 0.015,
      unemploymentShock: 0.11,
      subsidyShare: 0.25,
      infraInvestPerMonth: 900,
      historical2000Mode: true,
    },
  },
];

export function createInitialCityState(seed = 2026): CityState {
  const tiles: CityTile[] = [
    { id: 't-heat', gx: 1, gy: 1, kind: 'heating_plant', name: 'ТЭЦ-1 (Тепло)', condition: 78, capacity: 1000, load: 740, activeFailure: false, failureSeverity: 0 },
    { id: 't-water', gx: 3, gy: 1, kind: 'water_station', name: 'Водоканал', condition: 82, capacity: 1000, load: 680, activeFailure: false, failureSeverity: 0 },
    { id: 't-power', gx: 5, gy: 1, kind: 'power_substation', name: 'Подстанция 110кВ', condition: 85, capacity: 1200, load: 790, activeFailure: false, failureSeverity: 0 },
    { id: 't-res-1', gx: 1, gy: 3, kind: 'residential', name: 'Северный квартал', condition: 74, capacity: 450, load: 420, activeFailure: false, failureSeverity: 0 },
    { id: 't-res-2', gx: 2, gy: 3, kind: 'residential', name: 'Центральные МКД', condition: 80, capacity: 500, load: 470, activeFailure: false, failureSeverity: 0 },
    { id: 't-res-3', gx: 3, gy: 3, kind: 'residential', name: 'Южная слобода', condition: 68, capacity: 400, load: 360, activeFailure: false, failureSeverity: 0 },
    { id: 't-ent-1', gx: 4, gy: 3, kind: 'enterprise', name: 'Завод и мастерские', condition: 84, capacity: 650, load: 560, activeFailure: false, failureSeverity: 0 },
    { id: 't-ent-2', gx: 5, gy: 3, kind: 'enterprise', name: 'Торговый узел', condition: 88, capacity: 550, load: 480, activeFailure: false, failureSeverity: 0 },
    { id: 't-soc-1', gx: 2, gy: 4, kind: 'school_clinic', name: 'Школа и поликлиника', condition: 81, capacity: 400, load: 330, activeFailure: false, failureSeverity: 0 },
    { id: 't-park-1', gx: 4, gy: 4, kind: 'park_street', name: 'Бульвар и сети', condition: 86, capacity: 300, load: 210, activeFailure: false, failureSeverity: 0 },
  ];

  const households: HouseholdGroup[] = [
    {
      id: 'low',
      label: 'Домохозяйства с низким доходом',
      count: 420,
      avgWage: 360,
      employmentRate: 0.88,
      savings: 28000,
      utilityDebt: 0,
      satisfaction: 64,
      serviceAccess: 78,
      cooperativeDiscipline: 0.85,
    },
    {
      id: 'mid',
      label: 'Домохозяйства со средним доходом',
      count: 580,
      avgWage: 690,
      employmentRate: 0.94,
      savings: 115000,
      utilityDebt: 0,
      satisfaction: 74,
      serviceAccess: 82,
      cooperativeDiscipline: 0.92,
    },
    {
      id: 'high',
      label: 'Домохозяйства с высоким доходом',
      count: 200,
      avgWage: 1450,
      employmentRate: 0.97,
      savings: 185000,
      utilityDebt: 0,
      satisfaction: 81,
      serviceAccess: 88,
      cooperativeDiscipline: 0.96,
    },
  ];

  const legalNorms: LegalNorm[] = [
    {
      id: 'norm-tariff-cap',
      title: 'Модельное ограничение тарифа ЖКХ',
      scope: 'tariff',
      description: 'Предельно допустимый тариф на условное домохозяйство в модели (без привязки к реальному региону).',
      active: true,
      tariffCap: 155,
      mandatoryRepairShare: 0.25,
      mkdMode: 'private_uk',
      disputePenaltyRate: 0.02,
      verificationStatus: 'model_assumption',
      disclaimer: 'Модельная норма для симуляции; не является действующим нормативно-правовым актом.',
    },
    {
      id: 'norm-mkd-repair',
      title: 'Резерв на содержание и ремонт сетей МКД',
      scope: 'mkd_management',
      description: 'Обязательная доля собранных платежей, направляемая на профилактику износа сетей.',
      active: true,
      tariffCap: 155,
      mandatoryRepairShare: 0.28,
      mkdMode: 'private_uk',
      disputePenaltyRate: 0.02,
      verificationStatus: 'model_assumption',
      disclaimer: 'Модельная норма для проверки конфликтов интересов УК, жителей и города.',
    },
  ];

  const municipalBudget = 160000;
  const utilityCompanyBalance = 65000;
  const enterpriseBalance = 140000;
  const externalWorldReserve = 1000000;
  const householdsSavings = households.reduce((s, h) => s + h.savings, 0);
  const initialSystemMoney =
    municipalBudget + utilityCompanyBalance + enterpriseBalance + externalWorldReserve + householdsSavings;

  return {
    cityName: 'Северск (модельный)',
    month: 0,
    seed,
    tiles,
    households,
    municipalBudget,
    utilityCompanyBalance,
    enterpriseBalance,
    externalWorldReserve,
    initialSystemMoney,
    parameters: {
      utilityTariff: 100,
      inflationMonthly: 0.004,
      unemploymentShock: 0.04,
      subsidyThresholdIncome: 420,
      subsidyShare: 0.2,
      infraInvestPerMonth: 1800,
      resourceScarcity: 0.02,
      historical2000Mode: false,
    },
    legalNorms,
    agents: [
      { role: 'Мэр', state: 'Мониторинг бюджета', lastAction: 'Утверждён базовый план ЖКХ' },
      { role: 'Житель', state: 'Стабильная оплата', lastAction: 'Оценивает соотношение тариф/качество' },
      { role: 'Управляющая организация', state: 'Плановое обслуживание', lastAction: 'Выделен резерв на ремонт' },
      { role: 'Предприниматель', state: 'Стабильный спрос', lastAction: 'Поддерживает занятость' },
      { role: 'Регулятор', state: 'Контроль норм', lastAction: 'Тариф в пределах модельного порога' },
    ],
    enterpriseJobs: 1120,
    enterprisePriceIndex: 1.0,
    avgServiceQuality: 81.2,
    avgSatisfaction: 72.1,
    collectionRate: 0.94,
    history: [
      {
        month: 0,
        municipalBudget,
        avgServiceQuality: 81.2,
        avgSatisfaction: 72.1,
        collectionRate: 0.94,
        totalDebt: 0,
        totalSavings: householdsSavings,
        failuresCount: 0,
      },
    ],
    lastLedger: {
      month: 0,
      totalHouseholdIncome: 0,
      totalTaxesCollected: 0,
      totalUtilityBilled: 0,
      totalUtilityPaid: 0,
      totalSubsidiesPaid: 0,
      totalRepairSpent: 0,
      totalConsumptionSpent: 0,
      externalResourceCost: 0,
      netBalanceCheck: 0,
    },
    events: [
      {
        month: 0,
        category: 'policy',
        message: 'Инициализирован стартовый город. Все денежные потоки сведены в замкнутом балансе.',
      },
    ],
  };
}

export function stepCitySimulation(prev: CityState, prng: SeededPRNG): CityState {
  const next: CityState = {
    ...prev,
    households: prev.households.map(h => ({ ...h })),
    tiles: prev.tiles.map(t => ({ ...t })),
    events: [...prev.events],
    history: [...prev.history],
  };
  next.month += 1;

  const p = next.parameters;
  const activeTariffNorm = next.legalNorms.find((n) => n.active && n.scope === 'tariff');
  const activeMkdNorm = next.legalNorms.find((n) => n.active && n.scope === 'mkd_management');

  const effectiveTariff = activeTariffNorm
    ? Math.min(p.utilityTariff, activeTariffNorm.tariffCap)
    : p.utilityTariff;

  if (activeTariffNorm && p.utilityTariff > activeTariffNorm.tariffCap) {
    next.events.unshift({
      month: next.month,
      category: 'legal',
      message: `Регулятор ограничил тариф значением ${activeTariffNorm.tariffCap} у.е. вместо запрошенных ${p.utilityTariff} у.е.`,
    });
  }

  // 1. Предприятия выплачивают зарплаты и несут внешние ресурсные издержки
  let totalHouseholdIncome = 0;
  let totalTaxes = 0;
  let totalUtilityBilled = 0;
  let totalUtilityPaid = 0;
  let totalSubsidies = 0;
  let totalConsumption = 0;

  next.enterprisePriceIndex = Number(
    (next.enterprisePriceIndex * (1 + p.inflationMonthly)).toFixed(5)
  );

  for (const h of next.households) {
    const baseEmp = h.id === 'low' ? 0.92 : h.id === 'mid' ? 0.96 : 0.98;
    h.employmentRate = Math.max(0.45, Math.min(0.99, baseEmp - p.unemploymentShock));
    const grossIncome = h.count * h.avgWage * h.employmentRate * (1 + p.inflationMonthly * 0.4);
    const enterprisePay = Math.min(Math.max(0, next.enterpriseBalance), grossIncome);
    const reservePay = Math.min(Math.max(0, next.externalWorldReserve), grossIncome - enterprisePay);
    const paidIncome = enterprisePay + reservePay;
    const incomeTax = paidIncome * 0.13;
    const netIncome = paidIncome - incomeTax;
    next.enterpriseBalance -= enterprisePay;
    next.externalWorldReserve -= reservePay;
    next.municipalBudget += incomeTax;
    h.savings += netIncome;
    totalHouseholdIncome += paidIncome;
    totalTaxes += incomeTax;

    // 2. Счета за ЖКХ и субсидии
    const groupBilled = h.count * effectiveTariff;
    totalUtilityBilled += groupBilled;

    const qualifiesForSubsidy = h.avgWage * h.employmentRate <= p.subsidyThresholdIncome;
    const desiredSubsidy = qualifiesForSubsidy ? groupBilled * p.subsidyShare : 0;
    const actualSubsidy = Math.min(Math.max(0, next.municipalBudget), desiredSubsidy);
    next.municipalBudget -= actualSubsidy;
    next.utilityCompanyBalance += actualSubsidy;
    totalSubsidies += actualSubsidy;

    const householdDue = Math.max(0, groupBilled - actualSubsidy) + h.utilityDebt * 0.25;
    const affordabilityRatio = Math.min(
      1,
      Math.max(0.35, (netIncome * 0.38) / Math.max(1, householdDue))
    );
    const willingness =
      0.45 + 0.35 * h.cooperativeDiscipline + 0.2 * (next.avgServiceQuality / 100);
    const payRatio = Math.min(1, affordabilityRatio * willingness);
    const actualPaid = Math.min(Math.max(0, h.savings), householdDue * payRatio);

    h.savings -= actualPaid;
    next.utilityCompanyBalance += actualPaid;
    totalUtilityPaid += actualPaid;

    const unpaid = Math.max(0, groupBilled - actualSubsidy - actualPaid);
    h.utilityDebt = Math.max(0, h.utilityDebt + unpaid - Math.max(0, actualPaid - (groupBilled - actualSubsidy)));

    // 3. Потребление товаров и услуг у предприятий
    const targetConsumption = Math.min(Math.max(0, h.savings) * 0.65, h.count * 260 * next.enterprisePriceIndex * (1 - p.unemploymentShock * 0.4));
    const vat = targetConsumption * 0.1;
    h.savings -= targetConsumption;
    next.enterpriseBalance += targetConsumption - vat;
    next.municipalBudget += vat;
    totalConsumption += targetConsumption;
    totalTaxes += vat;
  }

  // 4. Внешние затраты на топливо/ресурсы для генерации энергии и воды
  const baseResourceCost = 35000 * (1 + p.resourceScarcity * 1.8) * next.enterprisePriceIndex;
  const paidResourceCost = Math.min(next.utilityCompanyBalance, baseResourceCost);
  next.utilityCompanyBalance -= paidResourceCost;
  next.externalWorldReserve += paidResourceCost;

  // 5. Износ сетей, аварии и ремонт
  const mandatoryRepairRate = activeMkdNorm?.mandatoryRepairShare ?? 0.25;
  const mkdEfficiency =
    activeMkdNorm?.mkdMode === 'hoa_coop'
      ? 1.25
      : activeMkdNorm?.mkdMode === 'municipal'
      ? 1.05
      : 0.9;

  const utilityRepairPool = totalUtilityPaid * mandatoryRepairRate * mkdEfficiency;
  const municipalInfraPlanned = Math.min(Math.max(0, next.municipalBudget), p.infraInvestPerMonth);
  next.municipalBudget -= municipalInfraPlanned;
  next.utilityCompanyBalance += municipalInfraPlanned;

  const actualRepairSpend = Math.min(
    next.utilityCompanyBalance,
    utilityRepairPool + municipalInfraPlanned
  );
  next.utilityCompanyBalance -= actualRepairSpend;
  next.externalWorldReserve += actualRepairSpend; // Закупка труб, материалов и работ подрядчиков

  let failuresCount = 0;
  const repairBoost = (actualRepairSpend / 16000) * 2.4;

  for (const tile of next.tiles) {
    const wear = tile.kind === 'heating_plant' || tile.kind === 'water_station' ? 1.6 : 1.1;
    tile.condition = Math.max(15, Math.min(100, tile.condition - wear + repairBoost * 0.9));

    if (!tile.activeFailure) {
      const failureProb =
        (tile.condition < 60 ? 0.16 : 0.025) * (1 + p.resourceScarcity);
      if (prng.bernoulli(failureProb)) {
        tile.activeFailure = true;
        tile.failureSeverity = 0.45 + prng.next() * 0.35;
        next.events.unshift({
          month: next.month,
          category: 'failure',
          message: `Авария на объекте «${tile.name}» (износ ${(100 - tile.condition).toFixed(0)}%).`,
        });
      }
    } else {
      // Попытка восстановления при наличии ремонтного бюджета
      const recoverySpeed = Math.min(0.8, 0.2 + actualRepairSpend / 45000);
      tile.failureSeverity = Math.max(0, tile.failureSeverity - recoverySpeed);
      if (tile.failureSeverity <= 0.05) {
        tile.activeFailure = false;
        tile.failureSeverity = 0;
        tile.condition = Math.min(95, tile.condition + 8);
        next.events.unshift({
          month: next.month,
          category: 'failure',
          message: `Объект «${tile.name}» восстановлен после аварии.`,
        });
      }
    }
    if (tile.activeFailure) failuresCount += 1;
  }

  // 6. Муниципальные расходы на соцобъекты (школы/поликлиники)
  const socialSpend = Math.min(Math.max(0, next.municipalBudget), 18000);
  next.municipalBudget -= socialSpend;
  next.enterpriseBalance += socialSpend * 0.5;
  next.externalWorldReserve += socialSpend * 0.5;

  // 7. Итоговые показатели качества услуг и удовлетворённости
  const avgCond = next.tiles.reduce((s, t) => s + t.condition, 0) / next.tiles.length;
  const failurePenalty = failuresCount * 9.5;
  next.avgServiceQuality = Number(Math.max(10, Math.min(100, avgCond - failurePenalty)).toFixed(2));
  next.collectionRate = Number(
    (totalUtilityBilled > 0 ? Math.min(1, totalUtilityPaid / totalUtilityBilled) : 1).toFixed(4)
  );

  for (const h of next.households) {
    const tariffBurden = effectiveTariff / Math.max(1, h.avgWage * h.employmentRate);
    const subsidyRelief = h.avgWage * h.employmentRate <= p.subsidyThresholdIncome ? p.subsidyShare * 18 : 0;
    h.serviceAccess = Number(Math.max(15, Math.min(100, next.avgServiceQuality - (h.id === 'low' ? 4 : 0))).toFixed(2));
    h.satisfaction = Number(
      Math.max(
        5,
        Math.min(
          100,
          0.6 * h.serviceAccess +
            35 * h.employmentRate -
            tariffBurden * 42 +
            subsidyRelief -
            (h.utilityDebt > 5000 ? 8 : 0)
        )
      ).toFixed(2)
    );
  }

  const totalPop = next.households.reduce((s, h) => s + h.count, 0);
  next.avgSatisfaction = Number(
    (
      next.households.reduce((s, h) => s + h.satisfaction * h.count, 0) / totalPop
    ).toFixed(2)
  );

  // 8. Конечные автоматы (FSM) ролевых агентов
  next.agents = [
    {
      role: 'Мэр',
      state: failuresCount > 0 ? 'Кризисный штаб' : next.municipalBudget < 40000 ? 'Режим экономии' : 'Штатное развитие',
      lastAction:
        failuresCount > 0
          ? `Направлено ${Math.round(municipalInfraPlanned)} у.е. на ликвидацию аварий`
          : `Бюджет города: ${Math.round(next.municipalBudget)} у.е.`,
    },
    {
      role: 'Житель',
      state: next.avgSatisfaction < 55 ? 'Социальное недовольство' : 'Адаптация к тарифам',
      lastAction: `Собираемость платежей ${(next.collectionRate * 100).toFixed(1)}%`,
    },
    {
      role: 'Управляющая организация',
      state: failuresCount > 0 ? 'Аварийные работы' : 'Плановый ремонт',
      lastAction: `Режим управления: ${activeMkdNorm?.mkdMode ?? 'private_uk'}, ремонт ${Math.round(actualRepairSpend)} у.е.`,
    },
    {
      role: 'Предприниматель',
      state: p.unemploymentShock > 0.12 ? 'Сжатие спроса' : 'Обычный оборот',
      lastAction: `Оборот потребления: ${Math.round(totalConsumption)} у.е.`,
    },
    {
      role: 'Регулятор',
      state: p.utilityTariff > (activeTariffNorm?.tariffCap ?? 999) ? 'Применено ограничение' : 'Наблюдение',
      lastAction: `Действующий тариф: ${effectiveTariff} у.е.`,
    },
  ];

  // 9. Проверка строгого сохранения денежных средств в системе
  const householdsSavingsNow = next.households.reduce((s, h) => s + h.savings, 0);
  const totalMoneyNow =
    next.municipalBudget +
    next.utilityCompanyBalance +
    next.enterpriseBalance +
    next.externalWorldReserve +
    householdsSavingsNow;
  const netBalanceCheck = Number((totalMoneyNow - next.initialSystemMoney).toFixed(4));

  next.lastLedger = {
    month: next.month,
    totalHouseholdIncome: Number(totalHouseholdIncome.toFixed(2)),
    totalTaxesCollected: Number(totalTaxes.toFixed(2)),
    totalUtilityBilled: Number(totalUtilityBilled.toFixed(2)),
    totalUtilityPaid: Number(totalUtilityPaid.toFixed(2)),
    totalSubsidiesPaid: Number(totalSubsidies.toFixed(2)),
    totalRepairSpent: Number(actualRepairSpend.toFixed(2)),
    totalConsumptionSpent: Number(totalConsumption.toFixed(2)),
    externalResourceCost: Number(paidResourceCost.toFixed(2)),
    netBalanceCheck,
  };

  const totalDebt = next.households.reduce((s, h) => s + h.utilityDebt, 0);
  next.history.push({
    month: next.month,
    municipalBudget: Number(next.municipalBudget.toFixed(2)),
    avgServiceQuality: next.avgServiceQuality,
    avgSatisfaction: next.avgSatisfaction,
    collectionRate: next.collectionRate,
    totalDebt: Number(totalDebt.toFixed(2)),
    totalSavings: Number(householdsSavingsNow.toFixed(2)),
    failuresCount,
  });

  if (next.events.length > 80) {
    next.events = next.events.slice(0, 80);
  }

  next.prngState = prng.getState();
  return next;
}

export function triggerHeatingPlantFailure(state: CityState): CityState {
  const next: CityState = JSON.parse(JSON.stringify(state)) as CityState;
  const plant = next.tiles.find((t) => t.kind === 'heating_plant');
  if (plant) {
    plant.activeFailure = true;
    plant.failureSeverity = 0.85;
    plant.condition = Math.min(plant.condition, 48);
    next.events.unshift({
      month: next.month,
      category: 'failure',
      message: 'Смоделирована крупная авария на ТЭЦ-1 (теплосеть). Требуются затраты на ремонт.',
    });
  }
  return next;
}
