import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, ExternalLink, Github, Pause, Play } from "lucide-react";
import type { PortfolioProject } from "../lib/portfolio";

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
  side: "left" | "right";
  accent: string;
  posterKind: "wreck" | "clear" | "grok" | "stash";
};

const DEFAULT_FEATURED: ChapterProject[] = [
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
    side: "left",
    accent: "#00bae2",
    posterKind: "wreck",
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
    side: "right",
    accent: "#0ae448",
    posterKind: "clear",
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
    side: "left",
    accent: "#ff8709",
    posterKind: "grok",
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
    side: "right",
    accent: "#c9a87a",
    posterKind: "stash",
  },
];

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpVec3(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function lerpHex(a: string, b: string, t: number): [number, number, number] {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255;
  const ag = (pa >> 8) & 255;
  const ab = pa & 255;
  const br = (pb >> 16) & 255;
  const bg = (pb >> 8) & 255;
  const bb = pb & 255;
  return [
    Math.round(lerp(ar, br, t)) / 255,
    Math.round(lerp(ag, bg, t)) / 255,
    Math.round(lerp(ab, bb, t)) / 255,
  ];
}

function chapterOpacity(p: number, fadeIn: number, holdStart: number, holdEnd: number, fadeOut: number) {
  if (p < fadeIn || p > fadeOut) return 0;
  if (p < holdStart) return smoothstep(fadeIn, holdStart, p);
  if (p > holdEnd) return 1 - smoothstep(holdEnd, fadeOut, p);
  return 1;
}

/** Paint a bespoke museum-quality poster texture for each 3D gallery frame. */
function makePosterTexture(
  THREE: typeof import("three"),
  project: ChapterProject,
): import("three").CanvasTexture {
  const w = 1024;
  const h = 640;
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext("2d")!;

  if (project.posterKind === "wreck") {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#061522");
    grad.addColorStop(1, "#0d2b3e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Lat/lon globe grid
    ctx.strokeStyle = "rgba(0, 186, 226, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.52, h * 0.5, 220, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.5, 220, Math.max(18, Math.abs(i) * 58), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.5, Math.max(24, Math.abs(i) * 68), 220, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Glowing wreck pins
    const pins = [
      [0.44, 0.42], [0.58, 0.36], [0.63, 0.55], [0.47, 0.62],
      [0.39, 0.51], [0.53, 0.48], [0.60, 0.44], [0.49, 0.34],
    ];
    pins.forEach(([px, py], idx) => {
      const x = px * w;
      const y = py * h;
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 22);
      glow.addColorStop(0, idx % 2 === 0 ? "rgba(255, 200, 110, 0.95)" : "rgba(0, 210, 255, 0.95)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fffce1";
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#fffce1";
    ctx.font = "600 66px Georgia, serif";
    ctx.fillText("Wreckship", 64, 118);
    ctx.fillStyle = "#7ee3f7";
    ctx.font = "500 22px monospace";
    ctx.fillText("22,950+ RECORDS · 41°43′N 12°29′E", 66, h - 54);
  } else if (project.posterKind === "clear") {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#0b2418");
    grad.addColorStop(1, "#123b26");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Bold architectural mark
    ctx.fillStyle = "#fffce1";
    ctx.font = "700 240px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("CC", 66, 360);

    // Pipeline pill bars
    const pills = ["NVIDIA NIM", "→", "Gemini", "→", "Local"];
    let x = 68;
    ctx.font = "600 26px monospace";
    pills.forEach((label) => {
      if (label === "→") {
        ctx.fillStyle = "#abff84";
        ctx.fillText(label, x, 470);
        x += 46;
      } else {
        const bw = ctx.measureText(label).width + 48;
        ctx.fillStyle = "rgba(171, 255, 132, 0.14)";
        ctx.strokeStyle = "#0ae448";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(x, 434, bw, 56, 28);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fffce1";
        ctx.fillText(label, x + 24, 470);
        x += bw + 18;
      }
    });

    ctx.fillStyle = "#abff84";
    ctx.font = "500 22px monospace";
    ctx.fillText("clearcart.live · Next.js 16 + Supabase RLS", 68, h - 54);
  } else if (project.posterKind === "grok") {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#171411");
    grad.addColorStop(1, "#2a1f16");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Architectural verification grid
    ctx.strokeStyle = "rgba(255, 135, 9, 0.16)";
    ctx.lineWidth = 1.5;
    for (let gx = 64; gx < w; gx += 64) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 64; gy < h; gy += 64) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = "#ff8709";
    ctx.lineWidth = 4;
    ctx.strokeRect(72, 92, w - 144, h - 184);

    ctx.fillStyle = "#fffce1";
    ctx.font = "700 84px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("grok-bot", 118, 250);
    ctx.fillStyle = "#ffb366";
    ctx.font = "500 28px monospace";
    ctx.fillText("Ed25519 JWS OfferManifest", 120, 324);
    ctx.fillText("HTTP 402 · Stripe MPP", 120, 372);
    ctx.fillStyle = "#bbbaa6";
    ctx.font = "500 22px monospace";
    ctx.fillText("CreateOS sandbox · locked egress · Python E2E", 120, 466);
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#f3eee1");
    grad.addColorStop(1, "#dfd6c1");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#181816";
    ctx.font = "700 132px Georgia, serif";
    ctx.fillText("72%", 68, 210);
    ctx.font = "500 28px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillStyle = "#4d4b44";
    ctx.fillText("Stash Saver · Monthly goal tracker", 72, 266);

    const bars = [0.28, 0.46, 0.36, 0.68, 0.52, 0.84, 0.72];
    bars.forEach((b, i) => {
      const bx = 72 + i * 124;
      const bh = b * 210;
      ctx.fillStyle = i === bars.length - 1 ? "#0b7a36" : "#262522";
      ctx.beginPath();
      ctx.roundRect(bx, 535 - bh, 86, bh, 10);
      ctx.fill();
    });
    ctx.fillStyle = "#4d4b44";
    ctx.font = "600 22px monospace";
    ctx.fillText("BDT · USD · INR · SAR", 72, h - 38);
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Soft radial cloud sprite texture. */
function makeCloudTexture(THREE: typeof import("three")) {
  const cvs = document.createElement("canvas");
  cvs.width = 512;
  cvs.height = 256;
  const ctx = cvs.getContext("2d")!;
  const puffs = [
    [160, 145, 110],
    [256, 120, 130],
    [350, 148, 105],
    [210, 165, 95],
    [305, 162, 92],
  ];
  puffs.forEach(([x, y, r]) => {
    const g = ctx.createRadialGradient(x, y, r * 0.12, x, y, r);
    g.addColorStop(0, "rgba(255, 244, 232, 0.62)");
    g.addColorStop(0.55, "rgba(244, 214, 198, 0.28)");
    g.addColorStop(1, "rgba(244, 214, 198, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp concrete plaza & skyscraper window texture. */
function makeGlassFacadeTexture(THREE: typeof import("three"), cols: number, rows: number) {
  const cw = 18;
  const ch = 22;
  const cvs = document.createElement("canvas");
  cvs.width = cols * cw;
  cvs.height = rows * ch;
  const ctx = cvs.getContext("2d")!;
  ctx.fillStyle = "#1c2630";
  ctx.fillRect(0, 0, cvs.width, cvs.height);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const r = Math.random();
      if (r < 0.22) ctx.fillStyle = "#ffe6b8";
      else if (r < 0.34) ctx.fillStyle = "#cde6ee";
      else if (r < 0.42) ctx.fillStyle = "#95f7b4";
      else ctx.fillStyle = "#1f2e3b";
      ctx.fillRect(x * cw + 2, y * ch + 2.5, cw - 4, ch - 5);
    }
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export type ArchitecturalJourneyProps = {
  liveProjects: PortfolioProject[];
  onScrollToArchive: () => void;
};

/**
 * Full-viewport continuous 3D architectural film modeled directly on
 * manoj-kumar.dev's narrative pacing — replacing the weathered stone ruin with
 * a modern glass & architectural concrete tower:
 *   Daylight plaza → Dusk orbit → Night lobby → Modern gallery atrium
 *   → Framed live projects + cream museum placards → Open skylight & moon
 *   → Peach-gold sunrise cloudscape horizon.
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
    return DEFAULT_FEATURED.map((item) => {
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

  // Native scroll → normalized 0..1 progress (zero scroll-jacking!)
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

  // Three.js continuous world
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
      try {
        THREE = await import("three");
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
      renderer.toneMappingExposure = 1.08;

      const scene = new THREE.Scene();
      const fog = new THREE.FogExp2(0xd8dde0, 0.014);
      scene.fog = fog;

      const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 260);
      const textures: Array<import("three").Texture> = [];

      // ── Sky dome shader (smooth daylight → dusk → night → sunrise) ──
      const skyUniforms = {
        uTop: { value: new THREE.Color(0x88a1b6) },
        uMid: { value: new THREE.Color(0xcfdbe2) },
        uHorizon: { value: new THREE.Color(0xeee8db) },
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
            float t1 = smoothstep(-0.08, 0.25, h);
            float t2 = smoothstep(0.22, 0.82, h);
            vec3 col = mix(uHorizon, uMid, t1);
            col = mix(col, uTop, t2);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), skyMat));

      // ── Lighting ──────────────────────────────────────────────────────
      const hemi = new THREE.HemisphereLight(0xeef4f8, 0x3b4036, 1.05);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfff4df, 1.45);
      sun.position.set(16, 24, 26);
      scene.add(sun);

      // Warm interior museum lights
      const atriumGlow = new THREE.PointLight(0xffcb8c, 0, 34, 1.6);
      atriumGlow.position.set(0, 4.4, -12);
      scene.add(atriumGlow);
      const altarGlow = new THREE.PointLight(0xffb86c, 0, 26, 1.5);
      altarGlow.position.set(0, 2.8, -22.5);
      scene.add(altarGlow);

      // ── Plaza, reflecting pool & minimalist greenery ──────────────────
      const plaza = new THREE.Mesh(
        new THREE.PlaneGeometry(160, 160),
        new THREE.MeshStandardMaterial({ color: 0x565c52, roughness: 0.92, metalness: 0.04 }),
      );
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.y = -0.02;
      scene.add(plaza);

      // Concrete walkway leading straight to the glass lobby
      const walkway = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 30),
        new THREE.MeshStandardMaterial({ color: 0x8a877f, roughness: 0.85, metalness: 0.05 }),
      );
      walkway.rotation.x = -Math.PI / 2;
      walkway.position.set(0, 0.01, 14);
      scene.add(walkway);

      // Reflecting pool
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 9),
        new THREE.MeshStandardMaterial({ color: 0x2f434e, roughness: 0.14, metalness: 0.82 }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.02, 10.5);
      scene.add(pool);

      // Stylized trees flanking the plaza (soft sage + sakura blush accent)
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b332d, roughness: 0.95 });
      const foliageColors = [0x586b54, 0x6f8065, 0xdf9dad, 0xe8b4c0];
      const treePositions: Array<[number, number, number]> = [
        [-11, 0, 12], [-15, 0, 6], [-9.5, 0, 2],
        [11.5, 0, 11], [15.5, 0, 5], [10, 0, 1.5],
      ];
      treePositions.forEach(([tx, ty, tz], idx) => {
        const g = new THREE.Group();
        g.position.set(tx, ty, tz);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.2, 7), trunkMat);
        trunk.position.y = 1.6;
        g.add(trunk);
        const mat = new THREE.MeshStandardMaterial({
          color: foliageColors[idx % foliageColors.length],
          roughness: 0.9,
        });
        [
          [0, 3.9, 0, 2.0],
          [-1.0, 3.4, 0.6, 1.4],
          [1.0, 3.5, -0.5, 1.35],
        ].forEach(([fx, fy, fz, fr]) => {
          const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(fr, 1), mat);
          puff.position.set(fx, fy, fz);
          g.add(puff);
        });
        scene.add(g);
      });

      // ── Modern Glass & Concrete Skyscraper (exterior) ─────────────────
      const facadeTex = makeGlassFacadeTexture(THREE, 12, 28);
      textures.push(facadeTex);
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x9ab3c2,
        map: facadeTex,
        emissive: 0xffe4b8,
        emissiveMap: facadeTex,
        emissiveIntensity: 0.08,
        metalness: 0.72,
        roughness: 0.22,
      });
      const concreteMat = new THREE.MeshStandardMaterial({
        color: 0xb9b4aa,
        roughness: 0.78,
        metalness: 0.08,
      });
      const darkSteelMat = new THREE.MeshStandardMaterial({
        color: 0x20262b,
        roughness: 0.42,
        metalness: 0.75,
      });

      // Left & right tower wings flanking the central glass atrium entrance
      const leftTower = new THREE.Mesh(new THREE.BoxGeometry(6.8, 17, 10), glassMat);
      leftTower.position.set(-7.4, 8.5, -6);
      scene.add(leftTower);

      const rightTower = new THREE.Mesh(new THREE.BoxGeometry(7.2, 21.5, 10.5), glassMat);
      rightTower.position.set(7.6, 10.75, -6.5);
      scene.add(rightTower);

      // Sleek crown slab uniting the tower skyline
      const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 5.2), concreteMat);
      bridgeBeam.position.set(0.2, 8.2, -1.6);
      scene.add(bridgeBeam);

      // Architectural fins on the right tower
      for (let i = 0; i < 6; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 21.8, 0.35), concreteMat);
        fin.position.set(4.6 + i * 1.2, 10.9, -1.1);
        scene.add(fin);
      }

      // Flanking distant towers for depth
      [
        { x: -21, z: -18, w: 7, h: 14 },
        { x: 22, z: -16, w: 8, h: 16 },
        { x: -16, z: -29, w: 10, h: 19 },
        { x: 18, z: -30, w: 9, h: 22 },
      ].forEach((b) => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(b.w, b.h, b.w * 0.8),
          new THREE.MeshStandardMaterial({ color: 0x3a434a, roughness: 0.72, metalness: 0.25 }),
        );
        mesh.position.set(b.x, b.h / 2, b.z);
        scene.add(mesh);
      });

      // ── Modern Double-Height Gallery Atrium (interior: z = 0 .. -24) ──
      const atriumFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(11.6, 26),
        new THREE.MeshStandardMaterial({ color: 0x202220, roughness: 0.32, metalness: 0.22 }),
      );
      atriumFloor.rotation.x = -Math.PI / 2;
      atriumFloor.position.set(0, 0.03, -12.5);
      scene.add(atriumFloor);

      // Subtle warm center aisle runner
      const runner = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 24),
        new THREE.MeshStandardMaterial({ color: 0x3c2e28, roughness: 0.85, metalness: 0.05 }),
      );
      runner.rotation.x = -Math.PI / 2;
      runner.position.set(0, 0.04, -12);
      scene.add(runner);

      // Left & right board-formed concrete gallery walls
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x2f312e, roughness: 0.9, metalness: 0.05 });
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 26), wallMat);
      leftWall.position.set(-5.6, 3.8, -12.5);
      scene.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 26), wallMat);
      rightWall.position.set(5.6, 3.8, -12.5);
      scene.add(rightWall);

      // Open skylight steel roof beams & pilasters strictly BETWEEN the 4 gallery frames
      [-4.2, -9.1, -13.7, -18.3, -22.9].forEach((z) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.26, 0.3), darkSteelMat);
        beam.position.set(0, 7.6, z);
        scene.add(beam);
        // Architectural side pilasters positioned between frames so artwork is 100% unobstructed
        const colL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.6, 0.34), concreteMat);
        colL.position.set(-5.25, 3.8, z);
        scene.add(colL);
        const colR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.6, 0.34), concreteMat);
        colR.position.set(5.25, 3.8, z);
        scene.add(colR);
      });

      // Warm backlit glass end-wall closing the atrium
      const backPortal = new THREE.Mesh(
        new THREE.PlaneGeometry(11.2, 7.6),
        new THREE.MeshBasicMaterial({ color: 0x1e242a }),
      );
      backPortal.position.set(0, 3.8, -25.4);
      scene.add(backPortal);

      // ── 4 Physically Mounted Framed Project Displays ──────────────────
      const frameBorderMat = new THREE.MeshStandardMaterial({
        color: 0x3b2c20,
        roughness: 0.45,
        metalness: 0.35,
      });
      const frameZ = [-6.8, -11.4, -16.0, -20.6];
      featuredProjects.forEach((proj, i) => {
        const posterTex = makePosterTexture(THREE, proj);
        textures.push(posterTex);

        const group = new THREE.Group();
        const isLeft = proj.side === "left";
        group.position.set(isLeft ? -5.28 : 5.28, 3.05, frameZ[i]);
        group.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;

        const border = new THREE.Mesh(new THREE.BoxGeometry(4.1, 2.66, 0.14), frameBorderMat);
        group.add(border);

        const art = new THREE.Mesh(
          new THREE.PlaneGeometry(3.84, 2.4),
          new THREE.MeshBasicMaterial({ map: posterTex }),
        );
        art.position.z = 0.08;
        group.add(art);

        // Warm gallery picture light bar above frame
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.08, 0.16),
          new THREE.MeshStandardMaterial({
            color: 0x1a1815,
            emissive: 0xffd59c,
            emissiveIntensity: 1.6,
          }),
        );
        lamp.position.set(0, 1.56, 0.28);
        group.add(lamp);

        scene.add(group);
      });

      // ── Stars & Full Moon (visible above skylight & open sky) ─────────
      const starCount = 320;
      const sPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.42;
        const r = 95 + Math.random() * 40;
        sPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
        sPos[i * 3 + 1] = Math.cos(phi) * r + 12;
        sPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 12;
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
      const sMat = new THREE.PointsMaterial({
        color: 0xffe9b0,
        size: 1.25,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      scene.add(new THREE.Points(sGeo, sMat));

      const moonMat = new THREE.MeshBasicMaterial({
        color: 0xfff8dc,
        transparent: true,
        opacity: 0,
      });
      const moon = new THREE.Mesh(new THREE.CircleGeometry(6.2, 32), moonMat);
      moon.position.set(0, 82, -26);
      moon.rotation.x = Math.PI / 2;
      scene.add(moon);

      // ── Sunrise cloudscape above the tower ────────────────────────────
      const cloudTex = makeCloudTexture(THREE);
      textures.push(cloudTex);
      const cloudGroup = new THREE.Group();
      const cloudSprites: Array<{ mesh: import("three").Mesh; baseX: number; speed: number }> = [];
      for (let i = 0; i < 18; i++) {
        const cm = new THREE.MeshBasicMaterial({
          map: cloudTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const w = 24 + (i % 4) * 10;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), cm);
        const bx = (Math.random() - 0.5) * 90;
        mesh.position.set(bx, 30 + Math.random() * 14, -46 - Math.random() * 44);
        cloudGroup.add(mesh);
        cloudSprites.push({ mesh, baseX: bx, speed: 0.4 + Math.random() * 0.5 });
      }
      scene.add(cloudGroup);

      // Drifting ambient petals / dust motes
      const petalCount = 110;
      const pPos = new Float32Array(petalCount * 3);
      for (let i = 0; i < petalCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 32;
        pPos[i * 3 + 1] = Math.random() * 12;
        pPos[i * 3 + 2] = Math.random() * 28 - 22;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xffd7e0,
        size: 0.14,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      scene.add(new THREE.Points(pGeo, pMat));

      // ── Camera choreography helper (0..1) ─────────────────────────────
      type CamKey = { t: number; pos: [number, number, number]; look: [number, number, number] };
      const keys: CamKey[] = [
        { t: 0.0, pos: [0, 3.0, 27.5], look: [0, 5.8, -6] },          // Daylight establishing plaza
        { t: 0.14, pos: [4.2, 4.4, 20.0], look: [0.5, 6.2, -5] },      // Dusk orbit
        { t: 0.28, pos: [-3.0, 3.2, 12.2], look: [0, 4.6, -7] },       // Night lobby approach
        { t: 0.39, pos: [0, 2.7, 2.0], look: [0, 2.8, -20] },          // Entering modern glass atrium
        { t: 0.48, pos: [1.5, 2.9, -6.2], look: [-5.3, 3.05, -6.8] },  // Project 01 (left)
        { t: 0.57, pos: [-1.5, 2.9, -10.8], look: [5.3, 3.05, -11.4] }, // Project 02 (right)
        { t: 0.66, pos: [1.5, 2.9, -15.4], look: [-5.3, 3.05, -16.0] }, // Project 03 (left)
        { t: 0.74, pos: [-1.5, 2.9, -20.0], look: [5.3, 3.05, -20.6] }, // Project 04 (right)
        { t: 0.83, pos: [0, 4.0, -14.0], look: [0, 42, -16] },         // Tilt straight up skylight → moon
        { t: 0.92, pos: [0, 36, -12], look: [0, 37, -56] },            // Breaking above sunrise clouds
        { t: 1.0, pos: [0, 39, -20], look: [0, 38, -72] },             // Horizon finale
      ];

      const sampleCam = (p: number) => {
        for (let i = 0; i < keys.length - 1; i++) {
          const a = keys[i];
          const b = keys[i + 1];
          if (p >= a.t && p <= b.t) {
            const local = smoothstep(a.t, b.t, p);
            return {
              pos: lerpVec3(a.pos, b.pos, local),
              look: lerpVec3(a.look, b.look, local),
            };
          }
        }
        return { pos: keys[keys.length - 1].pos, look: keys[keys.length - 1].look };
      };

      const applyMood = (p: number) => {
        let top: [number, number, number];
        let mid: [number, number, number];
        let hor: [number, number, number];
        let fogHex: string;

        if (p < 0.22) {
          const k = smoothstep(0.05, 0.22, p);
          top = lerpHex("#88a1b6", "#1d2742", k);
          mid = lerpHex("#cfdbe2", "#6d4854", k);
          hor = lerpHex("#eee8db", "#df7c44", k);
          fogHex = "#d8dde0";
          fog.density = lerp(0.012, 0.016, k);
          sun.intensity = lerp(1.45, 0.95, k);
          glassMat.emissiveIntensity = lerp(0.08, 0.55, k);
        } else if (p < 0.80) {
          const k = smoothstep(0.22, 0.36, p);
          top = lerpHex("#1d2742", "#0b1120", k);
          mid = lerpHex("#6d4854", "#152035", k);
          hor = lerpHex("#df7c44", "#243146", k);
          fogHex = "#121a28";
          fog.density = lerp(0.016, 0.022, k);
          sun.intensity = lerp(0.95, 0.25, k);
          glassMat.emissiveIntensity = lerp(0.55, 0.95, k);
        } else {
          const k = smoothstep(0.80, 0.95, p);
          top = lerpHex("#0b1120", "#5f6589", k);
          mid = lerpHex("#152035", "#cc9588", k);
          hor = lerpHex("#243146", "#f4cfa0", k);
          fogHex = "#cf9e8f";
          fog.density = lerp(0.022, 0.008, k);
          sun.intensity = lerp(0.25, 1.35, k);
          glassMat.emissiveIntensity = lerp(0.95, 0.25, k);
        }

        skyUniforms.uTop.value.setRGB(top[0], top[1], top[2]);
        skyUniforms.uMid.value.setRGB(mid[0], mid[1], mid[2]);
        skyUniforms.uHorizon.value.setRGB(hor[0], hor[1], hor[2]);
        fog.color.set(fogHex);

        // Interior lighting ramps up once approaching/inside the atrium
        const inside = smoothstep(0.28, 0.42, p) * (1 - smoothstep(0.76, 0.86, p));
        atriumGlow.intensity = inside * 64;
        altarGlow.intensity = inside * 42;

        // Stars & full moon visible in night + skylight ascent
        const starVis = smoothstep(0.24, 0.36, p) * (1 - smoothstep(0.86, 0.94, p));
        sMat.opacity = starVis * 0.92;
        moonMat.opacity = smoothstep(0.72, 0.82, p) * (1 - smoothstep(0.88, 0.94, p));

        // Sunrise clouds fade in above tower
        const cloudVis = smoothstep(0.84, 0.94, p);
        cloudSprites.forEach((c) => {
          (c.mesh.material as import("three").MeshBasicMaterial).opacity = cloudVis * 0.88;
        });

        // Petals fade out once above clouds
        pMat.opacity = (1 - smoothstep(0.76, 0.86, p)) * 0.6;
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

      const render = (now: number) => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(render);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        smoothedP += (progressRef.current - smoothedP) * Math.min(1, dt * (reduced ? 20 : 5.5));
        pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 4);
        pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 4);

        const c = sampleCam(smoothedP);
        camera.position.set(
          c.pos[0] + pointer.x * 0.35,
          c.pos[1] - pointer.y * 0.2,
          c.pos[2],
        );
        camera.lookAt(c.look[0], c.look[1], c.look[2]);
        applyMood(smoothedP);

        if (!pausedRef.current) {
          elapsed += dt;
          for (let i = 0; i < petalCount; i++) {
            pPos[i * 3 + 1] -= dt * 0.45;
            pPos[i * 3] += Math.sin(elapsed + i) * dt * 0.12;
            if (pPos[i * 3 + 1] < 0) pPos[i * 3 + 1] = 12;
          }
          pGeo.attributes.position.needsUpdate = true;
          cloudSprites.forEach((cl) => {
            cl.mesh.position.x = cl.baseX + Math.sin(elapsed * 0.08 * cl.speed) * 4;
          });
        }

        renderer.render(scene, camera);
      };

      applyMood(progressRef.current);
      const initCam = sampleCam(progressRef.current);
      camera.position.set(...initCam.pos);
      camera.lookAt(...initCam.look);
      renderer.render(scene, camera);
      setReady(true);
      rafId = window.requestAnimationFrame(render);

      cleanups.push(() => {
        textures.forEach((t) => t.dispose());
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

  // Chapter opacities computed smoothly from scroll progress
  const opHero = chapterOpacity(progress, -0.1, 0, 0.08, 0.14);
  const opDusk = chapterOpacity(progress, 0.13, 0.17, 0.24, 0.30);
  const opAtrium = chapterOpacity(progress, 0.34, 0.38, 0.43, 0.47);
  const opSky = chapterOpacity(progress, 0.78, 0.81, 0.85, 0.88);
  const opFinale = chapterOpacity(progress, 0.89, 0.93, 1.01, 1.1);

  const projectWindows: Array<[number, number]> = [
    [0.455, 0.535],
    [0.54, 0.62],
    [0.625, 0.705],
    [0.71, 0.775],
  ];
  const activeProjIdx = projectWindows.findIndex(([a, b]) => progress >= a && progress <= b);
  const activeProj = activeProjIdx >= 0 ? featuredProjects[activeProjIdx] : null;
  const activeProjOp =
    activeProjIdx >= 0
      ? chapterOpacity(
          progress,
          projectWindows[activeProjIdx][0],
          projectWindows[activeProjIdx][0] + 0.015,
          projectWindows[activeProjIdx][1] - 0.015,
          projectWindows[activeProjIdx][1],
        )
      : 0;

  return (
    <div ref={trackRef} className="journey-track" aria-label="Interactive 3D architectural portfolio journey">
      <div className="journey-stage">
        {!failed ? (
          <canvas
            ref={canvasRef}
            className={`journey-canvas ${ready ? "is-ready" : ""}`}
            role="img"
            aria-label="Continuous 3D architectural scene transitioning from a daylight modern glass tower plaza, through dusk and night into a concrete gallery atrium displaying projects, up through the skylight under a full moon, and out above a peach-gold sunrise cloudscape."
          />
        ) : (
          <div className="journey-fallback" role="img" aria-label="Static fallback for 3D architectural scene">
            <h1>Eshtiaq Ahmad</h1>
            <p>AI Engineer in Progress · Scroll below to explore live GitHub projects.</p>
          </div>
        )}

        {/* Subtle analog film grain overlay */}
        <div className="journey-grain" aria-hidden="true" />

        {/* ACT 1: Daylight establishing shot */}
        <div
          className="journey-chapter journey-hero"
          style={{ opacity: opHero, pointerEvents: opHero > 0.2 ? "auto" : "none" }}
        >
          <p className="journey-kicker mono">AI Engineer in Progress · Dhaka, Bangladesh</p>
          <h1 className="journey-name">Eshtiaq Ahmad</h1>
          <p className="journey-sub">Scroll to enter the tower <ArrowDown size={14} aria-hidden="true" /></p>
        </div>

        {/* ACT 2: Dusk orbit */}
        <div
          className="journey-chapter journey-center"
          style={{ opacity: opDusk, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">What I do</span>
          <h2 className="journey-statement">
            I build the <em>systems</em> behind the products people use.
          </h2>
          <p className="journey-copy">
            Software Engineering student at DIU shipping AI pipelines, 3D WebGL worlds, and TypeScript apps in public.
          </p>
        </div>

        {/* ACT 3: Entering the modern glass atrium */}
        <div
          className="journey-chapter journey-center"
          style={{ opacity: opAtrium, pointerEvents: "none" }}
        >
          <h2 className="journey-statement">
            Everything in here was built to <em>ship.</em>
          </h2>
          <p className="journey-copy">
            Walk through four live projects framed inside the atrium — backed by 22,950+ records, multi-provider AI fallbacks, and verifiable agents.
          </p>
        </div>

        {/* ACT 4: Museum gallery placard paired with the framed 3D wall art */}
        {activeProj ? (
          <div
            className={`journey-placard-wrap is-${activeProj.side === "left" ? "right" : "left"}`}
            style={{ opacity: activeProjOp, pointerEvents: activeProjOp > 0.35 ? "auto" : "none" }}
          >
            <article className="museum-placard">
              <span className="placard-pill">{activeProj.category}</span>
              <h3>{activeProj.title}</h3>
              <p className="placard-tagline">{activeProj.tagline}</p>
              <div className="placard-meta mono">{activeProj.year} · Verified build</div>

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
            <span>Gallery exhibition · scroll to walk on</span>
          </div>
        ) : null}

        {/* ACT 5: Skylight & moonlit night sky */}
        <div
          className="journey-chapter journey-center"
          style={{ opacity: opSky, pointerEvents: "none" }}
        >
          <span className="journey-eyebrow">2026 · Dhaka</span>
          <h2 className="journey-statement">
            Still building, still <em>learning.</em>
          </h2>
          <p className="journey-copy">
            NASA Open Science · OpenAI AI Foundations · International AI Builders Congress Top 450 of 1,111.
          </p>
        </div>

        {/* ACT 6: Sunrise cloudscape finale */}
        <div
          className="journey-chapter journey-finale"
          style={{ opacity: opFinale, pointerEvents: opFinale > 0.2 ? "auto" : "none" }}
        >
          <span className="journey-finale-eyebrow">Open to AI collaborations &amp; opportunities</span>
          <h2 className="journey-finale-title">
            Let&apos;s build what&apos;s <em>next</em>
          </h2>
          <div className="journey-finale-actions">
            <a
              className="journey-btn-dark"
              href="https://www.linkedin.com/in/eshtiaq-ahmad33/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Connect on LinkedIn <ArrowUpRight size={15} aria-hidden="true" />
            </a>
            <button type="button" className="journey-btn-light" onClick={onScrollToArchive}>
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
