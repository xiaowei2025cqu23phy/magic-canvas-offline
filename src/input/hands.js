import { clamp, dot, thread } from '../engine/light.js';

const distance = (a, b, aspect) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
const validPoint = (point) => Number.isFinite(point?.x) && Number.isFinite(point.y);

export function pinchRatio(points, aspect = 1) {
  if (![0, 4, 8, 9].every((i) => validPoint(points?.[i]))) return null;
  const palm = distance(points[0], points[9], aspect);
  if (palm < 0.015) return null;
  return distance(points[4], points[8], aspect) / palm;
}

// Each result is consumed exactly once, never once per display frame.
// Match by handedness when available, then proximity, tolerating two equal labels.
export class HandTracker {
  previous = [];

  clear() {
    this.previous = [];
  }

  update(results, aspect = 1) {
    const available = [...this.previous];
    const candidates = [];
    for (const [i, points] of (results.multiHandLandmarks ?? []).slice(0, 2).entries()) {
      const ratio = pinchRatio(points, aspect);
      if (ratio === null) continue;
      candidates.push({
        points,
        ratio,
        label: results.multiHandedness?.[i]?.label,
        raw: { x: clamp(1 - points[8].x, 0, 1), y: clamp(points[8].y, 0, 1) },
      });
    }
    for (const hand of candidates) {
      const cost = (prior) =>
        distance(prior.raw, hand.raw, 1) +
        (prior.label && hand.label && prior.label !== hand.label ? 0.36 : 0);
      const best = available.sort((a, b) => cost(a) - cost(b))[0];
      if (best && distance(best.raw, hand.raw, 1) < 0.36) {
        hand.prior = available.shift();
      }
    }
    const occupied = new Set(candidates.map((h) => h.prior?.id));
    const next = candidates.map(({ points, label, raw, prior, ratio }) => {
      const id = prior?.id ?? (occupied.has('hand0') ? 'hand1' : 'hand0');
      occupied.add(id);
      const pinched = prior?.pinched ? ratio <= 0.5 : ratio < 0.35;
      const k = pinched ? 0.58 : 0.39;
      const x = prior ? prior.x + (raw.x - prior.x) * k : raw.x;
      const y = prior ? prior.y + (raw.y - prior.y) * k : raw.y;
      return {
        id,
        points,
        label,
        raw,
        pinched,
        x,
        y,
        burst: pinched && !prior?.pinched,
        fresh: !prior,
      };
    });
    this.previous = next;
    return next;
  }
}

export function handInput(studio) {
  const tracker = new HandTracker();
  const anchors = new Map();
  function resetHands() {
    studio.end('hand0');
    studio.end('hand1');
    tracker.clear();
    anchors.clear();
    studio.hands = [];
  }

  function onResults(results, aspect) {
    const hands = tracker.update(results, aspect);
    for (const id of ['hand0', 'hand1']) {
      const hand = hands.find((h) => h.id === id);
      if (!hand || hand.fresh) {
        studio.end(id);
        anchors.delete(id);
      }
    }
    for (const hand of hands) {
      const x = hand.x * studio.width,
        y = hand.y * studio.height;
      const pinch = hand.burst ? 2 : hand.pinched ? 1 : 0;
      const anchor = anchors.get(hand.id);
      if (studio.active.has(hand.id)) {
        studio.move(hand.id, x, y, pinch);
        // A brief rest lifts the pen and makes the stroke available for autosave/undo.
        studio.liftIfResting(hand.id);
      } else if (hand.burst) {
        studio.begin(hand.id, x, y, pinch, false);
      } else if (anchor) {
        // A still finger should not immediately undo the effect of Clear or Undo.
        if (Math.hypot(hand.x - anchor.x, hand.y - anchor.y) < 0.008) {
          if (hand.pinched) studio.spark(x, y, false, true);
          continue;
        }
        studio.begin(hand.id, anchor.x * studio.width, anchor.y * studio.height, pinch, false);
        studio.move(hand.id, x, y, pinch);
      }
      anchors.set(hand.id, { x: hand.x, y: hand.y });
    }
    studio.hands = hands;
    return hands.length;
  }

  return { resetHands, onResults };
}

export function paintHands(ctx, hands, width, height, skeleton) {
  ctx.save();
  for (const hand of hands) {
    const color = hand.pinched ? '#ffbc86' : '#75e7fa';
    if (skeleton) {
      const points = hand.points.map((p) =>
        validPoint(p) ? [(1 - p.x) * width, p.y * height] : null,
      );
      for (const [a, b] of window.HAND_CONNECTIONS ?? []) {
        if (points[a] && points[b]) thread(ctx, points[a], points[b], color, 1.6, 0.53);
      }
      for (const point of points) if (point) dot(ctx, ...point, 2.6, color, 0.9);
    }
    dot(ctx, hand.x * width, hand.y * height, 6, color, 0.86);
    dot(ctx, hand.x * width, hand.y * height, 2.7, '#ffffff');
  }
  ctx.restore();
}
