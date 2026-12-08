// STARSTRIKE FC match engine. Pure simulation with no DOM access, so Node
// tests can play whole matches headlessly. The browser layer feeds human
// input in and reads state out; everything random flows from state.rng.
//
// On top of the ball-and-players simulation the engine keeps a full
// broadcast layer: live statistics (possession, shots, shots on target,
// expected goals per shot, passes, tackles, saves), a momentum meter, a
// running commentary feed written from real match events, shot readouts
// (speed in m/s and xG), event popups and a ball trail. Every number the
// HUD shows is computed here, so headless tests can verify them.
//
// Iteration #4 adds weather and tactics to the same deterministic core:
// rain (seed-derived or chosen) makes the ball skid farther, boots grip
// less and sprinters slip on sharp cuts; through balls, third-man runs
// and press traps are detected from real pass and pressure events and
// drive the tactical arrows and headline banners; finesse shots bend
// with a gentle curl. All of it draws on the match RNG, so a seed still
// replays a match exactly, slips and splashes included.

import {
  BALL_DAMPING, BALL_GRAVITY, BALL_R, BASE_SPEED, CROSSBAR_Z,
  DIFFICULTIES, DIVE_REACH, DIVE_SPEED, GOAL_CELEBRATION_SEC, GOAL_DEPTH,
  HALF_TIME_SEC, KEEPER_REACH, KEEPER_SPEED, PASS_SPEED, PICKUP_RANGE,
  PITCH, PITCH_LENGTH_M, PLAYER_R, SHOT_SPEED_MAX, SHOT_SPEED_MIN,
  SPRINT_MULT, TACKLE_RANGE, attackGoalX, defendGoalX, goalMouthBottom,
  goalMouthTop, pitchCenterX, pitchCenterY,
} from './config.js';
import { ROLES, decideAI, dist, homePosition, keeperOf, nearestOfTeam } from './ai.js';
import { bell, chance, makeRng, randRange } from './random.js';
import { CLUBS, playerInfo, surname } from './teams.js';

const STEP = 1 / 60;
const M_PER_PX = PITCH_LENGTH_M / PITCH.w;

function freshStats() {
  return {
    possessionTime: 0, shots: 0, onTarget: 0, xg: 0,
    passes: 0, passesCompleted: 0, tackles: 0, saves: 0, blocks: 0, posts: 0,
    through: 0, thirdMan: 0, pressTraps: 0, slips: 0,
  };
}

// Expected-goals value of a shot: closer to goal and with a wider angle to
// the two posts means a better chance. Bounded to a believable 0.02..0.88.
export function shotXg(state, p, aimX, aimY) {
  const gx = attackGoalX(p.team);
  const d = dist(state.ball.x, state.ball.y, gx, pitchCenterY());
  const aTop = Math.atan2(goalMouthTop() - state.ball.y, gx - state.ball.x);
  const aBot = Math.atan2(goalMouthBottom() - state.ball.y, gx - state.ball.x);
  const angle = Math.abs(aBot - aTop);
  const value = 0.02 + 0.85 * Math.exp(-d / 405) * (angle / (angle + 0.3));
  return Math.max(0.02, Math.min(0.88, value));
}

// Possession percentages for the HUD; the two values always sum to 100.
export function possessionPct(state) {
  const a = state.stats[0].possessionTime;
  const b = state.stats[1].possessionTime;
  const total = a + b;
  if (total <= 0) return [50, 50];
  const pa = Math.round((a / total) * 100);
  return [pa, 100 - pa];
}

