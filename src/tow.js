// Second rigid body in the vertical plane. SI in the solver; user dimensions
// are mm, wing areas cm², angles degrees. All foil polars are estimates.
import { clamp, DEFAULTS, towEye } from './geom.js';

const g = 9.81, rad = Math.PI / 180;
export const FRONT_WINGS = {
  code: { name: 'Code Foils 810X', geometry: { frontArea: 810, frontSpan: 814, frontShape: 'ellipse' } },
  axis: { name: 'AXIS PNG 1150', geometry: { frontArea: 1713, frontSpan: 1150, frontShape: 'broad' } },
};
export const TOW = {
  ropeLen: DEFAULTS.ropeLen, slack: 250, stiffness: 1500, lineDamping: 115, releaseAt: 0,
  riderMass: DEFAULTS.riderMass, gearMass: DEFAULTS.gearMass, stance: 0, shiftLimit: 270,
  targetHeight: 350, trimBias: 0, handleHeight: 850,
  boardLength: 1800, boardWidth: 640, boardThickness: 125,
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

function arm(body, x, z, vx = 0) {
  const c = Math.cos(body.pitch), s = Math.sin(body.pitch);
  const dx = x * c - z * s, dz = x * s + z * c;
  return { dx, dz, x: body.x + dx, z: body.z + dz,
    u: body.speed - dz * body.rate + vx * c, w: body.vz + dx * body.rate + vx * s };
}

export function ropeLoad(eye, hand, cfg, released) {
  const dx = eye.x - hand.x, dz = eye.z - hand.z;
  const length = Math.hypot(dx, dz), extension = length - cfg.ropeLen / 1000;
  const ux = dx / (length || 1), uz = dz / (length || 1);
  const rate = (eye.u - hand.u) * ux + (eye.w - hand.w) * uz;
  const tension = released || extension <= 0 ? 0 : Math.max(0, cfg.stiffness * extension + cfg.lineDamping * rate);
  const fx = tension * ux, fz = tension * uz;
  return { eye, hand, length, tension, extension, fx, fz,
    craftMoment: eye.dz * fx - eye.dx * fz, riderMoment: hand.dx * fz - hand.dz * fx };
}

export function wingLoad(wing, point, pitch, rho) {
  const { profile, chord, area } = wing;
  const speed = Math.hypot(point.u, point.w);
  const angle = pitch + wing.incidence - profile.zero * rad - Math.atan2(point.w, Math.max(0, point.u));
  const limit = profile.stall * rad, excess = Math.max(0, Math.abs(angle) - limit);
  const attached = wing.slope * clamp(angle, -limit, limit);
  const cl = attached * Math.exp(-4 * excess);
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
  return {
    eye: arm(tank.state, eye.x / 1000 - cgX, eye.z / 1000 - cgZ),
    hand: arm(b, 0.46 + (1 - fraction) * b.shift, cfg.handleHeight / 1000 - cgHeight, (1 - fraction) * b.shiftRate),
  };
}

export function startTow(tank) {
  const cfg = tank.settings, mass = cfg.riderMass + cfg.gearMass;
  const length = cfg.boardLength / 1000, width = cfg.boardWidth / 1000, height = cfg.boardThickness / 1000;
  const area = Math.PI * length * width / 4, draft = mass / (tank.p.water * area);
  if (draft >= height) throw new Error('Board cannot float this load at rest. Increase board volume or reduce mass.');
  if (cfg.frontOffset >= cfg.fuselage) throw new Error('The mast must lie between the wings.');
  const fraction = cfg.riderMass / mass, cgHeight = fraction * (height + 0.56) - (1 - fraction) * 0.1;
  const inertia = cfg.riderMass * (0.4 ** 2 + (height + 0.56 - cgHeight) ** 2)
    + cfg.gearMass * (length ** 2 / 12 + (cgHeight + 0.1) ** 2);
  const state = { x: 0, z: cgHeight - draft, speed: 0, vz: 0, pitch: 0, rate: 0, shift: 0, shiftRate: 0 };
  // Equal x strips of the elliptical waterplane, normalized to its exact area.
  const strips = Array.from({ length: 40 }, (_, i) => {
    const u = (i + 0.5) / 20 - 1;
    return { x: u * length / 2, area: Math.sqrt(1 - u * u) };
  });
  const sum = strips.reduce((a, b) => a + b.area, 0);
  for (const strip of strips) strip.area *= area / sum;
  tank.tow = { cfg, mass, fraction, cgHeight, inertia, area, length, height, strips, state,
    mast: cfg.mastLength / 1000, front: wingGeometry(cfg, 'front'), tail: wingGeometry(cfg, 'tail'),
    released: false, flight: 0, longest: 0, liftOff: null, peak: 0 };
  const { eye, hand } = endpoints(tank);
  const reach = (cfg.ropeLen - cfg.slack) / 1000;
  if (reach <= Math.abs(eye.z - hand.z)) throw new Error('Increase line length or reduce initial slack.');
  state.x = eye.x - hand.x - Math.sqrt(reach ** 2 - (eye.z - hand.z) ** 2);
}

export function coupleTow(tank, dt) {
  const { tow, forces, p } = tank;
  const { cfg, state: b, mass, inertia, fraction, cgHeight, mast } = tow;
  const { eye, hand } = endpoints(tank);
  if (cfg.releaseAt && tank.state.time >= cfg.releaseAt) tow.released = true;
  if (tow.released) tow.releasedAt ??= tank.state.time;
  const rope = tow.rope = ropeLoad(eye, hand, cfg, tow.released);
  forces.ax -= rope.fx / tank.model.mass;
  forces.az -= rope.fz / tank.model.mass;
  forces.moment += rope.craftMoment;
  forces.angular = forces.moment / tank.inertia;
  const rho = p.water, weight = g * mass;
  let fx = rope.fx, fz = rope.fz - weight, moment = rope.riderMoment;
  const point = (x, z) => arm(b, x - fraction * b.shift, z - cgHeight, -fraction * b.shiftRate);
  function apply(at, x, z) {
    fx += x;
    fz += z;
    moment += at.dx * z - at.dz * x;
  }

  const origin = point(0, 0), c = Math.cos(b.pitch), s = Math.sin(b.pitch);
  const clearance = origin.z - Math.abs(s) * tow.length / 2;
  let buoyancy = 0, planing = 0, wet = 0;
  const fr = b.speed / Math.sqrt(g * tow.length);
  const wave = 0.12 * (fr / 0.55) ** 2 * Math.exp(1 - (fr / 0.55) ** 2);
  for (const strip of tow.strips) {
    const depth = clamp(-(origin.z + strip.x * s) / c, 0, tow.height);
    if (!depth) continue;
    const at = point(strip.x, 0), contact = clamp(depth / 0.015, 0, 1);
    const staticLift = rho * g * strip.area * depth;
    const qA = 0.5 * rho * strip.area * Math.max(0, at.u) ** 2 * contact;
    const alpha = clamp(b.pitch - Math.atan2(at.w, Math.max(0, at.u)), 0, 0.35);
    const dynamic = qA * 0.45 * alpha;
    const damping = -1100 * strip.area / tow.area * contact * at.w;
    apply(at, -wave * staticLift - 0.009 * qA - dynamic * Math.tan(Math.max(0, b.pitch)),
      staticLift + dynamic + damping);
    buoyancy += staticLift;
    planing += dynamic;
    wet += contact * strip.area;
  }
  const wing = geometry => {
    const at = point(geometry.x, -mast);
    const load = wingLoad(geometry, at, b.pitch, rho);
    apply(at, load.fx, load.fz);
    return load;
  };
  const front = wing(tow.front), tail = wing(tow.tail);
  const mx = cfg.mastX / 1000, wetMast = clamp(-point(mx, -mast).z / c, 0, mast);
  const q = 0.5 * rho * b.speed ** 2, diameter = cfg.fuselageD / 1000;
  apply(point(mx, -mast + wetMast / 2), -q * wetMast * cfg.foilMastChord / 1000 * MASTS[cfg.mastProfile].cd, 0);
  const fus = point((tow.front.x + tow.tail.x) / 2, -mast);
  const fusArea = Math.PI * diameter * (0.006 * cfg.fuselage / 1000 + 0.12 * diameter / 4);
  apply(fus, -q * fusArea * clamp(0.5 - fus.z / diameter, 0, 1), 0);
  apply(point(b.shift, tow.height + 0.85), -0.5 * 1.2 * 0.45 * b.speed ** 2, 0);

  const foil = front.fz + tail.fz;
  const flying = clearance > 0 && foil >= 0.8 * weight && !front.stalled && front.depth > 0;
  tow.flight = flying ? tow.flight + dt : 0;
  tow.sustained = tow.flight >= 2 - 1e-9;
  tow.longest = Math.max(tow.longest, tow.flight);
  if (flying && tow.liftOff === null) tow.liftOff = tank.state.time;
  tow.peak = Math.max(tow.peak, rope.tension);
  tow.loads = { origin, ax: fx / mass, az: fz / mass, angular: moment / inertia,
    clearance, wet, buoyancy, planing, foil, front, tail, flying };
}

export function advanceRider(tow, dt) {
  const { state: b, loads, cfg } = tow;
  // A crouched rider moves aft to raise the nose and forward to lower it.
  // The controller can only move mass; it cannot prescribe lift or height.
  const desired = clamp(cfg.trimBias * rad + 0.42 * (cfg.targetHeight / 1000 - loads.origin.z) - 0.2 * b.vz,
    -5 * rad, 10 * rad);
  const limit = cfg.shiftLimit / 1000;
  const aim = cfg.stance / 1000 + clamp(1.8 * (b.pitch - desired) + 0.45 * b.rate, -limit, limit);
  b.shiftRate = clamp((aim - b.shift) / 0.15, -1.2, 1.2);
  b.shift += dt * b.shiftRate;
  const speed = Math.max(0, b.speed + loads.ax * dt);
  b.x += (speed + b.speed) * dt / 2;
  b.speed = speed;
  b.vz += loads.az * dt;
  b.rate += loads.angular * dt;
  b.z += b.vz * dt;
  b.pitch += b.rate * dt;
  if (!(Math.abs(b.pitch) < Math.PI / 6 && Math.abs(b.z) < 3 && Number.isFinite(speed))) {
    throw new Error('Rider outside the balance model. Check stance, board volume and foil setup.');
  }
}
