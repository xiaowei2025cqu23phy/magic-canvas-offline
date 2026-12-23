import {
  test,
  expect,
  open,
  draw,
  pixels,
  imageDownload,
  downloadFile,
  watchContext,
  checkLayout,
} from './fixtures.js';

test('instant startup without capture, optional preview and persistent first stroke', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.cameraRequests = 0;
    navigator.mediaDevices.getUserMedia = () => {
      window.cameraRequests++;
      return Promise.reject(new DOMException('Denied', 'NotAllowedError'));
    };
  });
  await open(page);
  await expect(page).toHaveTitle(/Magic Canvas Studio/);
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#undo')).toBeDisabled();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => window.cameraRequests)).toBe(0);
  await checkLayout(page);
  const preview = await pixels(page);
  expect(preview.bright).toBeGreaterThan(8000);
  await draw(page);
  await expect(page.locator('#intro')).toBeHidden();
  await expect(page.locator('#draft-state')).toHaveText('草稿已保存');
  const ink = await pixels(page);
  expect(ink.bright).toBeGreaterThan(500);
  expect(ink.bright).toBeLessThan(preview.bright);
  await page.mouse.down();
  await expect(page.locator('#draft-state')).toHaveText('绘制中…');
  await page.mouse.up();
  await expect(page.locator('#draft-state')).toHaveText('草稿已保存');
  await page.locator('#undo').click();
  await expect(page.locator('#draft-state')).toHaveText('草稿已保存');
  await page.reload();
  await expect(page.locator('#opening')).toBeHidden();
  await expect(page.locator('#intro')).toBeHidden();
  expect(await pixels(page)).toEqual(ink);
  await expect(page.locator('#undo')).toBeDisabled();
});

test('click blossoms, distinct brushes, colors, multiple undo/redo and recoverable clear', async ({
  page,
}) => {
  await open(page);
  await page.locator('#dismiss').click();
  const blank = await pixels(page);
  await page.mouse.click(674, 398);
  const flower = await pixels(page);
  expect(flower.bright).toBeGreaterThan(blank.bright + 40);
  await expect(page.locator('#undo')).toBeEnabled();
  await page.locator('#brushes button').nth(2).click();
  await expect(page.getByRole('button', { name: '霓虹', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: '琥珀流光' }).click();
  await draw(page);
  const drawing = await pixels(page);
  expect(drawing.bright).toBeGreaterThan(flower.bright + 400);
  await page.locator('#clear').click();
  expect(await pixels(page)).toEqual(blank);
  await expect(page.locator('#clear')).toBeDisabled();
  await page.locator('#undo').click();
  expect(await pixels(page)).toEqual(drawing);
  await page.keyboard.press('Control+z');
  expect(await pixels(page)).toEqual(flower);
  await page.keyboard.press('Control+Shift+z');
  expect(await pixels(page)).toEqual(drawing);
  await page.locator('#redo').click();
  expect(await pixels(page)).toEqual(blank);
  await page.keyboard.press('Control+z');
  await page.mouse.click(811, 392);
  await expect(page.locator('#redo')).toBeDisabled();
  await page.keyboard.press('Delete');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+y');
  expect(await pixels(page)).toEqual(blank);
});

test('PNG decodes as opaque high-resolution art, without the UI or cursor', async ({ page }) => {
  await open(page);
  await page.locator('#dismiss').click();
  await page.mouse.click(640, 438);
  await page.locator('#main-canvas').focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowRight');
  const bytes = await imageDownload(page, () => page.keyboard.press('Control+e'));
  const { width, height } = await pixels(page);
  expect(bytes.readUInt32BE(16)).toBe(width * 2);
  expect(bytes.readUInt32BE(20)).toBe(height * 2);

  const sample = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const px = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
    return {
      tip: px(canvas.width / 2, canvas.height / 2),
      corner: px(0, 0),
      cursor: px(canvas.width / 2 + 256, canvas.height / 2),
      toolbar: px(canvas.width / 2, canvas.height - 120),
    };
  }, bytes.toString('base64'));
  expect(sample.tip.slice(0, 3).every((c) => c > 180)).toBe(true);
  for (const pixel of [sample.corner, sample.toolbar, sample.cursor]) {
    expect(pixel[3]).toBe(255);
    expect(Math.max(...pixel.slice(0, 3))).toBeLessThan(100);
  }
});

