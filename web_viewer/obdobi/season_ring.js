import * as THREE from '../web_assets/vendor/three.module.js';
import { createSeasonTimeline } from './season_timeline.js?v=photosynthesis-summer-1';
import { seasonPositionForDay } from './beech_phenology.js?v=stock-history-1';
import { createSugarStockHistory } from '../okna/sugar_stock_history.js?v=stock-history-1';

const SEASONS = ['spring', 'summer', 'autumn', 'latefall'];
const LABELS = ['JARO', 'LÉTO', 'PODZIM', 'ZIMA'];
const QUARTER = Math.PI / 2;
const RING_MARKER_X = 0.5;
const angleDifference = value => Math.atan2(Math.sin(value), Math.cos(value));

export function createSeasonRing({ scene, camera, controls, canvas, model, onMove }) {
  const radius = 8.5;
  const elevation = 0.12;
  const group = new THREE.Group();
  group.name = 'SeasonRing';
  group.position.y = elevation;
  group.visible = false;
  scene.add(group);
  const timeline = createSeasonTimeline(model);
  document.documentElement.style.setProperty('--season-ring-marker-x', `${RING_MARKER_X * 100}%`);
  const stockReadout = document.createElement('div');
  stockReadout.className = 'season-sugar-stock';
  stockReadout.hidden = true;
  stockReadout.innerHTML = '<output aria-label="Zásoba cukrů" aria-live="off"></output><span class="stock-unit" aria-hidden="true">kg</span>';
  const stockValue = stockReadout.querySelector('output');
  const stockNumber = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
  document.querySelector('.chapter-panel').append(stockReadout);
  const viewProjection = new THREE.Matrix4();
  function rotationForDate(position) {
    camera.updateMatrixWorld();
    const matrix = viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    const ndcX = 2 * RING_MARKER_X - 1;
    // Intersect the marker's vertical screen line with the ground-level circle.
    const normalX = matrix[0] - ndcX * matrix[3];
    const normalZ = matrix[8] - ndcX * matrix[11];
    const offset = (matrix[4] - ndcX * matrix[7]) * elevation + matrix[12] - ndcX * matrix[15];
    const length = Math.hypot(normalX, normalZ);
    let front = Math.atan2(camera.position.x, camera.position.z);
    if (length > 0 && Math.abs(offset) <= radius * length) {
      const x = normalX / length;
      const z = normalZ / length;
      const distance = -offset / length;
      const side = Math.sign(-z * camera.position.x + x * camera.position.z) || 1;
      const span = side * Math.sqrt(Math.max(0, radius * radius - distance * distance));
      front = Math.atan2(x * distance - z * span, z * distance + x * span);
    }
    return front - (position - 0.5) * QUARTER;
  }
  group.rotation.y = rotationForDate(timeline.position);

  // A flat annular ribbon in XZ. The supplied vertical brush runs along it,
  // with its transparent sides across the ribbon's width.
  const positions = [], uvs = [], indices = [], seasons = [];
  const sectionsPerSeason = 1;
  const sectionCount = SEASONS.length * sectionsPerSeason;
  const stepsPerSection = 96;
  const sectionAngle = Math.PI * 2 / sectionCount;
  const gapAngle = 0.075;
  const ribbonWidth = 0.85;
  const sectionLength = radius * (sectionAngle - gapAngle);
  for (let section = 0; section < sectionCount; section++) {
    const base = positions.length / 3;
    // One continuous brush stroke per season; only season boundaries have gaps.
    for (let step = 0; step <= stepsPerSection; step++) {
      const angle = (section - 0.5) * sectionAngle + gapAngle / 2
        + step / stepsPerSection * (sectionAngle - gapAngle);
      for (let side = 0; side < 2; side++) {
        const r = radius + (side - 0.5) * ribbonWidth;
        positions.push(Math.sin(angle) * r, 0, Math.cos(angle) * r);
        seasons.push(section);
        // Fit the whole vertical brush to each arc, without partial repeats/seams.
        uvs.push(side, step / stepsPerSection);
      }
      if (step < stepsPerSection) {
        const a = base + step * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aRingSeason', new THREE.Float32BufferAttribute(seasons, 1));
  geometry.setIndex(indices);
  const brush = new THREE.TextureLoader().load(
    new URL('../../obrazky/textury/OVLADACI%20LINKA/LINKA.png', import.meta.url).href);
  brush.wrapT = THREE.ClampToEdgeWrapping;
  brush.colorSpace = THREE.SRGBColorSpace;
  brush.anisotropy = 4;
  const ink = new THREE.Color(0x171813);
  const activeInk = new THREE.Color(0x52a52e);
  const activeIndex = { value: SEASONS.indexOf(model.season) };
  const material = new THREE.MeshBasicMaterial({
    map: brush, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    alphaTest: 0.025, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1
  });
  // Preserve the brush edges and clip each stroke to a softly rounded capsule.
  material.customProgramCacheKey = () => 'season_ring_linka_active_1';
  material.onBeforeCompile = shader => {
    shader.uniforms.uRingInk = { value: ink };
    shader.uniforms.uActiveRingInk = { value: activeInk };
    shader.uniforms.uActiveRingSeason = activeIndex;
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float aRingSeason;\nvarying float vRingSeason;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRingSeason = aRingSeason;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nuniform vec3 uRingInk;\nuniform vec3 uActiveRingInk;\nuniform float uActiveRingSeason;\nvarying float vRingSeason;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
       diffuseColor.rgb = abs(vRingSeason - uActiveRingSeason) < 0.5 ? uActiveRingInk : uRingInk;
       float strokeLength = ${sectionLength.toFixed(6)};
       float capRadius = ${(ribbonWidth / 2).toFixed(6)};
       float alongStroke = vMapUv.y * strokeLength;
       float acrossStroke = (vMapUv.x - 0.5) * ${(ribbonWidth).toFixed(6)};
       vec2 capOffset = vec2(alongStroke - clamp(alongStroke, capRadius, strokeLength - capRadius), acrossStroke);
       float roundedCoverage = 1.0 - smoothstep(capRadius - 0.035, capRadius, length(capOffset));
       diffuseColor.a *= roundedCoverage;`);
  };
  const ringMesh = new THREE.Mesh(geometry, material);
  ringMesh.renderOrder = 10;
  group.add(ringMesh);

  // Calendar position determines angle. The orange band's radial width is the reserve.
  const stockHistory = createSugarStockHistory();
  let stockReference = [];
  let stockNeedsRedraw = true;
  let lastStockPosition;
  let lastReserve;
  let lastCapacity;
  const stockRing = new THREE.Group();
  stockRing.name = 'SugarStockRing';
  stockRing.position.y = 0.03;
  stockRing.visible = false;
  group.add(stockRing);
  const stockSegments = 365;
  const stockInnerRadius = radius - 1.65;
  // The textured season ring itself acts as the outer capacity boundary.
  const stockOuterRadius = radius - 0.12;
  const stockGeometry = new THREE.RingGeometry(stockInnerRadius, stockOuterRadius, stockSegments, 1);
  stockGeometry.rotateX(-QUARTER);
  const stockUv = stockGeometry.getAttribute('uv');
  for (let i = 0; i <= stockSegments; i++) {
    const v = i / stockSegments;
    stockUv.setXY(i, 0, v);
    stockUv.setXY(i + stockSegments + 1, 1, v);
  }
  stockUv.needsUpdate = true;
  const stockInk = new THREE.MeshBasicMaterial({ color: 0x151d3a, transparent: true, toneMapped: false });
  const stockDateAngle = { value: 0 };
  const stockFillMaterial = new THREE.MeshBasicMaterial({
    color: 0xff9700, transparent: true, depthWrite: false, toneMapped: false,
  });
  stockFillMaterial.customProgramCacheKey = () => 'sugar_stock_brush_edge_2';
  stockFillMaterial.onBeforeCompile = shader => {
    shader.uniforms.uStockDateAngle = stockDateAngle;
    shader.uniforms.uStockBrush = { value: brush };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStockXZ;\nvarying vec2 vStockUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStockXZ = position.xz;\nvStockUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>',
        '#include <common>\nvarying vec2 vStockXZ;\nvarying vec2 vStockUv;\nuniform float uStockDateAngle;\nuniform sampler2D uStockBrush;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        // Keep the full reserve width solid and only feather the inner/outer edges with LINKA.png.
        float brushV = 1.0 - abs(fract(vStockUv.y * 4.0) * 2.0 - 1.0);
        float edgeBand = 0.14;
        float brushX = vStockUv.x < edgeBand
          ? mix(0.18, 0.5, vStockUv.x / edgeBand)
          : vStockUv.x > 1.0 - edgeBand
            ? mix(0.5, 0.82, (vStockUv.x - (1.0 - edgeBand)) / edgeBand)
            : 0.5;
        float brushAlpha = vStockUv.x >= edgeBand && vStockUv.x <= 1.0 - edgeBand
          ? 1.0
          : texture2D(uStockBrush, vec2(brushX, brushV)).a;
        // Same stops as the stock window's conic mask: transparent through
        // 45 degrees after the date marker, then rising to opaque before it.
        float stockSweep = mod(atan(vStockXZ.x, vStockXZ.y) - uStockDateAngle, PI2);
        float stockGap = PI * 0.25;
        diffuseColor.a *= brushAlpha * clamp((stockSweep - stockGap) / (PI2 - stockGap), 0.0, 1.0);`);
  };
  const stockFill = new THREE.Mesh(stockGeometry, stockFillMaterial);
  stockFill.name = 'SugarStockFill';
  stockFill.position.y = 0.01;
  stockFill.renderOrder = 11;
  stockGeometry.computeBoundingSphere();
  const stockPositions = stockGeometry.getAttribute('position');
  stockPositions.setUsage(THREE.DynamicDrawUsage);
  const stockCursor = new THREE.Group();
  const needleTip = stockOuterRadius + 0.28;
  const needleWidth = 0.12;
  const stockNeedle = new THREE.Mesh(
    new THREE.CapsuleGeometry(needleWidth / 2, needleTip - stockInnerRadius - needleWidth, 4, 8),
    stockInk,
  );
  stockNeedle.name = 'SugarStockNeedle';
  stockNeedle.rotation.x = QUARTER;
  stockNeedle.position.set(0, 0.07, (stockInnerRadius + needleTip) / 2);
  stockNeedle.renderOrder = 12;
  const stockMarker = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), stockInk);
  stockMarker.name = 'SugarStockMarker';
  stockMarker.position.y = 0.08;
  stockMarker.renderOrder = 12;
  stockCursor.add(stockNeedle, stockMarker);
  stockRing.add(stockFill, stockCursor);
  const stockLabelPoint = new THREE.Vector3();
  let lastLabelLeft = '';
  let lastLabelTop = '';
  let lastStockBg = '';

  function stockRadius(grams, capacity) {
    const fraction = THREE.MathUtils.clamp(grams / capacity, 0, 1);
    return THREE.MathUtils.lerp(stockInnerRadius, stockOuterRadius, fraction);
  }

  function writeStockPoint(index, angle, outerRadius) {
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    stockPositions.setXYZ(index, x * stockInnerRadius, 0, z * stockInnerRadius);
    stockPositions.setXYZ(index + stockSegments + 1, x * outerRadius, 0, z * outerRadius);
  }

  function updateStock(chapter) {
    const position = timeline.position;
    const reserve = model.sugarReserve;
    const capacity = model.sugarCapacity;
    const available = model.ready && Number.isFinite(reserve) && Number.isFinite(capacity) && capacity > 0;
    if (chapter !== 'intro' && available && (lastStockPosition !== position || lastReserve !== reserve)) {
      stockHistory.sample(position, reserve);
      lastStockPosition = position;
      lastReserve = reserve;
      stockNeedsRedraw = true;
    }
    const visible = chapter === 'photosynthesis' && available;
    stockRing.visible = visible;
    stockReadout.hidden = !visible;
    if (!visible) return;

    if (stockNeedsRedraw || lastCapacity !== capacity) {
      stockHistory.forEachDay(stockReference, (day, grams, index) => {
        const angle = (seasonPositionForDay(day) - 0.5) * QUARTER;
        const outerRadius = stockRadius(grams, capacity);
        writeStockPoint(index, angle, outerRadius);
        if (index === 0) writeStockPoint(stockSegments, angle, outerRadius);
      });
      stockPositions.needsUpdate = true;
      stockNeedsRedraw = false;
      lastCapacity = capacity;
    }
    const dateAngle = (position - 0.5) * QUARTER;
    stockDateAngle.value = angleDifference(dateAngle);
    stockCursor.rotation.y = stockDateAngle.value;
    stockMarker.position.z = stockRadius(reserve, capacity);
    // Lock the kg readout to the fixed midpoint of the needle (independent of the moving dot).
    group.updateMatrixWorld(true);
    stockNeedle.getWorldPosition(stockLabelPoint).project(camera);
    const inFront = stockLabelPoint.z > -1 && stockLabelPoint.z < 1;
    stockReadout.hidden = !inFront;
    if (inFront) {
      const nextLeft = `${((stockLabelPoint.x + 1) * 50).toFixed(2)}%`;
      const nextTop = `${((1 - stockLabelPoint.y) * 50).toFixed(2)}%`;
      if (nextLeft !== lastLabelLeft) {
        lastLabelLeft = nextLeft;
        stockReadout.style.setProperty('--stock-label-left', nextLeft);
      }
      if (nextTop !== lastLabelTop) {
        lastLabelTop = nextTop;
        stockReadout.style.setProperty('--stock-label-top', nextTop);
      }
      const nextBg = scene.background?.getStyle?.();
      if (nextBg && nextBg !== lastStockBg) {
        lastStockBg = nextBg;
        stockReadout.style.setProperty('--scene-bg', nextBg);
      }
    }
    const displayed = stockNumber.format(reserve / 1000);
    if (stockValue.value !== displayed) {
      stockValue.value = displayed;
      stockValue.setAttribute('aria-label', `Zásoba cukrů ${displayed} kg`);
    }
  }

  const tickMaterial = new THREE.MeshBasicMaterial({
    map: brush, transparent: true, alphaTest: 0.025,
    side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
  });
  tickMaterial.customProgramCacheKey = () => 'season_ring_brush_tick_1';
  tickMaterial.onBeforeCompile = shader => {
    shader.uniforms.uRingInk = { value: ink };
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nuniform vec3 uRingInk;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = uRingInk;');
  };
  const tickGeometry = new THREE.PlaneGeometry(0.55, 1.2);
  tickGeometry.rotateX(-Math.PI / 2);
  for (let section = 0; section < sectionCount; section++) {
    const angle = (section - 0.5) * sectionAngle;
    const tick = new THREE.Mesh(tickGeometry, tickMaterial);
    tick.position.set(Math.sin(angle) * radius, 0.025, Math.cos(angle) * radius);
    tick.rotation.y = angle;
    group.add(tick);
  }

  const labels = [];
  let lightInk = false;
  let activeSeason = model.season;
  let activeChapter;
  const theme = getComputedStyle(document.querySelector('.tree-overlay'));
  const photosynthesisInk = theme.getPropertyValue('--ui-light').trim();
  const transpirationInk = theme.getPropertyValue('--ui-water').trim();
  const labelWidth = 768, labelHeight = 192, labelResolution = 1;
  for (let i = 0; i < SEASONS.length; i++) {
    const image = document.createElement('canvas');
    image.width = labelWidth * labelResolution;
    image.height = labelHeight * labelResolution;
    const texture = new THREE.CanvasTexture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 4;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({
      map: texture, color: 0xffffff, transparent: true, opacity: 1,
      side: THREE.DoubleSide, depthWrite: false,
      alphaTest: 0.01, toneMapped: false
    }));
    label.position.z = radius + 1.2;
    label.rotation.x = -Math.PI / 2;
    label.userData.season = SEASONS[i];
    const pivot = new THREE.Group();
    pivot.rotation.y = i * QUARTER;
    pivot.add(label);
    group.add(pivot);
    labels.push(label);
    function draw() {
      const context = image.getContext('2d');
      context.setTransform(labelResolution, 0, 0, labelResolution, 0, 0);
      context.clearRect(0, 0, labelWidth, labelHeight);
      context.font = '700 130px Nohemi, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = SEASONS[i] === activeSeason
        ? `#${activeInk.getHexString()}`
        : (lightInk ? '#f2f3e9' : '#171813');
      context.fillText(LABELS[i], labelWidth / 2, labelHeight / 2 + 5);
      texture.needsUpdate = true;
    }
    label.userData.draw = draw;
    draw();
    document.fonts.load('700 130px Nohemi').then(draw);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -elevation);
  const point = new THREE.Vector3();
  const guidePoint = new THREE.Vector3();
  let drag = null;
  let interactive = false;
  let suppressClick = false;
  let wheelRemaining = 0;
  let guideLimit = Infinity;
  const moveTo = position => {
    const before = timeline.position;
    timeline.moveTo(Math.min(position, guideLimit));
    if (timeline.position !== before) onMove?.(timeline.position - before);
  };
  let lastUpdate = performance.now();
  let canvasBox = null;
  const activeTouchPointers = new Set();
  const invalidateCanvasBox = () => { canvasBox = null; };
  window.addEventListener('resize', invalidateCanvasBox, { passive: true });
  window.addEventListener('orientationchange', invalidateCanvasBox, { passive: true });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function hit(event, anywhere = false) {
    const box = canvasBox || (canvasBox = canvas.getBoundingClientRect());
    pointer.set((event.clientX - box.left) / box.width * 2 - 1, -(event.clientY - box.top) / box.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(plane, point)) return null;
    const angle = Math.atan2(point.x, point.z);
    if (anywhere) return { angle };
    const label = raycaster.intersectObjects(labels, false)[0]?.object;
    if (label) return { angle, season: label.userData.season };
    // Give the ring a generous invisible grab area so it is easy to pick up
    // even when the pointer lands between the labels and the painted ribbon.
    if (Math.abs(Math.hypot(point.x, point.z) - radius) < 2.2) return { angle };
    return null;
  }
  function cancelRingDrag() {
    if (!drag) return;
    const previous = drag;
    drag = null;
    controls.enabled = previous.previousControls;
    if (canvas.hasPointerCapture(previous.pointerId)) canvas.releasePointerCapture(previous.pointerId);
    canvas.style.cursor = '';
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {
      activeTouchPointers.add(event.pointerId);
      // Let two-finger pinch-zoom pass straight through to OrbitControls.
      if (activeTouchPointers.size > 1) {
        cancelRingDrag();
        return;
      }
    }
    if (!group.visible || !interactive || event.button !== 0) return;
    const target = hit(event);
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    wheelRemaining = 0;
    drag = { pointerId: event.pointerId, angle: target.angle, x: event.clientX, y: event.clientY,
      season: target.season, moved: false, previousControls: controls.enabled };
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
  }, true);
  canvas.addEventListener('pointermove', event => {
    if (!group.visible || !interactive) { canvas.style.cursor = ''; return; }
    if (!drag) {
      if (event.pointerType === 'touch') return;
      canvas.style.cursor = hit(event) ? 'grab' : '';
      return;
    }
    if (event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = hit(event, true);
    if (!target) return;
    const rotationStep = angleDifference(target.angle - drag.angle);
    drag.angle = target.angle;
    drag.moved ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5;
    if (drag.moved) moveTo(timeline.position - rotationStep / QUARTER);
    group.rotation.y = rotationForDate(timeline.position);
  }, true);
  function finish(event) {
    if (event.pointerType === 'touch') activeTouchPointers.delete(event.pointerId);
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.stopImmediatePropagation();
    const previous = drag;
    drag = null;
    controls.enabled = previous.previousControls;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (!previous.moved && previous.season && event.type !== 'pointercancel') {
      const seasonIndex = SEASONS.indexOf(previous.season);
      let next = Math.floor(timeline.position / 4) * 4 + seasonIndex;
      if (next < timeline.position) next += 4;
      moveTo(next);
    }
    suppressClick = true;
    canvas.style.cursor = event.pointerType === 'touch' ? '' : 'grab';
  }
  canvas.addEventListener('pointerup', finish, true);
  canvas.addEventListener('pointercancel', finish, true);
  canvas.addEventListener('lostpointercapture', finish, true);
  canvas.addEventListener('click', event => {
    if (suppressClick) { event.stopImmediatePropagation(); suppressClick = false; }
  }, true);
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || !group.visible || !interactive || !hit(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const delta = Math.abs(event.deltaY);
    if (delta > 0) {
      // Either wheel direction advances a small fraction of a season.
      const steps = event.deltaMode === 1 ? delta / 3
        : event.deltaMode === 2 ? delta : delta / 100;
      wheelRemaining += Math.min(steps, 4) * 0.16;
    }
  }, { capture: true, passive: false });

  return {
    group,
    get isSeeking() { return Boolean(drag) || wheelRemaining > 0; },
    hitsGuideTarget(event) { return interactive && Boolean(hit(event)); },
    advanceForGuide() { moveTo(timeline.position + 0.16); },
    setGuideLimit(position) {
      guideLimit = position ?? Infinity;
      wheelRemaining = 0;
      cancelRingDrag();
    },
    guideBounds() {
      const rect = canvas.getBoundingClientRect();
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        const outer = radius + 1.9;
        guidePoint.set(Math.sin(angle) * outer, elevation, Math.cos(angle) * outer).project(camera);
        if (guidePoint.z <= -1 || guidePoint.z >= 1) continue;
        const x = rect.left + (guidePoint.x + 1) * rect.width / 2;
        const y = rect.top + (1 - guidePoint.y) * rect.height / 2;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      return Number.isFinite(left) ? { left, top, right, bottom } : null;
    },
    updateStock,
    setStockReference(reference) {
      stockReference = reference;
      stockNeedsRedraw = true;
    },
    resetStockHistory() {
      stockHistory.clear();
      lastStockPosition = undefined;
      stockNeedsRedraw = true;
    },
    update(chapter, playbackDelta = 0) {
      const background = scene.background;
      const luminance = background.r * 0.2126 + background.g * 0.7152 + background.b * 0.0722;
      const nextLightInk = luminance < 0.22;
      const now = performance.now();
      const elapsed = Math.min(0.1, Math.max(0, (now - lastUpdate) / 1000));
      lastUpdate = now;
      const movingByWheel = wheelRemaining > 0;
      if (chapter === 'intro') wheelRemaining = 0;
      else if (!drag && wheelRemaining > 0) {
        const step = reduceMotion.matches ? wheelRemaining : wheelRemaining * (1 - Math.exp(-2.5 * elapsed));
        const advance = wheelRemaining - step < 0.001 ? wheelRemaining : step;
        moveTo(timeline.position + advance);
        wheelRemaining = timeline.position >= guideLimit ? 0 : wheelRemaining - advance;
      }
      const advanced = timeline.update(chapter, Boolean(drag) || movingByWheel, playbackDelta);
      if (nextLightInk !== lightInk || model.season !== activeSeason || chapter !== activeChapter) {
        activeChapter = chapter;
        lightInk = nextLightInk;
        activeSeason = model.season;
        ink.set(lightInk ? 0xf2f3e9 : 0x171813);
        stockInk.color.set(lightInk ? 0xf2f3e9 : 0x151d3a);
        const greenInk = lightInk ? 0xb2ff7c : 0x52a52e;
        activeInk.set(chapter === 'photosynthesis' ? photosynthesisInk
          : chapter === 'transpiration' ? transpirationInk : greenInk);
        activeIndex.value = SEASONS.indexOf(activeSeason);
        labels.forEach(label => label.userData.draw());
      }
      group.visible = chapter !== 'intro';
      interactive = chapter !== 'intro';
      if (!drag) {
        // No snapping or settling after a drag: keep the selected exact angle.
        const position = chapter === 'intro' ? model.seasonPosition : timeline.position;
        group.rotation.y = rotationForDate(position);
      }
      labels.forEach(label => { label.material.opacity = 1; });
      return advanced;
    }
  };
}
