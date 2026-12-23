import { TAU, clamp, dot, flare, flower, halo, mix, randomSource, thread } from './light.js';
import { THEMES } from './styles.js';

const palettes = THEMES.map(({ colors }) => {
  const table = [];
  for (let i = 1; i < colors.length; i++) {
    const from = parseInt(colors[i - 1].slice(1), 16);
    const to = parseInt(colors[i].slice(1), 16);
    for (let j = 0; j < 16; j++) {
      let rgb = 0;
      for (const shift of [16, 8, 0]) {
        rgb = (rgb << 8) | Math.round(mix((from >> shift) & 255, (to >> shift) & 255, j / 16));
      }
      table.push('#' + rgb.toString(16).padStart(6, '0'));
    }
  }
  return table.concat(table.slice().reverse());
});

// Repeat one sample under canvas transforms. Reusing its seed keeps the dust mirrored too.
export function repeat(ctx, { width, height, style }, draw) {
  draw();
  for (let i = 1; i < style.symmetry; i++) {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    if (style.symmetry === 2) ctx.scale(-1, 1);
    else ctx.rotate((TAU * i) / style.symmetry);
    ctx.translate(-width / 2, -height / 2);
    draw();
    ctx.restore();
  }
}

function blossom(ctx, x, y, size, colors, random, burst) {
  const r = size * (burst ? 1.9 : 1.24);
  const color = colors[burst ? 4 : 2];
  halo(ctx, x, y, r * 1.65, color, 0.38);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const d = r * (0.85 + random() * 0.55);
    const end = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    thread(ctx, [x, y], end, colors[i % 5], 1, 0.39);
    if (i % 2 === 0) flare(ctx, ...end, r * (0.08 + random() * 0.13), colors[i % 5]);
    else flower(ctx, ...end, r * 0.13, colors[i % 5], a);
  }
  for (let i = 0; i < 97; i++) {
    const a = random() * TAU;
    const d = (0.41 + random() ** 1.8) * r;
    dot(
      ctx,
      x + d * Math.cos(a),
      y + d * Math.sin(a),
      random() * 1.17 + 0.2,
      colors[i % 5],
      random() * 0.79 + 0.2,
    );
  }
  flower(ctx, x, y, r * 0.57, color, random() * TAU);
  flare(ctx, x, y, r * 0.3, colors[1]);
}

function stars(ctx, p, prev, random, density) {
  const { x, y, r, color, angle, t } = p;
  halo(ctx, x, y, r * 0.85, color, 0.092);
  if (prev) {
    for (let i = -1; i <= 1; i++) {
      thread(
        ctx,
        offset(prev, i * 0.15 * Math.sin(prev.t * 0.9)),
        offset(p, i * 0.15 * Math.sin(t * 0.9)),
        color,
        i ? 0.65 : 1.22,
        i ? 0.37 : 0.85,
      );
    }
  }
  for (let i = 0; i < 9 * density; i++) {
    const d = (random() - 0.5) * (random() + 0.25) * r * 1.64;
    const a = angle + (random() - 0.5) * 1.4;
    const px = x + Math.sin(a) * d,
      py = y - Math.cos(a) * d;
    const radius = (0.34 + random() ** 4 * 1.76) * Math.sqrt(r / 29);
    dot(ctx, px, py, radius, random() > 0.85 ? '#fff6c2' : color, 0.3 + random() * 0.7);
    if (radius > 1.5) halo(ctx, px, py, 6, color, 0.37);
  }
  if (random() < 0.3 * density) {
    flare(
      ctx,
      x + (random() - 0.5) * r,
      y + (random() - 0.5) * r,
      r * (0.08 + random() * 0.23),
      color,
      0.92,
      angle * 0.17,
    );
  }
}

function flowers(ctx, p, prev, random, density) {
  const { x, y, r, color, angle, i } = p;
  if (prev) {
    thread(
      ctx,
      offset(prev, 0.16 * Math.sin(prev.t)),
      offset(p, 0.16 * Math.sin(p.t)),
      color,
      1.3,
      0.8,
    );
    thread(ctx, prev.xy, p.xy, '#ffdbb9', 0.62, 0.62);
  }
  if (i % Math.round(11 - density * 6) === 0) {
    const [px, py] = offset(p, (random() - 0.5) * 0.48);
    flower(ctx, px, py, r * (0.22 + random() * 0.26), color, angle + random() * 1.6);
  } else if (random() < 0.45 * density) {
    const [px, py] = offset(p, (random() - 0.5) * 1.66);
    flower(ctx, px, py, r * 0.15, random() > 0.5 ? color : '#ffe3cf', angle, 0.92);
  }
  dot(
    ctx,
    x + (random() - 0.5) * r,
    y + (random() - 0.5) * r,
    random() * 1.2 + 0.45,
    '#ffc78a',
    0.78,
  );
}

function neon(ctx, p, prev, random, density) {
  const { x, y, r, color } = p;
  halo(ctx, x, y, r * 0.99, color, 0.2);
  if (!prev) return;
  const strand = (q) => offset(q, 0.34 * Math.sin(q.t * 0.92));
  for (const [width, opacity] of [
    [0.42, 0.1],
    [0.23, 0.29],
    [0.13, 0.93],
    [0.055, 1],
  ]) {
    thread(ctx, prev.xy, p.xy, width < 0.06 ? '#ffffff' : color, r * width, opacity);
  }
  thread(ctx, strand(prev), strand(p), color, r * 0.046, 0.84);
  if (random() < density * 0.36)
    dot(ctx, ...offset(p, (random() - 0.5) * 1.1), r * 0.046, color, 0.85);
}

