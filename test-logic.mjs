// Headless checks for STARSTRIKE FC logic: full-match simulation, scoring
// consistency, determinism, shootout resolution and free-kick totals.

import {
  createMatch, possessionPct, shootBall, simulateMatch, stepMatch,
} from './game/src/world.js';
import { playerInfo } from './game/src/teams.js';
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

// 6. Broadcast statistics stay consistent over a full match: possession
//    sums to 100, shots cover goals, on-target covers goals and never
//    exceeds shots, xG stays in a believable range, passes cover
//    completions, and stamina stays within 0..1.
const poss = possessionPct(m1);
check('possession percentages sum to 100', poss[0] + poss[1] === 100, `poss=${poss}`);
check('possession time was recorded', m1.stats[0].possessionTime + m1.stats[1].possessionTime > 10);
for (const team of [0, 1]) {
  const s = m1.stats[team];
  check(`team ${team} shots cover goals`, s.shots >= m1.score[team], `shots=${s.shots} goals=${m1.score[team]}`);
  check(`team ${team} on-target covers goals`, s.onTarget >= m1.score[team], `onTarget=${s.onTarget}`);
  check(`team ${team} on-target within shots`, s.onTarget <= s.shots, `onTarget=${s.onTarget} shots=${s.shots}`);
  check(`team ${team} xG within range`, s.xg >= 0 && s.xg <= s.shots * 0.88 + 1e-9, `xg=${s.xg} shots=${s.shots}`);
  check(`team ${team} passes cover completions`, s.passes >= s.passesCompleted, `passes=${s.passes} completed=${s.passesCompleted}`);
}
check('shots were taken', m1.stats[0].shots + m1.stats[1].shots > 0);
check('every shot xG in 0.02..0.88', m1.shotHistory.every((s) => s.xg >= 0.02 && s.xg <= 0.88));
check('every shot speed is positive', m1.shotHistory.every((s) => s.speedMs > 0 && s.speedMs < 60));
check('stamina stays in 0..1', m1.players.every((p) => p.stamina >= 0 && p.stamina <= 1));
check('momentum stays in -1..1', m1.momentum >= -1 && m1.momentum <= 1);

// 7. Commentary is generated from real events and every goal records its
//    scorer's squad name.
check('commentary entries were created', m1.commentary.length > 3, `entries=${m1.commentary.length}`);
check('commentary entries carry minute and text', m1.commentary.every((c) => c.minute >= 1 && c.minute <= 90 && c.text.length > 5));
const goalMatches = [m1, m3, simulateMatch({ homeIdx: 2, awayIdx: 5, seed: 11, difficultyIdx: 1, durationSec: 120 })];
const allGoals = goalMatches.flatMap((m) => m.goals.map((g) => ({ g, m })));
check('goals happened across sample matches', allGoals.length > 0, `goals=${allGoals.length}`);
check(
  'every goal records the scorer name',
  allGoals.every(({ g, m }) => g.scorer >= 0 && g.scorerName === playerInfo(m.clubIdx[g.team], m.players[g.scorer].roleIdx).name),
);
check('goal minutes are whole minutes', allGoals.every(({ g }) => Number.isInteger(g.minute) && g.minute >= 1 && g.minute <= 90));
check('players carry squad names and numbers', m1.players.every((p) => p.name.length > 3 && p.number >= 1 && p.pos.length === 2));

// 8. A single staged shot updates the statistics immediately.
const staged = createMatch({ homeIdx: 0, awayIdx: 1, seed: 5, difficultyIdx: 1, durationSec: 120, humanTeam: 0 });
const striker = staged.players[4];
striker.x = staged.ball.x + 220;
striker.y = staged.ball.y;
staged.ball.x = striker.x + 20;
staged.ball.y = striker.y;
staged.owner = striker.id;
shootBall(staged, striker, 0.6, staged.ball.x + 400, staged.ball.y - 30);
check('staged shot counted', staged.stats[0].shots === 1);
check('staged shot xG recorded', staged.lastShot && staged.lastShot.xg >= 0.02 && staged.lastShot.xg <= 0.88);
check('staged shot speed readout present', staged.lastShot && staged.lastShot.speedMs > 5);
check('staged shot made the commentary', staged.commentary.some((c) => c.kind === 'shot' || c.kind === 'bigChance'));
check('staged shot raised a popup', !!staged.popup && staged.popup.kind === 'shot');
for (let i = 0; i < 90; i++) stepMatch(staged, 1 / 60, null);
check('staged shot resolved to an outcome', staged.lastShot && staged.lastShot.outcome !== 'In flight', `outcome=${staged.lastShot && staged.lastShot.outcome}`);

// 9. Statistics are deterministic too: same seed, same numbers.
check(
  'same seed gives identical statistics',
  m1.stats[0].shots === m2.stats[0].shots && m1.stats[1].shots === m2.stats[1].shots
    && Math.abs(m1.stats[0].xg - m2.stats[0].xg) < 1e-9
    && m1.commentary.length === m2.commentary.length,
  `shots=${m1.stats[0].shots}/${m2.stats[0].shots} commentary=${m1.commentary.length}/${m2.commentary.length}`,
);

if (failures > 0) {
  console.log(`${failures} FAILURE(S)`);
  process.exit(1);
}
console.log('ALL PASS');
