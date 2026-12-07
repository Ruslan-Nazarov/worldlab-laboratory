export type PhysicsDomain = 'mechanics' | 'waves' | 'optics' | 'circuits';

export interface MechanicsState {
  subMode: 'pendulum' | 'collision' | 'incline';
  dt: number; // с
  g: number; // м/с^2
  // Маятник
  lengthM: number;
  massKg: number;
  thetaRad: number;
  omegaRadS: number;
  damping: number; // трение / затухание
  timeS: number;
  measuredPeriodS: number | null;
  theoreticalPeriodS: number;
  lastZeroCrossingS: number | null;
  crossingHalfCount: number;
  // Столкновение (2 тела 1D/2D вдоль X)
  m1: number;
  m2: number;
  x1: number;
  x2: number;
  v1: number;
  v2: number;
  restitution: number; // e: 1 = упругое, 0 = абсолютно неупругое
  // Наклонная плоскость
  inclineAngleDeg: number;
  frictionMu: number;
  blockPosM: number;
  blockVelMS: number;
  // Энергия и история
  kineticEnergyJ: number;
  potentialEnergyJ: number;
  totalEnergyJ: number;
  initialEnergyJ: number;
  relativeEnergyError: number;
  stabilityWarning: string | null;
  history: Array<{ step: number; t: number; x: number; v: number; kinetic: number; potential: number; total: number }>;
}

export interface WavesState {
  amp1: number;
  freq1Hz: number;
  phase1Rad: number;
  amp2: number;
  freq2Hz: number;
  phase2Rad: number;
  sampleWindowS: number;
  audioEnabled: boolean;
  audioVolume: number; // Безопасная стартовая громкость 0.1
  waveform: Array<{ t: number; y1: number; y2: number; ySum: number }>;
  spectrum: Array<{ freqHz: number; magnitude: number }>;
  beatFreqHz: number;
}

export interface OpticsState {
  subMode: 'refraction' | 'thin_lens' | 'mirror';
  n1: number;
  n2: number;
  incidentAngleDeg: number;
  reflectedAngleDeg: number;
  refractedAngleDeg: number | null; // null при полном внутреннем отражении
  totalInternalReflection: boolean;
  criticalAngleDeg: number | null;
  focalLengthCm: number;
  objectDistCm: number;
  imageDistCm: number | null;
  magnification: number | null;
}

export type CircuitTopology =
  | 'single_resistor'
  | 'series_two'
  | 'parallel_two'
  | 'mixed_bridge'
  | 'short_circuit_test'
  | 'unsupported_ac_bridge';

export interface CircuitMeasurementRow {
  id: number;
  voltageSourceV: number;
  rTotalOhm: number | null;
  currentTotalA: number;
  voltageLoadV: number;
  powerW: number;
  timestamp: string;
}

export interface CircuitSolveResult {
  supported: boolean;
  errorReason?: string;
  rEquivalentOhm: number | null;
  totalCurrentA: number;
  branchCurrentsA: Record<string, number>;
  nodeVoltagesV: Record<string, number>;
  kclResidualA: number; // Невязка по 1-му закону Кирхгофа
  kvlResidualV: number; // Невязка по 2-му закону Кирхгофа
  formulaText: string;
}

export interface CircuitsState {
  topology: CircuitTopology;
  switchClosed: boolean;
  emfV: number;
  internalROhm: number;
  r1Ohm: number;
  r2Ohm: number;
  r3Ohm: number;
  lastSolve: CircuitSolveResult;
  measurementsTable: CircuitMeasurementRow[];
}

export interface PhysicsLabState {
  activeDomain: PhysicsDomain;
  activePresetId: string;
  mechanics: MechanicsState;
  waves: WavesState;
  optics: OpticsState;
  circuits: CircuitsState;
}

export interface PhysicsPreset {
  id: string;
  domain: PhysicsDomain;
  title: string;
  description: string;
}

