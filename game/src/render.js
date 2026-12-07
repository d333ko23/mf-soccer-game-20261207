// Rendering: stadium, pitch, players, HUD and every menu screen, all drawn in code
// (no image assets). Buttons register their rectangles into app.buttons while drawing
// so main.js can route clicks and hover states.

import { CENTER, GOAL, PITCH, VIEW } from './config.js';
import { GOAL_VIEW } from './challenges.js';
import { TEAMS, cupLadder, overall } from './teams.js';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 20, weight = 700, color = '#ffffff', align = 'center', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function button(app, ctx, id, x, y, w, h, label, { primary = false, small = false } = {}) {
  const hover = app.mouse.x >= x && app.mouse.x <= x + w && app.mouse.y >= y && app.mouse.y <= y + h;
  app.buttons.push({ id, x, y, w, h });
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (primary) { grad.addColorStop(0, hover ? '#ffe066' : '#ffd23f'); grad.addColorStop(1, hover ? '#ffb703' : '#f5a623'); }
  else { grad.addColorStop(0, hover ? '#2b3a63' : '#1d2947'); grad.addColorStop(1, hover ? '#1d2947' : '#141f38'); }
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = primary ? '#fff3b0' : 'rgba(140,170,255,0.45)';
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size: small ? 17 : 21, weight: 800, color: primary ? '#241a02' : '#eaf1ff' });
  ctx.restore();
  return hover;
}

