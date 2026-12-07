// STARSTRIKE FC match engine. Pure simulation with no DOM access, so Node
// tests can play whole matches headlessly. The browser layer feeds human
// input in and reads state out; everything random flows from state.rng.

import {
  BALL_DAMPING, BALL_GRAVITY, BALL_R, BASE_SPEED, CROSSBAR_Z,
  DIFFICULTIES, DIVE_REACH, DIVE_SPEED, GOAL_CELEBRATION_SEC, GOAL_DEPTH,
  HALF_TIME_SEC, KEEPER_REACH, KEEPER_SPEED, PASS_SPEED, PICKUP_RANGE,
  PITCH, PLAYER_R, SHOT_SPEED_MAX, SHOT_SPEED_MIN, SPRINT_MULT,
  TACKLE_RANGE, attackGoalX, defendGoalX, goalMouthBottom, goalMouthTop,
  pitchCenterX, pitchCenterY,
} from './config.js';
import { ROLES, decideAI, dist, homePosition, keeperOf, nearestOfTeam } from './ai.js';
import { bell, chance, makeRng, randRange } from './random.js';
import { CLUBS } from './teams.js';

const STEP = 1 / 60;

export function createMatch(opts) {
  const {
    homeIdx = 0, awayIdx = 1, seed = 1, difficultyIdx = 1,
    durationSec = 120, humanTeam = 0,
  } = opts || {};
  const state = {
    clubs: [CLUBS[homeIdx], CLUBS[awayIdx]],
    clubIdx: [homeIdx, awayIdx],
    diff: DIFFICULTIES[difficultyIdx] || DIFFICULTIES[1],
    duration: durationSec,
    humanTeam,
    rng: makeRng(seed),
    seed,
    t: 0,
    score: [0, 0],
    goals: [],
    phase: 'play',
    phaseT: 0,
    halfDone: false,
    owner: -1,
    controlled: -1,
    charge: 0,
    shot: null,
    passTarget: -1,
    lastTouch: -1,
    lastScorer: -1,
    events: [],
    ball: { x: pitchCenterX(), y: pitchCenterY(), vx: 0, vy: 0, z: 0, vz: 0 },
    players: [],
  };
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const home = homePosition(team, i);
      state.players.push({
        id: team * 5 + i,
        team,
        role: ROLES[i],
        roleIdx: i,
        x: home.x, y: home.y, vx: 0, vy: 0,
        face: team === 0 ? 0 : Math.PI,
        tackleCd: 0, kickCd: 0,
        dive: { active: false, delay: 0, targetY: home.y, t: 0 },
        celebrate: 0,
      });
    }
  }
  kickoff(state, 0);
  if (humanTeam >= 0) state.controlled = state.owner;
  return state;
}

export function kickoff(state, teamWithBall) {
  for (const p of state.players) {
    const home = homePosition(p.team, p.roleIdx);
    p.x = home.x;
    p.y = home.y;
    p.vx = 0;
    p.vy = 0;
    p.face = p.team === 0 ? 0 : Math.PI;
    p.dive.active = false;
    p.celebrate = 0;
  }
  state.ball.x = pitchCenterX();
  state.ball.y = pitchCenterY();
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.shot = null;
  state.passTarget = -1;
  state.charge = 0;
  const taker = state.players[teamWithBall * 5 + 4];
  taker.x = pitchCenterX() - (teamWithBall === 0 ? 22 : -22);
  taker.y = pitchCenterY();
  state.owner = taker.id;
  state.lastTouch = teamWithBall;
  if (state.humanTeam === teamWithBall) state.controlled = taker.id;
  else if (state.humanTeam >= 0) {
    const near = nearestOfTeam(state, state.humanTeam, state.ball.x, state.ball.y, true);
    state.controlled = near ? near.id : state.humanTeam * 5 + 4;
  }
}

function playerSpeed(state, p, sprint) {
  const club = state.clubs[p.team];
  let speed = BASE_SPEED * (0.78 + club.pace / 240);
  if (p.role === 'GK') speed = KEEPER_SPEED;
  if (p.team !== state.humanTeam) speed *= state.diff.aiSpeed;
  if (sprint) speed *= SPRINT_MULT;
  return speed;
}

