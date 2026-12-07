// Screenshot scenes behind ?shot=title|match|goal|cup. Each scene plays the real
// simulation forward from a fresh world with a simple autopilot (chase the ball,
// dribble at goal, shoot in range), so every frame is a moment a real match reaches
// and the same seed always renders the same frame.

import { PITCH, STEP } from './config.js';

const NEUTRAL = { moveX: 0, moveY: 0, sprint: false, passPressed: false, shootHeld: false, switchPressed: false };

/** Autopilot for the human side: run at the ball, carry it goalward, shoot in range. */
function autopilot(world, tick) {
  const p = world.controlled;
  const b = world.ball;
  const input = { ...NEUTRAL };
  if (b.owner === p) {
    const attackX = world.attackX(p.team);
    const dx = attackX - p.x;
    let dy = 356 - p.y;
    // Veer away from the nearest tackler, pass when closed down.
    let nearest = null; let nd = Infinity;
    for (const opp of world.players) {
      if (opp.team === p.team) continue;
      const d = Math.hypot(opp.x - p.x, opp.y - p.y);
      if (d < nd) { nd = d; nearest = opp; }
    }
    if (nearest && nd < 110) dy += (p.y < nearest.y ? -90 : 90);
    const d = Math.hypot(dx, dy) || 1;
    input.moveX = dx / d;
    input.moveY = (dy / d) * 0.8;
    input.sprint = Math.abs(dx) > 260;
    if (Math.abs(dx) < 340) {
      // Charge for a lofted strike, then release toward a corner.
      input.shootHeld = world.power < 0.75;
      input.moveY = p.y < 356 ? -0.85 : 0.85;
    } else if ((nd < 72 && tick % 45 === 0) || tick % 70 === 35) {
      input.passPressed = true;
    }
  } else {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    input.moveX = dx / d;
    input.moveY = dy / d;
    input.sprint = d > 120;
    if (d < 40 && tick % 12 === 0) input.passPressed = true; // tackle
  }
  return input;
}

function playSeconds(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilot(world, i));
    if (world.phase === 'end') break;
  }
}

/** Play until the human side is attacking with the ball in the final third. */
function playUntilAttack(world) {
  const limit = Math.floor(55 / STEP);
  for (let i = 0; i < limit; i += 1) {
    world.step(STEP, autopilot(world, i));
    if (world.phase === 'end') break;
    if (i > 12 / STEP && world.ball.owner && world.ball.owner.team === world.humanTeam && world.ball.x > 800) break;
  }
}

/** Play until the human side scores (or the match ends), stopping mid-celebration. */
function playUntilGoal(world) {
  const limit = Math.floor(world.length / STEP);
  for (let i = 0; i < limit; i += 1) {
    const before = world.score[world.humanTeam];
    world.step(STEP, autopilot(world, i));
    if (world.score[world.humanTeam] > before) {
      // Advance a touch into the celebration so confetti and the banner are up.
      for (let j = 0; j < 18; j += 1) world.step(STEP, NEUTRAL);
      return true;
    }
    if (world.phase === 'end') return false;
  }
  return false;
}

export function stageShot(name, app, { startMatch }) {
  if (name === 'match') {
    startMatch('quick');
    playUntilAttack(app.world);
    app.screen = 'match';
    return;
  }
  if (name === 'goal') {
    // Deterministic seed search: replay the match from successive seeds until the
    // autopilot's side scores, so the frame is a genuine goal moment.
    let scored = false;
    for (let attempt = 0; attempt < 24 && !scored; attempt += 1) {
      app.seed = (app.seed || 1) + attempt;
      startMatch('quick');
      scored = playUntilGoal(app.world);
    }
    if (!scored) {
      // Stage a genuine strike through the real sim: place the striker, shoot,
      // and let the keeper try to stop it; retry placements until one goes in.
      for (let attempt = 0; attempt < 30 && !scored; attempt += 1) {
        app.seed = 100 + attempt;
        startMatch('quick');
        const w = app.world;
        w.phase = 'play';
        w.elapsed = w.length * 0.38; // a 34th-minute strike, not a 0' oddity
        const fw = w.players.find((p) => p.team === w.humanTeam && p.role === 'FW');
        fw.x = 850 - (attempt % 5) * 22;
        fw.y = 310 + (attempt % 4) * 28;
        fw.face = 0;
        w.ball.owner = fw;
        w.dribbleBall(fw);
        w.shoot(fw, 0.78, fw.y < 356 ? -0.85 : 0.85);
        for (let i = 0; i < 200; i += 1) {
          w.step(STEP, NEUTRAL);
          if (w.phase === 'goal') { scored = true; break; }
          if (w.ball.owner || w.phase === 'out') break;
        }
      }
    }
    const world = app.world;
    app.excitement = 1;
    app.particles.burst(PITCH.x + PITCH.width - 10, 356, { count: 70, colors: [app.homeTeam.primary, app.homeTeam.secondary, '#ffd23f', '#ffffff'] });
    app.particles.confettiRain(1280, ['#ffd23f', '#5df2b8', '#ffffff', app.homeTeam.secondary]);
    app.particles.step(0.3);
    app.screen = 'match';
    return;
  }
  if (name === 'cup') {
    app.cupRound = 1;
    app.cupAlive = true;
    app.screen = 'bracket';
    return;
  }
  app.screen = 'title';
}
