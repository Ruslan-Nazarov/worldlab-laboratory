import fs from 'node:fs';
import path from 'node:path';
import { safeStorage } from 'electron';

export interface AuditEntry {
  timestamp: string;
  provider: string;
  endpoint: string;
  status: string;
  tokens?: number;
}

export class SecretAndAuditStore {
  private readonly sessionKeys = new Map<string, string>();
  private readonly secretFile: string;
  private readonly auditFile: string;

  constructor(userDataDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.secretFile = path.join(userDataDir, 'secrets.enc.json');
    this.auditFile = path.join(userDataDir, 'network_audit.json');
  }

  private readAll(): Record<string, string> {
    if (!fs.existsSync(this.secretFile)) return {};
    try {
      return JSON.parse(fs.readFileSync(this.secretFile, 'utf8')) as Record<string, string>;
    } catch {
      return {};
    }
  }

  private writeAll(map: Record<string, string>): void {
    fs.writeFileSync(this.secretFile, JSON.stringify(map, null, 2), { encoding: 'utf8', mode: 0o600 });
  }

  public setSecret(provider: string, rawKey: string): { ok: boolean; protectedByOs: boolean } {
    const store = this.readAll();
    const cleanKey = rawKey.trim();
    this.sessionKeys.delete(provider);
    if (!cleanKey) {
      delete store[provider];
      this.writeAll(store);
      return { ok: true, protectedByOs: true };
    }

    if (safeStorage.isEncryptionAvailable()) {
      const enc = safeStorage.encryptString(cleanKey).toString('base64');
      store[provider] = `enc:${enc}`;
      this.writeAll(store);
      return { ok: true, protectedByOs: true };
    }

    delete store[provider];
    this.writeAll(store);
    this.sessionKeys.set(provider, cleanKey);
    return { ok: true, protectedByOs: false };
  }

  public getSecret(provider: string): string | null {
    const store = this.readAll();
    if (this.sessionKeys.has(provider)) return this.sessionKeys.get(provider)!;
    const val = store[provider];
    if (!val) return null;
    if (val.startsWith('enc:') && safeStorage.isEncryptionAvailable()) {
      const buf = Buffer.from(val.slice(4), 'base64');
      return safeStorage.decryptString(buf);
    }
    if (val.startsWith('raw:')) {
      return Buffer.from(val.slice(4), 'base64').toString('utf8');
    }
    return null;
  }

  public hasSecret(provider: string): boolean {
    const store = this.readAll();
    return this.sessionKeys.has(provider) || Boolean(store[provider]);
  }

  public clearSecret(provider: string): boolean {
    this.sessionKeys.delete(provider);
    const store = this.readAll();
    delete store[provider];
    this.writeAll(store);
    return true;
  }

  public appendAudit(entry: AuditEntry): void {
    const list = this.getAuditLog();
    list.unshift(entry);
    const trimmed = list.slice(0, 200);
    fs.writeFileSync(this.auditFile, JSON.stringify(trimmed, null, 2), 'utf8');
  }

  public getAuditLog(): AuditEntry[] {
    if (!fs.existsSync(this.auditFile)) return [];
    try {
      return JSON.parse(fs.readFileSync(this.auditFile, 'utf8')) as AuditEntry[];
    } catch {
      return [];
    }
  }
}
