// Opponent and teammate brains. Pure functions over match state: given a
// player, decide where to run and whether to shoot, pass or tackle. All
// randomness comes from state.rng so simulations stay reproducible.

import {
  PITCH, SHOOT_RANGE_AI, TACKLE_RANGE, attackGoalX, defendGoalX,
  goalMouthBottom, goalMouthTop, pitchCenterX, pitchCenterY,
} from './config.js';
import { bell, chance, randRange } from './random.js';

export const ROLES = ['GK', 'DF', 'MF', 'MF', 'FW'];

// Formation homes as pitch fractions for a team defending the left goal.
const HOMES = [
  { fx: 0.035, fy: 0.5 },
  { fx: 0.22, fy: 0.5 },
  { fx: 0.4, fy: 0.27 },
  { fx: 0.4, fy: 0.73 },
  { fx: 0.58, fy: 0.5 },
];

export function homePosition(team, roleIdx) {
  const h = HOMES[roleIdx];
  const fx = team === 0 ? h.fx : 1 - h.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + h.fy * PITCH.h };
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function nearestOfTeam(state, team, x, y, outfieldOnly) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team) continue;
    if (outfieldOnly && p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function keeperOf(state, team) {
  return state.players.find((p) => p.team === team && p.role === 'GK');
}

// Where an AI shooter aims: a corner away from the keeper, with placement
// error shrinking as the club's shooting rating grows.
export function aiShootAim(state, p) {
  const club = state.clubs[p.team];
  const gx = attackGoalX(p.team);
  const keeper = keeperOf(state, 1 - p.team);
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  const mid = pitchCenterY();
  const preferTop = keeper.y > mid;
  const corner = preferTop ? top + randRange(state.rng, 10, 30) : bottom - randRange(state.rng, 10, 30);
  const err = bell(state.rng) * (46 - club.shooting * 0.32);
  return { x: gx, y: corner + err };
}

export function choosePassTarget(state, p, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  const dirLen = Math.hypot(dirX, dirY) || 1;
  for (const mate of state.players) {
    if (mate.team !== p.team || mate.id === p.id || mate.role === 'GK') continue;
    const dx = mate.x - p.x;
    const dy = mate.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const alignment = (dx * dirX + dy * dirY) / (d * dirLen);
    const openness = distToNearestOpponent(state, mate);
    const advance = p.team === 0 ? dx : -dx;
    const score = alignment * 160 + Math.min(openness, 160) * 0.7 + advance * 0.35 - d * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function distToNearestOpponent(state, p) {
  let best = Infinity;
  for (const o of state.players) {
    if (o.team === p.team) continue;
    best = Math.min(best, dist(p.x, p.y, o.x, o.y));
  }
  return best;
}

// Main decision entry. Returns {tx, ty, sprint, action} where action is
// null or {kind:'shoot'|'pass'|'tackle', ...}.
export function decideAI(state, p) {
  const ball = state.ball;
  const club = state.clubs[p.team];
  const diff = state.diff;
  const dirSign = p.team === 0 ? 1 : -1;
  const home = homePosition(p.team, p.roleIdx);

  if (p.role === 'GK') {
    const lineX = defendGoalX(p.team) + (p.team === 0 ? 40 : -40);
    const trackY = pitchCenterY() * 0.45 + ball.y * 0.55;
    const ty = Math.max(goalMouthTop() - 40, Math.min(goalMouthBottom() + 40, trackY));
    // A keeper holding the ball rolls it out to a midfielder.
    if (state.owner === p.id && p.kickCd <= 0) {
      const mate = choosePassTarget(state, p, dirSign, 0);
      if (mate) return { tx: lineX, ty, sprint: false, action: { kind: 'pass', targetId: mate.id } };
    }
    return { tx: lineX, ty, sprint: false, action: null };
  }

  // With the ball: drive at goal, shoot in range, pass when crowded.
  if (state.owner === p.id) {
    const gx = attackGoalX(p.team);
    const dGoal = dist(p.x, p.y, gx, pitchCenterY());
    const range = SHOOT_RANGE_AI * (0.82 + club.shooting / 260);
    if (dGoal < range && p.kickCd <= 0) {
      const aim = aiShootAim(state, p);
      const power = Math.max(0.45, Math.min(1, dGoal / 460 + randRange(state.rng, 0, 0.18)));
      return { tx: p.x, ty: p.y, sprint: false, action: { kind: 'shoot', power, aimX: aim.x, aimY: aim.y } };
    }
    const pressure = distToNearestOpponent(state, p);
    if (pressure < 100 && p.kickCd <= 0 && chance(state.rng, 0.05)) {
      const mate = choosePassTarget(state, p, dirSign, ball.y - p.y);
      if (mate) return { tx: p.x, ty: p.y, sprint: false, action: { kind: 'pass', targetId: mate.id } };
    }
    const laneY = pitchCenterY() + (p.roleIdx === 2 ? -145 : p.roleIdx === 3 ? 145 : 0);
    const weave = Math.sin(state.t * 1.7 + p.id * 2.3) * 60;
    return {
      tx: gx - dirSign * 54,
      ty: Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.h - 30, laneY + weave)),
      sprint: dGoal > 295,
      action: null,
    };
  }

  const owner = state.owner >= 0 ? state.players[state.owner] : null;
  const ballShiftX = (ball.x - pitchCenterX()) * 0.24;
  const ballShiftY = (ball.y - pitchCenterY()) * 0.14;

  // Loose ball: the closest outfielder from each side hunts it.
  if (!owner) {
    const chaser = nearestOfTeam(state, p.team, ball.x, ball.y, true);
    if (chaser && chaser.id === p.id) {
      return { tx: ball.x + ball.vx * 0.18, ty: ball.y + ball.vy * 0.18, sprint: true, action: null };
    }
    return { tx: home.x + ballShiftX, ty: home.y + ballShiftY, sprint: false, action: null };
  }

  // Our ball: support runs. The forward stretches the defence, midfielders
  // offer angles, the defender stays goalside of the halfway line.
  if (owner.team === p.team) {
    let tx = home.x + ballShiftX + dirSign * 80;
    let ty = home.y + ballShiftY;
    if (p.role === 'FW') {
      tx = owner.x + dirSign * randRange(state.rng, 200, 280);
      ty = pitchCenterY() + (owner.y < pitchCenterY() ? 120 : -120);
    } else if (p.role === 'MF') {
      tx = owner.x + dirSign * 120;
      ty = home.y + ballShiftY * 1.6;
    } else {
      tx = home.x + ballShiftX * 0.7;
    }
    tx = Math.max(PITCH.x + 24, Math.min(PITCH.x + PITCH.w - 24, tx));
    ty = Math.max(PITCH.y + 24, Math.min(PITCH.y + PITCH.h - 24, ty));
    return { tx, ty, sprint: p.role === 'FW', action: null };
  }

  // Their ball: press, contain, mark.
  const presser = nearestOfTeam(state, p.team, owner.x, owner.y, true);
  if (presser && presser.id === p.id) {
    const d = dist(p.x, p.y, owner.x, owner.y);
    if (d < TACKLE_RANGE + 6 && p.tackleCd <= 0) {
      return { tx: owner.x, ty: owner.y, sprint: true, action: { kind: 'tackle' } };
    }
    const jockey = diff.press < 0.6 ? 44 : 14;
    const dx = owner.x - p.x;
    const dy = owner.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return {
      tx: owner.x - (dx / len) * jockey,
      ty: owner.y - (dy / len) * jockey,
      sprint: d > 120,
      action: null,
    };
  }
  const markTight = 0.55 + club.defence / 220;
  const tx = home.x + ballShiftX * markTight - dirSign * 30;
  const ty = home.y + ballShiftY * markTight;
  return { tx, ty, sprint: false, action: null };
}
