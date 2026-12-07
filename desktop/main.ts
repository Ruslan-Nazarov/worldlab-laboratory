import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, session } from 'electron';
import { SecretAndAuditStore } from './secretStore';
import { WorldLabSqliteDb } from './sqliteDb';

let mainWindow: BrowserWindow | null = null;
let db: WorldLabSqliteDb | null = null;
let secretStore: SecretAndAuditStore | null = null;

function isSafeHttpsOrLocalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function entryUrl() {
  return (!app.isPackaged && process.env.VITE_DEV_SERVER_URL) || pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href;
}

function trusted(event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent) {
  return Boolean(mainWindow && event.sender === mainWindow.webContents &&
    event.senderFrame === mainWindow.webContents.mainFrame && new URL(event.senderFrame.url).href === new URL(entryUrl()).href);
}

function handle(channel: string, listener: Parameters<typeof ipcMain.handle>[1]) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!trusted(event)) throw new Error('Недоверенный источник IPC.');
    return listener(event, ...args);
  });
}

function createWindow(smokeTestMode = false): void {
  const preloadPath = path.join(__dirname, 'preload.js');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: !smokeTestMode,
    title: 'Лаборатория миров — Исследовательская среда',
    backgroundColor: '#f5f6f8',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  // Запрещаем незапрошенную навигацию и открытие сторонних окон
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (new URL(targetUrl).href !== new URL(entryUrl()).href) {
      event.preventDefault();
    }
  });

  if (smokeTestMode) {
    mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
      console.error(`SMOKE_TEST_FAIL: load error ${code}: ${desc}`);
      app.exit(1);
    });
    mainWindow.webContents.on('did-finish-load', async () => {
      try {
        const title = await mainWindow?.webContents.executeJavaScript('document.title');
        const rootHtmlLen = await mainWindow?.webContents.executeJavaScript(
          'document.getElementById("root")?.innerHTML?.length ?? 0'
        );
        const hasDesktopApi = await mainWindow?.webContents.executeJavaScript(
          'Boolean(window.worldlabDesktop?.isElectron)'
        );
        console.log(
          `SMOKE_TEST_OK: title="${title}", rootHtmlLen=${rootHtmlLen}, hasDesktopApi=${hasDesktopApi}`
        );
        db?.close();
        app.exit(Number(rootHtmlLen) > 50 && Boolean(hasDesktopApi) ? 0 : 2);
      } catch (err) {
        console.error('SMOKE_TEST_EXEC_ERROR:', err);
        db?.close();
        app.exit(3);
      }
    });
  }

  const devUrl = !app.isPackaged && process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    void mainWindow.loadFile(indexPath);
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  const userDataDir = app.getPath('userData');
  const pointer = path.join(userDataDir, 'active-library.txt');
  let libraryDir = userDataDir;
  let openError: unknown;
  try {
    if (fs.existsSync(pointer)) {
      const directory = fs.readFileSync(pointer, 'utf8').trim();
      if (!/^recovered-[a-f0-9-]{36}$/.test(directory)) throw new Error('Некорректная ссылка на восстановленную библиотеку.');
      libraryDir = path.join(userDataDir, directory);
      if (!fs.existsSync(path.join(libraryDir, 'worldlab.sqlite'))) throw new Error('Файл восстановленной библиотеки отсутствует.');
    }
    db = new WorldLabSqliteDb(libraryDir);
  } catch (err) { openError = err; }
  secretStore = new SecretAndAuditStore(userDataDir);

  session.defaultSession.setPermissionRequestHandler((_wc, _perm, callback) => {
    callback(false);
  });

  ipcMain.on('worldlab:saveOnClose', (event, ws) => {
    try {
      if (!trusted(event) || !db || !Array.isArray(ws?.worlds)) throw new Error('Невозможно сохранить библиотеку.');
      db.saveWorkspace(ws); event.returnValue = { ok: true };
    } catch (err) { event.returnValue = { ok: false, error: String(err) }; }
  });
  handle('worldlab:restoreBackup', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, { defaultPath: path.join(libraryDir, 'backups'), properties: ['openFile'], filters: [{ name: 'Копии SQLite', extensions: ['sqlite'] }] });
    return result.canceled ? null : WorldLabSqliteDb.readBackup(result.filePaths[0]);
  });
  handle('worldlab:recoverLibrary', (_event, workspace) => {
    if (!Array.isArray(workspace?.worlds) || workspace.worlds.length !== 1) throw new Error('Выберите один мир из копии.');
    const directory = 'recovered-' + randomUUID();
    const target = path.join(userDataDir, directory);
    const recovered = new WorldLabSqliteDb(target);
    try {
      recovered.saveWorkspace(workspace);
      fs.writeFileSync(pointer + '.pending', directory, 'utf8');
      fs.renameSync(pointer + '.pending', pointer);
    } catch (err) { recovered.close(); throw err; }
    db?.close();
    db = recovered;
    libraryDir = target;
    openError = undefined;
  });
  handle('worldlab:loadWorkspace', () => {
    if (openError) throw openError;
    return db?.loadWorkspace() ?? null;
  });

  handle('worldlab:saveWorkspace', (_evt, workspace: Record<string, unknown>) => {
    if (!db || !workspace || typeof workspace !== 'object') {
      return { ok: false };
    }
    const res = db.saveWorkspace(workspace);
    return { ok: true, backupPath: res.backupPath };
  });

  handle(
    'worldlab:exportArchiveDialog',
    async (_evt, defaultName: string, bytes: Uint8Array) => {
      if (!mainWindow) return { ok: false, error: 'Главное окно недоступно' };
      const safeName = path.basename(defaultName || 'project.worldlab');
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Экспорт проекта (.worldlab)',
        defaultPath: safeName,
        filters: [{ name: 'WorldLab Project Archive', extensions: ['worldlab'] }],
      });
      if (result.canceled || !result.filePath) {
        return { ok: false, error: 'Отменено пользователем' };
      }
      fs.writeFileSync(result.filePath, Buffer.from(bytes));
      return { ok: true, path: result.filePath };
    }
  );

  handle('worldlab:importArchiveDialog', async () => {
    if (!mainWindow) return { ok: false, error: 'Главное окно недоступно' };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Импорт проекта (.worldlab)',
      defaultPath: app.isPackaged ? path.join(process.resourcesPath, 'examples') : undefined,
      properties: ['openFile'],
      filters: [{ name: 'WorldLab Project Archive', extensions: ['worldlab'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, error: 'Отменено пользователем' };
    }
    const filePath = result.filePaths[0];
    if ((await fs.promises.stat(filePath)).size > 50 * 1024 * 1024) throw new Error('Архив больше 50 МиБ.');
    const buf = await fs.promises.readFile(filePath);
    return { ok: true, bytes: buf, path: filePath };
  });

  const grants = new Map<string, { requests: number; cost: number }>();
  let requestsUsed = 0, estimatedCost = 0, reserved = 0;
  const account = (provider: string, endpoint: string) => {
    if (!isSafeHttpsOrLocalUrl(endpoint) || !/^[a-z0-9_-]{1,80}$/i.test(provider)) throw new Error('Неверный провайдер или адрес.');
    return provider + '|' + new URL(endpoint).origin;
  };
  handle('worldlab:authorize', async (_event, provider: string, endpoint: string, enable: boolean, requests: number, cost: number) => {
    const id = account(provider, endpoint);
    if (!enable) { grants.delete(id); return false; }
    const maxRequests = Math.min(10, Math.max(0, Math.floor(requests)));
    const maxCost = Math.min(0.25, Math.max(0, cost));
    if (!Number.isFinite(maxCost) || !Number.isFinite(maxRequests) || !maxRequests || !maxCost) return false;
    const result = await dialog.showMessageBox(mainWindow!, { type: 'question', buttons: ['Отмена','Разрешить'],
      defaultId: 0, cancelId: 0, message: 'Разрешить отправку измерений на ' + new URL(endpoint).origin + '?',
      detail: `До ${maxRequests} запросов за сеанс. Расчётный бюджет $${maxCost}. Точный тариф определяет провайдер.` });
    if (result.response !== 1) return false;
    grants.set(id, { requests: maxRequests, cost: maxCost });
    if (secretStore?.hasSecret(provider)) {
      const migration = await dialog.showMessageBox(mainWindow!, { buttons: ['Оставить','Перенести','Удалить старый ключ'], cancelId: 0, defaultId: 0,
        message: 'Найден ключ прежней версии без адреса. Привязать его к ' + new URL(endpoint).origin + '?' });
      if (migration.response === 1) {
        const old = secretStore.getSecret(provider);
        if (old) { secretStore.setSecret(id, old); secretStore.clearSecret(provider); }
      } else if (migration.response === 2) secretStore.clearSecret(provider);
    }
    return true;
  });
  handle('worldlab:storeSecret', (_evt, provider: string, endpoint: string, key: string) => {
    if (!secretStore) return { ok: false, protectedByOs: false };
    const id = account(provider, endpoint);
    if (!grants.has(id)) throw new Error('Сначала разрешите подключение для этого адреса.');
    return secretStore.setSecret(id, key);
  });

  handle('worldlab:hasSecret', (_evt, provider: string) => {
    return secretStore?.hasSecret(provider) ?? false;
  });

  handle('worldlab:clearSecret', (_evt, provider: string) => {
    return secretStore?.clearSecret(provider) ?? false;
  });

  handle('worldlab:getAuditLog', () => {
    return secretStore?.getAuditLog() ?? [];
  });

  handle(
    'worldlab:callExternalLlm',
    async (
      _evt,
      req: {
        provider: string;
        endpoint: string;
        model: string;
        prompt: string;
        maxTokens: number;
        timeoutMs: number;
      }
    ) => {
      if (!secretStore) return { ok: false, error: 'Хранилище секретов не инициализировано.' };
      if (!isSafeHttpsOrLocalUrl(req.endpoint)) {
        return {
          ok: false,
          error: 'Разрешены только HTTPS-адреса или локальный сервер (localhost / 127.0.0.1).',
        };
      }

      const id = account(req.provider, req.endpoint);
      const limits = grants.get(id);
      const tokens = Math.min(1024, Math.max(1, Math.floor(req.maxTokens)));
      if (!limits || !Number.isFinite(tokens) || typeof req.prompt !== 'string' || req.prompt.length > 64000) return { ok: false, error: 'Нет разрешения для адреса или превышен размер запроса.' };
      const allowance = (Buffer.byteLength(req.prompt) + tokens + 256) * 0.5 / 1e6;
      if (requestsUsed >= limits.requests || estimatedCost + reserved + allowance > limits.cost) return { ok: false, error: 'Достигнут лимит сеанса.' };
      const apiKey = secretStore.getSecret(id) || '';
      requestsUsed++;
      reserved += allowance;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(30_000, req.timeoutMs || 15_000));

      try {
        const response = await fetch(req.endpoint, {
          method: 'POST',
          redirect: 'error',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
          body: JSON.stringify({
            model: req.model,
            messages: [
              {
                role: 'system',
                content:
                  'Ты ИИ-ученик в научной лаборатории. Опирайся только на переданные измерения и источники. Явно разделяй факты и гипотезы.',
              },
              { role: 'user', content: req.prompt },
            ],
            max_tokens: tokens,
            temperature: 0.2,
          }),
        });

        if (!response.ok) {
          secretStore.appendAudit({
            timestamp: new Date().toISOString(),
            provider: req.provider,
            endpoint: req.endpoint,
            status: `HTTP_${response.status}`,
          });
          return { ok: false, error: `Провайдер вернул ошибку HTTP ${response.status}` };
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('Пустой ответ.');
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.length;
          if (size > 1024 * 1024) { controller.abort(); throw new Error('Превышен размер ответа.'); }
          chunks.push(part.value);
        }
        const data = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { total_tokens?: number };
        };
        const text = data.choices?.[0]?.message?.content ?? 'Пустой ответ модели.';
        if (typeof text !== 'string') throw new Error('Неверный формат ответа.');
        const tokensUsed = Math.max(0, Number(data.usage?.total_tokens) || Math.ceil((text.length + req.prompt.length) / 4));
        estimatedCost += tokensUsed * 0.5 / 1e6;

        secretStore.appendAudit({
          timestamp: new Date().toISOString(),
          provider: req.provider,
          endpoint: req.endpoint,
          status: 'OK',
          tokens: tokensUsed,
        });

        return {
          ok: true,
          text,
          tokensUsed,
          estimatedCostUsd: Number(((tokensUsed / 1_000_000) * 0.5).toFixed(6)),
        };
      } catch (err) {
        clearTimeout(timer);
        const msg = err instanceof Error ? err.message : String(err);
        secretStore.appendAudit({
          timestamp: new Date().toISOString(),
          provider: req.provider,
          endpoint: req.endpoint,
          status: 'ERROR',
        });
        return { ok: false, error: `Сетевой запрос не выполнен: ${msg}` };
      } finally { reserved -= allowance; clearTimeout(timer); }
    }
  );

  const smokeTestMode = process.argv.includes('--smoke-test');
  createWindow(smokeTestMode);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      const smokeTestMode = process.argv.includes('--smoke-test');
  createWindow(smokeTestMode);
    }
  });
});

app.on('window-all-closed', () => {
  db?.close();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
