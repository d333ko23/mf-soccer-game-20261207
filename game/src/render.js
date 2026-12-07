// All canvas drawing for STARSTRIKE FC: the floodlit stadium with crowd
// stands and sponsor boards, the striped pitch, human player sprites with
// running legs and diving keepers, the broadcast HUD (scoreboard, live
// statistics, momentum, event feed, player card, radar minimap, shot lab
// and commentary ticker), badges, menus and overlays. Presentation only —
// game state lives in world.js and challenges.js.

import {
  BALL_R, GOAL_DEPTH, PITCH, PLAYER_R, VIEW_H, VIEW_W,
  goalMouthBottom, goalMouthTop, pitchCenterX, pitchCenterY,
} from './config.js';
import { CUP_RUNGS } from './config.js';
import { clockLabel, halfLabel, possessionPct } from './world.js';
import { RINGS } from './challenges.js';
import { playerInfo, surname } from './teams.js';

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4,18,36,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function panelTitle(ctx, text, x, y, w) {
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y);
  ctx.strokeStyle = 'rgba(147,197,253,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 10);
  ctx.lineTo(x + w - 10, y + 10);
  ctx.stroke();
}

function wrapText(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function ellipsize(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

export function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#0b1e3a');
  g.addColorStop(0.55, '#0d2b4d');
  g.addColorStop(1, '#071528');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight glows.
  for (const [x, y] of [[140, 40], [1140, 40], [640, 20]]) {
    const rg = ctx.createRadialGradient(x, y, 4, x, y, 260);
    rg.addColorStop(0, 'rgba(190,220,255,0.20)');
    rg.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - 260, y - 260, 520, 520);
  }
}

// ---------- stadium: stands, crowd, sponsor boards, floodlights ----------

const SPONSORS_TOP = ['STAR COLA', 'ORBIT AIR', 'VOLT ENERGY', 'PULSE SPORTS', 'LUMEN TV', 'APEX TYRES'];
const SPONSORS_BOTTOM = ['NORTHWIND BANK', 'CLOUD9 HOSTING', 'METRO RAIL', 'ORBIT AIR', 'STAR COLA', 'VOLT ENERGY'];
const BOARD_COLORS = [
  ['#0b2a5b', '#facc15'], ['#f8fafc', '#0b2a5b'], ['#7c2d12', '#ffffff'],
  ['#14532d', '#ffffff'], ['#111827', '#f472b6'], ['#0e7490', '#ffffff'],
];
const CROWD_COLORS = ['#f8fafc', '#facc15', '#93c5fd', '#f472b6', '#fca5a5', '#86efac', '#e2e8f0', '#fbbf24', '#c4b5fd', '#fda4af'];

function seededDots(count, seedStart) {
  let s = seedStart;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const dots = [];
  for (let i = 0; i < count; i++) dots.push(rnd());
  return dots;
}

let standsCanvas = null;