/** Club badge: a shield with a simple emblem per club. */
export function drawBadge(ctx, team, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.9);
  ctx.lineTo(r, -r * 0.9);
  ctx.lineTo(r, r * 0.25);
  ctx.quadraticCurveTo(r, r * 0.85, 0, r * 1.15);
  ctx.quadraticCurveTo(-r, r * 0.85, -r, r * 0.25);
  ctx.closePath();
  ctx.fillStyle = team.primary;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.strokeStyle = team.secondary;
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = team.secondary;
  const s = r * 0.52;
  ctx.beginPath();
  switch (team.badge) {
    case 'flame':
      ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.8, -s * 0.1, s * 0.45, s * 0.5);
      ctx.quadraticCurveTo(s * 0.2, s * 0.95, 0, s * 0.95);
      ctx.quadraticCurveTo(-s * 0.2, s * 0.95, -s * 0.45, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.8, -s * 0.1, 0, -s);
      break;
    case 'wave':
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(-s * 0.4, -s * 0.7, 0, 0);
      ctx.quadraticCurveTo(s * 0.4, s * 0.7, s, 0);
      ctx.lineTo(s, s * 0.5); ctx.quadraticCurveTo(s * 0.4, s * 1.1, 0, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.4, -s * 0.1, -s, s * 0.5);
      ctx.closePath();
      break;
    case 'pine':
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.55, -s * 0.1); ctx.lineTo(s * 0.3, -s * 0.1);
      ctx.lineTo(s * 0.7, s * 0.45); ctx.lineTo(-s * 0.7, s * 0.45); ctx.lineTo(-s * 0.3, -s * 0.1);
      ctx.lineTo(-s * 0.55, -s * 0.1); ctx.closePath();
      break;
    case 'comet':
      ctx.arc(s * 0.35, -s * 0.3, s * 0.42, 0, 6.29);
      ctx.moveTo(-s, s * 0.8); ctx.lineTo(s * 0.1, -s * 0.05); ctx.lineTo(-s * 0.55, s * 0.85);
      ctx.closePath();
      break;
    case 'gear':
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.rect(Math.cos(a) * s * 0.62 - s * 0.14, Math.sin(a) * s * 0.62 - s * 0.14, s * 0.28, s * 0.28);
      }
      ctx.arc(0, 0, s * 0.5, 0, 6.29);
      break;
    case 'sun':
      ctx.arc(0, 0, s * 0.45, 0, 6.29);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55);
        ctx.lineTo(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95);
        ctx.lineTo(Math.cos(a + 0.3) * s * 0.55, Math.sin(a + 0.3) * s * 0.55);
        ctx.closePath();
      }
      break;
    case 'rose':
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.ellipse(Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4, s * 0.34, s * 0.2, a, 0, 6.29);
      }
      break;
    default: // aurora
      ctx.moveTo(-s, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.3, -s * 0.9, s * 0.2, -s * 0.2);
      ctx.quadraticCurveTo(s * 0.6, s * 0.4, s, -s * 0.5);
      ctx.lineTo(s, s * 0.1);
      ctx.quadraticCurveTo(s * 0.5, s * 0.85, s * 0.05, s * 0.25);
      ctx.quadraticCurveTo(-s * 0.35, -s * 0.35, -s, s * 0.85);
      ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function ratingBar(ctx, x, y, w, label, value, color) {
  text(ctx, label, x, y, { size: 13, weight: 700, color: '#b9c8ee', align: 'left' });
  roundRect(ctx, x + 52, y - 6, w, 12, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  roundRect(ctx, x + 52, y - 6, (w * value) / 100, 12, 6);
  ctx.fillStyle = color;
  ctx.fill();
  text(ctx, String(value), x + 58 + w, y, { size: 13, weight: 800, color: '#ffffff', align: 'left' });
}

/** Stadium backdrop: dusk sky, animated crowd, floodlights, ad boards. */
export function drawStadium(ctx, time, homeTeam, awayTeam, excitement = 0) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0b1533');
  sky.addColorStop(0.45, '#16295c');
  sky.addColorStop(1, '#0a0f1e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Floodlight glow.
  for (const fx of [90, VIEW.width - 90]) {
    const glow = ctx.createRadialGradient(fx, 40, 6, fx, 40, 260);
    glow.addColorStop(0, 'rgba(255,246,200,0.5)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 260, 0, 520, 300);
    ctx.fillStyle = '#e8ecf7';
    for (let r = 0; r < 2; r += 1) for (let c = 0; c < 4; c += 1) ctx.fillRect(fx - 26 + c * 14, 26 + r * 12, 9, 7);
  }

  // Crowd bands (top and bottom) with bouncing dots.
  const crowd = (y0, rows) => {
    ctx.fillStyle = '#101c3d';
    ctx.fillRect(0, y0, VIEW.width, rows * 11 + 8);
    for (let r = 0; r < rows; r += 1) {
      for (let i = 0; i < 150; i += 1) {
        const seed = (i * 37 + r * 101) % 997;
        const x = (i / 150) * VIEW.width + (seed % 5);
        const bounce = Math.sin(time * (2.2 + excitement * 5) + seed) * (1 + excitement * 3.4);
        const y = y0 + 8 + r * 11 + bounce;
        ctx.fillStyle = seed % 7 === 0 ? homeTeam.secondary : seed % 11 === 0 ? awayTeam.secondary : `hsl(${(seed * 47) % 360} 35% ${38 + (seed % 22)}%)`;
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, 6.29);
        ctx.fill();
      }
    }
  };
  crowd(52, 3);
  crowd(VIEW.height - 46, 3);

  // Ad boards.
  const boards = [`${homeTeam.name.toUpperCase()}`, 'STARSTRIKE FC', `${awayTeam.name.toUpperCase()}`, 'PLAY BOLD'];
  boards.forEach((label, i) => {
    const x = 120 + i * 268;
    roundRect(ctx, x, 78, 248, 15, 4);
    ctx.fillStyle = i % 2 ? '#f5f7ff' : '#ffd23f';
    ctx.fill();
    text(ctx, label, x + 124, 86, { size: 11, weight: 900, color: '#16213f' });
  });
}

export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 ? '#2f9e4f' : '#35ad58';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // Vignette for depth.
  const vg = ctx.createRadialGradient(CENTER.x, CENTER.y, 180, CENTER.x, CENTER.y, 760);
  vg.addColorStop(0, 'rgba(255,255,255,0.05)');
  vg.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(x, y, width, height);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath(); ctx.moveTo(CENTER.x, y); ctx.lineTo(CENTER.x, y + height); ctx.stroke();
  ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, 74, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, 4, 0, 6.29); ctx.fill();

  // Boxes and spots.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? gx : gx - 150, CENTER.y - 150, 150, 300);
    ctx.strokeRect(side === 0 ? gx : gx - 62, CENTER.y - 82, 62, 164);
    ctx.beginPath(); ctx.arc(gx + dir * 104, CENTER.y, 4, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 150, CENTER.y, 58, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs (quarter circles inside the pitch).
    for (const cy of [y, y + height]) {
      const start = cy === y ? (side === 0 ? 0 : Math.PI / 2) : (side === 0 ? -Math.PI / 2 : Math.PI);
      ctx.beginPath();
      ctx.arc(gx, cy, 12, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  // Goals with nets.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - GOAL.depth : x + width;
    ctx.fillStyle = 'rgba(240,248,255,0.2)';
    ctx.fillRect(gx, CENTER.y - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath(); ctx.moveTo(gx + (GOAL.depth / 4) * i, CENTER.y - GOAL.halfWidth); ctx.lineTo(gx + (GOAL.depth / 4) * i, CENTER.y + GOAL.halfWidth); ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath(); ctx.moveTo(gx, CENTER.y - GOAL.halfWidth + (GOAL.halfWidth * 2 / 6) * i); ctx.lineTo(gx + GOAL.depth, CENTER.y - GOAL.halfWidth + (GOAL.halfWidth * 2 / 6) * i); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, CENTER.y - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
  }
}

export function drawPlayer(ctx, p, team, { controlled = false, hasBall = false } = {}) {
  const bob = Math.abs(Math.sin(p.runPhase)) * 2.2;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 13, 13, 5, 0, 0, 6.29); ctx.fill();
  if (controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(p.runPhase * 2) * 1.5, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-6, -34); ctx.lineTo(6, -34); ctx.lineTo(0, -25); ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with sash, shorts tick, head.
  ctx.translate(0, -bob);
  ctx.fillStyle = team.primary;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.29); ctx.clip();
  ctx.fillStyle = team.secondary;
  ctx.fillRect(-13, -3, 26, 6);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -2, 5.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#26304a';
  ctx.beginPath(); ctx.arc(0, -4.6, 5.6, Math.PI, 6.29); ctx.fill();
  // Facing tick.
  ctx.strokeStyle = team.secondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.face) * 10, Math.sin(p.face) * 10);
  ctx.lineTo(Math.cos(p.face) * 17, Math.sin(p.face) * 17);
  ctx.stroke();
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(Math.cos(p.face) * 15, Math.sin(p.face) * 15, 3.4, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  if (controlled || hasBall) {
    text(ctx, p.name, p.x, p.y - 30 - bob, { size: 13, weight: 800, color: '#ffffff' });
  }
}

