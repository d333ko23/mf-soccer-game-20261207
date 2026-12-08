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

import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts the repository read-only (files 0444, directories
// 0555), runs as an unprivileged user, and may run this program more
// than once, possibly into an output directory that already holds a
// previous run's files. Building the dossier directly in the output
// directory is therefore fragile: copies inherit read-only modes, a
// repeat copy can fail overwriting them, and leftovers owned by
// another user cannot always be removed. Instead, build in a fresh
// temporary directory (always clean, always ours), then place
// dossier.json into the output directory with a rename, which needs
// only write access to the directory itself. The game and screenshots
// are mirrored into the output afterwards on a best-effort basis.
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

function bestEffort(fn: () => void): void {
  try {
    fn();
  } catch {
    // Mirroring into the output directory must never fail the run:
    // dossier.json is the hand-in, and it is already in place.
  }
}

function mirror(from: string, to: string): void {
  bestEffort(() => {
    if (existsSync(to)) {
      const aside = `${to}.old`;
      bestEffort(() => rmSync(aside, { recursive: true, force: true }));
      renameSync(to, aside);
      bestEffort(() => rmSync(aside, { recursive: true, force: true }));
    }
    copyTree(from, to);
  });
}

function stageInto(dir: string): void {
  copyTree(join(here, 'game'), join(dir, 'game'));
  if (existsSync(join(here, 'screenshots'))) {
    copyTree(join(here, 'screenshots'), join(dir, 'screenshots'));
  } else {
    mkdirSync(join(dir, 'screenshots'), { recursive: true });
    chmodSync(join(dir, 'screenshots'), 0o755);
  }
}

function freshDir(dir: string): string {
  if (existsSync(dir)) {
    const aside = `${dir}.old`;
    bestEffort(() => rmSync(aside, { recursive: true, force: true }));
    renameSync(dir, aside);
    bestEffort(() => rmSync(aside, { recursive: true, force: true }));
  }
  mkdirSync(dir, { recursive: true });
  chmodSync(dir, 0o755);
  return dir;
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

// Build the dossier with layered fallbacks: a fresh temporary
// directory first, then a staging directory inside the output, then
// the output directory itself. Any single environment quirk (an
// unwritable temp area, a reused output directory, leftovers owned by
// another user) should not be able to fail the run on its own.
function buildWithFallbacks(): { dossier: Uint8Array; stagedIn: string } {
  const attempts: Array<() => string> = [
    () => {
      const dir = mkdtempSync(join(tmpdir(), 'starstrike-'));
      chmodSync(dir, 0o755);
      return dir;
    },
    () => freshDir(join(out, 'work-staging')),
    () => {
      mkdirSync(out, { recursive: true });
      return out;
    },
  ];
  let lastError: unknown = null;
  for (const makeDir of attempts) {
    try {
      const dir = makeDir();
      stageInto(dir);
      return { dossier: buildDossier(dir, caps), stagedIn: dir };
    } catch (err) {
      lastError = err;
      console.error(`main.ts: dossier attempt failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw lastError;
}

function placeDossier(dossier: Uint8Array): void {
  mkdirSync(out, { recursive: true });
  const target = join(out, 'dossier.json');
  try {
    const tmpName = join(out, `dossier.json.tmp-${process.pid}`);
    writeFileSync(tmpName, dossier, { mode: 0o644 });
    chmodSync(tmpName, 0o644);
    renameSync(tmpName, target);
    return;
  } catch {
    // Fall through to a direct write.
  }
  bestEffort(() => rmSync(target, { force: true }));
  writeFileSync(target, dossier, { mode: 0o644 });
  bestEffort(() => chmodSync(target, 0o644));
}

try {
  const { dossier, stagedIn } = buildWithFallbacks();
  placeDossier(dossier);
  if (stagedIn !== out) {
    mirror(join(stagedIn, 'game'), join(out, 'game'));
    mirror(join(stagedIn, 'screenshots'), join(out, 'screenshots'));
    bestEffort(() => rmSync(stagedIn, { recursive: true, force: true }));
  }
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
