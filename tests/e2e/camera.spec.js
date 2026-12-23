import { test, expect, open, draw, pixels, checkLayout } from './fixtures.js';
import { fakeMedia, sendHands } from './media.js';

const state = (page) => page.locator('#camera-panel');
const allStopped = (page) =>
  page.evaluate(() => window.mediaTest.tracks.map((track) => track.readyState));

for (const [mode, title] of [
  ['denied', '未获得摄像头权限'],
  ['missing', '没有找到摄像头'],
  ['broken', '本地手势模型加载失败'],
]) {
  test(
    mode + ' gives a useful error, does not block drawing, and supports retry',
    async ({ page, site }) => {
      await fakeMedia(page, mode);
      await open(page);
      expect(await page.evaluate(() => window.mediaTest.requests)).toBe(0);
      await page.locator('#gesture-mode').click();
      await expect(page.locator('#camera-status')).toHaveText(title);
      await expect(page.locator('#pointer-mode')).toHaveAttribute('aria-pressed', 'true');
      if (mode === 'broken') expect(await allStopped(page)).toEqual(['ended']);
      await page.evaluate(() => {
        window.mediaTest.mode = 'mock';
      });
      await page.locator('#retry').click();
      await expect(state(page)).toHaveAttribute('data-state', 'live');
      expect(await page.evaluate(() => window.mediaTest.modelURL)).toBe(
        site + 'mediapipe/hands.binarypb',
      );
      await page.locator('#pointer-mode').click();
      await expect(state(page)).toBeHidden();
      expect(await allStopped(page)).not.toContain('live');
      await page.evaluate((mode) => {
        window.mediaTest.mode = mode;
      }, mode);
      await page.keyboard.press('g');
      await expect(state(page)).toHaveAttribute('data-state', 'error');
      await page.locator('#exit-camera').click();
      await draw(page);
      expect((await pixels(page)).bright).toBeGreaterThan(400);
    },
  );
}

test('late permission cannot resurrect a cancelled camera', async ({ page }) => {
  await fakeMedia(page, 'late');
  await open(page);
  await page.locator('#gesture-mode').click();
  await expect(state(page)).toHaveAttribute('data-state', 'request');
  await page.locator('#pointer-mode').click();
  await page.evaluate(() => window.mediaTest.grant());
  await expect.poll(() => allStopped(page)).toEqual(['ended']);
  await expect(state(page)).toBeHidden();
  expect(await page.evaluate(() => window.mediaTest.sends)).toBe(0);
});

test('a resting hand commits the drawing and cannot bring it back immediately after clearing', async ({
  page,
}) => {
  await fakeMedia(page, 'mock');
  await page.clock.install();
  await open(page);
  await page.locator('#dismiss').click();
  const blank = await pixels(page);
  await page.locator('#gesture-mode').click();
  await expect(state(page)).toHaveAttribute('data-state', 'live');
  const rest = [0.45, 0.45, 0.9, 'Right'];
  await sendHands(page, [[0.29, 0.45, 0.9, 'Right']]);
  for (let n = 0; n < 16; n++) await sendHands(page, [rest]);
  await page.clock.fastForward(1000);
  await sendHands(page, [rest]);
  await expect(page.locator('#draft-state')).toHaveText('草稿已保存');
  await page.locator('#clear').click();
  await sendHands(page, [rest]);
  expect(await pixels(page)).toEqual(blank);
  await page.locator('#undo').click();
  expect((await pixels(page)).bright).toBeGreaterThan(blank.bright + 200);
  await page.locator('#pointer-mode').click();
});

test('model watchdog stops a hanging first frame and repeat failures stop inference', async ({
  page,
}) => {
  await page.clock.install();
  await fakeMedia(page, 'hang');
  await open(page);
  await page.locator('#gesture-mode').click();
  await expect.poll(() => page.evaluate(() => window.mediaTest.sends)).toBe(1);
  await page.clock.fastForward(21000);
  await expect(page.locator('#camera-status')).toHaveText('手势识别超时');
  expect(await allStopped(page)).toEqual(['ended']);
  await page.evaluate(() => {
    window.mediaTest.mode = 'mock';
  });
  await page.locator('#retry').click();
  await expect(state(page)).toHaveAttribute('data-state', 'live');
  await page.evaluate(() => {
    window.mediaTest.mode = 'crash';
  });
  await expect(page.locator('#camera-status')).toHaveText('手势识别已中断');
  expect(await allStopped(page)).toEqual(['ended', 'ended']);
  await draw(page);
  await expect(state(page)).toBeHidden();
});

