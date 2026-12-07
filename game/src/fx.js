// Lightweight canvas particles: goal confetti, kick puffs, tackle dust and
// a soft ball trail. Purely cosmetic; driven by the render loop.

const MAX_PARTICLES = 420;

export class Fx {
  constructor() {
    this.parts = [];
  }

  spawn(x, y, opts) {
    const {
      count = 12, colors = ['#ffffff'], speed = 160, life = 0.8,
      size = 4, gravity = 0, spread = Math.PI * 2, angle = -Math.PI / 2,
    } = opts || {};
    for (let i = 0; i < count; i++) {
      if (this.parts.length >= MAX_PARTICLES) break;
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.parts.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.7),
        age: 0,
        size: size * (0.6 + Math.random() * 0.9),
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity,
        spin: (Math.random() - 0.5) * 9,
        rot: Math.random() * Math.PI,
        rect: Math.random() < 0.55,
      });
    }
  }

  confetti(x, y, colors) {
    this.spawn(x, y, { count: 90, colors, speed: 330, life: 1.6, size: 6, gravity: 300, spread: Math.PI * 1.1 });
    this.spawn(x, y - 30, { count: 40, colors, speed: 210, life: 1.3, size: 5, gravity: 260 });
  }

  // Confetti raining across a wide band (a goalmouth plus the stands).
  confettiRain(x, y, width, colors) {
    for (let i = 0; i < 7; i++) {
      this.spawn(x + (width / 7) * i + Math.random() * 30, y + Math.random() * 20, {
        count: 16, colors, speed: 150, life: 1.9, size: 5, gravity: 240,
      });
    }
  }

  puff(x, y) {
    this.spawn(x, y, { count: 8, colors: ['rgba(255,255,255,0.75)', 'rgba(220,240,220,0.6)'], speed: 70, life: 0.45, size: 5 });
  }

  burst(x, y, color) {
    this.spawn(x, y, { count: 16, colors: [color, '#ffffff'], speed: 190, life: 0.6, size: 4, gravity: 120 });
  }

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= 1 - dt * 1.4;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
  }

  draw(ctx) {
    for (const p of this.parts) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.rect) ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
