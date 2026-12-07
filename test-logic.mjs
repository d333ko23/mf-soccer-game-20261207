// Headless checks for STARSTRIKE FC logic: full-match simulation, scoring
// consistency, determinism, shootout resolution and free-kick totals.

import { simulateMatch } from './game/src/world.js';
import {
  FREEKICK_ROUNDS, createFreekick, createShootout, freekickShot,
  playerKeep, playerShoot, simulateShootout,
} from './game/src/challenges.js';

let failures = 0;
function check(name, ok, detail) {
  if (ok) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. A simulated match runs to full time.
const m1 = simulateMatch({ homeIdx: 0, awayIdx: 1, seed: 42, difficultyIdx: 1, durationSec: 60 });
check('match ends at full time', m1.phase === 'full', `phase=${m1.phase}`);
check('clock reached 90 minutes', Math.abs(m1.t - m1.duration) < 1.5, `t=${m1.t}`);

// 2. Recorded goals equal the scoreboard.
const goalsFor = (m, team) => m.goals.filter((g) => g.team === team).length;
check(
  'goals equal score',
  goalsFor(m1, 0) === m1.score[0] && goalsFor(m1, 1) === m1.score[1],
  `score=${m1.score} goals=${m1.goals.length}`,
);
check('ten players on the pitch', m1.players.length === 10);
check('ball stayed in the arena', Number.isFinite(m1.ball.x) && Number.isFinite(m1.ball.y));

// 3. Determinism: same seed, identical outcome.
const m2 = simulateMatch({ homeIdx: 0, awayIdx: 1, seed: 42, difficultyIdx: 1, durationSec: 60 });
check(
  'same seed gives identical result',
  m1.score[0] === m2.score[0] && m1.score[1] === m2.score[1] && m1.goals.length === m2.goals.length
    && Math.abs(m1.ball.x - m2.ball.x) < 1e-9 && Math.abs(m1.ball.y - m2.ball.y) < 1e-9,
  `m1=${m1.score} m2=${m2.score}`,
);
const m3 = simulateMatch({ homeIdx: 4, awayIdx: 7, seed: 7, difficultyIdx: 2, durationSec: 60 });
check('legend match also completes', m3.phase === 'full' && goalsFor(m3, 0) === m3.score[0] && goalsFor(m3, 1) === m3.score[1]);

// 4. Shootout always produces a winner and respects the best-of-five rules.
const so = simulateShootout(123);
check('shootout produces a winner', so.winner === 'player' || so.winner === 'cpu', `winner=${so.winner}`);
check('shootout winner has more goals', so.winner === 'player' ? so.playerScore > so.cpuScore : so.cpuScore > so.playerScore);
const so2 = simulateShootout(999);
check('second shootout resolves too', !!so2.winner);
const manual = createShootout(5);
playerShoot(manual, 0.9, 0.85, 0.8);
check('shootout turn alternates', manual.turn === 'playerKeep' || manual.winner != null);
playerKeep(manual, -0.8, 0.8);
check('shootout kicks recorded', manual.kicks.length === 2);

// 5. Free-kick scoring: totals add up, rings pay more than plain goals,
//    and the challenge ends after ten rounds.
const fk = createFreekick(77);
let expected = 0;
for (let i = 0; i < FREEKICK_ROUNDS; i++) {
  const out = freekickShot(fk, i % 2 === 0 ? 0.8 : -0.8, 0.82, 0.75, 0);
  expected += out.points;
}
check('freekick total equals sum of kicks', fk.total === expected, `total=${fk.total} expected=${expected}`);
check('freekick ends after 10 rounds', fk.done === true && fk.results.length === FREEKICK_ROUNDS);
const ringFk = createFreekick(3);
ringFk.wallX = 0;
let ringHit = null;
for (let i = 0; i < 40 && !ringHit; i++) {
  const probe = createFreekick(1000 + i);
  probe.wallX = 0;
  const out = freekickShot(probe, 0.8, 0.82, 0.8, 0);
  if (out.kind === 'ring') ringHit = out;
}
check('corner ring pays goal + bonus', !!ringHit && ringHit.points === 250, ringHit ? `points=${ringHit.points}` : 'no ring hit in probes');
const wallFk = createFreekick(9);
wallFk.wallX = 0;
const wallOut = freekickShot(wallFk, 0, 0.1, 0.15, 0);
check('low central shot hits the wall', wallOut.kind === 'wall' && wallOut.points === 0, `kind=${wallOut.kind}`);

if (failures > 0) {
  console.log(`${failures} FAILURE(S)`);
  process.exit(1);
}
console.log('ALL PASS');