export const PHYSICS_PRESETS: PhysicsPreset[] = [
  { id: 'pendulum_period', domain: 'mechanics', title: '1. Период маятника и длина нити', description: 'Проверка зависимости T = 2π√(L/g) и сохранения полной механической энергии.' },
  { id: 'collision_energy', domain: 'mechanics', title: '2. Энергия при столкновении', description: 'Сравнение упругого (e=1) и неупругого (e=0) соударения двух тел по импульсу и энергии.' },
  { id: 'friction_effect', domain: 'mechanics', title: '3. Влияние трения', description: 'Движение бруска по наклонной плоскости с коэффициентом трения μ и диссипацией энергии.' },
  { id: 'wave_interference', domain: 'waves', title: '4. Интерференция двух сигналов', description: 'Суперпозиция двух колебаний, биения и спектр ДПФ (с безопасным звуком).' },
  { id: 'ray_optics', domain: 'optics', title: '5. Отражение и преломление луча', description: 'Закон Снеллиуса, полное внутреннее отражение и расчёт тонкой линзы.' },
  { id: 'ohms_law_stand', domain: 'circuits', title: '6. Закон Ома', description: 'Измерение тока и напряжения на резисторе, запись таблицы для ИИ-ученика.' },
  { id: 'series_parallel', domain: 'circuits', title: '7. Последовательное и параллельное соединение', description: 'Сборка и проверка законов Кирхгофа для последовательных, параллельных и смешанных цепей.' },
];

export function computePendulumEnergies(
  m: number,
  g: number,
  L: number,
  theta: number,
  omega: number
): { kinetic: number; potential: number; total: number } {
  const v = L * omega;
  const kinetic = 0.5 * m * v * v;
  const potential = m * g * L * (1 - Math.cos(theta));
  return {
    kinetic: Number(kinetic.toFixed(6)),
    potential: Number(potential.toFixed(6)),
    total: Number((kinetic + potential).toFixed(6)),
  };
}

export function createInitialMechanics(subMode: MechanicsState['subMode'] = 'pendulum'): MechanicsState {
  const dt = 0.01;
  const g = 9.81;
  const lengthM = 1.0;
  const massKg = 1.0;
  const thetaRad = 0.35; // ~20°
  const omegaRadS = 0;

  let kinetic = 0;
  let potential = 0;
  let xInit = thetaRad;
  let vInit = omegaRadS;

  if (subMode === 'pendulum') {
    const e = computePendulumEnergies(massKg, g, lengthM, thetaRad, omegaRadS);
    kinetic = e.kinetic;
    potential = e.potential;
  } else if (subMode === 'collision') {
    const m1 = 2;
    const m2 = 2;
    const v1 = 3.0;
    const v2 = -1.0;
    kinetic = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
    potential = 0;
    xInit = 1.0;
    vInit = v1;
  } else {
    const h = 4.0 * Math.sin((30 * Math.PI) / 180);
    potential = massKg * g * h;
    kinetic = 0;
    xInit = 0;
    vInit = 0;
  }

  const total = Number((kinetic + potential).toFixed(6));
  return {
    subMode,
    dt,
    g,
    lengthM,
    massKg,
    thetaRad,
    omegaRadS,
    damping: 0,
    timeS: 0,
    measuredPeriodS: null,
    theoreticalPeriodS: Number((2 * Math.PI * Math.sqrt(lengthM / g)).toFixed(4)),
    lastZeroCrossingS: null,
    crossingHalfCount: 0,
    m1: 2,
    m2: 2,
    x1: 1.0,
    x2: 5.0,
    v1: 3.0,
    v2: -1.0,
    restitution: 1.0,
    inclineAngleDeg: 30,
    frictionMu: 0.15,
    blockPosM: 0,
    blockVelMS: 0,
    kineticEnergyJ: Number(kinetic.toFixed(6)),
    potentialEnergyJ: Number(potential.toFixed(6)),
    totalEnergyJ: total,
    initialEnergyJ: total,
    relativeEnergyError: 0,
    stabilityWarning: null,
    history: [{ step: 0, t: 0, x: xInit, v: vInit, kinetic, potential, total }],
  };
}

