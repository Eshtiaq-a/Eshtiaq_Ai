import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, ExternalLink, Github, Pause, Play } from "lucide-react";
import type { PortfolioProject } from "../lib/portfolio";
import {
  createMonitorCarouselRenderer,
  createTexturePool,
  makeBarkPBR,
  makeCloudPuffTexture,
  makeConcretePBR,
  makeFalconFuselageTexture,
  makeGlassFacadeTextures,
  makeGrassPBR,
  makeGravelPBR,
  makeLeafSprigTexture,
  makeReadmeRoomTextures,
  makeSunFlareTexture,
  makeWoodPBR,
  type CarouselSlide,
} from "../lib/scene/textures";
import {
  buildBotanicalTree,
  buildCourtyardGarden,
  buildInstancedConifers,
  buildLaunchRocket,
  buildModernTower,
  buildRealisticEarth,
  buildStudioRoomWithMonitor,
  type SceneAssets,
} from "../lib/scene/builders";
import {
  applyFoliageSubsurfaceScattering,
  createColorGradingShader,
  createGpuParticles,
  createMilkyWayStarfield,
  createRaptorPlumeMaterial,
  createSpaceTravelStreaks,
  createVolumetricConeMaterial,
  createVolumetricLightShafts,
  createVolumetricSkyDome,
} from "../lib/scene/shaders";

const ACCENT_CYCLE = ["#00bae2", "#0ae448", "#ff8709", "#c9a87a", "#9d95ff"];

const FALLBACK_SLIDES: CarouselSlide[] = [
  {
    id: "wreckship",
    title: "Wreckship",
    tag: "THREE.JS · PYTHON · GEOSPATIAL",
    description:
      "Interactive 3D WebGL globe mapping 22,950+ documented shipwrecks with category, year, and coordinate filters.",
    accent: "#00bae2",
    liveUrl: "https://www.wreckship.me/",
    sourceUrl: "https://github.com/Eshtiaq-a",
    metric: "22,950+ wrecks · wreckship.me",
  },
  {
    id: "clear-cart",
    title: "Clear-Cart",
    tag: "NEXT.JS 16 · NVIDIA NIM · GEMINI · SUPABASE",
    description:
      "AI-assisted surplus marketplace in Bangladesh powered by NVIDIA NIM, Gemini, and deterministic local fallback.",
    accent: "#0ae448",
    liveUrl: "https://www.clearcart.live/",
    sourceUrl: "https://github.com/Eshtiaq-a",
    metric: "3-tier AI pipeline · clearcart.live",
  },
  {
    id: "grok-bot",
    title: "grok-bot",
    tag: "TYPESCRIPT · CREATEOS · STRIPE MPP",
    description:
      "Verifiable pay-per-call AI agent marketplace with Ed25519 JWS OfferManifests and HTTP 402 Stripe MPP.",
    accent: "#ff8709",
    sourceUrl: "https://github.com/Eshtiaq-a",
    metric: "Ed25519 JWS · HTTP 402",
  },
  {
    id: "stash-saver",
    title: "Stash Saver",
    tag: "NEXT.JS 16 · TYPESCRIPT · SUPABASE",
    description:
      "Multi-currency student money manager tracking daily limits and monthly savings across BDT, USD, INR, and SAR.",
    accent: "#c9a87a",
    liveUrl: "https://stash-saver.vercel.app/",
    sourceUrl: "https://github.com/Eshtiaq-a",
    metric: "72% goal · 4 currencies",
  },
];

const CHAPTER_MARKERS = [
  { id: "01", label: "Arrival", t: 0.0 },
  { id: "02", label: "Twilight", t: 0.14 },
  { id: "03", label: "Floor 08", t: 0.27 },
  { id: "04", label: "Workspace", t: 0.37 },
  { id: "05", label: "Monitor", t: 0.50 },
  { id: "06", label: "Launchpad", t: 0.72 },
  { id: "07", label: "Liftoff", t: 0.80 },
  { id: "08", label: "Orbit", t: 0.88 },
  { id: "09", label: "Outer Space", t: 0.96 },
];

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpHex(a: string, b: string, t: number): [number, number, number] {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  return [
    lerp((pa >> 16) & 255, (pb >> 16) & 255, t) / 255,
    lerp((pa >> 8) & 255, (pb >> 8) & 255, t) / 255,
    lerp(pa & 255, pb & 255, t) / 255,
  ];
}

function chapterOpacity(p: number, fadeIn: number, holdStart: number, holdEnd: number, fadeOut: number) {
  if (p < fadeIn || p > fadeOut) return 0;
  if (p < holdStart) return smoothstep(fadeIn, holdStart, p);
  if (p > holdEnd) return 1 - smoothstep(holdEnd, fadeOut, p);
  return 1;
}

export type ArchitecturalJourneyProps = {
  liveProjects: PortfolioProject[];
  onScrollToArchive: () => void;
};

/**
 * High-detail continuous 3D architectural world:
 *   01 Golden-hour courtyard garden (instanced botanical leaves, soft shadows, stepping stones)
 *   02 Twilight approach → Floor 08 glass bay
 *   03-04 Inside Eshtiaq's signature GitHub README.md workspace room (navy striped wallpaper,
 *         ESHTIAQ AHMAD plaque, laptop, brass lamp, shelves, sleeping orange cat)
 *   05 Interactive left-to-right project carousel on the 3D monitor (click monitor to open!)
 *   06 Rooftop launchpad → SpaceX Falcon 9 9-engine booster
 *   07-08 Continuous rocket flight above realistic satellite Earth horizon with cursor banking
 *         ("Let's take off") until user scrolls past or back.
 */