function buildStandsCanvas() {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const g = c.getContext('2d');
  const fx0 = PITCH.x - 14;
  const fx1 = PITCH.x + PITCH.w + 14;
  const fy0 = 64;
  const fy1 = PITCH.y + PITCH.h + 60;
  // Stand structure.
  g.fillStyle = '#10294d';
  g.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  g.fillStyle = '#0b1e3a';
  g.fillRect(fx0 + 4, fy0 + 4, fx1 - fx0 - 8, fy1 - fy0 - 8);
  // Tier lines.
  g.strokeStyle = 'rgba(147,197,253,0.18)';
  g.lineWidth = 1;
  for (let y = fy0 + 12; y < PITCH.y - 16; y += 9) {
    g.beginPath(); g.moveTo(fx0 + 6, y); g.lineTo(fx1 - 6, y); g.stroke();
  }
  for (let y = PITCH.y + PITCH.h + 20; y < fy1 - 4; y += 9) {
    g.beginPath(); g.moveTo(fx0 + 6, y); g.lineTo(fx1 - 6, y); g.stroke();
  }
  // Crowd dots (seeded so the stand looks identical every frame).
  const rnds = seededDots(6000, 987654);
  let ri = 0;
  const next = () => rnds[ri++ % rnds.length];
  const crowdBand = (x0, y0, x1, y1) => {
    for (let y = y0; y < y1; y += 6.5) {
      for (let x = x0; x < x1; x += 6.5) {
        if (next() < 0.12) continue;
        g.fillStyle = CROWD_COLORS[Math.floor(next() * CROWD_COLORS.length)];
        g.beginPath();
        g.arc(x + next() * 2.4, y + next() * 2.4, 2.1, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
  crowdBand(fx0 + 8, fy0 + 6, fx1 - 8, PITCH.y - 20);
  crowdBand(fx0 + 8, PITCH.y + PITCH.h + 22, fx1 - 8, fy1 - 6);
  crowdBand(fx0 + 3, PITCH.y, PITCH.x - 2, PITCH.y + PITCH.h);
  crowdBand(PITCH.x + PITCH.w + 2, PITCH.y, fx1 - 3, PITCH.y + PITCH.h);
  // Sponsor boards hugging the pitch.
  const boardRow = (y, sponsors, flip) => {
    const bw = PITCH.w / sponsors.length;
    sponsors.forEach((name, i) => {
      const [bg, fg] = BOARD_COLORS[(i + (flip ? 3 : 0)) % BOARD_COLORS.length];
      g.fillStyle = bg;
      g.fillRect(PITCH.x + i * bw, y, bw - 2, 17);
      g.fillStyle = fg;
      g.font = `bold 11px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, PITCH.x + i * bw + bw / 2 - 1, y + 9);
    });
  };
  boardRow(PITCH.y - 19, SPONSORS_TOP, false);
  boardRow(PITCH.y + PITCH.h + 2, SPONSORS_BOTTOM, true);
  const sideBoards = (x, flip) => {
    const names = flip ? ['STAR COLA', 'VOLT ENERGY'] : ['ORBIT AIR', 'PULSE SPORTS'];
    names.forEach((name, i) => {
      const y = PITCH.y + 30 + i * (PITCH.h / 2);
      const [bg, fg] = BOARD_COLORS[(i + (flip ? 2 : 0)) % BOARD_COLORS.length];
      g.save();
      g.translate(x + 6, y + PITCH.h / 4 - 20);
      g.rotate(-Math.PI / 2);
      g.fillStyle = bg;
      g.fillRect(-PITCH.h / 4 + 18, -8, PITCH.h / 2 - 36, 16);
      g.fillStyle = fg;
      g.font = `bold 10px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, 0, 1);
      g.restore();
    });
  };
  sideBoards(PITCH.x - 13, false);
  sideBoards(PITCH.x + PITCH.w + 1, true);
  return c;
}

export function drawStadium(ctx, state, time) {
  if (!standsCanvas) standsCanvas = buildStandsCanvas();
  ctx.drawImage(standsCanvas, 0, 0);
  // Floodlight towers and glows at the four corners.
  const corners = [
    [PITCH.x - 14, 64], [PITCH.x + PITCH.w + 14, 64],
    [PITCH.x - 14, PITCH.y + PITCH.h + 60], [PITCH.x + PITCH.w + 14, PITCH.y + PITCH.h + 60],
  ];
  for (const [x, y] of corners) {
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 150);
    rg.addColorStop(0, 'rgba(210,230,255,0.30)');
    rg.addColorStop(1, 'rgba(210,230,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - 150, y - 150, 300, 300);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x - 7, y - 5, 14, 10);
    ctx.fillStyle = '#0b1e3a';
    ctx.fillRect(x - 1.5, y + 5, 3, 12);
  }
  // The crowd bounces after a goal.
  const excited = state && (state.phase === 'goal' || state.momentum > 0.75 || state.momentum < -0.75);
  if (excited) {
    const fx0 = PITCH.x - 6;
    const fx1 = PITCH.x + PITCH.w + 6;
    let i = 0;
    for (let x = fx0; x < fx1; x += 13) {
      i += 1;
      const bounce = Math.abs(Math.sin(time * 10 + i * 0.9)) * 4;
      ctx.fillStyle = CROWD_COLORS[i % CROWD_COLORS.length];
      ctx.beginPath();
      ctx.arc(x, 92 - bounce, 2.6, 0, Math.PI * 2);
      ctx.arc(x + 6, PITCH.y + PITCH.h + 38 - bounce, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Surround apron.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(x - 14, y - 2, w + 28, h + 4);
  // Mowing stripes.
  const stripes = 12;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#27853a';
    ctx.fillRect(x + i * sw, y, sw + 1, h);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(x, y, w, h * 0.18);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(pitchCenterX(), y);
  ctx.lineTo(pitchCenterX(), y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchCenterX(), pitchCenterY(), 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pitchCenterX(), pitchCenterY(), 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots and arcs.
  const boxW = 118;
  const boxH = 236;
  const sixW = 44;
  const sixH = 132;
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - boxW;
    ctx.strokeRect(bx, pitchCenterY() - boxH / 2, boxW, boxH);
    const sx = side === 0 ? x : x + w - sixW;
    ctx.strokeRect(sx, pitchCenterY() - sixH / 2, sixW, sixH);
    const spotX = side === 0 ? x + 82 : x + w - 82;
    ctx.beginPath();
    ctx.arc(spotX, pitchCenterY(), 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, pitchCenterY(), 50, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}

function drawGoal(ctx, side) {
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const backX = side === 0 ? lineX - GOAL_DEPTH : lineX + GOAL_DEPTH;
  // Net box.
  ctx.fillStyle = 'rgba(240,248,255,0.16)';
  ctx.fillRect(Math.min(lineX, backX), top, GOAL_DEPTH, bottom - top);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const nx = Math.min(lineX, backX) + (GOAL_DEPTH / 6) * i;
    ctx.beginPath();
    ctx.moveTo(nx, top);
    ctx.lineTo(nx, bottom);
    ctx.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    const ny = top + ((bottom - top) / 8) * i;
    ctx.beginPath();
    ctx.moveTo(Math.min(lineX, backX), ny);
    ctx.lineTo(Math.max(lineX, backX), ny);
    ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(lineX - 3, top - 3, 6, 6);
  ctx.fillRect(lineX - 3, bottom - 3, 6, 6);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lineX, top);
  ctx.lineTo(lineX, bottom);
  ctx.stroke();
}

export function drawBadge(ctx, club, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size;
  ctx.fillStyle = club.primary;
  ctx.strokeStyle = club.secondary;
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.beginPath();
  switch (club.badge) {
    case 'shield':
      ctx.moveTo(-s * 0.42, -s * 0.5);
      ctx.lineTo(s * 0.42, -s * 0.5);
      ctx.lineTo(s * 0.42, s * 0.08);
      ctx.quadraticCurveTo(s * 0.42, s * 0.42, 0, s * 0.55);
      ctx.quadraticCurveTo(-s * 0.42, s * 0.42, -s * 0.42, s * 0.08);
      ctx.closePath();
      break;
    case 'diamond':
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(s * 0.45, 0);
      ctx.lineTo(0, s * 0.55);
      ctx.lineTo(-s * 0.45, 0);
      ctx.closePath();
      break;
    case 'peak':
      ctx.moveTo(-s * 0.5, s * 0.45);
      ctx.lineTo(-s * 0.14, -s * 0.4);
      ctx.lineTo(s * 0.08, -s * 0.08);
      ctx.lineTo(s * 0.24, -s * 0.3);
      ctx.lineTo(s * 0.5, s * 0.45);
      ctx.closePath();
      break;
    default:
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  // Inner mark per badge family.
  ctx.fillStyle = club.secondary;
  ctx.strokeStyle = club.secondary;
  if (club.badge === 'star' || club.badge === 'sun') {
    drawStar(ctx, 0, 0, s * 0.3, s * 0.14);
  } else if (club.badge === 'wave') {
    ctx.lineWidth = s * 0.09;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.05);
    ctx.quadraticCurveTo(-s * 0.12, -s * 0.22, s * 0.05, s * 0.05);
    ctx.quadraticCurveTo(s * 0.2, s * 0.28, s * 0.32, s * 0.05);
    ctx.stroke();
  } else if (club.badge === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.32);
    ctx.quadraticCurveTo(s * 0.28, -s * 0.02, s * 0.16, s * 0.22);
    ctx.quadraticCurveTo(s * 0.06, s * 0.38, 0, s * 0.38);
    ctx.quadraticCurveTo(-s * 0.24, s * 0.3, -s * 0.16, s * 0.02);
    ctx.quadraticCurveTo(-s * 0.08, -s * 0.14, 0, -s * 0.32);
    ctx.fill();
  } else if (club.badge === 'wing') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, s * 0.2);
    ctx.quadraticCurveTo(s * 0.1, -s * 0.3, s * 0.36, -s * 0.28);
    ctx.quadraticCurveTo(s * 0.12, s * 0.02, s * 0.3, s * 0.14);
    ctx.quadraticCurveTo(0, s * 0.3, -s * 0.34, s * 0.2);
    ctx.fill();
  } else {
    ctx.font = `bold ${Math.round(s * 0.34)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(club.abbr[0], 0, s * 0.03);
  }
  ctx.restore();
}

function drawStar(ctx, cx, cy, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// ---------- human player sprites ----------

const SKIN_TONES = ['#f2c79b', '#e0a878', '#c68642', '#8d5524', '#ffdbac'];
const HAIR_COLORS = ['#2b1a0e', '#111827', '#5b3a1a', '#0f0f0f', '#7c4a21'];

export function drawPlayer(ctx, state, p, time) {
  const club = state.clubs[p.team];
  const isKeeper = p.role === 'GK';
  const kit = isKeeper ? club.keeper : club.primary;
  const kitTrim = isKeeper ? '#111827' : club.secondary;
  const shorts = isKeeper ? club.keeperShorts : club.shorts;
  const speed = Math.hypot(p.vx, p.vy);
  const running = speed > 24;
  const runPhase = time * (running ? 11 + speed * 0.03 : 0) + p.id * 1.7;
  const legSwing = running ? Math.sin(runPhase) * 6 : 0;
  const celebrateLift = p.celebrate > 0 ? Math.abs(Math.sin(time * 9 + p.id)) * 7 : 0;
  const diving = isKeeper && p.dive.active && p.dive.delay <= 0;
  const diveDir = diving ? (p.dive.dir || Math.sign(p.dive.targetY - p.y) || 1) : 0;
  const x = p.x;
  const feetY = p.y + PLAYER_R * 0.9;

  // Shadow (stretches sideways while diving).
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  if (diving) ctx.ellipse(x, feetY, PLAYER_R * 1.7, PLAYER_R * 0.4, 0, 0, Math.PI * 2);
  else ctx.ellipse(x, feetY, PLAYER_R * 0.95, PLAYER_R * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled marker: ring, pointer and stamina bar.
  const controlled = state.humanTeam === p.team && state.controlled === p.id && state.phase === 'play';
  if (controlled) {
    ctx.strokeStyle = 'rgba(250,204,21,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, feetY, PLAYER_R + 6, (PLAYER_R + 6) * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(x, feetY - 52);
    ctx.lineTo(x - 6, feetY - 61);
    ctx.lineTo(x + 6, feetY - 61);
    ctx.closePath();
    ctx.fill();
    // Stamina bar above the head.
    const bw = 30;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - bw / 2 - 1, feetY - 50, bw + 2, 6, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina > 0.45 ? '#4ade80' : p.stamina > 0.2 ? '#facc15' : '#ef4444';
    roundRect(ctx, x - bw / 2, feetY - 49, bw * Math.max(0, Math.min(1, p.stamina)), 4, 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(x, feetY - celebrateLift);
  if (diving) {
    // Full-stretch dive: body tips toward the ball, arms reach out.
    ctx.rotate(diveDir * 1.15);
    ctx.translate(0, -6);
  } else {
    // Slight lean into the run.
    ctx.rotate(Math.max(-0.16, Math.min(0.16, p.vx * 0.0006)));
  }

  const skin = SKIN_TONES[p.id % SKIN_TONES.length];
  const hair = HAIR_COLORS[p.id % HAIR_COLORS.length];
  const celebrating = p.celebrate > 0;

  // Legs (skin below the shorts, dark boots), swinging while running.
  ctx.strokeStyle = skin;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.lineTo(-4 - legSwing, -1);
  ctx.moveTo(4, -12);
  ctx.lineTo(4 + legSwing, -1);
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(-4 - legSwing, -1, 3, 0, Math.PI * 2);
  ctx.arc(4 + legSwing, -1, 3, 0, Math.PI * 2);
  ctx.fill();
  // Shorts.
  ctx.fillStyle = shorts;
  roundRect(ctx, -8, -19, 16, 9, 3);
  ctx.fill();
  // Arms: swing against the legs, raised in celebration, stretched in a dive.
  ctx.strokeStyle = kit;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  if (celebrating) {
    ctx.moveTo(-8, -30);
    ctx.lineTo(-13, -42);
    ctx.moveTo(8, -30);
    ctx.lineTo(13, -42);
  } else if (diving) {
    ctx.moveTo(-8, -30);
    ctx.lineTo(-14, -44);
    ctx.moveTo(8, -30);
    ctx.lineTo(14, -44);
  } else {
    ctx.moveTo(-8, -30);
    ctx.lineTo(-11, -20 + legSwing * 0.7);
    ctx.moveTo(8, -30);
    ctx.lineTo(11, -20 - legSwing * 0.7);
  }
  ctx.stroke();
  // Hands / keeper gloves.
  ctx.fillStyle = isKeeper ? '#f8fafc' : skin;
  ctx.beginPath();
  if (celebrating || diving) {
    ctx.arc(-13, -43, isKeeper ? 4 : 3, 0, Math.PI * 2);
    ctx.arc(13, -43, isKeeper ? 4 : 3, 0, Math.PI * 2);
  } else {
    ctx.arc(-11, -19 + legSwing * 0.7, isKeeper ? 4 : 3, 0, Math.PI * 2);
    ctx.arc(11, -19 - legSwing * 0.7, isKeeper ? 4 : 3, 0, Math.PI * 2);
  }
  ctx.fill();
  // Jersey torso with trim stripe and shirt number.
  ctx.fillStyle = kit;
  roundRect(ctx, -9, -34, 18, 17, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = kitTrim;
  ctx.fillRect(-9, -21, 18, 3);
  ctx.fillStyle = isKeeper ? '#111827' : club.secondary;
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, -27);
  // Head with hair.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -40, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -42, 5.8, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.restore();
}

export function drawBallTrail(ctx, state) {
  const trail = state.trail || [];
  trail.forEach((pt, i) => {
    const f = (i + 1) / trail.length;
    ctx.fillStyle = `rgba(255,255,255,${0.08 + f * 0.22})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - pt.z * 0.55, BALL_R * (0.35 + f * 0.5), 0, Math.PI * 2);
    ctx.fill();
  });
}

export function drawBall(ctx, ball, time) {
  const lift = ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R * 0.8, BALL_R * (1 - Math.min(0.4, lift / 160)), BALL_R * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = BALL_R * (1 + Math.min(0.35, lift / 120));
  const by = ball.y - lift * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  const spin = time * 2 + ball.x * 0.02;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, by, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- broadcast HUD ----------

export function drawScoreboard(ctx, state) {
  const [a, b] = state.clubs;
  const w = 780;
  const x = (VIEW_W - w) / 2;
  const y = 7;
  panel(ctx, x, y, w, 54);
  drawBadge(ctx, a, x + 34, y + 27, 36);
  drawBadge(ctx, b, x + w - 34, y + 27, 36);
  ctx.textBaseline = 'middle';
  // Home club.
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(ellipsize(ctx, a.name, 190), x + 62, y + 18);
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(a.abbr, x + 62, y + 39);
  // Away club.
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(ellipsize(ctx, b.name, 190), x + w - 62, y + 18);
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(b.abbr, x + w - 62, y + 39);
  // Score and clock.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 27px ${FONT}`;
  ctx.fillText(`${state.score[0]} — ${state.score[1]}`, VIEW_W / 2, y + 20);
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`${clockLabel(state)}  ·  ${halfLabel(state)}`, VIEW_W / 2, y + 43);
}

function drawStatsPanel(ctx, state, x, y, w) {
  const h = 216;
  panel(ctx, x, y, w, h);
  panelTitle(ctx, 'MATCH STATS', x, y + 15, w);
  const [a, b] = state.clubs;
  const poss = possessionPct(state);
  const s0 = state.stats[0];
  const s1 = state.stats[1];
  const passAcc = (s) => (s.passes > 0 ? Math.round((s.passesCompleted / s.passes) * 100) : 0);
  ctx.textBaseline = 'middle';
  // Possession split bar.
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(`${poss[0]}%`, x + 12, y + 40);
  ctx.textAlign = 'right';
  ctx.fillText(`${poss[1]}%`, x + w - 12, y + 40);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('POSSESSION', x + w / 2, y + 40);
  const barX = x + 12;
  const barW = w - 24;
  ctx.fillStyle = a.primary;
  roundRect(ctx, barX, y + 50, Math.max(6, (barW * poss[0]) / 100), 9, 4);
  ctx.fill();
  ctx.fillStyle = b.primary;
  roundRect(ctx, barX + (barW * poss[0]) / 100, y + 50, Math.max(6, (barW * poss[1]) / 100), 9, 4);
  ctx.fill();
  const rows = [
    ['SHOTS', s0.shots, s1.shots],
    ['ON TARGET', s0.onTarget, s1.onTarget],
    ['xG', s0.xg.toFixed(2), s1.xg.toFixed(2)],
    ['PASSES', `${s0.passes}·${passAcc(s0)}%`, `${s1.passes}·${passAcc(s1)}%`],
    ['TACKLES', s0.tackles, s1.tackles],
    ['SAVES', s0.saves, s1.saves],
  ];
  rows.forEach(([label, v0, v1], i) => {
    const ry = y + 78 + i * 22;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(String(v0), x + 12, ry);
    ctx.textAlign = 'right';
    ctx.fillText(String(v1), x + w - 12, ry);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, ry);
    // Mini comparison bar under each row.
    const n0 = parseFloat(v0) || 0;
    const n1 = parseFloat(v1) || 0;
    const total = n0 + n1;
    if (total > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(barX, ry + 7, barW, 3);
      ctx.fillStyle = a.primary;
      ctx.fillRect(barX, ry + 7, (barW * n0) / total, 3);
      ctx.fillStyle = b.primary;
      ctx.fillRect(barX + (barW * n0) / total, ry + 7, (barW * n1) / total, 3);
    }
  });
  return h;
}

function drawMomentumPanel(ctx, state, x, y, w) {
  const h = 62;
  panel(ctx, x, y, w, h);
  panelTitle(ctx, 'MOMENTUM', x, y + 14, w);
  const barX = x + 14;
  const barW = w - 28;
  const mid = barX + barW / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, barX, y + 32, barW, 10, 5);
  ctx.fill();
  const m = Math.max(-1, Math.min(1, state.momentum));
  ctx.fillStyle = m >= 0 ? state.clubs[0].primary : state.clubs[1].primary;
  // The fill grows from the centre toward the leading team's label.
  if (m >= 0) roundRect(ctx, mid - (barW / 2) * m, y + 32, (barW / 2) * m, 10, 5);
  else roundRect(ctx, mid, y + 32, -(barW / 2) * m, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(mid - 1, y + 29, 2, 16);
  ctx.font = `bold 11px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(state.clubs[0].abbr, barX, y + 52);
  ctx.textAlign = 'right';
  ctx.fillText(state.clubs[1].abbr, barX + barW, y + 52);
  return h;
}

function drawFeedPanel(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h);
  panelTitle(ctx, 'LIVE FEED', x, y + 15, w);
  const entries = state.commentary.slice(-4).reverse();
  ctx.textBaseline = 'top';
  let cy = y + 32;
  entries.forEach((entry, idx) => {
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'left';
    ctx.fillText(`${entry.minute}'`, x + 10, cy);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = idx === 0 ? '#f8fafc' : 'rgba(226,232,240,0.72)';
    const lines = wrapText(ctx, entry.text, w - 44).slice(0, 3);
    lines.forEach((line, li) => {
      ctx.fillText(line, x + 38, cy + li * 14);
    });
    cy += Math.max(1, lines.length) * 14 + 8;
  });
  if (!entries.length) {
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.7)';
    ctx.textAlign = 'left';
    ctx.fillText('Kick-off coming up…', x + 12, cy);
  }
}

