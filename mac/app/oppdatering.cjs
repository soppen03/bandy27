// Automatisk oppdatering. Selve spillet er bare vel 1 MB, så appen henter nye spillfiler fra nettsiden når den
// starter, og bruker dem i stedet for dem som fulgte med. Motoren (Electron og filene her i app/) byttes ikke
// slik. Trenger en ny versjon en nyere motor, sier appen fra, og spilleren laster ned installasjonsfilen på nytt.
//
// Nettsiden har versjon.json: { nr, motor, filer: [{ sti, bytes, sha256 }] } (lages av vite.config.js).
// Filene hentes fra filer/<sha256>.bin, ikke fra de vanlige adressene: Netlify skriver om lenker i HTML-filer.
// Uten nett, eller hvis noe går galt, starter spillet med den versjonen som allerede ligger på maskinen.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const SJEKK = 3000, HENT = 15_000; // ms: hvor lenge oppstarten kan vente på svar, og på selve nedlastingen
const MAKS = 60e6, FORSØK = 2;
const STI = /^(?:[\wæøåÆØÅ-][\wæøåÆØÅ.-]*\/)*[\wæøåÆØÅ-][\wæøåÆØÅ.-]*$/;

const hash = (data) => createHash('sha256').update(data).digest('hex');
const lesJson = (fil) => { try { return JSON.parse(fs.readFileSync(fil, 'utf8')); } catch { return null; } };

function gyldig(m) {
  return !!m && Number.isSafeInteger(m.nr) && m.nr > 0 && Number.isSafeInteger(m.motor) && Array.isArray(m.filer) && m.filer.length > 0 && m.filer.length <= 500
    && m.filer.every((f) => typeof f?.sti === 'string' && STI.test(f.sti) && /^[0-9a-f]{64}$/.test(f.sha256) && Number.isSafeInteger(f.bytes) && f.bytes >= 0)
    && m.filer.some((f) => f.sti === 'index.html') && m.filer.reduce((a, f) => a + f.bytes, 0) <= MAKS;
}

class Oppdatering {
  // medfølger: mappa med spillet som ligger i appen. lager: der hentede versjoner ligger. hent: fetch
  constructor({ medfølger, lager, kilde, motor, hent }) {
    Object.assign(this, { medfølger, lager, kilde, motor, hent });
    this.minne = path.join(lager, 'status.json');
    const s = lesJson(this.minne);
    // valgt: versjonen som sist ble hentet. prøver: startet uten å ha blitt klar ennå. dårlig: virket ikke
    this.status = { valgt: Number(s?.valgt) || 0, prøver: Number(s?.prøver) || 0, antall: Number(s?.antall) || 0, dårlig: Array.isArray(s?.dårlig) ? s.dårlig : [] };
    this.innebygd = lesJson(path.join(medfølger, 'versjon.json'))?.nr ?? 0;
    this.info = { nr: this.innebygd, oppdatert: false, nyApp: false, nett: false };
  }

  lagre() {
    fs.mkdirSync(this.lager, { recursive: true });
    fs.writeFileSync(this.minne + '.ny', JSON.stringify(this.status));
    fs.renameSync(this.minne + '.ny', this.minne);
  }

  mappe(nr) { return path.join(this.lager, String(nr)); }

  // Ligger hele versjonen her, uten skader?
  hel(nr) {
    const rot = this.mappe(nr), m = lesJson(path.join(rot, 'versjon.json'));
    if (!gyldig(m) || m.nr !== nr || m.motor > this.motor) return false;
    try { return m.filer.every((f) => hash(fs.readFileSync(path.join(rot, f.sti))) === f.sha256); } catch { return false; }
  }

  brukbar(nr) { return nr > this.innebygd && !this.status.dårlig.includes(nr); }

