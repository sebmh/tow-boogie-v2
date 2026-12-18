// Horizontal body velocities are through the water. Positions, ambient wind
// and logged tracks use the ground frame, with +Y to the right of initial X.
import { clamp } from './geom.js';
import { RAILS, recordRails, startRails, surfaceLoads } from './rails.js';
import { lakeSpectrum, lakeFrame } from './lake.js';
export { elevation } from './rails.js';

const g = 9.81, rad = Math.PI / 180;
export const HANDLING = {
  ...RAILS,
  withRider: true, helm: 0, turnStart: 11, turnDuration: 6, riderTurn: 0, eyeOffset: 0,
  dip: false, dipDelay: 0.5, dipDown: 0.25, dipFloor: 10, dipHold: 1, dipUp: 0.5,
  windSpeed: 0, windDir: 90, currentSpeed: 0, currentDir: 90,
  waveHeight: 0, waveDir: 135, wavePeriod: 2.5, heel: 0,
};

export function throttleAt(tank, time) {
  const cfg = tank.settings, h = tank.handling;
  if (h?.manual) return h.manual.throttle;
  const baseline = cfg.throttle / 100 * Math.min(1, time / cfg.ramp);
  if (!h || !cfg.dip || tank.tow?.stoodAt == null) return baseline;
  const start = tank.tow.stoodAt + cfg.dipDelay, t = time - start;
  if (t < 0) return baseline;
  const up = t - cfg.dipDown - cfg.dipHold;
  const fraction = clamp(Math.min(t / cfg.dipDown, 1 - up / cfg.dipUp), 0, 1);
  h.dipAt = start;
  h.dipPhase = t < cfg.dipDown ? 'Backing off' : up < 0 ? 'Holding' : up < cfg.dipUp ? 'Reapplying' : 'Recovered command';
  if (up >= 0) h.reapplyAt ??= time;
  return baseline - fraction * Math.max(0, baseline - cfg.dipFloor / 100);
}

export function seaState(cfg) {
  const omega = 2 * Math.PI / cfg.wavePeriod, k = omega ** 2 / g;
  const cx = cfg.currentSpeed * Math.cos(cfg.currentDir * rad), cy = cfg.currentSpeed * Math.sin(cfg.currentDir * rad);
  const kx = k * Math.cos(cfg.waveDir * rad), ky = k * Math.sin(cfg.waveDir * rad);
  return { cx, cy, k, kx, ky, omega, frequency: omega + kx * cx + ky * cy, amplitude: cfg.lake ? 0 : cfg.waveHeight / 2000,
    lake: cfg.lake ? lakeSpectrum(cfg) : null,
    wx: cfg.windSpeed * Math.cos(cfg.windDir * rad), wy: cfg.windSpeed * Math.sin(cfg.windDir * rad) };
}

// One deep-water component advected with the uniform current. The shader
// consumes the same amplitude, wave vector and phase at its tracking origin.
export function waveFrame(sea, x, y, time, heading = 0) {
  if (sea?.lake) return lakeFrame(sea, x, y, time, heading);
  if (!sea?.amplitude) return null;
  const ramp = Math.min(1, time / 2);
  const amplitude = sea.amplitude * ramp * ramp * (3 - 2 * ramp);
  const phase = sea.kx * x + sea.ky * y - sea.frequency * time;
  const c = Math.cos(heading), s = Math.sin(heading);
  const along = sea.kx * c + sea.ky * s, across = sea.ky * c - sea.kx * s;
  const slope = amplitude * Math.cos(phase);
  return { amplitude, phase, along, across, k: sea.k, slopeY: slope * across, vertical: -sea.omega * slope };
}

export function ground(body, sea) {
  const c = Math.cos(body.heading), s = Math.sin(body.heading);
  return { x: body.speed * c - body.sway * s + sea.cx, y: body.speed * s + body.sway * c + sea.cy };
}

export function initMotion(body, roll = 0) {
  Object.assign(body, { y: 0, sway: 0, heading: 0, yawRate: 0, roll, rollRate: 0 });
}

export function startHandling(tank) {
  const { p, model, settings: cfg, state } = tank;
  initMotion(state);
  const beam = p.widest / 1000;
  const rollInertia = model.items.reduce((sum, i) => sum + i.kg *
    (((i.z - model.zcg) / 1000) ** 2 + (i.height / 1000 || 0) ** 2 / 12), 0) + model.mass * (beam * 0.21) ** 2;
  const yawInertia = tank.inertia + model.mass * (beam * 0.21) ** 2;
  tank.handling = { sea: seaState(cfg), rollInertia, yawInertia, peakRoll: 0, peakPitch: 0, peakYaw: 0 };
  if (tank.test === 'manual') {
    const steering = cfg.withRider ? 'rider' : p.beater ? 'none' : 'rudder';
    tank.handling.manual = { throttle: 0, angle: 0, steering, turn: 0 };
  }
  startRails(tank);
}

