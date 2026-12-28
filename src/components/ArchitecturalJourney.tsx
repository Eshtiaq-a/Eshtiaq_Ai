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
  makeSatelliteEarthTextures,
  makeSunFlareTexture,
  makeWoodPBR,
  type CarouselSlide,
} from "../lib/scene/textures";
import {
  buildBotanicalTree,
  buildCourtyardGarden,
  buildLaunchRocket,
  buildModernTower,
  buildRealisticEarth,
  buildStudioRoomWithMonitor,
  type SceneAssets,
} from "../lib/scene/builders";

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
  { id: "02", label: "Twilight", t: 0.16 },
  { id: "03", label: "Floor 08", t: 0.30 },
  { id: "04", label: "Workspace", t: 0.40 },
  { id: "05", label: "Monitor", t: 0.54 },
  { id: "06", label: "Launchpad", t: 0.78 },
  { id: "07", label: "Liftoff", t: 0.87 },
  { id: "08", label: "Take off", t: 0.96 },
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
      try {
        const [threeMod, envMod] = await Promise.all([
          import("three"),
          import("three/examples/jsm/environments/RoomEnvironment.js").catch(() => null),
        ]);
        THREE = threeMod;
        RoomEnvironmentCtor = envMod?.RoomEnvironment ?? null;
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
      const earthTex = makeSatelliteEarthTextures(THREE, pool);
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

      // ── Sky Dome Shader ───────────────────────────────────────────────
      const skyUniforms = {
        uTop: { value: new THREE.Color(0x5d7a9c) },
        uMid: { value: new THREE.Color(0xdca88b) },
        uHorizon: { value: new THREE.Color(0xf6dec1) },
      };
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: skyUniforms,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTop;
          uniform vec3 uMid;
          uniform vec3 uHorizon;
          varying vec3 vWorldPos;
          void main() {
            float h = normalize(vWorldPos).y;
            float t1 = smoothstep(-0.08, 0.24, h);
            float t2 = smoothstep(0.20, 0.80, h);
            vec3 col = mix(uHorizon, uMid, t1);
            col = mix(col, uTop, t2);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(320, 32, 24), skyMat));

      // ── Lights ────────────────────────────────────────────────────────
      const hemi = new THREE.HemisphereLight(0xfff1dc, 0x3b4432, 0.92);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xffdfb8, 2.25);
      sun.position.set(22, 16, -20);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 110;
      sun.shadow.camera.left = -36;
      sun.shadow.camera.right = 36;
      sun.shadow.camera.top = 36;
      sun.shadow.camera.bottom = -36;
      sun.shadow.bias = -0.0005;
      scene.add(sun);

      // Orbital sunlight illuminating the realistic satellite Earth horizon
      const spaceSun = new THREE.DirectionalLight(0xfff5e4, 0);
      spaceSun.position.set(60, 95, 45);
      scene.add(spaceSun);

      const sunFlareMat = new THREE.SpriteMaterial({
        map: sunFlareTex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sunFlare = new THREE.Sprite(sunFlareMat);
      sunFlare.position.set(17, 13.5, -24);
      sunFlare.scale.set(26, 26, 1);
      scene.add(sunFlare);

      // ── World Assembly ────────────────────────────────────────────────
      const courtyard = buildCourtyardGarden(THREE, assets);
      scene.add(courtyard.group);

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

      const studio = buildStudioRoomWithMonitor(THREE, assets, carousel.texture, roomTex);
      scene.add(studio.group);

      const launch = buildLaunchRocket(THREE, assets, cloudTex, falconTex);
      scene.add(launch.padGroup);

      const earth = buildRealisticEarth(THREE, earthTex);
      scene.add(earth.earthGroup);

      // ── Stars & Moon ──────────────────────────────────────────────────
      const starCount = 900;
      const sPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.62;
        const r = 160 + Math.random() * 100;
        sPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
        sPos[i * 3 + 1] = Math.cos(phi) * r + 24;
        sPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 10;
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
      const sMat = new THREE.PointsMaterial({
        color: 0xfff0c8,
        size: 1.35,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      scene.add(new THREE.Points(sGeo, sMat));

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

      // Drifting golden courtyard leaves
      const leafDriftCount = 120;
      const ldPos = new Float32Array(leafDriftCount * 3);
      for (let i = 0; i < leafDriftCount; i++) {
        ldPos[i * 3] = (Math.random() - 0.5) * 34;
        ldPos[i * 3 + 1] = Math.random() * 14;
        ldPos[i * 3 + 2] = Math.random() * 34 - 4;
      }
      const ldGeo = new THREE.BufferGeometry();
      ldGeo.setAttribute("position", new THREE.BufferAttribute(ldPos, 3));
      const ldMat = new THREE.PointsMaterial({
        color: 0xf4b686,
        size: 0.16,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      });
      scene.add(new THREE.Points(ldGeo, ldMat));

      // ── C2 CatmullRom Spline Camera & LookAt Curves ───────────────────
      const posCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0.0, 2.5, 31.5),     // 0.00 Sunlit courtyard arrival
          new THREE.Vector3(1.8, 2.7, 21.0),     // 0.14 Stepping stones twilight walk
          new THREE.Vector3(-2.0, 5.4, 12.2),    // 0.27 Ascending to Floor 08
          new THREE.Vector3(0.0, 10.65, 2.2),    // 0.37 Entering README.md workspace room
          new THREE.Vector3(0.0, 10.62, -5.2),   // 0.45 Framing desk, laptop, plaque & cat
          new THREE.Vector3(0.0, 10.56, -7.25),  // 0.55 Focused right on the 3D monitor carousel
          new THREE.Vector3(0.0, 10.56, -7.25),  // 0.69 Holding steady while scrolling projects L->R
          new THREE.Vector3(3.4, 12.2, 4.0),     // 0.77 Pulling out of studio window
          new THREE.Vector3(10.5, 31.0, 12.5),   // 0.84 Rooftop launchpad — SpaceX Falcon 9 ready
          new THREE.Vector3(11.0, 54.0, 15.0),   // 0.92 Tracking Falcon 9 liftoff through clouds
          new THREE.Vector3(8.5, 92.0, 16.0),    // 1.00 Orbital space flight over realistic satellite Earth!
        ],
        false,
        "centripetal",
        0.5,
      );

      const lookCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0.0, 6.2, -6.2),     // 0.00 Modern tower & golden sunburst
          new THREE.Vector3(0.0, 7.6, -6.2),     // 0.14 Twilight facade
          new THREE.Vector3(0.0, 10.4, -6.2),    // 0.27 Floor 08 glass bay
          new THREE.Vector3(0.0, 10.6, -10.0),   // 0.37 Inside README workspace
          new THREE.Vector3(0.0, 10.56, -10.0),  // 0.45 Desk + ESHTIAQ AHMAD plaque
          new THREE.Vector3(0.0, 10.56, -10.0),  // 0.55 Centered on clickable monitor
          new THREE.Vector3(0.0, 10.56, -10.0),  // 0.69 Monitor showcase
          new THREE.Vector3(0.0, 17.5, -6.2),    // 0.77 Rising toward tower roof
          new THREE.Vector3(0.0, 31.5, -6.2),    // 0.84 SpaceX Falcon 9 on pad
          new THREE.Vector3(0.0, 56.0, -6.2),    // 0.92 Rocket ascent
          new THREE.Vector3(-1.2, 92.0, -10.0),  // 1.00 Rocket framed cleanly right of "Let's take off" over Earth!
        ],
        false,
        "centripetal",
        0.5,
      );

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

      const applyWorldState = (p: number, elapsed: number) => {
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
          sunFlareMat.opacity = lerp(0.88, 0.65, k);
          assets.glassFacadeMat.emissiveIntensity = lerp(0.12, 0.55, k);
        } else if (p < 0.76) {
          const k = smoothstep(0.18, 0.32, p);
          top = lerpHex("#242c4c", "#080d1a", k);
          mid = lerpHex("#995758", "#121c30", k);
          hor = lerpHex("#e58145", "#1e2a3f", k);
          fogHex = "#0e1522";
          fog.density = lerp(0.011, 0.005, k);
          sun.intensity = lerp(1.35, 0.3, k);
          sunFlareMat.opacity = lerp(0.65, 0, k);
          assets.glassFacadeMat.emissiveIntensity = lerp(0.55, 1.05, k);
        } else if (p < 0.89) {
          const k = smoothstep(0.76, 0.89, p);
          top = lerpHex("#080d1a", "#141f40", k);
          mid = lerpHex("#121c30", "#7c5868", k);
          hor = lerpHex("#1e2a3f", "#e8a878", k);
          fogHex = "#483a4a";
          fog.density = lerp(0.005, 0.0025, k);
          sun.intensity = lerp(0.3, 1.5, k);
          sunFlareMat.opacity = 0;
          assets.glassFacadeMat.emissiveIntensity = lerp(1.05, 0.35, k);
        } else {
          const k = smoothstep(0.89, 0.99, p);
          top = lerpHex("#141f40", "#02040a", k);
          mid = lerpHex("#7c5868", "#050a18", k);
          hor = lerpHex("#e8a878", "#0c1e3a", k);
          fogHex = "#02050c";
          fog.density = lerp(0.0025, 0.0004, k);
          sun.intensity = lerp(1.5, 2.0, k);
          sunFlareMat.opacity = 0;
          assets.glassFacadeMat.emissiveIntensity = 0.2;
        }

        skyUniforms.uTop.value.setRGB(top[0], top[1], top[2]);
        skyUniforms.uMid.value.setRGB(mid[0], mid[1], mid[2]);
        skyUniforms.uHorizon.value.setRGB(hor[0], hor[1], hor[2]);
        fog.color.set(fogHex);

        // Courtyard bollards & lantern
        const nightGarden = smoothstep(0.12, 0.28, p) * (1 - smoothstep(0.42, 0.55, p));
        courtyard.lanternLight.intensity = nightGarden * 18;
        courtyard.bollardMats.forEach((m) => {
          m.emissiveIntensity = 0.12 + nightGarden * 2.2;
        });

        // README.md Studio Room cozy lighting
        const inStudio = smoothstep(0.28, 0.40, p) * (1 - smoothstep(0.73, 0.80, p));
        studio.roomLights[0].intensity = inStudio * 18;
        studio.roomLights[1].intensity = inStudio * 7;
        studio.roomLights[2].intensity = inStudio * 14;

        // Live left-to-right project carousel on the 3D monitor!
        const sf =
          Math.max(0, Math.min(1, (p - 0.45) / 0.29)) * Math.max(0, slidesRef.current.length - 1);
        carousel.render(sf, monitorHoveredRef.current);

        // Stars, orbital sunlight & Realistic Satellite Earth horizon
        sMat.opacity = smoothstep(0.22, 0.34, p) * (p > 0.88 ? 1.0 : 0.82);
        const earthVis = smoothstep(0.86, 0.96, p);
        earth.earthMat.opacity = earthVis;
        earth.cloudMat.opacity = earthVis * 0.72;
        earth.atmoUniforms.uOpacity.value = earthVis;
        spaceSun.intensity = earthVis * 2.8;

        // Atmospheric clouds
        const highCloudOp = smoothstep(0.78, 0.87, p) * (1 - smoothstep(0.92, 0.985, p));
        const lowCloudOp = (1 - smoothstep(0.24, 0.36, p)) * 0.72;
        cloudSprites.forEach((c) => {
          (c.mesh.material as import("three").MeshBasicMaterial).opacity = c.high
            ? highCloudOp * 0.82
            : lowCloudOp;
        });

        // SpaceX Falcon 9 ignition, liftoff, and continuous interactive space flight!
        const ignition = smoothstep(0.81, 0.85, p);
        const launchT = smoothstep(0.835, 1.0, p);
        const spaceCruise = smoothstep(0.93, 1.0, p);
        const rocketAltitude = Math.pow(launchT, 1.65) * 66.0;
        const rumble = ignition * (1 - launchT) * 0.08;

        // Interactive cursor banking/gliding (just like Manoj's plane!) during flight
        const cursorDriftX = spaceCruise * pointer.x * 2.4;
        const cursorDriftY = spaceCruise * (-pointer.y * 1.4 + Math.sin(elapsed * 1.8) * 0.55);

        launch.rocketGroup.position.set(
          Math.sin(elapsed * 42) * rumble + cursorDriftX,
          0.65 + rocketAltitude + cursorDriftY,
          Math.cos(elapsed * 37) * rumble,
        );
        launch.rocketGroup.rotation.z = -launchT * 0.16 - spaceCruise * pointer.x * 0.24;
        launch.rocketGroup.rotation.x = spaceCruise * pointer.y * 0.16;

        // Mach-diamond dual-layer plasma flame
        const coreMat = launch.flameCore.material as import("three").MeshBasicMaterial;
        const outerMat = launch.flameOuter.material as import("three").MeshBasicMaterial;
        const flicker = 0.85 + Math.sin(elapsed * 38) * 0.15;
        coreMat.opacity = ignition * flicker;
        outerMat.opacity = ignition * (0.72 + Math.cos(elapsed * 29) * 0.18);
        launch.flameCore.scale.set(1, 0.85 + ignition * 0.55 + Math.sin(elapsed * 44) * 0.15, 1);
        launch.flameOuter.scale.set(
          1 + Math.sin(elapsed * 26) * 0.08,
          0.8 + ignition * 0.7 + Math.cos(elapsed * 33) * 0.2,
          1 + Math.cos(elapsed * 26) * 0.08,
        );
        launch.engineLight.intensity = ignition * 115;

        launch.smokeSprites.forEach((sp, idx) => {
          const sm = sp.mesh.material as import("three").MeshBasicMaterial;
          const smokeVis = ignition * (1 - smoothstep(0.90, 0.96, p));
          sm.opacity = smokeVis * (0.5 - idx * 0.022);
          sp.mesh.position.y = -1.8 - ((idx * 0.9 + elapsed * 7.2) % 13);
          const spread = 1 + (Math.abs(sp.mesh.position.y) / 13) * 2.3;
          sp.mesh.scale.set(spread, spread * 0.75, 1);
        });
      };

      const resize = () => {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      resize();
      window.addEventListener("resize", resize);
      cleanups.push(() => window.removeEventListener("resize", resize));

      let smoothedP = progressRef.current;
      let elapsed = 0;
      let last = performance.now();
      const tmpPos = new THREE.Vector3();
      const tmpLook = new THREE.Vector3();

      const render = (now: number) => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        smoothedP += (progressRef.current - smoothedP) * Math.min(1, dt * (reduced ? 22 : 6.2));
        pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4.5);
        pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4.5);

        const clamped = Math.max(0, Math.min(1, smoothedP));
        posCurve.getPointAt(clamped, tmpPos);
        lookCurve.getPointAt(clamped, tmpLook);

        const parallaxScale = clamped > 0.44 && clamped < 0.74 ? 0.05 : 0.34;
        camera.position.set(
          tmpPos.x + pointer.x * parallaxScale,
          tmpPos.y - pointer.y * (parallaxScale * 0.6),
          tmpPos.z,
        );
        camera.lookAt(tmpLook);

        if (!pausedRef.current) {
          elapsed += dt;
          treeGroups.forEach((tg, i) => {
            tg.rotation.z = Math.sin(elapsed * 0.9 + i * 1.3) * 0.014;
          });
          for (let i = 0; i < leafDriftCount; i++) {
            ldPos[i * 3 + 1] -= dt * 0.55;
            ldPos[i * 3] += Math.sin(elapsed * 1.1 + i) * dt * 0.28;
            if (ldPos[i * 3 + 1] < 0) ldPos[i * 3 + 1] = 14;
          }
          ldGeo.attributes.position.needsUpdate = true;
          cloudSprites.forEach((cl) => {
            cl.mesh.position.x = cl.baseX + Math.sin(elapsed * 0.07 * cl.speed) * 5;
          });
          // Slow orbital rotation of realistic Earth + cloud deck
          earth.earthGroup.rotation.y = elapsed * 0.012;
          earth.cloudMesh.rotation.y = elapsed * 0.018;
        }

        applyWorldState(clamped, elapsed);
        renderer.render(scene, camera);
      };

      applyWorldState(progressRef.current, 0);
      posCurve.getPointAt(progressRef.current, tmpPos);
      lookCurve.getPointAt(progressRef.current, tmpLook);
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

  const opHero = chapterOpacity(progress, -0.1, 0, 0.07, 0.13);
  const opDusk = chapterOpacity(progress, 0.13, 0.16, 0.22, 0.26);
  const opStudio = chapterOpacity(progress, 0.34, 0.37, 0.41, 0.44);
  const opLaunchpad = chapterOpacity(progress, 0.77, 0.80, 0.84, 0.88);
  const opFinale = chapterOpacity(progress, 0.90, 0.94, 1.01, 1.1);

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
              and off the rooftop launchpad into orbit.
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

        {/* ACT 06-07: Rooftop Launchpad */}
        <div
          className="journey-chapter journey-top-caption"
          style={{ opacity: opLaunchpad, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">Rooftop Launchpad · T-0</span>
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
          <p className="journey-takeoff-sub">Open to new opportunities · Move cursor to steer the rocket</p>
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
