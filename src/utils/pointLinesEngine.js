import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const mobileQuality = matchMedia('(max-width: 900px)').matches;
export const detailCount = (count) => mobileQuality ? Math.max  (1, Math.round(count * 0.35)) : count;

let _s = 20261110;
export function seedRng(s = 20261110) {
  _s = s >>> 0;
}
export function rand() {
  _s = (_s * 1664525 + 1013904223) >>> 0;
  return _s / 4294967296;
}
export const rnd = (a, b) => a + rand() * (b - a);
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const LIGHT = norm([-0.35, 0.55, 0.78]);

export function createBuffers() {
  return { PTS: [], HAIR: [], FIL: [], CONN: [], surfSamples: [] };
}

export function put(arr, p, c, v, seed, flag) {
  arr.push(p[0], p[1], p[2], c[0], c[1], c[2], v[0], v[1], v[2], seed, flag);
}

export function frame(center, axis) {
  const Z = norm(axis);
  let X = cross([0, 1, 0], Z);
  if (Math.hypot(...X) < 1e-3) X = [1, 0, 0];
  X = norm(X);
  const Y = cross(Z, X);
  return {
    pt: (p) => [
      center[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
      center[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
      center[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
    ],
    dir: (p) => [
      X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
      X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
      X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2],
    ],
  };
}

export function addStem(
  B,
  a,
  ctrl,
  b,
  rad,
  nPts = 3600,
  darkCol = [0.14, 0.3, 0.11],
  liteCol = [0.28, 0.5, 0.18]
) {
  for (let i = 0; i < detailCount(nPts); i++) {
    const t = rand();
    const m = 1 - t;
    const th = rnd(0, TAU);
    const c = [0, 1, 2].map((q) => m * m * a[q] + 2 * m * t * ctrl[q] + t * t * b[q]);
    const n = [Math.cos(th), 0, Math.sin(th)];
    const p = [c[0] + n[0] * rad, c[1], c[2] + n[2] * rad];
    const diff = Math.max(0, n[0] * LIGHT[0] + Math.abs(n[2]) * LIGHT[2]);
    const col = mix3(darkCol, liteCol, 0.25 + 0.75 * diff);
    const sh = rnd(0.82, 1.15);
    put(B.PTS, p, col.map((x) => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
    if (i % 45 === 0) B.surfSamples.push(p);
  }
}

export function addConnections(B, count = 5600, tint = [1.0, 0.94, 0.92]) {
  count = detailCount(count);
  const bins = new Map();
  const bh = 0.022;
  B.surfSamples.forEach((p, i) => {
    const k = Math.floor(p[1] / bh);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(i);
  });
  let made = 0;
  let guard = 0;
  while (made < count && guard++ < 220000) {
    const a = B.surfSamples[(rand() * B.surfSamples.length) | 0];
    if (!a) break;
    const row = bins.get(Math.floor(a[1] / bh) + ((rand() * 3) | 0) - 1);
    if (!row) continue;
    const b = B.surfSamples[row[(rand() * row.length) | 0]];
    const dx = Math.abs(a[0] - b[0]);
    if (dx < 0.24 || dx > 1.48) continue;
    const z = Math.min(a[2], b[2]) - rnd(0.22, 0.54);
    const g = rnd(0.3, 0.88);
    const col = [g * tint[0], g * tint[1], g * tint[2]];
    put(B.CONN, [a[0], a[1], z], col, [0, 0, 0], rand(), 0);
    put(B.CONN, [b[0], b[1], z], col, [0, 0, 0], rand(), 0);
    made++;
  }
}

export function petalSurface(o) {
  const N = 130;
  const R = new Float32Array(N + 1);
  const Zt = new Float32Array(N + 1);
  const PH = new Float32Array(N + 1);
  let r = (o.r0 ?? 0.03) * o.L;
  let z = 0;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const ph = o.phi0 + o.a1 * u + o.a2 * u * u * u;
    R[i] = r;
    Zt[i] = z;
    PH[i] = ph;
    r += (Math.sin(ph) * o.L) / N;
    z += (Math.cos(ph) * o.L) / N;
  }
  const ca = Math.cos(o.az);
  const sa = Math.sin(o.az);
  const p1 = o.wp1 ?? 0.78;
  const p2 = o.wp2 ?? 0.72;
  const width = (u) => o.W * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), p1))), p2);

  function pos(u, v) {
    const uc = clamp(u, 0, 1);
    const f = uc * N;
    const i = Math.min(N - 1, f | 0);
    const t = f - i;
    const rr = R[i] + (R[i + 1] - R[i]) * t;
    const zz = Zt[i] + (Zt[i + 1] - Zt[i]) * t;
    const ph = PH[i] + (PH[i + 1] - PH[i]) * t;
    const w = width(uc);
    const nr = -Math.cos(ph);
    const nz = Math.sin(ph);
    const tw = o.tw * uc;
    const ct = Math.cos(tw);
    const st = Math.sin(tw);
    const off =
      w *
      (-o.k * v * v +
        o.ruf * Math.sin(uc * o.fr + o.ph + v * 1.3) * v * v * smooth(0.15, 0.6, uc) +
        o.ruf * 0.45 * Math.sin(uc * o.fr * 2.2 + o.ph * 2 - v * 2.0) * Math.abs(v) * v * v * uc -
        (o.keel ?? 0.1) * Math.exp(-(v * v) / 0.02));
    const sv = v * w;
    const sideAmt = sv * ct - off * st;
    const nAmt = sv * st + off * ct;
    const rad = rr + nr * nAmt;
    const zloc = zz + nz * nAmt;
    const tang = sideAmt + o.bend * uc * uc * o.L;
    return [ca * rad - sa * tang, sa * rad + ca * tang, zloc];
  }
  function inner(u) {
    const i = Math.round(clamp(u, 0, 1) * N);
    const ph = PH[i];
    return [-Math.cos(ph) * ca, -Math.cos(ph) * sa, Math.sin(ph)];
  }
  return { pos, width, inner };
}

