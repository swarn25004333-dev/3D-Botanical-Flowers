import {
  TAU,
  detailCount,
  LIGHT,
  seedRng,
  rand,
  rnd,
  smooth,
  mix3,
  norm,
  cross,
  frame,
  createBuffers,
  put,
  addStem,
  addConnections,
  petalSurface,
  addLeaf,
  buildPointLinesThreeGroup,
} from '../utils/pointLinesEngine.js';

// ============================================================================
// 1. STARGAZER LILY (EXACT POINT-LINES REPLICA)
// ============================================================================
function addLilyPetal(B, fr, o, mode, nPts, nHair) {
  const C = {
    crimson: [0.82, 0.07, 0.27],
    pink: [0.95, 0.33, 0.52],
    pale: [1.0, 0.86, 0.91],
    deep: [0.46, 0.01, 0.14],
    nectar: [0.9, 0.82, 0.22],
    backPink: [0.8, 0.42, 0.55],
    backGreen: [0.66, 0.7, 0.34],
    wiltY: [0.88, 0.76, 0.26],
    wiltP: [0.74, 0.4, 0.5],
  };
  const S = petalSurface(o);
  const spots = [];
  for (let i = 0; i < (mode === 'lily' ? 105 : 40); i++) {
    spots.push([0.07 + 0.62 * Math.pow(rand(), 1.25), rnd(-0.8, 0.8), rnd(0.004, 0.011) * o.L]);
  }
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
    const front = n[2] > 0;
    if (!front) n = [-n[0], -n[1], -n[2]];

    let c;
    if (mode === 'wilt') {
      c = mix3(C.wiltY, C.wiltP, smooth(0.25, 0.9, av) * 0.8 + 0.15 * Math.sin(u * 9 + v * 3));
      c = mix3(c, C.pale, smooth(0.86, 1, av) * 0.8);
    } else if (front) {
      c = mix3(C.crimson, C.pink, smooth(0.3, 0.85, av));
      if (av < 0.12 && u > 0.25) c = mix3(c, C.deep, 0.35 * (1 - av / 0.12));
      c = mix3(c, C.pale, Math.max(smooth(0.8, 1.0, av), smooth(0.86, 1, u) * 0.6));
      const nect = (1 - smooth(0.12, 0.5, u)) * (1 - smooth(0.08, 0.3 + 0.2 * (1 - u), av));
      c = mix3(c, C.nectar, nect);
    } else {
      c = mix3(C.backPink, C.backGreen, (1 - smooth(0.0, 0.35, av)) * 0.75);
      c = mix3(c, C.pale, smooth(0.8, 1, av) * 0.7);
    }
    if (front || mode === 'wilt') {
      const w = S.width(u);
      for (let s = 0; s < spots.length; s++) {
        const sp = spots[s];
        const du = (u - sp[0]) * o.L;
        const dv = (v - sp[1]) * w;
        if (du * du * 0.5 + dv * dv < sp[2] * sp[2]) {
          c = mix3(c, C.deep, mode === 'lily' ? 0.9 : 0.5);
          break;
        }
      }
    }
    const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    let sh = (0.36 + 0.8 * diff) * (0.55 + 0.45 * smooth(0, 0.3, u)) * (0.84 + 0.3 * rand());
    if (rand() < 0.04) sh *= 1.5;
    c = [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)];
    put(B.PTS, W, c, [0, 0, 0], rand(), 0);
    if (i % 15 === 0) B.surfSamples.push(W);
  }
  for (let i = 0; i < detailCount(nHair); i++) {
    const u = 0.06 + 0.94 * Math.pow(rand(), 0.8);
    const v = rand() < 0.5 ? -1 : 1;
    const P = S.pos(u, v);
    const Q = S.pos(Math.min(1.02, u + 0.03 * rnd(-1, 2)), v * 1.3);
    let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
    d = norm([d[0] + rnd(-0.45, 0.45), d[1] + rnd(-0.45, 0.45), d[2] + rnd(-0.45, 0.45)]);
    const len = o.L * rnd(0.025, 0.072) * (rand() < 0.08 ? 2.1 : 1);
    const W = fr.pt(P);
    const V = fr.dir(d).map((x) => x * len);
    const base = mode === 'wilt' ? [0.95, 0.88, 0.6] : [0.97, 0.8, 0.86];
    const seed = rand();
    put(B.HAIR, W, base, V, seed, 0);
    put(B.HAIR, W, [1, 0.95, 0.96], V, seed, 1);
  }
}

