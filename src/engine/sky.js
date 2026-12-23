import { dot, flare, halo, randomSource } from './light.js';

function cloud(ctx, x, y, w, h, angle, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, h / w);
  halo(ctx, 0, 0, w, color, alpha);
  ctx.restore();
}

export function paintSky(ctx, width, height) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#060711';
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  cloud(ctx, 0.41 * width, 0.45 * height, width * 0.82, height * 0.72, -0.32, '#20124d', 0.49);
  cloud(ctx, 0.18 * width, 0.52 * height, width * 0.43, height * 0.48, -0.17, '#0b2860', 0.27);
  cloud(ctx, 0.85 * width, 0.36 * height, width * 0.46, height * 0.42, -0.57, '#441552', 0.19);
  const random = randomSource(201978);
  const colors = ['#8eaeff', '#c4b6fc', '#e6e5ff', '#ffceef'];
  for (let i = 0; i < (width * height) / 775; i++) {
    const x = random() * width;
    const y = random() * height;
    const energy = random() ** 4;
    const color = colors[i % 4];
    dot(ctx, x, y, 0.26 + energy * 0.68, color, 0.15 + random() * 0.48);
    if (energy > 0.87) halo(ctx, x, y, 4.5, color, 0.12);
    if (energy > 0.973) flare(ctx, x, y, random() * 3 + 2, color, 0.45 + random() * 0.35, 0.12);
  }
  ctx.restore();
}
