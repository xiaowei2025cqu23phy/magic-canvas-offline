import { TAU, dot, flare, halo, mix, randomSource } from './light.js';
import { THEMES } from './styles.js';

// Original parametric illustrations. All geometry, including the fine dust, is
// drawn at the destination resolution. There are no remote images or textures.
function cubic([x, y, a, b, c, d, e, f], t) {
  const s = 1 - t;
  return [
    s * s * s * x + 3 * s * s * t * a + 3 * s * t * t * c + t * t * t * e,
    s * s * s * y + 3 * s * s * t * b + 3 * s * t * t * d + t * t * t * f,
  ];
}

function ribbon(
  ctx,
  random,
  curve,
  colors,
  { spread = 9, dust = 160, light = 0.7, width = 1 } = {},
) {
  const [x, y, a, b, c, d, e, f] = curve;
  const gradient = ctx.createLinearGradient(x, y, e, f);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  ctx.strokeStyle = gradient;
  for (const [weight, alpha] of [
    [20, 0.032],
    [9, 0.062],
    [3, 0.17],
    [0.9, 0.82],
  ]) {
    ctx.globalAlpha = light * alpha;
    ctx.lineWidth = weight * width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(a, b, c, d, e, f);
    ctx.stroke();
  }
  const fuzz = () => (random() + random() + random() - 1.5) * spread;
  for (let i = 0; i < 9; i++) {
    ctx.globalAlpha = light * (random() * 0.28 + 0.046);
    ctx.lineWidth = (0.3 + random() * 0.7) * width;
    ctx.beginPath();
    ctx.moveTo(x + fuzz() * 0.3, y + fuzz() * 0.3);
    ctx.bezierCurveTo(
      a + fuzz() * 2,
      b + fuzz() * 2,
      c + fuzz() * 2,
      d + fuzz() * 2,
      e + fuzz() * 0.28,
      f + fuzz() * 0.28,
    );
    ctx.stroke();
  }
  for (let i = 0; i < dust; i++) {
    const t = random();
    let [px, py] = cubic(curve, t);
    const scatter = random() ** 2 * 2.4 + 0.15;
    px += fuzz() * scatter;
    py += fuzz() * scatter;
    const size = 0.18 + random() ** 5 * 1.52;
    const color = random() < 0.12 ? '#ffe4c4' : colors[Math.floor(t * colors.length)];
    const opacity = light * (0.2 + random() * 0.78);
    dot(ctx, px, py, size, color, opacity);
    if (size > 1.35) halo(ctx, px, py, size * 4.5, color, 0.31 * opacity);
    if (random() > 0.991) flare(ctx, px, py, 1 + random() * 6, color, opacity, 0.16);
  }
}

function veil(ctx, random, bounds, colors) {
  const [start, end] = bounds;
  const gradient = ctx.createLinearGradient(0, 0, end[6], end[7]);
  colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
  ctx.strokeStyle = gradient;
  for (let i = 0; i < 140; i++) {
    const t = random();
    const [x, y, a, b, c, d, e, f] = start.map((v, k) => mix(v, end[k], t));
    ctx.globalAlpha = 0.01 + random() * 0.054;
    ctx.lineWidth = 0.36 + random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(a, b, c, d, e, f);
    ctx.stroke();
  }
}

