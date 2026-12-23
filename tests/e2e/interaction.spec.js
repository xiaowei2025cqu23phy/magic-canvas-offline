import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, pixels, checkLayout, imageDownload } from './fixtures.js';

test('keyboard-only canvas, focus, shortcuts, pause and closing help', async ({ page }) => {
  await open(page);
  const canvas = page.locator('#main-canvas');
  for (let i = 0; i < 9 && !(await canvas.evaluate((c) => c === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(canvas).toBeFocused();
  expect(await canvas.evaluate((c) => getComputedStyle(c).outlineStyle)).toBe('solid');
  await page.keyboard.press('Escape');
  const empty = await pixels(page);
  await page.keyboard.press('Enter');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  const art = await pixels(page);
  expect(art.bright).toBeGreaterThan(empty.bright + 100);
  await page.keyboard.press('Space');
  await expect(page.locator('#pause')).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.click(400, 340);
  expect(await pixels(page)).toEqual(art);
  await page.keyboard.press('Space');
  await expect(page.locator('#resume')).toBeHidden();
  for (const [i, label] of ['星光', '花语', '霓虹', '丝带', '星链'].entries()) {
    await page.keyboard.press(String(i + 1));
    await expect(page.locator('#brushes button[aria-pressed=true]')).toHaveText(label);
  }
  await page.keyboard.press('b');
  await expect(page.locator('#brushes button[aria-pressed=true]')).toHaveText('星光');
  const selected = page.locator('#colors button[aria-pressed=true]');
  const before = await selected.getAttribute('aria-label');
  await page.keyboard.press('t');
  await expect(selected).not.toHaveAttribute('aria-label', before);
  await page.keyboard.press('m');
  await expect(page.locator('#mirror')).toHaveText('镜像');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#help-dialog button')).toBeFocused();
  await page.keyboard.press('Delete');
  expect(await pixels(page)).toEqual(art);
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('f');
  await expect(page.locator('.topbar')).toBeHidden();
  await expect(canvas).toHaveJSProperty('height', 800);
  await page.keyboard.press('Escape');
  await expect(page.locator('.topbar')).toBeVisible();
  await expect(canvas).toHaveJSProperty('height', art.height);
  expect(await pixels(page)).toEqual(art);
  await imageDownload(page, () => page.keyboard.press('Control+e'));
});

test('live brush controls, six-fold symmetry and resize without losing ink', async ({ page }) => {
  await open(page);
  await page.locator('#dismiss').click();
  await page.locator('#settings').click();
  await page.locator('#density').press('End');
  await expect(page.locator('#density-value')).toHaveText('100%');
  await page.getByRole('button', { name: '六重旋转' }).click();
  await page.getByRole('button', { name: '完成' }).click();
  await expect(page.locator('#mirror')).toHaveText('六重');
  await page.mouse.click(820, 438);
  const ink = await pixels(page);
  const centers = await page.locator('#main-canvas').evaluate((c) => {
    const ctx = c.getContext('2d');
    return Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI * i) / 3;
      const p = ctx.getImageData(640 + 180 * Math.cos(a), 362 + 180 * Math.sin(a), 1, 1).data;
      return p[0] + p[1] + p[2];
    });
  });
  expect(centers.every((total) => total > 460)).toBe(true);
  await page.setViewportSize({ width: 820, height: 1050 });
  await expect(page.locator('#main-canvas')).toHaveJSProperty('width', 820);
  expect((await pixels(page)).bright).toBeGreaterThan(100);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('#main-canvas')).toHaveJSProperty('width', 1280);
  expect(await pixels(page)).toEqual(ink);
  await page.locator('#settings').click();
  await page.locator('#reset-style').click();
  await expect(page.locator('#density')).toHaveValue('70');
  await expect(page.getByRole('button', { name: '自由' })).toHaveAttribute('aria-pressed', 'true');
});

test('reduced motion suppresses moving overlays while allowing drawing, sound is opt in', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  expect((await pixels(page, '#effects')).visible).toBe(0);
  expect(
    await page.locator('#export').evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe('0s');
  await page.mouse.click(490, 350);
  expect((await pixels(page, '#effects')).visible).toBe(0);
  expect((await pixels(page)).bright).toBeGreaterThan(50);
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.mouse.click(520, 365);
  await expect.poll(async () => (await pixels(page, '#effects')).visible).toBeGreaterThan(0);
});

