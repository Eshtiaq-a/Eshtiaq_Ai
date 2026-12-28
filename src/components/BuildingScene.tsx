import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Pause, Play } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

export type BuildingSceneProps = {
  className?: string;
};

/**
 * Procedural night-city modern glass tower: emissive curtain-wall skyscraper
 * with randomized lit windows, depth towers, ground plane + emissive street
 * strips, drifting particles, scroll-scrubbed camera dolly/orbit (GSAP
 * ScrollTrigger) and inertial pointer parallax. Dynamically imports Three.js
 * so it code-splits out of the initial JS bundle; auto-pauses off-screen via
 * IntersectionObserver; respects prefers-reduced-motion; falls back to SVG on
 * WebGL errors.
 */
export function BuildingScene({ className = "" }: BuildingSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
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
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
          alpha: true,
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
      renderer.toneMappingExposure = 1.15;

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x0e100f, 0.028);
      const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 90);

      // Night ambient + cool moonlight
      const ambient = new THREE.AmbientLight(0x2a3542, 0.65);
      scene.add(ambient);
      const moon = new THREE.DirectionalLight(0x9db8d8, 0.55);
      moon.position.set(-8, 16, 8);
      scene.add(moon);

      // GSAP palette rim lights
      const machaRim = new THREE.PointLight(0x0ae448, 46, 32, 2);
      machaRim.position.set(-8, 2.2, 5);
      scene.add(machaRim);
      const tangerineRim = new THREE.PointLight(0xff8709, 36, 28, 2);
      tangerineRim.position.set(8, 1.8, -3);
      scene.add(tangerineRim);
      const cyanHalo = new THREE.PointLight(0x00bae2, 30, 36, 2);
      cyanHalo.position.set(2, 11.5, -8);
      scene.add(cyanHalo);

      const textures: Array<import("three").Texture> = [];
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
          { c: "#fffce1", p: 0.44 },
          { c: "#0ae448", p: 0.13 },
          { c: "#ff8709", p: 0.08 },
          { c: "#00bae2", p: 0.09 },
          { c: "#5d7a86", p: 0.26 },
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
        textures.push(tex);
        return tex;
      };

      const towerMatFor = (tex: import("three").Texture, tint: number, glow: number) =>
        new THREE.MeshStandardMaterial({
          color: 0x10161c,
          metalness: 0.68,
          roughness: 0.26,
          emissive: tint,
          emissiveIntensity: glow,
          emissiveMap: tex,
        });

      const city = new THREE.Group();
      scene.add(city);

      // Modern tiered glass skyscraper (main tower + setback crown + podium)
      const mainH = 11.2;
      const mainTex = makeWindowTexture(14, 44, 0.36);
      const mainMat = towerMatFor(mainTex, 0xffffff, 0.95);
      const roofMat = new THREE.MeshStandardMaterial({
        color: 0x151a22,
        roughness: 0.45,
        metalness: 0.5,
      });

      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 1.3, 3.6),
        [mainMat, mainMat, roofMat, roofMat, mainMat, mainMat],
      );
      podium.position.y = 0.65;
      city.add(podium);

      const mainTower = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, mainH, 2.4),
        [mainMat, mainMat, roofMat, roofMat, mainMat, mainMat],
      );
      mainTower.position.y = mainH / 2;
      city.add(mainTower);

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 2.1, 1.6),
        [mainMat, mainMat, roofMat, roofMat, mainMat, mainMat],
      );
      crown.position.y = mainH + 1.05;
      city.add(crown);

      // Glass edge fins with macha glow
      const finMat = new THREE.MeshStandardMaterial({
        color: 0x06140b,
        emissive: 0x0ae448,
        emissiveIntensity: 1.4,
      });
      const finGeo = new THREE.BoxGeometry(0.06, mainH + 2.0, 0.06);
      [
        [-1.52, 1.22],
        [1.52, 1.22],
        [-1.52, -1.22],
        [1.52, -1.22],
      ].forEach(([fx, fz]) => {
        const fin = new THREE.Mesh(finGeo, finMat);
        fin.position.set(fx, (mainH + 2.0) / 2, fz);
        city.add(fin);
      });

      // Spire antenna + pulsing beacon
      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.04, 1.5, 8),
        new THREE.MeshStandardMaterial({
          color: 0x2a3140,
          roughness: 0.55,
          metalness: 0.6,
        }),
      );
      antenna.position.y = mainH + 2.85;
      city.add(antenna);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x06140b,
        emissive: 0x0ae448,
        emissiveIntensity: 2.2,
      });
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.32), beaconMat);
      beacon.position.y = mainH + 3.65;
      city.add(beacon);

      // Surrounding modern towers for parallax depth
      const backTex = makeWindowTexture(10, 22, 0.22);
      const backTowers = [
        { x: -6.2, z: -3.4, h: 5.2, w: 2.2 },
        { x: 5.6, z: -4.6, h: 6.8, w: 2.6 },
        { x: -3.9, z: -6.6, h: 4.1, w: 2.0 },
        { x: 8.2, z: -0.9, h: 5.4, w: 2.3 },
        { x: -9.0, z: 1.6, h: 4.4, w: 2.1 },
      ];
      backTowers.forEach((t, i) => {
        const mat = towerMatFor(backTex, i % 2 === 0 ? 0x9fb4c8 : 0xd8c39a, 0.45);
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(t.w, t.h, t.w * 0.85),
          [mat, mat, roofMat, roofMat, mat, mat],
        );
        mesh.position.set(t.x, t.h / 2, t.z);
        city.add(mesh);
      });

      // Ground plane & subtle architectural grid
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(76, 76),
        new THREE.MeshStandardMaterial({
          color: 0x0e100f,
          roughness: 0.92,
          metalness: 0.08,
        }),
      );
      ground.rotation.x = -Math.PI / 2;
      scene.add(ground);

      const grid = new THREE.GridHelper(76, 38, 0x222a25, 0x151916);
      grid.position.y = 0.01;
      scene.add(grid);

      // Emissive street light strips
      const stripGeo = new THREE.BoxGeometry(20, 0.05, 0.12);
      const cyanStripMat = new THREE.MeshStandardMaterial({
        color: 0x04141c,
        emissive: 0x00bae2,
        emissiveIntensity: 0.95,
      });
      const cyanStrip = new THREE.Mesh(stripGeo, cyanStripMat);
      cyanStrip.position.set(0, 0.03, 3.6);
      scene.add(cyanStrip);

      const machaStripMat = new THREE.MeshStandardMaterial({
        color: 0x06140b,
        emissive: 0x0ae448,
        emissiveIntensity: 0.8,
      });
      const machaStrip = new THREE.Mesh(stripGeo, machaStripMat);
      machaStrip.position.set(-2.5, 0.03, -2.8);
      machaStrip.rotation.y = 0.24;
      scene.add(machaStrip);

      // Slow drifting light particles
      const particleCount = 150;
      const pPos = new Float32Array(particleCount * 3);
      const pSpeed = new Float32Array(particleCount);
      for (let i = 0; i < particleCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 28;
        pPos[i * 3 + 1] = Math.random() * 16;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 28;
        pSpeed[i] = 0.14 + Math.random() * 0.24;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xabff84,
        size: 0.06,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);

      // Sizing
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

      const targetParallax = { x: 0, y: 0 };
      const parallax = { x: 0, y: 0 };
      const scrollState = { p: 0 };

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
        const angle = -0.38 + p * 0.92;
        const radius = 13.8 - p * 3.0;
        const camY = 2.6 + p * 6.8;
        camera.position.set(
          Math.sin(angle) * radius + parallax.x,
          camY + parallax.y,
          Math.cos(angle) * radius,
        );
        // Frame tower slightly to the right on wide viewports so left hero copy stays clear
        camera.lookAt(-1.6 + p * 1.4, 3.8 + p * 4.8, 0);
      };

      let elapsed = 0;
      let lastTime = performance.now();

      const renderFrame = (now: number) => {
        if (disposed) return;
        rafId = window.requestAnimationFrame(renderFrame);
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        if (!inView) return;

        parallax.x += (targetParallax.x - parallax.x) * Math.min(1, dt * 4.5);
        parallax.y += (targetParallax.y - parallax.y) * Math.min(1, dt * 4.5);

        const active = !pausedRef.current;
        if (active) {
          elapsed += dt;
          beaconMat.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.2) * 0.9;
          finMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 1.1) * 0.35;
          mainMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 0.6) * 0.1;
          cyanStripMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 0.9 + 1.3) * 0.22;
          for (let i = 0; i < particleCount; i++) {
            pPos[i * 3 + 1] += pSpeed[i] * dt;
            if (pPos[i * 3 + 1] > 16) pPos[i * 3 + 1] = 0;
          }
          pGeo.attributes.position.needsUpdate = true;
          applyCamera(scrollState.p);
        }
        if (active || needsRender) {
          renderer.render(scene, camera);
          needsRender = false;
        }
      };

      applyCamera(reduced ? 0.32 : 0);
      renderer.render(scene, camera);
      setReady(true);
      rafId = window.requestAnimationFrame(renderFrame);

      // GSAP scroll-scrubbed camera orbit + ascent
      const st = ScrollTrigger.create({
        trigger: container.closest("section") || container,
        start: "top top",
        end: "bottom top",
        scrub: 0.6,
        onUpdate: (self) => {
          scrollState.p = self.progress;
          needsRender = true;
        },
      });
      cleanups.push(() => st.kill());

      // Inertial pointer parallax via gsap.quickTo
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
        quickRx(nx * 0.75);
        quickRy(-ny * 0.45);
        needsRender = true;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      cleanups.push(() => window.removeEventListener("pointermove", onPointerMove));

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
      cleanups.forEach((c) => c());
    };
  }, []);

  return (
    <div ref={containerRef} className={`building-scene ${ready ? "is-ready" : ""} ${className}`}>
      {!failed ? (
        <canvas
          ref={canvasRef}
          className="building-canvas"
          role="img"
          aria-label="Procedural 3D night scene of a modern glass skyscraper with emissive windows, macha edge fins, surrounding towers, and drifting light particles"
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

/** Static SVG skyline fallback (WebGL unavailable / reduced-motion backup). */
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
      aria-label="Stylized static skyline of a modern glass tower with lit windows"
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
