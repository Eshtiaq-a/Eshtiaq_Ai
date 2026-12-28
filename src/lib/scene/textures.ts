import type * as ThreeNS from "three";

type THREE = typeof ThreeNS;

export type TexturePool = {
  textures: ThreeNS.Texture[];
  track: <T extends ThreeNS.Texture>(tex: T) => T;
  disposeAll: () => void;
};

export function createTexturePool(): TexturePool {
  const textures: ThreeNS.Texture[] = [];
  return {
    textures,
    track<T extends ThreeNS.Texture>(tex: T): T {
      textures.push(tex);
      return tex;
    },
    disposeAll() {
      textures.forEach((t) => t.dispose());
      textures.length = 0;
    },
  };
}

function seededRandom(seedInit: number) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Board-formed architectural concrete albedo + bump map. */
export function makeConcretePBR(THREE: THREE, pool: TexturePool) {
  const size = 512;
  const albedoCvs = document.createElement("canvas");
  const bumpCvs = document.createElement("canvas");
  albedoCvs.width = bumpCvs.width = size;
  albedoCvs.height = bumpCvs.height = size;
  const ctx = albedoCvs.getContext("2d")!;
  const bctx = bumpCvs.getContext("2d")!;
  const rnd = seededRandom(101);

  ctx.fillStyle = "#beb9ae";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);

  // Subtle mineral mottling
  for (let i = 0; i < 2400; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 1 + rnd() * 5;
    const v = Math.floor(170 + (rnd() - 0.5) * 44);
    ctx.fillStyle = `rgba(${v},${v - 4},${v - 11},0.16)`;
    ctx.fillRect(x, y, r, r);
    bctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    bctx.fillRect(x, y, r, r);
  }

  // Horizontal formwork seams + tie-rod holes
  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.fillStyle = "rgba(65,62,56,0.34)";
    ctx.fillRect(0, y, size, 2);
    bctx.fillStyle = "#282828";
    bctx.fillRect(0, y, size, 3);

    for (let c = 0; c < 4; c++) {
      const cx = (c + 0.5) * (size / 4);
      const cy = y + rowH * 0.5;
      ctx.fillStyle = "rgba(70,66,58,0.45)";
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = "#1a1a1a";
      bctx.beginPath();
      bctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const map = pool.track(new THREE.CanvasTexture(albedoCvs));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = pool.track(new THREE.CanvasTexture(bumpCvs));
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/** Rich olive-sage Kyoto moss/grass lawn albedo + bump map. */
export function makeGrassPBR(THREE: THREE, pool: TexturePool) {
  const size = 512;
  const c = document.createElement("canvas");
  const b = document.createElement("canvas");
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext("2d")!;
  const bctx = b.getContext("2d")!;
  const rnd = seededRandom(202);

  ctx.fillStyle = "#5f6e3f";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#767676";
  bctx.fillRect(0, 0, size, size);

  // Soft sunlit moss patches
  for (let i = 0; i < 65; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 24 + rnd() * 68;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, rnd() > 0.5 ? "rgba(128,144,68,0.28)" : "rgba(62,76,42,0.32)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blades
  for (let i = 0; i < 9500; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 3 + rnd() * 6;
    const ang = -Math.PI / 2 + (rnd() - 0.5) * 0.9;
    const shade = rnd();
    ctx.strokeStyle =
      shade < 0.35 ? "#495730" : shade < 0.72 ? "#738348" : "#96a35b";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    const bv = Math.floor(110 + shade * 110);
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bctx.stroke();
  }

  const map = pool.track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = 4;

  const bumpMap = pool.track(new THREE.CanvasTexture(b));
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);

  return { map, bumpMap };
}

/** Raked pale courtyard gravel albedo + bump map (Seijaku path aesthetic). */
export function makeGravelPBR(THREE: THREE, pool: TexturePool) {
  const size = 512;
  const c = document.createElement("canvas");
  const b = document.createElement("canvas");
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext("2d")!;
  const bctx = b.getContext("2d")!;
  const rnd = seededRandom(303);

  ctx.fillStyle = "#d8d4cb";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);

  // Subtle longitudinal Zen rake grooves
  for (let x = 0; x < size; x += 12) {
    ctx.fillStyle = "rgba(120,114,104,0.12)";
    ctx.fillRect(x, 0, 3, size);
    bctx.fillStyle = "#5a5a5a";
    bctx.fillRect(x, 0, 4, size);
    bctx.fillStyle = "#b0b0b0";
    bctx.fillRect(x + 5, 0, 4, size);
  }

  // Fine stone pebbles
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 1 + rnd() * 2.2;
    const v = Math.floor(175 + (rnd() - 0.5) * 65);
    ctx.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
    ctx.fillRect(x, y, r, r);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, r, r);
  }

  const map = pool.track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 14);
  map.anisotropy = 4;

  const bumpMap = pool.track(new THREE.CanvasTexture(b));
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 14);

  return { map, bumpMap };
}

