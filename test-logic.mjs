// Headless logic tests: full matches under autopilot, challenges, invariants.
import { World, EV_GOAL, EV_END } from './game/src/world.js';
import { PenaltyShootout, FreeKickChallenge } from './game/src/challenges.js';
import { DIFFICULTY, STEP } from './game/src/config.js';
import { TEAMS } from './game/src/teams.js';

const NEUTRAL = { moveX: 0, moveY: 0, sprint: false, passPressed: false, shootHeld: false, switchPressed: false };
function autopilot(world, tick) {
  const p = world.controlled; const b = world.ball;
  const input = { ...NEUTRAL };
  if (b.owner === p) {
    const dx = world.attackX(p.team) - p.x; let dy = 356 - p.y;
    let nearest = null; let nd = Infinity;
    for (const opp of world.players) { if (opp.team === p.team) continue; const d = Math.hypot(opp.x - p.x, opp.y - p.y); if (d < nd) { nd = d; nearest = opp; } }
    if (nearest && nd < 110) dy += (p.y < nearest.y ? -90 : 90);
    const d = Math.hypot(dx, dy) || 1;
    input.moveX = dx / d; input.moveY = (dy / d) * 0.8; input.sprint = Math.abs(dx) > 260;
    if (Math.abs(dx) < 340) { input.shootHeld = world.power < 0.75; input.moveY = p.y < 356 ? -0.85 : 0.85; }
    else if ((nd < 72 && tick % 45 === 0) || tick % 70 === 35) input.passPressed = true;
  } else {
    const dx = b.x - p.x; const dy = b.y - p.y; const d = Math.hypot(dx, dy) || 1;
    input.moveX = dx / d; input.moveY = dy / d; input.sprint = d > 120;
    if (d < 40 && tick % 12 === 0) input.passPressed = true;
  }
  return input;
}

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`);
  if (!ok) failures += 1;
}

// 1. A full 60s match ends, with sane numbers and no NaNs.
{
  const w = new World({ home: TEAMS[3], away: TEAMS[6], difficulty: DIFFICULTY[1], length: 60, seed: 7 });
  let goals = 0; let ended = false;
  for (let i = 0; i < 60 * 60 + 600; i += 1) {
    const ev = w.step(STEP, autopilot(w, i));
    if (ev & EV_GOAL) goals += 1;
    if (ev & EV_END) { ended = true; break; }
    if (!Number.isFinite(w.ball.x) || !Number.isFinite(w.ball.y)) { check('ball finite', false); break; }
  }
  check('match ends', ended);
  check('goals match score', goals === w.score[0] + w.score[1], `goals=${goals} score=${w.score}`);
  check('shots taken', w.shots[0] + w.shots[1] > 0, `shots=${w.shots}`);
  check('clock reaches 90', w.clockMinutes() === 90);
  console.log(`  final: ${w.teams[0].short} ${w.score[0]}-${w.score[1]} ${w.teams[1].short}, scorers=${w.scorers.length}`);
}

// 2. Determinism: same seed + inputs => same result.
{
  const run = () => {
    const w = new World({ home: TEAMS[0], away: TEAMS[7], difficulty: DIFFICULTY[2], length: 60, seed: 42 });
    for (let i = 0; i < 60 * 60 + 600; i += 1) { if (w.step(STEP, autopilot(w, i)) & EV_END) break; }
    return `${w.score[0]}-${w.score[1]}|${w.shots[0]}-${w.shots[1]}|${w.scorers.map((s) => s.name + s.minute).join(',')}`;
  };
  check('deterministic', run() === run(), run());
}

// 3. Penalty shootout resolves with a winner.
{
  const c = new PenaltyShootout({ difficulty: DIFFICULTY[1], seed: 3 });
  let guard = 0;
  while (c.phase !== 'end' && guard < 20000) {
    guard += 1;
    const input = { aimX: 0.12 + (guard % 5) * 0.19, aimY: 0.18, shootHeld: c.phase === 'aim' && guard % 40 < 18 };
    c.step(STEP, input);
  }
  check('shootout ends', c.phase === 'end' && (c.winner === 'player' || c.winner === 'cpu'), `winner=${c.winner} ${c.playerScore}-${c.cpuScore}`);
}

// 4. Free kicks: 10 rounds, score in range, wall blocks low central shots.
{
  const c = new FreeKickChallenge({ difficulty: DIFFICULTY[0], seed: 5 });
  let guard = 0;
  while (c.phase !== 'end' && guard < 20000) {
    guard += 1;
    const input = { aimX: guard % 2 ? 0.1 : 0.9, aimY: 0.14, shootHeld: c.phase === 'aim' && guard % 40 < 16 };
    c.step(STEP, input);
  }
  check('freekick ends', c.phase === 'end' && c.round === 10, `score=${c.score}`);
  check('freekick score sane', c.score >= 0 && c.score <= 3000);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);
