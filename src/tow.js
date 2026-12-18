// Second rigid body. SI in the solver; user dimensions
// are mm, wing areas cm², angles degrees. All foil polars are estimates.
import { clamp, DEFAULTS, towEye } from './geom.js';
import { advanceMotion, elevation, initMotion, riderTurn, waveFrame } from './handling.js';
import { verticalFlow } from './lake.js';
import { mastMount, riderBoard, submergedArea } from './rider-board.js';

const g = 9.81, rad = Math.PI / 180;
export const FRONT_WINGS = {
  code: { name: 'Code Foils 810X', geometry: { frontArea: 810, frontSpan: 814, frontShape: 'ellipse' } },
  axis: { name: 'AXIS PNG 1150', geometry: { frontArea: 1713, frontSpan: 1150, frontShape: 'broad' } },
};
export const TOW = {
  ropeLen: DEFAULTS.ropeLen, slack: 250, stiffness: 1500, lineDamping: 115, releaseAt: 0,
  riderMass: DEFAULTS.riderMass, gearMass: DEFAULTS.gearMass, stance: 0, shiftLimit: 270,
  launch: 'prone', popAfter: 3, popSpeed: 1.6, popDuration: 1.6, proneReach: 900,
  proneHand: 160, proneShift: 0, bodyDragArea: 0.075, overhang: 90,
  targetHeight: 350, trimBias: 0, handleHeight: 850,
  boardLength: 1800, boardWidth: 640, boardThickness: 125, boardVolume: 0,
  ...FRONT_WINGS.code.geometry, frontProfile: 'cruise', frontIncidence: 1,
  tailArea: 330, tailSpan: 450, tailShape: 'taper', tailProfile: 'symmetric', tailIncidence: -2,
  mastLength: DEFAULTS.mastLen, foilMastChord: 120, mastProfile: 'standard', mastX: -140,
  fuselage: 700, fuselageD: 28, frontOffset: 310,
};

export const PROFILES = {
  cruise: { name: 'Cambered · 13%', thickness: 0.13, zero: -2, stall: 13, cd: 0.014 },
  fast: { name: 'Thin · 9%', thickness: 0.09, zero: -1, stall: 10, cd: 0.009 },
  symmetric: { name: 'Symmetric · 11%', thickness: 0.11, zero: 0, stall: 12, cd: 0.012 },
};
export const MASTS = {
  slim: { name: 'Slim · 10%', thickness: 0.1, cd: 0.009 },
  standard: { name: 'Standard · 14%', thickness: 0.14, cd: 0.012 },
  thick: { name: 'Thick · 18%', thickness: 0.18, cd: 0.017 },
};
export const SHAPES = {
  ellipse: { name: 'Elliptical', efficiency: 0.93, root: 4 / Math.PI },
  taper: { name: 'Tapered · 40% tip', efficiency: 0.87, root: 1 / 0.7 },
  broad: { name: 'Broad · 66% tip', efficiency: 0.84, root: 180 * 1150 / 171300 },
  straight: { name: 'Rectangular', efficiency: 0.78, root: 1 },
};

export function wingGeometry(cfg, key) {
  const area = cfg[key + 'Area'] / 1e4, span = cfg[key + 'Span'] / 1000;
  const shape = cfg[key + 'Shape'], profile = PROFILES[cfg[key + 'Profile']];
  const ar = span ** 2 / area, chord = area / span;
  const e = SHAPES[shape].efficiency;
  return {
    shape, profile, area, span, ar, chord, root: chord * SHAPES[shape].root,
    incidence: cfg[key + 'Incidence'] * rad, slope: 2 * Math.PI / (1 + 2 / (ar * e)),
    induced: 1 / (Math.PI * ar * e),
    x: (cfg.mastX + cfg.frontOffset - (key === 'tail' ? cfg.fuselage : 0)) / 1000,
  };
}

