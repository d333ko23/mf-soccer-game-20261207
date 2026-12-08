// STARSTRIKE FC hand-in program. Copies the static game and its screenshots
// to the output directory (MAKEFUN_OUTPUT_DIR, or /output in the grader) and
// writes dossier.json with the vendored make.fun library. Node standard
// library only.
//
// The game: arcade five-a-side soccer in a full-screen TV broadcast layout
// — a tilted perspective pitch framed by dense seated stands, sponsor
// boards and floodlight pylons, 3D net-box goals, large named player
// sprites with shirt numbers and diving keepers, glowing shot trails,
// tactical arrows (through balls, third-man runs, press traps, curl
// arcs), headline banners, rain weather with honest grip/slide physics,
// and a broadcast HUD (scorebug plus a bottom strip with live statistics,
// xG, momentum, radar, shot lab and commentary). Quick matches, an
// eight-club league season with a full table, a four-rung cup with a
// golden trophy, penalty shootouts and a free-kick challenge, all in
// pure Canvas 2D.
//
// Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts the repository read-only (files 0444, directories
// 0555) and may run this program more than once into the same output
// directory. Copies inherit those modes, so a second copy would fail
// overwriting read-only files, and the grader requires every output
// file readable by any user (0644) inside directories any user can
// enter (0755). Make any previous output writable, remove it, copy
// fresh, then normalize modes on everything written.
function makeWritable(path: string): void {
  const st = lstatSync(path);
  if (st.isDirectory()) {
    chmodSync(path, 0o755);
    for (const name of readdirSync(path)) makeWritable(join(path, name));
  } else {
    chmodSync(path, 0o644);
  }
}

// Copy file by file with explicit modes instead of cpSync: cpSync
// inherits the read-only source modes, and on some Node versions it
// applies a directory's 0555 mode before copying the files inside it,
// which fails as the grader's unprivileged user.
function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  chmodSync(to, 0o755);
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    const dst = join(to, name);
    if (lstatSync(src).isDirectory()) {
      copyTree(src, dst);
    } else {
      writeFileSync(dst, readFileSync(src), { mode: 0o644 });
      chmodSync(dst, 0o644);
    }
  }
}

function freshCopy(from: string, to: string): void {
  if (existsSync(to)) {
    makeWritable(to);
    rmSync(to, { recursive: true, force: true });
  }
  copyTree(from, to);
}

mkdirSync(out, { recursive: true });
freshCopy(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  freshCopy(join(here, 'screenshots'), join(out, 'screenshots'));
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  chmodSync(join(out, 'screenshots'), 0o755);
}

// Dossier caps for the hand-in: four screenshots (rain goal, box chance,
// shootout match point, league table) showing the tilted stadium, big
// labelled sprites, tactical arrows and the live statistics strip.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps), { mode: 0o644 });
  chmodSync(join(out, 'dossier.json'), 0o644);
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
