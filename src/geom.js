// Tow Boogie V2 hull concept – geometry, volumes and static float.
// Hull coordinates (mm): X 0 = transom → X = L at the bow tip, Y = starboard, Z 0 = flat aft bottom, up.
import { wakeField, sampleField } from './wake.js';
import { servoBoxSpan } from './servobox.js';

export const DEFAULTS = {
  // Plan outline (deck edge)
  L: 1300, widest: 580, widestFromBow: 300, sternWidth: 500, noseShape: 2.0, aftShape: 2.0,
  // Bottom outline + rocker
  bottomMergeX: 650, bottomFull: 2.0, rockerFromBow: 300, rockerH: 150, rockerShape: 2.0,
  // Thickness (deck line is straight: thickest at the bow, lower at the stern)
  thickness: 200, deckDrop: 25,
  // Channel for the battery box, open to the transom
  channelLen: 1000, channelW: 386, floor: 50,
  // Removable battery module: NANUK 925 exterior incl. latches (see CASES), rounded shell
  boxL: 475, boxW: 376, boxH: 178, boxBase: 118, boxFront: 990, bracket: 5, boxR: 30, boxEdgeR: 12,
  // Sealed aluminium VESC box (75200 Pro V2 + receiver + BEC) on the channel floor beside the servo box,
  // far enough aft that the case keeps its slide room behind it (DC plugs need plugClear).
  // Centre X / Y; plugClear = room behind the battery case for the DC plugs and cable bend.
  vescX: 240, vescY: 125, vescL: 180, vescW: 115, vescH: 75, plugClear: 90,
  // Bottom reinforcement plate, flush in the bottom from the transom forward
  plateW: 300, plateLen: 700, plateT: 10, plateDensity: 680,
  // T-tracks in the channel floor
  trackSpacing: 200, trackLen: 600, trackFront: 995,
  // Motor pod (Flipsky 65161) and prop
  propX: 350, propD: 150, shaftDepth: 180, podLen: 230, podD: 74, thrustDeg: 2,
  // Motor mast: aluminium extrusion (profile code 3030 / 3060 / 4040, long side fore-aft) in a printed NACA fairing.
  // Top end slides into a printed cassette in the mast well and bolts down through the cassette top.
  mastProfile: 3060, mastOnPod: 60, fairingTC: 22, fairingWall: 2, fairingGap: 0.5, cableD: 16, podAdapterT: 10,
  topPlateW: 160, topPlateL: 220, topPlateT: 12, socketWall: 3, mastDesignKgf: 40,
  // Mast well: rectangular pocket through both plies, lined with 3 mm of thickened epoxy. A printed cassette fills it,
  // its flange flush in a rebate in the top ply, so the mast mount can be swapped: straight (rudder build), angled
  // test cassettes (pinned-pod test) or a Ø30 tube in bushings (capstan pod). insertDeg = the cassette shown.
  wellL: 100, wellW: 85, wellFlange: 12, wellFlangeT: 5, insertDeg: 0,
  // Prop jet modelled as a cone from the prop disk (half-angle of the wash edge)
  jetSpread: 5,
  // Rudder
  rudderX: 150, rudderDepth: 120, rudderChord: 110, rudderBalance: 20, stockD: 15,
  // Flush transom eyelet with inboard backing on the bottom plate. Positive lengths retain the old bar.
  towBar: 0, towMount: 110, towW: 40, towT: 8,
  // Carry handles: bow handle across the deck, mid handle along X on the channel floor
  bowHandleX: 1180, midHandleX: 330, handleGrip: 120, handleClear: 45,
  // Masses (kg) for the static float check
  mBattery: 12.5, mPod: 2.5, mVesc: 1.8, mRudder: 1.0, mTow: 0.5, mHandle: 0.15,
  foamDensity: 33, skin: 0.8, water: 1000,
  // Tow rope + rider (towing simulation, calm water)
  ropeLen: 6000, riderMass: 70, gearMass: 8, riderH: 1800, handFrac: 0.5, boardT: 70, mastLen: 800, foilDepth: 200,
  handTake: 100, vTake: 12, dragTake: 35, vFoil: 18, foilLD: 10,
};

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Battery case presets: exterior incl. latches + depth of the base to the lid seam (mm).
// NANUK 925: inch spec 18.7 × 14.8 × 7.0 in; some NANUK sheets print 457 × 356. Measure yours.
export const CASES = [
  { name: 'NANUK 925', boxL: 475, boxW: 376, boxH: 178, boxBase: 118 },
  { name: 'Storm iM2300', boxL: 462, boxW: 353, boxH: 170, boxBase: 113 },
];
export const caseName = (p) => CASES.find((c) => c.boxL === p.boxL && c.boxW === p.boxW && c.boxH === p.boxH)?.name ?? 'Battery case';

const xWidest = (p) => clamp(p.L - p.widestFromBow, 1, p.L - 1);
const xRocker = (p) => clamp(p.L - p.rockerFromBow, 0, p.L - 1);

export function topHalf(p, x) {
  const xw = xWidest(p), tw = p.widest / 2, ts = p.sternWidth / 2;
  if (x >= xw) {
    const u = clamp((x - xw) / (p.L - xw), 0, 1), n = p.noseShape;
    return tw * Math.pow(Math.max(0, 1 - Math.pow(u, n)), 1 / n);
  }
  const u = clamp((xw - x) / xw, 0, 1);
  return ts + (tw - ts) * (1 - Math.pow(u, p.aftShape));
}

export function bottomHalf(p, x) {
  const t = topHalf(p, x), xm = clamp(p.bottomMergeX, 0, p.L - 1);
  if (x <= xm) return t;
  const v = clamp((x - xm) / (p.L - xm), 0, 1);
  return Math.min(t, topHalf(p, xm) * (1 - Math.pow(v, p.bottomFull)));
}

export function rockerH(p) { return Math.min(p.rockerH, p.thickness - 10); }

export function bottomZ(p, x) {
  const xr = xRocker(p);
  if (x <= xr) return 0;
  return rockerH(p) * Math.pow(clamp((x - xr) / (p.L - xr), 0, 1), p.rockerShape);
}

export function deckZ(p, x) { return p.thickness - p.deckDrop * (1 - clamp(x, 0, p.L) / p.L); }

export const notched = (p, x) => p.channelLen > 0 && x <= p.channelLen;

const sideY = (b, t, r, D, z) => b + (t - b) * clamp((z - r) / Math.max(1e-9, D - r), 0, 1);

// Closed CCW polygon in (y, z). Notched sections include the channel cut.
export function section(p, x, cut = notched(p, x)) {
  const t = topHalf(p, x), b = bottomHalf(p, x), r = bottomZ(p, x), D = deckZ(p, x);
  if (!cut) return { x, t, b, r, D, pts: [[-b, r], [b, r], [t, D], [-t, D]] };
  const fz = Math.min(r + p.floor, D - 1);
  const yF = sideY(b, t, r, D, fz);
  const c = Math.max(1, Math.min(p.channelW / 2, yF - 2, t - 2));
  return {
    x, t, b, r, D, c, fz, wallDeck: t - c, wallFloor: yF - c,
    pts: [[-b, r], [b, r], [t, D], [c, D], [c, fz], [-c, fz], [-c, D], [-t, D]],
  };
}

export function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [y0, z0] = pts[i], [y1, z1] = pts[(i + 1) % pts.length];
    a += y0 * z1 - y1 * z0;
  }
  return a / 2;
}

export function clipBelow(pts, zw) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const P = pts[i], Q = pts[(i + 1) % pts.length];
    const pin = P[1] <= zw, qin = Q[1] <= zw;
    if (pin) out.push(P);
    if (pin !== qin) {
      const s = (zw - P[1]) / (Q[1] - P[1]);
      out.push([P[0] + s * (Q[0] - P[0]), zw]);
    }
  }
  return out;
}

export function sampleXs(p, step = 10) {
  const s = new Set();
  for (let x = 0; x < p.L; x += step) s.add(Math.round(x * 1000) / 1000);
  s.add(p.L);
  for (const x of [xWidest(p), xRocker(p), p.bottomMergeX, p.channelLen]) if (x > 0 && x < p.L) s.add(x);
  // Denser near the bow, where the outline turns quickly
  for (let x = p.L - 60; x < p.L; x += step / 4) if (x > 0) s.add(x);
  return [...s].sort((a, b) => a - b);
}

function earclip(pts) {
  const idx = pts.map((_, i) => i), tris = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (q, a, b, c) => cross(a, b, q) > 1e-9 && cross(b, c, q) > 1e-9 && cross(c, a, q) > 1e-9;
  let guard = 0;
  while (idx.length > 3 && guard++ < 500) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length];
      const a = pts[i0], b = pts[i1], c = pts[i2];
      if (cross(a, b, c) <= 1e-9) continue;
      if (idx.some((j) => j !== i0 && j !== i1 && j !== i2 && inside(pts[j], a, b, c))) continue;
      tris.push([i0, i1, i2]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) tris.push([...idx]);
  return tris;
}

