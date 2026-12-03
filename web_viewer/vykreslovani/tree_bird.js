import * as THREE from 'three';

const MODEL_URL = new URL('../web_assets/ptak/sojka.glb?v=anatomy', import.meta.url).href;
const MASK_URL = new URL('../web_assets/ptak/sojka-alfa.svg?v=feathers', import.meta.url).href;
const LENGTH = 0.35;
const FOLDED_WING = 0.94;
const BIRDS = [
  { angle: -0.68, distance: 0.74, size: 1, delay: 0, bend: -1 },
  { angle: 0.15, distance: 0.85, size: 0.91, delay: 19, bend: 1 },
  { angle: 0.92, distance: 0.95, size: 0.95, delay: 37, bend: 1 }
];
// Scene visibility ranges in °C, from the most to the least tolerant visitor.
const MIN_RETURN_TEMPERATURE = -3;
const FORAGING_RANGES = [[MIN_RETURN_TEMPERATURE, 36], [MIN_RETURN_TEMPERATURE, 32], [-2, 27]];
const FULL_TURN = 2 * Math.PI;
const ground = (angle, radius) => new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
const heading = (x, z) => Math.atan2(-z, x); // The beak points along +X.
const turnBetween = (from, to) => THREE.MathUtils.euclideanModulo(to - from + Math.PI, 2 * Math.PI) - Math.PI;

function createBranchPerchIndex(branches, box) {
  const geometry = branches.geometry;
  const posAttr = geometry.attributes.position;
  const indexAttr = geometry.index;
  const vertCount = posAttr.count;
  const worldPos = new Float32Array(vertCount * 3);
  const m = branches.matrixWorld.elements;
  const m0 = m[0], m1 = m[1], m2 = m[2], m4 = m[4], m5 = m[5], m6 = m[6], m8 = m[8], m9 = m[9], m10 = m[10], m12 = m[12], m13 = m[13], m14 = m[14];
  const src = posAttr.array;
  const direct = posAttr.itemSize === 3 && !posAttr.isInterleavedBufferAttribute && src instanceof Float32Array;
  for (let i = 0; i < vertCount; i++) {
    const x = direct ? src[i * 3] : posAttr.getX(i);
    const y = direct ? src[i * 3 + 1] : posAttr.getY(i);
    const z = direct ? src[i * 3 + 2] : posAttr.getZ(i);
    worldPos[i * 3] = m0 * x + m4 * y + m8 * z + m12;
    worldPos[i * 3 + 1] = m1 * x + m5 * y + m9 * z + m13;
    worldPos[i * 3 + 2] = m2 * x + m6 * y + m10 * z + m14;
  }

  const gridSize = 32;
  const minX = box.min.x, minZ = box.min.z;
  const spanX = Math.max(1e-4, box.max.x - minX);
  const spanZ = Math.max(1e-4, box.max.z - minZ);
  const invX = gridSize / spanX;
  const invZ = gridSize / spanZ;
  const boxHeight = box.max.y - box.min.y;
  const minY = box.min.y + boxHeight * 0.35;
  const maxY = box.min.y + boxHeight * 0.82;
  const cells = Array.from({ length: gridSize * gridSize }, () => []);
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(vertCount / 3);
  const idxArr = indexAttr?.array;

  for (let t = 0; t < triCount; t++) {
    const ia = idxArr ? idxArr[t * 3] : t * 3;
    const ib = idxArr ? idxArr[t * 3 + 1] : t * 3 + 1;
    const ic = idxArr ? idxArr[t * 3 + 2] : t * 3 + 2;
    const ay = worldPos[ia * 3 + 1], by = worldPos[ib * 3 + 1], cy = worldPos[ic * 3 + 1];
    if ((ay < minY && by < minY && cy < minY) || (ay > maxY && by > maxY && cy > maxY)) continue;

    const ax = worldPos[ia * 3], az = worldPos[ia * 3 + 2];
    const bx = worldPos[ib * 3], bz = worldPos[ib * 3 + 2];
    const cx = worldPos[ic * 3], cz = worldPos[ic * 3 + 2];

    // Upward normal filter matches findPerch's normal.y >= 0.48 requirement.
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen <= 1e-10 || ny / nLen < 0.48) continue;

    const x0 = Math.max(0, Math.min(gridSize - 1, Math.floor((Math.min(ax, bx, cx) - minX) * invX)));
    const x1 = Math.max(0, Math.min(gridSize - 1, Math.floor((Math.max(ax, bx, cx) - minX) * invX)));
    const z0 = Math.max(0, Math.min(gridSize - 1, Math.floor((Math.min(az, bz, cz) - minZ) * invZ)));
    const z1 = Math.max(0, Math.min(gridSize - 1, Math.floor((Math.max(az, bz, cz) - minZ) * invZ)));
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        cells[gz * gridSize + gx].push(ia, ib, ic);
      }
    }
  }
  return { worldPos, cells, gridSize, minX, minZ, invX, invZ };
}

