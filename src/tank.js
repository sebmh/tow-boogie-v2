// SI, CG relative to mean water, positive pitch = bow up.
import { appendageParts, bottomZ, buildCraft, clamp, sampleXs, section } from './geom.js';
import { DRIVE, V1_DRIVE, drivePoint, submergedFraction } from './propulsion.js';
import { buildBeater } from './beater.js';
import { TOW, startTow, coupleTow, advanceRider } from './tow.js';
import { HANDLING, advanceManual, advanceMotion, elevation, handlingLoads, startHandling, throttleAt, waveFrame } from './handling.js';
import { heeledImmersion, orientation } from './rails.js';
import { verticalFlow } from './lake.js';
import { SWELL_RIDER } from './rider-board.js';

const G = 9.81, DEG = 180 / Math.PI;
export const HZ = 240;
export const TESTS = {
  float: { duration: 6, drop: 80 },
  resistance: { duration: 18, topSpeed: 6 },
  acceleration: { duration: 12, ramp: 4, throttle: 80, ...DRIVE },
  tow: { duration: 20, ramp: 6, throttle: 75, ...TOW },
  handling: { duration: 20, ramp: 6, throttle: 75, ...TOW, ...HANDLING },
  manual: { duration: 180, ...TOW, ...SWELL_RIDER, ...HANDLING, pitchAssist: true,
    kneeTime: 1.4, lake: false, lakeStrength: 50, hardCarve: true },
};

function strips(p) {
  const xs = sampleXs(p, 10);
  return xs.slice(1).map((end, i) => {
    const start = xs[i], mid = (start + end) / 2;
    const { b, t, r, D, c = 0, fz = D } = section(p, mid);
    const slope = (t - b) / (D - r);
    const r0 = bottomZ(p, start), r1 = bottomZ(p, end);
    return {
      x: mid / 1000, dx: (end - start) / 1000, r: r / 1000, width: 2 * b / 1000,
      height: (D - r) / 1000, floor: (fz - r) / 1000, cut: 2 * c / 1000,
      slope, side: Math.hypot(1, slope), bottom: Math.hypot(1, (r1 - r0) / (end - start)),
      r0: r0 / 1000, r1: r1 / 1000,
    };
  });
}

function immersion(tank, state, sin, cos, sea) {
  if (tank.handling && (state.roll || tank.handling.cgY || sea || tank.settings.sealedBox)) return heeledImmersion(tank, state, sea);
  const { cgX, cgZ } = tank;
  const h = cgZ + (cgX * sin - state.z) / cos, m = -sin / cos;
  let volume = 0, moment = 0, wetted = 0, footprint = 0, aft = Infinity, fore = 0;
  for (const s of tank.strips) {
    const a = s.x - s.dx / 2, b = s.x + s.dx / 2;
    const level = h + elevation(sea, (s.x - cgX) * cos - (s.r - cgZ) * sin) / cos;
    const d0 = level + a * m - s.r0, d1 = level + b * m - s.r1;
    if (d0 <= 0 && d1 <= 0) continue;
    // Interpolate entry/exit within the strip so the wetted patch moves continuously.
    const lo = d0 < 0 ? a + s.dx * d0 / (d0 - d1) : a;
    const hi = d1 < 0 ? a + s.dx * d0 / (d0 - d1) : b;
    aft = Math.min(aft, lo);
    fore = Math.max(fore, hi);
    const dx = hi - lo, x = (lo + hi) / 2;
    const keel = s.r + (x - s.x) * (s.r1 - s.r0) / s.dx;
    const depth = clamp(level + m * x - keel, 0, s.height);
    // Integral of section width w(u) = width + 2*slope*u, minus the open channel.
    const notch = Math.max(0, depth - s.floor);
    const area = (s.width + s.slope * depth) * depth - s.cut * notch;
    const mz = (s.width / 2 + 2 * s.slope * depth / 3) * depth ** 2 - s.cut * notch * (s.floor + notch / 2);
    volume += dx * area;
    moment += dx * ((x - cgX) * cos * area - sin * ((keel - cgZ) * area + mz));
    footprint += dx * s.width;
    wetted += dx * (s.width * s.bottom + 2 * s.side * depth + (notch > 0 ? s.cut + 2 * notch : 0));
  }
  return { volume, rollArm: 0, pressureY: 0, arm: volume ? moment / volume : 0, wetted, footprint, aft, length: Math.max(0, fore - aft) };
}