function addLily(B, center, axis, L, opts = {}) {
  const fr = frame(center, axis);
  const base = rnd(0, TAU);
  const droop = !!opts.wilt;
  const n = opts.n || 11500;
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 3; i++) {
      const az = base + (i * TAU) / 3 + (k ? TAU / 6 : 0) + rnd(-0.12, 0.12);
      const o = {
        L: L * rnd(0.9, 1.06),
        W: L * (k ? rnd(0.2, 0.235) : rnd(0.15, 0.18)),
        az,
        phi0: droop ? rnd(0.05, 0.25) : rnd(0.7, 0.9),
        a1: droop ? rnd(0.3, 0.7) : rnd(0.9, 1.25),
        a2: droop ? rnd(0.2, 1.2) : rnd(1.2, 2.3),
        tw: rnd(-1.0, 1.0),
        bend: rnd(-0.18, 0.18),
        k: rnd(0.22, 0.4),
        ruf: rnd(0.16, 0.3),
        fr: rnd(16, 26),
        ph: rnd(0, TAU),
      };
      addLilyPetal(B, fr, o, droop ? 'wilt' : 'lily', k ? n : (n * 0.8) | 0, droop ? 320 : 540);
    }
  }
  if (!droop) {
    const sb = rnd(0, TAU);
    for (let i = 0; i < 7; i++) {
      const pist = i === 6;
      const a = pist ? rnd(0, TAU) : sb + (i * TAU) / 6 + rnd(-0.25, 0.25);
      const len = L * (pist ? 0.78 : rnd(0.55, 0.68));
      const spread = pist ? 0.12 : rnd(0.28, 0.42);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const at = (t) => [ca * spread * len * t * t, sa * spread * len * t * t, len * t * (1 - 0.15 * t)];
      for (let k = 0; k < detailCount(420); k++) {
        const t = rand();
        const p = at(t);
        const j = 0.007 * L;
        const c = pist ? [0.72, 0.8, 0.42] : mix3([0.8, 0.86, 0.36], [0.97, 0.8, 0.2], t);
        const sh = rnd(0.7, 1.15);
        put(
          B.PTS,
          fr.pt([p[0] + rnd(-j, j), p[1] + rnd(-j, j), p[2] + rnd(-j, j)]),
          c.map((x) => Math.min(1, x * sh)),
          [0, 0, 0],
          rand(),
          0
        );
      }
      const tip = at(1);
      const t0 = at(0.96);
      const ax = norm([tip[0] - t0[0], tip[1] - t0[1], tip[2] - t0[2]]);
      const side = norm(cross(ax, [ca, sa, 0.3]));
      for (let k = 0; k < (pist ? 140 : 340); k++) {
        const s = rnd(-1, 1);
        const th = rnd(0, TAU);
        const rr = (pist ? 0.022 : 0.02) * L * Math.sqrt(Math.max(0, 1 - s * s));
        const along = pist ? ax : side;
        const o2 = cross(along, pist ? side : ax);
        const hl = (pist ? 0.02 : 0.075) * L;
        const p = [0, 1, 2].map(
          (q) =>
            tip[q] +
            along[q] * s * hl +
            (o2[q] * Math.cos(th) + (pist ? side[q] : ax[q]) * Math.sin(th)) * rr
        );
        const c = pist ? [0.45, 0.5, 0.22] : mix3([0.55, 0.2, 0.05], [0.9, 0.5, 0.15], rand());
        put(B.PTS, fr.pt(p), c, [0, 0, 0], rand(), 0);
      }
    }
  }
}

function addLilyBud(B, center, axis, L) {
  const fr = frame(center, axis);
  for (let i = 0; i < detailCount(7200); i++) {
    const s = rand();
    const th = rnd(0, TAU);
    const rib = Math.cos(3 * th);
    const rad =
      0.17 * L * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.72))), 0.8) * (1 + 0.1 * rib);
    const p = fr.pt([rad * Math.cos(th), rad * Math.sin(th), s * L]);
    let n = fr.dir(norm([Math.cos(th), Math.sin(th), 0.25 - s * 0.5]));
    if (n[2] < 0) n = n.map((x) => -x);
    let c = mix3([0.28, 0.46, 0.14], [0.88, 0.84, 0.3], smooth(0.05, 0.55, s));
    if (rib < -0.75) c = mix3(c, [0.3, 0.4, 0.1], 0.6);
    const sh =
      (0.3 + 0.8 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])) * rnd(0.85, 1.15);
    put(B.PTS, p, c.map((x) => Math.min(1, x * sh)), [0, 0, 0], rand(), 0);
    if (i % 15 === 0) B.surfSamples.push(p);
    if (i % 24 === 0) {
      const d = fr
        .dir(norm([Math.cos(th) + rnd(-0.4, 0.4), Math.sin(th) + rnd(-0.4, 0.4), rnd(-0.3, 0.5)]))
        .map((x) => x * L * rnd(0.02, 0.05));
      const seed = rand();
      put(B.HAIR, p, [0.9, 0.88, 0.5], d, seed, 0);
      put(B.HAIR, p, [1, 1, 0.85], d, seed, 1);
    }
  }
}

export function buildPointLinesLilyScene() {
  seedRng(20261110);
  const B = createBuffers();
  const root = [0.12, -2.5, -0.35];
  const F = [
    { c: [-0.52, 0.8, 0.0], a: [-0.72, 0.28, 0.63], L: 1.15 },
    { c: [0.52, 0.18, 0.28], a: [0.3, 0.02, 0.95], L: 1.2 },
    { c: [-0.6, -0.85, 0.12], a: [-0.42, -0.5, 0.75], L: 1.18 },
  ];
  const wilt = { c: [0.78, -0.8, -0.1], a: [0.22, -0.95, 0.2], L: 0.95 };
  const bud = { c: [0.34, 1.2, -0.3], a: [0.25, 0.95, 0.15], L: 0.72 };
  for (const f of [...F, wilt, bud]) {
    const ax = norm(f.a);
    const back = [f.c[0] - ax[0] * 0.7, f.c[1] - ax[1] * 0.7 - 0.3, f.c[2] - ax[2] * 0.7];
    addStem(B, f.c, back, root, 0.032, 3600);
  }
  addLeaf(B, [0.05, 0.75, -0.3], [0.2, 0.9, 0.3], 0.3, 0.9);
  addLeaf(B, [0.1, -0.2, -0.3], [-0.1, 0.9, 0.3], 2.6, 0.85);
  addLeaf(B, [0.2, -0.5, -0.35], [0.5, 0.7, 0.3], 0.0, 0.95);
  addLeaf(B, [0.1, -1.4, -0.3], [-0.5, 0.6, 0.4], 3.3, 0.8);
  addLeaf(B, [0.55, 0.9, -0.4], [0.6, 0.6, 0.2], 0.4, 0.7);
  addLilyBud(B, bud.c, bud.a, bud.L);
  addLily(B, wilt.c, wilt.a, wilt.L, { wilt: true, n: 7500 });
  for (const f of F) addLily(B, f.c, f.a, f.L, { n: 11500 });
  addConnections(B, 5600, [1.0, 0.95, 0.93]);
  return buildPointLinesThreeGroup(B, { scale: 0.76, yOffset: 0.22, pointSize: 2.6 });
}

