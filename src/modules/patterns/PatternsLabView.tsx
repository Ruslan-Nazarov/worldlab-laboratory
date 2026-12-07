import React from 'react';
import {
  computeLogistic,
  computeStationaryDistribution,
  normalizeMarkovRow,
  PATTERN_PRESETS,
  runMonteCarloPatterns,
  updateBayesWithEvidence,
  type PatternsLabState,
} from './patternsModel';
import { validateExpressionSyntax } from '../../simulation/expressionEngine';
import { advancePatterns } from '../../simulation/worldControls';
import { EpistemicBadge } from '../../ui/EpistemicBadge';
import { HistogramSvg, LineChartSvg } from '../../ui/Charts';
import { Activity } from 'lucide-react';

interface PatternsLabViewProps {
  state: PatternsLabState;
  seed: number;
  onChange: (next: PatternsLabState) => void;
  onOpenTransfer: () => void;
}

export const PatternsLabView: React.FC<PatternsLabViewProps> = ({
  state,
  seed,
  onChange,
  onOpenTransfer,
}) => {
  const [stepError, setStepError] = React.useState('');
  const formulaValidation = validateExpressionSyntax(state.cellular.customFilterFormula, ['self', 'n']);

  const toggleCell = (r: number, c: number) => {
    const nextGrid = state.cellular.grid.map((row, ri) =>
      ri === r ? row.map((v, ci) => (ci === c ? (v === 1 ? 0 : 1) : v)) : row
    );
    const alive = nextGrid.flat().reduce((a, b) => a + b, 0);
    onChange({
      ...state,
      cellular: { ...state.cellular, grid: nextGrid, aliveCount: alive },
    });
  };

  const handleStepActive = (count = 1) => {
    try { onChange(advancePatterns(state, seed, count)); setStepError(''); }
    catch (err) { setStepError(String(err)); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {stepError && <p role="alert">{stepError}</p>}
      <div className="wl-card">
        <div className="wl-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Activity size={18} color="var(--accent-orange)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Лаборатория №2 «Лаборатория закономерностей»</h2>
            <EpistemicBadge status="MATH_PHYSICAL_MODEL" />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="wl-btn" onClick={() => handleStepActive(1)}>Шаг +1</button>
            <button className="wl-btn wl-btn-primary" onClick={() => handleStepActive(10)}>+10 шагов</button>
            <button className="wl-btn wl-btn-info" onClick={onOpenTransfer}>
              Использовать в другой лаборатории
            </button>
          </div>
        </div>
        <div className="wl-notice" style={{ marginBottom: 8 }}>
          <strong>Воспроизводимость и прозрачность:</strong> Все стохастические расчёты детерминированы по <code>seed={seed}</code>. Формулы разбираются безопасным AST-парсером (без <code>eval</code>). Доступны исходные числовые значения графиков.
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {PATTERN_PRESETS.map((p) => (
            <button
              key={p.id}
              className={`wl-btn ${state.activeModel === p.model ? 'wl-btn-primary' : ''}`}
              onClick={() => onChange({ ...state, activeModel: p.model })}
            >
              {p.title}
            </button>
          ))}
          <button
            className={`wl-btn ${state.activeModel === 'lotka_volterra' ? 'wl-btn-primary' : ''}`}
            onClick={() => onChange({ ...state, activeModel: 'lotka_volterra' })}
          >
            Хищник–жертва (Лотка–Вольтерра)
          </button>
          <button
            className={`wl-btn ${state.activeModel === 'threshold_network' ? 'wl-btn-primary' : ''}`}
            onClick={() => onChange({ ...state, activeModel: 'threshold_network' })}
          >
            Пороговая сеть / Граф
          </button>
        </div>
      </div>

      {state.activeModel === 'cellular_automaton' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title">Поле клеточного автомата (клик — переключить клетку)</span>
              <span className="wl-mono">Шаг: {state.cellular.stepCount} | Живых: {state.cellular.aliveCount}</span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${state.cellular.cols}, 16px)`,
                gap: 1,
                background: 'var(--border-color)',
                width: 'fit-content',
                padding: 2,
                borderRadius: 4,
              }}
            >
              {state.cellular.grid.map((row, r) =>
                row.map((val, c) => (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => toggleCell(r, c)}
                    aria-label={`Клетка ${r},${c}`}
                    style={{
                      width: 16,
                      height: 16,
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      background: val === 1 ? 'var(--accent-orange)' : 'var(--bg-surface)',
                    }}
                  />
                ))
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="wl-card">
              <div className="wl-card-title" style={{ marginBottom: 6 }}>Визуальный редактор правил и формул</div>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Рождение (соседей для мёртвой клетки, через запятую):
                <input
                  className="wl-input"
                  value={state.cellular.birthDigits.join(',')}
                  onChange={(e) => {
                    const digits = e.target.value
                      .split(',')
                      .map((x) => Number(x.trim()))
                      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 8);
                    onChange({ ...state, cellular: { ...state.cellular, birthDigits: digits } });
                  }}
                />
              </label>
              <label style={{ display: 'block', marginBottom: 8 }}>
                Выживание (соседей для живой клетки):
                <input
                  className="wl-input"
                  value={state.cellular.surviveDigits.join(',')}
                  onChange={(e) => {
                    const digits = e.target.value
                      .split(',')
                      .map((x) => Number(x.trim()))
                      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 8);
                    onChange({ ...state, cellular: { ...state.cellular, surviveDigits: digits } });
                  }}
                />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <input
                  type="checkbox"
                  checked={state.cellular.useCustomFormula}
                  onChange={(e) =>
                    onChange({ ...state, cellular: { ...state.cellular, useCustomFormula: e.target.checked } })
                  }
                />
                Использовать безопасное выражение вместо B/S:
              </label>
              <input
                className="wl-input wl-mono"
                value={state.cellular.customFilterFormula}
                onChange={(e) =>
                  onChange({ ...state, cellular: { ...state.cellular, customFilterFormula: e.target.value } })
                }
              />
              <div style={{ fontSize: 11.5, marginTop: 4, color: formulaValidation.valid ? 'var(--success)' : 'var(--danger)' }}>
                {formulaValidation.valid ? 'Синтаксис формулы корректен (переменные: self, n).' : formulaValidation.error}
              </div>
            </div>
            <LineChartSvg
              title="Плотность активных клеток во времени"
              data={state.cellular.densityHistory}
              xKey="step"
              series={[{ key: 'alive', label: 'Живые клетки', color: '#dd5d20' }]}
              height={160}
            />
          </div>
        </div>
      )}

      {state.activeModel === 'markov_chain' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>
              Матрица переходов (P_ij, сумма строки строго = 1)
            </div>
            <table className="wl-table">
              <thead>
                <tr>
                  <th>Из \ В</th>
                  {state.markov.states.map((s) => (
                    <th key={s}>{s.slice(0, 10)}</th>
                  ))}
                  <th>∑</th>
                </tr>
              </thead>
              <tbody>
                {state.markov.matrix.map((row, rIdx) => {
                  const rowSum = row.reduce((a, b) => a + b, 0);
                  return (
                    <tr key={rIdx}>
                      <td><strong>{state.markov.states[rIdx]}</strong></td>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx}>
                          <input
                            type="number"
                            step={0.05}
                            min={0}
                            max={1}
                            className="wl-input wl-mono"
                            style={{ width: 64 }}
                            value={cell}
                            onChange={(e) => {
                              const nextM = state.markov.matrix.map((rr, ri) =>
                                ri === rIdx
                                  ? normalizeMarkovRow(
                                      rr.map((v, ci) => (ci === cIdx ? Number(e.target.value) : v))
                                    )
                                  : rr
                              );
                              onChange({
                                ...state,
                                markov: {
                                  ...state.markov,
                                  matrix: nextM,
                                  stationaryApprox: computeStationaryDistribution(nextM),
                                },
                              });
                            }}
                          />
                        </td>
                      ))}
                      <td className="wl-mono">{rowSum.toFixed(3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>
              Текущее распределение (шаг {state.markov.stepCount})
            </div>
            <table className="wl-table">
              <thead>
                <tr><th>Состояние</th><th>Вероятность P_t</th><th>Предел (n→∞)</th></tr>
              </thead>
              <tbody>
                {state.markov.states.map((st, idx) => (
                  <tr key={st}>
                    <td>{st}</td>
                    <td className="wl-mono">{(state.markov.distribution[idx] * 100).toFixed(2)}%</td>
                    <td className="wl-mono">{state.markov.stationaryApprox ? (state.markov.stationaryApprox[idx] * 100).toFixed(2) + '%' : 'Не сошлось'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 8, fontSize: 12 }}>
              <strong>Сумма вероятностей:</strong>{' '}
              <span className="wl-mono">{state.markov.distribution.reduce((a, b) => a + b, 0).toFixed(6)}</span>
            </div>
          </div>
        </div>
      )}

      {state.activeModel === 'bayes_update' && (
        <div className="wl-card">
          <div className="wl-card-header">
            <span className="wl-card-title">Байесовское обновление дискретных гипотез: P(H|E) = P(E|H)·P(H) / ∑ P(E|Hᵢ)·P(Hᵢ)</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className="wl-btn wl-btn-primary"
                onClick={() => onChange({ ...state, bayes: updateBayesWithEvidence(state.bayes, '+') })}
              >
                + Положительное свидетельство (E+)
              </button>
              <button
                className="wl-btn"
                onClick={() => onChange({ ...state, bayes: updateBayesWithEvidence(state.bayes, '-') })}
              >
                + Отрицательное свидетельство (E-)
              </button>
            </div>
          </div>
          <table className="wl-table">
            <thead>
              <tr><th>Гипотеза</th><th>Текущая вероятность P(H)</th><th>P(E+ | H)</th><th>P(E- | H)</th></tr>
            </thead>
            <tbody>
              {state.bayes.hypotheses.map((h) => (
                <tr key={h.id}>
                  <td>{h.label}</td>
                  <td className="wl-mono"><strong>{(h.prior * 100).toFixed(3)}%</strong></td>
                  <td className="wl-mono">{h.likelihoodPos}</td>
                  <td className="wl-mono">{h.likelihoodNeg}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: 8, fontSize: 12 }}>
            <strong>Нормировка ∑ P(Hᵢ):</strong>{' '}
            <span className="wl-mono">
              {state.bayes.hypotheses.reduce((a, h) => a + h.prior, 0).toFixed(8)}
            </span>{' '}
            | Шагов обновления: {state.bayes.evidenceHistory.length - 1}
          </div>
        </div>
      )}

      {state.activeModel === 'monte_carlo' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
          <HistogramSvg
            title={`Гистограмма выборочных средних (${state.monteCarlo.repeats} прогонов, seed=${seed})`}
            bins={state.monteCarlo.histogram}
          />
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>Настройка и доверительный интервал (95%)</div>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Число повторов: <strong>{state.monteCarlo.repeats}</strong>
              <input
                type="range"
                min={20}
                max={600}
                step={20}
                value={state.monteCarlo.repeats}
                onChange={(e) =>
                  onChange({
                    ...state,
                    monteCarlo: runMonteCarloPatterns(
                      seed,
                      Number(e.target.value),
                      state.monteCarlo.sampleSize,
                      state.monteCarlo.trueMean,
                      state.monteCarlo.trueStd, state.monteCarlo.observed
                    ),
                  })
                }
                style={{ width: '100%' }}
              />
            </label>
            {state.monteCarlo.summary && (
              <div className="wl-notice">
                <div>Среднее: <strong className="wl-mono">{state.monteCarlo.summary.mean.toFixed(3)}</strong></div>
                <div>Стандартное откл.: <strong className="wl-mono">{state.monteCarlo.summary.stdDev.toFixed(3)}</strong></div>
                <div>
                  95% ДИ: <strong className="wl-mono">[{state.monteCarlo.summary.ci95Low.toFixed(3)}, {state.monteCarlo.summary.ci95High.toFixed(3)}]</strong>
                </div>
                <div style={{ marginTop: 4 }}>{state.monteCarlo.summary.note}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {state.activeModel === 'logistic_map' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title">Логистическое отображение: x_(n+1) = r · x_n · (1 - x_n)</span>
              <span className="wl-mono">r = {state.logistic.r.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={2.4}
              max={4.0}
              step={0.02}
              value={state.logistic.r}
              onChange={(e) =>
                onChange({
                  ...state,
                  logistic: computeLogistic(Number(e.target.value), state.logistic.x0, state.logistic.steps),
                })
              }
              style={{ width: '100%', marginBottom: 8 }}
            />
            <LineChartSvg
              title="Траектория x_n"
              data={state.logistic.series}
              xKey="step"
              series={[{ key: 'x', label: 'x_n', color: '#2563eb' }]}
              height={170}
            />
          </div>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 6 }}>Диаграмма бифуркации (r ∈ [2.5, 4.0])</div>
            <svg viewBox="0 0 420 220" style={{ width: '100%', background: 'var(--bg-subtle)', borderRadius: 6 }}>
              {state.logistic.bifurcation.map((col) => {
                const px = 20 + ((col.r - 2.5) / 1.5) * 380;
                return col.xs.map((x, idx) => (
                  <circle
                    key={`${col.r}-${idx}`}
                    cx={px}
                    cy={200 - x * 180}
                    r={1.3}
                    fill={Math.abs(col.r - state.logistic.r) < 0.04 ? '#dd5d20' : '#2563eb'}
                    opacity={0.75}
                  />
                ));
              })}
            </svg>
          </div>
        </div>
      )}

      {state.activeModel === 'sir_epidemic' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
          <LineChartSvg
            title={`Эпидемиологическая SIR-модель (N = ${state.sir.totalN}, S+I+R = ${(state.sir.S + state.sir.I + state.sir.R).toFixed(1)})`}
            data={state.sir.series}
            xKey="t"
            series={[
              { key: 'S', label: 'Восприимчивые S', color: '#2563eb' },
              { key: 'I', label: 'Инфицированные I', color: '#dc2626' },
              { key: 'R', label: 'Выздоровевшие R', color: '#0d9488' },
            ]}
          />
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>Параметры SIR (метод РК4)</div>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Скорость заражения β: <strong>{state.sir.beta}</strong>
              <input
                type="range"
                min={0.05}
                max={0.9}
                step={0.05}
                value={state.sir.beta}
                onChange={(e) => onChange({ ...state, sir: { ...state.sir, beta: Number(e.target.value) } })}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 8 }}>
              Скорость выздоровления γ: <strong>{state.sir.gamma}</strong>
              <input
                type="range"
                min={0.05}
                max={0.5}
                step={0.02}
                value={state.sir.gamma}
                onChange={(e) => onChange({ ...state, sir: { ...state.sir, gamma: Number(e.target.value) } })}
                style={{ width: '100%' }}
              />
            </label>
            <div className="wl-mono">
              S={state.sir.S.toFixed(1)} | I={state.sir.I.toFixed(1)} | R={state.sir.R.toFixed(1)}
            </div>
          </div>
        </div>
      )}

      {state.activeModel === 'lotka_volterra' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <LineChartSvg
            title="Динамика популяций (Лотка–Вольтерра, РК4)"
            data={state.lotkaVolterra.series}
            xKey="t"
            series={[
              { key: 'prey', label: 'Жертвы x(t)', color: '#0d9488' },
              { key: 'predator', label: 'Хищники y(t)', color: '#dc2626' },
            ]}
          />
          <LineChartSvg
            title="Фазовый портрет (Жертвы x → Хищники y)"
            data={state.lotkaVolterra.series}
            xKey="prey"
            series={[{ key: 'predator', label: 'y(x)', color: '#dd5d20' }]}
          />
        </div>
      )}

      {state.activeModel === 'agent_cooperation' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
          <LineChartSvg
            title="Эволюция сотрудничества у 30 агентов"
            data={state.cooperation.history}
            xKey="step"
            series={[
              { key: 'coopCount', label: 'Всегда сотрудничать', color: '#0d9488' },
              { key: 'tftCount', label: 'Око за око', color: '#2563eb' },
              { key: 'defectCount', label: 'Отступники', color: '#dc2626' },
            ]}
          />
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 6 }}>Текущая структура популяций агентов</div>
            <div>Шаг: <strong>{state.cooperation.stepCount}</strong></div>
            <div>Доля кооперативных действий: <strong className="wl-mono">{(state.cooperation.cooperationRate * 100).toFixed(1)}%</strong></div>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Этот параметр можно перенести в «Живой город» через кнопку «Использовать в другой лаборатории» (Сценарий Г).
            </p>
          </div>
        </div>
      )}

      {state.activeModel === 'threshold_network' && (
        <div className="wl-card">
          <div className="wl-card-header">
            <span className="wl-card-title">Пороговое распространение на сети (модель Грановеттера, 12 узлов)</span>
            <span className="wl-mono">Активно: {state.thresholdNet.activeCount} / {state.thresholdNet.nodes.length}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {state.thresholdNet.nodes.map((node) => (
              <div
                key={node.id}
                className="wl-card"
                style={{
                  width: 120,
                  background: node.active ? 'var(--accent-orange-soft)' : 'var(--bg-subtle)',
                  borderColor: node.active ? 'var(--accent-orange)' : 'var(--border-color)',
                }}
              >
                <div style={{ fontWeight: 600 }}>{node.label}</div>
                <div style={{ fontSize: 11 }}>Порог: {(node.threshold * 100).toFixed(0)}%</div>
                <div style={{ fontSize: 11, fontWeight: 600 }}>{node.active ? 'АКТИВЕН' : 'Пассивен'}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