function evaluate(tank, state, dt = 0) {
  const { p, model, cgX, cgZ, inertia, test, settings } = tank;
  const { speed, pitch, time } = state;
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const sea = waveFrame(tank.handling?.sea, state.x, state.y, time, state.heading);
  const wet = immersion(tank, state, s, c, sea);
  const { length, footprint, volume, wetted } = wet;
  const weight = model.mass * G, buoyancy = p.water * G * volume;
  const q = 0.5 * p.water * speed ** 2, fr = speed / Math.sqrt(G * p.L / 1000);
  const beam = length ? footprint / length : 0;
  const rocker = (x) => bottomZ(p, x * 1000) / 1000;
  const rise = length ? rocker(wet.aft + length) - rocker(wet.aft) : 0;
  const cp = length ? wet.aft + 0.75 * length : cgX;
  const rx = (x, z) => (x - cgX) * c - (z - cgZ) * s;
  const rz = (x, z) => (x - cgX) * s + (z - cgZ) * c;
  const pressureArm = rx(cp, rocker(cp));
  const angle = pitch + Math.atan2(rise, length);
  const heave = state.vz - verticalFlow(sea);
  const normalSpeed = heave + state.rate * pressureArm;
  const incidence = Math.max(0, angle - Math.atan2(normalSpeed, speed));
  // Only the velocity-dependent Savitsky term. The actual immersed volume already
  // supplies static support. Fade in over length Froude 0.3..1; see README.
  const u = clamp((fr - 0.3) / 0.7, 0, 1);
  const lift = u * u * (3 - 2 * u) * q * 0.012 * (incidence * DEG) ** 1.1 * beam ** 1.5 * Math.sqrt(length)
    * Math.max(0, Math.cos(state.roll ?? 0)) ** 1.5;
  const pressureDrag = lift * Math.tan(Math.max(0, angle));
  const re = Math.max(1e5, Math.abs(speed) * length / 1e-6);
  const direction = speed < 0 ? -1 : 1;
  const friction = direction * q * wetted * (0.075 / (Math.log10(re) - 2) ** 2 + 0.0004);
  const wave = direction * 0.12 * buoyancy * (fr / 0.55) ** 2 * Math.exp(1 - (fr / 0.55) ** 2);
  const powered = test === 'acceleration' || test === 'tow' || !!tank.handling;
  const throttle = powered ? throttleAt(tank, time) : 0;
  const propX = p.propX / 1000, propZ = -p.shaftDepth / 1000;
  const rotate = tank.handling && orientation(state);
  const tilt = p.thrustDeg / DEG, yaw = (settings.podYaw ?? 0) / DEG;
  const prop = rotate && rotate(propX - cgX, -tank.handling.cgY, propZ - cgZ);
  const propArm = prop?.x ?? rx(propX, propZ), propHeight = prop?.z ?? rz(propX, propZ), propY = prop?.y ?? 0;
  const shaft = rotate && rotate(Math.cos(tilt) * Math.cos(yaw), Math.cos(tilt) * Math.sin(yaw), Math.sin(tilt));
  const axis = shaft ? Math.asin(shaft.z) : pitch + tilt;
  const ux = shaft?.x ?? Math.cos(axis), uz = shaft?.z ?? Math.sin(axis);
  const axialFlow = (speed - state.rate * propHeight - (state.yawRate ?? 0) * propY) * ux
    + (heave + state.rate * propArm + (state.rollRate ?? 0) * propY) * uz
    + (shaft ? (state.sway + state.yawRate * propArm - state.rollRate * propHeight) * shaft.y : 0);
  const lead = model.mast.fairing.le / 1000;
  const leadPoint = rotate?.(lead - cgX, -tank.handling.cgY, rocker(lead) - cgZ);
  const drive = powered ? drivePoint(p, settings, {
    throttle, inflow: Math.max(0, axialFlow), depth: elevation(sea, propArm, propY) - state.z - propHeight, axis, usedAh: state.usedAh,
    mastGap: state.z + (leadPoint?.z ?? rz(lead, rocker(lead))) - elevation(sea, leadPoint?.x ?? rx(lead, rocker(lead)), leadPoint?.y),
  }) : null;
  const thrust = drive ? drive.thrust : 0;
  const thrustX = thrust * ux, thrustZ = thrust * uz;
  const driveMoment = propArm * thrustZ - propHeight * thrustX;

  // The drive produces gross thrust. Count each appendage here only, scaled
  // by its own submerged fraction and acting at its own height.
  const app = tank.bareHull ? { pod: 0, strut: 0, rudder: 0 } : appendageParts(p, Math.abs(speed), model.mast);
  const density = direction * p.water / 1000;
  const podHeight = propHeight + (20 + p.podLen / 2) / 1000 * Math.sin(axis);
  const podDrag = density * app.pod * submergedFraction(elevation(sea, propArm, propY) - state.z - podHeight, p.podD / 2000);
  // Clip each tilted span between its two local water depths. Keep the
  // centroid of the wet portion, not a fixed upright half-depth lever.
  function blade(x, top, span) {
    const at = depth => rotate ? rotate(x - cgX, -tank.handling.cgY, top - depth - cgZ)
      : { x: rx(x, top - depth), y: 0, z: rz(x, top - depth) };
    const depth = pos => elevation(sea, pos.x, pos.y) - state.z - pos.z;
    const d0 = depth(at(0)), d1 = depth(at(span));
    const wet = d0 >= 0 && d1 >= 0 ? 1 : d0 <= 0 && d1 <= 0 ? 0 : Math.max(d0, d1) / Math.abs(d1 - d0);
    const start = d0 < d1 ? 1 - wet : 0;
    return { ...at((start + wet / 2) * span), wet, start };
  }
  const mast = blade(model.mast.fairing.mid / 1000, model.mast.bot / 1000, model.mast.span / 1000);
  const rudder = p.beater ? { wet: 0, z: 0, y: 0 } :
    blade((model.rudder.le - 0.25 * p.rudderChord) / 1000, -0.003, p.rudderDepth / 1000);
  const mastDrag = density * app.strut * mast.wet;
  const rudderDrag = density * app.rudder * rudder.wet;
  const drag = friction + wave + pressureDrag + podDrag + mastDrag + rudderDrag;
  const dragMoment = pressureDrag * rz(cp, rocker(cp)) + (wave + friction) * rz(cgX, 0) +
    podDrag * podHeight + mastDrag * mast.z + rudderDrag * rudder.z;
  const contact = clamp(footprint / (p.L * p.widest * 1e-6 * 0.4), 0, 1);
  const transit = Math.abs(speed) / (p.L / 1000);
  const damping = -contact * model.mass * (15 + 3 * transit) * heave;
  const moment = buoyancy * wet.arm + lift * pressureArm + dragMoment + driveMoment - contact * inertia * (18 + 5 * transit) * state.rate;
  const vertical = buoyancy + lift + thrustZ + damping - weight;
  tank.forces = {
    drag, lift, buoyancy, thrustX, thrustZ, throttle, weight, wetted, damping, moment, driveMoment,
    buoyancyArm: wet.arm, pressureArm, dragHeight: drag ? dragMoment / drag : 0,
    propArm, propHeight, propY, axialFlow, shaft, thrustY: thrust * (shaft?.y ?? 0), drive, podDrag, mastDrag, rudderDrag,
    az: vertical / model.mass, angular: moment / inertia,
    ax: test === 'resistance' ? (time % 3 < 1 && time < settings.duration ? settings.topSpeed / 6 : 0)
      : (thrustX - drag) / model.mass,
  };
  if (tank.tow) coupleTow(tank, dt);
  if (tank.handling) handlingLoads(tank, wet, sea, rudder, mast, dt, rotate);
}