function drawPlayerCard(ctx, state, x, y, w) {
  const h = 152;
  panel(ctx, x, y, w, h);
  panelTitle(ctx, 'PLAYER', x, y + 15, w);
  const p = state.players[state.controlled];
  ctx.textBaseline = 'middle';
  if (!p) return h;
  const club = state.clubs[p.team];
  // Shirt-number disc.
  ctx.fillStyle = p.role === 'GK' ? club.keeper : club.primary;
  ctx.beginPath();
  ctx.arc(x + 32, y + 52, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = club.secondary;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = p.role === 'GK' ? '#111827' : club.secondary;
  ctx.font = `bold 18px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(p.number), x + 32, y + 53);
  // Name, position, club.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(ellipsize(ctx, p.name, w - 66), x + 60, y + 44);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.fillText(`${p.pos} · ${club.abbr}`, x + 60, y + 63);
  // Status line.
  const status = state.owner === p.id ? 'On the ball' : p.sprinting ? 'Sprinting' : p.celebrate > 0 ? 'Celebrating' : 'Ready';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(status, x + 12, y + 88);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`PAC ${club.pace} SHO ${club.shooting}`, x + w - 12, y + 88);
  // Stamina / sprint meter.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('STAMINA', x + 12, y + 106);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(p.stamina * 100)}%`, x + w - 12, y + 106);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 12, y + 114, w - 24, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.stamina > 0.45 ? '#4ade80' : p.stamina > 0.2 ? '#facc15' : '#ef4444';
  roundRect(ctx, x + 12, y + 114, (w - 24) * Math.max(0, Math.min(1, p.stamina)), 10, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(226,232,240,0.65)';
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Tired legs sprint slower', x + 12, y + 136);
  return h;
}

function drawRadar(ctx, state, x, y, w) {
  const h = 168;
  panel(ctx, x, y, w, h);
  panelTitle(ctx, 'RADAR', x, y + 15, w);
  const rx = x + 12;
  const ry = y + 30;
  const rw = w - 24;
  const rh = 104;
  ctx.fillStyle = '#1d6b34';
  roundRect(ctx, rx, ry, rw, rh, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(rx, ry, rw, rh);
  ctx.beginPath();
  ctx.moveTo(rx + rw / 2, ry);
  ctx.lineTo(rx + rw / 2, ry + rh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx + rw / 2, ry + rh / 2, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(rx, ry + rh * 0.28, 16, rh * 0.44);
  ctx.strokeRect(rx + rw - 16, ry + rh * 0.28, 16, rh * 0.44);
  const toRadar = (px, py) => ({
    x: rx + ((px - PITCH.x) / PITCH.w) * rw,
    y: ry + ((py - PITCH.y) / PITCH.h) * rh,
  });
  for (const p of state.players) {
    const pt = toRadar(p.x, p.y);
    ctx.fillStyle = state.clubs[p.team].primary;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    if (state.controlled === p.id && state.humanTeam === p.team) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const bp = toRadar(state.ball.x, state.ball.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bp.x, bp.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${state.clubs[0].abbr} → right · ball white`, x + w / 2, ry + rh + 16);
  return h;
}

function drawShotLab(ctx, state, x, y, w) {
  const h = 118;
  panel(ctx, x, y, w, h);
  panelTitle(ctx, 'SHOT LAB', x, y + 15, w);
  ctx.textBaseline = 'middle';
  const shot = state.lastShot;
  if (!shot) {
    ctx.fillStyle = 'rgba(226,232,240,0.75)';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('No shots yet —', x + w / 2, y + 52);
    ctx.fillText('the first strike lands here', x + w / 2, y + 72);
    return h;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(ellipsize(ctx, `${surname(shot.name)} · ${state.clubs[shot.team].abbr}`, w - 24), x + 12, y + 40);
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = '#facc15';
  ctx.fillText(`${shot.speedMs.toFixed(1)} m/s`, x + 12, y + 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`xG ${shot.xg.toFixed(2)}`, x + w - 12, y + 64);
  // xG bar.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 12, y + 76, w - 24, 8, 4);
  ctx.fill();
  ctx.fillStyle = shot.xg >= 0.3 ? '#4ade80' : shot.xg >= 0.15 ? '#facc15' : '#fb923c';
  roundRect(ctx, x + 12, y + 76, (w - 24) * Math.min(1, shot.xg), 8, 4);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(226,232,240,0.9)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(shot.outcome.toUpperCase(), x + 12, y + 98);
  return h;
}

function drawControlsPanel(ctx, x, y, w) {
  const h = 118;
  panel(ctx, x, y, w, h);
  panelTitle(ctx, 'CONTROLS', x, y + 15, w);
  ctx.font = `11px ${FONT}`;
  ctx.textBaseline = 'middle';
  const lines = [
    ['WASD', 'Move'],
    ['Shift', 'Sprint'],
    ['Space', 'Charge & shoot'],
    ['X', 'Pass'],
    ['C', 'Switch / tackle'],
    ['Esc · M', 'Pause · mute'],
  ];
  lines.forEach(([key, label], i) => {
    const ly = y + 34 + i * 14;
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'left';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(key, x + 12, ly);
    ctx.fillStyle = 'rgba(241,245,249,0.9)';
    ctx.font = `11px ${FONT}`;
    ctx.fillText(label, x + 66, ly);
  });
  return h;
}

export function drawMatchHud(ctx, state) {
  // Left column: stats, momentum, live feed.
  const lx = 10;
  const lw = 184;
  let ly = 70;
  ly += drawStatsPanel(ctx, state, lx, ly, lw) + 8;
  ly += drawMomentumPanel(ctx, state, lx, ly, lw) + 8;
  drawFeedPanel(ctx, state, lx, ly, lw, 656 - ly);
  // Right column: player card, radar, shot lab, controls.
  const rx = VIEW_W - 194;
  const rw = 184;
  let ry = 70;
  ry += drawPlayerCard(ctx, state, rx, ry, rw) + 8;
  ry += drawRadar(ctx, state, rx, ry, rw) + 8;
  ry += drawShotLab(ctx, state, rx, ry, rw) + 8;
  drawControlsPanel(ctx, rx, ry, rw);
  // Commentary ticker along the bottom.
  const ty = 666;
  panel(ctx, 10, ty, VIEW_W - 20, 40);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(30, ty + 20, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', 42, ty + 20);
  const latest = state.commentary[state.commentary.length - 1];
  ctx.font = `14px ${FONT}`;
  const text = latest ? `${latest.minute}'  ${latest.text}` : 'Welcome to Starstrike Stadium.';
  ctx.fillText(ellipsize(ctx, text, VIEW_W - 170), 92, ty + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`${state.clubs[0].abbr} ${state.score[0]}-${state.score[1]} ${state.clubs[1].abbr}`, VIEW_W - 24, ty + 20);
}

export function drawPopup(ctx, state) {
  const pop = state.popup;
  if (!pop) return;
  const fade = pop.t > pop.ttl - 0.3 ? Math.max(0, (pop.ttl - pop.t) / 0.3) : 1;
  const scale = pop.kind === 'shot' ? 1 : 1 + Math.max(0, 0.25 - pop.t * 0.5);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(pop.x, pop.y - pop.t * 8);
  ctx.scale(scale, scale);
  ctx.font = `bold ${pop.kind === 'shot' ? 15 : 20}px ${FONT}`;
  const tw = ctx.measureText(pop.text).width;
  const w = tw + 26;
  const h = pop.sub ? 42 : 30;
  ctx.fillStyle = pop.kind === 'save' ? 'rgba(22,101,52,0.92)' : pop.kind === 'post' ? 'rgba(124,45,18,0.92)' : 'rgba(4,18,36,0.9)';
  roundRect(ctx, -w / 2, -h / 2, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pop.text, 0, pop.sub ? -8 : 0);
  if (pop.sub) {
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = '#facc15';
    ctx.fillText(pop.sub.toUpperCase(), 0, 10);
  }
  ctx.restore();
}

export function drawCharge(ctx, state) {
  if (state.charge <= 0) return;
  const p = state.players[state.controlled];
  if (!p) return;
  const w = 54;
  const x = p.x - w / 2;
  const y = p.y - PLAYER_R - 44;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, 10, 4);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(0.6, '#facc15');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w * state.charge, 6, 3);
  ctx.fill();
}

export function drawGoalBanner(ctx, state, time) {
  if (state.phase !== 'goal') return;
  const last = state.goals[state.goals.length - 1];
  const scorerClub = last ? state.clubs[last.team] : null;
  const pulse = 1 + Math.sin(time * 10) * 0.04;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(4,18,36,0.82)';
  roundRect(ctx, -300, -74, 600, 148, 16);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 62px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -34);
  if (last) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`${last.scorerName}  ${last.minute}'`, 0, 14);
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.9)';
    ctx.fillText(`${scorerClub.name}  ·  ${state.clubs[0].abbr} ${state.score[0]} — ${state.score[1]} ${state.clubs[1].abbr}`, 0, 44);
  }
  ctx.restore();
}