function findPerch(perchIndex, box, angle, radius, occupied) {
  const { worldPos, cells, gridSize, minX, minZ, invX, invZ } = perchIndex;
  const spanY = box.max.y - box.min.y;
  let best, bestScore = Infinity;
  // Probe the camera side of the crown. Favor usable branches below the top
  // foliage, away from the trunk, with an upward-facing landing surface.
  for (const offset of [0, -0.34, 0.34, -0.68, 0.68, -1.02, 1.02]) {
    for (const distance of [0.41, 0.55, 0.69, 0.27]) {
      const a = angle + offset;
      const r = radius * distance;
      const ox = Math.cos(a) * r;
      const oz = Math.sin(a) * r;
      const gx = Math.floor((ox - minX) * invX);
      const gz = Math.floor((oz - minZ) * invZ);
      if (gx < 0 || gx >= gridSize || gz < 0 || gz >= gridSize) continue;
      const bucket = cells[gz * gridSize + gx];
      for (let i = 0; i < bucket.length; i += 3) {
        const ia = bucket[i], ib = bucket[i + 1], ic = bucket[i + 2];
        const ax = worldPos[ia * 3], az = worldPos[ia * 3 + 2];
        const bx = worldPos[ib * 3], bz = worldPos[ib * 3 + 2];
        const cx = worldPos[ic * 3], cz = worldPos[ic * 3 + 2];
        const v0x = cx - ax, v0z = cz - az;
        const v1x = bx - ax, v1z = bz - az;
        const v2x = ox - ax, v2z = oz - az;
        const d00 = v0x * v0x + v0z * v0z;
        const d01 = v0x * v1x + v0z * v1z;
        const d02 = v0x * v2x + v0z * v2z;
        const d11 = v1x * v1x + v1z * v1z;
        const d12 = v1x * v2x + v1z * v2z;
        const denom = d00 * d11 - d01 * d01;
        if (Math.abs(denom) <= 1e-12) continue;
        const invDenom = 1 / denom;
        const u = (d11 * d02 - d01 * d12) * invDenom;
        if (u < 0 || u > 1) continue;
        const v = (d00 * d12 - d01 * d02) * invDenom;
        if (v < 0 || u + v > 1) continue;
        const ay = worldPos[ia * 3 + 1], by = worldPos[ib * 3 + 1], cy = worldPos[ic * 3 + 1];
        const hitY = ay + u * (cy - ay) + v * (by - ay);
        const level = (hitY - box.min.y) / spanY;
        if (level < 0.35 || level > 0.82) continue;
        let blocked = false;
        for (let k = 0; k < occupied.length; k++) {
          const p = occupied[k];
          const dx = p.x - ox, dy = p.y - hitY, dz = p.z - oz;
          if (dx * dx + dy * dy + dz * dz < 2.25) { blocked = true; break; }
        }
        if (blocked) continue;
        const score = Math.abs(level - 0.51) * 3 + Math.abs(offset) * 0.35 + Math.abs(distance - 0.55);
        if (score >= bestScore) continue;
        bestScore = score;
        best = new THREE.Vector3(ox, hitY, oz);
      }
    }
  }
  return best;
}