// Foam hull surface. Each polygon edge becomes its own strip so hard edges stay sharp.
export function hullMesh(p, step = 10) {
  const Lc = clamp(p.channelLen, 0, p.L - 20);
  const xs = sampleXs(p, step);
  const pos = [], idx = [];
  const addStrips = (secs) => {
    const n = secs[0].pts.length;
    for (let k = 0; k < n; k++) {
      const base = pos.length / 3;
      for (const s of secs) {
        const a = s.pts[k], b = s.pts[(k + 1) % n];
        pos.push(s.x, a[0], a[1], s.x, b[0], b[1]);
      }
      for (let i = 0; i < secs.length - 1; i++) {
        const a = base + 2 * i, b = a + 1, c = a + 3, d = a + 2;
        idx.push(a, b, c, a, c, d);
      }
    }
  };
  const addPoly = (x, pts, flip) => {
    const base = pos.length / 3;
    for (const [y, z] of pts) pos.push(x, y, z);
    for (const [a, b, c] of earclip(pts)) flip ? idx.push(base + a, base + c, base + b) : idx.push(base + a, base + b, base + c);
  };
  if (Lc > 0) {
    addStrips(xs.filter((x) => x <= Lc).map((x) => section(p, x, true)));
    const s = section(p, Lc, true);
    const base = pos.length / 3;
    pos.push(Lc, s.c, s.fz, Lc, -s.c, s.fz, Lc, -s.c, s.D, Lc, s.c, s.D);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  addStrips(xs.filter((x) => x >= Lc).map((x) => section(p, x, false)));
  addPoly(0, section(p, 0, Lc > 0).pts, true);

  let area = 0, ax = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const v = [idx[i], idx[i + 1], idx[i + 2]].map((j) => pos.slice(3 * j, 3 * j + 3));
    const u = v[1].map((c, k) => c - v[0][k]), w = v[2].map((c, k) => c - v[0][k]);
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const a = Math.hypot(...cr) / 2;
    area += a;
    ax += a * (v[0][0] + v[1][0] + v[2][0]) / 3;
  }
  return { positions: new Float32Array(pos), indices: idx, area, areaX: area ? ax / area : 0 };
}

// First moment of a (y, z) polygon about z = 0, i.e. A·z̄.
function polyMz(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [y0, z0] = pts[i], [y1, z1] = pts[(i + 1) % pts.length];
    s += (y0 * z1 - y1 * z0) * (z0 + z1);
  }
  return s / 6;
}

// ∫ A dx over the sections, optionally only below the waterline z = h + m·x.
function integrate(p, xs, h, m, wantZ = false) {
  let V = 0, Vx = 0, Vz = 0, prev = null;
  for (const x of xs) {
    let pts = section(p, x).pts;
    if (h !== undefined) pts = clipBelow(pts, h + m * x);
    const A = pts.length >= 3 ? Math.max(0, polyArea(pts)) : 0;
    const Az = wantZ && A > 0 ? polyMz(pts) : 0;
    if (prev) {
      const dx = x - prev.x, a = (A + prev.A) / 2;
      V += a * dx;
      Vx += a * dx * (x + prev.x) / 2;
      Vz += ((Az + prev.Az) / 2) * dx;
    }
    prev = { x, A, Az };
  }
  return { V, Vx, Vz };
}

// Prop wash at hull X (aft of the prop): centre height z and radius r of a cone from the prop disk.
export function jetAt(p, x) {
  const s = Math.max(0, p.propX - x);
  return {
    z: -p.shaftDepth - s * Math.tan((p.thrustDeg * Math.PI) / 180),
    r: p.propD / 2 + s * Math.tan((p.jetSpread * Math.PI) / 180),
  };
}

export function rudderInfo(p) {
  const le = p.rudderX + (p.rudderBalance / 100) * p.rudderChord;
  const zTop = -3, zBot = -3 - p.rudderDepth;
  const { z: jz, r: jr } = jetAt(p, p.rudderX);
  const jetTop = jz + jr;
  const overlap = clamp(jetTop - zBot, 0, Math.min(p.rudderDepth, 2 * jr));
  // Rough stock load: ~600 N on a 240 cm² blade at full lock (rudder note 4a), scaled by area.
  const areaCm2 = (p.rudderChord * p.rudderDepth) / 100;
  const F = 600 * (areaCm2 / 240);
  const M = (F * (3 + p.rudderDepth / 2)) / 1000;
  const d = p.stockD / 1000;
  const sigma = (32 * M) / (Math.PI * d ** 3) / 1e6;
  return { le, te: le - p.rudderChord, zTop, zBot, jetR: jr, jetZ: jz, jetTop, overlap, overlapFrac: overlap / p.rudderDepth, areaCm2, F, M, sigma };
}

// Battery case layout: shell inside the envelope, latches + handle + hasps on +Y, hinges on −Y,
// two single-pole DC sockets (+ / −) in the aft wall on the VESC box side.
export function batteryCase(p) {
  const latchOut = 14, hingeOut = 6;
  const x0 = p.boxFront - p.boxL, x1 = p.boxFront, mid = (x0 + x1) / 2;
  const z0 = p.floor + p.bracket, seam = z0 + p.boxBase, top = z0 + p.boxH;
  const yA = -p.boxW / 2 + hingeOut, yB = p.boxW / 2 - latchOut;
  const span = (c, w) => [c - w / 2, c + w / 2];
  return {
    x0, x1, mid, z0, seam, top, yA, yB, yOut: p.boxW / 2, yIn: -p.boxW / 2,
    r: Math.min(p.boxR, (yB - yA) / 2 - 1, p.boxL / 2 - 1), e: Math.min(p.boxEdgeR, p.boxBase / 2 - 1, (p.boxH - p.boxBase) / 2 - 1),
    latches: [mid - 0.27 * p.boxL, mid + 0.27 * p.boxL].map((c) => span(c, 46)), latchZ: [seam - 36, seam + 18],
    handle: span(mid, 140), handleZ: [seam - 30, seam - 10],
    hasps: [x0 + 0.07 * p.boxL, x1 - 0.07 * p.boxL].map((c) => span(c, 14)), haspZ: [seam - 14, seam + 14],
    hinges: [-0.3, 0, 0.3].map((f) => span(mid + f * p.boxL, 0.2 * p.boxL)),
    plugs: plugYs(p).map((y, i) => ({ y, z: z0 + 0.45 * p.boxBase, pos: i === 0 })),
    name: caseName(p),
  };
}

function plugYs(p) {
  const s = Math.sign(p.vescY) || 1, lim = p.boxW / 2 - 14 - p.boxR - 20; // flat part of the aft wall
  const c = s * clamp(Math.abs(p.vescY), 25, Math.max(25, lim - 25));
  return [c - s * 25, c + s * 25];
}

// VESC box footprint (sits on the channel floor, or on the deck ahead of the channel).
export function vescBox(p) {
  const x0 = p.vescX - p.vescL / 2, x1 = p.vescX + p.vescL / 2, y0 = p.vescY - p.vescW / 2, y1 = p.vescY + p.vescW / 2;
  const onFloor = notched(p, x0) && notched(p, x1);
  const z0 = onFloor ? p.floor : Math.max(deckZ(p, x0), deckZ(p, x1));
  return { x0, x1, y0, y1, z0, z1: z0 + p.vescH, onFloor };
}

// Bolt positions (X) through the tow strap and bottom plate, kept clear of the rudder stock.
export function towBolts(p) {
  const a = 20, b = p.towMount - 15;
  if (b <= a) return [Math.max(5, p.towMount / 2)];
  const n = Math.max(2, Math.min(4, Math.round((b - a) / 40) + 1));
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}

// Only a projecting bar has a rounded end and separate horizontal ring.
export const towEye = (p) => ({
  x: p.towBar > 0 ? -p.towBar - p.towW / 2 - 12 : 0,
  z: p.plateT + p.towT / 2,
});
export const towLength = (p) => p.L - towEye(p).x + (p.towBar > 0 ? 25 : 0);

export function towFitIssue(p) {
  if (p.beater) return;
  if (p.towBar < 0 || p.towMount > p.plateLen || p.towW > p.plateW)
    return 'Tow backing must fit on the bottom plate with a nonnegative extension.';
  if (p.towMount + 10 > p.rudderX - 22)
    return `Tow backing (to X ${p.towMount}) runs into the rudder stock at X ${p.rudderX}. Shorten it or move the rudder.`;
  if (p.plateT + p.towT + 9 > p.floor || (!p.towBar && towEye(p).z < 10))
    return 'Check eyelet and backing bolt clearance between the bottom and the channel floor.';
}

// Carry handles: a loop of Ø20 bar on two feet. Bow handle runs across Y on the deck,
// mid handle runs along X on the channel floor (or the deck if the channel is shorter).
export function handles(p) {
  const foot = 24, bar = 20, clr = p.handleClear, span = p.handleGrip / 2 + foot;
  const bz = deckZ(p, p.bowHandleX);
  const onFloor = notched(p, p.midHandleX), mz = onFloor ? p.floor : deckZ(p, p.midHandleX);
  return {
    foot, bar, clr, span,
    bow: { x: p.bowHandleX, y: [-span, span], z0: bz, zb: bz + clr + bar / 2, top: bz + clr + bar, halfDeck: topHalf(p, p.bowHandleX) },
    mid: { xc: p.midHandleX, x: [p.midHandleX - span, p.midHandleX + span], z0: mz, zb: mz + clr + bar / 2, top: mz + clr + bar, onFloor },
  };
}