export function ArchitecturalJourney({
  liveProjects,
  onScrollToArchive,
}: ArchitecturalJourneyProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [monitorHovered, setMonitorHovered] = useState(false);
  const pausedRef = useRef(false);
  const monitorHoveredRef = useRef(false);

  // Build carousel slides dynamically from live synced GitHub projects (self-portfolio already excluded!)
  const slides = useMemo<CarouselSlide[]>(() => {
    if (!liveProjects.length) return FALLBACK_SLIDES;
    return liveProjects.map((p, idx) => ({
      id: p.id,
      title: p.title.split("—")[0].trim(),
      tag: p.tag || (p.language ? `${p.language.toUpperCase()} · OPEN SOURCE` : "SOFTWARE"),
      description: p.description,
      accent: ACCENT_CYCLE[idx % ACCENT_CYCLE.length],
      liveUrl: p.liveUrl || undefined,
      sourceUrl: p.sourceUrl,
      metric:
        p.details?.[0]?.slice(0, 44) ||
        `${p.language || "Code"} · ★ ${p.stars ?? 0} on GitHub`,
    }));
  }, [liveProjects]);

  const slidesRef = useRef<CarouselSlide[]>(slides);
  useEffect(() => {
    slidesRef.current = slides;
  }, [slides]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // Native scroll → normalized 0..1 progress
  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const total = Math.max(1, rect.height - window.innerHeight);
      const raw = Math.max(0, Math.min(1, -rect.top / total));
      progressRef.current = raw;
      setProgress(raw);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const jumpToChapter = (t: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const topDoc = rect.top + window.scrollY;
    const total = Math.max(1, rect.height - window.innerHeight);
    window.scrollTo({ top: topDoc + total * t, behavior: "smooth" });
  };

  // Active monitor slide index (smooth left-to-right across 0.45..0.74)
  const slideFloat =
    Math.max(0, Math.min(1, (progress - 0.45) / 0.29)) * Math.max(0, slides.length - 1);
  const activeSlideIdx = Math.max(0, Math.min(slides.length - 1, Math.round(slideFloat)));
  const activeSlide = slides[activeSlideIdx] ?? slides[0];
  const inMonitorWindow = progress >= 0.445 && progress <= 0.745;

  // Three.js scene
  useEffect(() => {
    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      pausedRef.current = true;
      setPaused(true);
    }

    let disposed = false;
    let rafId = 0;
    const cleanups: Array<() => void> = [];

    const init = async () => {
      let THREE: typeof import("three");
      let RoomEnvironmentCtor: typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment | null = null;
      let ReflectorCtor: typeof import("three/examples/jsm/objects/Reflector.js").Reflector | null = null;
      let EffectComposerCtor: typeof import("three/examples/jsm/postprocessing/EffectComposer.js").EffectComposer | null = null;
      let RenderPassCtor: typeof import("three/examples/jsm/postprocessing/RenderPass.js").RenderPass | null = null;
      let UnrealBloomPassCtor: typeof import("three/examples/jsm/postprocessing/UnrealBloomPass.js").UnrealBloomPass | null = null;
      let AfterimagePassCtor: typeof import("three/examples/jsm/postprocessing/AfterimagePass.js").AfterimagePass | null = null;
      let ShaderPassCtor: typeof import("three/examples/jsm/postprocessing/ShaderPass.js").ShaderPass | null = null;
      try {
        const [threeMod, envMod, reflMod, compMod, rpMod, bloomMod, aiMod, spMod] = await Promise.all([
          import("three"),
          import("three/examples/jsm/environments/RoomEnvironment.js").catch(() => null),
          import("three/examples/jsm/objects/Reflector.js").catch(() => null),
          import("three/examples/jsm/postprocessing/EffectComposer.js").catch(() => null),
          import("three/examples/jsm/postprocessing/RenderPass.js").catch(() => null),
          import("three/examples/jsm/postprocessing/UnrealBloomPass.js").catch(() => null),
          import("three/examples/jsm/postprocessing/AfterimagePass.js").catch(() => null),
          import("three/examples/jsm/postprocessing/ShaderPass.js").catch(() => null),
        ]);
        THREE = threeMod;
        RoomEnvironmentCtor = envMod?.RoomEnvironment ?? null;
        ReflectorCtor = reflMod?.Reflector ?? null;
        EffectComposerCtor = compMod?.EffectComposer ?? null;
        RenderPassCtor = rpMod?.RenderPass ?? null;
        UnrealBloomPassCtor = bloomMod?.UnrealBloomPass ?? null;
        AfterimagePassCtor = aiMod?.AfterimagePass ?? null;
        ShaderPassCtor = spMod?.ShaderPass ?? null;
      } catch {
        if (!disposed) setFailed(true);
        return;
      }
      if (disposed) return;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          powerPreference: "high-performance",
        });
      } catch {
        if (!disposed) setFailed(true);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const scene = new THREE.Scene();
      const fog = new THREE.FogExp2(0xe6ccb8, 0.0085);
      scene.fog = fog;

      if (RoomEnvironmentCtor) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTex = pmrem.fromScene(new RoomEnvironmentCtor(), 0.04).texture;
        scene.environment = envTex;
        scene.environmentIntensity = 0.45;
        cleanups.push(() => {
          envTex.dispose();
          pmrem.dispose();
        });
      }

      const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 460);
      const pool = createTexturePool();

      // ── PBR & Custom Procedural Textures ──────────────────────────────
      const concreteTex = makeConcretePBR(THREE, pool);
      const grassTex = makeGrassPBR(THREE, pool);
      const gravelTex = makeGravelPBR(THREE, pool);
      const barkTex = makeBarkPBR(THREE, pool);
      const woodTex = makeWoodPBR(THREE, pool);
      const oliveLeafTex = makeLeafSprigTexture(THREE, pool, "olive");
      const sakuraLeafTex = makeLeafSprigTexture(THREE, pool, "sakura");
      const glassTex = makeGlassFacadeTextures(THREE, pool, 14, 24);
      const cloudTex = makeCloudPuffTexture(THREE, pool);
      const sunFlareTex = makeSunFlareTexture(THREE, pool);
      const falconTex = makeFalconFuselageTexture(THREE, pool);
      const roomTex = makeReadmeRoomTextures(THREE, pool);
      const carousel = createMonitorCarouselRenderer(THREE, pool, slides);

      const assets: SceneAssets = {
        concreteMat: new THREE.MeshStandardMaterial({
          map: concreteTex.map,
          bumpMap: concreteTex.bumpMap,
          bumpScale: 0.08,
          roughness: 0.82,
          metalness: 0.06,
        }),
        darkSteelMat: new THREE.MeshStandardMaterial({
          color: 0x20252a,
          roughness: 0.36,
          metalness: 0.82,
        }),
        woodMat: new THREE.MeshStandardMaterial({
          map: woodTex.map,
          bumpMap: woodTex.bumpMap,
          bumpScale: 0.04,
          roughness: 0.56,
          metalness: 0.08,
        }),
        barkMat: new THREE.MeshStandardMaterial({
          map: barkTex.map,
          bumpMap: barkTex.bumpMap,
          bumpScale: 0.12,
          roughness: 0.94,
        }),
        oliveLeafMat: new THREE.MeshStandardMaterial({
          map: oliveLeafTex,
          alphaTest: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.78,
        }),
        sakuraLeafMat: new THREE.MeshStandardMaterial({
          map: sakuraLeafTex,
          alphaTest: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.74,
        }),
        glassFacadeMat: new THREE.MeshStandardMaterial({
          map: glassTex.map,
          emissive: 0xffe4b8,
          emissiveMap: glassTex.emissiveMap,
          emissiveIntensity: 0.12,
          roughness: 0.16,
          metalness: 0.84,
        }),
        grassMat: new THREE.MeshStandardMaterial({
          map: grassTex.map,
          bumpMap: grassTex.bumpMap,
          bumpScale: 0.07,
          roughness: 0.94,
        }),
        gravelMat: new THREE.MeshStandardMaterial({
          map: gravelTex.map,
          bumpMap: gravelTex.bumpMap,
          bumpScale: 0.06,
          roughness: 0.92,
        }),
      };

      // ── Volumetric fBm Animated Cloud Sky Dome ────────────────────────
      const sky = createVolumetricSkyDome(THREE);
      const skyUniforms = sky.uniforms;
      scene.add(sky.mesh);

      // Inject warm Subsurface Scattering (SSS) backlit translucency into foliage
      applyFoliageSubsurfaceScattering(assets.oliveLeafMat, skyUniforms.uSunDir, 0xc9e06c, THREE);
      applyFoliageSubsurfaceScattering(assets.sakuraLeafMat, skyUniforms.uSunDir, 0xffd2de, THREE);

      // ── Lights (Front-right 3/4 golden-hour sun so building facade & front rocks are warmly lit!)
      const hemi = new THREE.HemisphereLight(0xfff3e0, 0x4c5642, 1.22);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xffe3be, 2.25);
      sun.position.set(26, 34, 28);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 135;
      sun.shadow.camera.left = -40;
      sun.shadow.camera.right = 40;
      sun.shadow.camera.top = 40;
      sun.shadow.camera.bottom = -40;
      sun.shadow.bias = -0.0005;
      scene.add(sun);

      // Orbital sunlight illuminating the realistic satellite Earth horizon
      const spaceSun = new THREE.DirectionalLight(0xfff5e4, 0);
      spaceSun.position.set(60, 95, 45);
      scene.add(spaceSun);

      // Soft golden-hour sunburst positioned high in open sky (never washes out right building!)
      const sunFlareMat = new THREE.SpriteMaterial({
        map: sunFlareTex,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sunFlare = new THREE.Sprite(sunFlareMat);
      sunFlare.position.set(22, 30, -64);
      sunFlare.scale.set(12, 12, 1);
      scene.add(sunFlare);

      const lightShafts = createVolumetricLightShafts(THREE);
      scene.add(lightShafts.group);

      // ── World Assembly ────────────────────────────────────────────────
      const courtyard = buildCourtyardGarden(THREE, assets);
      scene.add(courtyard.group);

      // Real planar mirror reflections in the courtyard reflecting pool!
      if (ReflectorCtor) {
        const reflector = new ReflectorCtor(new THREE.PlaneGeometry(25.0, 5.2), {
          clipBias: 0.003,
          textureWidth: 512,
          textureHeight: 512,
          color: 0x6f8694,
        });
        reflector.rotation.x = -Math.PI / 2;
        reflector.position.set(0, 0.168, 5.2);
        scene.add(reflector);
        cleanups.push(() => reflector.dispose());
      }

      // Instanced conifers along outer garden perimeter & hillside
      const conifers = buildInstancedConifers(THREE, assets);
      scene.add(conifers);

      const treeGroups: import("three").Group[] = [];
      [
        { x: -10.5, z: 22.0, scale: 1.28, kind: "olive" as const, seed: 11 },
        { x: 11.2, z: 23.5, scale: 1.32, kind: "olive" as const, seed: 22 },
        { x: -12.8, z: 12.5, scale: 1.15, kind: "sakura" as const, seed: 33 },
        { x: 13.2, z: 11.8, scale: 1.18, kind: "sakura" as const, seed: 44 },
        { x: -16.2, z: 17.5, scale: 1.05, kind: "olive" as const, seed: 55 },
        { x: 16.5, z: 16.5, scale: 1.0, kind: "olive" as const, seed: 66 },
        { x: -9.8, z: 4.5, scale: 0.92, kind: "sakura" as const, seed: 77 },
        { x: 10.6, z: 3.8, scale: 0.96, kind: "olive" as const, seed: 88 },
      ].forEach((spec) => {
        const tree = buildBotanicalTree(THREE, assets, spec);
        scene.add(tree);
        treeGroups.push(tree);
      });

      const tower = buildModernTower(THREE, assets);
      scene.add(tower);

      const lampVol = createVolumetricConeMaterial(THREE, 0xffc66e);
      const studio = buildStudioRoomWithMonitor(THREE, assets, carousel.texture, roomTex, cloudTex, lampVol.material);
      scene.add(studio.group);

      const raptorPlume = createRaptorPlumeMaterial(THREE);
      const padBeamVol = createVolumetricConeMaterial(THREE, 0xc8ddff);
      const engineVol = createVolumetricConeMaterial(THREE, 0xff7e24);
      const launch = buildLaunchRocket(
        THREE,
        assets,
        cloudTex,
        falconTex,
        raptorPlume.material,
        padBeamVol.material,
        engineVol.material,
      );
      scene.add(launch.padGroup);

      const earth = buildRealisticEarth(THREE);
      scene.add(earth.earthGroup);
      cleanups.push(() => earth.disposeTextures());

      const spaceBlack = new THREE.Color(0x000000);
      // ── Pure Deep-Black Outer Space Starfield (4,600 crisp stars + 55 subtle forward-motion streaks!)
      const starfield = createMilkyWayStarfield(THREE);
      scene.add(starfield.group);
      const spaceStreaks = createSpaceTravelStreaks(THREE, 55);
      scene.add(spaceStreaks.lines);

      // Layered atmospheric clouds
      const cloudSprites: Array<{ mesh: import("three").Mesh; baseX: number; speed: number; high: boolean }> = [];
      for (let i = 0; i < 24; i++) {
        const high = i >= 8;
        const cm = new THREE.MeshBasicMaterial({
          map: cloudTex,
          transparent: true,
          opacity: high ? 0 : 0.72,
          depthWrite: false,
        });
        const w = high ? 32 + (i % 4) * 12 : 28 + (i % 3) * 10;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), cm);
        const bx = (Math.random() - 0.5) * 120;
        mesh.position.set(
          bx,
          high ? 42 + Math.random() * 18 : 20 + Math.random() * 10,
          high ? -26 - Math.random() * 54 : -48 - Math.random() * 30,
        );
        scene.add(mesh);
        cloudSprites.push({ mesh, baseX: bx, speed: 0.35 + Math.random() * 0.5, high });
      }

      // 100% GPU vertex-animated sunlit pollen motes & falling leaves
      const gpuParticles = createGpuParticles(THREE, 380);
      scene.add(gpuParticles.points);

      // ── Post-Processing Pipeline (Bloom + Velocity Motion Blur + Filmic Color Grading)
      let composer: import("three/examples/jsm/postprocessing/EffectComposer.js").EffectComposer | null = null;
      let bloomPass: import("three/examples/jsm/postprocessing/UnrealBloomPass.js").UnrealBloomPass | null = null;
      let afterimagePass: import("three/examples/jsm/postprocessing/AfterimagePass.js").AfterimagePass | null = null;
      let colorGradePass: import("three/examples/jsm/postprocessing/ShaderPass.js").ShaderPass | null = null;
      if (EffectComposerCtor && RenderPassCtor && UnrealBloomPassCtor && AfterimagePassCtor && ShaderPassCtor) {
        composer = new EffectComposerCtor(renderer);
        composer.addPass(new RenderPassCtor(scene, camera));
        bloomPass = new UnrealBloomPassCtor(
          new THREE.Vector2(window.innerWidth, window.innerHeight),
          0.28,
          0.48,
          1.08,
        );
        composer.addPass(bloomPass);
        afterimagePass = new AfterimagePassCtor(0.0);
        composer.addPass(afterimagePass);
        colorGradePass = new ShaderPassCtor(createColorGradingShader());
        composer.addPass(colorGradePass);
        cleanups.push(() => composer?.dispose());
      }

      // ── Timestamped Smooth Keyframe Camera & LookAt Interpolation ──────
      // Parameterized strictly by scroll progress `p` (never arc-length!) so
      // Floor 08's README.md monitor dwell and SpaceX Falcon 9 framing lock cleanly.
      type CamKey = { t: number; pos: [number, number, number]; look: [number, number, number] };
      const camKeys: CamKey[] = [
        { t: 0.0, pos: [0.0, 2.5, 31.5], look: [0.0, 6.2, -6.2] },       // 01 Sunlit courtyard arrival
        { t: 0.14, pos: [1.8, 2.7, 21.0], look: [0.0, 7.6, -6.2] },      // 02 Stepping stones twilight
        { t: 0.27, pos: [-2.0, 5.8, 12.0], look: [0.0, 10.4, -6.2] },    // 03 Ascending to Floor 08
        { t: 0.36, pos: [0.0, 10.68, 1.6], look: [0.0, 10.58, -10.0] },  // 04 Entering README.md room
        { t: 0.42, pos: [0.0, 10.62, -4.6], look: [0.0, 10.58, -10.0] }, // 04 Full desk, plaque, laptop, shelves & cat
        { t: 0.47, pos: [0.0, 10.56, -6.35], look: [0.0, 10.56, -10.0] },// 05 Monitor close-up (clickable!)
        { t: 0.66, pos: [0.0, 10.56, -6.35], look: [0.0, 10.56, -10.0] },// 05 Hold steady across L->R projects
        { t: 0.72, pos: [15.5, 9.5, -21.5], look: [0.0, 10.0, -44.0] },  // 06 Ground-level Starbase launchpad behind tower
        { t: 0.80, pos: [9.5, 42.0, -18.0], look: [0.0, 44.0, -44.0] },  // 07 Liftoff ascending through clouds
        { t: 0.88, pos: [2.0, 88.0, -18.0], look: [0.0, 84.0, -48.0] },  // 08 Orbit exit: passing Earth's curved atmosphere
        { t: 0.95, pos: [0.0, 104.0, -9.0], look: [0.0, 93.0, -52.0] },  // 09 Deep outer space: pure black starfield + full fiery plume!
        { t: 1.0, pos: [0.0, 104.0, -9.0], look: [0.0, 93.0, -52.0] },   // 09 Hold infinite outer space flight
      ];

      const sampleCam = (p: number, outPos: import("three").Vector3, outLook: import("three").Vector3) => {
        for (let i = 0; i < camKeys.length - 1; i++) {
          const a = camKeys[i];
          const b = camKeys[i + 1];
          if (p >= a.t && p <= b.t) {
            const k = smoothstep(a.t, b.t, p);
            outPos.set(lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k));
            outLook.set(lerp(a.look[0], b.look[0], k), lerp(a.look[1], b.look[1], k), lerp(a.look[2], b.look[2], k));
            return;
          }
        }
        const lastK = camKeys[camKeys.length - 1];
        outPos.set(...lastK.pos);
        outLook.set(...lastK.look);
      };

      // ── Raycaster so clicking directly on the 3D Monitor opens the active project!
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;

        if (progressRef.current >= 0.445 && progressRef.current <= 0.745) {
          const rect = canvas.getBoundingClientRect();
          pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObject(studio.screenMesh, false);
          const hit = hits.length > 0;
          if (hit !== monitorHoveredRef.current) {
            monitorHoveredRef.current = hit;
            setMonitorHovered(hit);
          }
        } else if (monitorHoveredRef.current) {
          monitorHoveredRef.current = false;
          setMonitorHovered(false);
        }
      };

      const onCanvasClick = (e: MouseEvent) => {
        if (progressRef.current < 0.445 || progressRef.current > 0.745) return;
        const rect = canvas.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObject(studio.screenMesh, false);
        if (hits.length > 0) {
          const curSlides = slidesRef.current;
          const sf =
            Math.max(0, Math.min(1, (progressRef.current - 0.45) / 0.29)) *
            Math.max(0, curSlides.length - 1);
          const idx = Math.max(0, Math.min(curSlides.length - 1, Math.round(sf)));
          const target = curSlides[idx];
          const url = target?.liveUrl || target?.sourceUrl;
          if (url) window.open(url, "_blank", "noopener,noreferrer");
        }
      };

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      canvas.addEventListener("click", onCanvasClick);
      cleanups.push(() => {
        window.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("click", onCanvasClick);
      });

      const applyWorldState = (p: number, elapsed: number, spaceFlightTime: number) => {
        let top: [number, number, number];
        let mid: [number, number, number];
        let hor: [number, number, number];
        let fogHex: string;

        if (p < 0.18) {
          const k = smoothstep(0.04, 0.18, p);
          top = lerpHex("#5d7a9c", "#242c4c", k);
          mid = lerpHex("#dca88b", "#995758", k);
          hor = lerpHex("#f6dec1", "#e58145", k);
          fogHex = k < 0.5 ? "#e6ccb8" : "#b8745a";
          fog.density = lerp(0.008, 0.011, k);
          sun.intensity = lerp(2.25, 1.35, k);
          sunFlareMat.opacity = lerp(0.36, 0.22, k);
          assets.glassFacadeMat.emissiveIntensity = lerp(0.12, 0.55, k);
        } else if (p < 0.70) {
          const k = smoothstep(0.18, 0.30, p);
          top = lerpHex("#242c4c", "#080d1a", k);
          mid = lerpHex("#995758", "#121c30", k);
          hor = lerpHex("#e58145", "#1e2a3f", k);
          fogHex = "#0e1522";
          fog.density = lerp(0.011, 0.005, k);
          sun.intensity = lerp(1.35, 0.3, k);
          sunFlareMat.opacity = lerp(0.65, 0, k);
          assets.glassFacadeMat.emissiveIntensity = lerp(0.55, 1.05, k);
        } else if (p < 0.82) {
          const k = smoothstep(0.70, 0.82, p);
          top = lerpHex("#080d1a", "#101830", k);
          mid = lerpHex("#121c30", "#4a384c", k);
          hor = lerpHex("#1e2a3f", "#b07458", k);
          fogHex = "#2e2836";
          fog.density = lerp(0.005, 0.0022, k);
          sun.intensity = lerp(0.3, 1.4, k);
          sunFlareMat.opacity = 0;
          assets.glassFacadeMat.emissiveIntensity = lerp(1.05, 0.35, k);
        } else {
          // Chapter 08 -> 09: transition cleanly into 100% pure pitch-black outer space (#000000)!
          const k = smoothstep(0.82, 0.91, p);
          top = lerpHex("#101830", "#000000", k);
          mid = lerpHex("#4a384c", "#000000", k);
          hor = lerpHex("#b07458", "#000000", k);
          fogHex = "#000000";
          fog.density = lerp(0.0022, 0.0, k);
          sun.intensity = lerp(1.4, 1.8, k);
          sunFlareMat.opacity = 0;
          assets.glassFacadeMat.emissiveIntensity = 0.2;
        }

        // Pure pitch-black background in Chapter 09 outer space (ZERO sky haze, ZERO smoke, ZERO white glow!)
        sky.mesh.visible = p < 0.915;
        scene.background = p >= 0.915 ? spaceBlack : null;
        skyUniforms.uTop.value.setRGB(top[0], top[1], top[2]);
        skyUniforms.uMid.value.setRGB(mid[0], mid[1], mid[2]);
        skyUniforms.uHorizon.value.setRGB(hor[0], hor[1], hor[2]);
        skyUniforms.uTime.value = elapsed;
        skyUniforms.uSunIntensity.value = Math.max(0, 1 - smoothstep(0.18, 0.28, p));
        skyUniforms.uCloudCover.value =
          p < 0.32
            ? lerp(0.76, 0.25, smoothstep(0.15, 0.32, p))
            : p < 0.80
              ? lerp(0.18, 0.65, smoothstep(0.70, 0.80, p))
              : lerp(0.65, 0.0, smoothstep(0.80, 0.86, p));
        lightShafts.uniforms.uOpacity.value = Math.max(0, 1 - smoothstep(0.16, 0.28, p)) * 0.18;
        lightShafts.uniforms.uTime.value = elapsed;
        gpuParticles.uniforms.uOpacity.value = Math.max(0, 1 - smoothstep(0.30, 0.42, p)) * 0.85;
        fog.color.set(fogHex);

        // Courtyard bollards & lantern
        const nightGarden = smoothstep(0.12, 0.26, p) * (1 - smoothstep(0.38, 0.50, p));
        courtyard.lanternLight.intensity = nightGarden * 18;
        courtyard.bollardMats.forEach((m) => {
          m.emissiveIntensity = 0.12 + nightGarden * 2.4;
        });

        // README.md Studio Room warm, evenly lit cozy lighting + volumetric lamp beam + mug steam + sleeping cat!
        const inStudio = smoothstep(0.26, 0.36, p) * (1 - smoothstep(0.67, 0.73, p));
        studio.roomLights[0].intensity = inStudio * 3.8;
        studio.roomLights[1].intensity = inStudio * 8.5;
        studio.roomLights[2].intensity = inStudio * 12.0;
        lampVol.uniforms.uOpacity.value = inStudio * 0.22;

        // Animated rising coffee mug steam/fog wisps
        studio.steamSprites.forEach((sp, idx) => {
          const cycle = (elapsed * 0.28 + idx / studio.steamSprites.length) % 1;
          const mat = sp.mesh.material as import("three").MeshBasicMaterial;
          mat.opacity = Math.sin(cycle * Math.PI) * 0.34 * inStudio;
          sp.mesh.position.set(
            Math.sin(elapsed * 1.4 + sp.seed) * 0.038 * (0.4 + cycle),
            0.24 + cycle * 0.56,
            Math.cos(elapsed * 1.1 + sp.seed) * 0.025,
          );
          const sc = 0.72 + cycle * 0.92;
          sp.mesh.scale.set(sc, sc * 1.15, 1);
          sp.mesh.rotation.z = elapsed * 0.25 + sp.seed;
        });

        // Peaceful sleeping cat gentle breathing & slow rhythmic tail swing!
        studio.catBody.scale.y = 1 + Math.sin(elapsed * 1.35) * 0.032;
        studio.catTailPivot.rotation.y = Math.sin(elapsed * 1.1) * 0.34;
        studio.catTailPivot.rotation.z = Math.sin(elapsed * 0.85) * 0.12;

        // Live left-to-right project carousel on the 3D monitor!
        const sf =
          Math.max(0, Math.min(1, (p - 0.43) / 0.24)) * Math.max(0, slidesRef.current.length - 1);
        carousel.render(sf, monitorHoveredRef.current);

        // Pure deep-black outer space starfield (4,600 crisp stars, ZERO purple smoke!)
        const starVis = smoothstep(0.22, 0.32, p);
        starfield.starUniforms.uOpacity.value = starVis * (p > 0.82 ? 1.0 : 0.72);
        starfield.starUniforms.uTime.value = elapsed;

        // Chapter 08 (Orbit): show curved 2K NASA Earth briefly while exiting atmosphere (p = 0.84..0.91).
        // Chapter 09 (Outer Space, p >= 0.925): Earth is 100% GONE (visible = false) — ONLY pure black space & stars!
        const earthWindow = smoothstep(0.84, 0.875, p) * (1 - smoothstep(0.90, 0.93, p));
        earth.earthGroup.visible = earthWindow > 0.005;
        earth.earthGroup.position.set(0, lerp(-28, -260, smoothstep(0.89, 0.93, p)), -158);
        earth.earthMat.opacity = earthWindow;
        earth.cloudMat.opacity = earthWindow * 0.88;
        earth.moonMat.opacity = earthWindow * 0.9;
        earth.atmoUniforms.uOpacity.value = earthWindow;
        spaceSun.intensity = smoothstep(0.84, 0.88, p) * lerp(2.2, 1.15, smoothstep(0.90, 0.95, p));

        // Starbase volumetric pad searchlights (visible on Chapter 06-07 launchpad)
        padBeamVol.uniforms.uOpacity.value =
          smoothstep(0.68, 0.73, p) * (1 - smoothstep(0.79, 0.84, p)) * 0.24;

        // Atmospheric clouds (only during courtyard & liftoff, ZERO in orbit/outer space!)
        const highCloudOp = smoothstep(0.77, 0.81, p) * (1 - smoothstep(0.84, 0.87, p));
        const lowCloudOp = (1 - smoothstep(0.24, 0.34, p)) * 0.72;
        cloudSprites.forEach((c) => {
          (c.mesh.material as import("three").MeshBasicMaterial).opacity = c.high
            ? highCloudOp * 0.78
            : lowCloudOp;
        });

        // SpaceX Starship + Super Heavy ground liftoff (06->07->08->09) & infinite pure outer-space flight!
        const ignition = smoothstep(0.73, 0.76, p);
        const launchT = smoothstep(0.75, 0.95, p);
        const spaceCruise = smoothstep(0.88, 0.95, p);
        const rocketAltitude = Math.pow(launchT, 1.45) * 86.0;
        const rumble = ignition * (1 - launchT) * 0.08 + spaceCruise * 0.025;

        // Lower-half chase-cam flight cleanly below "Let's take off" & buttons, cruising infinitely in Chapter 09!
        const cursorDriftX = spaceCruise * pointer.x * 3.4;
        const cursorDriftY = spaceCruise * (-pointer.y * 1.45 + Math.sin(elapsed * 1.7) * 0.35);
        const forwardGlideZ = spaceCruise * -2.0;

        launch.rocketGroup.position.set(
          Math.sin(elapsed * 42) * rumble + cursorDriftX,
          1.35 + rocketAltitude + cursorDriftY + spaceCruise * 0.6,
          Math.cos(elapsed * 37) * rumble + forwardGlideZ,
        );
        launch.rocketGroup.rotation.x = -spaceCruise * 1.18 + spaceCruise * pointer.y * 0.18;
        launch.rocketGroup.rotation.z = -(launchT * (1 - spaceCruise) * 0.22) - spaceCruise * pointer.x * 0.38;
        launch.rocketGroup.rotation.y = spaceCruise * pointer.x * 0.22;

        // Rich fiery orange-gold Raptor exhaust plume + subtle volumetric engine glow (fades out in deep vacuum so zero smoke!)
        raptorPlume.uniforms.uTime.value = elapsed;
        raptorPlume.uniforms.uOpacity.value = ignition;
        engineVol.uniforms.uOpacity.value = ignition * (1 - smoothstep(0.86, 0.92, p)) * 0.24;
        launch.plumeMesh.scale.set(
          0.95 + Math.sin(elapsed * 24) * 0.05,
          0.65 + ignition * 0.55 + Math.sin(elapsed * 31) * 0.08,
          0.95 + Math.cos(elapsed * 24) * 0.05,
        );
        launch.raptorGlowMat.color.setHex(ignition > 0.1 ? 0xff8c24 : 0x22262c);
        launch.engineLight.intensity = ignition * 22;

        // Fire-lit warm orange launch exhaust smoke clouds bursting sideways on pad!
        launch.smokeSprites.forEach((sp, idx) => {
          const sm = sp.mesh.material as import("three").MeshBasicMaterial;
          const delugeVis = ignition * (1 - smoothstep(0.81, 0.86, p));
          const cycle = (elapsed * 0.45 + idx * 0.18) % 1;
          sm.opacity = delugeVis * (1 - cycle) * 0.72;
          const radial = 2.5 + cycle * 18.0;
          sp.mesh.position.set(
            sp.dirX * radial,
            0.8 + cycle * 9.5 + Math.sin(sp.seed) * 1.8,
            sp.dirZ * radial,
          );
          const spread = 0.8 + cycle * 2.6;
          sp.mesh.scale.set(spread, spread * 0.75, 1);
        });
      };

      const resize = () => {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        composer?.setSize(w, h);
      };
      resize();
      window.addEventListener("resize", resize);
      cleanups.push(() => window.removeEventListener("resize", resize));

      let smoothedP = progressRef.current;
      let elapsed = 0;
      let spaceFlightTime = 0;
      let last = performance.now();
      const tmpPos = new THREE.Vector3();
      const tmpLook = new THREE.Vector3();

      const render = (now: number) => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        const prevSmoothed = smoothedP;
        smoothedP += (progressRef.current - smoothedP) * Math.min(1, dt * (reduced ? 22 : 6.2));
        const scrollVelocity = Math.abs(smoothedP - prevSmoothed) / Math.max(dt, 0.008);
        pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4.5);
        pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4.5);

        // Velocity-driven subtle cinematic motion blur (zero blur at rest, silky streak on fast scroll)
        if (afterimagePass) {
          afterimagePass.uniforms["damp"].value = reduced
            ? 0
            : Math.min(0.42, Math.max(0, scrollVelocity * 0.85));
        }
        if (bloomPass) {
          // Keep Floor 08 matte surfaces (plaque, clock, mug) razor-sharp (threshold 1.08),
          // while letting launchpad, fiery orange exhaust & outer-space stars bloom richly!
          const spaceBloom = smoothstep(0.70, 0.84, smoothedP);
          bloomPass.threshold = lerp(1.08, 0.86, spaceBloom);
          bloomPass.strength = lerp(0.24, 0.40, spaceBloom);
        }
        if (colorGradePass) {
          colorGradePass.uniforms["uWarmth"].value =
            smoothedP < 0.26 ? 0.16 : smoothedP > 0.86 ? 0.04 : 0.08;
          colorGradePass.uniforms["uTime"].value = elapsed;
        }

        const clamped = Math.max(0, Math.min(1, smoothedP));
        sampleCam(clamped, tmpPos, tmpLook);

        const parallaxScale = clamped > 0.44 && clamped < 0.74 ? 0.05 : 0.34;
        camera.position.set(
          tmpPos.x + pointer.x * parallaxScale,
          tmpPos.y - pointer.y * (parallaxScale * 0.6),
          tmpPos.z,
        );
        camera.lookAt(tmpLook);

        if (!pausedRef.current) {
          elapsed += dt;
          if (clamped >= 0.92) {
            spaceFlightTime = Math.min(20, spaceFlightTime + dt);
          } else if (clamped < 0.88) {
            spaceFlightTime = Math.max(0, spaceFlightTime - dt * 4.5);
          }
          gpuParticles.uniforms.uTime.value = elapsed;
          treeGroups.forEach((tg, i) => {
            tg.rotation.z = Math.sin(elapsed * 0.9 + i * 1.3) * 0.014;
          });
          cloudSprites.forEach((cl) => {
            cl.mesh.position.x = cl.baseX + Math.sin(elapsed * 0.07 * cl.speed) * 5;
          });
          earth.earthGroup.rotation.y = elapsed * 0.012;
          earth.cloudMesh.rotation.y = elapsed * 0.018;
          // Subtle, refined 3D forward-motion streaks gliding past Starship in pure black outer space
          const streakOp = smoothstep(0.86, 0.92, clamped) * 0.46;
          spaceStreaks.update(dt, streakOp, pointer.x, pointer.y);
          starfield.group.rotation.z = elapsed * 0.006;
        } else {
          spaceStreaks.update(0, 0, 0, 0);
        }

        applyWorldState(clamped, elapsed, spaceFlightTime);
        if (composer) composer.render();
        else renderer.render(scene, camera);
      };

      applyWorldState(progressRef.current, 0, 0);
      sampleCam(progressRef.current, tmpPos, tmpLook);
      camera.position.copy(tmpPos);
      camera.lookAt(tmpLook);
      renderer.render(scene, camera);
      setReady(true);
      rafId = window.requestAnimationFrame(render);

      cleanups.push(() => {
        pool.disposeAll();
        scene.traverse((obj) => {
          if ("geometry" in obj && obj.geometry && typeof (obj.geometry as { dispose?: () => void }).dispose === "function") {
            (obj.geometry as { dispose: () => void }).dispose();
          }
          if ("material" in obj && obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m && typeof (m as { dispose?: () => void }).dispose === "function") {
                (m as { dispose: () => void }).dispose();
              }
            });
          }
        });
        renderer.dispose();
      });
    };

    void init();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      cleanups.forEach((fn) => fn());
    };
  }, [slides]);

  const opHero = chapterOpacity(progress, -0.1, 0, 0.06, 0.12);
  const opDusk = chapterOpacity(progress, 0.12, 0.15, 0.21, 0.25);
  const opStudio = chapterOpacity(progress, 0.32, 0.35, 0.39, 0.42);
  const opLaunchpad = chapterOpacity(progress, 0.69, 0.72, 0.77, 0.81);
  const opFinale = chapterOpacity(progress, 0.91, 0.94, 1.01, 1.1);

  const activeChapterIdx = CHAPTER_MARKERS.reduce(
    (acc, m, idx) => (progress >= m.t - 0.03 ? idx : acc),
    0,
  );

  return (
    <div ref={trackRef} className="journey-track" aria-label="Interactive 3D architectural portfolio journey">
      <div className="journey-stage">
        {!failed ? (
          <canvas
            ref={canvasRef}
            className={`journey-canvas ${ready ? "is-ready" : ""} ${monitorHovered ? "is-clickable" : ""}`}
            role="img"
            aria-label="Continuous 3D architectural world: golden-hour courtyard garden with botanical trees, Floor 08 README.md workspace with clickable left-to-right project monitor, and SpaceX Falcon 9 rocket launching above a realistic satellite Earth horizon into space."
          />
        ) : (
          <div className="journey-fallback" role="img" aria-label="Static fallback for 3D architectural scene">
            <h1>Eshtiaq Ahmad</h1>
            <p>AI Engineer in Progress · Scroll below to explore live GitHub projects.</p>
          </div>
        )}

        <div className="journey-grain" aria-hidden="true" />

        {/* Right-side clickable chapter index rail (01..08) */}
        <nav className="journey-chapter-rail mono" aria-label="3D journey chapters">
          {CHAPTER_MARKERS.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              className={`chapter-rail-btn ${idx === activeChapterIdx ? "is-active" : ""}`}
              onClick={() => jumpToChapter(m.t)}
              aria-current={idx === activeChapterIdx ? "step" : undefined}
              title={m.label}
            >
              <span>{m.id}</span>
              <i aria-hidden="true" />
            </button>
          ))}
        </nav>

        {/* ACT 01: Sunlit Seijaku courtyard arrival */}
        <div
          className="journey-chapter journey-hero-seijaku"
          style={{ opacity: opHero, pointerEvents: opHero > 0.2 ? "auto" : "none" }}
        >
          <div className="seijaku-hero-left">
            <p className="journey-kicker mono">AI ENGINEERING STUDIO — DHAKA</p>
            <h1 className="journey-name-seijaku">Eshtiaq</h1>
            <p className="seijaku-lead">
              One continuous walk. Through the sunlit garden, into my Floor 08 workspace monitor,
              and off the launchpad into deep space.
            </p>
          </div>
          <p className="journey-sub-center mono">
            SCROLL TO ENTER <ArrowDown size={13} aria-hidden="true" />
          </p>
        </div>

        {/* ACT 02: Twilight approach */}
        <div
          className="journey-chapter journey-center"
          style={{ opacity: opDusk, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">What I build</span>
          <h2 className="journey-statement">
            I engineer the <em>systems</em> behind the products people use.
          </h2>
          <p className="journey-copy">
            Software Engineering student at DIU crafting AI inference pipelines, 3D WebGL globes, and verifiable agent workflows.
          </p>
        </div>

        {/* ACT 04: Entering README.md Workspace Room */}
        <div
          className="journey-chapter journey-top-caption"
          style={{ opacity: opStudio, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">Floor 08 · Eshtiaq&apos;s Workspace</span>
          <h2 className="journey-statement">
            Scroll left to right across the <em>monitor.</em>
          </h2>
        </div>

        {/* ACT 05: Minimal clickable bottom bar synced with the 3D Monitor Carousel */}
        {inMonitorWindow && activeSlide ? (
          <div className="journey-monitor-hud">
            <div className="monitor-hud-info">
              <span className="mono monitor-hud-count">
                {String(activeSlideIdx + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
              </span>
              <strong>{activeSlide.title}</strong>
              <span className="monitor-hud-hint">Click the 3D monitor or open directly</span>
            </div>
            <div className="monitor-hud-actions">
              {activeSlide.liveUrl ? (
                <a
                  className="btn btn-primary"
                  href={activeSlide.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open live app <ExternalLink size={13} aria-hidden="true" />
                </a>
              ) : null}
              <a
                className="btn btn-surface"
                href={activeSlide.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Source <Github size={13} aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : null}

        {/* ACT 06-07: Ground-Level Orbital Launchpad */}
        <div
          className="journey-chapter journey-top-caption"
          style={{ opacity: opLaunchpad, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">Orbital Launch Complex · T-0</span>
          <h2 className="journey-statement">
            Cleared for <em>liftoff.</em>
          </h2>
        </div>

        {/* ACT 08: Orbital Space Flight Finale ("Let's take off") */}
        <div
          className="journey-chapter journey-finale journey-finale-space"
          style={{ opacity: opFinale, pointerEvents: opFinale > 0.2 ? "auto" : "none" }}
        >
          <h2 className="journey-takeoff-title">
            Let&apos;s take <em>off</em>
          </h2>
          <p className="journey-takeoff-sub">Open to new opportunities</p>
          <div className="journey-finale-actions">
            <a
              className="btn btn-primary"
              href="https://www.linkedin.com/in/eshtiaq-ahmad33/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Tell me about yours <ArrowUpRight size={15} aria-hidden="true" />
            </a>
            <button type="button" className="btn btn-surface" onClick={onScrollToArchive}>
              Keep scrolling · Projects &amp; About <ArrowDown size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <button
          type="button"
          className="scene-pause-btn"
          aria-pressed={paused}
          aria-label={paused ? "Play 3D journey motion" : "Pause 3D journey motion"}
          onClick={() => setPaused((prev) => !prev)}
        >
          {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
        </button>

        <div className="journey-progress-rail" aria-hidden="true">
          <div className="journey-progress-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
    </div>
  );
}
