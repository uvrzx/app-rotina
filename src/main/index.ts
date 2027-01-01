import { readFileSync, writeFileSync } from 'node:fs';
import { join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, net, Notification, protocol, screen, session, shell, Tray,
  type IpcMainInvokeEvent, type Rectangle,
} from 'electron';
import type { Bridge, DesktopSettings, ThemeChoice } from '../shared/bridge';
import { DataFile } from './dataFile';
import { logError } from './log';
import { IS_TRIAL, openTrial } from './trial';

const ORIGIN = 'app://rotina';
const RENDERER_DIR = join(import.meta.dirname, '../renderer');
const DEV_URL = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL'];
const TITLE_BAR = {
  light: { color: '#00000000', symbolColor: '#17141f', height: 44 },
  dark: { color: '#00000000', symbolColor: '#fff9f0', height: 44 },
} as const;
const CSP = [
  "default-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: https://a.espncdn.com",
  "connect-src 'self' https://site.api.espn.com", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

// Testes automatizados e a janela de teste usam uma pasta descartável em vez dos dados reais.
if (process.env['ROTINA_DATA_DIR']) app.setPath('userData', process.env['ROTINA_DATA_DIR']);

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
app.setAppUserModelId('com.uvrzx.rotina');

let window: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
/** maximize() também mostra a janela: numa partida escondida ele espera a primeira exibição. */
let maximizeOnShow = false;
const dataFile = new DataFile(app.getPath('userData'));
const prefsPath = join(app.getPath('userData'), 'programa.json');
interface Prefs { closeToTray: boolean; theme: ThemeChoice; trayHintShown: boolean; bounds?: Rectangle; maximized?: boolean }
const prefs: Prefs = { closeToTray: true, theme: 'dark', trayHintShown: false };
const asTheme = (value: unknown): ThemeChoice => (value === 'light' || value === 'dark' ? value : 'system');

function readPrefs(): void {
  try {
    Object.assign(prefs, JSON.parse(readFileSync(prefsPath, 'utf8')));
  } catch { /* primeira execução ou arquivo ilegível: ficam os padrões */ }
}

function writePrefs(): void {
  try {
    writeFileSync(prefsPath, JSON.stringify(prefs));
  } catch (error) {
    logError('preferências', error);
  }
}

function resource(name: string): string {
  return join(app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'resources'), name);
}

function showWindow(): void {
  if (!window) return;
  if (maximizeOnShow) window.maximize();
  maximizeOnShow = false;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

function visibleBounds(): Partial<Rectangle> {
  const saved = prefs.bounds;
  if (!saved) return {};
  const area = screen.getDisplayMatching(saved).workArea;
  const onScreen = saved.x < area.x + area.width - 80 && saved.x + saved.width > area.x + 80
    && saved.y >= area.y && saved.y < area.y + area.height - 80;
  return onScreen ? saved : { width: saved.width, height: saved.height };
}

/** Só na primeira vez: sem isso parece que fechar a janela não fechou o programa. */
function explainTray(): void {
  if (prefs.trayHintShown) return;
  prefs.trayHintShown = true;
  writePrefs();
  const hint = new Notification({ title: 'O Rotina continua aberto', body: 'Os lembretes seguem ativos. Para sair, use o ícone perto do relógio.' });
  hint.on('click', showWindow);
  hint.show();
}

const titleBar = () => TITLE_BAR[nativeTheme.shouldUseDarkColors ? 'dark' : 'light'];

function createWindow(): void {
  window = new BrowserWindow({
    width: 1320, height: 860, ...visibleBounds(),
    minWidth: 720, minHeight: 520,
    show: false,
    title: 'Rotina',
    icon: resource('icon.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0c0c0f' : '#f3f2f8',
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBar(),
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      // Os lembretes continuam no horário com a janela escondida na bandeja.
      backgroundThrottling: false,
      spellcheck: false,
    },
  });
  maximizeOnShow = prefs.maximized === true;

  window.once('ready-to-show', () => {
    if (!process.argv.includes('--escondido')) showWindow();
  });
  window.on('close', (event) => {
    if (!window) return;
    prefs.bounds = window.getNormalBounds();
    prefs.maximized = maximizeOnShow || window.isMaximized();
    writePrefs();
    if (!quitting && prefs.closeToTray) {
      event.preventDefault();
      window.hide();
      explainTray();
    }
  });
  window.on('closed', () => { window = null; });
  window.webContents.on('render-process-gone', (_event, details) => {
    logError('janela', `processo encerrado: ${details.reason}`);
    if (details.reason !== 'clean-exit') window?.reload();
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Recarregar a própria tela pode; sair dela, não.
  window.webContents.on('will-navigate', (event) => {
    if (event.url.split('#')[0] !== window?.webContents.getURL().split('#')[0]) event.preventDefault();
  });

  window.loadURL(DEV_URL ?? `${ORIGIN}/index.html`).catch((error: unknown) => logError('abrir janela', error));
}

function createTray(): void {
  tray = new Tray(resource('tray.png'));
  tray.setToolTip('Rotina');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Rotina', click: showWindow },
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() },
  ]));
  tray.on('click', showWindow);
}

