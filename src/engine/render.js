import { Pen } from './brushes.js';
import { paintExample } from './examples.js';
import { fitSheet } from './sheet.js';
import { paintSky } from './sky.js';

export function sizeSurface(canvas, width, height, ratio) {
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  return ctx;
}

export function render(ctx, sheet, width, height, checkpoint = null) {
  if (checkpoint) {
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(checkpoint.bitmap, 0, 0);
    ctx.restore();
  } else paintSky(ctx, width, height);
  const { marks } = fitSheet(sheet, width, height);
  for (let i = checkpoint?.marks.length ?? 0; i < marks.length; i++) {
    const mark = marks[i];
    ctx.save();
    ctx.translate(mark.x ?? 0, mark.y ?? 0);
    ctx.scale(mark.scale ?? 1, mark.scale ?? 1);
    if (mark.kind === 'example') paintExample(ctx, mark);
    else {
      const pen = new Pen(ctx, mark);
      for (const point of mark.points) pen.add(point);
      pen.finish();
    }
    ctx.restore();
  }
}

export function snapshot(sheet, ratio) {
  const canvas = document.createElement('canvas');
  const ctx = sizeSurface(canvas, sheet.width, sheet.height, ratio);
  render(ctx, sheet, sheet.width, sheet.height);
  return canvas;
}

export function thumbnail(sheet) {
  return snapshot(sheet, 360 / Math.max(sheet.width, sheet.height)).toDataURL('image/png');
}
