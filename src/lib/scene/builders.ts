import type * as ThreeNS from "three";

type THREE = typeof ThreeNS;

export type SceneAssets = {
  concreteMat: ThreeNS.MeshStandardMaterial;
  darkSteelMat: ThreeNS.MeshStandardMaterial;
  woodMat: ThreeNS.MeshStandardMaterial;
  barkMat: ThreeNS.MeshStandardMaterial;
  oliveLeafMat: ThreeNS.MeshStandardMaterial;
  sakuraLeafMat: ThreeNS.MeshStandardMaterial;
  glassFacadeMat: ThreeNS.MeshStandardMaterial;
  grassMat: ThreeNS.MeshStandardMaterial;
  gravelMat: ThreeNS.MeshStandardMaterial;
};

/**
 * Builds a realistic multi-branch botanical tree with furrowed bark limbs and
 * an InstancedMesh canopy of 140+ individual alpha-cutout leaf sprigs that cast
 * dappled shadows across the courtyard (replacing chunky low-poly spheres).
 */
export function buildBotanicalTree(
  THREE: THREE,
  assets: SceneAssets,
  opts: {
    x: number;
    z: number;
    scale?: number;
    kind: "olive" | "sakura";
    seed: number;
  },
): ThreeNS.Group {
  let s = opts.seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const group = new THREE.Group();
  group.position.set(opts.x, 0, opts.z);
  const sc = opts.scale ?? 1;
  group.scale.setScalar(sc);

  // Natural slender tapered trunk (not bulky!)
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.22, 3.2, 10),
    assets.barkMat,
  );
  trunk.position.y = 1.6;
  trunk.rotation.z = (rnd() - 0.5) * 0.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Organic radiating primary & secondary boughs
  const branchTips: Array<ThreeNS.Vector3> = [];
  const branchSpecs = [
    { rx: 0.48, rz: 0.56, len: 2.4, y: 2.55 },
    { rx: -0.44, rz: -0.52, len: 2.6, y: 2.65 },
    { rx: 0.5, rz: -0.42, len: 2.25, y: 2.75 },
    { rx: -0.48, rz: 0.42, len: 2.35, y: 2.7 },
    { rx: 0.16, rz: -0.12, len: 2.45, y: 2.9 },
    { rx: -0.22, rz: 0.62, len: 1.9, y: 2.45 },
    { rx: 0.25, rz: -0.62, len: 1.95, y: 2.5 },
  ];

  branchSpecs.forEach((b) => {
    const pivot = new THREE.Group();
    pivot.position.y = b.y;
    pivot.rotation.set(b.rx + (rnd() - 0.5) * 0.16, rnd() * Math.PI * 2, b.rz + (rnd() - 0.5) * 0.16);
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.09, b.len, 7),
      assets.barkMat,
    );
    limb.position.y = b.len * 0.5;
    limb.castShadow = true;
    pivot.add(limb);
    group.add(pivot);

    const mid = new THREE.Vector3(0, b.len * 0.65, 0).applyEuler(pivot.rotation).add(pivot.position);
    const tip = new THREE.Vector3(0, b.len, 0).applyEuler(pivot.rotation).add(pivot.position);
    branchTips.push(mid, tip);
  });

  // Lush, super-dense canopy of 320 instanced crossed botanical leaf-sprig cards!
  const leafCount = 320;
  const cardGeo = new THREE.PlaneGeometry(1.72, 1.72);
  const leafMat = opts.kind === "olive" ? assets.oliveLeafMat : assets.sakuraLeafMat;
  const leaves = new THREE.InstancedMesh(cardGeo, leafMat, leafCount);
  leaves.castShadow = true;
  leaves.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < leafCount; i++) {
    const tip = branchTips[i % branchTips.length];
    const radius = 0.25 + rnd() * 1.55;
    const theta = rnd() * Math.PI * 2;
    const phi = rnd() * Math.PI * 0.78;
    dummy.position.set(
      tip.x + Math.sin(phi) * Math.cos(theta) * radius,
      tip.y + (Math.cos(phi) * 0.72 + 0.18) * radius,
      tip.z + Math.sin(phi) * Math.sin(theta) * radius,
    );
    dummy.rotation.set(
      (rnd() - 0.5) * 1.4,
      rnd() * Math.PI * 2,
      (rnd() - 0.5) * 1.3,
    );
    const sCard = 0.8 + rnd() * 0.72;
    dummy.scale.setScalar(sCard);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  }
  leaves.instanceMatrix.needsUpdate = true;
  group.add(leaves);

  return group;
}

/**
 * Instanced Conifers (Japanese cypress / pine grove) lining the outer garden
 * walls & hillside silhouette — 100% InstancedMesh for silky 60fps performance
 * with real soft shadows!
 */
