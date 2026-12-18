// Oushodh Clinic desktop app.
// A secure desktop shell for the Oushodh Clinic hospital system: it connects to the hospital's own
// Oushodh Clinic server (or the Oushodh demo server), keeps the session, prints slips and prescriptions,
// works with the microphone for the Aura voice assistant, and shows a clear offline screen that
// reconnects by itself when the network returns.
const { app, BrowserWindow, Menu, shell, ipcMain, dialog, session, net } = require('electron');
const path = require('path');
const fs = require('fs');

const DEMO_SERVER = 'https://oushodh-clinic.vercel.app';
const WEBSITE = 'https://oushodh-bd.vercel.app/#/clinic';
const CONFIG_FILE = () => path.join(app.getPath('userData'), 'config.json');

let win = null;
let config = { serverUrl: '', lastPath: '/login' };
let retryTimer = null;

function loadConfig() {
  try { config = { ...config, ...JSON.parse(fs.readFileSync(CONFIG_FILE(), 'utf8')) }; } catch { /* first run */ }
}
function saveConfig() {
  fs.mkdirSync(path.dirname(CONFIG_FILE()), { recursive: true });
  fs.writeFileSync(CONFIG_FILE(), JSON.stringify(config, null, 2));
}

function normalizeUrl(raw) {
  let u = String(raw || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = (/^(localhost|127\.|192\.168\.|10\.|172\.)/.test(u) ? 'http://' : 'https://') + u;
  try { const p = new URL(u); return p.origin; } catch { return ''; }
}

function serverOrigin() { return normalizeUrl(config.serverUrl); }

// Checks that a server answers and looks like Oushodh Clinic (its login page loads).
async function probe(origin) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    try {
      const req = net.request({ url: origin + '/login', method: 'GET', redirect: 'follow' });
      const t = setTimeout(() => { req.abort(); finish({ ok: false, reason: 'timeout' }); }, 12000);
      req.on('response', (res) => { clearTimeout(t); finish({ ok: res.statusCode < 500, status: res.statusCode }); res.on('data', () => {}); });
      req.on('error', (e) => { clearTimeout(t); finish({ ok: false, reason: e.message }); });
      req.end();
    } catch (e) { finish({ ok: false, reason: e.message }); }
  });
}

function localPage(name, query = {}) {
  return win.loadFile(path.join(__dirname, name), { query });
}

function openServer(p) {
  const origin = serverOrigin();
  if (!origin) return localPage('setup.html');
  clearTimeout(retryTimer);
  win.loadURL(origin + (p || config.lastPath || '/login'));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 980, minHeight: 640,
    title: 'Oushodh Clinic', icon: path.join(__dirname, 'icon.png'), show: false,
    backgroundColor: '#f6faf9', autoHideMenuBar: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  win.once('ready-to-show', () => { win.show(); win.maximize(); });

  // Remember where the user was, so the app reopens on the same screen.
  win.webContents.on('did-navigate', (_e, url) => {
    const origin = serverOrigin();
    if (origin && url.startsWith(origin)) { config.lastPath = url.slice(origin.length) || '/'; saveConfig(); }
  });
  win.webContents.on('did-navigate-in-page', (_e, url) => {
    const origin = serverOrigin();
    if (origin && url.startsWith(origin)) { config.lastPath = url.slice(origin.length) || '/'; saveConfig(); }
  });

  // Network or server down: show the offline screen and keep retrying.
  win.webContents.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (!isMain || code === -3 /* aborted by a new navigation */) return;
    if (url.startsWith('file:')) return;
    localPage('offline.html', { server: serverOrigin(), reason: desc || String(code) });
  });

  // Links to other sites (maps, payment pages opened as a new window, the Oushodh website) open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    const origin = serverOrigin();
    if (origin && url.startsWith(origin)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 900, height: 1000, autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png') } };
    }
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    const origin = serverOrigin();
    if (url.startsWith('file:')) return;
    // Payment gateways (SSLCommerz) and auth redirects must stay inside the app window.
    const inApp = (origin && url.startsWith(origin)) || /sslcommerz\.com|supabase\.co/i.test(url);
    if (!inApp) { e.preventDefault(); shell.openExternal(url); }
  });

  if (serverOrigin()) openServer(); else localPage('setup.html');
}

