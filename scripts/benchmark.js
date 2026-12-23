import { chromium } from '@playwright/test';
import { serve } from './serve.js';

// A repeatable CPU comparison for the transient layer, independent of GPU model,
// requestAnimationFrame scheduling and swipe speed. Do not use it as an FPS limit.
async function measure() {
  const { Particles } = await import('./src/engine/particles.js');
  const { randomSource } = await import('./src/engine/light.js');
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const original = Math.random;
  const rows = [];
  try {
    Math.random = randomSource(3497);
    for (const [count, brush] of [
      [150, 0],
      [150, 1],
      [600, 0],
      [600, 1],
      [1100, 0],
    ]) {
      const fx = new Particles(count);
      const style = { brush, size: 32, density: 70, theme: 0 };
      for (let i = 0; fx.count < count; i++) {
        fx.emit(70 + ((i * 37) % 1120), 40 + ((i * 47) % 640), style, brush === 0);
      }
      const times = [];
      for (let frame = 0; frame < 28; frame++) {
        const start = performance.now();
        ctx.clearRect(0, 0, 1280, 720);
        fx.paint(ctx, 0.005);
        // Read back to avoid only timing a deferred list of drawing commands.
        ctx.getImageData(0, 0, 1, 1);
        if (frame >= 3) times.push(performance.now() - start);
      }
      times.sort((a, b) => a - b);
      const quantile = (p) => Number(times[Math.ceil(p * times.length) - 1].toFixed(1));
      rows.push({
        effect: brush ? 'flowers' : 'bursts',
        count,
        medianMs: quantile(0.5),
        p95Ms: quantile(0.95),
      });
    }
    return rows;
  } finally {
    Math.random = original;
  }
}

const server = await serve();
let browser;
try {
  browser = await chromium.launch({
    channel: 'chromium',
    args: ['--disable-accelerated-2d-canvas'],
  });
  const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  await page.locator('#dismiss').click();
  console.info('Chromium %s · software Canvas 2D · 1280 × 720', browser.version());
  console.table(await page.evaluate(measure));
} finally {
  await browser?.close();
  server.close();
}
