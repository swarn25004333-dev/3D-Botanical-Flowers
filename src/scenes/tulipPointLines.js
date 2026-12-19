import {
  TAU,
  detailCount,
  LIGHT,
  seedRng,
  rand,
  rnd,
  clamp,
  smooth,
  mix3,
  norm,
  cross,
  frame,
  createBuffers,
  put,
  addStem,
  addConnections,
  buildPointLinesThreeGroup,
} from '../utils/pointLinesEngine.js';

function tulipSurface(o) {
  const N = 140;
  const R = new Float32Array(N + 1);
  const Zt = new Float32Array(N + 1);
  const PH = new Float32Array(N + 1);
  let r = 0.04 * o.L;
  let z = 0;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const ph = o.phi0 - o.cup * Math.sin(Math.PI * Math.pow(u, 0.74)) + o.lip * Math.pow(u, 3.0);
    R[i] = r;
    Zt[i] = z;
    PH[i] = ph;
    r += (Math.sin(ph) * o.L) / N;
    z += (Math.cos(ph) * o.L) / N;
  }
  const ca = Math.cos(o.az);
  const sa = Math.sin(o.az);
  const width = (u) =>
    o.W * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.68))), 0.56);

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
      (-o.k * (1.0 - 0.3 * uc) * v * v +
        o.ruf * Math.sin(uc * o.fr + o.ph + v * 1.6) * v * v * smooth(0.45, 0.95, uc) -
        0.075 * Math.exp(-(v * v) / 0.025) * Math.sin(Math.PI * uc));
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

const C = {
  crimson: [0.84, 0.08, 0.28],
  pink: [0.96, 0.35, 0.54],
  pale: [1.0, 0.88, 0.91],
  deep: [0.42, 0.01, 0.14],
  indigo: [0.12, 0.03, 0.2],
  gold: [0.94, 0.78, 0.2],
  backPink: [0.82, 0.44, 0.56],
  backGreen: [0.6, 0.68, 0.34],
  wiltY: [0.9, 0.72, 0.28],
  wiltP: [0.82, 0.34, 0.48],
  leafD: [0.11, 0.27, 0.12],
  leafL: [0.34, 0.54, 0.36],
};

function addTepal(B, fr, o, mode, nPts, nHair) {
  const S = tulipSurface(o);
  const flameSeed = rnd(0, 40);
  for (let i = 0; i < detailCount(nPts); i++) {
    const u = Math.pow(rand(), 0.86);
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
    const front = n[2] > 0;
    if (!front) n = [-n[0], -n[1], -n[2]];

    let c;
    if (mode === 'leaf') {
      c = mix3(C.leafD, C.leafL, 0.28 + 0.52 * rand() * u);
      const rib = 0.5 + 0.5 * Math.cos(v * 24.0);
      c = mix3(c, C.leafL, 0.16 * rib + (av < 0.06 ? 0.45 : 0));
    } else if (mode === 'wilt') {
      const flame = 0.5 + 0.5 * Math.sin(v * 16.0 + Math.sin(u * 8.0 + flameSeed) * 2.0);
      c = mix3(C.wiltY, C.wiltP, smooth(0.22, 0.88, av) * 0.78 + 0.22 * flame);
      c = mix3(c, C.pale, smooth(0.84, 1.0, av) * 0.78);
      const eye = 1.0 - smooth(0.1, 0.3, u);
      c = mix3(c, C.indigo, eye * 0.85);
    } else if (front) {
      const flame = 0.5 + 0.5 * Math.sin(v * 17.0 + Math.sin(u * 8.5 + flameSeed) * 2.1);
      const flameMask = smooth(0.25, 0.85, flame) * smooth(0.2, 0.9, u);
      c = mix3(C.crimson, C.pink, smooth(0.3, 0.86, av));
      if (av < 0.14 && u > 0.25) c = mix3(c, C.deep, 0.35 * (1 - av / 0.14));
      c = mix3(
        c,
        C.pale,
        Math.max(flameMask * 0.62, Math.max(smooth(0.82, 1.0, av), smooth(0.88, 1.0, u) * 0.55))
      );
      const eye = 1.0 - smooth(0.1, 0.31, u);
      const goldRing = smooth(0.16, 0.26, u) * (1.0 - smooth(0.26, 0.38, u));
      c = mix3(c, C.indigo, eye * 0.92);
      c = mix3(c, C.gold, goldRing * 0.78);
    } else {
      c = mix3(C.backPink, C.backGreen, (1 - smooth(0.0, 0.42, u)) * 0.72);
      c = mix3(c, C.pale, smooth(0.82, 1.0, av) * 0.65);
    }

    const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    let sh = (0.38 + 0.8 * diff) * (0.58 + 0.42 * smooth(0, 0.28, u)) * (0.84 + 0.3 * rand());
    if (rand() < 0.04) sh *= 1.5;
    c = [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)];
    put(B.PTS, W, c, [0, 0, 0], rand(), 0);
    if (i % 14 === 0) B.surfSamples.push(W);
  }

  for (let i = 0; i < detailCount(nHair); i++) {
    const u = 0.06 + 0.94 * Math.pow(rand(), 0.8);
    const v = rand() < 0.5 ? -1 : 1;
    const P = S.pos(u, v);
    const Q = S.pos(Math.min(1.02, u + 0.03 * rnd(-1, 2)), v * 1.28);
    let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
    d = norm([d[0] + rnd(-0.42, 0.42), d[1] + rnd(-0.42, 0.42), d[2] + rnd(-0.42, 0.42)]);
    const len = o.L * rnd(0.024, 0.072) * (rand() < 0.08 ? 2.1 : 1) * (mode === 'leaf' ? 0.58 : 1);
    const W = fr.pt(P);
    const V = fr.dir(d).map((x) => x * len);
    const base =
      mode === 'leaf'
        ? [0.46, 0.64, 0.4]
        : mode === 'wilt'
        ? [0.96, 0.88, 0.62]
        : [0.98, 0.82, 0.87];
    const tip = mode === 'leaf' ? [0.72, 0.84, 0.62] : [1, 0.96, 0.96];
    const seed = rand();
    put(B.HAIR, W, base, V, seed, 0);
    put(B.HAIR, W, tip, V, seed, 1);
  }
}