export function createTank(p, test, overrides = {}) {
  const model = p.beater ? buildBeater(p) : buildCraft(p);
  if (!model.float.ok) throw new RangeError('No static float solution. Check hull volume and loading.');
  const cgX = model.lcg / 1000, cgZ = model.zcg / 1000;
  const inertia = model.items.reduce((sum, item) => {
    const { kg, x, z, length = 0, height = 0 } = item;
    return sum + kg * ((x - model.lcg) ** 2 + (z - model.zcg) ** 2 + (length ** 2 + height ** 2) / 12) / 1e6;
  }, 0);
  const tank = { p, model, cgX, cgZ, inertia, strips: strips(p) };
  resetTank(tank, test, overrides);
  return tank;
}

export function resetTank(tank, test, overrides = {}) {
  const { cgX, cgZ, model } = tank;
  const handling = test === 'handling' || test === 'manual';
  const powered = test === 'acceleration' || test === 'tow' || handling;
  const drive = tank.p.beater ? V1_DRIVE : DRIVE;
  const settings = { ...TESTS[test], ...(powered ? drive : {}), ...overrides };
  if (handling && (settings.withRider || tank.p.beater || test === 'manual')) settings.helm = 0;
  tank.test = test;
  tank.settings = settings;
  const pitch = -Math.atan(model.float.m);
  const restZ = (cgZ - model.float.h / 1000) * Math.cos(pitch) + cgX * Math.sin(pitch);
  const z = restZ + (test === 'float' ? settings.drop / 1000 : 0);
  tank.state = { tick: 0, time: 0, x: 0, z, pitch, speed: 0, vz: 0, rate: 0, usedAh: 0, energyWh: 0 };
  tank.tow = null;
  tank.handling = null;
  if (handling) startHandling(tank);
  if (test === 'tow' || (tank.handling && settings.withRider)) startTow(tank);
  evaluate(tank, tank.state);
}

