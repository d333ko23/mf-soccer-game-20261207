// Set-piece challenges: penalty shootout and free-kick target practice. Both are
// mouse-aimed: move to place the target, hold to charge power, release to strike.
// The keeper reads the shot with a reaction delay scaled by difficulty; free kicks
// must clear a jumping wall and can hit bonus target rings in the top corners.

import { PENALTY, FREEKICK } from './config.js';
import { makeRandom, range } from './random.js';

export const GOAL_VIEW = { x: 340, y: 150, width: 600, height: 300 };

export class PenaltyShootout {
  constructor({ difficulty, seed = 1 }) {
    this.difficulty = difficulty;
    this.random = makeRandom(seed * 7919 + 13);
    this.round = 0; // kicks taken by the player
    this.playerScore = 0;
    this.cpuScore = 0;
    this.history = []; // 'goal' | 'saved' | 'miss' for player, then cpu
    this.phase = 'aim'; // aim | flight | result | cpu-aim | cpu-flight | end
    this.phaseT = 0;
    this.aim = { x: 0.5, y: 0.45 };
    this.power = 0;
    this.charging = false;
    this.ball = { x: 0.5, y: 0.92, tx: 0.5, ty: 0.45, t: 0 };
    this.keeper = { x: 0.5, diveX: 0.5, diveY: 0.55, t: 0 };
    this.lastResult = '';
    this.winner = null;
  }

  get kicksLeft() { return PENALTY.rounds - this.round; }

  /** Early decision: can the trailing side still catch up? */
  decided() {
    if (this.round >= PENALTY.rounds && this.history.length % 2 === 0) return this.playerScore !== this.cpuScore;
    const left = this.kicksLeft;
    return Math.abs(this.playerScore - this.cpuScore) > left;
  }

  strike() {
    const spread = this.power > 0.85 ? 0.09 : 0.03; // overpowering sprays the shot
    const tx = this.aim.x + range(this.random, -spread, spread);
    const ty = this.aim.y + range(this.random, -spread, spread) * 0.7;
    this.ball = { x: 0.5, y: 0.92, tx, ty, t: 0 };
    // Keeper guesses: better difficulty reads the true target more often.
    const reads = this.random() < this.difficulty.keeper * 0.72;
    const guessX = reads ? tx + range(this.random, -0.12, 0.12) : range(this.random, 0.08, 0.92);
    const guessY = reads ? ty + range(this.random, -0.12, 0.12) : range(this.random, 0.15, 0.8);
    this.keeper = { x: 0.5, diveX: guessX, diveY: guessY, t: 0 };
    this.phase = 'flight';
    this.phaseT = 0.55;
  }

  resolveShot(byPlayer) {
    const { tx, ty } = this.ball;
    const onTarget = tx > 0.02 && tx < 0.98 && ty > 0.04 && ty < 0.96;
    if (!onTarget) return 'miss';
    const reach = byPlayer ? 0.16 : 0.19; // the player's keeper (CPU shots) reaches a touch more
    const d = Math.hypot(this.keeper.diveX - tx, (this.keeper.diveY - ty) * 1.4);
    const cornerBonus = Math.abs(tx - 0.5) > 0.38 && ty < 0.3 ? 0.05 : 0;
    return d < reach - cornerBonus ? 'saved' : 'goal';
  }

  cpuStrike() {
    const corner = this.random() < 0.62;
    const tx = corner ? (this.random() < 0.5 ? range(this.random, 0.05, 0.2) : range(this.random, 0.8, 0.95)) : range(this.random, 0.3, 0.7);
    const ty = corner ? range(this.random, 0.08, 0.35) : range(this.random, 0.3, 0.7);
    this.ball = { x: 0.5, y: 0.92, tx, ty, t: 0 };
    this.keeper = { x: 0.5, diveX: this.aim.x, diveY: this.aim.y, t: 0 };
    this.phase = 'cpu-flight';
    this.phaseT = 0.55;
  }

  step(dt, input) {
    this.phaseT -= dt;
    if (this.phase === 'aim') {
      this.aim.x = input.aimX; this.aim.y = input.aimY;
      if (input.shootHeld) { this.charging = true; this.power = Math.min(1, this.power + dt * 1.6); }
      else if (this.charging) { this.charging = false; this.strike(); this.power = 0; }
    } else if (this.phase === 'flight' || this.phase === 'cpu-flight') {
      const t = 1 - Math.max(0, this.phaseT) / 0.55;
      this.ball.t = t;
      this.keeper.t = Math.min(1, t * 1.25);
      this.keeper.x = 0.5 + (this.keeper.diveX - 0.5) * this.keeper.t;
      if (this.phaseT <= 0) {
        const byPlayer = this.phase === 'flight';
        const result = this.resolveShot(byPlayer);
        this.history.push(result);
        if (byPlayer) { this.round += 1; if (result === 'goal') this.playerScore += 1; }
        else if (result === 'goal') this.cpuScore += 1;
        this.lastResult = result;
        this.phase = 'result';
        this.phaseT = 1.15;
        return result === 'goal' ? 'goal' : result;
      }
    } else if (this.phase === 'result') {
      if (this.phaseT <= 0) {
        if (this.decided() || (this.round >= PENALTY.rounds && this.history.length % 2 === 0 && this.playerScore !== this.cpuScore)) {
          this.phase = 'end';
          this.winner = this.playerScore > this.cpuScore ? 'player' : 'cpu';
        } else if (this.history.length % 2 === 1) {
          this.phase = 'cpu-aim'; this.phaseT = 0.8;
        } else {
          this.phase = 'aim';
        }
      }
    } else if (this.phase === 'cpu-aim') {
      this.aim.x = input.aimX; this.aim.y = input.aimY; // player picks the dive
      if (this.phaseT <= 0) this.cpuStrike();
    }
    return '';
  }
}

