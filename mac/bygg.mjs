// Kjøres på en Mac (se .github/workflows/mac.yml): lager mac/ut/Bandy27-mac.dmg av filene i mac/app.
// Én app for både Apple- og Intel-Mac. Den signeres uten Apple-konto (ad hoc). Uten den signaturen sier Mac-en at appen
// er «skadet» og nekter helt. Med den kan spilleren velge «Åpne likevel» i Systeminnstillinger.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const her = import.meta.dirname, ut = path.join(her, 'ut'), verktøy = path.join(her, 'verktoy'), prøve = path.join(her, 'prove');
const kjør = (p, ...a) => execFileSync(p, a, { stdio: ['ignore', 'inherit', 'inherit'] });
const les = (p, ...a) => execFileSync(p, a, { encoding: 'utf8' }).trim();
for (const m of [ut, verktøy, prøve]) fs.mkdirSync(m, { recursive: true });

// Ikonet i alle størrelser
const ikoner = path.join(ut, 'ikon.iconset');
fs.mkdirSync(ikoner, { recursive: true });
for (const n of [16, 32, 128, 256, 512]) for (const x of [1, 2]) kjør('sips', '-z', String(n * x), String(n * x), path.join(her, 'ikon.png'), '--out', path.join(ikoner, `icon_${n}x${n}${x === 2 ? '@2x' : ''}.png`));
kjør('iconutil', '-c', 'icns', ikoner, '-o', path.join(ut, 'ikon.icns'));

fs.writeFileSync(path.join(verktøy, 'package.json'), '{"private":true}');
kjør('npm', 'install', '--prefix', verktøy, '--no-audit', '--no-fund', '@electron/packager@20.3.1');
const { packager } = await import(pathToFileURL(createRequire(path.join(verktøy, 'package.json')).resolve('@electron/packager')).href);
const [mappe] = await packager({
  dir: path.join(her, 'app'), out: ut, overwrite: true, platform: 'darwin', arch: 'universal', electronVersion: '45.8.2',
  name: 'Bandy 27', executableName: 'Bandy 27', icon: path.join(ut, 'ikon.icns'), asar: true, prune: false, quiet: true,
  appBundleId: 'no.bandy27.spill', appCategoryType: 'public.app-category.sports-games', extendInfo: { CFBundleDevelopmentRegion: 'nb' },
});
const app = path.join(mappe, 'Bandy 27.app');

// Språkfilene til Chromium trengs ikke: spillet er på norsk
for (const m of ['Contents/Resources', 'Contents/Frameworks/Electron Framework.framework/Versions/A/Resources']) {
  for (const f of fs.readdirSync(path.join(app, m))) if (f.endsWith('.lproj') && !/^(nb|en)([_.-]|$)/.test(f)) fs.rmSync(path.join(app, m, f), { recursive: true });
}
kjør('codesign', '--force', '--deep', '--sign', '-', app);
kjør('codesign', '--verify', '--deep', '--strict', '--verbose=2', app);

// Diskbildet: appen, og en snarvei til Programmer å dra den over i
const innhold = path.join(ut, 'innhold'), dmg = path.join(ut, 'Bandy27-mac.dmg');
fs.rmSync(innhold, { recursive: true, force: true });
fs.mkdirSync(innhold);
kjør('ditto', app, path.join(innhold, 'Bandy 27.app'));
fs.symlinkSync('/Applications', path.join(innhold, 'Programmer'));
for (let i = 1; ; i++) {
  try { kjør('hdiutil', 'create', '-volname', 'Bandy 27', '-srcfolder', innhold, '-ov', '-format', 'ULFO', dmg); break; }
  catch (e) { if (i === 4) throw e; await new Promise((r) => setTimeout(r, 5000)); } // «Resource busy» går som regel over
}
const info = (k) => les('/usr/libexec/PlistBuddy', '-c', `Print :${k}`, path.join(app, 'Contents/Info.plist'));
const linjer = [`dmg: ${Math.round(fs.statSync(dmg).size / 1e6)} MB`, `krever macOS ${info('LSMinimumSystemVersion')}`, `typer: ${les('lipo', '-archs', path.join(app, 'Contents/MacOS/Bandy 27'))}`];
fs.writeFileSync(path.join(prøve, 'bygg.txt'), linjer.join('\n') + '\n');
console.log(`::notice title=Bygg::${linjer.join(' | ')}`);
