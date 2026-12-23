import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Checkpoints } from '../../src/engine/checkpoints.js';
import { Particles } from '../../src/engine/particles.js';
import { randomSource } from '../../src/engine/light.js';
import { DEFAULTS } from '../../src/engine/styles.js';
import { blank, validSheet } from '../../src/engine/sheet.js';

test('use the longest matching prefix without crossing a new history branch', () => {
  const [a, b, c, d] = [{}, {}, {}, {}];
  const cache = new Checkpoints();
  const short = { marks: [a, b], bitmap: { width: 40 } };
  const long = { marks: [a, b, c], bitmap: { width: 40 } };
  cache.entries.push(long, short);
  assert.equal(cache.find([a, b, c, d]), long);
  assert.equal(cache.find([a, b, d]), short);
  assert.equal(cache.find([a, d, c]), null);
  cache.clear();
  assert.equal(cache.entries.length, 0);
  assert.equal(long.bitmap.width, 0);
  const limited = new Checkpoints(100);
  limited.remember({ width: 30, height: 30 }, [a, b, c, d]);
  assert.equal(limited.entries.length, 0);
});

test('particle capacity and ring limits hold under repeated bursts and expired objects are reused', () => {
  const particles = new Particles(80);
  const pool = new Set(particles.pool);
  for (let i = 0; i < 150; i++) particles.emit(90, 120, DEFAULTS, true, true);
  assert.equal(particles.count, 80);
  assert.equal(particles.rings.length, 16);
  particles.paint({ save() {}, restore() {} }, 2);
  assert.equal(particles.count, 0);
  assert.equal(particles.rings.length, 0);
  particles.emit(120, 270, DEFAULTS);
  assert.ok(particles.count > 0);
  assert.deepEqual(new Set(particles.pool), pool);
});

test('replay random source is deterministic for any stored seed, including zero', () => {
  for (const seed of [0, 42, 0xffffffff]) {
    const a = randomSource(seed);
    const b = randomSource(seed);
    const values = Array.from({ length: 512 }, () => a());
    assert.deepEqual(
      values,
      Array.from({ length: 512 }, () => b()),
    );
    assert.ok(values.every((n) => n >= 0 && n < 1));
    assert.ok(new Set(values).size > 500);
  }
});

test('stored pen sample validation rejects malformed positions, pressure flags and palettes', () => {
  const mark = {
    width: 120,
    height: 90,
    kind: 'stroke',
    style: DEFAULTS,
    seed: 1024,
    points: [[40, 45, 0.2, 2]],
  };
  const page = (fields) => ({ ...blank(120, 90), marks: [{ ...mark, ...fields }] });
  assert.ok(validSheet(page({})));
  for (const points of [[], [[30, -3, 0, 1]], [[32, 17, 1, 3]], [[22, 18, NaN, 0]], [[1, 2, 3]]]) {
    assert.ok(!validSheet(page({ points })));
  }
  assert.ok(!validSheet(page({ style: { ...DEFAULTS, theme: 100 } })));
});
