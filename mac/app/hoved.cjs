// Bandy 27 som egen app for Windows og Mac. Viser spillet i et eget vindu, uten nettleser. Spillet ligger i mappa «spill»,
// og nyere utgaver hentes fra nettsiden når appen starter (oppdatering.cjs).
const { app, BrowserWindow, Menu, ipcMain, net, protocol, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const { Oppdatering } = require('./oppdatering.cjs');
const { motor } = require('./package.json');

// Til prøving: --kilde=http://127.0.0.1:1234 henter oppdateringer fra denne maskinen i stedet
const KILDE = process.argv.map((a) => a.match(/^--kilde=(http:\/\/127\.0\.0\.1:\d+)$/)?.[1]).find(Boolean) ?? 'https://bandy27.netlify.app';
const KLAR = 25_000; // ms før en hentet versjon som ikke kommer i gang, byttes med den som fulgte med
const MAC = process.platform === 'darwin';
let rot = path.join(__dirname, 'spill');
const TYPER = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
// Fast adresse, så sesong, taster og valg ligger på samme sted hver gang
const START = 'bandy://spill/index.html';
protocol.registerSchemesAsPrivileged([{ scheme: 'bandy', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // menymusikken starter med en gang
app.commandLine.appendSwitch('force_high_performance_gpu'); // bruk skjermkortet hvis maskinen har to

let vindu = null, oppdatering = null, vakt = null;
async function åpne() {
  const iVindu = process.argv.includes('--vindu');
  vindu = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 540, useContentSize: true,
    fullscreen: !iVindu, backgroundColor: '#0a0e18', title: 'Bandy 27', show: false,
    webPreferences: { preload: path.join(__dirname, 'bro.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  vindu.once('ready-to-show', () => vindu.show());
  vindu.webContents.on('before-input-event', (e, t) => {
    if (t.type !== 'keyDown' || t.isAutoRepeat) return;
    if (t.key === 'F11' || (t.key === 'Enter' && t.alt)) { vindu.setFullScreen(!vindu.isFullScreen()); e.preventDefault(); }
  });
  // Lenker ut av spillet åpnes i nettleseren, aldri i spillvinduet
  const ut = (url) => { if (/^https?:/.test(url)) shell.openExternal(url); };
  vindu.webContents.setWindowOpenHandler(({ url }) => { ut(url); return { action: 'deny' }; });
  vindu.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('bandy://spill/')) { e.preventDefault(); ut(url); } });
  await vindu.loadURL('bandy://app/oppstart.html').catch(() => {});
  rot = await oppdatering.finn((andel) => { if (!vindu.isDestroyed()) vindu.webContents.executeJavaScript(`vis(${Number(andel)})`).catch(() => {}); });
  if (vindu.isDestroyed()) return;
  if (oppdatering.nr) {
    vakt = setTimeout(tilInnebygd, KLAR);
    vindu.webContents.on('render-process-gone', () => { if (vakt) tilInnebygd(); });
  }
  vindu.loadURL(START).catch(() => { if (vakt) tilInnebygd(); });
}

// Den hentede versjonen kom ikke i gang: bruk den som fulgte med appen
function tilInnebygd() {
  clearTimeout(vakt); vakt = null;
  rot = oppdatering.forkast();
  if (vindu.isDestroyed()) return;
  vindu.webContents.session.clearCache().catch(() => {}).then(() => { if (!vindu.isDestroyed()) vindu.loadURL(START, { extraHeaders: 'pragma: no-cache\n' }).catch(() => {}); });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (vindu) { if (vindu.isMinimized()) vindu.restore(); vindu.focus(); } });
  app.whenReady().then(() => {
    // Windows har ingen menylinje i spillet. På Mac må den finnes, ellers virker ikke ⌘Q og ⌃⌘F.
    Menu.setApplicationMenu(!MAC ? null : Menu.buildFromTemplate([
      { label: 'Bandy 27', submenu: [{ role: 'about', label: 'Om Bandy 27' }, { type: 'separator' }, { role: 'hide', label: 'Skjul Bandy 27' }, { role: 'hideOthers', label: 'Skjul andre' }, { type: 'separator' }, { role: 'quit', label: 'Avslutt Bandy 27' }] },
      { label: 'Vindu', submenu: [{ role: 'togglefullscreen', label: 'Fullskjerm av/på', accelerator: 'Ctrl+Cmd+F' }, { role: 'minimize', label: 'Minimer' }] },
    ]));
    // no-store: versjonene deler adresse, så vinduet må ikke bruke en fil det husker fra en annen versjon
    protocol.handle('bandy', async (req) => {
      const url = new URL(req.url);
      const mappe = rot, fil = url.host === 'app' ? path.join(__dirname, 'oppstart.html') : path.normalize(path.join(mappe, decodeURIComponent(url.pathname)));
      if (url.host !== 'app' && !fil.startsWith(mappe + path.sep)) return new Response('Ikke tilgang', { status: 403 });
      try { return new Response(await fs.readFile(fil), { headers: { 'content-type': TYPER[path.extname(fil)] ?? 'application/octet-stream', 'cache-control': 'no-store' } }); }
      catch { return new Response('Finnes ikke', { status: 404 }); }
    });
    // Skjul vinduet med en gang, skriv lagrede valg til disk, og avslutt uten å vente på Chromium
    ipcMain.on('avslutt', () => { vindu?.hide(); vindu?.webContents.session.flushStorageData(); setTimeout(() => app.exit(0), 500); });
    ipcMain.on('klar', () => { clearTimeout(vakt); vakt = null; oppdatering.klar(); });
    ipcMain.handle('info', () => oppdatering.info);
    oppdatering = new Oppdatering({ medfølger: rot, lager: path.join(app.getPath('userData'), 'spillversjoner'), kilde: KILDE, motor, hent: (url, valg) => net.fetch(url, valg) });
    åpne();
  });
  app.on('window-all-closed', () => app.quit());
}
