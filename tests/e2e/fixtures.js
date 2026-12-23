import { test as base, expect } from '@playwright/test';
import { once } from 'node:events';
import { serve } from '../../scripts/serve.js';

export function watchContext(context, site, { external, errors }) {
  const origin = new URL(site).origin;
  context.on('request', (request) => {
    const url = new URL(request.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== origin) external.push(url.href);
  });
  context.on('weberror', (event) => errors.push(event.error().message));
  context.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
}

// Serve from a non-root scope on a new port, independently of any developer server.
export const test = base.extend({
  site: [
    // eslint-disable-next-line no-empty-pattern -- Playwright requires destructuring even without dependencies.
    async ({}, use) => {
      const server = await serve({ base: '/studio/' });
      try {
        await use('http://127.0.0.1:' + server.address().port + '/studio/');
      } finally {
        const closing = once(server, 'close');
        server.close();
        server.closeAllConnections();
        await closing;
      }
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ site }, use) => use(site),
  diagnostics: [
    async ({ context, site }, use) => {
      const external = [];
      const errors = [];
      watchContext(context, site, { external, errors });
      await use({ external, errors });
      expect(external, 'No runtime network traffic outside the app origin').toEqual([]);
      expect(errors, 'No console errors or uncaught exceptions').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function open(page) {
  await page.goto('./');
  await expect(page.locator('#opening')).toBeHidden();
  await expect(page.locator('#main-canvas')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

export async function draw(
  page,
  points = [
    [241, 346],
    [392, 270],
    [591, 445],
    [811, 389],
  ],
) {
  const [first, ...rest] = points;
  await page.mouse.move(...first);
  await page.mouse.down();
  for (const point of rest) await page.mouse.move(...point, { steps: 8 });
  await page.mouse.up();
}

// Inspect the persistent layer independently from sparks, cursors, and overlays.
export async function pixels(page, selector = '#main-canvas') {
  return page.locator(selector).evaluate((canvas) => {
    const { width, height } = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    let bright = 0,
      signature = 0,
      visible = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]) visible++;
      if (data[i] + data[i + 1] + data[i + 2] > 460) bright++;
      signature =
        (Math.imul(31, signature) + data[i] + 257 * data[i + 1] + 65537 * data[i + 2]) >>> 0;
    }
    return { width, height, bright, signature, visible };
  });
}

export async function downloadFile(page, action) {
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return { name: download.suggestedFilename(), buffer: Buffer.concat(chunks) };
}

export async function imageDownload(page, action) {
  const { name, buffer: bytes } = await downloadFile(page, action);
  expect(name).toMatch(/^Magic-Canvas-.*\.png$/);
  expect(bytes.toString('ascii', 1, 4)).toBe('PNG');
  return bytes;
}

export async function checkLayout(page) {
  const bad = await page.evaluate(() => {
    const controls = Array.from(document.querySelectorAll('button:enabled,input')).filter((el) =>
      el.checkVisibility(),
    );
    const modal = document.querySelector('dialog[open]');
    return controls
      .filter((el) => {
        if (modal && !modal.contains(el)) return false;
        const rect = el.getBoundingClientRect();
        if (rect.left < 0 || rect.right > innerWidth + 1 || rect.width < 24 || rect.height < 24)
          return true;
        if (modal) return false;
        const hit = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        return !hit || !el.contains(hit);
      })
      .map((el) => el.id || el.getAttribute('aria-label') || el.textContent);
  });
  expect(bad, 'Visible controls fit and can be hit at their centers').toEqual([]);
}