export function massItems(p, m) {
  const plateVol = p.plateW * p.plateLen * p.plateT, hd = handles(p), mt = m.mast || mastInfo(p);
  const foamZ = m.foamVol > 0 ? (m.vz - (plateVol * p.plateT) / 2 - mt.topVol * (mt.top - p.topPlateT / 2)) / m.foamVol : p.thickness / 2;
  return [
    { name: 'Foam (XPS)', kg: ((m.foamVol * p.foamDensity) / 1e9), x: m.foamX, z: foamZ, length: p.L, height: p.thickness },
    { name: 'Skin (glass + epoxy)', kg: (m.area / 1e6) * p.skin, x: m.areaX, z: 0.45 * p.thickness, length: p.L, height: p.thickness },
    { name: 'Bottom plate', kg: (plateVol * p.plateDensity) / 1e9, x: p.plateLen / 2, z: p.plateT / 2, length: p.plateLen, height: p.plateT },
    { name: 'Battery module (case + pack)', kg: p.mBattery, x: p.boxFront - p.boxL / 2, z: p.floor + p.bracket + 0.45 * p.boxH, battery: true, length: p.boxL, height: p.boxH },
    { name: 'Motor pod + prop', kg: p.mPod, x: p.propX + 20 + p.podLen / 2, z: -0.85 * p.shaftDepth, length: p.podLen, height: p.podD },
    { name: 'Mast extrusion', kg: mt.extKg, x: mt.x, z: (mt.top - p.topPlateT + mt.extBot) / 2 },
    { name: 'Printed fairing + pod adapter', kg: (mt.fairing.grams + mt.adapterGrams) / 1000, x: mt.fairing.mid, z: mt.bot - mt.span / 2 },
    { name: 'Mast cassette (printed)', kg: mt.socketGrams / 1000, x: mt.well.cx, z: (mt.bot + mt.top) / 2 },
    { name: 'Top ply plate', kg: mt.topKg, x: mt.x, z: mt.top - p.topPlateT / 2 },
    { name: 'VESC box + DC leads', kg: p.mVesc, x: p.vescX, y: p.vescY, z: vescBox(p).z0 + p.vescH / 2, length: p.vescL, height: p.vescH },
    { name: 'Rudder + servo', kg: p.mRudder, x: p.rudderX, z: p.floor + 20 },
    { name: p.towBar ? 'Tow strap + eye' : 'Stern eyelet + backing', kg: p.mTow, x: (p.towMount - p.towBar) / 2, z: towEye(p).z },
    { name: 'Bow handle', kg: p.mHandle, x: p.bowHandleX, z: hd.bow.zb },
    { name: 'Mid handle', kg: p.mHandle, x: p.midHandleX, z: hd.mid.zb },
  ];
}

// ---------- Towing: rider pull + steady planing (calm water, rough) ----------
const G = 9.81, RHO = 1000, NU = 1.0e-6;
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;

// Hands above the water when foiling: board height on the mast + board + hands at a fraction of rider height.
export const handsFoiling = (p) => Math.max(0, p.mastLen - p.foilDepth) + p.boardT + p.handFrac * p.riderH;

// Rider end of the rope: speed (m/s), pull (N) and hand height above the water (mm).
export function riderPull(p, state) {
  const Wr = (p.riderMass + p.gearMass) * G;
  if (state === 'take') return { V: p.vTake / 3.6, T: (Wr * p.dragTake) / 100, H: p.handTake, air: 0 };
  const V = p.vFoil / 3.6, air = 0.5 * 1.2 * V * V * 0.5; // standing rider, CdA ≈ 0.5 m²
  return { V, T: Wr / p.foilLD + air, H: handsFoiling(p), air };
}

// Mean flat-bottom width (mm) over the first `len` mm from the transom.
function beamFn(p) {
  const step = 10, n = Math.ceil(p.L / step), cum = [0];
  for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + 2 * bottomHalf(p, Math.min(p.L, (i - 0.5) * step)) * step);
  return (len) => {
    const l = clamp(len, step, n * step), i = Math.floor(l / step), f = l / step - i;
    return (cum[i] + (i < n ? f * (cum[i + 1] - cum[i]) : 0)) / l;
  };
}

// Drag of pod, strut (mast fairing) and rudder (N), split so each acts at its own height.
export function appendageParts(p, V, mt = mastInfo(p)) {
  const q = 0.5 * RHO * V * V, Cf = 0.006, d = p.podD / 1000;
  const podFront = (Math.PI * d * d) / 4, podWet = Math.PI * d * (p.podLen / 1000);
  const rudWet = p.beater ? 0 : 2 * (p.rudderChord / 1000) * (p.rudderDepth / 1000);
  const pod = q * (0.12 * podFront + Cf * podWet), strut = fairingDrag(mt.fairing, V), rudder = q * Cf * rudWet;
  return { pod, strut, rudder, total: pod + strut + rudder };
}
export const appendageDrag = (p, V) => appendageParts(p, V).total;

// Mast centre X: a share of the pod length from the pod's aft end (pod runs propX + 20 → + podLen).
export const strutX = (p) => p.propX + 20 + (p.mastOnPod / 100) * p.podLen;

// ---------- Motor mast: extrusion + printed fairing + cassette in the mast well ----------
// a = size fore-aft, b = across (mm). Ia: bending from fore-aft loads (thrust), Ib: from side loads (mm⁴).
// myaluprofil.de slot 8 B-type data (3030, 3060); 4040 is typical catalogue data (check your supplier).
export const PROFILES = {
  3030: { a: 30, b: 30, Ia: 2.75e4, Ib: 2.75e4, kgm: 0.88, bores: 1, name: '30×30 slot 8 B-type' },
  3060: { a: 60, b: 30, Ia: 19.93e4, Ib: 5.17e4, kgm: 1.58, bores: 2, name: '30×60 slot 8 B-type' },
  4040: { a: 40, b: 40, Ia: 9.7e4, Ib: 9.7e4, kgm: 1.45, bores: 1, name: '40×40 slot 8 B-type', approx: true },
};
export const profileOf = (p) => PROFILES[p.mastProfile] || PROFILES[3060];
const ALU = { E: 69000, yield: 110 }; // 6060/6063, conservative proof stress (MPa)
const PETG = 1.27e-3; // g/mm³
export const WELL_TEST_DEG = 30; // steepest angled test cassette the well must take
export const WELL_LINER = 3; // thickened-epoxy liner, cut the hole this much oversize all round

// Pocket in the cassette: the extrusion plus the cable channel aft of it, turned by deg about the mast axis.
// Returns hull-frame outlines (x, y) of the extrusion and the channel, and the bolt positions.
export function cassettePocket(p, deg = p.insertDeg || 0) {
  const pr = profileOf(p), x = strutX(p), sw = p.socketWall, a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  const T = ([u, v]) => [x + u * c - v * s, u * s + v * c];
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(T);
  const hc = p.cableD / 2, cu = -pr.a / 2 - sw - hc;
  return {
    ext: rect(-pr.a / 2, pr.a / 2, -pr.b / 2, pr.b / 2),
    chan: p.cableD > 0 ? rect(cu - hc, cu + hc, -hc, hc) : null,
    chanC: T([cu, 0]),
    bores: (pr.bores === 2 ? [-pr.a / 4, pr.a / 4] : [0]).map((u) => T([u, 0])),
    deg,
  };
}

function wellOf(p) {
  const pr = profileOf(p), x = strutX(p), u0 = -pr.a / 2 - (p.cableD > 0 ? p.socketWall + p.cableD : 0);
  const cx = x + (u0 + pr.a / 2) / 2, L = p.wellL, W = p.wellW;
  // smallest cassette wall around the pocket at a given angle
  const wall = (deg) => {
    const q = cassettePocket(p, deg), pts = [...q.ext, ...(q.chan || [])];
    return Math.min(...pts.map(([px, py]) => Math.min(L / 2 - Math.abs(px - cx), W / 2 - Math.abs(py))));
  };
  return {
    cx, L, W, x0: cx - L / 2, x1: cx + L / 2, y0: -W / 2, y1: W / 2, f: p.wellFlange, ft: p.wellFlangeT,
    cutL: L + 2 * WELL_LINER, cutW: W + 2 * WELL_LINER, wall0: wall(0), wallTest: wall(WELL_TEST_DEG), wallShown: wall(p.insertDeg || 0),
  };
}

// NACA 00xx half-thickness at x (0 = leading edge) for chord c and thickness ratio t.
export function nacaHalf(x, c, t) {
  const u = clamp(x / c, 0, 1);
  return 5 * t * c * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
}