// Commands slew in simulated time, not at the keyboard's repeat rate.
export function advanceManual(tank, input, dt) {
  const m = tank.handling.manual;
  m.throttle = input?.cut ? 0 : clamp(m.throttle + (input?.throttle ?? 0) * dt / 8, 0, 1);
  const limit = m.steering === 'rudder' ? 12 : m.steering === 'rider' ? 18 : 0;
  const turn = input?.turn ?? 0;
  if (!turn) m.waitForNeutral = false;
  const next = m.waitForNeutral || !limit ? 0 : turn;
  if (next && next !== m.turn) tank.handling.turn = turnReference(tank.state, tank.handling.sea);
  m.turn = next;
  const target = limit * next;
  m.angle += clamp(target - m.angle, -2 * limit * dt, 2 * limit * dt);
}

function turnReference(state, sea) {
  const v = ground(state, sea);
  const course = Math.hypot(v.x, v.y) > 0.5 ? Math.atan2(v.y, v.x) : null;
  return { heading: state.heading, course, courseChange: course == null ? null : 0 };
}

// Rotate the old velocity plus the applied impulse into the new body frame.
// This accounts for yaw transport without adding fictitious propulsion.
export function advanceMotion(body, next, loads, sea, dt) {
  const v = ground(body, sea);
  const yawRate = body.yawRate + loads.yawAcc * dt;
  const rollRate = body.rollRate + loads.rollAcc * dt;
  const angle = yawRate * dt, c = Math.cos(angle), s = Math.sin(angle);
  const forward = next.speed, side = body.sway + loads.ay * dt;
  next.speed = Math.max(0, forward * c + side * s);
  next.sway = side * c - forward * s;
  next.heading = body.heading + angle;
  next.yawRate = yawRate;
  next.roll = body.roll + rollRate * dt;
  next.rollRate = rollRate;
  const w = ground(next, sea);
  next.x = body.x + (v.x + w.x) * dt / 2;
  next.y = body.y + (v.y + w.y) * dt / 2;
  if (!(Math.abs(next.roll) < 35 * rad && Math.abs(next.yawRate) < 5 && Number.isFinite(next.y))) {
    throw new RangeError('Handling limit: 35° heel or 5 rad/s yaw. Motion beyond this point is unresolved, not a capsize prediction.');
  }
}

function command(cfg, time) {
  const t = time - cfg.turnStart;
  return clamp(Math.min(t, cfg.turnDuration - t) / 0.75, 0, 1);
}

function wind(body, sea, area) {
  const v = ground(body, sea);
  const dx = sea.wx - v.x, dy = sea.wy - v.y, c = Math.cos(body.heading), s = Math.sin(body.heading);
  const scale = 0.6 * area * Math.hypot(dx, dy);
  return { fx: scale * (dx * c + dy * s), fy: scale * (dy * c - dx * s) };
}