export function drawBall(ctx, ball, trail) {
  if (trail) {
    trail.forEach((t, i) => {
      ctx.save();
      ctx.globalAlpha = (i / trail.length) * 0.3;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(t.x, t.y, 7, 0, 6.29); ctx.fill();
      ctx.restore();
    });
  }
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(1, 8, 9, 3.6, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#2b3245';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#2b3245';
  const spin = (ball.x + ball.y) * 0.02;
  for (let i = 0; i < 5; i += 1) {
    const a = spin + (i / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 5, Math.sin(a) * 5, 2, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

export function drawHUD(ctx, world, modeLabel) {
  const [home, away] = world.teams;
  const cx = VIEW.width / 2;
  // Scoreboard.
  roundRect(ctx, cx - 240, 8, 480, 46, 12);
  ctx.fillStyle = 'rgba(8,14,32,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawBadge(ctx, home, cx - 196, 31, 15);
  drawBadge(ctx, away, cx + 196, 31, 15);
  text(ctx, home.short, cx - 150, 31, { size: 21, weight: 900 });
  text(ctx, away.short, cx + 150, 31, { size: 21, weight: 900 });
  text(ctx, `${world.score[0]} — ${world.score[1]}`, cx, 31, { size: 27, weight: 900, color: '#ffd23f' });
  const mins = world.clockMinutes();
  roundRect(ctx, cx - 44, 56, 88, 26, 8);
  ctx.fillStyle = world.phase === 'end' ? '#e4572e' : 'rgba(8,14,32,0.85)';
  ctx.fill();
  text(ctx, world.phase === 'end' ? 'FT' : `${mins}'`, cx, 70, { size: 17, weight: 900 });
  roundRect(ctx, cx - 110, 86, 220, 20, 8);
  ctx.fillStyle = 'rgba(8,14,32,0.85)';
  ctx.fill();
  text(ctx, modeLabel, cx, 97, { size: 12, weight: 800, color: '#b9c8ee' });

  // Shot power bar.
  if (world.charging) {
    const w = 220;
    roundRect(ctx, cx - w / 2, VIEW.height - 74, w, 16, 8);
    ctx.fillStyle = 'rgba(8,14,32,0.85)';
    ctx.fill();
    const grad = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    grad.addColorStop(0, '#5df2b8'); grad.addColorStop(0.7, '#ffd23f'); grad.addColorStop(1, '#e4572e');
    roundRect(ctx, cx - w / 2 + 2, VIEW.height - 72, (w - 4) * world.power, 12, 6);
    ctx.fillStyle = grad;
    ctx.fill();
    text(ctx, 'SHOT POWER', cx, VIEW.height - 88, { size: 12, weight: 800, color: '#dbe7ff' });
  }

  // Controls hint.
  text(ctx, 'WASD move · SHIFT sprint · J / click pass & tackle · hold K / right-click shoot · L switch · ESC pause', cx, VIEW.height - 20, { size: 13, weight: 600, color: 'rgba(219,231,255,0.75)' });

  // Centre banner (GOAL!, SAVED!, CORNER...).
  if (world.bannerT > 0 && world.banner) {
    const scale = 1 + Math.max(0, world.bannerT - 2.2) * 0.25;
    ctx.save();
    ctx.translate(cx, 300);
    ctx.scale(scale, scale);
    ctx.font = `900 84px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(6,10,24,0.9)';
    ctx.strokeText(world.banner, 0, 0);
    const grad = ctx.createLinearGradient(0, -44, 0, 44);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.55, '#ffd23f'); grad.addColorStop(1, '#f5a623');
    ctx.fillStyle = grad;
    ctx.fillText(world.banner, 0, 0);
    ctx.restore();
    if (world.lastScorer && world.phase === 'goal') {
      text(ctx, `${world.lastScorer.name} scores for ${world.teams[world.lastScorer.team].name}!`, cx, 362, { size: 24, weight: 800 });
    }
  }
}

export function drawTitle(app, ctx, time) {
  const home = app.homeTeam; const away = app.awayTeam;
  drawStadium(ctx, time, home, away, 0.25);
  drawPitch(ctx);
  // Ghost players warming up for life.
  app.demoPlayers.forEach((p) => drawPlayer(ctx, p, p.team === 0 ? home : away));
  drawBall(ctx, app.demoBall);

  // Title block.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 92px ${FONT}`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(6,10,24,0.92)';
  ctx.strokeText('STARSTRIKE', VIEW.width / 2, 196);
  const grad = ctx.createLinearGradient(0, 150, 0, 240);
  grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.55, '#ffd23f'); grad.addColorStop(1, '#f5a623');
  ctx.fillStyle = grad;
  ctx.fillText('STARSTRIKE', VIEW.width / 2, 196);
  ctx.font = `900 40px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeText('F C', VIEW.width / 2, 244);
  ctx.fillStyle = '#5df2b8';
  ctx.fillText('F C', VIEW.width / 2, 244);
  ctx.restore();
  text(ctx, 'Arcade five-a-side soccer — pick a club, chase the cup', VIEW.width / 2, 282, { size: 19, weight: 600, color: '#dbe7ff' });

  const cx = VIEW.width / 2;
  button(app, ctx, 'quick', cx - 190, 306, 380, 54, '▶  QUICK MATCH', { primary: true });
  button(app, ctx, 'tournament', cx - 190, 370, 380, 54, '🏆  TOURNAMENT CUP');
  button(app, ctx, 'penalty', cx - 190, 434, 184, 50, '⚽ PENALTIES', { small: true });
  button(app, ctx, 'freekick', cx + 6, 434, 184, 50, '🎯 FREE KICKS', { small: true });
  button(app, ctx, 'help', cx - 190, 494, 380, 46, 'HOW TO PLAY', { small: true });

  // Current fixture strip.
  roundRect(ctx, cx - 300, 556, 600, 84, 14);
  ctx.fillStyle = 'rgba(8,14,32,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,255,0.4)';
  ctx.stroke();
  drawBadge(ctx, home, cx - 240, 598, 24);
  drawBadge(ctx, away, cx + 240, 598, 24);
  text(ctx, home.name, cx - 140, 586, { size: 19, weight: 800 });
  text(ctx, away.name, cx + 140, 586, { size: 19, weight: 800 });
  text(ctx, 'vs', cx, 598, { size: 22, weight: 900, color: '#ffd23f' });
  text(ctx, `${app.difficulty.name} · ${app.lengthLabel} match`, cx, 620, { size: 15, weight: 600, color: '#b9c8ee' });
  button(app, ctx, 'teams', cx - 300, 648, 190, 40, 'CHANGE CLUBS', { small: true });
  button(app, ctx, 'difficulty', cx - 95, 648, 190, 40, `LEVEL: ${app.difficulty.name.toUpperCase()}`, { small: true });
  button(app, ctx, 'length', cx + 110, 648, 190, 40, `LENGTH: ${app.lengthLabel}`, { small: true });

  if (app.bestLine) text(ctx, app.bestLine, cx, 704, { size: 14, weight: 600, color: '#8fa5d6' });
}

export function drawTeamSelect(app, ctx) {
  drawStadium(ctx, app.time, app.homeTeam, app.awayTeam, 0.1);
  ctx.fillStyle = 'rgba(6,10,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, app.pickSide === 0 ? 'CHOOSE YOUR CLUB' : 'CHOOSE YOUR OPPONENT', VIEW.width / 2, 70, { size: 40, weight: 900, color: '#ffd23f' });
  text(ctx, 'Ratings bend pace, shooting and tackling in every match', VIEW.width / 2, 106, { size: 16, weight: 600, color: '#b9c8ee' });

  const cardW = 284; const cardH = 212; const gap = 18;
  const x0 = (VIEW.width - (cardW * 4 + gap * 3)) / 2;
  const y0 = 132;
  TEAMS.forEach((team, i) => {
    const x = x0 + (i % 4) * (cardW + gap);
    const y = y0 + Math.floor(i / 4) * (cardH + gap);
    const hover = app.mouse.x >= x && app.mouse.x <= x + cardW && app.mouse.y >= y && app.mouse.y <= y + cardH;
    const chosen = (app.pickSide === 0 ? app.homeTeam : app.awayTeam).id === team.id;
    app.buttons.push({ id: `team:${team.id}`, x, y, w: cardW, h: cardH });
    roundRect(ctx, x, y, cardW, cardH, 16);
    const grad = ctx.createLinearGradient(x, y, x, y + cardH);
    grad.addColorStop(0, hover ? '#24335e' : '#18264a');
    grad.addColorStop(1, '#0d1730');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = chosen ? 4 : 2;
    ctx.strokeStyle = chosen ? '#ffd23f' : 'rgba(140,170,255,0.4)';
    ctx.stroke();
    drawBadge(ctx, team, x + 52, y + 56, 34);
    text(ctx, team.name, x + 102, y + 42, { size: 21, weight: 900, align: 'left' });
    text(ctx, team.city, x + 102, y + 66, { size: 14, weight: 600, color: '#b9c8ee', align: 'left' });
    const stars = Math.round(overall(team) / 20);
    text(ctx, '★'.repeat(stars) + '☆'.repeat(5 - stars), x + 102, y + 90, { size: 17, weight: 800, color: '#ffd23f', align: 'left' });
    ratingBar(ctx, x + 22, y + 126, 150, 'PACE', team.pace, '#5df2b8');
    ratingBar(ctx, x + 22, y + 152, 150, 'SHOT', team.shot, '#ffd23f');
    ratingBar(ctx, x + 22, y + 178, 150, 'DEF', team.defence, '#7ab8ff');
    text(ctx, `"${team.motto}"`, x + cardW / 2, y + cardH - 12, { size: 12, weight: 600, color: '#8fa5d6' });
  });

  button(app, ctx, 'back', VIEW.width / 2 - 110, 612, 220, 48, '← BACK', { small: true });
}

export function drawBracket(app, ctx) {
  drawStadium(ctx, app.time, app.homeTeam, app.awayTeam, 0.3);
  ctx.fillStyle = 'rgba(6,10,24,0.74)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '🏆  STARSTRIKE CUP', VIEW.width / 2, 72, { size: 42, weight: 900, color: '#ffd23f' });
  text(ctx, `${app.homeTeam.name} — win four matches to lift the trophy`, VIEW.width / 2, 112, { size: 17, weight: 600, color: '#dbe7ff' });

  const rungNames = ['Quarter-final', 'Semi-final', 'Final', 'Championship'];
  cupLadder(app.homeTeam.id).forEach((id, i) => {
    const team = TEAMS.find((t) => t.id === id);
    const y = 148 + i * 112;
    const state = i < app.cupRound ? 'won' : i === app.cupRound ? 'next' : 'locked';
    roundRect(ctx, 300, y, 680, 96, 16);
    ctx.fillStyle = state === 'next' ? 'rgba(255,210,63,0.14)' : 'rgba(13,23,48,0.92)';
    ctx.fill();
    ctx.lineWidth = state === 'next' ? 4 : 2;
    ctx.strokeStyle = state === 'won' ? '#5df2b8' : state === 'next' ? '#ffd23f' : 'rgba(140,170,255,0.35)';
    ctx.stroke();
    drawBadge(ctx, team, 362, y + 48, 32);
    text(ctx, rungNames[i], 420, y + 30, { size: 15, weight: 800, color: '#b9c8ee', align: 'left' });
    text(ctx, team.name, 420, y + 58, { size: 25, weight: 900, align: 'left' });
    text(ctx, '★'.repeat(Math.round(overall(team) / 20)), 420, y + 80, { size: 14, weight: 800, color: '#ffd23f', align: 'left' });
    if (state === 'won') text(ctx, '✓ WON', 900, y + 48, { size: 24, weight: 900, color: '#5df2b8' });
    else if (state === 'next') button(app, ctx, 'play-cup', 800, y + 24, 150, 48, 'PLAY ▶', { primary: true, small: true });
    else text(ctx, '🔒', 900, y + 48, { size: 26 });
    if (i < 3) {
      ctx.strokeStyle = 'rgba(160,190,255,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(640, y + 96); ctx.lineTo(640, y + 112); ctx.stroke();
    }
  });

  if (app.cupRound >= 4) {
    text(ctx, '🏆 CHAMPIONS! The cup is yours.', VIEW.width / 2, 610, { size: 30, weight: 900, color: '#ffd23f' });
  }
  button(app, ctx, 'back', VIEW.width / 2 - 110, 640, 220, 48, '← MAIN MENU', { small: true });
}

export function drawHelp(app, ctx) {
  drawStadium(ctx, app.time, app.homeTeam, app.awayTeam, 0.1);
  ctx.fillStyle = 'rgba(6,10,24,0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'HOW TO PLAY', VIEW.width / 2, 84, { size: 40, weight: 900, color: '#ffd23f' });
  const lines = [
    ['MATCH', 'You control the gold-ringed player. WASD / arrows move, SHIFT sprints.'],
    ['', 'J or left-click: pass to a teammate — or tackle when defending.'],
    ['', 'Hold K / SPACE / right-click to charge a shot, release to strike. Aim with ↑ ↓.'],
    ['', 'L or TAB switches to the nearest defender. Beat the keeper, mind the post!'],
    ['PENALTIES', 'Move the mouse to aim, hold click to charge, release to shoot.'],
    ['', 'Best of five, then sudden death. When the CPU shoots, click where you will dive.'],
    ['FREE KICKS', 'Curl shots over the wall into the top corners. Bonus rings pay 300.'],
    ['', 'Low shots through the wall get blocked — go high or go around.'],
    ['CUP', 'Four knockout matches against rising clubs. Lose and the run ends.'],
  ];
  let y = 140;
  for (const [head, line] of lines) {
    if (head) { text(ctx, head, 240, y, { size: 19, weight: 900, color: '#5df2b8', align: 'left' }); y += 28; }
    text(ctx, line, 240, y, { size: 17, weight: 600, color: '#eaf1ff', align: 'left' });
    y += 30;
  }
  button(app, ctx, 'back', VIEW.width / 2 - 110, 640, 220, 48, '← BACK', { small: true });
}

function drawGoalScene(ctx, app, challenge, kind) {
  const gv = GOAL_VIEW;
  // Night stadium backdrop.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0b1533'); sky.addColorStop(1, '#123524');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawStadiumCrowdOnly(ctx, app.time, challenge.phase === 'result' && challenge.lastResult === 'goal' ? 1 : 0.25);
  // Grass.
  ctx.fillStyle = '#2f9e4f';
  ctx.fillRect(0, gv.y + gv.height, VIEW.width, VIEW.height - gv.y - gv.height);
  ctx.fillStyle = '#35ad58';
  ctx.fillRect(0, gv.y + gv.height, VIEW.width, 26);
  // Goal frame + net.
  ctx.fillStyle = 'rgba(240,248,255,0.14)';
  ctx.fillRect(gv.x, gv.y, gv.width, gv.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 12; i += 1) { ctx.beginPath(); ctx.moveTo(gv.x + (gv.width / 12) * i, gv.y); ctx.lineTo(gv.x + (gv.width / 12) * i, gv.y + gv.height); ctx.stroke(); }
  for (let i = 1; i < 7; i += 1) { ctx.beginPath(); ctx.moveTo(gv.x, gv.y + (gv.height / 7) * i); ctx.lineTo(gv.x + gv.width, gv.y + (gv.height / 7) * i); ctx.stroke(); }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.strokeRect(gv.x, gv.y, gv.width, gv.height);

  if (kind === 'freekick') {
    // Bonus rings.
    for (const rx of [0.1, 0.9]) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(gv.x + rx * gv.width, gv.y + 0.14 * gv.height, 26, 0, 6.29); ctx.stroke();
      text(ctx, '300', gv.x + rx * gv.width, gv.y + 0.14 * gv.height, { size: 14, weight: 900, color: '#ffd23f' });
    }
    // Wall of three defenders.
    const wallBaseY = gv.y + gv.height + 58;
    for (let i = -1; i <= 1; i += 1) {
      const wx = gv.x + challenge.wallX * gv.width + i * 34;
      const jump = challenge.phase === 'flight' ? Math.abs(Math.sin(challenge.ball.t * Math.PI)) * 16 : 0;
      drawFigure(ctx, wx, wallBaseY - jump, app.awayTeam, 1.15);
    }
    text(ctx, 'THE WALL', gv.x + challenge.wallX * gv.width, wallBaseY + 30, { size: 12, weight: 800, color: '#dbe7ff' });
  }

  // Keeper.
  const keeperX = gv.x + challenge.keeper.x * gv.width;
  const keeperY = gv.y + gv.height - 44 - (challenge.keeper.diveY ? (1 - challenge.keeper.diveY) * 60 * challenge.keeper.t : 0);
  drawFigure(ctx, keeperX, keeperY, app.awayTeam, 1.35, challenge.keeper.t > 0.1 ? (challenge.keeper.diveX < 0.5 ? -0.7 : 0.7) : 0);

  // Shooter + ball.
  const spotX = VIEW.width / 2;
  const spotY = gv.y + gv.height + 130;
  drawFigure(ctx, spotX - 46, spotY + 6, app.homeTeam, 1.5);
  const b = challenge.ball;
  let bx = spotX; let by = spotY;
  if (challenge.phase === 'flight' || challenge.phase === 'cpu-flight' || challenge.phase === 'result') {
    const t = b.t;
    bx = spotX + (gv.x + b.tx * gv.width - spotX) * t;
    by = spotY + (gv.y + b.ty * gv.height - spotY) * t - Math.sin(t * Math.PI) * 40;
  }
  const scale = 1 - (b.t || 0) * 0.35;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#2b3245'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#2b3245';
  for (let i = 0; i < 5; i += 1) { const a = i * 1.256; ctx.beginPath(); ctx.arc(Math.cos(a) * 7, Math.sin(a) * 7, 2.6, 0, 6.29); ctx.fill(); }
  ctx.restore();

  // Aim reticle.
  if (challenge.phase === 'aim' || challenge.phase === 'cpu-aim') {
    const ax = gv.x + challenge.aim.x * gv.width;
    const ay = gv.y + challenge.aim.y * gv.height;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ax, ay, 17, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax - 26, ay); ctx.lineTo(ax - 8, ay);
    ctx.moveTo(ax + 8, ay); ctx.lineTo(ax + 26, ay);
    ctx.moveTo(ax, ay - 26); ctx.lineTo(ax, ay - 8);
    ctx.moveTo(ax, ay + 8); ctx.lineTo(ax, ay + 26);
    ctx.stroke();
  }

  // Power bar.
  if (challenge.charging) {
    const w = 260;
    roundRect(ctx, VIEW.width / 2 - w / 2, VIEW.height - 64, w, 16, 8);
    ctx.fillStyle = 'rgba(8,14,32,0.85)';
    ctx.fill();
    const grad = ctx.createLinearGradient(VIEW.width / 2 - w / 2, 0, VIEW.width / 2 + w / 2, 0);
    grad.addColorStop(0, '#5df2b8'); grad.addColorStop(0.7, '#ffd23f'); grad.addColorStop(1, '#e4572e');
    roundRect(ctx, VIEW.width / 2 - w / 2 + 2, VIEW.height - 62, (w - 4) * challenge.power, 12, 6);
    ctx.fillStyle = grad;
    ctx.fill();
  }
}

function drawStadiumCrowdOnly(ctx, time, excitement) {
  ctx.fillStyle = '#101c3d';
  ctx.fillRect(0, 0, VIEW.width, 118);
  for (let r = 0; r < 6; r += 1) {
    for (let i = 0; i < 150; i += 1) {
      const seed = (i * 37 + r * 101) % 997;
      const x = (i / 150) * VIEW.width + (seed % 5);
      const bounce = Math.sin(time * (2.2 + excitement * 5) + seed) * (1 + excitement * 3.4);
      ctx.fillStyle = `hsl(${(seed * 47) % 360} 35% ${38 + (seed % 22)}%)`;
      ctx.beginPath(); ctx.arc(x, 14 + r * 16 + bounce, 3, 0, 6.29); ctx.fill();
    }
  }
}

/** A simple standing figure for set-piece scenes (body, head, arms). */
function drawFigure(ctx, x, y, team, scale = 1, lean = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(lean);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 34, 16, 5, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#26304a';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(-8, 32); ctx.moveTo(6, 12); ctx.lineTo(8, 32); ctx.stroke();
  ctx.fillStyle = team.primary;
  roundRect(ctx, -13, -16, 26, 30, 8);
  ctx.fill();
  ctx.fillStyle = team.secondary;
  ctx.fillRect(-13, -4, 26, 6);
  ctx.strokeStyle = team.primary;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, -8); ctx.lineTo(-22, lean ? -20 : 6);
  ctx.moveTo(12, -8); ctx.lineTo(22, lean ? -20 : 6);
  ctx.stroke();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -24, 8, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#26304a';
  ctx.beginPath(); ctx.arc(0, -27, 8, Math.PI, 6.29); ctx.fill();
  ctx.restore();
}

export function drawPenalty(app, ctx) {
  const c = app.challenge;
  drawGoalScene(ctx, app, c, 'penalty');
  text(ctx, 'PENALTY SHOOTOUT', VIEW.width / 2, 132, { size: 30, weight: 900, color: '#ffd23f' });
  // Score pips.
  const pip = (x, y, result) => {
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.29);
    ctx.fillStyle = result === 'goal' ? '#5df2b8' : result === 'saved' ? '#e4572e' : result === 'miss' ? '#5a6a8f' : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  };
  text(ctx, app.homeTeam.short, 150, 500, { size: 18, weight: 900 });
  text(ctx, app.awayTeam.short, 150, 540, { size: 18, weight: 900 });
  for (let i = 0; i < 5; i += 1) {
    pip(220 + i * 36, 500, c.history[i * 2]);
    pip(220 + i * 36, 540, c.history[i * 2 + 1]);
  }
  text(ctx, `${c.playerScore} — ${c.cpuScore}`, 480, 520, { size: 30, weight: 900, color: '#ffd23f' });

  if (c.phase === 'aim') text(ctx, 'Aim with the mouse · hold click to charge · release to shoot', VIEW.width / 2, 690, { size: 16, weight: 700, color: '#dbe7ff' });
  if (c.phase === 'cpu-aim') text(ctx, 'CPU shoots next — click where your keeper will dive!', VIEW.width / 2, 690, { size: 16, weight: 700, color: '#ffd23f' });
  if (c.phase === 'result') {
    const label = c.lastResult === 'goal' ? 'GOAL!' : c.lastResult === 'saved' ? 'SAVED!' : 'MISSED!';
    text(ctx, label, VIEW.width / 2, 300, { size: 64, weight: 900, color: c.lastResult === 'goal' ? '#5df2b8' : '#e4572e' });
  }
  if (c.phase === 'end') drawChallengeEnd(app, ctx, c.winner === 'player' ? '🏆 YOU WIN THE SHOOTOUT!' : 'The keeper wins this one', `${c.playerScore} — ${c.cpuScore} on penalties`);
  button(app, ctx, 'quit', 24, 16, 120, 42, '← MENU', { small: true });
}

export function drawFreeKick(app, ctx) {
  const c = app.challenge;
  drawGoalScene(ctx, app, c, 'freekick');
  text(ctx, 'FREE KICK CHALLENGE', VIEW.width / 2, 132, { size: 30, weight: 900, color: '#ffd23f' });
  text(ctx, `Kick ${Math.min(c.round + 1, 10)} / 10`, 150, 500, { size: 19, weight: 800 });
  text(ctx, `Score ${c.score}`, 150, 536, { size: 26, weight: 900, color: '#ffd23f' });
  text(ctx, 'Top-corner rings: 300 · corners: 200 · goals: 100', 150, 568, { size: 14, weight: 600, color: '#b9c8ee', align: 'left' });
  if (c.phase === 'aim') text(ctx, 'Aim high over the wall · hold click to charge · release to curl it in', VIEW.width / 2, 690, { size: 16, weight: 700, color: '#dbe7ff' });
  if (c.phase === 'result') {
    const label = c.lastResult === 'ring' ? `RING! +${c.lastPoints}` : c.lastResult === 'goal' ? `GOAL! +${c.lastPoints}` : c.lastResult === 'wall' ? 'INTO THE WALL!' : c.lastResult === 'saved' ? 'SAVED!' : 'MISSED!';
    text(ctx, label, VIEW.width / 2, 300, { size: 56, weight: 900, color: c.lastPoints > 0 ? '#5df2b8' : '#e4572e' });
  }
  if (c.phase === 'end') {
    const grade = c.score >= 1600 ? 'Dead-ball legend!' : c.score >= 1000 ? 'Set-piece specialist' : c.score >= 500 ? 'Promising right foot' : 'The wall sends its regards';
    drawChallengeEnd(app, ctx, `Final score: ${c.score}`, grade);
  }
  button(app, ctx, 'quit', 24, 16, 120, 42, '← MENU', { small: true });
}

function drawChallengeEnd(app, ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(6,10,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, title, VIEW.width / 2, 300, { size: 44, weight: 900, color: '#ffd23f' });
  text(ctx, subtitle, VIEW.width / 2, 352, { size: 22, weight: 700, color: '#dbe7ff' });
  button(app, ctx, 'again', VIEW.width / 2 - 210, 400, 200, 52, '↻ PLAY AGAIN', { primary: true, small: true });
  button(app, ctx, 'quit', VIEW.width / 2 + 10, 400, 200, 52, 'MAIN MENU', { small: true });
}

export function drawMatchEnd(app, ctx) {
  const world = app.world;
  const [home, away] = world.teams;
  ctx.fillStyle = 'rgba(6,10,24,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner = world.winner();
  const title = winner === -1 ? 'FULL TIME — DRAW' : winner === world.humanTeam ? '🏆 VICTORY!' : 'FULL TIME';
  text(ctx, title, VIEW.width / 2, 190, { size: 52, weight: 900, color: winner === world.humanTeam ? '#ffd23f' : '#eaf1ff' });
  drawBadge(ctx, home, VIEW.width / 2 - 220, 290, 40);
  drawBadge(ctx, away, VIEW.width / 2 + 220, 290, 40);
  text(ctx, home.name, VIEW.width / 2 - 220, 350, { size: 20, weight: 800 });
  text(ctx, away.name, VIEW.width / 2 + 220, 350, { size: 20, weight: 800 });
  text(ctx, `${world.score[0]} — ${world.score[1]}`, VIEW.width / 2, 292, { size: 64, weight: 900, color: '#ffd23f' });
  text(ctx, `Shots ${world.shots[0]} · ${world.shots[1]}`, VIEW.width / 2, 348, { size: 16, weight: 600, color: '#b9c8ee' });

  if (world.scorers.length) {
    text(ctx, 'GOALSCORERS', VIEW.width / 2, 396, { size: 16, weight: 900, color: '#5df2b8' });
    world.scorers.slice(0, 6).forEach((s, i) => {
      text(ctx, `${s.minute}'  ${s.name} (${world.teams[s.team].short})`, VIEW.width / 2, 424 + i * 26, { size: 17, weight: 600, color: '#eaf1ff' });
    });
  } else {
    text(ctx, 'No goals — a defensive masterclass from both keepers.', VIEW.width / 2, 420, { size: 17, weight: 600, color: '#b9c8ee' });
  }

  if (app.mode === 'cup') {
    if (winner === world.humanTeam && app.cupRound >= 4) {
      text(ctx, '🏆 STARSTRIKE CUP CHAMPIONS! 🏆', VIEW.width / 2, 540, { size: 30, weight: 900, color: '#ffd23f' });
    } else if (winner === world.humanTeam) {
      text(ctx, 'You advance in the cup!', VIEW.width / 2, 540, { size: 22, weight: 800, color: '#5df2b8' });
    } else {
      text(ctx, 'The cup run ends here. The ladder remembers.', VIEW.width / 2, 540, { size: 20, weight: 700, color: '#e4572e' });
    }
  }

  if (app.mode === 'cup') {
    button(app, ctx, 'bracket', VIEW.width / 2 - 320, 584, 300, 54, 'VIEW CUP LADDER', { primary: true, small: true });
    button(app, ctx, 'quit', VIEW.width / 2 + 20, 584, 300, 54, 'MAIN MENU', { small: true });
  } else {
    button(app, ctx, 'rematch', VIEW.width / 2 - 320, 584, 300, 54, '↻ REMATCH', { primary: true, small: true });
    button(app, ctx, 'quit', VIEW.width / 2 + 20, 584, 300, 54, 'MAIN MENU', { small: true });
  }
}

export function drawPause(app, ctx) {
  ctx.fillStyle = 'rgba(6,10,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PAUSED', VIEW.width / 2, 280, { size: 48, weight: 900, color: '#ffd23f' });
  button(app, ctx, 'resume', VIEW.width / 2 - 160, 330, 320, 52, '▶ RESUME', { primary: true, small: true });
  button(app, ctx, 'restart', VIEW.width / 2 - 160, 396, 320, 52, '↻ RESTART MATCH', { small: true });
  button(app, ctx, 'quit', VIEW.width / 2 - 160, 462, 320, 52, 'QUIT TO MENU', { small: true });
}
