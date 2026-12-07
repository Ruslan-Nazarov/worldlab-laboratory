import React, { useState } from 'react';
import type { LabId, World, Workspace } from '../core-model/types';
import { CROSS_SCENARIOS, type CrossScenarioDefinition } from '../examples/crossScenarios';
import {
  Activity,
  Atom,
  BookOpen,
  Bot,
  Building2,
  Clock,
  Download,
  FolderPlus,
  Network,
  Play,
  Sparkles,
  Upload,
} from 'lucide-react';

interface HomeViewProps {
  workspace: Workspace;
  activeWorld: World;
  onSelectLab: (labId: LabId) => void;
  onCreateWorld: (name: string, seed: number) => void;
  onSelectWorld: (worldId: string) => void;
  onRunCrossScenario: (id: CrossScenarioDefinition['id']) => void;
  onExportArchive: () => void;
  onImportArchiveFile: (file?: File) => void;
  onOpenJournal: () => void;
}

const LAB_CARDS: Array<{
  id: LabId;
  num: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  { id: 'city', num: 'Лаб. №1', title: 'Живой город', subtitle: 'Изометрическая карта, ЖКХ, замкнутый бюджет, модельные нормы права, 6 сценариев', icon: <Building2 size={20} color="var(--accent-orange)" /> },
  { id: 'patterns', num: 'Лаб. №2', title: 'Лаборатория закономерностей', subtitle: 'Клеточные автоматы, цепи Маркова, Байес, Монте-Карло, SIR, Лотка–Вольтерра', icon: <Activity size={20} color="var(--accent-orange)" /> },
  { id: 'ideas', num: 'Лаб. №3', title: 'Атлас мысли', subtitle: '14 типов узлов, граф ↔ конспект, диалектика, аргументация, экспорт MD+SVG', icon: <Network size={20} color="var(--accent-orange)" /> },
  { id: 'ai-school', num: 'Лаб. №4', title: 'Школа ИИ', subtitle: 'Офлайн символические ученики, индукция законов, дебаты, опциональный API-мост', icon: <Bot size={20} color="var(--accent-orange)" /> },
  { id: 'epochs', num: 'Лаб. №5', title: 'Машина эпох', subtitle: '1900–2001 гг., 9 тематических дорожек, источники, геокарта, гипотезы причинности', icon: <Clock size={20} color="var(--accent-orange)" /> },
  { id: 'physics', num: 'Лаб. №6', title: 'Физический театр', subtitle: 'Механика 2D, волны и звук, геометрическая оптика, цепи постоянного тока СИ', icon: <Atom size={20} color="var(--accent-orange)" /> },
];

