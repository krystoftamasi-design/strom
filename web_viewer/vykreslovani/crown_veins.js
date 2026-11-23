// Tapers the top end of the trunk water/sugar flow tubes and fans them out into
// 3-level branching, tapering veins entering the crown foliage (no blunt cut-off).
import * as THREE from '../web_assets/vendor/three.module.js';

const smoothstep = (e0, e1, v) => {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// Shortens a curve's top end slightly so the main line follows the branch almost
// to the tip before branching subtly inside the outer leaves.
export function trimCurveEnd(curve, trimMeters = 0.55) {
  const len = curve.getLength();
  if (len <= trimMeters * 1.5) return curve;
  const endT = Math.max(0.75, 1 - trimMeters / len);
  const steps = Math.max(24, Math.round(len * 3));
  const pts = [];
  for (let i = 0; i <= steps; i++) pts.push(curve.getPointAt((i / steps) * endT));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

// Smoothly narrows the final section (fromT..1) of a TubeGeometry to minScale of its radius.
export function taperTubeEnd(geometry, curve, fromT = 0.86, minScale = 0.45) {
  const pos = geometry.attributes.position;
  const segments = geometry.parameters.tubularSegments;
  const ringSize = geometry.parameters.radialSegments + 1;
  const center = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring++) {
    const t = ring / segments;
    if (t <= fromT) continue;
    const scale = 1 - (1 - minScale) * smoothstep(fromT, 1, t);
    curve.getPointAt(t, center);
    for (let j = 0; j < ringSize; j++) {
      const idx = ring * ringSize + j;
      vertex.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(scale).add(center);
      pos.setXYZ(idx, vertex.x, vertex.y, vertex.z);
    }
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function polylineLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += points[i].distanceTo(points[i - 1]);
  return len;
}

// Pure geometry generator: 3 levels of organically curved, tapering veins from a branch tip.
export function buildCrownVeinSegments(tip, tangent, baseRadius, flowStart = 0) {
  const dir = tangent.clone().normalize();
  const refUp = Math.abs(dir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const sideA = new THREE.Vector3().crossVectors(dir, refUp).normalize();
  const sideB = new THREE.Vector3().crossVectors(sideA, dir).normalize();

  const makeDir = (yawA, yawB, lift = 0) => dir.clone()
    .addScaledVector(sideA, yawA)
    .addScaledVector(sideB, yawB)
    .add(new THREE.Vector3(0, lift, 0))
    .normalize();

  const sampleBranch = (origin, startDir, endDir, length, steps) => {
    const pts = [origin.clone()];
    const cur = origin.clone();
    const stepDir = new THREE.Vector3();
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      stepDir.copy(startDir).lerp(endDir, u).normalize();
      cur.addScaledVector(stepDir, length / steps);
      pts.push(cur.clone());
    }
    return pts;
  };

  const segments = [];
  let maxDistance = flowStart;

  // Level 1: 3 short primary veins branching subtly right near the branch tip inside the leaves.
  const primaries = [
    { a: 0.04, b: 0.12, lift: 0.18, len: 0.52, rScale: 0.45 },
    { a: -0.52, b: 0.18, lift: 0.10, len: 0.44, rScale: 0.38 },
    { a: 0.54, b: -0.16, lift: 0.08, len: 0.42, rScale: 0.36 }
  ];

  primaries.forEach((p, pi) => {
    const startDir = makeDir(p.a * 0.45, p.b * 0.45, p.lift * 0.4);
    const endDir = makeDir(p.a * 1.15, p.b * 1.15, p.lift);
    const rStart = baseRadius * p.rScale;
    const rEnd = baseRadius * 0.13;
    const pts = sampleBranch(tip, startDir, endDir, p.len, 8);
    const len = polylineLength(pts);
    segments.push({ points: pts, rStart, rEnd, offset: flowStart, level: 1 });
    maxDistance = Math.max(maxDistance, flowStart + len);

    // Level 2: 3 lateral veins branching off each primary vein.
    const l2Fracs = [0.30, 0.56, 0.78];
    l2Fracs.forEach((fu, li) => {
      const idx = Math.max(1, Math.min(pts.length - 2, Math.round(fu * (pts.length - 1))));
      const origin = pts[idx];
      const parentDir = pts[idx + 1].clone().sub(pts[idx - 1]).normalize();
      const sign = (li + pi) % 2 === 0 ? 1 : -1;
      const lateral = new THREE.Vector3().crossVectors(parentDir, refUp);
      if (lateral.lengthSq() < 1e-4) lateral.copy(sideA);
      lateral.normalize();
      const l2Start = parentDir.clone().addScaledVector(lateral, sign * 0.52).addScaledVector(sideB, sign * 0.18).normalize();
      const l2End = parentDir.clone().addScaledVector(lateral, sign * 0.92).add(new THREE.Vector3(0, 0.12, 0)).normalize();
      const l2Len = p.len * (0.52 - 0.14 * fu);
      const rParent = rStart + (rEnd - rStart) * fu;
      const l2RStart = rParent * 0.72;
      const l2REnd = baseRadius * 0.065;
      const l2Offset = flowStart + len * fu;
      const l2Pts = sampleBranch(origin, l2Start, l2End, l2Len, 5);
      const l2ActualLen = polylineLength(l2Pts);
      segments.push({ points: l2Pts, rStart: l2RStart, rEnd: l2REnd, offset: l2Offset, level: 2 });
      maxDistance = Math.max(maxDistance, l2Offset + l2ActualLen);

      // Level 3: 2 fine terminal twigs tapering almost to a point inside the leaves.
      [0.42, 0.72].forEach((sf, si) => {
        const sIdx = Math.max(1, Math.min(l2Pts.length - 2, Math.round(sf * (l2Pts.length - 1))));
        const sOrigin = l2Pts[sIdx];
        const sParentDir = l2Pts[sIdx + 1].clone().sub(l2Pts[sIdx - 1]).normalize();
        const sSign = si === 0 ? -sign : sign;
        const sStart = sParentDir.clone().addScaledVector(lateral, sSign * 0.55).addScaledVector(sideB, sSign * 0.25).normalize();
        const sEnd = sStart.clone().add(new THREE.Vector3(0, 0.08, 0)).normalize();
        const sLen = l2Len * (0.48 - 0.15 * sf);
        const sRStart = (l2RStart + (l2REnd - l2RStart) * sf) * 0.68;
        const sREnd = baseRadius * 0.025;
        const sOffset = l2Offset + l2ActualLen * sf;
        const sPts = sampleBranch(sOrigin, sStart, sEnd, sLen, 3);
        const sActualLen = polylineLength(sPts);
        segments.push({ points: sPts, rStart: sRStart, rEnd: sREnd, offset: sOffset, level: 3 });
        maxDistance = Math.max(maxDistance, sOffset + sActualLen);
      });
    });
  });

  return { segments, maxDistance };
}

function createTaperedVeinGeometry(curve, tubularSegments, rStart, rEnd, radialSegments, flowOffset, addWaterBrushAttributes) {
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false);
  const pos = geometry.attributes.position;
  const ringSize = radialSegments + 1;
  const center = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (let ring = 0; ring <= tubularSegments; ring++) {
    const t = ring / tubularSegments;
    const radius = rStart + (rEnd - rStart) * Math.pow(t, 0.85);
    curve.getPointAt(t, center);
    for (let j = 0; j < ringSize; j++) {
      const idx = ring * ringSize + j;
      vertex.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(radius).add(center);
      pos.setXYZ(idx, vertex.x, vertex.y, vertex.z);
    }
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  addWaterBrushAttributes(geometry, curve, flowOffset);
  return geometry;
}

// Appends branching tapered vein meshes onto `parent` sharing the trunk line's exact material.
export function addCrownVeins({ parent, list = null, curve, radius, flowStart = 0, material, renderOrder = 8, addWaterBrushAttributes }) {
  const tip = curve.getPoint(1);
  const tangent = curve.getTangent(1);
  const trunkEnd = flowStart + curve.getLength();
  const { segments, maxDistance } = buildCrownVeinSegments(tip, tangent, radius, trunkEnd);
  for (const seg of segments) {
    const veinCurve = new THREE.CatmullRomCurve3(seg.points, false, 'centripetal');
    const tubularSegments = seg.level === 1 ? 14 : seg.level === 2 ? 8 : 5;
    const geometry = createTaperedVeinGeometry(veinCurve, tubularSegments, seg.rStart, seg.rEnd, 6, seg.offset, addWaterBrushAttributes);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `CrownVein_L${seg.level}`;
    mesh.renderOrder = renderOrder;
    parent.add(mesh);
    if (list) list.push(mesh);
  }
  return maxDistance;
}
