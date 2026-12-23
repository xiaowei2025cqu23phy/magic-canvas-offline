import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  reporter: 'list',
  workers: 1,
  retries: 0,
  timeout: 45000,
  expect: { timeout: 8000 },
  use: {
    browserName: 'chromium',
    channel: 'chromium',
    // Readback can move a 2D canvas from GPU to CPU halfway through a pixel test.
    // Pick a single rasterizer for reproducibility, retaining WebGL for the real model.
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] },
    viewport: { width: 1280, height: 800 },
    locale: 'zh-CN',
    serviceWorkers: 'block',
    actionTimeout: 8000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
