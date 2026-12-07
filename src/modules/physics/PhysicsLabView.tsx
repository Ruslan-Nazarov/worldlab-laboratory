import React, { useEffect, useRef, useState } from 'react';
import {
  computeOpticsState,
  computeWavesState,
  createInitialMechanics,
  PHYSICS_PRESETS,
  solveDcCircuit,
  stepMechanics,
  type CircuitTopology,
  type PhysicsDomain,
  type PhysicsLabState,
} from './physicsModel';
import { EpistemicBadge } from '../../ui/EpistemicBadge';
import { LineChartSvg } from '../../ui/Charts';
import { Atom, Volume2, VolumeX } from 'lucide-react';

interface PhysicsLabViewProps {
  state: PhysicsLabState;
  onChange: (next: PhysicsLabState) => void;
  onOpenTransfer: () => void;
}

export const PhysicsLabView: React.FC<PhysicsLabViewProps> = ({
  state,
  onChange,
  onOpenTransfer,
}) => {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);

  useEffect(() => {
    setAudioPlaying(false);
    return () => {
      void audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
    };
  }, [state.activeDomain, state.waves.freq1Hz, state.waves.freq2Hz]);

  const applyPreset = (presetId: string) => {
    const p = PHYSICS_PRESETS.find((x) => x.id === presetId);
    if (!p) return;

    if (presetId === 'pendulum_period') {
      onChange({ ...state, activeDomain: 'mechanics', activePresetId: presetId, mechanics: createInitialMechanics('pendulum') });
    } else if (presetId === 'collision_energy') {
      onChange({ ...state, activeDomain: 'mechanics', activePresetId: presetId, mechanics: createInitialMechanics('collision') });
    } else if (presetId === 'friction_effect') {
      onChange({ ...state, activeDomain: 'mechanics', activePresetId: presetId, mechanics: createInitialMechanics('incline') });
    } else if (presetId === 'wave_interference') {
      onChange({
        ...state,
        activeDomain: 'waves',
        activePresetId: presetId,
        waves: computeWavesState(1.0, 24, 0, 1.0, 28, 0, false, 0.1),
      });
    } else if (presetId === 'ray_optics') {
      onChange({
        ...state,
        activeDomain: 'optics',
        activePresetId: presetId,
        optics: computeOpticsState('refraction', 1.0, 1.5, 35, 20, 45),
      });
    } else if (presetId === 'ohms_law_stand') {
      const sol = solveDcCircuit('single_resistor', true, 10, 0, 10, 20, 30);
      onChange({
        ...state,
        activeDomain: 'circuits',
        activePresetId: presetId,
        circuits: { ...state.circuits, topology: 'single_resistor', switchClosed: true, emfV: 10, internalROhm: 0, r1Ohm: 10, r2Ohm: 20, r3Ohm: 30, lastSolve: sol },
      });
    } else if (presetId === 'series_parallel') {
      const sol = solveDcCircuit('parallel_two', true, 12, 0, 10, 20, 30);
      onChange({
        ...state,
        activeDomain: 'circuits',
        activePresetId: presetId,
        circuits: { ...state.circuits, topology: 'parallel_two', switchClosed: true, emfV: 12, internalROhm: 0, r1Ohm: 10, r2Ohm: 20, r3Ohm: 30, lastSolve: sol },
      });
    }
  };

  const handleToggleSafeAudio = () => {
    if (audioPlaying) {
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      setAudioPlaying(false);
      return;
    }

    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      // Безопасная стартовая громкость 0.08–0.1 (10%), принудительный диапазон слышимых частот
      gain.gain.value = Math.min(0.15, Math.max(0.02, state.waves.audioVolume));
      osc1.frequency.value = Math.max(110, state.waves.freq1Hz * 10);
      osc2.frequency.value = Math.max(110, state.waves.freq2Hz * 10);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      audioCtxRef.current = ctx;
      setAudioPlaying(true);
    } catch {
      setAudioPlaying(false);
    }
  };

  const updateCircuit = (patch: Partial<PhysicsLabState['circuits']>) => {
    const nextC = { ...state.circuits, ...patch };
    const solved = solveDcCircuit(
      nextC.topology,
      nextC.switchClosed,
      nextC.emfV,
      nextC.internalROhm,
      nextC.r1Ohm,
      nextC.r2Ohm,
      nextC.r3Ohm
    );
    onChange({
      ...state,
      circuits: { ...nextC, lastSolve: solved },
    });
  };

  const recordCircuitMeasurement = () => {
    const s = state.circuits.lastSolve;
    if (!s.supported) return;
    const uLoad = s.nodeVoltagesV.U_load ?? 0;
    const row = {
      id: state.circuits.measurementsTable.length + 1,
      voltageSourceV: state.circuits.emfV,
      rTotalOhm: s.rEquivalentOhm,
      currentTotalA: s.totalCurrentA,
      voltageLoadV: uLoad,
      powerW: Number((uLoad * s.totalCurrentA).toFixed(4)),
      timestamp: new Date().toLocaleTimeString(),
    };
    onChange({
      ...state,
      circuits: {
        ...state.circuits,
        measurementsTable: [...state.circuits.measurementsTable, row],
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="wl-card">
        <div className="wl-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Atom size={18} color="var(--accent-orange)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Лаборатория №6 «Физический театр» (единицы СИ)</h2>
            <EpistemicBadge status="MATH_PHYSICAL_MODEL" />
          </div>
          <button className="wl-btn wl-btn-info" onClick={onOpenTransfer}>
            Отправить измерения в Школу ИИ / др.
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {(
            [
              ['mechanics', 'Механика 2D'],
              ['waves', 'Волны и звук'],
              ['optics', 'Геометрическая оптика'],
              ['circuits', 'Электрические цепи DC'],
            ] as Array<[PhysicsDomain, string]>
          ).map(([dom, label]) => (
            <button
              key={dom}
              className={`wl-btn ${state.activeDomain === dom ? 'wl-btn-primary' : ''}`}
              onClick={() => onChange({ ...state, activeDomain: dom })}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {PHYSICS_PRESETS.map((p) => (
            <button
              key={p.id}
              className="wl-btn"
              onClick={() => applyPreset(p.id)}
              title={p.description}
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* 1. МЕХАНИКА */}
      {state.activeDomain === 'mechanics' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title">Интерактивная установка ({state.mechanics.subMode})</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="wl-btn" onClick={() => onChange({ ...state, mechanics: stepMechanics(state.mechanics, 1) })}>
                  Шаг +{state.mechanics.dt} с
                </button>
                <button className="wl-btn wl-btn-primary" onClick={() => onChange({ ...state, mechanics: stepMechanics(state.mechanics, 40) })}>
                  Пуск +{(40 * state.mechanics.dt).toFixed(2)} с
                </button>
                <button className="wl-btn" onClick={() => onChange({ ...state, mechanics: createInitialMechanics(state.mechanics.subMode) })}>
                  Сброс
                </button>
              </div>
            </div>

            {state.mechanics.stabilityWarning && (
              <div className="wl-notice wl-notice-warn" style={{ marginBottom: 8 }}>
                {state.mechanics.stabilityWarning}
              </div>
            )}

            <svg viewBox="0 0 460 220" style={{ width: '100%', background: 'var(--bg-subtle)', borderRadius: 8, marginBottom: 8 }}>
              {state.mechanics.subMode === 'pendulum' && (() => {
                const pivotX = 230;
                const pivotY = 24;
                const pxLen = Math.min(165, state.mechanics.lengthM * 120);
                const bx = pivotX + pxLen * Math.sin(state.mechanics.thetaRad);
                const by = pivotY + pxLen * Math.cos(state.mechanics.thetaRad);
                return (
                  <>
                    <line x1={130} y1={pivotY} x2={330} y2={pivotY} stroke="var(--text-muted)" strokeWidth={3} />
                    <line x1={pivotX} y1={pivotY} x2={bx} y2={by} stroke="var(--text-primary)" strokeWidth={2} />
                    <circle cx={bx} cy={by} r={14} fill="var(--accent-orange)" />
                    <text x={14} y={205} fontSize={11} fill="var(--text-secondary)">
                      θ = {(state.mechanics.thetaRad * 180 / Math.PI).toFixed(1)}° | T_теор = {state.mechanics.theoreticalPeriodS} с
                      {state.mechanics.measuredPeriodS ? ` | T_измер = ${state.mechanics.measuredPeriodS} с` : ''}
                    </text>
                  </>
                );
              })()}

              {state.mechanics.subMode === 'collision' && (
                <>
                  <line x1={20} y1={140} x2={440} y2={140} stroke="var(--text-muted)" strokeWidth={3} />
                  <circle cx={20 + state.mechanics.x1 * 52} cy={124} r={16} fill="#2563eb" />
                  <circle cx={20 + state.mechanics.x2 * 52} cy={124} r={16} fill="#dd5d20" />
                  <text x={20} y={180} fontSize={11} fill="var(--text-primary)">
                    v₁ = {state.mechanics.v1.toFixed(2)} м/с | v₂ = {state.mechanics.v2.toFixed(2)} м/с | e = {state.mechanics.restitution}
                  </text>
                </>
              )}

              {state.mechanics.subMode === 'incline' && (() => {
                const rad = (state.mechanics.inclineAngleDeg * Math.PI) / 180;
                const xStart = 80;
                const yTop = 180 - 220 * Math.tan(rad) * 0.6;
                const xEnd = 360;
                const yBot = 180;
                const progress = state.mechanics.blockPosM / 4.0;
                const bx = xStart + (xEnd - xStart) * progress;
                const by = yTop + (yBot - yTop) * progress - 10;
                return (
                  <>
                    <polygon points={`${xStart},${yBot} ${xEnd},${yBot} ${xStart},${yTop}`} fill="var(--border-color)" />
                    <circle cx={bx} cy={by} r={10} fill="var(--accent-orange)" />
                    <text x={20} y={205} fontSize={11} fill="var(--text-primary)">
                      Путь: {state.mechanics.blockPosM.toFixed(2)} м | Скорость: {state.mechanics.blockVelMS.toFixed(2)} м/с | μ = {state.mechanics.frictionMu}
                    </text>
                  </>
                );
              })()}
            </svg>

            <LineChartSvg
              title="Энергия системы (Дж): K, U и полная E"
              data={state.mechanics.history}
              xKey="t"
              yUnit="Дж"
              series={[
                { key: 'kinetic', label: 'Кинетическая K', color: '#2563eb' },
                { key: 'potential', label: 'Потенциальная U', color: '#0d9488' },
                { key: 'total', label: 'Полная E', color: '#dd5d20' },
              ]}
              height={170}
            />
          </div>

          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>Датчики СИ, параметры и формула</div>
            <div className="wl-notice" style={{ marginBottom: 8 }}>
              <strong>Формулы:</strong><br />
              <code>E = K + U = ½mv² + mgh</code><br />
              <code>T₀ = 2π√(L/g) = {state.mechanics.theoreticalPeriodS} с</code><br />
              Относительная погрешность ΔE/E₀ = <strong className="wl-mono">{(state.mechanics.relativeEnergyError * 100).toFixed(4)}%</strong>
            </div>

            <label style={{ display: 'block', marginBottom: 6 }}>
              Шаг интегрирования Δt (с): <strong>{state.mechanics.dt}</strong>
              <input
                type="range"
                min={0.002}
                max={0.05}
                step={0.002}
                value={state.mechanics.dt}
                onChange={(e) => onChange({ ...state, mechanics: { ...state.mechanics, dt: Number(e.target.value) } })}
                style={{ width: '100%' }}
              />
            </label>

            {state.mechanics.subMode === 'pendulum' && (
              <>
                <label style={{ display: 'block', marginBottom: 6 }}>
                  Длина нити L (м): <strong>{state.mechanics.lengthM}</strong>
                  <input
                    type="range"
                    min={0.3}
                    max={3.0}
                    step={0.1}
                    value={state.mechanics.lengthM}
                    onChange={(e) =>
                      onChange({
                        ...state,
                        mechanics: {
                          ...state.mechanics,
                          lengthM: Number(e.target.value),
                          theoreticalPeriodS: Number((2 * Math.PI * Math.sqrt(Number(e.target.value) / state.mechanics.g)).toFixed(4)),
                        },
                      })
                    }
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ display: 'block', marginBottom: 6 }}>
                  Затухание / трение: <strong>{state.mechanics.damping}</strong>
                  <input
                    type="range"
                    min={0}
                    max={0.5}
                    step={0.02}
                    value={state.mechanics.damping}
                    onChange={(e) => onChange({ ...state, mechanics: { ...state.mechanics, damping: Number(e.target.value) } })}
                    style={{ width: '100%' }}
                  />
                </label>
              </>
            )}

            {state.mechanics.subMode === 'collision' && (
              <label style={{ display: 'block', marginBottom: 6 }}>
                Коэффициент восстановления e (1=упругое, 0=неупругое): <strong>{state.mechanics.restitution}</strong>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={state.mechanics.restitution}
                  onChange={(e) => onChange({ ...state, mechanics: { ...state.mechanics, restitution: Number(e.target.value) } })}
                  style={{ width: '100%' }}
                />
              </label>
            )}

            {state.mechanics.subMode === 'incline' && (
              <label style={{ display: 'block', marginBottom: 6 }}>
                Коэффициент трения μ: <strong>{state.mechanics.frictionMu}</strong>
                <input
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.05}
                  value={state.mechanics.frictionMu}
                  onChange={(e) => onChange({ ...state, mechanics: { ...state.mechanics, frictionMu: Number(e.target.value) } })}
                  style={{ width: '100%' }}
                />
              </label>
            )}

            <table className="wl-table" style={{ marginTop: 8 }}>
              <tbody>
                <tr><td>Время t</td><td className="wl-mono">{state.mechanics.timeS.toFixed(2)} с</td></tr>
                <tr><td>Кинетическая энергия K</td><td className="wl-mono">{state.mechanics.kineticEnergyJ.toFixed(4)} Дж</td></tr>
                <tr><td>Потенциальная энергия U</td><td className="wl-mono">{state.mechanics.potentialEnergyJ.toFixed(4)} Дж</td></tr>
                <tr><td>Полная энергия E</td><td className="wl-mono"><strong>{state.mechanics.totalEnergyJ.toFixed(4)} Дж</strong></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. ВОЛНЫ И ЗВУК */}
      {state.activeDomain === 'waves' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <LineChartSvg
              title={`Суперпозиция волн (частота биений Δf = ${state.waves.beatFreqHz} Гц)`}
              data={state.waves.waveform}
              xKey="t"
              series={[
                { key: 'y1', label: 'Волна 1', color: '#2563eb' },
                { key: 'y2', label: 'Волна 2', color: '#0d9488' },
                { key: 'ySum', label: 'Сумма y₁+y₂', color: '#dd5d20' },
              ]}
            />
            <LineChartSvg
              title="Амплитудный спектр (ДПФ)"
              data={state.waves.spectrum}
              xKey="freqHz"
              series={[{ key: 'magnitude', label: 'Амплитуда', color: '#9333ea' }]}
              height={160}
            />
          </div>
          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title">Осцилляторы и безопасный звук</span>
              <button className={`wl-btn ${audioPlaying ? 'wl-btn-primary' : ''}`} onClick={handleToggleSafeAudio}>
                {audioPlaying ? <><VolumeX size={14} /> Выключить звук</> : <><Volume2 size={14} /> Звук ×10 по частоте (от 110 Гц)</>}
              </button>
            </div>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Частота f₁: <strong>{state.waves.freq1Hz} Гц</strong>
              <input
                type="range"
                min={4}
                max={60}
                step={2}
                value={state.waves.freq1Hz}
                onChange={(e) =>
                  onChange({
                    ...state,
                    waves: computeWavesState(
                      state.waves.amp1,
                      Number(e.target.value),
                      state.waves.phase1Rad,
                      state.waves.amp2,
                      state.waves.freq2Hz,
                      state.waves.phase2Rad
                    ),
                  })
                }
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Частота f₂: <strong>{state.waves.freq2Hz} Гц</strong>
              <input
                type="range"
                min={4}
                max={60}
                step={2}
                value={state.waves.freq2Hz}
                onChange={(e) =>
                  onChange({
                    ...state,
                    waves: computeWavesState(
                      state.waves.amp1,
                      state.waves.freq1Hz,
                      state.waves.phase1Rad,
                      state.waves.amp2,
                      Number(e.target.value),
                      state.waves.phase2Rad
                    ),
                  })
                }
                style={{ width: '100%' }}
              />
            </label>
            <div className="wl-notice">
              <code>y(t) = A₁·sin(2πf₁t + φ₁) + A₂·sin(2πf₂t + φ₂)</code>
            </div>
          </div>
        </div>
      )}

      {/* 3. ГЕОМЕТРИЧЕСКАЯ ОПТИКА */}
      {state.activeDomain === 'optics' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 6 }}>Трассировка лучей: отражение и преломление Снеллиуса</div>
            <svg viewBox="0 0 460 250" style={{ width: '100%', background: 'var(--bg-subtle)', borderRadius: 8 }}>
              {/* Граница раздела */}
              <rect x={0} y={125} width={460} height={125} fill="#2563eb18" />
              <line x1={0} y1={125} x2={460} y2={125} stroke="#2563eb" strokeWidth={2} />
              {/* Нормаль */}
              <line x1={230} y1={15} x2={230} y2={235} stroke="var(--text-muted)" strokeDasharray="4 4" />
              {(() => {
                const rad1 = (state.optics.incidentAngleDeg * Math.PI) / 180;
                const xIn = 230 - 110 * Math.sin(rad1);
                const yIn = 125 - 110 * Math.cos(rad1);
                const xRefl = 230 + 110 * Math.sin(rad1);
                const yRefl = 125 - 110 * Math.cos(rad1);
                const rad2 = state.optics.refractedAngleDeg !== null ? (state.optics.refractedAngleDeg * Math.PI) / 180 : 0;
                const xRefr = 230 + 110 * Math.sin(rad2);
                const yRefr = 125 + 110 * Math.cos(rad2);
                return (
                  <>
                    <line x1={xIn} y1={yIn} x2={230} y2={125} stroke="#dd5d20" strokeWidth={2.5} />
                    <line x1={230} y1={125} x2={xRefl} y2={yRefl} stroke="#ca8a04" strokeWidth={1.8} strokeDasharray="5 3" />
                    {!state.optics.totalInternalReflection && (
                      <line x1={230} y1={125} x2={xRefr} y2={yRefr} stroke="#0d9488" strokeWidth={2.5} />
                    )}
                  </>
                );
              })()}
              <text x={14} y={24} fontSize={11} fill="var(--text-primary)">Среда 1: n₁ = {state.optics.n1}</text>
              <text x={14} y={236} fontSize={11} fill="var(--text-primary)">Среда 2: n₂ = {state.optics.n2}</text>
            </svg>
          </div>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>Параметры и ограничения лучевой модели</div>
            <label style={{ display: 'block', marginBottom: 6 }}>
              Угол падения θ₁: <strong>{state.optics.incidentAngleDeg}°</strong>
              <input
                type="range"
                min={0}
                max={85}
                value={state.optics.incidentAngleDeg}
                onChange={(e) =>
                  onChange({
                    ...state,
                    optics: computeOpticsState(
                      state.optics.subMode,
                      state.optics.n1,
                      state.optics.n2,
                      Number(e.target.value),
                      state.optics.focalLengthCm,
                      state.optics.objectDistCm
                    ),
                  })
                }
                style={{ width: '100%' }}
              />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
              <label>
                n₁:
                <input
                  type="number"
                  step={0.1}
                  min={1}
                  max={2.5}
                  className="wl-input"
                  value={state.optics.n1}
                  onChange={(e) =>
                    onChange({
                      ...state,
                      optics: computeOpticsState(
                        state.optics.subMode,
                        Number(e.target.value),
                        state.optics.n2,
                        state.optics.incidentAngleDeg,
                        state.optics.focalLengthCm,
                        state.optics.objectDistCm
                      ),
                    })
                  }
                />
              </label>
              <label>
                n₂:
                <input
                  type="number"
                  step={0.1}
                  min={1}
                  max={2.5}
                  className="wl-input"
                  value={state.optics.n2}
                  onChange={(e) =>
                    onChange({
                      ...state,
                      optics: computeOpticsState(
                        state.optics.subMode,
                        state.optics.n1,
                        Number(e.target.value),
                        state.optics.incidentAngleDeg,
                        state.optics.focalLengthCm,
                        state.optics.objectDistCm
                      ),
                    })
                  }
                />
              </label>
            </div>
            <div className="wl-notice" style={{ marginBottom: 8 }}>
              <code>n₁·sin(θ₁) = n₂·sin(θ₂)</code><br />
              Угол отражения: <strong>{state.optics.reflectedAngleDeg}°</strong><br />
              {state.optics.totalInternalReflection ? (
                <strong style={{ color: 'var(--danger)' }}>Полное внутреннее отражение!</strong>
              ) : (
                <>Угол преломления θ₂: <strong>{state.optics.refractedAngleDeg}°</strong></>
              )}
            </div>
            <div className="wl-notice wl-notice-warn">
              <strong>Ограничения модели:</strong> Геометрическая оптика справедлива при λ ≪ размеров преград; дифракция, интерференция и дисперсия не учитываются.
            </div>
          </div>
        </div>
      )}

      {/* 4. ЭЛЕКТРИЧЕСКИЕ ЦЕПИ ПОСТОЯННОГО ТОКА */}
      {state.activeDomain === 'circuits' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title">Стенд цепей постоянного тока (Ом и Кирхгоф)</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className={`wl-btn ${state.circuits.switchClosed ? 'wl-btn-primary' : ''}`}
                  onClick={() => updateCircuit({ switchClosed: !state.circuits.switchClosed })}
                >
                  Ключ: {state.circuits.switchClosed ? 'ЗАМКНУТ' : 'РАЗОМКНУТ'}
                </button>
                <button
                  className="wl-btn"
                  onClick={recordCircuitMeasurement}
                  disabled={!state.circuits.lastSolve.supported}
                >
                  Записать в таблицу (U, I)
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
              <label>
                Топология цепи:
                <select
                  className="wl-select"
                  value={state.circuits.topology}
                  onChange={(e) => updateCircuit({ topology: e.target.value as CircuitTopology })}
                >
                  <option value="single_resistor">Один резистор R₁</option>
                  <option value="series_two">Последовательно R₁ + R₂</option>
                  <option value="parallel_two">Параллельно R₁ ∥ R₂</option>
                  <option value="mixed_bridge">Смешанная: R₁ + (R₂ ∥ R₃)</option>
                  <option value="short_circuit_test">Проверка КЗ (R_нагр = 0)</option>
                  <option value="unsupported_ac_bridge">Неподдерживаемая AC-цепь</option>
                </select>
              </label>
              <label>
                ЭДС источника (В):
                <input
                  type="number"
                  className="wl-input"
                  value={state.circuits.emfV}
                  onChange={(e) => updateCircuit({ emfV: Number(e.target.value) })}
                />
              </label>
              <label>
                R₁ (Ом):
                <input
                  type="number"
                  min={1}
                  className="wl-input"
                  value={state.circuits.r1Ohm}
                  onChange={(e) => updateCircuit({ r1Ohm: Math.max(0.1, Number(e.target.value)) })}
                />
              </label>
              <label>
                R₂ (Ом):
                <input
                  type="number"
                  min={1}
                  className="wl-input"
                  value={state.circuits.r2Ohm}
                  onChange={(e) => updateCircuit({ r2Ohm: Math.max(0.1, Number(e.target.value)) })}
                />
              </label>
              <label>
                R₃ (Ом):
                <input
                  type="number"
                  min={1}
                  className="wl-input"
                  value={state.circuits.r3Ohm}
                  onChange={(e) => updateCircuit({ r3Ohm: Math.max(0.1, Number(e.target.value)) })}
                />
              </label>
              <label>
                Внутреннее r_вн (Ом):
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  className="wl-input"
                  value={state.circuits.internalROhm}
                  onChange={(e) => updateCircuit({ internalROhm: Math.max(0, Number(e.target.value)) })}
                />
              </label>
            </div>

            {!state.circuits.lastSolve.supported ? (
              <div className="wl-notice wl-notice-danger">
                <strong>Цепь отклонена решателем:</strong> {state.circuits.lastSolve.errorReason}
              </div>
            ) : (
              <div className="wl-kpi-grid">
                <div className="wl-kpi">
                  <div className="wl-kpi-label">Амперметр (I_общ)</div>
                  <div className="wl-kpi-value">{state.circuits.lastSolve.totalCurrentA.toFixed(4)} А</div>
                </div>
                <div className="wl-kpi">
                  <div className="wl-kpi-label">Вольтметр (U_нагр)</div>
                  <div className="wl-kpi-value">{(state.circuits.lastSolve.nodeVoltagesV.U_load ?? 0).toFixed(3)} В</div>
                </div>
                <div className="wl-kpi">
                  <div className="wl-kpi-label">R_экв нагрузки</div>
                  <div className="wl-kpi-value">
                    {state.circuits.lastSolve.rEquivalentOhm !== null
                      ? `${state.circuits.lastSolve.rEquivalentOhm.toFixed(3)} Ом`
                      : '∞'}
                  </div>
                </div>
                <div className="wl-kpi">
                  <div className="wl-kpi-label">Невязка Кирхгофа (KCL / KVL)</div>
                  <div className="wl-kpi-value" style={{ fontSize: 13 }}>
                    {state.circuits.lastSolve.kclResidualA} А / {state.circuits.lastSolve.kvlResidualV} В
                  </div>
                </div>
              </div>
            )}
            <div className="wl-notice" style={{ marginTop: 8 }}>
              <strong>Формула расчёта:</strong> <code>{state.circuits.lastSolve.formulaText}</code>
            </div>
          </div>

          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title">Таблица измерений (U, I) — передаётся ИИ-ученику</span>
              <button
                className="wl-btn"
                onClick={() =>
                  onChange({ ...state, circuits: { ...state.circuits, measurementsTable: [] } })
                }
              >
                Очистить
              </button>
            </div>
            <table className="wl-table">
              <thead>
                <tr><th>#</th><th>U_нагр (В)</th><th>I (А)</th><th>P (Вт)</th></tr>
              </thead>
              <tbody>
                {state.circuits.measurementsTable.map((m) => (
                  <tr key={m.id}>
                    <td className="wl-mono">{m.id}</td>
                    <td className="wl-mono">{m.voltageLoadV}</td>
                    <td className="wl-mono">{m.currentTotalA}</td>
                    <td className="wl-mono">{m.powerW}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