export function drawButton(ctx, b, hover) {
  ctx.fillStyle = hover ? 'rgba(37,99,235,0.95)' : 'rgba(15,45,86,0.92)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.strokeStyle = hover ? '#facc15' : 'rgba(147,197,253,0.55)';
  ctx.lineWidth = hover ? 2.5 : 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold ${b.fontSize || 20}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
}

export function drawLogo(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Ball-star mark.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, -68, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -68, 9, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 19, -68 + Math.sin(a) * 19, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#facc15';
  drawStar(ctx, 34, -96, 13, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('STARSTRIKE', 0, 0);
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillStyle = '#facc15';
  ctx.fillText('F C', 0, 44);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.fillText('Arcade five-a-side soccer', 0, 78);
  ctx.restore();
}

// Row of all eight club badges with abbreviations, used on the title screen.
export function drawClubBadgeRow(ctx, clubs, cy) {
  const spacing = 86;
  const startX = VIEW_W / 2 - (spacing * (clubs.length - 1)) / 2;
  clubs.forEach((club, i) => {
    const x = startX + i * spacing;
    drawBadge(ctx, club, x, cy, 40);
    ctx.fillStyle = 'rgba(241,245,249,0.92)';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(club.abbr, x, cy + 32);
  });
}

export function drawClubCard(ctx, club, x, y, w, h, selected, hover) {
  ctx.fillStyle = selected ? 'rgba(37,99,235,0.9)' : hover ? 'rgba(23,58,104,0.95)' : 'rgba(10,32,60,0.92)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = selected ? '#facc15' : 'rgba(147,197,253,0.45)';
  ctx.lineWidth = selected ? 3 : 1.5;
  ctx.stroke();
  drawBadge(ctx, club, x + w / 2, y + 44, 52);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(club.name, x + w / 2, y + 92);
  ctx.font = `italic 12px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  ctx.fillText(`"${club.motto}"`, x + w / 2, y + 112);
  // Rating bars.
  const stats = [['PAC', club.pace], ['SHO', club.shooting], ['DEF', club.defence]];
  stats.forEach(([label, v], i) => {
    const by = y + 130 + i * 17;
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 14, by);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(ctx, x + 48, by - 4, w - 92, 8, 4);
    ctx.fill();
    ctx.fillStyle = v >= 80 ? '#4ade80' : v >= 70 ? '#facc15' : '#fb923c';
    roundRect(ctx, x + 48, by - 4, ((w - 92) * v) / 100, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(String(v), x + w - 36, by);
  });
}

export function drawCupLadder(ctx, cup, clubs) {
  const player = clubs[cup.playerIdx];
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARSTRIKE CUP', VIEW_W / 2, 74);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.fillText(`Your club: ${player.name} — win four matches to lift the trophy`, VIEW_W / 2, 106);
  drawBadge(ctx, player, VIEW_W / 2 - 330, 74, 44);

  const cardW = 268;
  const cardH = 300;
  const gap = 22;
  const totalW = cardW * 4 + gap * 3;
  const startX = (VIEW_W - totalW) / 2;
  const y = 170;
  cup.rungs.forEach((rung, i) => {
    const x = startX + i * (cardW + gap);
    const opp = clubs[rung.oppIdx];
    const star = playerInfo(rung.oppIdx, 4);
    const isNext = i === cup.current && !cup.finished;
    const won = rung.won;
    ctx.fillStyle = won ? 'rgba(22,101,52,0.9)' : isNext ? 'rgba(37,99,235,0.9)' : 'rgba(15,35,64,0.85)';
    roundRect(ctx, x, y, cardW, cardH, 14);
    ctx.fill();
    ctx.strokeStyle = isNext ? '#facc15' : won ? '#4ade80' : 'rgba(147,197,253,0.35)';
    ctx.lineWidth = isNext ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(CUP_RUNGS[i].toUpperCase(), x + cardW / 2, y + 32);
    drawBadge(ctx, opp, x + cardW / 2, y + 96, 72);
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(opp.name, x + cardW / 2, y + 154);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.8)';
    ctx.fillText(`PAC ${opp.pace} · SHO ${opp.shooting} · DEF ${opp.defence}`, x + cardW / 2, y + 178);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(250,204,21,0.9)';
    ctx.fillText(`Star man: ${star.name} #${star.number} ${star.pos}`, x + cardW / 2, y + 198);
    ctx.font = `bold 16px ${FONT}`;
    if (won) {
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`WON ${rung.score[0]} — ${rung.score[1]}`, x + cardW / 2, y + 232);
    } else if (isNext) {
      ctx.fillStyle = '#facc15';
      ctx.fillText('UP NEXT', x + cardW / 2, y + 232);
    } else if (rung.played) {
      ctx.fillStyle = '#f87171';
      ctx.fillText(`LOST ${rung.score[0]} — ${rung.score[1]}`, x + cardW / 2, y + 232);
    } else {
      ctx.fillStyle = 'rgba(226,232,240,0.55)';
      ctx.fillText(i === 3 ? 'CHAMPION AWAITS' : 'LOCKED', x + cardW / 2, y + 232);
    }
    if (i < 3) {
      ctx.fillStyle = 'rgba(248,250,252,0.7)';
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText('›', x + cardW + gap / 2, y + cardH / 2);
    }
  });
}

