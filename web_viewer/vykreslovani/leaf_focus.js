import * as THREE from '../web_assets/vendor/three.module.js';

const { clamp, smoothstep } = THREE.MathUtils;
const blade = { length: 1.65, width: 0.96 };

export function computeFocusBlend(distance, closeDistance, fullDistance) {
  const progress = Math.log(Math.max(distance, closeDistance) / closeDistance)
    / Math.log(fullDistance / closeDistance);
  return 1 - smoothstep(progress, 0, 1);
}

export function acceleratedZoomFactor(distance, closeDistance, fullDistance) {
  const progress = 1 - computeFocusBlend(distance, closeDistance, fullDistance);
  return 1 + 1.6 * smoothstep(progress, 0.12, 1);
}

// Blade coordinates run from the stalk to the tip and from edge to edge.
function bladePoint({ length, width }, along, across) {
  const outline = Math.pow(Math.sin(Math.PI * along), 0.82) * (1.13 - 0.26 * along);
  const margin = 1 + 0.035 * Math.cos(26 * Math.PI * along) * across ** 4;
  return new THREE.Vector3(
    across * width * 0.5 * outline * margin + 0.045 * Math.sin(2 * Math.PI * along),
    (along - 0.5) * length,
    outline * (0.12 - 0.17 * across ** 2 + 0.013 * across * Math.sin(18 * Math.PI * along))
  );
}

export function buildLeafVeinCurves(frame = blade, offset = 0) {
  const point = (along, across) => {
    const surface = bladePoint(frame, along, across + offset);
    surface.z += 0.017;
    return surface;
  };
  const spine = new THREE.CatmullRomCurve3(
    Array.from({ length: 13 }, (_, index) => point(0.035 + 0.91 * index / 12, 0))
  );
  const veins = [spine];
  for (const start of [0.18, 0.39, 0.60]) {
    for (const side of [-1, 1]) {
      veins.push(new THREE.CatmullRomCurve3([
        point(start, 0),
        point(start + 0.055, side * 0.36),
        point(start + 0.13, side * 0.70),
        point(start + 0.20, side * 0.88)
      ]));
    }
  }
  return veins;
}

function createLeafVeinsGroup(brush, selections, addBrushAttributes) {
  const group = new THREE.Group();
  const flows = [
    { tag: 'water', offset: -0.055, direction: 1, color: 0x0088ff, glow: 0x55c4ff },
    { tag: 'sugar', offset: 0.055, direction: -1, color: 0xff9700, glow: 0xffc966 }
  ];
  for (const { tag, offset, direction, color, glow } of flows) {
    const material = brush.clone();
    material.depthTest = true;
    material.uniforms = {
      ...brush.uniforms,
      uFocusOpacity: { value: 0 },
      uSelected: selections[tag],
      uColor: { value: new THREE.Color(color) },
      uHighlightColor: { value: new THREE.Color(glow) },
      uFlowDirection: { value: direction },
      uStrokeLength: { value: 0.65 },
      uFlowCutoff: { value: -1 },
      uFlowRevealBottom: { value: 0 }
    };
    const curves = buildLeafVeinCurves(blade, offset);
    const baseY = curves[0].points[0].y;
    let length = 0;
    curves.forEach((curve, index) => {
      const geometry = new THREE.TubeGeometry(curve, 32, index === 0 ? 0.017 : 0.009, 8);
      const start = curve.points[0].y - baseY;
      addBrushAttributes(geometry, curve, start);
      length = Math.max(length, start + curve.getLength());
      const vein = new THREE.Mesh(geometry, material);
      vein.renderOrder = 9;
      group.add(vein);
    });
    group.userData[tag] = { uniforms: material.uniforms, length };
  }
  return group;
}

export function createHeroLeaf(brush, selections, addBrushAttributes) {
  const group = new THREE.Group();
  group.name = 'HeroList';
  group.visible = false;
  const rows = 60, columns = 14;
  const positions = [], colors = [], indices = [];
  const green = new THREE.Color(0x7f9e45);
  const darkGreen = new THREE.Color(0x45622f);
  const tint = new THREE.Color();
  for (let row = 0; row <= rows; row++) {
    const along = row / rows;
    for (let column = 0; column <= columns; column++) {
      const across = 2 * column / columns - 1;
      const point = bladePoint(blade, along, across);
      positions.push(point.x, point.y, point.z);
      const grain = Math.sin(38 * along + 9 * across) * Math.cos(61 * along - 11 * across);
      tint.copy(green).lerp(darkGreen, clamp(0.18 + 0.50 * across ** 2 + 0.09 * grain, 0, 1));
      colors.push(tint.r, tint.g, tint.b);
      if (row < rows && column < columns) {
        const index = row * (columns + 1) + column;
        const next = index + columns + 1;
        indices.push(index, index + 1, next, index + 1, next + 1, next);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const coverage = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.uHeroCoverage = coverage;
    shader.fragmentShader = 'uniform float uHeroCoverage;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\nif (rand(gl_FragCoord.xy) >= uHeroCoverage) discard;'
    );
  };
  const leaf = new THREE.Mesh(geometry, material);
  const base = bladePoint(blade, 0, 0);
  const stalkCurve = new THREE.QuadraticBezierCurve3(
    base.clone().add(new THREE.Vector3(-0.08, -0.20, -0.03)),
    base.clone().add(new THREE.Vector3(-0.04, -0.10, 0)),
    bladePoint(blade, 0.04, 0)
  );
  const stalkGeometry = new THREE.TubeGeometry(stalkCurve, 12, 0.018, 6);
  const stalkColors = new Float32Array(stalkGeometry.attributes.position.count * 3);
  for (let index = 0; index < stalkColors.length; index += 3) darkGreen.toArray(stalkColors, index);
  stalkGeometry.setAttribute('color', new THREE.BufferAttribute(stalkColors, 3));
  const veins = createLeafVeinsGroup(brush, selections, addBrushAttributes);
  group.add(leaf, new THREE.Mesh(stalkGeometry, material), veins);
  const { water, sugar } = veins.userData;
  function setVeinFlow({ uniforms, length }, visible, retraction, fromStem) {
    uniforms.uFocusOpacity.value = retraction < 1 ? visible : 0;
    uniforms.uFlowRevealBottom.value = fromStem;
    uniforms.uFlowCutoff.value = THREE.MathUtils.lerp(-0.35, length, fromStem ? 1 - retraction : retraction);
  }
  return {
    group, material, coverage,
    setFlows(visible, waterRetraction, waterFromStem, sugarRetraction, sugarFromStem) {
      setVeinFlow(water, visible, waterRetraction, waterFromStem);
      setVeinFlow(sugar, visible, sugarRetraction, sugarFromStem);
    }
  };
}
