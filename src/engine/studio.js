import { Pen } from './brushes.js';
import { Checkpoints } from './checkpoints.js';
import { paintGlints } from './examples.js';
import { History } from './history.js';
import { clamp, flare } from './light.js';
import { Particles } from './particles.js';
import { render, sizeSurface } from './render.js';
import { blank, example, fitSheet } from './sheet.js';

// Input adapters identify their sources with stable IDs. All concurrent contacts
// form one undoable action until the last one lifts or an editing command intervenes.
export class Studio {
  active = new Map();
  particles = new Particles();
  cache = new Checkpoints();
  paused = false;
  cursor = null;
  hands = [];
  showSkeleton = true;

  constructor({ canvas, effects, style, draft, intro, onChange, onStart, onPending, onBurst }) {
    this.canvas = canvas;
    this.effects = effects;
    this.style = style;
    this.intro = intro;
    this.onChange = onChange;
    this.onStart = onStart;
    this.onPending = onPending;
    this.onBurst = onBurst;
    this.history = new History(draft ?? blank(canvas.clientWidth, canvas.clientHeight));
    this.resize();
  }

  get sheet() {
    if (this.intro) return example(this.width, this.height, 0, this.style.theme);
    return fitSheet(this.history.current, this.width, this.height);
  }

  get hasArt() {
    return this.intro || this.history.current.marks.length > 0 || this.active.size > 0;
  }

  resize() {
    const width = this.canvas.clientWidth,
      height = this.canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(width, height));
    if (width === this.width && height === this.height && ratio === this.ratio) return;
    this.finish();
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.cache.clear();
    this.ctx = sizeSurface(this.canvas, width, height, ratio);
    this.fx = sizeSurface(this.effects, width, height, Math.min(ratio, 1.5));
    if (this.cursor) this.cursor = { x: width / 2, y: height / 2 };
    this.repaint();
  }

  repaint() {
    this.particles.clear();
    this.hands = [];
    this.fx.clearRect(0, 0, this.width, this.height);
    const sheet = this.sheet;
    const checkpoint = this.cache.find(sheet.marks);
    render(this.ctx, sheet, this.width, this.height, checkpoint);
    if (!this.intro) this.cache.remember(this.canvas, sheet.marks);
  }

  // A preview is disposable, unless the artist explicitly keeps, saves or exports it.
  dismiss() {
    if (!this.intro) return;
    this.intro = false;
    this.repaint();
    this.onStart();
  }

  replace(sheet) {
    this.finish();
    if (this.intro) {
      this.intro = false;
      this.onStart();
    }
    this.history.push(sheet);
    this.repaint();
    this.onChange(this.history.current);
  }

  clear() {
    this.finish();
    if (!this.hasArt) return;
    if (this.intro) this.history.push(this.sheet);
    this.replace(blank(this.width, this.height));
  }

  step(direction) {
    this.finish();
    const changed = direction === 'undo' ? this.history.undo() : this.history.redo();
    if (!changed) return;
    this.repaint();
    this.onChange(this.history.current);
  }

  begin(id, x, y, pinch = 0, burst = true) {
    if (this.paused || this.active.has(id)) return;
    this.dismiss();
    if (this.active.size === 0) {
      const sheet = this.sheet;
      this.pending = { ...sheet, marks: [...sheet.marks] };
    }
    const mark = {
      kind: 'stroke',
      width: this.width,
      height: this.height,
      style: { ...this.style },
      points: [],
      seed: Math.floor(Math.random() * 0xffffffff),
    };
    this.pending.marks.push(mark);
    this.active.set(id, { pen: new Pen(this.ctx, mark), time: performance.now() });
    if (this.active.size === 1) this.onPending();
    this.move(id, x, y, pinch);
    if (burst && pinch !== 2) this.spark(x, y, true, false);
  }

  move(id, x, y, pinch = 0) {
    const input = this.active.get(id);
    if (!input || this.paused) return;
    const { pen, time } = input;
    x = clamp(x, 0, this.width);
    y = clamp(y, 0, this.height);
    const now = performance.now();
    const dist = pen.last ? Math.hypot(x - pen.last[0], y - pen.last[1]) : 0;
    if (pen.last && dist < 1.1 && pinch !== 2) return;
    const speed = clamp(dist / Math.max(8, now - time) / 1.6, 0, 1);
    input.time = now;
    const point = [x, y, speed, pinch];
    pen.mark.points.push(point);
    pen.add(point);
    if (dist > 0 || pinch === 2) this.spark(x, y, pinch === 2, pinch > 0);
  }

  spark(x, y, burst, pinch) {
    if (!this.reduced) this.particles.emit(x, y, this.style, burst, pinch);
    if (burst) this.onBurst(x / this.width, pinch);
  }

  end(id) {
    const input = this.active.get(id);
    if (!input) return;
    input.pen.finish();
    this.active.delete(id);
    if (this.active.size) return;
    this.history.push(this.pending);
    this.cache.remember(this.canvas, this.pending.marks);
    this.pending = null;
    this.onChange(this.history.current);
  }

  liftIfResting(id) {
    const input = this.active.get(id);
    if (input && (performance.now() - input.time > 850 || input.pen.mark.points.length >= 1024))
      this.end(id);
  }

  finish() {
    for (const key of this.active.keys()) this.end(key);
  }

  drawOverlay(dt, paintHands, now) {
    const { fx, particles, width, height } = this;
    const glints = this.intro && !this.reduced && !this.paused;
    const foreground =
      particles.count || particles.rings.length || this.hands.length || this.cursor;
    if (glints && !foreground && now - this.lastGlint < 50) return;
    const visible = foreground || glints;
    if (!visible && !this.overlayVisible) return;
    this.overlayVisible = Boolean(visible);
    fx.clearRect(0, 0, width, height);
    if (this.paused) return;
    if (glints) {
      this.lastGlint = now;
      paintGlints(fx, width, height, this.style.theme, now / 1000);
    }
    if (!this.reduced) particles.paint(fx, dt);
    if (this.hands.length) paintHands(fx, this.hands, width, height, this.showSkeleton);
    if (this.cursor) {
      const { x, y } = this.cursor;
      fx.save();
      fx.lineWidth = 1.7;
      fx.strokeStyle = this.active.has('key') ? '#81ffdc' : '#e9deff';
      fx.setLineDash([4, 3]);
      fx.beginPath();
      fx.arc(x, y, this.style.size / 2, 0, Math.PI * 2);
      fx.stroke();
      flare(fx, x, y, 7, '#c4a0ff');
      fx.restore();
    }
  }
}
