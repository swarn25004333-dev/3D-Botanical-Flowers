import * as THREE from 'three';
import { createLeafTexture, createWhitePetalTexture } from '../utils/textures.js';

// Seeded PRNG for deterministic, sculpted botanical placement
function mulberry32(seed) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a cupped, slightly crinkled campanula petal geometry.
 * Base at (0,0,0), extending along +Y and curving outward/inward.
 */
function createCuppedPetalGeometry() {
  const geo = new THREE.PlaneGeometry(0.42, 0.56, 10, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i) + 0.28); // shift so base is at y=0, tip at y=0.56
    const u = x / 0.21; // -1..1
    const v = THREE.MathUtils.clamp(y / 0.56, 0, 1); // 0..1

    // Taper base and round the tip
    const widthProfile = Math.sin(Math.pow(v, 0.55) * Math.PI * 0.92) * 1.15;
    const nx = x * Math.max(0.18, widthProfile);

    // Cupped bowl curvature + slight crinkle at edge
    const cupZ = Math.pow(v, 1.35) * 0.16 - (1 - u * u) * 0.045 * Math.sin(v * Math.PI);
    const crinkle = Math.sin(u * 5.0 + v * 3.0) * 0.012 * v;
    const ny = y * (1 - 0.08 * Math.pow(v, 2));

    pos.setXYZ(i, nx, ny, cupZ + crinkle);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a curved, midrib-creased leaf plane geometry.
 * Base at (0,0,0), tip at +Y.
 */
