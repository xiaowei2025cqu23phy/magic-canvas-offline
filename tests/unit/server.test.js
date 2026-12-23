import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serve } from '../../scripts/serve.js';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

test('serves the static app and local models under a subpath, excluding private files', async (t) => {
  const server = await serve({ base: '/studio/' });
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  const head = (path) => fetch(url + path, { method: 'HEAD' });
  assert.match((await head('/studio/')).headers.get('Content-Type'), /^text\/html/);
  const wasm = await head('/studio/mediapipe/hands_solution_wasm_bin.wasm');
  assert.equal(wasm.headers.get('Content-Type'), 'application/wasm');
  for (const path of [
    '/',
    '/studio/.git/config',
    '/studio/src/..%2Fpackage.json',
    '/studio/src/%2e%2e%5c.env',
    '/studio/%FF',
  ]) {
    assert.equal((await head(path)).status, 404);
  }
  assert.equal((await fetch(url + '/studio/', { method: 'POST' })).status, 405);
});

test('the command line switches to a free port if the requested one is occupied', async (t) => {
  const occupied = await serve();
  t.after(() => occupied.close());
  const script = fileURLToPath(new URL('../../scripts/serve.js', import.meta.url));
  const port = String(occupied.address().port);
  const child = spawn(process.execPath, [script, '--port', port], {
    windowsHide: true,
    timeout: 10000,
    env: { ...process.env, HOST: '127.0.0.1' },
  });
  const exit = once(child, 'exit');
  t.after(async () => {
    child.kill();
    await exit;
  });
  child.stdout.setEncoding('utf8');
  let output = '';
  for await (const data of child.stdout) {
    output += data;
    const url = output.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if (!url) continue;
    assert.notEqual(new URL(url).port, port);
    assert.match(await (await fetch(url)).text(), /<title>Magic Canvas Studio/);
    return;
  }
  assert.fail('No listening address was reported');
});
