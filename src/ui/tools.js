import { BRUSHES, DEFAULTS, THEMES, randomTheme } from '../engine/styles.js';
import { Pen } from '../engine/brushes.js';
import { sizeSurface } from '../engine/render.js';
import { dot, flare, flower, halo, thread } from '../engine/light.js';

const byId = (id) => document.getElementById(id);

function brushIcon(index) {
  const canvas = document.createElement('canvas');
  const ctx = sizeSurface(canvas, 50, 32, 2);
  canvas.setAttribute('aria-hidden', 'true');
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  if (index === 0) {
    for (const [x, y, r] of [
      [24, 15, 13],
      [37, 8, 5],
      [13, 23, 4],
      [34, 24, 3],
    ]) {
      flare(ctx, x, y, r, '#a890ff', 1, 0.09);
    }
    dot(ctx, 11, 11, 1, '#ecd5ff');
    dot(ctx, 40, 18, 1, '#ecd5ff');
  } else if (index === 1) {
    flower(ctx, 24, 16, 14, '#ff6ba9', 0.29);
    flare(ctx, 39, 7, 4, '#ffb5b5');
    flare(ctx, 10, 21, 3, '#ed7ca7');
  } else if (index === 2) {
    const gradient = ctx.createLinearGradient(5, 0, 45, 0);
    gradient.addColorStop(0, '#48bbff');
    gradient.addColorStop(0.43, '#855bff');
    gradient.addColorStop(1, '#ff41ce');
    for (const [w, a] of [
      [10, 0.12],
      [6, 0.24],
      [3.6, 0.74],
      [1.4, 1],
    ]) {
      ctx.strokeStyle = w < 2 ? '#fffaff' : gradient;
      ctx.lineWidth = w;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(6, 23);
      ctx.bezierCurveTo(18, 23, 14, 1, 24, 15);
      ctx.bezierCurveTo(34, 30, 34, 7, 44, 8);
      ctx.stroke();
    }
  } else if (index === 3) {
    for (let i = 0; i < 10; i++) {
      ctx.strokeStyle = i > 4 ? '#4dfce4' : '#5d9dff';
      ctx.lineWidth = 0.83;
      ctx.globalAlpha = 0.66;
      ctx.beginPath();
      ctx.moveTo(5, 19 + 0.66 * i);
      ctx.bezierCurveTo(16, 19 - i * 2, 29, 34 - i, 45, 5 + 0.52 * i);
      ctx.stroke();
    }
    halo(ctx, 25, 16, 16, '#2ad9dc', 0.25);
  } else {
    const nodes = [
      [7, 21],
      [19, 8],
      [29, 22],
      [41, 10],
    ];
    for (let k = 0; k < 4; k++) {
      if (k > 0) thread(ctx, nodes[k - 1], nodes[k], '#ffc274', 1, 0.93);
      flare(ctx, ...nodes[k], 5, '#ffb85a');
      dot(ctx, ...nodes[k], 1.5, '#ffe4b0');
    }
    thread(ctx, nodes[0], nodes[2], '#ffb873', 0.6, 0.6);
    thread(ctx, nodes[1], nodes[3], '#ffb873', 0.6, 0.6);
  }
  return canvas;
}

function strokePreview(style) {
  const canvas = byId('stroke-preview');
  const ctx = sizeSurface(canvas, 360, 92, 2);
  const mark = {
    style: { ...style, symmetry: 1, size: Math.min(42, style.size) },
    width: 360,
    height: 92,
    seed: 8876,
  };
  const pen = new Pen(ctx, mark);
  for (let i = 0; i < 90; i++) pen.add([35 + i * 3.25, 46 + Math.sin(i * 0.087) * 17, 0.4, 0]);
  pen.finish();
}

function swatch(element, theme) {
  const c = THEMES[theme].colors;
  element.style.background =
    'linear-gradient(138deg,' +
    c[0] +
    ',' +
    c[1] +
    ' 28%,' +
    c[2] +
    ' 55%,' +
    c[3] +
    ' 83%,' +
    c[4] +
    ')';
}

function updateRange(id, value, unit) {
  const control = byId(id);
  control.value = value;
  const label = value + unit;
  control.style.setProperty(
    '--value',
    (100 * (value - control.min)) / (control.max - control.min) + '%',
  );
  control.setAttribute('aria-valuetext', label);
  byId(id + '-value').value = label;
}

