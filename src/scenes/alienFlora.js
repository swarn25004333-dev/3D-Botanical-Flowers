import * as THREE from 'three';
import {
  createAlienTrumpetTextures,
  createBlueRuffledTextures,
  createMushroomGillTextures,
  createSpottedAlienTextures,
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
 * Custom 11-lobed ruffled trumpet flower geometry.
 * UV: u = angle around circumference (0..1), v = radial from throat (0) to jagged rim (1).
 */
function createRuffledTrumpetGeometry(lobes = 11, radius = 0.85, depth = 0.48) {
  const segU = 88;
  const segV = 28;
  const geo = new THREE.PlaneGeometry(1, 1, segU, segV);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i); // 0..1 around
    const v = THREE.MathUtils.clamp(uv.getY(i), 0, 1); // 0..1 throat to rim

    const angle = u * Math.PI * 2;
    // Pointed/serrated lobe modulation at outer edge
    const lobeWave = Math.abs(Math.sin(angle * lobes * 0.5));
    const serration = Math.pow(lobeWave, 1.6) * 0.18 * Math.pow(v, 1.4);
    const r = (0.04 + Math.pow(v, 0.85) * radius) * (1 + serration);

    // Trumpet bell profile: deep throat at v=0, flaring out at v=1
    const bellZ = Math.pow(v, 0.55) * depth;
    // Ruffled wave perpendicular to petal surface
    const ruffleZ = Math.sin(angle * lobes) * 0.065 * Math.pow(v, 1.5);
    const secondaryRuffle = Math.cos(angle * lobes * 2) * 0.022 * Math.pow(v, 2);

    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    const z = bellZ + ruffleZ + secondaryRuffle;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Funnel-shaped bioluminescent mushroom cap geometry with wavy rim.
 */
function createMushroomCapGeometry(radius = 0.55, height = 0.32, waveAmp = 0.06) {
  const segU = 64;
  const segV = 20;
  const geo = new THREE.PlaneGeometry(1, 1, segU, segV);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = THREE.MathUtils.clamp(uv.getY(i), 0, 1); // 0 = stem center, 1 = outer rim
    const angle = u * Math.PI * 2;

    const r = 0.05 + Math.pow(v, 0.82) * radius;
    const wave = Math.sin(angle * 5 + 0.6) * waveAmp * Math.pow(v, 1.3);
    const y = Math.pow(v, 0.72) * height + wave;

    pos.setXYZ(i, Math.cos(angle) * r, y, Math.sin(angle) * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ribbed, curved organic stalk using TubeGeometry with radial rings.
 */
function createRibbedStalk(curve, rBase = 0.08, rTip = 0.045, material) {
  const segs = 24;
  const radialSegs = 12;
  const geo = new THREE.TubeGeometry(curve, segs, 1, radialSegs, false);
  const pos = geo.attributes.position;

  // Taper radius and add subtle ribbed rings along length
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const rib = 1 + Math.sin(t * Math.PI * 24) * 0.06;
    const radius = THREE.MathUtils.lerp(rBase, rTip, t) * rib;

    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(
        idx,
        center.x + vx * radius,
        center.y + vy * radius,
        center.z + vz * radius
      );
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

export function buildAlienFloraScene() {
  const root = new THREE.Group();
  root.name = 'BioluminescentAlienFlora';
  const rand = mulberry32(8831);

  const trumpetTex = createAlienTrumpetTextures();
  const gillTex = createMushroomGillTextures();
  const spottedTex = createSpottedAlienTextures('#151733', '#7dd3fc');
  const capPorousTex = createSpottedAlienTextures('#222058', '#a5b4fc');
  const blueRuffleTex = createBlueRuffledTextures();

  // Materials with bump maps & velvety physical sheen
  const trumpetMat = new THREE.MeshPhysicalMaterial({
    map: trumpetTex.map,
    bumpMap: trumpetTex.bumpMap,
    bumpScale: 0.022,
    emissiveMap: trumpetTex.emissiveMap,
    emissive: new THREE.Color('#ffbfd8'),
    emissiveIntensity: 0.72,
    roughness: 0.36,
    metalness: 0.06,
    sheen: 0.7,
    sheenColor: new THREE.Color('#fbcfe8'),
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });

  const gillMat = new THREE.MeshPhysicalMaterial({
    map: gillTex.map,
    bumpMap: gillTex.bumpMap,
    bumpScale: 0.032,
    emissiveMap: gillTex.emissiveMap,
    emissive: new THREE.Color('#a5b4fc'),
    emissiveIntensity: 0.95,
    roughness: 0.35,
    clearcoat: 0.2,
    side: THREE.DoubleSide,
  });

  const porousCapMat = new THREE.MeshStandardMaterial({
    map: capPorousTex.map,
    emissiveMap: capPorousTex.emissiveMap,
    emissive: new THREE.Color('#818cf8'),
    emissiveIntensity: 0.75,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });

  const stalkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#181938'),
    emissive: new THREE.Color('#1d2054'),
    emissiveIntensity: 0.35,
    roughness: 0.65,
  });

  const pitcherMat = new THREE.MeshStandardMaterial({
    map: spottedTex.map,
    emissiveMap: spottedTex.emissiveMap,
    emissive: new THREE.Color('#67e8f9'),
    emissiveIntensity: 0.9,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  const cyanTipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0f2fe'),
    emissive: new THREE.Color('#5eead4'),
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });

  const bluePetalMat = new THREE.MeshStandardMaterial({
    map: blueRuffleTex.map,
    emissiveMap: blueRuffleTex.emissiveMap,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.95,
    roughness: 0.32,
    side: THREE.DoubleSide,
  });

  const darkLeafMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#100e24'),
    emissive: new THREE.Color('#2d1646'),
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });

  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f472b6'),
    emissive: new THREE.Color('#ec4899'),
    emissiveIntensity: 2.0,
    roughness: 0.3,
  });

  const animatedItems = [];

  // 1. Helper: Crimson-Magenta Ruffled Trumpet Flower with curved pistil & cupped stigma
  const trumpetGeo = createRuffledTrumpetGeometry(11, 0.85, 0.46);
  function createTrumpetFlower(scale = 1.0) {
    const group = new THREE.Group();
    const bell = new THREE.Mesh(trumpetGeo, trumpetMat);
    group.add(bell);

    // Curved dark-indigo pistil emerging from throat
    const pistilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.04),
      new THREE.Vector3(-0.02, 0.08, 0.28),
      new THREE.Vector3(-0.08, 0.22, 0.48),
      new THREE.Vector3(-0.14, 0.32, 0.58),
    ]);
    const pistil = createRibbedStalk(pistilCurve, 0.036, 0.018, stalkMat);
    group.add(pistil);

    // Cupped glowing-rimmed stigma tip
    const stigmaCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.02, 0.07, 14, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#312e81',
        emissive: '#a5b4fc',
        emissiveIntensity: 1.3,
        side: THREE.DoubleSide,
      })
    );
    stigmaCup.position.set(-0.14, 0.32, 0.58);
    stigmaCup.rotation.x = Math.PI * 0.35;
    stigmaCup.rotation.z = 0.4;
    group.add(stigmaCup);

    group.scale.setScalar(scale);
    return group;
  }

  // Exact placement of the 4 crimson-magenta trumpet flowers from Image 2
  const trumpetSpecs = [
    // Hero Center Flower
    { pos: [0.02, -0.06, 0.42], rot: [-0.24, 0.04, 0.05], scale: 1.12 },
    // Upper-Center Medium Flower
    { pos: [0.05, 0.72, 0.18], rot: [-0.42, -0.08, -0.1], scale: 0.65 },
    // Lower-Right Medium-Small Flower
    { pos: [0.42, -0.82, 0.36], rot: [-0.12, 0.12, 0.15], scale: 0.54 },
    // Lower-Left Tucked Flower
    { pos: [-0.66, -0.78, 0.24], rot: [0.1, -0.45, -0.25], scale: 0.52 },
  ];

  trumpetSpecs.forEach((spec, idx) => {
    const f = createTrumpetFlower(spec.scale);
    f.position.set(...spec.pos);
    f.rotation.set(...spec.rot);
    root.add(f);
    animatedItems.push({ obj: f, basePos: f.position.clone(), baseRot: f.rotation.clone(), phase: idx * 1.3, amp: 0.025 });
  });

  // 2. Bioluminescent Gill Mushrooms (Left & Right)
  const largeCapGeo = createMushroomCapGeometry(0.56, 0.3, 0.065);
  const smallCapGeo = createMushroomCapGeometry(0.32, 0.18, 0.04);

  function createMushroom(capGeo, capMat, stalkPoints, rBase, rTip, capPos, capRot) {
    const mGroup = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(stalkPoints);
    const stalk = createRibbedStalk(curve, rBase, rTip, stalkMat);
    mGroup.add(stalk);

    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.copy(capPos);
    cap.rotation.set(...capRot);
    mGroup.add(cap);
    return mGroup;
  }

  // Upper-Left Funnel Gill Mushroom (tilted so glowing gills are visible)
  const leftMushroom = createMushroom(
    largeCapGeo,
    gillMat,
    [
      new THREE.Vector3(-0.75, -0.35, -0.12),
      new THREE.Vector3(-1.12, 0.05, -0.05),
      new THREE.Vector3(-1.32, 0.45, 0.02),
    ],
    0.095,
    0.055,
    new THREE.Vector3(-1.35, 0.48, 0.04),
    [0.52, 0.15, 0.25]
  );
  root.add(leftMushroom);
  animatedItems.push({ obj: leftMushroom, baseRot: leftMushroom.rotation.clone(), phase: 0.7, amp: 0.02 });

  // Upper-Right Porous Lavender Mushroom
  const rightMushroom = createMushroom(
    largeCapGeo,
    porousCapMat,
    [
      new THREE.Vector3(0.75, -0.28, -0.15),
      new THREE.Vector3(1.12, 0.12, -0.1),
      new THREE.Vector3(1.36, 0.56, -0.06),
    ],
    0.09,
    0.05,
    new THREE.Vector3(1.38, 0.58, -0.04),
    [0.45, -0.2, -0.28]
  );
  root.add(rightMushroom);
  animatedItems.push({ obj: rightMushroom, baseRot: rightMushroom.rotation.clone(), phase: 2.1, amp: 0.02 });

  // Two smaller tucked mushrooms behind
  root.add(
    createMushroom(
      smallCapGeo,
      gillMat,
      [
        new THREE.Vector3(-0.6, -0.15, -0.32),
        new THREE.Vector3(-0.82, 0.14, -0.28),
      ],
      0.05,
      0.032,
      new THREE.Vector3(-0.84, 0.16, -0.26),
      [0.48, 0.2, 0.15]
    )
  );
  root.add(
    createMushroom(
      smallCapGeo,
      porousCapMat,
      [
        new THREE.Vector3(0.95, -0.18, -0.28),
        new THREE.Vector3(1.28, 0.1, -0.22),
      ],
      0.045,
      0.03,
      new THREE.Vector3(1.3, 0.12, -0.2),
      [0.42, -0.25, -0.22]
    )
  );

  // 3. Alien Spotted Pitcher / Tulip Buds with Glowing Cyan Stamen Tips
  function createPitcherBud(scale = 1.0) {
    const bud = new THREE.Group();

    // Tulip-like 4-sepal spotted cup
    const cupGeo = new THREE.CylinderGeometry(0.14, 0.05, 0.36, 12, 6, true);
    const pos = cupGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (y + 0.18) / 0.36; // 0..1
      const angle = Math.atan2(pos.getZ(i), pos.getX(i));
      const flare = 1 + Math.sin(t * Math.PI) * 0.35 + Math.cos(angle * 4) * 0.12 * t;
      pos.setX(i, pos.getX(i) * flare);
      pos.setZ(i, pos.getZ(i) * flare);
    }
    cupGeo.computeVertexNormals();
    const cup = new THREE.Mesh(cupGeo, pitcherMat);
    cup.position.y = 0.18;
    bud.add(cup);

    // 4-5 glowing cyan-white filament tips emerging from inside
    const tipCount = 4;
    for (let i = 0; i < tipCount; i++) {
      const a = (i / tipCount) * Math.PI * 2 + 0.4;
      const spread = 0.06 + (i % 2) * 0.035;
      const h = 0.34 + (i % 2) * 0.08;

      const fil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.012, h, 5),
        stalkMat
      );
      fil.position.set(Math.cos(a) * spread * 0.5, h * 0.5 + 0.05, Math.sin(a) * spread * 0.5);
      fil.rotation.z = -Math.cos(a) * 0.25;
      fil.rotation.x = Math.sin(a) * 0.25;
      bud.add(fil);

      const glowTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), cyanTipMat);
      glowTip.scale.set(0.8, 1.5, 0.8);
      glowTip.position.set(Math.cos(a) * spread * 1.15, h + 0.05, Math.sin(a) * spread * 1.15);
      bud.add(glowTip);
    }

    bud.scale.setScalar(scale);
    return bud;
  }

  const pitcherSpecs = [
    // Top-left tall bud
    {
      stalk: [
        new THREE.Vector3(-0.55, 0.1, -0.35),
        new THREE.Vector3(-0.78, 0.65, -0.32),
        new THREE.Vector3(-0.98, 1.05, -0.28),
      ],
      rot: [0.15, 0.2, 0.45],
      scale: 1.05,
    },
    // Top-center-left bud
    {
      stalk: [
        new THREE.Vector3(-0.35, 0.15, -0.3),
        new THREE.Vector3(-0.48, 0.55, -0.26),
        new THREE.Vector3(-0.56, 0.88, -0.22),
      ],
      rot: [0.1, 0.1, 0.18],
      scale: 0.92,
    },
    // Top-right bud
    {
      stalk: [
        new THREE.Vector3(0.55, 0.15, -0.3),
        new THREE.Vector3(0.72, 0.58, -0.25),
        new THREE.Vector3(0.84, 0.95, -0.2),
      ],
      rot: [0.1, -0.2, -0.22],
      scale: 0.98,
    },
    // Far-right reaching bud
    {
      stalk: [
        new THREE.Vector3(0.88, -0.2, -0.24),
        new THREE.Vector3(1.28, -0.02, -0.2),
        new THREE.Vector3(1.62, 0.15, -0.15),
      ],
      rot: [0.1, -0.15, -1.15],
      scale: 0.95,
    },
  ];

  pitcherSpecs.forEach((spec, idx) => {
    const curve = new THREE.CatmullRomCurve3(spec.stalk);
    root.add(createRibbedStalk(curve, 0.055, 0.035, stalkMat));

    const bud = createPitcherBud(spec.scale);
    bud.position.copy(spec.stalk[spec.stalk.length - 1]);
    bud.rotation.set(...spec.rot);
    root.add(bud);
    animatedItems.push({ obj: bud, baseRot: bud.rotation.clone(), phase: idx * 1.1 + 0.5, amp: 0.03 });
  });

  // 4. Bottom-Right Electric Blue-Cyan Ruffled Flower Cluster
  const blueCluster = new THREE.Group();
  blueCluster.position.set(1.38, -0.66, 0.28);

  const bluePetalGeo = new THREE.PlaneGeometry(0.42, 0.48, 8, 10);
  const bpPos = bluePetalGeo.attributes.position;
  for (let i = 0; i < bpPos.count; i++) {
    const x = bpPos.getX(i);
    const y = Math.max(0, bpPos.getY(i) + 0.24);
    const v = THREE.MathUtils.clamp(y / 0.48, 0, 1);
    const u = x / 0.21;
    const ruffle = Math.sin(u * 6.5) * 0.045 * Math.pow(v, 1.3);
    const cup = Math.pow(v, 1.5) * 0.12;
    bpPos.setXYZ(i, x * (0.4 + 0.85 * Math.sin(v * Math.PI * 0.85)), y, cup + ruffle);
  }
  bluePetalGeo.computeVertexNormals();

  function createBlueFlower(scale = 1.0) {
    const bf = new THREE.Group();
    for (let layer = 0; layer < 2; layer++) {
      const count = layer === 0 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + layer * 0.35;
        const wrap = new THREE.Group();
        wrap.rotation.y = a;
        const p = new THREE.Mesh(bluePetalGeo, bluePetalMat);
        p.rotation.x = layer === 0 ? 0.95 : 0.58;
        p.scale.setScalar(layer === 0 ? 1.0 : 0.72);
        wrap.add(p);
        bf.add(wrap);
      }
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), cyanTipMat);
    core.position.y = 0.06;
    bf.add(core);
    bf.scale.setScalar(scale);
    return bf;
  }

  const bf1 = createBlueFlower(0.95);
  bf1.rotation.set(1.15, 0.35, -0.2);
  blueCluster.add(bf1);

  const bf2 = createBlueFlower(0.75);
  bf2.position.set(-0.18, -0.28, 0.08);
  bf2.rotation.set(1.35, 0.25, 0.15);
  blueCluster.add(bf2);

  const bf3 = createBlueFlower(0.68);
  bf3.position.set(0.22, -0.22, -0.05);
  bf3.rotation.set(1.25, 0.55, -0.35);
  blueCluster.add(bf3);

  root.add(blueCluster);
  animatedItems.push({ obj: blueCluster, baseRot: blueCluster.rotation.clone(), phase: 1.8, amp: 0.028 });

  // 5. Bottom-Left Dark Glossy Iridescent Leaf Rosette + Glowing Stamens
  const rosette = new THREE.Group();
  rosette.position.set(-1.26, -0.62, 0.22);

  const spikeLeafGeo = new THREE.PlaneGeometry(0.22, 0.72, 4, 8);
  const slPos = spikeLeafGeo.attributes.position;
  for (let i = 0; i < slPos.count; i++) {
    const x = slPos.getX(i);
    const y = Math.max(0, slPos.getY(i) + 0.36);
    const v = THREE.MathUtils.clamp(y / 0.72, 0, 1);
    const width = Math.sin(Math.pow(v, 0.65) * Math.PI);
    const arch = -Math.pow(v, 1.8) * 0.22;
    slPos.setXYZ(i, x * Math.max(0.08, width), y, arch);
  }
  spikeLeafGeo.computeVertexNormals();

  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + rand() * 0.2;
    const wrap = new THREE.Group();
    wrap.rotation.z = a;
    const leaf = new THREE.Mesh(spikeLeafGeo, darkLeafMat);
    leaf.rotation.x = 0.75 + rand() * 0.4;
    leaf.scale.setScalar(0.8 + rand() * 0.45);
    wrap.add(leaf);
    rosette.add(wrap);
  }

  // Magenta core glow inside rosette
  const magCore = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), magentaGlowMat);
  rosette.add(magCore);

  // 3 glowing cyan-tipped stamens rising from the rosette
  for (let i = 0; i < 3; i++) {
    const h = 0.45 + i * 0.12;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, h, 6), stalkMat);
    st.position.set(-0.12 - i * 0.08, h * 0.5 + 0.05, 0.05);
    st.rotation.z = 0.45 + i * 0.12;
    rosette.add(st);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), cyanTipMat);
    tip.position.set(-0.24 - i * 0.14, h + 0.02, 0.05);
    rosette.add(tip);
  }
  root.add(rosette);

  // 6. Glowing Cobalt-Blue Speckled Orb/Pod tucked lower-left
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), porousCapMat);
  orb.position.set(-0.3, -0.78, 0.18);
  root.add(orb);

  // 7. Central dark root/stem mass behind everything
  const coreMass = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.45, 1),
    stalkMat
  );
  coreMass.position.set(0, -0.35, -0.25);
  root.add(coreMass);

  // 8. Floating Bioluminescent Spores
  const sporeCount = 85;
  const sporeGeo = new THREE.BufferGeometry();
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeBase = [];
  for (let i = 0; i < sporeCount; i++) {
    const x = (rand() - 0.5) * 4.2;
    const y = (rand() - 0.5) * 2.8;
    const z = (rand() - 0.5) * 2.0;
    sporePos[i * 3] = x;
    sporePos[i * 3 + 1] = y;
    sporePos[i * 3 + 2] = z;
    sporeBase.push({ x, y, z, phase: rand() * Math.PI * 2, speed: 0.4 + rand() * 0.6 });
  }
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  const sporeMat = new THREE.PointsMaterial({
    color: new THREE.Color('#7dd3fc'),
    size: 0.032,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spores = new THREE.Points(sporeGeo, sporeMat);
  root.add(spores);

  function update(time) {
    for (let i = 0; i < animatedItems.length; i++) {
      const item = animatedItems[i];
      item.obj.rotation.x = item.baseRot.x + Math.sin(time * 0.9 + item.phase) * item.amp;
      item.obj.rotation.z = item.baseRot.z + Math.cos(time * 0.75 + item.phase) * item.amp;
    }

    const posAttr = sporeGeo.attributes.position;
    for (let i = 0; i < sporeCount; i++) {
      const b = sporeBase[i];
      posAttr.setY(i, b.y + Math.sin(time * b.speed + b.phase) * 0.14);
      posAttr.setX(i, b.x + Math.cos(time * b.speed * 0.7 + b.phase) * 0.08);
    }
    posAttr.needsUpdate = true;
  }

  return { group: root, update };
}