/** Furrowed dark botanical bark albedo + bump map. */
export function makeBarkPBR(THREE: THREE, pool: TexturePool) {
  const size = 256;
  const c = document.createElement("canvas");
  const b = document.createElement("canvas");
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext("2d")!;
  const bctx = b.getContext("2d")!;
  const rnd = seededRandom(404);

  ctx.fillStyle = "#3b3028";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#7a7a7a";
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const h = 18 + rnd() * 64;
    const w = 1.5 + rnd() * 3.5;
    const dark = rnd() > 0.45;
    ctx.fillStyle = dark ? "rgba(26,20,16,0.55)" : "rgba(88,74,60,0.4)";
    ctx.fillRect(x, y, w, h);
    bctx.fillStyle = dark ? "#2a2a2a" : "#c8c8c8";
    bctx.fillRect(x, y, w, h);
  }

  const map = pool.track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = pool.track(new THREE.CanvasTexture(b));
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/** Warm walnut architectural woodgrain albedo + bump map. */
export function makeWoodPBR(THREE: THREE, pool: TexturePool) {
  const size = 512;
  const c = document.createElement("canvas");
  const b = document.createElement("canvas");
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext("2d")!;
  const bctx = b.getContext("2d")!;
  const rnd = seededRandom(505);

  ctx.fillStyle = "#4d3624";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.045) * 14 + (rnd() - 0.5) * 10;
    const r = Math.min(255, Math.max(0, 78 + wave));
    const g = Math.min(255, Math.max(0, 54 + wave * 0.72));
    const bl = Math.min(255, Math.max(0, 36 + wave * 0.5));
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${bl | 0})`;
    ctx.fillRect(0, y, size, 2);

    const bv = Math.min(255, Math.max(0, 128 + wave * 2.2)) | 0;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, size, 2);
  }

  const map = pool.track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  const bumpMap = pool.track(new THREE.CanvasTexture(b));
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/**
 * High-resolution alpha-cutout botanical leaf sprig sprite.
 * Painted with real branching twigs + 28 layered serrated leaves/blossoms so
 * InstancedMesh canopies read as dense, realistic sunlit foliage rather than spheres.
 */
export function makeLeafSprigTexture(
  THREE: THREE,
  pool: TexturePool,
  kind: "olive" | "sakura",
) {
  const size = 512;
  const cvs = document.createElement("canvas");
  cvs.width = cvs.height = size;
  const ctx = cvs.getContext("2d")!;
  const rnd = seededRandom(kind === "olive" ? 707 : 808);

  // Delicate dark twigs radiating from bottom-center
  ctx.strokeStyle = "#352a22";
  ctx.lineCap = "round";
  const branches: Array<[number, number, number, number, number]> = [
    [256, 468, 256, 130, 8],
    [256, 360, 135, 225, 5],
    [256, 330, 385, 200, 5],
    [256, 250, 165, 135, 4],
    [256, 240, 355, 120, 4],
  ];
  branches.forEach(([x1, y1, x2, y2, lw]) => {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5 + (rnd() - 0.5) * 24, (y1 + y2) * 0.5, x2, y2);
    ctx.stroke();
  });

  const olivePalette = ["#2b3d1e", "#3a4f25", "#4f662d", "#667d37", "#7f9442", "#9cad52"];
  const sakuraPalette = ["#cf7c93", "#df96ab", "#ebb1c2", "#f6ccd8", "#fff0f4", "#c56b84"];
  const palette = kind === "olive" ? olivePalette : sakuraPalette;

  // Draw 46 individual overlapping botanical leaves/petals along the twigs
  for (let i = 0; i < 46; i++) {
    const b = branches[i % branches.length];
    const t = 0.22 + rnd() * 0.78;
    const cx = b[0] + (b[2] - b[0]) * t + (rnd() - 0.5) * 96;
    const cy = b[1] + (b[3] - b[1]) * t + (rnd() - 0.5) * 84;
    const ang = rnd() * Math.PI * 2;
    const len = kind === "olive" ? 36 + rnd() * 34 : 26 + rnd() * 24;
    const wid = kind === "olive" ? len * 0.42 : len * 0.68;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];

    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.5, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit midrib vein
    ctx.strokeStyle =
      kind === "olive" ? "rgba(195,212,118,0.34)" : "rgba(255,248,250,0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.44, 0);
    ctx.lineTo(len * 0.42, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = pool.track(new THREE.CanvasTexture(cvs));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Architectural glass curtain-wall albedo + warm night-office emissive map. */
export function makeGlassFacadeTextures(
  THREE: THREE,
  pool: TexturePool,
  cols: number,
  rows: number,
) {
  const cw = 32;
  const ch = 40;
  const w = cols * cw;
  const h = rows * ch;
  const c = document.createElement("canvas");
  const e = document.createElement("canvas");
  c.width = e.width = w;
  c.height = e.height = h;
  const ctx = c.getContext("2d")!;
  const ectx = e.getContext("2d")!;
  const rnd = seededRandom(909);

  // Dark anodized aluminum mullions
  ctx.fillStyle = "#1d242b";
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = "#000000";
  ectx.fillRect(0, 0, w, h);

  for (let row = 0; row < rows; row++) {
    const floorLitBias = 0.25 + rnd() * 0.45;
    for (let col = 0; col < cols; col++) {
      const px = col * cw + 3;
      const py = row * ch + 4;
      const pw = cw - 6;
      const ph = ch - 8;

      // Sky-reflective glass pane gradient
      const g = ctx.createLinearGradient(px, py, px, py + ph);
      g.addColorStop(0, "#3a4d5c");
      g.addColorStop(0.55, "#24323d");
      g.addColorStop(1, "#18222a");
      ctx.fillStyle = g;
      ctx.fillRect(px, py, pw, ph);

      // Horizontal spandrel louver line
      ctx.fillStyle = "rgba(18,22,26,0.55)";
      ctx.fillRect(px, py + ph * 0.72, pw, 3);

      // Warm lit interior offices (illuminated smoothly as dusk/night falls)
      if (rnd() < floorLitBias) {
        const tone = rnd();
        const eg = ectx.createLinearGradient(px, py, px, py + ph);
        if (tone < 0.62) {
          eg.addColorStop(0, "#ffe4b5");
          eg.addColorStop(1, "#c98b49");
        } else if (tone < 0.85) {
          eg.addColorStop(0, "#d7eef5");
          eg.addColorStop(1, "#6c9cad");
        } else {
          eg.addColorStop(0, "#b8ffbe");
          eg.addColorStop(1, "#3ba360");
        }
        ectx.fillStyle = eg;
        ectx.fillRect(px + 1, py + 1, pw - 2, ph * 0.68);
      }
    }
  }

  const map = pool.track(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = pool.track(new THREE.CanvasTexture(e));
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;

  return { map, emissiveMap };
}

/** Multi-puff soft volumetric cloud sprite texture. */
export function makeCloudPuffTexture(THREE: THREE, pool: TexturePool) {
  const cvs = document.createElement("canvas");
  cvs.width = 512;
  cvs.height = 256;
  const ctx = cvs.getContext("2d")!;
  const puffs = [
    [135, 152, 102],
    [220, 122, 126],
    [308, 128, 118],
    [382, 154, 96],
    [195, 168, 92],
    [282, 165, 96],
  ];
  puffs.forEach(([x, y, r]) => {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, "rgba(255, 245, 232, 0.78)");
    g.addColorStop(0.5, "rgba(246, 212, 192, 0.36)");
    g.addColorStop(1, "rgba(246, 212, 192, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = pool.track(new THREE.CanvasTexture(cvs));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Golden-hour radial sunburst & subtle light rays (inspired by Seijaku). */
export function makeSunFlareTexture(THREE: THREE, pool: TexturePool) {
  const size = 512;
  const cvs = document.createElement("canvas");
  cvs.width = cvs.height = size;
  const ctx = cvs.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;

  const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  core.addColorStop(0, "rgba(255, 252, 236, 1)");
  core.addColorStop(0.16, "rgba(255, 234, 185, 0.72)");
  core.addColorStop(0.42, "rgba(255, 184, 112, 0.24)");
  core.addColorStop(1, "rgba(255, 160, 90, 0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Delicate radial god-rays
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 14; i++) {
    ctx.rotate((Math.PI * 2) / 14);
    const rg = ctx.createLinearGradient(0, 0, size * 0.48, 0);
    rg.addColorStop(0, "rgba(255,244,214,0.34)");
    rg.addColorStop(1, "rgba(255,244,214,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(size * 0.48, -14);
    ctx.lineTo(size * 0.48, 14);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = pool.track(new THREE.CanvasTexture(cvs));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type MonitorScreenKind = "welcome" | "wreck" | "clear" | "grok" | "stash";

/** Ultra-crisp 1280x720 desktop monitor display texture for Eshtiaq's studio room. */
export function makeMonitorScreenTexture(
  THREE: THREE,
  pool: TexturePool,
  kind: MonitorScreenKind,
) {
  const w = 1280;
  const h = 720;
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext("2d")!;

  // Dark studio OS wallpaper base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#0b1014");
  bg.addColorStop(1, "#131c24");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle top menu bar
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, 0, w, 38);
  ctx.fillStyle = "#fffce1";
  ctx.font = "600 16px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("EshtiaqOS · AI Engineering Studio", 24, 25);
  ctx.fillStyle = "#0ae448";
  ctx.font = "500 15px monospace";
  ctx.fillText("● LIVE GITHUB SYNC · DHAKA", w - 280, 25);

  // Inner workspace window frame
  const wx = 44;
  const wy = 62;
  const ww = w - 88;
  const wh = h - 104;
  ctx.fillStyle = "#10161b";
  ctx.strokeStyle = "rgba(255,252,225,0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, 14);
  ctx.fill();
  ctx.stroke();

  // Window traffic dots
  ["#ff5f56", "#ffbd2e", "#27c93f"].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(wx + 24 + i * 20, wy + 22, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  if (kind === "welcome") {
    ctx.fillStyle = "#0ae448";
    ctx.font = "600 20px monospace";
    ctx.fillText("~/eshtiaq_ahmad.py — READY", wx + 44, wy + 98);
    ctx.fillStyle = "#fffce1";
    ctx.font = "600 58px Georgia, serif";
    ctx.fillText("Everything in this studio", wx + 44, wy + 188);
    ctx.fillStyle = "#f2a272";
    ctx.font = "italic 58px Georgia, serif";
    ctx.fillText("was built to ship.", wx + 44, wy + 256);

    const lines = [
      'developer = {',
      '  "name": "Eshtiaq Ahmad",',
      '  "role": "Software Engineering Student @ DIU",',
      '  "focus": ["AI", "3D WebGL", "Agent Systems"],',
      '  "achievements": "AI Builders Congress Top 450 / 1,111"',
      '}',
    ];
    ctx.font = "500 24px monospace";
    lines.forEach((line, idx) => {
      ctx.fillStyle = idx === 0 || idx === 5 ? "#abff84" : "#cfd6d1";
      ctx.fillText(line, wx + 48, wy + 344 + idx * 38);
    });
  } else if (kind === "wreck") {
    const g = ctx.createRadialGradient(wx + 760, wy + 310, 20, wx + 760, wy + 310, 290);
    g.addColorStop(0, "rgba(0,186,226,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(wx, wy, ww, wh);

    // 3D wireframe globe illustration
    ctx.strokeStyle = "rgba(0,186,226,0.34)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx + 790, wy + 310, 210, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(wx + 790, wy + 310, 210, Math.max(18, Math.abs(i) * 56), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(wx + 790, wy + 310, Math.max(24, Math.abs(i) * 62), 210, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    [
      [730, 250], [840, 220], [885, 340], [760, 385], [810, 305], [705, 325],
    ].forEach(([px, py]) => {
      ctx.fillStyle = "#ffcb6b";
      ctx.beginPath();
      ctx.arc(wx + px, wy + py, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#7ee3f7";
    ctx.font = "600 18px monospace";
    ctx.fillText("01 / 04 · THREE.JS · PYTHON · GEOSPATIAL", wx + 44, wy + 104);
    ctx.fillStyle = "#fffce1";
    ctx.font = "600 72px Georgia, serif";
    ctx.fillText("Wreckship", wx + 44, wy + 190);
    ctx.fillStyle = "#bbbaa6";
    ctx.font = "400 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Interactive 3D Maritime Disaster Globe", wx + 44, wy + 242);
    ctx.fillStyle = "#0ae448";
    ctx.font = "700 44px monospace";
    ctx.fillText("22,950+ wrecks", wx + 44, wy + 356);
    ctx.fillStyle = "#7ee3f7";
    ctx.font = "500 22px monospace";
    ctx.fillText("live @ wreckship.me", wx + 44, wy + 520);
  } else if (kind === "clear") {
    ctx.fillStyle = "#abff84";
    ctx.font = "600 18px monospace";
    ctx.fillText("02 / 04 · NEXT.JS 16 · NVIDIA NIM · GEMINI · SUPABASE", wx + 44, wy + 104);
    ctx.fillStyle = "#fffce1";
    ctx.font = "600 72px Georgia, serif";
    ctx.fillText("Clear-Cart", wx + 44, wy + 190);
    ctx.fillStyle = "#bbbaa6";
    ctx.font = "400 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("AI Surplus Food & Market Platform for Bangladesh", wx + 44, wy + 242);

    // Multi-provider pipeline nodes
    const nodes = ["NVIDIA NIM", "→", "Gemini", "→", "Local Safe Fallback"];
    let nx = wx + 44;
    ctx.font = "600 22px monospace";
    nodes.forEach((label) => {
      if (label === "→") {
        ctx.fillStyle = "#0ae448";
        ctx.fillText(label, nx, wy + 352);
        nx += 38;
      } else {
        const bw = ctx.measureText(label).width + 44;
        ctx.fillStyle = "rgba(10, 228, 72, 0.14)";
        ctx.strokeStyle = "#0ae448";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(nx, wy + 316, bw, 56, 28);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fffce1";
        ctx.fillText(label, nx + 22, wy + 352);
        nx += bw + 18;
      }
    });
    ctx.fillStyle = "#abff84";
    ctx.font = "500 22px monospace";
    ctx.fillText("Supabase Row-Level Security · live @ clearcart.live", wx + 44, wy + 520);
  } else if (kind === "grok") {
    ctx.strokeStyle = "rgba(255,135,9,0.16)";
    ctx.lineWidth = 1;
    for (let gx = wx; gx < wx + ww; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, wy + 46);
      ctx.lineTo(gx, wy + wh);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffb366";
    ctx.font = "600 18px monospace";
    ctx.fillText("03 / 04 · AGENT SYSTEMS · ED25519 · STRIPE MPP", wx + 44, wy + 104);
    ctx.fillStyle = "#fffce1";
    ctx.font = "600 72px Georgia, serif";
    ctx.fillText("grok-bot", wx + 44, wy + 190);
    ctx.fillStyle = "#bbbaa6";
    ctx.font = "400 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Verifiable Sandboxed Agent Marketplace in CreateOS", wx + 44, wy + 242);

    ctx.fillStyle = "rgba(255,135,9,0.14)";
    ctx.strokeStyle = "#ff8709";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(wx + 44, wy + 296, 680, 168, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fffce1";
    ctx.font = "500 22px monospace";
    ctx.fillText("✓ Ed25519 JWS OfferManifest verified", wx + 72, wy + 348);
    ctx.fillText("✓ HTTP 402 Stripe MPP payment rail", wx + 72, wy + 392);
    ctx.fillText("✓ Locked-egress Python E2E suite", wx + 72, wy + 436);
  } else {
    ctx.fillStyle = "#f2c98c";
    ctx.font = "600 18px monospace";
    ctx.fillText("04 / 04 · REACT · TYPESCRIPT · MULTI-CURRENCY", wx + 44, wy + 104);
    ctx.fillStyle = "#fffce1";
    ctx.font = "600 72px Georgia, serif";
    ctx.fillText("Stash Saver", wx + 44, wy + 190);
    ctx.fillStyle = "#bbbaa6";
    ctx.font = "400 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("72% Monthly Savings Goal · BDT · USD · INR · SAR", wx + 44, wy + 242);

    const bars = [0.28, 0.46, 0.38, 0.68, 0.54, 0.84, 0.72];
    bars.forEach((b, i) => {
      const bx = wx + 54 + i * 144;
      const bh = b * 220;
      ctx.fillStyle = i === bars.length - 1 ? "#0ae448" : "#2f3d36";
      ctx.beginPath();
      ctx.roundRect(bx, wy + 530 - bh, 96, bh, 12);
      ctx.fill();
    });
  }

  const tex = pool.track(new THREE.CanvasTexture(cvs));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * High-resolution 1024x512 realistic satellite-imagery Earth (modeled after
 * the user's "Satellite Briefing" reference: textured ochre/olive continents,
 * snow-capped mountain ridges, dark bathymetric ocean & inland seas, plus a
 * separate swirling cloud layer texture and elevation bump map).
 */
export function makeSatelliteEarthTextures(THREE: THREE, pool: TexturePool) {
  const w = 1024;
  const h = 512;
  const albedoCvs = document.createElement("canvas");
  const bumpCvs = document.createElement("canvas");
  const cloudCvs = document.createElement("canvas");
  albedoCvs.width = bumpCvs.width = cloudCvs.width = w;
  albedoCvs.height = bumpCvs.height = cloudCvs.height = h;
  const ctx = albedoCvs.getContext("2d")!;
  const bctx = bumpCvs.getContext("2d")!;
  const cctx = cloudCvs.getContext("2d")!;

  const hash = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x: number, y: number, octaves = 5) => {
    let v = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < octaves; i++) {
      v += amp * noise(x * freq, y * freq);
      freq *= 2.05;
      amp *= 0.5;
    }
    return v;
  };

  const img = ctx.createImageData(w, h);
  const bImg = bctx.createImageData(w, h);
  const cImg = cctx.createImageData(w, h);

  for (let py = 0; py < h; py++) {
    const v = py / h;
    const lat = Math.abs(v - 0.5) * 2;
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const ang = u * Math.PI * 2;
      const nx = Math.cos(ang) * 2.2 + 4.0;
      const nz = Math.sin(ang) * 2.2 + 4.0;
      const ny = v * 4.4;

      const elev = fbm(nx + ny * 0.25, nz + ny * 0.85, 5);
      const moisture = fbm(nx * 1.9 + 11.3, nz * 1.9 + ny * 1.4, 4);
      const detail = fbm(nx * 6.5, nz * 6.5 + ny * 5.0, 3);
      const idx = (py * w + px) * 4;

      let r = 10;
      let g = 28;
      let b = 48;
      let bump = 85;

      const seaLevel = 0.485;
      if (elev < seaLevel) {
        const depth = Math.max(0, (seaLevel - elev) / seaLevel);
        r = Math.round(8 + (1 - depth) * 18);
        g = Math.round(22 + (1 - depth) * 44);
        b = Math.round(38 + (1 - depth) * 58);
        bump = 70;
      } else {
        const landH = (elev - seaLevel) / (1 - seaLevel);
        bump = Math.min(255, Math.round(125 + landH * 130));
        if (landH > 0.56 || lat > 0.84) {
          const snow = Math.min(1, (landH - 0.52) * 3.2 + (lat > 0.84 ? 0.6 : 0));
          r = Math.round(128 + snow * 112 + detail * 14);
          g = Math.round(124 + snow * 114 + detail * 12);
          b = Math.round(118 + snow * 118 + detail * 10);
        } else if (moisture < 0.48) {
          r = Math.round(118 + detail * 54 - landH * 16);
          g = Math.round(98 + detail * 42 - landH * 18);
          b = Math.round(68 + detail * 28 - landH * 14);
        } else {
          r = Math.round(48 + detail * 42 + landH * 28);
          g = Math.round(74 + detail * 44 + landH * 18);
          b = Math.round(44 + detail * 22 + landH * 12);
        }
      }

      img.data[idx] = Math.min(255, Math.max(0, r));
      img.data[idx + 1] = Math.min(255, Math.max(0, g));
      img.data[idx + 2] = Math.min(255, Math.max(0, b));
      img.data[idx + 3] = 255;

      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;

      const cw = fbm(nx * 2.4 + 21, nz * 2.4 + ny * 2.2, 4);
      const cloudAlpha = cw > 0.57 ? Math.min(220, Math.round((cw - 0.57) * 620)) : 0;
      cImg.data[idx] = 242;
      cImg.data[idx + 1] = 245;
      cImg.data[idx + 2] = 250;
      cImg.data[idx + 3] = cloudAlpha;
    }
  }

  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  cctx.putImageData(cImg, 0, 0);

  const map = pool.track(new THREE.CanvasTexture(albedoCvs));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = pool.track(new THREE.CanvasTexture(bumpCvs));
  const cloudMap = pool.track(new THREE.CanvasTexture(cloudCvs));
  cloudMap.colorSpace = THREE.SRGBColorSpace;

  return { map, bumpMap, cloudMap };
}

/** SpaceX Falcon 9 inspired panelized metallic fuselage texture with soot & stencil. */
export function makeFalconFuselageTexture(THREE: THREE, pool: TexturePool) {
  const w = 1024;
  const h = 1024;
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext("2d")!;
  const rnd = seededRandom(1404);

  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#f2f3f5");
  base.addColorStop(0.68, "#e6e7ea");
  base.addColorStop(0.88, "#9c9a96");
  base.addColorStop(1, "#45423f");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  for (let y = 64; y < h; y += 96) {
    ctx.fillStyle = "rgba(40,46,54,0.22)";
    ctx.fillRect(0, y, w, 2);
    for (let x = 16; x < w; x += 28) {
      ctx.fillStyle = "rgba(35,40,46,0.28)";
      ctx.fillRect(x, y - 5, 2, 2);
    }
  }

  for (let i = 0; i < 180; i++) {
    const sx = rnd() * w;
    const sh = 140 + rnd() * 240;
    const g = ctx.createLinearGradient(sx, h - sh, sx, h);
    g.addColorStop(0, "rgba(30,28,26,0)");
    g.addColorStop(1, `rgba(28,25,22,${0.08 + rnd() * 0.16})`);
    ctx.fillStyle = g;
    ctx.fillRect(sx, h - sh, 4 + rnd() * 14, sh);
  }

  ctx.fillStyle = "#262b31";
  ctx.fillRect(w * 0.18, 0, 22, h);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.44);
  ctx.fillStyle = "#16202c";
  ctx.font = "800 42px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  "ESHTIAQ".split("").forEach((ch, idx) => {
    ctx.fillText(ch, 0, -140 + idx * 48);
  });
  ctx.restore();

  ctx.fillStyle = "#006a4e";
  ctx.fillRect(w * 0.5 - 32, 94, 64, 38);
  ctx.fillStyle = "#f42a41";
  ctx.beginPath();
  ctx.arc(w * 0.5 - 3, 113, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = pool.track(new THREE.CanvasTexture(cvs));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Textures matching Eshtiaq's signature GitHub README.md workspace room. */
export function makeReadmeRoomTextures(THREE: THREE, pool: TexturePool) {
  const wp = document.createElement("canvas");
  wp.width = wp.height = 512;
  const wctx = wp.getContext("2d")!;
  for (let x = 0; x < 512; x += 32) {
    wctx.fillStyle = (x / 32) % 2 === 0 ? "#172034" : "#1d273f";
    wctx.fillRect(x, 0, 32, 512);
  }
  const wallpaper = pool.track(new THREE.CanvasTexture(wp));
  wallpaper.colorSpace = THREE.SRGBColorSpace;
  wallpaper.wrapS = wallpaper.wrapT = THREE.RepeatWrapping;
  wallpaper.repeat.set(6, 2);

  const pl = document.createElement("canvas");
  pl.width = 1024;
  pl.height = 192;
  const pctx = pl.getContext("2d")!;
  pctx.fillStyle = "#d8ceb9";
  pctx.fillRect(0, 0, pl.width, pl.height);
  pctx.strokeStyle = "#181d29";
  pctx.lineWidth = 18;
  pctx.strokeRect(9, 9, pl.width - 18, pl.height - 18);
  pctx.fillStyle = "#181d29";
  pctx.font = "700 84px 'JetBrains Mono', monospace";
  pctx.textAlign = "center";
  pctx.textBaseline = "middle";
  pctx.fillText("ESHTIAQ AHMAD", pl.width / 2, pl.height / 2 + 4);
  const namePlaque = pool.track(new THREE.CanvasTexture(pl));
  namePlaque.colorSpace = THREE.SRGBColorSpace;
  namePlaque.anisotropy = 4;

  const cl = document.createElement("canvas");
  cl.width = cl.height = 512;
  const cctx = cl.getContext("2d")!;
  // Soft matte cream clock face (never blows out!)
  cctx.fillStyle = "#d9d0be";
  cctx.beginPath();
  cctx.arc(256, 256, 240, 0, Math.PI * 2);
  cctx.fill();
  cctx.strokeStyle = "#1c2230";
  cctx.lineWidth = 24;
  cctx.stroke();

  // 12 crisp hour tick marks around the dial
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 3 === 0;
    const r1 = isMajor ? 176 : 194;
    const r2 = 218;
    cctx.strokeStyle = "#1c2230";
    cctx.lineWidth = isMajor ? 10 : 5;
    cctx.lineCap = "round";
    cctx.beginPath();
    cctx.moveTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    cctx.lineTo(256 + Math.cos(a) * r2, 256 + Math.sin(a) * r2);
    cctx.stroke();
  }

  // Hour hand, minute hand, and red second hand + center brass pin
  cctx.strokeStyle = "#141923";
  cctx.lineWidth = 14;
  cctx.lineCap = "round";
  cctx.beginPath();
  cctx.moveTo(256, 256);
  cctx.lineTo(256 - 92, 256 - 46);
  cctx.stroke();

  cctx.lineWidth = 9;
  cctx.beginPath();
  cctx.moveTo(256, 256);
  cctx.lineTo(256 + 132, 256 - 78);
  cctx.stroke();

  cctx.strokeStyle = "#c44536";
  cctx.lineWidth = 4;
  cctx.beginPath();
  cctx.moveTo(256, 256);
  cctx.lineTo(256 + 44, 256 + 136);
  cctx.stroke();

  cctx.fillStyle = "#1c2230";
  cctx.beginPath();
  cctx.arc(256, 256, 14, 0, Math.PI * 2);
  cctx.fill();
  const wallClock = pool.track(new THREE.CanvasTexture(cl));
  wallClock.colorSpace = THREE.SRGBColorSpace;
  wallClock.anisotropy = 4;

  const lp = document.createElement("canvas");
  lp.width = 512;
  lp.height = 320;
  const lctx = lp.getContext("2d")!;
  lctx.fillStyle = "#141d2e";
  lctx.fillRect(0, 0, 512, 320);
  const bars: Array<[number, number, string]> = [
    [34, 150, "#63b3ed"],
    [54, 210, "#9ae6b4"],
    [54, 130, "#fbd38d"],
    [34, 180, "#a0aec0"],
    [54, 240, "#68d391"],
    [34, 120, "#63b3ed"],
    [54, 190, "#f6ad55"],
  ];
  bars.forEach(([x, len, col], i) => {
    lctx.fillStyle = col;
    lctx.fillRect(x, 38 + i * 34, len, 14);
  });
  const laptopScreen = pool.track(new THREE.CanvasTexture(lp));
  laptopScreen.colorSpace = THREE.SRGBColorSpace;

  return { wallpaper, namePlaque, wallClock, laptopScreen };
}

export type CarouselSlide = {
  id: string;
  title: string;
  tag: string;
  description: string;
  accent: string;
  liveUrl?: string;
  sourceUrl: string;
  metric: string;
};

/**
 * Dynamic horizontal left-to-right project carousel painted directly onto the
 * 3D studio monitor CanvasTexture. Smoothly slides cards horizontally as the
 * user scrolls inside the room, and highlights the active clickable card!
 */
export function createMonitorCarouselRenderer(
  THREE: THREE,
  pool: TexturePool,
  slides: CarouselSlide[],
) {
  const w = 1280;
  const h = 720;
  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext("2d")!;
  const texture = pool.track(new THREE.CanvasTexture(cvs));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  let lastKey = "";

  const render = (slidePos: number, hovered: boolean) => {
    const quantized = Math.round(slidePos * 60) / 60;
    const key = `${quantized}:${hovered ? 1 : 0}:${slides.length}`;
    if (key === lastKey) return;
    lastKey = key;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#0b1320");
    bg.addColorStop(1, "#121e31");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = "#f4ebd7";
    ctx.font = "600 18px 'JetBrains Mono', monospace";
    ctx.fillText("ESHTIAQ_STUDIO // LIVE GITHUB PROJECTS", 28, 30);

    const activeIdx = Math.max(0, Math.min(slides.length - 1, Math.round(slidePos)));
    ctx.fillStyle = "#0ae448";
    ctx.textAlign = "right";
    ctx.fillText(
      `${String(activeIdx + 1).padStart(2, "0")} / ${String(Math.max(1, slides.length)).padStart(2, "0")} · SCROLL L→R`,
      w - 28,
      30,
    );
    ctx.textAlign = "left";

    const cardW = 860;
    const cardH = 490;
    const gap = 80;
    const stride = cardW + gap;
    const centerX = (w - cardW) / 2;
    const cardY = 104;

    slides.forEach((slide, i) => {
      const offset = (i - slidePos) * stride;
      const x = centerX + offset;
      if (x + cardW < -60 || x > w + 60) return;

      const dist = Math.abs(i - slidePos);
      const alpha = Math.max(0.28, 1 - dist * 0.65);

      ctx.save();
      ctx.globalAlpha = alpha;

      ctx.fillStyle = "#101a2a";
      ctx.strokeStyle = dist < 0.35 ? (hovered ? "#abff84" : slide.accent) : "rgba(255,252,225,0.16)";
      ctx.lineWidth = dist < 0.35 ? 3.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.stroke();

      const glow = ctx.createRadialGradient(x + cardW - 120, cardY + 90, 10, x + cardW - 120, cardY + 90, 220);
      glow.addColorStop(0, `${slide.accent}33`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x, cardY, cardW, cardH);

      ctx.font = "600 15px monospace";
      const pillW = Math.min(cardW - 84, ctx.measureText(slide.tag).width + 44);
      ctx.fillStyle = `${slide.accent}24`;
      ctx.strokeStyle = slide.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x + 42, cardY + 38, pillW, 34, 17);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f4ebd7";
      ctx.fillText(slide.tag.slice(0, 48), x + 60, cardY + 60);

      ctx.fillStyle = "#fffce1";
      ctx.font = "600 54px Georgia, serif";
      ctx.fillText(slide.title.slice(0, 28), x + 42, cardY + 148);

      ctx.fillStyle = slide.accent;
      ctx.font = "700 22px monospace";
      ctx.fillText(slide.metric.slice(0, 46), x + 42, cardY + 202);

      ctx.fillStyle = "#cfd8e3";
      ctx.font = "400 23px -apple-system, BlinkMacSystemFont, sans-serif";
      const words = slide.description.split(/\s+/);
      let line = "";
      let ly = cardY + 266;
      let linesDrawn = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > cardW - 88) {
          ctx.fillText(line, x + 42, ly);
          line = word;
          ly += 34;
          linesDrawn++;
          if (linesDrawn >= 3) break;
        } else {
          line = test;
        }
      }
      if (linesDrawn < 3 && line) ctx.fillText(line, x + 42, ly);

      const ctaLabel = slide.liveUrl ? "CLICK MONITOR TO OPEN LIVE APP ↗" : "CLICK MONITOR TO VIEW SOURCE ↗";
      ctx.fillStyle = hovered && dist < 0.35 ? "#abff84" : "#0ae448";
      ctx.beginPath();
      ctx.roundRect(x + 42, cardY + cardH - 82, 430, 48, 24);
      ctx.fill();
      ctx.fillStyle = "#06140b";
      ctx.font = "700 17px monospace";
      ctx.fillText(ctaLabel, x + 68, cardY + cardH - 52);

      ctx.restore();
    });

    const dotY = h - 54;
    const totalW = slides.length * 26;
    const startX = (w - totalW) / 2;
    slides.forEach((_, i) => {
      const active = i === activeIdx;
      ctx.fillStyle = active ? "#0ae448" : "rgba(255,252,225,0.28)";
      ctx.beginPath();
      ctx.roundRect(startX + i * 26, dotY, active ? 20 : 8, 8, 4);
      ctx.fill();
    });

    texture.needsUpdate = true;
  };

  render(0, false);
  return { texture, render };
}