function tulipTepalOpts(L, az, inner, openBoost) {
  return {
    L: L * (inner ? rnd(0.92, 1.0) : rnd(0.95, 1.04)),
    W: L * (inner ? rnd(0.28, 0.33) : rnd(0.26, 0.31)),
    az,
    phi0: (inner ? 0.82 : 0.94) + openBoost + rnd(-0.04, 0.04),
    cup: (inner ? 0.48 : 0.56) - openBoost * 0.45 + rnd(-0.04, 0.04),
    lip: rnd(0.16, 0.32) + openBoost * 0.35,
    tw: rnd(-0.24, 0.24),
    bend: rnd(-0.06, 0.06),
    k: inner ? rnd(0.3, 0.38) : rnd(0.34, 0.44),
    ruf: rnd(0.06, 0.14),
    fr: rnd(12, 18),
    ph: rnd(0, TAU),
  };
}

function addTulipStamens(B, fr, L) {
  const base = rnd(0, TAU);
  for (let k = 0; k < detailCount(760); k++) {
    const t = rand();
    const th = rnd(0, TAU);
    const lobe = 1.0 + 0.26 * Math.cos(3.0 * th) * smooth(0.62, 1.0, t);
    const rad = (0.036 + 0.025 * smooth(0.68, 1.0, t)) * L * lobe * Math.sqrt(rand());
    const p = [rad * Math.cos(th), rad * Math.sin(th), L * 0.48 * t];
    const c = mix3([0.52, 0.68, 0.28], [0.9, 0.94, 0.58], smooth(0.55, 1.0, t));
    const sh = rnd(0.75, 1.15);
    put(B.PTS, fr.pt(p), c.map((x) => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
  }
  for (let i = 0; i < 6; i++) {
    const a = base + (i * TAU) / 6 + rnd(-0.16, 0.16);
    const len = L * rnd(0.46, 0.55);
    const spread = rnd(0.16, 0.24);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const at = (t) => [ca * spread * len * Math.sin(t * 1.45), sa * spread * len * Math.sin(t * 1.45), len * t];
    for (let k = 0; k < detailCount(360); k++) {
      const t = rand() * 0.6;
      const p = at(t);
      const j = 0.01 * L;
      const c = mix3([0.24, 0.14, 0.3], [0.6, 0.5, 0.28], t);
      put(B.PTS, fr.pt([p[0] + rnd(-j, j), p[1] + rnd(-j, j), p[2] + rnd(-j, j)]), c, [0, 0, 0], rand(), 0);
    }
    for (let k = 0; k < detailCount(500); k++) {
      const t = 0.56 + 0.44 * rand();
      const p = at(t);
      const th = rnd(0, TAU);
      const rad = 0.024 * L * Math.sin(Math.PI * ((t - 0.56) / 0.44));
      const ap = [p[0] + rad * Math.cos(th), p[1] + rad * Math.sin(th), p[2]];
      const pollen = rand() < 0.42;
      const c = pollen ? [0.98, 0.84, 0.18] : [0.14, 0.06, 0.22];
      put(B.PTS, fr.pt(ap), c, [0, 0, 0], rand(), 0);
    }
  }
}

function addTulip(B, center, axis, L, opts = {}) {
  const fr = frame(center, axis);
  const base = rnd(0, TAU);
  const droop = !!opts.wilt;
  const openBoost = opts.open ?? (droop ? 0.24 : 0.12);
  const n = opts.n || 12000;
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 3; i++) {
      const az = base + (i * TAU) / 3 + (k ? TAU / 6 : 0) + rnd(-0.08, 0.08);
      addTepal(
        B,
        fr,
        tulipTepalOpts(L, az, k === 1, openBoost),
        droop ? 'wilt' : 'tulip',
        k ? n : (n * 0.88) | 0,
        droop ? 420 : 580
      );
    }
  }
  addTulipStamens(B, fr, L);
}

