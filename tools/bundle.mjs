// Build step: packs source/ (page, themes, realism, images), vendor/three.module.js and sounds/ into one self-contained
// index.html at the top of the repository. That file is what GitHub Pages serves; it also opens by double-clicking.
//   node tools/bundle.mjs      (Node 18+; npx fetches esbuild 0.24.0 the first time)
import { readFileSync, writeFileSync, mkdtempSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const src = readFileSync('source/index.html', 'utf8'), open = '<script type="module">', a = src.indexOf(open), b = src.indexOf('</script>', a);
if (a < 0 || b < 0) throw new Error('module script not found');
const swap = (text, from, to, where) => { if (text.split(from).length !== 2) throw new Error('expected exactly one "' + from + '" in ' + where); return text.replace(from, () => to); };
const tmp = mkdtempSync(join(tmpdir(), 'soma-'));
try {
  cpSync('source', join(tmp, 'source'), { recursive: true }); cpSync('vendor', join(tmp, 'vendor'), { recursive: true });
  const sounds = {}, images = {};
  for (const n of ['ambience_forest', 'fountain_water', 'bird_left', 'bird_right', 'breeze', 'wind_chimes']) for (const ext of ['ogg', 'mp3']) sounds[n + '.' + ext] = readFileSync('sounds/' + n + '.' + ext, 'base64');
  for (const f of readdirSync('source/assets').sort()) images[f.replace(/\.(webp|bin)$/, '')] = readFileSync('source/assets/' + f, 'base64');
  const entry = join(tmp, 'source', '__entry.js'), assets = join(tmp, 'source', 'realism', 'assets.js'), out = join(tmp, 'bundle.js');
  writeFileSync(entry, swap(src.slice(a + open.length, b), 'const embeddedAudio = null;', 'const embeddedAudio = ' + JSON.stringify(sounds) + ';', 'source/index.html'));
  writeFileSync(assets, swap(readFileSync(assets, 'utf8'), 'const EMBEDDED = null;', 'const EMBEDDED = ' + JSON.stringify(images) + ';', 'source/realism/assets.js'));
  execFileSync('npx', ['--yes', 'esbuild@0.24.0', entry, '--bundle', '--format=esm', '--minify-syntax', `--outfile=${out}`, '--log-level=warning'], { stdio: 'inherit' });
  const js = readFileSync(out, 'utf8').replace(/<\/script/gi, '<\\/script');
  writeFileSync('index.html', src.slice(0, a + open.length) + '\n' + js + src.slice(b));
  console.log('index.html written: ' + (js.length / 1048576).toFixed(1) + ' MB');
} finally { rmSync(tmp, { recursive: true, force: true }); }
