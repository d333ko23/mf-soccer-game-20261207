// Starstrike FC — application flow: menus, team select, cup ladder, matches and
// set-piece challenges, wired to the simulation in world.js / challenges.js and the
// drawing code in render.js. Fixed-step loop; ?shot=<scene> stages screenshot scenes.

import { SoundBank } from './audio.js';
import { FreeKickChallenge, GOAL_VIEW, PenaltyShootout } from './challenges.js';
import { DIFFICULTY, MATCH, PITCH, STEP, VIEW } from './config.js';
import { Particles, Popups, Shake } from './fx.js';
import { Input } from './input.js';
import * as R from './render.js';
import { stageShot } from './shots.js';
import { TEAMS, cupLadder, teamById } from './teams.js';
import { EV_END, EV_GOAL, EV_KICK, EV_SAVE, EV_TACKLE, EV_WHISTLE, World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function toLogical(clientX, clientY) {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const ox = (canvas.width - VIEW.width * scale) / 2;
  const oy = (canvas.height - VIEW.height * scale) / 2;
  const rect = canvas.getBoundingClientRect();
  const px = ((clientX - rect.left) / rect.width) * canvas.width;
  const py = ((clientY - rect.top) / rect.height) * canvas.height;
  return { x: (px - ox) / scale, y: (py - oy) / scale };
}

const input = new Input(canvas, toLogical);
const sound = new SoundBank();

const app = {
  screen: 'title', // title | teams | bracket | help | match | pause | matchend | penalty | freekick
  mode: 'quick', // quick | cup
  time: 0,
  buttons: [],
  mouse: input.mouse,
  homeTeam: TEAMS[3], // Comet City
  awayTeam: TEAMS[6], // Velvet Wanderers
  pickSide: 0,
  difficulty: DIFFICULTY[1],
  difficultyIndex: 1,
  lengthIndex: 1,
  lengthLabel: '2 MIN',
  world: null,
  challenge: null,
  cupRound: 0,
  cupAlive: true,
  particles: new Particles(),
  popups: new Popups(),
  shake: new Shake(),
  ballTrail: [],
  bestLine: '',
  demoPlayers: [],
  demoBall: { x: 640, y: 356 },
  excitement: 0,
  seed: 1,
};

function announce(msg) { if (statusEl) statusEl.textContent = msg; }

// Warm-up ghosts behind the title screen.
function seedDemo() {
  app.demoPlayers = [];
  const spots = [[300, 300], [430, 420], [560, 330], [760, 400], [900, 300], [1010, 430]];
  spots.forEach(([x, y], i) => {
    app.demoPlayers.push({ team: i % 2, role: 'MF', name: '', x, y, vx: 0, vy: 0, face: i % 2 ? Math.PI : 0, runPhase: i * 1.3, cooldown: 0, stun: 0, homeX: x, homeY: y });
  });
}
seedDemo();

function startMatch(mode) {
  app.mode = mode;
  const away = mode === 'cup' ? teamById(cupLadder(app.homeTeam.id)[app.cupRound]) : app.awayTeam;
  app.awayTeam = away;
  app.world = new World({
    home: app.homeTeam,
    away,
    difficulty: app.difficulty,
    length: MATCH.lengths[app.lengthIndex],
    seed: app.seed,
  });
  app.ballTrail = [];
  app.screen = 'match';
  sound.whistle(1);
  announce(`Kick-off: ${app.homeTeam.name} versus ${away.name}.`);
}

function startChallenge(kind) {
  app.challenge = kind === 'penalty'
    ? new PenaltyShootout({ difficulty: app.difficulty, seed: app.seed })
    : new FreeKickChallenge({ difficulty: app.difficulty, seed: app.seed });
  app.screen = kind;
  sound.whistle(1);
}

function handleButton(id) {
  sound.select();
  switch (id) {
    case 'quick': startMatch('quick'); break;
    case 'tournament':
      if (!app.cupAlive || app.cupRound >= 4) { app.cupRound = 0; app.cupAlive = true; }
      app.screen = 'bracket';
      break;
    case 'play-cup': startMatch('cup'); break;
    case 'penalty': startChallenge('penalty'); break;
    case 'freekick': startChallenge('freekick'); break;
    case 'help': app.screen = 'help'; break;
    case 'teams': app.pickSide = 0; app.screen = 'teams'; break;
    case 'difficulty':
      app.difficultyIndex = (app.difficultyIndex + 1) % DIFFICULTY.length;
      app.difficulty = DIFFICULTY[app.difficultyIndex];
      break;
    case 'length':
      app.lengthIndex = (app.lengthIndex + 1) % MATCH.lengths.length;
      app.lengthLabel = `${MATCH.lengths[app.lengthIndex] / 60} MIN`;
      break;
    case 'back': app.screen = 'title'; break;
    case 'quit': app.screen = 'title'; app.world = null; app.challenge = null; break;
    case 'resume': app.screen = 'match'; break;
    case 'restart': startMatch(app.mode); break;
    case 'rematch': startMatch('quick'); break;
    case 'bracket': app.screen = 'bracket'; break;
    case 'again': startChallenge(app.screen); break;
    default:
      if (id.startsWith('team:')) {
        const team = teamById(id.slice(5));
        if (app.pickSide === 0) {
          app.homeTeam = team;
          app.pickSide = 1;
          if (app.awayTeam.id === team.id) app.awayTeam = TEAMS.find((t) => t.id !== team.id);
        } else {
          app.awayTeam = team;
          app.screen = 'title';
        }
      }
  }
}

function routeClick() {
  if (!input.mouse.clicked) return;
  for (let i = app.buttons.length - 1; i >= 0; i -= 1) {
    const b = app.buttons[i];
    if (input.mouse.x >= b.x && input.mouse.x <= b.x + b.w && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
}

function onMatchEvents(events) {
  const world = app.world;
  if (events & EV_KICK) sound.kick();
  if (events & EV_WHISTLE) sound.whistle(1);
  if (events & EV_TACKLE) sound.blip();
  if (world.banner === 'SAVED!' && world.bannerT > 0.8) sound.save();
  if (events & EV_GOAL) {
    const scorerTeam = world.lastScorer.team;
    app.excitement = 1;
    app.shake.kick(9);
    const gx = scorerTeam === 0 ? PITCH.x + PITCH.width : PITCH.x;
    app.particles.burst(gx, 356, { count: 70, colors: [world.teams[scorerTeam].primary, world.teams[scorerTeam].secondary, '#ffd23f', '#ffffff'] });
    app.particles.confettiRain(VIEW.width, ['#ffd23f', '#5df2b8', '#ffffff', world.teams[scorerTeam].secondary]);
    if (scorerTeam === world.humanTeam) sound.cheer(); else sound.groan();
    announce(`Goal! ${world.lastScorer.name} scores. ${world.teams[0].name} ${world.score[0]}, ${world.teams[1].name} ${world.score[1]}.`);
  }
  if (events & EV_END) {
    sound.whistle(3);
    if (app.mode === 'cup') {
      if (world.winner() === world.humanTeam) {
        app.cupRound += 1;
        if (app.cupRound >= 4) {
          sound.trophy();
          app.bestLine = `🏆 ${app.homeTeam.name} lifted the Starstrike Cup!`;
          app.particles.confettiRain(VIEW.width, ['#ffd23f', '#fff3b0', '#5df2b8']);
        }
      } else {
        app.cupAlive = false;
      }
    }
    app.screen = 'matchend';
    announce(`Full time: ${world.teams[0].name} ${world.score[0]}, ${world.teams[1].name} ${world.score[1]}.`);
  }
}

function stepMatch() {
  const world = app.world;
  const events = world.step(STEP, input.matchInput());
  onMatchEvents(events);
  app.ballTrail.push({ x: world.ball.x, y: world.ball.y });
  if (app.ballTrail.length > 14) app.ballTrail.shift();
  if (input.hit('escape')) app.screen = 'pause';
}

function stepChallenge(kind) {
  const c = app.challenge;
  const result = c.step(STEP, input.aimInput(GOAL_VIEW));
  if (result === 'goal' || result === 'ring') {
    sound.cheer();
    app.excitement = 1;
    app.shake.kick(5);
    app.particles.burst(GOAL_VIEW.x + c.ball.tx * GOAL_VIEW.width, GOAL_VIEW.y + c.ball.ty * GOAL_VIEW.height, { count: 46, colors: ['#ffd23f', '#5df2b8', '#ffffff'] });
    if (kind === 'freekick') app.popups.add(GOAL_VIEW.x + c.ball.tx * GOAL_VIEW.width, GOAL_VIEW.y + c.ball.ty * GOAL_VIEW.height - 30, `+${c.lastPoints}`);
  } else if (result === 'saved') sound.save();
  else if (result === 'miss' || result === 'wall') sound.groan();
  if (input.hit('escape')) { app.screen = 'title'; app.challenge = null; }
}

function drawMatchScene() {
  const world = app.world;
  R.drawStadium(ctx, app.time, world.teams[0], world.teams[1], app.excitement);
  R.drawPitch(ctx);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    R.drawPlayer(ctx, p, world.teams[p.team], { controlled: p === world.controlled, hasBall: world.ball.owner === p });
  }
  R.drawBall(ctx, world.ball, app.ballTrail);
  R.drawHUD(ctx, world, app.mode === 'cup' ? `STARSTRIKE CUP · ${['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL', 'CHAMPIONSHIP'][Math.min(app.cupRound, 3)]}` : 'QUICK MATCH');
}

function draw() {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const ox = (canvas.width - VIEW.width * scale) / 2;
  const oy = (canvas.height - VIEW.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a0f1e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sh = app.shake.offset();
  ctx.setTransform(scale, 0, 0, scale, ox + sh.x * scale, oy + sh.y * scale);
  app.buttons = [];

  switch (app.screen) {
    case 'title': R.drawTitle(app, ctx, app.time); break;
    case 'teams': R.drawTeamSelect(app, ctx); break;
    case 'bracket': R.drawBracket(app, ctx); break;
    case 'help': R.drawHelp(app, ctx); break;
    case 'match': drawMatchScene(); break;
    case 'pause': drawMatchScene(); R.drawPause(app, ctx); break;
    case 'matchend': drawMatchScene(); R.drawMatchEnd(app, ctx); break;
    case 'penalty': R.drawPenalty(app, ctx); break;
    case 'freekick': R.drawFreeKick(app, ctx); break;
    default: R.drawTitle(app, ctx, app.time);
  }
  app.particles.draw(ctx);
  app.popups.draw(ctx);
}

// Screenshot staging: ?shot=title|match|goal|cup&seed=N renders one frozen scene.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  app.seed = Number(params.get('seed') || 1);
  stageShot(shot, app, { startMatch, startChallenge });
  app.time = 3.2;
  draw();
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      acc -= STEP;
      app.time += STEP;
      app.excitement = Math.max(0, app.excitement - STEP * 0.35);
      if (input.hit('m')) sound.muted = !sound.muted;
      if (app.screen === 'match') stepMatch();
      else if (app.screen === 'penalty') stepChallenge('penalty');
      else if (app.screen === 'freekick') stepChallenge('freekick');
      else if (app.screen === 'title') {
        for (const p of app.demoPlayers) p.runPhase += STEP * 6;
        app.demoBall.x = 640 + Math.sin(app.time * 0.7) * 180;
        app.demoBall.y = 356 + Math.cos(app.time * 1.1) * 60;
      }
      app.particles.step(STEP);
      app.popups.step(STEP);
      app.shake.step(STEP);
      routeClick();
      input.endStep();
    }
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
