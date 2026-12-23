import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History } from '../../src/engine/history.js';
import { blank, example, fitSheet, validSheet } from '../../src/engine/sheet.js';
import { DEFAULTS, THEMES, randomTheme, validStyle } from '../../src/engine/styles.js';

test('clear, restore, redo, branch and bound the history without mutating the old page', () => {
  const start = blank(640, 480);
  const drawing = example(640, 480, 0, 2);
  const clear = blank(640, 480);
  const history = new History(start, 2);
  history.push(drawing);
  history.push(clear);
  assert.ok(history.undo());
  assert.equal(history.current, drawing);
  assert.ok(history.redo());
  assert.equal(history.current, clear);
  history.undo();
  history.push(example(640, 480, 1, 2));
  assert.equal(history.redo(), false);
  history.push(clear);
  assert.ok(history.undo());
  assert.ok(history.undo());
  assert.equal(history.undo(), false);
  assert.equal(history.current, drawing);
  assert.equal(drawing.marks.length, 1);
});

test('fitting a portrait paper preserves aspect, centers a landscape drawing, and composes offsets', () => {
  const old = example(1000, 500, 1, 0);
  const fitted = fitSheet(old, 400, 800);
  assert.equal(fitted.marks[0].scale, 0.4);
  assert.equal(fitted.marks[0].y, 300);
  const again = fitSheet(fitted, 800, 1600);
  assert.equal(again.marks[0].scale, 0.8);
  assert.equal(again.marks[0].y, 600);
  assert.equal(old.marks[0].scale, undefined);
  assert.equal(fitSheet(fitted, 400, 800), fitted);
});

test('ignore unknown or corrupt persisted formats', () => {
  const page = example(500, 500, 0, 3);
  assert.ok(validSheet(page));
  assert.ok(!validSheet(null));
  assert.ok(!validSheet({ ...page, version: 2 }));
  assert.ok(!validSheet({ ...page, marks: [null] }));
  assert.ok(!validSheet(example(500, 500, 9, 0)));
  assert.ok(!validStyle({ ...DEFAULTS, size: 0 }));
  assert.ok(!validStyle({ ...DEFAULTS, theme: -1 }));
  assert.ok(validStyle(DEFAULTS));
});

test('shuffle cannot repeat the current color or get stuck', () => {
  THEMES.forEach((_, i) => {
    const next = new Set(THEMES.map((_, n) => randomTheme(i, () => n / THEMES.length)));
    assert.ok(!next.has(i));
    assert.equal(next.size, THEMES.length - 1);
  });
});