// ============================================================================
// 2. RED SPIDER LILY (LYCORIS RADIATA)
// ============================================================================
function addSpiderFloret(B, center, axis, L, umbelUpWorld, nPtsPerTepal = 1750) {
  const fr = frame(center, axis);
  const baseAz = rnd(0, TAU);
  const C = {
    scarlet: [0.88, 0.06, 0.18],
    crimson: [0.68, 0.02, 0.12],
    maroon: [0.42, 0.01, 0.08],
    coralRim: [1.0, 0.34, 0.42],
    rubyGlow: [1.0, 0.2, 0.28],
    throatGrn: [0.46, 0.58, 0.2],
    filament: [0.92, 0.07, 0.17],
    filTip: [1.0, 0.28, 0.32],
    anther: [0.98, 0.78, 0.22],
    pollen: [1.0, 0.94, 0.54],
  };

  for (let i = 0; i < detailCount(240); i++) {
    const t = rand();
    const th = rnd(0, TAU);
    const rad = (0.022 + 0.015 * t) * L;
    const p = fr.pt([rad * Math.cos(th), rad * Math.sin(th), -0.05 * L * (1 - t)]);
    put(B.PTS, p, mix3([0.28, 0.52, 0.2], C.crimson, smooth(0.32, 1.0, t)), [0, 0, 0], rand(), 0);
  }

  for (let i = 0; i < 6; i++) {
    const az = baseAz + (i * TAU) / 6 + rnd(-0.1, 0.1);
    const o = {
      L: L * rnd(0.92, 1.08),
      W: L * rnd(0.064, 0.076),
      az,
      r0: 0.014,
      wp1: 0.72,
      wp2: 0.62,
      phi0: rnd(0.76, 0.98),
      a1: rnd(1.3, 1.65),
      a2: rnd(0.75, 1.25),
      tw: rnd(-0.55, 0.55),
      bend: rnd(-0.15, 0.15),
      k: -rnd(0.28, 0.42),
      ruf: rnd(0.28, 0.42),
      fr: rnd(28, 42),
      ph: rnd(0, TAU),
      keel: 0.15,
    };
    const S = petalSurface(o);
    for (let j = 0; j < detailCount(nPtsPerTepal); j++) {
      const u = Math.pow(rand(), 0.88);
      const v = rnd(-1, 1);
      const av = Math.abs(v);
      const P = S.pos(u, v);
      const e = 0.0032;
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

      const ruffleCrest = 0.5 + 0.5 * Math.sin(u * o.fr + o.ph + v * 1.55);
      let c = mix3(C.crimson, C.scarlet, 0.3 + 0.62 * smooth(0.1, 0.85, u));
      if (av < 0.24) c = mix3(c, C.rubyGlow, 0.56 * (1.0 - av / 0.24));
      c = mix3(c, C.maroon, (1.0 - ruffleCrest) * smooth(0.28, 0.96, av) * 0.68);
      const crestMask = smooth(0.58, 1.0, av) * (0.42 + 0.58 * ruffleCrest);
      c = mix3(c, C.coralRim, Math.max(crestMask, smooth(0.84, 1.0, u) * 0.52) * 0.74);
      c = mix3(c, C.throatGrn, (1.0 - smooth(0.0, 0.14, u)) * 0.72);

      const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      let sh = (0.42 + 0.78 * diff) * (0.64 + 0.36 * smooth(0.0, 0.2, u)) * (0.86 + 0.28 * rand());
      if (crestMask > 0.45 && rand() < 0.11) sh *= 1.58;
      put(
        B.PTS,
        W,
        [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)],
        [0, 0, 0],
        rand(),
        0
      );
      if (j % 18 === 0) B.surfSamples.push(W);
    }
    for (let j = 0; j < detailCount(130); j++) {
      const u = 0.06 + 0.94 * Math.pow(rand(), 0.8);
      const v = rand() < 0.5 ? -1 : 1;
      const P = S.pos(u, v);
      const Q = S.pos(Math.min(1.02, u + 0.03 * rnd(-1, 2)), v * 1.35);
      let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
      d = norm([d[0] + rnd(-0.46, 0.46), d[1] + rnd(-0.46, 0.46), d[2] + rnd(-0.46, 0.46)]);
      const W = fr.pt(P);
      const V = fr.dir(d).map((x) => x * o.L * rnd(0.03, 0.08));
      const seed = rand();
      put(B.HAIR, W, [1.0, 0.38, 0.44], V, seed, 0);
      put(B.HAIR, W, [1.0, 0.86, 0.88], V, seed, 1);
    }
  }

  const sb = rnd(0, TAU);
  const worldSky = norm([umbelUpWorld[0] * 0.25, 0.96, umbelUpWorld[2] * 0.25 + 0.12]);
  const eX = fr.dir([1, 0, 0]);
  const eY = fr.dir([0, 1, 0]);
  const eZ = fr.dir([0, 0, 1]);
  const upLocal = norm([
    worldSky[0] * eX[0] + worldSky[1] * eX[1] + worldSky[2] * eX[2],
    worldSky[0] * eY[0] + worldSky[1] * eY[1] + worldSky[2] * eY[2],
    worldSky[0] * eZ[0] + worldSky[1] * eZ[1] + worldSky[2] * eZ[2],
  ]);

  for (let i = 0; i < 7; i++) {
    const isStyle = i === 6;
    const a = isStyle ? rnd(0, TAU) : sb + (i * TAU) / 6 + rnd(-0.14, 0.14);
    const len = L * (isStyle ? rnd(2.5, 2.8) : rnd(2.1, 2.6));
    const spread = isStyle ? rnd(0.24, 0.34) : rnd(0.38, 0.54);
    const upLift = isStyle ? rnd(0.56, 0.7) : rnd(0.42, 0.62);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const at = (t) => {
      const r = spread * len * Math.pow(t, 1.08);
      const z = len * (0.68 * t - 0.28 * t * t);
      const lift = upLift * len * Math.pow(t, 1.95);
      return [ca * r + upLocal[0] * lift, sa * r + upLocal[1] * lift, z + upLocal[2] * lift];
    };
    const filSeed = rand();
    for (let s = 0; s < 22; s++) {
      const t0 = s / 22;
      const t1 = (s + 1) / 22;
      const c0 = mix3(C.crimson, C.filament, smooth(0.0, 0.45, t0));
      const c1 = mix3(c0, C.filTip, smooth(0.55, 1.0, t1));
      put(B.FIL, fr.pt(at(t0)), t0 > 0.92 ? mix3(c0, C.anther, (t0 - 0.92) / 0.08) : c0, [0, 0, 0], filSeed, t0 * 0.25);
      put(B.FIL, fr.pt(at(t1)), t1 > 0.92 ? mix3(c1, C.anther, (t1 - 0.92) / 0.08) : c1, [0, 0, 0], filSeed, t1 * 0.25);
    }
    for (let k = 0; k < detailCount(280); k++) {
      const t = Math.pow(rand(), 0.94);
      const p = at(t);
      const j = 0.0034 * L * (1 - 0.3 * t);
      const c = mix3(mix3(C.crimson, C.filament, smooth(0, 0.45, t)), C.filTip, smooth(0.65, 1, t));
      put(B.PTS, fr.pt([p[0] + rnd(-j, j), p[1] + rnd(-j, j), p[2] + rnd(-j, j)]), c, [0, 0, 0], rand(), 0);
    }
    const tip = at(1);
    const tPrev = at(0.95);
    const tangent = norm([tip[0] - tPrev[0], tip[1] - tPrev[1], tip[2] - tPrev[2]]);
    const side = norm(cross(tangent, [ca, sa, 0.25]));
    const ortho = cross(tangent, side);
    if (!isStyle) {
      const halfArc = 0.056 * L;
      for (let k = 0; k < detailCount(240); k++) {
        const s = rnd(-1, 1);
        const th = rnd(0, TAU);
        const rad = 0.014 * L * Math.sqrt(Math.max(0.05, 1 - 0.78 * s * s));
        const curveBack = -0.02 * L * s * s;
        const ap = [
          tip[0] + side[0] * s * halfArc + tangent[0] * curveBack + (ortho[0] * Math.cos(th) + tangent[0] * Math.sin(th)) * rad,
          tip[1] + side[1] * s * halfArc + tangent[1] * curveBack + (ortho[1] * Math.cos(th) + tangent[1] * Math.sin(th)) * rad,
          tip[2] + side[2] * s * halfArc + tangent[2] * curveBack + (ortho[2] * Math.cos(th) + tangent[2] * Math.sin(th)) * rad,
        ];
        put(B.PTS, fr.pt(ap), rand() < 0.48 ? C.pollen : C.anther, [0, 0, 0], rand(), 0);
      }
    }
  }
}