// Smallest NACA fairing (thickness ratio t) that wraps the extrusion window plus a cable duct behind it.
// Returns chord c and x0 = distance from the leading edge to the front of the window.
export function solveFairing(win, hb, duct, t) {
  // Points (x from the window front, half-width) the outer skin must cover.
  const need = [];
  for (let i = 0; i <= 12; i++) need.push([(win * i) / 12, hb]);
  if (duct > 0) for (let i = 0; i <= 12; i++) { const a = (Math.PI * i) / 12; need.push([win + duct / 2 - (duct / 2) * Math.cos(a), (duct / 2) * Math.sin(a)]); }
  const len = win + duct;
  const fits = (c) => {
    for (let k = 0; k <= 60; k++) {
      const x0 = ((c - len) * k) / 60;
      if (x0 < 0) return null;
      if (need.every(([x, y]) => nacaHalf(x0 + x, c, t) >= y)) return x0;
    }
    return null;
  };
  let lo = len, hi = len * 6 + 40 / t;
  if (fits(hi) === null) return { c: hi, x0: 0, ok: false };
  for (let k = 0; k < 40; k++) { const md = (lo + hi) / 2; if (fits(md) === null) lo = md; else hi = md; }
  return { c: hi, x0: fits(hi), ok: true };
}

// Fairing drag (N) at V (m/s): skin friction with form factor (Hoerner) plus the two junctions (hull, pod).
export function fairingDrag(f, V) {
  if (!f || f.span <= 0) return 0;
  const q = 0.5 * RHO * V * V, c = f.c / 1000, t = f.tc, Re = Math.max(1e5, (V * c) / NU);
  const Cf = 0.075 / (Math.log10(Re) - 2) ** 2;
  const prof = q * c * (f.span / 1000) * 2 * Cf * (1 + 2 * t + 60 * t ** 4);
  const junc = 2 * q * (f.thick / 1000) ** 2 * Math.max(0, 0.75 * t - 0.0003 / (t * t));
  return prof + junc;
}

export function mastInfo(p) {
  const pr = profileOf(p), x = strutX(p), th = rad(p.thrustDeg);
  const top = notched(p, x) ? p.floor : deckZ(p, x), bot = bottomZ(p, x), depth = top - bot;
  const podTop = -p.shaftDepth + (x - p.propX) * Math.tan(th) + p.podD / 2;
  const span = Math.max(0, bot - podTop), shaftZ = -p.shaftDepth + (x - p.propX) * Math.tan(th);
  const socket = Math.max(0, depth - p.topPlateT), below = Math.max(0, span - p.podAdapterT);
  const cut = socket + below, extBot = bot - below;

  // fairing (wraps the wetted part of the extrusion; slides up to the hull bottom)
  const cl = p.fairingWall + p.fairingGap, win = pr.a + 2 * cl, hb = pr.b / 2 + cl;
  const duct = p.cableD > 0 ? p.cableD + 2 * p.fairingWall : 0, tc = p.fairingTC / 100;
  const sol = solveFairing(win, hb, duct, tc);
  const le = x + pr.a / 2 + cl + sol.x0, te = le - sol.c;
  const outline = [];
  for (let i = 0; i <= 40; i++) { const u = (1 - Math.cos((Math.PI * i) / 40)) / 2; outline.push([le - u * sol.c, nacaHalf(u * sol.c, sol.c, tc)]); }
  let perim = 0, area = 0;
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i - 1], [x1, y1] = outline[i];
    perim += 2 * Math.hypot(x1 - x0, y1 - y0);
    area += (x0 - x1) * (y0 + y1);
  }
  const hole = (pr.a + 2 * p.fairingGap) * (pr.b + 2 * p.fairingGap) + (duct ? (Math.PI * p.cableD ** 2) / 4 : 0);
  const holeP = 2 * (pr.a + pr.b + 4 * p.fairingGap) + (duct ? Math.PI * p.cableD : 0);
  const solid = Math.max(0, area - hole);
  const fGrams = PETG * ((perim + holeP) * 1.6 * span + 2 * solid * 1.2 + 0.2 * solid * span);
  const fairing = {
    c: sol.c, x0: sol.x0, ok: sol.ok, tc, thick: tc * sol.c, le, te, mid: le - 0.45 * sol.c, span, outline,
    grams: fGrams, propClear: te - (p.propX + 20), win, hb, duct,
  };

  // pocket in the cassette: the profile + cable channel aft of it (walls sw)
  const sw = p.socketWall, sockA = pr.a + 2 * sw + (p.cableD > 0 ? p.cableD + sw : 0), sockB = Math.max(pr.b, p.cableD) + 2 * sw;
  // cassette: solid-ish printed block filling the well, flange flush in the top ply rebate
  const well = wellOf(p), pocketA = pr.a * pr.b + (p.cableD > 0 ? (Math.PI * p.cableD ** 2) / 4 : 0);
  const flangeRing = (well.L + 2 * well.f) * (well.W + 2 * well.f) - well.L * well.W;
  const socketGrams = PETG * 0.6 * Math.max(0, well.L * well.W * depth + flangeRing * well.ft - pocketA * socket);
  const adapterGrams = PETG * (pr.a + 30) * (pr.b + 30) * p.podAdapterT * 0.6;

  // loads: design force F fore-aft at the shaft (thrust / snag), 50 % of it sideways
  const F = p.mastDesignKgf * G, arm = Math.max(0, bot - shaftZ), M = (F * arm) / 1000; // N·m at the hull bottom
  const Wa = pr.Ia / (pr.a / 2), Wb = pr.Ib / (pr.b / 2);
  const sigma = (M * 1000) / Wa, sigmaSide = (0.5 * M * 1000) / Wb;
  const defl = (F * arm ** 3) / (3 * ALU.E * pr.Ia), deflSide = (0.5 * F * arm ** 3) / (3 * ALU.E * pr.Ib);
  // The hull holds the cassette at two levels: the top ply and the bottom ply (well walls). Couple force:
  const lever = Math.max(5, top - p.topPlateT / 2 - (bot + p.plateT / 2));
  const couple = (M * 1000) / lever, bolts = pr.bores, boltD = 8;
  // The extrusion bears on the printed cassette (the weak link); the cassette spreads it over the well walls.
  const bearBottom = (couple + F) / (pr.b * p.plateT), bearTop = couple / (pr.b * p.topPlateT);
  const bearWell = (couple + F) / (well.W * p.plateT);
  const shearTop = couple / (p.topPlateW * p.topPlateL); // top ply into the foam / skin (MPa)
  // low-head cap screws in counterbores in the cassette top, into the extrusion bores
  const cbore = Math.min(7, p.topPlateT / 2), boltLen = Math.ceil((p.topPlateT - cbore + 16) / 5) * 5;
  const rebate = Math.min(p.topPlateT - 2, well.ft + 1);
  const topVol = p.topPlateW * p.topPlateL * p.topPlateT - (well.L + 2 * well.f) * (well.W + 2 * well.f) * rebate - well.cutL * well.cutW * (p.topPlateT - rebate);
  return {
    pr, x, top, bot, depth, socket, below, cut, extBot, span, podTop, shaftZ,
    ductX: p.cableD > 0 ? x + pr.a / 2 + 2 * sw - sockA + p.cableD / 2 : x,
    extKg: (cut / 1000) * pr.kgm, topVol, topKg: (topVol * p.plateDensity) / 1e9,
    fairing, sockA, sockB, socketGrams, adapterGrams, well, rebate, cbore,
    F, M, sigma, sigmaSide, sf: ALU.yield / sigma, sfSide: ALU.yield / sigmaSide, defl, deflSide,
    lever, couple, bearBottom, bearTop, bearWell, shearTop, bolts, boltD, boltLen,
    plate: { x0: x - p.topPlateL / 2, x1: x + p.topPlateL / 2, z0: top - p.topPlateT, z1: top },
  };
}

// Prop–hull interaction (linear actuator disk). Seen from outside its slipstream a working prop is a uniform sink
// disk of strength Q = 2wA (w = induced velocity at the disk); the flat bottom acts as a wall (image sink above it).
// Bottom pressure Δp = ρU·ux − ½ρ|u|²: suction ahead of the prop, overpressure between the prop and the transom.
// Precomputed for Q = 1 as cumulative integrals from the transom: [∫ux, ∫ux·x, ∫|u|², ∫|u|²·x] (m units).
export function propHullFn(p) {
  const R = p.propD / 2000, h = p.shaftDepth / 1000, xp = p.propX / 1000, pts = [];
  for (let k = 1; k <= 4; k++) for (let j = 0; j < 12; j++) {
    const r = R * Math.sqrt((k - 0.5) / 4), a = (2 * Math.PI * (j + 0.5 * (k % 2))) / 12;
    pts.push([r * Math.cos(a), h - r * Math.sin(a)]);
  }
  const f0 = 2 / (4 * Math.PI * pts.length), dx = 0.008, n = Math.ceil(p.L / 1000 / dx), cum = [[0, 0, 0, 0]];
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * dx, b = bottomHalf(p, Math.min(p.L, x * 1000)) / 1000, ny = Math.max(1, Math.round(b / dx)), dy = b / ny;
    let i1 = 0, i2 = 0;
    for (let jy = 0; jy < ny; jy++) {
      const y = (jy + 0.5) * dy;
      let ux = 0, uy = 0;
      for (const [ys, zs] of pts) {
        const X = x - xp, Y = y - ys, r2 = X * X + Y * Y + zs * zs, f = f0 / (r2 * Math.sqrt(r2));
        ux -= f * X; uy -= f * Y;
      }
      i1 += 2 * ux * dy; i2 += 2 * (ux * ux + uy * uy) * dy;
    }
    const c = cum[i];
    cum.push([c[0] + i1 * dx, c[1] + i1 * x * dx, c[2] + i2 * dx, c[3] + i2 * x * dx]);
  }
  return (len) => {
    const l = clamp(len / dx, 0, n), i = Math.min(n - 1, Math.floor(l)), t = l - i, a = cum[i], b = cum[i + 1];
    return a.map((v, k) => v + t * (b[k] - v));
  };
}

