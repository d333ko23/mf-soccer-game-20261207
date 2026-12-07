// Penalty shootout and free-kick challenge logic. Pure and seeded, like the
// match engine, so the rules can be tested headlessly.
//
// Shootout coordinates: aimX in [-1, 1] across the goal mouth, aimY in
// [0, 1] from ground to crossbar. Free kicks use the same goal-plane axes.

import { bell, chance, makeRng, randRange } from './random.js';

export const SHOOTOUT_ROUNDS = 5;
export const FREEKICK_ROUNDS = 10;
export const RINGS = [
  { x: -0.8, y: 0.82, r: 0.17, bonus: 150 },
  { x: 0.8, y: 0.82, r: 0.17, bonus: 150 },
];
export const GOAL_POINTS = 100;

function clampAim(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function onTarget(aimX, aimY) {
  return Math.abs(aimX) <= 1 && aimY >= 0 && aimY <= 1;
}

// ---- Penalty shootout -------------------------------------------------

export function createShootout(seed) {
  return {
    rng: makeRng(seed),
    kicks: [], // {side:'player'|'cpu', scored:boolean}
    playerScore: 0,
    cpuScore: 0,
    turn: 'playerShoot',
    winner: null,
    suddenDeath: false,
    lastOutcome: null,
  };
}

function shootoutDecided(s) {
  const pKicks = s.kicks.filter((k) => k.side === 'player').length;
  const cKicks = s.kicks.filter((k) => k.side === 'cpu').length;
  if (!s.suddenDeath) {
    const pLeft = SHOOTOUT_ROUNDS - pKicks;
    const cLeft = SHOOTOUT_ROUNDS - cKicks;
    if (s.playerScore > s.cpuScore + cLeft) return 'player';
    if (s.cpuScore > s.playerScore + pLeft) return 'cpu';
    if (pKicks === SHOOTOUT_ROUNDS && cKicks === SHOOTOUT_ROUNDS) {
      if (s.playerScore !== s.cpuScore) return s.playerScore > s.cpuScore ? 'player' : 'cpu';
      s.suddenDeath = true;
    }
    return null;
  }
  if (pKicks === cKicks && pKicks > SHOOTOUT_ROUNDS && s.playerScore !== s.cpuScore) {
    return s.playerScore > s.cpuScore ? 'player' : 'cpu';
  }
  return null;
}

function keeperGlove(s, skill) {
  // The keeper commits to a dive point; sharper keepers read the shot better.
  return {
    x: clampAim(bell(s.rng) * 0.95, -1, 1),
    y: clampAim(0.42 + bell(s.rng) * 0.4, 0.05, 0.95),
    reach: 0.3 + skill * 0.12,
  };
}

// Player takes a kick. power in [0,1]: harder shots beat the glove more
// often but stray off target more easily.
export function playerShoot(s, aimX, aimY, power, keeperSkill = 0.5) {
  if (s.winner || s.turn !== 'playerShoot') return s.lastOutcome;
  const stray = bell(s.rng) * 0.14 * (0.4 + power);
  const fx = aimX + stray;
  const fy = aimY + bell(s.rng) * 0.1 * (0.4 + power);
  let outcome;
  if (!onTarget(fx, fy)) {
    outcome = { scored: false, kind: 'miss', x: fx, y: fy };
  } else {
    const glove = keeperGlove(s, keeperSkill);
    const d = Math.hypot(fx - glove.x, (fy - glove.y) * 1.15);
    const beat = glove.reach * (1.12 - power * 0.35);
    outcome = d <= beat
      ? { scored: false, kind: 'saved', x: fx, y: fy, glove }
      : { scored: true, kind: 'goal', x: fx, y: fy, glove };
  }
  if (outcome.scored) s.playerScore += 1;
  s.kicks.push({ side: 'player', scored: outcome.scored });
  s.lastOutcome = outcome;
  s.winner = shootoutDecided(s);
  s.turn = s.winner ? 'done' : 'playerKeep';
  return outcome;
}

// Player keeps goal: choose a dive point; the CPU shooter picks a spot.
export function playerKeep(s, diveX, diveY, shooterSkill = 0.55) {
  if (s.winner || s.turn !== 'playerKeep') return s.lastOutcome;
  const cornerBias = chance(s.rng, 0.62) ? (chance(s.rng, 0.5) ? -1 : 1) * randRange(s.rng, 0.55, 0.92) : bell(s.rng) * 0.6;
  const ax = cornerBias + bell(s.rng) * (0.22 - shooterSkill * 0.1);
  const ay = randRange(s.rng, 0.08, 0.9);
  let outcome;
  if (!onTarget(ax, ay)) {
    outcome = { scored: false, kind: 'miss', x: ax, y: ay };
  } else {
    const d = Math.hypot(ax - diveX, (ay - diveY) * 1.15);
    outcome = d <= 0.34
      ? { scored: false, kind: 'saved', x: ax, y: ay }
      : { scored: true, kind: 'goal', x: ax, y: ay };
  }
  if (outcome.scored) s.cpuScore += 1;
  s.kicks.push({ side: 'cpu', scored: outcome.scored });
  s.lastOutcome = outcome;
  s.winner = shootoutDecided(s);
  s.turn = s.winner ? 'done' : 'playerShoot';
  return outcome;
}

export function simulateShootout(seed) {
  const s = createShootout(seed);
  let guard = 0;
  while (!s.winner && guard < 200) {
    guard++;
    if (s.turn === 'playerShoot') {
      playerShoot(s, randRange(s.rng, -0.9, 0.9), randRange(s.rng, 0.1, 0.9), randRange(s.rng, 0.4, 0.95));
    } else {
      playerKeep(s, randRange(s.rng, -0.9, 0.9), randRange(s.rng, 0.1, 0.85));
    }
  }
  return s;
}

// ---- Free-kick challenge ----------------------------------------------

export function createFreekick(seed) {
  return {
    rng: makeRng(seed),
    round: 0,
    total: 0,
    results: [],
    wallX: 0, // wall centre shifts a little each round
    done: false,
    lastOutcome: null,
  };
}

// Score one free kick. curve in [-1,1] bends the flight around the wall;
// power lifts the ball over it. Low central shots hit the wall.
export function freekickShot(s, aimX, aimY, power, curve) {
  if (s.done) return s.lastOutcome;
  const wallCentre = s.wallX;
  const wallHalf = 0.34;
  const wallTop = 0.42;
  const bend = curve * 0.22;
  const flightX = aimX + bend + bell(s.rng) * 0.05;
  const flightY = aimY + bell(s.rng) * 0.045;

  // The wall only matters if the ball passes through its span low.
  const throughWall = Math.abs(flightX - wallCentre) < wallHalf && flightY < wallTop + power * 0.28;
  let outcome;
  if (throughWall) {
    outcome = { points: 0, kind: 'wall', x: flightX, y: flightY };
  } else if (!onTarget(flightX, flightY)) {
    outcome = { points: 0, kind: 'miss', x: flightX, y: flightY };
  } else {
    let points = GOAL_POINTS;
    let kind = 'goal';
    for (const ring of RINGS) {
      if (Math.hypot(flightX - ring.x, flightY - ring.y) <= ring.r) {
        points += ring.bonus;
        kind = 'ring';
      }
    }
    // The keeper saves some central efforts.
    if (kind === 'goal' && Math.abs(flightX) < 0.3 && flightY < 0.55 && chance(s.rng, 0.45)) {
      outcome = { points: 0, kind: 'saved', x: flightX, y: flightY };
    } else {
      outcome = { points, kind, x: flightX, y: flightY };
    }
  }
  s.total += outcome.points;
  s.results.push(outcome);
  s.round += 1;
  s.lastOutcome = outcome;
  s.wallX = randRange(s.rng, -0.22, 0.22);
  if (s.round >= FREEKICK_ROUNDS) s.done = true;
  return outcome;
}

export function simulateFreekick(seed, shots) {
  const s = createFreekick(seed);
  for (const shot of shots) freekickShot(s, shot.x, shot.y, shot.power, shot.curve || 0);
  return s;
}
