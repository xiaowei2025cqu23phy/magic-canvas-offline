import { DEFAULTS, validStyle } from './engine/styles.js';
import { validSheet } from './engine/sheet.js';

// A subdirectory deployment should not silently share another studio's artwork.
const scope = new URL('../', import.meta.url).pathname;
const namespace = 'magic-canvas-studio:' + scope;

export function preferences() {
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(namespace));
  } catch {
    // Private windows and disabled storage still get a fully functional canvas.
  }
  return {
    style: validStyle(stored?.style) ? { ...stored.style } : { ...DEFAULTS },
    seen: stored?.seen === true,
    skeleton: stored?.skeleton !== false,
  };
}

export function remember(prefs) {
  try {
    localStorage.setItem(namespace, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(namespace, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('draft');
      db.createObjectStore('gallery', { autoIncrement: true, keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('请先关闭其他版本的画板'));
  });
}

export class Library {
  async run(store, mode, operation) {
    this.connection ??= openDatabase();
    const db = await this.connection;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = operation(tx.objectStore(store));
      // The request may succeed before quota checks or a transaction abort.
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  async draft() {
    const data = await this.run('draft', 'readonly', (store) => store.get('current'));
    if (data === undefined) return null;
    if (!validSheet(data)) throw new Error('草稿格式无法读取');
    return data;
  }

  putDraft(sheet) {
    return this.run('draft', 'readwrite', (store) => store.put(sheet, 'current'));
  }

  save(sheet, preview, name) {
    return this.run('gallery', 'readwrite', (store) => store.add({ sheet, preview, name }));
  }

  // Read newest first and keep only thumbnails in the gallery view. A long-lived
  // studio should not retain all the points from every saved artwork in memory.
  async list(before) {
    const items = [];
    const range = before ? IDBKeyRange.upperBound(before, true) : null;
    let more = false;
    await this.run('gallery', 'readonly', (store) => {
      const request = store.openCursor(range, 'prev');
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (items.length === 12) {
          more = true;
          return;
        }
        const { name, id, preview } = cursor.value;
        items.push({ name, id, preview });
        cursor.continue();
      };
      return request;
    });
    return { items, more };
  }

  async get(id) {
    const entry = await this.run('gallery', 'readonly', (store) => store.get(id));
    return entry?.sheet;
  }

  remove(id) {
    return this.run('gallery', 'readwrite', (store) => store.delete(id));
  }
}