export const HomeView: React.FC<HomeViewProps> = ({
  workspace,
  activeWorld,
  onSelectLab,
  onCreateWorld,
  onSelectWorld,
  onRunCrossScenario,
  onExportArchive,
  onImportArchiveFile,
  onOpenJournal,
}) => {
  const [newWorldName, setNewWorldName] = useState('');
  const [newWorldSeed, setNewWorldSeed] = useState(2026);

  return (
    <div className="wl-home-container" style={{ overflowY: 'auto', height: 'calc(100vh - 50px)' }}>
      {/* Заголовок и быстрые действия */}
      <div className="wl-card" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>Лаборатория миров</h1>
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Автономная исследовательская среда: шесть взаимосвязанных лабораторий, детерминированные модели, журнал и формат <code>.worldlab</code>.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="wl-btn wl-btn-primary" onClick={() => onSelectLab(activeWorld.activeLab)}>
            <Play size={14} /> Продолжить исследование ({activeWorld.name.slice(0, 22)})
          </button>
          <button className="wl-btn" onClick={onOpenJournal}>
            <BookOpen size={14} /> Исследовательский журнал ({activeWorld.journal.length})
          </button>
          <button className="wl-btn" onClick={onExportArchive}>
            <Download size={14} /> Экспорт .worldlab
          </button>
          <label className="wl-btn" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Импорт .worldlab
            <input
              type="file"
              accept=".worldlab,.zip"
              style={{ display: 'none' }}
              onChange={(e) => onImportArchiveFile(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      {/* Шесть лабораторий */}
      <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>Шесть исследовательских лабораторий</h2>
      <div className="wl-lab-cards-grid" style={{ marginBottom: 20 }}>
        {LAB_CARDS.map((card) => (
          <div
            key={card.id}
            className="wl-card"
            style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, cursor: 'pointer' }}
            onClick={() => onSelectLab(card.id)}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="wl-badge" style={{ background: 'var(--accent-orange-soft)', color: 'var(--accent-orange)' }}>
                  {card.num}
                </span>
                {card.icon}
              </div>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{card.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{card.subtitle}</div>
            </div>
            <button className="wl-btn wl-btn-primary" style={{ alignSelf: 'flex-start' }}>
              Открыть лабораторию
            </button>
          </div>
        ))}
      </div>

      {/* Пять сквозных сценариев */}
      <h2 style={{ fontSize: 16, margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
        <Sparkles size={16} color="var(--accent-orange)" /> Пять сквозных исследовательских сценариев
      </h2>
      <div className="wl-lab-cards-grid" style={{ marginBottom: 20 }}>
        {CROSS_SCENARIOS.map((sc) => (
          <div key={sc.id} className="wl-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--info-blue)', marginBottom: 2 }}>
                {sc.code}: {sc.title}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{sc.subtitle}</div>
              <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: 'var(--text-secondary)' }}>
                {sc.steps.map((st) => (
                  <li key={st.stepNumber}>{st.actionTitle}</li>
                ))}
              </ol>
            </div>
            <button className="wl-btn wl-btn-info" onClick={() => onRunCrossScenario(sc.id)}>
              <Play size={13} /> Запустить сквозной пример
            </button>
          </div>
        ))}
      </div>

      {/* Создание мира и локальная библиотека */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 14 }}>
        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <FolderPlus size={15} /> Создать новый мир
          </div>
          <label style={{ display: 'block', marginBottom: 8 }}>
            Название исследовательского проекта:
            <input
              className="wl-input"
              placeholder="Напр.: Тарифная реформа и физика 2000"
              value={newWorldName}
              onChange={(e) => setNewWorldName(e.target.value)}
            />
          </label>
          <label style={{ display: 'block', marginBottom: 10 }}>
            Зерно генератора случайности (seed):
            <input
              type="number"
              className="wl-input wl-mono"
              value={newWorldSeed}
              onChange={(e) => setNewWorldSeed(Number(e.target.value) || 2026)}
            />
          </label>
          <button
            className="wl-btn wl-btn-primary"
            onClick={() => {
              const title = newWorldName.trim() || `Исследовательский мир #${workspace.worlds.length + 1}`;
              onCreateWorld(title, newWorldSeed);
              setNewWorldName('');
            }}
          >
            Создать мир и открыть
          </button>
        </div>

        <div className="wl-card">
          <div className="wl-card-title" style={{ marginBottom: 8 }}>
            Локальная библиотека миров и сохранённые связи ({workspace.worlds.length})
          </div>
          <table className="wl-table">
            <thead>
              <tr><th>Мир</th><th>Seed</th><th>Ветвей</th><th>Связей</th><th>Действие</th></tr>
            </thead>
            <tbody>
              {workspace.worlds.map((w) => (
                <tr key={w.id}>
                  <td>
                    <strong>{w.name}</strong>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Обновлён: {new Date(w.updatedAt).toLocaleString()}
                    </div>
                  </td>
                  <td className="wl-mono">{w.seed}</td>
                  <td className="wl-mono">{w.branches.length}</td>
                  <td className="wl-mono">{w.crossLinks.length}</td>
                  <td>
                    <button
                      className={`wl-btn ${w.id === activeWorld.id ? 'wl-btn-primary' : ''}`}
                      onClick={() => onSelectWorld(w.id)}
                    >
                      {w.id === activeWorld.id ? 'Активен' : 'Открыть'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
