import { Studio } from './engine/studio.js';
import { downloadPNG } from './files.js';
import { setupKeyboard } from './input/keyboard.js';
import { attachPointers } from './input/pointer.js';
import { Library, preferences, remember } from './storage.js';
import { Chimes } from './audio.js';
import { setupOffline } from './offline.js';
import { cameraUI } from './ui/camera-panel.js';
import { environment } from './ui/environment.js';
import { galleryUI } from './ui/gallery.js';
import { mountIcons } from './ui/icons.js';
import { setupPlayer } from './ui/player.js';
import { setupTools } from './ui/tools.js';

const byId = (id) => document.getElementById(id);

let toastTimer;
function notify(text) {
  const toast = byId('toast');
  toast.textContent = text;
  toast.classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('shown'), 1900);
}

async function openStudio() {
  mountIcons();
  const prefs = preferences();
  const library = new Library();
  const chimes = new Chimes();
  const state = byId('draft-state');
  const persistPreferences = () => remember(prefs);
  let draft = null;
  try {
    draft = await library.draft();
  } catch {
    draftStatus('草稿不可用', true);
  }

  function draftStatus(message, failed = false) {
    state.textContent = message;
    state.classList.toggle('failed', failed);
  }

  let revision = 0;
  async function commit(sheet) {
    syncHistory();
    const version = ++revision;
    draftStatus('正在保存…');
    try {
      await library.putDraft(sheet);
      if (version === revision && !studio.active.size) draftStatus('草稿已保存');
    } catch {
      if (version === revision) draftStatus('未保存，请导出 PNG', true);
    }
  }

  const studio = new Studio({
    canvas: byId('main-canvas'),
    effects: byId('effects'),
    style: prefs.style,
    draft,
    intro: !draft && !prefs.seen,
    onBurst: (x, pinch) => chimes.play(x, pinch),
    onStart: () => {
      prefs.seen = true;
      persistPreferences();
      syncHistory();
    },
    onChange: commit,
    onPending: () => {
      syncHistory();
      if (!state.classList.contains('failed')) draftStatus('绘制中…');
    },
  });
  const camera = cameraUI({ studio, prefs, remember: persistPreferences, notify });

  function syncHistory() {
    byId('undo').disabled = !studio.history.canUndo && !studio.active.size;
    byId('redo').disabled = !studio.history.canRedo || studio.active.size > 0;
    byId('clear').disabled = !studio.hasArt;
    byId('save').disabled = !studio.hasArt;
    byId('export').disabled = !studio.hasArt;
    byId('intro').hidden = !studio.intro;
    byId('keep').hidden = !studio.intro;
    byId('save').hidden = studio.intro;
    byId('replay').hidden = !studio.history.current.marks.some((m) => m.kind === 'stroke');
  }

  function showDialog(dialog) {
    studio.finish();
    camera.suspend(true);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () =>
      camera.suspend(studio.paused || Boolean(document.querySelector('dialog[open]'))),
    );
    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) dialog.close();
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    });
  }

  async function exportArt() {
    studio.finish();
    if (!studio.hasArt) return notify('先画一笔，再导出 PNG');
    try {
      await downloadPNG(studio.sheet);
      notify('已生成 PNG');
    } catch {
      notify('导出失败，请释放一些设备空间后重试');
    }
  }

  const actions = {
    ...environment(studio, camera, chimes, notify),
    ...setupTools({ studio, notify, remember: persistPreferences, showDialog }),
    save: galleryUI({ studio, library, showDialog, notify }),
    replay: setupPlayer(studio, showDialog, notify),
    undo: () => studio.step('undo'),
    redo: () => studio.step('redo'),
    clear: () => {
      const hadArt = studio.hasArt || studio.active.size > 0;
      studio.clear();
      if (hadArt) notify('已清空，可撤销');
    },
    camera: camera.toggle,
    help: () => showDialog(byId('help-dialog')),
    export: exportArt,
  };
  for (const id of ['undo', 'redo', 'clear', 'export', 'help', 'save', 'replay'])
    byId(id).onclick = actions[id];
  byId('dismiss').onclick = () => studio.dismiss();
  byId('keep').onclick = () => {
    studio.replace(studio.sheet);
    notify('已保留星蝶，现在可以继续画');
  };
  attachPointers(studio.canvas, studio, () => {
    studio.end('key');
    studio.cursor = null;
    camera.dismissError();
  });
  setupKeyboard(studio, actions);
  window.addEventListener('pagehide', () => studio.finish());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) studio.finish();
  });
  syncHistory();
  byId('opening').hidden = true;
}

openStudio();
setupOffline();
