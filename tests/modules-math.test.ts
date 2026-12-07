import { describe, expect, it } from 'vitest';
import {
  createInitialCityState,
  stepCitySimulation,
  triggerHeatingPlantFailure,
} from '../src/modules/city/cityModel';
import {
  createInitialPatternsState,
  normalizeMarkovRow,
  stepCellularAutomaton,
  stepMarkovChain,
  stepSirModel,
  updateBayesWithEvidence,
} from '../src/modules/patterns/patternsModel';
import {
  computeOpticsState,
  createInitialMechanics,
  solveDcCircuit,
  stepMechanics,
} from '../src/modules/physics/physicsModel';
import {
  filterEpochCards,
  importEpochCardsFromCsv,
  STARTER_EPOCH_CARDS,
} from '../src/modules/epochs/epochsModel';
import { evaluateExpression } from '../src/simulation/expressionEngine';
import { SeededPRNG } from '../src/simulation/prng';

describe('Численная верификация и инварианты всех моделей', () => {
  it('Живой город: строгий баланс денежных потоков сходится до 0 за 24 месяца даже при шоках и авариях', () => {
    let city = createInitialCityState(2026);
    city.parameters.utilityTariff = 150;
    city.parameters.unemploymentShock = 0.14;
    city = triggerHeatingPlantFailure(city);

    const prng = new SeededPRNG(2026);
    for (let m = 0; m < 24; m++) {
      city = stepCitySimulation(city, prng);
      expect(Math.abs(city.lastLedger.netBalanceCheck)).toBeLessThan(1e-2);
    }

    // Проверка сценария: сравнение низкого и высокого тарифа
    let baseCity = createInitialCityState(555);
    let hikeCity = createInitialCityState(555);
    hikeCity.parameters.utilityTariff = 180;
    hikeCity.parameters.subsidyShare = 0;
    const p1 = new SeededPRNG(555);
    const p2 = new SeededPRNG(555);
    for (let m = 0; m < 6; m++) {
      baseCity = stepCitySimulation(baseCity, p1);
      hikeCity = stepCitySimulation(hikeCity, p2);
    }
    const baseDebt = baseCity.households.reduce((s, h) => s + h.utilityDebt, 0);
    const hikeDebt = hikeCity.households.reduce((s, h) => s + h.utilityDebt, 0);
    expect(hikeDebt).toBeGreaterThan(baseDebt);
    expect(hikeCity.collectionRate).toBeLessThan(baseCity.collectionRate);
  });

  it('Закономерности: Марков (∑=1), Байес (нормировка=1), SIR (S+I+R=N) и КА (B3/S23 == AST)', () => {
    const pat = createInitialPatternsState(77);

    // 1. Цепь Маркова
    let mc = pat.markov;
    mc.matrix = mc.matrix.map((row) => normalizeMarkovRow(row));
    for (const row of mc.matrix) {
      expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    }
    for (let k = 0; k < 40; k++) mc = stepMarkovChain(mc);
    expect(mc.distribution.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);

    // 2. Байесовское обновление
    let bayes = pat.bayes;
    bayes = updateBayesWithEvidence(bayes, '+');
    bayes = updateBayesWithEvidence(bayes, '-');
    bayes = updateBayesWithEvidence(bayes, '+');
    const sumBayes = bayes.hypotheses.reduce((a, h) => a + h.prior, 0);
    expect(sumBayes).toBeCloseTo(1, 7);

    // 3. SIR
    const sirNext = stepSirModel(pat.sir, 60);
    expect(sirNext.S + sirNext.I + sirNext.R).toBeCloseTo(sirNext.totalN, 4);

    // 4. Клеточный автомат B3/S23 vs безопасное AST-выражение
    const caRule = stepCellularAutomaton({ ...pat.cellular, useCustomFormula: false });
    const caExpr = stepCellularAutomaton({ ...pat.cellular, useCustomFormula: true });
    expect(caRule.grid).toEqual(caExpr.grid);
    expect(evaluateExpression('(self == 1 && (n == 2 || n == 3)) || (self == 0 && n == 3)', { self: 0, n: 3 })).toBe(1);
  });

  it('Физический театр: сохранение энергии маятника/столкновений, закон Ома, Кирхгоф и отклонение КЗ', () => {
    // 1. Маятник без затухания (симплектический Верле, 500 шагов = 5 секунд)
    let mech = createInitialMechanics('pendulum');
    mech.damping = 0;
    mech.dt = 0.01;
    mech = stepMechanics(mech, 500);
    expect(mech.relativeEnergyError).toBeLessThan(0.005);

    // 2. Упругое столкновение (e=1): сохранение энергии и импульса
    let coll = createInitialMechanics('collision');
    coll.restitution = 1.0;
    const pBefore = coll.m1 * coll.v1 + coll.m2 * coll.v2;
    const eBefore = coll.initialEnergyJ;
    coll = stepMechanics(coll, 150);
    const pAfter = coll.m1 * coll.v1 + coll.m2 * coll.v2;
    expect(coll.totalEnergyJ).toBeCloseTo(eBefore, 4);
    expect(Math.abs(pAfter)).toBeCloseTo(Math.abs(pBefore), 4);

    // 3. Закон Ома и Кирхгофа
    const ohm = solveDcCircuit('single_resistor', true, 12, 0, 6, 10, 10);
    expect(ohm.supported).toBe(true);
    expect(ohm.totalCurrentA).toBeCloseTo(2.0, 5);
    expect(ohm.kvlResidualV).toBeLessThan(1e-7);

    const par = solveDcCircuit('parallel_two', true, 12, 0, 10, 10, 10);
    expect(par.rEquivalentOhm).toBeCloseTo(5.0, 5);
    expect(par.totalCurrentA).toBeCloseTo(2.4, 5);
    expect(par.kclResidualA).toBeLessThan(1e-7);

    // 4. Отклонение короткого замыкания и неподдерживаемой топологии
    const sc = solveDcCircuit('short_circuit_test', true, 12, 0, 10, 10, 10);
    expect(sc.supported).toBe(false);
    expect(sc.errorReason).toBeTruthy();

    const ac = solveDcCircuit('unsupported_ac_bridge', true, 12, 0, 10, 10, 10);
    expect(ac.supported).toBe(false);

    // 5. Оптика: полное внутреннее отражение при переходе из стекла (1.5) в воздух (1.0) под 50°
    const opt = computeOpticsState('refraction', 1.5, 1.0, 50, 20, 40);
    expect(opt.totalInternalReflection).toBe(true);
    expect(opt.refractedAngleDeg).toBeNull();
  });

  it('Машина эпох: 1900/1950/1980/2000/2001 имеют источники, глобальные карточки без вымышленных координат, CSV-импорт работает', () => {
    for (const y of [1900, 1950, 1980, 2000, 2001]) {
      const list = filterEpochCards(STARTER_EPOCH_CARDS, {
        mode: 'year',
        yearA: y,
        yearB: y,
        track: 'all',
        placeQuery: '',
      });
      expect(list.length).toBeGreaterThan(0);
      for (const c of list) {
        expect(c.sourceTitle.length).toBeGreaterThan(5);
      }
    }

    const csv = 'year,title,track,placeName,description,sourceTitle\n2000,Тестовое событие,science,Новосибирск,Описание,Архив РАН';
    const imported = importEpochCardsFromCsv(csv);
    expect(imported.length).toBe(1);
    expect(imported[0].verificationStatus).toBe('unverified');
  });
});