export function setupTools({ studio, notify, remember, showDialog }) {
  const { style } = studio;
  const settings = byId('settings-dialog');
  const symmetryLabels = { 1: '对称', 2: '镜像', 6: '六重' };
  const nextSymmetry = { 1: 2, 2: 6, 6: 1 };

  const brushButtons = BRUSHES.map(({ name, id }, index) => {
    const button = document.createElement('button');
    button.className = 'rail-tool';
    button.dataset.brush = id;
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-keyshortcuts', String(index + 1));
    button.dataset.tip = name + '  ' + (index + 1);
    button.append(brushIcon(index), name);
    button.onclick = () => choose({ brush: index });
    byId('brushes').append(button);
    return button;
  });
  const colorButtons = THEMES.map(({ name }, index) => {
    const button = document.createElement('button');
    button.setAttribute('aria-label', name);
    button.dataset.tip = name;
    const chip = document.createElement('span');
    chip.className = 'swatch';
    swatch(chip, index);
    button.append(chip);
    button.onclick = () => choose({ theme: index });
    byId('colors').append(button);
    return button;
  });
  const symmetryButtons = document.querySelectorAll('[data-symmetry]');
  for (const button of symmetryButtons)
    button.onclick = () => choose({ symmetry: Number(button.dataset.symmetry) });

  function sync() {
    const pressed = (el, active) => el.setAttribute('aria-pressed', String(active));
    brushButtons.forEach((button, i) => pressed(button, i === style.brush));
    colorButtons.forEach((button, i) => pressed(button, i === style.theme));
    symmetryButtons.forEach((button) =>
      pressed(button, Number(button.dataset.symmetry) === style.symmetry),
    );
    const mirror = byId('mirror');
    pressed(mirror, style.symmetry !== 1);
    mirror.querySelector('span').textContent = symmetryLabels[style.symmetry];
    mirror.setAttribute('aria-label', symmetryLabels[style.symmetry] + '绘制，切换对称方式');
    const name = THEMES[style.theme].name;
    const compact = byId('compact-color');
    swatch(compact.querySelector('.swatch'), style.theme);
    compact.setAttribute('aria-label', '更换配色，当前为' + name);
    byId('theme-detail').textContent =
      BRUSHES[style.brush].name + ' · ' + name + '。调节只影响新笔迹。';
    updateRange('size', style.size, ' px');
    updateRange('density', style.density, '%');
    if (settings.open) strokePreview(style);
  }

  function choose(changes) {
    studio.finish();
    const before = style.theme;
    Object.assign(style, changes);
    if (studio.intro && before !== style.theme) studio.repaint();
    sync();
    remember();
    if (settings.open) return;
    if (changes.theme !== undefined) notify(THEMES[style.theme].name);
    if (changes.symmetry) notify({ 1: '自由绘制', 2: '左右镜像', 6: '六重旋转' }[style.symmetry]);
  }

  function adjust() {
    showDialog(settings);
    strokePreview(style);
  }
  const actions = {
    brush: (i) => choose({ brush: i ?? (style.brush + 1) % BRUSHES.length }),
    shuffle: () => choose({ theme: randomTheme(style.theme) }),
    mirror: () => choose({ symmetry: nextSymmetry[style.symmetry] }),
  };
  byId('shuffle').onclick = actions.shuffle;
  byId('mirror').onclick = actions.mirror;
  byId('compact-color').onclick = adjust;
  byId('settings').onclick = adjust;
  byId('reset-style').onclick = () => choose(DEFAULTS);
  for (const id of ['size', 'density'])
    byId(id).oninput = (e) => choose({ [id]: Number(e.target.value) });

  // Move the same controls instead of maintaining two sets of active states and event handlers.
  const compact = matchMedia('(max-width: 760px), (max-height: 555px)');
  function layout() {
    const move = (id, wide, small) => byId(compact.matches ? small : wide).append(byId(id));
    move('palette', 'color-slot', 'compact-palette');
    move('settings', 'settings-slot', 'compact-settings');
    move('history', 'history-slot', 'compact-history');
  }
  compact.addEventListener('change', layout);
  layout();
  sync();
  return actions;
}
