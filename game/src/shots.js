// Staged, deterministic scenes for screenshots (?shot=title|match|goal|cup).
// Each scene is built from the real match engine — real players, real
// statistics, real commentary entries — so the captures show the game
// exactly as it plays. The match scene stages a shot in flight across the
// full-screen broadcast pitch: glowing trail, dashed trajectory arrow and
// the keeper at full stretch; the goal scene shows the ball in the net,
// celebrating scorers, confetti and the GOAL banner with its replay tag.

import { GOAL_DEPTH, PITCH, goalMouthTop, pitchCenterY } from './config.js';
import { createMatch } from './world.js';

function stagedMatch(seed) {
  return createMatch({ homeIdx: 0, awayIdx: 1, seed, difficultyIdx: 1, durationSec: 120, humanTeam: 0 });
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
  m.stats[0] = { possessionTime: 0, shots: 0, onTarget: 0, xg: 0, passes: 0, passesCompleted: 0, tackles: 0, saves: 0, blocks: 0, posts: 0, ...home };
  m.stats[1] = { possessionTime: 0, shots: 0, onTarget: 0, xg: 0, passes: 0, passesCompleted: 0, tackles: 0, saves: 0, blocks: 0, posts: 0, ...away };
}

export function buildShot(name, seed) {
  if (name === 'title') return { screen: 'title' };

  if (name === 'match') {
    const m = stagedMatch(seed);
    m.halfDone = true;
    m.t = (63.2 / 90) * m.duration;
    m.score = [1, 0];
    m.goals = [{ team: 0, scorer: 4, scorerName: 'Rylan Cole', number: 9, minute: 31, xg: 0.42 }];
    stageStats(m,
      { possessionTime: 342, shots: 9, onTarget: 5, xg: 1.86, passes: 142, passesCompleted: 118, tackles: 7, saves: 2, blocks: 1, posts: 1 },
      { possessionTime: 258, shots: 5, onTarget: 2, xg: 0.64, passes: 118, passesCompleted: 91, tackles: 9, saves: 4, blocks: 2, posts: 0 });
    m.momentum = 0.48;
    m.commentary = [
      { minute: 58, kind: 'buildup', text: 'Northbridge Rovers are knocking the ball around with real patience.' },
      { minute: 60, kind: 'tackle', text: 'Strong challenge from Slade — Kestrel Athletic turn defence into attack.' },
      { minute: 62, kind: 'shot', text: 'Mercer pulls the trigger! Struck at 24.6 m/s (xG 0.18).' },
      { minute: 63, kind: 'bigChance', text: 'HUGE chance! Cole is through for Northbridge Rovers — xG 0.34!' },
    ];
    const cx = PITCH.x + PITCH.w * 0.7;
    const cy = pitchCenterY();
    // Northbridge (team 0) attacking the right goal: Cole has just let fly.
    place(m, 0, PITCH.x + 46, cy, 0);
    place(m, 1, PITCH.x + PITCH.w * 0.4, cy + 46, 0.2, 80, 14);
    place(m, 2, cx + 124, cy + 152, -0.3, 200, -40);
    place(m, 3, cx - 162, cy + 182, -0.2, 160, -27);
    place(m, 4, cx, cy - 40, -0.12, 250, -32);
    // Kestrel (team 1) defending: keeper at full stretch, defenders chasing.
    place(m, 5, PITCH.x + PITCH.w - 34, cy - 56, Math.PI);
    place(m, 6, cx + 70, cy + 40, Math.PI, -230, -14);
    place(m, 7, cx + 160, cy - 166, Math.PI, -80, 54);
    place(m, 8, PITCH.x + PITCH.w * 0.54, cy + 88, Math.PI, -120, -27);
    place(m, 9, PITCH.x + PITCH.w * 0.48, cy - 112, Math.PI, -54, 40);
    m.players[4].stamina = 0.62;
    m.players[4].sprinting = true;
    m.players[2].stamina = 0.74;
    m.players[6].stamina = 0.58;
    // Ball in flight toward the top corner, glowing trail behind it, the
    // dashed trajectory arrow ahead of it and the keeper diving at it.
    m.owner = -1;
    m.controlled = 4;
    m.ball.x = cx + 116;
    m.ball.y = cy - 64;
    m.ball.vx = 860;
    m.ball.vy = -130;
    m.ball.z = 7;
    m.ball.vz = 40;
    m.trail = [
      { x: cx + 14, y: cy - 40, z: 1 },
      { x: cx + 36, y: cy - 46, z: 3 },
      { x: cx + 58, y: cy - 51, z: 4 },
      { x: cx + 78, y: cy - 56, z: 6 },
      { x: cx + 96, y: cy - 60, z: 7 },
      { x: cx + 108, y: cy - 62, z: 7 },
    ];
    m.shot = { team: 0, shooter: 4, power: 0.72, crossY: goalMouthTop() + 18, crossZ: 8, resolved: false, xg: 0.34, speedMs: 29.8 };
    m.lastShot = { team: 0, shooter: 4, name: 'Rylan Cole', speedMs: 29.8, xg: 0.34, t: m.t, outcome: 'In flight' };
    m.shotHistory = [{ team: 0, shooter: 4, xg: 0.34, speedMs: 29.8, minute: 63 }];
    m.players[5].dive = { active: true, delay: 0, targetY: goalMouthTop() + 16, t: 0.25, dir: -1 };
    m.popup = { kind: 'shot', text: '29.8 m/s · xG 0.34', sub: 'Cole', x: m.ball.x, y: m.ball.y - 36, t: 0.2, ttl: 1.6 };
    return { screen: 'match', match: m };
  }

  if (name === 'goal') {
    const m = stagedMatch(seed);
    m.halfDone = true;
    m.t = (78 / 90) * m.duration;
    m.score = [2, 1];
    m.goals = [
      { team: 1, scorer: 9, scorerName: 'Leo Mercer', number: 11, minute: 22, xg: 0.38 },
      { team: 0, scorer: 4, scorerName: 'Rylan Cole', number: 9, minute: 47, xg: 0.51 },
      { team: 0, scorer: 4, scorerName: 'Rylan Cole', number: 9, minute: 78, xg: 0.44 },
    ];
    stageStats(m,
      { possessionTime: 420, shots: 11, onTarget: 6, xg: 2.34, passes: 176, passesCompleted: 148, tackles: 9, saves: 3, blocks: 1, posts: 1 },
      { possessionTime: 320, shots: 7, onTarget: 3, xg: 0.98, passes: 141, passesCompleted: 109, tackles: 11, saves: 4, blocks: 2, posts: 0 });
    m.momentum = 0.82;
    m.commentary = [
      { minute: 74, kind: 'save', text: 'SAVED! Marr throws himself across to deny Vance!' },
      { minute: 77, kind: 'buildup', text: 'Lovely one-touch football from Northbridge Rovers in midfield.' },
      { minute: 78, kind: 'goal', text: 'GOAL! Cole scores for Northbridge Rovers! The crowd erupts!' },
    ];
    m.lastShot = { team: 0, shooter: 4, name: 'Rylan Cole', speedMs: 27.4, xg: 0.44, t: m.t, outcome: 'Goal' };
    const cy = pitchCenterY();
    place(m, 0, PITCH.x + 46, cy, 0);
    place(m, 1, PITCH.x + PITCH.w * 0.42, cy + 54, 0.2);
    place(m, 2, PITCH.x + PITCH.w * 0.8, cy - 92, 0.4, 54, 0);
    place(m, 3, PITCH.x + PITCH.w * 0.74, cy + 158, -0.4, 40, 0);
    place(m, 4, PITCH.x + PITCH.w * 0.86, cy + 34, 0.3, 27, 0);
    place(m, 5, PITCH.x + PITCH.w - 40, cy - 74, Math.PI);
    place(m, 6, PITCH.x + PITCH.w * 0.78, cy - 170, Math.PI);
    place(m, 7, PITCH.x + PITCH.w * 0.66, cy + 120, Math.PI);
    place(m, 8, PITCH.x + PITCH.w * 0.58, cy - 54, Math.PI);
    place(m, 9, PITCH.x + PITCH.w * 0.5, cy + 40, Math.PI);
    for (const p of m.players) if (p.team === 0) p.celebrate = 2.2;
    m.players[5].dive = { active: true, delay: 0, targetY: cy - 80, t: 0.4, dir: -1 };
    m.phase = 'goal';
    m.phaseT = 2.2;
    m.owner = -1;
    m.lastScorer = 4;
    m.controlled = 4;
    m.ball.x = PITCH.x + PITCH.w + GOAL_DEPTH - 16;
    m.ball.y = cy - 44;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.z = 4;
    return {
      screen: 'match',
      match: m,
      confetti: [
        { x: PITCH.x + PITCH.w - 80, y: cy, colors: ['#1d4ed8', '#f8fafc', '#facc15', '#4ade80'] },
        { x: PITCH.x + PITCH.w * 0.5, y: 84, colors: ['#facc15', '#f8fafc', '#93c5fd'] },
        { x: PITCH.x + PITCH.w * 0.72, y: PITCH.y + PITCH.h - 24, colors: ['#1d4ed8', '#facc15', '#f472b6'] },
      ],
    };
  }

  if (name === 'cup') {
    return {
      screen: 'cup',
      cup: {
        playerIdx: 0,
        current: 1,
        finished: false,
        champion: false,
        rungs: [
          { oppIdx: 2, won: true, played: true, score: [2, 1] },
          { oppIdx: 4, won: false, played: false, score: [0, 0] },
          { oppIdx: 5, won: false, played: false, score: [0, 0] },
          { oppIdx: 7, won: false, played: false, score: [0, 0] },
        ],
      },
    };
  }

  return { screen: 'title' };
}
