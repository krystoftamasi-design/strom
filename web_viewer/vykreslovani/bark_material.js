import * as THREE from 'three';

export async function loadBarkReference() {
  const response = await fetch('./web_assets/bark_reference.json');
  if (!response.ok) throw Error('Chybí materiál Bark_GraphML_Tree z Blenderu');
  return response.json();
}

export async function loadBarkPaint(loader) {
  const texture = await loader.loadAsync(new URL('../web_assets/drevo/kura.webp?v=3', import.meta.url).href);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  return texture;
}

export async function loadBarkAttributes(modelUrl) {
  const base = modelUrl.replace(/\.glb$/, '');
  const kinds = ['trunk', 'roots'];
  if (base.endsWith('/strom_web_fast')) kinds.push('paint', 'paint_roots');
  const values = await Promise.all(kinds.map(async kind => {
    const response = await fetch(`${base}_bark_${kind}.bin`);
    if (!response.ok) throw Error(`Chybí kresba kůry: ${kind}`);
    return new Uint16Array(await response.arrayBuffer());
  }));
  return { trunk: values[0], roots: values[1], paint: values[2], rootPaint: values[3] };
}

export function attachBarkAttributes(geometry, data, isRoot = false, paint = null) {
  if (data.length !== geometry.attributes.position.count * 3) throw Error('Nesouhlasí kresba kůry s geometrií modelu');
  geometry.setAttribute('barkPattern',new THREE.BufferAttribute(data,3,true));
  const positions = geometry.attributes.position;
  if (paint) {
    if (paint.length !== positions.count * 5) throw Error('Nesouhlasí UV kůry s geometrií modelu');
    const buffer = new THREE.InterleavedBuffer(paint, 5);
    geometry.setAttribute('barkPaintBounds', new THREE.InterleavedBufferAttribute(buffer, 3, 0, true));
    geometry.setAttribute('barkPaintAngle', new THREE.InterleavedBufferAttribute(buffer, 2, 3, true));
  }
  const distances = new Float32Array(positions.count);
  let extent = 1;
  for (let i = 0; i < positions.count; i++) {
    const distance = isRoot
      ? Math.max(0, Math.hypot(positions.getX(i) - 0.12, positions.getZ(i) - 0.12) - 0.4)
      : Math.max(0, positions.getY(i) - 0.32);
    distances[i] = isRoot ? -distance : distance;
    extent = Math.max(extent, distance);
  }
  for (let i = 0; i < distances.length; i++) distances[i] /= extent;
  geometry.setAttribute('barkWaterDistance', new THREE.BufferAttribute(distances, 1));
}