// Savitsky prismatic planing surface with zero deadrise. tau in rad, b in m. Returns N (normal force),
// lp (centre of pressure from the transom, m) and Df (bottom friction).
function savitsky(tau, lam, V, b) {
  const t11 = deg(tau) ** 1.1, Cv = V / Math.sqrt(G * b), q = 0.5 * RHO * V * V;
  const CL = t11 * (0.012 * Math.sqrt(lam) + (0.0055 * lam ** 2.5) / (Cv * Cv));
  const N = (CL * q * b * b) / Math.cos(tau);
  const lp = lam * b * (0.75 - 1 / ((5.21 * Cv * Cv) / (lam * lam) + 2.39));
  const Vm = V * Math.sqrt(Math.max(0.05, 1 - (0.012 * t11) / (Math.sqrt(lam) * Math.cos(tau))));
  const Re = Math.max(1e4, (Vm * lam * b) / NU);
  const Cf = 0.075 / (Math.log10(Re) - 2) ** 2 + 0.0004;
  return { N, lp, Df: 0.5 * RHO * Vm * Vm * Cf * lam * b * b, Cv };
}

// Steady run at speed V (m/s) with an optional rope { T (N), H (mm hands above water), len (mm) }.
// Finds trim, wetted length and thrust so that X, Z and pitch moment about the CG all balance.
// Earth frame: x forward, z up, water surface z = 0. Moments are bow-up positive.
export function planeRun(p, m, V, rope) {
  const W = m.mass * G, eps = rad(p.thrustDeg), beam = m.beamAt;
  const cg = [m.lcg / 1000, m.zcg / 1000], ey = towEye(p), E = [ey.x / 1000, ey.z / 1000];
  const P = [p.propX / 1000, -p.shaftDepth / 1000];
  const ap = appendageParts(p, V, m.mast), Dapp = ap.total, Ad = Math.PI * (p.propD / 2000) ** 2, ph = m.propHull || propHullFn(p);
  const apps = [
    [[(p.propX + 20 + p.podLen / 2) / 1000, -p.shaftDepth / 1000], ap.pod],
    [[(m.mast ? m.mast.fairing.mid : strutX(p)) / 1000, -Math.max(0, p.shaftDepth - p.podD / 2) / 2000], ap.strut],
    [[p.rudderX / 1000, -p.rudderDepth / 2000], ap.rudder],
  ];
  // Prop suction on the wetted bottom (normal force F, + = push up) and its moment about the CG.
  const suction = (Tp, l) => {
    const w = (-V + Math.sqrt(V * V + (2 * Math.max(0, Tp)) / (RHO * Ad))) / 2, Q = 2 * w * Ad, I = ph(l);
    const F = RHO * (V * Q * I[0] - 0.5 * Q * Q * I[2]), Mx = RHO * (V * Q * I[1] - 0.5 * Q * Q * I[3]);
    return { F, M: Mx - cg[0] * F, w };
  };
  const T = rope ? rope.T : 0, Lr = rope ? rope.len / 1000 : 1, Hh = rope ? rope.H / 1000 : 0;

  const solveAt = (tau) => {
    const c = Math.cos(tau), s = Math.sin(tau), ct = Math.cos(tau + eps), st = Math.sin(tau + eps);
    let th = 0, Tp = (T + 0.1 * W + Dapp) / ct, lam = 1, b = beam(500) / 1000, h = null, ps = null, sinks = false;
    const at = (l) => {
      let bb = b;
      for (let k = 0; k < 3; k++) bb = beam(l * bb * 1000) / 1000;
      const r = savitsky(tau, l, V, bb), ps = suction(Tp, l * bb);
      return { fz: r.N * c - r.Df * s + ps.F * c + Tp * st + T * Math.sin(th) - W, r, bb, ps };
    };
    for (let it = 0; it < 6; it++) {
      let lo = 0.02, hi = 8;
      sinks = at(hi).fz < 0;
      if (!sinks) for (let k = 0; k < 32; k++) { const md = (lo + hi) / 2; if (at(md).fz < 0) lo = md; else hi = md; }
      lam = hi;
      const a = at(lam);
      b = a.bb; h = a.r; ps = a.ps;
      Tp = (h.N * s + h.Df * c + ps.F * s + Dapp + T * Math.cos(th)) / ct;
      const eyeZ = -lam * b * s + E[0] * s + E[1] * c;
      if (rope) th = Math.asin(clamp((Hh - eyeZ) / Lr, -1, 1));
    }
    const mom = (pt, F) => {
      const dx = pt[0] - cg[0], dz = pt[1] - cg[1], rx = dx * c - dz * s, rz = dx * s + dz * c;
      return rx * F[1] - rz * F[0];
    };
    const Mrope = rope ? mom(E, [-T * Math.cos(th), T * Math.sin(th)]) : 0, Mth = mom(P, [Tp * ct, Tp * st]);
    const Mapp = apps.reduce((a, [pt, D]) => a + mom(pt, [-D, 0]), 0);
    const M = mom([h.lp, 0], [-h.N * s - h.Df * c, h.N * c - h.Df * s]) + Mth + Mapp + ps.M + Mrope;
    return { M, tau, lam, b, h, ps, Tp, th, Mrope, Mth, Mapp, sinks, eyeZ: -lam * b * s + E[0] * s + E[1] * c };
  };

  // Pitch moment falls as trim rises (centre of pressure moves aft): bracket the root, then bisect.
  const t0 = rad(0.5), t1 = rad(20);
  let lo = solveAt(t0), r, bowDown = false, bowUp = false;
  if (lo.M < 0) { r = lo; bowDown = true; }
  else {
    let hi = null;
    for (let td = 1.5; td <= 20.01; td += 1) { const s = solveAt(rad(td)); if (s.M < 0) { hi = s; break; } lo = s; }
    if (!hi) { r = solveAt(t1); bowUp = true; }
    else {
      let a = lo.tau, bnd = hi.tau;
      for (let k = 0; k < 22; k++) { const md = (a + bnd) / 2; if (solveAt(md).M > 0) a = md; else bnd = md; }
      r = solveAt((a + bnd) / 2);
    }
  }
  const tau = r.tau, h = r.h, Lw = r.lam * r.b * 1000, d = Lw * Math.sin(tau);
  const hullDrag = h.N * Math.sin(tau) + h.Df * Math.cos(tau);
  // Prop suction split at the prop: overpressure between prop and transom, suction ahead (N and centroid X in mm).
  const Q = 2 * r.ps.w * Ad, part = (l) => { const I = ph(l / 1000); return [RHO * (V * Q * I[0] - 0.5 * Q * Q * I[2]), RHO * (V * Q * I[1] - 0.5 * Q * Q * I[3])]; };
  const pt = part(Lw), pa = part(Math.min(p.propX, Lw)), pf = [pt[0] - pa[0], pt[1] - pa[1]];
  const cen = (q) => ({ F: q[0], x: Math.abs(q[0]) > 1e-9 ? (1000 * q[1]) / q[0] : 0 });
  return {
    V, kmh: V * 3.6, tauDeg: deg(tau), lam: r.lam, b: r.b * 1000, Lw, d, lp: h.lp * 1000, Cv: h.Cv,
    N: h.N, Df: h.Df, Dapp, hullDrag, Tp: r.Tp, T, thetaDeg: deg(r.th), keelDeg: deg(r.th + tau),
    Th: T * Math.cos(r.th), Tv: T * Math.sin(r.th), eyeZ: r.eyeZ * 1000, Mrope: r.Mrope, Mthrust: r.Mth, Pthrust: r.Tp * V,
    Mapp: r.Mapp, app: ap, prop: { F: r.ps.F, M: r.ps.M, w: r.ps.w, aft: cen(pa), fwd: cen(pf) },
    // waterline in hull coordinates (z = h + m·x), same form as the static float
    wl: { h: d / Math.cos(tau), m: -Math.tan(tau) },
    flags: { bowDown, bowUp, sinks: r.sinks, rocker: Lw > xRocker(p) + 1, cvLow: h.Cv < 1, lamHigh: r.lam > 4 },
  };
}