function addSpiderUmbel(B, center, normalAxis, opts = {}) {
  const nFlorets = opts.count || 7;
  const L = opts.L || 0.64;
  const pedLen = opts.pedicel || 0.17;
  const tiltForward = opts.forward || 0.22;
  const fr = frame(center, normalAxis);
  const startAz = rnd(0, TAU);
  for (let i = 0; i < detailCount(800); i++) {
    const s = rand();
    const th = rnd(0, TAU);
    const rad = 0.054 * Math.sin(Math.PI * Math.pow(s, 0.75)) + 0.012;
    put(B.PTS, fr.pt([rad * Math.cos(th), rad * Math.sin(th), (s - 0.4) * 0.09]), mix3([0.11, 0.28, 0.11], [0.28, 0.52, 0.2], rand()), [0, 0, 0], rand(), 0);
  }
  for (let i = 0; i < nFlorets; i++) {
    const az = startAz + (i * TAU) / nFlorets + rnd(-0.12, 0.12);
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    const pedDirLocal = norm([ca * rnd(0.84, 0.98), sa * rnd(0.84, 0.98), tiltForward + rnd(-0.12, 0.14)]);
    const fcLocal = [pedDirLocal[0] * pedLen, pedDirLocal[1] * pedLen, pedDirLocal[2] * pedLen];
    const fcWorld = fr.pt(fcLocal);
    const faWorld = fr.dir(norm([pedDirLocal[0] * 0.95, pedDirLocal[1] * 0.95, pedDirLocal[2] + 0.18]));
    addStem(B, center, fr.pt([fcLocal[0] * 0.5, fcLocal[1] * 0.5, fcLocal[2] * 0.5 - 0.015]), fcWorld, 0.012, 380);
    addSpiderFloret(B, fcWorld, faWorld, L * rnd(0.92, 1.08), norm(normalAxis), opts.ptsPerTepal || 1500);
  }
}

