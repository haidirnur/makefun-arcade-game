// EMBER RING — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output and writes
// /output/dossier.json with the vendored make.fun library, so the sealed
// scorer can read the game, its screenshots and the dossier the judge sees.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: two runs over the same repository write the
// same bytes.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// rest refuse an entry the scorer would refuse, so a local run fails loudly
// here instead of silently at grading time.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  for (const line of listRefusals(out)) console.error(line);
  console.error(`dossier: ${err.message}`);
  process.exitCode = 1;
}

if (process.exitCode !== 1) {
  // Say what was handed in, so a local run shows the entry at a glance.
  const gameFiles = countFiles(join(out, 'game'));
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
    : [];
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log(`ember-ring: game/ ${gameFiles.count} files, ${gameFiles.bytes.toLocaleString('en-US')} bytes`);
  console.log(`ember-ring: screenshots/ ${shots.join(', ')}`);
  console.log(`ember-ring: dossier.json ${dossierBytes.toLocaleString('en-US')} bytes`);
}

/** Count the files and bytes under a directory, recursively. */
function countFiles(dir: string): { count: number; bytes: number } {
  let count = 0;
  let bytes = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (lstatSync(path).isDirectory()) {
      const sub = countFiles(path);
      count += sub.count;
      bytes += sub.bytes;
    } else {
      count += 1;
      bytes += statSync(path).size;
    }
  }
  return { count, bytes };
}

/**
 * Every refusal buildDossier would make of the copied tree, one line each.
 * buildDossier stops at its first refusal; this lists them all, so one run
 * shows everything to fix. It reads only directory listings, file sizes and
 * each screenshot's first bytes.
 */
function listRefusals(root: string): string[] {
  const found: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const walk = (dir: string, rel: string): string[] => {
    const entries: string[] = [];
    for (const name of readdirSync(dir)) {
      const childRel = rel ? `${rel}/${name}` : name;
      const child = join(dir, name);
      entries.push(childRel);
      if (lstatSync(child).isDirectory()) entries.push(...walk(child, childRel));
    }
    return entries;
  };

  const gameDir = join(root, 'game');
  const gameEntries = existsSync(gameDir) ? walk(gameDir, '') : [];
  let gameBytes = 0;
  for (const rel of gameEntries) {
    const path = join(gameDir, rel);
    if (lstatSync(path).isFile()) gameBytes += statSync(path).size;
    if (Buffer.byteLength(rel, 'utf8') > (caps.game_path_max_bytes ?? 1000)) {
      found.push(`dossier cap: game/${rel} path is ${fmt(Buffer.byteLength(rel, 'utf8'))} bytes, over the ${fmt(caps.game_path_max_bytes ?? 1000)} cap`);
    }
  }
  if (gameEntries.length > (caps.game_max_files ?? 993)) {
    found.push(`dossier cap: game/ holds ${fmt(gameEntries.length)} entries, over the ${fmt(caps.game_max_files ?? 993)} cap`);
  }
  if (gameBytes > (caps.game_max_bytes ?? 50331648)) {
    found.push(`dossier cap: game/ is ${fmt(gameBytes)} bytes, over the ${fmt(caps.game_max_bytes ?? 50331648)} cap`);
  }
  const index = join(gameDir, 'index.html');
  if (!existsSync(index)) found.push('dossier: game/index.html is missing');
  else if (statSync(index).size > 1048576) {
    found.push(`dossier cap: game/index.html is ${fmt(statSync(index).size)} bytes, over the 1,048,576 cap`);
  }

  const shotsDir = join(root, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > (caps.screenshots?.max ?? 4)) {
    found.push(`dossier: screenshots/ holds ${shots.length} images, need 3 to ${caps.screenshots?.max ?? 4}`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    const size = statSync(path).size;
    if (size > (caps.screenshots?.max_bytes ?? 262144)) {
      found.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes, over the ${fmt(caps.screenshots?.max_bytes ?? 262144)} cap`);
    }
    const head = readFileSync(path).subarray(0, 8);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return found;
}
