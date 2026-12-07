import { advanceCity } from '../../simulation/worldControls';
import React, { useState } from 'react';
import {
  CITY_PRESETS,
  createInitialCityState,
  stepCitySimulation,
  triggerHeatingPlantFailure,
  type BuildingKind,
  type CityState,
  type CityTile,
} from './cityModel';
import { SeededPRNG } from '../../simulation/prng';
import { EpistemicBadge } from '../../ui/EpistemicBadge';
import { LineChartSvg } from '../../ui/Charts';
import { AlertTriangle, Building2, Scale, Wrench } from 'lucide-react';

interface CityLabViewProps {
  state: CityState;
  seed: number;
  onChange: (next: CityState) => void;
  onOpenTransfer: () => void;
}

const TILE_COLORS: Record<BuildingKind, { fill: string; label: string }> = {
  residential: { fill: '#3b82f6', label: 'Жилой квартал' },
  heating_plant: { fill: '#ea580c', label: 'ТЭЦ / Котельная' },
  water_station: { fill: '#0891b2', label: 'Водоканал' },
  power_substation: { fill: '#ca8a04', label: 'Подстанция' },
  enterprise: { fill: '#6366f1', label: 'Предприятие' },
  school_clinic: { fill: '#10b981', label: 'Школа / Поликлиника' },
  park_street: { fill: '#65a30d', label: 'Бульвар и сети' },
};