export function stepMechanics(prev: MechanicsState, steps = 1): MechanicsState {
  const next: MechanicsState = {
    ...prev,
    history: [...prev.history],
  };

  const naturalOmega = Math.sqrt(next.g / Math.max(0.05, next.lengthM));
  if (next.subMode === 'pendulum' && next.dt * naturalOmega > 0.35) {
    next.stabilityWarning = `Шаг Δt=${next.dt} с велик для частоты маятника (ω·Δt=${(next.dt * naturalOmega).toFixed(2)} > 0.35). Уменьшите Δt для точности.`;
  } else {
    next.stabilityWarning = null;
  }

  for (let s = 0; s < steps; s++) {
    next.timeS = Number((next.timeS + next.dt).toFixed(6));

    if (next.subMode === 'pendulum') {
      // Симплектический метод скоростного Верле (Velocity Verlet) для сохранения энергии при damping = 0
      const acc = (th: number, om: number): number =>
        -(next.g / next.lengthM) * Math.sin(th) - next.damping * om;

      const prevTheta = next.thetaRad;
      const a0 = acc(next.thetaRad, next.omegaRadS);
      const thetaNew = next.thetaRad + next.omegaRadS * next.dt + 0.5 * a0 * next.dt * next.dt;
      const omegaHalf = next.omegaRadS + 0.5 * a0 * next.dt;
      const a1 = acc(thetaNew, omegaHalf);
      const omegaNew = omegaHalf + 0.5 * a1 * next.dt;

      // Детекция пересечения нуля для измерения периода
      if ((prevTheta < 0 && thetaNew >= 0) || (prevTheta > 0 && thetaNew <= 0)) {
        next.crossingHalfCount += 1;
        if (next.crossingHalfCount % 2 === 1) {
          if (next.lastZeroCrossingS !== null) {
            next.measuredPeriodS = Number((next.timeS - next.lastZeroCrossingS).toFixed(4));
          }
          next.lastZeroCrossingS = next.timeS;
        }
      }

      next.thetaRad = thetaNew;
      next.omegaRadS = omegaNew;
      next.theoreticalPeriodS = Number((2 * Math.PI * Math.sqrt(next.lengthM / next.g)).toFixed(4));

      const e = computePendulumEnergies(next.massKg, next.g, next.lengthM, thetaNew, omegaNew);
      next.kineticEnergyJ = e.kinetic;
      next.potentialEnergyJ = e.potential;
      next.totalEnergyJ = e.total;
      next.relativeEnergyError =
        next.initialEnergyJ > 1e-9
          ? Number((Math.abs(e.total - next.initialEnergyJ) / next.initialEnergyJ).toFixed(6))
          : 0;

      next.history.push({
        step: next.history.length,
        t: next.timeS,
        x: Number(thetaNew.toFixed(5)),
        v: Number(omegaNew.toFixed(5)),
        kinetic: e.kinetic,
        potential: e.potential,
        total: e.total,
      });
    } else if (next.subMode === 'collision') {
      const r = 0.25;
      next.x1 += next.v1 * next.dt;
      next.x2 += next.v2 * next.dt;

      // Упругое или неупругое столкновение двух шаров с контролем отскока
      if (next.x2 - next.x1 <= 2 * r && next.v1 > next.v2) {
        const m1 = next.m1;
        const m2 = next.m2;
        const e = next.restitution;
        const v1After = ((m1 - e * m2) * next.v1 + (1 + e) * m2 * next.v2) / (m1 + m2);
        const v2After = ((m2 - e * m1) * next.v2 + (1 + e) * m1 * next.v1) / (m1 + m2);
        next.v1 = v1After;
        next.v2 = v2After;
        const mid = 0.5 * (next.x1 + next.x2);
        next.x1 = mid - r - 1e-4;
        next.x2 = mid + r + 1e-4;
      }

      // Стенки на x=0 и x=8
      if (next.x1 < r) {
        next.x1 = r;
        next.v1 = Math.abs(next.v1);
      }
      if (next.x2 > 8 - r) {
        next.x2 = 8 - r;
        next.v2 = -Math.abs(next.v2);
      }

      const k = 0.5 * next.m1 * next.v1 * next.v1 + 0.5 * next.m2 * next.v2 * next.v2;
      next.kineticEnergyJ = Number(k.toFixed(6));
      next.potentialEnergyJ = 0;
      next.totalEnergyJ = Number(k.toFixed(6));
      next.relativeEnergyError =
        next.initialEnergyJ > 1e-9
          ? Number((Math.abs(k - next.initialEnergyJ) / next.initialEnergyJ).toFixed(6))
          : 0;

      next.history.push({
        step: next.history.length,
        t: next.timeS,
        x: Number(next.x1.toFixed(4)),
        v: Number(next.v1.toFixed(4)),
        kinetic: next.kineticEnergyJ,
        potential: 0,
        total: next.totalEnergyJ,
      });
    } else {
      // Наклонная плоскость (длина спуска 4 м)
      const alpha = (next.inclineAngleDeg * Math.PI) / 180;
      const sinA = Math.sin(alpha);
      const cosA = Math.cos(alpha);
      const netAccel =
        next.blockVelMS > 0 || sinA > next.frictionMu * cosA
          ? next.g * (sinA - next.frictionMu * cosA)
          : 0;

      if (next.blockPosM < 4.0) {
        next.blockVelMS = Math.max(0, next.blockVelMS + netAccel * next.dt);
        next.blockPosM = Math.min(4.0, next.blockPosM + next.blockVelMS * next.dt);
      } else {
        next.blockVelMS = 0;
      }

      const hRemaining = Math.max(0, (4.0 - next.blockPosM) * sinA);
      const k = 0.5 * next.massKg * next.blockVelMS * next.blockVelMS;
      const u = next.massKg * next.g * hRemaining;
      next.kineticEnergyJ = Number(k.toFixed(6));
      next.potentialEnergyJ = Number(u.toFixed(6));
      next.totalEnergyJ = Number((k + u).toFixed(6));
      next.relativeEnergyError =
        next.initialEnergyJ > 1e-9
          ? Number((Math.abs(k + u - next.initialEnergyJ) / next.initialEnergyJ).toFixed(6))
          : 0;

      next.history.push({
        step: next.history.length,
        t: next.timeS,
        x: Number(next.blockPosM.toFixed(4)),
        v: Number(next.blockVelMS.toFixed(4)),
        kinetic: next.kineticEnergyJ,
        potential: next.potentialEnergyJ,
        total: next.totalEnergyJ,
      });
    }
  }

  if (next.history.length > 350) {
    next.history = next.history.slice(-350);
  }
  return next;
}