function moveToward(state, p, tx, ty, sprint, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const speed = playerSpeed(state, p, sprint);
  let dvx = 0;
  let dvy = 0;
  if (d > 4) {
    const s = Math.min(speed, d * 6);
    dvx = (dx / d) * s;
    dvy = (dy / d) * s;
  }
  const blend = Math.min(1, dt * 10);
  p.vx += (dvx - p.vx) * blend;
  p.vy += (dvy - p.vy) * blend;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 14) p.face = Math.atan2(p.vy, p.vx);
  const pad = PLAYER_R;
  p.x = Math.max(PITCH.x - GOAL_DEPTH + pad, Math.min(PITCH.x + PITCH.w + GOAL_DEPTH - pad, p.x));
  p.y = Math.max(PITCH.y + pad, Math.min(PITCH.y + PITCH.h - pad, p.y));
}

export function shootBall(state, p, power, aimX, aimY) {
  const club = state.clubs[p.team];
  const dx = aimX - state.ball.x;
  const dy = aimY - state.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = (SHOT_SPEED_MIN + (SHOT_SPEED_MAX - SHOT_SPEED_MIN) * power) * (0.88 + club.shooting / 420);
  state.ball.vx = (dx / len) * speed;
  state.ball.vy = (dy / len) * speed;
  state.ball.vz = power > 0.5 ? (power - 0.5) * 300 : power * 46;
  state.ball.z = Math.max(state.ball.z, 2);
  state.owner = -1;
  state.passTarget = -1;
  state.lastTouch = p.team;
  p.kickCd = 0.5;
  p.face = Math.atan2(dy, dx);

  // The keeper reads the shot with a per-shot error: placed, powerful or
  // lofted efforts beat him; tame central ones do not.
  const gx = attackGoalX(p.team);
  const flight = Math.abs(gx - state.ball.x) / Math.max(60, Math.abs(state.ball.vx));
  const crossY = state.ball.y + state.ball.vy * flight;
  const crossZ = Math.max(0, state.ball.z + state.ball.vz * flight - 0.5 * BALL_GRAVITY * flight * flight);
  const keeper = keeperOf(state, 1 - p.team);
  // Sweet-spot release: a shot let go in the middle of the charge bar is
  // struck cleanly, so the keeper reads it a fraction later. Full-power
  // blasts still beat him with pace, but the timed strike is the craftsman
  // option — worth teaching the charge bar for.
  const sweetSpot = power >= 0.35 && power <= 0.62 ? 1.3 : 1;
  const errScale = state.diff.keeperErr * 1.5 * (1.22 - club.shooting / 230) * sweetSpot;
  const err = bell(state.rng) * errScale * (0.7 + power * 0.5);
  keeper.dive = {
    active: true,
    delay: 0.14 + (1 - state.diff.aiSpeed) * 0.1,
    targetY: Math.max(goalMouthTop() - 8, Math.min(goalMouthBottom() + 8, crossY + err)),
    t: 0,
  };
  state.shot = { team: p.team, shooter: p.id, power, crossY, crossZ, resolved: false };
  state.events.push({ type: 'kick', power });
}

export function passBall(state, p, target) {
  if (!target) return;
  const lead = 0.32;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = PASS_SPEED * Math.max(0.7, Math.min(1.5, len / 260));
  state.ball.vx = (dx / len) * speed;
  state.ball.vy = (dy / len) * speed;
  state.ball.vz = 0;
  state.ball.z = 0;
  state.owner = -1;
  state.passTarget = target.id;
  state.lastTouch = p.team;
  p.kickCd = 0.4;
  p.face = Math.atan2(dy, dx);
  if (state.humanTeam === p.team) state.controlled = target.id;
  state.events.push({ type: 'pass' });
}

export function attemptTackle(state, p) {
  if (state.owner < 0 || p.tackleCd > 0) return;
  const owner = state.players[state.owner];
  if (!owner || owner.team === p.team) return;
  if (dist(p.x, p.y, owner.x, owner.y) > TACKLE_RANGE + 8) return;
  p.tackleCd = 0.75;
  const club = state.clubs[p.team];
  const ownerSprinting = Math.hypot(owner.vx, owner.vy) > BASE_SPEED * 1.15;
  const pWin = state.diff.tackle * (0.72 + club.defence / 190) * (ownerSprinting ? 1.18 : 1);
  if (chance(state.rng, pWin)) {
    state.owner = -1;
    state.passTarget = -1;
    const ang = Math.atan2(p.y - owner.y, p.x - owner.x) + randRange(state.rng, -0.5, 0.5);
    state.ball.vx = Math.cos(ang) * 150;
    state.ball.vy = Math.sin(ang) * 150;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.events.push({ type: 'tackle', x: p.x, y: p.y });
  } else {
    state.events.push({ type: 'tackleMiss', x: p.x, y: p.y });
  }
}