test('two mirrored hands, single pinch edge, preview, skeleton and stale callbacks', async ({
  page,
}) => {
  await fakeMedia(page, 'mock');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.locator('#dismiss').click();
  const blank = await pixels(page);
  await page.keyboard.press('g');
  await expect(state(page)).toHaveAttribute('data-state', 'live');
  expect(await page.evaluate(() => window.mediaTest.options.maxNumHands)).toBe(2);
  expect(await page.evaluate(() => window.mediaTest.constraints.audio)).toBe(false);
  await page.locator('#preview').click();
  await expect(page.locator('#input-video')).toBeVisible();
  const a = [0.31, 0.42, 0.6, 'Left'],
    b = [0.72, 0.65, 0.7, 'Right'];
  await sendHands(page, [a, b]);
  await expect(page.locator('#camera-status')).toHaveText('已识别 2 只手');
  await expect.poll(async () => (await pixels(page, '#effects')).visible).toBeGreaterThan(500);
  await page.locator('#skeleton').click();
  await expect.poll(async () => (await pixels(page, '#effects')).visible).toBeLessThan(450);
  // Keep the tip still to isolate the pinch edge from position smoothing.
  const pinched = [a[0], a[1], 0.2, 'Left'];
  await sendHands(page, [b, pinched]);
  const burst = await pixels(page);
  expect(burst.bright).toBeGreaterThan(blank.bright + 500);
  await sendHands(page, [pinched, b]);
  expect(await pixels(page)).toEqual(burst);
  await sendHands(page, [
    [0.41, 0.37, 0.52, 'Left'],
    [0.83, 0.56, 0.61, 'Right'],
  ]);
  await sendHands(page, []);
  await expect(page.locator('#undo')).toBeEnabled();
  const ink = await pixels(page);
  expect(ink.bright).toBeGreaterThan(burst.bright);
  await page.locator('#pointer-mode').click();
  await expect(page.locator('#input-video')).toBeHidden();
  expect(await allStopped(page)).toEqual(['ended']);
  await sendHands(page, [pinched]);
  expect(await pixels(page)).toEqual(ink);
  await page.locator('#undo').click();
  expect(await pixels(page)).toEqual(blank);
});

test('camera preview, pause, replay and save stay reachable on short and narrow screens', async ({
  page,
}) => {
  await fakeMedia(page, 'mock');
  await open(page);
  await page.mouse.click(554, 383);
  await page.locator('#gesture-mode').click();
  await page.locator('#preview').click();
  await page.keyboard.press('p');
  await expect(page.locator('#camera-status')).toHaveText('手势已暂停');
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
    [844, 390],
    [761, 556],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#main-canvas')).toHaveJSProperty('width', width);
    await checkLayout(page);
  }
  await page.locator('#resume').click();
  await expect(page.locator('#camera-status')).toHaveText('请伸出手');
  await page.locator('#pointer-mode').click();
  await page.evaluate(() => {
    window.mediaTest.mode = 'denied';
  });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.locator('#gesture-mode').click();
  await expect(state(page)).toHaveAttribute('data-state', 'error');
  await checkLayout(page);
});

test('permission and live inactivity timers release both delayed and interrupted streams', async ({
  page,
}) => {
  await fakeMedia(page, 'late');
  await page.clock.install();
  await open(page);
  await page.locator('#gesture-mode').click();
  await expect(state(page)).toHaveAttribute('data-state', 'request');
  await page.clock.fastForward(46000);
  await expect(page.locator('#camera-status')).toHaveText('等待授权超时');
  await page.evaluate(() => {
    window.mediaTest.grant();
    window.mediaTest.mode = 'mock';
  });
  await expect.poll(() => allStopped(page)).toEqual(['ended']);
  await page.locator('#retry').click();
  await expect(state(page)).toHaveAttribute('data-state', 'live');
  await page.clock.fastForward(13000);
  await expect(page.locator('#camera-status')).toHaveText('手势识别超时');
  expect(await allStopped(page)).toEqual(['ended', 'ended']);
});
