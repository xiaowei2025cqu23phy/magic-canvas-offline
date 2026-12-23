import { sampleDistance } from './engine/brushes.js';
import { snapshot } from './engine/render.js';
import { validSheet } from './engine/sheet.js';

const FORMAT = 'magic-canvas-studio';
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_SAMPLES = 500_000;
const GEOMETRY = ['kind', 'width', 'height', 'x', 'y', 'scale'];
const STROKE = [...GEOMETRY, 'points', 'seed', 'style'];
const BACKGROUND = [...GEOMETRY, 'index', 'theme'];

function checkFields(value, fields) {
  if (Object.keys(value).some((key) => !fields.includes(key))) throw new Error('Unknown field');
}

function download(blob, suffix) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  const time = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
  link.download = 'Magic-Canvas-' + time + suffix;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export async function downloadPNG(sheet) {
  const ratio = Math.min(2, 4096 / Math.max(sheet.width, sheet.height));
  const canvas = snapshot(sheet, ratio);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('无法编码 PNG');
  download(blob, '.png');
}

// File size alone cannot bound rendering cost. A tiny path can bounce between
// opposite corners many times, with each segment repeated under symmetry.
function checkProject(sheet) {
  if (!validSheet(sheet) || !sheet.marks.length) throw new Error('Invalid sheet');
  checkFields(sheet, ['version', 'width', 'height', 'marks']);
  const dimension = (n) => n >= 1 && n <= 32768;
  if (!dimension(sheet.width) || !dimension(sheet.height)) throw new Error('Invalid size');
  let work = 0;
  for (const [i, mark] of sheet.marks.entries()) {
    const { width, height, x = 0, y = 0, scale = 1 } = mark;
    if (
      ![x, y, scale].every(Number.isFinite) ||
      !dimension(width) ||
      !dimension(height) ||
      x < -0.01 ||
      y < -0.01 ||
      x + width * scale > sheet.width + 0.01 ||
      y + height * scale > sheet.height + 0.01
    )
      throw new Error('Invalid transform');
    if (mark.kind === 'example') {
      checkFields(mark, BACKGROUND);
      if (i !== 0) throw new Error('Unexpected background');
      continue;
    }
    checkFields(mark, STROKE);
    const { points, style } = mark;
    checkFields(style, ['brush', 'size', 'density', 'theme', 'symmetry']);
    const step = sampleDistance(style);
    work += 12 * style.symmetry;
    let last = points[0];
    for (const p of points) {
      const distance = Math.hypot(p[0] - last[0], p[1] - last[1]);
      work += 1 + style.symmetry * (distance / step + (p[3] === 2 ? 12 : 0));
      if (work > MAX_SAMPLES) throw new RangeError('Drawing too complex');
      last = p;
    }
  }
}

// Use the same limits on both sides so every file offered for download can reopen.
export function projectBlob(sheet) {
  checkProject(sheet);
  const blob = new Blob([JSON.stringify({ format: FORMAT, sheet })], { type: 'application/json' });
  if (blob.size > MAX_BYTES) throw new RangeError('Project too large');
  return blob;
}

export function downloadProject(sheet) {
  download(projectBlob(sheet), '.magic.json');
}

export async function readProject(file) {
  if (file.size > MAX_BYTES) throw new RangeError('Project too large');
  const data = JSON.parse(await file.text());
  if (data?.format !== FORMAT) throw new Error('Unknown format');
  checkProject(data.sheet);
  return data.sheet;
}
