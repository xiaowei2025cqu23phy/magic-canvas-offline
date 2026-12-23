// Limit auxiliary bitmaps by physical pixels, independently of the 100 undo actions.
// Prefix identity is safe because committed marks never change. It also rejects an
// abandoned branch after undo + a new stroke at the same history position.
export class Checkpoints {
  entries = [];

  constructor(budget = 40 * 1024 * 1024) {
    this.budget = budget;
  }

  clear() {
    for (const entry of this.entries) entry.bitmap.width = 0;
    this.entries.length = 0;
  }

  find(marks) {
    let best = null;
    for (const entry of this.entries) {
      const n = entry.marks.length;
      if (n > marks.length || n <= (best?.marks.length ?? 0)) continue;
      if (entry.marks[n - 1] === marks[n - 1] && entry.marks.every((mark, i) => mark === marks[i]))
        best = entry;
    }
    return best;
  }

  remember(canvas, marks) {
    if (!marks.length) return;
    const { width, height } = canvas;
    const capacity = Math.min(12, Math.floor(this.budget / (width * height * 4)));
    if (capacity < 1) return;
    const stride = capacity >= 6 ? 2 : 4;
    const best = this.find(marks);
    if (best && marks.length - best.marks.length < stride) return;
    if (!best && marks.length < stride && marks[0].kind !== 'example') return;
    const bitmap =
      this.entries.length >= capacity
        ? this.entries.shift().bitmap
        : document.createElement('canvas');
    if (bitmap.width !== width || bitmap.height !== height) {
      bitmap.width = width;
      bitmap.height = height;
    }
    const ctx = bitmap.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.drawImage(canvas, 0, 0);
    this.entries.push({ marks, bitmap });
  }
}