export function addLeaf(
  B,
  origin,
  axis,
  az,
  L,
  wRatio = 0.14,
  dCol = [0.1, 0.26, 0.08],
  lCol = [0.32, 0.52, 0.18],
  nPts = 5200
) {
  const fr = frame(origin, axis);
  const o = {
    L,
    W: L * wRatio,
    az,
    phi0: rnd(0.85, 1.25),
    a1: rnd(0.25, 0.65),
    a2: rnd(0, 0.45),
    tw: rnd(-0.5, 0.5),
    bend: rnd(-0.12, 0.12),
    k: 0.45,
    ruf: 0.06,
    fr: 9,
    ph: rnd(0, TAU),
  };
  const S = petalSurface(o);
  for (let i = 0; i < detailCount(nPts); i++) {
    const u = Math.pow(rand(), 0.85);
    const v = rnd(-1, 1);
    const av = Math.abs(v);
    const P = S.pos(u, v);
    const e = 0.004;
    const Pu = S.pos(u + e, v);
    const Pv = S.pos(u, v + e);
    let nl = norm(
      cross([Pu[0] - P[0], Pu[1] - P[1], Pu[2] - P[2]], [Pv[0] - P[0], Pv[1] - P[1], Pv[2] - P[2]])
    );
    const ni = S.inner(u);
    if (nl[0] * ni[0] + nl[1] * ni[1] + nl[2] * ni[2] < 0) nl = [-nl[0], -nl[1], -nl[2]];
    let n = fr.dir(nl);
    const W = fr.pt(P);
    if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
    let c = mix3(dCol, lCol, 0.25 + 0.55 * rand() * u);
    if (av < 0.07) c = mix3(c, lCol, 0.6);
    const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    const sh = (0.36 + 0.78 * diff) * (0.55 + 0.45 * smooth(0, 0.3, u)) * (0.85 + 0.3 * rand());
    put(
      B.PTS,
      W,
      [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)],
      [0, 0, 0],
      rand(),
      0
    );
    if (i % 18 === 0) B.surfSamples.push(W);
  }
  for (let i = 0; i < detailCount(140); i++) {
    const u = 0.08 + 0.92 * Math.pow(rand(), 0.8);
    const v = rand() < 0.5 ? -1 : 1;
    const P = S.pos(u, v);
    const Q = S.pos(Math.min(1.02, u + 0.03 * rnd(-1, 2)), v * 1.3);
    let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
    d = norm([d[0] + rnd(-0.4, 0.4), d[1] + rnd(-0.4, 0.4), d[2] + rnd(-0.4, 0.4)]);
    const W = fr.pt(P);
    const V = fr.dir(d).map((x) => x * o.L * rnd(0.02, 0.048));
    const seed = rand();
    put(B.HAIR, W, [0.45, 0.62, 0.32], V, seed, 0);
    put(B.HAIR, W, [0.72, 0.84, 0.56], V, seed, 1);
  }
}

