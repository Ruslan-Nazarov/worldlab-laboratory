import * as schema from './generated/validate.js';
import type { Workspace, LabStates } from './types';
import type { CrossLabPacket, Evidence, LabId, World } from './types';
import { EPISTEMIC_CATALOG, type EpistemicStatus } from './epistemic';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const VALID_LABS: LabId[] = [
  'city',
  'patterns',
  'ideas',
  'ai-school',
  'epochs',
  'physics',
];

const VALID_EPISTEMIC = new Set<string>(Object.keys(EPISTEMIC_CATALOG));

export function isValidLabId(val: unknown): val is LabId {
  return typeof val === 'string' && (VALID_LABS as string[]).includes(val);
}

export function isValidEpistemicStatus(val: unknown): val is EpistemicStatus {
  return typeof val === 'string' && VALID_EPISTEMIC.has(val);
}

export function validateWorldDTO(input: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!schema.World(input)) {
    const e = schema.World.errors?.[0];
    return {valid: false, errors: [`Мир${e?.instancePath || '/'}: ${e?.params.missingProperty ?? e?.message ?? 'неверный формат'}`], warnings};
  }
  const w = input as World;
  if (!w.id.trim() || !w.name.trim() || !/^1\./.test(w.schemaVersion)) errors.push('Неверные имя, ID или версия мира.');
  if (!w.branches.some(b => b.id === w.activeBranchId)) errors.push('Не найдена активная ветвь.');
  const inspectLabs = (labs: LabStates) => {
    const ca = labs.patterns.cellular, mc = labs.patterns.markov;
    if (!labs.city.tiles.length || !labs.city.households.length || !labs['ai-school'].students.length) errors.push('Пустые обязательные коллекции лаборатории.');
    if (ca.rows < 1 || ca.cols < 1 || ca.rows * ca.cols > 100000 || ca.grid.length !== ca.rows ||
        ca.grid.some(row => row.length !== ca.cols || row.some(x => x !== 0 && x !== 1))) errors.push('Некорректная сетка КА.');
    if (!Number.isSafeInteger(ca.rows) || !Number.isSafeInteger(ca.cols) ||
        labs.patterns.thresholdNet.nodes.some(n => n.neighbors.some(i => !Number.isInteger(i) || i < 0 || i >= labs.patterns.thresholdNet.nodes.length))) errors.push('Недопустимый индекс сетки.');
    if (!mc.states.length || mc.states.length !== mc.matrix.length || mc.distribution.length !== mc.states.length ||
        mc.matrix.some(row => row.length !== mc.states.length)) errors.push('Неверная размерность матрицы Маркова.');
    if (!labs.patterns.sir.series.length || !labs.patterns.lotkaVolterra.series.length) errors.push('Отсутствует начальная точка ряда.');
  };
  inspectLabs(w.labStates);
  for (const branch of w.branches) {
    for (const snap of branch.snapshots) {
      if (snap.branchId !== branch.id) errors.push('Снимок ссылается на другую ветвь.');
      if (schema.LabStates(snap.state)) inspectLabs(snap.state as LabStates);
      else if (!schema.CityState(snap.state)) errors.push(`Невозможно прочитать снимок ${snap.label}.`);
    }
  }
  return { valid: errors.length === 0, errors, warnings };
}

export function checkedWorkspace(input: unknown): Workspace {
  if (!schema.Workspace(input)) throw new Error('Неверный формат библиотеки: ' + (schema.Workspace.errors?.[0]?.instancePath ?? '/'));
  const ws = input as Workspace;
  if (!Number.isFinite(ws.uiScale) || ws.uiScale < 0.5 || ws.uiScale > 2) throw new Error('Масштаб библиотеки вне допустимых границ.');
  if (new Set(ws.worlds.map(w => w.id)).size !== ws.worlds.length) throw new Error('Совпадающие ID миров.');
  if (!ws.worlds.length || !ws.worlds.some(w => w.id === ws.activeWorldId)) throw new Error('Не найден активный мир.');
  for (const world of ws.worlds) {
    const result = validateWorldDTO(world);
    if (!result.valid) throw new Error(result.errors.join('; '));
  }
  return ws;
}

export function validateEvidenceDTO(input: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Источник должен быть объектом.'], warnings };
  }
  const ev = input as Partial<Evidence>;
  if (!ev.id || typeof ev.id !== 'string') errors.push('Источник: отсутствует id.');
  if (!ev.title || typeof ev.title !== 'string') errors.push('Источник: отсутствует title.');
  if (!ev.attribution || typeof ev.attribution !== 'string') {
    errors.push('Источник: отсутствует атрибуция.');
  }
  if (!isValidEpistemicStatus(ev.epistemicStatus)) {
    errors.push('Источник: некорректный статус достоверности.');
  }
  if (ev.url && !isSafeHttpUrl(ev.url)) {
    errors.push(`Небезопасный URL источника: ${ev.url}`);
  }
  return { valid: errors.length === 0, errors, warnings };
}

export function validateCrossLabPacket(packet: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!packet || typeof packet !== 'object') {
    return { valid: false, errors: ['Пакет переноса пуст.'], warnings };
  }
  const p = packet as Partial<CrossLabPacket>;
  if (!isValidLabId(p.sourceLab) || !isValidLabId(p.targetLab)) {
    errors.push('Указана недопустимая лаборатория источника или назначения.');
  }
  if (!isValidEpistemicStatus(p.sourceStatus) || !isValidEpistemicStatus(p.targetStatus)) {
    errors.push('Отсутствует корректный эпистемический статус при переносе.');
  }
  if (!p.warning || typeof p.warning !== 'string') {
    errors.push('Пакет переноса обязан содержать предупреждение о потере/трансформации смысла.');
  }
  return { valid: errors.length === 0, errors, warnings };
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeText(raw: string): string {
  return raw.replace(/[<>]/g, (ch) => (ch === '<' ? '&lt;' : '&gt;'));
}