// Full-time statistics table for the result screen.
export function drawResultStats(ctx, state, cx, y) {
  const [a, b] = state.clubs;
  const poss = possessionPct(state);
  const s0 = state.stats[0];
  const s1 = state.stats[1];
  const passAcc = (s) => (s.passes > 0 ? Math.round((s.passesCompleted / s.passes) * 100) : 0);
  const w = 520;
  const x = cx - w / 2;
  panel(ctx, x, y, w, 158);
  panelTitle(ctx, 'MATCH STATISTICS', x, y + 16, w);
  const rows = [
    ['Possession', `${poss[0]}%`, `${poss[1]}%`],
    ['Shots (on target)', `${s0.shots} (${s0.onTarget})`, `${s1.shots} (${s1.onTarget})`],
    ['Expected goals (xG)', s0.xg.toFixed(2), s1.xg.toFixed(2)],
    ['Passes (accuracy)', `${s0.passes} (${passAcc(s0)}%)`, `${s1.passes} (${passAcc(s1)}%)`],
    ['Tackles · Saves', `${s0.tackles} · ${s0.saves}`, `${s1.tackles} · ${s1.saves}`],
  ];
  ctx.textBaseline = 'middle';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(a.abbr, x + 18, y + 38);
  ctx.textAlign = 'right';
  ctx.fillText(b.abbr, x + w - 18, y + 38);
  rows.forEach(([label, v0, v1], i) => {
    const ry = y + 60 + i * 20;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(v0, x + 18, ry);
    ctx.textAlign = 'right';
    ctx.fillText(v1, x + w - 18, ry);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, ry);
  });
}

