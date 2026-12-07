import type { Branch, Clock, LabId, Rule, SimEvent, Snapshot } from '../core-model/types';
import { advanceClock, createClockForLab } from './clock';
import { SeededPRNG } from './prng';

export interface CommandLogEntry {
  seq: number;
  schemaVersion: string;
  timestamp: string;
  command: 'start' | 'pause' | 'step' | 'reset' | 'snapshot' | 'restore' | 'fork' | 'param_change';
  labId: LabId;
  branchId: string;
  payload: Record<string, unknown>;
}

export interface BranchComparison {
  branchAName: string;
  branchBName: string;
  metricsDelta: Array<{
    metric: string;
    valueA: number | null;
    valueB: number | null;
    diff: number | null;
    pctChange: number | null;
  }>;
}

export interface RuleConflict {
  ruleAId: string;
  ruleBId: string;
  scope: string;
  reason: string;
}

export function detectRuleConflicts(rules: Rule[]): RuleConflict[] {
  const active = rules.filter((r) => r.active);
  const conflicts: RuleConflict[] = [];
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      if (active[i].scope === active[j].scope && active[i].expression !== active[j].expression) {
        conflicts.push({
          ruleAId: active[i].id,
          ruleBId: active[j].id,
          scope: active[i].scope,
          reason: `Два активных правила "${active[i].name}" и "${active[j].name}" воздействуют на одну область "${active[i].scope}". Приоритет определяется порядком применения.`,
        });
      }
    }
  }
  return conflicts;
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class SimulationOrchestrator<TState> {
  public running = false;
  public clock: Clock;
  public prng: SeededPRNG;
  public events: SimEvent[] = [];
  public commandLog: CommandLogEntry[] = [];
  private seq = 0;
  private initialState: TState;
  private currentState: TState;

  constructor(
    public readonly labId: LabId,
    initialState: TState,
    seed: number,
    private readonly stepper: (
      state: TState,
      prng: SeededPRNG,
      clock: Clock
    ) => { nextState: TState; emittedEvents?: SimEvent[]; metrics: Record<string, number> },
    private readonly metricsExtractor: (state: TState) => Record<string, number>
  ) {
    this.initialState = deepClone(initialState);
    this.currentState = deepClone(initialState);
    this.prng = new SeededPRNG(seed);
    this.clock = createClockForLab(labId, 0);
  }

  public getState(): TState {
    return this.currentState;
  }

  public setState(state: TState): void {
    this.currentState = deepClone(state);
  }

  public start(branchId = 'main'): void {
    this.running = true;
    this.logCommand('start', branchId, {});
  }

  public pause(branchId = 'main'): void {
    this.running = false;
    this.logCommand('pause', branchId, {});
  }

  public step(steps = 1, branchId = 'main'): { state: TState; metrics: Record<string, number> } {
    let lastMetrics = this.metricsExtractor(this.currentState);
    for (let i = 0; i < steps; i++) {
      this.clock = advanceClock(this.clock, 1);
      const outcome = this.stepper(this.currentState, this.prng, this.clock);
      this.currentState = outcome.nextState;
      lastMetrics = outcome.metrics;
      if (outcome.emittedEvents && outcome.emittedEvents.length > 0) {
        this.events.push(...outcome.emittedEvents);
      }
    }
    this.logCommand('step', branchId, { steps, tick: this.clock.tickCount });
    return { state: this.currentState, metrics: lastMetrics };
  }

  public reset(newSeed?: number, branchId = 'main'): TState {
    this.running = false;
    const seedToUse = newSeed ?? this.prng.initialSeed;
    this.prng = new SeededPRNG(seedToUse);
    this.clock = createClockForLab(this.labId, 0);
    this.currentState = deepClone(this.initialState);
    this.events = [];
    this.logCommand('reset', branchId, { seed: seedToUse });
    return this.currentState;
  }

  public snapshot(label: string, branchId: string): Snapshot {
    const snap: Snapshot = {
      id: `snap-${Date.now()}-${++this.seq}`,
      branchId,
      label,
      createdAt: new Date().toISOString(),
      clock: deepClone(this.clock),
      seed: this.prng.initialSeed,
      prngState: this.prng.getState(),
      labId: this.labId,
      state: deepClone(this.currentState),
      metricsSummary: this.metricsExtractor(this.currentState),
    };
    this.logCommand('snapshot', branchId, { snapshotId: snap.id, label });
    return snap;
  }

  public restore(snapshot: Snapshot): TState {
    this.running = false;
    this.clock = deepClone(snapshot.clock);
    this.prng = new SeededPRNG(snapshot.seed);
    this.prng.setState(snapshot.prngState);
    this.currentState = deepClone(snapshot.state as TState);
    this.logCommand('restore', snapshot.branchId, { snapshotId: snapshot.id });
    return this.currentState;
  }

  public fork(sourceSnapshot: Snapshot, newBranchName: string, description = ''): Branch {
    const branchId = `branch-${Date.now()}-${++this.seq}`;
    const clonedSnap: Snapshot = {
      ...deepClone(sourceSnapshot),
      id: `snap-${Date.now()}-${++this.seq}`,
      branchId,
      label: `Начало ветки «${newBranchName}»`,
    };
    this.logCommand('fork', branchId, {
      fromBranch: sourceSnapshot.branchId,
      fromSnapshot: sourceSnapshot.id,
      newBranchName,
    });
    return {
      id: branchId,
      name: newBranchName,
      parentBranchId: sourceSnapshot.branchId,
      createdFromSnapshotId: sourceSnapshot.id,
      createdAt: new Date().toISOString(),
      description,
      snapshots: [clonedSnap],
    };
  }

  public static compareSnapshots(
    labelA: string,
    snapA: Snapshot,
    labelB: string,
    snapB: Snapshot
  ): BranchComparison {
    const keys = new Set([
      ...Object.keys(snapA.metricsSummary),
      ...Object.keys(snapB.metricsSummary),
    ]);
    const metricsDelta = [...keys].map((metric) => {
      const valueA = snapA.metricsSummary[metric] ?? null;
      const valueB = snapB.metricsSummary[metric] ?? null;
      if (valueA === null || valueB === null) return { metric, valueA, valueB, diff: null, pctChange: null };
      const diff = Number((valueB - valueA).toFixed(6));
      const pctChange = Math.abs(valueA) > 1e-9 ? Number((((valueB - valueA) / Math.abs(valueA)) * 100).toFixed(2)) : null;
      return { metric, valueA, valueB, diff, pctChange };
    });
    return {
      branchAName: labelA,
      branchBName: labelB,
      metricsDelta,
    };
  }

  public exportRunData(): string {
    return JSON.stringify(
      {
        labId: this.labId,
        clock: this.clock,
        seed: this.prng.initialSeed,
        metrics: this.metricsExtractor(this.currentState),
        events: this.events,
        commandLog: this.commandLog,
      },
      null,
      2
    );
  }

  private logCommand(
    command: CommandLogEntry['command'],
    branchId: string,
    payload: Record<string, unknown>
  ): void {
    this.commandLog.push({
      seq: ++this.seq,
      schemaVersion: '1.0',
      timestamp: new Date().toISOString(),
      command,
      labId: this.labId,
      branchId,
      payload,
    });
  }
}