function wing(ctx, random, colors) {
  const [root, mid, tip] = colors;
  halo(ctx, 153, -100, 207, mid, 0.18);
  halo(ctx, 62, -41, 104, root, 0.26);
  halo(ctx, 225, -139, 91, tip, 0.14);
  halo(ctx, 112, 64, 104, mid, 0.24);
  const veins = [
    [1, -4, 70, -158, 268, -184, 320, -225],
    [3, -2, 80, -112, 207, -109, 299, -201],
    [2, 0, 63, -94, 214, -59, 256, -126],
    [1, 1, 45, -70, 223, -20, 235, -69],
    [0, 2, 64, -17, 180, 24, 206, -15],
    [1, 1, 75, -7, 119, 9, 186, 20],
    [1, 3, 38, 12, 121, 15, 184, 59],
    [0, 4, 44, 27, 85, 32, 152, 99],
    [0, 4, 40, 41, 71, 86, 113, 115],
    [0, 3, 20, 47, 44, 113, 84, 99],
  ];
  for (let i = 1; i < veins.length; i++) veil(ctx, random, [veins[i - 1], veins[i]], colors);
  veins.forEach((v, i) =>
    ribbon(ctx, random, v, colors, {
      light: [1, 0.57, 0.7, 0.73, 0.7, 0.42, 0.84, 0.51, 0.75, 0.9][i],
      spread: 13,
      dust: i === 0 ? 500 : 155,
      width: i === 0 ? 1.75 : 0.86,
    }),
  );
  const edges = [
    [320, -225, 304, -182, 290, -138, 256, -126],
    [256, -126, 273, -99, 257, -84, 235, -69],
    [235, -69, 252, -45, 234, -24, 206, -15],
    [206, -15, 197, -4, 180, -2, 159, 2],
    [159, 2, 208, 27, 206, 52, 184, 59],
    [184, 59, 202, 83, 170, 104, 152, 99],
    [152, 99, 163, 129, 201, 145, 218, 175],
    [218, 175, 191, 156, 152, 127, 113, 115],
    [113, 115, 100, 124, 89, 117, 84, 99],
    [84, 99, 57, 119, 34, 93, 27, 71],
    [27, 71, 15, 46, 9, 19, 0, 1],
  ];
  edges.forEach((edge, i) =>
    ribbon(ctx, random, edge, [mid, tip, i < 6 ? tip : root], {
      dust: 100,
      light: 0.81,
      spread: 11,
    }),
  );
  for (const curve of [
    [4, 0, 35, -127, 254, -213, 330, -235],
    [14, -12, 60, -60, 227, -101, 311, -217],
    [2, 7, 39, 23, 128, 69, 201, 155],
    [8, 14, 30, 117, 169, 142, 218, 175],
    [17, 7, 119, -45, 246, 137, 246, 186],
  ])
    ribbon(ctx, random, curve, [root, mid, tip], { dust: 180, light: 0.35, spread: 23 });
  for (const [x, y, s] of [
    [48, -58, 6],
    [260, -169, 9],
    [205, -107, 4],
    [290, -211, 4],
    [107, -106, 8],
    [77, 63, 4],
    [169, 44, 7],
    [140, 109, 5],
  ]) {
    flare(ctx, x, y, s, tip, 0.88, 0.13);
  }
  ribbon(ctx, random, [0, -11, 23, -72, 39, -107, 85, -134], [root, tip], {
    spread: 2,
    dust: 54,
    light: 0.94,
  });
  flare(ctx, 85, -134, 5, tip);
}

function butterfly(ctx, random, [a, b, c, d, e]) {
  const scatter = randomSource(120925);
  for (let i = 0; i < 1160; i++) {
    const t = scatter() * TAU;
    const r = 0.58 + scatter() * 0.67;
    const x = 368 * r * Math.sin(t);
    const y = 185 * r * Math.cos(t) - 34 - 0.11 * x;
    const color = i % 5 === 0 ? '#ffcb92' : x < 0 ? a : d;
    const shine = scatter() ** 4;
    dot(ctx, x, y, 0.34 + shine * 1.04, color, 0.16 + 0.51 * shine);
    if (shine > 0.75) halo(ctx, x, y, shine * 9, color, 0.25);
    if (shine > 0.968) flare(ctx, x, y, scatter() * 6 + 2, color, 0.77, 0.1);
  }
  // Far swirls and comet tails extend beyond the wing span.
  for (const [curve, colors, light] of [
    [[-606, 136, -322, 176, -213, -114, 48, -5], [a, b, c], 0.48],
    [[-524, 99, -275, 189, -204, -72, 12, -1], [a, b, c], 0.26],
    [[-390, -126, -214, 118, 64, 174, 477, -102], [b, c, d], 0.29],
    [[0, 0, 250, 101, 286, -90, 513, -119], [c, d, e], 0.42],
    [[46, 62, 368, 137, 491, -257, 663, -145], [d, e, d], 0.22],
    [[-437, 191, -151, 113, 80, -104, 358, 102], [a, c, d], 0.22],
  ])
    ribbon(ctx, random, curve, colors, { light, spread: 28, dust: 580, width: 0.82 });

  ctx.save();
  ctx.rotate(-0.092);
  ctx.scale(-1, 1);
  wing(ctx, random, [c, b, a]);
  ctx.scale(-1, 1);
  wing(ctx, random, [b, c, d]);
  halo(ctx, 0, 0, 79, e, 0.56);
  for (let i = 0; i < 17; i++) {
    const y = i * 5 - 17;
    dot(ctx, 0, y, 4.7 - i * 0.2, e, 0.75);
    halo(ctx, 0, y, 16, c, 0.46);
  }
  flare(ctx, 0, -7, 27, e, 1, 0.14);
  flare(ctx, 0, 15, 12, a, 0.86, 0.62);
  ctx.restore();
}