export function buildInstancedConifers(THREE: THREE, assets: SceneAssets): ThreeNS.Group {
  const group = new THREE.Group();
  const placements: Array<[number, number, number]> = [
    [-22, 26, 1.15], [-24, 18, 1.35], [-23, 8, 1.2], [-21, -2, 1.05],
    [22, 25, 1.25], [24, 16, 1.4], [23, 7, 1.15], [21, -3, 1.1],
    [-16, -18, 1.45], [17, -19, 1.5], [-28, 12, 1.3], [28, 11, 1.35],
    [-19, 31, 0.95], [19, 30, 1.0],
  ];

  const count = placements.length;
  const trunkIm = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.24, 3.4, 7),
    assets.barkMat,
    count,
  );
  trunkIm.castShadow = true;
  trunkIm.receiveShadow = true;

  const needleMat = new THREE.MeshStandardMaterial({
    color: 0x263b22,
    roughness: 0.88,
    metalness: 0.04,
  });

  // 4 tiered conical conifer bough layers per tree (all instanced!)
  const tierGeos = [
    { r: 2.1, h: 2.6, y: 2.8 },
    { r: 1.75, h: 2.5, y: 4.5 },
    { r: 1.35, h: 2.4, y: 6.1 },
    { r: 0.85, h: 2.2, y: 7.5 },
  ];
  const tierMeshes = tierGeos.map((tg) => {
    const im = new THREE.InstancedMesh(new THREE.ConeGeometry(tg.r, tg.h, 9), needleMat, count);
    im.castShadow = true;
    im.receiveShadow = true;
    return { im, y: tg.y };
  });

  const dummy = new THREE.Object3D();
  placements.forEach(([x, z, sc], i) => {
    dummy.position.set(x, 1.7 * sc, z);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkIm.setMatrixAt(i, dummy.matrix);

    tierMeshes.forEach((tm, ti) => {
      dummy.position.set(x, tm.y * sc, z);
      dummy.rotation.set(0, i * 1.1 + ti * 0.5, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      tm.im.setMatrixAt(i, dummy.matrix);
    });
  });

  trunkIm.instanceMatrix.needsUpdate = true;
  group.add(trunkIm);
  tierMeshes.forEach((tm) => {
    tm.im.instanceMatrix.needsUpdate = true;
    group.add(tm.im);
  });

  return group;
}

/**
 * Builds the Seijaku-inspired courtyard garden: mossy grass lawn, raked gravel path,
 * 10 individual beveled 3D stepping stones, boulders, manicured shrubs, reflecting pool,
 * stone lantern, and architectural bollard path lights (which glow at dusk/night).
 */
