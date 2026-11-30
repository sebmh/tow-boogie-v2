// Transverse section construction (half section, starboard, keel -> deck centre).
//
//   K  keel (0, keelZ)
//   C  theoretical chine corner (chineHalf, chineZ)      -> filleted with chineR
//   flare line C -> T, tangent to the shoulder circle
//   shoulder circle: outermost point is exactly y = deckHalf (top half-width = true max width),
//                    tangent to the deck crown                -> radius edgeR (auto-limited)
//   deck crown: parabola from (deckHalf, edgeZ) to (0, deckZ)
//
// Every section uses the same point counts so sections can be lofted into a structured surface.

const DEG = Math.PI / 180;
export const COUNTS = { bottom: 20, chineArc: 6, side: 12, shoulderArc: 16, crownOuter: 8, crownInner: 14 };
export const HALF_POINTS = Object.values(COUNTS).reduce((a, b) => a + b, 0) + 1;
export const SPLIT_INDEX = HALF_POINTS - 1 - COUNTS.crownInner;
const MIN_CHINE_TURN = 4 * DEG;
const SMOOTH_K = 4;

function smoothMin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

function pushLine(out, a, b, n) {
  for (let i = 0; i < n; i++) {
    const t = i / n;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
}

function pushArc(out, c, r, a0, a1, n) {
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
}

export function buildSection(p, splitTarget = 175) {
  const Hd = Math.max(p.deckHalf, 1e-6);
  const Hc = Math.min(Math.max(p.chineHalf, 1e-6), Hd);
  const zk = p.keelZ;
  const zc = Math.max(p.chineZ, zk);
  const zd = p.deckZ;
  const ze = p.edgeZ;
  const crown = (y) => ze + (zd - ze) * (1 - (y / Hd) ** 2);
  const crownD = (y) => (-2 * (zd - ze) * y) / (Hd * Hd);
  const K = [0, zk];
  const C = [Hc, zc];
  const thetaB = Math.atan2(zc - zk, Hc);

  function shoulder(r) {
    const normalAt = (y) => {
      const zp = crownD(y);
      const s = Math.hypot(zp, 1);
      return [-zp / s, 1 / s];
    };
    if (r <= 1e-9) {
      const n = normalAt(Hd);
      return { r: 0, O: [Hd, ze], yt: Hd, aU: Math.atan2(n[1], n[0]) };
    }
    let lo = Math.max(0, Hd - 2 * r);
    let hi = Hd;
    const g = (yt) => yt - r * normalAt(yt)[0] - (Hd - r);
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2;
      if (g(mid) < 0) lo = mid;
      else hi = mid;
    }
    const yt = (lo + hi) / 2;
    const n = normalAt(yt);
    return { r, O: [yt - r * n[0], crown(yt) - r * n[1]], yt, aU: Math.atan2(n[1], n[0]) };
  }

  function evalR(r) {
    const sh = shoulder(r);
    const dy = C[0] - sh.O[0];
    const dz = C[1] - sh.O[1];
    const D = Math.hypot(dy, dz);
    if (D <= r * 1.02 + 0.05) return null;
    const aT = Math.atan2(dz, dy) + Math.acos(Math.min(1, r / D));
    return { ...sh, aT, thetaS: aT + Math.PI / 2 };
  }

  const ok = (e) => e && e.thetaS - thetaB >= MIN_CHINE_TURN && e.aT < e.aU && e.O[0] >= -1e-6;

  const rsReq = Math.max(0, p.edgeR);
  const rCap = 0.95 * Hd;
  const searchMax = (upper) => {
    if (ok(evalR(upper))) return upper;
    let lo = 0;
    let hi = upper;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (ok(evalR(mid))) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  // p.rsUse: radius pre-smoothed along the hull by createModel (already within the feasible limit).
  const use = Number.isFinite(p.rsUse) ? Math.max(0, Math.min(p.rsUse, rsReq, rCap)) : null;
  let rMax;
  let rsEff;
  if (use != null && ok(evalR(use))) {
    rMax = null;
    rsEff = use;
  } else {
    rMax = searchMax(Math.min(rCap, rsReq + SMOOTH_K));
    rsEff = Math.max(0, Math.min(use ?? rsReq, rCap, use != null ? rMax : smoothMin(rsReq, rMax, SMOOTH_K)));
  }
  const e = evalR(rsEff) || evalR(0);
  const warnings = [];
  if (!ok(evalR(0))) warnings.push('chine-not-convex');

  const half = [];
  let info;

  if (!e || Hd < 0.25) {
    // Degenerate (tip of the stem cap): sharp polyline with identical point counts.
    const E = [Hd, ze];
    const ys = Math.min(splitTarget, 0.9 * Hd);
    pushLine(half, K, C, COUNTS.bottom + COUNTS.chineArc);
    pushLine(half, C, E, COUNTS.side + COUNTS.shoulderArc);
    pushLine(half, E, [ys, crown(ys)], COUNTS.crownOuter);
    pushLine(half, [ys, crown(ys)], [0, zd], COUNTS.crownInner);
    half.push([0, zd]);
    info = { rsEff: 0, rcEff: 0, maxHalf: Hd, zAtMax: ze, ys, yt: Hd, flareDeg: 0, chineTurnDeg: 0 };
  } else {
    const r = e.r;
    const T = [e.O[0] + r * Math.cos(e.aT), e.O[1] + r * Math.sin(e.aT)];
    const Lb = Math.hypot(C[0] - K[0], C[1] - K[1]);
    const ub = [(C[0] - K[0]) / Lb, (C[1] - K[1]) / Lb];
    const Ls = Math.hypot(T[0] - C[0], T[1] - C[1]) || 1e-9;
    const us = [(T[0] - C[0]) / Ls, (T[1] - C[1]) / Ls];
    const turn = Math.atan2(ub[0] * us[1] - ub[1] * us[0], ub[0] * us[0] + ub[1] * us[1]);
    let d = 0;
    let rc = 0;
    if (turn > 1e-4 && p.chineR > 0) {
      d = Math.min(p.chineR * Math.tan(turn / 2), 0.4 * Lb, 0.4 * Ls);
      rc = d / Math.tan(turn / 2);
    }
    const T1 = [C[0] - d * ub[0], C[1] - d * ub[1]];
    const T2 = [C[0] + d * us[0], C[1] + d * us[1]];
    const cc = [T1[0] - rc * ub[1], T1[1] + rc * ub[0]];
    const a1 = Math.atan2(T1[1] - cc[1], T1[0] - cc[0]);
    const ys = Math.min(splitTarget, 0.9 * e.yt);

    pushLine(half, K, T1, COUNTS.bottom);
    if (rc > 0) pushArc(half, cc, rc, a1, a1 + turn, COUNTS.chineArc);
    else pushLine(half, T1, T2, COUNTS.chineArc);
    pushLine(half, T2, T, COUNTS.side);
    pushArc(half, e.O, r, e.aT, e.aU, COUNTS.shoulderArc);
    for (let i = 0; i < COUNTS.crownOuter; i++) {
      const y = e.yt + ((ys - e.yt) * i) / COUNTS.crownOuter;
      half.push([y, crown(y)]);
    }
    for (let i = 0; i <= COUNTS.crownInner; i++) {
      const y = ys * (1 - i / COUNTS.crownInner);
      half.push([y, crown(y)]);
    }
    // Vertical side (bottom = top width): aT is 0 up to rounding; report the top of the vertical span.
    const spansMax = e.aT <= 1e-6 && e.aU >= 0;
    let maxHalf = spansMax ? e.O[0] + r : 0;
    let zAtMax = e.O[1];
    if (!spansMax) {
      for (const q of half) if (q[0] > maxHalf) { maxHalf = q[0]; zAtMax = q[1]; }
    }
    info = {
      rsEff: r, rcEff: rc, maxHalf, zAtMax, ys, yt: e.yt,
      flareDeg: Math.abs(90 - e.thetaS / DEG) < 1e-6 ? 0 : 90 - e.thetaS / DEG, chineTurnDeg: turn / DEG,
      shoulderCentre: e.O, tangentT: T,
    };
  }

  return {
    half,
    info: {
      ...info,
      x: p.x, deckHalf: Hd, chineHalf: Hc, keelZ: zk, chineZ: zc, deckZ: zd, edgeZ: ze,
      rsReq, rcReq: p.chineR, rMax,
      deadriseDeg: thetaB / DEG,
      shoulderLimited: rsEff < rsReq - 0.5,
      strip: p.strip || null,
      rockerZ: p.rockerZ ?? zk,
      warnings,
    },
  };
}