export function buildPointLinesSpiderLilyScene() {
  seedRng(20261110);
  const B = createBuffers();
  const root = [0.04, -2.62, -0.18];
  const umbels = [
    { c: [0.06, 0.95, 0.08], a: [0.05, 0.88, 0.47], count: 7, L: 0.65, ptsPerTepal: 1550 },
    { c: [-0.04, 0.14, 0.44], a: [-0.04, 0.62, 0.78], count: 7, L: 0.67, ptsPerTepal: 1650 },
    { c: [-0.74, 0.54, 0.15], a: [-0.46, 0.74, 0.49], count: 6, L: 0.62, ptsPerTepal: 1450 },
    { c: [0.76, 0.46, 0.12], a: [0.48, 0.72, 0.5], count: 6, L: 0.61, ptsPerTepal: 1450 },
    { c: [-0.6, -0.44, 0.25], a: [-0.42, 0.58, 0.69], count: 6, L: 0.59, ptsPerTepal: 1400 },
    { c: [0.62, -0.48, 0.22], a: [0.44, 0.56, 0.7], count: 6, L: 0.59, ptsPerTepal: 1400 },
  ];
  for (const u of umbels) {
    const ctrl = [u.c[0] * 0.56, (u.c[1] + root[1]) * 0.52 - 0.15, u.c[2] * 0.55 - 0.08];
    addStem(B, u.c, ctrl, root, 0.025, 3200);
    addSpiderUmbel(B, u.c, u.a, u);
  }
  addLeaf(B, [0.0, -2.5, -0.16], [-0.46, 0.85, 0.26], 2.8, 0.98, 0.06, [0.07, 0.2, 0.09], [0.2, 0.4, 0.18], 2000);
  addLeaf(B, [0.08, -2.53, -0.14], [0.48, 0.84, 0.24], 0.3, 0.92, 0.06, [0.07, 0.2, 0.09], [0.2, 0.4, 0.18], 2000);
  addConnections(B, 5200, [1.0, 0.9, 0.91]);
  return buildPointLinesThreeGroup(B, { scale: 0.64, yOffset: 0.22, pointSize: 2.35 });
}

// ============================================================================
// 3. GOLDEN SUNFLOWER
// ============================================================================
function addSunflower(B, center, axis, L, opts = {}) {
  const fr = frame(center, axis);
  const discR = L * 0.46;
  const nRay = opts.rays || 28;
  const baseAz = rnd(0, TAU);
  const golden = 2.3999632;

  for (let b = 0; b < 18; b++) {
    const baz = baseAz + (b * TAU) / 18 + rnd(-0.08, 0.08);
    addLeaf(B, fr.pt([Math.cos(baz) * discR * 0.85, Math.sin(baz) * discR * 0.85, -0.04 * L]), fr.dir([0, 0, -0.25]), baz, L * 0.48, 0.24, [0.12, 0.28, 0.08], [0.3, 0.5, 0.16], 480);
  }

  for (let i = 0; i < detailCount(12500); i++) {
    const idx = rand() * 900;
    const t = Math.sqrt(idx / 900);
    const th = idx * golden + rnd(-0.18, 0.18);
    const r = discR * t;
    const domeZ = (0.14 * (1 - 0.72 * t * t) + 0.025 * Math.sin(t * 58.0)) * L;
    const p = fr.pt([r * Math.cos(th), r * Math.sin(th), domeZ]);

    let c;
    if (t < 0.56) {
      const cell = 0.5 + 0.5 * Math.cos(t * 72.0);
      c = mix3([0.11, 0.05, 0.02], [0.32, 0.16, 0.05], cell * 0.75 + 0.25 * rand());
    } else if (t < 0.84) {
      c = mix3([0.52, 0.26, 0.04], [0.98, 0.72, 0.12], smooth(0.56, 0.8, t));
    } else {
      c = mix3([0.96, 0.62, 0.08], [1.0, 0.86, 0.22], rand());
    }
    const sh = rnd(0.82, 1.22);
    put(B.PTS, p, [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)], [0, 0, 0], rand(), 0);
    if (i % 24 === 0) B.surfSamples.push(p);
  }

  for (let k = 0; k < nRay; k++) {
    const layer = k % 2;
    const az = baseAz + (k * TAU) / nRay + rnd(-0.04, 0.04);
    const pL = L * (layer ? rnd(0.68, 0.78) : rnd(0.74, 0.84));
    const o = {
      L: pL, W: pL * rnd(0.17, 0.21), az, r0: (discR * 0.92) / pL, wp1: 0.74, wp2: 0.68,
      phi0: (layer ? 1.38 : 1.52) + rnd(-0.06, 0.06), a1: rnd(0.12, 0.32), a2: rnd(-0.18, 0.25),
      tw: rnd(-0.24, 0.24), bend: rnd(-0.08, 0.08), k: rnd(0.14, 0.26), ruf: rnd(0.06, 0.12),
      fr: rnd(14, 22), ph: rnd(0, TAU), keel: 0.08,
    };
    const S = petalSurface(o);
    for (let i = 0; i < detailCount(1250); i++) {
      const u = Math.pow(rand(), 0.86), v = rnd(-1, 1), av = Math.abs(v);
      const P = S.pos(u, v), e = 0.004;
      const Pu = S.pos(u + e, v), Pv = S.pos(u, v + e);
      let nl = norm(cross([Pu[0] - P[0], Pu[1] - P[1], Pu[2] - P[2]], [Pv[0] - P[0], Pv[1] - P[1], Pv[2] - P[2]]));
      const ni = S.inner(u);
      if (nl[0] * ni[0] + nl[1] * ni[1] + nl[2] * ni[2] < 0) nl = [-nl[0], -nl[1], -nl[2]];
      let n = fr.dir(nl);
      const W = fr.pt(P);
      if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
      let c = mix3([0.88, 0.42, 0.04], [1.0, 0.82, 0.12], smooth(0.06, 0.72, u));
      c = mix3(c, [1.0, 0.94, 0.42], Math.max(smooth(0.75, 1.0, u), smooth(0.82, 1.0, av) * 0.5) * 0.65);
      const rib = 0.5 + 0.5 * Math.cos(v * 18.0);
      c = mix3(c, [0.85, 0.54, 0.06], (1.0 - rib) * 0.22);
      const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      let sh = (0.44 + 0.76 * diff) * (0.68 + 0.32 * smooth(0, 0.25, u)) * (0.86 + 0.28 * rand());
      if (rand() < 0.05) sh *= 1.42;
      put(B.PTS, W, [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)], [0, 0, 0], rand(), 0);
      if (i % 20 === 0) B.surfSamples.push(W);
    }
    for (let i = 0; i < detailCount(65); i++) {
      const u = 0.1 + 0.9 * Math.pow(rand(), 0.8), v = rand() < 0.5 ? -1 : 1;
      const P = S.pos(u, v), Q = S.pos(Math.min(1.02, u + 0.03), v * 1.25);
      let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
      d = norm([d[0] + rnd(-0.4, 0.4), d[1] + rnd(-0.4, 0.4), d[2] + rnd(-0.4, 0.4)]);
      const W = fr.pt(P), V = fr.dir(d).map((x) => x * pL * rnd(0.025, 0.065));
      const seed = rand();
      put(B.HAIR, W, [1.0, 0.86, 0.28], V, seed, 0);
      put(B.HAIR, W, [1.0, 0.98, 0.74], V, seed, 1);
    }
  }
}

