import { readFile, access } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workerSource } from '../../scripts/cache.js';

test('offline manifest includes every runtime file and is versioned by content', async () => {
  const { source, expected, files } = await workerSource();
  assert.ok(files.includes('mediapipe/hands.binarypb'));
  assert.ok(files.includes('src/app.js'));
  assert.equal(source, expected, '运行 npm run cache:update 同步离线清单和版本');
});

test('all local documentation links and screenshot references exist', async () => {
  for (const path of [
    'README.md',
    'FILE_STRUCTURE.md',
    'THIRD_PARTY_NOTICES.md',
    'docs/ARCHITECTURE.md',
    'docs/VERIFICATION.md',
  ]) {
    const page = new URL('../../' + path, import.meta.url);
    const text = await readFile(page, 'utf8');
    for (const match of text.matchAll(/\]\(([^)]+)\)|<img\s+src="([^"]+)"/g)) {
      const target = new URL(match[1] ?? match[2], page);
      if (target.protocol === 'file:') await access(target);
    }
  }
});

test('install icons have the advertised PNG dimensions and a relative installation scope', async () => {
  const manifest = JSON.parse(
    await readFile(new URL('../../manifest.webmanifest', import.meta.url), 'utf8'),
  );
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  assert.ok(manifest.icons.some((item) => item.purpose === 'maskable'));
  for (const item of manifest.icons) {
    const bytes = await readFile(new URL('../../' + item.src, import.meta.url));
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
    assert.equal(bytes.readUInt32BE(16) + 'x' + bytes.readUInt32BE(20), item.sizes);
  }
});
