// All canvas drawing for STARSTRIKE FC, in a full-screen TV broadcast
// layout: the pitch spans almost the whole canvas width inside a floodlit
// stadium with crowd stands and sponsor boards, large named human player
// sprites with running legs, shirt numbers and full-stretch diving keepers,
// a glowing shot trail, dashed pass-lane and shot-trajectory arrows, and a
// broadcast HUD made of a top scorebug plus a bottom strip (player card,
// live statistics and xG chips, momentum, radar minimap, shot lab, controls
// hint and commentary ticker) — no side panels. Badges, menus, the goal
// banner with replay tag and the cup ladder with its golden trophy live
// here too. Presentation only — game state lives in world.js and
// challenges.js.
//
// Iteration #4 tilts the camera: a perspective projection compresses the
// far touchline toward the horizon and expands the near one, sprites
// scale with depth, and the goals stand as 3D net boxes in front of
// dense seated stands on all four sides. Rain streaks, splash rings and
// a wet sheen dress rainy matches; tactical arrows (through balls,
// third-man runs, press traps, curl arcs), headline banners, a control
// chips row and the league table screen complete the broadcast.

import {
  BALL_R, GOAL_DEPTH, PITCH, PLAYER_R, VIEW_H, VIEW_W,
  goalMouthBottom, goalMouthTop, pitchCenterX, pitchCenterY,
} from './config.js';
import { CUP_RUNGS } from './config.js';
import { clockLabel, halfLabel, possessionPct } from './world.js';
import { RINGS } from './challenges.js';
import { leagueFixtureFor, leagueTable, playerInfo, surname } from './teams.js';

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

// ---------- tilted perspective camera ----------
//
// proj maps pitch coordinates to screen coordinates. Depth runs from
// the far touchline (v = 0, compressed toward the horizon and pulled in
// toward the centre) to the near touchline (v = 1, full width and
// vertically expanded). The returned s is the depth scale for sprites:
// far players stand smaller than near ones, like a real broadcast tilt.
export function proj(x, y) {
  const v = (y - PITCH.y) / PITCH.h;
  const xf = 0.865 + 0.135 * v;
  const yf = v * (0.58 + 0.42 * v);
  return {
    x: pitchCenterX() + (x - pitchCenterX()) * xf,
    y: PITCH.y + PITCH.h * yf,
    s: 0.74 + 0.36 * v,
  };
}

// Stroke a pitch-space polyline through the projection.
function projPath(ctx, pts, close) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const p = proj(x, y);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  if (close) ctx.closePath();
}

// Sampled rectangle outline in pitch space (edges bow slightly under
// the projection, so they are drawn as short segments).
function projRect(ctx, x, y, w, h) {
  const pts = [];
  const seg = 7;
  for (let i = 0; i <= seg; i++) pts.push([x + (w * i) / seg, y]);
  for (let i = 1; i <= seg; i++) pts.push([x + w, y + (h * i) / seg]);
  for (let i = 1; i <= seg; i++) pts.push([x + w - (w * i) / seg, y + h]);
  for (let i = 1; i < seg; i++) pts.push([x, y + h - (h * i) / seg]);
  projPath(ctx, pts, true);
}

function projCircle(ctx, cx, cy, r, a0, a1) {
  const pts = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  projPath(ctx, pts, false);
}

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

const SPONSORS_TOP = ['STARSTRIKE', 'STAR COLA', 'ORBIT AIR', 'VOLT ENERGY', 'PULSE SPORTS', 'LUMEN TV'];
const SPONSORS_BOTTOM = ['NORTHWIND BANK', 'STARSTRIKE', 'CLOUD9 HOSTING', 'METRO RAIL', 'ORBIT AIR', 'VOLT ENERGY'];
const BOARD_COLORS = [
  ['#0b2a5b', '#facc15'], ['#f8fafc', '#0b2a5b'], ['#7c2d12', '#ffffff'],
  ['#14532d', '#ffffff'], ['#111827', '#f472b6'], ['#0e7490', '#ffffff'],
];
const CROWD_COLORS = ['#f8fafc', '#facc15', '#93c5fd', '#f472b6', '#fca5a5', '#86efac', '#e2e8f0', '#fbbf24', '#c4b5fd', '#fda4af', '#60a5fa', '#f87171'];
const SKIN_TONES_STAND = ['#f2c79b', '#e0a878', '#c68642', '#8d5524', '#ffdbac'];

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