export function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(3,10,22,0.86)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 760;
  const h = 540;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(8,28,54,0.97)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOW TO PLAY', VIEW_W / 2, y + 44);
  const lines = [
    ['Move', 'WASD or arrow keys'],
    ['Sprint', 'Hold Shift — sprinting drains stamina, tired legs sprint slower'],
    ['Shoot', 'Hold Space or mouse to charge, release to shoot — aim with the mouse'],
    ['Pass', 'X — passes toward your run direction'],
    ['Switch / Tackle', 'C or Tab — switch player; press near the ball carrier to tackle'],
    ['Pause', 'Esc or P'],
    ['Mute', 'M'],
    ['', ''],
    ['Quick Match', 'Pick your club and an opponent for a single 90-minute match'],
    ['Tournament Cup', 'Four rungs: Quarter-final, Semi-final, Final, Championship match'],
    ['Penalty Shootout', 'Best of five, then sudden death. You shoot and keep goal'],
    ['Free-Kick Challenge', '10 kicks over a 3-man wall. Corner rings pay bonus points'],
    ['', ''],
    ['Broadcast HUD', 'Live possession, shots, xG, momentum, radar and commentary'],
    ['Tips', 'Well-placed, powerful or lofted shots beat the keeper.'],
    ['', 'Watch the shot readout — speed and xG tell you how good the chance was.'],
  ];
  ctx.font = `15px ${FONT}`;
  lines.forEach(([k, v], i) => {
    const ly = y + 90 + i * 27;
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'right';
    ctx.fillText(k, x + 215, ly);
    ctx.fillStyle = 'rgba(241,245,249,0.92)';
    ctx.textAlign = 'left';
    ctx.fillText(v, x + 232, ly);
  });
}

