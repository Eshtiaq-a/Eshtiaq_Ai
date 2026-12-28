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

  // Main curved/tapered trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.34, 3.6, 10),
    assets.barkMat,
  );
  trunk.position.y = 1.8;
  trunk.rotation.z = (rnd() - 0.5) * 0.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Primary & secondary limbs radiating upward
  const branchTips: Array<ThreeNS.Vector3> = [];
  const branchSpecs = [
    { rx: 0.42, rz: 0.52, len: 2.5, y: 3.0 },
    { rx: -0.38, rz: -0.48, len: 2.7, y: 3.1 },
    { rx: 0.45, rz: -0.35, len: 2.3, y: 3.25 },
    { rx: -0.44, rz: 0.36, len: 2.4, y: 3.2 },
    { rx: 0.12, rz: -0.08, len: 2.6, y: 3.4 },
  ];

  branchSpecs.forEach((b) => {
    const pivot = new THREE.Group();
    pivot.position.y = b.y;
    pivot.rotation.set(b.rx + (rnd() - 0.5) * 0.16, rnd() * Math.PI * 2, b.rz + (rnd() - 0.5) * 0.16);
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, b.len, 7),
      assets.barkMat,
    );
    limb.position.y = b.len * 0.5;
    limb.castShadow = true;
    pivot.add(limb);
    group.add(pivot);

    // Compute world-local crown tip for foliage clustering
    const tip = new THREE.Vector3(0, b.len, 0).applyEuler(pivot.rotation).add(pivot.position);
    branchTips.push(tip);
  });

  // Dense canopy of instanced crossed leaf-sprig cards
  const leafCount = 136;
  const cardGeo = new THREE.PlaneGeometry(1.48, 1.48);
  const leafMat = opts.kind === "olive" ? assets.oliveLeafMat : assets.sakuraLeafMat;
  const leaves = new THREE.InstancedMesh(cardGeo, leafMat, leafCount);
  leaves.castShadow = true;
  leaves.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < leafCount; i++) {
    const tip = branchTips[i % branchTips.length];
    const radius = 0.55 + rnd() * 1.45;
    const theta = rnd() * Math.PI * 2;
    const phi = rnd() * Math.PI * 0.72;
    dummy.position.set(
      tip.x + Math.sin(phi) * Math.cos(theta) * radius,
      tip.y + (Math.cos(phi) * 0.75 + 0.15) * radius,
      tip.z + Math.sin(phi) * Math.sin(theta) * radius,
    );
    dummy.rotation.set(
      (rnd() - 0.5) * 1.3,
      rnd() * Math.PI * 2,
      (rnd() - 0.5) * 1.2,
    );
    const sCard = 0.72 + rnd() * 0.62;
    dummy.scale.setScalar(sCard);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  }
  leaves.instanceMatrix.needsUpdate = true;
  group.add(leaves);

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

  // 10 Individual beveled 3D dark basalt stepping stones (Seijaku signature!)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x45413a,
    roughness: 0.88,
    metalness: 0.06,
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

  // Flanking neighbor silhouette towers in the misty distance for city depth
  [
    { x: -24, z: -22, w: 9, h: 18 },
    { x: 25, z: -20, w: 10, h: 21 },
    { x: -18, z: -36, w: 12, h: 24 },
    { x: 19, z: -38, w: 11, h: 27 },
  ].forEach((t) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(t.w, t.h, t.w * 0.8),
      new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: 0.78, metalness: 0.25 }),
    );
    m.position.set(t.x, t.h / 2, t.z);
    group.add(m);
  });

  return group;
}

/**
 * Builds Eshtiaq's detailed AI Engineering Studio Room on the upper floor (y = 8.4):
 * - Concrete floor & ceiling, acoustic walnut wood-slat back wall
 * - Panoramic front window mullions
 * - Walnut architectural desk, ergonomic chair, desk lamp, backlit mechanical keyboard, mug
 * - Sleek 3D ultrawide studio monitor (returns `screenMat` for live project swapping!)
 */
