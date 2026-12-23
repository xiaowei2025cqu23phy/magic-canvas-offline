import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { projectBlob, readProject } from '../../src/files.js';
import { DEFAULTS } from '../../src/engine/styles.js';
import { example, fitSheet } from '../../src/engine/sheet.js';

function drawing() {
  const sheet = example(1200, 800, 2, 4);
  sheet.marks.push({
    kind: 'stroke',
    width: 1200,
    height: 800,
    seed: 472,
    style: { ...DEFAULTS, brush: 4, symmetry: 6 },
    points: [
      [280, 100, 0, 0],
      [335, 406, 0.8, 2],
      [321, 320, 0.4, 1],
    ],
  });
  return sheet;
}

test('the downloadable lotus is an editable multi-brush, sixfold project', async () => {
  const bytes = await readFile(new URL('../../docs/star-lotus.magic.json', import.meta.url));
  const sheet = await readProject(new Blob([bytes]));
  assert.ok(sheet.marks.every((mark) => mark.kind === 'stroke'));
  assert.ok(sheet.marks.some((mark) => mark.style.symmetry === 6));
  assert.ok(new Set(sheet.marks.map((mark) => mark.style.brush)).size >= 3);
});

test('portable project keeps background, geometry, brush, seed and pinch data after a resize', async () => {
  const fitted = fitSheet(drawing(), 390, 784);
  const file = projectBlob(fitted);
  assert.equal(file.type, 'application/json');
  assert.deepEqual(await readProject(file), fitted);
});

test('project reader rejects malformed, oversized and computationally excessive input before painting', async () => {
  const load = (sheet) =>
    readProject(new Blob([JSON.stringify({ format: 'magic-canvas-studio', sheet })]));
  const page = drawing();
  await assert.rejects(readProject(new Blob(['{'])), SyntaxError);
  await assert.rejects(readProject({ size: 17 * 1024 * 1024 }), RangeError);
  await assert.rejects(readProject(new Blob([JSON.stringify(page)])), /format/);
  await assert.rejects(load({ ...page, version: 3 }), /sheet/);
  await assert.rejects(load({ ...page, externalData: 'unknown' }), /field/);
  await assert.rejects(load({ ...page, marks: [page.marks[0], page.marks[0]] }), /background/);
  const mark = page.marks[1];
  mark.scale = 10;
  await assert.rejects(load(page), /transform/);
  mark.scale = 1;
  mark.style = { ...DEFAULTS, size: 6, symmetry: 6 };
  mark.points = Array.from({ length: 250 }, (_, i) => [i % 2 ? 1200 : 0, 35, 1, 0]);
  await assert.rejects(load(page), RangeError);
  assert.throws(() => projectBlob(page), RangeError);
});
