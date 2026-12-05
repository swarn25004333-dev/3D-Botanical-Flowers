import * as THREE from 'three';
import {
  createStargazerLilyTextures,
  createWiltingLilyBudTexture,
} from '../utils/textures.js';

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
 * Creates a true 3D sculpted Stargazer Lily petal with central keel,
 * forward flare, strong tip recurve, and ruffled edges.
 * All exponent bases are strictly clamped to [0, 1] to prevent NaN.
 */
function create3DLilyPetalGeometry(width = 0.44, length = 0.9, recurveStrength = 0.44, waveAmp = 0.036) {
  const segU = 18;
  const segV = 28;
  const geo = new THREE.PlaneGeometry(width, length, segU, segV);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = THREE.MathUtils.clamp(uv.getX(i), 0, 1);
    const v = THREE.MathUtils.clamp(uv.getY(i), 0, 1);
    const uC = (u - 0.5) * 2; // -1..1

    const widthProfile =
      Math.sin(Math.pow(v, 0.58) * Math.PI * 0.96) * (1 - 0.12 * Math.pow(v, 3));
    const nx = uC * (width * 0.5) * Math.max(0.06, widthProfile);

    // 3D trumpet arch forward (+Z), then graceful recurve backward (-Z) at the tip
    const archForward = Math.sin(v * Math.PI * 0.72) * 0.18;
    const tRec = THREE.MathUtils.clamp((v - 0.42) / 0.58, 0, 1);
    const tipRecurve = -Math.pow(tRec, 1.85) * recurveStrength;

    // 3D midrib keel + ruffled lateral edges
    const keel = (1 - Math.abs(uC)) * 0.045 * Math.sin(v * Math.PI);
    const edgeWave =
      Math.sin(v * 14.0 + uC * 2.0) *
      waveAmp *
      Math.pow(Math.abs(uC), 1.5) *
      Math.sin(v * Math.PI);

    const ny = v * length * (1 - 0.14 * Math.pow(v, 2.4));
    const nz = archForward + tipRecurve + keel + edgeWave;

    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates dense 3D fuzzy white hair filaments (LineSegments) and micro-dots (Points)
 * around a 3D petal's perimeter edges and surface normals.
 */
function build3DFuzzyHair(geometry, rand, opts = {}) {
  const {
    edgeCount = 640,
    surfaceCount = 320,
    minLen = 0.04,
    maxLen = 0.105,
    edgeCol = new THREE.Color('#ffffff'),
    tipCol = new THREE.Color('#ffd6ea'),
    surfaceCol = new THREE.Color('#ff88bb'),
  } = opts;

  const posAttr = geometry.attributes.position;
  const normAttr = geometry.attributes.normal;
  const uvAttr = geometry.attributes.uv;

  const linePos = [];
  const lineCol = [];
  const dotPos = [];
  const dotCol = [];

  const edgeIndices = [];
  const innerIndices = [];

  for (let i = 0; i < posAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    if (v > 0.06 && (u < 0.09 || u > 0.91 || v > 0.92)) {
      edgeIndices.push(i);
    } else if (v > 0.05) {
      innerIndices.push(i);
    }
  }

  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();
  const vOut = new THREE.Vector3();

  for (let i = 0; i < edgeCount; i++) {
    const idx = edgeIndices[Math.floor(rand() * edgeIndices.length)];
    vPos.fromBufferAttribute(posAttr, idx);
    vNorm.fromBufferAttribute(normAttr, idx);
    const u = uvAttr.getX(idx);
    const v = uvAttr.getY(idx);

    const side = u < 0.5 ? -1 : 1;
    vOut.set(
      side * (0.75 + rand() * 0.5),
      (v > 0.85 ? 0.65 : 0.12) + (rand() - 0.5) * 0.55,
      (rand() - 0.5) * 0.65
    );
    vOut.addScaledVector(vNorm, (rand() - 0.3) * 0.45);
    if (vOut.lengthSq() < 1e-6) vOut.set(side, 0.2, 0.2);
    vOut.normalize();

    const len = minLen + rand() * (maxLen - minLen);
    const mx = vPos.x + vOut.x * len * 0.55 + (rand() - 0.5) * 0.014;
    const my = vPos.y + vOut.y * len * 0.55 + (rand() - 0.5) * 0.014;
    const mz = vPos.z + vOut.z * len * 0.55 + (rand() - 0.5) * 0.014;

    const ex = vPos.x + vOut.x * len + (rand() - 0.5) * 0.022;
    const ey = vPos.y + vOut.y * len + (rand() - 0.5) * 0.022;
    const ez = vPos.z + vOut.z * len + (rand() - 0.5) * 0.022;

    linePos.push(vPos.x, vPos.y, vPos.z, mx, my, mz);
    linePos.push(mx, my, mz, ex, ey, ez);

    lineCol.push(
      edgeCol.r, edgeCol.g, edgeCol.b,
      tipCol.r, tipCol.g, tipCol.b,
      tipCol.r, tipCol.g, tipCol.b,
      tipCol.r * 0.55, tipCol.g * 0.55, tipCol.b * 0.55
    );

    if (i % 2 === 0) {
      dotPos.push(
        vPos.x + vOut.x * len * 0.32,
        vPos.y + vOut.y * len * 0.32,
        vPos.z + vOut.z * len * 0.32
      );
      dotCol.push(edgeCol.r, edgeCol.g, edgeCol.b);
    }
  }

  for (let i = 0; i < surfaceCount; i++) {
    const idx = innerIndices[Math.floor(rand() * innerIndices.length)];
    vPos.fromBufferAttribute(posAttr, idx);
    vNorm.fromBufferAttribute(normAttr, idx);

    const sx = vPos.x + (rand() - 0.5) * 0.028;
    const sy = vPos.y + (rand() - 0.5) * 0.028;
    const sz = vPos.z + vNorm.z * 0.004;

    const len = 0.015 + rand() * 0.026;
    const ex = sx + vNorm.x * len + (rand() - 0.5) * 0.016;
    const ey = sy + vNorm.y * len + (rand() - 0.5) * 0.016;
    const ez = sz + vNorm.z * len + (rand() - 0.5) * 0.016;

    linePos.push(sx, sy, sz, ex, ey, ez);
    const c = i % 3 === 0 ? edgeCol : surfaceCol;
    lineCol.push(c.r, c.g, c.b, c.r * 0.6, c.g * 0.6, c.b * 0.6);
  }

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineCol, 3));

  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPos, 3));
  dotGeo.setAttribute('color', new THREE.Float32BufferAttribute(dotCol, 3));

  return { lineGeo, dotGeo };
}