function resolveGoalLine(state, side) {
  // side: 0 = left goal line crossed, 1 = right goal line crossed.
  const ball = state.ball;
  const defendingTeam = side === 0 ? 0 : 1;
  const scoringTeam = 1 - defendingTeam;
  const inMouth = ball.y > goalMouthTop() + 2 && ball.y < goalMouthBottom() - 2;
  const nearPost = Math.abs(ball.y - goalMouthTop()) < BALL_R + 3 || Math.abs(ball.y - goalMouthBottom()) < BALL_R + 3;

  if (inMouth && ball.z <= CROSSBAR_Z) {
    const keeper = keeperOf(state, defendingTeam);
    const shot = state.shot && state.shot.team === scoringTeam ? state.shot : null;
    const power = shot ? shot.power : 0.4;
    let reach = keeper.dive.active ? DIVE_REACH : KEEPER_REACH;
    reach -= power * 15 + ball.z * 0.45;
    if (Math.abs(ball.y - keeper.y) <= reach && state.lastTouch === scoringTeam) {
      // Saved: parried away from goal.
      ball.vx = -ball.vx * 0.42;
      ball.vy = (ball.y >= keeper.y ? 1 : -1) * randRange(state.rng, 90, 190);
      ball.vz = 90;
      ball.x = side === 0 ? PITCH.x + BALL_R + 2 : PITCH.x + PITCH.w - BALL_R - 2;
      keeper.dive.active = false;
      state.shot = null;
      state.events.push({ type: 'save', x: ball.x, y: ball.y });
      return;
    }
    // GOAL.
    state.score[scoringTeam] += 1;
    const scorer = shot ? shot.shooter : state.lastTouch >= 0 ? nearestOfTeam(state, scoringTeam, ball.x, ball.y, true)?.id ?? -1 : -1;
    state.goals.push({ team: scoringTeam, scorer, minute: matchMinute(state) });
    state.lastScorer = scorer;
    state.phase = 'goal';
    state.phaseT = GOAL_CELEBRATION_SEC;
    state.owner = -1;
    state.shot = null;
    ball.vx *= 0.25;
    ball.vy *= 0.25;
    ball.x = side === 0 ? PITCH.x - GOAL_DEPTH + BALL_R + 4 : PITCH.x + PITCH.w + GOAL_DEPTH - BALL_R - 4;
    for (const p of state.players) if (p.team === scoringTeam) p.celebrate = GOAL_CELEBRATION_SEC;
    state.events.push({ type: 'goal', team: scoringTeam, x: ball.x, y: ball.y });
    return;
  }

  if (nearPost && ball.z <= CROSSBAR_Z) {
    ball.vx = -ball.vx * 0.55;
    ball.vy += (ball.y < pitchCenterY() ? -1 : 1) * 60;
    ball.x = side === 0 ? PITCH.x + BALL_R + 1 : PITCH.x + PITCH.w - BALL_R - 1;
    state.shot = null;
    state.events.push({ type: 'post', x: ball.x, y: ball.y });
    return;
  }

  // Wide or over the bar: goal kick for the defending keeper.
  const keeper = keeperOf(state, defendingTeam);
  ball.x = keeper.x + (defendingTeam === 0 ? 20 : -20);
  ball.y = keeper.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  state.owner = keeper.id;
  keeper.kickCd = 0.9;
  state.shot = null;
  state.passTarget = -1;
  state.events.push({ type: 'goalkick' });
}

