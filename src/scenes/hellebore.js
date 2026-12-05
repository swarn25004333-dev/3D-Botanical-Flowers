import * as THREE from 'three';
import { createHelleborePetalTexture, createLeafTexture } from '../utils/textures.js';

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
 * Natural pointed, cupped & organically ruffled hellebore petal.
 * Base at (0,0,0), extending along +Y, curving softly toward +Z (bowl face).
 */
function createHelleborePetalGeometry(width = 0.62, length = 0.92, cupDepth = 0.12) {
  const geo = new THREE.PlaneGeometry(width, length, 14, 16);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i) + length * 0.5);
    const v = THREE.MathUtils.clamp(y / length, 0, 1);
    const u = x / (width * 0.5); // -1..1

    // Tapered base -> broad rounded mid -> gentle pointed tip
    const profile = Math.sin(Math.pow(v, 0.56) * Math.PI * 0.94) * (1 - 0.14 * Math.pow(v, 3));
    const nx = x * Math.max(0.18, profile);

    // Cupped bowl curving toward +Z, with soft organic ruffle on edges
    const cup = Math.pow(v, 1.35) * cupDepth - (1 - u * u) * 0.045 * Math.sin(v * Math.PI);
    const recurve = -Math.pow(Math.max(0, v - 0.7) / 0.3, 2) * 0.055;
    const wave = Math.sin(u * 4.5 + v * 2.4) * 0.02 * v;

    pos.setXYZ(i, nx, y, cup + recurve + wave);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildHelleboreScene() {
  const root = new THREE.Group();
  root.name = 'DoublePinkHellebore';
  const rand = mulberry32(7712);

  const petalTex = createHelleborePetalTexture();
  const leafTex = createLeafTexture();

  const petalMat = new THREE.MeshPhysicalMaterial({
    map: petalTex.map,
    bumpMap: petalTex.bumpMap,
    bumpScale: 0.01,
    roughness: 0.42,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#fff0f5'),
    side: THREE.DoubleSide,
  });

  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leafTex.map,
    bumpMap: leafTex.bumpMap,
    bumpScale: 0.015,
    alphaTest: 0.35,
    color: new THREE.Color('#749b48'),
    roughness: 0.45,
    clearcoat: 0.28,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a8236'),
    roughness: 0.58,
  });

  const filamentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d9ebb2'),
    roughness: 0.42,
  });

  const antherMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#faf5b4'),
    emissive: new THREE.Color('#656d22'),
    emissiveIntensity: 0.14,
    roughness: 0.35,
    sheen: 0.4,
  });

  const carpelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8ec23e'),
    roughness: 0.4,
  });

  // Flower head faces +Z directly toward the camera
  const flowerHead = new THREE.Group();
  flowerHead.position.set(0, 0.06, 0.12);
  flowerHead.rotation.set(-0.08, 0.08, 0.04);
  flowerHead.scale.setScalar(1.24);
  root.add(flowerHead);

  // 4 concentric whorls in XY plane facing +Z:
  // open < 0 flares gently back, open > 0 cups forward around the center!
  const whorls = [
    { count: 6, width: 0.74, length: 1.04, open: -0.14, cup: 0.06, zOff: -0.05 }, // outer flared petals
    { count: 7, width: 0.66, length: 0.94, open: 0.08, cup: 0.1, zOff: -0.01 },   // mid-outer
    { count: 7, width: 0.56, length: 0.82, open: 0.28, cup: 0.14, zOff: 0.03 },   // mid-inner
    { count: 6, width: 0.45, length: 0.66, open: 0.48, cup: 0.16, zOff: 0.07 },   // inner cupped petals
  ];

  const animatedPetals = [];

  whorls.forEach((w, wIdx) => {
    const geo = createHelleborePetalGeometry(w.width, w.length, w.cup);
    for (let i = 0; i < w.count; i++) {
      const angle = (i / w.count) * Math.PI * 2 + wIdx * 0.44 + (rand() - 0.5) * 0.12;
      const wrap = new THREE.Group();
      wrap.rotation.z = angle;

      const petal = new THREE.Mesh(geo, petalMat);
      petal.position.z = w.zOff;
      petal.rotation.x = w.open + (rand() - 0.5) * 0.08;
      petal.rotation.y = (rand() - 0.5) * 0.1;
      petal.castShadow = true;
      petal.receiveShadow = true;
      wrap.add(petal);
      flowerHead.add(wrap);

      animatedPetals.push({
        obj: petal,
        baseX: petal.rotation.x,
        phase: rand() * Math.PI * 2,
      });
    }
  });

  // Central green receptacle disc
  const centerDisc = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 12),
    carpelMat
  );
  centerDisc.scale.set(1, 1, 0.5);
  centerDisc.position.set(0, 0, 0.08);
  flowerHead.add(centerDisc);

  // Central lime-green carpels/pistils pointing toward +Z
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const carpel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.02, 0.2, 6), carpelMat);
    carpel.rotation.x = Math.PI * 0.5;
    carpel.position.set(Math.cos(a) * 0.032, Math.sin(a) * 0.032, 0.17);
    carpel.rotation.z = a;
    flowerHead.add(carpel);
  }

  // Dense 4-ring crown of chartreuse-cream stamens facing +Z
  const filamentGeo = new THREE.CylinderGeometry(0.006, 0.008, 0.19, 5);
  filamentGeo.translate(0, 0.095, 0);
  const antherGeo = new THREE.SphereGeometry(0.023, 8, 8);
  antherGeo.scale(1.1, 1.35, 0.85);

  const rings = [
    { count: 14, r: 0.052, flare: 0.24, scale: 0.85 },
    { count: 22, r: 0.092, flare: 0.48, scale: 0.96 },
    { count: 26, r: 0.132, flare: 0.72, scale: 1.04 },
    { count: 28, r: 0.172, flare: 0.94, scale: 1.08 },
  ];

  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * Math.PI * 2 + rIdx * 0.22 + (rand() - 0.5) * 0.08;
      const stWrap = new THREE.Group();
      stWrap.rotation.z = a;

      const stGroup = new THREE.Group();
      stGroup.position.set(0, ring.r, 0.09);
      // Point along +Z (rotation.x = Math.PI/2) and flare radially outward toward +Y
      stGroup.rotation.x = Math.PI * 0.5 - ring.flare + (rand() - 0.5) * 0.12;

      const fil = new THREE.Mesh(filamentGeo, filamentMat);
      fil.scale.y = ring.scale * (0.88 + rand() * 0.24);
      stGroup.add(fil);

      const ant = new THREE.Mesh(antherGeo, antherMat);
      ant.position.y = 0.19 * fil.scale.y;
      stGroup.add(ant);

      stWrap.add(stGroup);
      flowerHead.add(stWrap);
    }
  });

  // Stem attached cleanly to the back (-Z) of the flower head
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, -0.04),
    new THREE.Vector3(0.08, -0.68, -0.34),
    new THREE.Vector3(0.18, -1.55, -0.58),
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 16, 0.038, 8, false), stemMat);
  root.add(stem);

  // Attached natural leaves growing from the stem behind the bloom
  const leafGeo = new THREE.PlaneGeometry(0.68, 1.12, 6, 8);
  const lPos = leafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    const y = Math.max(0, lPos.getY(i) + 0.56);
    const v = THREE.MathUtils.clamp(y / 1.12, 0, 1);
    lPos.setXYZ(i, x, y, -Math.pow(v, 1.7) * 0.2);
  }
  leafGeo.computeVertexNormals();

  const leafSpecs = [
    { pos: [0.06, -0.56, -0.3], rot: [0.6, 0.2, 2.25], scale: 1.0 },
    { pos: [0.1, -0.72, -0.36], rot: [0.55, -0.2, -1.95], scale: 1.05 },
  ];

  leafSpecs.forEach((s) => {
    const l = new THREE.Mesh(leafGeo, leafMat);
    l.position.set(...s.pos);
    l.rotation.set(...s.rot);
    l.scale.setScalar(s.scale);
    root.add(l);
  });

  function update(time) {
    flowerHead.rotation.z = 0.04 + Math.sin(time * 0.75) * 0.02;
    for (let i = 0; i < animatedPetals.length; i++) {
      const p = animatedPetals[i];
      p.obj.rotation.x = p.baseX + Math.sin(time * 1.1 + p.phase) * 0.015;
    }
  }

  return { group: root, update };
}