function arm(body, x, z, vx = 0, y = 0, vz = 0, vy = 0) {
  const c = Math.cos(body.pitch), s = Math.sin(body.pitch);
  const cr = Math.cos(body.roll ?? 0), sr = Math.sin(body.roll ?? 0);
  const dy = y * cr - z * sr, up = y * sr + z * cr;
  const dx = x * c - up * s, dz = x * s + up * c;
  const heading = body.heading ?? 0, ch = Math.cos(heading), sh = Math.sin(heading);
  const u = body.speed - dz * body.rate + vx * c - dy * (body.yawRate ?? 0) - s * (dy * (body.rollRate ?? 0) + vz * cr + vy * sr);
  const v = (body.sway ?? 0) + dx * (body.yawRate ?? 0) - up * (body.rollRate ?? 0) - vz * sr + vy * cr;
  return { dx, dy, dz, heading, v, x: body.x + dx * ch - dy * sh, y: (body.y ?? 0) + dx * sh + dy * ch, z: body.z + dz,
    u, vx: u * ch - v * sh, vy: u * sh + v * ch, w: body.vz + dx * body.rate + vx * s + c * (dy * (body.rollRate ?? 0) + vz * cr + vy * sr) };
}

export function ropeLoad(eye, hand, cfg, released) {
  const dx = eye.x - hand.x, dz = eye.z - hand.z;
  const dy = (eye.y ?? 0) - (hand.y ?? 0);
  const length = Math.hypot(dx, dz, dy), extension = length - cfg.ropeLen / 1000;
  const ux = dx / (length || 1), uz = dz / (length || 1);
  const uy = dy / (length || 1);
  const rate = ((eye.vx ?? eye.u) - (hand.vx ?? hand.u)) * ux + (eye.w - hand.w) * uz
    + ((eye.vy ?? 0) - (hand.vy ?? 0)) * uy;
  const tension = released || extension <= 0 ? 0 : Math.max(0, cfg.stiffness * extension + cfg.lineDamping * rate);
  const worldX = tension * ux, worldY = tension * uy, fz = tension * uz;
  const along = a => worldX * Math.cos(a) + worldY * Math.sin(a);
  const across = a => worldY * Math.cos(a) - worldX * Math.sin(a);
  const fx = along(hand.heading ?? 0), craftFx = along(eye.heading ?? 0);
  return { eye, hand, length, tension, extension, worldX, worldY, fx, fz, fy: across(hand.heading ?? 0),
    angle: Math.atan2(-dz, Math.hypot(dx, dy)),
    craftFx, craftFy: across(eye.heading ?? 0),
    craftMoment: eye.dz * craftFx - eye.dx * fz, riderMoment: hand.dx * fz - hand.dz * fx };
}

export function wingLoad(wing, point, pitch, rho) {
  const { profile, chord, area } = wing;
  const speed = Math.hypot(point.u, point.w);
  const angle = pitch + wing.incidence - profile.zero * rad - Math.atan2(point.w, Math.max(0, point.u));
  const limit = profile.stall * rad, excess = Math.max(0, Math.abs(angle) - limit);
  const attached = wing.slope * clamp(angle, -limit, limit);
  const cl = point.u < 0 ? 0 : attached * Math.exp(-4 * excess);
  // Retain drag at stall and add separated-flow drag as lift falls away.
  const cd = profile.cd + wing.induced * attached ** 2 + 1.1 * Math.sin(Math.min(excess, Math.PI / 2)) ** 2;
  const depth = -point.z, support = clamp(depth / chord, 0, 1);
  const force = 0.5 * rho * area * speed * support;
  return { depth, support, angle: angle / rad, stalled: excess > 0 && speed > 0.1,
    fx: -force * (cd * point.u + cl * point.w), fz: force * (cl * point.u - cd * point.w) };
}

function endpoints(tank) {
  const { p, cgX, cgZ, tow } = tank;
  const { state: b, fraction, cgHeight, cfg } = tow;
  const eye = p.beater ? { x: 0, z: p.thickness } : towEye(p);
  const mount = y => arm(tank.state, eye.x / 1000 - cgX, eye.z / 1000 - cgZ, 0, y - (tank.handling?.cgY ?? 0));
  const attachment = mount((cfg.eyeOffset ?? 0) / 1000);
  if (cfg.eyeOffset) attachment.centre = mount(0);
  return {
    eye: attachment,
    hand: arm(b, tow.reach + (1 - fraction) * b.shift, tow.handHeight - cgHeight,
      tow.reachRate + (1 - fraction) * b.shiftRate, tow.gripY, tow.handRate - tow.cgRate, tow.gripRate),
  };
}

