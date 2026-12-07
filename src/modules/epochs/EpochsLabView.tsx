import React, { useState } from 'react';
import {
  EPOCH_PRESETS,
  EPOCH_TRACK_LABELS,
  filterEpochCards,
  importEpochCardsFromCsv,
  importEpochCardsFromJson,
  type EpochCard,
  type EpochsLabState,
  type EpochTrack,
} from './epochsModel';
import { VERIFICATION_LABELS } from '../../core-model/epistemic';
import { EpistemicBadge } from '../../ui/EpistemicBadge';
import { Clock, Globe2, Plus, Upload } from 'lucide-react';

interface EpochsLabViewProps {
  state: EpochsLabState;
  onChange: (next: EpochsLabState) => void;
  onOpenTransfer: () => void;
}

const AVAILABLE_YEARS = [1900, 1950, 1980, 2000, 2001];

export const EpochsLabView: React.FC<EpochsLabViewProps> = ({
  state,
  onChange,
  onOpenTransfer,
}) => {
  const [subTab, setSubTab] = useState<'timeline' | 'showcase' | 'map' | 'hypotheses' | 'archive' | 'import'>('timeline');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [newImpTitle, setNewImpTitle] = useState('');
  const [newImpNote, setNewImpNote] = useState('');

  const filtered = filterEpochCards(state.cards, {
    mode: state.mode,
    yearA: state.selectedYear,
    yearB: state.compareYearB,
    track: state.trackFilter,
    placeQuery: state.placeFilter,
  });

  const selectedCard =
    state.cards.find((c) => c.id === state.selectedCardId) ?? filtered[0] ?? state.cards[0];

  const handleImport = (fmt: 'json' | 'csv') => {
    try {
      setImportError(null);
      const added =
        fmt === 'json'
          ? importEpochCardsFromJson(importText)
          : importEpochCardsFromCsv(importText);
      onChange({
        ...state,
        cards: [...state.cards, ...added],
        selectedCardId: added[0]?.id ?? state.selectedCardId,
        selectedYear: added[0]?.year ?? state.selectedYear, trackFilter:'all', placeFilter:'',
      });
      setImportText('');
      setSubTab('timeline');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    }
  };

  const updateCardSource = (cardId: string, patch: Partial<EpochCard>) => {
    onChange({
      ...state,
      cards: state.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="wl-card">
        <div className="wl-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Clock size={18} color="var(--accent-orange)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Лаборатория №5 «Машина эпох»</h2>
            <EpistemicBadge status="HISTORICAL_FACT" />
          </div>
          <button className="wl-btn wl-btn-info" onClick={onOpenTransfer}>
            Использовать в другой лаборатории
          </button>
        </div>

        <div className="wl-notice" style={{ marginBottom: 8 }}>
          <strong>Разделение факта и гипотезы:</strong> Стартовые карточки 1900, 1950, 1980, 2000 и 2001 гг. снабжены проверенными источниками. Причинно-следственные связи выделены в отдельный слой гипотез. Координаты не выдумываются.
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {EPOCH_PRESETS.map((p) => (
            <button
              key={p.id}
              className="wl-btn"
              onClick={() =>
                onChange({
                  ...state,
                  mode: p.mode,
                  selectedYear: p.yearA,
                  compareYearB: p.yearB,
                  trackFilter: p.tracks.length === 1 ? p.tracks[0] : 'all',
                })
              }
              title={p.description}
            >
              {p.title}
            </button>
          ))}
        </div>

        {/* Панель шкалы и фильтров */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="wl-select"
            style={{ width: 190 }}
            value={state.mode}
            onChange={(e) => onChange({ ...state, mode: e.target.value as EpochsLabState['mode'] })}
          >
            <option value="year">Режим: Год</option>
            <option value="decade">Режим: Десятилетие</option>
            <option value="compare">Режим: Сравнение 2 периодов</option>
          </select>

          <div style={{ display: 'flex', gap: 4 }}>
            {AVAILABLE_YEARS.map((y) => (
              <button
                key={y}
                className={`wl-btn ${state.selectedYear === y ? 'wl-btn-primary' : ''}`}
                onClick={() => onChange({ ...state, selectedYear: y })}
              >
                {y}
              </button>
            ))}
          </div>

          {state.mode === 'compare' && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              Сравнить с:
              <select
                className="wl-select"
                style={{ width: 95 }}
                value={state.compareYearB}
                onChange={(e) => onChange({ ...state, compareYearB: Number(e.target.value) })}
              >
                {AVAILABLE_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </label>
          )}

          <select
            className="wl-select"
            style={{ width: 175 }}
            value={state.trackFilter}
            onChange={(e) => onChange({ ...state, trackFilter: e.target.value as EpochTrack | 'all' })}
          >
            <option value="all">Все 9 дорожек</option>
            {(Object.keys(EPOCH_TRACK_LABELS) as EpochTrack[]).map((tr) => (
              <option key={tr} value={tr}>{EPOCH_TRACK_LABELS[tr].label}</option>
            ))}
          </select>

          <input
            className="wl-input"
            style={{ width: 190 }}
            placeholder="Фильтр по месту или слову..."
            value={state.placeFilter}
            onChange={(e) => onChange({ ...state, placeFilter: e.target.value })}
          />
        </div>
      </div>

      <div className="wl-tabs">
        <button className={`wl-btn ${subTab === 'timeline' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('timeline')}>Шкала и карточки ({filtered.length})</button>
        <button className={`wl-btn ${subTab === 'showcase' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('showcase')}>Погружение в год</button>
        <button className={`wl-btn ${subTab === 'map' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('map')}>Карта географии</button>
        <button className={`wl-btn ${subTab === 'hypotheses' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('hypotheses')}>Гипотезы причинности</button>
        <button className={`wl-btn ${subTab === 'archive' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('archive')}>Личный архив</button>
        <button className={`wl-btn ${subTab === 'import' ? 'wl-btn-primary' : ''}`} onClick={() => setSubTab('import')}>Импорт CSV / JSON</button>
      </div>

      {subTab === 'timeline' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) 330px', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.length === 0 ? (
              <div className="wl-card">Нет карточек, соответствующих выбранному фильтру.</div>
            ) : (
              filtered.map((card) => {
                const trackMeta = EPOCH_TRACK_LABELS[card.track];
                return (
                  <div
                    key={card.id}
                    className="wl-card"
                    onClick={() => onChange({ ...state, selectedCardId: card.id })}
                    style={{
                      cursor: 'pointer',
                      borderColor: selectedCard?.id === card.id ? 'var(--accent-orange)' : 'var(--border-color)',
                    }}
                  >
                    <div className="wl-card-header">
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="wl-badge" style={{ background: `${trackMeta.color}20`, color: trackMeta.color }}>
                          {trackMeta.label}
                        </span>
                        <span className="wl-mono" style={{ fontSize: 12 }}>{card.dateLabel}</span>
                        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>· {card.placeName}</span>
                      </div>
                      <EpistemicBadge status={card.epistemicStatus} compact />
                    </div>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{card.title}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{card.description}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      Источник: {card.sourceTitle} ({VERIFICATION_LABELS[card.verificationStatus]})
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {selectedCard && (
            <div className="wl-card" style={{ height: 'fit-content' }}>
              <div className="wl-card-title" style={{ marginBottom: 6 }}>Редактор карточки и источника</div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{selectedCard.title}</div>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Статус проверки:
                <select
                  className="wl-select"
                  value={selectedCard.verificationStatus}
                  onChange={(e) =>
                    updateCardSource(selectedCard.id, {
                      verificationStatus: e.target.value as EpochCard['verificationStatus'],
                      epistemicStatus: e.target.value === 'confirmed_by_source' ? 'HISTORICAL_FACT' : 'USER_HYPOTHESIS',
                    })
                  }
                >
                  <option value="confirmed_by_source">Подтверждено источником</option>
                  <option value="model_assumption">Модельное предположение</option>
                  <option value="unverified">Проверка не выполнена</option>
                </select>
              </label>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Источник / архив:
                <textarea
                  className="wl-textarea"
                  value={selectedCard.sourceTitle}
                  onChange={(e) => updateCardSource(selectedCard.id, { sourceTitle: e.target.value, verificationStatus: 'unverified', epistemicStatus: 'USER_HYPOTHESIS' })}
                />
              </label>
              <label style={{ display: 'block' }}>
                Заметка о надёжности:
                <input
                  className="wl-input"
                  value={selectedCard.confidenceNote}
                  onChange={(e) => updateCardSource(selectedCard.id, { confidenceNote: e.target.value })}
                />
              </label>
            </div>
          )}
        </div>
      )}

      {subTab === 'showcase' && (
        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 8 }}>
            Витрина «Погружение в {state.selectedYear} год» — подтверждённые технологии и артефакты
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
            {state.cards
              .filter((c) => c.year === state.selectedYear)
              .map((c) => (
                <div key={c.id} className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--accent-orange)', fontWeight: 700 }}>
                    {EPOCH_TRACK_LABELS[c.track].label} · {c.dateLabel}
                  </div>
                  <div style={{ fontWeight: 600, margin: '4px 0' }}>{c.title}</div>
                  {c.showcaseArtifact && (
                    <div className="wl-badge" style={{ background: 'var(--info-blue-soft)', color: 'var(--info-blue)', marginBottom: 6 }}>
                      Объект: {c.showcaseArtifact}
                    </div>
                  )}
                  <div style={{ fontSize: 12 }}>{c.description}</div>
                </div>
              ))}
          </div>
        </div>
      )}

      {subTab === 'map' && (
        <div className="wl-card">
          <div className="wl-card-header">
            <span className="wl-card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Globe2 size={15} /> Карта пространственных связей (равнопромежуточная проекция)
            </span>
          </div>
          <svg viewBox="0 0 720 320" style={{ width: '100%', background: 'var(--bg-subtle)', borderRadius: 8 }}>
            <rect x={0} y={0} width={720} height={320} fill="none" stroke="var(--border-color)" />
            {/* Сетка параллелей и меридианов */}
            {[-60, -30, 0, 30, 60].map((lat) => {
              const y = ((90 - lat) / 180) * 320;
              return <line key={lat} x1={0} y1={y} x2={720} y2={y} stroke="var(--border-color)" strokeDasharray="3 3" />;
            })}
            {[-120, -60, 0, 60, 120].map((lon) => {
              const x = ((lon + 180) / 360) * 720;
              return <line key={lon} x1={x} y1={0} x2={x} y2={320} stroke="var(--border-color)" strokeDasharray="3 3" />;
            })}

            {filtered
              .filter((c) => c.lat !== null && c.lon !== null)
              .map((c) => {
                const x = (((c.lon ?? 0) + 180) / 360) * 720;
                const y = ((90 - (c.lat ?? 0)) / 180) * 320;
                return (
                  <g key={c.id} transform={`translate(${x}, ${y})`}>
                    <circle r={5.5} fill="var(--accent-orange)" stroke="#ffffff" strokeWidth={1.5} />
                    <text x={8} y={4} fontSize={10} fill="var(--text-primary)">
                      {c.placeName.split(',')[0]} ({c.year})
                    </text>
                  </g>
                );
              })}
          </svg>
          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
            <strong>События без точечных координат (нанесение не выдумывается):</strong>{' '}
            {filtered
              .filter((c) => c.lat === null || c.lon === null)
              .map((c) => `${c.title} (${c.placeName})`)
              .join(' | ') || 'все показанные карточки имеют привязку.'}
          </div>
        </div>
      )}

      {subTab === 'hypotheses' && (
        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 8 }}>
            Граф гипотез причинности (явно отделён от фактов)
          </div>
          {state.causalHypotheses.map((h) => {
            const fromCard = state.cards.find((c) => c.id === h.fromCardId);
            const toCard = state.cards.find((c) => c.id === h.toCardId);
            return (
              <div key={h.id} className="wl-card" style={{ marginBottom: 8, background: 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong>{fromCard?.year}: {fromCard?.title} → {toCard?.year}: {toCard?.title}</strong>
                  <EpistemicBadge status="USER_HYPOTHESIS" compact />
                </div>
                <div>{h.hypothesisText}</div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'archive' && (
        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 8 }}>Личный архив впечатлений исследователя</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 6, marginBottom: 10 }}>
            <input
              className="wl-input"
              placeholder="Заголовок заметки..."
              value={newImpTitle}
              onChange={(e) => setNewImpTitle(e.target.value)}
            />
            <input
              className="wl-input"
              placeholder="Личное наблюдение об эпохе..."
              value={newImpNote}
              onChange={(e) => setNewImpNote(e.target.value)}
            />
            <button
              className="wl-btn wl-btn-primary"
              onClick={() => {
                if (!newImpTitle.trim()) return;
                onChange({
                  ...state,
                  personalArchive: [
                    {
                      id: `imp-${Date.now()}`,
                      year: state.selectedYear,
                      title: newImpTitle.trim(),
                      note: newImpNote.trim(),
                      createdAt: new Date().toISOString(),
                    },
                    ...state.personalArchive,
                  ],
                });
                setNewImpTitle('');
                setNewImpNote('');
              }}
            >
              <Plus size={14} /> Добавить
            </button>
          </div>
          {state.personalArchive.map((imp) => (
            <div key={imp.id} className="wl-card" style={{ marginBottom: 6, background: 'var(--bg-subtle)' }}>
              <strong>[{imp.year} г.] {imp.title}</strong>
              <div style={{ fontSize: 12.5 }}>{imp.note}</div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'import' && (
        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 6 }}>
            <Upload size={14} /> Безопасный импорт открытого набора событий (CSV или JSON)
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Формат CSV: <code>year,title,track,placeName,description,sourceTitle</code>. Карточки без источника получают статус «Проверка не выполнена».
          </p>
          <textarea
            className="wl-textarea"
            style={{ minHeight: 110, marginBottom: 8 }}
            placeholder={'year,title,track,placeName,description,sourceTitle\n2000,Запуск станции...,science,Москва,Описание...,Архив 2000'}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
          {importError && <div className="wl-notice wl-notice-danger" style={{ marginBottom: 8 }}>{importError}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="wl-btn wl-btn-primary" onClick={() => handleImport('csv')}>Импортировать CSV</button>
            <button className="wl-btn" onClick={() => handleImport('json')}>Импортировать JSON</button>
          </div>
        </div>
      )}
    </div>
  );
};