// The stadium bowl, pre-rendered once: dense rows of seated figures on
// all four sides of the tilted pitch (the side stands follow the
// trapezoid edges), a roof band with banners and flags over the far
// stand, and readable sponsor boards hugging every touchline.
function buildStandsCanvas() {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const g = c.getContext('2d');
  const fx0 = PITCH.x - 14;
  const fx1 = PITCH.x + PITCH.w + 14;
  const fy0 = 64;
  // The lower stand runs behind the broadcast strip, so the crowd fills
  // every gap between the strip panels.
  const fy1 = VIEW_H - 6;
  // Stand structure.
  g.fillStyle = '#10294d';
  g.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  g.fillStyle = '#0b1e3a';
  g.fillRect(fx0 + 4, fy0 + 4, fx1 - fx0 - 8, fy1 - fy0 - 8);
  const rnds = seededDots(24000, 987654);
  let ri = 0;
  const next = () => rnds[ri++ % rnds.length];
  // One seated figure: head over a coloured torso, slightly varied.
  const seated = (x, y, s) => {
    g.fillStyle = CROWD_COLORS[Math.floor(next() * CROWD_COLORS.length)];
    g.fillRect(x - 1.9 * s, y, 3.8 * s, 3.4 * s);
    g.fillStyle = SKIN_TONES_STAND[Math.floor(next() * SKIN_TONES_STAND.length)];
    g.beginPath();
    g.arc(x, y - 1.7 * s, 1.55 * s, 0, Math.PI * 2);
    g.fill();
  };
  const crowdBand = (x0, y0, x1, y1, s) => {
    for (let y = y0; y < y1; y += 7 * s) {
      // Tier shadow line behind each row.
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(x0, y + 3.6 * s, x1 - x0, 1.4 * s);
      for (let x = x0; x < x1; x += 6.4 * s) {
        if (next() < 0.07) continue;
        seated(x + next() * 1.6, y + next() * 1.2, s);
      }
    }
  };
  // Far stand under its roof band.
  g.fillStyle = '#081426';
  g.fillRect(fx0 + 4, fy0 + 3, fx1 - fx0 - 8, 11);
  g.fillStyle = 'rgba(147,197,253,0.5)';
  g.fillRect(fx0 + 4, fy0 + 13, fx1 - fx0 - 8, 1.6);
  crowdBand(fx0 + 10, fy0 + 19, fx1 - 10, PITCH.y - 24, 0.92);
  // Near stand behind the broadcast strip.
  crowdBand(fx0 + 10, PITCH.y + PITCH.h + 24, fx1 - 10, fy1 - 4, 1.05);
  // Side stands fill the triangles beside the trapezoid pitch edges.
  for (let row = 0; row < 52; row++) {
    const v = row / 51;
    const py = PITCH.y + v * PITCH.h;
    const left = proj(PITCH.x, py);
    const right = proj(PITCH.x + PITCH.w, py);
    const s = 0.8 + 0.3 * v;
    for (let x = fx0 + 8; x < left.x - 20; x += 6.4 * s) {
      if (next() < 0.07) continue;
      seated(x + next() * 1.6, left.y + next() * 1.2, s);
    }
    for (let x = right.x + 22; x < fx1 - 6; x += 6.4 * s) {
      if (next() < 0.07) continue;
      seated(x + next() * 1.6, right.y + next() * 1.2, s);
    }
  }
  // Banners draped over the far stand.
  const banner = (x, y, w, text, bg, fg) => {
    g.fillStyle = bg;
    g.fillRect(x, y, w, 13);
    g.fillStyle = fg;
    g.font = `bold 9.5px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x + w / 2, y + 7);
  };
  banner(fx0 + 60, fy0 + 21, 128, 'STARSTRIKE STADIUM', '#facc15', '#0b2a5b');
  banner(fx1 - 212, fy0 + 21, 132, 'EST. 2026 · FIVE-A-SIDE', '#f8fafc', '#7c2d12');
  banner(VIEW_W / 2 - 62, fy0 + 21, 124, 'COME ON YOU STARS', '#dc2626', '#ffffff');
  // Flags on poles along the far stand.
  const flagColors = ['#facc15', '#f8fafc', '#dc2626', '#2563eb', '#16a34a', '#f472b6'];
  for (let i = 0; i < 9; i++) {
    const x = fx0 + 120 + i * ((fx1 - fx0 - 240) / 8);
    const y = fy0 + 34 + (i % 2) * 7;
    g.strokeStyle = 'rgba(226,232,240,0.75)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y + 9);
    g.lineTo(x, y - 6);
    g.stroke();
    g.fillStyle = flagColors[i % flagColors.length];
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x + 11, y - 3.5);
    g.lineTo(x, y - 1);
    g.closePath();
    g.fill();
  }
  // Sponsor boards along the far and near touchlines, following the
  // trapezoid so the text sits square to the pitch edge.
  const boardRow = (pitchY, dy, sponsors, flip, fontPx) => {
    const bw = PITCH.w / sponsors.length;
    sponsors.forEach((name, i) => {
      const [bg, fg] = BOARD_COLORS[(i + (flip ? 3 : 0)) % BOARD_COLORS.length];
      const a = proj(PITCH.x + i * bw, pitchY);
      const b = proj(PITCH.x + (i + 1) * bw, pitchY);
      g.fillStyle = bg;
      g.beginPath();
      g.moveTo(a.x, a.y + dy);
      g.lineTo(b.x, b.y + dy);
      g.lineTo(b.x, b.y + dy + 17);
      g.lineTo(a.x, a.y + dy + 17);
      g.closePath();
      g.fill();
      g.fillStyle = fg;
      g.font = `bold ${fontPx}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, (a.x + b.x) / 2, a.y + dy + 9);
    });
  };
  boardRow(PITCH.y, -19, SPONSORS_TOP, false, 10.5);
  boardRow(PITCH.y + PITCH.h, 3, SPONSORS_BOTTOM, true, 11.5);
  // Boards along the goal lines, angled with the trapezoid sides.
  const sideBoards = (side) => {
    const names = side === 0 ? ['ORBIT AIR', 'PULSE SPORTS'] : ['STAR COLA', 'VOLT ENERGY'];
    names.forEach((name, i) => {
      const y0 = PITCH.y + 40 + i * (PITCH.h / 2 - 10);
      const y1 = y0 + PITCH.h / 2 - 70;
      const a = proj(side === 0 ? PITCH.x : PITCH.x + PITCH.w, y0);
      const b = proj(side === 0 ? PITCH.x : PITCH.x + PITCH.w, y1);
      const out = side === 0 ? -17 : 3;
      const [bg, fg] = BOARD_COLORS[(i + (side ? 2 : 0)) % BOARD_COLORS.length];
      g.fillStyle = bg;
      g.beginPath();
      g.moveTo(a.x + out, a.y);
      g.lineTo(b.x + out, b.y);
      g.lineTo(b.x + out + 14, b.y);
      g.lineTo(a.x + out + 14, a.y);
      g.closePath();
      g.fill();
      g.save();
      g.translate((a.x + b.x) / 2 + out + 7, (a.y + b.y) / 2);
      let ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (ang > Math.PI / 2) ang -= Math.PI;
      g.rotate(ang);
      g.fillStyle = fg;
      g.font = `bold 9.5px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, 0, 0);
      g.restore();
    });
  };
  sideBoards(0);
  sideBoards(1);
  return c;
}

export function drawStadium(ctx, state, time) {
  if (!standsCanvas) standsCanvas = buildStandsCanvas();
  ctx.drawImage(standsCanvas, 0, 0);
  // Floodlight towers at the four corners: a slim pole with a lamp head
  // of four glowing lamps, plus a soft halo over the stand.
  const corners = [
    [PITCH.x - 14, 64], [PITCH.x + PITCH.w + 14, 64],
    [PITCH.x - 14, PITCH.y + PITCH.h + 16], [PITCH.x + PITCH.w + 14, PITCH.y + PITCH.h + 16],
  ];
  for (const [x, y] of corners) {
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 150);
    rg.addColorStop(0, 'rgba(210,230,255,0.28)');
    rg.addColorStop(1, 'rgba(210,230,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - 150, y - 150, 300, 300);
    // Soft cone of light washing from the pylon toward the nearest
    // pitch corner.
    const corner = proj(x < VIEW_W / 2 ? PITCH.x : PITCH.x + PITCH.w, y < PITCH.y + PITCH.h / 2 ? PITCH.y : PITCH.y + PITCH.h);
    const spread = 120;
    const cone = ctx.createLinearGradient(x, y, corner.x, corner.y);
    cone.addColorStop(0, 'rgba(210,230,255,0.13)');
    cone.addColorStop(1, 'rgba(210,230,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(corner.x - spread, corner.y + (y < corner.y ? spread * 0.4 : -spread * 0.4));
    ctx.lineTo(corner.x + spread, corner.y + (y < corner.y ? spread * 0.4 : -spread * 0.4));
    ctx.closePath();
    ctx.fill();
    // Pole.
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y + 26);
    ctx.stroke();
    // Lamp head: dark housing, four lit lamps.
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, x - 11, y - 8, 22, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    for (const dx of [-7, -2.5, 2.5, 7]) {
      ctx.beginPath();
      ctx.arc(x + dx, y - 2, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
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

export function drawPitch(ctx, state) {
  const { x, y, w, h } = PITCH;
  const rainy = state && state.weather && state.weather.kind === 'rain';
  // Surround apron following the trapezoid.
  ctx.fillStyle = rainy ? '#0f3d22' : '#14532d';
  projRect(ctx, x - 16, y - 4, w + 32, h + 8);
  ctx.fill();
  // Mowing stripes as projected bands; wet grass runs darker.
  const stripes = 12;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = rainy
      ? (i % 2 === 0 ? '#257a38' : '#1e6530')
      : (i % 2 === 0 ? '#2f9e44' : '#27853a');
    const sx0 = x + i * sw;
    projPath(ctx, [[sx0, y], [sx0 + sw + 1, y], [sx0 + sw + 1, y + h], [sx0, y + h]], true);
    ctx.fill();
  }
  if (rainy) {
    // Wet sheen: glossy diagonal streaks and shallow puddles catching
    // the floodlights.
    ctx.save();
    projRect(ctx, x, y, w, h);
    ctx.clip();
    ctx.fillStyle = 'rgba(190,220,255,0.05)';
    for (let i = 0; i < 7; i++) {
      const gx = x + i * 170;
      const a = proj(gx, y);
      const b = proj(gx + 90, y + h);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x + 34, b.y);
      ctx.lineTo(a.x + 34, a.y);
      ctx.closePath();
      ctx.fill();
    }
    const puddles = [[0.24, 0.3], [0.58, 0.62], [0.8, 0.26], [0.4, 0.8], [0.68, 0.44]];
    for (const [fx, fy] of puddles) {
      const p = proj(x + w * fx, y + h * fy);
      ctx.fillStyle = 'rgba(170,210,255,0.16)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 34 * p.s, 9 * p.s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(230,245,255,0.20)';
      ctx.beginPath();
      ctx.ellipse(p.x - 6 * p.s, p.y - 2 * p.s, 14 * p.s, 3.4 * p.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    projPath(ctx, [[x, y], [x + w, y], [x + w, y + h * 0.18], [x, y + h * 0.18]], true);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  projRect(ctx, x, y, w, h);
  ctx.stroke();
  // Halfway line and centre circle.
  projPath(ctx, [[pitchCenterX(), y], [pitchCenterX(), y + h]], false);
  ctx.stroke();
  projCircle(ctx, pitchCenterX(), pitchCenterY(), 84, 0, Math.PI * 2);
  ctx.stroke();
  const centre = proj(pitchCenterX(), pitchCenterY());
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 5 * centre.s, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots and arcs.
  const boxW = 160;
  const boxH = 320;
  const sixW = 60;
  const sixH = 180;
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - boxW;
    projRect(ctx, bx, pitchCenterY() - boxH / 2, boxW, boxH);
    ctx.stroke();
    const sx = side === 0 ? x : x + w - sixW;
    projRect(ctx, sx, pitchCenterY() - sixH / 2, sixW, sixH);
    ctx.stroke();
    const spotX = side === 0 ? x + 110 : x + w - 110;
    const spot = proj(spotX, pitchCenterY());
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 4.5 * spot.s, 0, Math.PI * 2);
    ctx.fill();
    projCircle(ctx, spotX, pitchCenterY(), 68, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    projCircle(ctx, cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}

// A 3D net box: front posts and crossbar standing off the goal line, a
// back frame offset outward, depth edges and a woven mesh on the back,
// top and sides. Posts carry a bright highlight so the frame reads at
// broadcast distance.
function drawGoal(ctx, side) {
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const out = side === 0 ? -1 : 1;
  const bTop = proj(lineX, top);
  const bBot = proj(lineX, bottom);
  const sMid = (bTop.s + bBot.s) / 2;
  const gh = 54 * sMid;
  const depth = GOAL_DEPTH * 1.25 * sMid;
  const fT = { x: bTop.x, y: bTop.y - gh };
  const fB = { x: bBot.x, y: bBot.y - gh };
  const bkTop = { x: bTop.x + out * depth, y: bTop.y - 6 * sMid };
  const bkBot = { x: bBot.x + out * depth, y: bBot.y - 6 * sMid };
  const bkT = { x: bkTop.x, y: bkTop.y - gh * 0.9 };
  const bkB = { x: bkBot.x, y: bkBot.y - gh * 0.9 };
  const quad = (a, b, c, d) => {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
  };
  const mesh = (a, b, c, d, nu, nv) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1;
    for (let i = 1; i < nu; i++) {
      const f = i / nu;
      ctx.beginPath();
      ctx.moveTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
      ctx.lineTo(d.x + (c.x - d.x) * f, d.y + (c.y - d.y) * f);
      ctx.stroke();
    }
    for (let i = 1; i < nv; i++) {
      const f = i / nv;
      ctx.beginPath();
      ctx.moveTo(a.x + (d.x - a.x) * f, a.y + (d.y - a.y) * f);
      ctx.lineTo(b.x + (c.x - b.x) * f, b.y + (c.y - b.y) * f);
      ctx.stroke();
    }
  };
  // Back net, then top and side nets.
  ctx.fillStyle = 'rgba(240,248,255,0.13)';
  quad(bkTop, bkBot, bkB, bkT);
  ctx.fill();
  mesh(bkTop, bkBot, bkB, bkT, 7, 5);
  ctx.fillStyle = 'rgba(240,248,255,0.08)';
  quad(fT, fB, bkB, bkT);
  ctx.fill();
  mesh(fT, fB, bkB, bkT, 3, 7);
  quad(bTop, bkTop, bkT, fT);
  ctx.fill();
  mesh(bTop, bkTop, bkT, fT, 3, 5);
  quad(bBot, bkBot, bkB, fB);
  ctx.fill();
  mesh(bBot, bkBot, bkB, fB, 3, 5);
  // Depth edges and back frame.
  ctx.strokeStyle = 'rgba(248,250,252,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bTop.x, bTop.y); ctx.lineTo(bkTop.x, bkTop.y);
  ctx.moveTo(bBot.x, bBot.y); ctx.lineTo(bkBot.x, bkBot.y);
  ctx.moveTo(fT.x, fT.y); ctx.lineTo(bkT.x, bkT.y);
  ctx.moveTo(fB.x, fB.y); ctx.lineTo(bkB.x, bkB.y);
  ctx.moveTo(bkTop.x, bkTop.y); ctx.lineTo(bkT.x, bkT.y);
  ctx.moveTo(bkBot.x, bkBot.y); ctx.lineTo(bkB.x, bkB.y);
  ctx.moveTo(bkT.x, bkT.y); ctx.lineTo(bkB.x, bkB.y);
  ctx.stroke();
  // Front posts and crossbar with a highlight edge.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4.4 * sMid;
  ctx.beginPath();
  ctx.moveTo(bTop.x, bTop.y);
  ctx.lineTo(fT.x, fT.y);
  ctx.moveTo(bBot.x, bBot.y);
  ctx.lineTo(fB.x, fB.y);
  ctx.moveTo(fT.x, fT.y);
  ctx.lineTo(fB.x, fB.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 1.6 * sMid;
  ctx.beginPath();
  ctx.moveTo(bTop.x - out * 1.2, bTop.y);
  ctx.lineTo(fT.x - out * 1.2, fT.y);
  ctx.moveTo(bBot.x - out * 1.2, bBot.y);
  ctx.lineTo(fB.x - out * 1.2, fB.y);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

// A light front mesh drawn over the goal mouths after the ball, so a
// ball in the net reads as inside the goal rather than on top of it.
export function drawGoalNets(ctx) {
  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const bTop = proj(lineX, goalMouthTop());
    const bBot = proj(lineX, goalMouthBottom());
    const gh = 54 * ((bTop.s + bBot.s) / 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const f = i / 6;
      ctx.beginPath();
      ctx.moveTo(bTop.x + (bBot.x - bTop.x) * f, bTop.y + (bBot.y - bTop.y) * f);
      ctx.lineTo(bTop.x + (bBot.x - bTop.x) * f, bTop.y + (bBot.y - bTop.y) * f - gh);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      const f = i / 4;
      ctx.beginPath();
      ctx.moveTo(bTop.x, bTop.y - gh * f);
      ctx.lineTo(bBot.x, bBot.y - gh * f);
      ctx.stroke();
    }
  }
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
  const slipping = p.slipT > 0;
  // Tilted camera: screen position and sprite size follow pitch depth.
  const pp = proj(p.x, p.y);
  const ds = pp.s;
  const x = pp.x;
  const feetY = pp.y + PLAYER_R * 0.9 * ds;

  // Shadow (stretches sideways while diving).
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  if (diving) ctx.ellipse(x, feetY, PLAYER_R * 2.2 * ds, PLAYER_R * 0.5 * ds, 0, 0, Math.PI * 2);
  else ctx.ellipse(x, feetY, PLAYER_R * 1.3 * ds, PLAYER_R * 0.55 * ds, 0, 0, Math.PI * 2);
  ctx.fill();
  // A slipped player kicks up a splash ring where his boots went.
  if (slipping) {
    ctx.strokeStyle = 'rgba(190,220,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, feetY, (PLAYER_R + 12) * ds, (PLAYER_R + 12) * 0.45 * ds, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Controlled marker: ring, pointer and stamina bar, lifted clear of the
  // taller sprite's head.
  const controlled = state.humanTeam === p.team && state.controlled === p.id && state.phase === 'play';
  if (controlled) {
    ctx.strokeStyle = 'rgba(250,204,21,0.95)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x, feetY, (PLAYER_R + 10) * ds, (PLAYER_R + 10) * 0.5 * ds, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(x, feetY - 80 * ds);
    ctx.lineTo(x - 7 * ds, feetY - 90 * ds);
    ctx.lineTo(x + 7 * ds, feetY - 90 * ds);
    ctx.closePath();
    ctx.fill();
    // Stamina bar above the head.
    const bw = 40 * ds;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - bw / 2 - 1, feetY - 78 * ds, bw + 2, 7, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina > 0.45 ? '#4ade80' : p.stamina > 0.2 ? '#facc15' : '#ef4444';
    roundRect(ctx, x - bw / 2, feetY - 77 * ds, bw * Math.max(0, Math.min(1, p.stamina)), 5, 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(x, feetY - celebrateLift * ds);
  // Broadcast-scale sprite: about 1.45x the old figure, scaled by depth
  // so far-side players stand smaller than near-side ones.
  ctx.scale(1.45 * ds, 1.45 * ds);
  if (diving) {
    // Full-stretch dive: body tips toward the ball, arms reach out.
    ctx.rotate(diveDir * 1.15);
    ctx.translate(0, -6);
  } else if (slipping) {
    // Boots gone: the body tips back as he stumbles.
    ctx.rotate(-0.38);
    ctx.translate(0, 2);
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
  ctx.font = `bold 11px ${FONT}`;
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

  // Broadcast name label under the ball carrier and the controlled player,
  // e.g. "COLE 9" — the two players a viewer most needs to identify.
  if (state.owner === p.id || controlled) {
    const label = `${surname(p.name).toUpperCase()} ${p.number}`;
    ctx.font = `bold 12px ${FONT}`;
    const tw = ctx.measureText(label).width;
    const ly = Math.min(feetY + 16, PITCH.y + PITCH.h - 6);
    ctx.fillStyle = 'rgba(4,18,36,0.82)';
    roundRect(ctx, x - tw / 2 - 7, ly - 9, tw + 14, 18, 9);
    ctx.fill();
    ctx.strokeStyle = controlled ? 'rgba(250,204,21,0.9)' : 'rgba(248,250,252,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, ly + 1);
  }
}

export function drawBallTrail(ctx, state) {
  const trail = state.trail || [];
  if (trail.length < 2) return;
  // A thick glowing ribbon behind a fast ball: warm halo pass, then a
  // bright core, tapering toward the tail.
  const raw = [...trail, { x: state.ball.x, y: state.ball.y, z: state.ball.z }];
  const pts = raw.map((q) => {
    const p = proj(q.x, q.y);
    return { x: p.x, y: p.y - q.z * 0.55 * p.s, s: p.s };
  });
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    const f = i / (pts.length - 1);
    const a = pts[i - 1];
    const b = pts[i];
    ctx.strokeStyle = `rgba(250,204,21,${0.10 + f * 0.30})`;
    ctx.lineWidth = (3 + f * 9) * b.s;
    ctx.shadowColor = 'rgba(250,204,21,0.8)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  for (let i = 1; i < pts.length; i++) {
    const f = i / (pts.length - 1);
    const a = pts[i - 1];
    const b = pts[i];
    ctx.strokeStyle = `rgba(255,255,255,${0.25 + f * 0.55})`;
    ctx.lineWidth = (1.5 + f * 4) * b.s;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

// Dashed tactical arrow, broadcast style: with the ball at a player's feet
// it points along the best forward pass lane to the most advanced teammate;
// while a shot is in flight it traces the ball's path toward the goal mouth.
export function drawPassLane(ctx, state) {
  if (state.phase !== 'play') return;
  let from = null;
  let to = null;
  let color = 'rgba(250,204,21,0.9)';
  if (state.owner >= 0) {
    const owner = state.players[state.owner];
    if (!owner) return;
    const dir = owner.team === 0 ? 1 : -1;
    let best = null;
    let bestAdvance = 40;
    for (const mate of state.players) {
      if (mate.team !== owner.team || mate.id === owner.id || mate.role === 'GK') continue;
      const advance = (mate.x - owner.x) * dir;
      if (advance > bestAdvance) {
        bestAdvance = advance;
        best = mate;
      }
    }
    if (!best) return;
    from = proj(owner.x, owner.y);
    to = proj(best.x, best.y);
  } else if (state.shot && !state.shot.resolved) {
    const gx = state.shot.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    const bp = proj(state.ball.x, state.ball.y);
    from = { x: bp.x, y: bp.y - state.ball.z * 0.55 * bp.s };
    const cp = proj(gx, state.shot.crossY);
    to = { x: cp.x, y: cp.y - state.shot.crossZ * 0.55 * cp.s };
    color = 'rgba(248,250,252,0.85)';
  } else {
    return;
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 30) return;
  const ux = dx / len;
  const uy = dy / len;
  // Stop the dashes short of the target so the arrowhead reads cleanly.
  const endX = to.x - ux * 18;
  const endY = to.y - uy * 18;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.setLineDash([11, 8]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x + ux * 14, from.y + uy * 14);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(to.x - ux * 4, to.y - uy * 4);
  ctx.lineTo(endX - uy * 7, endY + ux * 7);
  ctx.lineTo(endX + uy * 7, endY - ux * 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------- tactical overlays ----------

function drawTag(ctx, x, y, text, bg) {
  ctx.font = `bold 12px ${FONT}`;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = bg;
  roundRect(ctx, x - tw / 2 - 8, y - 10, tw + 16, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#0b1e3a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

function drawArrow(ctx, a, b, color, width, dashed) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 24) return;
  const ux = dx / len;
  const uy = dy / len;
  const endX = b.x - ux * 16;
  const endY = b.y - uy * 16;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x + ux * 12, a.y + uy * 12);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(b.x - ux * 2, b.y - uy * 2);
  ctx.lineTo(endX - uy * 8, endY + ux * 8);
  ctx.lineTo(endX + uy * 8, endY - ux * 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The named tactical moments, drawn from real engine detections: bold
// through-ball arrows, dashed third-man runs, converging press-trap
// rings and the curved arc of a finesse shot.
export function drawTactics(ctx, state) {
  if (state.phase !== 'play') return;
  if (state.tactical) {
    const t = state.tactical;
    const a = proj(t.from.x, t.from.y);
    const b = proj(t.to.x, t.to.y);
    const fade = Math.min(1, (t.ttl - t.t) / 0.3 + 0.4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));
    if (t.kind === 'through') {
      drawArrow(ctx, a, b, 'rgba(250,204,21,0.95)', 5.5, false);
      drawTag(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 18, 'THROUGH', '#facc15');
    } else if (t.kind === 'thirdman') {
      drawArrow(ctx, a, b, 'rgba(74,222,128,0.95)', 4.5, true);
      drawTag(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 18, '3RD-MAN RUN', '#4ade80');
    }
    ctx.restore();
  }
  if (state.pressTrap) {
    const pt = state.pressTrap;
    const c = proj(pt.x, pt.y);
    const squeeze = Math.min(1, pt.t * 3 + 0.35);
    const r = (46 - 16 * squeeze) * c.s;
    ctx.strokeStyle = 'rgba(239,68,68,0.9)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a0 = (i * Math.PI * 2) / 3 + pt.t * 2;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, r, r * 0.55, 0, a0, a0 + 1.5);
      ctx.stroke();
    }
    drawTag(ctx, c.x, c.y - 52 * c.s, 'PRESS TRAP', '#fca5a5');
  }
  if (state.shot && !state.shot.resolved && Math.abs(state.shot.curve || 0) > 0.12) {
    const gx = state.shot.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    const bp = proj(state.ball.x, state.ball.y);
    const from = { x: bp.x, y: bp.y - state.ball.z * 0.55 * bp.s };
    const cp = proj(gx, state.shot.crossY);
    const to = { x: cp.x, y: cp.y - state.shot.crossZ * 0.55 * cp.s };
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = state.shot.curve * 110;
    const cxp = mx + (-dy / len) * bend;
    const cyp = my + (dx / len) * bend;
    ctx.strokeStyle = 'rgba(248,250,252,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(cxp, cyp, to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    drawTag(ctx, mx + (-dy / len) * bend * 0.5, my + (dx / len) * bend * 0.5 - 14, 'CURL', '#e2e8f0');
  }
}

// ---------- rain ----------

const RAIN_DROPS = (() => {
  const drops = [];
  let s = 424242;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = 0; i < 170; i++) {
    drops.push({ x: rnd(), y: rnd(), sp: 0.75 + rnd() * 0.6, len: 0.7 + rnd() * 0.7, near: i >= 120 });
  }
  return drops;
})();

// Two layers of slanted rain streaks over the pitch plus the splash
// rings the engine spawns on the wet surface.
export function drawRain(ctx, state, time) {
  if (!state || !state.weather || state.weather.kind !== 'rain') return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const d of RAIN_DROPS) {
    const x = ((d.x * (VIEW_W + 60) + time * 55 * d.sp) % (VIEW_W + 60)) - 30;
    const y = ((d.y * (VIEW_H + 40) + time * 640 * d.sp) % (VIEW_H + 40)) - 20;
    ctx.strokeStyle = d.near ? 'rgba(205,232,255,0.58)' : 'rgba(175,210,255,0.36)';
    ctx.lineWidth = d.near ? 1.7 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4.5 * d.len, y + 14 * d.len);
    ctx.stroke();
  }
  for (const sp of state.splashes || []) {
    const p = proj(sp.x, sp.y);
    const f = sp.t / sp.ttl;
    ctx.strokeStyle = `rgba(190,220,255,${0.55 * (1 - f)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, (3 + f * 11) * p.s, (3 + f * 11) * 0.42 * p.s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// The big broadcast headline banner under the scorebug.
export function drawHeadline(ctx, state) {
  const h = state.headline;
  if (!h) return;
  const fade = h.t > h.ttl - 0.35 ? Math.max(0, (h.ttl - h.t) / 0.35) : 1;
  const slide = Math.min(1, h.t / 0.18);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = `bold 29px ${FONT}`;
  const tw = ctx.measureText(h.text).width;
  const w = Math.max(340, tw + 90);
  const x = VIEW_W / 2 - w / 2;
  const y = 66 - (1 - slide) * 10;
  const club = h.team >= 0 ? state.clubs[h.team] : null;
  ctx.fillStyle = club ? club.primary : 'rgba(4,18,36,0.92)';
  roundRect(ctx, x, y, w, 50, 10);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  if (club) drawBadge(ctx, club, x + 30, y + 25, 34);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(h.text, VIEW_W / 2 + (club ? 14 : 0), y + 19);
  if (h.sub) {
    ctx.font = `bold 12.5px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(h.sub.toUpperCase(), VIEW_W / 2 + (club ? 14 : 0), y + 39);
  }
  ctx.restore();
}

export function drawBall(ctx, ball, time) {
  const lift = ball.z;
  const pp = proj(ball.x, ball.y);
  const ds = pp.s;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(pp.x, pp.y + BALL_R * 0.8 * ds, BALL_R * ds * (1 - Math.min(0.4, lift / 160)), BALL_R * 0.42 * ds, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = BALL_R * ds * (1 + Math.min(0.35, lift / 120));
  const by = pp.y - lift * 0.55 * ds;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pp.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  const spin = time * 2 + ball.x * 0.02;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(pp.x + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(pp.x, by, r * 0.3, 0, Math.PI * 2);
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

// Centre block of the broadcast strip: possession split, one row of live
// statistic chips (shots, on target, xG, pass accuracy, tackles, saves),
// the momentum meter and the previous commentary line as a mini feed.
function drawStatsStrip(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const [a, b] = state.clubs;
  const poss = possessionPct(state);
  const s0 = state.stats[0];
  const s1 = state.stats[1];
  const passAcc = (s) => (s.passes > 0 ? Math.round((s.passesCompleted / s.passes) * 100) : 0);
  ctx.textBaseline = 'middle';
  // Possession split bar across the top of the block.
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(`${a.abbr} ${poss[0]}%`, x + 12, y + 10);
  ctx.textAlign = 'right';
  ctx.fillText(`${poss[1]}% ${b.abbr}`, x + w - 12, y + 10);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillText('POSSESSION', x + w / 2, y + 10);
  const barX = x + 12;
  const barW = w - 24;
  ctx.fillStyle = a.primary;
  roundRect(ctx, barX, y + 16, Math.max(6, (barW * poss[0]) / 100), 6, 3);
  ctx.fill();
  ctx.fillStyle = b.primary;
  roundRect(ctx, barX + (barW * poss[0]) / 100, y + 16, Math.max(6, (barW * poss[1]) / 100), 6, 3);
  ctx.fill();
  // Statistic chips: label over a home-away value pair.
  const chips = [
    ['SHOTS', `${s0.shots}–${s1.shots}`],
    ['ON TARGET', `${s0.onTarget}–${s1.onTarget}`],
    ['xG', `${s0.xg.toFixed(2)}–${s1.xg.toFixed(2)}`],
    ['PASS ACC', `${passAcc(s0)}%–${passAcc(s1)}%`],
    ['TACKLES', `${s0.tackles}–${s1.tackles}`],
    ['SAVES', `${s0.saves}–${s1.saves}`],
  ];
  const chipW = barW / chips.length;
  chips.forEach(([label, value], i) => {
    const cx = barX + chipW * i + chipW / 2;
    ctx.font = `bold 9px ${FONT}`;
    ctx.fillStyle = 'rgba(250,204,21,0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, y + 31);
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(value, cx, y + 44);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(147,197,253,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(barX + chipW * i, y + 26);
      ctx.lineTo(barX + chipW * i, y + 50);
      ctx.stroke();
    }
  });
  // Momentum meter with club tags, then the previous feed line.
  const m = Math.max(-1, Math.min(1, state.momentum));
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.font = `bold 9px ${FONT}`;
  ctx.fillText('MOMENTUM', x + w / 2, y + 54);
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(a.abbr, barX, y + 63);
  ctx.textAlign = 'right';
  ctx.fillText(b.abbr, barX + barW, y + 63);
  const mBarX = barX + 44;
  const mBarW = barW - 88;
  const mMid = mBarX + mBarW / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, mBarX, y + 60, mBarW, 6, 3);
  ctx.fill();
  ctx.fillStyle = m >= 0 ? a.primary : b.primary;
  if (m >= 0) roundRect(ctx, mMid - (mBarW / 2) * m, y + 60, (mBarW / 2) * m, 6, 3);
  else roundRect(ctx, mMid, y + 60, -(mBarW / 2) * m, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(mMid - 1, y + 58, 2, 10);
  const prev = state.commentary[state.commentary.length - 2];
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.7)';
  ctx.textAlign = 'left';
  const feedText = prev ? `${prev.minute}'  ${prev.text}` : 'Live statistics update with every event.';
  ctx.fillText(ellipsize(ctx, feedText, barW), barX, y + h - 7);
}

// Left block of the broadcast strip: the controlled player's card —
// shirt-number disc, name, position, live status and stamina meter.
function drawPlayerStrip(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const p = state.players[state.controlled];
  ctx.textBaseline = 'middle';
  if (!p) return;
  const club = state.clubs[p.team];
  // Shirt-number disc.
  ctx.fillStyle = p.role === 'GK' ? club.keeper : club.primary;
  ctx.beginPath();
  ctx.arc(x + 28, y + 24, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = club.secondary;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = p.role === 'GK' ? '#111827' : club.secondary;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(p.number), x + 28, y + 25);
  // Name, position, club and ratings.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(ellipsize(ctx, p.name, w - 62), x + 52, y + 16);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.fillText(`${p.pos} · ${club.abbr} · RTG ${p.rating || 70} · PAC ${club.pace} SHO ${club.shooting}`, x + 52, y + 33);
  // Status line.
  const status = state.owner === p.id ? 'On the ball' : p.sprinting ? 'Sprinting' : p.celebrate > 0 ? 'Celebrating' : 'Ready';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(status, x + 12, y + 50);
  // Stamina / sprint meter.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`STAMINA ${Math.round(p.stamina * 100)}%`, x + w - 12, y + 50);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 12, y + 57, w - 24, 8, 4);
  ctx.fill();
  ctx.fillStyle = p.stamina > 0.45 ? '#4ade80' : p.stamina > 0.2 ? '#facc15' : '#ef4444';
  roundRect(ctx, x + 12, y + 57, (w - 24) * Math.max(0, Math.min(1, p.stamina)), 8, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(226,232,240,0.65)';
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Tired legs sprint slower', x + 12, y + h - 8);
}

// Right block of the broadcast strip: a radar minimap of all ten players
// and the ball, the shot lab readout for the latest strike, and a one-line
// controls hint along the bottom.
function drawRadarShotStrip(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h);
  ctx.textBaseline = 'middle';
  // Radar minimap.
  const rx = x + 12;
  const ry = y + 20;
  const rw = 168;
  const rh = 42;
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('RADAR', rx, y + 11);
  ctx.fillStyle = '#1d6b34';
  roundRect(ctx, rx, ry, rw, rh, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(rx, ry, rw, rh);
  ctx.beginPath();
  ctx.moveTo(rx + rw / 2, ry);
  ctx.lineTo(rx + rw / 2, ry + rh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx + rw / 2, ry + rh / 2, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(rx, ry + rh * 0.28, 12, rh * 0.44);
  ctx.strokeRect(rx + rw - 12, ry + rh * 0.28, 12, rh * 0.44);
  const toRadar = (px, py) => ({
    x: rx + ((px - PITCH.x) / PITCH.w) * rw,
    y: ry + ((py - PITCH.y) / PITCH.h) * rh,
  });
  for (const p of state.players) {
    const pt = toRadar(p.x, p.y);
    ctx.fillStyle = state.clubs[p.team].primary;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    if (state.controlled === p.id && state.humanTeam === p.team) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const bp = toRadar(state.ball.x, state.ball.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bp.x, bp.y, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  ctx.font = `9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.clubs[0].abbr} → right · ball white`, rx + rw / 2, ry + rh + 9);
  // Shot lab.
  const sx = rx + rw + 16;
  const sw = x + w - 12 - sx;
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SHOT LAB', sx, y + 11);
  const shot = state.lastShot;
  if (!shot) {
    ctx.fillStyle = 'rgba(226,232,240,0.75)';
    ctx.font = `12px ${FONT}`;
    ctx.fillText('No shots yet —', sx, y + 32);
    ctx.fillText('the first strike lands here', sx, y + 50);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(ellipsize(ctx, `${surname(shot.name)} · ${state.clubs[shot.team].abbr}`, sw), sx, y + 29);
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = '#facc15';
    ctx.fillText(`${shot.speedMs.toFixed(1)} m/s`, sx, y + 49);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`xG ${shot.xg.toFixed(2)}`, sx + sw, y + 49);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, sx, y + 58, sw, 6, 3);
    ctx.fill();
    ctx.fillStyle = shot.xg >= 0.3 ? '#4ade80' : shot.xg >= 0.15 ? '#facc15' : '#fb923c';
    roundRect(ctx, sx, y + 58, sw * Math.min(1, shot.xg), 6, 3);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226,232,240,0.9)';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(shot.outcome.toUpperCase(), sx, y + h - 9);
  }
}

// Control chips along the near touchline: the controlled team's live
// passing, shooting, through-ball, tackling and stamina numbers.
function drawControlChips(ctx, state) {
  const team = state.humanTeam >= 0 ? state.humanTeam : 0;
  const s = state.stats[team];
  const p = state.players[state.controlled];
  const stamina = p ? Math.round(p.stamina * 100) : 100;
  const chips = [
    ['PASS', `${s.passesCompleted}/${s.passes}`],
    ['SHOOT', `${s.onTarget}/${s.shots} on target`],
    ['THROUGH', `${s.through || 0}`],
    ['TACKLE won', `${s.tackles}`],
    ['STAMINA', `${stamina}%`],
  ];
  ctx.font = `bold 12px ${FONT}`;
  const widths = chips.map(([label, value]) => ctx.measureText(`${label} ${value}`).width + 24);
  const totalW = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 8;
  let x = VIEW_W / 2 - totalW / 2;
  const y = PITCH.y + PITCH.h - 34;
  chips.forEach(([label, value], i) => {
    const w = widths[i];
    ctx.fillStyle = 'rgba(4,18,36,0.82)';
    roundRect(ctx, x, y, w, 24, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#facc15';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(label, x + 11, y + 13);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(value, x + 13 + ctx.measureText(label).width + 4, y + 13);
    x += w + 8;
  });
}

export function drawMatchHud(ctx, state) {
  // Full-screen broadcast layout: no side panels. One strip under the
  // pitch — player card left, live statistics centre, radar and shot lab
  // right — with the commentary ticker as the bottom row.
  const stripY = PITCH.y + PITCH.h + 22;
  const stripH = 80;
  drawPlayerStrip(ctx, state, 10, stripY, 252, stripH);
  drawStatsStrip(ctx, state, 270, stripY, 520, stripH);
  drawRadarShotStrip(ctx, state, 798, stripY, VIEW_W - 798 - 10, stripH);
  drawControlChips(ctx, state);
  // Controls hint in the top-left corner, clear of the scorebug.
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4,18,36,0.55)';
  roundRect(ctx, 8, 8, 232, 40, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(241,245,249,0.92)';
  ctx.fillText('WASD move · Shift sprint', 16, 20);
  ctx.fillText('Space shoot · X pass · C switch/tackle', 16, 36);
  // Weather chip under the controls hint: the wet numbers are the real
  // physics modifiers the engine is applying.
  const wthr = state.weather || { kind: 'clear', wet: 0, grip: 100, slide: 0 };
  ctx.fillStyle = wthr.kind === 'rain' ? 'rgba(14,74,140,0.88)' : 'rgba(4,18,36,0.55)';
  roundRect(ctx, 8, 52, 252, 22, 8);
  ctx.fill();
  ctx.strokeStyle = wthr.kind === 'rain' ? 'rgba(147,197,253,0.8)' : 'rgba(147,197,253,0.35)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(
    wthr.kind === 'rain'
      ? `RAIN · WET ${wthr.wet}% · grip ${wthr.grip}% · slides +${wthr.slide}%`
      : 'CLEAR · dry pitch · grip 100%',
    16, 63,
  );
  // Commentary ticker along the very bottom.
  const ty = stripY + stripH + 4;
  panel(ctx, 10, ty, VIEW_W - 20, 22);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(28, ty + 11, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', 40, ty + 11);
  const latest = state.commentary[state.commentary.length - 1];
  ctx.font = `13px ${FONT}`;
  const text = latest ? `${latest.minute}'  ${latest.text}` : 'Welcome to Starstrike Stadium.';
  ctx.fillText(ellipsize(ctx, text, VIEW_W - 190), 88, ty + 11);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(`${state.clubs[0].abbr} ${state.score[0]}-${state.score[1]} ${state.clubs[1].abbr}`, VIEW_W - 24, ty + 11);
}

export function drawPopup(ctx, state) {
  const pop = state.popup;
  if (!pop) return;
  const fade = pop.t > pop.ttl - 0.3 ? Math.max(0, (pop.ttl - pop.t) / 0.3) : 1;
  const scale = pop.kind === 'shot' ? 1 : 1 + Math.max(0, 0.25 - pop.t * 0.5);
  const pp = proj(pop.x, pop.y);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(pp.x, pp.y - pop.t * 8);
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
  const pp = proj(p.x, p.y);
  const w = 54 * pp.s;
  const x = pp.x - w / 2;
  const y = pp.y - PLAYER_R * pp.s - 70 * pp.s;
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
  // Replay tag in the banner corner, broadcast style.
  ctx.fillStyle = '#ef4444';
  roundRect(ctx, 196, -66, 92, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(210, -54, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('REPLAY', 220, -53);
  ctx.textAlign = 'center';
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

// A golden cup trophy: bowl, handles, stem and plinth, with a star.
function drawTrophy(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Glow behind the cup.
  const rg = ctx.createRadialGradient(0, -6, 4, 0, -6, 62);
  rg.addColorStop(0, 'rgba(250,204,21,0.35)');
  rg.addColorStop(1, 'rgba(250,204,21,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(-62, -68, 124, 124);
  const gold = ctx.createLinearGradient(-26, 0, 26, 0);
  gold.addColorStop(0, '#b45309');
  gold.addColorStop(0.35, '#facc15');
  gold.addColorStop(0.55, '#fef08a');
  gold.addColorStop(1, '#d97706');
  // Handles.
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-27, -18, 10, Math.PI * 0.6, Math.PI * 1.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(27, -18, 10, -Math.PI * 0.7, Math.PI * 0.4);
  ctx.stroke();
  // Bowl.
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-24, -34);
  ctx.lineTo(24, -34);
  ctx.quadraticCurveTo(23, -6, 8, 2);
  ctx.lineTo(-8, 2);
  ctx.quadraticCurveTo(-23, -6, -24, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Rim.
  ctx.fillStyle = '#fef08a';
  roundRect(ctx, -27, -39, 54, 7, 3);
  ctx.fill();
  // Star on the bowl.
  ctx.fillStyle = '#92400e';
  drawStar(ctx, 0, -18, 8, 3.6);
  // Stem and plinth.
  ctx.fillStyle = gold;
  ctx.fillRect(-4, 2, 8, 12);
  roundRect(ctx, -16, 14, 32, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#78350f';
  roundRect(ctx, -20, 21, 40, 8, 3);
  ctx.fill();
  ctx.restore();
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

  // The prize itself: a big golden trophy with confetti, centred above
  // the ladder so the screen reads as a cup final, not a menu.
  drawTrophy(ctx, VIEW_W / 2, 160, 1.2);
  const confettiColors = ['#facc15', '#f8fafc', '#93c5fd', '#f472b6', '#4ade80'];
  for (let i = 0; i < 42; i++) {
    const cx = VIEW_W / 2 - 210 + ((i * 97) % 420);
    const cy = 118 + ((i * 53) % 66);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * 0.7) % Math.PI);
    ctx.fillStyle = confettiColors[i % confettiColors.length];
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }

  const cardW = 268;
  const cardH = 286;
  const gap = 22;
  const totalW = cardW * 4 + gap * 3;
  const startX = (VIEW_W - totalW) / 2;
  const y = 202;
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

// The league table screen: full standings with the player's row lit,
// the next matchday's fixtures, the latest results, and — once the
// season ends — the champion banner with the trophy.
export function drawLeagueTable(ctx, league, clubs) {
  const rows = leagueTable(league);
  const player = clubs[league.playerIdx];
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARSTRIKE LEAGUE', VIEW_W / 2, 58);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  const playerPos = rows.findIndex((r) => r.idx === league.playerIdx) + 1;
  ctx.fillText(
    league.finished
      ? `Season complete · ${player.name} finished ${playerPos}${playerPos === 1 ? 'st' : playerPos === 2 ? 'nd' : playerPos === 3 ? 'rd' : 'th'}`
      : `Matchday ${league.matchday + 1} of 7 · ${player.name} sit ${playerPos}${playerPos === 1 ? 'st' : playerPos === 2 ? 'nd' : playerPos === 3 ? 'rd' : 'th'} · three points for a win`,
    VIEW_W / 2, 88,
  );
  drawBadge(ctx, player, VIEW_W / 2 - 320, 58, 44);

  if (league.finished) {
    const champ = clubs[league.championIdx];
    drawTrophy(ctx, VIEW_W / 2, 132, 0.95);
    ctx.fillStyle = '#facc15';
    ctx.font = `bold 25px ${FONT}`;
    ctx.fillText(`★ CHAMPIONS: ${champ.name.toUpperCase()} ★`, VIEW_W / 2, 186);
  }

  // Standings table (left).
  const tx = 56;
  const ty = league.finished ? 212 : 118;
  const tw = 640;
  const rowH = 34;
  panel(ctx, tx, ty, tw, 44 + rowH * 8 + 10);
  panelTitle(ctx, 'LEAGUE TABLE', tx, ty + 16, tw);
  const cols = [
    ['#', 30], ['CLUB', 218], ['P', 286], ['W', 322], ['D', 358], ['L', 394],
    ['GF', 438], ['GA', 482], ['GD', 530], ['PTS', 592],
  ];
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillStyle = 'rgba(250,204,21,0.9)';
  ctx.textAlign = 'center';
  for (const [label, cx] of cols) ctx.fillText(label, tx + cx, ty + 36);
  rows.forEach((row, i) => {
    const ry = ty + 44 + i * rowH + rowH / 2;
    const isPlayer = row.idx === league.playerIdx;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(250,204,21,0.20)';
      roundRect(ctx, tx + 8, ry - rowH / 2 + 2, tw - 16, rowH - 4, 8);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      roundRect(ctx, tx + 8, ry - rowH / 2 + 2, tw - 16, rowH - 4, 8);
      ctx.fill();
    }
    drawBadge(ctx, row.club, tx + 66, ry, 24);
    ctx.textBaseline = 'middle';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = i === 0 ? '#facc15' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), tx + 30, ry);
    ctx.textAlign = 'left';
    ctx.font = `bold 14.5px ${FONT}`;
    ctx.fillText(ellipsize(ctx, row.club.name, 150), tx + 86, ry);
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    const vals = [row.p, row.w, row.d, row.l, row.gf, row.ga, row.gd > 0 ? `+${row.gd}` : String(row.gd)];
    vals.forEach((v, vi) => ctx.fillText(String(v), tx + cols[vi + 2][1], ry));
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillStyle = '#facc15';
    ctx.fillText(String(row.pts), tx + 592, ry);
    if (isPlayer) {
      ctx.font = `bold 10px ${FONT}`;
      ctx.fillStyle = '#facc15';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', tx + 252, ry);
    }
  });

  // Fixtures and results (right).
  const fx = 724;
  const fw = VIEW_W - fx - 56;
  const fy = ty;
  panel(ctx, fx, fy, fw, 44 + rowH * 8 + 10);
  if (!league.finished) {
    panelTitle(ctx, `MATCHDAY ${league.matchday + 1} FIXTURES`, fx, fy + 16, fw);
    league.fixtures[league.matchday].forEach((f, i) => {
      const ry = fy + 52 + i * 36;
      const mine = f.home === league.playerIdx || f.away === league.playerIdx;
      if (mine) {
        ctx.fillStyle = 'rgba(37,99,235,0.35)';
        roundRect(ctx, fx + 10, ry - 15, fw - 20, 30, 8);
        ctx.fill();
      }
      drawBadge(ctx, clubs[f.home], fx + 34, ry, 22);
      drawBadge(ctx, clubs[f.away], fx + fw - 34, ry, 22);
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(`${clubs[f.home].abbr}  v  ${clubs[f.away].abbr}`, fx + fw / 2, mine ? ry - 5 : ry);
      if (mine) {
        ctx.font = `bold 9.5px ${FONT}`;
        ctx.fillStyle = '#facc15';
        ctx.fillText('YOUR MATCH', fx + fw / 2, ry + 9);
      }
    });
  } else {
    panelTitle(ctx, 'FINAL MATCHDAY RESULTS', fx, fy + 16, fw);
    league.fixtures[6].forEach((f, i) => {
      const ry = fy + 52 + i * 36;
      const res = league.results[6][i] || [0, 0];
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(`${clubs[f.home].abbr}  ${res[0]} — ${res[1]}  ${clubs[f.away].abbr}`, fx + fw / 2, ry);
    });
  }
  if (league.matchday > 0) {
    const lastMd = Math.min(league.matchday, 7) - 1;
    const ly = fy + 44 + 4 * 36 + 18;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = 'rgba(250,204,21,0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(`MATCHDAY ${lastMd + 1} RESULTS`, fx + fw / 2, ly);
    league.fixtures[lastMd].forEach((f, i) => {
      const ry = ly + 20 + i * 24;
      const res = league.results[lastMd][i] || [0, 0];
      ctx.font = `13px ${FONT}`;
      ctx.fillStyle = 'rgba(226,232,240,0.9)';
      ctx.fillText(`${clubs[f.home].abbr}  ${res[0]} — ${res[1]}  ${clubs[f.away].abbr}`, fx + fw / 2, ry);
    });
  }
  const next = leagueFixtureFor(league, league.playerIdx, league.matchday);
  if (!league.finished && next) {
    const oppIdx = next.home === league.playerIdx ? next.away : next.home;
    const star = playerInfo(oppIdx, 4);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Next: ${clubs[oppIdx].name} · watch ${star.name} #${star.number} (RTG ${star.rating})`,
      VIEW_W / 2, ty + 44 + rowH * 8 + 34,
    );
  }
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
  const h = 560;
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
    ['League Season', 'Eight clubs, seven matchdays, one champion. Your results move the table'],
    ['Tournament Cup', 'Four rungs: Quarter-final, Semi-final, Final, Championship match'],
    ['Penalty Shootout', 'Best of five, then sudden death. You shoot and keep goal'],
    ['Free-Kick Challenge', '10 kicks over a 3-man wall. Corner rings pay bonus points'],
    ['Weather', 'Rain makes the ball skid, boots grip less and sprinters slip — watch the WET chip'],
    ['Tactics', 'Through balls, 3rd-man runs, press traps and curl shots are called live'],
    ['', ''],
    ['Broadcast HUD', 'Live possession, shots, xG, momentum, radar and commentary'],
    ['Tips', 'Well-placed, powerful or lofted shots beat the keeper. Low-power placed shots curl.'],
    ['', 'Watch the shot readout — speed and xG tell you how good the chance was.'],
  ];
  ctx.font = `15px ${FONT}`;
  lines.forEach(([k, v], i) => {
    const ly = y + 86 + i * 25;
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
  // Crowd band: dense seated rows behind the goal.
  ctx.fillStyle = 'rgba(15,40,75,0.92)';
  ctx.fillRect(gx - 190, gy - 92, gw + 380, 70);
  const rnds = seededDots(3000, 1357911);
  let ri = 0;
  const next = () => rnds[ri++ % rnds.length];
  for (let y = gy - 84; y < gy - 28; y += 9) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(gx - 186, y + 4.6, gw + 372, 1.6);
    for (let x = gx - 182; x < gx + gw + 182; x += 8.4) {
      if (next() < 0.08) continue;
      const px = x + next() * 2;
      const py = y + next() * 1.4;
      ctx.fillStyle = CROWD_COLORS[Math.floor(next() * CROWD_COLORS.length)];
      ctx.fillRect(px - 2.2, py, 4.4, 4);
      ctx.fillStyle = SKIN_TONES_STAND[Math.floor(next() * SKIN_TONES_STAND.length)];
      ctx.beginPath();
      ctx.arc(px, py - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Sponsor boards under the stand.
  ctx.fillStyle = '#0b2a5b';
  ctx.fillRect(gx - 190, gy - 22, gw + 380, 20);
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAR COLA  ·  ORBIT AIR  ·  VOLT ENERGY  ·  PULSE SPORTS', gx + gw / 2, gy - 12);
  // Net over a softly lit backdrop so the goal mouth has depth.
  const netGlow = ctx.createRadialGradient(gx + gw / 2, gy + gh * 0.42, 30, gx + gw / 2, gy + gh * 0.42, gw * 0.62);
  netGlow.addColorStop(0, 'rgba(190,220,255,0.20)');
  netGlow.addColorStop(1, 'rgba(226,240,255,0.05)');
  ctx.fillStyle = netGlow;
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