// Approximate exposed limbs below the deck edges and the trunk above it.
// The volumes are separate from the board; neither can displace water twice.
function immersedBody(cfg, waterAboveDeck, rise, knees = 0) {
  const legs = clamp((waterAboveDeck + (1 - knees) * cfg.overhang / 1000) / 0.18, 0, 1);
  const trunk = clamp(waterAboveDeck / 0.24, 0, 1);
  return (0.22 * legs + 0.78 * trunk) * (1 - rise);
}

function posture(tow, dt) {
  const { cfg, height, fraction, length, progress } = tow;
  const rise = tow.stages ? .39 * tow.knees + .19 * tow.squat + .42 * tow.stand : progress * progress * (3 - 2 * progress);
  const blend = (a, b) => a + (b - a) * rise;
  const scale = (cfg.riderHeight ?? 1810) / 1810;
  const riderHeight = height + scale * blend(0.14, cfg.launch === 'prone' ? 0.76 : 0.56);
  const cg = fraction * riderHeight - (1 - fraction) * 0.1;
  const bearing = tow.rope && tow.stages ? Math.atan2(tow.rope.eye.y - tow.state.y, tow.rope.eye.x - tow.state.x) - tow.state.heading : 0;
  if (!tow.released) tow.gripDirection = Math.sin(bearing);
  const side = tow.gripDirection * rise;
  const gripY = scale * .5 * side;
  const reach = scale * blend(cfg.proneReach / 1000, tow.stages ? .61 - .26 * side ** 2 : .46);
  const hand = blend(height + cfg.proneHand / 1000, cfg.handleHeight / 1000);
  tow.cgRate = dt ? (cg - tow.cgHeight) / dt : 0;
  tow.reachRate = dt ? (reach - tow.reach) / dt : 0;
  tow.handRate = dt ? (hand - tow.handHeight) / dt : 0;
  tow.gripRate = dt ? (gripY - tow.gripY) / dt : 0;
  tow.gripY = gripY;
  tow.cgHeight = cg;
  tow.reach = reach;
  tow.handHeight = hand;
  tow.rise = rise;
  tow.airArea = blend(0.17, 0.45);
  tow.airHeight = height + blend(0.18, 0.85);
  tow.inertia = cfg.riderMass * ((scale * blend(0.48, 0.4)) ** 2 + (riderHeight - cg) ** 2)
    + cfg.gearMass * (length ** 2 / 12 + (cg + 0.1) ** 2);
}

export function startTow(tank) {
  const cfg = tank.settings, mass = cfg.riderMass + cfg.gearMass;
  const length = cfg.boardLength / 1000, width = cfg.boardWidth / 1000, height = cfg.boardThickness / 1000;
  const shaped = cfg.boardVolume ? riderBoard(cfg) : null;
  const mountZ = shaped ? mastMount(cfg, MASTS[cfg.mastProfile].thickness) : 0;
  const area = shaped?.area ?? Math.PI * length * width / 4, prone = cfg.launch === 'prone';
  let draft = mass / (tank.p.water * area);
  if (prone) {
    let lo = 0, hi = height + 0.24;
    const displaced = d => shaped ? shaped.strips.reduce((sum, strip) =>
      sum + submergedArea(strip, clamp(d - strip.rocker, 0, strip.thick)), 0) : area * Math.min(height, d);
    const supported = d => tank.p.water * (displaced(d)
      + cfg.riderMass / 1000 * immersedBody(cfg, d - height, 0));
    if (supported(hi) < mass) throw new RangeError('Board and rider cannot float this load. Increase board volume.');
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (supported(mid) < mass) lo = mid;
      else hi = mid;
    }
    draft = (lo + hi) / 2;
  } else if (shaped) throw new RangeError('The Swell launch requires a prone start.');
  else if (draft >= height) throw new RangeError('Board cannot float this load crouched. Increase volume or try prone.');
  if (cfg.frontOffset >= cfg.fuselage) throw new RangeError('The mast must lie between the wings.');
  const fraction = cfg.riderMass / mass;
  const state = { x: 0, speed: 0, vz: 0, pitch: 0, rate: 0, shift: prone ? cfg.proneShift / 1000 : 0, shiftRate: 0 };
  if (tank.handling) initMotion(state);
  // Equal x strips of the elliptical waterplane, normalized to its exact area.
  const strips = shaped?.strips ?? Array.from({ length: 40 }, (_, i) => {
    const u = (i + 0.5) / 20 - 1;
    return { x: u * length / 2, area: Math.sqrt(1 - u * u) };
  });
  const sum = strips.reduce((a, b) => a + b.area, 0);
  for (const strip of strips) strip.area *= area / sum;
  tank.tow = { cfg, mass, fraction, area, length, height, strips, state, density: tank.p.water, progress: prone ? 0 : 1,
    stages: !!shaped, knees: 0, squat: 0, stand: 0, support: 0, dynamic: 0, unsupported: 0, trimShift: 0,
    pitchInput: 0, pressure: 0,
    popAt: null, stoodAt: null, aborted: false,
    mast: cfg.mastLength / 1000, mountZ, front: wingGeometry(cfg, 'front'), tail: wingGeometry(cfg, 'tail'),
    released: false, flight: 0, longest: 0, liftOff: null, peak: 0 };
  posture(tank.tow, 0);
  if (shaped) tank.tow.inertia += cfg.gearMass * fraction * state.shift ** 2;
  state.z = tank.tow.cgHeight - draft;
  const { eye, hand } = endpoints(tank);
  const reach = (cfg.ropeLen - cfg.slack) / 1000;
  if (tank.handling) state.y = eye.y - hand.y;
  if (reach <= Math.abs(eye.z - hand.z)) throw new RangeError('Increase line length or reduce initial slack.');
  state.x = eye.x - hand.x - Math.sqrt(reach ** 2 - (eye.z - hand.z) ** 2);
}