function planet(ctx, random, [a, b, c, d, e]) {
  ctx.rotate(-0.34);
  halo(ctx, 0, 0, 315, c, 0.44);
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < 20; i++) {
      const r = 225 + random() * 207;
      const s = (side === 0 ? -1 : 1) * r * 0.24;
      ribbon(ctx, random, [-r, 0, -r, s, r, s, r, 0], [a, b, c, e, d], {
        spread: 9,
        light: i % 4 === 0 ? 0.6 : 0.24,
        dust: 280,
      });
    }
    if (side === 1) break;
    const globe = ctx.createRadialGradient(-75, -116, 0, -25, -45, 211);
    globe.addColorStop(0, a);
    globe.addColorStop(0.35, b);
    globe.addColorStop(0.76, '#19103c');
    globe.addColorStop(0.93, '#201446');
    globe.addColorStop(1, '#894996');
    ctx.globalCompositeOperation = 'source-over';
    dot(ctx, 0, 0, 160, globe);
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 100; i++) {
      const y = random() * 360 - 200;
      ribbon(ctx, random, [-206, y + 9, -107, y + 50, 30, y + 46, 201, y], [b, c, d], {
        light: random() * 0.28,
        spread: 22,
        dust: 38,
      });
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, 0, 160, 0, TAU);
    ctx.strokeStyle = e;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    flare(ctx, -100, -125, 31, a);
  }
  halo(ctx, 341, -116, 46, e, 0.6);
  dot(ctx, 341, -116, 16, e);
  flare(ctx, -280, 48, 12, a);
}

function rosette(ctx, random, [a, b, c, d, e]) {
  halo(ctx, 0, 0, 290, c, 0.38);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    for (let j = 0; j < 2; j++) {
      ctx.scale(-1, 1);
      veil(
        ctx,
        random,
        [
          [0, 0, 6, -190, 96, -130, 0, -226],
          [0, 0, 0, -125, 6, -136, 0, -226],
        ],
        [c, d, e],
      );
      ribbon(ctx, random, [0, 0, 12, -154, 85, -145, 0, -226], [c, d, e], { spread: 9, dust: 210 });
      ribbon(ctx, random, [0, -15, 133, -81, 12, -142, 0, -162], [a, b, d], {
        spread: 7,
        dust: 122,
      });
      ribbon(ctx, random, [0, 0, -16, -76, 52, -17, 0, -105], [d, e, a], { spread: 6, dust: 70 });
    }
    flare(ctx, 0, -226, 8, e, 0.85);
    flare(ctx, 0, -118, 7, a, 0.8);
  }
  flare(ctx, 0, 0, 39, e);
}

function frameExample(ctx, width, height, index) {
  const portrait = width / height < 0.88 && width <= 760;
  const tablet = width > 760 && width < 1024 && width < height * 1.18;
  const wide = height < 505 && width > height * 1.35;
  let scale = Math.min(
    width / (index === 0 && portrait ? 803 : 970),
    height / (wide ? 856 : 735),
    1.75,
  );
  let center = height * (portrait ? 0.415 : wide ? 0.404 : 0.46);
  if (portrait) {
    const bottom = Math.max(145, height - (height < 600 ? 266 : 298));
    scale = Math.min(scale, (bottom - 72) / 480);
    center = Math.min(center, bottom - scale * 211);
  }
  ctx.translate(width * (tablet ? 0.532 : 0.5), center);
  ctx.scale(scale, scale);
}

export function paintExample(ctx, { width, height, index, theme }) {
  ctx.save();
  frameExample(ctx, width, height, index);
  ctx.globalCompositeOperation = 'lighter';
  const random = randomSource(859376);
  [butterfly, planet, rosette][index](ctx, random, THEMES[theme].colors);
  ctx.restore();
}

// Only the welcome preview twinkles. Keep the saved art and exported image deterministic.
const glints = [
  [-307, -209, 7],
  [-131, -102, 10],
  [-194, -24, 6],
  [-140, 108, 8],
  [-53, 31, 6],
  [60, -83, 9],
  [225, -96, 7],
  [285, -187, 10],
  [95, 47, 6],
  [180, 79, 7],
];

export function paintGlints(ctx, width, height, theme, time) {
  ctx.save();
  frameExample(ctx, width, height, 0);
  ctx.rotate(-0.092);
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, radius] of glints) {
    const phase = (1 + Math.sin(time * 1.65 + x)) * 0.5;
    const color = THEMES[theme].colors[x < 0 ? 0 : 3];
    flare(ctx, x, y, radius * (0.55 + phase), color, 0.91 * phase ** 3, 0.14);
  }
  ctx.restore();
}