test('store a named version, browse examples, restore, undo a replacement and confirm deletion', async ({
  page,
}) => {
  await open(page);
  await page.locator('#keep').click();
  const butterfly = await pixels(page);
  await page.locator('#gallery').click();
  const title = '画作 <T> / ? 123';
  await page.locator('#art-name').fill(title);
  await page.locator('#save-copy').click();
  await expect(page.locator('#collection img')).toBeVisible();
  await expect(page.locator('.art-item .art-card')).toHaveText(title);
  await page.getByRole('button', { name: '月落星环' }).click();
  const planet = await pixels(page);
  expect(planet.signature).not.toBe(butterfly.signature);
  await page.locator('#gallery').click();
  await page.locator('.art-item .art-card').click();
  await expect(page.locator('#gallery-dialog')).toBeHidden();
  expect(await pixels(page)).toEqual(butterfly);
  await page.keyboard.press('Control+z');
  expect(await pixels(page)).toEqual(planet);
  await page.keyboard.press('Control+s');
  await expect(page.locator('#toast')).toHaveText('已保存到作品库');
  await page.reload();
  await page.locator('#gallery').click();
  await expect(page.locator('.art-item')).toHaveCount(2);
  const remove = page.getByRole('button', { name: '删除 ' + title });
  await remove.click();
  await page.getByText('取消', { exact: true }).click();
  await expect(page.locator('.art-item')).toHaveCount(2);
  await remove.click();
  await page.getByText('删除', { exact: true }).click();
  await expect(page.locator('.art-item')).toHaveCount(1);
});

test('storage denial leaves a usable studio and clearly reports unsaved work', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['indexedDB', 'localStorage'])
      Object.defineProperty(window, name, {
        get: () => {
          throw new DOMException('Denied', 'SecurityError');
        },
      });
  });
  await open(page);
  await draw(page);
  await expect(page.locator('#draft-state')).toHaveText(/未保存/);
  await page.locator('#save').click();
  await expect(page.locator('#toast')).toHaveText(/未能保存/);
  await page.locator('#gallery').click();
  await expect(page.locator('#collection')).toHaveText(/不可用/);
  const project = await downloadFile(page, () => page.locator('#download-project').click());
  expect(JSON.parse(project.buffer.toString('utf8')).sheet.marks).toHaveLength(1);
  await page.keyboard.press('Escape');
  await imageDownload(page, () => page.locator('#export').click());
});

test('gallery pages newest first and reopens a stroke from the second page', async ({ page }) => {
  await open(page);
  await page.mouse.click(505, 313);
  await expect(page.locator('#draft-state')).toHaveText('草稿已保存');
  const saved = await pixels(page);
  await page.evaluate(async () => {
    const { Library } = await import('./src/storage.js');
    const { thumbnail } = await import('./src/engine/render.js');
    const library = new Library();
    const sheet = await library.draft();
    const preview = thumbnail(sheet);
    for (let i = 1; i <= 13; i++) await library.save(sheet, preview, '版本 ' + i);
  });
  await page.locator('#clear').click();
  await page.locator('#gallery').click();
  await expect(page.locator('.art-item')).toHaveCount(12);
  await expect(page.locator('.art-item .art-card').first()).toHaveText('版本 13');
  await page.locator('#more-art').click();
  await expect(page.locator('.art-item')).toHaveCount(13);
  await expect(page.locator('#more-art')).toBeHidden();
  await page.getByRole('button', { name: '版本 1', exact: true }).click();
  await expect(page.locator('#gallery-dialog')).toBeHidden();
  expect(await pixels(page)).toEqual(saved);
});

test('a portable project reopens in an isolated browser profile and invalid files leave art intact', async ({
  page,
  browser,
  site,
  diagnostics,
}) => {
  await open(page);
  await page.locator('#keep').click();
  await page.keyboard.press('5');
  await page.keyboard.press('m');
  await draw(page);
  const source = await pixels(page);
  await page.locator('#gallery').click();
  const project = await downloadFile(page, () => page.locator('#download-project').click());
  expect(project.name).toMatch(/\.magic\.json$/);
  expect(JSON.parse(project.buffer.toString('utf8')).sheet.marks).toHaveLength(2);
  const other = await browser.newContext({
    baseURL: site,
    viewport: page.viewportSize(),
    serviceWorkers: 'block',
  });
  try {
    watchContext(other, site, diagnostics);
    const dest = await other.newPage();
    await open(dest);
    await expect(dest.locator('#intro')).toBeVisible();
    await dest.locator('#dismiss').click();
    const blank = await pixels(dest);
    await dest.locator('#gallery').click();
    await expect(dest.locator('#download-project')).toBeDisabled();
    const [picker] = await Promise.all([
      dest.waitForEvent('filechooser'),
      dest.locator('#open-project').click(),
    ]);
    await picker.setFiles({ ...project, mimeType: 'application/json' });
    await expect(dest.locator('#gallery-dialog')).toBeHidden();
    await expect(dest.locator('#replay')).toBeVisible();
    expect(await pixels(dest)).toEqual(source);
    await dest.locator('#gallery').click();
    await dest.locator('#project-file').setInputFiles({
      name: 'bad.magic.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"format":"unknown"}'),
    });
    await expect(dest.locator('#gallery-message')).toContainText('当前画布已保留');
    await dest.keyboard.press('Escape');
    expect(await pixels(dest)).toEqual(source);
    await dest.locator('#undo').click();
    expect(await pixels(dest)).toEqual(blank);
    await dest.locator('#redo').click();
    expect(await pixels(dest)).toEqual(source);
  } finally {
    await other.close();
  }
});