export function coupleTow(tank, dt) {
  const { tow, forces, p } = tank;
  const { cfg, state: b, mass, inertia, fraction, cgHeight, mast } = tow;
  const { eye, hand } = endpoints(tank);
  if (cfg.releaseAt && tank.state.time >= cfg.releaseAt) tow.released = true;
  if (tow.released) tow.releasedAt ??= tank.state.time;
  const rope = tow.rope = ropeLoad(eye, hand, cfg, tow.released);
  forces.ax -= rope.craftFx / tank.model.mass;
  forces.az -= rope.fz / tank.model.mass;
  forces.moment += rope.craftMoment;
  forces.angular = forces.moment / tank.inertia;
  const rho = p.water, weight = g * mass;
  let fx = rope.fx, fz = rope.fz - weight, moment = rope.riderMoment;
  const point = (x, z) => arm(b, x - fraction * b.shift, z - cgHeight, -fraction * b.shiftRate, 0, -tow.cgRate);
  function apply(at, x, z) {
    fx += x;
    fz += z;
    moment += at.dx * z - at.dz * x;
  }

  const origin = point(0, 0), c = Math.cos(b.pitch), s = Math.sin(b.pitch);
  const sea = waveFrame(tank.handling?.sea, b.x, b.y, tank.state.time, b.heading);
  const surface = at => elevation(sea, at.dx, at.dy);
  const half = tow.length / 2;
  let clearance = tow.stages ? Infinity : Math.min(origin.z - half * s - elevation(sea, origin.dx - half * c, origin.dy),
    origin.z + half * s - elevation(sea, origin.dx + half * c, origin.dy));
  let buoyancy = 0, planing = 0, wet = 0;
  const fr = b.speed / Math.sqrt(g * tow.length);
  const wave = Math.sign(fr) * 0.12 * (fr / 0.55) ** 2 * Math.exp(1 - (fr / 0.55) ** 2);
  for (const strip of tow.strips) {
    const keel = strip.rocker ?? 0;
    const gap = origin.z + strip.x * s + keel * c - elevation(sea, origin.dx + strip.x * c - keel * s, origin.dy);
    clearance = Math.min(clearance, gap);
    const depth = clamp(-gap / c, 0, strip.thick ?? tow.height);
    if (!depth || !strip.area) continue;
    const at = point(strip.x, keel), contact = clamp(depth / 0.015, 0, 1);
    const staticLift = rho * g * submergedArea(strip, depth);
    const qA = 0.5 * rho * strip.area * at.u * Math.abs(at.u) * contact;
    const normal = at.w - verticalFlow(sea, at.dx, at.dy);
    const alpha = clamp(b.pitch - Math.atan2(normal, Math.max(0, at.u)), 0, 0.35);
    const dynamic = Math.max(0, qA) * 0.45 * alpha;
    const damping = -1100 * strip.area / tow.area * contact * normal;
    apply(at, -wave * staticLift - 0.009 * qA - dynamic * Math.tan(Math.max(0, b.pitch)),
      staticLift + dynamic + damping);
    buoyancy += staticLift;
    planing += dynamic;
    wet += contact * strip.area;
  }
  const foilZ = tow.mountZ - mast;
  const wing = geometry => {
    const at = point(geometry.x, foilZ);
    const z = at.z - surface(at);
    const w = at.w - verticalFlow(sea, at.dx, at.dy, Math.max(0, -z));
    // Resolve flow in the banked foil section, not the vertical plane.
    // Redirecting lift without rotating the velocity can do spurious work.
    const cr = Math.cos(b.roll ?? 0), sr = Math.sin(b.roll ?? 0);
    const load = wingLoad(geometry, { ...at, z, w: w * cr - at.v * sr }, b.pitch, rho);
    load.point = at;
    load.fy = -load.fz * sr;
    load.fz *= cr;
    apply(at, load.fx, load.fz);
    return load;
  };
  const front = wing(tow.front), tail = wing(tow.tail);
  const mx = cfg.mastX / 1000, bottom = point(mx, foilZ);
  const wetMast = clamp((surface(bottom) - bottom.z) / (c * (tow.stages ? Math.cos(b.roll ?? 0) : 1)), 0, mast);
  const q = 0.5 * rho * b.speed * Math.abs(b.speed), diameter = cfg.fuselageD / 1000;
  const mastDrag = q * wetMast * cfg.foilMastChord / 1000 * MASTS[cfg.mastProfile].cd;
  apply(point(mx, foilZ + wetMast / 2), -mastDrag, 0);
  const fus = point((tow.front.x + tow.tail.x) / 2, foilZ);
  const fusArea = Math.PI * diameter * (0.006 * cfg.fuselage / 1000 + 0.12 * diameter / 4);
  apply(fus, -q * fusArea * clamp(0.5 + (surface(fus) - fus.z) / diameter, 0, 1), 0);
  // A submerged low-volume board has no waterplane of its own. Resolve
  // fore and aft body immersion to retain the prone rider's restoring moment.
  let immersed = 0, bodySupport = 0, bodyDrag = 0;
  for (const side of tow.stages ? [-1, 1] : [0]) {
    const body = point(b.shift + side * .32 * (1 - tow.rise), tow.height);
    const water = surface(body) - body.z;
    const part = (immersedBody(cfg, water, tow.rise, tow.knees) + (tow.stages ? tow.rise * clamp(water / 1.5, 0, 1) : 0)) / (side ? 2 : 1);
    const support = rho * g * cfg.riderMass / 1000 * part, drag = q * cfg.bodyDragArea * part;
    apply(body, -drag, support);
    immersed += part;
    bodySupport += support;
    bodyDrag += drag;
  }
  apply(point(b.shift, tow.airHeight), -0.5 * 1.2 * tow.airArea * b.speed * Math.abs(b.speed), 0);

  const foil = front.fz + tail.fz;
  const flying = clearance > 0 && foil >= 0.8 * weight && !front.stalled && front.depth > 0;
  tow.flight = flying ? tow.flight + dt : 0;
  tow.sustained = tow.flight >= 2 - 1e-9;
  tow.longest = Math.max(tow.longest, tow.flight);
  if (flying && tow.liftOff === null) tow.liftOff = tank.state.time;
  tow.peak = Math.max(tow.peak, rope.tension);
  tow.loads = { origin, ax: fx / mass, az: fz / mass, angular: moment / inertia,
    clearance, wet, buoyancy, planing, foil, front, tail, flying, bodySupport, bodyDrag, immersed,
    rideHeight: origin.z - surface(origin), wetMast, mastDrag };
  if (tank.handling) riderTurn(tank, dt);
  if (tow.stages && tow.stoodAt != null && tow.loads.rideHeight < -tow.height - .18) {
    throw new RangeError('Standing board deeply submerged. Loss of rider support; fall and remount unresolved.');
  }
}

