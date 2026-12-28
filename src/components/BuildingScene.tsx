import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Pause, Play } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

export type BuildingSceneProps = {
  className?: string;
};

/**
 * Procedural night-city glass tower: emissive curtain-wall skyscraper with
 * randomized lit windows, smaller towers for depth, drifting particles, a
 * scroll-scrubbed camera dolly/orbit (GSAP ScrollTrigger) and inertial
 * pointer parallax. Auto-pauses off-screen via IntersectionObserver;
 * prefers-reduced-motion renders a still frame.
 *
 * Performance note: Three.js adds ~600kB min to the JS bundle. The project's
 * current budget is ~490kB. Verify total with: `npm run build && review the
 * vite build report`. Stay under the 900kB hard budget.
 */
export function BuildingScene({ className = "" }: BuildingSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduce-motion: reduce)").matches;
    if (reduced) {
      pausedRef.current = true;
      setPaused(true);
    }

    let disposed = false;
    let rafId = 0;
    let cleanups: Array<() => void> = [];

    // ── Renderer ──────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    // ── Scene graph ───────────────────────────────────────────────────
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0e100f, 0.03);
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 90);

    // Night ambient + moon
    const ambient = new THREE.AmbientLight(0x2a3542, 0.55);
    scene.add(ambient);
    const moon = new THREE.DirectionalLight(0x9db8d8, 0.5);
    moon.position.set(-8, 14, 6);
    scene.add(moon);

    // Accent rims: macha / tangerine / cyan
    const machaRim = new THREE.PointLight(0x0ae448, 40, 30, 2);
    machaRim.position.set(-9, 1.5, 4);
    scene.add(machaRim);
    const tangerineRim = new THREE.PointLight(0xff8709, 34, 26, 2);
    tangerineRim.position.set(8, 1.2, -4);
    scene.add(tangerineRim);
    const cyanHalo = new THREE.PointLight(0x00bae2, 26, 34, 2);
    cyanHalo.position.set(2, 10, -9);
    scene.add(cyanHalo);

    // Curtain-wall texture
    const makeWindowTexture = (cols: number, rows: number, litRatio: number) => {
      const cellW = 8;
      const cellH = 10;
      const cvs = document.createElement("canvas");
      cvs.width = cols * cellW;
      cvs.height = rows * cellH;
      const ctx = cvs.getContext("2d");
      if (!ctx) throw new Error("2d context unavailable");
      ctx.fillStyle = "#0b1113";
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      const lit = [
        { c: "#fffce1", p: 0.46 },
        { c: "#0ae448", p: 0.1 },
        { c: "#ff8709", p: 0.09 },
        { c: "#00bae2", p: 0.07 },
        { c: "#5d7a86", p: 0.28 },
      ];
      const pick = () => {
        let r = Math.random();
        for (const s of lit) {
          if (r < s.p) return s.c;
          r -= s.p;
        }
        return lit[0].c;
      };
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          ctx.fillStyle = Math.random() < litRatio ? pick() : "#131c20";
          ctx.fillRect(x * cellW + 1.5, y * cellH + 2, cellW - 3, cellH - 4);
        }
      }
      const tex = new THREE.CanvasTexture(cvs);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      return tex;
    };

    const towerMatFor = (tex: THREE.Texture, tint: number, glow: number) =>
      new THREE.MeshStandardMaterial({
        color: 0x10141c,
        metalness: 0.62,
        roughness: 0.32,
        emissive: tint,
        emissiveIntensity: glow,
        emissiveMap: tex,
      });

    const city = new THREE.Group();
    scene.add(city);

    // Main glass tower
    const mainH = 11;
    const mainTex = makeWindowTexture(14, 44, 0.34);
    const mainMat = towerMatFor(mainTex, 0xffffff, 0.9);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x151a22,
      roughness: 0.5,
      metalness: 0.4,
    });
    const mainTower = new THREE.Mesh(
      new THREE.BoxGeometry(3, mainH, 2.4),
      [mainMat, mainMat, roofMat, roofMat, mainMat, mainMat],
    );
    mainTower.position.y = mainH / 2;
    city.add(mainTower);

    // Antenna + macha beacon
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8),
      new THREE.MeshStandardMaterial({
        color: 0x2a3140,
        roughness: 0.6,
        metalness: 0.5,
      }),
    );
    antenna.position.y = mainH + 0.55;
    city.add(antenna);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x06140b,
      emissive: 0x0ae448,
      emissiveIntensity: 2,
    });
    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.12, 0.34),
      beaconMat,
    );
    beacon.position.y = mainH + 1.12;
    city.add(beacon);

    // Smaller back towers for depth
    const backTex = makeWindowTexture(10, 22, 0.18);
    const backTowers = [
      { x: -6.2, z: -3.4, h: 4.6, w: 2.2 },
      { x: 5.4, z: -4.8, h: 6.2, w: 2.6 },
      { x: -3.8, z: -6.4, h: 3.6, w: 2 },
      { x: 8.2, z: -0.8, h: 5, w: 2.3 },
      { x: -9.4, z: 1.8, h: 4, w: 2.1 },
    ];
    backTowers.forEach((t, i) => {
      const mat = towerMatFor(backTex, i % 2 === 0 ? 0x9fb4c8 : 0xd8c39a, 0.4);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(t.w, t.h, t.w * 0.85),
        [mat, mat, roofMat, roofMat, mat, mat],
      );
      mesh.position.set(t.x, t.h / 2, t.z);
      city.add(mesh);
    });

    // Ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({
        color: 0x0e100f,
        roughness: 0.92,
        metalness: 0.08,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    const grid = new THREE.GridHelper(70, 35, 0x1d2320, 0x141815);
    grid.position.y = 0.01;
    scene.add(grid);

    // Emissive street glow strips
    const stripGeo = new THREE.BoxGeometry(18, 0.06, 0.14);
    const cyanStripMat = new THREE.MeshStandardMaterial({
      color: 0x04141c,
      emissive: 0x00bae2,
      emissiveIntensity: 0.8,
    });
    const cyanStrip = new THREE.Mesh(stripGeo, cyanStripMat);
    cyanStrip.position.set(0, 0.03, 3.4);
    scene.add(cyanStrip);
    const machaStripMat = new THREE.MeshStandardMaterial({
      color: 0x06140b,
      emissive: 0x0ae448,
      emissiveIntensity: 0.7,
    });
    const machaStrip = new THREE.Mesh(stripGeo, machaStripMat);
    machaStrip.position.set(-2.5, 0.03, -2.6);
    machaStrip.rotation.y = 0.24;
    scene.add(machaStrip);

    // Slow drifting particles
    const particleCount = 140;
    const pPos = new Float32Array(particleCount * 3);
    const pSpeed = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 26;
      pPos[i * 3 + 1] = Math.random() * 13;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 26;
      pSpeed[i] = 0.14 + Math.random() * 0.22;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xabff84,
      size: 0.055,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // ── Sizing ─────────────────────────────────────────────────────────
    let needsRender = true;
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      needsRender = true;
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    cleanups.push(() => ro.disconnect());

    // ── Pointer + scroll state ────────────────────────────────────────
    const targetParallax = { x: 0, y: 0 };
    const parallax = { x: 0, y: 0 };
    const scrollState = { p: 0 };

    // ── Animation loop ─────────────────────────────────────────────────
    let inView = true;
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView) needsRender = true;
      },
      { threshold: 0.02 },
    );
    io.observe(container);
    cleanups.push(() => io.disconnect());

    const applyCamera = (p: number) => {
      const angle = -0.42 + p * 0.86;
      const radius = 12.6 - p * 2.4;
      const camY = 2.3 + p * 5.4;
      camera.position.set(
        Math.sin(angle) * radius + parallax.x,
        camY + parallax.y,
        Math.cos(angle) * radius,
      );
      camera.lookAt(p * 0.7, 2.9 + p * 5.2, 0);
    };

    let elapsed = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!inView) return;

      parallax.x += (targetParallax.x - parallax.x) * Math.min(1, dt * 4.5);
      parallax.y += (targetParallax.y - parallax.y) * Math.min(1, dt * 4.5);

      const active = !pausedRef.current;
      if (active) {
        elapsed += dt;
        beaconMat.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.1) * 0.8;
        mainMat.emissiveIntensity = 0.88 + Math.sin(elapsed * 0.6) * 0.1;
        cyanStripMat.emissiveIntensity = 0.75 + Math.sin(elapsed * 0.9 + 1.3) * 0.2;
        for (let i = 0; i < particleCount; i++) {
          pPos[i * 3 + 1] += pSpeed[i] * dt;
          if (pPos[i * 3 + 1] > 13) pPos[i * 3 + 1] = 0;
        }
        pGeo.attributes.position.needsUpdate = true;
        applyCamera(scrollState.p);
      }
      if (active || needsRender) {
        renderer.render(scene, camera);
        needsRender = false;
      }
    };

    // Draw one frame immediately; under reduced motion it stays still.
    if (reduced) applyCamera(0.35);
    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(renderFrame);

    // ── GSAP scroll-scrub + parallax ──────────────────────────────────
    const scrollTrigger = ScrollTrigger.create({
      trigger: container,
      start: "top top",
      end: "bottom top",
      scrub: 0.5,
      onUpdate: (self) => {
        scrollState.p = self.progress;
        needsRender = true;
      },
    });
    cleanups.push(() => scrollTrigger.kill());

    const quickRx = gsap.quickTo(targetParallax, "x", {
      duration: 0.9,
      ease: "power3.out",
    });
    const quickRy = gsap.quickTo(targetParallax, "y", {
      duration: 0.9,
      ease: "power3.out",
    });

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || pausedRef.current) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      quickRy(nx * 0.55);
      quickRx(ny * 0.35);
      needsRender = true;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    cleanups.push(() => window.removeEventListener("pointermove", onPointerMove));

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      cleanups.forEach((c) => c());
    };
  }, []);

  return (
    <div ref={containerRef} className={`building-scene ${className}`}>
      {!failed ? (
        <canvas
          ref={canvasRef}
          className="building-canvas"
          role="img"
          aria-label="Procedural 3D night scene of a glass skyscraper with a glowing window grid, smaller towers, and drifting light particles"
        />
      ) : (
        <FallbackSkyline />
      )}
      <button
        type="button"
        className="scene-pause-btn"
        aria-pressed={paused}
        aria-label={paused ? "Play 3D building motion" : "Pause 3D building motion"}
        onClick={() => setPaused((prev) => !prev)}
      >
        {paused ? (
          <Play size={14} aria-hidden="true" />
        ) : (
          <Pause size={14} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

/** Static SVG skyline fallback (no WebGL / image-decode failure). */
function FallbackSkyline() {
  const cols = 8;
  const rows = 18;
  const palette = ["#fffce1", "#0ae448", "#ff8709", "#00bae2", "#5d7a86"];
  let seed = 42;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const windows: Array<{ x: number; y: number; c: string; o: number }> = [];
  for (let i = 0; i < cols * rows; i++) {
    if (rnd() < 0.3) {
      windows.push({
        x: 88 + (i % cols) * 14 + 4,
        y: 52 + Math.floor(i / cols) * 12 + 4,
        c: palette[Math.floor(rnd() * palette.length)],
        o: 0.55 + rnd() * 0.45,
      });
    }
  }
  return (
    <svg
      className="building-fallback"
      viewBox="0 0 320 340"
      role="img"
      aria-label="Stylized static skyline of a glass tower with lit windows"
    >
      <rect width="320" height="340" fill="#0e100f" rx="12" />
      <rect x="30" y="170" width="64" height="170" fill="#151a22" />
      <rect x="236" y="140" width="58" height="200" fill="#151a22" />
      <rect x="140" y="120" width="44" height="220" fill="#12161d" />
      <rect x="88" y="52" width="128" height="288" fill="#10141c" />
      {windows.map((w) => (
        <rect
          key={`${w.x}-${w.y}`}
          x={w.x}
          y={w.y}
          width="8"
          height="7"
          fill={w.c}
          opacity={w.o}
        />
      ))}
      <circle cx="152" cy="40" r="5" fill="#0ae448" />
      <line x1="152" y1="46" x2="152" y2="52" stroke="#2a3140" strokeWidth="3" />
      <line x1="16" y1="332" x2="304" y2="332" stroke="#00bae2" strokeWidth="2" opacity="0.5" />
      <line x1="40" y1="300" x2="120" y2="288" stroke="#0ae448" strokeWidth="2" opacity="0.4" />
    </svg>
  );
}