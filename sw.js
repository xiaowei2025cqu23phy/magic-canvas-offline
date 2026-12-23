// precache:start
const REVISION = '4d2b4c6e4879ceb5';
const ASSETS = [
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/mark.svg',
  'assets/maskable-512.png',
  'assets/outfit-latin.woff2',
  'index.html',
  'manifest.webmanifest',
  'mediapipe/hand_landmark_full.tflite',
  'mediapipe/hand_landmark_lite.tflite',
  'mediapipe/hands.binarypb',
  'mediapipe/hands.js',
  'mediapipe/hands_solution_packed_assets.data',
  'mediapipe/hands_solution_packed_assets_loader.js',
  'mediapipe/hands_solution_simd_wasm_bin.js',
  'mediapipe/hands_solution_simd_wasm_bin.wasm',
  'mediapipe/hands_solution_wasm_bin.js',
  'mediapipe/hands_solution_wasm_bin.wasm',
  'mediapipe/index.d.ts',
  'mediapipe/package.json',
  'src/app.js',
  'src/audio.js',
  'src/engine/brushes.js',
  'src/engine/checkpoints.js',
  'src/engine/examples.js',
  'src/engine/history.js',
  'src/engine/light.js',
  'src/engine/particles.js',
  'src/engine/render.js',
  'src/engine/replay.js',
  'src/engine/sheet.js',
  'src/engine/sky.js',
  'src/engine/studio.js',
  'src/engine/styles.js',
  'src/files.js',
  'src/input/camera.js',
  'src/input/hands.js',
  'src/input/keyboard.js',
  'src/input/pointer.js',
  'src/offline.js',
  'src/storage.js',
  'src/styles/mobile.css',
  'src/styles/panels.css',
  'src/styles/studio.css',
  'src/ui/camera-panel.js',
  'src/ui/environment.js',
  'src/ui/gallery.js',
  'src/ui/icons.js',
  'src/ui/player.js',
  'src/ui/tools.js',
];
// precache:end

const base = self.registration.scope;
const prefix = 'magic-canvas-studio:' + base + ':';
const cacheName = prefix + REVISION;
const urls = new Set(ASSETS.map((name) => new URL(name, base).href));

async function install() {
  const cache = await caches.open(cacheName);
  try {
    await cache.addAll(
      Array.from(urls, (url) => new Request(url, { cache: 'reload', redirect: 'error' })),
    );
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

// A new version waits until old tabs close. No forced reload in the middle of a stroke.
self.addEventListener('install', (event) => event.waitUntil(install()));

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(prefix) && name !== cacheName)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  url.search = '';
  const key = url.href === base ? new URL('index.html', base).href : url.href;
  if (!urls.has(key)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const hit = await cache.match(key);
      return hit || fetch(request);
    })(),
  );
});