function smooth(value) {
  const x = clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
}

function stagedLaunch(tow, dt, time) {
  const { cfg, loads, state } = tow;
  const weight = tow.mass * g;
  // Reject single wave/impact spikes; the board must carry a dynamic load
  // and transfer weight off the rider's immersed body before the tuck.
  tow.support += dt / .25 * ((loads.planing + loads.buoyancy + loads.foil) / weight - tow.support);
  tow.dynamic += dt / .25 * (loads.planing / weight - tow.dynamic);
  // A fast pull can transfer the load onto the wing before the earliest tuck.
  if (tow.support <= .65 || state.speed < cfg.popSpeed) tow.planed = false;
  else if (tow.dynamic > .05) tow.planed = true;
  if (tow.popAt == null && !tow.released && time >= cfg.popAfter && tow.rope.tension > 20 && tow.planed) {
    tow.popAt = time;
    tow.aborted = false;
  }
  if (tow.popAt == null) return;
  const duration = cfg.popDuration, tuckEnd = .34 * duration, squatAt = tuckEnd + cfg.kneeTime;
  const springEnd = squatAt + .28 * duration, standAt = springEnd + .55, end = standAt + .38 * duration;
  const sinking = loads.rideHeight < -tow.height && loads.origin.w < 0 && state.pitch < 0;
  const poor = !tow.rope.tension || tow.support < .52 || state.speed < cfg.popSpeed * .6 || (sinking && tow.support < .95);
  tow.unsupported = poor ? tow.unsupported + dt : 0;
  if (tow.released || tow.unsupported > (sinking ? .12 : .35)) tow.aborted = true;
  const t = tow.stageTime ?? 0;
  let next = Math.min(t + dt, end);
  if (tow.aborted) {
    // Return via the same poses without waiting in the squat or knee holds.
    next = Math.max(0, t - dt);
    if (next <= standAt) next = Math.min(next, springEnd);
    if (next <= squatAt) next = Math.min(next, tuckEnd);
  } else {
    if (t <= squatAt && tow.support < .85) next = Math.min(next, squatAt);
    if (t <= standAt && (sinking || tow.support < .9 || Math.abs(state.rate) > .4)) next = Math.min(next, standAt);
  }
  tow.stageTime = next;
  tow.progress = next / end;
  tow.knees = smooth(next / tuckEnd);
  tow.squat = smooth((next - squatAt) / (.28 * duration));
  tow.stand = smooth((next - standAt) / (.38 * duration));
  if (next >= end) tow.stoodAt = time + dt;
  if (!next && tow.aborted && !tow.released) {
    tow.popAt = null;
    tow.planed = false;
    tow.unsupported = 0;
  }
}

