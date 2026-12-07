// Match simulation: a 5-a-side arcade match on a fixed-step clock. Pure logic —
// rendering and input live elsewhere, so the same step() drives the live game, the
// screenshot scenes and the node tests. Deterministic for a given seed and inputs.

import { BALL, CENTER, FORMATION, GOAL, KEEPER, MATCH, PITCH, PLAYER } from './config.js';
import { cpuDecide, keeperTarget } from './ai.js';
import { makeRandom, range } from './random.js';
import { PLAYER_NAMES } from './teams.js';

export const EV_GOAL = 1;
export const EV_SAVE = 2;
export const EV_END = 4;
export const EV_KICK = 8;
export const EV_WHISTLE = 16;
export const EV_TACKLE = 32;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

export class World {
  constructor({ home, away, difficulty, length = MATCH.lengths[1], seed = 1, humanTeam = 0 }) {
    this.teams = [home, away];
    this.difficulty = difficulty;
    this.length = length;
    this.humanTeam = humanTeam;
    this.random = makeRandom(seed);
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.ball = { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, owner: null, lastTouch: 0, spin: 0 };
    this.players = [];
    for (let team = 0; team < 2; team += 1) {
      const names = PLAYER_NAMES[this.teams[team].id] || PLAYER_NAMES.ember;
      FORMATION.forEach((slot, i) => {
        const fx = team === 0 ? slot.fx : 1 - slot.fx;
        const x = PITCH.x + fx * PITCH.width;
        const y = PITCH.y + slot.fy * PITCH.height;
        this.players.push({
          team, role: slot.role, name: names[i] || `P${i + 1}`,
          x, y, vx: 0, vy: 0, homeX: x, homeY: y,
          face: team === 0 ? 0 : Math.PI, cooldown: 0, stun: 0, runPhase: this.random() * 6.28,
        });
      });
    }
    this.score = [0, 0];
    this.shots = [0, 0];
    this.elapsed = 0;
    this.phase = 'kickoff';
    this.phaseT = MATCH.kickoffPause;
    this.kickoffTeam = 0;
    this.controlled = this.nearestOutfield(0, CENTER.x, CENTER.y);
    this.power = 0;
    this.charging = false;
    this.banner = '';
    this.bannerT = 0;
    this.lastScorer = null;
    this.scorers = [];
    this.placeKickoff(0);
  }

  /** Match clock in displayed minutes (0..90+). */
  clockMinutes() {
    return Math.min(90, Math.floor((this.elapsed / this.length) * 90));
  }

  goalX(team) { return team === 0 ? PITCH.x : PITCH.x + PITCH.width; } // goal this team defends
  attackX(team) { return team === 0 ? PITCH.x + PITCH.width : PITCH.x; } // goal this team attacks

