// Staged, deterministic scenes for screenshots (?shot=title|match|goal|cup).
// Each scene is built from the real match engine so the captures show the
// game exactly as it plays.

import { GOAL_DEPTH, PITCH, pitchCenterY } from './config.js';
import { createMatch, stepMatch } from './world.js';

function stagedMatch(seed) {
  const m = createMatch({ homeIdx: 0, awayIdx: 1, seed, difficultyIdx: 1, durationSec: 120, humanTeam: 0 });
  return m;
}

function place(m, id, x, y, face) {
  const p = m.players[id];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  if (face != null) p.face = face;
}

export function buildShot(name, seed) {
  if (name === 'title') return { screen: 'title' };

  if (name === 'match') {
    const m = stagedMatch(seed);
    m.halfDone = true;
    m.t = (63 / 90) * m.duration;
    m.score = [1, 0];
    m.goals = [{ team: 0, scorer: 4, minute: 31 }];
    const cx = PITCH.x + PITCH.w * 0.7;
    const cy = pitchCenterY();
    // Northbridge (team 0) attacking the right goal.
    place(m, 0, PITCH.x + 34, cy, 0);
    place(m, 1, PITCH.x + PITCH.w * 0.38, cy + 30, 0.2);
    place(m, 2, cx + 130, cy - 120, 0.1);
    place(m, 3, cx - 90, cy + 130, -0.3);
    place(m, 4, cx, cy - 26, 0);
    // Kestrel (team 1) defending.
    place(m, 5, PITCH.x + PITCH.w - 30, cy - 18, Math.PI);
    place(m, 6, cx + 86, cy + 44, Math.PI);
    place(m, 7, cx + 30, cy - 150, Math.PI);
    place(m, 8, PITCH.x + PITCH.w * 0.52, cy + 60, Math.PI);
    place(m, 9, PITCH.x + PITCH.w * 0.46, cy - 80, Math.PI);
    m.owner = 4;
    m.controlled = 4;
    m.ball.x = cx + 24;
    m.ball.y = cy - 26;
    for (let i = 0; i < 3; i++) stepMatch(m, 1 / 60, { mx: 1, my: -0.15, sprint: true, shootHeld: true });
    m.charge = 0.55;
    return { screen: 'match', match: m };
  }

  if (name === 'goal') {
    const m = stagedMatch(seed);
    m.t = (78 / 90) * m.duration;
    m.score = [2, 1];
    m.goals = [
      { team: 1, scorer: 9, minute: 22 },
      { team: 0, scorer: 4, minute: 47 },
      { team: 0, scorer: 4, minute: 78 },
    ];
    const cy = pitchCenterY();
    place(m, 0, PITCH.x + 34, cy, 0);
    place(m, 1, PITCH.x + PITCH.w * 0.42, cy + 40, 0.2);
    place(m, 2, PITCH.x + PITCH.w * 0.8, cy - 70, 0.4);
    place(m, 3, PITCH.x + PITCH.w * 0.74, cy + 120, -0.4);
    place(m, 4, PITCH.x + PITCH.w * 0.86, cy + 26, 0.3);
    place(m, 5, PITCH.x + PITCH.w - 44, cy - 52, Math.PI);
    place(m, 6, PITCH.x + PITCH.w * 0.78, cy - 130, Math.PI);
    place(m, 7, PITCH.x + PITCH.w * 0.66, cy + 90, Math.PI);
    place(m, 8, PITCH.x + PITCH.w * 0.58, cy - 40, Math.PI);
    place(m, 9, PITCH.x + PITCH.w * 0.5, cy + 30, Math.PI);
    for (const p of m.players) if (p.team === 0) p.celebrate = 2.2;
    m.phase = 'goal';
    m.phaseT = 2.2;
    m.owner = -1;
    m.lastScorer = 4;
    m.ball.x = PITCH.x + PITCH.w + GOAL_DEPTH - 16;
    m.ball.y = cy + 34;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.z = 4;
    return {
      screen: 'match',
      match: m,
      confetti: { x: PITCH.x + PITCH.w - 60, y: cy, colors: ['#1d4ed8', '#f8fafc', '#facc15', '#4ade80'] },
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
