import type * as ThreeNS from "three";

type THREE = typeof ThreeNS;

/**
 * Procedural fBm animated volumetric cloud sky dome with golden-hour sun disc,
 * sunlit cloud undersides, and smooth daylight -> dusk -> night -> space transitions.
 */
export function createVolumetricSkyDome(THREE: THREE) {
  const uniforms = {
    uTop: { value: new THREE.Color(0x5d7a9c) },
    uMid: { value: new THREE.Color(0xdca88b) },
    uHorizon: { value: new THREE.Color(0xf6dec1) },
    uCloudColor: { value: new THREE.Color(0xfff1dc) },
    uCloudShadow: { value: new THREE.Color(0x9a8998) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.28, -0.84).normalize() },
    uSunIntensity: { value: 1.0 },
    uCloudCover: { value: 0.72 },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uCloudColor;
      uniform vec3 uCloudShadow;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform float uCloudCover;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        float t1 = smoothstep(-0.06, 0.24, h);
        float t2 = smoothstep(0.20, 0.78, h);
        vec3 sky = mix(uHorizon, uMid, t1);
        sky = mix(sky, uTop, t2);

        // Golden-hour sun disc & atmospheric scattering halo
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunDisc = smoothstep(0.9982, 0.9994, sunDot);
        float sunHalo = pow(sunDot, 12.0) * 0.42 + pow(sunDot, 96.0) * 0.65;
        sky += vec3(1.0, 0.86, 0.64) * (sunHalo + sunDisc * 2.2) * uSunIntensity;

        // Procedural volumetric-style sunlit cloud deck above horizon
        if (h > 0.01 && uCloudCover > 0.01) {
          vec2 uv = dir.xz / (h + 0.16) * 0.72;
          uv.x += uTime * 0.012;
          uv.y -= uTime * 0.005;
          float c1 = fbm(uv);
          float c2 = fbm(uv * 2.2 + vec2(3.1, -1.7) + uTime * 0.008);
          float density = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.28);
          float horizonFade = smoothstep(0.01, 0.14, h) * (1.0 - smoothstep(0.68, 0.96, h));
          float cloudAlpha = density * horizonFade * uCloudCover;

          // Silver-gold rim lighting along sun-facing cloud edges
          float rim = pow(sunDot, 4.0) * 0.65 + (1.0 - density) * 0.35;
          vec3 cloudCol = mix(uCloudShadow, uCloudColor, clamp(rim + 0.25, 0.0, 1.0));
          cloudCol += vec3(1.0, 0.78, 0.52) * pow(sunDot, 8.0) * 0.55 * uSunIntensity;
          sky = mix(sky, cloudCol, cloudAlpha);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(320, 40, 28), mat);
  return { mesh, uniforms };
}

/**
 * Diagonal volumetric god-ray light shafts streaming from the open golden-hour
 * sun across the courtyard garden and botanical trees.
 */
export function createVolumetricLightShafts(THREE: THREE) {
  const group = new THREE.Group();
  const uniforms = {
    uOpacity: { value: 0.26 },
    uColor: { value: new THREE.Color(0xffe0ad) },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float beam = sin(vUv.x * 3.14159);
        float vertical = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 14.0 + uTime * 0.45);
        float alpha = pow(beam, 2.2) * vertical * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const shaftSpecs: Array<[number, number, number, number, number, number]> = [
    [13, 11, 2, 16, 36, -0.58],
    [19, 13, 10, 14, 34, -0.55],
    [6, 10, 16, 12, 30, -0.62],
  ];
  shaftSpecs.forEach(([x, y, z, w, h, rotZ]) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    plane.position.set(x, y, z);
    plane.rotation.set(0.18, -0.35, rotZ);
    group.add(plane);
  });

  return { group, uniforms };
}

/**
 * 100% GPU vertex-animated particle system (drifting golden sun motes and
 * falling autumn/sakura leaves with smooth wind curl in GLSL — zero CPU loop).
 */
