import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HandTracker, pinchRatio } from '../../src/input/hands.js';

function points(x, ratio, scale = 0.2) {
  const p = Array.from({ length: 21 }, () => ({ x, y: 0.5 }));
  p[0].y += scale;
  p[4].x += scale * ratio;
  return p;
}

const result = (...pairs) => ({
  multiHandLandmarks: pairs.map(([, p]) => p),
  multiHandedness: pairs.map(([label]) => ({ label })),
});

test('pinch ratio is scale-invariant, compensates for aspect, and ignores invalid landmarks', () => {
  for (const size of [0.1, 0.3])
    assert.ok(Math.abs(pinchRatio(points(0.2, 0.3, size), 2) - 0.6) < 1e-6);
  assert.equal(pinchRatio([]), null);
  assert.equal(pinchRatio(points(0.2, 0, 0)), null);
  assert.equal(pinchRatio(points(NaN, 1)), null);
});

test('hysteresis and one burst per pinch, including movement near both boundaries', () => {
  const tracker = new HandTracker();
  const hands = [0.6, 0.31, 0.38, 0.47, 0.32, 0.52, 0.4, 0.21].map(
    (n) => tracker.update(result(['Left', points(0.1, n)]))[0],
  );
  assert.deepEqual(
    hands.map((h) => h.burst),
    [false, true, false, false, false, false, false, true],
  );
  assert.deepEqual(
    hands.map((h) => h.pinched),
    [false, true, true, true, true, false, false, true],
  );
  assert.equal(hands[0].x, 0.9);
});

test('two hands stay independent across reordering and repeated labels', () => {
  const tracker = new HandTracker();
  const a = points(0.3, 0.28),
    b = points(0.7, 0.7);
  const [left, right] = tracker.update(result(['Left', a], ['Right', b]));
  const [r, l] = tracker.update(result(['Right', b], ['Left', a]));
  assert.equal(l.id, left.id);
  assert.equal(r.id, right.id);
  assert.ok(!l.burst);
  const ambiguous = tracker.update(result(['Left', a], ['Left', b]));
  assert.notEqual(ambiguous[0].id, ambiguous[1].id);
  assert.deepEqual(tracker.update({}), []);
  assert.ok(tracker.update(result(['Right', b]))[0].fresh);
});

test('a large tracking jump starts a separate path', () => {
  const tracker = new HandTracker();
  const frame = (x) => tracker.update(result(['Left', points(x, 0.61)]))[0];
  frame(0.12);
  const smooth = frame(0.18);
  assert.ok(smooth.x > 0.82 && smooth.x < 0.88);
  const jumped = frame(0.83);
  assert.ok(jumped.fresh && jumped.x < 0.2);
});
