import { test, expect, open, draw, imageDownload, pixels, watchContext } from './fixtures.js';
import { fakeMedia } from './media.js';
import { workerSource } from '../../scripts/cache.js';
import { serve, staticFiles } from '../../scripts/serve.js';
import { readFile } from 'node:fs/promises';

test.use({ serviceWorkers: 'allow' });

test('incomplete update preserves active work and a complete update waits for old clients', async ({
  browser,
  diagnostics,
}) => {
  test.setTimeout(90000);
  const { source, revision } = await workerSource();
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const files = staticFiles('/release/');
  let version = revision;
  // Serve two distinct updates without changing a single working-tree file.
  const server = await serve({
    handler: (req, res) => {
      if (req.url === '/probe')
        return res
          .writeHead(200, { 'Content-Type': 'text/html' })
          .end('<!doctype html><link rel="icon" href="data:,">');
      if (req.url === '/release/sw.js') {
        res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache' });
        return res.end(source.replace(revision, version));
      }
      if (version === 'incomplete' && req.url === '/release/assets/icon-512.png')
        return res.writeHead(503).end();
      if (version === 'next' && req.url === '/release/index.html')
        return res
          .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(html.replace('<title>', '<title>V2 '));
      return files(req, res);
    },
  });
  const site = 'http://127.0.0.1:' + server.address().port + '/release/';
  const prefix = 'magic-canvas-studio:' + site + ':';
  let context;
  try {
    context = await browser.newContext({ baseURL: site, serviceWorkers: 'allow' });
    watchContext(context, site, diagnostics);
    // Keep an observer outside the worker scope, so all controlled clients can close.
    const observer = await context.newPage();
    await observer.goto('/probe');
    const cachesInUse = () => observer.evaluate(async () => (await caches.keys()).sort());
    const page = await context.newPage();
    await open(page);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.mouse.click(459, 328);
    await expect(page.locator('#draft-state')).toHaveText('草稿已保存');
    const artwork = await pixels(page);
    const update = async (next) => {
      version = next;
      return page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        const installed = new Promise((resolve) => {
          registration.addEventListener(
            'updatefound',
            () => {
              const worker = registration.installing;
              worker.addEventListener('statechange', () => {
                if (['installed', 'redundant'].includes(worker.state)) resolve(worker.state);
              });
            },
            { once: true },
          );
        });
        await registration.update();
        return installed;
      });
    };
    expect(await update('incomplete')).toBe('redundant');
    expect(await cachesInUse()).toEqual([prefix + revision]);
    expect(await update('next')).toBe('installed');
    expect(await cachesInUse()).toEqual([prefix + revision, prefix + 'next'].sort());
    await expect(page).toHaveTitle(/^Magic Canvas/);
    expect(await pixels(page)).toEqual(artwork);
    await page.close();
    await expect.poll(cachesInUse, { timeout: 15000 }).toEqual([prefix + 'next']);
    await context.setOffline(true);
    const upgraded = await context.newPage();
    expect((await upgraded.goto(site)).fromServiceWorker()).toBe(true);
    await expect(upgraded).toHaveTitle(/^V2 Magic Canvas/);
    await expect(upgraded.locator('#opening')).toBeHidden();
    expect(await pixels(upgraded)).toEqual(artwork);
  } finally {
    await context?.close();
    server.close();
    server.closeAllConnections();
  }
});

test('scoped atomic precache, manifest, cold offline startup, export and real MediaPipe WASM', async ({
  page,
  context,
  site,
}) => {
  test.setTimeout(90000);
  const { files, revision } = await workerSource();
  const prefix = 'magic-canvas-studio:' + site + ':';
  await page.route('**/prime', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="data:,">',
    }),
  );
  await page.goto('prime');
  await page.evaluate(async (prefix) => {
    await caches.open(prefix + 'old');
    await caches.open('magic-canvas-studio:another-scope:1');
    await caches.open('unrelated');
  }, prefix);
  await open(page);
  await expect(page.locator('#offline-label')).toHaveText('离线就绪', { timeout: 25000 });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const cache = await page.evaluate(async (name) => {
    const names = await caches.keys();
    const urls = (await (await caches.open(name)).keys()).map((r) => r.url);
    return { names, urls, scope: (await navigator.serviceWorker.ready).scope };
  }, prefix + revision);
  expect(cache.scope).toBe(site);
  expect(cache.names.sort()).toEqual(
    [prefix + revision, 'magic-canvas-studio:another-scope:1', 'unrelated'].sort(),
  );
  expect(cache.urls.sort()).toEqual(files.map((f) => site + f).sort());
  const session = await context.newCDPSession(page);
  const manifest = await session.send('Page.getAppManifest');
  expect(manifest.errors.filter((error) => error.critical)).toEqual([]);
  expect(JSON.parse(manifest.data).display).toBe('standalone');
  await page.locator('#dismiss').click();
  await draw(page);
  await expect(page.locator('#draft-state')).toHaveText('草稿已保存');
  const before = await pixels(page);
  await page.close();
  await context.setOffline(true);

  const offline = await context.newPage();
  const hits = [];
  offline.on('response', (response) =>
    hits.push({ url: response.url(), cached: response.fromServiceWorker() }),
  );
  await fakeMedia(offline, 'real');
  const navigation = await offline.goto(site + '?installed=1');
  expect(navigation.fromServiceWorker()).toBe(true);
  await expect(offline.locator('#offline-label')).toHaveText('离线使用中');
  await expect(offline.locator('#opening')).toBeHidden();
  expect(await pixels(offline)).toEqual(before);
  await offline.mouse.click(540, 345);
  expect((await pixels(offline)).bright).toBeGreaterThan(before.bright);
  await imageDownload(offline, () => offline.locator('#export').click());
  await offline.locator('#gesture-mode').click();
  await expect(offline.locator('#camera-panel')).toHaveAttribute('data-state', 'live', {
    timeout: 32000,
  });
  await expect(offline.locator('#camera-status')).toHaveText('请伸出手');
  await offline.locator('#pointer-mode').click({ timeout: 12000 });
  expect(await offline.evaluate(() => window.mediaTest.tracks[0].readyState)).toBe('ended');
  const responses = hits.filter(({ url }) => url.startsWith(site));
  expect(responses.some(({ url }) => url.endsWith('.wasm'))).toBe(true);
  expect(responses.some(({ url }) => url.endsWith('hand_landmark_full.tflite'))).toBe(true);
  expect(responses.filter((r) => !r.cached)).toEqual([]);
  expect((await offline.goto(site + 'index.html')).fromServiceWorker()).toBe(true);
  await expect(offline.locator('#offline-label')).toHaveText('离线使用中');
});

test('installability in a disposable non-incognito profile', async ({
  playwright,
  site,
  diagnostics,
}) => {
  const profile = await playwright.chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: ['--disable-accelerated-2d-canvas'],
  });
  try {
    watchContext(profile, site, diagnostics);
    const page = profile.pages()[0] ?? (await profile.newPage());
    await page.goto(site);
    await expect(page.locator('#offline-label')).toHaveText('离线就绪', { timeout: 25000 });
    const session = await profile.newCDPSession(page);
    const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
    expect(installabilityErrors).toEqual([]);
  } finally {
    await profile.close();
  }
});
