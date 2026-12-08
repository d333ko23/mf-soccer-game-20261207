// STARSTRIKE FC — browser wiring: screens, buttons, the game loop, and the
// glue between input, the match engine, challenges, rendering and sound.
// Matches render in a full-screen TV broadcast layout: a wide pitch with
// large named player sprites, glowing shot trails, dashed pass-lane arrows
// and a scorebug-plus-bottom-strip broadcast HUD with live statistics.

import { DIFFICULTIES, MATCH_LENGTHS, PITCH, VIEW_H, VIEW_W, pitchCenterY } from './config.js';
import {
  CLUBS, championIndex, clubOverall, completeLeagueMatchday, createLeague,
  leagueFixtureFor, leagueTable,
} from './teams.js';
import { makeRng, shuffle } from './random.js';
import { createMatch, possessionPct, stepMatch } from './world.js';
import {
  createFreekick, createShootout, freekickShot, playerKeep, playerShoot,
} from './challenges.js';
import { Fx } from './fx.js';
import { Sfx } from './audio.js';
import { Input } from './input.js';
import { buildShot } from './shots.js';
import {
  FONT, drawBackdrop, drawBall, drawBallTrail, drawButton, drawCharge,
  drawClubBadgeRow, drawClubCard, drawCupLadder, drawGoalBanner,
  drawGoalFront, drawGoalNets, drawHeadline, drawHelpOverlay,
  drawKeeperFront, drawLeagueTable, drawLogo, drawMatchHud,
  drawPassLane, drawPitch, drawPlayer, drawPopup, drawRain,
  drawResultStats, drawScoreboard, drawStadium, drawTactics, proj,
  roundRect,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sfx = new Sfx();
const fx = new Fx();

const app = {
  screen: 'title',
  mode: 'quick',
  playerIdx: 0,
  oppIdx: 1,
  diffIdx: 1,
  lenIdx: 1,
  match: null,
  cup: null,
  league: null,
  weatherIdx: 0,
  paused: false,
  showHelp: false,
  resultNote: '',
  shootout: null,
  freekick: null,
  shotMode: null,
  time: 0,
  buttons: [],
  endTimer: 0,
};

function btn(x, y, w, h, label, action, extra) {
  return { x, y, w, h, label, action, ...(extra || {}) };
}

function hit(b, mx, my) {
  return mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
}

function newSeed() {
  return (Date.now() % 2147483647) + 1;
}

const WEATHERS = [
  { id: 'auto', name: 'Auto' },
  { id: 'clear', name: 'Clear' },
  { id: 'rain', name: 'Rain' },
];

function startMatch(homeIdx, awayIdx, humanTeam) {
  app.match = createMatch({
    homeIdx,
    awayIdx,
    seed: newSeed(),
    difficultyIdx: app.diffIdx,
    durationSec: MATCH_LENGTHS[app.lenIdx].seconds,
    humanTeam,
    weather: app.weatherIdx === 0 ? undefined : WEATHERS[app.weatherIdx].id,
  });
  app.screen = 'match';
  app.paused = false;
  app.endTimer = 0;
  sfx.whistle(false);
}

function buildCup(playerIdx) {
  const rng = makeRng(newSeed());
  const champ = championIndex(playerIdx);
  const others = CLUBS.map((_, i) => i).filter((i) => i !== playerIdx && i !== champ);
  const drawn = shuffle(rng, others).slice(0, 3).sort((a, b) => clubOverall(CLUBS[a]) - clubOverall(CLUBS[b]));
  return {
    playerIdx,
    current: 0,
    finished: false,
    champion: false,
    rungs: [...drawn, champ].map((oppIdx) => ({ oppIdx, won: false, played: false, score: [0, 0] })),
  };
}

function startShootout(cupDecider) {
  const oppPool = CLUBS.map((_, i) => i).filter((i) => i !== app.playerIdx);
  const oppIdx = cupDecider && app.cup ? app.cup.rungs[app.cup.current].oppIdx : oppPool[Math.floor(Math.random() * oppPool.length)];
  app.shootout = {
    s: createShootout(newSeed()),
    oppIdx,
    cupDecider: !!cupDecider,
    phase: 'aim',
    power: 0,
    charging: false,
    animT: 0,
    anim: null,
    msg: 'Your kick — aim with the mouse, hold to charge, release to shoot',
  };
  app.screen = 'shootout';
}

function startFreekick() {
  app.freekick = {
    s: createFreekick(newSeed()),
    phase: 'aim',
    power: 0,
    charging: false,
    curve: 0,
    animT: 0,
    anim: null,
    msg: 'Aim with the mouse · A/D bends the ball · hold to charge',
  };
  app.screen = 'freekick';
}

function startLeagueMatch() {
  const league = app.league;
  if (!league || league.finished) return;
  const fixture = leagueFixtureFor(league, league.playerIdx, league.matchday);
  if (!fixture) return;
  const humanTeam = fixture.home === league.playerIdx ? 0 : 1;
  startMatch(fixture.home, fixture.away, humanTeam);
}

function onMatchEnd() {
  const m = app.match;
  const [hs, as] = m.score;
  const playerGoals = m.humanTeam === 0 ? hs : as;
  const oppGoals = m.humanTeam === 0 ? as : hs;
  if (app.mode === 'league' && app.league) {
    completeLeagueMatchday(app.league, [hs, as]);
    const rows = leagueTable(app.league);
    const pos = rows.findIndex((r) => r.idx === app.league.playerIdx) + 1;
    const pts = rows[pos - 1].pts;
    if (app.league.finished) {
      app.resultNote = app.league.championIdx === app.league.playerIdx
        ? 'LEAGUE CHAMPIONS! The trophy is yours!'
        : `Season over — ${CLUBS[app.league.championIdx].name} take the title. You finished ${pos}${pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}.`;
    } else {
      app.resultNote = playerGoals > oppGoals
        ? `Three points! You sit ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} on ${pts} pts.`
        : playerGoals === oppGoals
          ? `A point on the road. You sit ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} on ${pts} pts.`
          : `Defeat. You sit ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} on ${pts} pts — bounce back next matchday.`;
    }
  } else if (app.mode === 'cup' && app.cup) {
    const rung = app.cup.rungs[app.cup.current];
    rung.played = true;
    rung.score = [playerGoals, oppGoals];
    if (playerGoals > oppGoals) {
      rung.won = true;
      app.resultNote = app.cup.current === 3 ? 'Champions! You beat the champion club!' : 'You advance to the next round!';
      if (app.cup.current === 3) {
        app.cup.champion = true;
        app.cup.finished = true;
      } else {
        app.cup.current += 1;
      }
    } else if (playerGoals === oppGoals) {
      app.resultNote = 'Drawn match — the cup goes to a penalty decider!';
    } else {
      app.resultNote = 'Cup run over. The ladder resets — go again!';
      app.cup.finished = true;
    }
  } else {
    app.resultNote = playerGoals > oppGoals ? 'Victory! What a performance.' : playerGoals === oppGoals ? 'Honours even at full time.' : 'Defeat. Shake it off and rematch!';
  }
  app.screen = 'result';
}

function resolveShootoutEnd() {
  const so = app.shootout;
  if (!so || !so.s.winner) return;
  if (so.cupDecider && app.cup) {
    const rung = app.cup.rungs[app.cup.current];
    if (so.s.winner === 'player') {
      rung.won = true;
      if (app.cup.current === 3) {
        app.cup.champion = true;
        app.cup.finished = true;
      } else {
        app.cup.current += 1;
      }
    } else {
      app.cup.finished = true;
    }
  }
}

// ---------- button layouts per screen ----------

function layoutButtons() {
  const list = [];
  const cx = VIEW_W / 2;
  if (app.showHelp) {
    list.push(btn(cx - 110, VIEW_H - 92, 220, 48, 'Back', () => { app.showHelp = false; }));
    return list;
  }
  switch (app.screen) {
    case 'title': {
      const modes = [
        ['Quick Match', 'quick'],
        ['League Season', 'league'],
        ['Tournament Cup', 'cup'],
        ['Penalty Shootout', 'shootout'],
        ['Free-Kick Challenge', 'freekick'],
      ];
      modes.forEach(([label, mode], i) => {
        list.push(btn(cx - 190, 334 + i * 54, 380, 47, label, () => {
          app.mode = mode;
          app.screen = 'team';
          sfx.uiSelect();
        }));
      });
      list.push(btn(cx - 190, 334 + 5 * 54, 182, 42, 'How to Play', () => { app.showHelp = true; }));
      list.push(btn(cx + 8, 334 + 5 * 54, 182, 42, sfx.muted ? 'Sound: Off' : 'Sound: On', () => { sfx.toggleMute(); }));
      break;
    }
    case 'team': {
      const cardW = 252;
      const cardH = 196;
      const gap = 18;
      const startX = (VIEW_W - (cardW * 4 + gap * 3)) / 2;
      CLUBS.forEach((club, i) => {
        const x = startX + (i % 4) * (cardW + gap);
        const y = 118 + Math.floor(i / 4) * (cardH + 14);
        list.push(btn(x, y, cardW, cardH, club.name, () => { app.playerIdx = i; sfx.uiSelect(); }, { card: i }));
      });
      WEATHERS.forEach((w, i) => {
        list.push(btn(36 + i * 88, 548, 82, 40, w.name, () => { app.weatherIdx = i; }, { small: true, selected: app.weatherIdx === i }));
      });
      DIFFICULTIES.forEach((d, i) => {
        list.push(btn(cx - 330 + i * 150, 548, 140, 40, d.name, () => { app.diffIdx = i; }, { small: true, selected: app.diffIdx === i }));
      });
      MATCH_LENGTHS.forEach((l, i) => {
        list.push(btn(cx + 150 + i * 120, 548, 112, 40, l.name, () => { app.lenIdx = i; }, { small: true, selected: app.lenIdx === i }));
      });
      const actionLabel = app.mode === 'quick' ? 'Choose Opponent' : app.mode === 'cup' ? 'Start Cup' : app.mode === 'league' ? 'Start League' : 'Start';
      list.push(btn(cx - 150, 606, 300, 50, actionLabel, () => {
        if (app.mode === 'quick') app.screen = 'opp';
        else if (app.mode === 'cup') { app.cup = buildCup(app.playerIdx); app.screen = 'cup'; }
        else if (app.mode === 'league') { app.league = createLeague(app.playerIdx, newSeed()); app.screen = 'league'; }
        else if (app.mode === 'shootout') startShootout(false);
        else startFreekick();
      }));
      list.push(btn(36, 606, 150, 50, 'Back', () => { app.screen = 'title'; }));
      break;
    }
    case 'opp': {
      const cardW = 252;
      const cardH = 196;
      const gap = 18;
      const startX = (VIEW_W - (cardW * 4 + gap * 3)) / 2;
      const others = CLUBS.map((_, i) => i).filter((i) => i !== app.playerIdx);
      others.forEach((clubIdx, n) => {
        const x = startX + (n % 4) * (cardW + gap);
        const y = 118 + Math.floor(n / 4) * (cardH + 14);
        list.push(btn(x, y, cardW, cardH, CLUBS[clubIdx].name, () => { app.oppIdx = clubIdx; sfx.uiSelect(); }, { card: clubIdx }));
      });
      list.push(btn(cx - 150, 606, 300, 50, 'Kick Off', () => startMatch(app.playerIdx, app.oppIdx, 0)));
      list.push(btn(cx + 170, 606, 170, 50, 'Random', () => {
        app.oppIdx = others[Math.floor(Math.random() * others.length)];
        startMatch(app.playerIdx, app.oppIdx, 0);
      }));
      list.push(btn(36, 606, 150, 50, 'Back', () => { app.screen = 'team'; }));
      break;
    }
    case 'cup': {
      if (app.cup && !app.cup.finished) {
        list.push(btn(cx - 170, 520, 340, 54, `Play: ${CLUBS[app.cup.rungs[app.cup.current].oppIdx].name}`, () => {
          startMatch(app.playerIdx, app.cup.rungs[app.cup.current].oppIdx, 0);
        }));
      } else if (app.cup && app.cup.champion) {
        list.push(btn(cx - 170, 520, 340, 54, 'New Cup Run', () => { app.cup = buildCup(app.playerIdx); }));
      } else {
        list.push(btn(cx - 170, 520, 340, 54, 'Try the Cup Again', () => { app.cup = buildCup(app.playerIdx); }));
      }
      list.push(btn(36, 636, 170, 48, 'Title', () => { app.screen = 'title'; }));
      break;
    }
    case 'league': {
      if (app.league && !app.league.finished) {
        const fixture = leagueFixtureFor(app.league, app.league.playerIdx, app.league.matchday);
        const oppIdx = fixture ? (fixture.home === app.league.playerIdx ? fixture.away : fixture.home) : 1;
        list.push(btn(cx - 190, 498, 380, 54, `Matchday ${app.league.matchday + 1}: ${CLUBS[oppIdx].name}`, () => startLeagueMatch()));
      } else {
        list.push(btn(cx - 190, 498, 380, 54, 'New Season', () => { app.league = createLeague(app.playerIdx, newSeed()); }));
      }
      list.push(btn(36, 636, 170, 48, 'Title', () => { app.screen = 'title'; }));
      break;
    }
    case 'match': {
      list.push(btn(VIEW_W - 196, 12, 84, 36, 'Pause', () => { app.paused = true; }, { small: true }));
      list.push(btn(VIEW_W - 100, 12, 84, 36, sfx.muted ? 'Muted' : 'Sound', () => { sfx.toggleMute(); }, { small: true }));
      if (app.paused) {
        list.push(btn(cx - 150, 300, 300, 50, 'Resume', () => { app.paused = false; }));
        list.push(btn(cx - 150, 362, 300, 50, 'Restart Match', () => {
          const m = app.match;
          startMatch(m.clubIdx[0], m.clubIdx[1], m.humanTeam);
        }));
        list.push(btn(cx - 150, 424, 300, 50, 'How to Play', () => { app.showHelp = true; }));
        list.push(btn(cx - 150, 486, 300, 50, 'Quit to Title', () => { app.paused = false; app.screen = 'title'; }));
      }
      break;
    }
    case 'result': {
      const m = app.match;
      const drawn = m && m.score[0] === m.score[1];
      if (app.mode === 'league' && app.league) {
        list.push(btn(cx - 190, 470, 380, 54, app.league.finished ? 'Final League Table' : 'League Table', () => { app.screen = 'league'; }));
      } else if (app.mode === 'cup' && app.cup && drawn && !app.cup.finished) {
        list.push(btn(cx - 190, 470, 380, 54, 'Penalty Decider', () => startShootout(true)));
      } else if (app.mode === 'cup') {
        list.push(btn(cx - 190, 470, 380, 54, 'Back to Cup Ladder', () => { app.screen = 'cup'; }));
      } else {
        list.push(btn(cx - 190, 470, 380, 54, 'Rematch', () => startMatch(m.clubIdx[0], m.clubIdx[1], m.humanTeam)));
      }
      list.push(btn(cx - 190, 536, 380, 50, 'Title Screen', () => { app.screen = 'title'; }));
      break;
    }
    case 'shootout': {
      const so = app.shootout;
      if (so && so.s.winner && so.phase === 'done') {
        if (so.cupDecider) {
          list.push(btn(cx - 190, 560, 380, 52, 'Back to Cup Ladder', () => { app.screen = 'cup'; }));
        } else {
          list.push(btn(cx - 190, 560, 380, 52, 'Play Again', () => startShootout(false)));
        }
        list.push(btn(cx - 190, 624, 380, 46, 'Title Screen', () => { app.screen = 'title'; }));
      } else {
        list.push(btn(36, 636, 170, 48, 'Quit', () => { app.screen = 'title'; }));
      }
      break;
    }
    case 'freekick': {
      const fk = app.freekick;
      if (fk && fk.s.done && fk.phase === 'done') {
        list.push(btn(cx - 190, 560, 380, 52, 'Play Again', () => startFreekick()));
        list.push(btn(cx - 190, 624, 380, 46, 'Title Screen', () => { app.screen = 'title'; }));
      } else {
        list.push(btn(36, 636, 170, 48, 'Quit', () => { app.screen = 'title'; }));
      }
      break;
    }
    default:
      break;
  }
  return list;
}

// ---------- match event feedback ----------

function consumeMatchEvents() {
  const m = app.match;
  if (!m) return;
  for (const ev of m.events) {
    // Event positions are pitch coordinates; particles live on screen.
    const pp = ev.x != null ? proj(ev.x, ev.y) : null;
    if (ev.type === 'goal') {
      sfx.goal();
      const club = m.clubs[ev.team];
      const colors = [club.primary, club.secondary, '#facc15', '#ffffff'];
      fx.confetti(pp.x, pp.y, colors);
      fx.confettiRain(PITCH.x + PITCH.w * 0.2, 84, PITCH.w * 0.6, colors);
      fx.confettiRain(PITCH.x + PITCH.w * 0.25, PITCH.y + PITCH.h + 30, PITCH.w * 0.5, colors);
    } else if (ev.type === 'save') {
      sfx.save();
      fx.burst(pp.x, pp.y, '#93c5fd');
    } else if (ev.type === 'kick') sfx.kick(ev.power);
    else if (ev.type === 'pass') sfx.pass();
    else if (ev.type === 'tackle') { sfx.tackle(); fx.puff(pp.x, pp.y); }
    else if (ev.type === 'slip') fx.burst(pp.x, pp.y, '#93c5fd');
    else if (ev.type === 'post') sfx.post();
    else if (ev.type === 'block') fx.puff(pp.x, pp.y);
    else if (ev.type === 'whistle') sfx.whistle(ev.long);
  }
}

// ---------- updates ----------

let accumulator = 0;
function updateMatch(dt) {
  const m = app.match;
  if (!m || app.paused || app.showHelp) return;
  if (m.phase === 'full') {
    app.endTimer += dt;
    if (app.endTimer > 1.1) onMatchEnd();
    return;
  }
  accumulator += dt;
  const step = 1 / 60;
  let guard = 0;
  while (accumulator >= step && guard < 5) {
    const inp = input.poll();
    if (app.buttonClickedThisFrame) {
      inp.shootHeld = false;
      inp.shootReleased = false;
    }
    stepMatch(m, step, inp);
    consumeMatchEvents();
    accumulator -= step;
    guard++;
  }
}

const GOAL_VIEW = { gx: 340, gy: 150, gw: 600, gh: 320 };

function aimFromMouse() {
  const { gx, gy, gw, gh } = GOAL_VIEW;
  return {
    x: Math.max(-1.15, Math.min(1.15, ((input.mouse.x - gx) / gw) * 2 - 1)),
    y: Math.max(-0.1, Math.min(1.1, 1 - (input.mouse.y - gy) / gh)),
  };
}

function updateShootout(dt) {
  const so = app.shootout;
  if (!so) return;
  const s = so.s;
  if (so.phase === 'anim') {
    so.animT += dt;
    if (so.animT > 1.25) {
      if (s.winner) {
        so.phase = 'done';
        so.msg = s.winner === 'player' ? 'You win the shootout!' : 'The shootout slips away.';
      } else if (s.turn === 'playerKeep') {
        so.phase = 'keep';
        so.msg = 'Now keep goal — click where you will dive';
      } else {
        so.phase = 'aim';
        so.msg = 'Your kick — aim with the mouse, hold to charge, release to shoot';
      }
    }
    return;
  }
  if (so.phase === 'aim') {
    if (input.mouse.down || input.keys.has(' ')) {
      so.charging = true;
      so.power = Math.min(1, so.power + dt * 1.3);
    } else if (so.charging) {
      so.charging = false;
      const aim = aimFromMouse();
      const skill = 0.35 + app.diffIdx * 0.22;
      const outcome = playerShoot(s, aim.x, aim.y, Math.max(0.25, so.power), skill);
      so.power = 0;
      so.anim = { kind: 'shoot', outcome, glove: outcome.glove || { x: 0, y: 0.42 } };
      so.animT = 0;
      so.phase = 'anim';
      so.msg = outcome.scored ? 'GOAL! Buried it!' : outcome.kind === 'saved' ? 'Saved by the keeper!' : 'Off target!';
      sfx.kick(0.7);
      if (outcome.scored) sfx.goal();
      resolveShootoutEnd();
    }
  } else if (so.phase === 'keep') {
    if (app.clickedThisFrame) {
      const dive = aimFromMouse();
      const outcome = playerKeep(s, Math.max(-1, Math.min(1, dive.x)), Math.max(0.05, Math.min(0.95, dive.y)), 0.4 + app.diffIdx * 0.15);
      so.anim = { kind: 'keep', outcome, glove: { x: dive.x, y: dive.y } };
      so.animT = 0;
      so.phase = 'anim';
      so.msg = outcome.scored ? 'Beaten — they score.' : outcome.kind === 'saved' ? 'SAVED! Brilliant stop!' : 'They blaze it wide!';
      sfx.kick(0.6);
      if (!outcome.scored && outcome.kind === 'saved') sfx.save();
      resolveShootoutEnd();
    }
  }
}

function updateFreekick(dt) {
  const fk = app.freekick;
  if (!fk) return;
  if (fk.phase === 'anim') {
    fk.animT += dt;
    if (fk.animT > 1.3) {
      if (fk.s.done) {
        fk.phase = 'done';
        const total = fk.s.total;
        fk.msg = total >= 1100 ? 'Dead-ball royalty!' : total >= 750 ? 'Superb striking!' : total >= 450 ? 'A solid set of kicks.' : 'Keep practising those corners.';
      } else {
        fk.phase = 'aim';
        fk.msg = 'Aim with the mouse · A/D bends the ball · hold to charge';
      }
    }
    return;
  }
  if (fk.phase !== 'aim') return;
  if (input.keys.has('a') || input.keys.has('arrowleft')) fk.curve = Math.max(-1, fk.curve - dt * 2.2);
  if (input.keys.has('d') || input.keys.has('arrowright')) fk.curve = Math.min(1, fk.curve + dt * 2.2);
  if (input.mouse.down || input.keys.has(' ')) {
    fk.charging = true;
    fk.power = Math.min(1, fk.power + dt * 1.25);
  } else if (fk.charging) {
    fk.charging = false;
    const aim = aimFromMouse();
    const outcome = freekickShot(fk.s, aim.x, aim.y, Math.max(0.2, fk.power), fk.curve);
    fk.anim = { outcome, curve: fk.curve, fromX: 0, fromY: -0.32 };
    fk.power = 0;
    fk.animT = 0;
    fk.phase = 'anim';
    fk.msg = outcome.kind === 'ring' ? `RING! +${outcome.points} points` : outcome.kind === 'goal' ? `Goal! +${outcome.points}` : outcome.kind === 'wall' ? 'Into the wall!' : outcome.kind === 'saved' ? 'Saved by the keeper!' : 'Wide of the goal.';
    sfx.kick(0.6);
    if (outcome.points > 0) sfx.goal();
  }
}

// ---------- rendering ----------

function drawButtons() {
  for (const b of app.buttons) {
    const hover = hit(b, input.mouse.x, input.mouse.y);
    if (b.card != null) {
      const selected = app.screen === 'team' ? app.playerIdx === b.card : app.oppIdx === b.card;
      drawClubCard(ctx, CLUBS[b.card], b.x, b.y, b.w, b.h, selected, hover);
    } else {
      drawButton(ctx, b, hover || b.selected);
    }
  }
}

function renderTitle() {
  drawBackdrop(ctx);
  drawStadium(ctx, null, app.time);
  drawPitch(ctx);
  // Centre menu panel over the pitch.
  ctx.fillStyle = 'rgba(4,18,36,0.86)';
  roundRect(ctx, VIEW_W / 2 - 330, 58, 660, 606, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawLogo(ctx, VIEW_W / 2, 128, 1.05);
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Eight clubs · five ways to play · one golden boot', VIEW_W / 2, 240);
  drawClubBadgeRow(ctx, CLUBS, 266);
  ctx.fillStyle = 'rgba(250,204,21,0.9)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('LIVE STATS · xG · RAIN · TACTICS · LEAGUE TABLE', VIEW_W / 2, 320);
  drawButtons();
  ctx.fillStyle = 'rgba(4,18,36,0.72)';
  roundRect(ctx, VIEW_W / 2 - 330, VIEW_H - 36, 660, 26, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Keyboard + mouse · WASD move · Space shoot · X pass · C tackle/switch', VIEW_W / 2, VIEW_H - 22);
}

function renderTeam() {
  drawBackdrop(ctx);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 32px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titles = { quick: 'CHOOSE YOUR CLUB', cup: 'CHOOSE YOUR CLUB', league: 'CHOOSE YOUR CLUB', shootout: 'CHOOSE YOUR CLUB', freekick: 'CHOOSE YOUR CLUB' };
  ctx.fillText(titles[app.mode], VIEW_W / 2, 52);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.fillText('Ratings shape pace, shooting and defence on the pitch', VIEW_W / 2, 84);
  drawButtons();
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WEATHER', 160, 528);
  ctx.fillText('DIFFICULTY', 530, 528);
  ctx.fillText(app.mode === 'quick' || app.mode === 'cup' || app.mode === 'league' ? 'MATCH LENGTH' : '', 1060, 528);
}

function renderOpp() {
  drawBackdrop(ctx);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 32px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHOOSE YOUR OPPONENT', VIEW_W / 2, 52);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.fillText(`You are ${CLUBS[app.playerIdx].name} · ${DIFFICULTIES[app.diffIdx].name} · ${MATCH_LENGTHS[app.lenIdx].name}`, VIEW_W / 2, 84);
  drawButtons();
}

function renderCup() {
  drawBackdrop(ctx);
  drawStadium(ctx, null, app.time);
  ctx.fillStyle = 'rgba(4,18,36,0.8)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (app.cup) drawCupLadder(ctx, app.cup, CLUBS);
  if (app.cup && app.cup.champion) {
    ctx.fillStyle = '#facc15';
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('★ CUP CHAMPIONS ★', VIEW_W / 2, 500);
  }
  drawButtons();
}

function renderLeague() {
  drawBackdrop(ctx);
  drawStadium(ctx, null, app.time);
  ctx.fillStyle = 'rgba(4,18,36,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (app.league) drawLeagueTable(ctx, app.league, CLUBS);
  drawButtons();
}

function renderMatch() {
  const m = app.match;
  drawBackdrop(ctx);
  drawStadium(ctx, m, app.time);
  drawPitch(ctx, m);
  if (!m) return;
  drawPassLane(ctx, m);
  drawTactics(ctx, m);
  drawBallTrail(ctx, m);
  const sorted = [...m.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, m, p, app.time);
  drawBall(ctx, m.ball, app.time);
  drawGoalNets(ctx);
  drawRain(ctx, m, app.time);
  fx.draw(ctx);
  drawScoreboard(ctx, m);
  drawMatchHud(ctx, m);
  drawHeadline(ctx, m);
  drawPopup(ctx, m);
  drawCharge(ctx, m);
  if (m.phase === 'half' || m.phase === 'full') {
    const poss = possessionPct(m);
    ctx.fillStyle = 'rgba(4,18,36,0.88)';
    roundRect(ctx, VIEW_W / 2 - 240, 262, 480, 140, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147,197,253,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = m.phase === 'full' ? '#facc15' : '#f8fafc';
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.phase === 'full' ? 'FULL TIME' : 'HALF TIME', VIEW_W / 2, 296);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`${m.clubs[0].abbr} ${m.score[0]} — ${m.score[1]} ${m.clubs[1].abbr}`, VIEW_W / 2, 330);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = 'rgba(226,232,240,0.9)';
    ctx.fillText(
      `Possession ${poss[0]}%–${poss[1]}% · Shots ${m.stats[0].shots}–${m.stats[1].shots} · xG ${m.stats[0].xg.toFixed(2)}–${m.stats[1].xg.toFixed(2)}`,
      VIEW_W / 2, 360,
    );
    ctx.fillText(
      m.phase === 'full' ? 'The full statistics follow…' : 'Second half coming up…',
      VIEW_W / 2, 384,
    );
  }
  drawGoalBanner(ctx, m, app.time);
  drawButtons();
  if (app.paused) {
    ctx.fillStyle = 'rgba(3,10,22,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 36px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, 240);
    drawButtons();
  }
}

function renderResult() {
  drawBackdrop(ctx);
  const m = app.match;
  if (!m) return;
  const [a, b] = m.clubs;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 36px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', VIEW_W / 2, 64);
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText(`${a.abbr}  ${m.score[0]} — ${m.score[1]}  ${b.abbr}`, VIEW_W / 2, 130);
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = 'rgba(226,232,240,0.85)';
  ctx.fillText(`${a.name} vs ${b.name}`, VIEW_W / 2, 172);
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(app.resultNote, VIEW_W / 2, 206);
  ctx.fillStyle = 'rgba(226,232,240,0.9)';
  ctx.font = `15px ${FONT}`;
  const scorers = m.goals.map((g) => `${g.scorerName} ${g.minute}' (${m.clubs[g.team].abbr})`).join('   ·   ');
  ctx.fillText(scorers ? `Goals: ${scorers}` : 'No goals — a defensive masterclass', VIEW_W / 2, 240);
  if (app.mode === 'cup' && app.cup) {
    const rung = app.cup.rungs[app.cup.current];
    ctx.fillText(app.cup.champion ? 'You lifted the Starstrike Cup!' : app.cup.finished ? 'Cup run ended' : `Next up: ${CLUBS[rung.oppIdx].name}`, VIEW_W / 2, 268);
  }
  if (app.mode === 'league' && app.league) {
    const rows = leagueTable(app.league);
    const pos = rows.findIndex((r) => r.idx === app.league.playerIdx) + 1;
    const top = rows[0];
    ctx.fillText(
      app.league.finished
        ? `Final table: ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} · champions ${top.club.name}`
        : `League: ${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} on ${rows[pos - 1].pts} pts · leaders ${top.club.abbr} ${top.pts} pts · matchday ${Math.min(7, app.league.matchday + 1)} next`,
      VIEW_W / 2, 268,
    );
  }
  drawResultStats(ctx, m, VIEW_W / 2, 292);
  drawButtons();
}

function goalToPx(x, y) {
  const { gx, gy, gw, gh } = GOAL_VIEW;
  return { x: gx + ((x + 1) / 2) * gw, y: gy + (1 - y) * gh };
}

function drawAimMarker(x, y, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 19, y);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 19, y);
  ctx.moveTo(x, y - 19);
  ctx.lineTo(x, y - 6);
  ctx.moveTo(x, y + 6);
  ctx.lineTo(x, y + 19);
  ctx.stroke();
}

