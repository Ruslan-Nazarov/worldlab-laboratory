import { checkedWorkspace } from './core-model/validators';
import { advanceWorld, canAdvance } from './simulation/worldControls';
import React, { useEffect, useRef, useState } from 'react';
import type { LabId, World, Workspace } from './core-model/types';
import { createNewWorld, createStarterWorkspace } from './examples/starterContent';
import { executeCrossScenario } from './examples/crossScenarios';
import {
  exportWorldToArchiveBytes,
  importWorldFromArchiveBytes,
} from './persistence/worldlabArchive';
import {
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
} from './persistence/sqliteStorage';
import { createInitialCityState } from './modules/city/cityModel';
import { createInitialPatternsState } from './modules/patterns/patternsModel';
import { createInitialMechanics, type PhysicsLabState } from './modules/physics/physicsModel';
import { HomeView } from './ui/HomeView';
import { WorkspaceShell } from './ui/WorkspaceShell';
import { JournalDrawer } from './ui/JournalDrawer';
import { TransferModal } from './ui/TransferModal';
import { BookOpen, Home, Moon, Sun, Upload, Download } from 'lucide-react';

export const App: React.FC = () => {
  const [workspace, setWorkspace] = useState<Workspace>(() => createStarterWorkspace());
  const [viewMode, setViewMode] = useState<'home' | 'world'>('home');
  const [isPlaying, setIsPlaying] = useState(false);
  const [simSpeedMs, setSimSpeedMs] = useState(450);
  const [journalOpen, setJournalOpen] = useState(false);
  const [transferSourceLab, setTransferSourceLab] = useState<LabId | null>(null);
  const [lastScenarioLog, setLastScenarioLog] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [importConflict, setImportConflict] = useState<World | null>(null);
  const latest = useRef(workspace);
  latest.current = workspace;
  const saved = useRef<Workspace>();
  const [restoreChoices, setRestoreChoices] = useState<World[]>([]);
  useEffect(() => {
    let active = true;
    loadWorkspaceFromStorage().then(ws => {
      if (!active) return;
      if (ws) setWorkspace(ws);
      setLoaded(true);
    }).catch(err => { if (active) setStatusMessage('Ошибка открытия библиотеки: ' + String(err)); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    let saving = false;
    const flush = async () => {
      const current = latest.current;
      if (saving || saved.current === current) return;
      saving = true;
      try {
        await saveWorkspaceToStorage(current, saved.current);
        saved.current = current;
      } catch (err) { setStatusMessage('Ошибка сохранения: ' + String(err)); }
      finally { saving = false; }
    };
    void flush();
    const interval = setInterval(flush, 450);
    const close = (event: BeforeUnloadEvent) => {
      if (saved.current === latest.current) return;
      try {
        if (window.worldlabDesktop?.isElectron) {
          const res = window.worldlabDesktop.saveOnClose(latest.current);
          if (!res.ok) throw new Error(res.error);
        } else {
          localStorage.setItem('worldlab.workspace.v1', JSON.stringify(latest.current));
        }
      } catch (err) { event.preventDefault(); event.returnValue = ''; setStatusMessage(String(err)); }
    };
    window.addEventListener('beforeunload', close);
    return () => { clearInterval(interval); window.removeEventListener('beforeunload', close); };
  }, [loaded]);

  async function openBackup() {
    try {
      const backup = await window.worldlabDesktop?.restoreBackup();
      if (backup) setRestoreChoices(checkedWorkspace(backup).worlds);
    } catch (err) { setStatusMessage('Ошибка чтения копии: ' + String(err)); }
  }

  async function restoreSelected(world: World) {
    try {
      if (loaded) addWorld(world, true);
      else {
        const copy = { ...world, id: crypto.randomUUID(), name: world.name + ' (восстановлен)' };
        const recovered = checkedWorkspace({ ...workspace, activeWorldId: copy.id, worlds: [copy] });
        await window.worldlabDesktop!.recoverLibrary(recovered);
        saved.current = recovered;
        setWorkspace(recovered);
        setLoaded(true);
        setViewMode('world');
      }
      setRestoreChoices([]);
      setStatusMessage('Мир восстановлен из резервной копии.');
    } catch (err) { setStatusMessage('Ошибка восстановления: ' + String(err)); }
  }

  function addWorld(world: World, copy = false) {
    const next = copy ? { ...world, id: crypto.randomUUID(), name: world.name + ' (копия)' } : world;
    setWorkspace(prev => ({ ...prev, activeWorldId: next.id, worlds: [next, ...prev.worlds.filter(w => w.id !== next.id)] }));
    setLoaded(true);
    setIsPlaying(false);
    setViewMode('world');
    setLastScenarioLog([]);
  }

  // Тема и настройки доступности
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', workspace.theme);
    document.documentElement.setAttribute('data-reduce-motion', String(workspace.reduceMotion));
    document.documentElement.style.zoom = String(workspace.uiScale);
  }, [workspace.theme, workspace.reduceMotion, workspace.uiScale]);

  const activeWorld =
    workspace.worlds.find((w) => w.id === workspace.activeWorldId) ?? workspace.worlds[0];

  const updateActiveWorld = (nextWorld: World) => {
    setWorkspace((prev) => ({
      ...prev,
      worlds: prev.worlds.map((w) => (w.id === nextWorld.id ? nextWorld : w)),
    }));
  };

  const tick = () => {
    try { updateActiveWorld(advanceWorld(latest.current.worlds.find(w => w.id === latest.current.activeWorldId)!)); }
    catch (err) { setIsPlaying(false); setStatusMessage(String(err)); }
  };
  useEffect(() => {
    if (!isPlaying || viewMode !== 'world') return;
    if (!canAdvance(activeWorld)) { setIsPlaying(false); return; }
    const id = setInterval(tick, simSpeedMs);
    return () => clearInterval(id);
  }, [isPlaying, simSpeedMs, viewMode, activeWorld.activeLab, activeWorld.labStates.physics.activeDomain, activeWorld.labStates.patterns.activeModel]);

  const handleResetActiveLab = () => {
    setIsPlaying(false);
    if (activeWorld.activeLab === 'city') {
      updateActiveWorld({
        ...activeWorld,
        labStates: { ...activeWorld.labStates, city: createInitialCityState(activeWorld.seed) },
      });
    } else if (activeWorld.activeLab === 'patterns') {
      updateActiveWorld({
        ...activeWorld,
        labStates: { ...activeWorld.labStates, patterns: createInitialPatternsState(activeWorld.seed) },
      });
    } else if (activeWorld.activeLab === 'physics') {
      const ph = activeWorld.labStates.physics as PhysicsLabState;
      updateActiveWorld({
        ...activeWorld,
        labStates: {
          ...activeWorld.labStates,
          physics: { ...ph, mechanics: createInitialMechanics(ph.mechanics.subMode) },
        },
      });
    }
  };

  const handleExportArchive = async () => {
    try {
      const bytes = exportWorldToArchiveBytes(activeWorld);
      const fileName = `${activeWorld.name.replace(/[^\wа-яА-ЯёЁ-]+/g, '_')}.worldlab`;
      if (window.worldlabDesktop?.isElectron) {
        const res = await window.worldlabDesktop.exportArchiveDialog(fileName, bytes);
        if (res.ok) setStatusMessage(`Проект экспортирован: ${res.path}`);
        else if (res.error !== 'Отменено пользователем') setStatusMessage(`Ошибка экспорта: ${res.error}`);
      } else {
        const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMessage(`Архив ${fileName} сформирован и загружен.`);
      }
    } catch (err) {
      setStatusMessage(`Ошибка экспорта: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleImportArchive = async (file?: File) => {
    try {
      let bytes: Uint8Array | null = null;
      if (file) {
        if (file.size > 50 * 1024 * 1024) throw new Error('Архив больше 50 МиБ.');
        bytes = new Uint8Array(await file.arrayBuffer());
      } else if (window.worldlabDesktop?.isElectron) {
        const res = await window.worldlabDesktop.importArchiveDialog();
        if (!res.ok || !res.bytes) {
          if (res.error && res.error !== 'Отменено пользователем') setStatusMessage(res.error);
          return;
        }
        bytes = new Uint8Array(res.bytes);
      }
      if (!bytes) return;

      const bundle = importWorldFromArchiveBytes(bytes);
      const importedWorld = bundle.world;
      if (workspace.worlds.some(w => w.id === importedWorld.id)) { setImportConflict(importedWorld); return; }
      addWorld(importedWorld);
      setStatusMessage(
        `Импортирован мир «${importedWorld.name}» (связей: ${importedWorld.crossLinks.length}, SHA-256 проверена).`
      );
    } catch (err) {
      setStatusMessage(`Импорт отклонён проверкой безопасности: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="wl-app-shell">
      <header className="wl-topbar">
        <div className="wl-brand">
          <span className="wl-brand-dot" />
          <span>Лаборатория миров</span>
          {viewMode === 'world' && (
            <span style={{ fontWeight: 400, color: 'var(--text-secondary)', fontSize: 13 }}>
              / {activeWorld.name}
            </span>
          )}
        </div>

        <div className="wl-toolbar-group">
          <button
            className={`wl-btn ${viewMode === 'home' ? 'wl-btn-primary' : ''}`}
            onClick={() => {
              setIsPlaying(false);
              setViewMode('home');
            }}
          >
            <Home size={14} /> Главная
          </button>
          <button className="wl-btn" disabled={!loaded} onClick={() => setJournalOpen(true)}>
            <BookOpen size={14} /> Журнал ({activeWorld.journal.length})
          </button>
          <button className="wl-btn" disabled={!loaded} onClick={handleExportArchive}>
            <Download size={14} /> Экспорт .worldlab
          </button>
          {window.worldlabDesktop?.isElectron ? (
            <button className="wl-btn" disabled={!loaded} onClick={() => handleImportArchive()}>
              <Upload size={14} /> Импорт .worldlab
            </button>
          ) : (
            <label className="wl-btn" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> Импорт .worldlab
              <input
                type="file"
                accept=".worldlab,.zip"
                style={{ display: 'none' }}
                onChange={(e) => handleImportArchive(e.target.files?.[0])}
              />
            </label>
          )}
          <button
            className="wl-btn"
            onClick={() =>
              setWorkspace((prev) => ({
                ...prev,
                theme: prev.theme === 'light' ? 'dark' : 'light',
              }))
            }
            title="Переключить тему"
          >
            {workspace.theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
          </button>
          <button
            className="wl-btn"
            onClick={() =>
              setWorkspace((prev) => ({
                ...prev,
                uiScale: prev.uiScale >= 1.1 ? 0.9 : Number((prev.uiScale + 0.1).toFixed(1)),
              }))
            }
            title="Масштаб интерфейса"
          >
            {Math.round(workspace.uiScale * 100)}%
          </button>
          <button
            className={`wl-btn ${workspace.reduceMotion ? 'wl-btn-primary' : ''}`}
            onClick={() =>
              setWorkspace((prev) => ({ ...prev, reduceMotion: !prev.reduceMotion }))
            }
            title="Режим без анимаций"
          >
            Без анимаций
          </button>
        </div>
      </header>

      {statusMessage && (
        <div
          className="wl-notice"
          style={{
            borderRadius: 0,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '5px 14px',
          }}
        >
          <span>{statusMessage}</span>
          <button className="wl-btn" onClick={() => setStatusMessage(null)}>OK</button>
        </div>
      )}

      {window.worldlabDesktop && viewMode === 'home' && <button className="wl-btn" onClick={openBackup}>Восстановить мир из резервной копии…</button>}
      {restoreChoices.length > 0 && <section className="wl-card"><strong>Открыть отдельную копию мира</strong>{restoreChoices.map(w =>
        <button key={w.id} onClick={() => void restoreSelected(w)}>{w.name} · {w.updatedAt} · {w.journal[0]?.title}</button>)}<button onClick={() => setRestoreChoices([])}>Отмена</button></section>}
      {importConflict && <section className="wl-card"><strong>Мир с этим ID уже есть в библиотеке.</strong>
        <button onClick={() => { addWorld(importConflict, true); setImportConflict(null); }}>Открыть копию</button>
        <button onClick={() => {
          const old = workspace.worlds.find(w => w.id === importConflict.id)!;
          const preserved = { ...old, id: crypto.randomUUID(), name: old.name + ' (до импорта)' };
          setWorkspace(prev => ({ ...prev, worlds: [...prev.worlds, preserved] }));
          addWorld(importConflict); setImportConflict(null);
        }}>Заменить с сохранением прежней версии</button>
        <button onClick={() => setImportConflict(null)}>Отмена</button></section>}
      {!loaded ? <div role="status">Открытие библиотеки. При ошибке выберите резервную копию.</div> : viewMode === 'home' ? (
        <HomeView
          workspace={workspace}
          activeWorld={activeWorld}
          onSelectLab={(labId) => {
            updateActiveWorld({ ...activeWorld, activeLab: labId });
            setViewMode('world');
          }}
          onCreateWorld={(name, seed) => {
            const nw = createNewWorld(name, undefined, seed, 'city');
            setWorkspace((prev) => ({
              ...prev,
              activeWorldId: nw.id,
              worlds: [nw, ...prev.worlds],
            }));
            setViewMode('world');
            setStatusMessage(`Создан новый мир «${name}» (seed=${seed}).`);
          }}
          onSelectWorld={(worldId) => {
            setWorkspace((prev) => ({ ...prev, activeWorldId: worldId }));
            setViewMode('world');
          }}
          onRunCrossScenario={(scenarioId) => {
            try {
            const res = executeCrossScenario(activeWorld, scenarioId);
            addWorld({ ...res.updatedWorld, name: activeWorld.name + ` — ${scenarioId}` }, true);
            setLastScenarioLog(res.summaryLog);
            setViewMode('world');
            setStatusMessage(`Выполнен сквозной сценарий (${scenarioId}). Перенесено пакетов: ${res.packets.length}.`);
            } catch (err) { setStatusMessage(String(err)); }
          }}
          onExportArchive={handleExportArchive}
          onImportArchiveFile={(file) => handleImportArchive(file)}
          onOpenJournal={() => setJournalOpen(true)}
        />
      ) : (
        <WorkspaceShell
          world={activeWorld}
          isPlaying={isPlaying}
          simSpeedMs={simSpeedMs}
          lastScenarioLog={lastScenarioLog}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onChangeSpeed={setSimSpeedMs}
          onStepGlobal={tick}
          onResetLab={handleResetActiveLab}
          onUpdateWorld={updateActiveWorld}
          onOpenSource={source => addWorld(source, true)}
          onOpenTransfer={(lab) => setTransferSourceLab(lab)}
        />
      )}

      {journalOpen && (
        <JournalDrawer
          world={activeWorld}
          onUpdateWorld={updateActiveWorld}
          onClose={() => setJournalOpen(false)}
        />
      )}

      {transferSourceLab && (
        <TransferModal
          world={activeWorld}
          sourceLab={transferSourceLab}
          onClose={() => setTransferSourceLab(null)}
          onConfirmTransfer={(packet, updatedWorld) => {
            updateActiveWorld(updatedWorld);
            setTransferSourceLab(null);
            setStatusMessage(`Перенос «${packet.title}» выполнен: ${packet.sourceLab} → ${packet.targetLab}.`);
          }}
        />
      )}
    </div>
  );
};