export const CityLabView: React.FC<CityLabViewProps> = ({
  state,
  seed,
  onChange,
  onOpenTransfer,
}) => {
  const [subTab, setSubTab] = useState<'map' | 'budget' | 'social' | 'legal' | 'events' | 'compare'>('map');
  const [selectedTileId, setSelectedTileId] = useState<string>(state.tiles[0]?.id ?? '');
  const [policyBaseline, setPolicyBaseline] = useState<CityState | null>(null);

  const selectedTile = state.tiles.find((t) => t.id === selectedTileId) ?? state.tiles[0];

  const runSteps = (count: number) => {
    onChange(advanceCity(state, seed, count));
  };

  const applyPreset = (presetId: string) => {
    const preset = CITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    let next = createInitialCityState(seed);
    next.parameters = { ...next.parameters, ...preset.patch };
    if (preset.normOverrides) {
      next.legalNorms = next.legalNorms.map((n) =>
        n.scope === 'mkd_management' ? { ...n, ...preset.normOverrides } : n
      );
    }
    if (preset.triggerHeatingFailure) {
      next = triggerHeatingPlantFailure(next);
    }
    next.events.unshift({
      month: 0,
      category: 'policy',
      message: `Загружен готовый сценарий: «${preset.title}».`,
    });
    const prng = new SeededPRNG(seed);
    for (let i = 0; i < 4; i++) {
      next = stepCitySimulation(next, prng);
    }
    onChange(next);
  };

  const handleAddTile = (kind: BuildingKind) => {
    const idx = state.tiles.length + 1;
    const gx = ((idx * 2) % 5) + 1;
    const gy = Math.floor(idx / 3) + 1;
    const newTile: CityTile = {
      id: `t-custom-${Date.now()}`,
      gx,
      gy,
      kind,
      name: `${TILE_COLORS[kind].label} #${idx}`,
      condition: 90,
      capacity: 400,
      load: 250,
      activeFailure: false,
      failureSeverity: 0,
    };
    onChange({
      ...state,
      tiles: [...state.tiles, newTile],
      events: [{ month: state.month, category: 'policy', message: `Построен новый объект: ${newTile.name}` }, ...state.events],
    });
    setSelectedTileId(newTile.id);
  };

  const handleRepairTile = (tileId: string) => {
    if (state.municipalBudget < 3000) return;
    const next: CityState = JSON.parse(JSON.stringify(state)) as CityState;
    const tile = next.tiles.find((t) => t.id === tileId);
    if (!tile) return;
    next.municipalBudget -= 3000;
    next.externalWorldReserve += 3000; // строгое сохранение суммы средств
    tile.activeFailure = false;
    tile.failureSeverity = 0;
    tile.condition = Math.min(100, tile.condition + 22);
    next.events.unshift({
      month: next.month,
      category: 'policy',
      message: `Выполнен внеплановый ремонт объекта «${tile.name}» за 3000 у.е.`,
    });
    onChange(next);
  };

  const totalDebt = state.households.reduce((s, h) => s + h.utilityDebt, 0);
  const failuresCount = state.tiles.filter((t) => t.activeFailure).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="wl-card">
        <div className="wl-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Building2 size={18} color="var(--accent-orange)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Лаборатория №1 «Живой город» — {state.cityName}</h2>
            <EpistemicBadge status="SOCIO_ECONOMIC_SIMULATION" />
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="wl-btn" onClick={() => runSteps(1)}>+1 мес.</button>
            <button className="wl-btn wl-btn-primary" onClick={() => runSteps(6)}>Прогон 6 мес.</button>
            <button className="wl-btn" onClick={() => setPolicyBaseline(JSON.parse(JSON.stringify(state)) as CityState)}>
              Зафиксировать базу для сравнения
            </button>
            <button className="wl-btn wl-btn-info" onClick={onOpenTransfer}>
              Использовать в другой лаборатории
            </button>
          </div>
        </div>
        <div className="wl-notice wl-notice-warn" style={{ marginBottom: 8 }}>
          <strong>Что исследуем и допущения:</strong> Влияние тарифов ЖКХ, аварийности, безработицы, адресных субсидий и модельных правовых норм на замкнутый бюджет и благополучие 3 страт населения. Это сценарная симуляция, а не прогноз реального города.
        </div>

        <div className="wl-kpi-grid">
          <div className="wl-kpi">
            <div className="wl-kpi-label">Месяц модели</div>
            <div className="wl-kpi-value">{state.month}</div>
          </div>
          <div className="wl-kpi">
            <div className="wl-kpi-label">Муниципальный бюджет</div>
            <div className="wl-kpi-value">{Math.round(state.municipalBudget).toLocaleString('ru-RU')} у.е.</div>
          </div>
          <div className="wl-kpi">
            <div className="wl-kpi-label">Собираемость ЖКХ</div>
            <div className="wl-kpi-value">{(state.collectionRate * 100).toFixed(1)}%</div>
          </div>
          <div className="wl-kpi">
            <div className="wl-kpi-label">Качество услуг / Удовлетв.</div>
            <div className="wl-kpi-value">{state.avgServiceQuality.toFixed(1)}% / {state.avgSatisfaction.toFixed(1)}%</div>
          </div>
          <div className="wl-kpi">
            <div className="wl-kpi-label">Долг населения / Аварии</div>
            <div className="wl-kpi-value" style={{ color: failuresCount > 0 ? 'var(--danger)' : 'inherit' }}>
              {Math.round(totalDebt).toLocaleString('ru-RU')} / {failuresCount}
            </div>
          </div>
        </div>
      </div>

      {/* Готовые эксперименты */}
      <div className="wl-card">
        <div style={{ fontWeight: 600, marginBottom: 6 }}>Обязательные готовые эксперименты (запуск в 1 клик):</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CITY_PRESETS.map((p) => (
            <button key={p.id} className="wl-btn" onClick={() => applyPreset(p.id)} title={p.description}>
              {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* Вкладки лаборатории */}
      <div className="wl-tabs">
        <button className={`wl-btn ${subTab === 'map' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('map')}>Изометрическая карта и аварии</button>
        <button className={`wl-btn ${subTab === 'budget' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('budget')}>Бюджет и баланс потоков</button>
        <button className={`wl-btn ${subTab === 'social' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('social')}>Население и страты</button>
        <button className={`wl-btn ${subTab === 'legal' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('legal')}>Правовые нормы (модельные)</button>
        <button className={`wl-btn ${subTab === 'events' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('events')}>Агенты и журнал</button>
        <button className={`wl-btn ${subTab === 'compare' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('compare')}>Сравнение политик</button>
      </div>

      {subTab === 'map' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(240px, 1fr)', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title">Двумерная изометрическая карта кварталов и сетей</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="wl-btn" onClick={() => handleAddTile('residential')}>+ Дом</button>
                <button className="wl-btn" onClick={() => handleAddTile('enterprise')}>+ Предприятие</button>
                <button className="wl-btn" onClick={() => onChange(triggerHeatingPlantFailure(state))}>
                  <AlertTriangle size={13} color="var(--danger)" /> Авария ТЭЦ
                </button>
              </div>
            </div>
            <svg viewBox="0 0 640 360" style={{ width: '100%', background: 'var(--bg-subtle)', borderRadius: 8 }}>
              {/* Магистральные теплосети/инфраструктура */}
              <line x1={180} y1={110} x2={340} y2={195} stroke="#ea580c" strokeWidth={2.5} strokeDasharray="5 4" />
              <line x1={320} y1={105} x2={340} y2={195} stroke="#0891b2" strokeWidth={2} />
              <line x1={460} y1={110} x2={420} y2={195} stroke="#ca8a04" strokeWidth={2} />

              {state.tiles.map((t) => {
                // Изометрическая проекция (gx, gy) -> (sx, sy)
                const sx = 310 + (t.gx - t.gy) * 68;
                const sy = 45 + (t.gx + t.gy) * 34;
                const h = 16 + Math.round((t.capacity / 1000) * 18);
                const meta = TILE_COLORS[t.kind];
                const isSelected = selectedTile?.id === t.id;
                return (
                  <g
                    key={t.id}
                    transform={`translate(${sx}, ${sy})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedTileId(t.id)}
                  >
                    {/* Основание-ромб */}
                    <polygon
                      points="0,-18 36,0 0,18 -36,0"
                      fill={t.activeFailure ? '#dc2626' : meta.fill}
                      fillOpacity={0.25}
                      stroke={isSelected ? 'var(--accent-orange)' : '#475569'}
                      strokeWidth={isSelected ? 2.5 : 1}
                    />
                    {/* Изометрический объём здания */}
                    <polygon
                      points={`-22,0 0,-11 22,0 0,11`}
                      transform={`translate(0, ${-h})`}
                      fill={t.activeFailure ? '#ef4444' : meta.fill}
                      stroke="#ffffff"
                      strokeWidth={1}
                    />
                    <polygon
                      points={`-22,${-h} 0,${11 - h} 0,11 -22,0`}
                      fill={t.activeFailure ? '#b91c1c' : meta.fill}
                      fillOpacity={0.85}
                    />
                    <polygon
                      points={`22,${-h} 0,${11 - h} 0,11 22,0`}
                      fill={t.activeFailure ? '#991b1b' : meta.fill}
                      fillOpacity={0.65}
                    />
                    <text x={0} y={28} textAnchor="middle" fontSize={10} fill="var(--text-primary)" fontWeight={600}>
                      {t.name.slice(0, 16)} ({Math.round(t.condition)}%)
                    </text>
                    {t.activeFailure && (
                      <text x={0} y={-h - 14} textAnchor="middle" fontSize={11} fill="#dc2626" fontWeight="bold">
                        АВАРИЯ!
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {selectedTile && (
              <div className="wl-card">
                <div className="wl-card-header">
                  <span className="wl-card-title">{selectedTile.name}</span>
                  <span className="wl-badge" style={{ background: 'var(--bg-subtle)' }}>
                    {TILE_COLORS[selectedTile.kind].label}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
                  <div>Состояние: <strong>{selectedTile.condition.toFixed(1)}%</strong></div>
                  <div>Нагрузка: <strong>{selectedTile.load}/{selectedTile.capacity}</strong></div>
                  <div>Статус: <strong style={{ color: selectedTile.activeFailure ? 'var(--danger)' : 'var(--success)' }}>{selectedTile.activeFailure ? 'Авария' : 'Штатно'}</strong></div>
                </div>
                <button
                  className="wl-btn wl-btn-primary"
                  onClick={() => handleRepairTile(selectedTile.id)}
                  disabled={state.municipalBudget < 3000}
                >
                  <Wrench size={14} /> Провести капремонт (3 000 у.е.)
                </button>
              </div>
            )}

            <div className="wl-card">
              <div className="wl-card-title" style={{ marginBottom: 8 }}>Параметры сценария</div>
              <label style={{ display: 'block', marginBottom: 8 }}>
                Тариф ЖКХ: <strong>{state.parameters.utilityTariff} у.е./мес</strong>
                <input
                  type="range"
                  min={50}
                  max={220}
                  value={state.parameters.utilityTariff}
                  onChange={(e) =>
                    onChange({
                      ...state,
                      parameters: { ...state.parameters, utilityTariff: Number(e.target.value) },
                    })
                  }
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ display: 'block', marginBottom: 8 }}>
                Шок безработицы: <strong>{(state.parameters.unemploymentShock * 100).toFixed(0)}%</strong>
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={Math.round(state.parameters.unemploymentShock * 100)}
                  onChange={(e) =>
                    onChange({
                      ...state,
                      parameters: { ...state.parameters, unemploymentShock: Number(e.target.value) / 100 },
                    })
                  }
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ display: 'block', marginBottom: 8 }}>
                Адресная субсидия (доля): <strong>{(state.parameters.subsidyShare * 100).toFixed(0)}%</strong>
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={Math.round(state.parameters.subsidyShare * 100)}
                  onChange={(e) =>
                    onChange({
                      ...state,
                      parameters: { ...state.parameters, subsidyShare: Number(e.target.value) / 100 },
                    })
                  }
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ display: 'block' }}>
                Инвестиции в сети: <strong>{state.parameters.infraInvestPerMonth} у.е./мес</strong>
                <input
                  type="range"
                  min={0}
                  max={6000}
                  step={200}
                  value={state.parameters.infraInvestPerMonth}
                  onChange={(e) =>
                    onChange({
                      ...state,
                      parameters: { ...state.parameters, infraInvestPerMonth: Number(e.target.value) },
                    })
                  }
                  style={{ width: '100%' }}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {subTab === 'budget' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <LineChartSvg
            title="Динамика качества услуг (%) и удовлетворённости (%)"
            data={state.history}
            xKey="month"
            series={[
              { key: 'avgServiceQuality', label: 'Качество услуг %', color: '#2563eb' },
              { key: 'avgSatisfaction', label: 'Удовлетворённость %', color: '#dd5d20' },
            ]}
          />
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>
              Прозрачный баланс денежных потоков (месяц {state.lastLedger.month})
            </div>
            <table className="wl-table">
              <tbody>
                <tr><td>Начислено доходов домохозяйствам</td><td className="wl-mono">{state.lastLedger.totalHouseholdIncome.toLocaleString('ru-RU')} у.е.</td></tr>
                <tr><td>Налоговые поступления в бюджет</td><td className="wl-mono">{state.lastLedger.totalTaxesCollected.toLocaleString('ru-RU')} у.е.</td></tr>
                <tr><td>Начислено / оплачено ЖКХ</td><td className="wl-mono">{state.lastLedger.totalUtilityBilled.toLocaleString('ru-RU')} / {state.lastLedger.totalUtilityPaid.toLocaleString('ru-RU')} у.е.</td></tr>
                <tr><td>Выплачено адресных субсидий</td><td className="wl-mono">{state.lastLedger.totalSubsidiesPaid.toLocaleString('ru-RU')} у.е.</td></tr>
                <tr><td>Фактические затраты на ремонт сетей</td><td className="wl-mono">{state.lastLedger.totalRepairSpent.toLocaleString('ru-RU')} у.е.</td></tr>
                <tr><td>Потребительский оборот предприятий</td><td className="wl-mono">{state.lastLedger.totalConsumptionSpent.toLocaleString('ru-RU')} у.е.</td></tr>
                <tr><td><strong>Проверка закона сохранения средств (Δ)</strong></td><td className="wl-mono" style={{ color: 'var(--success)' }}><strong>{state.lastLedger.netBalanceCheck} у.е.</strong></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'social' && (
        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 8 }}>Распределительный эффект по стратам домохозяйств</div>
          <table className="wl-table">
            <thead>
              <tr>
                <th>Группа населения</th>
                <th>Семей</th>
                <th>Доход/мес</th>
                <th>Занятость</th>
                <th>Накопления</th>
                <th>Долг ЖКХ</th>
                <th>Удовлетворённость</th>
                <th>Кооперация</th>
              </tr>
            </thead>
            <tbody>
              {state.households.map((h) => (
                <tr key={h.id}>
                  <td><strong>{h.label}</strong></td>
                  <td className="wl-mono">{h.count}</td>
                  <td className="wl-mono">{h.avgWage} у.е.</td>
                  <td className="wl-mono">{(h.employmentRate * 100).toFixed(1)}%</td>
                  <td className="wl-mono">{Math.round(h.savings).toLocaleString('ru-RU')}</td>
                  <td className="wl-mono" style={{ color: h.utilityDebt > 1000 ? 'var(--danger)' : 'inherit' }}>
                    {Math.round(h.utilityDebt).toLocaleString('ru-RU')}
                  </td>
                  <td className="wl-mono">{h.satisfaction.toFixed(1)}%</td>
                  <td className="wl-mono">{(h.cooperativeDiscipline * 100).toFixed(0)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'legal' && (
        <div className="wl-card">
          <div className="wl-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Scale size={16} />
              <span className="wl-card-title">Редактор модельных правовых норм</span>
            </div>
            <span className="wl-badge" style={{ background: 'rgba(217,119,6,0.15)', color: 'var(--warning)' }}>
              Модельное предположение — не действующее право!
            </span>
          </div>
          {state.legalNorms.map((norm) => (
            <div key={norm.id} className="wl-card" style={{ marginBottom: 8, background: 'var(--bg-subtle)' }}>
              <div className="wl-card-header">
                <strong>{norm.title}</strong>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={norm.active}
                    onChange={(e) =>
                      onChange({
                        ...state,
                        legalNorms: state.legalNorms.map((n) =>
                          n.id === norm.id ? { ...n, active: e.target.checked } : n
                        ),
                      })
                    }
                  />
                  Активна
                </label>
              </div>
              <p style={{ margin: '0 0 8px', fontSize: 12 }}>{norm.description} ({norm.disclaimer})</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                {norm.scope === 'tariff' && (
                  <label>
                    Потолок тарифа (у.е.):
                    <input
                      type="number"
                      className="wl-input"
                      value={norm.tariffCap}
                      onChange={(e) =>
                        onChange({
                          ...state,
                          legalNorms: state.legalNorms.map((n) =>
                            n.id === norm.id ? { ...n, tariffCap: Number(e.target.value) } : n
                          ),
                        })
                      }
                    />
                  </label>
                )}
                {norm.scope === 'mkd_management' && (
                  <>
                    <label>
                      Режим управления МКД:
                      <select
                        className="wl-select"
                        value={norm.mkdMode}
                        onChange={(e) =>
                          onChange({
                            ...state,
                            legalNorms: state.legalNorms.map((n) =>
                              n.id === norm.id
                                ? { ...n, mkdMode: e.target.value as typeof norm.mkdMode }
                                : n
                            ),
                          })
                        }
                      >
                        <option value="private_uk">Частная УК</option>
                        <option value="hoa_coop">Кооператив / ТСЖ (выше КПД ремонта)</option>
                        <option value="municipal">Муниципальное управление</option>
                      </select>
                    </label>
                    <label>
                      Обязательный резерв на ремонт (%):
                      <input
                        type="number"
                        className="wl-input"
                        min={5}
                        max={60}
                        value={Math.round(norm.mandatoryRepairShare * 100)}
                        onChange={(e) =>
                          onChange({
                            ...state,
                            legalNorms: state.legalNorms.map((n) =>
                              n.id === norm.id
                                ? { ...n, mandatoryRepairShare: Number(e.target.value) / 100 }
                                : n
                            ),
                          })
                        }
                      />
                    </label>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'events' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>Конечные автоматы участников города (автономный режим)</div>
            <table className="wl-table">
              <thead>
                <tr><th>Роль</th><th>Состояние</th><th>Последнее действие</th></tr>
              </thead>
              <tbody>
                {state.agents.map((a) => (
                  <tr key={a.role}>
                    <td><strong>{a.role}</strong></td>
                    <td>{a.state}</td>
                    <td>{a.lastAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>Журнал городских решений и событий</div>
            <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {state.events.map((ev, idx) => (
                <div key={idx} style={{ padding: 6, background: 'var(--bg-subtle)', borderRadius: 6, fontSize: 12 }}>
                  <strong>Месяц {ev.month} [{ev.category}]:</strong> {ev.message}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'compare' && (
        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 8 }}>Сравнение политик: зафиксированная база vs текущий сценарий</div>
          {!policyBaseline ? (
            <p>Нажмите «Зафиксировать базу для сравнения» вверху, измените параметры/нормы, прогоните несколько месяцев и сравните результаты здесь.</p>
          ) : (
            <table className="wl-table">
              <thead>
                <tr><th>Показатель</th><th>База (мес. {policyBaseline.month})</th><th>Текущий (мес. {state.month})</th><th>Разница</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Муниципальный бюджет</td>
                  <td className="wl-mono">{Math.round(policyBaseline.municipalBudget)}</td>
                  <td className="wl-mono">{Math.round(state.municipalBudget)}</td>
                  <td className="wl-mono">{Math.round(state.municipalBudget - policyBaseline.municipalBudget)}</td>
                </tr>
                <tr>
                  <td>Собираемость ЖКХ (%)</td>
                  <td className="wl-mono">{(policyBaseline.collectionRate * 100).toFixed(1)}%</td>
                  <td className="wl-mono">{(state.collectionRate * 100).toFixed(1)}%</td>
                  <td className="wl-mono">{((state.collectionRate - policyBaseline.collectionRate) * 100).toFixed(1)}%</td>
                </tr>
                <tr>
                  <td>Качество услуг (%)</td>
                  <td className="wl-mono">{policyBaseline.avgServiceQuality.toFixed(1)}%</td>
                  <td className="wl-mono">{state.avgServiceQuality.toFixed(1)}%</td>
                  <td className="wl-mono">{(state.avgServiceQuality - policyBaseline.avgServiceQuality).toFixed(1)}%</td>
                </tr>
                <tr>
                  <td>Средняя удовлетворённость (%)</td>
                  <td className="wl-mono">{policyBaseline.avgSatisfaction.toFixed(1)}%</td>
                  <td className="wl-mono">{state.avgSatisfaction.toFixed(1)}%</td>
                  <td className="wl-mono">{(state.avgSatisfaction - policyBaseline.avgSatisfaction).toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
