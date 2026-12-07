import { checkedWorkspace } from '../core-model/validators';
import type { World, Workspace } from '../core-model/types';

declare global {
  interface Window {
    worldlabDesktop?: {
      isElectron: boolean;
      recoverLibrary: (workspace: Workspace) => Promise<void>;
      restoreBackup: () => Promise<unknown>;
      saveOnClose: (workspace: Workspace) => { ok: boolean; error?: string };
      loadWorkspace: () => Promise<Workspace | null>;
      saveWorkspace: (workspace: Workspace) => Promise<{ ok: boolean; backupPath?: string }>;
      exportArchiveDialog: (defaultName: string, bytes: Uint8Array) => Promise<{ ok: boolean; path?: string; error?: string }>;
      importArchiveDialog: () => Promise<{ ok: boolean; bytes?: Uint8Array; path?: string; error?: string }>;
      authorize: (provider: string, endpoint: string, enable: boolean, requests: number, cost: number) => Promise<boolean>;
      storeSecret: (provider: string, endpoint: string, key: string) => Promise<{ ok: boolean; protectedByOs: boolean }>;
      hasSecret: (provider: string) => Promise<boolean>;
      clearSecret: (provider: string) => Promise<boolean>;
      callExternalLlm: (req: {
        provider: string;
        endpoint: string;
        model: string;
        prompt: string;
        maxTokens: number;
        timeoutMs: number;
      }) => Promise<{ ok: boolean; text?: string; error?: string; tokensUsed?: number; estimatedCostUsd?: number }>;
      getAuditLog: () => Promise<Array<{ timestamp: string; provider: string; endpoint: string; status: string; tokens?: number }>>;
    };
  }
}

const LOCAL_STORAGE_KEY = 'worldlab.workspace.v1';
const LOCAL_BACKUP_KEY = 'worldlab.workspace.backup.v1';

export async function loadWorkspaceFromStorage(): Promise<Workspace | null> {
  if (typeof window !== 'undefined' && window.worldlabDesktop?.isElectron) {
    const ws = await window.worldlabDesktop.loadWorkspace();
    if (ws) return checkedWorkspace(ws);
    // A fresh SQLite profile may still contain the browser-only v1 library.
  }

  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    const backup = localStorage.getItem(LOCAL_BACKUP_KEY);
    for (const candidate of [raw, backup]) {
      if (!candidate) continue;
      try { return checkedWorkspace(JSON.parse(candidate)); } catch { /* Try the previous generation. */ }
    }
    if (raw || backup) throw new Error('Обе локальные версии библиотеки не прошли проверку.');
  }
  return null;
}

export async function saveWorkspaceToStorage(workspace: Workspace, previous?: Workspace): Promise<void> {
  if (window.worldlabDesktop?.isElectron) {
    const worlds = workspace.worlds.filter(w => !previous?.worlds.includes(w));
    const result = await window.worldlabDesktop.saveWorkspace({ ...workspace, worlds });
    if (!result.ok) throw new Error('SQLite не подтвердила запись.');
    return;
  }
  const prev = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (prev) localStorage.setItem(LOCAL_BACKUP_KEY, prev);
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(workspace));
}

export function searchInWorld(
  world: World,
  query: string
): Array<{ kind: 'journal' | 'evidence' | 'hypothesis' | 'entity'; id: string; title: string; snippet: string }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: Array<{ kind: 'journal' | 'evidence' | 'hypothesis' | 'entity'; id: string; title: string; snippet: string }> = [];

  for (const j of world.journal) {
    const hay = `${j.title} ${j.bodyMarkdown} ${j.tags.join(' ')}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        kind: 'journal',
        id: j.id,
        title: j.title,
        snippet: j.bodyMarkdown.slice(0, 120),
      });
    }
  }

  for (const ev of world.evidences) {
    const hay = `${ev.title} ${ev.attribution} ${ev.reliabilityNote}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({
        kind: 'evidence',
        id: ev.id,
        title: ev.title,
        snippet: `${ev.attribution} (${ev.date})`,
      });
    }
  }

  for (const hyp of world.hypotheses) {
    if (hyp.statement.toLowerCase().includes(q)) {
      results.push({
        kind: 'hypothesis',
        id: hyp.id,
        title: `Гипотеза (${hyp.status})`,
        snippet: hyp.statement.slice(0, 120),
      });
    }
  }

  return results;
}
