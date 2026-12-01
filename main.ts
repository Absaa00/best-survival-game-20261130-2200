// Emberfall — the entry point (Node 22, standard library only).
//
// The game itself is the plain static files under game/ (game/index.html
// and its ES modules, no library, no network request). This program hands
// the entry in: it copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes;
// the rest refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files
// in all; a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error(`main.ts: no dossier.json written: ${message}`);
  process.exitCode = 1;
}

function checkTree() {
  // A quick pre-flight with plain words, before buildDossier stops at its
  // first refusal: every rule it would enforce, listed in one go.
  const problems = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
  let entries = 0;
  let bytes = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop();
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      problems.push(`game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      continue;
    }
    for (const e of listing) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes) problems.push(`game/${path} is a path over ${caps.game_path_max_bytes} bytes`);
      entries++;
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) bytes += st.size;
      else problems.push(`game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  }
  if (entries > caps.game_max_files) problems.push(`game/ has ${entries} files and directories (max ${caps.game_max_files})`);
  if (bytes > caps.game_max_bytes) problems.push(`game/'s files come to ${bytes} bytes (max ${caps.game_max_bytes})`);
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) problems.push('screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > caps.screenshots.max) problems.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots.max})`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > caps.screenshots.max_bytes) problems.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots.max_bytes})`);
    }
  }
  return problems;
}

const problems = checkTree();
if (problems.length > 0) {
  fail(`this entry breaks the dossier caps (${problems.length} reason${problems.length === 1 ? '' : 's'}):\n${problems.map((p) => `  ${p}`).join('\n')}`);
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (err instanceof DossierError) fail(err.message);
    else throw err;
  }
}