function launchBalance(tow, dt, limit, foilTrim) {
  const { state: b, cfg, loads, front, rope, pressure } = tow;
  const weight = tow.mass * g;
  const moving = clamp(b.speed / 2, 0, 1);
  const approach = smooth((b.speed - 2) / 2);
  // Aim for a skimming board. As support fades, unload the nose before
  // immersion adds drag below the CG and the foil loses positive incidence.
  const incidence = 1.6 * weight / (tow.density * front.area * front.slope * Math.max(1, b.speed ** 2))
    + front.profile.zero * rad - front.incidence;
  const deficit = clamp(1 - tow.support, 0, .3);
  // Ease forward near emergence; preload aft as the raised grip loads the nose.
  const emergence = Math.max(0, loads.rideHeight + .5 * tow.height);
  const skim = clamp(incidence - .85 * (loads.rideHeight + .75 * tow.height) - .25 * loads.origin.w
    + approach * (.15 * deficit - emergence + .04 * tow.stand), -7 * rad, 7 * rad);
  const error = b.pitch - skim;
  tow.trimShift = clamp(tow.trimShift + dt * (error * 1.5 * (1 - approach) * moving * (1 - Math.abs(pressure))
    - approach * tow.trimShift * 3), -.14, .14);
  const authority = Math.max(tow.rise, moving);
  const centre = ((1 - tow.rise) * cfg.proneShift + tow.rise * cfg.stance) / 1000;
  const submerged = smooth(-loads.rideHeight / tow.height);
  const correction = tow.trimShift + 1.8 * error + .45 * b.rate + approach * submerged * rope.riderMoment / weight + .8 * foilTrim;
  // Leave some travel for a deliberate shift even at maximum assist.
  const shift = authority * clamp(correction, -.85 * limit, .85 * limit);
  return centre + clamp(shift - pressure * (.055 + .035 * tow.rise), -limit, limit);
}