function buildMenu() {
  const template = [
    { label: 'File', submenu: [
      { label: 'Home screen', accelerator: 'Alt+Home', click: () => openServer('/dashboard') },
      { label: 'Print…', accelerator: 'CmdOrCtrl+P', click: () => win && win.webContents.print({ printBackground: true }) },
      { label: 'Save page as PDF…', accelerator: 'CmdOrCtrl+Shift+S', click: savePdf },
      { type: 'separator' },
      { label: 'Change hospital server…', click: () => localPage('setup.html', { current: serverOrigin() }) },
      { type: 'separator' },
      { role: 'quit', label: 'Exit' },
    ] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [
      { label: 'Back', accelerator: 'Alt+Left', click: () => win.webContents.navigationHistory.canGoBack() && win.webContents.navigationHistory.goBack() },
      { label: 'Forward', accelerator: 'Alt+Right', click: () => win.webContents.navigationHistory.canGoForward() && win.webContents.navigationHistory.goForward() },
      { role: 'reload', label: 'Refresh' },
      { type: 'separator' },
      { role: 'zoomIn', label: 'Larger text' }, { role: 'zoomOut', label: 'Smaller text' }, { role: 'resetZoom', label: 'Normal size' },
      { type: 'separator' },
      { role: 'togglefullscreen', label: 'Full screen (queue display / TV)' },
    ] },
    { label: 'Help', submenu: [
      { label: 'Oushodh website', click: () => shell.openExternal(WEBSITE) },
      { label: 'Medicine search (Oushodh)', click: () => shell.openExternal('https://oushodh-bd.vercel.app/') },
      { type: 'separator' },
      { label: 'About Oushodh Clinic', click: () => dialog.showMessageBox(win, {
        type: 'info', title: 'About Oushodh Clinic', icon: path.join(__dirname, 'icon.png'),
        message: `Oushodh Clinic ${app.getVersion()}`,
        detail: `Hospital and clinic management system.\nঔষধ ক্লিনিক: হাসপাতাল ও ক্লিনিক ব্যবস্থাপনা সফটওয়্যার।\n\nServer: ${serverOrigin() || 'not set'}\n\n© 2026 Oushodh`,
      }) },
    ] },
  ];
  if (!app.isPackaged) template[2].submenu.push({ type: 'separator' }, { role: 'toggleDevTools' });
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function savePdf() {
  if (!win) return;
  const { filePath, canceled } = await dialog.showSaveDialog(win, { title: 'Save as PDF', defaultPath: 'oushodh-clinic.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (canceled || !filePath) return;
  const data = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
  fs.writeFileSync(filePath, data);
  shell.showItemInFolder(filePath);
}

// Setup and offline screens talk to the main process through the preload bridge.
ipcMain.handle('oc:get', () => ({ serverUrl: serverOrigin(), demo: DEMO_SERVER, version: app.getVersion() }));
ipcMain.handle('oc:test', async (_e, raw) => {
  const origin = normalizeUrl(raw);
  if (!origin) return { ok: false, reason: 'invalid address' };
  return { origin, ...(await probe(origin)) };
});
ipcMain.handle('oc:connect', async (_e, raw) => {
  const origin = normalizeUrl(raw);
  if (!origin) return { ok: false, reason: 'invalid address' };
  config.serverUrl = origin; config.lastPath = '/login'; saveConfig();
  openServer('/login');
  return { ok: true };
});
ipcMain.handle('oc:retry', () => { openServer(); return true; });
ipcMain.handle('oc:website', () => shell.openExternal(WEBSITE));

const single = app.requestSingleInstanceLock();
if (!single) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    loadConfig();
    // Microphone for Aura voice and voice feedback; notifications for queue alerts. Only for the hospital server.
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
      const origin = serverOrigin();
      const url = wc.getURL();
      cb(Boolean(origin && url.startsWith(origin) && ['media', 'notifications', 'clipboard-sanitized-write', 'fullscreen'].includes(permission)));
    });
    buildMenu();
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