function stepBall(state, dt) {
  const ball = state.ball;
  if (state.owner >= 0) {
    const owner = state.players[state.owner];
    const ahead = PLAYER_R + BALL_R + 3;
    ball.x = owner.x + Math.cos(owner.face) * ahead;
    ball.y = owner.y + Math.sin(owner.face) * ahead;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
    ball.x = Math.max(PITCH.x + BALL_R, Math.min(PITCH.x + PITCH.w - BALL_R, ball.x));
    ball.y = Math.max(PITCH.y + BALL_R, Math.min(PITCH.y + PITCH.h - BALL_R, ball.y));
    return;
  }

  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.pow(BALL_DAMPING, dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL_GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.32 : 0;
    }
  }

  // Side lines: arcade bounce keeps the game flowing.
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.62;
  } else if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }

  // Goal lines.
  if (prevX > PITCH.x && ball.x <= PITCH.x + BALL_R * 0.4) {
    resolveGoalLine(state, 0);
    return;
  }
  if (prevX < PITCH.x + PITCH.w && ball.x >= PITCH.x + PITCH.w - BALL_R * 0.4) {
    resolveGoalLine(state, 1);
    return;
  }
  if (ball.x < PITCH.x + BALL_R) ball.x = PITCH.x + BALL_R;
  if (ball.x > PITCH.x + PITCH.w - BALL_R) ball.x = PITCH.x + PITCH.w - BALL_R;

  // Pickup / deflection.
  const speed = Math.hypot(ball.vx, ball.vy);
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    const bonus = state.passTarget === p.id ? 10 : 0;
    if (d - bonus < bestD) {
      bestD = d - bonus;
      best = p;
    }
  }
  if (best && bestD < PICKUP_RANGE + (best.role === 'GK' ? 8 : 0)) {
    const catchable = speed < 540 || best.role === 'GK';
    if (catchable && ball.z < 26) {
      state.owner = best.id;
      state.lastTouch = best.team;
      state.passTarget = -1;
      state.shot = null;
      best.dive.active = false;
      if (best.role === 'GK') best.kickCd = Math.max(best.kickCd, 0.8);
      if (state.humanTeam === best.team) state.controlled = best.id;
      state.events.push({ type: 'pickup' });
    } else if (speed >= 200) {
      // Blocked by a body: the ball ricochets loose.
      const ang = Math.atan2(ball.y - best.y, ball.x - best.x);
      ball.vx = Math.cos(ang) * speed * 0.38;
      ball.vy = Math.sin(ang) * speed * 0.38;
      ball.x = best.x + Math.cos(ang) * (PLAYER_R + BALL_R + 2);
      ball.y = best.y + Math.sin(ang) * (PLAYER_R + BALL_R + 2);
      state.shot = null;
      state.events.push({ type: 'block', x: ball.x, y: ball.y });
    }
  }
}

function stepKeeperDive(state, keeper, dt) {
  if (!keeper.dive.active) return;
  keeper.dive.t += dt;
  if (keeper.dive.delay > 0) {
    keeper.dive.delay -= dt;
    return;
  }
  const dy = keeper.dive.targetY - keeper.y;
  const step = DIVE_SPEED * dt;
  if (Math.abs(dy) <= step) keeper.y = keeper.dive.targetY;
  else keeper.y += Math.sign(dy) * step;
  keeper.x = defendGoalX(keeper.team) + (keeper.team === 0 ? 16 : -16);
  if (!state.shot) keeper.dive.active = false;
}

export function matchMinute(state) {
  return Math.min(90, (state.t / state.duration) * 90);
}