export function createGpuParticles(THREE: THREE, count = 380) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color(0xffe7b8),
    new THREE.Color(0xf4b27e),
    new THREE.Color(0xf5c0cf),
    new THREE.Color(0xd8e8a2),
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 42;
    positions[i * 3 + 1] = Math.random() * 18;
    positions[i * 3 + 2] = Math.random() * 44 - 8;

    seeds[i * 3] = Math.random() * Math.PI * 2; // phase
    seeds[i * 3 + 1] = 0.35 + Math.random() * 0.75; // fall speed
    seeds[i * 3 + 2] = 0.8 + Math.random() * 1.4; // size scale

    const col = palette[i % palette.length];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.85 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aSeed;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float t = uTime * aSeed.y;
        p.y = mod(p.y - t * 0.65, 18.0);
        p.x += sin(t * 0.9 + aSeed.x) * 1.15;
        p.z += cos(t * 0.7 + aSeed.x * 1.3) * 0.85;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((34.0 * aSeed.z * uPixelRatio) / max(-mvPos.z, 1.0), 1.5, 10.0);
        vColor = aColor;
        vAlpha = smoothstep(0.0, 2.0, p.y) * (1.0 - smoothstep(15.0, 18.0, p.y));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(vColor, soft * vAlpha * uOpacity);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  return { points, uniforms };
}

/**
 * Injects warm Subsurface Scattering (SSS) backlit translucency into foliage
 * MeshStandardMaterial so leaves glow warm golden-green / rose-gold when backlit
 * by the golden-hour sun!
 */
export function applyFoliageSubsurfaceScattering(
  material: ThreeNS.MeshStandardMaterial,
  sunDirUniform: { value: ThreeNS.Vector3 },
  sssColorHex: number,
  THREE: THREE,
) {
  const sssCol = new THREE.Color(sssColorHex);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSssSunDir = sunDirUniform;
    shader.uniforms.uSssColor = { value: sssCol };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform vec3 uSssSunDir;
         uniform vec3 uSssColor;`,
      )
      .replace(
        "#include <dithering_fragment>",
        `vec3 viewDirW = normalize(vViewPosition);
         float backLight = pow(clamp(dot(viewDirW, -normalize(uSssSunDir)), 0.0, 1.0), 2.5);
         gl_FragColor.rgb += uSssColor * backLight * 0.34;
         #include <dithering_fragment>`,
      );
  };
  material.needsUpdate = true;
}

/**
 * Filmic Color Grading + Ambient Occlusion Vignette + Subtle Grain ShaderPass.
 */