const COMMENTARY = {
  kickoff: [
    '{club} get us under way under the floodlights.',
    'We are off — {club} move the ball first.',
    'The whistle goes and {club} kick off.',
  ],
  shot: [
    '{name} lets fly for {club} — {speed} m/s, xG {xg}!',
    '{name} pulls the trigger! Struck at {speed} m/s (xG {xg}).',
    'A strike from {name} of {club} — {speed} m/s, xG {xg}.',
  ],
  bigChance: [
    'HUGE chance! {name} is through for {club} — xG {xg}!',
    '{name} cannot miss from there... xG {xg} for {club}!',
    'What an opening for {name}! The chance is worth {xg} xG.',
  ],
  save: [
    'SAVED! {keeper} throws himself across to deny {name}!',
    '{keeper} reads it all the way — a fine stop from {name}\'s effort!',
    'What a save by {keeper}! {name} is left holding his head.',
  ],
  goal: [
    'GOAL! {name} scores for {club}! The crowd erupts!',
    'IT IS IN! {name} finds the net for {club}!',
    '{name} buries it! {club} celebrate in front of the stand!',
  ],
  post: [
    'OFF THE POST! {name} rattles the woodwork for {club}!',
    'So close — {name}\'s shot crashes back off the post!',
  ],
  block: [
    'Blocked! {name} throws his body in the way for {club}.',
    'A brave block by {name} — {club} survive the scare.',
  ],
  tackle: [
    '{name} wins it back for {club} with a crunching tackle.',
    'Strong challenge from {name} — {club} turn defence into attack.',
    '{name} steps in and takes the ball for {club}.',
  ],
  miss: [
    '{name} drags it wide — {club} let a good opening slip.',
    'Over the bar from {name}. The chance goes begging for {club}.',
  ],
  buildup: [
    '{club} are knocking the ball around with real patience.',
    'Lovely one-touch football from {club} in midfield.',
    '{club} keep probing, looking for the gap.',
  ],
  through: [
    'THROUGH BALL! {name} is released into the space for {club}!',
    'Split the defence! {name} races onto it for {club}!',
  ],
  thirdman: [
    'THIRD-MAN RUN! {club} carve them open with the give-and-go!',
    'Beautiful combination — the third man is away for {club}!',
  ],
  press: [
    'PRESS TRAP! {club} swarm the carrier and win it high!',
    'The trap snaps shut — {club} steal it in the press!',
  ],
  curl: [
    '{name} bends it with the inside of the boot for {club}!',
    'Curling effort from {name} — it is bending away!',
  ],
  leveller: [
    'RAIN-SOAKED LEVELLER! {name} drags {club} level in the downpour!',
    'Level again! {name} slides it home through the rain for {club}!',
  ],
  half: [
    'Half time: {score}. Both benches will have plenty to say.',
  ],
  full: [
    'Full time: {score}. What a contest that was!',
  ],
};

export function addCommentary(state, kind, fields) {
  const templates = COMMENTARY[kind] || COMMENTARY.buildup;
  const template = templates[state.commentarySeq % templates.length];
  state.commentarySeq += 1;
  let text = template;
  for (const [key, value] of Object.entries(fields || {})) {
    text = text.split(`{${key}}`).join(String(value));
  }
  state.commentary.push({
    minute: Math.max(1, Math.min(90, Math.round(matchMinute(state)))),
    kind,
    text,
  });
  if (state.commentary.length > 80) state.commentary.shift();
}

function setPopup(state, kind, text, sub, x, y, ttl) {
  state.popup = { kind, text, sub: sub || '', x, y, t: 0, ttl: ttl || 1.5 };
}

