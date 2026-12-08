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

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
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
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