function createLeafGeometry() {
  const geo = new THREE.PlaneGeometry(0.52, 0.68, 6, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i) + 0.34);
    const v = THREE.MathUtils.clamp(y / 0.68, 0, 1); // 0..1
    const u = Math.abs(x) / 0.26;

    // Arch downward along length & V-crease along midrib
    const archZ = -Math.pow(v, 1.8) * 0.18 + u * 0.045 * Math.sin(v * Math.PI);
    const ny = y - Math.pow(v, 2.2) * 0.06;
    pos.setXYZ(i, x, ny, archZ);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildWhiteBushScene() {
  const root = new THREE.Group();
  root.name = 'WhiteCampanulaBush';
  const rand = mulberry32(4219);

  const petalTex = createWhitePetalTexture();
  const leafTex = createLeafTexture();

  const petalMat = new THREE.MeshPhysicalMaterial({
    map: petalTex.map,
    bumpMap: petalTex.bumpMap,
    bumpScale: 0.008,
    color: new THREE.Color('#ffffff'),
    roughness: 0.36,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#fff9f0'),
    side: THREE.DoubleSide,
  });

  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leafTex.map,
    bumpMap: leafTex.bumpMap,
    bumpScale: 0.015,
    alphaTest: 0.35,
    roughness: 0.44,
    metalness: 0.02,
    clearcoat: 0.32,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b6e28'),
    roughness: 0.65,
    metalness: 0.0,
  });

  const budMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#95b874'),
    roughness: 0.48,
  });

  const stamenMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8ecc2'),
    roughness: 0.4,
  });

  const petalGeo = createCuppedPetalGeometry();
  const leafGeo = createLeafGeometry();
  const sepalGeo = new THREE.ConeGeometry(0.035, 0.14, 5);
  sepalGeo.translate(0, 0.07, 0);

  const animatedItems = [];

  // Helper to build a single 5-petaled white campanula bloom
  function createFlower(scale = 1.0) {
    const flower = new THREE.Group();

    // 5 cupped petals arranged in a circle
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + (rand() - 0.5) * 0.12;
      const pWrap = new THREE.Group();
      pWrap.rotation.y = angle;

      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.x = 0.68 + (rand() - 0.5) * 0.14; // cupped open angle
      petal.rotation.z = (rand() - 0.5) * 0.08;
      petal.castShadow = true;
      petal.receiveShadow = true;
      pWrap.add(petal);
      flower.add(pWrap);
    }

    // 5 green calyx sepals underneath
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + 0.31;
      const sWrap = new THREE.Group();
      sWrap.rotation.y = angle;
      const sepal = new THREE.Mesh(sepalGeo, stemMat);
      sepal.rotation.x = 1.05;
      sepal.position.y = -0.02;
      sWrap.add(sepal);
      flower.add(sWrap);
    }

    // Center pistil & stamens
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), stamenMat);
    center.position.y = 0.05;
    flower.add(center);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.11, 5), stamenMat);
      st.position.set(Math.cos(a) * 0.04, 0.08, Math.sin(a) * 0.04);
      st.rotation.z = -Math.cos(a) * 0.25;
      st.rotation.x = Math.sin(a) * 0.25;
      flower.add(st);
    }

    flower.scale.setScalar(scale);
    return flower;
  }

  // Helper to build a round green flower bud
  function createBud(scale = 1.0) {
    const bud = new THREE.Group();
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), budMat);
    bulb.scale.set(1, 1.15, 1);
    bud.add(bulb);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sWrap = new THREE.Group();
      sWrap.rotation.y = a;
      const sep = new THREE.Mesh(sepalGeo, stemMat);
      sep.rotation.x = 0.42;
      sep.position.y = -0.04;
      sep.scale.set(1.2, 1.25, 1.2);
      sWrap.add(sep);
      bud.add(sWrap);
    }
    bud.scale.setScalar(scale);
    return bud;
  }

  // Helper to create an arching stem from base to tip
  function createStem(p0, p1, p2, rBase = 0.026, rTip = 0.014) {
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const geo = new THREE.TubeGeometry(curve, 12, (rBase + rTip) * 0.5, 6, false);
    const mesh = new THREE.Mesh(geo, stemMat);
    mesh.castShadow = true;
    return { mesh, curve };
  }

  // 1. Converging bottom stems (matching the visible V-bundle at the bottom of Image 1)
  const baseCenter = new THREE.Vector3(0, -1.55, 0);
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const spread = 0.22 + rand() * 0.38;
    const p0 = new THREE.Vector3(Math.cos(angle) * 0.14, -1.62 + rand() * 0.1, Math.sin(angle) * 0.14);
    const p1 = new THREE.Vector3(Math.cos(angle) * spread * 0.7, -1.1, Math.sin(angle) * spread * 0.7);
    const p2 = new THREE.Vector3(Math.cos(angle) * spread * 1.4, -0.4 + rand() * 0.5, Math.sin(angle) * spread * 1.4);
    const { mesh } = createStem(p0, p1, p2, 0.025, 0.016);
    root.add(mesh);
  }

  // Shared pool of 5 depth-shaded leaf materials for fast rendering
  const leafMats = [0.68, 0.78, 0.88, 0.96, 1.04].map((shade) => {
    const m = leafMat.clone();
    m.color.setRGB(shade, shade * 1.02, shade * 0.96);
    return m;
  });

  // 2. Dense dome of serrated green leaves (matching Image 1's rounded foliage mound)
  const leafCount = 135;
  for (let i = 0; i < leafCount; i++) {
    const layerT = i / leafCount;
    // Distribute across a rounded dome from y = -1.15 up to y = 0.35
    const phi = Math.acos(1 - 1.32 * (0.15 + 0.85 * rand())); // mostly upper/outer hemisphere
    const theta = rand() * Math.PI * 2;
    const radiusX = 0.75 + rand() * 0.65;
    const radiusY = 0.62 + rand() * 0.38;
    const radiusZ = 0.72 + rand() * 0.6;

    const x = Math.sin(phi) * Math.cos(theta) * radiusX;
    const y = -0.52 + Math.cos(phi) * radiusY - (1 - Math.sin(phi)) * 0.15;
    const z = Math.sin(phi) * Math.sin(theta) * radiusZ;

    // Pick depth-shaded material from pool
    const shadeIdx = Math.min(4, Math.floor((Math.hypot(x, z) / 1.15) * 4.99));
    const leaf = new THREE.Mesh(leafGeo, leafMats[shadeIdx]);
    leaf.position.set(x, y, z);

    // Orient leaf outward from bush center with natural droop
    const outDir = new THREE.Vector3(x, y + 0.45, z).normalize();
    const dummy = new THREE.Object3D();
    dummy.position.set(0, 0, 0);
    dummy.lookAt(outDir);
    leaf.quaternion.copy(dummy.quaternion);
    leaf.rotateX(Math.PI * 0.38 + (rand() - 0.5) * 0.45);
    leaf.rotateZ((rand() - 0.5) * 0.55);

    const s = 0.72 + rand() * 0.52 + (layerT < 0.3 ? 0.15 : 0);
    leaf.scale.set(s, s, s);
    leaf.castShadow = true;
    leaf.receiveShadow = true;

    root.add(leaf);
    if (i % 4 === 0) {
      animatedItems.push({
        obj: leaf,
        baseRot: leaf.rotation.clone(),
        phase: rand() * Math.PI * 2,
        amp: 0.025 + rand() * 0.02,
      });
    }
  }

  // 3. Sculpted White Flowers matching Image 1's exact silhouette
  // [x, y, z, scale, tiltX, tiltY, tiltZ]
  const flowerSpecs = [
    // Top-center lush cluster
    [0.05, 0.92, 0.28, 1.05, 0.95, 0.1, 0.0],
    [-0.28, 0.85, 0.32, 0.98, 1.05, -0.35, 0.1],
    [0.36, 0.88, 0.22, 0.96, 0.98, 0.35, -0.1],
    [0.08, 0.62, 0.52, 1.08, 1.25, 0.05, 0.0],
    [-0.35, 0.58, 0.48, 0.94, 1.22, -0.4, 0.15],
    [0.44, 0.62, 0.42, 0.95, 1.18, 0.45, -0.15],
    [-0.1, 1.12, -0.05, 0.92, 0.72, -0.1, 0.0],
    [0.24, 1.08, -0.08, 0.9, 0.75, 0.25, 0.0],
    [0.62, 0.96, -0.05, 0.88, 0.88, 0.6, -0.2],
    [-0.18, 0.74, 0.56, 0.96, 1.12, -0.18, 0.05],
    [0.26, 0.76, 0.52, 0.94, 1.15, 0.22, -0.05],
    [0.58, 0.45, 0.58, 0.9, 1.32, 0.52, -0.15],
    [-0.58, 0.68, 0.44, 0.9, 1.18, -0.55, 0.15],

    // Top-left high arching bloom (very distinct in Image 1)
    [-0.88, 1.16, 0.08, 0.95, 1.05, -0.95, 0.2],
    [-0.58, 0.98, 0.02, 0.86, 0.85, -0.55, 0.1],

    // Far-left & lower-left drooping blooms (distinct in Image 1)
    [-1.42, 0.82, 0.12, 0.96, 1.28, -1.25, 0.18],
    [-1.34, 0.38, 0.25, 0.92, 1.48, -1.15, 0.25],
    [-0.95, 0.66, 0.32, 0.88, 1.2, -0.85, 0.12],

    // Right arching blooms (distinct in Image 1)
    [0.98, 0.92, 0.12, 0.94, 1.05, 0.9, -0.2],
    [1.18, 0.72, 0.22, 0.92, 1.18, 1.1, -0.15],
    [1.52, 0.68, 0.05, 0.88, 1.22, 1.32, -0.22],
    [1.14, 0.34, 0.35, 0.88, 1.38, 1.05, -0.25],

    // Back-side blooms so 360-degree 3D orbit looks full and natural
    [-0.45, 0.88, -0.48, 0.92, -0.88, -0.4, 0.0],
    [0.35, 0.92, -0.52, 0.9, -0.92, 0.35, 0.0],
    [0.0, 0.72, -0.64, 0.94, -1.15, 0.0, 0.0],
    [-0.82, 0.62, -0.45, 0.86, -1.1, -0.85, 0.0],
    [0.85, 0.58, -0.42, 0.86, -1.12, 0.85, 0.0],
  ];

  flowerSpecs.forEach(([x, y, z, scale, rx, ry, rz]) => {
    const p0 = new THREE.Vector3(x * 0.25, -0.95, z * 0.25);
    const p1 = new THREE.Vector3(x * 0.65, y * 0.35 - 0.2, z * 0.65);
    const p2 = new THREE.Vector3(x, y, z);
    const { mesh: stem } = createStem(p0, p1, p2, 0.02, 0.012);
    root.add(stem);

    const flower = createFlower(scale);
    flower.position.copy(p2);
    flower.rotation.set(rx, ry, rz);
    root.add(flower);

    animatedItems.push({
      obj: flower,
      baseRot: flower.rotation.clone(),
      phase: rand() * Math.PI * 2,
      amp: 0.032,
    });
  });

  // 4. Green Flower Buds (including prominent mid-left bud)
  const budSpecs = [
    [-0.68, 0.42, 0.56, 1.12], // prominent mid-left bud from Image 1
    [-0.42, 0.36, 0.62, 0.88],
    [0.68, 0.44, 0.52, 0.95],
    [0.92, 0.48, 0.38, 0.85],
    [-0.95, 0.46, 0.45, 0.82],
    [0.25, 0.42, 0.64, 0.84],
    [-0.15, 0.98, 0.22, 0.78],
    [0.48, 1.02, 0.12, 0.76],
    [-0.6, 0.78, -0.35, 0.85],
    [0.55, 0.75, -0.38, 0.85],
  ];

  budSpecs.forEach(([x, y, z, scale]) => {
    const p0 = new THREE.Vector3(x * 0.3, -0.8, z * 0.3);
    const p1 = new THREE.Vector3(x * 0.7, y * 0.4 - 0.1, z * 0.7);
    const p2 = new THREE.Vector3(x, y, z);
    const { mesh: stem } = createStem(p0, p1, p2, 0.016, 0.01);
    root.add(stem);

    const bud = createBud(scale);
    bud.position.copy(p2);
    bud.rotation.set(0.5 + rand() * 0.4, rand() * Math.PI * 2, 0);
    root.add(bud);
  });

  // Gentle organic sway update
  function update(time) {
    for (let i = 0; i < animatedItems.length; i++) {
      const item = animatedItems[i];
      item.obj.rotation.x = item.baseRot.x + Math.sin(time * 1.15 + item.phase) * item.amp;
      item.obj.rotation.z = item.baseRot.z + Math.cos(time * 0.95 + item.phase) * item.amp * 0.7;
    }
  }

  return { group: root, update };
}