  nearestOutfield(team, x, y) {
    let best = null; let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  placeKickoff(team) {
    for (const p of this.players) { p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.stun = 0; }
    this.ball.x = CENTER.x; this.ball.y = CENTER.y; this.ball.vx = 0; this.ball.vy = 0;
    const taker = this.players.find((p) => p.team === team && p.role === 'FW');
    taker.x = CENTER.x - (team === 0 ? 16 : -16); taker.y = CENTER.y;
    this.ball.owner = taker;
    this.ball.lastTouch = team;
    if (team === this.humanTeam) this.controlled = taker;
    this.power = 0; this.charging = false;
  }

  placeOut(kind, team) {
    // kind: 'throw' | 'corner' | 'goalkick' — ball handed to `team` at a fair spot.
    const b = this.ball;
    b.vx = 0; b.vy = 0;
    if (kind === 'throw') {
      b.y = clamp(b.y, PITCH.y + 14, PITCH.y + PITCH.height - 14);
      b.x = clamp(b.x, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    } else if (kind === 'corner') {
      const gx = this.attackX(team);
      b.x = gx + (team === 0 ? -16 : 16);
      b.y = b.y < CENTER.y ? PITCH.y + 16 : PITCH.y + PITCH.height - 16;
    } else {
      b.x = this.goalX(team) + (team === 0 ? 44 : -44);
      b.y = CENTER.y;
    }
    const taker = this.nearestOutfield(team, b.x, b.y);
    taker.x = b.x - (team === 0 ? 14 : -14); taker.y = b.y;
    b.owner = taker; b.lastTouch = team;
    if (team === this.humanTeam) this.controlled = taker;
    this.phase = 'out'; this.phaseT = MATCH.outPause;
    this.banner = kind === 'corner' ? 'CORNER' : kind === 'goalkick' ? 'GOAL KICK' : 'THROW-IN';
    this.bannerT = MATCH.outPause;
  }

  kick(player, angle, speed, loft = 0) {
    const b = this.ball;
    b.owner = null;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.lastTouch = player.team;
    b.spin = loft;
    player.cooldown = 0.22;
    return EV_KICK;
  }

  passTo(player, target) {
    const angle = Math.atan2(target.y - player.y, target.x - player.x);
    const d = dist(player.x, player.y, target.x, target.y);
    return this.kick(player, angle, clamp(d * 1.9, 220, 480));
  }

  shoot(player, power, aimY) {
    const gx = this.attackX(player.team);
    const gy = CENTER.y + aimY * (GOAL.halfWidth - 8);
    const angle = Math.atan2(gy - player.y, gx - player.x);
    const rating = this.teams[player.team].shot / 100;
    const speed = (560 + power * 560) * (0.84 + rating * 0.3);
    this.shots[player.team] += 1;
    const events = this.kick(player, angle, speed, power);
    // The keeper's read of this shot is fixed at the strike: a per-shot error,
    // larger for harder, better-placed shots and weaker keepers.
    const placement = Math.abs(aimY);
    this.ball.keeperErr = (this.random() * 2 - 1)
      * (1.15 - this.difficulty.keeper) * 110 * (0.55 + placement * 0.75) * Math.min(1.5, speed / 760);
    return events;
  }

  step(dt, input) {
    let events = 0;
    if (this.bannerT > 0) this.bannerT -= dt;
    if (this.phase === 'end') return 0;

    if (this.phase === 'kickoff' || this.phase === 'goal' || this.phase === 'out') {
      if (this.phase !== 'kickoff') {
        this.elapsed += dt;
        if (this.elapsed >= this.length) {
          this.phase = 'end';
          this.banner = 'FULL TIME';
          return EV_END | EV_WHISTLE;
        }
      }
      this.phaseT -= dt;
      this.idlePlayers(dt);
      if (this.phaseT <= 0) {
        if (this.phase === 'goal') this.placeKickoff(1 - this.lastScorer.team);
        this.phase = 'play';
        events |= EV_WHISTLE;
      }
      return events;
    }

    this.elapsed += dt;
    if (this.elapsed >= this.length) {
      this.phase = 'end';
      this.banner = 'FULL TIME';
      return EV_END | EV_WHISTLE;
    }

    events |= this.updateHuman(dt, input);
    events |= this.updateCpu(dt);
    events |= this.updateBall(dt);
    this.updatePossession(dt);
    for (const p of this.players) {
      if (p.cooldown > 0) p.cooldown -= dt;
      if (p.stun > 0) p.stun -= dt;
      p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.045;
    }
    return events;
  }

  idlePlayers(dt) {
    for (const p of this.players) {
      const dx = p.homeX - p.x; const dy = p.homeY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) { p.vx = (dx / d) * PLAYER.speed * 0.5; p.vy = (dy / d) * PLAYER.speed * 0.5; }
      else { p.vx = 0; p.vy = 0; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.045;
    }
    if (this.ball.owner) this.dribbleBall(this.ball.owner);
  }

  movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x; const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) { p.vx = 0; p.vy = 0; return; }
    const pace = 0.86 + (this.teams[p.team].pace / 100) * 0.28;
    const v = Math.min(speed * pace, d / Math.max(dt, 0.001));
    p.vx = (dx / d) * v; p.vy = (dy / d) * v;
    p.face = Math.atan2(dy, dx);
    p.x = clamp(p.x + p.vx * dt, PITCH.x - 6, PITCH.x + PITCH.width + 6);
    p.y = clamp(p.y + p.vy * dt, PITCH.y - 6, PITCH.y + PITCH.height + 6);
  }

