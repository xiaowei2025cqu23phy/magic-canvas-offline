export const TAU = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

// The seed travels with a mark. Repainting for history or export never re-rolls its dust.
export function randomSource(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function dot(ctx, x, y, radius, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

export function thread(ctx, a, b, color, width, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

export function halo(ctx, x, y, r, color, alpha = 1) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(0.18, color + '94');
  glow.addColorStop(0.46, color + '38');
  glow.addColorStop(1, color + '00');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// A four-point diffraction star, with gently curved sides instead of a polygon.
export function flare(ctx, x, y, r, color, alpha = 1, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  halo(ctx, 0, 0, r * 2.5, color, 0.28 * alpha);
  halo(ctx, 0, 0, r * 0.86, color, 0.72 * alpha);
  ctx.fillStyle = '#fffaff';
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(r * 0.055, -r * 0.055, r, 0);
    ctx.rotate(TAU / 4);
  }
  ctx.fill();
  ctx.restore();
}

export function flower(ctx, x, y, r, color, rotation, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  halo(ctx, 0, 0, r * 1.7, color, 0.26 * alpha);
  const petal = ctx.createLinearGradient(0, 0, 0, -r);
  petal.addColorStop(0, '#ffe3aa');
  petal.addColorStop(0.45, color + '92');
  petal.addColorStop(1, color);
  ctx.fillStyle = petal;
  ctx.strokeStyle = '#ffeff8';
  ctx.lineWidth = r * 0.04;
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.72, -r * 0.53, -r * 0.39, -r * 1.24, 0, -r * 0.91);
    ctx.bezierCurveTo(r * 0.39, -r * 1.24, r * 0.72, -r * 0.53, 0, 0);
    ctx.globalAlpha = alpha * 0.78;
    ctx.fill();
    ctx.globalAlpha = alpha * 0.49;
    ctx.stroke();
    dot(ctx, 0, -r * 0.24, r * 0.045, '#fff3b7', alpha);
    ctx.fillStyle = petal;
  }
  dot(ctx, 0, 0, r * 0.13, '#fff6c9', alpha);
  ctx.restore();
}