export function buildPointLinesSunflowerScene() {
  seedRng(20261110);
  const B = createBuffers();
  const root = [0.04, -2.58, -0.25];
  const blooms = [
    { c: [-0.14, 0.54, 0.28], a: [-0.16, 0.24, 0.96], L: 1.08, rays: 30 },
    { c: [0.64, -0.1, 0.22], a: [0.42, 0.1, 0.9], L: 0.92, rays: 26 },
    { c: [-0.62, -0.58, 0.16], a: [-0.46, -0.16, 0.87], L: 0.86, rays: 24 },
  ];
  for (const b of blooms) {
    const ax = norm(b.a);
    const ctrl = [b.c[0] - ax[0] * 0.65, b.c[1] - ax[1] * 0.65 - 0.35, b.c[2] - ax[2] * 0.65 - 0.15];
    addStem(B, b.c, ctrl, root, 0.038, 3600, [0.16, 0.3, 0.09], [0.34, 0.52, 0.16]);
    addSunflower(B, b.c, b.a, b.L, b);
  }
  addLeaf(B, [-0.1, -1.25, -0.22], [-0.55, 0.68, 0.48], 3.0, 1.05, 0.34, [0.12, 0.26, 0.08], [0.28, 0.48, 0.15], 4200);
  addLeaf(B, [0.14, -1.15, -0.2], [0.55, 0.68, 0.48], 0.1, 1.02, 0.34, [0.12, 0.26, 0.08], [0.28, 0.48, 0.15], 4200);
  addLeaf(B, [0.02, -1.72, -0.16], [0.05, 0.78, 0.62], 1.6, 0.92, 0.32, [0.12, 0.26, 0.08], [0.28, 0.48, 0.15], 3800);
  addConnections(B, 5200, [1.0, 0.96, 0.86]);
  return buildPointLinesThreeGroup(B, { scale: 0.68, yOffset: 0.22, pointSize: 2.4 });
}

// ============================================================================
// 4. ENGLISH LAVENDER
// ============================================================================
function addLavenderSpike(B, basePt, tipPt, ctrlPt, L = 1.15) {
  const C = {
    deepViolet: [0.26, 0.1, 0.48],
    royalLav: [0.5, 0.32, 0.84],
    periwinkle: [0.68, 0.56, 0.98],
    lilacMist: [0.88, 0.82, 1.0],
    calyxSage: [0.34, 0.38, 0.42],
  };

  const nWhorls = 8;
  for (let w = 0; w < nWhorls; w++) {
    const wt = 0.12 + 0.86 * (w / (nWhorls - 1));
    const m = 1 - wt;
    const center = [0, 1, 2].map((q) => m * m * basePt[q] + 2 * m * wt * ctrlPt[q] + wt * wt * tipPt[q]);
    const tang = norm([0, 1, 2].map((q) => 2 * m * (ctrlPt[q] - basePt[q]) + 2 * wt * (tipPt[q] - ctrlPt[q])));
    const fr = frame(center, tang);
    const taper = 1.0 - 0.48 * Math.pow(wt, 1.3);
    const nFlorets = w === nWhorls - 1 ? 4 : 6;
    const whorlAz = w * 0.55 + rnd(-0.15, 0.15);

    for (let f = 0; f < nFlorets; f++) {
      const az = whorlAz + (f * TAU) / nFlorets + rnd(-0.16, 0.16);
      const ca = Math.cos(az);
      const sa = Math.sin(az);
      const fLen = L * 0.165 * taper * rnd(0.88, 1.14);
      const fRad = L * 0.056 * taper;
      const fDir = fr.dir(norm([ca * 0.86, sa * 0.86, 0.48 + 0.25 * wt]));
      const fCenter = fr.pt([ca * 0.025, sa * 0.025, 0]);
      const fFrame = frame(fCenter, fDir);

      const nPts = (1200 * taper) | 0;
      for (let i = 0; i < detailCount(nPts); i++) {
        const u = Math.pow(rand(), 0.85);
        const th = rnd(0, TAU);
        const lobeFlare = u > 0.45 ? 1.0 + 0.65 * smooth(0.45, 1.0, u) * (0.6 + 0.4 * Math.cos(2 * th)) : 0.72;
        const r = fRad * (0.45 + 0.55 * Math.sin(Math.PI * Math.pow(u, 0.65))) * lobeFlare;
        const p = fFrame.pt([r * Math.cos(th), r * Math.sin(th), u * fLen]);
        let c;
        if (u < 0.42) c = mix3(C.calyxSage, C.deepViolet, smooth(0.15, 0.42, u));
        else {
          c = mix3(C.deepViolet, C.royalLav, smooth(0.42, 0.78, u));
          c = mix3(c, C.periwinkle, smooth(0.72, 0.96, u) * 0.75);
          if (u > 0.86) c = mix3(c, C.lilacMist, smooth(0.86, 1.0, u) * 0.65);
        }
        const sh = rnd(0.82, 1.24);
        put(B.PTS, p, [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)], [0, 0, 0], rand(), 0);
        if (i % 16 === 0) B.surfSamples.push(p);
      }
      for (let h = 0; h < 20; h++) {
        const u = 0.25 + 0.75 * rand(), th = rnd(0, TAU);
        const p = fFrame.pt([fRad * 0.85 * Math.cos(th), fRad * 0.85 * Math.sin(th), u * fLen]);
        const d = fFrame.dir(norm([Math.cos(th) + rnd(-0.4, 0.4), Math.sin(th) + rnd(-0.4, 0.4), rnd(0.1, 0.7)])).map((x) => x * fLen * rnd(0.18, 0.42));
        const seed = rand();
        put(B.HAIR, p, C.periwinkle, d, seed, 0);
        put(B.HAIR, p, C.lilacMist, d, seed, 1);
      }
    }
  }
}