class OrbitFlight extends THREE.Curve {
  constructor(from, to, radius, bend) {
    super();
    this.from = from;
    this.to = to;
    this.radius = radius;
    this.startAngle = Math.atan2(from.z, from.x);
    this.startRadius = Math.hypot(from.x, from.z);
    this.endRadius = Math.hypot(to.x, to.z);
    const endAngle = Math.atan2(to.z, to.x);
    const sweep = THREE.MathUtils.euclideanModulo(bend * (endAngle - this.startAngle), FULL_TURN);
    this.sweep = bend * (sweep < 0.78 * FULL_TURN ? sweep + FULL_TURN : sweep);
    this.climbing = to.y > from.y;
  }

  getPoint(t, target = new THREE.Vector3()) {
    if (t === 0) return target.copy(this.from);
    if (t === 1) return target.copy(this.to);
    const { lerp, smoothstep } = THREE.MathUtils;
    // Gain speed on the low arc, climb outside the crown, then turn in to land.
    const angle = this.startAngle + this.sweep * t;
    const outside = lerp(this.startRadius, this.radius, smoothstep(t, 0, 0.20));
    const radius = lerp(outside, this.endRadius, smoothstep(t, 0.83, 1));
    const altitude = lerp(this.from.y, this.to.y, smoothstep(t, 0.17, 0.83));
    const lift = (this.climbing ? 0.55 : 0.8) * smoothstep(t, 0, 0.15) * (1 - smoothstep(t, 0.28, 0.48));
    const clearance = (this.climbing ? 0.8 : 0.4) * smoothstep(t, 0.64, 0.82) * (1 - smoothstep(t, 0.86, 1));
    return target.set(Math.cos(angle) * radius, altitude + lift + clearance, Math.sin(angle) * radius);
  }
}

function stylize(material, mask, lighting, { plumageRamp, plumageBump }) {
  if (!Array.isArray(plumageRamp) || plumageRamp.length !== 12 || !plumageRamp.every(Number.isFinite)) {
    throw new Error('V modelu chybí barevná paleta sojky.');
  }
  const result = new THREE.MeshLambertMaterial({
    map: material.map,
    alphaMap: mask,
    alphaToCoverage: true,
    bumpMap: material.map,
    bumpScale: plumageBump,
    side: THREE.DoubleSide
  });
  const stops = [0, 4, 8].map(index => new THREE.Vector4(...plumageRamp.slice(index, index + 4)));
  result.onBeforeCompile = shader => {
    shader.uniforms.uBirdSun = lighting.uSunDirection;
    shader.uniforms.uBirdIllumination = lighting.uSceneIllumination;
    shader.uniforms.uPlumageRamp = { value: stops };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uBirdSun;
        uniform float uBirdIllumination;
        uniform vec4 uPlumageRamp[3];`)
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <alphamap_fragment>', `
        #include <alphamap_fragment>
        float edgeWidth = clamp(fwidth(diffuseColor.a), 0.12, 0.45);
        diffuseColor.a = smoothstep(0.5 - edgeWidth, 0.5 + edgeWidth, diffuseColor.a);
        if (diffuseColor.a <= 0.0) discard;`)
      .replace('#include <opaque_fragment>', `
        float facing = dot(normalize(normal), normalize(mat3(viewMatrix) * uBirdSun));
        float band = 0.44 + 0.28 * smoothstep(-0.22, -0.17, facing)
                          + 0.28 * smoothstep(0.37, 0.42, facing);
        float daylight = clamp(uBirdIllumination / 2.7, 0.0, 1.0);
        // Blender's CONSTANT ramp defines the plumage. Widen the two hard
        // thresholds only across the pixel footprint to keep them stable.
        float pigment = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float width = clamp(fwidth(pigment), 0.005, 0.055);
        float mid = uPlumageRamp[1].x;
        float high = uPlumageRamp[2].x;
        vec3 plumage = mix(uPlumageRamp[0].yzw, uPlumageRamp[1].yzw, smoothstep(mid - width, mid + width, pigment));
        plumage = mix(plumage, uPlumageRamp[2].yzw, smoothstep(high - width, high + width, pigment));
        vec3 skyTint = vec3(0.018, 0.024, 0.043);
        vec3 shade = mix(skyTint, plumage, band * mix(0.66, 1.0, getShadowMask()));
        outgoingLight = mix(plumage * vec3(0.13, 0.17, 0.25) + skyTint * 0.18, shade, daylight);
        #undef OPAQUE
        #include <opaque_fragment>`);
  };
  return result;
}

