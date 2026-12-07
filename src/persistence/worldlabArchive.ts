import { Unzip, UnzipInflate, zipSync, strToU8, strFromU8 } from 'fflate';
import type { World } from '../core-model/types';
import { validateWorldDTO } from '../core-model/validators';

export interface ArchiveAssetMeta {
  path: string;
  mime: string;
  size: number;
  sha256: string;
}

export interface WorldLabManifest {
  format: 'worldlab-archive';
  schemaVersion: string;
  engineVersion: string;
  worldId: string;
  worldName: string;
  exportedAt: string;
  worldFile: string;
  worldSha256: string;
  assumptionsSummary: string[];
  sourcesCount: number;
  assets: ArchiveAssetMeta[];
}

export interface ImportedWorldBundle {
  manifest: WorldLabManifest;
  world: World;
  assets: Record<string, Uint8Array>;
  warnings: string[];
}

const MAX_ZIP_BYTES = 50 * 1024 * 1024;
const MAX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;
const MAX_FILES = 250;
const ALLOWED_MIME_EXT: Record<string, string> = {
  json: 'application/json',
  md: 'text/markdown',
  txt: 'text/plain',
  csv: 'text/csv',
  svg: 'image/svg+xml',
  png: 'image/png',
};

/**
 * Детерминированный чистый SHA-256 (FIPS 180-4) без привязки к платформенному API,
 * одинаково работающий в Node.js, Vitest, браузере и Electron renderer/main.
 */
export function sha256Hex(data: Uint8Array): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

export function isSafeArchivePath(entryPath: string): boolean {
  if (!entryPath || entryPath.includes('\0')) return false;
  if (entryPath.startsWith('/') || entryPath.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(entryPath)) return false;
  if (entryPath.includes('\\')) return false;
  const parts = entryPath.split('/');
  if (parts.some((p) => p === '..' || p === '.' || p === '')) return false;
  const last = parts[parts.length - 1];
  const ext = last.includes('.') ? last.split('.').pop()!.toLowerCase() : '';
  return Object.prototype.hasOwnProperty.call(ALLOWED_MIME_EXT, ext);
}

export function exportWorldToArchiveBytes(
  world: World,
  extraAssets: Record<string, Uint8Array> = {}
): Uint8Array {
  const { archiveAssets = {}, ...portable } = world;
  // Consent and account counters belong to the local session, including in snapshots.
  const worldJson = JSON.stringify(portable, (key, value) => key === 'llmConfig'
    ? { ...value, consentGranted: false, requestsUsed: 0, costUsedUsd: 0, tokensUsed: 0 } : value, 2);
  const savedAssets = Object.fromEntries(Object.entries(archiveAssets).map(([name, encoded]) =>
    [name, Uint8Array.from(atob(encoded), c => c.charCodeAt(0))]));
  const worldBytes = strToU8(worldJson);
  const worldSha256 = sha256Hex(worldBytes);

  const sourcesJson = JSON.stringify(world.evidences, null, 2);
  const sourcesBytes = strToU8(sourcesJson);

  const files: Record<string, Uint8Array> = {
    'world.json': worldBytes,
    'sources.json': sourcesBytes,
  };

  const assetsMeta: ArchiveAssetMeta[] = [
    {
      path: 'sources.json',
      mime: 'application/json',
      size: sourcesBytes.length,
      sha256: sha256Hex(sourcesBytes),
    },
  ];

  for (const [relPath, bytes] of Object.entries({ ...savedAssets, ...extraAssets })) {
    if (['world.json', 'manifest.json', 'sources.json'].includes(relPath) || !isSafeArchivePath(relPath)) {
      throw new Error(`Недопустимый путь ассета для экспорта: "${relPath}"`);
    }
    const ext = relPath.split('.').pop()!.toLowerCase();
    files[relPath] = bytes;
    assetsMeta.push({
      path: relPath,
      mime: ALLOWED_MIME_EXT[ext],
      size: bytes.length,
      sha256: sha256Hex(bytes),
    });
  }

  const manifest: WorldLabManifest = {
    format: 'worldlab-archive',
    schemaVersion: world.schemaVersion || '1.0.0',
    engineVersion: world.engineVersion || '1.0.0',
    worldId: world.id,
    worldName: world.name,
    exportedAt: new Date().toISOString(),
    worldFile: 'world.json',
    worldSha256,
    assumptionsSummary: [
      'Социально-экономические и модельные расчёты в проекте не являются прогнозом реальных систем.',
      'Исторические карточки и источники сохраняют свои статусы достоверности при переносе.',
      `Версия вычислительного движка: ${world.engineVersion || '1.0.0'}`,
    ],
    sourcesCount: world.evidences.length,
    assets: assetsMeta,
  };

  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  return zipSync(files, { level: 6 });
}

