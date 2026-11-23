import assert from 'node:assert/strict';
import { acceleratedZoomFactor, buildLeafVeinCurves, computeFocusBlend } from '../vykreslovani/leaf_focus.js';

const close = 3, full = 27;
assert.equal(computeFocusBlend(1, close, full), 1);
assert.equal(computeFocusBlend(full, close, full), 0);
assert.equal(computeFocusBlend(60, close, full), 0);
assert.ok(Math.abs(computeFocusBlend(Math.sqrt(close * full), close, full) - 0.5) < 1e-12);
assert.equal(acceleratedZoomFactor(close, close, full), 1);
assert.equal(acceleratedZoomFactor(full, close, full), 2.6);

let lastBlend = 1, lastFactor = 1;
for (let distance = close; distance <= full; distance += 0.25) {
  const blend = computeFocusBlend(distance, close, full);
  const factor = acceleratedZoomFactor(distance, close, full);
  assert.ok(blend >= 0 && blend <= lastBlend);
  assert.ok(factor >= lastFactor && factor <= 2.6);
  lastBlend = blend;
  lastFactor = factor;
}

const [spine, ...branches] = buildLeafVeinCurves({ length: 1.65, width: 0.96 });
assert.equal(branches.length, 6);
assert.ok(spine.getPoint(0).y < 0 && spine.getPoint(1).y > 0);
for (let index = 0; index < branches.length; index += 2) {
  const [left, right] = branches.slice(index, index + 2);
  assert.ok(left.getPoint(0).equals(right.getPoint(0)));
  assert.ok(left.getPoint(1).x < -0.2 && right.getPoint(1).x > 0.2);
  assert.ok(left.getPoint(1).y > left.getPoint(0).y);
  for (const curve of [left, right]) {
    const start = curve.getPoint(0);
    const jointGap = Math.min(...spine.getPoints(240).map(point => point.distanceTo(start)));
    assert.ok(jointGap < 0.01);
    assert.ok(curve.getPoints(16).every(point => point.toArray().every(Number.isFinite)));
  }
}
const water = buildLeafVeinCurves(undefined, -0.055);
const sugar = buildLeafVeinCurves(undefined, 0.055);
assert.ok(water[0].getPoint(0.5).x < sugar[0].getPoint(0.5).x);
console.log('PASS: leaf focus, outward zoom and connected 3D veins.');
