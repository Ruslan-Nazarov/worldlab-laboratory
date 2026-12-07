import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { createNewWorld, createStarterWorkspace } from '../src/examples/starterContent';
import { executeCrossScenario } from '../src/examples/crossScenarios';
import {
  exportWorldToArchiveBytes,
  importWorldFromArchiveBytes,
  isSafeArchivePath,
} from '../src/persistence/worldlabArchive';
import { WorldLabSqliteDb } from '../desktop/sqliteDb';
import { importEpochCardsFromCsv } from '../src/modules/epochs/epochsModel';

describe('Архивы .worldlab, безопасность импорта и SQLite-хранилище', () => {
  it('Экспорт → импорт .worldlab сохраняет ID, связи между лабораториями, журнал, seed и проверяет SHA-256', () => {
    const world = createNewWorld('Архивный мир', 'Проверка переноса', 909);
    const scen = executeCrossScenario(world, 'scenario-a').updatedWorld;

    const bytes = exportWorldToArchiveBytes(scen);
    const bundle = importWorldFromArchiveBytes(bytes);

    expect(bundle.world.id).toBe(scen.id);
    expect(bundle.world.seed).toBe(909);
    expect(bundle.world.crossLinks.length).toBe(scen.crossLinks.length);
    expect(bundle.world.journal.length).toBe(scen.journal.length);
    expect(bundle.manifest.format).toBe('worldlab-archive');
  });

  it('Отклоняет path traversal, недопустимые расширения и подменённую контрольную сумму', () => {
    expect(isSafeArchivePath('../../evil.json')).toBe(false);
    expect(isSafeArchivePath('/etc/passwd.txt')).toBe(false);
    expect(isSafeArchivePath('C:\\bad.json')).toBe(false);
    expect(isSafeArchivePath('payload.exe')).toBe(false);
    expect(isSafeArchivePath('assets/diagram.svg')).toBe(true);

    const maliciousZip = zipSync({
      '../../escape.json': strToU8('{"hack":true}'),
    });
    expect(() => importWorldFromArchiveBytes(maliciousZip)).toThrow(/небезопасный путь/i);

    const badManifestZip = zipSync({
      'world.json': strToU8('{"id":"1"}'),
      'manifest.json': strToU8(
        JSON.stringify({
          format: 'worldlab-archive',
          schemaVersion: '1.0.0',
          engineVersion: '1.0.0',
          worldId: '1',
          worldName: 'Tampered',
          exportedAt: new Date().toISOString(),
          worldFile: 'world.json',
          worldSha256: '0000000000000000000000000000000000000000000000000000000000000000',
          assumptionsSummary: [],
          sourcesCount: 0,
          assets: [],
        })
      ),
    });
    expect(() => importWorldFromArchiveBytes(badManifestZip)).toThrow(/SHA-256/i);
  });

  it('SQLiteDb сохраняет, загружает Workspace и создаёт резервные копии на диске', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'worldlab-sqlite-test-'));
    try {
      const db = new WorldLabSqliteDb(tmpDir);
      const ws = createStarterWorkspace();
      db.saveWorkspace(ws as unknown as Record<string, unknown>);
      const loaded = db.loadWorkspace() as { worlds: Array<{ id: string }> } | null;
      expect(loaded).not.toBeNull();
      expect(loaded!.worlds.length).toBe(1);
      expect(loaded!.worlds[0].id).toBe(ws.worlds[0].id);

      const backupPath = db.createBackupSnapshot();
      expect(WorldLabSqliteDb.readBackup(backupPath)).toEqual(loaded);
      expect((WorldLabSqliteDb.readBackup(backupPath) as typeof ws).worlds[0].journal).toEqual(ws.worlds[0].journal);
      db.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('Пакет примеров examples/ (starter-world.worldlab и epoch-2000-sample.csv) проходит валидацию', () => {
    const sampleArchive = fs.readFileSync(path.join(process.cwd(), 'examples', 'starter-world.worldlab'));
    const bundle = importWorldFromArchiveBytes(new Uint8Array(sampleArchive));
    expect(bundle.world.crossLinks.length).toBeGreaterThan(0);

    const sampleCsv = fs.readFileSync(path.join(process.cwd(), 'examples', 'epoch-2000-sample.csv'), 'utf8');
    const cards = importEpochCardsFromCsv(sampleCsv);
    expect(cards.length).toBe(5);
    expect(cards.every((c) => c.verificationStatus === 'unverified' && c.sourceTitle.length > 0)).toBe(true);
  });
});