  // Finn mappa spillet skal startes fra. vis(andel) kalles bare når noe faktisk hentes.
  async finn(vis = () => {}) {
    const s = this.status;
    // Startet den hentede versjonen to ganger uten å bli klar, brukes den ikke mer
    if (s.prøver && s.antall >= FORSØK) this.forkast(s.prøver);
    let nr = 0, m = null;
    try {
      const svar = await this.hent(`${this.kilde}/versjon.json`, { cache: 'no-store', signal: AbortSignal.timeout(SJEKK) });
      if (svar.ok) m = await svar.json();
      if (gyldig(m)) this.info.nett = true; else m = null;
    } catch { m = null; }
    if (m && m.motor > this.motor) { this.info.nyApp = true; m = null; }
    if (m && !this.brukbar(m.nr)) m = null;
    try {
      if (m && this.hel(m.nr)) nr = m.nr;
      else if (m) { await this.last(m, vis); nr = m.nr; this.info.oppdatert = true; }
    } catch (e) { console.error('Oppdateringen ble ikke hentet:', e.message); }
    // Ingen ny versjon å hente: den som sist ble brukt, eller den som fulgte med
    if (!nr && this.brukbar(s.valgt) && this.hel(s.valgt)) nr = s.valgt;
    if (nr) {
      s.antall = s.prøver === nr ? s.antall + 1 : 1;
      s.prøver = s.valgt = nr;
      try { this.lagre(); this.rydd(nr); } catch (e) { console.error(e.message); }
    }
    this.nr = nr;
    this.info.nr = nr || this.innebygd;
    return nr ? this.mappe(nr) : this.medfølger;
  }

  async last(m, vis) {
    const ny = this.mappe(m.nr) + '.ny', tid = AbortSignal.timeout(HENT);
    fs.rmSync(ny, { recursive: true, force: true });
    // Filer som ikke er endret, tas fra det som allerede ligger på maskinen
    const her = new Map();
    for (const rot of [this.medfølger, this.mappe(this.status.valgt)]) for (const f of lesJson(path.join(rot, 'versjon.json'))?.filer ?? []) her.set(f.sha256, path.join(rot, f.sti));
    const alt = m.filer.reduce((a, f) => a + f.bytes, 0) || 1;
    let ferdig = 0;
    vis(0);
    const en = async (f) => {
      let data = null;
      if (her.has(f.sha256)) try { data = fs.readFileSync(her.get(f.sha256)); } catch { /* hentes i stedet */ }
      if (!data || hash(data) !== f.sha256) {
        const svar = await this.hent(`${this.kilde}/filer/${f.sha256}.bin`, { cache: 'no-store', signal: tid });
        if (!svar.ok) throw new Error(`${f.sti}: ${svar.status}`);
        data = Buffer.from(await svar.arrayBuffer());
        if (hash(data) !== f.sha256) throw new Error(`${f.sti}: feil innhold`);
      }
      const til = path.join(ny, f.sti);
      fs.mkdirSync(path.dirname(til), { recursive: true });
      fs.writeFileSync(til, data);
      vis((ferdig += f.bytes) / alt);
    };
    const kø = [...m.filer];
    try {
      await Promise.all(Array.from({ length: 4 }, async () => { while (kø.length) await en(kø.shift()); }));
      fs.writeFileSync(path.join(ny, 'versjon.json'), JSON.stringify(m));
      fs.rmSync(this.mappe(m.nr), { recursive: true, force: true });
      fs.renameSync(ny, this.mappe(m.nr));
    } catch (e) { kø.length = 0; fs.rmSync(ny, { recursive: true, force: true }); throw e; }
  }

  // Spillet er oppe og går: versjonen er god
  klar() {
    if (!this.status.prøver) return;
    this.status.prøver = this.status.antall = 0;
    try { this.lagre(); } catch (e) { console.error(e.message); }
  }

  // Versjonen virker ikke her. Returnerer mappa som fulgte med appen.
  forkast(nr = this.nr) {
    const s = this.status;
    if (nr) s.dårlig = [...new Set([...s.dårlig, nr])].slice(-20);
    s.prøver = s.antall = 0;
    if (s.valgt === nr) s.valgt = 0;
    try { this.lagre(); } catch (e) { console.error(e.message); }
    this.nr = 0;
    this.info.nr = this.innebygd; this.info.oppdatert = false;
    return this.medfølger;
  }

  // Bare versjonen i bruk beholdes. Sletter kun mapper dette har laget selv (tall, eventuelt .ny).
  rydd(nr) {
    for (const f of fs.readdirSync(this.lager)) if (/^\d+(\.ny)?$/.test(f) && f !== String(nr)) fs.rmSync(path.join(this.lager, f), { recursive: true, force: true });
  }
}

module.exports = { Oppdatering, gyldig };