export function towSim(p, m) {
  const out = {};
  for (const st of ['take', 'foil']) {
    const rider = riderPull(p, st);
    const run = planeRun(p, m, rider.V, { T: rider.T, H: rider.H, len: p.ropeLen });
    run.free = planeRun(p, m, rider.V, null);
    run.rider = rider;
    run.wake = runWake(p, run);
    run.vent = ventCheck(p, run, m.mast);
    out[st] = run;
  }
  return out;
}

// Is the prop sealed under the wetted bottom? Strut leading edge vs the spray root (mm from the transom) and the
// prop top's depth under the running water surface (or under the hull bottom when it runs under the wetted hull).
export function ventCheck(p, run, mt = mastInfo(p)) {
  const tau = rad(run.tauDeg), c = Math.cos(tau), s = Math.sin(tau);
  const lead = mt.fairing.le, zt = -p.shaftDepth + p.propD / 2;
  const ex = p.propX * c - zt * s, ez = p.propX * s + zt * c - run.d;
  const water = run.wake ? run.wake.z(ex, 0) : p.propX * s - run.d;
  return { lead, sealed: lead <= run.Lw, open: Math.max(0, lead - run.Lw), tip: water - ez, underHull: p.propX <= run.Lw };
}

// Running water surface for a towing run (see wake.js). Earth mm: x forward from the transom keel, y starboard,
// z up from calm water. z(x, y) is the display surface: kept just under the hull, and eased onto the transom edge.
export function runWake(p, run) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const tau = rad(run.tauDeg), c = Math.cos(tau), s = Math.sin(tau);
  const f = wakeField({ U: run.V, tau, Lw: run.Lw, lp: run.lp, N: run.N, half: (x) => (x > p.L ? 0 : bottomHalf(p, x)) });
  const raw = (x, y) => sampleField(f, x, y);
  // Lower hull surface (earth z) above earth (x, y), or null outside the hull plan.
  const lowerHull = (xh, y) => {
    const b = bottomHalf(p, xh), t = topHalf(p, xh), r = bottomZ(p, xh), ay = Math.abs(y);
    if (ay > t) return null;
    return ay <= b ? r : r + ((deckZ(p, xh) - r) * (ay - b)) / Math.max(1e-9, t - b);
  };
  const under = (x, y) => {
    let xh = x / c, zh = 0;
    for (let k = 0; k < 3; k++) {
      if (xh < 0 || xh > p.L) return null;
      zh = lowerHull(xh, y);
      if (zh === null) return null;
      xh = (x + zh * s) / c;
    }
    return xh * s + zh * c - run.d;
  };
  const edge = bottomHalf(p, 0), ease = 300, gap = 120, Lx = run.Lw * c;
  // Hard chines: the flow leaves the chine and rises into the side wave over a short distance (0 at the chine → 1).
  const side = (dy) => { const k = clamp(dy / gap, 0, 1); return k * k * (3 - 2 * k); };
  const z = (x, y) => {
    let v = raw(x, y);
    if (x < 0) v += (-run.d - raw(0, y)) * (1 - side(Math.abs(y) - edge)) * Math.exp(x / ease);
    else {
      const lo = under(x, y);
      if (lo !== null) v = Math.min(v, lo - 1);
      else if (x <= Lx) {
        const xh = x / c, zc = xh * s + bottomZ(p, xh) * c - run.d;
        v = zc + (v - zc) * side(Math.abs(y) - topHalf(p, xh));
      }
    }
    return v;
  };

  const th = rad(run.thetaDeg), ey = towEye(p), eyeX = ey.x * c - ey.z * s, reach = p.ropeLen * Math.cos(th);
  const step = 25, x0 = -Math.ceil((reach + 1500) / step) * step, x1 = Math.ceil((p.L * c + 300) / step) * step;
  const centre = [], quarter = [];
  for (let x = x0; x <= x1; x += step) { centre.push([x, z(x, 0)]); quarter.push([x, z(x, run.b / 4)]); }

  const aft = centre.filter(([x]) => x <= 0 && x >= -6000);
  const hollow = aft.reduce((a, q) => (q[1] < a[1] ? q : a), [0, Infinity]);
  const calm = aft.filter(([x, v]) => x < hollow[0] && v >= 0).reduce((a, q) => (q[0] > a[0] ? q : a), [-Infinity, 0]);
  const crest = aft.filter(([x]) => x < hollow[0]).reduce((a, q) => (q[1] > a[1] ? q : a), [0, -Infinity]);
  const eyeWater = z(eyeX, 0);

  let min = Infinity, at = 0, wet = null;
  for (let x = eyeX; x >= eyeX - reach; x -= step) {
    const cl = run.eyeZ + (eyeX - x) * Math.tan(th) - z(x, 0);
    if (cl < min) { min = cl; at = x; }
    if (cl < 0) wet = wet ? [wet[0], x] : [x, x];
  }
  return {
    z, raw, centre, quarter, step, field: f,
    transom: raw(0, 0),
    hollow: { x: hollow[0], z: hollow[1] },
    back: Number.isFinite(calm[0]) ? -calm[0] : null,
    crest: { x: crest[0], z: crest[1] },
    eye: { x: eyeX, z: run.eyeZ, water: eyeWater, clear: run.eyeZ - eyeWater },
    rope: { min, at, wet },
    ms: t0 ? performance.now() - t0 : 0,
  };
}

// Schematic rider, board and foil in earth coordinates (mm; x forward, z up from calm water, y starboard)
// for a towing run. Shared by the 3D view and the drawings.
export function riderPose(p, run, state) {
  const H = p.riderH, tau = rad(run.tauDeg), th = rad(run.thetaDeg), ey = towEye(p);
  const eye = [ey.x * Math.cos(tau) - ey.z * Math.sin(tau), -run.d + ey.x * Math.sin(tau) + ey.z * Math.cos(tau)];
  const hz = run.rider.H, hands = [eye[0] - p.ropeLen * Math.cos(th), hz];
  const limb = 0.028 * H;
  if (state === 'foil') {
    const zb = hz - p.handFrac * H, xf = hands[0] - 0.25 * H, xm = xf + 120, zw = zb - p.boardT - p.mastLen;
    const hip = [xf - 0.03 * H, 0, zb + 0.46 * H], sh = [xf - 0.1 * H, 0, zb + 0.76 * H];
    const kF = [xf + 0.1 * H, 45, zb + 0.25 * H], kB = [xf - 0.07 * H, -45, zb + 0.23 * H];
    return {
      eye, hands, standing: true,
      board: [xf - 650, xf + 550, zb - p.boardT, zb], mast: [xm, zw, zb - p.boardT], fus: [xm - 450, xm + 300, zw],
      wing: [xm + 170, xm + 320, 450], stab: [xm - 450, xm - 360, 180],
      head: [xf - 0.12 * H, 0, zb + 0.875 * H, 0.065 * H],
      segs: [
        [[xf + 0.12 * H, 45, zb], kF, limb], [kF, [hip[0], 45, hip[2]], limb * 1.2],
        [[xf - 0.14 * H, -45, zb], kB, limb], [kB, [hip[0], -45, hip[2]], limb * 1.2],
        [hip, sh, 0.07 * H],
        [[sh[0], 0.1 * H, sh[2]], [hands[0], 60, hz], limb * 0.85], [[sh[0], -0.1 * H, sh[2]], [hands[0], -60, hz], limb * 0.85],
      ],
    };
  }
  // Takeoff: lying on the board, arms stretched forward to the handle.
  const zb = p.boardT - 25, sh = [hands[0] - 0.33 * H, 0, zb + 0.09 * H], hip = [sh[0] - 0.3 * H, 0, zb + 0.075 * H];
  const xm = sh[0] - 250 + 120, zw = zb - p.boardT - p.mastLen;
  return {
    eye, hands, standing: false,
    board: [sh[0] - 850, sh[0] + 350, zb - p.boardT, zb], mast: [xm, zw, zb - p.boardT], fus: [xm - 450, xm + 300, zw],
    wing: [xm + 170, xm + 320, 450], stab: [xm - 450, xm - 360, 180],
    head: [sh[0] + 0.07 * H, 0, zb + 0.13 * H, 0.06 * H],
    segs: [
      [hip, sh, 0.065 * H],
      [[hip[0], 50, hip[2]], [hip[0] - 0.47 * H, 70, zb + 0.04 * H], limb * 1.1], [[hip[0], -50, hip[2]], [hip[0] - 0.47 * H, -70, zb + 0.04 * H], limb * 1.1],
      [[sh[0], 0.1 * H, sh[2]], [hands[0], 60, hz], limb * 0.85], [[sh[0], -0.1 * H, sh[2]], [hands[0], -60, hz], limb * 0.85],
    ],
  };
}

