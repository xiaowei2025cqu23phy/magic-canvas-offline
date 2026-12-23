import { Replay } from '../engine/replay.js';
import { sizeSurface } from '../engine/render.js';
import { setIcon } from './icons.js';

export function setupPlayer(studio, showDialog, notify) {
  const dialog = document.getElementById('replay-dialog');
  const canvas = document.getElementById('replay-canvas');
  const play = document.getElementById('playback');
  const progress = document.getElementById('replay-progress');
  const speed = document.getElementById('replay-speed');
  const caption = document.getElementById('replay-caption');
  let replay, sheet, frame, elapsed, last;
  let rate = 1;
  let playing = false;

  function update() {
    const ended = replay.progress >= 1;
    const label = ended ? '再看一次' : playing ? '暂停回放' : '继续回放';
    play.setAttribute('aria-label', label);
    play.dataset.tip = label;
    setIcon(play, ended ? 'replay' : playing ? 'pause' : 'play');
    caption.textContent = ended ? '回放完毕' : playing ? '笔迹回放' : '回放暂停';
  }

  function tick(now) {
    elapsed += Math.min(now - last, 90) * rate;
    last = now;
    replay.advance(Math.min(1, elapsed / replay.duration));
    progress.value = replay.progress;
    if (replay.progress < 1) frame = requestAnimationFrame(tick);
    else {
      playing = false;
      update();
    }
  }

  function start() {
    const ctx = sizeSurface(canvas, sheet.width, sheet.height, studio.ratio);
    replay = new Replay(ctx, sheet);
    elapsed = 0;
    progress.value = 0;
    last = performance.now();
    playing = true;
    update();
    frame = requestAnimationFrame(tick);
  }

  play.onclick = () => {
    if (replay.progress >= 1) return start();
    playing = !playing;
    if (playing) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else cancelAnimationFrame(frame);
    update();
  };
  speed.onclick = () => {
    rate = rate === 2 ? 0.5 : rate * 2;
    speed.textContent = rate + '×';
    speed.setAttribute('aria-label', rate + '× 回放速度');
  };
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    replay = null;
    sheet = null;
    canvas.width = 0;
    playing = false;
  });

  return () => {
    studio.finish();
    if (!studio.history.current.marks.some((m) => m.kind === 'stroke'))
      return notify('画一笔就能回放创作过程');
    sheet = studio.sheet;
    showDialog(dialog);
    start();
  };
}
