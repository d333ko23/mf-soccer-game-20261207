// All canvas drawing for STARSTRIKE FC: the striped pitch, goals with nets,
// players, the scoreboard, badges, menus and overlays. Presentation only —
// game state lives in world.js and challenges.js.

import {
  BALL_R, GOAL_DEPTH, PITCH, PLAYER_R, VIEW_H, VIEW_W,
  goalMouthBottom, goalMouthTop, pitchCenterX, pitchCenterY,
} from './config.js';
import { CUP_RUNGS } from './config.js';
import { clockLabel } from './world.js';
import { RINGS } from './challenges.js';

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

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Surround apron.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(x - 46, y - 30, w + 92, h + 60);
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
  ctx.arc(pitchCenterX(), pitchCenterY(), 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pitchCenterX(), pitchCenterY(), 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots and arcs.
  const boxW = 150;
  const boxH = 300;
  const sixW = 58;
  const sixH = 170;
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - boxW;
    ctx.strokeRect(bx, pitchCenterY() - boxH / 2, boxW, boxH);
    const sx = side === 0 ? x : x + w - sixW;
    ctx.strokeRect(sx, pitchCenterY() - sixH / 2, sixW, sixH);
    const spotX = side === 0 ? x + 104 : x + w - 104;
    ctx.beginPath();
    ctx.arc(spotX, pitchCenterY(), 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, pitchCenterY(), 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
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

const SKIN_TONES = ['#f2c79b', '#e0a878', '#c68642', '#8d5524', '#ffdbac'];

export function drawPlayer(ctx, state, p, time) {
  const club = state.clubs[p.team];
  const bob = Math.hypot(p.vx, p.vy) > 20 ? Math.sin(time * 14 + p.id * 1.7) * 1.6 : 0;
  const celebrateLift = p.celebrate > 0 ? Math.abs(Math.sin(time * 9 + p.id)) * 7 : 0;
  const x = p.x;
  const y = p.y - celebrateLift;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, p.y + PLAYER_R * 0.85, PLAYER_R * 0.95, PLAYER_R * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled marker.
  if (state.humanTeam === p.team && state.controlled === p.id && state.phase === 'play') {
    ctx.strokeStyle = 'rgba(250,204,21,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, p.y + PLAYER_R * 0.8, PLAYER_R + 5, (PLAYER_R + 5) * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(x, y - PLAYER_R - 16 + bob);
    ctx.lineTo(x - 6, y - PLAYER_R - 25 + bob);
    ctx.lineTo(x + 6, y - PLAYER_R - 25 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit shirt with a sash stripe, shorts band below.
  ctx.fillStyle = club.primary;
  ctx.beginPath();
  ctx.arc(x, y + bob * 0.4, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y + bob * 0.4, PLAYER_R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = club.secondary;
  ctx.save();
  ctx.translate(x, y + bob * 0.4);
  ctx.rotate(p.face);
  ctx.fillRect(-PLAYER_R, -3, PLAYER_R * 2, 6);
  ctx.fillStyle = club.shorts;
  ctx.fillRect(-PLAYER_R, PLAYER_R * 0.45, PLAYER_R * 2, PLAYER_R * 0.6);
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y + bob * 0.4, PLAYER_R, 0, Math.PI * 2);
  ctx.stroke();
  // Head.
  ctx.fillStyle = SKIN_TONES[p.id % SKIN_TONES.length];
  ctx.beginPath();
  ctx.arc(x, y - 3 + bob * 0.4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,20,10,0.85)';
  ctx.beginPath();
  ctx.arc(x, y - 5.5 + bob * 0.4, 6, Math.PI, Math.PI * 2);
  ctx.fill();
  // Keeper gloves hint.
  if (p.role === 'GK') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(x + Math.cos(p.face) * 13, y + Math.sin(p.face) * 13, 4, 0, Math.PI * 2);
    ctx.fill();
  }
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

export function drawScoreboard(ctx, state) {
  const [a, b] = state.clubs;
  const w = 470;
  const x = (VIEW_W - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(4,18,36,0.88)';
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawBadge(ctx, a, x + 36, y + 26, 34);
  drawBadge(ctx, b, x + w - 36, y + 26, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 21px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${a.abbr}  ${state.score[0]} — ${state.score[1]}  ${b.abbr}`, VIEW_W / 2, y + 19);
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(clockLabel(state), VIEW_W / 2, y + 40);
}

export function drawCharge(ctx, state) {
  if (state.charge <= 0) return;
  const p = state.players[state.controlled];
  if (!p) return;
  const w = 54;
  const x = p.x - w / 2;
  const y = p.y - PLAYER_R - 34;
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
  const scorerClub = state.goals.length ? state.clubs[state.goals[state.goals.length - 1].team] : null;
  const pulse = 1 + Math.sin(time * 10) * 0.04;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(4,18,36,0.78)';
  roundRect(ctx, -280, -62, 560, 124, 16);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -16);
  if (scorerClub) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`${scorerClub.name} score`, 0, 32);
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
  ctx.arc(0, -58, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -58, 9, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 19, -58 + Math.sin(a) * 19, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#facc15';
  drawStar(ctx, 34, -86, 13, 6);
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
    drawBadge(ctx, opp, x + cardW / 2, y + 100, 76);
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(opp.name, x + cardW / 2, y + 162);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.8)';
    ctx.fillText(`PAC ${opp.pace} · SHO ${opp.shooting} · DEF ${opp.defence}`, x + cardW / 2, y + 186);
    ctx.font = `bold 16px ${FONT}`;
    if (won) {
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`WON ${rung.score[0]} — ${rung.score[1]}`, x + cardW / 2, y + 226);
    } else if (isNext) {
      ctx.fillStyle = '#facc15';
      ctx.fillText('UP NEXT', x + cardW / 2, y + 226);
    } else if (rung.played) {
      ctx.fillStyle = '#f87171';
      ctx.fillText(`LOST ${rung.score[0]} — ${rung.score[1]}`, x + cardW / 2, y + 226);
    } else {
      ctx.fillStyle = 'rgba(226,232,240,0.55)';
      ctx.fillText(i === 3 ? 'CHAMPION AWAITS' : 'LOCKED', x + cardW / 2, y + 226);
    }
    if (i < 3) {
      ctx.fillStyle = 'rgba(248,250,252,0.7)';
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText('›', x + cardW + gap / 2, y + cardH / 2);
    }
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
    ['Sprint', 'Hold Shift'],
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
    ['Tips', 'Well-placed, powerful or lofted shots beat the keeper.'],
    ['', 'Sprinting makes you easier to tackle. Watch the charge bar!'],
  ];
  ctx.font = `16px ${FONT}`;
  lines.forEach(([k, v], i) => {
    const ly = y + 92 + i * 27;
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
  ctx.fillStyle = club.primary;
  roundRect(ctx, -17, -16, 34, 46, 9);
  ctx.fill();
  ctx.fillStyle = club.secondary;
  ctx.fillRect(-17, 2, 34, 7);
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = club.primary;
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
