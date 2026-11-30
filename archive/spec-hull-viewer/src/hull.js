import { pchip, convexSpline, bezier } from './interp.js';
import { buildSection, COUNTS, HALF_POINTS, SPLIT_INDEX } from './section.js';

const KEYS = ['deckHalf', 'chineHalf', 'chineZ', 'deckZ', 'edgeZ', 'chineR', 'edgeR'];
const STEP = 5;
const CAP_RINGS = 24;
const CHINE_J = COUNTS.bottom + COUNTS.chineArc / 2;
const EDGE_J = COUNTS.bottom + COUNTS.chineArc + COUNTS.side + COUNTS.shoulderArc;

export function createModel(spec, opts = {}) {
  const useRecess = opts.recess !== false;
  const warnings = [];
  const st = spec.stations.slice().sort((a, b) => a.x - b.x);
  const sx = st.map((s) => +s.x);
  for (let i = 1; i < sx.length; i++) if (sx[i] <= sx[i - 1]) warnings.push(`Station X values must increase (${st[i].id}).`);
  for (const s of st) {
    if (s.chineHalf > s.deckHalf) warnings.push(`Station ${s.id}: bottom width exceeds top width.`);
    if (s.edgeZ > s.deckZ + 0.01) warnings.push(`Station ${s.id}: deck edge above deck centre (dished deck).`);
  }
  const ip = {};
  for (const k of KEYS) ip[k] = pchip(sx, st.map((s) => +s[k]));
  const rk = spec.rocker.slice().sort((a, b) => a[0] - b[0]);
  ip.keelZ = convexSpline(rk.map((q) => +q[0]), rk.map((q) => +q[1]));
  // Flat foam + V-strip: the foam bottom is flat across at the foam rocker (rocker[i][2]); a bolt-on
  // TPU strip fills down to the keel rocker, so the strip apex is the water-contact keel.
  const stripSpec = spec.strip || {};
  const stripOn = !!stripSpec.on;
  ip.foamZ = stripOn ? convexSpline(rk.map((q) => +q[0]), rk.map((q) => +(q[2] ?? q[1]))) : null;
  const stripHalf = Math.max(0, +stripSpec.halfWidth || 0);
  const STRIP_FILL = 0.85; // strip base never wider than this fraction of the flat foam bottom
  if (stripOn) {
    const bad = rk.filter((q) => q[2] != null && +q[2] < +q[1] - 1e-9).map((q) => q[0]);
    if (bad.length) warnings.push(`Foam Z is below the keel Z at X ${bad.join(', ')} – the strip needs foam ≥ keel.`);
  }
  const xStart = sx[0];
  const xEnd = sx[sx.length - 1];
  const recess = spec.recess;
  const split = recess.halfWidth;
  const channel = !!recess.channel;
  // effective recess span: a channel runs aft through the transom
  const rx0 = channel ? xStart : recess.x0;
  const rx1 = recess.x1;

  const rawParams = (x) => {
    const p = { x };
    for (const k of [...KEYS, 'keelZ']) p[k] = ip[k].f(x);
    p.rockerZ = p.keelZ;
    p.strip = null;
    if (stripOn) {
      const zf = Math.max(p.keelZ, ip.foamZ.f(x));
      const d = zf - p.keelZ;
      const w = Math.min(stripHalf, STRIP_FILL * Math.min(p.chineHalf, p.deckHalf));
      if (d > 1e-6 && w > 1e-6) p.strip = { d, w, keelZ: p.keelZ, deadriseDeg: (Math.atan2(d, w) * 180) / Math.PI };
      p.keelZ = zf;
      p.chineZ = zf;
    }
    return p;
  };
  const keelSlope = (x) => (stripOn ? (rawParams(x).keelZ - rawParams(x - 0.5).keelZ) / 0.5 : ip.keelZ.d(x));

  // ---- Shoulder radius: requested radius minus a smooth envelope of the infeasible excess ----
  // Where a section is too small for the requested radius, the reduction is dilated and box-filtered
  // along X so the shoulder never changes abruptly; elsewhere the requested (station) radius is exact.
  const G = 5;
  const gx = [];
  for (let x = xStart; x < xEnd - 1e-6; x += G) gx.push(x);
  gx.push(xEnd);
  const excess = gx.map((x) => {
    const p = rawParams(x);
    const info = buildSection(p, split).info;
    return Math.max(0, Math.max(0, p.edgeR) - info.rMax);
  });
  const Wn = Math.max(1, Math.round(35 / G));
  const win = (arr, w, op) => arr.map((_, i) => {
    let acc = 0;
    let n = 0;
    for (let k = Math.max(0, i - w); k <= Math.min(arr.length - 1, i + w); k++) {
      acc = op === 'max' ? Math.max(acc, arr[k]) : acc + arr[k];
      n++;
    }
    return op === 'max' ? acc : acc / n;
  });
  const reduce = win(win(win(excess, 2 * Wn, 'max'), Wn, 'avg'), Wn, 'avg');
  const reduceAt = (x) => {
    const u = Math.min(Math.max((x - xStart) / G, 0), gx.length - 1);
    const i = Math.min(Math.floor(u), gx.length - 2);
    if (i < 0) return reduce[0];
    const t = (x - gx[i]) / (gx[i + 1] - gx[i]);
    return reduce[i] + (reduce[i + 1] - reduce[i]) * Math.min(Math.max(t, 0), 1);
  };

  const paramsAt = (x) => {
    const p = rawParams(x);
    p.rsUse = Math.max(0, p.edgeR) - reduceAt(x);
    return p;
  };

  // ---- Rounded stem cap ahead of the last station ----
  // Every point of the X = xEnd section is carried forward along its own (near-horizontal) waterline,
  // tangent to the body, and closed onto the centreplane perpendicular to it (rounded in plan, radius
  // up to stem.planRadius). The waterline tips trace the stem profile: the keel curves up through the
  // forefoot radius to the most-forward point at rail height, then back over the top radius to the deck.
  const L = Math.max(0, +spec.stem.capLength || 0);
  const cap = L >= 1 ? buildCap() : null;

  function buildCap() {
    const dl = 1;
    const sE = buildSection(paramsAt(xEnd), split);
    const sB = buildSection(paramsAt(xEnd - dl), split);
    const hE = sE.half;
    const n = hE.length;
    const iE = sE.info;
    const iB = sB.info;
    const zk0 = hE[0][1];
    const zd0 = hE[n - 1][1];
    const h0 = Math.max(1, zd0 - zk0);
    const zStar = Math.min(Math.max(iE.zAtMax, zk0 + 0.3 * h0), zd0 - 0.12 * h0);
    const unit = (v) => { const m = Math.hypot(v[0], v[1]); return [v[0] / m, v[1] / m]; };
    const cross = (a, b) => Math.abs(a[0] * b[1] - a[1] * b[0]);
    const dirK = unit([1, Math.max(0, keelSlope(xEnd))]);
    const dirD = unit([1, ip.deckZ.d(xEnd)]);
    const K = [xEnd, zk0];
    const F = [xEnd + L, zStar];
    const D = [xEnd, zd0];
    // lower profile K -> F (vertical tangent at F); forefoot radius sets the K handle
    const h2 = 0.35 * (zStar - zk0);
    const P2l = [F[0], F[1] - h2];
    let h1 = Math.sqrt((Math.max(0, +spec.stem.forefootRadius || 0) * cross(dirK, [P2l[0] - K[0], P2l[1] - K[1]])) / 1.5);
    h1 = Math.min(h1, (0.95 * L) / dirK[0], dirK[1] > 1e-9 ? (0.95 * (P2l[1] - K[1])) / dirK[1] : Infinity);
    const lower = [K, [K[0] + h1 * dirK[0], K[1] + h1 * dirK[1]], P2l, F];
    // upper profile F -> D (arrives travelling aft along the deck); top radius sets the D handle
    const h3 = 0.35 * (zd0 - zStar);
    const P1u = [F[0], F[1] + h3];
    let h4 = Math.sqrt((Math.max(0, +spec.stem.topRadius || 0) * cross(dirD, [P1u[0] - D[0], P1u[1] - D[1]])) / 1.5);
    h4 = Math.min(h4, (0.95 * L) / dirD[0]);
    if (dirD[1] < 0) h4 = Math.min(h4, (zd0 - P1u[1]) / -dirD[1]);
    const upper = [F, P1u, [D[0] + h4 * dirD[0], D[1] + h4 * dirD[1]], D];
    const bz = (c, k, t) => bezier(c[0][k], c[1][k], c[2][k], c[3][k], t);
    const solve = (f, target, inc) => {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if ((f(mid) < target) === inc) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const tipX = (z) => (z <= zStar
      ? bz(lower, 0, solve((t) => bz(lower, 1, t), z, true))
      : bz(upper, 0, solve((t) => bz(upper, 1, t), z, true)));
    const lowZ = (u) => bz(lower, 1, solve((t) => bz(lower, 0, t), xEnd + u, true));
    const highZ = (u) => bz(upper, 1, solve((t) => bz(upper, 0, t), xEnd + u, false));

    const R = Math.max(0, +spec.stem.planRadius || 0);
    const waterline = ([y0, z0], [dy, dz]) => {
      const e = Math.max(0, tipX(z0) - xEnd);
      let a = 0.45 * e;
      if (dy < 0) a = Math.min(a, (0.75 * y0) / -dy);
      const y1 = y0 + a * dy;
      const b = Math.max(0, Math.min(Math.sqrt((R * Math.max(0, e - a)) / 1.5), 0.92 * y1));
      const cx = [xEnd, xEnd + a, xEnd + e, xEnd + e];
      const cy = [y0, y1, b, 0];
      const cz = [z0, z0 + a * dz, z0, z0];
      const pt = (t) => [bezier(...cx, t), bezier(...cy, t), bezier(...cz, t)];
      const at = (u) => {
        if (u > e) return null;
        const t = solve((tt) => bezier(...cx, tt), xEnd + u, true);
        return [bezier(...cy, t), bezier(...cz, t)];
      };
      return { e, pt, at };
    };
    const lines = hE.map((q, j) => waterline(q, [(q[0] - sB.half[j][0]) / dl, (q[1] - sB.half[j][1]) / dl]));
    const rail = waterline([iE.maxHalf, iE.zAtMax], [(iE.maxHalf - iB.maxHalf) / dl, (iE.zAtMax - iB.zAtMax) / dl]);
    const chineLine = lines[CHINE_J];
    const edgeLine = lines[EDGE_J];

    const section = (u) => {
      const x = xEnd + u;
      if (u >= L - 1e-9) {
        const half = hE.map(() => [0, zStar]);
        return { x, lo: n - 1, hi: 0, sec: { half, info: capInfo(x, half, [0, zStar], null, zStar, zStar, zStar) } };
      }
      const zl = lowZ(u);
      const zh = highZ(u);
      let lo = -1;
      let hi = n;
      const half = hE.map((q, j) => {
        const p = lines[j].at(u);
        if (p) return [Math.max(0, p[0]), p[1]];
        if (q[1] <= zStar) { lo = Math.max(lo, j); return [0, zl]; }
        hi = Math.min(hi, j);
        return [0, zh];
      });
      const r = rail.at(u) || [0, zStar];
      const ch = chineLine.at(u);
      const ed = edgeLine.at(u);
      return { x, lo, hi, sec: { half, info: capInfo(x, half, r, ch, zl, zh, ed ? ed[1] : zh) } };
    };
    const capInfo = (x, half, r, ch, zl, zh, edgeZ) => {
      const sc = iE.maxHalf > 1e-9 ? r[0] / iE.maxHalf : 0;
      return {
        ...iE,
        x, maxHalf: r[0], zAtMax: r[1], deckHalf: r[0],
        chineHalf: ch ? ch[0] : 0, chineZ: ch ? ch[1] : zl,
        keelZ: zl, deckZ: zh, edgeZ,
        rsEff: iE.rsEff * sc, rcEff: iE.rcEff * sc, ys: 0, yt: iE.yt * sc,
        deadriseDeg: ch ? (Math.atan2(ch[1] - zl, Math.max(ch[0], 1e-6)) * 180) / Math.PI : 90,
        shoulderLimited: false, warnings: [], rMax: null, strip: null, rockerZ: zl,
      };
    };
    const sample = (wl, k) => Array.from({ length: k }, (_, i) => wl.pt((i + 1) / k));
    return { section, chineTail: sample(chineLine, 12), railTail: sample(rail, 16), profile: { lower, upper, zStar } };
  }

  // ---- Ring sampling ----
  const xset = new Set();
  for (let x = xStart; x < xEnd; x += STEP) xset.add(+x.toFixed(3));
  [...sx, ...rk.map((q) => q[0]), rx0, rx1, spec.motors.x0, spec.motors.x1].forEach((x) => {
    if (x >= xStart && x <= xEnd) xset.add(+(+x).toFixed(3));
  });
  const xsList = [...xset].sort((a, b) => a - b);
  const rings = xsList.map((x) => {
    const p = paramsAt(x);
    return { x, p, sec: buildSection(p, split), cap: false };
  });
  if (cap) {
    // spacing tightens towards the tip, where the stem profile turns fastest
    for (let k = 1; k <= CAP_RINGS; k++) {
      const c = cap.section(L * (1 - (1 - k / CAP_RINGS) ** 2));
      rings.push({ x: c.x, p: null, sec: c.sec, cap: true, lo: c.lo, hi: c.hi });
    }
  }

  const sectionAt = (x) => {
    if (x <= xEnd || !cap) return buildSection(paramsAt(Math.min(x, xEnd)), split);
    return cap.section(Math.min(x - xEnd, L)).sec;
  };

  const N = HALF_POINTS;
  const M = 2 * N - 1;
  const S = SPLIT_INDEX;
  const ringPoint = (ring, j) => {
    const h = j < N ? ring.sec.half[j] : ring.sec.half[2 * N - 2 - j];
    return [ring.x, j < N ? h[0] : -h[0], h[1]];
  };

  // ---- Recess placement ----
  const i0 = rings.findIndex((r) => !r.cap && Math.abs(r.x - rx0) < 1e-6);
  const i1 = rings.findIndex((r) => !r.cap && Math.abs(r.x - rx1) < 1e-6);
  const recessValid = i0 >= 0 && i1 > i0;
  if (!recessValid) warnings.push('Battery recess must lie between the first and last station with X0 < X1.');
  let recessFits = recessValid;
  let clearance = Infinity;
  let keelClearance = Infinity;
  let sideWall = Infinity;
  if (recessValid) {
    for (let i = i0; i <= i1; i++) {
      const { info } = rings[i].sec;
      if (Math.abs(info.ys - recess.halfWidth) > 1e-6) recessFits = false;
      const zb = info.keelZ + ((info.chineZ - info.keelZ) * Math.min(recess.halfWidth, info.chineHalf)) / info.chineHalf;
      clearance = Math.min(clearance, recess.floorZ - zb);
      keelClearance = Math.min(keelClearance, recess.floorZ - info.keelZ);
      sideWall = Math.min(sideWall, info.maxHalf - recess.halfWidth);
      const ringTop = rings[i].sec.half[S][1];
      if (recess.floorZ >= ringTop) recessFits = false;
    }
    // the notched transom is split at the first bottom point outboard of the channel wall
    if (channel && recessFits) {
      const h = rings[0].sec.half;
      const jb = h.findIndex((q) => q[0] >= recess.halfWidth - 1e-9);
      if (jb < 1 || jb >= S || h[jb][1] >= recess.floorZ - 1) {
        recessFits = false;
        warnings.push('Channel floor is below the transom bottom outboard of the channel – channel not cut.');
      }
    }
    if (!recessFits && !warnings.some((w) => w.startsWith('Channel'))) warnings.push('Battery recess is wider than the flat deck or its floor is above the deck – recess not cut.');
    if (clearance <= 0) warnings.push('Battery recess floor penetrates the hull bottom!');
    else if (clearance < 30) warnings.push(`Only ${clearance.toFixed(0)} mm of foam under the battery recess.`);
  }
  const cutRecess = useRecess && recessFits && clearance > 0;

  // ---- Hull surface (outward winding: (b-a)x(c-a) points out of the solid) ----
  const pos = [];
  const idx = [];
  for (const ring of rings) for (let j = 0; j < M; j++) pos.push(...ringPoint(ring, j));
  // In the cap, points already closed onto the stem profile share one vertex (and the two keel
  // copies are merged) so the rounded stem shades smoothly instead of showing a keel crease.
  const vid = (i, j) => {
    const r = rings[i];
    if (r.cap) {
      const jj = j < N ? j : 2 * N - 2 - j;
      if (jj <= r.lo) return i * M;
      if (jj >= r.hi) return i * M + N - 1;
    }
    return i * M + j;
  };
  const tri = (a, b, c) => { if (a !== b && b !== c && a !== c) idx.push(a, b, c); };
  for (let i = 0; i < rings.length - 1; i++) {
    const inRecess = cutRecess && i >= i0 && i + 1 <= i1;
    for (let j = 0; j < M - 1; j++) {
      if (inRecess && j >= S && j + 1 <= 2 * N - 2 - S) continue;
      const a = vid(i, j);
      const b = vid(i, j + 1);
      const c = vid(i + 1, j + 1);
      const d = vid(i + 1, j);
      tri(a, b, c);
      tri(a, c, d);
    }
  }
  // convex polygon in a transverse plane (CCW in y-z), fanned from its centroid
  const addPoly = (pts, facingAft) => {
    const c = pts.reduce((acc, q) => [acc[0] + q[0], acc[1] + q[1], acc[2] + q[2]], [0, 0, 0]).map((v) => v / pts.length);
    const base = pos.length / 3;
    pos.push(...c);
    pts.forEach((q) => pos.push(...q));
    for (let j = 0; j < pts.length; j++) {
      const p1 = base + 1 + j;
      const p2 = base + 1 + ((j + 1) % pts.length);
      if (facingAft) idx.push(base, p2, p1);
      else idx.push(base, p1, p2);
    }
  };
  const ringPts = (ring, from, to) => {
    const out = [];
    for (let j = from; j <= to; j++) out.push(ringPoint(ring, j % (M - 1)));
    return out;
  };
  const channelCut = cutRecess && channel && i0 === 0;
  if (channelCut) {
    // transom with the channel notch = 3 convex pieces: outboard stbd, centre (under the floor), outboard port
    const r0 = rings[0];
    const jb = r0.sec.half.findIndex((q) => q[0] >= recess.halfWidth - 1e-9);
    const fl = (j) => { const q = ringPoint(r0, j); return [q[0], q[1], recess.floorZ]; };
    const floor = [];
    for (let j = S; j <= 2 * N - 2 - S; j++) floor.push(fl(j));
    addPoly([...ringPts(r0, jb, S), fl(S)], true);
    addPoly([...ringPts(r0, 2 * N - 2 - jb, 2 * N - 2 + jb), ...floor], true);
    addPoly([fl(2 * N - 2 - S), ...ringPts(r0, 2 * N - 2 - S, 2 * N - 2 - jb)], true);
  } else {
    addPoly(ringPts(rings[0], 0, M - 2), true);
  }
  if (!cap) addPoly(ringPts(rings[rings.length - 1], 0, M - 2), false);

  // ---- Recess walls and floor ----
  let recessMesh = null;
  if (cutRecess) {
    const rp = [];
    const ri = [];
    const J = [];
    for (let j = S; j <= 2 * N - 2 - S; j++) J.push(j);
    const vid = new Map();
    const v = (key, p) => {
      if (!vid.has(key)) { vid.set(key, rp.length / 3); rp.push(...p); }
      return vid.get(key);
    };
    const top = (i, j) => v(`t${i},${j}`, ringPoint(rings[i], j));
    const flo = (i, j) => { const q = ringPoint(rings[i], j); return v(`f${i},${j}`, [q[0], q[1], recess.floorZ]); };
    for (let k = 0; k < J.length - 1; k++) {
      const j = J[k];
      const jn = J[k + 1];
      if (!channelCut) ri.push(top(i0, j), top(i0, jn), flo(i0, jn), top(i0, j), flo(i0, jn), flo(i0, j));
      ri.push(top(i1, j), flo(i1, jn), top(i1, jn), top(i1, j), flo(i1, j), flo(i1, jn));
    }
    const js = J[0];
    const jp = J[J.length - 1];
    for (let i = i0; i < i1; i++) {
      ri.push(top(i, js), flo(i + 1, js), top(i + 1, js), top(i, js), flo(i, js), flo(i + 1, js));
      ri.push(top(i, jp), top(i + 1, jp), flo(i + 1, jp), top(i, jp), flo(i + 1, jp), flo(i, jp));
      for (let k = 0; k < J.length - 1; k++) {
        const j = J[k];
        const jn = J[k + 1];
        ri.push(flo(i, j), flo(i, jn), flo(i + 1, jn), flo(i, j), flo(i + 1, jn), flo(i + 1, j));
      }
    }
    recessMesh = { positions: new Float32Array(rp), indices: new Uint32Array(ri) };
  }

  // ---- Volumes (section areas integrated along X) ----
  const areas = rings.map((ring) => {
    const h = ring.sec.half;
    let a = 0;
    for (let k = 0; k < h.length - 1; k++) a += h[k][0] * h[k + 1][1] - h[k + 1][0] * h[k][1];
    return Math.abs(a);
  });
  const integrate = (vals, from = 0, to = rings.length - 1, pred = () => true) => {
    let v = 0;
    for (let i = from; i < to; i++) if (pred(rings[i], rings[i + 1])) v += 0.5 * (vals[i] + vals[i + 1]) * (rings[i + 1].x - rings[i].x);
    return v;
  };
  const gross = integrate(areas);
  let recessVol = 0;
  if (recessValid && recessFits) {
    const ra = rings.map((ring) => {
      const h = ring.sec.half;
      let a = 0;
      for (let j = S; j < N - 1; j++) a += 0.5 * (h[j][1] + h[j + 1][1] - 2 * recess.floorZ) * (h[j][0] - h[j + 1][0]);
      return 2 * a;
    });
    recessVol = integrate(ra, i0, i1);
  }
  const fwdOf = (x0) => integrate(areas, 0, rings.length - 1, (r) => r.x >= x0 - 1e-6);

  // ---- Curves ----
  const body = rings.filter((r) => !r.cap);
  const curves = {
    // the water-contact keel: the V-strip apex where a strip is fitted, otherwise the hull centreline
    keel: rings.map((r) => [r.x, 0, r.sec.info.strip ? r.sec.info.strip.keelZ : r.sec.half[0][1]]),
    foam: stripOn ? rings.map((r) => [r.x, 0, r.sec.half[0][1]]) : null,
    // on-surface chine (middle of the chine fillet); in the cap it follows its own waterline into the stem
    chine: [...body.map((r) => [r.x, r.sec.half[CHINE_J][0], r.sec.half[CHINE_J][1]]), ...(cap ? cap.chineTail : [])],
    rail: [...body.map((r) => [r.x, r.sec.info.maxHalf, r.sec.info.zAtMax]), ...(cap ? cap.railTail : [])],
    deck: rings.map((r) => [r.x, 0, r.sec.half[N - 1][1]]),
  };

  const stations = st.map((s) => {
    const ri = rings.findIndex((r) => !r.cap && Math.abs(r.x - s.x) < 1e-6);
    return { id: s.id, x: s.x, ringIndex: ri, sec: rings[ri].sec };
  });
  for (const s of stations) {
    if (s.sec.info.warnings.includes('chine-not-convex')) warnings.push(`Station ${s.id}: chine would be concave with these widths/heights.`);
  }

  // ---- Bolt-on V-strip (separate part): triangular section, flat top glued to the flat foam bottom ----
  let strip = null;
  if (stripOn) {
    const sr = body.map((r) => {
      const s = r.sec.info.strip;
      return { x: r.x, zf: r.sec.half[0][1], d: s ? s.d : 0, w: s ? s.w : 0 };
    });
    let a = sr.findIndex((q) => q.d > 1e-6);
    let b = sr.length - 1 - [...sr].reverse().findIndex((q) => q.d > 1e-6);
    if (a >= 0) {
      a = Math.max(0, a - 1);
      b = Math.min(sr.length - 1, b + 1);
      const seg = sr.slice(a, b + 1).map((q, k, arr) => {
        // the end rings have d = 0: keep the width of their neighbour so the part tapers to a knife edge
        const w = q.w > 1e-6 ? q.w : (k === 0 ? arr[1] : arr[arr.length - 2])?.w || 0;
        return { ...q, w };
      });
      const sp = [];
      const si = [];
      seg.forEach((q) => sp.push(q.x, -q.w, q.zf, q.x, 0, q.zf - q.d, q.x, q.w, q.zf));
      for (let i = 0; i < seg.length - 1; i++) {
        for (let k = 0; k < 3; k++) {
          const p0 = 3 * i + k;
          const p1 = 3 * i + ((k + 1) % 3);
          const q0 = p0 + 3;
          const q1 = p1 + 3;
          si.push(p0, p1, q1, p0, q1, q0);
        }
      }
      const e = 3 * (seg.length - 1);
      // end faces (zero area where the strip has faded to 0 depth) keep the part watertight
      si.push(0, 2, 1, e, e + 1, e + 2);
      let volume = 0;
      for (let i = 0; i < seg.length - 1; i++) volume += 0.5 * (seg[i].w * seg[i].d + seg[i + 1].w * seg[i + 1].d) * (seg[i + 1].x - seg[i].x);
      const top = seg.reduce((m, q) => (q.d > m.d ? q : m), seg[0]);
      const maxDeadrise = Math.max(...seg.filter((q) => q.d > 0.5).map((q) => (Math.atan2(q.d, q.w) * 180) / Math.PI), 0);
      strip = {
        x0: seg[0].x, x1: seg[seg.length - 1].x, dMax: top.d, xAtMax: top.x, wAtMax: top.w,
        deadriseAtMax: (Math.atan2(top.d, top.w) * 180) / Math.PI, maxDeadrise, halfWidth: stripHalf,
        volume, mass: (volume / 1000) * 1.21, rings: seg,
        mesh: { positions: new Float32Array(sp), indices: new Uint32Array(si) },
      };
      const dEnd = seg[seg.length - 1].d;
      if (dEnd > 1) warnings.push(`V-strip is still ${dEnd.toFixed(0)} mm deep at the stem (X ${xEnd}) – set Foam Z = Keel Z there to fade it out.`);
    }
  }

  // ---- Enclosure box (sits on the recess floor, centred on Y = 0) ----
  let box = null;
  const bs = spec.box;
  if (bs && bs.length > 0 && bs.width > 0 && bs.height > 0) {
    const x0 = bs.x0;
    const x1 = bs.x0 + bs.length;
    const lid = Math.max(0, bs.lid || 0);
    const r = Math.max(0, Math.min(bs.radius || 0, bs.width / 2, bs.length / 2));
    const z0 = recess.floorZ;
    const seamZ = z0 + bs.height;
    // deck height at the recess edge alongside the box (or the plain deck there if it is not cut)
    const deckAt = (x) => sectionAt(Math.min(Math.max(x, xStart), xEnd)).half[S][1];
    let deckMin = Infinity;
    let deckMax = -Infinity;
    for (const x of [x0, x1, ...rings.filter((q) => !q.cap && q.x > x0 && q.x < x1).map((q) => q.x)]) {
      const z = deckAt(x);
      deckMin = Math.min(deckMin, z);
      deckMax = Math.max(deckMax, z);
    }
    const gaps = { aft: x0 - rx0, fwd: rx1 - x1, side: recess.halfWidth - bs.width / 2 };
    const fits = Math.min(gaps.aft, gaps.fwd, gaps.side) >= -1e-6;
    const area = bs.length * bs.width - (4 - Math.PI) * r * r;
    box = {
      x0, x1, length: bs.length, width: bs.width, height: bs.height, lid, r, z0, seamZ, lidTop: seamZ + lid,
      deckMin, deckMax, seamGap: seamZ - deckMin, gaps, fits,
      volume: area * (bs.height + lid), bodyVolume: area * bs.height,
    };
    if (!fits) {
      const bad = Object.entries(gaps).filter(([, g]) => g < -1e-6).map(([k, g]) => `${k} ${(-g).toFixed(0)} mm`).join(', ');
      warnings.push(`Enclosure box does not fit in the ${channel ? 'channel' : 'recess'} (too big by ${bad}).`);
    }
  }

  const loa = rings[rings.length - 1].x - xStart;
  return {
    spec, rings, N, M, S, stations, paramsAt, sectionAt, ringPoint,
    positions: new Float32Array(pos), indices: new Uint32Array(idx), recessMesh, cutRecess,
    curves, areas, xStart, xEnd, loa, capLength: cap ? L : 0, stemProfile: cap ? cap.profile : null,
    maxBeam: Math.max(...rings.map((r) => 2 * r.sec.info.maxHalf)),
    volume: { gross, recess: recessVol, net: gross - (cutRecess ? recessVol : 0), fwd950: fwdOf(950), fwd1100: fwdOf(1100) },
    recessInfo: { valid: recessValid, fits: recessFits, cut: cutRecess, clearance, keelClearance, sideWall, channel: channelCut },
    recessSpan: { x0: rx0, x1: rx1 }, box, strip, stripOn,
    warnings,
  };
}

export function meshSignedVolume(positions, indices) {
  let v = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3;
    const b = indices[t + 1] * 3;
    const c = indices[t + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return v / 6;
}

// Closed transverse outline [y, z] (starboard keel -> deck centre -> port -> keel),
// with the battery-recess notch where the recess is cut.
export function sectionOutline(model, sec, x) {
  const { N, M, S } = model;
  const { recess } = model.spec;
  const notch = model.cutRecess && x >= model.recessSpan.x0 - 1e-6 && x <= model.recessSpan.x1 + 1e-6;
  const pt = (j) => (j < N ? sec.half[j] : [-sec.half[2 * N - 2 - j][0], sec.half[2 * N - 2 - j][1]]);
  const out = [];
  for (let j = 0; j < M; j++) {
    if (notch && j > S && j < 2 * N - 2 - S) continue;
    out.push(pt(j));
    if (notch && j === S) out.push([pt(j)[0], recess.floorZ], [-pt(j)[0], recess.floorZ]);
  }
  return out;
}

// Hull bottom height at transverse position y (on the bottom/chine part of a section).
export function bottomZAt(sec, y) {
  const h = sec.half;
  const end = COUNTS.bottom + COUNTS.chineArc;
  const ay = Math.abs(y);
  for (let j = 0; j < end; j++) {
    const a = h[j];
    const b = h[j + 1];
    if (ay >= a[0] && ay <= b[0]) return a[1] + ((b[1] - a[1]) * (ay - a[0])) / (b[0] - a[0] || 1);
  }
  return h[end][1];
}

export function motorLayout(model) {
  const { x0, x1, y, diameter, gap } = model.spec.motors;
  const r = diameter / 2;
  const xm = (x0 + x1) / 2;
  const sec = model.sectionAt(xm);
  const zb = bottomZAt(sec, Math.min(Math.abs(y), sec.info.chineHalf));
  return { x0, x1, xm, y: Math.abs(y), r, len: Math.max(10, x1 - x0), zb, zc: zb - gap - r };
}
