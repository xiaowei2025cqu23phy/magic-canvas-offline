import { TAU, dot, halo, flare, flower } from './light.js';
import { THEMES } from './styles.js';

// Pre-render one small atlas per palette on demand. Even a full pool then needs
// one image blit per particle instead of gradients and Bézier paths on every frame.
const CELL = 64;
const RADIUS = 12;

function makeAtlas(theme) {
  const { colors } = THEMES[theme];
  const canvas = document.createElement('canvas');
  canvas.width = colors.length * CELL;
  canvas.height = 3 * CELL;
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, color] of colors.entries()) {
    const x = (i + 0.5) * CELL;
    halo(ctx, x, CELL / 2, RADIUS * 1.7, color, 0.38);
    dot(ctx, x, CELL / 2, RADIUS * 0.36, color);
    flare(ctx, x, CELL * 1.5, RADIUS, color);
    flower(ctx, x, CELL * 2.5, RADIUS, color, 0);
  }
  return canvas;
}

// Active particles occupy the prefix. Returning one to the pool swaps in the last
// particle, avoiding allocations and array shifts in the animation loop.
export class Particles {
  atlases = [];

  constructor(capacity = 1100) {
    this.pool = Array.from({ length: capacity }, () => ({}));
    this.clear();
  }

  clear() {
    this.count = 0;
    this.rings = [];
  }

  emit(x, y, style, burst = false, pinch = false) {
    const colors = THEMES[style.theme].colors;
    const count = Math.ceil(style.density * (burst ? 0.56 : pinch ? 0.095 : 0.035));
    if (burst) {
      this.rings.push({ x, y, color: colors[pinch ? 4 : 0], radius: style.size * 3, age: 0 });
      if (this.rings.length > 16) this.rings.shift();
    }
    for (let i = 0; i < count && this.count < this.pool.length; i++) {
      const p = this.pool[this.count++];
      const angle = Math.random() * TAU;
      const speed = (0.23 + Math.random()) * style.size * (burst ? 11 : 2.7);
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.age = 0;
      p.duration = (burst ? 0.76 : 0.36) + Math.random() * 0.63;
      p.radius = (burst ? 2.5 : 1.1) + Math.random() * (burst ? 5.4 : 3.6);
      p.theme = style.theme;
      p.column = i % colors.length;
      p.shape = burst ? i % 3 : style.brush === 1 ? 2 : i % 2;
      p.fall = burst ? 212 : 44;
    }
  }

  paint(ctx, dt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const friction = Math.exp(-2.31 * dt);
    for (let i = this.count - 1; i >= 0; i--) {
      const p = this.pool[i];
      p.age += dt;
      const life = 1 - p.age / p.duration;
      if (life <= 0) {
        this.count--;
        this.pool[i] = this.pool[this.count];
        this.pool[this.count] = p;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.fall * dt;
      p.vx *= friction;
      p.vy *= friction;
      const size = p.radius * (0.44 + 0.56 * life);
      const atlas = (this.atlases[p.theme] ??= makeAtlas(p.theme));
      const side = (size * CELL) / RADIUS;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.shape) ctx.rotate(p.shape === 2 ? p.age * 3 : p.age);
      ctx.globalAlpha = life;
      ctx.drawImage(
        atlas,
        p.column * CELL,
        p.shape * CELL,
        CELL,
        CELL,
        -side / 2,
        -side / 2,
        side,
        side,
      );
      ctx.restore();
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.age += dt;
      const life = 1 - ring.age / 0.52;
      if (life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      ctx.lineWidth = 0.8 + life * 1.85;
      ctx.globalAlpha = 0.72 * life * life;
      ctx.strokeStyle = ring.color;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1 - life ** 3), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}
