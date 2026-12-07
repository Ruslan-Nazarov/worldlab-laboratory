import { describe, expect, it } from 'vitest';
import { SeededPRNG } from '../src/simulation/prng';
import { advanceClock, createClockForLab, findClockAdapter } from '../src/simulation/clock';
import { evaluateExpression, validateExpressionSyntax } from '../src/simulation/expressionEngine';
import { detectRuleConflicts, SimulationOrchestrator } from '../src/simulation/orchestrator';
import { runChunkedSimulation, downsampleSeriesLTTB } from '../src/simulation/workerBridge';
import type { Rule } from '../src/core-model/types';

describe('Симуляционное ядро: PRNG, часы, выражения и оркестратор', () => {
  it('SeededPRNG воспроизводит идентичную последовательность при фиксированном seed и при restore', () => {
    const a = new SeededPRNG(4242);
    const b = new SeededPRNG(4242);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).toEqual(seqB);

    const savedState = a.getState();
    const restA = [a.next(), a.next(), a.next()];
    const c = new SeededPRNG(999);
    c.setState(savedState);
    const restC = [c.next(), c.next(), c.next()];
    expect(restA).toEqual(restC);
  });

  it('Адаптеры часов явно переводят шкалы и возвращают null для несовместимых без адаптера', () => {
    const cityClock = createClockForLab('city', 0);
    const nextClock = advanceClock(cityClock, 3);
    expect(nextClock.currentTime).toBe(3);
    expect(nextClock.tickCount).toBe(3);

    const adapter = findClockAdapter('historical_years', 'economic_months');
    expect(adapter).not.toBeNull();
    expect(adapter!.convert(2)).toBe(24);

    // Физические секунды нельзя произвольно переводить в исторические годы без явного адаптера
    expect(findClockAdapter('physical_seconds', 'historical_years')).toBeNull();
  });

  it('Безопасный AST-движок формул вычисляет выражения без eval и отклоняет опасные вызовы', () => {
    expect(evaluateExpression('2 + 3 * 4 ^ 2', {})).toBe(50);
    expect(evaluateExpression('sqrt(x^2 + y^2)', { x: 3, y: 4 })).toBe(5);
    expect(evaluateExpression('n == 3 ? 1 : 0', { n: 3 })).toBe(1);

    const bad = validateExpressionSyntax('eval("1+1")', ['n']);
    expect(bad.valid).toBe(false);
    const unknownVar = validateExpressionSyntax('n + secret', ['n']);
    expect(unknownVar.valid).toBe(false);
  });

  it('SimulationOrchestrator поддерживает snapshot, restore, fork и compareSnapshots', () => {
    interface ToyState {
      val: number;
    }
    const orch = new SimulationOrchestrator<ToyState>(
      'patterns',
      { val: 10 },
      777,
      (st, prng) => {
        const delta = prng.int(1, 5);
        const nextState = { val: st.val + delta };
        return { nextState, metrics: { val: nextState.val } };
      },
      (st) => ({ val: st.val })
    );

    orch.step(3, 'main');
    const snapA = orch.snapshot('точка А', 'main');
    const valAtSnap = orch.getState().val;

    orch.step(5, 'main');
    expect(orch.getState().val).toBeGreaterThan(valAtSnap);

    orch.restore(snapA);
    expect(orch.getState().val).toBe(valAtSnap);

    const branchB = orch.fork(snapA, 'Альтернатива');
    expect(branchB.snapshots.length).toBe(1);

    const snapB = orch.snapshot('точка B', branchB.id);
    const cmp = SimulationOrchestrator.compareSnapshots('main', snapA, branchB.name, snapB);
    expect(cmp.metricsDelta[0].diff).toBe(0);
  });

  it('detectRuleConflicts выявляет пересекающиеся правила и runChunkedSimulation поддерживает отмену и LOD', async () => {
    const rules: Rule[] = [
      { id: 'r1', labId: 'city', name: 'Норма 1', version: '1', scope: 'tariff', expression: 'x<100', description: '', verificationStatus: 'model_assumption', assumptions: [], active: true },
      { id: 'r2', labId: 'city', name: 'Норма 2', version: '1', scope: 'tariff', expression: 'x<150', description: '', verificationStatus: 'model_assumption', assumptions: [], active: true },
    ];
    expect(detectRuleConflicts(rules).length).toBe(1);

    const ac = new AbortController();
    ac.abort();
    const res = await runChunkedSimulation(1000, 0, (a) => a + 1, ac.signal);
    expect(res.cancelled).toBe(true);

    const bigSeries = Array.from({ length: 1500 }, (_, i) => ({ step: i, v: i }));
    const lod = downsampleSeriesLTTB(bigSeries, 200);
    expect(lod.lodApplied).toBe(true);
    expect(lod.points.length).toBe(200);
  });
});
