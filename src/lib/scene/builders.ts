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

  // 10 Individual sculpted natural granite stepping stones with procedural bump detail
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x8c8273,
    bumpMap: assets.concreteMat.bumpMap,
    bumpScale: 0.14,
    roughness: 0.84,
    metalness: 0.05,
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
  cloudTex: ThreeNS.Texture,
  lampBeamMat: ThreeNS.ShaderMaterial,
): {
  group: ThreeNS.Group;
  screenMat: ThreeNS.MeshBasicMaterial;
  screenMesh: ThreeNS.Mesh;
  roomLights: ThreeNS.PointLight[];
  catBody: ThreeNS.Group;
  catTailPivot: ThreeNS.Group;
  steamSprites: Array<{ mesh: ThreeNS.Mesh; seed: number }>;
} {
  const group = new THREE.Group();
  // Elevated cleanly above the tower concrete slab (y = 8.48) so floor NEVER z-fights!
  const floorY = 8.62;
  group.position.set(0, floorY, -6.2);

  // Solid 3D dark walnut plank floor slab (zero z-fighting!)
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.14, 11.0),
    assets.woodMat,
  );
  floor.position.y = -0.07;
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

  // Cream framed "ESHTIAQ AHMAD" wall plaque (matte roughness so text stays razor-sharp)
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.72, 0.06), assets.darkSteelMat);
  plaqueFrame.position.set(0, 3.62, -5.23);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(3.42, 0.60),
    new THREE.MeshBasicMaterial({ map: roomTex.namePlaque, color: 0xb8afa0 }),
  );
  plaque.position.set(0, 3.62, -5.195);
  group.add(plaqueFrame, plaque);

  // Proper 3D Wall Clock with dark metallic bezel ring + crisp 12-tick dial
  const clockGroup = new THREE.Group();
  clockGroup.position.set(3.95, 3.52, -5.2);
  const clockBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.045, 14, 36),
    assets.darkSteelMat,
  );
  const clockBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.06, 32),
    assets.darkSteelMat,
  );
  clockBack.rotation.x = Math.PI / 2;
  clockBack.position.z = -0.03;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.395, 32),
    new THREE.MeshStandardMaterial({ map: roomTex.wallClock, roughness: 0.9, metalness: 0.0 }),
  );
  clockFace.position.z = 0.015;
  clockGroup.add(clockBack, clockBezel, clockFace);
  group.add(clockGroup);

  const noteYellow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xc9af4e, roughness: 0.9 }),
  );
  noteYellow.position.set(2.85, 3.55, -5.21);
  const noteMint = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x7cb892, roughness: 0.9 }),
  );
  noteMint.position.set(3.15, 3.45, -5.21);
  group.add(noteYellow, noteMint);

  // Two floating walnut shelves with realistic detailed books (cover + cream pages + spine bands!)
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xd8d0be, roughness: 0.92 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xd9c28a, roughness: 0.65 });
  [2.52, 1.72].forEach((sy, sIdx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.09, 0.38), assets.woodMat);
    shelf.position.set(3.85, sy, -5.04);
    shelf.castShadow = true;
    group.add(shelf);

    if (sIdx === 0) {
      const bookSpecs = [
        { col: 0x2b5a9e, w: 0.17, h: 0.48, lean: 0 },
        { col: 0xb83b32, w: 0.14, h: 0.44, lean: 0 },
        { col: 0x457bb8, w: 0.13, h: 0.50, lean: 0 },
        { col: 0xc99a2e, w: 0.12, h: 0.41, lean: 0 },
        { col: 0xc8bfac, w: 0.13, h: 0.43, lean: 0 },
        { col: 0x2a7d5f, w: 0.16, h: 0.47, lean: -0.08 },
      ];
      let bx = 2.86;
      bookSpecs.forEach((bk) => {
        const bg = new THREE.Group();
        bg.position.set(bx + bk.w / 2, sy + 0.045 + bk.h / 2, -5.03);
        bg.rotation.z = bk.lean;
        const coverMat = new THREE.MeshStandardMaterial({ color: bk.col, roughness: 0.78 });
        // Spine + front/back covers + recessed cream page block
        const cover = new THREE.Mesh(new THREE.BoxGeometry(bk.w, bk.h, 0.25), coverMat);
        const pages = new THREE.Mesh(new THREE.BoxGeometry(bk.w - 0.03, bk.h - 0.04, 0.22), pageMat);
        pages.position.z = -0.025;
        const stripeTop = new THREE.Mesh(new THREE.BoxGeometry(bk.w + 0.004, 0.025, 0.01), bandMat);
        stripeTop.position.set(0, bk.h * 0.3, 0.126);
        const stripeBot = new THREE.Mesh(new THREE.BoxGeometry(bk.w + 0.004, 0.018, 0.01), bandMat);
        stripeBot.position.set(0, -bk.h * 0.28, 0.126);
        bg.add(cover, pages, stripeTop, stripeBot);
        group.add(bg);
        bx += bk.w + 0.025;
      });
      // Horizontal book stack + Rubik's cube on right side of top shelf (matching README.md!)
      const flatBook1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.08, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x3b4d68, roughness: 0.78 }),
      );
      flatBook1.position.set(4.58, sy + 0.085, -5.02);
      const flatBook2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.07, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x62738a, roughness: 0.78 }),
      );
      flatBook2.position.set(4.58, sy + 0.16, -5.02);
      const rubik = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.45 }),
      );
      rubik.position.set(4.58, sy + 0.265, -5.02);
      group.add(flatBook1, flatBook2, rubik);
    } else {
      // 4 lush potted leafy plants on the lower right rack (matching the left-side monstera plant!)
      const shelfPlants = [
        { x: 2.96, potCol: 0xb86442, scale: 0.95, leaves: 6 },
        { x: 3.48, potCol: 0xcbc2b0, scale: 1.05, leaves: 6 },
        { x: 4.04, potCol: 0x3b4654, scale: 0.88, leaves: 5 },
        { x: 4.58, potCol: 0xc47b52, scale: 1.0, leaves: 6 },
      ];
      shelfPlants.forEach((sp, pIdx) => {
        const pg = new THREE.Group();
        pg.position.set(sp.x, sy + 0.045, -5.02);
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.115 * sp.scale, 0.088 * sp.scale, 0.17 * sp.scale, 14),
          new THREE.MeshStandardMaterial({ color: sp.potCol, roughness: 0.85 }),
        );
        pot.position.y = 0.085 * sp.scale;
        pg.add(pot);
        // Dark potting soil disc
        const soil = new THREE.Mesh(
          new THREE.CircleGeometry(0.105 * sp.scale, 12),
          new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.95 }),
        );
        soil.rotation.x = -Math.PI / 2;
        soil.position.y = 0.168 * sp.scale;
        pg.add(soil);
        // Lush multi-leaf foliage sprigs matching the left-side plant!
        for (let l = 0; l < sp.leaves; l++) {
          const a = (l / sp.leaves) * Math.PI * 2 + pIdx * 0.5;
          const leaf = new THREE.Mesh(
            new THREE.PlaneGeometry(0.32 * sp.scale, 0.32 * sp.scale),
            assets.oliveLeafMat,
          );
          leaf.position.set(
            Math.cos(a) * 0.095 * sp.scale,
            (0.26 + (l % 2) * 0.08) * sp.scale,
            Math.sin(a) * 0.095 * sp.scale,
          );
          leaf.rotation.set(-0.32, a, 0.18);
          pg.add(leaf);
        }
        group.add(pg);
      });
    }
  });

  // Exact README.md Wooden Bed: tall slatted headboard + footboard + 3 storage drawers + duvet + sleeping cat!
  const bedGroup = new THREE.Group();
  bedGroup.position.set(3.95, 0, -4.15);
  const bedWoodMat = new THREE.MeshStandardMaterial({
    map: assets.woodMat.map,
    color: 0x734f32,
    roughness: 0.68,
  });
  // Main base box with 3 recessed front storage drawers + knobs
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.56, 1.32), bedWoodMat);
  bedBase.position.y = 0.28;
  bedGroup.add(bedBase);

  const drawerTrimMat = new THREE.MeshStandardMaterial({ color: 0x472f1c, roughness: 0.75 });
  const knobMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.4, metalness: 0.6 });
  [-0.74, 0, 0.74].forEach((dx) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.04), drawerTrimMat);
    panel.position.set(dx, 0.27, 0.66);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), knobMat);
    knob.position.set(dx, 0.29, 0.695);
    bedGroup.add(panel, knob);
  });

  // Tall slatted headboard (left side) & wooden footboard (right side)
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.24, 1.36), bedWoodMat);
  headboard.position.set(-1.18, 0.62, 0);
  const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 1.36), bedWoodMat);
  footboard.position.set(1.18, 0.48, 0);
  bedGroup.add(headboard, footboard);

  // Mattress + tucked navy blanket/duvet
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.22, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x233b5c, roughness: 0.92 }),
  );
  mattress.position.y = 0.67;
  const duvet = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.24, 1.24),
    new THREE.MeshStandardMaterial({ color: 0x2c4b73, roughness: 0.92 }),
  );
  duvet.position.set(0.32, 0.69, 0);
  // Soft rounded matte cream pillow (zero bloom!)
  const pillow = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.12, 0.68, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0xcfc7b6, roughness: 0.94 }),
  );
  pillow.rotation.x = Math.PI / 2;
  pillow.scale.set(1.4, 1.0, 0.72);
  pillow.position.set(-0.78, 0.84, 0);

  // Detailed sleeping white-and-brown mixed-fur cat (calico/bi-color fur texture, closed sleeping eyes,
  // curled front paws, pink inner ears, gentle breathing & slowly swinging articulated tail!)
  const furCanvas = document.createElement("canvas");
  furCanvas.width = 256;
  furCanvas.height = 256;
  const fctx = furCanvas.getContext("2d")!;
  fctx.fillStyle = "#f2ebe1"; // warm cream-white fur base
  fctx.fillRect(0, 0, 256, 256);
  // Organic warm chestnut & dark brown mixed-fur patches
  const patches = [
    [40, 50, 72, 54, "#8b5732"],
    [150, 40, 80, 62, "#6d4022"],
    [110, 140, 90, 58, "#9b6339"],
    [205, 165, 65, 50, "#5c341a"],
    [25, 180, 60, 48, "#a66d42"],
    [175, 225, 58, 42, "#784928"],
  ] as const;
  patches.forEach(([x, y, rx, ry, col]) => {
    fctx.fillStyle = col;
    fctx.beginPath();
    fctx.ellipse(x, y, rx, ry, 0.35, 0, Math.PI * 2);
    fctx.fill();
  });
  // Fine fur hair strokes for soft mixed-fur texture
  for (let i = 0; i < 650; i++) {
    const fx = (i * 73) % 256;
    const fy = (i * 137) % 256;
    fctx.strokeStyle = i % 3 === 0 ? "rgba(248,242,232,0.55)" : i % 2 === 0 ? "rgba(92,52,26,0.42)" : "rgba(155,99,57,0.45)";
    fctx.lineWidth = 1.4;
    fctx.beginPath();
    fctx.moveTo(fx, fy);
    fctx.lineTo(fx + 7, fy + ((i % 5) - 2));
    fctx.stroke();
  }
  const catFurTex = new THREE.CanvasTexture(furCanvas);
  catFurTex.colorSpace = THREE.SRGBColorSpace;

  // Sleeping cat face texture (closed peaceful eyes, tiny pink nose, soft whiskers, brown forehead patch)
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = 128;
  faceCanvas.height = 128;
  const cctx = faceCanvas.getContext("2d")!;
  cctx.fillStyle = "#f4ede3";
  cctx.fillRect(0, 0, 128, 128);
  // Brown mixed-fur forehead & right cheek patch
  cctx.fillStyle = "#7a4a27";
  cctx.beginPath();
  cctx.ellipse(42, 34, 42, 30, -0.2, 0, Math.PI * 2);
  cctx.fill();
  cctx.fillStyle = "#9b643b";
  cctx.beginPath();
  cctx.ellipse(94, 40, 32, 26, 0.25, 0, Math.PI * 2);
  cctx.fill();
  // Peaceful closed sleeping eyes (curved U arcs)
  cctx.strokeStyle = "#2b1b12";
  cctx.lineWidth = 3.2;
  cctx.lineCap = "round";
  cctx.beginPath();
  cctx.arc(46, 66, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  cctx.stroke();
  cctx.beginPath();
  cctx.arc(82, 66, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  cctx.stroke();
  // Tiny pink nose + relaxed sleeping mouth
  cctx.fillStyle = "#d98b8b";
  cctx.beginPath();
  cctx.moveTo(59, 77);
  cctx.lineTo(69, 77);
  cctx.lineTo(64, 83);
  cctx.closePath();
  cctx.fill();
  cctx.strokeStyle = "#5c3d2e";
  cctx.lineWidth = 1.8;
  cctx.beginPath();
  cctx.arc(60, 86, 4, 0, Math.PI);
  cctx.arc(68, 86, 4, 0, Math.PI);
  cctx.stroke();
  // Soft whiskers
  cctx.strokeStyle = "rgba(70,50,38,0.55)";
  cctx.lineWidth = 1.2;
  [-1, 1].forEach((s) => {
    [74, 80, 86].forEach((wy, idx) => {
      cctx.beginPath();
      cctx.moveTo(64 + s * 16, wy);
      cctx.lineTo(64 + s * 42, wy + (idx - 1) * 4);
      cctx.stroke();
    });
  });
  const catFaceTex = new THREE.CanvasTexture(faceCanvas);
  catFaceTex.colorSpace = THREE.SRGBColorSpace;

  const catMixedMat = new THREE.MeshStandardMaterial({ map: catFurTex, roughness: 0.9 });
  const catWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4ede3, roughness: 0.9 });
  const catBrownMat = new THREE.MeshStandardMaterial({ color: 0x7a4a27, roughness: 0.9 });
  const catPinkMat = new THREE.MeshStandardMaterial({ color: 0xd99696, roughness: 0.85 });

  const catBody = new THREE.Group();
  catBody.position.set(0.32, 0.82, 0.08);

  // Curled-up sleeping torso (slightly flattened cozy oval)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), catMixedMat);
  torso.scale.set(1.48, 0.72, 1.08);
  torso.position.set(-0.04, 0.14, 0);
  catBody.add(torso);

  // Tucked haunch / hip for natural sleeping posture
  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), catBrownMat);
  haunch.scale.set(1.15, 0.82, 1.02);
  haunch.position.set(-0.24, 0.12, 0.04);
  catBody.add(haunch);

  // White chest ruff & two tucked cream front paws under the chin!
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), catWhiteMat);
  chest.position.set(0.18, 0.11, 0.04);
  const pawL = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 6, 10), catWhiteMat);
  pawL.rotation.z = Math.PI / 2;
  pawL.position.set(0.28, 0.045, 0.11);
  const pawR = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 6, 10), catWhiteMat);
  pawR.rotation.z = Math.PI / 2;
  pawR.position.set(0.28, 0.045, -0.02);
  catBody.add(chest, pawL, pawR);

  // Resting sleeping head turned slightly toward the room so the peaceful face is clearly visible!
  const headGroup = new THREE.Group();
  headGroup.position.set(0.25, 0.17, 0.05);
  headGroup.rotation.set(0.14, 0.35, -0.18);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), catMixedMat);
  headMesh.scale.set(1.06, 0.94, 0.98);
  const facePlate = new THREE.Mesh(
    new THREE.CircleGeometry(0.115, 20),
    new THREE.MeshStandardMaterial({ map: catFaceTex, roughness: 0.88 }),
  );
  facePlate.position.set(0, -0.005, 0.122);
  headGroup.add(headMesh, facePlate);

  // Two pointed triangular cat ears with warm pink inner ear triangles
  [-1, 1].forEach((side) => {
    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.11, 4), side < 0 ? catBrownMat : catWhiteMat);
    earOuter.position.set(side * 0.075, 0.125, 0.01);
    earOuter.rotation.set(0.12, 0, -side * 0.24);
    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.072, 3), catPinkMat);
    earInner.position.set(side * 0.075, 0.12, 0.032);
    earInner.rotation.set(0.12, 0, -side * 0.24);
    headGroup.add(earOuter, earInner);
  });
  catBody.add(headGroup);

  // Articulated white-and-brown fluffy tail anchored at rump so it swings slowly in the animation loop!
  const catTailPivot = new THREE.Group();
  catTailPivot.position.set(-0.34, 0.1, 0.06);
  const tailSeg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.18, 6, 10), catBrownMat);
  tailSeg1.rotation.z = Math.PI / 2 - 0.12;
  tailSeg1.position.set(-0.1, 0.01, 0.04);
  const tailSeg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.17, 6, 10), catWhiteMat);
  tailSeg2.rotation.z = Math.PI / 2 + 0.18;
  tailSeg2.rotation.y = 0.45;
  tailSeg2.position.set(-0.24, 0.03, 0.11);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), catBrownMat);
  tailTip.position.set(-0.32, 0.055, 0.16);
  catTailPivot.add(tailSeg1, tailSeg2, tailTip);
  catBody.add(catTailPivot);

  bedGroup.add(mattress, duvet, pillow, catBody);
  group.add(bedGroup);

  // Potted monstera plant in matte stoneware planter (never blows out!)
  const planter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.28, 0.56, 16),
    new THREE.MeshStandardMaterial({ color: 0xcbc2b0, roughness: 0.88 }),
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

  // Detailed MacBook Air M5 to the left of the monitor (satin anodized aluminum — zero white glare!,
  // dark Magic Keyboard deck, Force Touch trackpad, hinge bar, Liquid Retina bezels & camera notch!)
  const macbookGroup = new THREE.Group();
  macbookGroup.position.set(-1.62, 1.12, -0.05);
  const aluMat = new THREE.MeshStandardMaterial({ color: 0xadb6c4, roughness: 0.56, metalness: 0.48 });
  const keyDarkMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.78 });
  const trackpadMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.44, metalness: 0.35 });

  // Razor-thin unibody aluminum base + front thumb-scoop notch
  const mbBase = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.024, 0.66), aluMat);
  mbBase.position.y = 0.012;
  const mbThumbNotch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.02), keyDarkMat);
  mbThumbNotch.position.set(0, 0.018, 0.328);
  // Recessed black Magic Keyboard well + 5 subtle key rows + Force Touch trackpad
  const mbKeyWell = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.005, 0.29), keyDarkMat);
  mbKeyWell.position.set(0, 0.025, -0.09);
  for (let r = 0; r < 5; r++) {
    const row = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.006, 0.036),
      new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.72 }),
    );
    row.position.set(0, 0.028, -0.20 + r * 0.054);
    macbookGroup.add(row);
  }
  const mbTrackpad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.004, 0.20), trackpadMat);
  mbTrackpad.position.set(0, 0.025, 0.18);
  // Black hinge clutch bar
  const mbHinge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 12), keyDarkMat);
  mbHinge.rotation.z = Math.PI / 2;
  mbHinge.position.set(0, 0.028, -0.32);

  // Ultra-thin aluminum display lid + black Liquid Retina bezel + signature MacBook Air M5 camera notch!
  const mbLidGroup = new THREE.Group();
  mbLidGroup.position.set(0, 0.028, -0.32);
  mbLidGroup.rotation.x = -0.18;
  const mbLidBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.64, 0.016), aluMat);
  mbLidBack.position.set(0, 0.32, 0);
  const mbBezel = new THREE.Mesh(new THREE.BoxGeometry(0.93, 0.61, 0.006), keyDarkMat);
  mbBezel.position.set(0, 0.32, 0.009);
  const mbScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.56),
    new THREE.MeshBasicMaterial({ map: roomTex.laptopScreen }),
  );
  mbScreen.position.set(0, 0.32, 0.014);
  const mbNotch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.004), keyDarkMat);
  mbNotch.position.set(0, 0.588, 0.016);
  mbLidGroup.add(mbLidBack, mbBezel, mbScreen, mbNotch);

  macbookGroup.add(mbBase, mbThumbNotch, mbKeyWell, mbTrackpad, mbHinge, mbLidGroup);
  deskGroup.add(macbookGroup);

  // Braided USB-C / Thunderbolt cable connecting MacBook Air M5 to the back of the ultrawide monitor!
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.72, metalness: 0.18 });
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.14, 1.132, -0.22), // MacBook Air right Thunderbolt port
    new THREE.Vector3(-0.96, 1.132, -0.38),
    new THREE.Vector3(-0.68, 1.136, -0.56), // curves neatly behind the desk edge
    new THREE.Vector3(-0.18, 1.24, -0.58),
    new THREE.Vector3(0.12, 1.56, -0.44),
    new THREE.Vector3(0.18, 1.82, -0.26),   // plugs into rear input of ultrawide monitor
  ]);
  const usbCable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 32, 0.011, 8, false), cableMat);
  const usbPlugMac = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.024), assets.darkSteelMat);
  usbPlugMac.position.set(-1.12, 1.132, -0.22);
  deskGroup.add(usbCable, usbPlugMac);

  // Soft, dull warm brass desk lamp on far left of desk (no blinding flare!)
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 14), assets.darkSteelMat);
  lampBase.position.set(-2.25, 1.14, -0.14);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.96, 8), assets.darkSteelMat);
  lampStem.position.set(-2.25, 1.62, -0.14);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 0.22, 18),
    new THREE.MeshStandardMaterial({
      color: 0xd9a74a,
      emissive: 0xc98a2e,
      emissiveIntensity: 0.28,
      roughness: 0.65,
    }),
  );
  lampShade.position.set(-2.25, 2.12, -0.14);
  // Subtle warm volumetric light cone spilling down from the brass desk lamp
  const lampBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.92, 1.12, 24, 1, true),
    lampBeamMat,
  );
  lampBeam.position.set(-2.25, 1.56, -0.14);
  deskGroup.add(lampBase, lampStem, lampShade, lampBeam);

  // Desk mat + Realistic 75% Mechanical Keyboard (sculpted 3D keycaps, spacebar, Esc/Enter accents!)
  const deskMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.006, 0.54),
    new THREE.MeshStandardMaterial({ color: 0x171b24, roughness: 0.92 }),
  );
  deskMat.position.set(0.36, 1.123, 0.26);
  deskGroup.add(deskMat);

  const kbGroup = new THREE.Group();
  kbGroup.position.set(0.12, 1.126, 0.26);
  kbGroup.rotation.x = 0.075;
  const kbChassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.036, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x1c212c, roughness: 0.52, metalness: 0.45 }),
  );
  kbChassis.position.y = 0.018;
  kbGroup.add(kbChassis);

  const keyAlphaMat = new THREE.MeshStandardMaterial({ color: 0x2b3242, roughness: 0.65 });
  const keyModMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.65 });
  const keyAccentMat = new THREE.MeshStandardMaterial({ color: 0xd97338, roughness: 0.58 });
  const keyGeo = new THREE.BoxGeometry(0.048, 0.018, 0.044);
  for (let row = 0; row < 5; row++) {
    const kz = -0.115 + row * 0.056;
    if (row === 4) {
      // Bottom row: modifiers + wide 6.25u Spacebar + arrow cluster
      [-0.41, -0.34, -0.27, 0.24, 0.31, 0.38, 0.44].forEach((kx) => {
        const k = new THREE.Mesh(keyGeo, keyModMat);
        k.position.set(kx, 0.043, kz);
        kbGroup.add(k);
      });
      const spacebar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.044), keyAlphaMat);
      spacebar.position.set(-0.02, 0.043, kz);
      kbGroup.add(spacebar);
    } else {
      for (let col = 0; col < 15; col++) {
        const kx = -0.42 + col * 0.06;
        const isEsc = row === 0 && col === 0;
        const isEnter = row === 2 && col === 14;
        const isMod = col === 0 || col === 14;
        const mat = isEsc || isEnter ? keyAccentMat : isMod ? keyModMat : keyAlphaMat;
        const k = new THREE.Mesh(keyGeo, mat);
        k.position.set(kx, 0.043, kz);
        kbGroup.add(k);
      }
    }
  }

  // Realistic Sculpted Ergonomic Wireless Mouse (contoured dome, thumb wing, click seam & silver scroll wheel!)
  const mouseGroup = new THREE.Group();
  mouseGroup.position.set(0.90, 1.126, 0.27);
  const mouseBodyMat = new THREE.MeshStandardMaterial({ color: 0x202632, roughness: 0.48, metalness: 0.25 });
  const mouseDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    mouseBodyMat,
  );
  mouseDome.scale.set(0.86, 0.58, 1.48);
  mouseDome.position.y = 0.004;
  // Subtle ergonomic thumb rest wing on left side
  const thumbWing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.11), mouseBodyMat);
  thumbWing.position.set(-0.065, 0.008, 0.01);
  // Machined metallic scroll wheel protruding from center groove
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xbac4d4, roughness: 0.32, metalness: 0.78 });
  const scrollWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.014, 14), wheelMat);
  scrollWheel.rotation.z = Math.PI / 2;
  scrollWheel.position.set(0, 0.044, -0.042);
  // Left/right click divider seam
  const clickSeam = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.085), keyDarkMat);
  clickSeam.position.set(0, 0.044, -0.045);
  mouseGroup.add(mouseDome, thumbWing, scrollWheel, clickSeam);

  // Proper Coffee Mug: hollow stoneware body + dark espresso inside + curved C-handle!
  const mugGroup = new THREE.Group();
  mugGroup.position.set(1.94, 1.12, 0.16);
  const mugMat = new THREE.MeshStandardMaterial({ color: 0xcfc5b4, roughness: 0.62 });
  const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.23, 20), mugMat);
  mugBody.position.y = 0.115;
  const mugRim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 10, 24), mugMat);
  mugRim.rotation.x = Math.PI / 2;
  mugRim.position.y = 0.23;
  const coffeeDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.088, 18),
    new THREE.MeshStandardMaterial({ color: 0x2b180e, roughness: 0.2 }),
  );
  coffeeDisc.rotation.x = -Math.PI / 2;
  coffeeDisc.position.y = 0.225;
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 18, Math.PI * 1.15), mugMat);
  mugHandle.rotation.z = -Math.PI * 0.56;
  mugHandle.position.set(0.102, 0.12, 0);
  mugGroup.add(mugBody, mugRim, coffeeDisc, mugHandle);

  // Soft rising coffee steam / fog wisps curling continuously out of the hot mug!
  const steamSprites: Array<{ mesh: ThreeNS.Mesh; seed: number }> = [];
  for (let i = 0; i < 6; i++) {
    const steamMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: 0xf5efe6,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const puff = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), steamMat);
    puff.position.set(0, 0.28 + i * 0.08, 0);
    mugGroup.add(puff);
    steamSprites.push({ mesh: puff, seed: i * 1.15 });
  }

  const hpStand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.08, 0.48, 8), assets.darkSteelMat);
  hpStand.position.set(2.36, 1.36, 0.04);
  deskGroup.add(kbGroup, mouseGroup, mugGroup, hpStand);

  group.add(deskGroup);

  // Warm, balanced, evenly lit studio lights (whole room clearly visible, soft dull left lamp!)
  const deskLampLight = new THREE.PointLight(0xffcb80, 0, 10, 1.6);
  deskLampLight.position.set(-2.3, 1.95, -3.5);
  const monitorGlowLight = new THREE.PointLight(0xdce8f8, 0, 18, 1.2);
  monitorGlowLight.position.set(0.0, 2.5, -2.0);
  const ceilingFill = new THREE.PointLight(0xfff0dc, 0, 28, 1.0);
  ceilingFill.position.set(0, 4.0, -1.2);
  group.add(deskLampLight, monitorGlowLight, ceilingFill);

  return {
    group,
    screenMat,
    screenMesh,
    roomLights: [deskLampLight, monitorGlowLight, ceilingFill],
    catBody,
    catTailPivot,
    steamSprites,
  };
}