  updateHuman(dt, input) {
    let events = 0;
    const team = this.humanTeam;
    // Auto-switch to the nearest outfielder when defending a loose ball.
    if (input.switchPressed) {
      this.controlled = this.nearestOutfield(team, this.ball.x, this.ball.y);
    } else if (!this.ball.owner || this.ball.owner.team !== team) {
      const near = this.nearestOutfield(team, this.ball.x, this.ball.y);
      if (near && dist(near.x, near.y, this.ball.x, this.ball.y) < dist(this.controlled.x, this.controlled.y, this.ball.x, this.ball.y) - 60) {
        this.controlled = near;
      }
    }
    const p = this.controlled;
    const speed = input.sprint ? PLAYER.sprintSpeed : PLAYER.speed;
    const mag = Math.hypot(input.moveX, input.moveY);
    if (mag > 0.1) {
      this.movePlayer(p, p.x + input.moveX * 60, p.y + input.moveY * 60, speed, dt);
    } else { p.vx = 0; p.vy = 0; }

    const hasBall = this.ball.owner === p;
    if (hasBall) {
      if (input.shootHeld) {
        this.charging = true;
        this.power = clamp(this.power + dt * 1.7, 0, 1);
      } else if (this.charging) {
        this.charging = false;
        const aimY = clamp(input.moveY, -1, 1);
        events |= this.shoot(p, Math.max(this.power, 0.25), aimY);
        this.power = 0;
      } else if (input.passPressed) {
        const target = this.bestPassTarget(p, input);
        if (target) { events |= this.passTo(p, target); this.controlled = target; }
      }
    } else if (input.passPressed) {
      events |= this.tryTackle(p);
    }

    // Human teammates: hold shape, make runs when we have the ball.
    for (const mate of this.players) {
      if (mate.team !== team || mate === p) continue;
      if (mate.role === 'GK') { this.moveKeeper(mate, dt); continue; }
      let tx = mate.homeX; let ty = mate.homeY;
      if (this.ball.owner && this.ball.owner.team === team) {
        tx += (team === 0 ? 90 : -90); // push up in possession
      } else if (!this.ball.owner) {
        const near = this.nearestOutfield(team, this.ball.x, this.ball.y);
        if (mate === near) { tx = this.ball.x; ty = this.ball.y; }
      } else {
        // Nearest teammate presses the carrier and tackles in range; the rest drop.
        const presser = this.nearestOutfield(team, this.ball.x, this.ball.y);
        if (mate === presser && mate !== p) {
          tx = this.ball.x; ty = this.ball.y;
          if (Math.hypot(mate.x - this.ball.x, mate.y - this.ball.y) < 38) events |= this.tryTackle(mate);
        } else {
          tx = mate.homeX * 0.7 + this.ball.x * 0.3;
          ty = mate.homeY * 0.7 + this.ball.y * 0.3;
        }
      }
      this.movePlayer(mate, tx, ty, PLAYER.speed * 0.95, dt);
    }
    return events;
  }