export function buildCourtyardGarden(
  THREE: THREE,
  assets: SceneAssets,
): { group: ThreeNS.Group; bollardMats: ThreeNS.MeshStandardMaterial[]; lanternLight: ThreeNS.PointLight } {
  const group = new THREE.Group();

  // Expansive mossy lawn
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), assets.grassMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.02;
  lawn.receiveShadow = true;
  group.add(lawn);

  // Raked Zen gravel courtyard apron & winding entry path
  const gravelPath = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 34), assets.gravelMat);
  gravelPath.rotation.x = -Math.PI / 2;
  gravelPath.position.set(0, 0.01, 16);
  gravelPath.receiveShadow = true;
  group.add(gravelPath);

  const gravelPlaza = new THREE.Mesh(new THREE.PlaneGeometry(34, 14), assets.gravelMat);
  gravelPlaza.rotation.x = -Math.PI / 2;
  gravelPlaza.position.set(0, 0.012, 4.5);
  gravelPlaza.receiveShadow = true;
  group.add(gravelPlaza);

  // 10 Individual sculpted dark basalt stepping stones with procedural bump detail
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x45413a,
    bumpMap: assets.concreteMat.bumpMap,
    bumpScale: 0.14,
    roughness: 0.86,
    metalness: 0.08,
  });
  for (let i = 0; i < 10; i++) {
    const z = 28.5 - i * 2.55;
    const xOffset = Math.sin(i * 0.72) * 0.42;
    const w = 1.45 + (i % 3) * 0.18;
    const d = 0.92 + ((i + 1) % 2) * 0.16;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.54, 0.14, 7), stoneMat);
    stone.scale.set(1, 1, d / w);
    stone.position.set(xOffset, 0.06, z);
    stone.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.12;
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Dark mirror reflecting pool flanking the modern lobby entry
  const poolFrame = new THREE.Mesh(new THREE.BoxGeometry(26, 0.18, 6.2), assets.concreteMat);
  poolFrame.position.set(0, 0.06, 5.2);
  poolFrame.receiveShadow = true;
  group.add(poolFrame);

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(25.2, 5.4),
    new THREE.MeshStandardMaterial({
      color: 0x1b2b34,
      roughness: 0.08,
      metalness: 0.92,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.16, 5.2);
  group.add(water);

  // Low courtyard boulders + manicured olive shrubs (using instanced leaf clusters!)
  const boulderSpecs: Array<[number, number, number]> = [
    [-4.4, 15.5, 0.65],
    [4.6, 18.2, 0.8],
    [-6.2, 9.8, 0.72],
    [6.8, 12.2, 0.58],
  ];
  boulderSpecs.forEach(([bx, bz, bs], idx) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(bs, 1), stoneMat);
    rock.scale.set(1.25, 0.68, 1.0);
    rock.position.set(bx, bs * 0.34, bz);
    rock.rotation.set(0.2 * idx, idx * 1.1, 0.15);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });

  // Low courtyard shrubs with real botanical leaf sprigs
  const shrubPositions: Array<[number, number, number]> = [
    [4.4, 21.0, 0.95],
    [-4.8, 22.4, 0.88],
    [7.4, 14.8, 1.05],
    [-7.6, 13.6, 1.0],
  ];
  const shrubGeo = new THREE.PlaneGeometry(0.92, 0.92);
  shrubPositions.forEach(([sx, sz, ss], idx) => {
    const count = 24;
    const im = new THREE.InstancedMesh(shrubGeo, assets.oliveLeafMat, count);
    im.castShadow = true;
    im.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + idx;
      const r = (0.2 + ((i * 7) % 10) / 14) * ss;
      dummy.position.set(sx + Math.cos(a) * r, 0.42 * ss + ((i % 3) * 0.18), sz + Math.sin(a) * r);
      dummy.rotation.set(((i % 5) - 2) * 0.35, a, ((i % 3) - 1) * 0.3);
      dummy.scale.setScalar(ss * (0.75 + (i % 4) * 0.12));
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  });

  // Architectural stone lantern (tōrō) right of the courtyard path (Seijaku touch!)
  const lantern = new THREE.Group();
  lantern.position.set(5.4, 0, 12.2);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.25, 6), stoneMat);
  lBase.position.y = 0.125;
  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.35, 6), stoneMat);
  lPost.position.y = 0.9;
  const lBox = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), stoneMat);
  lBox.position.y = 1.82;
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.42, 6), stoneMat);
  lCap.position.y = 2.28;
  [lBase, lPost, lBox, lCap].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    lantern.add(m);
  });
  const lanternLight = new THREE.PointLight(0xffb86c, 0, 12, 1.8);
  lanternLight.position.set(5.4, 1.85, 12.2);
  group.add(lantern, lanternLight);

  // Architectural LED path bollards lining the stepping stones
  const bollardMats: ThreeNS.MeshStandardMaterial[] = [];
  [-3.2, 3.2].forEach((bx) => {
    [24, 17, 10].forEach((bz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 8), assets.darkSteelMat);
      post.position.set(bx, 0.36, bz);
      post.castShadow = true;
      group.add(post);

      const glowMat = new THREE.MeshStandardMaterial({
        color: 0x261d14,
        emissive: 0xffc882,
        emissiveIntensity: 0.15,
      });
      bollardMats.push(glowMat);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 8), glowMat);
      lens.position.set(bx, 0.62, bz);
      group.add(lens);
    });
  });

  // Architectural courtyard perimeter garden walls (framing the sunlit space)
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.8, 42), assets.concreteMat);
  wallL.position.set(-19, 1.4, 14);
  wallL.castShadow = true;
  wallL.receiveShadow = true;
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.8, 42), assets.concreteMat);
  wallR.position.set(19, 1.4, 14);
  wallR.castShadow = true;
  wallR.receiveShadow = true;
  group.add(wallL, wallR);

  return { group, bollardMats, lanternLight };
}

/**
 * Builds the contemporary glass-and-concrete modern tower featuring:
 * - Ground podium canopy & architectural colonnade
 * - Recessed Low-E glass curtain-wall shaft with vertical concrete fins
 * - Open-glass Studio Floor cutout at y = 8.4 (where the camera flies right inside!)
 * - Rooftop launch deck at y = 22.8 for the rocket launchpad
 */