export function releaseTow(tank) {
  // A beam reach eases the bank demand nearly to zero. Don't reapply the
  // stored full edge when the line disappears; slew into any glide input.
  if (tank.handling?.manual && !tank.tow.released) tank.handling.manual.bank = 0;
  tank.tow.released = true;
  evaluate(tank, tank.state);
}

// An imposed incident, not an inference from board touchdown or loss of lift.
export function riderFall(tank) {
  if (!tank.handling?.manual || !tank.tow || tank.tow.released) throw new Error('A fall requires an attached manual tow.');
  releaseTow(tank);
  tank.handling.events.fall = tank.state.time;
  tank.tow = null;
  evaluate(tank, tank.state);
}

export function cutThrottle(tank) {
  if (!tank.handling?.manual) throw new Error('Throttle cut requires Manual drive.');
  tank.handling.manual.throttle = 0;
  evaluate(tank, tank.state);
}

// Captive comparison: keep the installed mass/CG, but omit all appendage
// forces, including their pitch moments, throughout the resistance sweep.
export function bareHullReference(p, speed) {
  const tank = createTank(p, 'resistance', { topSpeed: speed });
  tank.bareHull = true;
  for (let i = 0; i < tank.settings.duration * HZ; i++) stepTank(tank);
  const { z, pitch, vz, rate } = tank.state;
  if (Math.abs(vz) > 0.001 || Math.abs(rate) > 0.001) throw new Error('Bare hull has not settled at the requested speed.');
  function captive(cgHeightM, trimDeg) {
    evaluate(tank, { ...tank.state, z: cgHeightM, pitch: trimDeg / DEG, rate: 0, vz: 0 });
    const f = tank.forces;
    return { cgHeightM, trimDeg, resistanceN: f.drag, supportN: f.buoyancy + f.lift, bowUpNm: f.moment };
  }
  return { model: tank.model, cgX: tank.cgX, cgZ: tank.cgZ, equilibrium: captive(z, pitch * DEG), captive };
}

// Fixed-step semi-implicit Euler. The carriage acts through the CG; no pitch constraint.
export function stepTank(tank, input) {
  const { state: a, forces: f, settings } = tank;
  if (a.tick >= settings.duration * HZ) return;
  const tick = a.tick + 1, time = tick / HZ;
  const speed = tank.test === 'resistance'
    ? settings.topSpeed / 6 * (Math.floor(time / 3) + Math.min(1, time % 3))
    : tank.handling ? a.speed + f.ax / HZ : Math.max(0, a.speed + f.ax / HZ);
  const vz = a.vz + f.az / HZ, rate = a.rate + f.angular / HZ;
  const usedAh = f.drive ? Math.min(settings.capacity * settings.charge / 100,
    a.usedAh + f.drive.current / (3600 * HZ)) : 0;
  const state = {
    tick, time, speed, vz, rate, x: a.x + (speed + a.speed) / (2 * HZ),
    usedAh, energyWh: f.drive ? a.energyWh + f.drive.openVoltage * (usedAh - a.usedAh) : 0,
    z: a.z + vz / HZ, pitch: a.pitch + rate / HZ,
  };
  if (tank.handling) advanceMotion(a, state, f, tank.handling.sea, 1 / HZ);
  if (!(Math.abs(state.pitch) < Math.PI / 6 && Math.abs(state.z) < 1 && Number.isFinite(speed))) {
    throw new RangeError('Outside the model’s trim or heave range. Reduce loading or thrust.');
  }
  tank.state = state;
  if (tank.tow) advanceRider(tank.tow, 1 / HZ, tank.handling?.sea, a.time, tank.handling?.manual ? input?.pitch : 0);
  if (tank.handling?.manual) advanceManual(tank, input, 1 / HZ);
  evaluate(tank, state, 1 / HZ);
  if (tank.handling?.events.beamEnds != null) {
    throw new RangeError('Beam ends: 90° heel crossed. Capsize risk; inversion and recovery unresolved.');
  }
}
