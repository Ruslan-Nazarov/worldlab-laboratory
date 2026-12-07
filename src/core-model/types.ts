import type { CityState } from '../modules/city/cityModel';
import type { PatternsLabState } from '../modules/patterns/patternsModel';
import type { EpochsLabState } from '../modules/epochs/epochsModel';
import type { PhysicsLabState } from '../modules/physics/physicsModel';
import type { IdeasAtlasState } from '../modules/ideas/ideasModel';
import type { AiSchoolState } from '../modules/ai-school/aiSchoolModel';
import type { EpistemicStatus, VerificationStatus } from './epistemic';

export type LabId =
  | 'city'
  | 'patterns'
  | 'ideas'
  | 'ai-school'
  | 'epochs'
  | 'physics';

export type ClockUnit =
  | 'physical_seconds'
  | 'economic_months'
  | 'discrete_steps'
  | 'historical_years';

export interface Clock {
  unit: ClockUnit;
  currentTime: number;
  stepSize: number;
  tickCount: number;
  label: string;
}

export interface MeasuredValue {
  value: number;
  unit: string;
  uncertainty?: number;
  source: string;
  epistemicStatus: EpistemicStatus;
}

export interface EntityProperty {
  key: string;
  label: string;
  value: number | string | boolean;
  unit?: string;
  min?: number;
  max?: number;
  epistemicStatus?: EpistemicStatus;
}

export interface Entity {
  id: string;
  labId: LabId;
  type: string;
  name: string;
  properties: Record<string, EntityProperty>;
  location?: { x: number; y: number; z?: number };
  lifecycle: 'active' | 'paused' | 'archived';
  epistemicStatus: EpistemicStatus;
  sourceRef?: string;
}

export interface Relation {
  id: string;
  fromId: string;
  toId: string;
  directed: boolean;
  type: string;
  weight: number;
  timeRange?: { start: number; end: number; unit: ClockUnit };
  epistemicStatus: EpistemicStatus;
  note?: string;
}

export interface Rule {
  id: string;
  labId: LabId;
  name: string;
  version: string;
  scope: string;
  expression: string;
  description: string;
  verificationStatus: VerificationStatus;
  assumptions: string[];
  active: boolean;
}

export interface SimEvent {
  id: string;
  time: number;
  unit: ClockUnit;
  labId: LabId;
  cause: string;
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
  ruleId?: string;
  epistemicStatus: EpistemicStatus;
}

export interface Observation {
  id: string;
  labId: LabId;
  name: string;
  value: number | number[] | string;
  unit: string;
  method: string;
  errorOrSample: string;
  timestamp: string;
  epistemicStatus: EpistemicStatus;
  assumptions: string[];
}

export interface Evidence {
  id: string;
  kind: 'источник' | 'расчёт' | 'эксперимент' | 'мнение ИИ';
  title: string;
  attribution: string;
  date: string;
  url?: string;
  reliabilityNote: string;
  epistemicStatus: EpistemicStatus;
  linkedLabId?: LabId;
}

export interface Hypothesis {
  id: string;
  statement: string;
  status: 'untested' | 'supported' | 'refuted' | 'refined';
  confidence: number; // Субъективная оценка 0..100
  evidenceIds: string[];
  counterArgumentIds: string[];
  labId: LabId;
  createdAt: string;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  kind: 'symbolic_rule' | 'external_llm' | 'hybrid';
  goals: string[];
  rules: string[];
  memory: string[];
  allowedActions: string[];
}

export interface ExperimentRun {
  runIndex: number;
  seed: number;
  parameters: Record<string, number | string>;
  metrics: Record<string, number>;
  series?: Array<{ step: number; values: Record<string, number> }>;
}

export interface Experiment {
  id: string;
  labId: LabId;
  title: string;
  dependentVariable: string;
  parameters: Record<string, number | string>;
  repeats: number;
  seed: number;
  runs: ExperimentRun[];
  epistemicStatus: EpistemicStatus;
  assumptions: string[];
  limitations: string[];
}

export interface Snapshot {
  id: string;
  branchId: string;
  label: string;
  createdAt: string;
  clock: Clock;
  seed: number;
  prngState: number;
  labId: LabId;
  state: unknown;
  metricsSummary: Record<string, number>;
}

export interface Branch {
  id: string;
  name: string;
  parentBranchId?: string;
  createdFromSnapshotId?: string;
  createdAt: string;
  description: string;
  snapshots: Snapshot[];
}

export interface JournalEntry {
  id: string;
  title: string;
  bodyMarkdown: string;
  formula?: string;
  tags: string[];
  classification: 'факт' | 'предположение' | 'расчёт' | 'мнение ИИ';
  epistemicStatus: EpistemicStatus;
  linkedLabId?: LabId;
  linkedSnapshotId?: string;
  linkedEvidenceIds: string[];
  backlinks: string[];
  version: number;
  history: Array<{ version: number; updatedAt: string; bodyMarkdown: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface CrossLabPacket {
  sourceSnapshotId?: string;
  id: string;
  sourceLab: LabId;
  targetLab: LabId;
  title: string;
  payloadType:
    | 'city_rules_to_patterns'
    | 'model_series_to_ideas'
    | 'epoch_fact_to_city'
    | 'physics_measurements_to_ai'
    | 'ai_debate_to_ideas'
    | 'patterns_rule_to_city'
    | 'epoch_cards_to_ideas'
    | 'epoch_sources_to_ai';
  sourceStatus: EpistemicStatus;
  targetStatus: EpistemicStatus;
  warning: string;
  unitMapping: Array<{ sourceField: string; sourceUnit: string; targetField: string; targetUnit: string }>;
  data: Record<string, unknown>;
  createdAt: string;
}

export interface Scene {
  id: string;
  labId: LabId;
  title: string;
  kind: 'map' | 'graph' | 'simulation' | 'apparatus' | 'timeline';
  clock: Clock;
  entities: Entity[];
  relations: Relation[];
  rules: Rule[];
  events: SimEvent[];
}

export interface LabStates {
  'city': CityState;
  'patterns': PatternsLabState;
  'epochs': EpochsLabState;
  'physics': PhysicsLabState;
  'ideas': IdeasAtlasState;
  'ai-school': AiSchoolState;
}

export interface World {
  archiveAssets?: Record<string, string>;
  id: string;
  name: string;
  description: string;
  schemaVersion: string;
  engineVersion: string;
  createdAt: string;
  updatedAt: string;
  seed: number;
  activeLab: LabId;
  activeBranchId: string;
  branches: Branch[];
  scenes: Partial<Record<LabId, Scene>>;
  labStates: LabStates;
  observations: Observation[];
  hypotheses: Hypothesis[];
  evidences: Evidence[];
  journal: JournalEntry[];
  crossLinks: CrossLabPacket[];
}

export interface Workspace {
  id: string;
  name: string;
  theme: 'light' | 'dark';
  reduceMotion: boolean;
  uiScale: number;
  activeWorldId: string;
  worlds: World[];
  favoriteCrossLinks: string[];
  externalApiConsent: boolean;
  apiRequestLimit: number;
  apiCostLimitUsd: number;
}
