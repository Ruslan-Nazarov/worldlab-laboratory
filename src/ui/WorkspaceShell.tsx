import React, { useState } from 'react';
import type { LabId, Snapshot, World } from '../core-model/types';
import { captureWorld, restoreWorld, worldClock, canAdvance, compareParameter } from '../simulation/worldControls';
import { formatClockValue } from '../simulation/clock';
import { SimulationOrchestrator } from '../simulation/orchestrator';
import { LineChartSvg } from './Charts';
import { EpistemicBadge } from './EpistemicBadge';
import { CityLabView } from '../modules/city/CityLabView';
import { PatternsLabView } from '../modules/patterns/PatternsLabView';
import { IdeasLabView } from '../modules/ideas/IdeasLabView';
import { AiSchoolLabView } from '../modules/ai-school/AiSchoolLabView';
import { EpochsLabView } from '../modules/epochs/EpochsLabView';
import { PhysicsLabView } from '../modules/physics/PhysicsLabView';
import type { CityState } from '../modules/city/cityModel';
import type { PatternsLabState } from '../modules/patterns/patternsModel';
import type { IdeasAtlasState } from '../modules/ideas/ideasModel';
import type { AiSchoolState } from '../modules/ai-school/aiSchoolModel';
import type { EpochsLabState } from '../modules/epochs/epochsModel';
import type { PhysicsLabState } from '../modules/physics/physicsModel';
import {
  Activity,
  Atom,
  Bot,
  Building2,
  Camera,
  Clock,
  GitFork,
  HelpCircle,
  Network,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';

interface WorkspaceShellProps {
  world: World;
  isPlaying: boolean;
  simSpeedMs: number;
  lastScenarioLog: string[];
  onTogglePlay: () => void;
  onChangeSpeed: (ms: number) => void;
  onStepGlobal: () => void;
  onResetLab: () => void;
  onUpdateWorld: (next: World) => void;
  onOpenSource: (world: World) => void;
  onOpenTransfer: (sourceLab: LabId) => void;
}

const LAB_MENU: Array<{ id: LabId; label: string; icon: React.ReactNode }> = [
  { id: 'city', label: '1. Живой город', icon: <Building2 size={15} /> },
  { id: 'patterns', label: '2. Закономерности', icon: <Activity size={15} /> },
  { id: 'ideas', label: '3. Атлас мысли', icon: <Network size={15} /> },
  { id: 'ai-school', label: '4. Школа ИИ', icon: <Bot size={15} /> },
  { id: 'epochs', label: '5. Машина эпох', icon: <Clock size={15} /> },
  { id: 'physics', label: '6. Физический театр', icon: <Atom size={15} /> },
];

const LAB_MODEL_HELP: Record<LabId, { title: string; model: string; limits: string }> = {
  city: {
    title: 'Модель «Живого города»',
    model: 'Дискретно-помесячная замкнутая система потоков (домохозяйства 3 страт, ЖКХ, бюджет, предприятия, конечные автоматы ролей).',
    limits: 'Упрощённая учебная модель; не отражает конкретные реальные бюджеты, кодексы или муниципалитеты.',
  },
  patterns: {
    title: 'Модель «Закономерностей»',
    model: 'Детерминированный КА (B/S или AST-выражение), стохастические матрицы Маркова, байесовское обновление, Монте-Карло по seed, РК4 для SIR и Лотки–Вольтерры.',
    limits: 'Точность непрерывных систем зависит от шага Δt; ДИ Монте-Карло требует n ≥ 10.',
  },
  ideas: {
    title: 'Модель «Атласа мысли»',
    model: 'Типизированный семантический граф (14 типов узлов) с синхронным конспектом, проверкой структурной связности и версиями.',
    limits: 'Проверка аргументации контролирует связность графа, но не определяет эмпирическую истинность посылок.',
  },
  'ai-school': {
    title: 'Модель «Школы ИИ»',
    model: 'Символический движок индукции (МНК-регрессия, вывод правил КА, арбитр дебатов) с обновляемой внешней памятью и опциональным API-мостом.',
    limits: 'Обучение меняет правила и память агента, но не веса нейросетей. Выводы ИИ требуют проверки.',
  },
  epochs: {
    title: 'Модель «Машины эпох»',
    model: 'Хронологический реестр карточек с источниками, географией без вымышленных координат и отдельным слоем гипотез причинности.',
    limits: 'Временная близость событий не доказывает причинность; непроверенные карточки маркируются явно.',
  },
  physics: {
    title: 'Модель «Физического театра»',
    model: 'Симплектический Верле (маятник), упруго-неупругие соударения, ДПФ волн, закон Снеллиуса/линза и решатель цепей постоянного тока (Ом/Кирхгоф).',
    limits: 'Идеализированные условия без сопротивления воздуха, нагрева проводников и волновой дифракции.',
  },
};

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  world,
  isPlaying,
  simSpeedMs,
  lastScenarioLog,
  onTogglePlay,
  onChangeSpeed,
  onStepGlobal,
  onResetLab,
  onUpdateWorld,
  onOpenSource,
  onOpenTransfer,
}) => {
  const [alternative, setAlternative] = useState('');
  const [packetId, setPacketId] = useState('');
  const packet = world.crossLinks.find(p => p.id === packetId);
  const packetSnapshot = packet?.sourceSnapshotId ? world.branches.flatMap(b => b.snapshots).find(s => s.id === packet.sourceSnapshotId) : undefined;
  const [showHelp, setShowHelp] = useState(false);
  const [compareBranchId, setCompareBranchId] = useState<string>(world.branches[0]?.id ?? 'main');
  const [newBranchName, setNewBranchName] = useState('');

  const activeBranch =
    world.branches.find((b) => b.id === world.activeBranchId) ?? world.branches[0];
  const latestSnapshot = activeBranch?.snapshots[activeBranch.snapshots.length - 1];

  const handleSaveSnapshot = () => {
    const snap = captureWorld(world, `Снимок (${world.activeLab}) #${activeBranch.snapshots.length + 1}`);
    onUpdateWorld({
      ...world,
      updatedAt: new Date().toISOString(),
      branches: world.branches.map((b) =>
        b.id === activeBranch.id ? { ...b, snapshots: [...b.snapshots, snap] } : b
      ),
    });
  };

  const handleRestoreSnapshot = (snap: Snapshot) => {
    onUpdateWorld(restoreWorld(world, snap));
  };

  const handleForkBranch = () => {
    if (!latestSnapshot) return;
    const bName = newBranchName.trim() || `Ветка-${world.branches.length + 1}`;
    const newBranchId = `branch-${Date.now()}`;
    const clonedSnap: Snapshot = {
      ...(JSON.parse(JSON.stringify(latestSnapshot)) as Snapshot),
      id: `snap-${Date.now()}-fork`,
      branchId: newBranchId,
      label: `Начало «${bName}»`,
    };
    onUpdateWorld({
      ...restoreWorld(world, latestSnapshot),
      activeBranchId: newBranchId,
      branches: [
        ...world.branches,
        {
          id: newBranchId,
          name: bName,
          parentBranchId: activeBranch.id,
          createdFromSnapshotId: latestSnapshot.id,
          createdAt: new Date().toISOString(),
          description: `Ответвление от «${activeBranch.name}»`,
          snapshots: [clonedSnap],
        },
      ],
    });
    setNewBranchName('');
  };

  const compareBranch = world.branches.find((b) => b.id === compareBranchId);
  const compareSnap = compareBranch?.snapshots[compareBranch.snapshots.length - 1];
  const comparison =
    latestSnapshot && compareSnap
      ? SimulationOrchestrator.compareSnapshots(
          activeBranch.name,
          latestSnapshot,
          compareBranch.name,
          compareSnap
        )
      : null;

  const pairedCity = activeBranch.createdFromSnapshotId && activeBranch.createdFromSnapshotId === compareBranch?.createdFromSnapshotId &&
    compareBranch.id !== activeBranch.id && latestSnapshot?.labId === 'city' && compareSnap?.labId === 'city';
  const cityResult = (snap?: Snapshot) => (snap?.state as Partial<World['labStates']> | undefined)?.city;
  const otherHistory = pairedCity ? cityResult(compareSnap)?.history.slice(-7) : undefined;
  const chart = pairedCity ? (cityResult(latestSnapshot)?.history.slice(-7) ?? []).flatMap(sample => {
    const other = otherHistory?.find(item => item.month === sample.month);
    return other ? [{ month: sample.month, current: sample.collectionRate * 100, compared: other.collectionRate * 100 }] : [];
  }) : [];
  const circuitChart = world.activeLab === 'physics' && activeBranch.createdFromSnapshotId &&
    activeBranch.createdFromSnapshotId === compareBranch?.createdFromSnapshotId && compareBranch.id !== activeBranch.id
    ? [compareSnap, latestSnapshot].flatMap(snap => {
        const circuit = (snap?.state as Partial<World['labStates']> | undefined)?.physics?.circuits;
        return circuit ? [{ resistance: circuit.r1Ohm, current: circuit.lastSolve.totalCurrentA }] : [];
      }).sort((a,b) => a.resistance - b.resistance) : [];
  const currentClock = worldClock(world);

  const helpInfo = LAB_MODEL_HELP[world.activeLab];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="wl-main-grid">
        {/* Левая панель: навигация по лабораториям и связям */}
        <aside className="wl-sidebar-left" aria-label="Навигация по лабораториям">
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 6 }}>
              Лаборатории мира
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {LAB_MENU.map((m) => (
                <button
                  key={m.id}
                  className={`wl-nav-item ${world.activeLab === m.id ? 'active' : ''}`}
                  onClick={() => onUpdateWorld({ ...world, activeLab: m.id })}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 6 }}>
              Межмодульные переносы ({world.crossLinks.length})
            </div>
            {world.crossLinks.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Пока нет переносов. Нажмите «Использовать в другой лаборатории».
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {world.crossLinks.slice(-6).reverse().map((cl) => (
                  <div
                    key={cl.id}
                    className="wl-card"
                    style={{ padding: 8, background: 'var(--bg-subtle)', cursor: 'pointer' }}
                    onClick={() => onUpdateWorld({ ...world, activeLab: cl.targetLab })}
                  >
                    <div style={{ fontSize: 11, fontWeight: 600 }}>{cl.sourceLab} → {cl.targetLab}</div>
                    <div style={{ fontSize: 11.5 }}>{cl.title}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {lastScenarioLog.length > 0 && (
            <div className="wl-notice">
              <strong>Ход последнего сквозного сценария:</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 16, fontSize: 11.5 }}>
                {lastScenarioLog.map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </div>
          )}
        </aside>

        {/* Центральная интерактивная сцена */}
        <main className="wl-center-stage">
          {packet && <section className="wl-card" aria-label="Первичные измерения">
            <strong>{packet.title}</strong><p>{packet.sourceLab} → {packet.targetLab} · {packet.createdAt}</p>
            <p>{packet.unitMapping.map(m => m.sourceField + ' (' + m.sourceUnit + ') → ' + m.targetField + ' (' + m.targetUnit + ')').join(', ')}</p>
            <pre style={{maxHeight:220,overflow:'auto'}}>{JSON.stringify(packet.data, null, 2)}</pre>
            {packetSnapshot && <button className="wl-btn" onClick={() => {
              onOpenSource({ ...restoreWorld(world, packetSnapshot), name: world.name + ' — ' + packetSnapshot.label });
              setPacketId('');
            }}>Открыть исходный снимок в копии</button>}
            <button onClick={() => setPacketId('')}>Закрыть измерения</button>
          </section>}
          {showHelp && (
            <div className="wl-card" style={{ borderColor: 'var(--info-blue)' }}>
              <div className="wl-card-header">
                <strong><HelpCircle size={14} /> {helpInfo.title}: устройство модели и ограничения</strong>
                <button className="wl-btn" onClick={() => setShowHelp(false)}>Скрыть</button>
              </div>
              <div style={{ fontSize: 12.5 }}>
                <div><strong>Как вычисляется:</strong> {helpInfo.model}</div>
                <div style={{ marginTop: 4 }}><strong>Ограничения:</strong> {helpInfo.limits}</div>
              </div>
            </div>
          )}

          {world.activeLab === 'city' && (
            <CityLabView
              state={world.labStates.city as CityState}
              seed={world.seed}
              onChange={(nextCity) =>
                onUpdateWorld({
                  ...world,
                  updatedAt: new Date().toISOString(),
                  labStates: { ...world.labStates, city: nextCity },
                })
              }
              onOpenTransfer={() => onOpenTransfer('city')}
            />
          )}

          {world.activeLab === 'patterns' && (
            <PatternsLabView
              state={world.labStates.patterns as PatternsLabState}
              seed={world.seed}
              onChange={(nextPat) =>
                onUpdateWorld({
                  ...world,
                  updatedAt: new Date().toISOString(),
                  labStates: { ...world.labStates, patterns: nextPat },
                })
              }
              onOpenTransfer={() => onOpenTransfer('patterns')}
            />
          )}

          {world.activeLab === 'ideas' && (
            <IdeasLabView
              state={world.labStates.ideas as IdeasAtlasState}
              onChange={(nextIdeas) =>
                onUpdateWorld({
                  ...world,
                  updatedAt: new Date().toISOString(),
                  labStates: { ...world.labStates, ideas: nextIdeas },
                })
              }
              onInspectPacket={setPacketId}
              onOpenTransfer={() => onOpenTransfer('ideas')}
            />
          )}

          {world.activeLab === 'ai-school' && (
            <AiSchoolLabView
              state={world.labStates['ai-school'] as AiSchoolState}
              onChange={(nextAi) =>
                onUpdateWorld({
                  ...world,
                  updatedAt: new Date().toISOString(),
                  labStates: { ...world.labStates, 'ai-school': nextAi },
                })
              }
              onInspectPacket={setPacketId}
              onOpenTransfer={() => onOpenTransfer('ai-school')}
            />
          )}

          {world.activeLab === 'epochs' && (
            <EpochsLabView
              state={world.labStates.epochs as EpochsLabState}
              onChange={(nextEpochs) =>
                onUpdateWorld({
                  ...world,
                  updatedAt: new Date().toISOString(),
                  labStates: { ...world.labStates, epochs: nextEpochs },
                })
              }
              onOpenTransfer={() => onOpenTransfer('epochs')}
            />
          )}

          {world.activeLab === 'physics' && (
            <PhysicsLabView
              state={world.labStates.physics as PhysicsLabState}
              onChange={(nextPhysics) =>
                onUpdateWorld({
                  ...world,
                  updatedAt: new Date().toISOString(),
                  labStates: { ...world.labStates, physics: nextPhysics },
                })
              }
              onOpenTransfer={() => onOpenTransfer('physics')}
            />
          )}
        </main>

        {/* Правый инспектор: ветви, снимки, достоверность, seed */}
        <aside className="wl-sidebar-right" aria-label="Инспектор мира и ветвей">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Инспектор проекта</strong>
            <button className="wl-btn" onClick={() => setShowHelp((s) => !s)} title="Справка о модели">
              <HelpCircle size={14} /> Модель
            </button>
          </div>

          <div className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
            <div style={{ fontSize: 12, marginBottom: 6 }}>
              <strong>Зерно случайности (seed):</strong>
            </div>
            <input
              type="number"
              className="wl-input wl-mono"
              value={world.seed}
              onChange={(e) => {
                const seed = e.target.valueAsNumber;
                if (!Number.isSafeInteger(seed)) return;
                const { city, patterns } = world.labStates;
                onUpdateWorld({ ...world, seed, labStates: { ...world.labStates, city: { ...city, prngState: undefined },
                  patterns: { ...patterns, cooperation: { ...patterns.cooperation, prngState: undefined } } } });
              }}
            />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              Фиксированный seed гарантирует идентичное повторение стохастических опытов.
            </div>
          </div>

          <div className="wl-card">
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Ветви сценария ({world.branches.length})</div>
            <select
              className="wl-select"
              style={{ marginBottom: 6 }}
              value={activeBranch.id}
              onChange={(e) => {
                const target = world.branches.find((b) => b.id === e.target.value);
                if (!target) return;
                const snap = target.snapshots[target.snapshots.length - 1];
                if (snap) handleRestoreSnapshot(snap);
              }}
            >
              {world.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.snapshots.length} сн.)
                </option>
              ))}
            </select>

            <div style={{ display: 'flex', gap: 4 }}>
              <input
                className="wl-input"
                placeholder="Имя новой ветви..."
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
              />
              <button className="wl-btn" onClick={handleForkBranch} title="Создать ответвление (Fork)">
                <GitFork size={14} />
              </button>
            </div>
          </div>

          <div className="wl-card">
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Снимки активной ветви ({activeBranch.snapshots.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 150, overflowY: 'auto' }}>
              {activeBranch.snapshots.map((sn) => (
                <button
                  key={sn.id}
                  className="wl-btn"
                  style={{ justifyContent: 'space-between', fontSize: 11.5 }}
                  onClick={() => handleRestoreSnapshot(sn)}
                >
                  <span>{sn.label}</span>
                  <span className="wl-mono">восст.</span>
                </button>
              ))}
            </div>
          </div>

          <div className="wl-card">
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Сравнение ветвей</div>
            <select
              className="wl-select"
              style={{ marginBottom: 6 }}
              value={compareBranchId}
              onChange={(e) => setCompareBranchId(e.target.value)}
            >
              {world.branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            {(world.activeLab === 'city' || (world.activeLab === 'physics' && world.labStates.physics.activeDomain === 'circuits')) &&
              <label>Альтернативный {world.activeLab === 'city' ? 'тариф на 6 месяцев' : 'R₁ (Ом)'}
                <input className="wl-input" type="number" value={alternative} onChange={e => setAlternative(e.target.value)} />
                <button className="wl-btn" disabled={!(Number(alternative) > 0)} onClick={() => {
                  const result = compareParameter(world, Number(alternative));
                  setCompareBranchId(result.controlId); onUpdateWorld(result.world);
                }}>Сравнить два запуска</button>
              </label>}
            {circuitChart.length === 2 && <LineChartSvg title="Ток в двух опытах по R₁ (Ом)" xKey="resistance" yUnit="А" data={circuitChart} height={175}
              series={[{key:'current',label:'Ток, А',color:'var(--info-blue)'}]} />}
            {chart.length > 0 && <LineChartSvg title="Собираемость по месяцам" data={chart} xKey="month" yUnit="%" height={175}
              series={[{key:'current',label:activeBranch.name,color:'var(--info-blue)'},{key:'compared',label:compareBranch!.name,color:'var(--text-secondary)'}]} />}
            {comparison && (
              <table className="wl-table" style={{ fontSize: 11 }}>
                <thead>
                  <tr><th>Метрика</th><th>Тек.</th><th>Сравн.</th><th>Δ</th></tr>
                </thead>
                <tbody>
                  {comparison.metricsDelta.map((d) => (
                    <tr key={d.metric}>
                      <td>{d.metric.replace(/_/g, ' ')}</td>
                      <td className="wl-mono">{d.valueA ?? '—'}</td>
                      <td className="wl-mono">{d.valueB ?? '—'}</td>
                      <td className="wl-mono">{d.diff ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="wl-card">
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Легенда достоверности</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <EpistemicBadge status="HISTORICAL_FACT" />
              <EpistemicBadge status="MATH_PHYSICAL_MODEL" />
              <EpistemicBadge status="SOCIO_ECONOMIC_SIMULATION" />
              <EpistemicBadge status="AI_OUTPUT" />
              <EpistemicBadge status="USER_HYPOTHESIS" />
            </div>
          </div>
        </aside>
      </div>

      {/* Нижняя единая шкала времени и управления */}
      <footer className="wl-bottom-bar" aria-label="Шкала времени и управление симуляцией">
        <div className="wl-toolbar-group">
          <button className="wl-btn" disabled={world.activeLab !== 'patterns' && !canAdvance(world)} onClick={onResetLab}>
            <RotateCcw size={14} /> Сбросить
          </button>
          <button className="wl-btn" disabled={!canAdvance(world)} onClick={onStepGlobal}>
            <StepForward size={14} /> Шаг
          </button>
          <button className={`wl-btn ${isPlaying ? 'wl-btn-primary' : ''}`} disabled={!canAdvance(world) && !isPlaying} onClick={onTogglePlay}>
            {isPlaying ? <><Pause size={14} /> Пауза</> : <><Play size={14} /> Играть</>}
          </button>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            Скорость:
            <select
              className="wl-select"
              style={{ width: 95 }}
              value={simSpeedMs}
              onChange={(e) => onChangeSpeed(Number(e.target.value))}
            >
              <option value={900}>0.5×</option>
              <option value={450}>1×</option>
              <option value={180}>2.5×</option>
            </select>
          </label>
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 600 }} className="wl-mono">
          Время ({currentClock.label}): {formatClockValue(currentClock)} | Ветвь: {activeBranch.name}
        </div>

        <div className="wl-toolbar-group">
          <button className="wl-btn" onClick={handleSaveSnapshot}>
            <Camera size={14} /> Сохранить снимок
          </button>
          <button className="wl-btn" onClick={handleForkBranch}>
            <GitFork size={14} /> Создать ветвь
          </button>
        </div>
      </footer>
    </div>
  );
};
