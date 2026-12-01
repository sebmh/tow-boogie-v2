// Sealed servo box + rudder trunk: pure layout (no three.js), shared by the 3D assembly page, the main model and tests.
// Local frame (mm): x = X − rudderX (stock axis at 0, + toward the bow), y + = starboard (VESC side),
// z = 0 on top of the channel floor. The hull bottom is at z = −floor.

// DSServo DS51150 (approx, from listings: measure yours and adjust before printing the towers).
export const SERVO = { L: 65, W: 30, H: 48, shaftFromEnd: 16.5, boss: 8, ear: 8, earT: 2.5, earTop: 36, holePitch: 10, grams: 175 };

const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;

export function servoBoxLayout(p = {}) {
  const sd = p.stockD ?? 15, fl = p.floor ?? 50, ply = p.plateT ?? 10, rx = p.rudderX ?? 150;
  const chord = p.rudderChord ?? 110, depth = p.rudderDepth ?? 120, bal = p.rudderBalance ?? 20;

  // Box: one PETG print, floor down. Top rim = wall + ledge, with the gasket groove and 4 corner inserts outside it.
  const box = { x0: -115, x1: 45, y: 60, wall: 4, base: 5, h: 105, lid: 5, r: 8, ledge: 12, ledgeZ: 97, stepZ: 91, step: 8 };
  box.inner = { x0: box.x0 + box.wall, x1: box.x1 - box.wall, y: box.y - box.wall };
  box.top = box.h + box.lid;
  box.X = [rx + box.x0, rx + box.x1];
  box.gasket = { inset: 8.5, r: 16, cord: 3, groove: [3.2, 2.4] };
  box.screws = [[box.x0 + 7, box.y - 7], [box.x0 + 7, -box.y + 7], [box.x1 - 7, box.y - 7], [box.x1 - 7, -box.y + 7]];

  // Upper trunk, part of the box print. Radii; z ranges from the channel floor top.
  const bush = { id: sd, od: sd + 2, flange: sd + 8, len: 17, fl: 1 };
  const seal = { id: sd, od: sd + 13, w: 7 };
  const trunk = {
    r: 18, top: 72,
    socket: { r: 12.1, z: [0, 10] },
    bore: { r: sd / 2 + 1, z: [10, 41] },
    seat: { r: bush.od / 2 + 0.07, z: [41, 57] },
    cb: { r: bush.flange / 2 + 0.25, z: [57, 58] },
    pocket: { r: seal.od / 2 + 0.05, z: [58, 72] },
  };
  const topBush = { z: [41, 58], flangeUp: true };
  const sealAt = { z: [58, 58 + seal.w] };

  // Lower tube, second print: through the channel floor and bottom ply, bedded in epoxy.
  const tube = {
    r: 15, z: [-fl, 0], flange: { r: 50, t: 3 }, spigot: { r: 12, z: [0, 10] },
    seat: { r: trunk.seat.r, z: [-fl + 1, -fl + 17] }, cb: { r: trunk.cb.r, z: [-fl, -fl + 1] }, bore: { r: trunk.bore.r },
    ribs: [-fl + ply + 8, -fl + ply + 22].filter((z) => z < -6),
  };
  const botBush = { z: [-fl, -fl + 17], flangeUp: false };
  // G10 doubler on top of the bottom ply (bottom stays flush), stopping short of the tow strap that ends at X towMount.
  const tow = (p.towMount ?? 110) - rx;
  const doubler = { x: [Math.max(-50, tow + 5), 55], y: 50, t: 3, z: [-fl + ply, -fl + ply + 3], hole: 15.5 };

  // Stack on the trunk: PTFE washer, tiller (8 mm plate, 40 wide hub, arm 35 to starboard, slit tail with M6 pinch bolt).
  const ptfe = { r: 14, z: [trunk.top, trunk.top + 1.5] };
  const tz = ptfe.z[1];
  const tiller = { t: 8, z: [tz, tz + 8], hubR: 20, arm: 35, armW: 18, tail: 40, tailW: 16, cross: { z: tz + 4, len: 45 }, pinch: { r: 34, len: 40 } };

  // Servo aft of the stock; horn and tiller arm both point to starboard at centre, rod runs fore-aft.
  // Tiller arm = 1.4 × horn radius: symmetric ±35° rudder at about ±54° servo, far from the over-centre point.
  const sv = SERVO, horn = { len: 25, t: 6, hubR: 9 };
  const shaft = { x: -75, y: tiller.arm - horn.len };
  const hornZ = [tz, tz + horn.t];
  const caseZ = [hornZ[0] - sv.boss - sv.H, hornZ[0] - sv.boss];
  const servo = {
    shaft, x: [shaft.x - sv.W / 2, shaft.x + sv.W / 2], y: [shaft.y + sv.shaftFromEnd - sv.L, shaft.y + sv.shaftFromEnd],
    z: caseZ, boss: [caseZ[1], hornZ[0]], earZ: [caseZ[0] + sv.earTop - sv.earT, caseZ[0] + sv.earTop],
  };
  servo.ears = [[servo.y[0] - sv.ear, servo.y[0]], [servo.y[1], servo.y[1] + sv.ear]];
  servo.towers = [[servo.y[0] - 12.5, servo.y[0]], [servo.y[1], servo.y[1] + 12.5]].map((y) => ({ x: [servo.x[0] - 2, servo.x[1] + 2], y, z: [box.base, servo.earZ[0]] }));

  // Rod ends sit on top of the arms; one M5 rod between them.
  const rodEnd = { bore: 5, head: 18, w: 8, h: 27 };
  const H0 = [shaft.x, shaft.y + horn.len], T0 = [0, tiller.arm];
  const rod = { c: Math.hypot(T0[0] - H0[0], T0[1] - H0[1]), zH: hornZ[1] + rodEnd.w / 2, zT: tiller.z[1] + rodEnd.w / 2 };
  rod.minC = 2 * rodEnd.h + 10;

  // Hard stops: printed posts with rubber pads, radial pad face so the tail stops at ±stopDeg.
  const stopDeg = 38, post = { r: [22, 30], z: [box.base, tiller.z[1] + 0.5], pad: 3 };
  post.face = stopDeg + deg(Math.asin(tiller.tailW / 2 / post.r[0]));

  // Hold-down: 4× M6 through the box floor (bonded washers) into inserts potted down to the bottom ply.
  // Aft pair inside the towers and clear of the tow strap; forward pair outside the tube flange.
  const holdDown = [[-103, 25], [-103, -25], [30, 47], [30, -47]];
  const washerR = 6.5;
  const gland = { x: -40, y: box.y, z: 30, size: 'M12' };

  // Stock, fork and blade (fork top = blade top = 3 mm below the hull bottom, as in rudderInfo).
  // The stock end sits 30 mm down between the fork plates; the blade root has a notch around it.
  const gap = 3, forkH = 45, le = (bal / 100) * chord;
  const fork = { t: 4, gapW: 16, z: [-fl - gap - forkH, -fl - gap], x: [le - chord + 30, le - 2], bolts: [-20, -48], weld: 30 };
  const stock = { r: sd / 2, z: [fork.z[1] - fork.weld, tiller.z[1] + 12] };
  stock.len = stock.z[1] - stock.z[0];
  const blade = { le, te: le - chord, chord, depth, z: [-fl - gap - depth, -fl - gap], root: 16, tip: 10 };

  return { p: { sd, fl, ply, rx }, tow, box, bush, seal, trunk, topBush, sealAt, tube, botBush, doubler, ptfe, tiller, horn, servo, rodEnd, rod, post, stopDeg, holdDown, washerR, gland, fork, stock, blade, H0, T0 };
}