export function buildPointLinesLavenderScene() {
  seedRng(20261110);
  const B = createBuffers();
  const root = [0.02, -2.55, -0.18];
  const stalks = [
    { top: [-0.04, 1.48, 0.14], mid: [-0.02, 0.22, 0.22], spkBase: [-0.03, 0.25, 0.2] },
    { top: [-0.58, 1.26, 0.04], mid: [-0.34, 0.08, 0.12], spkBase: [-0.36, 0.1, 0.1] },
    { top: [0.56, 1.3, 0.08], mid: [0.32, 0.1, 0.14], spkBase: [0.34, 0.12, 0.12] },
    { top: [-0.96, 0.88, -0.06], mid: [-0.58, -0.18, 0.02], spkBase: [-0.6, -0.15, 0.0] },
    { top: [0.94, 0.92, -0.04], mid: [0.56, -0.15, 0.04], spkBase: [0.58, -0.12, 0.02] },
    { top: [-0.28, 1.12, 0.34], mid: [-0.16, -0.06, 0.28], spkBase: [-0.18, -0.04, 0.28] },
    { top: [0.28, 1.06, 0.32], mid: [0.16, -0.08, 0.26], spkBase: [0.18, -0.06, 0.26] },
  ];
  for (const s of stalks) {
    const stemCtrl = [s.mid[0] * 0.55, (s.spkBase[1] + root[1]) * 0.5, s.mid[2] * 0.55 - 0.05];
    addStem(B, s.spkBase, stemCtrl, root, 0.02, 2400, [0.2, 0.32, 0.22], [0.42, 0.56, 0.42]);
    addStem(B, s.top, s.mid, s.spkBase, 0.016, 1300, [0.24, 0.34, 0.28], [0.46, 0.58, 0.48]);
    addLavenderSpike(B, s.spkBase, s.top, s.mid, 1.18);
  }
  const leafSpecs = [
    [-0.52, 0.82, 0.24, 2.9, 1.15], [0.52, 0.82, 0.24, 0.2, 1.15],
    [-0.36, 0.88, 0.32, 2.4, 1.05], [0.36, 0.88, 0.32, 0.7, 1.05],
    [-0.14, 0.92, 0.36, 1.8, 0.95], [0.16, 0.92, 0.36, 1.2, 0.95],
  ];
  for (const [ax, ay, az, rot, len] of leafSpecs) {
    addLeaf(B, [0.02, -2.35, -0.14], [ax, ay, az], rot, len, 0.075, [0.2, 0.34, 0.24], [0.48, 0.64, 0.5], 1900);
  }
  addConnections(B, 5200, [0.92, 0.88, 1.0]);
  return buildPointLinesThreeGroup(B, { scale: 0.68, yOffset: 0.22, pointSize: 2.4 });
}

// ============================================================================
// 5. MOPHEAD HYDRANGEA
// ============================================================================
function addHydrangeaFloret(B, center, axis, L, palette) {
  const fr = frame(center, axis);
  const baseAz = rnd(0, TAU);
  const tilt = rnd(-0.18, 0.18);

  for (let i = 0; i < 110; i++) {
    const th = rnd(0, TAU), r = 0.06 * L * Math.sqrt(rand()), z = 0.04 * L * rand();
    put(B.PTS, fr.pt([r * Math.cos(th), r * Math.sin(th), z]), palette.eye, [0, 0, 0], rand(), 0);
  }
  for (let s = 0; s < 4; s++) {
    const az = baseAz + (s * TAU) / 4 + rnd(-0.08, 0.08);
    const sL = L * (s % 2 === 0 ? rnd(0.94, 1.06) : rnd(0.84, 0.96));
    const o = {
      L: sL, W: sL * rnd(0.68, 0.82), az, r0: 0.04, wp1: 0.56, wp2: 0.52,
      phi0: 1.32 + tilt + rnd(-0.08, 0.08), a1: rnd(0.18, 0.36), a2: rnd(-0.12, 0.18),
      tw: rnd(-0.18, 0.18), bend: rnd(-0.06, 0.06), k: rnd(0.18, 0.3), ruf: rnd(0.04, 0.08),
      fr: rnd(10, 15), ph: rnd(0, TAU), keel: 0.04,
    };
    const S = petalSurface(o);
    for (let i = 0; i < detailCount(520); i++) {
      const u = Math.pow(rand(), 0.85), v = rnd(-1, 1), av = Math.abs(v);
      const P = S.pos(u, v), e = 0.004;
      const Pu = S.pos(u + e, v), Pv = S.pos(u, v + e);
      let nl = norm(cross([Pu[0] - P[0], Pu[1] - P[1], Pu[2] - P[2]], [Pv[0] - P[0], Pv[1] - P[1], Pv[2] - P[2]]));
      const ni = S.inner(u);
      if (nl[0] * ni[0] + nl[1] * ni[1] + nl[2] * ni[2] < 0) nl = [-nl[0], -nl[1], -nl[2]];
      let n = fr.dir(nl);
      const W = fr.pt(P);
      if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
      const vein = 0.5 + 0.5 * Math.cos(v * 14.0 + u * 4.0);
      let c = mix3(palette.eye, palette.base, smooth(0.05, 0.55, u));
      c = mix3(c, palette.rim, Math.max(smooth(0.68, 1.0, u), smooth(0.75, 1.0, av) * 0.65) * 0.75);
      c = mix3(c, palette.vein, (1.0 - vein) * 0.22);
      const diff = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      let sh = (0.44 + 0.76 * diff) * (0.66 + 0.34 * smooth(0, 0.25, u)) * (0.86 + 0.28 * rand());
      if (rand() < 0.05) sh *= 1.4;
      put(B.PTS, W, [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)], [0, 0, 0], rand(), 0);
      if (i % 16 === 0) B.surfSamples.push(W);
    }
    for (let i = 0; i < detailCount(24); i++) {
      const u = 0.15 + 0.85 * Math.pow(rand(), 0.8), v = rand() < 0.5 ? -1 : 1;
      const P = S.pos(u, v), Q = S.pos(Math.min(1.02, u + 0.03), v * 1.2);
      let d = norm([Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]]);
      d = norm([d[0] + rnd(-0.4, 0.4), d[1] + rnd(-0.4, 0.4), d[2] + rnd(-0.4, 0.4)]);
      const W = fr.pt(P), V = fr.dir(d).map((x) => x * sL * rnd(0.04, 0.09));
      const seed = rand();
      put(B.HAIR, W, palette.rim, V, seed, 0);
      put(B.HAIR, W, [0.96, 0.98, 1.0], V, seed, 1);
    }
  }
}

