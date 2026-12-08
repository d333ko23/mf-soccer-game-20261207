// Staged, deterministic scenes for screenshots
// (?shot=goalrain|boxchance|shootout|league). Each scene is built from
// the real match engine — real players, real statistics, real
// commentary entries — so the captures show the game exactly as it
// plays. Iteration #4 stages four dramatic moments instead of a menu:
// a rain-soaked leveller with the ball in the net, a striker in the box
// under the headline banner with a through-ball arrow, the fifth kick
// of a shootout at match point, and a tight league table mid-season.

import { GOAL_DEPTH, PITCH, goalMouthTop, pitchCenterY } from './config.js';
import { createShootout } from './challenges.js';
import { createLeague } from './teams.js';
import { createMatch } from './world.js';

function stagedMatch(seed, weather) {
  return createMatch({
    homeIdx: 0, awayIdx: 1, seed, difficultyIdx: 1, durationSec: 120,
    humanTeam: 0, weather,
  });
}

function place(m, id, x, y, face, vx, vy) {
  const p = m.players[id];
  p.x = x;
  p.y = y;
  p.vx = vx || 0;
  p.vy = vy || 0;
  if (face != null) p.face = face;
}

function stageStats(m, home, away) {
  const base = {
    possessionTime: 0, shots: 0, onTarget: 0, xg: 0, passes: 0,
    passesCompleted: 0, tackles: 0, saves: 0, blocks: 0, posts: 0,
    through: 0, thirdMan: 0, pressTraps: 0, slips: 0,
  };
  m.stats[0] = { ...base, ...home };
  m.stats[1] = { ...base, ...away };
}