export function buildStargazerLilyScene() {
  const root = new THREE.Group();
  root.name = 'FuzzyStargazerLilies';
  const rand = mulberry32(2026);

  const lilyTex = createStargazerLilyTextures();
  const wiltingTex = createWiltingLilyBudTexture();

  // Rich 3D lit petal material with bump depth & subtle glowing rim/throat
  const petalMat = new THREE.MeshStandardMaterial({
    map: lilyTex.map,
    emissiveMap: lilyTex.emissiveMap,
    emissive: new THREE.Color('#ffd0e4'),
    emissiveIntensity: 0.35,
    bumpMap: lilyTex.bumpMap,
    bumpScale: 0.024,
    roughness: 0.62,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const hairLineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const hairDotMat = new THREE.PointsMaterial({
    size: 0.017,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#275c18'),
    roughness: 0.62,
  });

  const filamentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a6d63c'),
    emissive: new THREE.Color('#426610'),
    emissiveIntensity: 0.3,
    roughness: 0.45,
  });

  const antherMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c85814'),
    emissive: new THREE.Color('#4d1c04'),
    emissiveIntensity: 0.25,
    roughness: 0.75,
  });

  const stigmaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a9828'),
    roughness: 0.48,
  });

  const budMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7ea832'),
    emissive: new THREE.Color('#243a0a'),
    emissiveIntensity: 0.25,
    roughness: 0.65,
  });

  const wiltingMat = new THREE.MeshStandardMaterial({
    map: wiltingTex,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const outerPetalGeo = create3DLilyPetalGeometry(0.42, 0.88, 0.44, 0.032);
  const innerPetalGeo = create3DLilyPetalGeometry(0.5, 0.92, 0.38, 0.038);

  const outerHair = build3DFuzzyHair(outerPetalGeo, rand);
  const innerHair = build3DFuzzyHair(innerPetalGeo, rand);

  const animatedFlowers = [];

  function create3DLily(scale = 1.0, tiltVariation = 0) {
    const lily = new THREE.Group();

    // 6 3D petals (3 outer sepals + 3 inner petals) flaring outward in 3D space
    for (let i = 0; i < 6; i++) {
      const isOuter = i % 2 === 0;
      const angle = (i / 6) * Math.PI * 2 + 0.18 + (rand() - 0.5) * 0.08;
      const wrap = new THREE.Group();
      wrap.rotation.z = angle;

      const geo = isOuter ? outerPetalGeo : innerPetalGeo;
      const hair = isOuter ? outerHair : innerHair;

      const pGroup = new THREE.Group();
      pGroup.rotation.x = (isOuter ? -0.22 : -0.06) + (rand() - 0.5) * 0.1 + tiltVariation;
      pGroup.rotation.y = (rand() - 0.5) * 0.1;

      pGroup.add(new THREE.Mesh(geo, petalMat));
      pGroup.add(new THREE.LineSegments(hair.lineGeo, hairLineMat));
      pGroup.add(new THREE.Points(hair.dotGeo, hairDotMat));

      wrap.add(pGroup);
      lily.add(wrap);
    }

    // 6 3D curved lime-green filaments extending into +Z with rust-orange anthers
    const antherGeo = new THREE.CapsuleGeometry(0.024, 0.078, 5, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.35 + (rand() - 0.5) * 0.12;
      const spread = 0.18 + rand() * 0.08;
      const len = 0.44 + rand() * 0.08;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0.02),
        new THREE.Vector3(Math.cos(a) * spread * 0.45, Math.sin(a) * spread * 0.45, len * 0.55),
        new THREE.Vector3(Math.cos(a) * spread * 1.15, Math.sin(a) * spread * 1.15 - 0.06, len),
      ]);
      lily.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.011, 6, false), filamentMat));

      const tipPos = curve.getPoint(1);
      const anther = new THREE.Mesh(antherGeo, antherMat);
      anther.position.copy(tipPos);
      anther.rotation.set(0.75 + rand() * 0.5, a, 0.55 + rand() * 0.4);
      lily.add(anther);
    }

    // Central 3D pale-green pistil & 3-lobed stigma
    const pistilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(0.02, -0.02, 0.28),
      new THREE.Vector3(0.04, -0.05, 0.54),
    ]);
    lily.add(new THREE.Mesh(new THREE.TubeGeometry(pistilCurve, 12, 0.015, 6, false), filamentMat));

    const stigma = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), stigmaMat);
    stigma.scale.set(1.2, 1.0, 1.3);
    stigma.position.copy(pistilCurve.getPoint(1));
    lily.add(stigma);

    lily.scale.setScalar(scale);
    return lily;
  }

  // 1. 3 Open 3D Stargazer Lilies matching reference image positions & angles
  const lilySpecs = [
    { pos: [-0.46, 0.52, 0.14], rot: [0.22, -0.58, 0.42], scale: 0.94, tilt: 0.0 },
    { pos: [0.44, 0.02, 0.24], rot: [0.16, 0.48, -0.25], scale: 1.04, tilt: -0.04 },
    { pos: [-0.26, -0.64, 0.16], rot: [0.46, -0.34, 0.55], scale: 0.94, tilt: -0.06 },
  ];

  lilySpecs.forEach((spec, idx) => {
    const f = create3DLily(spec.scale, spec.tilt);
    f.position.set(...spec.pos);
    f.rotation.set(...spec.rot);
    root.add(f);
    animatedFlowers.push({ obj: f, baseRot: f.rotation.clone(), phase: idx * 1.6 });
  });

  // 2. Top-Right Vertical Unopened 3D Green Bud (with strictly clamped t -> zero NaN!)
  const topBudGroup = new THREE.Group();
  topBudGroup.position.set(0.32, 1.12, -0.18);
  topBudGroup.rotation.set(0.06, 0.1, -0.06);

  const topBudGeo = new THREE.ConeGeometry(0.11, 0.56, 14, 10);
  const tbPos = topBudGeo.attributes.position;
  for (let i = 0; i < tbPos.count; i++) {
    const y = tbPos.getY(i);
    const t = THREE.MathUtils.clamp((y + 0.28) / 0.56, 0, 1);
    const bulge = Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.45;
    tbPos.setX(i, tbPos.getX(i) * Math.max(0.12, bulge));
    tbPos.setZ(i, tbPos.getZ(i) * Math.max(0.12, bulge));
  }
  topBudGeo.computeVertexNormals();
  topBudGroup.add(new THREE.Mesh(topBudGeo, budMat));

  const budHairPos = [];
  const budHairCol = [];
  const bPosAttr = topBudGeo.attributes.position;
  const bNormAttr = topBudGeo.attributes.normal;
  for (let i = 0; i < 380; i++) {
    const idx = Math.floor(rand() * bPosAttr.count);
    const px = bPosAttr.getX(idx);
    const py = bPosAttr.getY(idx);
    const pz = bPosAttr.getZ(idx);
    const nx = bNormAttr.getX(idx);
    const ny = bNormAttr.getY(idx);
    const nz = bNormAttr.getZ(idx);
    const len = 0.02 + rand() * 0.035;
    budHairPos.push(px, py, pz, px + nx * len, py + ny * len, pz + nz * len);
    budHairCol.push(0.75, 0.92, 0.45, 0.95, 1.0, 0.8);
  }
  const budHairGeo = new THREE.BufferGeometry();
  budHairGeo.setAttribute('position', new THREE.Float32BufferAttribute(budHairPos, 3));
  budHairGeo.setAttribute('color', new THREE.Float32BufferAttribute(budHairCol, 3));
  topBudGroup.add(new THREE.LineSegments(budHairGeo, hairLineMat));
  root.add(topBudGroup);

  // 3. Lower-Right Drooping 3D Pale-Greenish-Pink Bell Bud
  const wiltGroup = new THREE.Group();
  wiltGroup.position.set(0.76, -0.62, -0.04);
  wiltGroup.rotation.set(0.1, -0.15, -0.12);

  const wiltPetalGeo = create3DLilyPetalGeometry(0.24, 0.54, 0.14, 0.02);
  const wiltHair = build3DFuzzyHair(wiltPetalGeo, rand, {
    edgeCount: 220,
    surfaceCount: 120,
    minLen: 0.03,
    maxLen: 0.075,
    edgeCol: new THREE.Color('#f5d0e0'),
    tipCol: new THREE.Color('#c8d888'),
    surfaceCol: new THREE.Color('#c4889c'),
  });

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const wrap = new THREE.Group();
    wrap.rotation.y = a;

    const pWrap = new THREE.Group();
    pWrap.rotation.x = Math.PI - 0.34;
    pWrap.add(new THREE.Mesh(wiltPetalGeo, wiltingMat));
    pWrap.add(new THREE.LineSegments(wiltHair.lineGeo, hairLineMat));
    wrap.add(pWrap);
    wiltGroup.add(wrap);
  }
  root.add(wiltGroup);

  // 4. 3D Curved Green Stems & Lance Leaves
  const stemBase = new THREE.Vector3(0.18, -1.48, -0.2);
  const stemPaths = [
    [stemBase, new THREE.Vector3(0.02, -0.42, -0.22), new THREE.Vector3(-0.36, 0.44, -0.04)],
    [stemBase, new THREE.Vector3(0.22, -0.52, -0.18), new THREE.Vector3(0.36, 0.0, 0.04)],
    [stemBase, new THREE.Vector3(0.02, -0.98, -0.12), new THREE.Vector3(-0.2, -0.64, -0.02)],
    [stemBase, new THREE.Vector3(0.24, 0.1, -0.24), new THREE.Vector3(0.32, 0.88, -0.18)],
    [
      new THREE.Vector3(0.26, -0.7, -0.16),
      new THREE.Vector3(0.56, -0.4, -0.1),
      new THREE.Vector3(0.76, -0.62, -0.04),
    ],
  ];
  stemPaths.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const r = idx === 4 ? 0.018 : 0.025;
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, r, 7, false), stemMat));
  });

  const leafGeo = new THREE.PlaneGeometry(0.16, 0.65, 4, 8);
  const lPos = leafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    const y = Math.max(0, lPos.getY(i) + 0.325);
    const v = THREE.MathUtils.clamp(y / 0.65, 0, 1);
    const w = Math.sin(Math.pow(v, 0.6) * Math.PI);
    lPos.setXYZ(i, x * Math.max(0.1, w), y, -Math.pow(v, 1.8) * 0.14);
  }
  leafGeo.computeVertexNormals();

  [
    { pos: [0.12, -0.9, -0.2], rot: [0.4, 0.2, -0.65], scale: 1.0 },
    { pos: [0.18, -0.52, -0.22], rot: [0.35, -0.15, 0.55], scale: 0.95 },
    { pos: [0.22, 0.35, -0.24], rot: [0.3, 0.1, -0.42], scale: 0.85 },
  ].forEach((s) => {
    const l = new THREE.Mesh(leafGeo, stemMat);
    l.position.set(...s.pos);
    l.rotation.set(...s.rot);
    l.scale.setScalar(s.scale);
    root.add(l);
  });

  // 5. Subtle 3D horizontal silk wisps behind the blossoms
  const wispPos = [];
  const wispCol = [];
  for (let i = 0; i < 160; i++) {
    const y = -0.82 + rand() * 1.8;
    const x0 = -0.72 + rand() * 1.08;
    const len = 0.24 + rand() * 0.55;
    const z = -0.08 - rand() * 0.18;
    wispPos.push(x0, y, z, x0 + len, y + (rand() - 0.5) * 0.035, z);
    const a = 0.18 + rand() * 0.25;
    wispCol.push(a, a * 0.92, a * 0.98, a * 0.28, a * 0.26, a * 0.3);
  }
  const wispGeo = new THREE.BufferGeometry();
  wispGeo.setAttribute('position', new THREE.Float32BufferAttribute(wispPos, 3));
  wispGeo.setAttribute('color', new THREE.Float32BufferAttribute(wispCol, 3));
  root.add(
    new THREE.LineSegments(
      wispGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );

  function update(time) {
    for (let i = 0; i < animatedFlowers.length; i++) {
      const f = animatedFlowers[i];
      f.obj.rotation.x = f.baseRot.x + Math.sin(time * 0.75 + f.phase) * 0.014;
      f.obj.rotation.z = f.baseRot.z + Math.cos(time * 0.65 + f.phase) * 0.012;
    }
    topBudGroup.rotation.z = -0.06 + Math.sin(time * 0.7) * 0.012;
    wiltGroup.rotation.z = -0.12 + Math.cos(time * 0.8) * 0.018;
  }

  return { group: root, update };
}
