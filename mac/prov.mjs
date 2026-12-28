// Prøver spillet på en ekte Mac.  node prov.mjs app | safari
//   app:    starter appen, går gjennom menyen og inn i en kamp, og tar bilder
//   safari: åpner nettsiden i Safari, og lar Safari møte appen i en kamp på nett
// Lokalt på Windows: node mac/prov.mjs app "app/ferdig/Bandy 27-win32-x64/Bandy 27.exe"
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const her = import.meta.dirname, modus = process.argv[2], ut = path.join(her, 'prove'), vent = (ms) => new Promise((r) => setTimeout(r, ms));
const EXE = process.argv[3] ?? path.join(her, 'ut/Bandy 27-darwin-universal/Bandy 27.app/Contents/MacOS/Bandy 27'), SIDE = 'https://bandy27.netlify.app/';
fs.mkdirSync(ut, { recursive: true });
const logg = []; let feil = 0; const barn = [];
const skriv = (...a) => { console.log(...a); logg.push(a.join(' ')); };
const sjekk = (navn, bra, mer = '') => { if (!bra) feil++; skriv(bra ? 'ok  ' : 'FEIL', navn, mer); };
async function ferdig() {
  fs.writeFileSync(path.join(ut, `${modus}.txt`), logg.join('\n') + '\n');
  console.log(`::${feil ? 'error' : 'notice'} title=${modus}::${logg.join(' | ').replace(/\s+/g, ' ').slice(0, 3500)}`);
  for (const b of barn) b.kill();
  await vent(500);
  process.exit(feil ? 1 : 0);
}
setTimeout(() => { sjekk('ferdig i tide', false); ferdig(); }, 240_000).unref();
process.on('unhandledRejection', (e) => { sjekk('uventet stopp', false, String(e?.stack ?? e).slice(0, 400)); ferdig(); });