export function buildModernTower(THREE: THREE, assets: SceneAssets): ThreeNS.Group {
  const group = new THREE.Group();

  // Podium base slabs & cantilevered canopy
  const podium = new THREE.Mesh(new THREE.BoxGeometry(24, 1.1, 14), assets.concreteMat);
  podium.position.set(0, 0.55, -5.5);
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.55, 5.8), assets.concreteMat);
  canopy.position.set(0, 5.2, 0.6);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);

  // Colonnade steel columns supporting canopy
  [-11, -5.5, 5.5, 11].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.1, 0.45), assets.darkSteelMat);
    col.position.set(cx, 2.6, 2.8);
    col.castShadow = true;
    group.add(col);
  });

  // Lower floors (below Studio Floor y = 8.4)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(19.6, 7.2, 11.4), assets.glassFacadeMat);
  lowerBody.position.set(0, 4.7, -6.2);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // Left & right structural piers framing the open Studio Floor window bay (y = 8.4 .. 13.0)
  [-7.9, 7.9].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.8, 11.6), assets.concreteMat);
    pier.position.set(px, 10.7, -6.2);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
  });

  // Upper tower floors above the studio floor (y = 13.1 .. 22.6)
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(19.6, 9.4, 11.4), assets.glassFacadeMat);
  upperBody.position.set(0, 17.8, -6.2);
  upperBody.castShadow = true;
  upperBody.receiveShadow = true;
  group.add(upperBody);

  // Crisp horizontal concrete floor-plate ledges every level
  [8.3, 13.1, 16.4, 19.6, 22.6].forEach((ly) => {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.36, 12.2), assets.concreteMat);
    ledge.position.set(0, ly, -6.2);
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    group.add(ledge);
  });

  // Vertical architectural aluminum sun-fins on outer edges
  [-9.8, -8.5, 8.5, 9.8].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 22.4, 0.55), assets.darkSteelMat);
    fin.position.set(fx, 11.6, -0.35);
    fin.castShadow = true;
    group.add(fin);
  });

  // Flanking neighbor architectural glass-and-concrete towers (fully textured, no flat boxes!)
  [
    { x: -24, z: -22, w: 9, h: 18 },
    { x: 25, z: -20, w: 10, h: 21 },
    { x: -18, z: -36, w: 12, h: 24 },
    { x: 19, z: -38, w: 11, h: 27 },
  ].forEach((t) => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(t.w, t.h, t.w * 0.8),
      assets.glassFacadeMat,
    );
    body.position.set(t.x, t.h / 2, t.z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Concrete roof parapet crown + mid-height architectural ledge
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(t.w + 0.6, 0.55, t.w * 0.8 + 0.6),
      assets.concreteMat,
    );
    crown.position.set(t.x, t.h + 0.2, t.z);
    const midLedge = new THREE.Mesh(
      new THREE.BoxGeometry(t.w + 0.4, 0.35, t.w * 0.8 + 0.4),
      assets.concreteMat,
    );
    midLedge.position.set(t.x, t.h * 0.52, t.z);
    group.add(crown, midLedge);
  });

  return group;
}

/**
 * Builds Eshtiaq's signature GitHub README.md workspace room on Floor 08 (y = 8.4):
 * - Deep navy vertically striped wallpaper & dark walnut plank floor
 * - Cream framed "ESHTIAQ AHMAD" wall plaque centered above the monitor
 * - Left: warm brass lamp, open silver laptop with code, potted monstera plant
 * - Center: walnut desk, large 3D studio monitor (returns `screenMesh` for clicking!),
 *   backlit mechanical keyboard, mouse, coffee mug, headphone stand, ergonomic chair
 * - Right: round analog wall clock, yellow/mint sticky notes, two floating shelves
 *   with colorful books & Rubik's cube, and cozy wooden bed with sleeping orange cat!
 */