function offset({ x, y, angle, r }, amount) {
  return [x + Math.sin(angle) * r * amount, y - Math.cos(angle) * r * amount];
}

function silk(ctx, p, prev, random, density) {
  const { r, color } = p;
  if (!prev) return;
  const strand = (q, j) => offset(q, Math.sin(q.t * 0.69 + j * 0.087) * 0.47 + j * 0.017);
  for (let j = -8; j <= 8; j++) {
    const edge = Math.abs(j) === 8;
    thread(
      ctx,
      strand(prev, j),
      strand(p, j),
      color,
      edge ? 1.02 : Math.max(0.6, r * 0.035),
      edge ? 0.79 : 0.34,
    );
  }
  if (random() < density)
    dot(ctx, ...offset(p, random() * 1.52 - 0.76), random() * 1.1 + 0.4, color, 0.72);
}

function constellation(ctx, p, prev, random, density) {
  const { r, color } = p;
  if (!prev) return;
  thread(ctx, prev.xy, p.xy, color, 0.91, 0.8);
  thread(ctx, prev.satellite, p.xy, color, 0.72, 0.72);
  thread(ctx, prev.satellite, p.satellite, color, 0.83, 0.6);
  thread(ctx, p.satellite, p.xy, color, 0.82, 0.77);
  flare(ctx, ...p.xy, Math.max(2, r * (0.11 + random() * 0.22)), color);
  dot(ctx, ...p.satellite, r * 0.056, color, 0.96);
  halo(ctx, ...p.satellite, r * 0.32, color, 0.56);
  for (let i = 0; i < density * 8; i++) {
    dot(ctx, ...offset(p, random() * 1.88 - 0.94), random() + 0.26, color, 0.74);
  }
}

const brushes = [stars, flowers, neon, silk, constellation];

export function sampleDistance(style) {
  return Math.max(1.6, style.size * (style.brush === 4 ? 0.9 : 0.104));
}

// The renderer consumes the exact same samples while drawing and when replaying a saved page.
// Point tuples are [x, y, normalized speed, pinch flag (0 open, 1 held, 2 rising edge)].
export class Pen {
  constructor(ctx, mark) {
    this.ctx = ctx;
    this.mark = mark;
    this.step = sampleDistance(mark.style);
    this.remaining = 0;
    this.count = 0;
    this.length = 0;
    this.hasBurst = false;
  }

  add(point) {
    const { ctx, mark } = this;
    const [x, y, speed, pinch] = point;
    const [x0, y0, s0] = this.last ?? point;
    const distance = Math.hypot(x - x0, y - y0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    if (!this.last) {
      repeat(ctx, mark, () => dot(ctx, x, y, 1.8, THEMES[mark.style.theme].colors[0]));
    }
    if (pinch === 2) {
      this.hasBurst = true;
      this.bloom(x, y, true);
    }
    if (distance > 0) {
      const angle = Math.atan2(y - y0, x - x0);
      while (this.remaining <= distance) {
        const u = this.remaining / distance;
        this.stamp(mix(x0, x, u), mix(y0, y, u), angle, mix(s0, speed, u), pinch);
        this.remaining += this.step;
      }
      this.remaining -= distance;
      this.length += distance;
    }
    this.last = point;
    ctx.restore();
  }

  stamp(x, y, angle, speed, pinch) {
    const { ctx, mark, count: i, step, prev } = this;
    const { theme, size, brush, density } = mark.style;
    const seed = mark.seed + Math.imul(i, 2654435761);
    const colors = palettes[theme];
    const r = size * (0.83 + speed * 0.53) * (pinch ? 1.34 : 1);
    const t = (i * step) / size;
    const color = colors[Math.floor(i * step * 0.29 + (pinch ? 47 : 0)) % colors.length];
    if (prev) {
      // Wrap across ±π before smoothing, so turns through the left edge stay continuous.
      const delta = angle - prev.angle;
      angle = prev.angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.52;
    }
    const p = { x, y, xy: [x, y], r, t, angle, color, i };
    if (brush === 4)
      p.satellite = offset(p, (i % 2 === 0 ? 1 : -1) * (0.36 + randomSource(seed)() * 0.52));
    repeat(ctx, mark, () =>
      brushes[brush](
        ctx,
        p,
        prev,
        randomSource(seed),
        clamp((density / 100) * (pinch ? 1.8 : 1), 0.1, 1.6),
      ),
    );
    this.prev = p;
    this.count++;
  }

  bloom(x, y, burst) {
    const { ctx, mark } = this;
    repeat(ctx, mark, () =>
      blossom(
        ctx,
        x,
        y,
        mark.style.size,
        THEMES[mark.style.theme].colors,
        randomSource(mark.seed + this.count),
        burst,
      ),
    );
  }

  finish() {
    if (this.length < 4 && !this.hasBurst) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'lighter';
      this.bloom(this.last[0], this.last[1], false);
      this.ctx.restore();
    } else if (
      this.prev &&
      Math.hypot(this.prev.x - this.last[0], this.prev.y - this.last[1]) > 0.25
    ) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'lighter';
      this.ctx.lineCap = 'round';
      this.stamp(this.last[0], this.last[1], this.prev.angle, this.last[2], this.last[3]);
      this.ctx.restore();
    }
  }
}