export function buildShot(name, seed) {
  if (name === 'goalrain') {
    // 84th minute, rain hammering down: Cole has just slid home the
    // equaliser. Ball in the net, GOAL banner, rain-soaked leveller
    // headline, WET chip on the HUD, keeper beaten at full stretch.
    const m = stagedMatch(seed, 'rain');
    m.weather = { kind: 'rain', wet: 68, grip: 66, slide: 34 };
    m.ballDamping = 0.72;
    m.halfDone = true;
    m.t = (84 / 90) * m.duration;
    m.score = [2, 2];
    m.goals = [
      { team: 1, scorer: 9, scorerName: 'Leo Mercer', number: 11, minute: 22, xg: 0.38 },
      { team: 0, scorer: 4, scorerName: 'Rylan Cole', number: 9, minute: 47, xg: 0.51 },
      { team: 1, scorer: 9, scorerName: 'Leo Mercer', number: 11, minute: 71, xg: 0.44 },
      { team: 0, scorer: 4, scorerName: 'Rylan Cole', number: 9, minute: 84, xg: 0.47 },
    ];
    stageStats(m,
      { possessionTime: 440, shots: 12, onTarget: 7, xg: 2.61, passes: 188, passesCompleted: 151, tackles: 10, saves: 3, blocks: 1, posts: 1, through: 4, thirdMan: 2, pressTraps: 3, slips: 5 },
      { possessionTime: 330, shots: 8, onTarget: 4, xg: 1.12, passes: 149, passesCompleted: 112, tackles: 12, saves: 5, blocks: 2, posts: 0, through: 2, thirdMan: 1, pressTraps: 2, slips: 6 });
    m.momentum = 0.86;
    m.commentary = [
      { minute: 80, kind: 'save', text: 'SAVED! Marr throws himself across to deny Vance!' },
      { minute: 83, kind: 'through', text: 'THROUGH BALL! Cole is released into the space for Northbridge Rovers!' },
      { minute: 84, kind: 'goal', text: 'GOAL! Cole scores for Northbridge Rovers! The crowd erupts!' },
      { minute: 84, kind: 'leveller', text: 'RAIN-SOAKED LEVELLER! Cole drags Northbridge Rovers level in the downpour!' },
    ];
    m.lastShot = { team: 0, shooter: 4, name: 'Rylan Cole', speedMs: 26.9, xg: 0.47, t: m.t, outcome: 'Goal' };
    m.headline = {
      text: 'RAIN-SOAKED LEVELLER!',
      sub: 'Cole · NOR 2-2 KES',
      team: 0, t: 0.4, ttl: 3,
    };
    const cy = pitchCenterY();
    place(m, 0, PITCH.x + 46, cy, 0);
    place(m, 1, PITCH.x + PITCH.w * 0.4, cy + 64, 0.2);
    place(m, 2, PITCH.x + PITCH.w * 0.62, cy - 118, 0.3, 60, 0);
    place(m, 3, PITCH.x + PITCH.w * 0.7, cy + 150, -0.3, 40, 0);
    place(m, 4, PITCH.x + PITCH.w * 0.88, cy + 30, 0.3, 27, 0);
    place(m, 5, PITCH.x + PITCH.w - 40, cy - 78, Math.PI);
    place(m, 6, PITCH.x + PITCH.w * 0.8, cy - 168, Math.PI);
    place(m, 7, PITCH.x + PITCH.w * 0.72, cy + 96, Math.PI);
    place(m, 8, PITCH.x + PITCH.w * 0.56, cy - 40, Math.PI);
    place(m, 9, PITCH.x + PITCH.w * 0.5, cy + 52, Math.PI);
    for (const p of m.players) if (p.team === 0) p.celebrate = 2.2;
    m.players[4].stamina = 0.58;
    m.players[5].dive = { active: true, delay: 0, targetY: cy - 84, t: 0.4, dir: -1 };
    m.phase = 'goal';
    m.phaseT = 2.2;
    m.owner = -1;
    m.lastScorer = 4;
    m.controlled = 4;
    m.ball.x = PITCH.x + PITCH.w + GOAL_DEPTH - 14;
    m.ball.y = cy - 40;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.z = 3;
    m.splashes = [
      { x: PITCH.x + PITCH.w * 0.3, y: cy - 90, t: 0.2, ttl: 0.55 },
      { x: PITCH.x + PITCH.w * 0.55, y: cy + 70, t: 0.35, ttl: 0.55 },
      { x: PITCH.x + PITCH.w * 0.75, y: cy - 30, t: 0.1, ttl: 0.55 },
      { x: PITCH.x + PITCH.w * 0.44, y: cy + 130, t: 0.45, ttl: 0.55 },
    ];
    return {
      screen: 'match',
      match: m,
      confetti: [
        { x: PITCH.x + PITCH.w - 90, y: cy - 40, colors: ['#1d4ed8', '#f8fafc', '#facc15', '#4ade80'] },
        { x: PITCH.x + PITCH.w * 0.5, y: 84, colors: ['#facc15', '#f8fafc', '#93c5fd'] },
      ],
    };
  }

  if (name === 'boxchance') {
    // 63rd minute: Vance has just threaded the through ball and Cole
    // is in the box, keeper set, headline up, control chips live.
    const m = stagedMatch(seed, 'clear');
    m.halfDone = true;
    m.t = (63.2 / 90) * m.duration;
    m.score = [1, 0];
    m.goals = [{ team: 0, scorer: 4, scorerName: 'Rylan Cole', number: 9, minute: 31, xg: 0.42 }];
    stageStats(m,
      { possessionTime: 342, shots: 9, onTarget: 5, xg: 1.86, passes: 142, passesCompleted: 118, tackles: 7, saves: 2, blocks: 1, posts: 1, through: 3, thirdMan: 1, pressTraps: 2, slips: 0 },
      { possessionTime: 258, shots: 5, onTarget: 2, xg: 0.64, passes: 118, passesCompleted: 91, tackles: 9, saves: 4, blocks: 2, posts: 0, through: 1, thirdMan: 0, pressTraps: 3, slips: 0 });
    m.momentum = 0.52;
    m.commentary = [
      { minute: 60, kind: 'tackle', text: 'Strong challenge from Slade — Kestrel Athletic turn defence into attack.' },
      { minute: 62, kind: 'thirdman', text: 'THIRD-MAN RUN! Northbridge Rovers carve them open with the give-and-go!' },
      { minute: 63, kind: 'through', text: 'THROUGH BALL! Cole is released into the space for Northbridge Rovers!' },
      { minute: 63, kind: 'bigChance', text: 'HUGE chance! Cole is through for Northbridge Rovers — xG 0.41!' },
    ];
    m.headline = {
      text: 'COLE IN THE BOX!',
      sub: 'Northbridge Rovers · xG 0.41',
      team: 0, t: 0.3, ttl: 3,
    };
    const cy = pitchCenterY();
    const boxX = PITCH.x + PITCH.w - 128;
    // Northbridge attacking right: Cole in the box on the through ball.
    place(m, 0, PITCH.x + 46, cy, 0);
    place(m, 1, PITCH.x + PITCH.w * 0.38, cy + 58, 0.2, 70, 10);
    place(m, 2, PITCH.x + PITCH.w * 0.66, cy - 96, -0.1, 150, 30);
    place(m, 3, PITCH.x + PITCH.w * 0.58, cy + 168, -0.2, 120, -20);
    place(m, 4, boxX, cy - 26, -0.05, 240, -18);
    // Kestrel defending: keeper set on his line, defenders converging.
    place(m, 5, PITCH.x + PITCH.w - 26, cy - 12, Math.PI);
    place(m, 6, boxX + 66, cy + 64, Math.PI, -190, -30);
    place(m, 7, PITCH.x + PITCH.w * 0.78, cy - 150, Math.PI, -90, 40);
    place(m, 8, PITCH.x + PITCH.w * 0.52, cy + 92, Math.PI, -110, -20);
    place(m, 9, PITCH.x + PITCH.w * 0.46, cy - 108, Math.PI, -60, 30);
    m.players[4].stamina = 0.62;
    m.players[4].sprinting = true;
    m.players[2].stamina = 0.74;
    m.players[6].stamina = 0.58;
    m.owner = 4;
    m.controlled = 4;
    m.ball.x = boxX + 26;
    m.ball.y = cy - 28;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.z = 0;
    m.trail = [
      { x: PITCH.x + PITCH.w * 0.68, y: cy - 92, z: 0 },
      { x: PITCH.x + PITCH.w * 0.74, y: cy - 78, z: 0 },
      { x: PITCH.x + PITCH.w * 0.8, y: cy - 62, z: 0 },
      { x: boxX - 30, y: cy - 42, z: 0 },
    ];
    m.tactical = {
      kind: 'through',
      from: { x: PITCH.x + PITCH.w * 0.66, y: cy - 96 },
      to: { x: boxX + 44, y: cy - 30 },
      t: 0.25, ttl: 2.5, team: 0,
    };
    m.lastShot = { team: 0, shooter: 4, name: 'Rylan Cole', speedMs: 24.6, xg: 0.34, t: m.t - 40, outcome: 'Saved' };
    m.shotHistory = [{ team: 0, shooter: 4, xg: 0.34, speedMs: 24.6, minute: 58 }];
    return { screen: 'match', match: m };
  }

  if (name === 'shootout') {
    // The fifth kick at match point: Northbridge lead 4-2 after Cole
    // buries his kick in the top corner, the Kestrel keeper beaten at
    // full stretch. Score pips show four rounds plus the decider.
    const s = createShootout(seed);
    s.kicks = [
      { side: 'player', scored: true },
      { side: 'cpu', scored: true },
      { side: 'player', scored: true },
      { side: 'cpu', scored: false },
      { side: 'player', scored: false },
      { side: 'cpu', scored: true },
      { side: 'player', scored: true },
      { side: 'cpu', scored: false },
      { side: 'player', scored: true },
    ];
    s.playerScore = 4;
    s.cpuScore = 2;
    s.turn = 'done';
    s.winner = 'player';
    s.lastOutcome = { scored: true, kind: 'goal', x: 0.84, y: 0.8, glove: { x: 0.5, y: 0.34 } };
    return {
      screen: 'shootout',
      shootout: {
        s,
        oppIdx: 1,
        playerIdx: 0,
        cupDecider: false,
        phase: 'anim',
        power: 0,
        charging: false,
        animT: 0.37,
        anim: { kind: 'shoot', outcome: s.lastOutcome, glove: { x: 0.5, y: 0.34 } },
        msg: 'MATCH POINT CONVERTED — Cole buries the fifth kick!',
      },
    };
  }

  if (name === 'league') {
    // Mid-season: four matchdays played, three clubs within a point at
    // the top, Northbridge second and hosting Cinderford next.
    const league = createLeague(0, seed);
    const staged = {
      '0-7': [2, 0], '1-6': [3, 1], '2-5': [1, 2], '3-4': [1, 2],
      '0-6': [1, 0], '7-5': [0, 1], '1-4': [0, 2], '2-3': [0, 1],
      '0-5': [1, 1], '6-4': [0, 1], '7-3': [2, 1], '1-2': [2, 2],
      '0-4': [2, 1], '5-3': [2, 0], '6-2': [1, 1], '7-1': [1, 2],
    };
    for (let md = 0; md < 4; md++) {
      league.fixtures[md].forEach((f, fi) => {
        league.results[md][fi] = staged[`${f.home}-${f.away}`] || [1, 1];
      });
    }
    league.matchday = 4;
    return { screen: 'league', league };
  }

  if (name === 'title') return { screen: 'title' };
  return { screen: 'title' };
}