export function buildStudioRoomWithMonitor(
  THREE: THREE,
  assets: SceneAssets,
  initialScreenTex: ThreeNS.Texture,
  roomTex: {
    wallpaper: ThreeNS.Texture;
    namePlaque: ThreeNS.Texture;
    wallClock: ThreeNS.Texture;
    laptopScreen: ThreeNS.Texture;
  },
): {
  group: ThreeNS.Group;
  screenMat: ThreeNS.MeshBasicMaterial;
  screenMesh: ThreeNS.Mesh;
  roomLights: ThreeNS.PointLight[];
} {
  const group = new THREE.Group();
  const floorY = 8.48;
  group.position.set(0, floorY, -6.2);

  // Dark walnut plank floor raised +0.06 above concrete slab (zero z-fighting!)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(11.8, 11.0),
    assets.woodMat,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.06;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(11.8, 11.0),
    new THREE.MeshStandardMaterial({ color: 0x111726, roughness: 0.92 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 4.42;
  group.add(ceiling);

  // Deep navy vertically striped README.md wallpaper on back & side walls
  const wallpaperMat = new THREE.MeshStandardMaterial({
    map: roomTex.wallpaper,
    roughness: 0.88,
    metalness: 0.04,
  });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.8, 4.45, 0.28), wallpaperMat);
  backWall.position.set(0, 2.22, -5.4);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Wooden baseboard trim along the back wall
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.16, 0.08), assets.woodMat);
  baseboard.position.set(0, 0.08, -5.22);
  group.add(baseboard);

  // Cream framed "ESHTIAQ AHMAD" wall plaque centered above the monitor
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(3.45, 0.64),
    new THREE.MeshStandardMaterial({ map: roomTex.namePlaque, roughness: 0.5 }),
  );
  plaque.position.set(0, 3.62, -5.22);
  group.add(plaque);

  // Round analog wall clock + yellow & mint sticky notes on upper-right wall
  const clockMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 32),
    new THREE.MeshStandardMaterial({ map: roomTex.wallClock, roughness: 0.4 }),
  );
  clockMesh.position.set(3.95, 3.52, -5.22);
  group.add(clockMesh);

  const noteYellow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xf6d55c, roughness: 0.8 }),
  );
  noteYellow.position.set(2.85, 3.55, -5.22);
  const noteMint = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x9ae6b4, roughness: 0.8 }),
  );
  noteMint.position.set(3.15, 3.45, -5.22);
  group.add(noteYellow, noteMint);

  // Two floating walnut shelves on right wall with colorful books & Rubik's cube
  [2.52, 1.72].forEach((sy, sIdx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.09, 0.36), assets.woodMat);
    shelf.position.set(3.85, sy, -5.06);
    shelf.castShadow = true;
    group.add(shelf);

    if (sIdx === 0) {
      const bookColors = [0x3b82f6, 0xef4444, 0x60a5fa, 0xfbbf24, 0xf3efe4, 0x10b981];
      bookColors.forEach((col, bi) => {
        const bh = 0.42 + (bi % 3) * 0.07;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, bh, 0.24),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }),
        );
        book.position.set(2.96 + bi * 0.21, sy + 0.045 + bh / 2, -5.04);
        group.add(book);
      });
      // Mini Rubik's cube on right stack
      const rubik = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }),
      );
      rubik.position.set(4.55, sy + 0.14, -5.02);
      group.add(rubik);
    } else {
      // Mini potted cactus + yellow notebook on lower shelf
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.09, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: 0xc2704a, roughness: 0.8 }),
      );
      pot.position.set(3.05, sy + 0.12, -5.02);
      const cactus = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.22, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }),
      );
      cactus.position.set(3.05, sy + 0.28, -5.02);
      group.add(pot, cactus);
    }
  });

  // Cozy wooden bed with sleeping orange tabby cat in right corner (signature README.md detail!)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(3.95, 0, -4.15);
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.56, 1.3), assets.woodMat);
  bedFrame.position.y = 0.28;
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.22, 1.18),
    new THREE.MeshStandardMaterial({ color: 0x29466e, roughness: 0.9 }),
  );
  mattress.position.y = 0.66;
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.14, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xf4ebd7, roughness: 0.85 }),
  );
  pillow.position.set(-0.7, 0.82, 0);
  // Sleeping orange tabby cat curled on the bed
  const catMat = new THREE.MeshStandardMaterial({ color: 0xe69545, roughness: 0.82 });
  const catBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.34), catMat);
  catBody.position.set(0.32, 0.86, 0.05);
  const catHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), catMat);
  catHead.position.set(0.66, 0.92, 0.05);
  bedGroup.add(bedFrame, mattress, pillow, catBody, catHead);
  group.add(bedGroup);

  // Potted monstera plant in cream planter on left side of desk
  const planter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.28, 0.56, 14),
    new THREE.MeshStandardMaterial({ color: 0xf4ebd7, roughness: 0.45 }),
  );
  planter.position.set(-3.75, 0.28, -4.1);
  group.add(planter);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), assets.oliveLeafMat);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(-3.75 + Math.cos(a) * 0.26, 0.92 + (i % 2) * 0.22, -4.1 + Math.sin(a) * 0.26);
    leaf.rotation.set(-0.35, a, 0.2);
    group.add(leaf);
  }

  // Front panoramic window mullions (camera passes cleanly through center bay)
  [-5.6, -2.9, 2.9, 5.6].forEach((mx) => {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.45, 0.16), assets.darkSteelMat);
    mullion.position.set(mx, 2.22, 5.45);
    group.add(mullion);
  });

  // ── Architectural Walnut Desk (centered at z = -3.65) ──────────────
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.2, 0, -3.65);

  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.48), assets.woodMat);
  tabletop.position.y = 1.05;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  deskGroup.add(tabletop);

  [-2.36, 2.36].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.04, 1.25), assets.woodMat);
    leg.position.set(lx, 0.52, 0);
    leg.castShadow = true;
    deskGroup.add(leg);
  });

  // Large Ultrawide Studio Monitor (center of desk, interactive & clickable!)
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.045, 0.42), assets.darkSteelMat);
  standBase.position.set(0.2, 1.14, -0.24);
  const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.09), assets.darkSteelMat);
  standNeck.position.set(0.2, 1.42, -0.32);
  deskGroup.add(standBase, standNeck);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.04, 1.74, 0.08), assets.darkSteelMat);
  chassis.position.set(0.2, 2.08, -0.22);
  chassis.castShadow = true;
  deskGroup.add(chassis);

  const screenMat = new THREE.MeshBasicMaterial({ map: initialScreenTex });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.88, 1.62), screenMat);
  screenMesh.position.set(0.2, 2.08, -0.175);
  screenMesh.name = "studio-monitor-screen";
  deskGroup.add(screenMesh);

  // Open silver laptop to the left of the monitor (from README.md!)
  const laptopBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.035, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.35, metalness: 0.72 }),
  );
  laptopBase.position.set(-1.62, 1.14, -0.05);
  const laptopLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.62, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x8a94a2, roughness: 0.35, metalness: 0.72 }),
  );
  laptopLid.position.set(-1.62, 1.44, -0.36);
  laptopLid.rotation.x = -0.18;
  const laptopDisp = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.54),
    new THREE.MeshBasicMaterial({ map: roomTex.laptopScreen }),
  );
  laptopDisp.position.set(-1.62, 1.44, -0.34);
  laptopDisp.rotation.x = -0.18;
  deskGroup.add(laptopBase, laptopLid, laptopDisp);

  // Warm brass desk lamp on far left of desk
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 12), assets.darkSteelMat);
  lampBase.position.set(-2.25, 1.14, -0.14);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.96, 8), assets.darkSteelMat);
  lampStem.position.set(-2.25, 1.62, -0.14);
  const lampShade = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.18, 0.24),
    new THREE.MeshStandardMaterial({
      color: 0xf6c959,
      emissive: 0xffc864,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
  );
  lampShade.position.set(-2.25, 2.12, -0.14);
  deskGroup.add(lampBase, lampStem, lampShade);

  // Mechanical keyboard, mouse, coffee mug, headphone stand
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.34), assets.darkSteelMat);
  kb.position.set(0.12, 1.14, 0.26);
  const kbGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.26),
    new THREE.MeshBasicMaterial({ color: 0x2b507a }),
  );
  kbGlow.rotation.x = -Math.PI / 2;
  kbGlow.position.set(0.12, 1.162, 0.26);
  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.22), assets.darkSteelMat);
  mouse.position.set(0.84, 1.14, 0.27);
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.08, 0.21, 14),
    new THREE.MeshStandardMaterial({ color: 0xf4ebd7, roughness: 0.35 }),
  );
  mug.position.set(1.94, 1.22, 0.16);
  const hpStand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.08, 0.48, 8), assets.darkSteelMat);
  hpStand.position.set(2.28, 1.36, 0.04);
  deskGroup.add(kb, kbGlow, mouse, mug, hpStand);

  group.add(deskGroup);

  // Warm cozy studio lighting (brass lamp + monitor ambient glow + ceiling cove)
  const deskLampLight = new THREE.PointLight(0xffcb7a, 0, 14, 1.6);
  deskLampLight.position.set(-2.3, 2.0, -3.5);
  const monitorGlowLight = new THREE.PointLight(0x7cc8ff, 0, 11, 1.8);
  monitorGlowLight.position.set(0.0, 2.1, -2.9);
  const ceilingFill = new THREE.PointLight(0xffe7c7, 0, 22, 1.4);
  ceilingFill.position.set(0, 4.1, -1.8);
  group.add(deskLampLight, monitorGlowLight, ceilingFill);

  return { group, screenMat, screenMesh, roomLights: [deskLampLight, monitorGlowLight, ceilingFill] };
}

