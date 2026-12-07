import { useDialogFocus } from './useDialogFocus';
import React, { useState } from 'react';
import type { EpistemicStatus } from '../core-model/epistemic';
import type { JournalEntry, LabId, World } from '../core-model/types';
import { EpistemicBadge } from './EpistemicBadge';
import { searchInWorld } from '../persistence/sqliteStorage';
import { History, Plus, RotateCcw, Search, X } from 'lucide-react';

interface JournalDrawerProps {
  world: World;
  onUpdateWorld: (next: World) => void;
  onClose: () => void;
}

export const JournalDrawer: React.FC<JournalDrawerProps> = ({
  world,
  onUpdateWorld,
  onClose,
}) => {
  const dialog = useDialogFocus(onClose);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(world.journal[0]?.id ?? '');
  const [sourceId, setSourceId] = useState('');
  const [detail, setDetail] = useState('');
  const editVersion = React.useRef<number | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newFormula, setNewFormula] = useState('');
  const [newTags, setNewTags] = useState('наблюдение, гипотеза');
  const [classification, setClassification] = useState<JournalEntry['classification']>('расчёт');
  const [epistemic, setEpistemic] = useState<EpistemicStatus>('MATH_PHYSICAL_MODEL');
  const [linkedLab, setLinkedLab] = useState<LabId>(world.activeLab);

  const searchResults = query.trim() ? searchInWorld(world, query) : [];
  const selectedEntry = world.journal.find((j) => j.id === selectedId) ?? world.journal[0];

  const handleAddEntry = () => {
    if (!newTitle.trim()) return;
    const now = new Date().toISOString();
    const activeBranch = world.branches.find((b) => b.id === world.activeBranchId);
    const latestSnap = activeBranch?.snapshots[activeBranch.snapshots.length - 1];
    const entry: JournalEntry = {
      id: `j-${Date.now()}`,
      title: newTitle.trim(),
      bodyMarkdown: newBody.trim() || 'Гипотеза → Настройка эксперимента → Наблюдение → Вывод → Ограничения.',
      formula: newFormula.trim() || undefined,
      tags: newTags.split(',').map((t) => t.trim()).filter(Boolean),
      classification,
      epistemicStatus: epistemic,
      linkedLabId: linkedLab,
      linkedSnapshotId: latestSnap?.id,
      linkedEvidenceIds: sourceId ? [sourceId] : [],
      backlinks: [],
      version: 1,
      history: [{ version: 1, updatedAt: now, bodyMarkdown: newBody.trim() || 'Гипотеза → Настройка эксперимента → Наблюдение → Вывод → Ограничения.' }],
      createdAt: now,
      updatedAt: now,
    };
    const nextWorld: World = {
      ...world,
      updatedAt: now,
      journal: [entry, ...world.journal],
    };
    onUpdateWorld(nextWorld);
    setSelectedId(entry.id);
    setNewTitle('');
    setNewBody('');
    setNewFormula('');
  };

  const handleUpdateBody = (entry: JournalEntry, bodyText: string, version = entry.version + 1) => {
    const now = new Date().toISOString();
    const nextEntry: JournalEntry = {
      ...entry,
      bodyMarkdown: bodyText,
      version,
      updatedAt: now,
      history: [
        ...entry.history.filter(h => h.version !== version),
        { version, updatedAt: now, bodyMarkdown: bodyText },
      ],
    };
    onUpdateWorld({
      ...world,
      updatedAt: now,
      journal: world.journal.map((j) => (j.id === entry.id ? nextEntry : j)),
    });
  };

  const handleRestoreVersion = (entry: JournalEntry, versionNum: number) => {
    const hist = entry.history.find((h) => h.version === versionNum);
    if (!hist) return;
    handleUpdateBody(entry, hist.bodyMarkdown);
  };

  return (
    <div ref={dialog} className="wl-modal-backdrop" role="dialog" aria-modal="true" aria-label="Исследовательский журнал">
      <div className="wl-modal" style={{ width: 'min(980px, 100%)' }}>
        <div className="wl-card-header">
          <h3 style={{ margin: 0 }}>Исследовательский журнал: гипотеза → эксперимент → наблюдение → вывод → ограничения</h3>
          <button className="wl-btn" onClick={onClose} aria-label="Закрыть журнал">
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              className="wl-input"
              placeholder="Полнотекстовый поиск по журналу, источникам и гипотезам..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <span className="wl-btn" style={{ cursor: 'default' }}>
            <Search size={14} /> Найдено: {query.trim() ? searchResults.length : world.journal.length}
          </span>
        </div>

        {detail && <p role="status">{detail}</p>}
        {query.trim() && (
          <div className="wl-card" style={{ marginBottom: 12, background: 'var(--bg-subtle)' }}>
            <strong>Результаты сквозного поиска по миру:</strong>
            {searchResults.length === 0 ? (
              <div style={{ color: 'var(--text-muted)' }}>Совпадений не найдено.</div>
            ) : (
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {searchResults.map((r) => (
                  <li key={r.id}>
                    <button className="wl-btn" onClick={() => {
                      if (r.kind === 'journal') { setSelectedId(r.id); setQuery(''); setDetail(''); return; }
                      const item = world.evidences.find(e => e.id === r.id);
                      const hyp = world.hypotheses.find(h => h.id === r.id);
                      setDetail(item ? [item.title, item.attribution, item.date, item.url, item.reliabilityNote].filter(Boolean).join(' · ') :
                        [hyp?.statement, hyp?.status, hyp?.labId].filter(Boolean).join(' · '));
                    }}>{r.title}</button> {r.snippet}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Новая запись</div>
              <label>Источник записи<select className="wl-select" value={sourceId} onChange={e => setSourceId(e.target.value)}>
                <option value="">Без привязки</option>{world.evidences.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}</select></label>
              <input
                className="wl-input"
                placeholder="Заголовок наблюдения / гипотезы"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                style={{ marginBottom: 6 }}
              />
              <select
                className="wl-select"
                value={classification}
                onChange={(e) => setClassification(e.target.value as JournalEntry['classification'])}
                style={{ marginBottom: 6 }}
              >
                <option value="факт">Классификация: Факт</option>
                <option value="предположение">Классификация: Предположение</option>
                <option value="расчёт">Классификация: Расчёт</option>
                <option value="мнение ИИ">Классификация: Мнение ИИ</option>
              </select>
              <select
                className="wl-select"
                value={epistemic}
                onChange={(e) => setEpistemic(e.target.value as EpistemicStatus)}
                style={{ marginBottom: 6 }}
              >
                <option value="HISTORICAL_FACT">Исторический факт</option>
                <option value="MATH_PHYSICAL_MODEL">Мат./физ. модель</option>
                <option value="SOCIO_ECONOMIC_SIMULATION">Соц.-экон. симуляция</option>
                <option value="AI_OUTPUT">Вывод ИИ</option>
                <option value="USER_HYPOTHESIS">Пользовательская гипотеза</option>
              </select>
              <select
                className="wl-select"
                value={linkedLab}
                onChange={(e) => setLinkedLab(e.target.value as LabId)}
                style={{ marginBottom: 6 }}
              >
                <option value="city">Лаборатория: Живой город</option>
                <option value="patterns">Лаборатория: Закономерности</option>
                <option value="ideas">Лаборатория: Атлас мысли</option>
                <option value="ai-school">Лаборатория: Школа ИИ</option>
                <option value="epochs">Лаборатория: Машина эпох</option>
                <option value="physics">Лаборатория: Физический театр</option>
              </select>
              <input
                className="wl-input"
                placeholder="Формула (напр. I = U / R)"
                value={newFormula}
                onChange={(e) => setNewFormula(e.target.value)}
                style={{ marginBottom: 6 }}
              />
              <input
                className="wl-input"
                placeholder="Теги через запятую"
                value={newTags}
                onChange={(e) => setNewTags(e.target.value)}
                style={{ marginBottom: 6 }}
              />
              <textarea
                className="wl-textarea"
                placeholder="Гипотеза, ход эксперимента, наблюдение и ограничения..."
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                style={{ marginBottom: 6 }}
              />
              <button className="wl-btn wl-btn-primary" style={{ width: '100%' }} onClick={handleAddEntry}>
                <Plus size={14} /> Зафиксировать в журнале
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {world.journal.map((j) => (
                <button
                  key={j.id}
                  className={`wl-nav-item ${selectedEntry?.id === j.id ? 'active' : ''}`}
                  onClick={() => setSelectedId(j.id)}
                >
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <div style={{ fontWeight: 600 }}>{j.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      v{j.version} · {j.classification} · {j.tags.join(', ')}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            {selectedEntry ? (
              <div className="wl-card">
                <div className="wl-card-header">
                  <div>
                    <h4 style={{ margin: '0 0 4px' }}>{selectedEntry.title}</h4>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <EpistemicBadge status={selectedEntry.epistemicStatus} />
                      <span className="wl-badge" style={{ background: 'var(--bg-subtle)' }}>
                        Тип: {selectedEntry.classification}
                      </span>
                      {selectedEntry.linkedLabId && (
                        <span className="wl-badge" style={{ background: 'var(--bg-subtle)' }}>
                          Лаб.: {selectedEntry.linkedLabId}
                        </span>
                      )}
                      {selectedEntry.linkedSnapshotId && (
                        <span className="wl-badge" style={{ background: 'var(--bg-subtle)' }}>
                          Снимок: {selectedEntry.linkedSnapshotId.slice(0, 14)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {selectedEntry.formula && (
                  <div className="wl-notice" style={{ marginBottom: 8 }}>
                    <strong>Формула / выражение:</strong>{' '}
                    <code className="wl-mono">{selectedEntry.formula}</code>
                  </div>
                )}

                <textarea
                  className="wl-textarea"
                  style={{ minHeight: 160, marginBottom: 8 }}
                  value={selectedEntry.bodyMarkdown}
                  onFocus={() => { editVersion.current = selectedEntry.version + 1; }}
                  onBlur={() => { editVersion.current = null; }}
                  onChange={(e) => handleUpdateBody(selectedEntry, e.target.value, editVersion.current ?? selectedEntry.version + 1)}
                />

                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  <strong>Теги:</strong> {selectedEntry.tags.join(', ') || 'нет'} |{' '}
                  <strong>Обратные ссылки:</strong> {selectedEntry.backlinks.join(', ') || 'нет'}
                </div>

                <div className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
                  <div style={{ fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <History size={14} /> История версий записи (откат без потери данных)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {selectedEntry.history.map((h) => (
                      <button
                        key={h.version}
                        className="wl-btn"
                        onClick={() => handleRestoreVersion(selectedEntry, h.version)}
                        title={h.bodyMarkdown}
                      >
                        <RotateCcw size={12} /> v{h.version} ({new Date(h.updatedAt).toLocaleTimeString()})
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p>Выберите запись слева или создайте новую.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