// Servo box footprint in hull coordinates (for the main model, drawings and checks).
export function servoBoxSpan(p) {
  const { box } = servoBoxLayout(p);
  return { x0: p.rudderX + box.x0, x1: p.rudderX + box.x1, y: box.y, h: box.top };
}

// Linkage: rudder angle for a servo angle (deg, + = counter-clockwise from above), solved as a four-bar.
export function linkage(L, servoDeg) {
  const s = rad(servoDeg), a = L.horn.len, b = L.tiller.arm, c = L.rod.c, S = L.servo.shaft;
  const H = [S.x - a * Math.sin(s), S.y + a * Math.cos(s)];
  const d = Math.hypot(H[0], H[1]);
  const m = (b * b - c * c + d * d) / (2 * d), h2 = b * b - m * m;
  if (h2 < 0) return null;
  const h = Math.sqrt(h2), P = [(m * H[0]) / d, (m * H[1]) / d], n = [-H[1] / d, H[0] / d];
  const T = [P[0] + h * n[0], P[1] + h * n[1]], T2 = [P[0] - h * n[0], P[1] - h * n[1]];
  const Tt = T[1] >= T2[1] ? T : T2;
  const r = Math.atan2(-Tt[0], Tt[1]);
  const u = [(Tt[0] - H[0]) / c, (Tt[1] - H[1]) / c];
  const cross = (v, w) => v[0] * w[1] - v[1] * w[0];
  const hornV = [H[0] - S.x, H[1] - S.y];
  const ratio = Math.abs(cross(Tt, u)) / Math.max(1e-9, Math.abs(cross(hornV, u)));
  const transmission = deg(Math.asin(Math.min(1, Math.abs(cross(hornV, u)) / a)));
  return { rudderDeg: deg(r), H, T: Tt, ratio, transmission };
}

// Servo angle for a rudder angle (either sign), or null if the linkage goes over centre first.
export function servoFor(L, rudderDeg) {
  const sg = Math.sign(rudderDeg) || 1;
  let lo = 0, hi = 89;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2, k = linkage(L, sg * mid);
    if (k && sg * k.rudderDeg < Math.abs(rudderDeg)) lo = mid; else hi = mid;
  }
  const k = linkage(L, sg * lo);
  return k && Math.abs(Math.abs(k.rudderDeg) - Math.abs(rudderDeg)) < 0.2 ? sg * lo : null;
}