function addHydrangeaHead(B, center, normalAxis, radius = 0.74, hueMode = 'blue') {
  const fr = frame(center, normalAxis);
  const nFlorets = 32;
  const golden = 2.3999632;
  const palettes =
    hueMode === 'pink'
      ? [
          { eye: [0.86, 0.92, 0.64], base: [0.94, 0.44, 0.66], rim: [1.0, 0.82, 0.9], vein: [0.76, 0.26, 0.48] },
          { eye: [0.8, 0.88, 0.72], base: [0.82, 0.48, 0.86], rim: [0.96, 0.84, 1.0], vein: [0.62, 0.3, 0.7] },
        ]
      : [
          { eye: [0.82, 0.94, 0.72], base: [0.34, 0.64, 0.98], rim: [0.82, 0.93, 1.0], vein: [0.22, 0.46, 0.84] },
          { eye: [0.86, 0.92, 0.78], base: [0.56, 0.52, 0.96], rim: [0.9, 0.88, 1.0], vein: [0.38, 0.34, 0.82] },
          { eye: [0.84, 0.94, 0.76], base: [0.44, 0.76, 0.96], rim: [0.88, 0.96, 1.0], vein: [0.26, 0.56, 0.8] },
        ];
  for (let i = 0; i < nFlorets; i++) {
    const t = (i + 0.5) / nFlorets;
    const phi = Math.acos(1 - 0.78 * t);
    const theta = i * golden + rnd(-0.14, 0.14);
    const rShell = radius * rnd(0.92, 1.08);
    const localDir = [Math.sin(phi) * Math.cos(theta), Math.sin(phi) * Math.sin(theta), Math.cos(phi)];
    const fCenter = fr.pt([localDir[0] * rShell, localDir[1] * rShell, localDir[2] * rShell * 0.85]);
    const fAxis = fr.dir(norm([localDir[0] + rnd(-0.15, 0.15), localDir[1] + rnd(-0.15, 0.15), localDir[2] + 0.15]));
    const pal = palettes[(rand() * palettes.length) | 0];
    addHydrangeaFloret(B, fCenter, fAxis, radius * rnd(0.28, 0.34), pal);
  }
}

export function buildPointLinesHydrangeaScene() {
  seedRng(20261110);
  const B = createBuffers();
  const root = [0.02, -2.55, -0.22];
  const heads = [
    { c: [-0.18, 0.48, 0.24], a: [-0.14, 0.34, 0.93], r: 0.76, hue: 'blue' },
    { c: [0.58, 0.14, 0.18], a: [0.38, 0.24, 0.89], r: 0.68, hue: 'pink' },
    { c: [-0.46, -0.46, 0.2], a: [-0.34, 0.08, 0.94], r: 0.64, hue: 'blue' },
  ];
  for (const h of heads) {
    const ax = norm(h.a);
    const ctrl = [h.c[0] - ax[0] * 0.55, h.c[1] - ax[1] * 0.55 - 0.38, h.c[2] - ax[2] * 0.55 - 0.15];
    addStem(B, h.c, ctrl, root, 0.036, 3400, [0.14, 0.3, 0.1], [0.32, 0.54, 0.18]);
    addHydrangeaHead(B, h.c, h.a, h.r, h.hue);
  }
  addLeaf(B, [-0.14, -1.15, -0.2], [-0.56, 0.66, 0.5], 3.0, 1.05, 0.36, [0.1, 0.28, 0.08], [0.28, 0.52, 0.16], 4200);
  addLeaf(B, [0.16, -1.08, -0.18], [0.56, 0.66, 0.5], 0.1, 1.02, 0.36, [0.1, 0.28, 0.08], [0.28, 0.52, 0.16], 4200);
  addLeaf(B, [0.02, -1.62, -0.14], [0.04, 0.78, 0.62], 1.5, 0.92, 0.34, [0.1, 0.28, 0.08], [0.28, 0.52, 0.16], 3800);
  addConnections(B, 5200, [0.9, 0.95, 1.0]);
  return buildPointLinesThreeGroup(B, { scale: 0.68, yOffset: 0.22, pointSize: 2.4 });
}
