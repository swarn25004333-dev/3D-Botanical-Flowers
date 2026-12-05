import * as THREE from 'three';
import { createBiColorRosePetalTexture, createLeafTexture } from '../utils/textures.js';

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
 * High-subdivision, smoothly rounded rose petal with rolled-back upper lip
 * and organic lateral curl (no blocky corners).
 */
function createMacroRosePetalGeo(width, height, cupRadius, curlOut, cornerCurl) {
  const geo = new THREE.PlaneGeometry(width, height, 22, 22);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = THREE.MathUtils.clamp(uv.getX(i), 0, 1);
    const v = THREE.MathUtils.clamp(uv.getY(i), 0, 1);
    const uC = (u - 0.5) * 2; // -1..1

    // Smoothly rounded broad rose petal silhouette (tapers gently at base AND top)
    const baseTaper = Math.pow(Math.sin(v * Math.PI * 0.94), 0.52);
    const topNotch = 1.0 - 0.08 * Math.pow(Math.max(0, 1 - Math.abs(uC) * 2.2), 2) * Math.pow(v, 3);
    const widthScale = Math.max(0.14, baseTaper);

    const wrapAngle = uC * 1.12;
    const r = cupRadius + Math.sin(v * Math.PI * 0.7) * 0.09;

    const px = Math.sin(wrapAngle) * r * widthScale;
    const baseCurve = (Math.cos(wrapAngle) - 1) * r * 0.85;

    // Smooth rolled-back lip along upper 45% + gentle outward corner curl
    const vLip = THREE.MathUtils.clamp((v - 0.55) / 0.45, 0, 1);
    const lipCurl = Math.pow(vLip, 2.1) * curlOut;
    const cornerFlare = Math.pow(Math.abs(uC), 2.4) * Math.pow(v, 1.5) * cornerCurl;

    const pz = baseCurve + lipCurl + cornerFlare;
    const ny = v * height * topNotch - Math.pow(uC, 2) * 0.03 * v;

    pos.setXYZ(i, px, ny, pz);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildDewRoseScene() {
  const root = new THREE.Group();
  root.name = 'BiColorDewRose';
  const rand = mulberry32(5521);

  const petalTex = createBiColorRosePetalTexture();
  const leafTex = createLeafTexture();

  const petalMat = new THREE.MeshPhysicalMaterial({
    map: petalTex.map,
    bumpMap: petalTex.bumpMap,
    bumpScale: 0.014,
    roughness: 0.46,
    metalness: 0.0,
    sheen: 0.78,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color('#ffd6d9'),
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
    side: THREE.DoubleSide,
  });

  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leafTex.map,
    bumpMap: leafTex.bumpMap,
    bumpScale: 0.02,
    alphaTest: 0.35,
    color: new THREE.Color('#2d5618'),
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b5c1e'),
    roughness: 0.5,
  });

  const thornMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b3228'),
    roughness: 0.55,
  });

  const dewMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.015,
    metalness: 0.0,
    transmission: 0.95,
    ior: 1.333,
    thickness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.2,
  });

  const roseAssembly = new THREE.Group();
  roseAssembly.position.set(-0.04, 0.04, 0.0);
  roseAssembly.rotation.set(0.16, 0.1, 0.1);
  roseAssembly.scale.setScalar(1.38);
  root.add(roseAssembly);

  const roseHead = new THREE.Group();
  roseHead.position.set(0, 0.3, 0);
  roseHead.rotation.set(0.28, 0.15, 0.0);
  roseAssembly.add(roseHead);

  // Inner Swirled Bud Cone
  const coreBud = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 16), petalMat);
  coreBud.position.set(0, 0.2, 0);
  roseHead.add(coreBud);

  // 5 concentric Fibonacci-staggered petal tiers (31 sculpted petals total)
  const tiers = [
    { count: 5, w: 0.34, h: 0.48, cup: 0.11, curl: 0.035, corner: 0.015, zOff: 0.08, yOff: 0.09, tilt: 0.08, offset: 0.2 },
    { count: 6, w: 0.48, h: 0.58, cup: 0.16, curl: 0.065, corner: 0.045, zOff: 0.12, yOff: 0.06, tilt: 0.18, offset: 0.65 },
    { count: 6, w: 0.62, h: 0.68, cup: 0.21, curl: 0.1, corner: 0.075, zOff: 0.17, yOff: 0.02, tilt: 0.32, offset: 0.12 },
    { count: 7, w: 0.76, h: 0.74, cup: 0.27, curl: 0.14, corner: 0.11, zOff: 0.22, yOff: -0.02, tilt: 0.52, offset: 0.45 },
    { count: 7, w: 0.88, h: 0.78, cup: 0.32, curl: 0.18, corner: 0.14, zOff: 0.26, yOff: -0.05, tilt: 0.78, offset: 0.88 },
  ];

  tiers.forEach((tier, tIdx) => {
    const geo = createMacroRosePetalGeo(tier.w, tier.h, tier.cup, tier.curl, tier.corner);
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + tier.offset + (rand() - 0.5) * 0.12;
      const wrap = new THREE.Group();
      wrap.rotation.y = a;

      const p = new THREE.Mesh(geo, petalMat);
      p.position.set(0, tier.yOff, tier.zOff);
      p.rotation.x = tier.tilt + (tIdx === 4 && i === 0 ? 0.18 : 0) + (rand() - 0.5) * 0.08;
      p.rotation.z = (rand() - 0.5) * 0.08;
      p.castShadow = true;
      p.receiveShadow = true;
      wrap.add(p);
      roseHead.add(wrap);
    }
  });

  // Update matrices and populate ~260 realistic refractive morning dew drops
  roseAssembly.updateMatrixWorld(true);
  const dewGeo = new THREE.SphereGeometry(1, 12, 12);
  const dewMeshes = [];

  roseHead.traverse((child) => {
    if (child.isMesh && child.geometry && child.geometry !== dewGeo && child !== coreBud) {
      const posAttr = child.geometry.attributes.position;
      for (let k = 0; k < 9; k++) {
        const idx = Math.floor(rand() * posAttr.count);
        const v = new THREE.Vector3().fromBufferAttribute(posAttr, idx);
        if (v.y > 0.16) {
          v.applyMatrix4(child.matrixWorld);
          roseHead.worldToLocal(v);
          dewMeshes.push({ pos: v, r: 0.008 + rand() * 0.018 });
        }
      }
    }
  });

  const dewInst = new THREE.InstancedMesh(dewGeo, dewMat, dewMeshes.length);
  const dummy = new THREE.Object3D();
  dewMeshes.forEach((d, idx) => {
    dummy.position.copy(d.pos);
    dummy.scale.set(d.r, d.r * 0.78, d.r);
    dummy.updateMatrix();
    dewInst.setMatrixAt(idx, dummy.matrix);
  });
  dewInst.instanceMatrix.needsUpdate = true;
  roseHead.add(dewInst);

  // Receptacle & 5 realistic spreading calyx sepals
  const receptacle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), stemMat);
  receptacle.scale.set(1, 1.35, 1);
  receptacle.position.set(0, -0.08, 0);
  roseHead.add(receptacle);

  const sepalGeo = new THREE.ConeGeometry(0.052, 0.36, 6);
  sepalGeo.translate(0, 0.18, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const sWrap = new THREE.Group();
    sWrap.rotation.y = a;
    const sep = new THREE.Mesh(sepalGeo, stemMat);
    sep.position.set(0, -0.09, 0.08);
    sep.rotation.x = 1.28;
    sWrap.add(sep);
    roseHead.add(sWrap);
  }

  // Stem with subtle thorns
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.25, 0),
    new THREE.Vector3(0.05, -0.45, -0.04),
    new THREE.Vector3(0.12, -1.45, -0.08),
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 20, 0.036, 10, false), stemMat);
  roseAssembly.add(stem);

  const thornGeo = new THREE.ConeGeometry(0.016, 0.065, 6);
  thornGeo.rotateZ(Math.PI * 0.42);
  [0.32, 0.56, 0.78].forEach((t, i) => {
    const pt = stemCurve.getPoint(t);
    const thorn = new THREE.Mesh(thornGeo, thornMat);
    thorn.position.copy(pt);
    thorn.rotation.y = i * 2.1;
    roseAssembly.add(thorn);
  });

  // Compound 3-leaflet serrated rose leaf branches with dewy gloss
  const leafletGeo = new THREE.PlaneGeometry(0.36, 0.52, 8, 10);
  const lPos = leafletGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    const y = Math.max(0, lPos.getY(i) + 0.26);
    const v = THREE.MathUtils.clamp(y / 0.52, 0, 1);
    lPos.setXYZ(i, x, y, -Math.pow(v, 1.7) * 0.1 + Math.abs(x) * 0.12 * Math.sin(v * Math.PI));
  }
  leafletGeo.computeVertexNormals();

  function createCompoundRoseLeaf(scale = 1.0) {
    const branch = new THREE.Group();
    const petiole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.012, 0.36, 6),
      stemMat
    );
    petiole.rotation.x = Math.PI * 0.5;
    petiole.position.z = 0.18;
    branch.add(petiole);

    // Terminal leaflet
    const topLeaf = new THREE.Mesh(leafletGeo, leafMat);
    topLeaf.position.set(0, 0, 0.32);
    topLeaf.rotation.x = Math.PI * 0.44;
    branch.add(topLeaf);

    // Pair of lateral leaflets
    for (const side of [-1, 1]) {
      const sideLeaf = new THREE.Mesh(leafletGeo, leafMat);
      sideLeaf.position.set(side * 0.03, 0, 0.18);
      sideLeaf.rotation.set(Math.PI * 0.46, 0, side * -1.05);
      sideLeaf.scale.setScalar(0.8);
      branch.add(sideLeaf);
    }

    branch.scale.setScalar(scale);
    return branch;
  }

  const branchSpecs = [
    { pos: [0.04, -0.34, -0.02], rot: [0.22, -0.85, -0.25], scale: 0.95 },
    { pos: [0.06, -0.58, 0.0], rot: [0.28, 0.95, 0.2], scale: 1.08 },
    { pos: [0.09, -0.86, -0.04], rot: [0.35, -0.45, -0.18], scale: 1.02 },
  ];
  branchSpecs.forEach((bs) => {
    const b = createCompoundRoseLeaf(bs.scale);
    b.position.set(...bs.pos);
    b.rotation.set(...bs.rot);
    roseAssembly.add(b);
  });

  function update(time) {
    roseAssembly.rotation.z = 0.1 + Math.sin(time * 0.75) * 0.018;
    roseHead.rotation.x = 0.28 + Math.cos(time * 0.9) * 0.014;
  }

  return { group: root, update };
}