export class FreeKickChallenge {
  constructor({ difficulty, seed = 1 }) {
    this.difficulty = difficulty;
    this.random = makeRandom(seed * 104729 + 7);
    this.round = 0;
    this.score = 0;
    this.phase = 'aim'; // aim | flight | result | end
    this.phaseT = 0;
    this.aim = { x: 0.72, y: 0.22 };
    this.power = 0;
    this.charging = false;
    this.ball = { x: 0.5, y: 0.94, tx: 0.72, ty: 0.22, t: 0 };
    this.keeper = { x: 0.5, diveX: 0.5, diveY: 0.5, t: 0 };
    this.wallX = 0.42;
    this.lastResult = '';
    this.lastPoints = 0;
    this.newRound();
  }

  newRound() {
    this.wallX = range(this.random, 0.3, 0.62);
    this.ball = { x: 0.5, y: 0.94, tx: 0.72, ty: 0.22, t: 0 };
    this.keeper = { x: 0.5, diveX: 0.5, diveY: 0.5, t: 0 };
    this.phase = 'aim';
  }

  strike() {
    const spread = this.power > 0.85 ? 0.1 : 0.035;
    const tx = this.aim.x + range(this.random, -spread, spread);
    const ty = this.aim.y + range(this.random, -spread, spread) * 0.7;
    this.ball = { x: 0.5, y: 0.94, tx, ty, t: 0 };
    const reads = this.random() < this.difficulty.keeper * 0.66;
    this.keeper = {
      x: 0.5,
      diveX: reads ? tx + range(this.random, -0.13, 0.13) : range(this.random, 0.1, 0.9),
      diveY: reads ? ty + range(this.random, -0.13, 0.13) : range(this.random, 0.15, 0.75),
      t: 0,
    };
    this.phase = 'flight';
    this.phaseT = 0.7;
  }

  resolve() {
    const { tx, ty } = this.ball;
    // The wall blocks low shots through its span unless the ball is curled high.
    const throughWall = Math.abs(tx - this.wallX) < 0.14 && ty > 0.42;
    if (throughWall) return { result: 'wall', points: 0 };
    const onTarget = tx > 0.02 && tx < 0.98 && ty > 0.04 && ty < 0.96;
    if (!onTarget) return { result: 'miss', points: 0 };
    const d = Math.hypot(this.keeper.diveX - tx, (this.keeper.diveY - ty) * 1.4);
    if (d < 0.15) return { result: 'saved', points: 0 };
    // Bonus rings in the top corners.
    const ringL = Math.hypot(tx - 0.1, ty - 0.14) < 0.09;
    const ringR = Math.hypot(tx - 0.9, ty - 0.14) < 0.09;
    if (ringL || ringR) return { result: 'ring', points: 300 };
    const corner = Math.abs(tx - 0.5) > 0.36 && ty < 0.32;
    return { result: 'goal', points: corner ? 200 : 100 };
  }

  step(dt, input) {
    this.phaseT -= dt;
    if (this.phase === 'aim') {
      this.aim.x = input.aimX; this.aim.y = input.aimY;
      if (input.shootHeld) { this.charging = true; this.power = Math.min(1, this.power + dt * 1.6); }
      else if (this.charging) { this.charging = false; this.strike(); this.power = 0; }
    } else if (this.phase === 'flight') {
      const t = 1 - Math.max(0, this.phaseT) / 0.7;
      this.ball.t = t;
      this.keeper.t = Math.min(1, t * 1.2);
      this.keeper.x = 0.5 + (this.keeper.diveX - 0.5) * this.keeper.t;
      if (this.phaseT <= 0) {
        const { result, points } = this.resolve();
        this.lastResult = result;
        this.lastPoints = points;
        this.score += points;
        this.round += 1;
        this.phase = 'result';
        this.phaseT = 1.1;
        return result;
      }
    } else if (this.phase === 'result') {
      if (this.phaseT <= 0) {
        if (this.round >= FREEKICK.rounds) this.phase = 'end';
        else this.newRound();
      }
    }
    return '';
  }
}