export function clockLabel(state) {
  const total = matchMinute(state) * 60;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function stepMatch(state, dt, input) {
  if (state.phase === 'full') return state;
  state.events.length = 0;

  if (state.phase === 'goal' || state.phase === 'half') {
    state.phaseT -= dt;
    state.t += dt * 0.25;
    for (const p of state.players) {
      if (p.celebrate > 0) p.celebrate -= dt;
      const home = homePosition(p.team, p.roleIdx);
      moveToward(state, p, home.x, home.y, false, dt);
    }
    if (state.phase === 'goal') {
      state.ball.vx *= 0.9;
      state.ball.vy *= 0.9;
      state.ball.x += state.ball.vx * dt;
      state.ball.y += state.ball.vy * dt;
    }
    if (state.phaseT <= 0) {
      const next = state.phase === 'goal' ? 1 - state.goals[state.goals.length - 1].team : 1;
      state.phase = 'play';
      kickoff(state, next);
      state.events.push({ type: 'whistle' });
    }
    return state;
  }

  state.t += dt;
  if (!state.halfDone && state.t >= state.duration / 2) {
    state.halfDone = true;
    state.phase = 'half';
    state.phaseT = HALF_TIME_SEC;
    state.events.push({ type: 'whistle', long: true });
    return state;
  }
  if (state.t >= state.duration) {
    state.phase = 'full';
    state.events.push({ type: 'whistle', long: true });
    return state;
  }

  for (const p of state.players) {
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.kickCd > 0) p.kickCd -= dt;
  }

  // Human control.
  const human = state.humanTeam >= 0 ? state.players[state.controlled] : null;
  if (input && human) {
    if (input.switchPlayer) {
      const mates = state.players.filter((p) => p.team === state.humanTeam && p.role !== 'GK');
      let bestMate = null;
      let bestD = Infinity;
      for (const m of mates) {
        if (m.id === human.id) continue;
        const d = dist(m.x, m.y, state.ball.x, state.ball.y);
        if (d < bestD) {
          bestD = d;
          bestMate = m;
        }
      }
      if (bestMate) state.controlled = bestMate.id;
    }
    const me = state.players[state.controlled];
    const mvx = input.mx || 0;
    const mvy = input.my || 0;
    const mLen = Math.hypot(mvx, mvy);
    if (mLen > 0.05) {
      moveToward(state, me, me.x + mvx * 90, me.y + mvy * 90, !!input.sprint, dt);
    } else {
      moveToward(state, me, me.x, me.y, false, dt);
    }
    if (state.owner === me.id) {
      if (input.shootHeld) state.charge = Math.min(1, state.charge + dt * 1.5);
      if (input.shootReleased && me.kickCd <= 0) {
        const power = Math.max(0.22, state.charge);
        let aimX;
        let aimY;
        if (input.aimX != null && input.aimY != null) {
          aimX = input.aimX;
          aimY = input.aimY;
        } else {
          aimX = attackGoalX(me.team);
          aimY = state.ball.y + Math.sin(me.face) * 160;
        }
        shootBall(state, me, power, aimX, aimY);
        state.charge = 0;
      }
      if (input.pass && me.kickCd <= 0) {
        const dirX = mLen > 0.05 ? mvx : Math.cos(me.face);
        const dirY = mLen > 0.05 ? mvy : Math.sin(me.face);
        const target = pickPassTarget(state, me, dirX, dirY);
        if (target) passBall(state, me, target);
      }
    } else {
      state.charge = 0;
      if (input.tackle) attemptTackle(state, me);
    }
  }

  // AI for everyone else.
  for (const p of state.players) {
    if (input && state.humanTeam >= 0 && p.id === state.controlled) continue;
    if (p.role === 'GK' && p.dive.active) {
      stepKeeperDive(state, p, dt);
      continue;
    }
    const d = decideAI(state, p);
    if (d.action) {
      if (d.action.kind === 'shoot') shootBall(state, p, d.action.power, d.action.aimX, d.action.aimY);
      else if (d.action.kind === 'pass') passBall(state, p, state.players[d.action.targetId]);
      else if (d.action.kind === 'tackle') attemptTackle(state, p);
    }
    moveToward(state, p, d.tx, d.ty, d.sprint, dt);
  }

  // Light body separation so players do not stack.
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 4;
      if (d > 0.01 && d < min) {
        const push = ((min - d) / 2) * 0.7;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }

  stepBall(state, dt);
  return state;
}

function pickPassTarget(state, p, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  const len = Math.hypot(dirX, dirY) || 1;
  for (const mate of state.players) {
    if (mate.team !== p.team || mate.id === p.id || mate.role === 'GK') continue;
    const dx = mate.x - p.x;
    const dy = mate.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const score = ((dx * dirX + dy * dirY) / (d * len)) * 200 - d * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Play a whole match with both sides on AI. Used by tests and demo scenes.
export function simulateMatch(opts) {
  const state = createMatch({ ...(opts || {}), humanTeam: -1 });
  const maxSteps = Math.ceil(state.duration / STEP) + 60 * 30;
  let steps = 0;
  while (state.phase !== 'full' && steps < maxSteps) {
    stepMatch(state, STEP, null);
    steps++;
  }
  return state;
}

export { STEP as MATCH_STEP };
