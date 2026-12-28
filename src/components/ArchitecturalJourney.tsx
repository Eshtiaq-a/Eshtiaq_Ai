import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, ExternalLink, Github, Pause, Play } from "lucide-react";
import type { PortfolioProject } from "../lib/portfolio";
import {
  createTexturePool,
  makeBarkPBR,
  makeCloudPuffTexture,
  makeConcretePBR,
  makeGlassFacadeTextures,
  makeGrassPBR,
  makeGravelPBR,
  makeLeafSprigTexture,
  makeMonitorScreenTexture,
  makeSunFlareTexture,
  makeWoodPBR,
  type MonitorScreenKind,
} from "../lib/scene/textures";
import {
  buildBotanicalTree,
  buildCourtyardGarden,
  buildLaunchRocket,
  buildModernTower,
  buildStudioRoomWithMonitor,
  type SceneAssets,
} from "../lib/scene/builders";

type ChapterProject = {
  id: string;
  indexLabel: string;
  category: string;
  title: string;
  tagline: string;
  year: string;
  metrics: Array<{ value: string; label: string }>;
  summary: string;
  stack: string;
  liveUrl?: string;
  sourceUrl: string;
  screenKind: MonitorScreenKind;
};

const FEATURED_PROJECTS: ChapterProject[] = [
  {
    id: "wreckship",
    indexLabel: "01 / 04",
    category: "3D Web · Geospatial",
    title: "Wreckship",
    tagline: "3D Maritime Disaster Globe",
    year: "2026",
    metrics: [
      { value: "22,950+", label: "wreck records" },
      { value: "WebGL", label: "Three.js globe" },
      { value: "Live", label: "wreckship.me" },
    ],
    summary:
      "Interactive 3D globe mapping tens of thousands of documented shipwrecks with spatial filtering, historical metadata, and smooth WebGL camera navigation.",
    stack: "Three.js · Python · Geospatial Data",
    liveUrl: "https://wreckship.me",
    sourceUrl: "https://github.com/Eshtiaq-a",
    screenKind: "wreck",
  },
  {
    id: "clear-cart",
    indexLabel: "02 / 04",
    category: "AI · Full-Stack",
    title: "Clear-Cart",
    tagline: "AI Surplus Food & Market Platform",
    year: "2026",
    metrics: [
      { value: "3-tier", label: "AI fallback chain" },
      { value: "RLS", label: "Supabase security" },
      { value: "Live", label: "clearcart.live" },
    ],
    summary:
      "Built for Bangladesh's surplus market with multi-provider inference routing through NVIDIA NIM, Gemini, and a safe local fallback pipeline.",
    stack: "Next.js 16 · NVIDIA NIM · Gemini · Supabase",
    liveUrl: "https://clearcart.live",
    sourceUrl: "https://github.com/Eshtiaq-a",
    screenKind: "clear",
  },
  {
    id: "grok-bot",
    indexLabel: "03 / 04",
    category: "Agent Systems · Security",
    title: "grok-bot",
    tagline: "Verifiable Agent Marketplace",
    year: "2026",
    metrics: [
      { value: "Ed25519", label: "JWS manifests" },
      { value: "HTTP 402", label: "Stripe MPP" },
      { value: "E2E", label: "Python verified" },
    ],
    summary:
      "Sandboxed agent workflow inside CreateOS with locked egress, cryptographic Ed25519 OfferManifest verification, and machine-to-machine payment rails.",
    stack: "Python · Ed25519 JWS · CreateOS · Stripe MPP",
    sourceUrl: "https://github.com/Eshtiaq-a",
    screenKind: "grok",
  },
  {
    id: "stash-saver",
    indexLabel: "04 / 04",
    category: "Web App · Product",
    title: "Stash Saver",
    tagline: "Multi-Currency Savings Planner",
    year: "2026",
    metrics: [
      { value: "4", label: "currencies" },
      { value: "Goals", label: "monthly tracking" },
      { value: "Live", label: "Vercel deploy" },
    ],
    summary:
      "Lightweight savings tracker supporting BDT, USD, INR, and SAR with visual progress curves designed for everyday student budgeting.",
    stack: "React · TypeScript · Vercel",
    liveUrl: "https://stash-saver.vercel.app",
    sourceUrl: "https://github.com/Eshtiaq-a",
    screenKind: "stash",
  },
];