export function buildStudioRoomWithMonitor(
  THREE: THREE,
  assets: SceneAssets,
  initialScreenTex: ThreeNS.Texture,
): {
  group: ThreeNS.Group;
  screenMat: ThreeNS.MeshBasicMaterial;
  roomLights: ThreeNS.PointLight[];
} {
  const group = new THREE.Group();
  const floorY = 8.48;
  group.position.set(0, floorY, -6.2);

  // Polished dark concrete floor & acoustic ceiling
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(11.8, 11.0),
    new THREE.MeshStandardMaterial({ color: 0x262826, roughness: 0.38, metalness: 0.18 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(11.8, 11.0),
    new THREE.MeshStandardMaterial({ color: 0x1c1e1d, roughness: 0.9 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 4.42;
  group.add(ceiling);

  // Back wall + left/right interior walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.8, 4.45, 0.28), assets.concreteMat);
  backWall.position.set(0, 2.22, -5.4);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Acoustic walnut wood slat panel behind the desk
  for (let i = -14; i <= 14; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 0.08), assets.woodMat);
    slat.position.set(i * 0.24, 2.2, -5.2);
    slat.castShadow = true;
    group.add(slat);
  }

  // Front panoramic window mullions (camera passes cleanly through center bay)
  [-5.6, -2.9, 2.9, 5.6].forEach((mx) => {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.45, 0.16), assets.darkSteelMat);
    mullion.position.set(mx, 2.22, 5.45);
    group.add(mullion);
  });

  // Architectural walnut studio desk (centered at z = -3.4)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, -3.35);

  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 1.5), assets.woodMat);
  tabletop.position.y = 1.05;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  deskGroup.add(tabletop);

  [-1.88, 1.88].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.04, 1.25), assets.darkSteelMat);
    leg.position.set(lx, 0.52, 0);
    leg.castShadow = true;
    deskGroup.add(leg);
  });

  // ── Sleek Ultrawide Studio Monitor ─────────────────────────────────
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.4), assets.darkSteelMat);
  standBase.position.set(0, 1.13, -0.26);
  const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.08), assets.darkSteelMat);
  standNeck.position.set(0, 1.4, -0.34);
  deskGroup.add(standBase, standNeck);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.54, 0.07), assets.darkSteelMat);
  chassis.position.set(0, 1.98, -0.24);
  chassis.castShadow = true;
  deskGroup.add(chassis);

  const screenMat = new THREE.MeshBasicMaterial({ map: initialScreenTex });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.44), screenMat);
  screen.position.set(0, 1.98, -0.201);
  deskGroup.add(screen);

  // Subtle green/amber bias-light LED strip behind monitor
  const biasStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.04, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x0ae448 }),
  );
  biasStrip.position.set(0, 1.98, -0.3);
  deskGroup.add(biasStrip);

  // Mechanical keyboard + mouse + notebook + ceramic coffee mug
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.32), assets.darkSteelMat);
  kb.position.set(-0.08, 1.13, 0.24);
  const kbGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.24),
    new THREE.MeshBasicMaterial({ color: 0x1c3a27 }),
  );
  kbGlow.rotation.x = -Math.PI / 2;
  kbGlow.position.set(-0.08, 1.152, 0.24);
  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.22), assets.darkSteelMat);
  mouse.position.set(0.62, 1.13, 0.25);
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.075, 0.19, 14),
    new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.35 }),
  );
  mug.position.set(1.38, 1.2, 0.14);
  deskGroup.add(kb, kbGlow, mouse, mug);

  // Warm architectural desk lamp on left side
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 12), assets.darkSteelMat);
  lampBase.position.set(-1.55, 1.13, -0.14);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), assets.darkSteelMat);
  lampStem.position.set(-1.55, 1.56, -0.14);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.4, metalness: 0.6 }),
  );
  lampShade.position.set(-1.38, 1.98, -0.05);
  lampShade.rotation.z = -0.35;
  deskGroup.add(lampBase, lampStem, lampShade);

  group.add(deskGroup);

  // Subtle ceiling cove lights + warm desk lamp pool light
  const deskLampLight = new THREE.PointLight(0xffc985, 0, 14, 1.6);
  deskLampLight.position.set(-1.3, 1.85, -3.2);
  const monitorGlowLight = new THREE.PointLight(0x88d8c0, 0, 10, 1.8);
  monitorGlowLight.position.set(0, 2.0, -2.7);
  const ceilingFill = new THREE.PointLight(0xffe7c7, 0, 20, 1.4);
  ceilingFill.position.set(0, 4.1, -1.6);
  group.add(deskLampLight, monitorGlowLight, ceilingFill);

  return { group, screenMat, roomLights: [deskLampLight, monitorGlowLight, ceilingFill] };
}