function createGroundShadow() {
  return new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.11), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { opacity: { value: 0.13 } },
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv;
      uniform float opacity;
      void main() { gl_FragColor = vec4(0.15, 0.13, 0.12, opacity * (1.0 - smoothstep(0.05, 0.5, distance(vUv, vec2(0.5))))); }`
  }));
}

function lowestFoot(leg, angle) {
  const points = leg.geometry.attributes.position;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  let lowest = Infinity;
  for (let i = 0; i < points.count; i++) {
    lowest = Math.min(lowest, points.getX(i) * sin + points.getY(i) * cos);
  }
  return lowest;
}

function createBirdPose(model, shadowSource, config, index) {
  const bird = new THREE.Group();
  bird.name = index === 0 ? 'Sojka' : `Sojka ${index + 1}`;
  bird.visible = false;
  const pose = new THREE.Group();
  bird.add(pose);
  pose.add(model.clone());
  pose.scale.setScalar(config.size);
  const shadow = shadowSource.clone();
  shadow.visible = false;
  shadow.rotation.x = -Math.PI / 2;
  const [body, tail, legA, legB, wingA, wingB] =
    ['Body', 'Tail', 'LegA', 'LegB', 'WingA', 'WingB'].map(name => pose.getObjectByName(name));
  const legRestA = legA.position.y;
  const legRestB = legB.position.y;
  const soleA = lowestFoot(legA, 0);
  const soleB = lowestFoot(legB, 0);
  const bodyRest = body.position.y;

  const tangent = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  let route, cycle, elapsed, perchStep = -1, departure;
  return {
    bird,
    shadow,
    get canRoost() { return perchStep >= 0; },
    get departing() { return Boolean(departure); },
    cancelDeparture() { departure = undefined; },
    startDeparture(camera, quick) {
      const from = bird.position.clone();
      const forward = camera.getWorldDirection(new THREE.Vector3());
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      const cameraPosition = camera.getWorldPosition(new THREE.Vector3());
      const depth = quick ? Math.max(camera.near + 1, 2.5 + index * 0.4) : Math.max(camera.near + 3, 6 + index);
      const side = config.bend;
      const halfViewWidth = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
      const passOffset = quick ? halfViewWidth * (0.18 + index * 0.1)
        : Math.min(1 + index * 0.55, halfViewWidth * 0.60);
      const pass = cameraPosition.clone().addScaledVector(forward, depth).addScaledVector(right, side * passOffset);
      const exit = cameraPosition.clone().addScaledVector(forward, depth + 1)
        .addScaledVector(right, side * Math.max(halfViewWidth * 1.6 + 1, 5));
      pass.y = Math.max(0.8, pass.y);
      exit.y = Math.max(1.2, exit.y + 0.6);
      const rise = from.clone().lerp(pass, 0.28);
      rise.y = Math.max(from.y + 0.75, rise.y);
      const path = new THREE.CatmullRomCurve3([from, rise, pass, exit]);
      const length = path.getLength();
      const seconds = quick ? THREE.MathUtils.clamp(length / (16 + index), 0.9, 2.1)
        : THREE.MathUtils.clamp(length / (7 + index), 2.6, 6);
      departure = { kind: 'fly', from, to: exit, path, yaw: bird.rotation.y,
        seconds, elapsed: 0 };
    },
    setRoute(angle, radius, orbitRadius, perch) {
      const { bend, distance, delay } = config;
      const start = ground(angle - bend * 0.31, radius * distance);
      const forage = ground(angle, radius * (distance - 0.15));
      const end = ground(angle + bend * 0.40, radius * (distance + 0.05));
      const move = (kind, from, to, seconds, path = null) => {
        const dir = path ? path.getTangent(0, tangent) : tangent.subVectors(to, from);
        return { kind, from, to, seconds, path, yaw: heading(dir.x, dir.z) };
      };
      const fly = (from, to) => {
        const path = new OrbitFlight(from, to, orbitRadius, bend);
        return move('fly', from, to, path.getLength() / (5.7 + index * 0.22), path);
      };
      route = [
        move('walk', start, forage, 5.5),
        move('peck', forage, end, 4),
        move('walk', forage, end, 4.5)
      ];
      perchStep = perch ? route.length + 1 : -1;
      if (perch) route.push(
        fly(end, perch),
        move('rest', perch, start, 11 + index * 2),
        fly(perch, start)
      );
      else route.push(move('walk', end, start, 8));
      route.push(move('rest', start, forage, 5 + index));
      cycle = route.reduce((sum, action) => sum + action.seconds, 0);
      elapsed = delay % cycle;
    },
    update(still, delta, roosting) {
      let time, action, previous;
      if (departure) {
        departure.elapsed += delta;
        if (still || departure.elapsed >= departure.seconds) {
          bird.visible = shadow.visible = false;
          departure = undefined;
          return;
        }
        time = departure.elapsed;
        action = departure;
        previous = { yaw: departure.yaw };
      } else {
        if (!still && !roosting) elapsed = (elapsed + delta) % cycle;
        time = still || roosting ? 0 : elapsed;
        const step = roosting ? perchStep : route.findIndex(candidate => {
          if (time < candidate.seconds) return true;
          time -= candidate.seconds;
          return false;
        });
        action = route[step];
        previous = route[(step + route.length - 1) % route.length];
      }
      const { kind, from, to, seconds, path, yaw } = action;
      const t = time / seconds;
      const walking = kind === 'walk' && !still;
      const flight = Boolean(path);
      const stepPhase = time * Math.PI * 2.8;
      const stepAmount = walking ? Math.min(1, time * 5, (seconds - time) * 5) : 0;
      const stride = Math.sin(stepPhase) * stepAmount;
      const dip = kind === 'peck' ? Math.max(0, Math.sin(time * Math.PI * 2.8)) ** 5 * 0.62 : 0;
      const prevTangent = previous.path?.getTangent(1, tangent);
      const prevYaw = prevTangent ? heading(prevTangent.x, prevTangent.z) : previous.yaw;
      const turn = turnBetween(prevYaw, yaw);
      bird.position.copy(from);
      bird.rotation.y = still ? yaw : prevYaw + turn * THREE.MathUtils.smoothstep(time, 0, 0.42);
      pose.rotation.set(0, 0, 0);
      if (walking) bird.position.lerp(to, t);
      if (kind === 'rest') bird.rotation.y += Math.sin(time * 0.85) * 0.23;
      let spread = 0, flap = 0, recovery = 0, tucked = 0, reach = 0, flare = 0;
      if (flight) {
        const progress = THREE.MathUtils.smoothstep(t, 0, 1);
        path.getPointAt(progress, bird.position);
        path.getTangentAt(progress, tangent);
        path.getTangentAt(Math.min(1, progress + 0.025), ahead);
        const flightYaw = heading(tangent.x, tangent.z);
        const yawAhead = heading(ahead.x, ahead.z);
        const curve = turnBetween(flightYaw, yawAhead);
        bird.rotation.y = prevYaw + turnBetween(prevYaw, flightYaw) * THREE.MathUtils.smoothstep(t, 0, 0.08);
        const airborne = Math.sin(t * Math.PI);
        flare = THREE.MathUtils.smoothstep(t, 0.78, 0.94) * (1 - THREE.MathUtils.smoothstep(t, 0.94, 1));
        pose.rotation.x = THREE.MathUtils.clamp(curve * 2.5, -0.36, 0.36) * airborne;
        pose.rotation.z = THREE.MathUtils.clamp(Math.asin(tangent.y), -0.52, 0.64) * Math.min(1, airborne * 3)
          + flare * 0.34;
        tucked = THREE.MathUtils.smoothstep(t, 0.03, 0.16) * (1 - THREE.MathUtils.smoothstep(t, 0.76, 0.94));
        reach = flare;
        spread = THREE.MathUtils.smoothstep(t, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(t, 0.91, 1));
        const glide = THREE.MathUtils.smoothstep(t, 0.53, 0.68) * (1 - THREE.MathUtils.smoothstep(t, 0.80, 0.91));
        const beat = (time * (4.6 + 0.22 * index) + index / 3) % 1;
        const downstroke = beat < 0.42;
        const strokePhase = downstroke ? beat / 0.42 : (beat - 0.42) / 0.58;
        const stroke = Math.cos(Math.PI * strokePhase) * (downstroke ? -1 : 1);
        flap = stroke * (0.76 - glide * 0.66) - flare * 0.14;
        recovery = downstroke ? 0 : Math.sin(Math.PI * strokePhase) * (1 - glide);
      }

      const settle = !still && !roosting && !flight && previous.path && time < 0.35
        ? Math.sin(Math.PI * time / 0.35) : 0;
      body.position.y = bodyRest + Math.abs(stride) * 0.035 - settle * 0.085;
      body.rotation.z = -dip + stride * 0.045;
      tail.rotation.z = -flare * 0.24 + dip * 0.25 + stride * 0.075;
      tail.scale.z = 1 + flare * 0.30;
      legA.rotation.z = flight ? -tucked * 0.78 + reach * 0.36 : stride * 0.25;
      legB.rotation.z = flight ? legA.rotation.z : -stride * 0.25;
      const swing = Math.cos(stepPhase) * stepAmount;
      legA.position.y = legRestA - (flight ? 0 : lowestFoot(legA, legA.rotation.z) - soleA)
        + Math.max(0, swing) * 0.14 + tucked * 0.15;
      legB.position.y = legRestB - (flight ? 0 : lowestFoot(legB, legB.rotation.z) - soleB)
        + Math.max(0, -swing) * 0.14 + tucked * 0.15;
      const wingPitch = THREE.MathUtils.lerp(FOLDED_WING, flap, spread);
      const sweepBack = THREE.MathUtils.lerp(0.34, 0.06 + recovery * 0.29, spread);
      const wingSpan = THREE.MathUtils.lerp(0.34, 1 - recovery * 0.17, spread);
      wingA.rotation.set(wingPitch, -sweepBack, recovery * 0.13, 'YXZ');
      wingB.rotation.set(-wingPitch, sweepBack, recovery * 0.13, 'YXZ');
      wingA.scale.z = wingB.scale.z = wingSpan;

      bird.visible = true;
      shadow.visible = bird.position.y < 0.12;
      if (shadow.visible) {
        shadow.position.set(bird.position.x - 0.01, 0.008, bird.position.z);
        shadow.rotation.z = bird.rotation.y;
      }
    }
  };
}

export function createTreeBird({ scene, loader, textureLoader, camera, lighting, reducedMotion }) {
  let flock, loading = false, failed = false, attached, roostingBird, previousMode;
  function load() {
    if (loading || failed) return;
    loading = true;
    Promise.all([loader.loadAsync(MODEL_URL), textureLoader.loadAsync(MASK_URL)]).then(([{ scene: model }, mask]) => {
      const nodes = ['Body', 'Tail', 'LegA', 'LegB', 'Beak', 'WingA', 'WingB'].map(name => model.getObjectByName(name));
      if (nodes.some(node => !node?.isMesh)) throw new Error('V modelu chybí část sojky.');
      const box = new THREE.Box3().setFromObject(model);
      const scale = LENGTH / (box.max.x - box.min.x);
      model.scale.setScalar(scale);
      model.position.y = -box.min.y * scale;
      const [body, tail, , , beak, wingA, wingB] = nodes;
      mask.flipY = false; // Use the same glTF UVs as the plumage texture.
      mask.needsUpdate = true;
      const material = stylize(body.material, mask, lighting, body.userData);
      for (const node of nodes) {
        node.material = material;
        node.receiveShadow = true;
      }
      model.updateMatrixWorld(true);
      for (const node of [tail, beak, wingA, wingB]) body.attach(node);
      const shadow = createGroundShadow();
      flock = BIRDS.map((config, index) => createBirdPose(model, shadow, config, index));
      for (const { bird, shadow } of flock) scene.add(bird, shadow);
    }).catch(error => {
      failed = true;
      console.warn('Model sojky se nepodařilo načíst.', error);
    }).finally(() => { loading = false; });
  }

  return {
    update(active, branches, delta, airTemperature, sunElevation, winter) {
      const away = winter || airTemperature < MIN_RETURN_TEMPERATURE;
      let visibleCount = 0;
      for (const [low, high] of FORAGING_RANGES) {
        if (!(airTemperature >= low && airTemperature <= high)) break;
        visibleCount++;
      }
      if (!active || !branches?.visible || (!away && visibleCount === 0)) {
        previousMode = undefined;
        for (const pose of flock || []) {
          pose.cancelDeparture();
          pose.bird.visible = pose.shadow.visible = false;
        }
        return;
      }
      if (!flock) {
        if (!away) load();
        return;
      }
      if (!away && attached !== branches) {
        previousMode = undefined;
        branches.updateWorldMatrix(true, false);
        const box = new THREE.Box3().setFromObject(branches);
        const radius = Math.max(3, Math.min(box.max.x - box.min.x, box.max.z - box.min.z) * 0.5);
        const orbitRadius = Math.hypot(
          Math.max(Math.abs(box.min.x), Math.abs(box.max.x)),
          Math.max(Math.abs(box.min.z), Math.abs(box.max.z))
        ) + 1.0;
        const centerAngle = Math.atan2(camera.position.z, camera.position.x);
        const occupied = [];
        const perchIndex = createBranchPerchIndex(branches, box);
        flock.forEach((bird, index) => {
          bird.cancelDeparture();
          const angle = centerAngle + BIRDS[index].angle;
          const perch = findPerch(perchIndex, box, angle, radius, occupied);
          if (perch) occupied.push(perch);
          bird.setRoute(angle, radius, orbitRadius + index * 0.45, perch);
        });
        roostingBird = flock.find(bird => bird.canRoost);
        attached = branches;
      }
      const night = sunElevation <= 0;
      const mode = away ? 'away' : night ? 'night' : 'day';
      const still = reducedMotion.matches;
      if (mode !== previousMode) {
        for (const pose of flock) {
          const leaveAtDusk = mode === 'night' && previousMode === 'day' && pose !== roostingBird;
          if (!still && pose.bird.visible && ((away && delta > 0) || leaveAtDusk)) {
            if (away || !pose.departing) pose.startDeparture(camera, away);
          } else {
            pose.cancelDeparture();
          }
        }
      }
      previousMode = mode;
      const pace = 0.45 + 0.55 * THREE.MathUtils.smoothstep(sunElevation, 0, 10);
      flock.forEach((pose, index) => {
        if (pose.departing) {
          pose.update(still, delta, false);
        } else if (!away && (night ? pose === roostingBird : index < visibleCount)) {
          pose.update(still, delta * pace, night);
        } else {
          pose.bird.visible = pose.shadow.visible = false;
        }
      });
    }
  };
}