// Static float in calm water: find waterline z = h + m·x with buoyancy = weight and LCB = LCG.
export function floatAt(p, mass, lcg, xs) {
  const Vt = (mass / p.water) * 1e9;
  const f = (h, m) => {
    const { V, Vx } = integrate(p, xs, h, m);
    return [V - Vt, Vx - lcg * V];
  };
  const full = integrate(p, xs);
  if (full.V <= Vt) return { sinks: true };
  let h = 20, m = 0;
  for (let it = 0; it < 60; it++) {
    const [f1, f2] = f(h, m);
    if (Math.abs(f1) < Vt * 1e-5 && Math.abs(f2) < Vt * 0.05) break;
    const dh = 0.2, dm = 1e-5;
    const [a1, a2] = f(h + dh, m), [b1, b2] = f(h, m + dm);
    const J = [[(a1 - f1) / dh, (b1 - f1) / dm], [(a2 - f2) / dh, (b2 - f2) / dm]];
    const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (!det) break;
    let sh = (-f1 * J[1][1] + f2 * J[0][1]) / det, sm = (-J[0][0] * f2 + J[1][0] * f1) / det;
    const k = Math.min(1, 25 / Math.abs(sh || 1e-9), 0.03 / Math.abs(sm || 1e-9));
    h += sh * k;
    m += sm * k;
  }
  const [r1, r2] = f(h, m);
  return { h, m, trimDeg: (Math.atan(m) * 180) / Math.PI, ok: Math.abs(r1) < Vt * 1e-3 && Math.abs(r2) < Vt * 2 };
}

export function buildCraft(p) {
  const xs = sampleXs(p, 5);
  const mesh = hullMesh(p);
  const full = integrate(p, xs, undefined, undefined, true);
  const gross = integrate({ ...p, channelLen: 0 }, xs);
  const plateVol = p.plateW * p.plateLen * p.plateT, mast = mastInfo(p);
  const foamVol = full.V - plateVol - mast.topVol;
  const model = { xs, mesh, mast, vol: full.V, grossVol: gross.V, foamVol, foamX: full.V ? full.Vx / full.V : 0, vz: full.Vz, area: mesh.area, areaX: mesh.areaX };
  model.items = massItems(p, model);
  model.mass = model.items.reduce((s, i) => s + i.kg, 0);
  model.lcg = model.items.reduce((s, i) => s + i.kg * i.x, 0) / model.mass;
  model.zcg = model.items.reduce((s, i) => s + i.kg * i.z, 0) / model.mass;
  const hull = model.items.filter((i) => !i.battery), hm = hull.reduce((s, i) => s + i.kg, 0);
  model.hullOnly = { mass: hm, lcg: hull.reduce((s, i) => s + i.kg * i.x, 0) / hm };
  model.float = floatAt(p, model.mass, model.lcg, sampleXs(p, 10));
  model.rudder = rudderInfo(p);
  model.handles = handles(p);

  // Channel walls (thinnest point along the box and along the whole channel)
  const walls = (x0, x1) => {
    let min = Infinity, at = 0;
    for (const x of xs) if (x >= x0 && x <= Math.min(x1, p.channelLen) && notched(p, x)) {
      const s = section(p, x, true), w = Math.min(s.wallDeck, s.wallFloor);
      if (w < min) { min = w; at = x; }
    }
    return { min, at };
  };
  model.wallBox = walls(p.boxFront - p.boxL, p.boxFront);
  model.wallAll = walls(0, p.channelLen);
  const boxRear = p.boxFront - p.boxL;
  const boxZ0 = p.floor + p.bracket;
  // Case displacement (rounded shell ≈ 85% of its envelope): net lift when the craft is under water.
  const caseL = (p.boxL * p.boxW * p.boxH * 0.85) / 1e6;
  model.box = {
    rear: boxRear, z0: boxZ0, top: boxZ0 + p.boxH, seam: boxZ0 + p.boxBase,
    proudFront: boxZ0 + p.boxH - deckZ(p, p.boxFront), proudRear: boxZ0 + p.boxH - deckZ(p, boxRear),
    seamBelowDeck: deckZ(p, boxRear + p.boxL / 2) - (boxZ0 + p.boxBase),
    volL: caseL, liftKg: caseL - p.mBattery,
  };
  // VESC box, phase leads (pod → top ply duct → box) and DC leads (box → case sockets)
  const vb = vescBox(p), dx = mast.ductX < vb.x0 ? vb.x0 - mast.ductX : mast.ductX > vb.x1 ? mast.ductX - vb.x1 : 0;
  model.vesc = { ...vb, phaseRun: mast.span + mast.depth + dx + Math.abs(p.vescY), dcGap: boxRear - vb.x1 };
  model.layers = Math.ceil((p.thickness - 1e-6) / 50);
  return model;
}

export function buildModel(p) {
  const model = buildCraft(p);
  model.beamAt = beamFn(p);
  model.propHull = propHullFn(p);
  model.tow = towSim(p, model);
  model.warnings = warnings(p, model);
  return model;
}