function addTulipLeaf(B, origin, axis, az, L) {
  const fr = frame(origin, axis);
  addTepal(
    B,
    fr,
    {
      L,
      W: L * 0.22,
      az,
      phi0: rnd(0.55, 0.85),
      cup: rnd(0.18, 0.34),
      lip: rnd(0.25, 0.5),
      tw: rnd(-0.5, 0.5),
      bend: rnd(-0.12, 0.12),
      k: 0.36,
      ruf: 0.1,
      fr: 9,
      ph: rnd(0, TAU),
    },
    'leaf',
    6200,
    180
  );
}

function addTulipBud(B, center, axis, L) {
  const fr = frame(center, axis);
  for (let i = 0; i < detailCount(7500); i++) {
    const s = rand();
    const th = rnd(0, TAU);
    const seam = Math.cos(3 * th);
    const rad =
      0.24 * L * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.66))), 0.74) * (1 + 0.08 * seam);
    const p = fr.pt([rad * Math.cos(th), rad * Math.sin(th), s * L]);
    let n = fr.dir(norm([Math.cos(th), Math.sin(th), 0.22 - s * 0.45]));
    if (n[2] < 0) n = n.map((x) => -x);
    let c = mix3([0.32, 0.54, 0.2], [0.88, 0.34, 0.48], smooth(0.3, 0.9, s));
    if (seam < -0.72) c = mix3(c, [0.24, 0.42, 0.16], 0.55);
    const sh =
      (0.32 + 0.8 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])) * rnd(0.85, 1.15);
    put(B.PTS, p, c.map((x) => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
    if (i % 14 === 0) B.surfSamples.push(p);
    if (i % 22 === 0) {
      const d = fr
        .dir(norm([Math.cos(th) + rnd(-0.4, 0.4), Math.sin(th) + rnd(-0.4, 0.4), rnd(-0.3, 0.5)]))
        .map((x) => x * L * rnd(0.02, 0.05));
      const seed = rand();
      put(B.HAIR, p, [0.86, 0.88, 0.6], d, seed, 0);
      put(B.HAIR, p, [1, 0.98, 0.92], d, seed, 1);
    }
  }
}

export function buildTulipPointLinesScene() {
  seedRng(20261110);
  const B = createBuffers();
  const root = [0.12, -2.5, -0.35];
  const F = [
    { c: [-0.52, 0.78, 0.05], a: [-0.46, 0.14, 0.88], L: 1.08, open: 0.12 },
    { c: [0.54, 0.16, 0.3], a: [0.18, 0.04, 0.98], L: 1.12, open: 0.1 },
    { c: [-0.58, -0.84, 0.16], a: [-0.3, -0.28, 0.91], L: 1.1, open: 0.2 },
  ];
  const wilt = { c: [0.76, -0.78, -0.02], a: [0.34, -0.58, 0.74], L: 0.94, open: 0.22 };
  const bud = { c: [0.3, 1.18, -0.26], a: [0.22, 0.94, 0.26], L: 0.7 };

  for (const f of [...F, wilt, bud]) {
    const ax = norm(f.a);
    const back = [f.c[0] - ax[0] * 0.75, f.c[1] - ax[1] * 0.75 - 0.32, f.c[2] - ax[2] * 0.75];
    addStem(B, f.c, back, root, 0.032, 3400);
  }

  addTulipLeaf(B, [0.05, 0.55, -0.3], [0.2, 0.9, 0.3], 0.3, 1.05);
  addTulipLeaf(B, [0.08, -0.3, -0.3], [-0.14, 0.9, 0.3], 2.6, 1.02);
  addTulipLeaf(B, [0.18, -0.6, -0.34], [0.48, 0.72, 0.3], 0.0, 1.12);
  addTulipLeaf(B, [0.08, -1.45, -0.3], [-0.48, 0.65, 0.38], 3.3, 1.0);
  addTulipLeaf(B, [0.48, 0.75, -0.38], [0.55, 0.65, 0.24], 0.4, 0.88);

  addTulipBud(B, bud.c, bud.a, bud.L);
  addTulip(B, wilt.c, wilt.a, wilt.L, { wilt: true, open: wilt.open, n: 8500 });
  for (const f of F) addTulip(B, f.c, f.a, f.L, { open: f.open, n: 12000 });
  addConnections(B, 5200, [1.0, 0.94, 0.92]);

  return buildPointLinesThreeGroup(B, { scale: 0.74, yOffset: 0.22, pointSize: 2.55 });
}
