import assert from 'node:assert/strict';
import * as THREE from '../web_assets/vendor/three.module.js';
import { buildCrownVeinSegments, trimCurveEnd } from '../vykreslovani/crown_veins.js';

const tip = new THREE.Vector3(4.33, 17.46, -0.84);
const tangent = new THREE.Vector3(0.45, 0.85, -0.25).normalize();
const { segments, maxDistance } = buildCrownVeinSegments(tip, tangent, 0.08, 20);
const longCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 10, 0)]);
const trimmed = trimCurveEnd(longCurve, 1.05);
assert.ok(trimmed.getLength() < longCurve.getLength() - 0.9, 'Trimmed trunk ends earlier so veins stay inside the crown');

const levels = new Set(segments.map(s => s.level));
assert.deepEqual([...levels].sort(), [1, 2, 3], 'Crown veins branch across 3 levels');
assert.equal(segments.filter(s => s.level === 1).length, 3, '3 primary veins fan out from the branch tip');
assert.ok(segments.filter(s => s.level === 2).length >= 9, 'Secondary veins branch off primary veins');
assert.ok(segments.filter(s => s.level === 3).length >= 18, 'Fine terminal veins taper into leaves');
for (const seg of segments) {
  assert.ok(seg.rStart > seg.rEnd && seg.rEnd > 0, `Vein L${seg.level} tapers (${seg.rStart} -> ${seg.rEnd})`);
  assert.ok(seg.offset >= 20, 'Flow distance continues monotonically from trunk end');
}
for (const primary of segments.filter(s => s.level === 1)) {
  assert.ok(primary.points[0].distanceTo(tip) < 1e-9, 'Primary veins start directly at the trunk tip');
}
assert.ok(maxDistance > 20.4, 'Max flow distance includes the branching veins');
console.log('PASS: 3-level tapered crown veins attach seamlessly to the branch tip.');