function drawPowerBar(x, y, w, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, 16, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(0.6, '#facc15');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w * value, 12, 5);
  ctx.fill();
}

function drawKickDots(s) {
  // Backing panel so the pips read over the crowd band.
  const pipTotal = Math.max(
    5,
    s.kicks.filter((k) => k.side === 'player').length,
    s.kicks.filter((k) => k.side === 'cpu').length,
  );
  ctx.fillStyle = 'rgba(4,18,36,0.88)';
  roundRect(ctx, 356, 78, 150 + pipTotal * 30 + (s.suddenDeath ? 170 : 24), 62, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(147,197,253,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const drawRow = (side, y, label) => {
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(label, 470, y);
    const kicks = s.kicks.filter((k) => k.side === side);
    const total = Math.max(5, kicks.length);
    for (let i = 0; i < total; i++) {
      const x = 492 + i * 30;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      if (i < kicks.length) {
        ctx.fillStyle = kicks[i].scored ? '#4ade80' : '#ef4444';
        ctx.fill();
        ctx.fillStyle = '#0b1e3a';
        ctx.font = `bold 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(kicks[i].scored ? '✓' : '✕', x, y + 1);
      } else {
        ctx.strokeStyle = 'rgba(226,232,240,0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  };
  drawRow('player', 96, 'YOU');
  drawRow('cpu', 124, 'CPU');
  if (s.suddenDeath) {
    ctx.fillStyle = '#facc15';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SUDDEN DEATH', 660, 110);
  }
}

function renderShootout() {
  drawBackdrop(ctx);
  const so = app.shootout;
  if (!so) return;
  const s = so.s;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(so.cupDecider ? 'CUP PENALTY DECIDER' : 'PENALTY SHOOTOUT', VIEW_W / 2, 44);
  // Pitch foreground.
  ctx.fillStyle = '#27853a';
  ctx.fillRect(120, GOAL_VIEW.gy + GOAL_VIEW.gh, VIEW_W - 240, 120);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(120, GOAL_VIEW.gy + GOAL_VIEW.gh, VIEW_W - 240, 4);
  drawGoalFront(ctx, { ...GOAL_VIEW, rings: false });
  // Score pips and the match-point banner draw over the stand band.
  drawKickDots(s);
  const pKicks = s.kicks.filter((k) => k.side === 'player').length;
  const cKicks = s.kicks.filter((k) => k.side === 'cpu').length;
  const pLeft = 5 - pKicks;
  const cLeft = 5 - cKicks;
  let matchPoint = false;
  if (!s.suddenDeath) {
    if (so.phase === 'anim' && so.anim && so.anim.kind === 'shoot' && so.anim.outcome.scored) {
      matchPoint = s.playerScore > s.cpuScore + cLeft;
    } else if (s.turn === 'playerShoot' && so.phase === 'aim') {
      matchPoint = s.playerScore + 1 > s.cpuScore + cLeft;
    } else if (s.turn === 'playerKeep' && so.phase === 'keep') {
      matchPoint = s.cpuScore + 1 > s.playerScore + pLeft;
    }
  }
  if (matchPoint) {
    ctx.fillStyle = '#facc15';
    roundRect(ctx, VIEW_W / 2 - 150, VIEW_H - 132, 300, 30, 9);
    ctx.fill();
    ctx.fillStyle = '#0b1e3a';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('★ MATCH POINT ★', VIEW_W / 2, VIEW_H - 116);
  }

  const playerClub = CLUBS[app.playerIdx];
  const oppClub = CLUBS[so.oppIdx];
  let keeperClub = oppClub;
  let diveX = 0;
  let diveY = 0.42;
  let diving = false;
  let ballPos = { x: VIEW_W / 2, y: GOAL_VIEW.gy + GOAL_VIEW.gh + 64 };
  let ballScale = 1;

  if (so.phase === 'anim' && so.anim) {
    const t = Math.min(1, so.animT / 0.45);
    const target = goalToPx(so.anim.outcome.x, so.anim.outcome.y);
    ballPos = {
      x: ballPos.x + (target.x - ballPos.x) * t,
      y: ballPos.y + (target.y - ballPos.y) * t,
    };
    ballScale = 1 - t * 0.45;
    diving = t > 0.25;
    const g = so.anim.glove;
    diveX = g.x * Math.min(1, Math.max(0, (t - 0.2) / 0.6));
    diveY = 0.42 + (g.y - 0.42) * Math.min(1, Math.max(0, (t - 0.2) / 0.6));
    keeperClub = so.anim.kind === 'keep' ? playerClub : oppClub;
    if (so.anim.outcome.scored && so.animT > 0.5 && so.animT < 0.56) {
      fx.confetti(target.x, target.y, ['#facc15', '#ffffff', '#4ade80']);
    }
  } else if (so.phase === 'keep') {
    keeperClub = playerClub;
  }

  drawKeeperFront(ctx, GOAL_VIEW.gx, GOAL_VIEW.gy, GOAL_VIEW.gw, GOAL_VIEW.gh, diveX, diveY, keeperClub, diving);
  // Ball.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ballPos.x, ballPos.y, 14 * ballScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ballPos.x, ballPos.y, 4.5 * ballScale, 0, Math.PI * 2);
  ctx.fill();
  fx.draw(ctx);

  if (so.phase === 'aim') {
    drawAimMarker(input.mouse.x, input.mouse.y, '#facc15');
    drawPowerBar(VIEW_W / 2 - 110, GOAL_VIEW.gy + GOAL_VIEW.gh + 92, 220, so.power);
  } else if (so.phase === 'keep') {
    drawAimMarker(input.mouse.x, input.mouse.y, '#4ade80');
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(so.msg, VIEW_W / 2, VIEW_H - 84);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(`${playerClub.abbr} ${s.playerScore} — ${s.cpuScore} ${oppClub.abbr}`, VIEW_W / 2, VIEW_H - 48);
  drawButtons();
}

function renderFreekick() {
  drawBackdrop(ctx);
  const fk = app.freekick;
  if (!fk) return;
  const s = fk.s;
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FREE-KICK CHALLENGE', VIEW_W / 2, 44);
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(`Kick ${Math.min(10, s.round + (fk.phase === 'aim' ? 1 : 0))} of 10 · Score ${s.total}`, VIEW_W / 2, 78);
  // Per-kick points.
  s.results.forEach((r, i) => {
    ctx.fillStyle = r.points >= 250 ? '#facc15' : r.points > 0 ? '#4ade80' : '#ef4444';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(r.points > 0 ? `+${r.points}` : '0', 470 + i * 38, 108);
  });
  ctx.fillStyle = '#27853a';
  ctx.fillRect(120, GOAL_VIEW.gy + GOAL_VIEW.gh, VIEW_W - 240, 120);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(120, GOAL_VIEW.gy + GOAL_VIEW.gh, VIEW_W - 240, 4);
  drawGoalFront(ctx, { ...GOAL_VIEW, rings: true });

  // Keeper.
  let keeperDiveX = 0;
  let keeperDiveY = 0.42;
  let diving = false;
  if (fk.phase === 'anim' && fk.anim) {
    const t = Math.min(1, fk.animT / 0.5);
    diving = t > 0.3;
    keeperDiveX = fk.anim.outcome.x * 0.75 * Math.min(1, Math.max(0, (t - 0.25) / 0.6));
    keeperDiveY = 0.42 + (fk.anim.outcome.y - 0.42) * 0.7 * Math.min(1, Math.max(0, (t - 0.25) / 0.6));
  }
  drawKeeperFront(ctx, GOAL_VIEW.gx, GOAL_VIEW.gy, GOAL_VIEW.gw, GOAL_VIEW.gh, keeperDiveX, keeperDiveY, CLUBS[(app.playerIdx + 3) % CLUBS.length], diving);

  // The three-man wall.
  const wallCx = goalToPx(s.wallX, 0).x;
  const wallY = GOAL_VIEW.gy + GOAL_VIEW.gh + 34;
  for (let i = -1; i <= 1; i++) {
    const wx = wallCx + i * 44;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(wx, wallY + 30, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    roundRect(ctx, wx - 13, wallY - 26, 26, 52, 8);
    ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(wx, wallY - 34, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ball.
  let ballPos = { x: VIEW_W / 2, y: GOAL_VIEW.gy + GOAL_VIEW.gh + 92 };
  let ballScale = 1;
  if (fk.phase === 'anim' && fk.anim) {
    const t = Math.min(1, fk.animT / 0.5);
    const target = goalToPx(fk.anim.outcome.x, fk.anim.outcome.y);
    const bendPx = fk.anim.curve * -90 * Math.sin(t * Math.PI);
    ballPos = {
      x: ballPos.x + (target.x - ballPos.x) * t + bendPx,
      y: ballPos.y + (target.y - ballPos.y) * t,
    };
    ballScale = 1 - t * 0.45;
    if (fk.anim.outcome.points > 0 && fk.animT > 0.55 && fk.animT < 0.61) {
      fx.confetti(target.x, target.y, ['#facc15', '#ffffff']);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ballPos.x, ballPos.y, 14 * ballScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ballPos.x, ballPos.y, 4.5 * ballScale, 0, Math.PI * 2);
  ctx.fill();
  fx.draw(ctx);

  if (fk.phase === 'aim') {
    drawAimMarker(input.mouse.x, input.mouse.y, '#facc15');
    drawPowerBar(VIEW_W / 2 - 110, GOAL_VIEW.gy + GOAL_VIEW.gh + 116, 220, fk.power);
    // Curve meter.
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('CURVE', VIEW_W / 2 + 170, GOAL_VIEW.gy + GOAL_VIEW.gh + 110);
    ctx.strokeStyle = 'rgba(226,232,240,0.6)';
    ctx.strokeRect(VIEW_W / 2 + 140, GOAL_VIEW.gy + GOAL_VIEW.gh + 120, 120, 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(VIEW_W / 2 + 200 + fk.curve * 58 - 3, GOAL_VIEW.gy + GOAL_VIEW.gh + 118, 6, 12);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(fk.msg, VIEW_W / 2, VIEW_H - 40);
  if (fk.phase === 'done') {
    ctx.fillStyle = '#facc15';
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`FINAL SCORE: ${s.total}`, VIEW_W / 2, 140);
  }
  drawButtons();
}

function render() {
  switch (app.screen) {
    case 'title': renderTitle(); break;
    case 'team': renderTeam(); break;
    case 'opp': renderOpp(); break;
    case 'cup': renderCup(); break;
    case 'league': renderLeague(); break;
    case 'match': renderMatch(); break;
    case 'result': renderResult(); break;
    case 'shootout': renderShootout(); break;
    case 'freekick': renderFreekick(); break;
    default: renderTitle();
  }
  if (app.showHelp) {
    drawHelpOverlay(ctx);
    drawButtons();
  }
}

// ---------- main loop ----------

let lastTs = 0;
let confettiTimer = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  app.time += dt;

  app.buttons = layoutButtons();
  app.clickedThisFrame = input.takeClick();
  app.buttonClickedThisFrame = false;
  if (app.clickedThisFrame) {
    sfx.ensure();
    for (const b of app.buttons) {
      if (hit(b, input.mouse.x, input.mouse.y)) {
        app.buttonClickedThisFrame = true;
        sfx.click();
        b.action();
        break;
      }
    }
  }
  if (input.takePause() && app.screen === 'match') app.paused = !app.paused;
  if (input.takeMute()) sfx.toggleMute();

  if (app.shotMode) {
    fx.update(dt);
    if (app.shotMode.confetti) {
      confettiTimer += dt;
      if (confettiTimer > 0.7) {
        confettiTimer = 0;
        const emitters = Array.isArray(app.shotMode.confetti) ? app.shotMode.confetti : [app.shotMode.confetti];
        for (const e of emitters) fx.confetti(e.x, e.y, e.colors);
      }
    }
    render();
    return;
  }

  if (app.screen === 'match') updateMatch(dt);
  else if (app.screen === 'shootout') updateShootout(dt);
  else if (app.screen === 'freekick') updateFreekick(dt);
  fx.update(dt);
  render();
}

// ---------- boot ----------

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const scene = buildShot(shot, seed);
  app.shotMode = scene;
  app.screen = scene.screen;
  if (scene.match) app.match = scene.match;
  if (scene.cup) app.cup = scene.cup;
  if (scene.shootout) {
    app.shootout = scene.shootout;
    app.playerIdx = scene.shootout.playerIdx || 0;
  }
  if (scene.league) {
    app.league = scene.league;
    app.mode = 'league';
    app.playerIdx = scene.league.playerIdx;
  }
  if (scene.confetti) {
    const emitters = Array.isArray(scene.confetti) ? scene.confetti : [scene.confetti];
    for (const e of emitters) fx.confetti(e.x, e.y, e.colors);
  }
}
requestAnimationFrame(frame);