const CHAPTER_MARKERS = [
  { id: "01", label: "Arrival", t: 0.0 },
  { id: "02", label: "Twilight", t: 0.16 },
  { id: "03", label: "Floor 08", t: 0.30 },
  { id: "04", label: "Studio", t: 0.40 },
  { id: "05", label: "Projects", t: 0.52 },
  { id: "06", label: "Launchpad", t: 0.78 },
  { id: "07", label: "Liftoff", t: 0.87 },
  { id: "08", label: "Space", t: 0.96 },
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
 *   01 Golden daylight garden courtyard (instanced botanical leaves, real soft shadows, stepping stones)
 *   02 Dusk twilight walk (bollard lights & stone lantern warm up)
 *   03 Night climb up modern glass tower → straight into Floor 08 Studio Room
 *   04 Inside Eshtiaq's walnut & concrete studio (desk lamp, keyboard, ultrawide monitor)
 *   05 Monitor exhibition (live 3D monitor switches between 4 flagship projects + cream museum placards)
 *   06 Rooftop launchpad reveal (multi-stage orbital rocket under full moon & stars)
 *   07 Ignition & liftoff through golden sunrise clouds
 *   08 Breaking into deep star-filled space above curved Earth horizon!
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
  const pausedRef = useRef(false);

  const featuredProjects = useMemo<ChapterProject[]>(() => {
    return FEATURED_PROJECTS.map((item) => {
      const match = liveProjects.find(
        (p) =>
          p.name.toLowerCase().includes(item.id.split("-")[0]) ||
          p.title.toLowerCase().includes(item.title.toLowerCase()),
      );
      if (!match) return item;
      return {
        ...item,
        liveUrl: match.liveUrl || item.liveUrl,
        sourceUrl: match.sourceUrl || item.sourceUrl,
      };
    });
  }, [liveProjects]);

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

  // Three.js high-detail scene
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
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const scene = new THREE.Scene();
      const fog = new THREE.FogExp2(0xe6ccb8, 0.0085);
      scene.fog = fog;

      // PMREM environment for crisp realistic specular reflections on glass & metal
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

      const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 420);
      const pool = createTexturePool();

      // ── Procedural PBR materials ──────────────────────────────────────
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

      const monitorTextures: Record<MonitorScreenKind, import("three").Texture> = {
        welcome: makeMonitorScreenTexture(THREE, pool, "welcome"),
        wreck: makeMonitorScreenTexture(THREE, pool, "wreck"),
        clear: makeMonitorScreenTexture(THREE, pool, "clear"),
        grok: makeMonitorScreenTexture(THREE, pool, "grok"),
        stash: makeMonitorScreenTexture(THREE, pool, "stash"),
      };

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

      // ── Dynamic Sky Dome Shader (Golden Daylight → Dusk → Night → Dawn → Deep Space)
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
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(280, 32, 24), skyMat));

      // ── Directional Sun (casting crisp soft architectural & tree shadows!)
      const hemi = new THREE.HemisphereLight(0xfff1dc, 0x3b4432, 0.92);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xffdfb8, 2.2);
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

      // Golden-hour sunburst peeking past the modern tower roofline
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

      // ── Assemble the World ────────────────────────────────────────────
      const courtyard = buildCourtyardGarden(THREE, assets);
      scene.add(courtyard.group);

      // 8 detailed botanical trees (instanced leaf sprigs!) framing the courtyard
      const treeGroups: import("three").Group[] = [];
      const treeSpecs: Array<{ x: number; z: number; scale: number; kind: "olive" | "sakura"; seed: number }> = [
        { x: -10.5, z: 22.0, scale: 1.28, kind: "olive", seed: 11 },
        { x: 11.2, z: 23.5, scale: 1.32, kind: "olive", seed: 22 },
        { x: -12.8, z: 12.5, scale: 1.15, kind: "sakura", seed: 33 },
        { x: 13.2, z: 11.8, scale: 1.18, kind: "sakura", seed: 44 },
        { x: -16.2, z: 17.5, scale: 1.05, kind: "olive", seed: 55 },
        { x: 16.5, z: 16.5, scale: 1.0, kind: "olive", seed: 66 },
        { x: -9.8, z: 4.5, scale: 0.92, kind: "sakura", seed: 77 },
        { x: 10.6, z: 3.8, scale: 0.96, kind: "olive", seed: 88 },
      ];
      treeSpecs.forEach((spec) => {
        const tree = buildBotanicalTree(THREE, assets, spec);
        scene.add(tree);
        treeGroups.push(tree);
      });

      const tower = buildModernTower(THREE, assets);
      scene.add(tower);

      const studio = buildStudioRoomWithMonitor(THREE, assets, monitorTextures.welcome);
      scene.add(studio.group);

      const launch = buildLaunchRocket(THREE, assets, cloudTex);
      scene.add(launch.padGroup);

      // ── Stars, Full Moon & Space Earth Horizon Limb ───────────────────
      const starCount = 720;
      const sPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.55;
        const r = 140 + Math.random() * 85;
        sPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
        sPos[i * 3 + 1] = Math.cos(phi) * r + 24;
        sPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 10;
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
      const sMat = new THREE.PointsMaterial({
        color: 0xfff0c8,
        size: 1.4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      scene.add(new THREE.Points(sGeo, sMat));

      const moonMat = new THREE.MeshBasicMaterial({
        color: 0xfff8df,
        transparent: true,
        opacity: 0,
      });
      const moon = new THREE.Mesh(new THREE.CircleGeometry(7.2, 32), moonMat);
      moon.position.set(-22, 68, -75);
      scene.add(moon);

      // Curved glowing blue-gold Earth atmosphere limb visible once rocket reaches space
      const earthLimbMat = new THREE.MeshBasicMaterial({
        color: 0x1a4f7c,
        transparent: true,
        opacity: 0,
      });
      const earthLimb = new THREE.Mesh(new THREE.SphereGeometry(95, 48, 32), earthLimbMat);
      earthLimb.position.set(0, -18, -125);
      scene.add(earthLimb);

      // ── Layered Volumetric Clouds (courtyard sky + high sunrise deck) ──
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
          high ? 40 + Math.random() * 20 : 20 + Math.random() * 10,
          high ? -26 - Math.random() * 54 : -48 - Math.random() * 30,
        );
        scene.add(mesh);
        cloudSprites.push({ mesh, baseX: bx, speed: 0.35 + Math.random() * 0.5, high });
      }

      // Drifting golden autumn/sakura leaves in courtyard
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

      // ── Smooth C2 CatmullRom Spline Camera & LookAt Curves ────────────
      // Zero jerky corner transitions — continuous silky camera trajectory!
      const posCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0.0, 2.5, 31.5),   // 0.00 Golden courtyard arrival (Seijaku framing!)
          new THREE.Vector3(1.8, 2.7, 21.0),   // 0.14 Stepping stones twilight walk
          new THREE.Vector3(-2.2, 5.2, 12.2),  // 0.27 Ascending toward Floor 08
          new THREE.Vector3(0.0, 10.6, 2.6),   // 0.37 Passing through panoramic glass into Studio Room
          new THREE.Vector3(0.25, 10.6, -5.6), // 0.45 Inside studio, framing desk & monitor
          new THREE.Vector3(-0.35, 10.52, -7.25), // 0.55 Close-up on 3D curved ultrawide monitor (Projects 1-2)
          new THREE.Vector3(-0.32, 10.52, -7.25), // 0.68 Holding steady on monitor (Projects 3-4)
          new THREE.Vector3(3.4, 12.2, 3.8),   // 0.77 Backing out through studio window
          new THREE.Vector3(9.5, 29.0, 10.5),  // 0.84 Rooftop launchpad reveal (rocket ready!)
          new THREE.Vector3(10.5, 48.0, 14.0), // 0.92 Tracking rocket liftoff through golden clouds
          new THREE.Vector3(9.0, 82.0, 16.5),  // 1.00 Tracking rocket into star-filled space!
        ],
        false,
        "centripetal",
        0.5,
      );

      const lookCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(0.0, 6.2, -6.2),   // 0.00 Looking across stepping stones at modern tower
          new THREE.Vector3(0.0, 7.6, -6.2),   // 0.14 Tower facade + glowing sunset
          new THREE.Vector3(0.0, 10.4, -6.2),  // 0.27 Studio Floor 08 window bay
          new THREE.Vector3(0.0, 10.45, -9.5), // 0.37 Looking straight inside the studio room
          new THREE.Vector3(0.0, 10.46, -9.8), // 0.45 Desk & monitor
          new THREE.Vector3(0.35, 10.46, -9.8), // 0.55 Centered cleanly left of right-side cream placard
          new THREE.Vector3(0.35, 10.46, -9.8), // 0.68 Monitor showcase
          new THREE.Vector3(0.0, 16.5, -6.2),  // 0.77 Tilting up toward tower roof
          new THREE.Vector3(0.0, 29.5, -6.2),  // 0.84 Rocket on rooftop launchpad
          new THREE.Vector3(0.0, 50.0, -6.2),  // 0.92 Rocket rising through dawn clouds
          new THREE.Vector3(0.0, 85.0, -6.2),  // 1.00 Rocket soaring into deep space
        ],
        false,
        "centripetal",
        0.5,
      );

      let currentScreen: MonitorScreenKind = "welcome";
      const setMonitorScreen = (kind: MonitorScreenKind) => {
        if (currentScreen === kind) return;
        currentScreen = kind;
        studio.screenMat.map = monitorTextures[kind];
        studio.screenMat.needsUpdate = true;
      };

      const applyWorldState = (p: number, elapsed: number) => {
        // 1. Time-of-day sky & lighting arc:
        //    Golden Daylight (0..0.18) -> Deep Dusk (0.18..0.32) -> Starlit Night (0.32..0.78)
        //    -> Golden Dawn Launch (0.78..0.90) -> Deep Stratosphere Space (0.90..1.00)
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
          sun.intensity = lerp(2.2, 1.35, k);
          sun.color.setHex(k < 0.5 ? 0xffdfb8 : 0xff9e5e);
          sunFlareMat.opacity = lerp(0.88, 0.65, k);
          assets.glassFacadeMat.emissiveIntensity = lerp(0.12, 0.55, k);
        } else if (p < 0.76) {
          const k = smoothstep(0.18, 0.32, p);
          top = lerpHex("#242c4c", "#080d1a", k);
          mid = lerpHex("#995758", "#121c30", k);
          hor = lerpHex("#e58145", "#1e2a3f", k);
          fogHex = "#0e1522";
          fog.density = lerp(0.011, 0.006, k);
          sun.intensity = lerp(1.35, 0.3, k);
          sunFlareMat.opacity = lerp(0.65, 0, k);
          assets.glassFacadeMat.emissiveIntensity = lerp(0.55, 1.05, k);
        } else if (p < 0.90) {
          const k = smoothstep(0.76, 0.90, p);
          top = lerpHex("#080d1a", "#18244a", k);
          mid = lerpHex("#121c30", "#9c6d75", k);
          hor = lerpHex("#1e2a3f", "#f0ba86", k);
          fogHex = "#5e4c58";
          fog.density = lerp(0.006, 0.004, k);
          sun.intensity = lerp(0.3, 1.4, k);
          sunFlareMat.opacity = 0;
          assets.glassFacadeMat.emissiveIntensity = lerp(1.05, 0.4, k);
        } else {
          const k = smoothstep(0.90, 1.0, p);
          top = lerpHex("#18244a", "#03050c", k);
          mid = lerpHex("#9c6d75", "#091329", k);
          hor = lerpHex("#f0ba86", "#2c5b8c", k);
          fogHex = "#050914";
          fog.density = lerp(0.004, 0.0012, k);
          sun.intensity = lerp(1.4, 1.8, k);
          sunFlareMat.opacity = 0;
          assets.glassFacadeMat.emissiveIntensity = 0.25;
        }

        skyUniforms.uTop.value.setRGB(top[0], top[1], top[2]);
        skyUniforms.uMid.value.setRGB(mid[0], mid[1], mid[2]);
        skyUniforms.uHorizon.value.setRGB(hor[0], hor[1], hor[2]);
        fog.color.set(fogHex);

        // 2. Courtyard night path bollards & stone lantern
        const nightGarden = smoothstep(0.12, 0.28, p) * (1 - smoothstep(0.42, 0.55, p));
        courtyard.lanternLight.intensity = nightGarden * 18;
        courtyard.bollardMats.forEach((m) => {
          m.emissiveIntensity = 0.12 + nightGarden * 2.2;
        });

        // 3. Studio room warm lighting when inside Floor 08
        const inStudio = smoothstep(0.28, 0.40, p) * (1 - smoothstep(0.73, 0.80, p));
        studio.roomLights[0].intensity = inStudio * 16; // Warm desk lamp
        studio.roomLights[1].intensity = inStudio * 6;  // Monitor glow
        studio.roomLights[2].intensity = inStudio * 14; // Ceiling cove

        // 4. Live studio monitor screen switcher
        if (p < 0.455) setMonitorScreen("welcome");
        else if (p < 0.53) setMonitorScreen("wreck");
        else if (p < 0.605) setMonitorScreen("clear");
        else if (p < 0.675) setMonitorScreen("grok");
        else setMonitorScreen("stash");

        // 5. Stars, Moon & Space Earth Limb
        const starVis = smoothstep(0.22, 0.34, p);
        sMat.opacity = starVis * (p > 0.9 ? 1.0 : 0.85);
        moonMat.opacity = smoothstep(0.68, 0.80, p) * (1 - smoothstep(0.92, 0.99, p));
        earthLimbMat.opacity = smoothstep(0.89, 0.98, p) * 0.85;

        // 6. Clouds fade cleanly between daylight, dawn launch, and deep space
        const highCloudOp = smoothstep(0.78, 0.88, p) * (1 - smoothstep(0.94, 0.995, p));
        const lowCloudOp = (1 - smoothstep(0.24, 0.36, p)) * 0.72;
        cloudSprites.forEach((c) => {
          (c.mesh.material as import("three").MeshBasicMaterial).opacity = c.high
            ? highCloudOp * 0.82
            : lowCloudOp;
        });

        // 7. Rocket ignition & liftoff ascent straight up into space!
        const ignition = smoothstep(0.81, 0.85, p);
        const launchT = smoothstep(0.835, 1.0, p);
        const rocketAltitude = Math.pow(launchT, 1.75) * 62.0;
        const rumble = ignition * (1 - launchT) * 0.08;
        launch.rocketGroup.position.set(
          Math.sin(elapsed * 42) * rumble,
          0.55 + rocketAltitude,
          Math.cos(elapsed * 37) * rumble,
        );
        // Subtle gravity-turn pitch as it climbs into space
        launch.rocketGroup.rotation.z = -launchT * 0.14;

        const flameMat = launch.flameMesh.material as import("three").MeshBasicMaterial;
        flameMat.opacity = ignition * (0.85 + Math.sin(elapsed * 32) * 0.15);
        launch.flameMesh.scale.set(
          1 + Math.sin(elapsed * 28) * 0.08,
          0.7 + ignition * 0.75 + Math.sin(elapsed * 36) * 0.18,
          1 + Math.cos(elapsed * 28) * 0.08,
        );
        launch.engineLight.intensity = ignition * 95;

        launch.smokeSprites.forEach((sp, idx) => {
          const sm = sp.mesh.material as import("three").MeshBasicMaterial;
          const smokeVis = ignition * (1 - smoothstep(0.91, 0.98, p));
          sm.opacity = smokeVis * (0.48 - idx * 0.022);
          sp.mesh.position.y = -1.6 - ((idx * 0.85 + elapsed * 6.5) % 12);
          const spread = 1 + (Math.abs(sp.mesh.position.y) / 12) * 2.2;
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

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || pausedRef.current) return;
        pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      cleanups.push(() => window.removeEventListener("pointermove", onPointerMove));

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

        smoothedP += (progressRef.current - smoothedP) * Math.min(1, dt * (reduced ? 22 : 6.0));
        pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4.2);
        pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4.2);

        const clamped = Math.max(0, Math.min(1, smoothedP));
        posCurve.getPointAt(clamped, tmpPos);
        lookCurve.getPointAt(clamped, tmpLook);

        // Gentle parallax (dampened when close to the studio monitor so text stays rock-steady)
        const parallaxScale = clamped > 0.44 && clamped < 0.74 ? 0.08 : 0.35;
        camera.position.set(
          tmpPos.x + pointer.x * parallaxScale,
          tmpPos.y - pointer.y * (parallaxScale * 0.6),
          tmpPos.z,
        );
        camera.lookAt(tmpLook);

        if (!pausedRef.current) {
          elapsed += dt;
          // Gentle botanical tree breeze sway
          treeGroups.forEach((tg, i) => {
            tg.rotation.z = Math.sin(elapsed * 0.9 + i * 1.3) * 0.014;
          });
          // Drifting leaves in courtyard
          for (let i = 0; i < leafDriftCount; i++) {
            ldPos[i * 3 + 1] -= dt * 0.55;
            ldPos[i * 3] += Math.sin(elapsed * 1.1 + i) * dt * 0.28;
            if (ldPos[i * 3 + 1] < 0) ldPos[i * 3 + 1] = 14;
          }
          ldGeo.attributes.position.needsUpdate = true;
          cloudSprites.forEach((cl) => {
            cl.mesh.position.x = cl.baseX + Math.sin(elapsed * 0.07 * cl.speed) * 5;
          });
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
  }, [featuredProjects]);

  // Smooth chapter overlay opacities
  const opHero = chapterOpacity(progress, -0.1, 0, 0.07, 0.13);
  const opDusk = chapterOpacity(progress, 0.13, 0.16, 0.22, 0.26);
  const opStudio = chapterOpacity(progress, 0.34, 0.37, 0.41, 0.44);
  const opLaunchpad = chapterOpacity(progress, 0.77, 0.80, 0.84, 0.88);
  const opFinale = chapterOpacity(progress, 0.90, 0.94, 1.01, 1.1);

  const projectWindows: Array<[number, number]> = [
    [0.455, 0.53],
    [0.532, 0.605],
    [0.607, 0.675],
    [0.677, 0.745],
  ];
  const activeProjIdx = projectWindows.findIndex(([a, b]) => progress >= a && progress <= b);
  const activeProj = activeProjIdx >= 0 ? featuredProjects[activeProjIdx] : null;
  const activeProjOp =
    activeProjIdx >= 0
      ? chapterOpacity(
          progress,
          projectWindows[activeProjIdx][0],
          projectWindows[activeProjIdx][0] + 0.012,
          projectWindows[activeProjIdx][1] - 0.012,
          projectWindows[activeProjIdx][1],
        )
      : 0;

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
            className={`journey-canvas ${ready ? "is-ready" : ""}`}
            role="img"
            aria-label="Continuous 3D architectural world: golden-hour courtyard garden with botanical trees and stepping stones, twilight ascent into Floor 08 AI engineering studio with live ultrawide monitor showcasing projects, and a multi-stage rocket launching off the rooftop into deep space."
          />
        ) : (
          <div className="journey-fallback" role="img" aria-label="Static fallback for 3D architectural scene">
            <h1>Eshtiaq Ahmad</h1>
            <p>AI Engineer in Progress · Scroll below to explore live GitHub projects.</p>
          </div>
        )}

        {/* Subtle analog film grain overlay */}
        <div className="journey-grain" aria-hidden="true" />

        {/* Seijaku-inspired minimal right-side chapter index rail (01..08) */}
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

        {/* ACT 01: Golden-hour courtyard arrival (Seijaku framing) */}
        <div
          className="journey-chapter journey-hero-seijaku"
          style={{ opacity: opHero, pointerEvents: opHero > 0.2 ? "auto" : "none" }}
        >
          <div className="seijaku-hero-left">
            <p className="journey-kicker mono">AI ENGINEERING STUDIO — DHAKA</p>
            <h1 className="journey-name-seijaku">Eshtiaq</h1>
            <p className="seijaku-lead">
              One continuous walk. Through the sunlit garden, up into Floor 08&apos;s studio monitor,
              and straight off the rooftop launchpad into space.
            </p>
          </div>
          <p className="journey-sub-center mono">
            SCROLL TO ENTER <ArrowDown size={13} aria-hidden="true" />
          </p>
        </div>

        {/* ACT 02: Twilight courtyard walk */}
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

        {/* ACT 04: Inside Floor 08 Studio Room */}
        <div
          className="journey-chapter journey-top-caption"
          style={{ opacity: opStudio, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">Floor 08 · AI Engineering Studio</span>
          <h2 className="journey-statement">
            Step up to the <em>monitor.</em>
          </h2>
        </div>

        {/* ACT 05: Museum exhibition placard paired beside the live 3D Studio Monitor */}
        {activeProj ? (
          <div
            className="journey-placard-wrap is-right"
            style={{ opacity: activeProjOp, pointerEvents: activeProjOp > 0.35 ? "auto" : "none" }}
          >
            <article className="museum-placard">
              <span className="placard-pill">{activeProj.category}</span>
              <h3>{activeProj.title}</h3>
              <p className="placard-tagline">{activeProj.tagline}</p>
              <div className="placard-meta mono">{activeProj.year} · Live on Studio Monitor</div>

              <div className="placard-metrics">
                {activeProj.metrics.map((m) => (
                  <div key={m.label}>
                    <strong>{m.value}</strong>
                    <span>{m.label}</span>
                  </div>
                ))}
              </div>

              <p className="placard-summary">{activeProj.summary}</p>
              <p className="placard-stack mono">{activeProj.stack}</p>

              <div className="placard-actions">
                {activeProj.liveUrl ? (
                  <a href={activeProj.liveUrl} target="_blank" rel="noopener noreferrer">
                    Open live app <ExternalLink size={13} aria-hidden="true" />
                  </a>
                ) : null}
                <a href={activeProj.sourceUrl} target="_blank" rel="noopener noreferrer">
                  View source <Github size={13} aria-hidden="true" />
                </a>
              </div>
            </article>
          </div>
        ) : null}

        {activeProj ? (
          <div className="journey-counter mono" style={{ opacity: activeProjOp }}>
            <strong>{activeProj.indexLabel}</strong>
            <span>Studio monitor · scroll for next project</span>
          </div>
        ) : null}

        {/* ACT 06-07: Rooftop Launchpad & Ignition */}
        <div
          className="journey-chapter journey-top-caption"
          style={{ opacity: opLaunchpad, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">Rooftop Launch Deck · T-0</span>
          <h2 className="journey-statement">
            Cleared for <em>liftoff.</em>
          </h2>
        </div>

        {/* ACT 08: Deep Space Finale */}
        <div
          className="journey-chapter journey-finale journey-finale-space"
          style={{ opacity: opFinale, pointerEvents: opFinale > 0.2 ? "auto" : "none" }}
        >
          <span className="journey-finale-eyebrow-space mono">
            OPEN TO AI ENGINEERING &amp; COLLABORATIONS
          </span>
          <h2 className="journey-finale-title-space">
            Let&apos;s launch what&apos;s <em>next</em>
          </h2>
          <div className="journey-finale-actions">
            <a
              className="btn btn-primary"
              href="https://www.linkedin.com/in/eshtiaq-ahmad33/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Connect on LinkedIn <ArrowUpRight size={15} aria-hidden="true" />
            </a>
            <button type="button" className="btn btn-surface" onClick={onScrollToArchive}>
              Explore full archive <ArrowDown size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Minimal bottom-right pause disc */}
        <button
          type="button"
          className="scene-pause-btn"
          aria-pressed={paused}
          aria-label={paused ? "Play 3D journey motion" : "Pause 3D journey motion"}
          onClick={() => setPaused((prev) => !prev)}
        >
          {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
        </button>

        {/* Subtle progress rail */}
        <div className="journey-progress-rail" aria-hidden="true">
          <div className="journey-progress-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
    </div>
  );
}