export function handlingLoads(tank, wet, wave, rudderWet, mastWet, dt, rotate) {
  const { state: a, settings: cfg, forces: f, p, model, handling: h } = tank;
  const { yawInertia, rollInertia, sea } = h;
  const rho = p.water, u = a.speed, length = p.L / 1000;
  // Reaction is a couple, not a force times shaft depth. Project it on
  // the same heading axes as the separate r × F from pod thrust.
  const signedQ = cfg.shaftSign * f.drive.torque;
  const trim = surfaceLoads(tank, wave, rotate);
  const moments = {
    hydro: f.buoyancy * wet.rollArm,
    shaft: signedQ * f.shaft.x,
    thrust: f.propY * f.thrustZ - f.propHeight * f.thrustY,
    planing: 0, tow: 0, lateral: 0, surfaces: trim.roll,
    damping: -1.25 * Math.sqrt(h.stiffness * rollInertia) * a.rollRate *
      clamp(wet.footprint / (length * p.widest / 1000 * 0.4), 0, 1),
  };
  const thrustYaw = f.propArm * f.thrustY - f.propY * f.thrustX;
  const shaftYaw = signedQ * f.shaft.z;
  let yaw = thrustYaw + shaftYaw + trim.yaw, fy = f.thrustY + trim.fy;
  f.ax += trim.fx / model.mass;
  f.az += trim.fz / model.mass;
  f.moment += trim.pitch - signedQ * f.shaft.y;
  function side(force, x, z, key = 'lateral') {
    fy += force;
    yaw += force * x;
    moments[key] -= force * z;
  }
  const slip = (x, z) => a.sway + x * a.yawRate - z * a.rollRate;
  // Distributed lateral resistance, including yaw damping even at zero drift.
  const keelZ = -tank.cgZ;
  for (const x of [-0.34 * length, 0.18 * length]) {
    const v = slip(x, keelZ);
    side(-0.5 * rho * wet.footprint * 0.045 * Math.hypot(u, v) * v, x, keelZ);
  }
  const mx = model.mast.fairing.mid / 1000 - tank.cgX, mz = keelZ - p.shaftDepth / 2000;
  const mv = slip(mx, mz);
  const mastArea = model.mast.fairing.c * model.mast.span * mastWet / 1e6;
  const mastForce = -0.5 * rho * mastArea * 2.2 * Math.hypot(u, mv) * mv;
  side(mastForce, mx, mz);
  side(-f.lift * Math.sin(a.roll), f.pressureArm, keelZ, 'planing');
  const lostLift = f.lift * (1 - Math.cos(a.roll));
  f.az -= lostLift / model.mass;
  f.moment -= lostLift * f.pressureArm;
  f.lift -= lostLift;
  moments.planing += wet.pressureY * f.lift;
  const lateralArm = z => -h.cgY * Math.cos(a.roll) - z * Math.sin(a.roll);
  yaw += wet.pressureY * (f.drag - f.podDrag - f.mastDrag - f.rudderDrag)
    + f.propY * f.podDrag + lateralArm(mz) * f.mastDrag + lateralArm(keelZ - (p.rudderDepth ?? 0) / 2000) * f.rudderDrag;
  f.drag -= trim.fx;
  const air = wind(a, sea, 0.085);
  // The earlier craft model has no explicit still-air term. Apply only
  // the incremental head/tail wind, preserving its calm resistance curve.
  const airX = air.fx + 0.6 * 0.085 * u * u;
  side(air.fy, 0.04, 0.13);
  f.ax += airX / model.mass;
  f.moment -= 0.13 * airX;

  const manual = h.manual;
  if (manual?.steering === 'rider' && tank.tow.released) {
    manual.steering = p.beater ? 'none' : 'rudder';
    manual.waitForNeutral = !!manual.turn && !p.beater;
    manual.turn = 0;
    manual.angle = 0;
    h.turn = null;
  }
  // A scripted tow remains helm-neutral even after release. Only manual
  // recovery or an empty V2 run can command the blade; slip still loads it.
  const steerable = !p.beater && (!tank.tow || (manual && tank.tow.released));
  const helm = steerable ? (manual ? manual.angle : cfg.helm * command(cfg, a.time)) * rad : 0;
  let wash = 0, rudderForce = 0, induced = 0;
  if (rudderWet > 0) {
    const rd = model.rudder;
    const span = p.rudderDepth * rudderWet / 1000, chord = p.rudderChord / 1000;
    const x = (rd.le - 0.25 * p.rudderChord) / 1000 - tank.cgX;
    const z = rd.zBot / 1000 + span / 2 - tank.cgZ;
    const overlap = Math.max(0, Math.min(rd.jetTop, rd.zBot + span * 1000) - Math.max(rd.jetZ - rd.jetR, rd.zBot));
    const jetOffset = (p.propX - p.rudderX) * Math.tan(cfg.podYaw * rad);
    wash = p.rudderX < p.propX ? overlap / (span * 1000) * Math.sqrt(Math.max(0, 1 - (jetOffset / rd.jetR) ** 2)) : 0;
    const jetArea = Math.PI * (rd.jetR / 1000) ** 2;
    const inflow = Math.sqrt(u ** 2 + wash * 2 * f.drive.thrust / (rho * jetArea));
    const v = slip(x, z) + (inflow - u) * Math.sin(cfg.podYaw * rad), ar = span / chord;
    const alpha = helm + Math.atan2(v, inflow);
    const cl = clamp(2 * Math.PI * ar / (ar + 2.5) * alpha, -0.9, 0.9);
    const qA = 0.5 * rho * span * chord * (inflow ** 2 + v ** 2);
    rudderForce = -qA * cl;
    induced = qA * cl ** 2 / (Math.PI * 0.8 * ar);
    side(rudderForce, x, z);
    f.ax -= induced / model.mass;
    if (induced) f.dragHeight = (f.dragHeight * f.drag + induced * z) / (f.drag + induced);
    f.drag += induced;
    f.moment += induced * z;
  }
  const rope = tank.tow?.rope;
  let towYaw = 0;
  if (rope) {
    const b = tank.tow.state;
    h.riderY = (b.y - a.y) * Math.cos(a.heading) - (b.x - a.x) * Math.sin(a.heading);
    towYaw = -rope.eye.dx * rope.craftFy + rope.eye.dy * rope.craftFx;
    side(-rope.craftFy, rope.eye.dx, rope.eye.dz, 'tow');
    moments.tow -= rope.eye.dy * rope.fz;
    yaw += rope.eye.dy * rope.craftFx;
  }
  const roll = Object.values(moments).reduce((sum, n) => sum + n, 0);
  Object.assign(f, { moments, roll, yaw, thrustYaw, shaftYaw, trim, pressureY: wet.pressureY, buoyancyY: wet.rollArm,
    helm, rudderForce, rudderWet, wash, induced, mastForce, towYaw, ay: fy / model.mass,
    rollAcc: roll / rollInertia, yawAcc: yaw / yawInertia, angular: f.moment / tank.inertia });
  recordRails(tank, wave, rotate, wet);
  const groundV = ground(a, sea);
  const speed = Math.hypot(u, a.sway);
  const curvature = speed > 0.5 ? (u * f.ay - a.sway * f.ax) / speed ** 3 : 0;
  h.waterSpeed = speed;
  h.groundSpeed = Math.hypot(groundV.x, groundV.y);
  h.groundCourse = h.groundSpeed > 0.5 ? Math.atan2(groundV.y, groundV.x) : null;
  h.radius = Math.abs(curvature) > 0.001 ? 1 / Math.abs(curvature) : null;
  const elapsed = a.time - cfg.turnStart;
  if (!manual && elapsed >= 0) h.turn ??= turnReference(a, sea);
  if (h.turn && h.turn.course != null) {
    // Unwrap consecutive ground bearings, including after steering centres.
    if (h.groundCourse == null) h.turn.courseChange = null;
    else {
      const delta = h.groundCourse - h.turn.course;
      h.turn.courseChange += Math.atan2(Math.sin(delta), Math.cos(delta));
    }
    h.turn.course = h.groundCourse;
  }
  if (!manual && elapsed >= 0.75 && elapsed <= cfg.turnDuration - 0.75 && speed > 0.5) {
    const course = a.heading + Math.atan2(a.sway, u);
    h.firstCourse ??= course;
    h.arc = (h.arc ?? 0) + (h.lastCourse == null ? 0 : speed * dt);
    h.lastCourse = course;
    const turn = Math.abs(course - h.firstCourse);
    h.turnRadius = turn > 2 * rad ? h.arc / turn : null;
  }
  h.peakRoll = Math.max(h.peakRoll, Math.abs(a.roll));
  h.peakPitch = Math.max(h.peakPitch, Math.abs(a.pitch));
  h.peakYaw = Math.max(h.peakYaw, Math.abs(a.yawRate));
}