/**
 * Builds a detailed multi-stage orbital rocket on the tower rooftop launchpad (y = 22.8)
 * with metallic hull rings, black carbon interstage, 4 titanium grid fins, 4 landing legs,
 * engine bells, glowing ignition flame cone, and billowing exhaust smoke cloud particles!
 */
export function buildLaunchRocket(
  THREE: THREE,
  assets: SceneAssets,
  cloudTex: ThreeNS.Texture,
): {
  padGroup: ThreeNS.Group;
  rocketGroup: ThreeNS.Group;
  flameMesh: ThreeNS.Mesh;
  engineLight: ThreeNS.PointLight;
  smokeSprites: Array<{ mesh: ThreeNS.Mesh; seed: number }>;
} {
  const padGroup = new THREE.Group();
  padGroup.position.set(0, 22.78, -6.2);

  // Rooftop launch deck ring & steel umbilical tower
  const deckRing = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 5.0, 0.35, 24),
    assets.darkSteelMat,
  );
  deckRing.position.y = 0.18;
  padGroup.add(deckRing);

  const umbilical = new THREE.Mesh(new THREE.BoxGeometry(0.65, 11.2, 0.65), assets.darkSteelMat);
  umbilical.position.set(-3.2, 5.6, -1.2);
  padGroup.add(umbilical);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.25), assets.darkSteelMat);
  arm.position.set(-1.9, 9.2, -0.6);
  padGroup.add(arm);

  // Rocket vehicle group (lifts off smoothly upward along +Y!)
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(0, 0.55, 0);

  const whiteHullMat = new THREE.MeshStandardMaterial({
    color: 0xf4f2ec,
    roughness: 0.28,
    metalness: 0.32,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x16191d,
    roughness: 0.45,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x0ae448,
    emissive: 0x0ae448,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });

  // First stage fuselage
  const stage1 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 6.2, 24), whiteHullMat);
  stage1.position.y = 3.6;
  rocketGroup.add(stage1);

  // Black carbon interstage band
  const interstage = new THREE.Mesh(new THREE.CylinderGeometry(0.77, 0.77, 1.1, 24), carbonMat);
  interstage.position.y = 7.2;
  rocketGroup.add(interstage);

  // Second stage + subtle emerald livery ring
  const stage2 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 2.3, 24), whiteHullMat);
  stage2.position.y = 8.9;
  rocketGroup.add(stage2);

  const liveryRing = new THREE.Mesh(new THREE.CylinderGeometry(0.775, 0.775, 0.22, 24), accentMat);
  liveryRing.position.y = 9.4;
  rocketGroup.add(liveryRing);

  // Payload fairing & nosecone
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.78, 2.5, 24), whiteHullMat);
  nose.position.y = 11.3;
  rocketGroup.add(nose);

  // 4 Titanium grid fins + 4 aerodynamic landing legs
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.08), carbonMat);
    fin.position.set(Math.cos(a) * 0.94, 7.1, Math.sin(a) * 0.94);
    fin.rotation.y = -a;
    rocketGroup.add(fin);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 0.42), carbonMat);
    leg.position.set(Math.cos(a) * 1.1, 1.0, Math.sin(a) * 1.1);
    leg.rotation.y = -a;
    leg.rotation.z = 0.28;
    rocketGroup.add(leg);
  }

  // 3 Engine bells at base
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 14), carbonMat);
    bell.position.set(Math.cos(a) * 0.34, 0.35, Math.sin(a) * 0.34);
    rocketGroup.add(bell);
  }

  // Glowing plasma exhaust flame cone
  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.88, 6.2, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  flameMesh.rotation.x = Math.PI;
  flameMesh.position.y = -2.9;
  rocketGroup.add(flameMesh);

  const engineLight = new THREE.PointLight(0xff9b3d, 0, 48, 1.4);
  engineLight.position.set(0, -1.5, 0);
  rocketGroup.add(engineLight);

  // Billowing launch exhaust smoke puffs
  const smokeSprites: Array<{ mesh: ThreeNS.Mesh; seed: number }> = [];
  for (let i = 0; i < 16; i++) {
    const sm = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.2), sm);
    mesh.position.set((Math.random() - 0.5) * 4, -1.2 - i * 0.9, (Math.random() - 0.5) * 4);
    rocketGroup.add(mesh);
    smokeSprites.push({ mesh, seed: i * 1.73 });
  }

  padGroup.add(rocketGroup);
  return { padGroup, rocketGroup, flameMesh, engineLight, smokeSprites };
}
