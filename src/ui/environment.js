import { paintHands } from '../input/hands.js';
import { setIcon } from './icons.js';

const byId = (id) => document.getElementById(id);

export function environment(studio, camera, chimes, notify) {
  const pause = byId('pause');
  const resume = byId('resume');
  const focus = byId('focus');
  const sound = byId('sound');

  function togglePause() {
    studio.finish();
    studio.paused = !studio.paused;
    camera.suspend(studio.paused);
    pause.setAttribute('aria-pressed', String(studio.paused));
    const name = studio.paused ? '继续绘制' : '暂停';
    pause.setAttribute('aria-label', name);
    pause.dataset.tip = name + '  Space';
    setIcon(pause, studio.paused ? 'play' : 'pause');
    resume.hidden = !studio.paused;
    if (studio.paused) studio.particles.clear();
    if (!studio.paused && document.activeElement === document.body) studio.canvas.focus();
  }

  function toggleFocus() {
    studio.finish();
    const enabled = document.body.classList.toggle('focus');
    focus.setAttribute('aria-pressed', String(enabled));
    focus.setAttribute('aria-label', enabled ? '退出专注模式' : '专注模式');
    focus.dataset.tip = enabled ? '退出专注模式  F' : '专注模式  F';
    setIcon(focus, enabled ? 'shrink' : 'expand');
    if (enabled) notify('用右上角按钮或 Esc 退出专注');
  }

  pause.onclick = togglePause;
  resume.onclick = togglePause;
  focus.onclick = toggleFocus;
  sound.onclick = async () => {
    try {
      await chimes.toggle();
      sound.setAttribute('aria-pressed', String(chimes.enabled));
      sound.dataset.tip = chimes.enabled ? '关闭声音' : '开启声音';
      setIcon(sound, chimes.enabled ? 'sound' : 'muted');
    } catch {
      notify('当前浏览器无法播放声音');
    }
  };

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function updateMotion() {
    studio.reduced = motion.matches;
    if (motion.matches) studio.particles.clear();
  }
  updateMotion();
  motion.addEventListener('change', updateMotion);

  let previous = performance.now(),
    start = previous,
    frames = 0;
  const fps = byId('fps').querySelector('span');
  function frame(now) {
    const dt = Math.min((now - previous) / 1000, 0.065);
    previous = now;
    studio.drawOverlay(dt, paintHands, now);
    frames++;
    if (now - start >= 800) {
      fps.textContent = studio.paused
        ? '已暂停'
        : Math.round((1000 * frames) / (now - start)) + ' FPS';
      frames = 0;
      start = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  const observer = new ResizeObserver(() => studio.resize());
  observer.observe(studio.canvas);
  window.addEventListener('resize', () => studio.resize());

  return {
    pause: togglePause,
    focus: toggleFocus,
    escape: () => {
      if (document.body.classList.contains('focus')) toggleFocus();
      else if (studio.active.has('key')) studio.end('key');
      else if (studio.intro) studio.dismiss();
      else camera.stop();
    },
  };
}