export function createColorGradingShader() {
  return {
    uniforms: {
      tDiffuse: { value: null },
      uWarmth: { value: 0.14 },
      uContrast: { value: 1.07 },
      uVignette: { value: 0.34 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uWarmth;
      uniform float uContrast;
      uniform float uVignette;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec4 texel = texture2D(tDiffuse, vUv);
        vec3 col = texel.rgb;

        // Filmic split-tone color grading (warm golden highlights, cool deep shadows)
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 warmLift = vec3(1.0 + uWarmth * 0.42, 1.0 + uWarmth * 0.12, 1.0 - uWarmth * 0.25);
        vec3 coolShadow = vec3(0.95, 0.97, 1.04);
        col *= mix(coolShadow, warmLift, smoothstep(0.18, 0.75, lum));

        // Gentle filmic S-curve contrast
        col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

        // Soft ambient-occlusion style edge vignette
        vec2 dist = (vUv - 0.5) * vec2(1.18, 1.0);
        float vig = 1.0 - dot(dist, dist) * uVignette;
        col *= clamp(vig, 0.58, 1.0);

        gl_FragColor = vec4(col, texel.a);
      }
    `,
  };
}

/**
 * Real SpaceX Starship Super Heavy Methalox Raptor exhaust plume shader:
 * Supersonic scrolling GLSL fBm plasma turbulence with violet-blue methane
 * shock zones near the 33 Raptor nozzles transitioning into blinding white-
 * peach-gold Mach diamonds and feathered orange exhaust edges!
 */
export function createRaptorPlumeMaterial(THREE: THREE) {
  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.08;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // vUv.y = 1.0 at Raptor engine nozzles, 0.0 at far exhaust tip
        float y = vUv.y;
        float flow = fbm(vec2(vUv.x * 9.0, y * 5.5 + uTime * 16.0));
        float fine = fbm(vec2(vUv.x * 18.0 + 3.1, y * 11.0 + uTime * 26.0));
        float turb = flow * 0.65 + fine * 0.35;

        // Supersonic Mach shock diamond bands
        float diamonds = 0.55 + 0.45 * pow(max(0.0, sin(y * 34.0 + turb * 3.2)), 2.0);

        // Soft cylindrical Fresnel core so edges feather naturally like real plasma
        float edge = pow(abs(dot(vNormal, vViewDir)), 0.72);
        float verticalFade = smoothstep(0.0, 0.42, y) * smoothstep(1.0, 0.92, y);

        // Realistic fiery orange-gold rocket exhaust (deep orange outer flame -> incandescent amber -> golden Mach diamonds)
        // Never blows out to solid white!
        vec3 deepOrange = vec3(0.90, 0.22, 0.02);
        vec3 richOrange = vec3(1.0, 0.48, 0.06);
        vec3 goldenCore = vec3(1.0, 0.80, 0.28);

        float heat = smoothstep(0.12, 0.86, y * 0.72 + turb * 0.38) * edge;
        vec3 col = mix(deepOrange, richOrange, smoothstep(0.08, 0.55, y * 0.7 + turb * 0.45));
        col = mix(col, goldenCore, clamp(heat * (0.65 + diamonds * 0.35), 0.0, 0.88));
        col *= (0.72 + diamonds * 0.32);

        float alpha = clamp(edge * verticalFade * (0.52 + turb * 0.72) * uOpacity, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  return { material, uniforms };
}

/**
 * Real deep-space Milky Way galaxy dust band + 3,400 crisp multi-magnitude
 * spectral stars (blue-white O/B, white A/F, warm amber G/K) matching real
 * orbital photography!
 */
export function createMilkyWayStarfield(THREE: THREE) {
  const group = new THREE.Group();

  // 1. Subtle diagonal Milky Way galactic dust & star-cloud band dome
  const mwUniforms = { uOpacity: { value: 0 } };
  const mwMat = new THREE.ShaderMaterial({
    uniforms: mwUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vDir;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.1;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        // Rich diagonal Milky Way galactic plane with warm golden-amber core,
        // violet-blue star-forming clouds, and dark cosmic dust rifts!
        vec3 d = normalize(vDir);
        float bandCoord = d.x * 0.62 + d.y * 0.55 - d.z * 0.35;
        float band = exp(-bandCoord * bandCoord * 14.0);
        float coreGlow = exp(-bandCoord * bandCoord * 42.0) * smoothstep(-0.3, 0.45, -d.z);

        vec2 uv = vec2(atan(d.z, d.x) * 2.6, d.y * 4.8);
        float clouds = fbm(uv * 2.4);
        float fineDust = fbm(uv * 5.2 + vec2(2.4, -1.3));
        float darkRift = 1.0 - smoothstep(0.46, 0.72, fineDust) * 0.72;

        float intensity = band * (0.35 + clouds * 0.95) * darkRift;
        vec3 deepIndigo = vec3(0.08, 0.14, 0.36);
        vec3 violetBlue = vec3(0.32, 0.42, 0.88);
        vec3 warmCore = vec3(0.96, 0.72, 0.50);

        vec3 col = mix(deepIndigo, violetBlue, clouds);
        col = mix(col, warmCore, clamp(coreGlow * (0.55 + clouds * 0.7), 0.0, 0.88));
        gl_FragColor = vec4(col * intensity * 1.25, clamp(intensity * uOpacity, 0.0, 1.0));
      }
    `,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(295, 32, 20), mwMat));

  // 2. 3,400 crisp pinpoint multi-magnitude stars (with realistic Milky Way clustering!)
  const count = 3400;
  const pos = new Float32Array(count * 3);
  const cols = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const spectral = [
    new THREE.Color(0xcad8ff), // B blue-white
    new THREE.Color(0xeef3ff), // A crisp white
    new THREE.Color(0xffffff), // F pure white
    new THREE.Color(0xfff1d6), // G warm white
    new THREE.Color(0xffd2a1), // K golden amber
  ];

  for (let i = 0; i < count; i++) {
    const inBand = i < count * 0.42;
    const u = Math.random();
    const v = Math.random();
    let theta = u * Math.PI * 2;
    let phi = Math.acos(1 - v * 0.85);
    if (inBand) {
      // Cluster densely along the diagonal Milky Way plane
      const spread = (Math.random() - 0.5) * 0.26;
      phi = Math.max(0.08, Math.min(Math.PI * 0.62, 0.75 + Math.sin(theta) * 0.35 + spread));
    }
    const r = 210 + Math.random() * 75;
    pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    pos[i * 3 + 1] = Math.cos(phi) * r + 24;
    pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 12;

    const c = spectral[Math.floor(Math.random() * spectral.length)];
    const mag = Math.pow(Math.random(), 2.8); // most stars faint & pinpoint, rare bright ones
    const bright = 0.45 + mag * 0.55;
    cols[i * 3] = c.r * bright;
    cols[i * 3 + 1] = c.g * bright;
    cols[i * 3 + 2] = c.b * bright;
    sizes[i] = 0.9 + mag * 3.8;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  sGeo.setAttribute("aColor", new THREE.BufferAttribute(cols, 3));
  sGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  sGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const starUniforms = {
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  const sMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.78 + 0.22 * sin(uTime * 1.9 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp(aSize * uPixelRatio * 1.35, 1.4, 6.8);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float core = exp(-d * d * 22.0);
        gl_FragColor = vec4(vColor * (0.9 + core * 0.6), core * vTwinkle * uOpacity);
      }
    `,
  });

  group.add(new THREE.Points(sGeo, sMat));
  return { group, mwUniforms, starUniforms };
}

/**
 * Continuous 3D Space-Travel Star Streaks (matching the user's radial meteor/
 * warp star-streak reference!): 180 luminous blue-white & golden-amber star
 * trails streaming endlessly past Starship from the forward deep-space horizon
 * toward the chase-cam as long as the user stays in outer space!
 */
export function createSpaceTravelStreaks(THREE: THREE, count = 180) {
  const positions = new Float32Array(count * 2 * 3);
  const colors = new Float32Array(count * 2 * 3);
  const meta: Array<{ x: number; y: number; z: number; speed: number; len: number }> = [];

  const palette = [
    new THREE.Color(0x9ac8ff),
    new THREE.Color(0xeef6ff),
    new THREE.Color(0x6eb2ff),
    new THREE.Color(0xffc978),
  ];

  for (let i = 0; i < count; i++) {
    // Distribute in a wide cylinder around Starship's orbital flight path (y ≈ 94, z ≈ -44)
    const angle = Math.random() * Math.PI * 2;
    const radius = 5.5 + Math.random() * 34;
    const x = Math.cos(angle) * radius;
    const y = 94 + Math.sin(angle) * (radius * 0.65);
    const z = -155 + Math.random() * 145;
    const speed = 42 + Math.random() * 58;
    const len = 3.2 + Math.random() * 7.5;
    meta.push({ x, y, z, speed, len });

    const c = palette[i % palette.length];
    const base = i * 6;
    // Bright leading head
    colors[base] = c.r;
    colors[base + 1] = c.g;
    colors[base + 2] = c.b;
    // Soft faded tail
    colors[base + 3] = c.r * 0.12;
    colors[base + 4] = c.g * 0.16;
    colors[base + 5] = c.b * 0.28;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const lines = new THREE.LineSegments(geo, mat);

  const update = (dt: number, opacity: number, steerX: number, steerY: number) => {
    mat.opacity = opacity;
    if (opacity <= 0.01) return;
    const posAttr = geo.attributes.position as ThreeNS.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const m = meta[i];
      m.z += m.speed * dt;
      if (m.z > -10) {
        m.z = -155 - Math.random() * 25;
      }
      const b = i * 6;
      const sx = m.x - steerX * 2.2;
      const sy = m.y + steerY * 1.4;
      // Head (closer to camera)
      arr[b] = sx;
      arr[b + 1] = sy;
      arr[b + 2] = m.z;
      // Tail (trailing forward toward vanishing point)
      arr[b + 3] = sx;
      arr[b + 4] = sy;
      arr[b + 5] = m.z - m.len;
    }
    posAttr.needsUpdate = true;
  };

  return { lines, update };
}

/**
 * 3D Volumetric Milky Way Fly-Through Nebula Field:
 * 52 layered, soft glowing cosmic dust & nebula billboards (golden galactic core,
 * deep violet-indigo, luminous star-forming cyan-blue, rose nebulae) arranged in a
 * 3D flight tunnel around Starship. As Starship surpasses Earth's gravity after
 * liftoff, these nebulae continuously stream past Starship toward the camera so the
 * user genuinely feels like they are riding WITH the rocket through the Milky Way!
 */
export function createMilkyWayNebulaField(
  THREE: THREE,
  cloudTex: ThreeNS.Texture,
  count = 52,
) {
  const group = new THREE.Group();
  const palette = [
    new THREE.Color(0xffb86c), // warm golden galactic core dust
    new THREE.Color(0x885cf6), // deep cosmic violet nebula
    new THREE.Color(0x4ea8ff), // electric star-forming cyan-blue
    new THREE.Color(0xd9739c), // subtle rose hydrogen-alpha cloud
    new THREE.Color(0x5268cc), // indigo interstellar cloud
  ];

  const items: Array<{
    mesh: ThreeNS.Mesh;
    mat: ThreeNS.MeshBasicMaterial;
    x: number;
    y: number;
    z: number;
    speed: number;
    rotSpeed: number;
    baseOpacity: number;
  }> = [];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    // Leave a clear corridor right in front of Starship while surrounding the frame!
    const radius = 14 + Math.random() * 44;
    const x = Math.cos(angle) * radius;
    const y = 94 + Math.sin(angle) * (radius * 0.62);
    const z = -185 + Math.random() * 172;
    const size = 24 + Math.random() * 34;

    const mat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.72), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.z = Math.random() * Math.PI * 2;
    group.add(mesh);

    items.push({
      mesh,
      mat,
      x,
      y,
      z,
      speed: 24 + Math.random() * 26,
      rotSpeed: (Math.random() - 0.5) * 0.12,
      baseOpacity: 0.055 + Math.random() * 0.075,
    });
  }

  const update = (dt: number, intensity: number, steerX: number, steerY: number) => {
    group.visible = intensity > 0.005;
    if (!group.visible) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.z += it.speed * dt;
      if (it.z > -12) {
        it.z = -185 - Math.random() * 24;
      }
      it.mesh.rotation.z += it.rotSpeed * dt;
      // Smooth fade-in at far horizon (-185) and fade-out right before camera (-12)
      const farFade = Math.min(1, Math.max(0, (it.z + 185) / 38));
      const nearFade = Math.min(1, Math.max(0, (-12 - it.z) / 22));
      it.mat.opacity = it.baseOpacity * farFade * nearFade * intensity;
      it.mesh.position.set(
        it.x - steerX * 3.4,
        it.y + steerY * 2.1,
        it.z,
      );
    }
  };

  return { group, update };
}