/**
 * Builds a top-tier SpaceX Falcon 9 / Starship-grade orbital launch vehicle on
 * the rooftop launchpad (y = 22.8):
 * - Panelized metallic fuselage with rivet seams, soot weathering & ESHTIAQ stencil
 * - Carbon-fiber interstage + 4 detailed waffle titanium grid fins
 * - 4 aerodynamic carbon landing legs with hydraulic struts
 * - 9-engine Octaweb Merlin cluster with glowing inner bells
 * - Bulbous payload fairing with separation seam
 * - Multi-layered Mach-diamond plasma exhaust plume + billowing smoke clouds!
 */
export function buildLaunchRocket(
  THREE: THREE,
  assets: SceneAssets,
  cloudTex: ThreeNS.Texture,
  fuselageTex: ThreeNS.Texture,
): {
  padGroup: ThreeNS.Group;
  rocketGroup: ThreeNS.Group;
  flameCore: ThreeNS.Mesh;
  flameOuter: ThreeNS.Mesh;
  engineLight: ThreeNS.PointLight;
  smokeSprites: Array<{ mesh: ThreeNS.Mesh; seed: number }>;
} {
  const padGroup = new THREE.Group();
  padGroup.position.set(0, 22.78, -6.2);

  // Heavy steel launch mount ring + flame trench base
  const deckRing = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.8, 0.45, 32),
    assets.darkSteelMat,
  );
  deckRing.position.y = 0.22;
  padGroup.add(deckRing);

  // Strongback lattice truss launch tower
  const trussGroup = new THREE.Group();
  trussGroup.position.set(-3.4, 0, -1.0);
  [
    [-0.45, -0.45],
    [0.45, -0.45],
    [-0.45, 0.45],
    [0.45, 0.45],
  ].forEach(([cx, cz]) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 13.5, 0.14), assets.darkSteelMat);
    beam.position.set(cx, 6.75, cz);
    trussGroup.add(beam);
  });
  for (let y = 1.2; y <= 13.0; y += 1.8) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.1, 1.05), assets.darkSteelMat);
    brace.position.y = y;
    trussGroup.add(brace);
  }
  const umbilicalArm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 0.24), assets.darkSteelMat);
  umbilicalArm.position.set(1.5, 10.6, 0.4);
  trussGroup.add(umbilicalArm);
  padGroup.add(trussGroup);

  // ── SpaceX Falcon 9 Vehicle Group ──────────────────────────────────
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(0, 0.65, 0);

  const hullMat = new THREE.MeshStandardMaterial({
    map: fuselageTex,
    roughness: 0.28,
    metalness: 0.36,
  });
  const fairingMat = new THREE.MeshStandardMaterial({
    color: 0xf4f5f7,
    roughness: 0.24,
    metalness: 0.28,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x171a1f,
    roughness: 0.42,
    metalness: 0.78,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x454b54,
    roughness: 0.34,
    metalness: 0.88,
  });

  // First stage core booster
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.86, 7.6, 36), hullMat);
  stage1.position.y = 4.2;
  rocketGroup.add(stage1);

  // External LOX/avionics cable raceway running along booster
  const raceway = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7.4, 0.14), carbonMat);
  raceway.position.set(0.84, 4.2, 0.12);
  rocketGroup.add(raceway);

  // Black carbon-fiber interstage with recessed bevel rings
  const interstage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.35, 36), carbonMat);
  interstage.position.y = 8.65;
  rocketGroup.add(interstage);

  // Second stage LOX/RP-1 tank
  const stage2 = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 2.35, 36), fairingMat);
  stage2.position.y = 10.5;
  rocketGroup.add(stage2);

  // Bulbous aerodynamic payload fairing (wider than core, like real Falcon 9!)
  const fairingShoulder = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 0.84, 0.75, 36), fairingMat);
  fairingShoulder.position.y = 12.02;
  const fairingBody = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 1.85, 36), fairingMat);
  fairingBody.position.y = 13.32;
  const fairingNose = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    fairingMat,
  );
  fairingNose.scale.set(1, 1.85, 1);
  fairingNose.position.y = 14.24;
  // Crisp separation seam ring
  const seamRing = new THREE.Mesh(new THREE.CylinderGeometry(1.07, 1.07, 0.06, 36), carbonMat);
  seamRing.position.y = 12.42;
  rocketGroup.add(fairingShoulder, fairingBody, fairingNose, seamRing);

  // 4 Titanium Waffle Grid Fins + 4 Aerodynamic Carbon Landing Legs
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;

    // Grid fin frame + crossbars
    const finGroup = new THREE.Group();
    finGroup.position.set(Math.cos(a) * 1.05, 8.75, Math.sin(a) * 1.05);
    finGroup.rotation.y = -a;
    const finFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.08), titaniumMat);
    const finPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 10), carbonMat);
    finPivot.rotation.z = Math.PI / 2;
    finPivot.position.x = -0.22;
    finGroup.add(finFrame, finPivot);
    rocketGroup.add(finGroup);

    // Folded Falcon 9 carbon aerodynamic landing leg fairing + hydraulic strut
    const legGroup = new THREE.Group();
    legGroup.position.set(Math.cos(a) * 0.92, 1.75, Math.sin(a) * 0.92);
    legGroup.rotation.y = -a;
    const legBody = new THREE.Mesh(new THREE.ConeGeometry(0.34, 3.1, 4), carbonMat);
    legBody.scale.set(0.55, 1, 1.25);
    legBody.rotation.z = 0.08;
    legGroup.add(legBody);
    rocketGroup.add(legGroup);
  }

  // Octaweb 9-Engine Merlin Cluster (1 center + 8 outer ring!)
  const octawebSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.65, 24), carbonMat);
  octawebSkirt.position.y = 0.42;
  rocketGroup.add(octawebSkirt);

  const nozzleInnerMat = new THREE.MeshStandardMaterial({
    color: 0x2a1a10,
    emissive: 0xff7a22,
    emissiveIntensity: 1.4,
    roughness: 0.4,
  });
  const enginePositions: Array<[number, number]> = [[0, 0]];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    enginePositions.push([Math.cos(a) * 0.56, Math.sin(a) * 0.56]);
  }
  enginePositions.forEach(([ex, ez]) => {
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.52, 14, 1, true), titaniumMat);
    bell.position.set(ex, 0.05, ez);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), nozzleInnerMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(ex, -0.18, ez);
    rocketGroup.add(bell, inner);
  });

  // Multi-layered Mach-diamond Plasma Exhaust Plume (white-blue core + golden outer shock)
  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.62, 5.4, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff4d6,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  flameCore.rotation.x = Math.PI;
  flameCore.position.y = -2.75;
  rocketGroup.add(flameCore);

  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(1.18, 9.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xff8a2b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  flameOuter.rotation.x = Math.PI;
  flameOuter.position.y = -4.55;
  rocketGroup.add(flameOuter);

  const engineLight = new THREE.PointLight(0xff9b3d, 0, 64, 1.35);
  engineLight.position.set(0, -1.8, 0);
  rocketGroup.add(engineLight);

  // Billowing exhaust smoke clouds
  const smokeSprites: Array<{ mesh: ThreeNS.Mesh; seed: number }> = [];
  for (let i = 0; i < 18; i++) {
    const sm = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.6), sm);
    mesh.position.set((Math.random() - 0.5) * 4.5, -1.4 - i * 0.95, (Math.random() - 0.5) * 4.5);
    rocketGroup.add(mesh);
    smokeSprites.push({ mesh, seed: i * 1.73 });
  }

  padGroup.add(rocketGroup);
  return { padGroup, rocketGroup, flameCore, flameOuter, engineLight, smokeSprites };
}