const VS = `
attribute vec3 aCol;
attribute vec3 aVec;
attribute vec2 aSF;
uniform float uT;
uniform float uPs;
uniform float uAlpha;
uniform float uBias;
uniform float uHair;
uniform float uBloom;
varying vec4 vC;

vec3 flow(vec3 p, float t) {
  return vec3(
    sin(p.y * 1.9 + t * 0.55) + 0.6 * sin(p.z * 3.1 + p.x * 1.3 + t * 0.37),
    sin(p.x * 2.2 + t * 0.47 + 1.7) + 0.6 * sin(p.z * 2.7 - t * 0.41 + p.y * 0.9),
    sin(p.x * 2.9 + p.y * 1.1 + t * 0.43) + 0.6 * sin(p.y * 2.5 - t * 0.52)
  );
}

void main() {
  float s = aSF.x;
  float tip = aSF.y;
  vec3 p = position;

  float radial = length(p.xz);
  float heightNorm = clamp((p.y + 2.65) / 4.2, 0.0, 1.0);
  float stagger = clamp(heightNorm * 0.34 + radial * 0.20 + s * 0.16, 0.0, 0.68);
  float b = clamp((uBloom - stagger) / max(0.001, 1.0 - stagger), 0.0, 1.0);
  float inv = 1.0 - b;
  float unfurl = 1.0 - inv * inv * inv * (1.0 - 0.38 * sin(b * 3.14159265));

  vec3 budAnchor = vec3(0.0, -2.55, -0.20);
  vec3 rel = p - budAnchor;
  float twist = (1.0 - unfurl) * 1.1;
  float ct = cos(twist), st = sin(twist);
  rel.xz = mat2(ct, -st, st, ct) * rel.xz;
  rel.xz *= mix(0.08, 1.0, unfurl);
  rel.y *= mix(0.18, 1.0, smoothstep(0.0, 0.85, unfurl));
  p = budAnchor + rel;

  p += 0.042 * flow(p, uT);
  p += 0.011 * flow(p * 3.7 + 4.0, uT * 1.9);
  p += 0.0035 * vec3(
    sin(uT * 2.3 + s * 90.0),
    cos(uT * 2.9 + s * 70.0),
    sin(uT * 1.7 + s * 50.0)
  );

  vec3 hv = aVec * uHair * (0.7 + 0.5 * sin(uT * 1.4 + s * 40.0));
  hv += length(aVec) * 0.4 * vec3(
    sin(uT * 2.1 + s * 61.0),
    cos(uT * 1.7 + s * 47.0),
    sin(uT * 1.3 + s * 29.0)
  );
  p += tip * hv * unfurl;

  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  mvPos.z += uBias;
  gl_Position = projectionMatrix * mvPos;
  gl_PointSize = uPs * (0.35 + 0.65 * unfurl) * (4.6 / max(1.0, -mvPos.z));
  float fade = smoothstep(0.0, 0.35, b);
  vC = vec4(aCol * (0.45 + 0.55 * fade), uAlpha * fade * (1.0 - 0.45 * tip));
}
`;