/**
 * Builds an authentic SpaceX Starship + Super Heavy Full Stack on a Mechazilla
 * Orbital Launch Tower (matching the user's real launch footage references!):
 * - Super Heavy Booster: brushed stainless steel with cryo-frost bands, vertical
 *   aerodynamic chines, 4 steel waffle grid fins, vented black hot-staging ring,
 *   and 33 concentric glowing Raptor engine nozzles (20 outer + 10 mid + 3 center!)
 * - Starship Upper Stage: stainless steel + black ceramic heat-shield half,
 *   pointed ogive nosecone, 2 forward flaps + 2 large aft flaps
 * - Mechazilla steel lattice tower with Chopstick catch arms
 * - Custom GLSL Methalox turbulent Mach-diamond plasma plume + deluge steam clouds!
 */
export function buildLaunchRocket(
  THREE: THREE,
  assets: SceneAssets,
  cloudTex: ThreeNS.Texture,
  fuselageTex: ThreeNS.Texture,
  plumeMaterial: ThreeNS.ShaderMaterial,
  padBeamMat: ThreeNS.ShaderMaterial,
  engineVolMat: ThreeNS.ShaderMaterial,
): {
  padGroup: ThreeNS.Group;
  rocketGroup: ThreeNS.Group;
  plumeMesh: ThreeNS.Mesh;
  raptorGlowMat: ThreeNS.MeshBasicMaterial;
  engineLight: ThreeNS.PointLight;
  smokeSprites: Array<{ mesh: ThreeNS.Mesh; dirX: number; dirZ: number; seed: number }>;
} {
  const padGroup = new THREE.Group();
  // Ground-level Orbital Launch Complex situated cleanly on open land behind the building!
  padGroup.position.set(0, 0, -44);

  // Expansive concrete Starbase launch apron + flame trench blast deck
  const apron = new THREE.Mesh(new THREE.BoxGeometry(24, 0.35, 24), assets.concreteMat);
  apron.position.y = 0.175;
  apron.receiveShadow = true;
  padGroup.add(apron);

  // Orbital Launch Mount (OLM) concrete/steel ring
  const deckRing = new THREE.Mesh(
    new THREE.CylinderGeometry(5.4, 6.2, 1.1, 32),
    assets.darkSteelMat,
  );
  deckRing.position.y = 0.85;
  padGroup.add(deckRing);

  // Two Starbase volumetric ground searchlight cones angled up toward Starship
  [-8.5, 8.5].forEach((sx) => {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3.2, 18.0, 20, 1, true), padBeamMat);
    beam.position.set(sx * 0.52, 8.2, 3.2);
    beam.rotation.z = sx > 0 ? 0.34 : -0.34;
    beam.rotation.x = -0.16;
    padGroup.add(beam);
  });

  // Mechazilla Orbital Launch Tower with Chopstick Catch Arms
  const mechazilla = new THREE.Group();
  mechazilla.position.set(-4.2, 0, -0.8);
  [
    [-0.65, -0.65],
    [0.65, -0.65],
    [-0.65, 0.65],
    [0.65, 0.65],
  ].forEach(([cx, cz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 17.2, 0.18), assets.darkSteelMat);
    leg.position.set(cx, 8.6, cz);
    mechazilla.add(leg);
  });
  for (let y = 1.2; y <= 16.8; y += 1.6) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.48), assets.darkSteelMat);
    ring.position.y = y;
    mechazilla.add(ring);
  }
  // Signature Mechazilla Chopstick Catch Arms
  [-0.95, 0.95].forEach((az) => {
    const chopstick = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.34, 0.22), assets.darkSteelMat);
    chopstick.position.set(2.3, 12.6, az);
    mechazilla.add(chopstick);
  });
  padGroup.add(mechazilla);

  // ── Starship + Super Heavy Full Stack ──────────────────────────────
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(0, 0.7, 0);

  const stainlessMat = new THREE.MeshStandardMaterial({
    map: fuselageTex,
    color: 0x9aa3b0,
    roughness: 0.38,
    metalness: 0.78,
  });
  const cryoFrostMat = new THREE.MeshStandardMaterial({
    map: fuselageTex,
    color: 0x7c8592,
    roughness: 0.44,
    metalness: 0.72,
  });
  const heatShieldMat = new THREE.MeshStandardMaterial({
    color: 0x13161b,
    roughness: 0.58,
    metalness: 0.35,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x3b414a,
    roughness: 0.32,
    metalness: 0.88,
  });

  // 1. Super Heavy Booster (tall cryo-frosted stainless steel cylinder)
  const boosterR = 0.86;
  const boosterH = 9.4;
  const booster = new THREE.Mesh(
    new THREE.CylinderGeometry(boosterR, boosterR, boosterH, 40),
    cryoFrostMat,
  );
  booster.position.y = 4.9;
  rocketGroup.add(booster);

  // Stainless ring bands + dark LOX/CH4 vertical chines on Super Heavy
  [1.4, 4.6, 7.8].forEach((ry) => {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(boosterR + 0.015, boosterR + 0.015, 0.45, 40),
      stainlessMat,
    );
    band.position.y = ry;
    rocketGroup.add(band);
  });
  [-1, 1].forEach((side) => {
    const chine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 8.6, 0.32), titaniumMat);
    chine.position.set(side * (boosterR + 0.04), 4.6, 0);
    rocketGroup.add(chine);
  });

  // 4 Heavy Steel Waffle Grid Fins right beneath the hot-staging ring
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.1), titaniumMat);
    fin.position.set(Math.cos(a) * 1.12, 9.25, Math.sin(a) * 1.12);
    fin.rotation.y = -a;
    rocketGroup.add(fin);
  }

  // Vented black hot-staging interstage ring
  const hotStage = new THREE.Mesh(
    new THREE.CylinderGeometry(boosterR + 0.01, boosterR + 0.01, 0.72, 36),
    heatShieldMat,
  );
  hotStage.position.y = 9.95;
  rocketGroup.add(hotStage);

  // 2. Starship Upper Stage (stainless steel + black hexagonal heat-shield windward half!)
  const shipBody = new THREE.Mesh(
    new THREE.CylinderGeometry(boosterR, boosterR, 4.4, 40),
    stainlessMat,
  );
  shipBody.position.y = 12.5;
  rocketGroup.add(shipBody);

  // Black ceramic heat-shield shell covering the windward half, angled so both gleaming stainless & black tiles show!
  const shipTiles = new THREE.Mesh(
    new THREE.CylinderGeometry(boosterR + 0.014, boosterR + 0.014, 4.42, 32, 1, true, Math.PI * 0.15, Math.PI),
    heatShieldMat,
  );
  shipTiles.position.y = 12.5;
  rocketGroup.add(shipTiles);

  // Pointed aerodynamic Starship ogive nosecone (stainless + black heat-shield half)
  const nosePts: ThreeNS.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const r = boosterR * Math.pow(1 - t, 0.62);
    nosePts.push(new THREE.Vector2(Math.max(0.01, r), t * 3.1));
  }
  const noseGeo = new THREE.LatheGeometry(nosePts, 36);
  const noseMesh = new THREE.Mesh(noseGeo, stainlessMat);
  noseMesh.position.y = 14.7;
  rocketGroup.add(noseMesh);

  const noseTiles = new THREE.Mesh(
    new THREE.LatheGeometry(nosePts, 28, Math.PI * 0.15, Math.PI),
    heatShieldMat,
  );
  noseTiles.scale.set(1.016, 1.002, 1.016);
  noseTiles.position.y = 14.7;
  rocketGroup.add(noseTiles);

  // 2 Forward Aerodynamic Flaps + 2 Larger Aft Flaps (Starship silhouette!)
  [-1, 1].forEach((side) => {
    const fwdFlap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.15, 0.09), heatShieldMat);
    fwdFlap.position.set(side * (boosterR + 0.22), 15.65, -0.08);
    fwdFlap.rotation.z = side * 0.28;
    rocketGroup.add(fwdFlap);

    const aftFlap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.05, 0.11), heatShieldMat);
    aftFlap.position.set(side * (boosterR + 0.36), 11.45, -0.08);
    aftFlap.rotation.z = side * 0.12;
    rocketGroup.add(aftFlap);
  });

  // 3. 33-ENGINE RAPTOR RING AT BASE OF SUPER HEAVY (Image 7 signature!)
  const engineSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(boosterR, boosterR * 0.98, 0.45, 36),
    heatShieldMat,
  );
  engineSkirt.position.y = 0.25;
  rocketGroup.add(engineSkirt);

  const raptorGlowMat = new THREE.MeshBasicMaterial({ color: 0xff942e });
  const raptorGeo = new THREE.CircleGeometry(0.085, 10);
  const addRing = (n: number, rad: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const nozzle = new THREE.Mesh(raptorGeo, raptorGlowMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(Math.cos(a) * rad, 0.01, Math.sin(a) * rad);
      rocketGroup.add(nozzle);
    }
  };
  addRing(20, 0.72); // Outer 20 fixed Raptors
  addRing(10, 0.44); // Middle 10 gimbaling Raptors
  addRing(3, 0.16);  // Inner 3 center Raptors

  // 4. Custom GLSL Turbulent Methalox Plasma Exhaust Plume (14 units tall!)
  const plumeMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 2.35, 14.5, 32, 16, true),
    plumeMaterial,
  );
  plumeMesh.position.y = -7.25;
  rocketGroup.add(plumeMesh);

  // Soft volumetric fiery-orange engine glow cone radiating below the 33 Raptor nozzles
  const engineVolCone = new THREE.Mesh(
    new THREE.ConeGeometry(4.6, 15.5, 24, 1, true),
    engineVolMat,
  );
  engineVolCone.position.y = -7.8;
  rocketGroup.add(engineVolCone);

  const engineLight = new THREE.PointLight(0xff781c, 0, 42, 1.8);
  engineLight.position.set(0, -3.2, 0);
  rocketGroup.add(engineLight);

  // Fire-lit warm amber-orange rocket launch exhaust smoke clouds bursting sideways!
  const smokeSprites: Array<{ mesh: ThreeNS.Mesh; dirX: number; dirZ: number; seed: number }> = [];
  for (let i = 0; i < 22; i++) {
    const sm = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: 0xffa452,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 4.4), sm);
    const angle = (i / 22) * Math.PI * 2;
    padGroup.add(mesh);
    smokeSprites.push({
      mesh,
      dirX: Math.cos(angle),
      dirZ: Math.sin(angle) * 0.4,
      seed: i * 1.37,
    });
  }

  padGroup.add(rocketGroup);
  return { padGroup, rocketGroup, plumeMesh, raptorGlowMat, engineLight, smokeSprites };
}