  bestPassTarget(p, input) {
    let best = null; let bestScore = -Infinity;
    for (const mate of this.players) {
      if (mate.team !== p.team || mate === p || mate.role === 'GK') continue;
      const dx = mate.x - p.x; const dy = mate.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) continue;
      let score = -d * 0.4;
      score += (input.moveX * dx + input.moveY * dy) * 1.6; // favour the held direction
      score += (p.team === 0 ? dx : -dx) * 0.5; // favour forward
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  tryTackle(p) {
    const owner = this.ball.owner;
    if (!owner || owner.team === p.team || p.cooldown > 0) return 0;
    if (dist(p.x, p.y, owner.x, owner.y) > PLAYER.tackleRange) return 0;
    p.cooldown = 0.5;
    const defence = this.teams[p.team].defence / 100;
    if (this.random() < 0.24 + defence * 0.22) {
      owner.stun = 0.45;
      this.ball.owner = p;
      this.ball.lastTouch = p.team;
      this.controlled = p;
      return EV_TACKLE;
    }
    p.stun = 0.3;
    return 0;
  }

  moveKeeper(gk, dt) {
    const t = keeperTarget(this, gk);
    this.movePlayer(gk, t.x, t.y, t.speed, dt);
  }

  updateCpu(dt) {
    let events = 0;
    const team = 1 - this.humanTeam;
    for (const p of this.players) {
      if (p.team !== team) continue;
      if (p.role === 'GK') { this.moveKeeper(p, dt); continue; }
      const decision = cpuDecide(this, p);
      this.movePlayer(p, decision.tx, decision.ty, decision.speed, dt);
      if (this.ball.owner === p && p.cooldown <= 0) {
        if (decision.action === 'shoot') {
          const aimY = range(this.random, -0.9, 0.9) * (1.25 - this.difficulty.cpuShot * 0.5);
          events |= this.shoot(p, clamp(decision.power, 0.3, 1), clamp(aimY, -1.15, 1.15));
          p.cooldown = 1.1;
        } else if (decision.action === 'pass') {
          const target = this.bestPassTarget(p, { moveX: team === 0 ? 1 : -1, moveY: range(this.random, -0.6, 0.6) });
          if (target) events |= this.passTo(p, target);
        }
      } else if (this.ball.owner && this.ball.owner.team === this.humanTeam && decision.action === 'tackle') {
        events |= this.tryTackle(p);
      }
    }
    return events;
  }

  dribbleBall(owner) {
    const b = this.ball;
    const ahead = PLAYER.radius + BALL.radius + 3;
    b.x = owner.x + Math.cos(owner.face) * ahead;
    b.y = owner.y + Math.sin(owner.face) * ahead;
    b.vx = owner.vx; b.vy = owner.vy;
  }

  updatePossession(dt) {
    const b = this.ball;
    if (b.owner) { this.dribbleBall(b.owner); return; }
    const speed = Math.hypot(b.vx, b.vy);
    for (const p of this.players) {
      if (p.cooldown > 0 || p.stun > 0) continue;
      const reach = p.role === 'GK' ? KEEPER.reach - 6 : PLAYER.kickRange;
      if (dist(p.x, p.y, b.x, b.y) > reach) continue;
      if (p.role === 'GK') {
        // Keeper collects slow balls, parries fast ones away from goal.
        if (speed < 300) {
          b.owner = p; b.lastTouch = p.team;
          if (p.team === this.humanTeam) { /* keeper auto-distributes */ }
          setTimeoutSafe(() => {}, 0);
          this.keeperDistribute(p);
        } else {
          const away = Math.atan2(b.y - CENTER.y, (p.team === 0 ? 1 : -1) * 240);
          b.vx = Math.cos(away) * speed * 0.45;
          b.vy = Math.sin(away) * speed * 0.45;
          b.lastTouch = p.team;
          p.cooldown = 0.4;
          this.banner = 'SAVED!'; this.bannerT = 0.9;
        }
        return;
      }
      if (speed < 380) {
        b.owner = p; b.lastTouch = p.team;
        if (p.team === this.humanTeam) this.controlled = p;
        return;
      }
      // A fast ball only deflects off a body directly in its path; otherwise it
      // flies past the outstretched leg. A lofted shot (charged strike, spin > 0.45)
      // rises over legs entirely — only a point-blank body stops it.
      if (b.spin > 0.45 && dist(p.x, p.y, b.x, b.y) >= 8) continue;
      if (dist(p.x, p.y, b.x, b.y) < 12) {
        b.vx *= -0.35; b.vy *= 0.6; b.lastTouch = p.team; p.cooldown = 0.25;
        return;
      }
      continue;
    }
  }

  keeperDistribute(gk) {
    const target = this.bestPassTarget(gk, { moveX: gk.team === 0 ? 1 : -1, moveY: range(this.random, -0.5, 0.5) });
    if (target) this.passTo(gk, target);
  }

  updateBall(dt) {
    const b = this.ball;
    if (b.owner) return 0;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const decay = Math.exp(-BALL.friction * dt * 1.05);
    b.vx *= decay; b.vy *= decay;
    b.spin = Math.max(0, b.spin - dt * 0.35);
    if (Math.hypot(b.vx, b.vy) < BALL.restSpeed) { b.vx = 0; b.vy = 0; }

    const inMouth = Math.abs(b.y - CENTER.y) < GOAL.halfWidth;
    // Goals.
    if (b.x < PITCH.x - GOAL.depth * 0.4 && inMouth) return this.goal(1);
    if (b.x > PITCH.x + PITCH.width + GOAL.depth * 0.4 && inMouth) return this.goal(0);
    // Sidelines: throw-in to the other team.
    if (b.y < PITCH.y - 4 || b.y > PITCH.y + PITCH.height + 4) {
      this.placeOut('throw', 1 - b.lastTouch);
      return EV_WHISTLE;
    }
    // Goal lines outside the mouth: corner or goal kick.
    if (b.x < PITCH.x - 4) {
      this.placeOut(b.lastTouch === 0 ? 'corner' : 'goalkick', b.lastTouch === 0 ? 1 : 0);
      return EV_WHISTLE;
    }
    if (b.x > PITCH.x + PITCH.width + 4) {
      this.placeOut(b.lastTouch === 1 ? 'corner' : 'goalkick', b.lastTouch === 1 ? 0 : 1);
      return EV_WHISTLE;
    }
    // Posts: bounce off the goal frame edges.
    for (const gx of [PITCH.x, PITCH.x + PITCH.width]) {
      for (const gy of [CENTER.y - GOAL.halfWidth, CENTER.y + GOAL.halfWidth]) {
        if (dist(b.x, b.y, gx, gy) < BALL.radius + 3) {
          b.vx = -b.vx * 0.7; b.vy = (b.y - gy) * 6;
          this.banner = 'OFF THE POST!'; this.bannerT = 0.9;
        }
      }
    }
    return 0;
  }

  goal(team) {
    this.score[team] += 1;
    const scorer = this.players
      .filter((p) => p.team === team && p.role !== 'GK')
      .sort((a, b2) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b2.x, b2.y, this.ball.x, this.ball.y))[0];
    this.lastScorer = scorer;
    this.scorers.push({ team, name: scorer.name, minute: this.clockMinutes() });
    this.phase = 'goal';
    this.phaseT = MATCH.goalPause;
    this.banner = team === this.humanTeam ? 'GOAL!' : 'GOAL';
    this.bannerT = MATCH.goalPause;
    this.ball.owner = null; this.ball.vx = 0; this.ball.vy = 0;
    return EV_GOAL | EV_WHISTLE;
  }

  winner() {
    if (this.score[0] === this.score[1]) return -1;
    return this.score[0] > this.score[1] ? 0 : 1;
  }
}

function setTimeoutSafe(fn, ms) { /* sim stays synchronous; placeholder for clarity */ }