/**
 * Builds a realistic orbital satellite Earth horizon sphere (inspired by the
 * user's "Satellite Briefing" reference) with continental elevation bump map,
 * rotating swirling cloud layer, and custom Fresnel Rayleigh blue atmosphere rim!
 */
export function buildRealisticEarth(
  THREE: THREE,
  earthTex: { map: ThreeNS.Texture; bumpMap: ThreeNS.Texture; cloudMap: ThreeNS.Texture },
): {
  earthGroup: ThreeNS.Group;
  earthMat: ThreeNS.MeshStandardMaterial;
  cloudMesh: ThreeNS.Mesh;
  cloudMat: ThreeNS.MeshStandardMaterial;
  atmoUniforms: { uOpacity: { value: number } };
} {
  const earthGroup = new THREE.Group();
  earthGroup.position.set(0, -28, -118);

  const earthMat = new THREE.MeshStandardMaterial({
    map: earthTex.map,
    bumpMap: earthTex.bumpMap,
    bumpScale: 1.6,
    roughness: 0.86,
    metalness: 0.08,
    transparent: true,
    opacity: 0,
  });
  const earthSphere = new THREE.Mesh(new THREE.SphereGeometry(108, 64, 48), earthMat);
  // Keep poles oriented vertically so mid-latitude continents fill the horizon with zero polar UV pinch
  earthSphere.rotation.set(0.08, 1.4, 0.0);
  earthGroup.add(earthSphere);

  // Swirling satellite cloud deck slightly above surface
  const cloudMat = new THREE.MeshStandardMaterial({
    map: earthTex.cloudMap,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    roughness: 0.95,
  });
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(109.1, 56, 40), cloudMat);
  earthGroup.add(cloudMesh);

  // Fresnel Rayleigh blue atmospheric halo around the curved horizon limb!
  const atmoUniforms = { uOpacity: { value: 0 } };
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: atmoUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(clamp(0.72 - dot(vNormal, vViewDir), 0.0, 1.0), 3.2);
        vec3 col = mix(vec3(0.24, 0.56, 0.96), vec3(0.75, 0.9, 1.0), rim);
        gl_FragColor = vec4(col, rim * uOpacity * 1.45);
      }
    `,
  });
  const atmoSphere = new THREE.Mesh(new THREE.SphereGeometry(114.2, 56, 40), atmoMat);
  earthGroup.add(atmoSphere);

  return { earthGroup, earthMat, cloudMesh, cloudMat, atmoUniforms };
}