export function computeWavesState(
  amp1: number,
  freq1Hz: number,
  phase1Rad: number,
  amp2: number,
  freq2Hz: number,
  phase2Rad: number,
  audioEnabled = false,
  audioVolume = 0.1
): WavesState {
  const N = 128;
  const sampleWindowS = 0.25; // 512 Гц дискретизация
  const waveform: WavesState['waveform'] = [];

  for (let i = 0; i < N; i++) {
    const t = (i / N) * sampleWindowS;
    const y1 = amp1 * Math.sin(2 * Math.PI * freq1Hz * t + phase1Rad);
    const y2 = amp2 * Math.sin(2 * Math.PI * freq2Hz * t + phase2Rad);
    waveform.push({
      t: Number(t.toFixed(5)),
      y1: Number(y1.toFixed(4)),
      y2: Number(y2.toFixed(4)),
      ySum: Number((y1 + y2).toFixed(4)),
    });
  }

  // Действительное ДПФ для спектра амплитуд (до 120 Гц)
  const spectrum: WavesState['spectrum'] = [];
  for (let k = 1; k <= 32; k++) {
    const freqHz = k / sampleWindowS; // шаг 4 Гц
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      const angle = (2 * Math.PI * k * n) / N;
      re += waveform[n].ySum * Math.cos(angle);
      im -= waveform[n].ySum * Math.sin(angle);
    }
    const magnitude = Number(((2 * Math.sqrt(re * re + im * im)) / N).toFixed(4));
    spectrum.push({ freqHz, magnitude });
  }

  return {
    amp1,
    freq1Hz,
    phase1Rad,
    amp2,
    freq2Hz,
    phase2Rad,
    sampleWindowS,
    audioEnabled,
    audioVolume,
    waveform,
    spectrum,
    beatFreqHz: Number(Math.abs(freq1Hz - freq2Hz).toFixed(2)),
  };
}