export function riderTurn(tank) {
  const { tow, state, handling: h } = tank, { cfg, loads, rope, state: b } = tow;
  const aim = h.manual ? (h.manual.steering === 'rider' ? h.manual.angle : 0) : cfg.riderTurn * command(cfg, state.time);
  const target = Math.atan2(rope.eye.y - rope.hand.y, rope.eye.x - rope.hand.x) + aim * rad;
  const error = Math.atan2(Math.sin(target - b.heading), Math.cos(target - b.heading));
  const rate = tow.released ? 0 : clamp(2.5 * error, -0.9, 0.9) * Math.min(1, b.speed / 2);
  const lean = -Math.atan2(b.speed * rate, g);
  const { hand } = rope;
  const yawMoment = hand.dx * rope.fy - hand.dy * rope.fx;
  const rollMoment = hand.dy * rope.fz - hand.dz * rope.fy;
  loads.yawAcc = (rate - b.yawRate) * 5 + yawMoment / (tow.mass * 0.42 ** 2);
  loads.rollAcc = 32 * (clamp(lean, -0.45, 0.45) - b.roll) - 10 * b.rollRate + rollMoment / tow.inertia;
  const air = wind(b, h.sea, tow.airArea);
  const lateral = -Math.tan(b.roll) * loads.foil - (35 + 24 * b.speed) * b.sway;
  loads.ay = (rope.fy + lateral + air.fy) / tow.mass;
  const extra = air.fx + 0.6 * tow.airArea * b.speed * b.speed;
  loads.ax += extra / tow.mass;
  loads.angular -= extra * (tow.airHeight - tow.cgHeight) / tow.inertia;
}
