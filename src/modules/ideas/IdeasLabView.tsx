import React, { useState } from 'react';
import {
  analyzeArgumentGraph,
  exportAtlasToMarkdown,
  exportAtlasToSvg,
  IDEA_NODE_LABELS,
  IDEA_TEMPLATES,
  type DialecticStage,
  type IdeaEdge,
  type IdeaNode,
  type IdeaNodeType,
  type IdeasAtlasState,
} from './ideasModel';
import { EpistemicBadge } from '../../ui/EpistemicBadge';
import { Download, GitBranch, Network, Plus, RotateCcw, Save } from 'lucide-react';

interface IdeasLabViewProps {
  state: IdeasAtlasState;
  onChange: (next: IdeasAtlasState) => void;
  onInspectPacket: (id: string) => void;
  onOpenTransfer: () => void;
}

export const IdeasLabView: React.FC<IdeasLabViewProps> = ({
  state,
  onChange,
  onOpenTransfer,
  onInspectPacket,
}) => {
  const [zoom, setZoom] = useState(1);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [linkFromId, setLinkFromId] = useState<string>(state.nodes[0]?.id ?? '');
  const [linkToId, setLinkToId] = useState<string>(state.nodes[1]?.id ?? '');
  const [relationType, setRelationType] = useState<IdeaEdge['type']>('supports');
  const [linkLabel, setLinkLabel] = useState('уточняет');
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<IdeaNodeType>('hypothesis');
  const [exportedPreview, setExportedPreview] = useState<{ kind: string; text: string } | null>(null);

  const selectedNode = state.nodes.find((n) => n.id === state.selectedNodeId) ?? state.nodes[0];
  const visibleNodes =
    state.filterType === 'all'
      ? state.nodes
      : state.nodes.filter((n) => n.type === state.filterType);

  const formalReport = analyzeArgumentGraph(state);

  const handleAddNode = () => {
    if (!newTitle.trim()) return;
    const n: IdeaNode = {
      id: `n-${Date.now()}`,
      type: newType,
      title: newTitle.trim(),
      content: 'Заполните содержание узла, источник или контраргумент.',
      author: 'Исследователь',
      date: new Date().toISOString().slice(0, 10),
      version: 1,
      status: 'active',
      subjectiveConfidence: 65,
      epistemicStatus: 'USER_HYPOTHESIS',
      group: 'Пользовательские',
      x: 120 + (state.nodes.length % 5) * 180,
      y: 120 + Math.floor(state.nodes.length / 5) * 110,
      dialecticStage: 'none',
    };
    onChange({
      ...state,
      nodes: [...state.nodes, n],
      selectedNodeId: n.id,
    });
    setNewTitle('');
  };

  const handleAddEdge = () => {
    if (!linkFromId || !linkToId || linkFromId === linkToId) return;
    const edge: IdeaEdge = {
      id: `e-${Date.now()}`,
      fromId: linkFromId,
      toId: linkToId,
      type: relationType,
      label: linkLabel.trim() || 'связь',
      weight: 0.85,
    };
    onChange({ ...state, edges: [...state.edges, edge] });
  };

  const handleSaveVersion = () => {
    const num = state.versions.length + 1;
    const snap = {
      versionId: `v${num}-${Date.now()}`,
      label: `v${num} (${state.nodes.length} узлов)`,
      createdAt: new Date().toISOString(),
      nodes: JSON.parse(JSON.stringify(state.nodes)) as IdeaNode[],
      edges: JSON.parse(JSON.stringify(state.edges)) as IdeaEdge[],
    };
    onChange({ ...state, versions: [...state.versions, snap] });
  };

  const handleRollback = (versionId: string) => {
    const v = state.versions.find((ver) => ver.versionId === versionId);
    if (!v) return;
    onChange({
      ...state,
      nodes: JSON.parse(JSON.stringify(v.nodes)) as IdeaNode[],
      edges: JSON.parse(JSON.stringify(v.edges)) as IdeaEdge[],
      selectedNodeId: v.nodes[0]?.id ?? null,
    });
  };

  const updateSelectedNode = (patch: Partial<IdeaNode>) => {
    if (!selectedNode) return;
    onChange({
      ...state,
      nodes: state.nodes.map((n) =>
        n.id === selectedNode.id ? { ...n, ...patch, version: n.version + 1 } : n
      ),
    });
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="wl-card">
        <div className="wl-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Network size={18} color="var(--accent-orange)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Лаборатория №3 «Атлас мысли» — {state.title}</h2>
            <span className="wl-badge" style={{ background: 'var(--bg-subtle)' }}>
              Узлов: {state.nodes.length} | Связей: {state.edges.length}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="wl-btn" onClick={handleSaveVersion}>
              <Save size={14} /> Сохранить версию
            </button>
            <button
              className="wl-btn"
              onClick={() => {
                const md = exportAtlasToMarkdown(state);
                setExportedPreview({ kind: 'Markdown', text: md });
                triggerDownload('atlas-mysli.md', md, 'text/markdown;charset=utf-8');
              }}
            >
              <Download size={14} /> Экспорт MD
            </button>
            <button
              className="wl-btn"
              onClick={() => {
                const svg = exportAtlasToSvg(state);
                setExportedPreview({ kind: 'SVG', text: svg });
                triggerDownload('atlas-mysli.svg', svg, 'image/svg+xml;charset=utf-8');
              }}
            >
              <Download size={14} /> Экспорт SVG
            </button>
            <button className="wl-btn wl-btn-info" onClick={onOpenTransfer}>
              Использовать в другой лаборатории
            </button>
          </div>
        </div>

        <div className="wl-notice" style={{ marginBottom: 8 }}>
          <strong>Не автоматическая «машина истины»:</strong> Степень уверенности — субъективная оценка исследователя. Открытые противоречия и ветвления допустимы.
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {IDEA_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              className="wl-btn"
              onClick={() => onChange(tpl.builder())}
              title={tpl.description}
            >
              {tpl.title}
            </button>
          ))}
        </div>

        <div className="wl-tabs">
          <button className={`wl-btn ${state.mode === 'graph' ? 'wl-btn-primary' : ''}`} onClick={() => onChange({ ...state, mode: 'graph' })}>Граф узлов</button>
          <button className={`wl-btn ${state.mode === 'outline' ? 'wl-btn-primary' : ''}`} onClick={() => onChange({ ...state, mode: 'outline' })}>Конспект ↔ Граф</button>
          <button className={`wl-btn ${state.mode === 'dialectic' ? 'wl-btn-primary' : ''}`} onClick={() => onChange({ ...state, mode: 'dialectic' })}>Диалектическая реконструкция</button>
          <button className={`wl-btn ${state.mode === 'argumentation' ? 'wl-btn-primary' : ''}`} onClick={() => onChange({ ...state, mode: 'argumentation' })}>Аргументация</button>
          <button className={`wl-btn ${state.mode === 'chronology' ? 'wl-btn-primary' : ''}`} onClick={() => onChange({ ...state, mode: 'chronology' })}>Хронология идеи</button>
        </div>
      </div>

      {/* Панель создания узлов и связей */}
      <div className="wl-card" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1fr', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <select
            className="wl-select"
            style={{ width: 150 }}
            value={newType}
            onChange={(e) => setNewType(e.target.value as IdeaNodeType)}
          >
            {(Object.keys(IDEA_NODE_LABELS) as IdeaNodeType[]).map((t) => (
              <option key={t} value={t}>{IDEA_NODE_LABELS[t].label}</option>
            ))}
          </select>
          <input
            className="wl-input"
            placeholder="Название нового узла..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button className="wl-btn wl-btn-primary" onClick={handleAddNode} title="Добавить узел">
            <Plus size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <select aria-label="Тип связи" className="wl-select" value={relationType} onChange={e => setRelationType(e.target.value as IdeaEdge['type'])}>
            <option value="supports">Поддерживает</option><option value="contradicts">Противоречит</option><option value="refines">Уточняет</option><option value="verified_by">Проверяется</option>
          </select>
          <select className="wl-select" value={linkFromId} onChange={(e) => setLinkFromId(e.target.value)}>
            {state.nodes.map((n) => (
              <option key={n.id} value={n.id}>От: {n.title.slice(0, 22)}</option>
            ))}
          </select>
          <select className="wl-select" value={linkToId} onChange={(e) => setLinkToId(e.target.value)}>
            {state.nodes.map((n) => (
              <option key={n.id} value={n.id}>К: {n.title.slice(0, 22)}</option>
            ))}
          </select>
          <input
            className="wl-input"
            style={{ width: 95 }}
            value={linkLabel}
            onChange={(e) => setLinkLabel(e.target.value)}
          />
          <button className="wl-btn" onClick={handleAddEdge}>Связать</button>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
          <select
            className="wl-select"
            style={{ width: 150 }}
            value={state.filterType}
            onChange={(e) => onChange({ ...state, filterType: e.target.value as IdeaNodeType | 'all' })}
          >
            <option value="all">Все типы (14)</option>
            {(Object.keys(IDEA_NODE_LABELS) as IdeaNodeType[]).map((t) => (
              <option key={t} value={t}>{IDEA_NODE_LABELS[t].label}</option>
            ))}
          </select>
          <button className="wl-btn" onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}>−</button>
          <span className="wl-mono">{Math.round(zoom * 100)}%</span>
          <button className="wl-btn" onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}>+</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) 310px', gap: 12 }}>
        <div>
          {state.mode === 'graph' && (
            <div className="wl-card" style={{ overflow: 'auto' }}>
              <svg
                viewBox={`0 0 ${Math.round(1140 / zoom)} ${Math.round(760 / zoom)}`}
                style={{ width: '100%', height: 470, background: 'var(--bg-subtle)', borderRadius: 8 }}
                onMouseMove={(e) => {
                  if (!draggingId) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = Math.max(10, ((e.clientX - rect.left) / rect.width) * (1140 / zoom) - 85);
                  const ny = Math.max(10, ((e.clientY - rect.top) / rect.height) * (760 / zoom) - 24);
                  onChange({
                    ...state,
                    nodes: state.nodes.map((n) => (n.id === draggingId ? { ...n, x: Math.round(nx), y: Math.round(ny) } : n)),
                  });
                }}
                onMouseUp={() => setDraggingId(null)}
              >
                <defs>
                  <marker id="idea-arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L7,3 z" fill="var(--text-muted)" />
                  </marker>
                </defs>
                {state.edges.map((edge) => {
                  const from = visibleNodes.find((n) => n.id === edge.fromId);
                  const to = visibleNodes.find((n) => n.id === edge.toId);
                  if (!from || !to) return null;
                  const stroke =
                    edge.type === 'contradicts'
                      ? '#dc2626'
                      : edge.type === 'verified_by'
                      ? '#0d9488'
                      : '#64748b';
                  return (
                    <g key={edge.id}>
                      <line
                        x1={from.x + 85}
                        y1={from.y + 24}
                        x2={to.x + 85}
                        y2={to.y + 24}
                        stroke={stroke}
                        strokeWidth={1.6}
                        markerEnd="url(#idea-arrow)"
                      />
                    </g>
                  );
                })}
                {visibleNodes.map((n) => {
                  const meta = IDEA_NODE_LABELS[n.type];
                  const isSel = selectedNode?.id === n.id;
                  return (
                    <g
                      key={n.id} role="button" tabIndex={0} aria-label={n.title}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChange({ ...state, selectedNodeId: n.id }); }
                        const offsets: Record<string, [number, number]> = {ArrowUp:[0,-10],ArrowDown:[0,10],ArrowLeft:[-10,0],ArrowRight:[10,0]};
                        const delta = offsets[e.key];
                        if (delta) { e.preventDefault(); onChange({ ...state, selectedNodeId:n.id, nodes:state.nodes.map(node => node.id === n.id ? {...node,x:Math.max(0,node.x+delta[0]),y:Math.max(0,node.y+delta[1])} : node) }); }
                      }}
                      transform={`translate(${n.x}, ${n.y})`}
                      style={{ cursor: 'grab' }}
                      onMouseDown={() => {
                        setDraggingId(n.id);
                        onChange({ ...state, selectedNodeId: n.id });
                      }}
                    >
                      <rect
                        width={170}
                        height={48}
                        rx={6}
                        fill="var(--bg-surface)"
                        stroke={isSel ? 'var(--accent-orange)' : meta.color}
                        strokeWidth={isSel ? 2.6 : 1.5}
                      />
                      <text x={8} y={16} fontSize={9.5} fontWeight={700} fill={meta.color}>
                        {meta.label} · {n.subjectiveConfidence}%
                      </text>
                      <text x={8} y={34} fontSize={11} fill="var(--text-primary)">
                        {n.title.slice(0, 23)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {state.mode === 'outline' && (
            <div className="wl-card">
              <div className="wl-card-title" style={{ marginBottom: 8 }}>
                Двусторонний линейный конспект (редактирование синхронно с графом)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {visibleNodes.map((n) => (
                  <div
                    key={n.id}
                    className="wl-card"
                    style={{
                      background: selectedNode?.id === n.id ? 'var(--accent-orange-soft)' : 'var(--bg-subtle)',
                      cursor: 'pointer',
                    }}
                    onClick={() => onChange({ ...state, selectedNodeId: n.id })}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong>[{IDEA_NODE_LABELS[n.type].label}] {n.title}</strong>
                      <EpistemicBadge status={n.epistemicStatus} compact />
                    </div>
                    <div style={{ fontSize: 12.5 }}>{n.content}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {state.mode === 'dialectic' && (
            <div className="wl-card">
              <div className="wl-card-title" style={{ marginBottom: 8 }}>
                Диалектическая реконструкция: Понятие → Развитие → Противоположность → Противоречие → Изменение структуры
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                {(
                  [
                    ['initial_concept', '1. Исходное понятие'],
                    ['development', '2. Развитие'],
                    ['opposite', '3. Противоположность'],
                    ['contradiction', '4. Противоречие'],
                    ['restructuring', '5. Снятие / Разрешение'],
                  ] as Array<[DialecticStage, string]>
                ).map(([stageKey, stageLabel]) => (
                  <div key={stageKey} className="wl-card" style={{ background: 'var(--bg-subtle)', padding: 8 }}>
                    <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6 }}>{stageLabel}</div>
                    {state.nodes
                      .filter((n) => n.dialecticStage === stageKey)
                      .map((n) => (
                        <div
                          key={n.id}
                          onClick={() => onChange({ ...state, selectedNodeId: n.id })}
                          style={{
                            padding: 6,
                            marginBottom: 6,
                            borderRadius: 6,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                            cursor: 'pointer',
                            fontSize: 11.5,
                          }}
                        >
                          <strong>{n.title}</strong>
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {state.mode === 'argumentation' && (
            <div className="wl-card">
              <div className="wl-card-title" style={{ marginBottom: 8 }}>
                Аргументационный анализ формальной связности
              </div>
              <div className="wl-notice" style={{ marginBottom: 10 }}>
                {formalReport.disclaimer}
              </div>
              {formalReport.unsupportedTheses.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <strong>Тезисы без входящих аргументов/измерений:</strong>
                  <ul>
                    {formalReport.unsupportedTheses.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
              {formalReport.contestedContradictions.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <strong>Открытые противоречия:</strong>
                  <ul>
                    {formalReport.contestedContradictions.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          {state.mode === 'chronology' && (
            <div className="wl-card">
              <div className="wl-card-title" style={{ marginBottom: 8 }}>Хронология развития узлов</div>
              <table className="wl-table">
                <thead>
                  <tr><th>Дата</th><th>Тип</th><th>Узел</th><th>Уверенность</th></tr>
                </thead>
                <tbody>
                  {[...state.nodes]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((n) => (
                      <tr key={n.id} onClick={() => onChange({ ...state, selectedNodeId: n.id })} style={{ cursor: 'pointer' }}>
                        <td className="wl-mono">{n.date}</td>
                        <td>{IDEA_NODE_LABELS[n.type].label}</td>
                        <td><strong>{n.title}</strong></td>
                        <td className="wl-mono">{n.subjectiveConfidence}%</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Редактор выбранного узла и версионирование */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {selectedNode && (
            <div className="wl-card">
              <div className="wl-card-header">
                <span className="wl-card-title">Карточка узла ({selectedNode.id})</span>
                <EpistemicBadge status={selectedNode.epistemicStatus} compact />
              </div>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Заголовок:
                <input
                  className="wl-input"
                  value={selectedNode.title}
                  onChange={(e) => updateSelectedNode({ title: e.target.value })}
                />
              </label>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Содержание:
                <textarea
                  className="wl-textarea"
                  value={selectedNode.content}
                  onChange={(e) => updateSelectedNode({ content: e.target.value })}
                />
              </label>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Субъективная уверенность: <strong>{selectedNode.subjectiveConfidence}%</strong>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedNode.subjectiveConfidence}
                  onChange={(e) => updateSelectedNode({ subjectiveConfidence: Number(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Стадия диалектики:
                <select
                  className="wl-select"
                  value={selectedNode.dialecticStage ?? 'none'}
                  onChange={(e) => updateSelectedNode({ dialecticStage: e.target.value as DialecticStage })}
                >
                  <option value="none">Не задана</option>
                  <option value="initial_concept">1. Исходное понятие</option>
                  <option value="development">2. Развитие</option>
                  <option value="opposite">3. Противоположность</option>
                  <option value="contradiction">4. Противоречие</option>
                  <option value="restructuring">5. Изменение структуры</option>
                </select>
              </label>
              <label style={{ display: 'block', marginBottom: 6 }}>
                Источник / библиография:
                <input
                  className="wl-input"
                  value={selectedNode.sourceCitation ?? ''}
                  onChange={(e) => updateSelectedNode({ sourceCitation: e.target.value })}
                />
              </label>{selectedNode.linkedRef?.startsWith('xfer-') && <button className="wl-btn" onClick={() => onInspectPacket(selectedNode.linkedRef!)}>Исходные измерения</button>}
              <label style={{ display: 'block' }}>
                Замечание о логической ошибке:
                <input
                  className="wl-input"
                  placeholder="Напр.: поспешное обобщение / post hoc"
                  value={selectedNode.fallacyNote ?? ''}
                  onChange={(e) => updateSelectedNode({ fallacyNote: e.target.value })}
                />
              </label>
            </div>
          )}

          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
              <GitBranch size={14} /> Версии карты и откат
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {state.versions.map((v) => (
                <button key={v.versionId} className="wl-btn" onClick={() => handleRollback(v.versionId)}>
                  <RotateCcw size={12} /> Откатить к {v.label}
                </button>
              ))}
            </div>
          </div>

          {exportedPreview && (
            <div className="wl-card">
              <div className="wl-card-header">
                <span className="wl-card-title">Предпросмотр экспорта ({exportedPreview.kind})</span>
                <button className="wl-btn" onClick={() => setExportedPreview(null)}>Скрыть</button>
              </div>
              <pre style={{ maxHeight: 140, overflow: 'auto', fontSize: 10.5, margin: 0 }}>
                {exportedPreview.text.slice(0, 900)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
