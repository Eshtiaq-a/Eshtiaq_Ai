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
