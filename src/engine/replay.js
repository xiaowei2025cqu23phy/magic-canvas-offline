import { Pen } from './brushes.js';
import { clamp } from './light.js';
import { render } from './render.js';

// Playback models the order of strokes, not wall-clock video. Each tap and lift
// gets a small pause, so a group of single-point blossoms remains legible.
const GAP = 9;
const cost = (mark) => mark.points.length + GAP;

export class Replay {
  constructor(ctx, sheet) {
    this.ctx = ctx;
    this.strokes = sheet.marks.filter((m) => m.kind === 'stroke');
    this.total = this.strokes.reduce((sum, mark) => sum + cost(mark), 0);
    this.duration = clamp(this.total * 19, 1200, 24000);
    this.index = 0;
    this.completed = 0;
    this.point = 0;
    this.progress = 0;
    const background = { ...sheet, marks: sheet.marks.filter((m) => m.kind === 'example') };
    render(ctx, background, sheet.width, sheet.height);
  }

  advance(fraction) {
    const target = fraction * this.total;
    const deadline = performance.now() + 10;
    while (this.index < this.strokes.length) {
      const mark = this.strokes[this.index];
      const available = Math.floor(target - this.completed);
      if (available <= 0) break;
      if (this.point === 0) {
        this.ctx.save();
        this.ctx.translate(mark.x ?? 0, mark.y ?? 0);
        this.ctx.scale(mark.scale ?? 1, mark.scale ?? 1);
        this.pen = new Pen(this.ctx, mark);
      }
      while (this.point < mark.points.length && this.point < available) {
        this.pen.add(mark.points[this.point++]);
        if (performance.now() > deadline) return;
      }
      if (this.point < mark.points.length) break;
      if (this.pen) {
        this.pen.finish();
        this.pen = null;
        this.ctx.restore();
      }
      if (available < cost(mark)) break;
      this.completed += cost(mark);
      this.index++;
      this.point = 0;
    }
    this.progress = fraction;
  }
}