test('visible toolbar controls are reachable at phone, tablet, desktop and landscape sizes', async ({
  page,
}) => {
  await open(page);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [600, 810],
    [768, 1024],
    [820, 1180],
    [1024, 650],
    [1366, 768],
    [844, 390],
    [640, 360],
  ]) {
    await test.step(width + '×' + height, async () => {
      await page.setViewportSize({ width, height });
      await expect(page.locator('#main-canvas')).toHaveJSProperty('width', width);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
      await checkLayout(page);
    });
  }
});

test('replay remains independent of the original canvas and its undo history', async ({ page }) => {
  await open(page);
  await page.locator('#dismiss').click();
  await page.mouse.click(628, 233);
  const first = await pixels(page);
  await page.keyboard.press('4');
  await page.mouse.move(259, 285);
  await page.mouse.down();
  await page.mouse.move(849, 493, { steps: 22 });
  await page.mouse.up();
  const finished = await pixels(page);
  await page.keyboard.press('r');
  await expect(page.locator('#replay-dialog')).toBeVisible();
  await page.locator('#playback').click();
  await expect(page.locator('#replay-caption')).toHaveText('回放暂停');
  await page.locator('#replay-speed').click();
  await expect(page.locator('#replay-speed')).toHaveText('2×');
  await page.locator('#playback').click();
  await expect(page.locator('#replay-caption')).toHaveText('回放完毕');
  expect(await pixels(page, '#replay-canvas')).toEqual(finished);
  await page.locator('#playback').click();
  await expect(page.locator('#replay-caption')).toHaveText('笔迹回放');
  await page.keyboard.press('Escape');
  expect(await pixels(page)).toEqual(finished);
  await page.locator('#undo').click();
  expect(await pixels(page)).toEqual(first);
});

test('automated accessibility checks for editor, settings, help and gallery', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.mouse.click(545, 334);
  for (const id of ['editor', 'settings', 'help', 'gallery', 'replay']) {
    await test.step(id, async () => {
      if (id !== 'editor') await page.locator('#' + id).click();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
      ).toEqual([]);
      if (id !== 'editor') await page.keyboard.press('Escape');
    });
  }
});

test.describe('touch device', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  test('draw with two real touch points, undo as one gesture, change color in drawer', async ({
    page,
    context,
  }) => {
    await open(page);
    await page.locator('#dismiss').tap();
    const empty = await pixels(page);
    const client = await context.newCDPSession(page);
    const dispatch = (type, touchPoints) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });
    await dispatch('touchStart', [
      { id: 1, x: 90, y: 292 },
      { id: 2, x: 310, y: 301 },
    ]);
    for (let n = 1; n <= 10; n++)
      await dispatch('touchMove', [
        { id: 1, x: 90 + n * 7, y: 292 + n * 13 },
        { id: 2, x: 310 - n * 7, y: 301 + n * 12 },
      ]);
    await dispatch('touchEnd', []);
    await expect(page.locator('#undo')).toBeEnabled();
    const ink = await pixels(page);
    expect(ink.bright).toBeGreaterThan(empty.bright + 700);
    await page.locator('#undo').tap();
    expect(await pixels(page)).toEqual(empty);
    await page.locator('#redo').tap();
    expect(await pixels(page)).toEqual(ink);
    await page.locator('#compact-color').tap();
    await checkLayout(page);
    await page.getByRole('button', { name: '冰霜凤凰' }).tap();
    await page.getByRole('button', { name: '完成' }).tap();
    await expect(page.locator('#compact-color')).toHaveAttribute('aria-label', /冰霜凤凰/);
    await page.locator('#brushes button').nth(1).tap();
    await page.touchscreen.tap(196, 357);
    expect((await pixels(page)).bright).toBeGreaterThan(ink.bright);
    await page.locator('#gallery').tap();
    await checkLayout(page);
    await page.getByRole('button', { name: '关闭作品库' }).tap();
    await imageDownload(page, () => page.locator('#export').tap());
  });
});