export function warnings(p, m) {
  const w = [];
  if (p.rockerH > p.thickness - 10) w.push(`Rocker (${p.rockerH}) is too high for a ${p.thickness} mm hull; it is capped at ${rockerH(p)}.`);
  if (p.channelLen > 0) {
    if (p.boxW + 4 > p.channelW) w.push(`Channel (${p.channelW}) is narrower than the box (${p.boxW}) + clearance.`);
    if (p.boxFront > p.channelLen) w.push(`Box front (X ${p.boxFront}) is beyond the channel end (X ${p.channelLen}).`);
    if (m.box.rear < 0) w.push('Box hangs out past the transom.');
    if (m.wallAll.min < 60) w.push(`Channel wall only ${m.wallAll.min.toFixed(0)} mm thick at X ${m.wallAll.at.toFixed(0)}.`);
    if (p.trackFront > p.channelLen || p.trackFront - p.trackLen < 0) w.push('T-tracks run outside the channel.');
    if (p.trackSpacing / 2 + 10 > p.channelW / 2) w.push('T-tracks are wider than the channel.');
    const sb = servoBoxSpan(p), sv = [sb.x0, sb.x1];
    if (sv[1] > m.box.rear && sv[0] < p.boxFront) w.push('Servo box / rudder stock collides with the battery case. Slide the case forward or move the rudder.');
    if (sv[1] > p.channelLen) w.push('Servo box is not fully in the channel.');
  }
  // VESC box: collisions, channel walls, plug room behind the battery case, finger room by the mid handle
  const vb = m.vesc, over = (a0, a1, b0, b1) => a1 > b0 && a0 < b1, sbx = servoBoxSpan(p);
  if (over(vb.x0, vb.x1, sbx.x0, sbx.x1) && over(vb.y0, vb.y1, -sbx.y, sbx.y)) w.push('VESC box collides with the servo box.');
  if (over(vb.x0, vb.x1, m.box.rear, p.boxFront) && over(vb.y0, vb.y1, -p.boxW / 2, p.boxW / 2)) w.push('VESC box collides with the battery case.');
  else if (vb.x1 < m.box.rear && over(vb.y0, vb.y1, -p.boxW / 2, p.boxW / 2) && vb.dcGap < p.plugClear) w.push(`Only ${vb.dcGap.toFixed(0)} mm between the VESC box and the battery case: the DC plugs and cable bend need ${p.plugClear}.`);
  if (p.channelLen > 0 && vb.onFloor) {
    const c = Math.min(section(p, vb.x0, true).c, section(p, vb.x1, true).c);
    if (Math.max(Math.abs(vb.y0), Math.abs(vb.y1)) > c - 5) w.push('VESC box is wider than the channel floor allows at its position.');
  } else if (!vb.onFloor) w.push('VESC box is not fully in the channel: it sits on the deck (info).');
  const hdv = m.handles.mid, finger = Math.min(Math.abs(vb.y0), Math.abs(vb.y1)) - 10;
  if (over(vb.x0, vb.x1, hdv.x[0], hdv.x[1]) && (vb.y0 > 0 || vb.y1 < 0) && finger < 35) w.push(`Only ${finger.toFixed(0)} mm finger room between the mid handle and the VESC box.`);
  else if (over(vb.x0, vb.x1, hdv.x[0], hdv.x[1]) && vb.y0 <= 0 && vb.y1 >= 0) w.push('VESC box collides with the mid handle.');
  if (p.channelLen > 0 && m.box.seamBelowDeck > -10) w.push(`The ${caseName(p)} handle sits on its long side, below the deck and against the channel wall: plan a lift strap under the case or a finger pocket in the wall (info).`);
  if (m.box.proudFront > 0) w.push(`Box sticks ${m.box.proudFront.toFixed(0)} mm above the deck at its front (info).`);
  if (m.box.seamBelowDeck > 0) w.push(`Lid seam is ${m.box.seamBelowDeck.toFixed(0)} mm below the deck: lift the case out before opening it (info).`);
  const tip = p.shaftDepth - p.propD / 2;
  if (tip < 70) w.push(`Prop tip only ${tip.toFixed(0)} mm below the hull: ventilation risk.`);
  if (m.rudder.overlap <= 0) w.push(`Rudder misses the prop jet: blade bottom Z ${m.rudder.zBot.toFixed(0)}, jet top ≈ ${m.rudder.jetTop.toFixed(0)}. It only steers from boat speed.`);
  if (p.plateLen < p.propX + 20 + p.podLen) w.push('Bottom plate stops before the front of the motor pod / strut.');

  // motor mast
  const mt = m.mast, f = mt.fairing, pr = mt.pr, nm = `${p.mastProfile}`;
  if (!f.ok) w.push(`Can't fit a ${p.fairingTC}% fairing around the ${nm} profile: raise the fairing thickness.`);
  else if (f.propClear < 5) w.push(`Mast fairing (chord ${f.c.toFixed(0)}) runs back to X ${f.te.toFixed(0)}, into the prop (pod aft end X ${p.propX + 20}). Move the mast forward on the pod, use a slimmer profile or a thicker t/c.`);
  if (mt.socket < 25) w.push(`Mast sits only ${mt.socket.toFixed(0)} mm into the cassette (hull ${mt.depth.toFixed(0)} mm at the mast − ${p.topPlateT} mm top). Raise the floor there.`);
  else if (mt.socket < 1.5 * pr.a) w.push(`Mast sits ${mt.socket.toFixed(0)} mm into the cassette (hull only ${mt.depth.toFixed(0)} mm at the mast), so the two plies take a ${(mt.couple / 1000).toFixed(1)} kN couple. Fine if both plies are bonded and glassed in and the cassette fits tight${mt.depth < 100 ? '; a 100 mm floor there halves it' : ''} (info).`);
  const wl = mt.well;
  if (wl.wall0 < 4) w.push(`Mast well (${wl.L} × ${wl.W}) is too small for the straight cassette: ${wl.wall0.toFixed(1)} mm wall. Enlarge the well.`);
  else if (wl.wallTest < 4) w.push(`Mast well (${wl.L} × ${wl.W}) leaves only ${wl.wallTest.toFixed(1)} mm of cassette wall at the ${WELL_TEST_DEG}° test angle. Enlarge the well to at least ${Math.ceil(wl.L + 2 * (4 - wl.wallTest))} × ${Math.ceil(wl.W + 2 * (4 - wl.wallTest))}.`);
  if (wl.wallShown < 0) w.push(`The ${p.insertDeg}° cassette doesn't fit the well.`);
  if (p.topPlateL < wl.L + 2 * wl.f + 40 || p.topPlateW < wl.W + 2 * wl.f + 30) w.push(`Top ply (${p.topPlateL} × ${p.topPlateW}) leaves a thin rim around the cassette flange (${wl.L + 2 * wl.f} × ${wl.W + 2 * wl.f}).`);
  if (mt.bearBottom > 15) w.push(`The extrusion bears ${mt.bearBottom.toFixed(0)} MPa on the printed cassette at the bottom ply: thicken the bottom plate or deepen the floor.`);
  if (mt.bearTop > 15) w.push(`The extrusion bears ${mt.bearTop.toFixed(0)} MPa on the printed cassette under the top ply: use a thicker top plate.`);
  if (mt.sf < 2) w.push(`Mast extrusion stress ${mt.sigma.toFixed(0)} MPa at ${p.mastDesignKgf} kgf (safety ${mt.sf.toFixed(1)}): use a stiffer profile.`);
  if (p.plateLen < wl.x1 + 50) w.push(`Bottom plate should run at least 50 mm past the mast well (to X ${(wl.x1 + 50).toFixed(0)}).`);
  if (p.plateW < wl.W + 100) w.push(`Bottom plate is narrow around the mast well (${p.plateW} vs well ${wl.W} mm).`);
  if (notched(p, mt.x) && p.topPlateW > p.channelW - 20) w.push(`Top ply plate (${p.topPlateW}) is wider than the channel floor allows (${p.channelW - 20}).`);
  const tp = mt.plate, onTracks = p.channelLen > 0 && p.topPlateW / 2 > p.trackSpacing / 2 - 12 && tp.x1 > p.trackFront - p.trackLen && tp.x0 < p.trackFront;
  if (onTracks) w.push('Top ply plate runs under the T-tracks: route the tracks through it, or narrow the plate (info).');
  if (tp.x0 < sbx.x1 && tp.x1 > sbx.x0) w.push('Top ply plate overlaps the servo box footprint (info).');
  if (mt.bot > 1) w.push(`Mast sits on the rocker (bottom Z ${mt.bot.toFixed(0)} at X ${mt.x.toFixed(0)}) (info).`);
  const towIssue = towFitIssue(p);
  if (towIssue) w.push(towIssue);
  if (m.rudder.overlap > 0 && m.rudder.overlap < 20) w.push(`Only ${m.rudder.overlap.toFixed(0)} mm of the rudder reaches the prop wash: weak steering at idle (info).`);
  if (p.rudderX > p.propX - 60) w.push('Rudder is too close to (or ahead of) the prop.');
  const fl = m.float;
  if (fl.sinks) w.push('Total mass exceeds the hull volume: it sinks.');
  else if (p.channelLen > 0 && fl.h > p.floor) w.push(`At rest, water floods the channel floor at the transom (waterline ${fl.h.toFixed(0)} mm vs floor ${p.floor}).`);

  // handles
  const hd = m.handles, [h0, h1] = hd.mid.x;
  if (h1 > sbx.x0 && h0 < sbx.x1) w.push(`Mid handle (X ${h0.toFixed(0)}–${h1.toFixed(0)}) overlaps the servo box (X ${sbx.x0}–${sbx.x1}).`);
  if (h1 > m.box.rear && h0 < p.boxFront) w.push(`Mid handle (X ${h0.toFixed(0)}–${h1.toFixed(0)}) is under the battery case (rear at X ${m.box.rear.toFixed(0)}).`);
  if (!hd.mid.onFloor) w.push('Mid handle is ahead of the channel, so it sits on the deck (info).');
  else if (hd.mid.top > deckZ(p, p.midHandleX)) w.push(`Mid handle sticks ${(hd.mid.top - deckZ(p, p.midHandleX)).toFixed(0)} mm above the deck (info).`);
  if (hd.bow.halfDeck < hd.span + 15) w.push(`Bow handle feet (±${hd.span.toFixed(0)}) don't fit on the deck at X ${p.bowHandleX} (half-width ${hd.bow.halfDeck.toFixed(0)}).`);
  if (p.channelLen > 0 && p.bowHandleX - 20 < p.channelLen) w.push('Bow handle is over the channel.');

  // towing
  const names = { take: 'takeoff', foil: 'foiling' };
  for (const [k, r] of Object.entries(m.tow || {})) {
    const at = `${names[k]} (${r.kmh.toFixed(0)} km/h)`, f = r.flags;
    if (f.sinks) w.push(`At ${at} the hull can't carry the load on the planing bottom: it ploughs, drag is far higher than shown.`);
    else if (f.bowDown) w.push(`At ${at} the bow wants to dig in (trim under 0.5°). Move weight aft or tilt the thrust line.`);
    else if (f.bowUp) w.push(`At ${at} the bow keeps rising (over 20° trim). Move weight forward or raise the tow eye.`);
    else {
      if (f.rocker) w.push(`At ${at} the wetted bottom (${r.Lw.toFixed(0)} mm) runs into the rocker: not fully planing, so drag is higher than shown (info).`);
      if (r.tauDeg < 2) w.push(`Running trim at ${at} is only ${r.tauDeg.toFixed(1)}°: wet and draggy, bow may dig in chop. Slide the battery aft.`);
      if (r.tauDeg > 8) w.push(`Running trim at ${at} is ${r.tauDeg.toFixed(1)}°: draggy and porpoise-prone. Slide the battery forward.`);
    }
    if (f.cvLow) w.push(`At ${at} the craft is below planing speed (Cv ${r.Cv.toFixed(2)} < 1): planing numbers are optimistic (info).`);
    const v = r.vent;
    if (v && !f.sinks) {
      if (!v.sealed) w.push(`At ${at} the strut leading edge (X ${v.lead.toFixed(0)}) is ${v.open.toFixed(0)} mm ahead of the spray root (wetted ${r.Lw.toFixed(0)} mm): it pierces open water and can feed air down to the prop. Move the pod aft, make it shallower, or fit an anti-ventilation plate.`);
      if (v.tip < 50) w.push(`At ${at} the prop top is only ${v.tip.toFixed(0)} mm under the running water surface: ventilation risk.`);
    }
    const wk = r.wake;
    if (wk && !f.sinks) {
      if (wk.eye.clear < 0) w.push(`At ${at} the tow eye runs ${(-wk.eye.clear).toFixed(0)} mm under the water: spray and drag on the eye (info).`);
      if (wk.rope.wet) w.push(`At ${at} the rope cuts through the stern wave ${(-wk.rope.wet[0] / 1000).toFixed(1)}–${(-wk.rope.wet[1] / 1000).toFixed(1)} m behind the transom (up to ${(-wk.rope.min).toFixed(0)} mm under the surface): spray and a little drag. Normal for a near-flat takeoff rope; clearing it needs the tow eye ~${Math.ceil((10 - wk.rope.min) / 10) * 10} mm higher (pylon) (info).`);
    }
  }
  return w;
}