export function importWorldFromArchiveBytes(archiveBytes: Uint8Array): ImportedWorldBundle {
  if (archiveBytes.byteLength > MAX_ZIP_BYTES) {
    throw new Error(`Превышен допустимый размер архива (${MAX_ZIP_BYTES} байт).`);
  }

  const entries: Record<string, Uint8Array> = Object.create(null);
  const names = new Set<string>();
  let total = 0;
  const unzip = new Unzip(file => {
    if (!isSafeArchivePath(file.name) || names.has(file.name)) throw new Error('Небезопасный путь или повтор файла: ' + file.name);
    names.add(file.name);
    if (names.size > MAX_FILES || (file.originalSize ?? 0) > MAX_UNCOMPRESSED_BYTES - total) throw new Error('Превышен лимит архива.');
    const chunks: Uint8Array[] = [];
    let size = 0;
    file.ondata = (error, data, final) => {
      if (error) throw error;
      total += data.length;
      if (total > MAX_UNCOMPRESSED_BYTES) throw new Error('Превышен лимит распаковки.');
      chunks.push(data);
      size += data.length;
      if (final) {
        const contents = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) { contents.set(chunk, offset); offset += chunk.length; }
        entries[file.name] = contents;
      }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  for (let i = 0; i < archiveBytes.length; i += 4096) {
    unzip.push(archiveBytes.subarray(i, i + 4096), i + 4096 >= archiveBytes.length);
  }
  const paths = Object.keys(entries);
  if (paths.length !== names.size) throw new Error('Архив неполон.');

  const manifestRaw = entries['manifest.json'];
  if (!manifestRaw) {
    throw new Error('В архиве отсутствует обязательный файл manifest.json.');
  }
  const manifest = JSON.parse(strFromU8(manifestRaw)) as WorldLabManifest;
  if (manifest.format !== 'worldlab-archive') {
    throw new Error('Неверный формат архива: ожидался worldlab-archive.');
  }
  if (!manifest.schemaVersion || !manifest.schemaVersion.startsWith('1.')) {
    throw new Error(`Неподдерживаемая версия схемы: ${manifest.schemaVersion}`);
  }

  const worldFile = manifest.worldFile || 'world.json';
  if (!isSafeArchivePath(worldFile) || !entries[worldFile]) {
    throw new Error(`Файл мира "${worldFile}" не найден или путь небезопасен.`);
  }

  const worldBytes = entries[worldFile];
  const actualWorldSha = sha256Hex(worldBytes);
  if (actualWorldSha !== manifest.worldSha256) {
    throw new Error('Нарушена целостность world.json: контрольная сумма SHA-256 не совпадает.');
  }

  for (const asset of manifest.assets || []) {
    if (!isSafeArchivePath(asset.path) || !entries[asset.path]) {
      throw new Error(`Ассет "${asset.path}" из manifest.json отсутствует или имеет небезопасный путь.`);
    }
    const bytes = entries[asset.path];
    if (sha256Hex(bytes) !== asset.sha256) {
      throw new Error(`Нарушена контрольная сумма SHA-256 для ассета "${asset.path}".`);
    }
    if (asset.path.toLowerCase().endsWith('.svg')) {
      const svgText = strFromU8(bytes);
      if (/<script[\s>]/i.test(svgText) || /\son\w+\s*=/i.test(svgText)) {
        throw new Error(`SVG-файл "${asset.path}" содержит потенциально опасный скрипт и отклонён.`);
      }
    }
  }

  const parsedWorld = JSON.parse(strFromU8(worldBytes), (key, value) => key === 'llmConfig'
    ? { ...value, consentGranted: false, requestsUsed: 0, tokensUsed: 0, costUsedUsd: 0 } : value) as World;
  delete parsedWorld.archiveAssets;
  if (manifest.worldId !== parsedWorld.id) throw new Error('ID мира не соответствует манифесту.');
  const validation = validateWorldDTO(parsedWorld);
  if (!validation.valid) {
    throw new Error(`Схема мира не прошла проверку: ${validation.errors.join('; ')}`);
  }

  const extraAssets: Record<string, Uint8Array> = {};
  for (const p of paths) {
    if (p !== 'manifest.json' && p !== worldFile) {
      if (!manifest.assets?.some(asset => asset.path === p)) throw new Error('Файл отсутствует в манифесте: ' + p);
      extraAssets[p] = entries[p];
      if (p !== 'sources.json') {
        parsedWorld.archiveAssets ??= {};
        parsedWorld.archiveAssets[p] = btoa(strFromU8(entries[p], true));
      }
    }
  }

  return {
    manifest,
    world: parsedWorld,
    assets: extraAssets,
    warnings: validation.warnings,
  };
}