async function startApp(port) {
  const p = spawn(EXE, ['--vindu', '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'bandy-'))}`], { stdio: 'ignore' });
  barn.push(p);
  let m = null;
  for (let i = 0; i < 100 && !m; i++) { await vent(400); try { m = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page' && x.url.includes('spill/')); } catch { /* ikke oppe ennå */ } }
  if (!m) throw new Error('Appen åpnet ikke spillet');
  const ws = new WebSocket(m.webSocketDebuggerUrl), svar = {}; let id = 0;
  await new Promise((r) => { ws.onopen = r; });
  const x = { navn: 'app', feil: [] };
  ws.onmessage = (e) => { const d = JSON.parse(e.data); svar[d.id]?.(d); if (d.method === 'Runtime.exceptionThrown') x.feil.push(d.params.exceptionDetails.exception?.description?.slice(0, 200)); };
  const send = (method, params = {}) => new Promise((r) => { svar[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  x.js = async (kode) => (await send('Runtime.evaluate', { expression: `(() => { ${kode} })()`, returnByValue: true, awaitPromise: true, userGesture: true })).result.result?.value;
  x.bilde = async (n) => fs.writeFileSync(path.join(ut, `${n}.jpg`), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).result.data, 'base64'));
  await send('Runtime.enable');
  return x;
}

async function startSafari(url) {
  barn.push(spawn('safaridriver', ['-p', '4455'], { stdio: 'inherit' }));
  const kall = async (metode, sti, kropp) => {
    const r = await (await fetch(`http://127.0.0.1:4455${sti}`, { method: metode, headers: { 'content-type': 'application/json' }, body: kropp && JSON.stringify(kropp) })).json();
    if (r.value?.error) throw new Error(`Safari: ${r.value.error} ${r.value.message}`);
    return r.value;
  };
  await vent(2500);
  const økt = await kall('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }), s = `/session/${økt.sessionId}`;
  skriv('Safari', økt.capabilities.browserVersion);
  await kall('POST', `${s}/window/rect`, { width: 1280, height: 800 }).catch(() => {});
  await kall('POST', `${s}/url`, { url });
  return {
    navn: 'safari', feil: [],
    js: (kode) => kall('POST', `${s}/execute/sync`, { script: kode, args: [] }),
    klikk: () => kall('POST', `${s}/actions`, { actions: [{ type: 'pointer', id: 'mus', actions: [{ type: 'pointerMove', x: 5, y: 5 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }),
    bilde: async (n) => fs.writeFileSync(path.join(ut, `${n}.png`), Buffer.from(await kall('GET', `${s}/screenshot`), 'base64')),
    slutt: () => kall('DELETE', s).catch(() => {}),
  };
}

const til = async (x, uttrykk, ms = 20_000) => { for (let i = 0; i < ms / 250; i++) { if (await x.js(`return !!(${uttrykk})`)) return true; await vent(250); } return false; };
const tast = async (x, kode, n = 1) => {
  const tegn = kode.startsWith('Key') ? kode[3].toLowerCase() : kode.startsWith('Digit') ? kode[5] : kode;
  for (let i = 0; i < n; i++) { await x.js(`for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: '${kode}', key: '${tegn}', bubbles: true, cancelable: true }))`); await vent(200); }
};
const meny = (x) => x.js("return document.querySelector('#meny').innerText.replace(/\\s+/g, ' ')");
const klokke = (x) => x.js("return document.querySelector('#hud').innerText.match(/\\d\\d:\\d\\d/)?.[0] ?? ''");
const sek = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
async function tilMenyen(x) {
  sjekk(`${x.navn}: startskjermen`, await til(x, "document.querySelector('#meny')?.innerText.includes('ENTER')", 40_000));
  await vent(1500); await tast(x, 'Enter'); await vent(500);
}
// Alle hopper over innledningen til klokka går
async function tilSpill(...alle) {
  for (let i = 0; i < 40; i++) {
    if ((await Promise.all(alle.map(klokke))).every((t) => t && sek(t) > 1)) return true;
    for (const x of alle) await tast(x, 'KeyG');
    await vent(900);
  }
  return false;
}
const GRAFIKK = "const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : 'ingen'";
const STEMMER = "return speechSynthesis.getVoices().filter((v) => /^(nb|no|nn)/i.test(v.lang)).map((v) => v.name + ' ' + v.lang).join(', ') || 'ingen norske'";

const a = await startApp(9477);
if (modus === 'app') {
  await tilMenyen(a);
  const m = await meny(a);
  sjekk('hovedmenyen', /AVSLAG/.test(m) && /AVSLUTT/.test(m)); sjekk('ingen nedlastingsknapp i appen', !/LAST NED/.test(m));
  await a.bilde('app-meny');
  skriv('grafikk:', await a.js(GRAFIKK)); skriv('stemmer:', await a.js(STEMMER));
  await tast(a, 'Enter'); await vent(800); await a.bilde('app-lagvalg');
  for (let i = 0; i < 8 && !(await a.js("return document.querySelector('#meny').classList.contains('skjult')")); i++) { await tast(a, 'KeyG'); await vent(1500); }
  await vent(4000); await a.bilde('app-film');
  sjekk('kampen går', await tilSpill(a), await klokke(a));
  await vent(1500); await a.bilde('app-kamp');
  const n = await a.js("return new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 3000 ? requestAnimationFrame(f) : r(Math.round(n / 3)); }; f(); })");
  skriv('bilder i sekundet:', n);
} else {
  const s = await startSafari(SIDE);
  await tilMenyen(s);
  sjekk('LAST NED SPILLET i Safari', /LAST NED SPILLET/.test(await meny(s))); await s.bilde('safari-meny');
  skriv('grafikk:', await s.js(GRAFIKK)); skriv('stemmer:', await s.js(STEMMER));
  skriv('lyd uten klikk:', await s.js("return new (window.AudioContext || window.webkitAudioContext)().state"));
  await tast(s, 'ArrowUp'); await tast(s, 'Enter'); await vent(500); await s.bilde('safari-last-ned'); await tast(s, 'Escape');
  await tast(s, 'ArrowUp', 5); // fra siste valg og opp til SPILL PÅ NETT
  skriv('valgt:', await s.js("return document.querySelector('.valg.aktiv')?.innerText.split('\\n')[0] ?? ''"));
  await tilMenyen(a); await tast(a, 'ArrowDown', 2);
  await tast(s, 'Enter'); await tast(a, 'Enter'); await vent(500);
  await tast(s, 'ArrowDown'); await tast(s, 'Enter');
  await til(s, "document.querySelectorAll('.kodefelt span').length === 4");
  const kode = await s.js("return [...document.querySelectorAll('.kodefelt span')].map((x) => x.textContent).join('')"); skriv('kode', kode);
  await tast(a, 'ArrowDown', 2); await tast(a, 'Enter');
  for (const c of kode) await tast(a, (/\d/.test(c) ? 'Digit' : 'Key') + c);
  sjekk('Safari og appen møtes i lobbyen', await til(s, "document.querySelectorAll('.lagkort-stort .lagnavn').length === 2")); await vent(1000);
  await s.bilde('safari-lobby'); await tast(s, 'KeyG'); await tast(a, 'KeyG');
  sjekk('kampen starter hos begge', (await til(s, "document.querySelector('#meny').classList.contains('skjult')", 30_000)) && (await til(a, "document.querySelector('#meny').classList.contains('skjult')", 30_000)));
  await vent(3000); await s.bilde('safari-film');
  sjekk('kampen går', await tilSpill(s, a)); await vent(1500);
  const [x, y] = await Promise.all([klokke(s), klokke(a)]);
  sjekk('klokka går likt', Math.abs(sek(x) - sek(y)) <= 4, `${x} / ${y}`);
  await s.bilde('safari-kamp'); await a.bilde('app-mot-safari');
  await s.slutt();
}
sjekk('ingen feil i spillet', !a.feil.length, a.feil.join(' | '));
await ferdig();
