import fs from 'node:fs';
import path from 'node:path';
interface SqliteStatement {
  run: (...args: unknown[]) => { changes: number };
  get: (...args: unknown[]) => Record<string, unknown> | undefined;
  all: (...args: unknown[]) => Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (file: string, options?: { readOnly: boolean }) => SqliteDatabase;
};

export interface Migration {
  version: number;
  name: string;
  upSql: string;
  downSql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_worldlab_schema',
    upSql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS workspace_meta (
        id TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS worlds (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        schema_version TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS journal_fts_index (
        entry_id TEXT PRIMARY KEY,
        world_id TEXT NOT NULL,
        title TEXT NOT NULL,
        tags TEXT NOT NULL,
        body TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS backups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        backup_path TEXT NOT NULL
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS backups;
      DROP TABLE IF EXISTS journal_fts_index;
      DROP TABLE IF EXISTS worlds;
      DROP TABLE IF EXISTS workspace_meta;
      DROP TABLE IF EXISTS schema_migrations;
    `,
  },
];

export class WorldLabSqliteDb {
  private db: SqliteDatabase;
  private readonly dbPath: string;
  private readonly backupDir: string;
  private lastBackupMs = 0;

  constructor(userDataDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.dbPath = path.join(userDataDir, 'worldlab.sqlite');
    this.backupDir = path.join(userDataDir, 'backups');
    fs.mkdirSync(this.backupDir, { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.runMigrations();
  }

  private runMigrations(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);

    const appliedRows = this.db.prepare('SELECT version FROM schema_migrations').all();
    const applied = new Set(appliedRows.map((r: Record<string, unknown>) => Number(r.version)));

    for (const mig of MIGRATIONS) {
      if (!applied.has(mig.version)) {
        try {
          this.db.exec('BEGIN;');
          this.db.exec(mig.upSql);
          this.db
            .prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
            .run(mig.version, mig.name, new Date().toISOString());
          this.db.exec('COMMIT;');
        } catch (err) {
          this.db.exec('ROLLBACK;');
          throw new Error(
            `Миграция #${mig.version} (${mig.name}) не выполнена, выполнен откат: ${
              err instanceof Error ? err.message : String(err)
            }`
          );
        }
      }
    }
  }

  public loadWorkspace(): unknown | null {
    return WorldLabSqliteDb.readWorkspace(this.db);
  }

  public static readBackup(file: string): unknown {
    const copy = new DatabaseSync(file, { readOnly: true });
    try {
      if (copy.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok') throw new Error('Повреждённая копия базы.');
      const workspace = this.readWorkspace(copy);
      if (!workspace) throw new Error('В копии отсутствует библиотека.');
      return workspace;
    } finally {
      copy.close();
    }
  }

  private static readWorkspace(database: SqliteDatabase): unknown | null {
    const metaRow = database
      .prepare('SELECT payload_json FROM workspace_meta WHERE id = ?')
      .get('default');
    if (!metaRow || typeof metaRow.payload_json !== 'string') {
      return null;
    }

    const meta = JSON.parse(metaRow.payload_json) as Record<string, unknown>;
    const worldRows = database
      .prepare('SELECT payload_json FROM worlds ORDER BY updated_at DESC, id')
      .all();

    const worlds = worldRows
      .filter((r: Record<string, unknown>) => typeof r.payload_json === 'string')
      .map((r: Record<string, unknown>) => JSON.parse(r.payload_json as string));

    return {
      ...meta,
      worlds,
    };
  }

  public saveWorkspace(workspace: Record<string, unknown>): { backupPath?: string } {
    const worlds = Array.isArray(workspace.worlds)
      ? (workspace.worlds as Array<Record<string, unknown>>)
      : [];
    const metaOnly = { ...workspace, worlds: undefined };
    const now = new Date().toISOString();

    try {
      this.db.exec('BEGIN;');
      this.db
        .prepare(
          `INSERT INTO workspace_meta (id, payload_json, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
        )
        .run('default', JSON.stringify(metaOnly), now);

      const upsertWorld = this.db.prepare(
        `INSERT INTO worlds (id, name, schema_version, updated_at, payload_json)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           schema_version = excluded.schema_version,
           updated_at = excluded.updated_at,
           payload_json = excluded.payload_json`
      );

      for (const w of worlds) {
        const id = String(w.id || '');
        if (!id) continue;

        upsertWorld.run(
          id,
          String(w.name || 'Мир'),
          String(w.schemaVersion || '1.0.0'),
          String(w.updatedAt || now),
          JSON.stringify(w)
        );

      }

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    let backupPath: string | undefined;
    const nowMs = Date.now();
    if (nowMs - this.lastBackupMs > 60_000) {
      backupPath = this.createBackupSnapshot();
      this.lastBackupMs = nowMs;
    }

    return { backupPath };
  }

  public createBackupSnapshot(): string {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-') + '-' + require('node:crypto').randomUUID();
    const target = path.join(this.backupDir, `worldlab-backup-${stamp}.sqlite`);
    if (fs.existsSync(this.dbPath)) {
      const pending = target + '.pending';
      try {
        this.db.prepare('VACUUM INTO ?').run(pending);
        const saved = WorldLabSqliteDb.readBackup(pending);
        if (JSON.stringify(saved) !== JSON.stringify(this.loadWorkspace())) throw new Error('Данные резервной копии расходятся с основной БД.');
        fs.renameSync(pending, target);
      } finally {
        if (fs.existsSync(pending)) fs.unlinkSync(pending);
      }
      this.db
        .prepare('INSERT INTO backups (created_at, backup_path) VALUES (?, ?)')
        .run(new Date().toISOString(), target);
      const files = fs
        .readdirSync(this.backupDir)
        .filter((f) => f.endsWith('.sqlite'))
        .sort();
      while (files.length > 10) {
        const oldest = files.shift()!;
        fs.rmSync(path.join(this.backupDir, oldest), { force: true });
      }
    }
    return target;
  }

  public close(): void {
    this.db.close();
  }
}