export function advanceRider(tow, dt, sea, time, pitch = 0) {
  const { state: b, loads, cfg } = tow;
  if (tow.stages && tow.stoodAt === null) stagedLaunch(tow, dt, time);
  else if (cfg.launch === 'prone' && tow.stoodAt === null) {
    const supported = (loads.buoyancy + loads.planing + loads.foil) / (tow.mass * g);
    if (tow.popAt === null && !tow.released && time >= cfg.popAfter && b.speed >= cfg.popSpeed
      && tow.rope.tension > 20 && supported >= 0.9) {
      tow.popAt = time;
    }
    if (tow.popAt !== null) {
      if (tow.released || b.speed < cfg.popSpeed * 0.6 || supported < 0.65) tow.aborted = true;
      tow.progress = clamp(tow.progress + (tow.aborted ? -1 : 1) * dt / cfg.popDuration, 0, 1);
      if (tow.progress > 1 - 1e-10) {
        tow.progress = 1;
        tow.stoodAt = time + dt;
      }
    }
  }
  const oldInertia = tow.inertia;
  posture(tow, dt);
  // Raise the combined CG through external support, not a position jump.
  // The controller can only move mass; it cannot prescribe lift or height.
  tow.pitchInput = clamp(pitch, -1, 1);
  tow.pressure += (tow.pitchInput - tow.pressure) * dt / .06;
  const heightCorrection = .42 * (cfg.targetHeight / 1000 - loads.origin.z);
  let desired;
  if (tow.stages) {
    // Keep neutral inside both manual endpoints: more stick must not
    // command less pitch when blending from launch to height control.
    const neutral = cfg.pitchAssist ? clamp(heightCorrection, -3 * rad, 6 * rad) : 0;
    desired = cfg.trimBias * rad + neutral * (1 - Math.abs(tow.pressure))
      + (tow.pressure > 0 ? 8 : 4) * tow.pressure * rad - .2 * b.vz;
  } else {
    desired = clamp(cfg.trimBias * rad + heightCorrection - .2 * b.vz, -5 * rad, 10 * rad);
    if (tow.pitchInput) desired = (cfg.trimBias + (tow.pitchInput > 0 ? 8 : 4) * tow.pitchInput) * rad - .2 * b.vz;
    else if (cfg.pitchAssist === false && tow.stoodAt != null) desired = cfg.trimBias * rad;
  }
  const limit = cfg.shiftLimit / 1000;
  // Anticipate the lever change at the target foil load (80% of weight
  // skimming, 100% flying). Only move the rider, never add a trim moment.
  const foilTrim = tow.stages ? (cfg.mastX - TOW.mastX) / 1000 * smooth((b.speed - 2) / 2) / tow.fraction : 0;
  const balance = cfg.stance / 1000 + clamp(foilTrim + 1.8 * (b.pitch - desired) + 0.45 * b.rate, -limit, limit);
  const lift = tow.stages ? (tow.stoodAt == null ? 0 : smooth((time - tow.stoodAt) / .65)) : tow.rise;
  let aim = balance;
  if (lift < 1) {
    const prone = tow.stages ? launchBalance(tow, dt, limit, foilTrim)
      : cfg.proneShift / 1000 - tow.pressure * Math.min(.065, limit);
    aim = (1 - lift) * prone + lift * balance;
  }
  b.shiftRate = clamp((aim - b.shift) / 0.15, -1.2, 1.2);
  b.shift += dt * b.shiftRate;
  if (tow.stages) tow.inertia += cfg.gearMass * tow.fraction * b.shift ** 2;
  const speed = sea ? b.speed + loads.ax * dt : Math.max(0, b.speed + loads.ax * dt);
  if (sea) {
    const next = { speed };
    advanceMotion(b, next, loads, sea, dt);
    Object.assign(b, next);
  } else {
    b.x += (speed + b.speed) * dt / 2;
    b.speed = speed;
  }
  b.vz += loads.az * dt;
  b.rate = (b.rate + loads.angular * dt) * (oldInertia / tow.inertia);
  b.z += b.vz * dt;
  b.pitch += b.rate * dt;
  if (Math.abs(b.pitch) >= Math.PI / 6) {
    throw new RangeError(`Rider pitch limit: 30° nose ${b.pitch < 0 ? 'down' : 'up'}. Balance unresolved. Try ${b.pitch < 0 ? 'more aft' : 'more forward'} weight or ease throttle.`);
  }
  if (!(Number.isFinite(b.pitch) && Math.abs(b.z) < 3 && Number.isFinite(speed))) {
    throw new RangeError('Rider outside the balance model. Check stance, board volume and foil setup.');
  }
}