export function createBarkMaterial(reference, leafReference, uniforms, water = { value: new THREE.Vector4() }, paint = null, paintBrightness = 1) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.FrontSide });
  material.name = paint ? 'Buk – malovaná kůra' : 'Bark_GraphML_Tree (Blender reference)';
  material.toneMapped = false;
  material.customProgramCacheKey = () => `blender_bark_reference_emissive_water_v5_${leafReference.display3D ? '3d' : '2d'}_${paint ? 'paint' : 'reference'}`;
  material.onBeforeCompile = (shader, renderer) => {
    const use3D = Boolean(leafReference.display3D && (!renderer || renderer.capabilities?.isWebGL2));
    Object.assign(shader.uniforms, {
      uBarkDiffuse: { value: leafReference.diffuse },
      uBarkPaint: { value: paint },
      uBarkPaintBrightness: { value: paintBrightness },
      uBarkDisplay: { value: leafReference.display },
      uBarkDisplay3D: { value: leafReference.display3D },
      uBarkInvert: { value: reference.invert },
      uBarkDarken: { value: reference.darken },
      uBarkThreshold: { value: reference.ramp[1].position },
      uBarkShadow: { value: new THREE.Vector3(...reference.ramp[0].color.slice(0,3)) },
      uBarkLit: { value: new THREE.Vector3(...reference.ramp[1].color.slice(0,3)) },
      uBarkToonSteps: uniforms.uToonSteps,
      uSceneIllumination: uniforms.uSceneIllumination || { value: 1 },
      uMoonDirection: uniforms.uMoonDirection || { value: new THREE.Vector3(0, 1, 0) },
      uMoonIntensity: uniforms.uMoonIntensity || { value: 0 },
      uWaterSurface: water
    });
    shader.vertexShader = `
      ${paint ? `
      attribute vec3 barkPaintBounds;
      attribute vec2 barkPaintAngle;
      varying vec3 vBarkPaintBounds;
      varying vec2 vBarkPaintAngle;` : ''}
      attribute vec3 barkPattern;
      attribute float barkWaterDistance;
      varying vec3 vBarkPattern;
      varying vec2 vBarkUv;
      varying float vBarkWaterDistance;
      varying vec3 vBarkWaterPosition;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      ${paint ? `
      vBarkPaintBounds = barkPaintBounds;
      vBarkPaintAngle = barkPaintAngle * 2.0 - 1.0;` : ''}
      vBarkPattern = barkPattern;
      vBarkUv = uv;
      vBarkWaterDistance = barkWaterDistance;
      vBarkWaterPosition = position;
    `);
    shader.fragmentShader = `
      ${paint ? `
      uniform sampler2D uBarkPaint;
      uniform float uBarkPaintBrightness;
      varying vec3 vBarkPaintBounds;
      varying vec2 vBarkPaintAngle;` : ''}
      uniform sampler2D uBarkDiffuse;
      ${use3D ? 'uniform mediump sampler3D uBarkDisplay3D;' : 'uniform sampler2D uBarkDisplay;'}
      uniform float uBarkInvert;
      uniform float uBarkDarken;
      uniform float uBarkThreshold;
      uniform float uBarkToonSteps;
      uniform float uSceneIllumination;
      uniform vec3 uMoonDirection;
      uniform float uMoonIntensity;
      uniform vec3 uBarkShadow;
      uniform vec3 uBarkLit;
      uniform vec4 uWaterSurface;
      varying vec3 vBarkPattern;
      varying vec2 vBarkUv;
      varying float vBarkWaterDistance;
      varying vec3 vBarkWaterPosition;
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      float waterNoiseHash(vec3 cell) {
        vec3 p = fract(cell * vec3(0.1031, 0.11369, 0.13787));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }
      float waterNoise(vec3 position) {
        vec3 cell = floor(position);
        vec3 f = fract(position);
        f = f * f * (3.0 - 2.0 * f);
        float z0 = mix(
          mix(waterNoiseHash(cell), waterNoiseHash(cell + vec3(1, 0, 0)), f.x),
          mix(waterNoiseHash(cell + vec3(0, 1, 0)), waterNoiseHash(cell + vec3(1, 1, 0)), f.x), f.y);
        float z1 = mix(
          mix(waterNoiseHash(cell + vec3(0, 0, 1)), waterNoiseHash(cell + vec3(1, 0, 1)), f.x),
          mix(waterNoiseHash(cell + vec3(0, 1, 1)), waterNoiseHash(cell + vec3(1, 1, 1)), f.x), f.y);
        return mix(z0, z1, f.z);
      }
      ${use3D ? `
      vec3 barkDisplayTransform(vec3 color) {
        vec3 uvw = clamp(color, 0.0, 1.0) * (63.0 / 64.0) + (0.5 / 64.0);
        return texture(uBarkDisplay3D, uvw).rgb;
      }` : `
      vec3 barkDisplaySlice(vec3 color, float slice) {
        return texture2D(uBarkDisplay,vec2((slice*64.0+color.r*63.0+0.5)/4096.0,(color.g*63.0+0.5)/64.0)).rgb;
      }
      vec3 barkDisplayTransform(vec3 color) {
        color=clamp(color,0.0,1.0);
        float b=color.b*63.0;
        vec3 srgb=mix(barkDisplaySlice(color,floor(b)),barkDisplaySlice(color,min(floor(b)+1.0,63.0)),fract(b));
        return mix(pow((srgb+0.055)/1.055,vec3(2.4)),srgb/12.92,lessThanEqual(srgb,vec3(0.04045)));
      }`}
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      ${paint ? 'diffuseColor.rgb = vec3(0.8);' : `
      // The original image -> Invert Color -> Diffuse BSDF, in linear RGB.
      vec3 sourceColor=texture2D(uBarkDiffuse,vBarkUv).rgb;
      diffuseColor.rgb=mix(sourceColor,vec3(1.0)-sourceColor,uBarkInvert);`}
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
      #include <envmap_fragment>
      float lightValue=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(0.2126,0.7152,0.0722));
      ${paint ? `
      // Interpolate the angle on a circle so triangles can cross the UV seam.
      float angle = atan(vBarkPaintAngle.y, vBarkPaintAngle.x) / 6.28318530718;
      const float textureScale = 1.25;
      float center = (vBarkPaintBounds.x + vBarkPaintBounds.y) * 0.5;
      float left = mix(center, vBarkPaintBounds.x, textureScale);
      float right = mix(center, vBarkPaintBounds.y, textureScale);
      // The baked V scale used the original 3427 px image at the same width.
      float v = vBarkPaintBounds.z * (32.0 * 3427.0 / 6952.0) * textureScale;
      float offset = (right - left) * abs(angle);
      vec3 leftPaint = texture2D(uBarkPaint, vec2(left + offset, v)).rgb;
      vec3 rightPaint = texture2D(uBarkPaint, vec2(right - offset, v)).rgb;
      float blend = smoothstep(-0.09, 0.09, angle);
      vec3 paintedColor = mix(rightPaint, leftPaint, blend);
      float luminance = dot(paintedColor, vec3(0.2126, 0.7152, 0.0722));
      float highlights = 0.035 * smoothstep(0.30, 0.44, luminance);
      float barkTone = max(0.012, 0.21 + (luminance - 0.24) * 1.35 + highlights);
      vec3 gradedColor = max(vec3(0.0), vec3(barkTone) + (paintedColor - luminance) * 0.45);
      vec3 barkDisplay = gradedColor * uBarkPaintBrightness
        * mix(0.4, 1.0, smoothstep(0.12, 0.85, lightValue));
      ` : `
      // CONSTANT switches at the right stop (1.0), not the black stop (0.16).
      float edgeWidth = uBarkToonSteps == 0.0 ? 0.1 : 0.035;
      float ramp = smoothstep(uBarkThreshold-edgeWidth,uBarkThreshold+edgeWidth,lightValue);
      vec3 base=mix(uBarkShadow,uBarkLit,ramp);
      // Blender's actual Noise -> Manhattan Voronoi -> EASE ramp sampled on
      // this mesh. No invented trunk/root color or screen-space grain.
      vec3 result=mix(base,min(base,vBarkPattern),uBarkDarken);
      vec3 barkDisplay = barkDisplayTransform(result);`}
      // Full day is 3.15 in the reference material's exposure.
      outgoingLight = barkDisplay * ${paint ? '(uSceneIllumination / 3.15)' : 'uSceneIllumination'};
      if (uMoonIntensity > 0.0001) {
        float moonFacing = max(dot(normalize(normal), normalize(uMoonDirection)), 0.0);
        outgoingLight += mix(barkDisplay, vec3(1.0), 0.18)
          * vec3(0.72, 0.84, 1.0) * uMoonIntensity * (0.06 + 0.55 * moonFacing);
      }
      if (uWaterSurface.x > 0.0) {
        float distanceAlongWood = vBarkWaterDistance;
        // Positive front codes retraction, negative front codes revelation.
        float front = abs(uWaterSurface.w) - 2.0;
        float aboveFront = smoothstep(front, front + 0.04, distanceAlongWood);
        float visibleFlow = uWaterSurface.w > 0.0 ? aboveFront : 1.0 - aboveFront;
        float coverage = uWaterSurface.x * visibleFlow;
        // Use the wood's 3D coordinates so the mask has no bark UV seams.
        vec3 noisePosition = vBarkWaterPosition * vec3(2.7, 0.5, 2.7);
        // Subtract time so bright features travel toward increasing flow distance.
        noisePosition.y += distanceAlongWood * 19.0 - uWaterSurface.z * 1.1;
        // Bend the moving field before sampling the clouds and their ridges.
        vec2 turbulence = vec2(waterNoise(noisePosition * 0.36),
          waterNoise(noisePosition * 0.42 + 27.3)) - 0.5;
        vec3 stormPosition = noisePosition + vec3(turbulence.x, turbulence.y, -turbulence.x) * 3.4;
        float clouds = waterNoise(stormPosition * 0.64) * 0.67
          + waterNoise(stormPosition * 1.9 + 13.7) * 0.23
          + waterNoise(stormPosition * 5.3 + 31.2) * 0.10;
        float ridge = abs(waterNoise(stormPosition * 3.3 + 57.4) - 0.5);
        float veins = (1.0 - smoothstep(0.025, 0.075, ridge)) * smoothstep(0.38, 0.67, clouds);
        float emission = mix(0.02, 0.74, smoothstep(0.28, 0.75, clouds)) + 0.38 * veins;
        // Transparency is uniform across the film. The mask only shapes emission.
        outgoingLight = mix(outgoingLight, vec3(0.01, 0.08, 0.24), coverage * 0.12);
        outgoingLight += vec3(0.025, 0.43, 1.0) * emission * uWaterSurface.y * coverage;
      }
    `);
  };
  return material;
}
