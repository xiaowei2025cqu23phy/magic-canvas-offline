export async function setupOffline() {
  const label = document.getElementById('offline-label');
  const status = document.getElementById('connection');
  let ready = false;
  let failed = false;

  function update() {
    const offline = !navigator.onLine;
    label.textContent = ready
      ? offline
        ? '离线使用中'
        : '离线就绪'
      : failed
        ? '未离线缓存'
        : offline
          ? '未完成缓存'
          : '缓存准备中';
    status.dataset.state = ready ? 'ready' : 'limited';
    status.title = ready
      ? '画室和手势模型均已缓存，可断网重开'
      : '重新打开可能需要本地服务或网络连接';
  }

  function fallback() {
    failed = true;
    update();
  }

  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return fallback();

  update();
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', {
      scope: './',
      updateViaCache: 'none',
    });
    const watch = () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'redundant' && !registration.active) fallback();
      });
    };
    registration.addEventListener('updatefound', watch);
    watch();
    await navigator.serviceWorker.ready;
    ready = true;
    update();
  } catch {
    fallback();
  }
}