export function computeOpticsState(
  subMode: OpticsState['subMode'],
  n1: number,
  n2: number,
  incidentAngleDeg: number,
  focalLengthCm: number,
  objectDistCm: number
): OpticsState {
  const theta1Rad = (incidentAngleDeg * Math.PI) / 180;
  const sinTheta2 = (n1 / Math.max(1e-6, n2)) * Math.sin(theta1Rad);
  const tir = Math.abs(sinTheta2) > 1.0;
  const refractedAngleDeg = tir ? null : Number(((Math.asin(sinTheta2) * 180) / Math.PI).toFixed(2));
  const criticalAngleDeg =
    n1 > n2 ? Number(((Math.asin(n2 / n1) * 180) / Math.PI).toFixed(2)) : null;

  // Формула тонкой линзы: 1/f = 1/F - 1/d => f = (F*d)/(d - F)
  let imageDistCm: number | null = null;
  let magnification: number | null = null;
  if (Math.abs(objectDistCm - focalLengthCm) > 1e-4) {
    imageDistCm = Number(((focalLengthCm * objectDistCm) / (objectDistCm - focalLengthCm)).toFixed(2));
    magnification = Number((-imageDistCm / objectDistCm).toFixed(3));
  }

  return {
    subMode,
    n1,
    n2,
    incidentAngleDeg,
    reflectedAngleDeg: incidentAngleDeg,
    refractedAngleDeg,
    totalInternalReflection: tir,
    criticalAngleDeg,
    focalLengthCm,
    objectDistCm,
    imageDistCm,
    magnification,
  };
}

export function solveDcCircuit(
  topology: CircuitTopology,
  switchClosed: boolean,
  emfV: number,
  internalROhm: number,
  r1Ohm: number,
  r2Ohm: number,
  r3Ohm: number
): CircuitSolveResult {
  if (topology === 'unsupported_ac_bridge') {
    return {
      supported: false,
      errorReason:
        'Неподдерживаемая топология: нелинейный/переменнотоковый мостовой контур с реактивными элементами не поддерживается решателем постоянного тока.',
      rEquivalentOhm: 0,
      totalCurrentA: 0,
      branchCurrentsA: {},
      nodeVoltagesV: {},
      kclResidualA: 0,
      kvlResidualV: 0,
      formulaText: 'Отклонено решателем',
    };
  }

  if (topology === 'short_circuit_test' && internalROhm <= 0) {
    return {
      supported: false,
      errorReason:
        'Короткое замыкание идеального источника (R_нагр = 0, r_вн = 0) физически неразрешимо: ток стремится к бесконечности. Задайте r_вн > 0 или добавьте резистор.',
      rEquivalentOhm: 0,
      totalCurrentA: 0,
      branchCurrentsA: {},
      nodeVoltagesV: {},
      kclResidualA: 0,
      kvlResidualV: 0,
      formulaText: 'Отклонено: короткое замыкание при r_вн = 0',
    };
  }

  if (!switchClosed) {
    return {
      supported: true,
      rEquivalentOhm: null,
      totalCurrentA: 0,
      branchCurrentsA: { I_total: 0, I_1: 0, I_2: 0, I_3: 0 },
      nodeVoltagesV: { U_load: 0 },
      kclResidualA: 0,
      kvlResidualV: 0,
      formulaText: 'Ключ разомкнут: I = 0 А',
    };
  }

  let rLoad = r1Ohm;
  let formulaText = '';
  let i1 = 0;
  let i2 = 0;
  let i3 = 0;
  let uLoad = 0;

  if (topology === 'short_circuit_test') {
    rLoad = 0;
    const iTotal = emfV / internalROhm;
    return {
      supported: true,
      rEquivalentOhm: internalROhm,
      totalCurrentA: Number(iTotal.toFixed(6)),
      branchCurrentsA: { I_total: Number(iTotal.toFixed(6)) },
      nodeVoltagesV: { U_load: 0 },
      kclResidualA: 0,
      kvlResidualV: Number((emfV - iTotal * internalROhm).toFixed(9)),
      formulaText: 'I_кз = ЭДС / r_вн',
    };
  }

  if (topology === 'single_resistor') {
    rLoad = r1Ohm;
    const iTotal = emfV / (rLoad + internalROhm);
    i1 = iTotal;
    uLoad = iTotal * rLoad;
    formulaText = 'I = ЭДС / (R₁ + r_вн); U = I · R₁';
  } else if (topology === 'series_two') {
    rLoad = r1Ohm + r2Ohm;
    const iTotal = emfV / (rLoad + internalROhm);
    i1 = iTotal;
    i2 = iTotal;
    uLoad = iTotal * rLoad;
    formulaText = 'R_экв = R₁ + R₂; I = ЭДС / (R_экв + r_вн)';
  } else if (topology === 'parallel_two') {
    rLoad = (r1Ohm * r2Ohm) / (r1Ohm + r2Ohm);
    const iTotal = emfV / (rLoad + internalROhm);
    uLoad = iTotal * rLoad;
    i1 = uLoad / r1Ohm;
    i2 = uLoad / r2Ohm;
    formulaText = 'R_экв = (R₁·R₂)/(R₁+R₂); I = I₁ + I₂; U₁ = U₂';
  } else {
    // mixed_bridge: R1 последовательно с (R2 || R3)
    const rPar = (r2Ohm * r3Ohm) / (r2Ohm + r3Ohm);
    rLoad = r1Ohm + rPar;
    const iTotal = emfV / (rLoad + internalROhm);
    i1 = iTotal;
    const uPar = iTotal * rPar;
    i2 = uPar / r2Ohm;
    i3 = uPar / r3Ohm;
    uLoad = iTotal * rLoad;
    formulaText = 'R_экв = R₁ + (R₂∥R₃); I₁ = I₂ + I₃';
  }

  const iTotal = emfV / (rLoad + internalROhm);
  const kclResidualA =
    topology === 'parallel_two'
      ? Math.abs(iTotal - (i1 + i2))
      : topology === 'mixed_bridge'
      ? Math.abs(i1 - (i2 + i3))
      : 0;
  const kvlResidualV = Math.abs(emfV - (iTotal * internalROhm + uLoad));

  return {
    supported: true,
    rEquivalentOhm: Number(rLoad.toFixed(6)),
    totalCurrentA: Number(iTotal.toFixed(6)),
    branchCurrentsA: {
      I_total: Number(iTotal.toFixed(6)),
      I_1: Number(i1.toFixed(6)),
      I_2: Number(i2.toFixed(6)),
      I_3: Number(i3.toFixed(6)),
    },
    nodeVoltagesV: {
      U_load: Number(uLoad.toFixed(6)),
      U_internal: Number((iTotal * internalROhm).toFixed(6)),
    },
    kclResidualA: Number(kclResidualA.toFixed(9)),
    kvlResidualV: Number(kvlResidualV.toFixed(9)),
    formulaText,
  };
}