// Goal-front view used by both challenges.
export function drawGoalFront(ctx, opts) {
  const { gx, gy, gw, gh } = opts;
  // Crowd band.
  ctx.fillStyle = 'rgba(15,40,75,0.9)';
  ctx.fillRect(gx - 190, gy - 92, gw + 380, 70);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = ['#f8fafc', '#facc15', '#93c5fd', '#f472b6'][i % 4];
    const px = gx - 180 + ((i * 53) % (gw + 360));
    const py = gy - 82 + ((i * 29) % 52);
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sponsor boards under the stand.
  ctx.fillStyle = '#0b2a5b';
  ctx.fillRect(gx - 190, gy - 22, gw + 380, 20);
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAR COLA  ·  ORBIT AIR  ·  VOLT ENERGY  ·  PULSE SPORTS', gx + gw / 2, gy - 12);
  // Net.
  ctx.fillStyle = 'rgba(226,240,255,0.13)';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (gw / 16) * i, gy);
    ctx.lineTo(gx + (gw / 16) * i, gy + gh);
    ctx.stroke();
  }
  for (let i = 0; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, gy + (gh / 10) * i);
    ctx.lineTo(gx + gw, gy + (gh / 10) * i);
    ctx.stroke();
  }
  // Bonus rings (free kicks).
  if (opts.rings) {
    for (const ring of RINGS) {
      const rx = gx + ((ring.x + 1) / 2) * gw;
      const ry = gy + (1 - ring.y) * gh;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, ring.r * gw * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('+150', rx, ry - ring.r * gw * 0.5 - 8);
    }
  }
  // Posts and bar.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(gx - 5, gy - 5, 10, gh + 5);
  ctx.fillRect(gx + gw - 5, gy - 5, 10, gh + 5);
  ctx.fillRect(gx - 5, gy - 5, gw + 10, 10);
}

export function drawKeeperFront(ctx, gx, gy, gw, gh, diveX, diveY, club, diving) {
  const kx = gx + ((diveX + 1) / 2) * gw;
  const ky = gy + (1 - diveY) * gh;
  ctx.save();
  ctx.translate(kx, ky);
  if (diving) ctx.rotate(diveX < 0 ? -0.7 : diveX > 0 ? 0.7 : 0);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 52, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = club.keeper;
  roundRect(ctx, -17, -16, 34, 46, 9);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.fillRect(-17, 2, 34, 7);
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = club.keeper;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(diving ? -34 : -26, diving ? -26 : 8);
  ctx.moveTo(14, -8);
  ctx.lineTo(diving ? 34 : 26, diving ? -26 : 8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(diving ? -36 : -27, diving ? -28 : 9, 6, 0, Math.PI * 2);
  ctx.arc(diving ? 36 : 27, diving ? -28 : 9, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