/**
 * Builds a photographically realistic orbital Earth using real 2K NASA Blue Marble
 * textures (/textures/earth_atmos_2048.jpg, clouds, night city lights, normal,
 * specular), an electric cyan-blue Fresnel Rayleigh atmosphere limb, AND a real
 * cratered crescent Moon hovering above the horizon (matching user's 5 orbital refs)!
 */
export function buildRealisticEarth(THREE: THREE): {
  earthGroup: ThreeNS.Group;
  earthMat: ThreeNS.MeshPhongMaterial;
  cloudMesh: ThreeNS.Mesh;
  cloudMat: ThreeNS.MeshStandardMaterial;
  moonMesh: ThreeNS.Mesh;
  moonMat: ThreeNS.MeshStandardMaterial;
  atmoUniforms: { uOpacity: { value: number } };
  disposeTextures: () => void;
} {
  const loader = new THREE.TextureLoader();
  const loaded: ThreeNS.Texture[] = [];
  const load = (url: string, srgb = true) => {
    const tex = loader.load(url);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    loaded.push(tex);
    return tex;
  };

  const dayMap = load("/textures/earth_atmos_2048.jpg", true);
  const normalMap = load("/textures/earth_normal_2048.jpg", false);
  const specularMap = load("/textures/earth_specular_2048.jpg", false);
  const lightsMap = load("/textures/earth_lights_2048.png", true);
  const cloudMap = load("/textures/earth_clouds_1024.png", true);
  const moonMap = load("/textures/moon_1024.jpg", true);

  const earthGroup = new THREE.Group();
  // Centered sweeping orbital Earth horizon spanning edge-to-edge across the lower viewport!
  earthGroup.position.set(0, -24, -122);

  const earthMat = new THREE.MeshPhongMaterial({
    map: dayMap,
    normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    specularMap,
    specular: new THREE.Color(0x4679a8),
    shininess: 22,
    emissive: new THREE.Color(0xffc778),
    emissiveMap: lightsMap,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0,
  });
  const earthSphere = new THREE.Mesh(new THREE.SphereGeometry(122, 80, 60), earthMat);
  // Orient rich sunlit cloud systems, blue oceans & golden city-light terminator cleanly across horizon
  earthSphere.rotation.set(0.22, -2.05, 0.05);
  earthGroup.add(earthSphere);

  // Real NASA swirling satellite cloud layer slightly above surface
  const cloudMat = new THREE.MeshStandardMaterial({
    map: cloudMap,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    roughness: 0.9,
  });
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(123.3, 72, 54), cloudMat);
  cloudMesh.rotation.copy(earthSphere.rotation);
  earthGroup.add(cloudMesh);

  // Delicate, razor-thin realistic optical blue Rayleigh atmosphere limb (no thick white line!)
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
        float rim = pow(clamp(0.68 - dot(vNormal, vViewDir), 0.0, 1.0), 5.6);
        vec3 deepBlue = vec3(0.06, 0.34, 0.92);
        vec3 softSky = vec3(0.28, 0.64, 0.98);
        vec3 col = mix(deepBlue, softSky, rim);
        gl_FragColor = vec4(col, rim * uOpacity * 0.92);
      }
    `,
  });
  earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(124.2, 72, 54), atmoMat));

  // Real cratered crescent Moon hovering above the Earth limb (Image 5!)
  const moonMat = new THREE.MeshStandardMaterial({
    map: moonMap,
    roughness: 0.92,
    metalness: 0.02,
    transparent: true,
    opacity: 0,
  });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3.8, 36, 28), moonMat);
  moonMesh.position.set(-28, 128, -52);
  earthGroup.add(moonMesh);

  return {
    earthGroup,
    earthMat,
    cloudMesh,
    cloudMat,
    moonMesh,
    moonMat,
    atmoUniforms,
    disposeTextures: () => loaded.forEach((t) => t.dispose()),
  };
}