export function createInitialPhysicsState(): PhysicsLabState {
  const circuitsSolve = solveDcCircuit('single_resistor', true, 10, 0, 10, 20, 30);
  return {
    activeDomain: 'circuits',
    activePresetId: 'ohms_law_stand',
    mechanics: createInitialMechanics('pendulum'),
    waves: computeWavesState(1.0, 24, 0, 1.0, 28, 0, false, 0.1),
    optics: computeOpticsState('refraction', 1.0, 1.5, 35, 20, 45),
    circuits: {
      topology: 'single_resistor',
      switchClosed: true,
      emfV: 10,
      internalROhm: 0,
      r1Ohm: 10,
      r2Ohm: 20,
      r3Ohm: 30,
      lastSolve: circuitsSolve,
      measurementsTable: [
        { id: 1, voltageSourceV: 2, rTotalOhm: 10, currentTotalA: 0.2, voltageLoadV: 2, powerW: 0.4, timestamp: '00:01' },
        { id: 2, voltageSourceV: 4, rTotalOhm: 10, currentTotalA: 0.4, voltageLoadV: 4, powerW: 1.6, timestamp: '00:02' },
        { id: 3, voltageSourceV: 6, rTotalOhm: 10, currentTotalA: 0.6, voltageLoadV: 6, powerW: 3.6, timestamp: '00:03' },
        { id: 4, voltageSourceV: 8, rTotalOhm: 10, currentTotalA: 0.8, voltageLoadV: 8, powerW: 6.4, timestamp: '00:04' },
      ],
    },
  };
}
