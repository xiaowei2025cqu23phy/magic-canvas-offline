import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.js';

// Reproduce the README with normal user actions and clean, temporary profiles.
const click = (page, selector) => page.locator(selector).click();
const selectBrush = async (p, brush, theme, size, symmetry = 1) => {
  await p.locator('#brushes button').nth(brush).click();
  await p.locator('#colors button').nth(theme).click();
  const slider = p.locator('#size');
  const bar = await slider.boundingBox();
  await slider.click({ position: { x: 7.5 + ((size - 6) / 74) * (bar.width - 15), y: 22 } });
  for (let n = 0; n < 3; n++) {
    if (
      (await p.locator('[data-symmetry="' + symmetry + '"]').getAttribute('aria-pressed')) ===
      'true'
    )
      break;
    await p.locator('#mirror').click();
  }
};
const brushCurve = async (p, callback, count = 38) => {
  for (let j = 0; j <= count; j++) {
    await p.mouse.move(...callback(j / count));
    if (!j) await p.mouse.down();
  }
  await p.mouse.up();
};
const lotus = async (p) => {
  const x = 720,
    y = 488;
  const polar = (a, r) => [x + r * 0.93 * Math.sin(a), y - r * 0.93 * Math.cos(a)];
  await selectBrush(p, 3, 0, 23, 6);
  await brushCurve(
    p,
    (t) => polar(0.46 * Math.sin(t * 2 * Math.PI), 41 + 243 * Math.sin(t * Math.PI)),
    54,
  );
  await selectBrush(p, 0, 1, 14, 6);
  await brushCurve(
    p,
    (t) => polar(0.48 + 0.5 * Math.sin(t * 2 * Math.PI), 19 + 180 * Math.sin(t * Math.PI)),
    43,
  );
  await selectBrush(p, 4, 5, 15, 6);
  await brushCurve(
    p,
    (t) => polar((Math.PI * (t - 0.5)) / 3, 247 - 91 * Math.sin(t * Math.PI)),
    20,
  );
  await selectBrush(p, 3, 2, 16, 6);
  await brushCurve(
    p,
    (t) => polar(0.35 * Math.sin(t * 2 * Math.PI), 116 * Math.sin(t * Math.PI)),
    26,
  );
  await selectBrush(p, 0, 5, 22, 6);
  await p.mouse.click(...polar(0, 284));
  await selectBrush(p, 0, 1, 18, 1);
  await p.mouse.click(x, y);
  await p.mouse.move(0, 0);
  await p.locator('#toast.shown').waitFor({ state: 'hidden' });
  await p.locator('#draft-state').getByText('草稿已保存').waitFor();
};
const saveAs = async (p, name, project) => {
  await click(p, '#gallery');
  if (project) {
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      click(p, '#download-project'),
    ]);
    await download.saveAs(fileURLToPath(project));
    console.info('docs/star-lotus.magic.json');
  }
  await p.locator('#art-name').fill(name);
  await click(p, '#save-copy');
  await p.getByRole('button', { name, exact: true }).waitFor();
  await click(p, '#gallery-dialog [data-close]');
};
const heart = async (p) => {
  await click(p, '#clear');
  await selectBrush(p, 2, 2, 14, 2);
  const line = (t, scale = 1) => {
    const a = t * Math.PI;
    return [
      720 + 16 * Math.sin(a) ** 3 * scale * 17,
      422 -
        scale *
          15 *
          (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
    ];
  };
  await brushCurve(p, (t) => line(t), 56);
  await selectBrush(p, 1, 5, 25, 2);
  await brushCurve(p, (t) => line(t, 0.88), 51);
  await selectBrush(p, 0, 3, 13, 2);
  await brushCurve(p, (t) => [740 + t * 365, 462 + 43 * Math.sin(t * Math.PI * 2) - 15 * t], 30);
  await selectBrush(p, 0, 3, 36, 1);
  await p.mouse.click(720, 461);
  await p.mouse.move(0, 0);
};
const spiral = async (p) => {
  await click(p, '#clear');
  await selectBrush(p, 3, 4, 47, 6);
  const curve = (t, off = 0) => [
    720 + (24 + t * 229) * Math.cos(t * 4.7 + off),
    488 + (24 + t * 229) * Math.sin(t * 4.7 + off),
  ];
  await brushCurve(p, (t) => curve(t), 53);
  await selectBrush(p, 0, 3, 17, 6);
  await brushCurve(p, (t) => curve(t, 0.42), 55);
  await selectBrush(p, 0, 4, 18, 6);
  await p.mouse.click(...curve(1));
  await p.mouse.move(0, 0);
};
const folder = new URL('../docs/screenshots/', import.meta.url);
async function capture(page, name) {
  await page.mouse.move(0, 0);
  await page.locator('#toast.shown').waitFor({ state: 'hidden' });
  await page.evaluate(() => document.fonts.ready);
  // Let the post-load frame counter settle after navigation or a burst of pointer input.
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('帧率统计未更新')), 10000);
        let samples = 0;
        const counter = new MutationObserver(() => {
          if (++samples === 2) {
            counter.disconnect();
            clearTimeout(timeout);
            resolve();
          }
        });
        counter.observe(document.querySelector('#fps span'), { childList: true });
      }),
  );
  await page.screenshot({ path: 'docs/screenshots/' + name + '.png' });
  console.info('docs/screenshots/%s.png', name);
}

async function tour(browser, site, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'reduce',
    locale: 'zh-CN',
  });
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  try {
    await page.goto(site);
    await page.locator('#offline-label').getByText('离线就绪').waitFor();
    await page
      .locator('#fps span')
      .getByText(/^\d+ FPS$/)
      .waitFor();
    if (mobile) {
      await capture(page, 'mobile');
    } else {
      await capture(page, 'desktop');
      await click(page, '#dismiss');
      await lotus(page);
      await capture(page, 'artwork');
      await saveAs(page, '星海之莲', new URL('../docs/star-lotus.magic.json', import.meta.url));
      await heart(page);
      await saveAs(page, '蔷薇之心');
      await spiral(page);
      await saveAs(page, '翡翠漩涡');
      await click(page, '#gallery');
      await page.locator('.art-item').nth(2).waitFor();
      await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
      await capture(page, 'gallery');
    }
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    await page.close();
  }
}
await mkdir(folder, { recursive: true });
const server = await serve();
let browser;
try {
  browser = await chromium.launch({
    channel: 'chromium',
    args: ['--disable-accelerated-2d-canvas'],
  });
  const site = 'http://127.0.0.1:' + server.address().port + '/';
  await tour(browser, site, false);
  await tour(browser, site, true);
} finally {
  await browser?.close();
  server.close();
}