const FS = `
precision mediump float;
varying vec4 vC;
void main() {
  if (vC.a < 0.01) discard;
  gl_FragColor = vC;
}
`;

function toBufferGeometry(arr, verticesPerPrimitive = 1, thin = false) {
  const sourceCount = arr.length / 11;
  const stride = mobileQuality && thin ? 2 : 1;
  const count = Math.ceil(sourceCount / verticesPerPrimitive / stride) * verticesPerPrimitive;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const vec = new Float32Array(count * 3);
  const sf = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const sourceIndex = Math.floor(i / verticesPerPrimitive) * stride * verticesPerPrimitive + i % verticesPerPrimitive;
    const o = sourceIndex * 11;
    const i3 = i * 3;
    const i2 = i * 2;
    pos[i3] = arr[o];
    pos[i3 + 1] = arr[o + 1];
    pos[i3 + 2] = arr[o + 2];
    col[i3] = arr[o + 3];
    col[i3 + 1] = arr[o + 4];
    col[i3 + 2] = arr[o + 5];
    vec[i3] = arr[o + 6];
    vec[i3 + 1] = arr[o + 7];
    vec[i3 + 2] = arr[o + 8];
    sf[i2] = arr[o + 9];
    sf[i2 + 1] = arr[o + 10];
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aVec', new THREE.BufferAttribute(vec, 3));
  geo.setAttribute('aSF', new THREE.BufferAttribute(sf, 2));
  geo.computeBoundingSphere();
  return geo;
}

export function buildPointLinesThreeGroup(B, { scale = 0.72, yOffset = 0.25, pointSize = 2.6 } = {}) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(scale);
  inner.position.set(0, yOffset, 0);
  group.add(inner);

  const sharedMaterials = [];

  function makeMat(alpha, bias, transparent, depthWrite) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uPs: { value: pointSize * Math.min(window.devicePixelRatio || 1, mobileQuality ? 1 : 2) },
        uAlpha: { value: alpha },
        uBias: { value: bias },
        uHair: { value: 1.0 },
        uBloom: { value: 1.0 },
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent,
      depthWrite,
      depthTest: true,
    });
    sharedMaterials.push(mat);
    return mat;
  }

  if (B.PTS.length > 0) {
    const ptsGeo = toBufferGeometry(B.PTS, 1, true);
    const ptsMat = makeMat(1.0, 0.0, false, true);
    inner.add(new THREE.Points(ptsGeo, ptsMat));
  }

  if (B.CONN.length > 0) {
    const connGeo = toBufferGeometry(B.CONN, 2, true);
    const connMat = makeMat(0.2, 0.0, true, false);
    inner.add(new THREE.LineSegments(connGeo, connMat));
  }

  if (B.FIL.length > 0) {
    const filGeo = toBufferGeometry(B.FIL);
    const filMat = makeMat(0.88, 0.008, true, false);
    inner.add(new THREE.LineSegments(filGeo, filMat));
  }

  if (B.HAIR.length > 0) {
    const hairGeo = toBufferGeometry(B.HAIR, 2, true);
    const hairMat = makeMat(0.72, 0.015, true, false);
    inner.add(new THREE.LineSegments(hairGeo, hairMat));
  }

  let bloomVal = 0.0;
  let wasVisible = false;

  function update(time) {
    if (!group.visible) {
      wasVisible = false;
      return;
    }
    if (!wasVisible) {
      bloomVal = 0.15;
      wasVisible = true;
    }
    bloomVal = Math.min(1.0, bloomVal + 0.018);

    const hairAmp = 1.0 + 0.45 * Math.sin(time * 0.55);
    const ps = pointSize * Math.min(window.devicePixelRatio || 1, mobileQuality ? 1 : 2);

    for (let i = 0; i < sharedMaterials.length; i++) {
      const u = sharedMaterials[i].uniforms;
      u.uT.value = time;
      u.uHair.value = hairAmp;
      u.uPs.value = ps;
      u.uBloom.value = bloomVal;
    }
  }

  return { group, update };
}