// Broadcast headline banner for the big moments: box chances, third-man
// runs, press-trap turnovers and rain-soaked levellers.
function setHeadline(state, text, sub, team, ttl) {
  state.headline = { text, sub: sub || '', team: team == null ? -1 : team, t: 0, ttl: ttl || 2.4 };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function shiftMomentum(state, team, amount) {
  state.momentum = Math.max(-1, Math.min(1, state.momentum + (team === 0 ? amount : -amount)));
}

export function createMatch(opts) {
  const {
    homeIdx = 0, awayIdx = 1, seed = 1, difficultyIdx = 1,
    durationSec = 120, humanTeam = 0, weather: weatherOpt,
  } = opts || {};
  // Weather comes from its own seeded stream so the match RNG sequence is
  // untouched: unchosen weather rains in about four matches in ten, and a
  // rainy night carries a WET percentage that honestly drives the physics
  // below (ball slides farther, boots grip less, sprinters slip).
  const weatherRng = makeRng((seed ^ 0x9e3779b9) >>> 0);
  const rainBySeed = weatherRng() < 0.4;
  const wetBySeed = 55 + Math.floor(weatherRng() * 31);
  const isRain = weatherOpt === 'rain' ? true : weatherOpt === 'clear' ? false : rainBySeed;
  const weather = isRain
    ? { kind: 'rain', wet: wetBySeed, grip: Math.round(100 - wetBySeed / 2), slide: Math.round(wetBySeed / 2) }
    : { kind: 'clear', wet: 0, grip: 100, slide: 0 };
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
    stats: [freshStats(), freshStats()],
    commentary: [],
    commentarySeq: 0,
    momentum: 0,
    popup: null,
    headline: null,
    tactical: null,
    pressTrap: null,
    passChain: null,
    splashes: [],
    splashTimer: 0,
    weather,
    ballDamping: isRain ? 0.72 : BALL_DAMPING,
    trail: [],
    lastShot: null,
    shotHistory: [],
    lastPass: { team: -1, from: -1, target: -1 },
    ball: { x: pitchCenterX(), y: pitchCenterY(), vx: 0, vy: 0, z: 0, vz: 0 },
    players: [],
  };
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const home = homePosition(team, i);
      const info = playerInfo(state.clubIdx[team], i);
      state.players.push({
        id: team * 5 + i,
        team,
        role: ROLES[i],
        roleIdx: i,
        name: info.name,
        number: info.number,
        pos: info.pos,
        rating: info.rating || 70,
        x: home.x, y: home.y, vx: 0, vy: 0,
        face: team === 0 ? 0 : Math.PI,
        tackleCd: 0, kickCd: 0,
        stamina: 1,
        sprinting: false,
        slipT: 0,
        moveAng: team === 0 ? 0 : Math.PI,
        dive: { active: false, delay: 0, targetY: home.y, t: 0, dir: 0 },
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
    p.sprinting = false;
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
  state.tactical = null;
  state.pressTrap = null;
  state.passChain = null;
  state.trail.length = 0;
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
  addCommentary(state, 'kickoff', { club: state.clubs[teamWithBall].name });
}

function playerSpeed(state, p, sprint) {
  const club = state.clubs[p.team];
  let speed = BASE_SPEED * (0.78 + club.pace / 240) * (0.93 + (p.rating || 70) * 0.0014);
  if (p.role === 'GK') speed = KEEPER_SPEED;
  if (p.team !== state.humanTeam) speed *= state.diff.aiSpeed;
  if (sprint) speed *= 1 + (SPRINT_MULT - 1) * (0.35 + 0.65 * p.stamina);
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
  // Wet grass: acceleration and turning grip drop to four fifths, and a
  // sprinter who cuts sharply can slip — a brief stumble at a third of
  // his speed with a splash where his boots went. The slip roll comes
  // from the match RNG, so a rainy match replays slip for slip.
  const rainy = state.weather && state.weather.kind === 'rain';
  if (p.slipT > 0) {
    p.slipT -= dt;
    dvx *= 0.3;
    dvy *= 0.3;
  } else if (rainy && sprint && d > 4) {
    const wantAng = Math.atan2(dy, dx);
    const curSpeed = Math.hypot(p.vx, p.vy);
    if (curSpeed > BASE_SPEED * 0.9 && angleDiff(wantAng, p.moveAng) > 1.15 && chance(state.rng, 0.05)) {
      p.slipT = 0.35;
      state.stats[p.team].slips += 1;
      state.splashes.push({ x: p.x, y: p.y, t: 0, ttl: 0.6 });
      state.events.push({ type: 'slip', x: p.x, y: p.y });
      dvx *= 0.3;
      dvy *= 0.3;
    }
  }
  const blend = Math.min(1, dt * 10 * (rainy ? 0.8 : 1));
  p.vx += (dvx - p.vx) * blend;
  p.vy += (dvy - p.vy) * blend;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 14) p.face = Math.atan2(p.vy, p.vx);
  if (sp > 30) p.moveAng = Math.atan2(p.vy, p.vx);
  // Stamina: sprinting drains the tank, jogging refills it. A tired player
  // still sprints, just with less of the boost (see playerSpeed).
  p.sprinting = !!sprint && sp > BASE_SPEED * 0.9;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - dt * 0.16);
  else p.stamina = Math.min(1, p.stamina + dt * 0.07);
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
  const xg = shotXg(state, p, aimX, aimY);
  const speedMs = speed * M_PER_PX;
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
    dir: Math.sign(crossY - keeper.y) || 1,
  };
  // Finesse curl: a low-power strike aimed away from centre bends in
  // flight (a gentle Magnus curve, applied in stepBall). Blasts fly
  // straight; placed efforts bend toward the corner they were aimed at.
  const lateral = Math.max(-1, Math.min(1, (aimY - pitchCenterY()) / ((goalMouthBottom() - goalMouthTop()) / 2)));
  const curve = power <= 0.5 ? lateral * (0.5 - power) * 1.7 : 0;
  state.shot = { team: p.team, shooter: p.id, power, crossY, crossZ, resolved: false, xg, speedMs, curve };
  state.stats[p.team].shots += 1;
  state.stats[p.team].xg += xg;
  state.lastShot = {
    team: p.team, shooter: p.id, name: p.name, speedMs, xg, t: state.t, outcome: 'In flight',
  };
  state.shotHistory.push({ team: p.team, shooter: p.id, xg, speedMs, minute: Math.round(matchMinute(state)) });
  shiftMomentum(state, p.team, 0.12 + xg * 0.45);
  setPopup(state, 'shot', `${speedMs.toFixed(1)} m/s · xG ${xg.toFixed(2)}`, surname(p.name), state.ball.x, state.ball.y - 34, 1.6);
  addCommentary(state, xg >= 0.3 ? 'bigChance' : 'shot', {
    name: surname(p.name), club: club.name, speed: speedMs.toFixed(1), xg: xg.toFixed(2),
  });
  if (Math.abs(curve) > 0.16) {
    addCommentary(state, 'curl', { name: surname(p.name), club: club.name });
  }
  // The big-chance headline: a shooter in the box with a real chance
  // gets the full broadcast treatment.
  if (xg >= 0.3) {
    const inBox = Math.abs(gx - p.x) < 175 && Math.abs(p.y - pitchCenterY()) < 165;
    setHeadline(
      state,
      inBox ? `${surname(p.name).toUpperCase()} IN THE BOX!` : 'BIG CHANCE!',
      `${club.name} · xG ${xg.toFixed(2)}`,
      p.team,
      2.2,
    );
  }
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
  const speed = PASS_SPEED * Math.max(0.7, Math.min(1.5, len / 350));
  state.ball.vx = (dx / len) * speed;
  state.ball.vy = (dy / len) * speed;
  state.ball.vz = 0;
  state.ball.z = 0;
  state.owner = -1;
  state.passTarget = target.id;
  state.lastTouch = p.team;
  state.lastPass = { team: p.team, from: p.id, target: target.id };
  state.stats[p.team].passes += 1;
  // Tactical reads. A through ball is played into space ahead of the
  // runner: the target point sits well beyond the receiver toward goal.
  // A third-man run is the give-and-go: B returns the ball to A, or
  // lays it off to a third runner breaking beyond, within a breath of
  // receiving it.
  const dir = p.team === 0 ? 1 : -1;
  const beyondRunner = (tx - target.x) * dir;
  const passAdvance = (tx - p.x) * dir;
  if (beyondRunner > 34 && passAdvance > 70) {
    state.stats[p.team].through += 1;
    state.tactical = {
      kind: 'through',
      from: { x: state.ball.x, y: state.ball.y },
      to: { x: tx, y: ty },
      t: 0, ttl: 1.15, team: p.team,
    };
    addCommentary(state, 'through', { name: surname(target.name), club: state.clubs[p.team].name });
  }
  const prev = state.passChain;
  if (prev && prev.team === p.team && prev.to === p.id && state.t - prev.t <= 1.2) {
    const giveAndGo = target.id === prev.from;
    const thirdRun = (target.x - p.x) * dir > 36;
    if (giveAndGo || thirdRun) {
      state.stats[p.team].thirdMan += 1;
      state.tactical = {
        kind: 'thirdman',
        from: { x: prev.fromPos.x, y: prev.fromPos.y },
        to: { x: tx, y: ty },
        t: 0, ttl: 1.5, team: p.team,
      };
      setHeadline(state, '3RD-MAN RUN!', `${state.clubs[p.team].name} carve them open`, p.team, 2.2);
      addCommentary(state, 'thirdman', { club: state.clubs[p.team].name });
    }
  }
  state.passChain = {
    team: p.team, from: p.id, to: target.id, t: state.t,
    fromPos: { x: p.x, y: p.y },
  };
  if (state.stats[p.team].passes % 9 === 0) {
    addCommentary(state, 'buildup', { club: state.clubs[p.team].name });
  }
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
    state.ball.vx = Math.cos(ang) * 200;
    state.ball.vy = Math.sin(ang) * 200;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.stats[p.team].tackles += 1;
    shiftMomentum(state, p.team, 0.08);
    addCommentary(state, 'tackle', { name: surname(p.name), club: club.name });
    // A tackle that springs a set press trap is a headline moment.
    if (state.pressTrap && state.pressTrap.team === owner.team) {
      setHeadline(state, 'PRESS TRAP!', `${club.name} win it back high`, p.team, 2.2);
      addCommentary(state, 'press', { club: club.name });
      state.pressTrap = null;
    }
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
  const shot = state.shot && state.shot.team === scoringTeam ? state.shot : null;

  if (inMouth && ball.z <= CROSSBAR_Z) {
    const keeper = keeperOf(state, defendingTeam);
    const power = shot ? shot.power : 0.4;
    let reach = keeper.dive.active ? DIVE_REACH : KEEPER_REACH;
    reach -= power * 15 + ball.z * 0.45;
    if (Math.abs(ball.y - keeper.y) <= reach && state.lastTouch === scoringTeam) {
      // Saved: parried away from goal.
      ball.vx = -ball.vx * 0.42;
      ball.vy = (ball.y >= keeper.y ? 1 : -1) * randRange(state.rng, 120, 255);
      ball.vz = 90;
      ball.x = side === 0 ? PITCH.x + BALL_R + 2 : PITCH.x + PITCH.w - BALL_R - 2;
      keeper.dive.active = false;
      state.stats[defendingTeam].saves += 1;
      state.stats[scoringTeam].onTarget += 1;
      if (state.lastShot) state.lastShot.outcome = 'Saved';
      shiftMomentum(state, defendingTeam, 0.1);
      setPopup(state, 'save', 'SAVED!', surname(keeper.name), keeper.x, keeper.y - 66, 1.6);
      addCommentary(state, 'save', {
        keeper: surname(keeper.name),
        name: shot ? surname(state.players[shot.shooter].name) : state.clubs[scoringTeam].abbr,
      });
      state.shot = null;
      state.events.push({ type: 'save', x: ball.x, y: ball.y });
      return;
    }
    // GOAL.
    state.score[scoringTeam] += 1;
    state.stats[scoringTeam].onTarget += 1;
    const scorer = shot ? shot.shooter : state.lastTouch >= 0 ? nearestOfTeam(state, scoringTeam, ball.x, ball.y, true)?.id ?? -1 : -1;
    const scorerPlayer = scorer >= 0 ? state.players[scorer] : null;
    const minute = Math.max(1, Math.min(90, Math.round(matchMinute(state))));
    state.goals.push({
      team: scoringTeam,
      scorer,
      scorerName: scorerPlayer ? scorerPlayer.name : state.clubs[scoringTeam].name,
      number: scorerPlayer ? scorerPlayer.number : 0,
      minute,
      xg: shot ? shot.xg : 0,
    });
    state.lastScorer = scorer;
    if (state.lastShot) state.lastShot.outcome = 'Goal';
    shiftMomentum(state, scoringTeam, 0.5);
    addCommentary(state, 'goal', {
      name: scorerPlayer ? surname(scorerPlayer.name) : state.clubs[scoringTeam].abbr,
      club: state.clubs[scoringTeam].name,
    });
    // An equaliser in the rain gets its own headline.
    if (state.weather && state.weather.kind === 'rain' && state.score[0] === state.score[1]) {
      setHeadline(
        state,
        'RAIN-SOAKED LEVELLER!',
        `${scorerPlayer ? surname(scorerPlayer.name) : state.clubs[scoringTeam].abbr} · ${state.clubs[0].abbr} ${state.score[0]}-${state.score[1]} ${state.clubs[1].abbr}`,
        scoringTeam,
        2.8,
      );
      addCommentary(state, 'leveller', {
        name: scorerPlayer ? surname(scorerPlayer.name) : state.clubs[scoringTeam].abbr,
        club: state.clubs[scoringTeam].name,
      });
    }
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
    if (shot) {
      state.stats[scoringTeam].posts += 1;
      if (state.lastShot) state.lastShot.outcome = 'Off the post';
      setPopup(state, 'post', 'OFF THE POST!', '', ball.x, ball.y - 36, 1.6);
      addCommentary(state, 'post', {
        name: surname(state.players[shot.shooter].name), club: state.clubs[scoringTeam].name,
      });
    }
    state.shot = null;
    state.events.push({ type: 'post', x: ball.x, y: ball.y });
    return;
  }

  // Wide or over the bar: goal kick for the defending keeper.
  const keeper = keeperOf(state, defendingTeam);
  if (shot) {
    if (state.lastShot) state.lastShot.outcome = ball.z > CROSSBAR_Z ? 'Over the bar' : 'Wide';
    if (shot.xg >= 0.2) {
      addCommentary(state, 'miss', {
        name: surname(state.players[shot.shooter].name), club: state.clubs[scoringTeam].name,
      });
    }
  }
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
    state.trail.length = 0;
    return;
  }

  // Finesse curl bends the flight sideways while the shot is live.
  if (state.shot && state.shot.curve) {
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 40) {
      const bend = state.shot.curve * 300 * dt;
      ball.vx += (-ball.vy / sp) * bend;
      ball.vy += (ball.vx / sp) * bend;
    }
  }
  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // On a wet pitch the ball keeps 72% of its speed each second instead
  // of 55% — passes and shots skid on through the surface water.
  const damp = Math.pow(state.ballDamping || BALL_DAMPING, dt);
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

  // Ball trail for fast free balls (shots and driven passes).
  const speedNow = Math.hypot(ball.vx, ball.vy);
  if (speedNow > 320) {
    const last = state.trail[state.trail.length - 1];
    if (!last || dist(last.x, last.y, ball.x, ball.y) > 16) {
      state.trail.push({ x: ball.x, y: ball.y, z: ball.z });
      if (state.trail.length > 16) state.trail.shift();
    }
  } else if (state.trail.length) {
    state.trail.shift();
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
    const catchable = speed < 720 || best.role === 'GK';
    if (catchable && ball.z < 26) {
      // A keeper gathering a shot counts as a save and a shot on target.
      if (best.role === 'GK' && state.shot && state.shot.team !== best.team) {
        state.stats[best.team].saves += 1;
        state.stats[state.shot.team].onTarget += 1;
        if (state.lastShot) state.lastShot.outcome = 'Caught by keeper';
        setPopup(state, 'save', 'SAVED!', surname(best.name), best.x, best.y - 66, 1.4);
        addCommentary(state, 'save', {
          keeper: surname(best.name), name: surname(state.players[state.shot.shooter].name),
        });
      }
      if (state.lastPass.target === best.id && state.lastPass.team === best.team) {
        state.stats[best.team].passesCompleted += 1;
      }
      state.owner = best.id;
      state.lastTouch = best.team;
      state.passTarget = -1;
      state.shot = null;
      best.dive.active = false;
      if (best.role === 'GK') best.kickCd = Math.max(best.kickCd, 0.8);
      if (state.humanTeam === best.team) state.controlled = best.id;
      state.events.push({ type: 'pickup' });
    } else if (speed >= 270) {
      // Blocked by a body: the ball ricochets loose.
      const ang = Math.atan2(ball.y - best.y, ball.x - best.x);
      ball.vx = Math.cos(ang) * speed * 0.38;
      ball.vy = Math.sin(ang) * speed * 0.38;
      ball.x = best.x + Math.cos(ang) * (PLAYER_R + BALL_R + 2);
      ball.y = best.y + Math.sin(ang) * (PLAYER_R + BALL_R + 2);
      if (state.shot && state.shot.team !== best.team) {
        state.stats[best.team].blocks += 1;
        if (state.lastShot) state.lastShot.outcome = 'Blocked';
        setPopup(state, 'block', 'BLOCKED!', surname(best.name), ball.x, ball.y - 34, 1.2);
        addCommentary(state, 'block', { name: surname(best.name), club: state.clubs[best.team].name });
      }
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

export function halfLabel(state) {
  if (state.phase === 'full') return 'FULL TIME';
  if (state.phase === 'half') return 'HALF TIME';
  return state.halfDone ? '2ND HALF' : '1ST HALF';
}

export function stepMatch(state, dt, input) {
  if (state.phase === 'full') return state;
  state.events.length = 0;

  if (state.popup) {
    state.popup.t += dt;
    if (state.popup.t >= state.popup.ttl) state.popup = null;
  }
  if (state.headline) {
    state.headline.t += dt;
    if (state.headline.t >= state.headline.ttl) state.headline = null;
  }
  if (state.tactical) {
    state.tactical.t += dt;
    if (state.tactical.t >= state.tactical.ttl) state.tactical = null;
  }
  // Splash rings age out; fresh rain rings spawn from the match RNG so
  // the wet pitch sparkles identically on a replay.
  for (let i = state.splashes.length - 1; i >= 0; i--) {
    state.splashes[i].t += dt;
    if (state.splashes[i].t >= state.splashes[i].ttl) state.splashes.splice(i, 1);
  }
  if (state.weather && state.weather.kind === 'rain' && state.phase === 'play') {
    state.splashTimer -= dt;
    if (state.splashTimer <= 0) {
      state.splashTimer = 0.09;
      state.splashes.push({
        x: PITCH.x + state.rng() * PITCH.w,
        y: PITCH.y + state.rng() * PITCH.h,
        t: 0, ttl: 0.55,
      });
      if (state.splashes.length > 46) state.splashes.shift();
    }
  }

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
  // Broadcast bookkeeping: possession clock and momentum decay.
  const possTeam = state.owner >= 0 ? state.players[state.owner].team : state.lastTouch;
  if (possTeam >= 0) state.stats[possTeam].possessionTime += dt;
  state.momentum *= Math.pow(0.5, dt / 18);

  if (!state.halfDone && state.t >= state.duration / 2) {
    state.halfDone = true;
    state.phase = 'half';
    state.phaseT = HALF_TIME_SEC;
    addCommentary(state, 'half', {
      score: `${state.clubs[0].abbr} ${state.score[0]}-${state.score[1]} ${state.clubs[1].abbr}`,
    });
    state.events.push({ type: 'whistle', long: true });
    return state;
  }
  if (state.t >= state.duration) {
    state.phase = 'full';
    addCommentary(state, 'full', {
      score: `${state.clubs[0].abbr} ${state.score[0]}-${state.score[1]} ${state.clubs[1].abbr}`,
    });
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

  // Press trap: two or more opponents closing within tackling range of
  // the ball carrier spring the trap — counted once per springing, and
  // drawn as a converging ring until the carrier escapes or loses it.
  if (state.owner >= 0) {
    const carrier = state.players[state.owner];
    let closers = 0;
    for (const p of state.players) {
      if (p.team !== carrier.team && dist(p.x, p.y, carrier.x, carrier.y) <= TACKLE_RANGE + 18) closers += 1;
    }
    if (closers >= 2) {
      if (!state.pressTrap || state.pressTrap.team !== carrier.team) {
        state.stats[1 - carrier.team].pressTraps += 1;
      }
      state.pressTrap = { x: carrier.x, y: carrier.y, t: 0, ttl: 0.7, team: carrier.team, count: closers };
    } else if (state.pressTrap) {
      state.pressTrap.t += dt;
      if (state.pressTrap.t >= state.pressTrap.ttl) state.pressTrap = null;
    }
  } else if (state.pressTrap) {
    state.pressTrap.t += dt;
    if (state.pressTrap.t >= state.pressTrap.ttl) state.pressTrap = null;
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
