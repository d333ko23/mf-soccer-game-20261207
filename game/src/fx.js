// Juice: particles (confetti, grass spray, ball trail), screen shake and floating
// score popups. Pure canvas drawing helpers fed by the render loop.

export class Particles {
  constructor() {
    this.items = [];
  }

  burst(x, y, { count = 40, colors = ['#ffd23f', '#ffffff', '#5df2b8'], speed = 320, gravity = 500, life = 1.1, size = 5 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.items.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 120,
        gravity, life: life * (0.6 + Math.random() * 0.7), age: 0,
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[i % colors.length],
        spin: Math.random() * 10 - 5, angle: Math.random() * 6.28, rect: Math.random() < 0.6,
      });
    }
  }

  confettiRain(width, colors) {
    // Denser rain so a goal celebration reads clearly even in a single frame.
    for (let i = 0; i < 130; i += 1) {
      this.items.push({
        x: Math.random() * width, y: -10 - Math.random() * 160,
        vx: Math.random() * 60 - 30, vy: 60 + Math.random() * 140,
        gravity: 30, life: 2.6, age: 0, size: 4 + Math.random() * 5,
        color: colors[i % colors.length], spin: Math.random() * 12 - 6, angle: Math.random() * 6.28, rect: true,
      });
    }
  }

  step(dt) {
    for (const p of this.items) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }
    this.items = this.items.filter((p) => p.age < p.life);
  }

  draw(ctx) {
    for (const p of this.items) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      if (p.rect) ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, 6.29); ctx.fill(); }
      ctx.restore();
    }
  }
}

export class Popups {
  constructor() { this.items = []; }

  add(x, y, text, color = '#ffd23f') {
    this.items.push({ x, y, text, color, age: 0, life: 1.3 });
  }

  step(dt) {
    for (const p of this.items) { p.age += dt; p.y -= 42 * dt; }
    this.items = this.items.filter((p) => p.age < p.life);
  }

  draw(ctx) {
    ctx.save();
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const p of this.items) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,10,24,0.85)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }
}

export class Shake {
  constructor() { this.amount = 0; }
  kick(amount) { this.amount = Math.max(this.amount, amount); }
  step(dt) { this.amount = Math.max(0, this.amount - dt * 26); }
  offset() {
    if (this.amount <= 0) return { x: 0, y: 0 };
    return { x: (Math.random() - 0.5) * this.amount, y: (Math.random() - 0.5) * this.amount };
  }
}