function serveRenderer(): void {
  protocol.handle('app', async (request) => {
    const { host, pathname } = new URL(request.url);
    const file = normalize(join(RENDERER_DIR, decodeURIComponent(pathname)));
    if (host !== 'rotina' || !file.startsWith(RENDERER_DIR + sep)) return new Response(null, { status: 404 });
    const response = await net.fetch(pathToFileURL(file).toString());
    const headers = new Headers(response.headers);
    headers.set('Content-Security-Policy', CSP);
    return new Response(response.body, { status: response.status, headers });
  });
}

type Handlers = { [K in keyof Bridge]: (...args: unknown[]) => ReturnType<Bridge[K]> | Awaited<ReturnType<Bridge[K]>> };

function parseSettings(value: unknown): DesktopSettings {
  const { openAtLogin, closeToTray } = (value ?? {}) as Record<string, unknown>;
  if (typeof openAtLogin !== 'boolean' || typeof closeToTray !== 'boolean') throw new TypeError('Preferências inválidas');
  return { openAtLogin, closeToTray };
}

const handlers: Handlers = {
  load: () => dataFile.load(),
  save: (json) => dataFile.save(String(json)),
  getSettings: () => ({
    openAtLogin: app.getLoginItemSettings({ args: ['--escondido'] }).openAtLogin,
    closeToTray: prefs.closeToTray,
    version: app.getVersion(),
    dataDir: dataFile.dir,
    trial: IS_TRIAL,
  }),
  setSettings: (value) => {
    const settings = parseSettings(value);
    prefs.closeToTray = settings.closeToTray;
    writePrefs();
    // O início com o Windows é do programa de verdade, não da janela de teste.
    if (!IS_TRIAL) app.setLoginItemSettings({ openAtLogin: settings.openAtLogin, args: ['--escondido'] });
  },
  openDataFolder: async () => {
    const failure = await shell.openPath(dataFile.dir);
    if (failure) throw new Error(failure);
  },
  openTrial,
  setTheme: (theme) => {
    const choice = asTheme(theme);
    nativeTheme.themeSource = choice;
    if (choice !== prefs.theme) {
      prefs.theme = choice;
      writePrefs();
    }
  },
  showWindow,
  reportError: (message) => logError('tela', String(message).slice(0, 5000)),
};

function registerIpc(): void {
  const allowedOrigin = DEV_URL ? new URL(DEV_URL).origin : ORIGIN;
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]) => {
      if (!event.senderFrame?.url.startsWith(`${allowedOrigin}/`)) throw new Error('Origem não autorizada');
      try {
        return await handler(...args);
      } catch (error) {
        logError(channel, error);
        throw error;
      }
    });
  }
}

/** Mantém copiar/colar, zoom e tela cheia; a barra em si não aparece. */
function createMenu(): void {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'editMenu' },
    { label: 'Exibir', submenu: [
      { role: 'zoomIn', accelerator: 'CommandOrControl+=' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
      { role: 'togglefullscreen' },
      ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' } as const, { role: 'reload' } as const]),
    ] },
  ]));
}

function crash(error: unknown): void {
  logError('erro fatal', error);
  dialog.showErrorBox('O Rotina precisou fechar', `Seus dados estão salvos em ${dataFile.dir}.\n\nDetalhes em erros.log.`);
  dataFile.flush().catch(() => undefined).finally(() => app.exit(1));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  process.on('uncaughtException', crash);
  process.on('unhandledRejection', crash);

  app.on('second-instance', showWindow);
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (event) => {
    if (quitting) return;
    quitting = true;
    event.preventDefault();
    dataFile.flush().catch((error: unknown) => logError('gravar ao sair', error)).finally(() => app.quit());
  });

  app.whenReady().then(() => {
    readPrefs();
    nativeTheme.themeSource = asTheme(prefs.theme);
    nativeTheme.on('updated', () => { if (process.platform !== 'darwin') window?.setTitleBarOverlay(titleBar()); });
    session.defaultSession.setPermissionRequestHandler((_contents, permission, allow) => allow(permission === 'notifications' || (permission as string) === 'screen-wake-lock'));
    // O cache da ESPN às vezes devolve a resposta sem a liberação que o navegador exige, e a tela ficaria sem dados por minutos.
    session.defaultSession.webRequest.onHeadersReceived({ urls: ['https://site.api.espn.com/*'] }, ({ responseHeaders = {} }, done) => {
      const others = Object.entries(responseHeaders).filter(([name]) => name.toLowerCase() !== 'access-control-allow-origin');
      done({ responseHeaders: { ...Object.fromEntries(others), 'access-control-allow-origin': ['*'] } });
    });
    serveRenderer();
    registerIpc();
    createMenu();
    createWindow();
    createTray();
  }).catch(crash);
}
