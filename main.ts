// STARSTRIKE FC hand-in program. Copies the static game and its screenshots
// to the output directory (MAKEFUN_OUTPUT_DIR, or /output in the grader) and
// writes dossier.json with the vendored make.fun library. Node standard
// library only.
//
// The game: arcade five-a-side soccer in a full-screen TV broadcast layout
// — a wide pitch framed by crowd stands and sponsor boards, large named
// player sprites with shirt numbers and diving keepers, glowing shot
// trails, dashed pass-lane arrows, and a broadcast HUD (scorebug plus a
// bottom strip with live statistics, xG, momentum, radar, shot lab and
// commentary). Quick matches, a four-rung cup with a golden trophy,
// penalty shootouts and a free-kick challenge, all in pure Canvas 2D.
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

// Dossier caps for the hand-in: four screenshots (title, match, goal, cup)
// showing the broadcast layout, big labelled sprites, pass lanes and the
// live statistics strip.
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
