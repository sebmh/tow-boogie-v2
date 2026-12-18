// Horizontal body velocities are through the water. Positions, ambient wind
// and logged tracks use the ground frame, with +Y to the right of initial X.
import { clamp } from './geom.js';
import { RAILS, recordRails, startRails, surfaceLoads } from './rails.js';
import { lakeSpectrum, lakeFrame, verticalFlow } from './lake.js';
export { elevation } from './rails.js';

const g = 9.81, rad = Math.PI / 180;
export const HANDLING = {
  ...RAILS,
  withRider: true, helm: 0, turnStart: 11, turnDuration: 6, riderTurn: 0, eyeOffset: 0, hardCarve: false,
  dip: false, dipDelay: 0.5, dipDown: 0.25, dipFloor: 10, dipHold: 1, dipUp: 0.5,
  windSpeed: 0, windDir: 90, currentSpeed: 0, currentDir: 90,
  waveHeight: 0, waveDir: 135, wavePeriod: 2.5, heel: 0,
};

export function wideCarve(side, throttle = 70) {
  return { hardCarve: true, riderTurn: 18 * side, helm: 0, eyeOffset: 0, heel: 0, dip: false,
    throttle, ramp: throttle / 12.5, turnStart: 11, turnDuration: 9, releaseAt: 20, duration: 24 };
}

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
    tank.handling.manual = { throttle: 0, angle: 0, steering, bank: 0, yaw: 0, rudder: 0, turn: 0 };
  }
  startRails(tank);
}

// Commands slew in simulated time, not at the keyboard's repeat rate.
export const THROTTLE_SECONDS = 5;

export function advanceManual(tank, input = {}, dt) {
  const m = tank.handling.manual;
  m.throttle = input.cut ? 0 : clamp(input.level ?? (m.throttle + (input.throttle ?? 0) * dt / THROTTLE_SECONDS), 0, 1);
  m.rudder = input.rudder ?? 0;
  if (!m.rudder) m.waitForNeutral = false;
  const helm = m.steering === 'rudder' && !m.waitForNeutral ? clamp(m.rudder, -1, 1) : 0;
  m.angle += clamp(12 * helm - m.angle, -24 * dt, 24 * dt);
  const bank = tank.tow ? clamp(input.bank ?? 0, -1, 1) : 0;
  const yaw = tank.tow ? clamp(input.yaw ?? 0, -1, 1) : 0;
  m.bank += clamp(bank - m.bank, -3 * dt, 3 * dt);
  m.yaw += clamp(yaw - m.yaw, -4 * dt, 4 * dt);
  const next = m.steering === 'rider' ? bank || yaw : helm;
  if (next && Math.sign(next) !== Math.sign(m.turn)) {
    tank.handling.turn = turnReference(tank.state, tank.handling.sea);
    if (m.steering === 'rider') tank.tow.sweep = null;
  }
  m.turn = next;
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
  next.speed = forward * c + side * s;
  next.sway = side * c - forward * s;
  next.heading = body.heading + angle;
  next.yawRate = yawRate;
  next.roll = body.roll + rollRate * dt;
  next.rollRate = rollRate;
  const w = ground(next, sea);
  next.x = body.x + (v.x + w.x) * dt / 2;
  next.y = body.y + (v.y + w.y) * dt / 2;
  if (body.shift != null && Math.abs(next.roll) >= 35 * rad) throw new RangeError('Rider balance limit: 35° bank. Fall unresolved.');
  if (!(Math.abs(rollRate) < 12 && Math.abs(next.yawRate) < 5 && Number.isFinite(next.roll + next.y)))
    throw new RangeError('Handling limit: 12 rad/s roll or 5 rad/s yaw. Further motion unresolved.');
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

export function handlingLoads(tank, wet, wave, rudder, mast, dt, rotate) {
  const { state: a, settings: cfg, forces: f, p, model, handling: h } = tank;
  const { yawInertia, rollInertia, sea } = h;
  const rho = p.water, u = a.speed, length = p.L / 1000, rudderWet = rudder.wet;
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
      Math.sqrt((wet.waterI ?? h.restWaterI) / h.restWaterI),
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
  const normal = rotate(0, 1, 0);
  function crossFlow({ x, y, z }) {
    return normal.x * (u - a.rate * z - a.yawRate * y) + normal.y * slip(x, z)
      + normal.z * (a.vz + a.rate * x + a.rollRate * y - verticalFlow(wave, x, y));
  }
  function bladeLoad({ x, y, z }, force) {
    const fx = force * normal.x, fz = force * normal.z;
    side(force * normal.y, x, z);
    moments.lateral += y * fz;
    yaw -= y * fx;
    f.ax += fx / model.mass;
    f.az += fz / model.mass;
    f.moment += x * fz - z * fx;
    return force * normal.y;
  }
  const mv = crossFlow(mast);
  const mastArea = model.mast.fairing.c * model.mast.span * mast.wet / 1e6;
  const mastForce = bladeLoad(mast, -0.5 * rho * mastArea * 2.2 * Math.hypot(u, mv) * mv);
  f.liftY = -f.lift * Math.sin(a.roll);
  f.pressureZ = wet.pressureZ ?? keelZ;
  side(f.liftY, f.pressureArm, f.pressureZ, 'planing');
  const lostLift = f.lift * (1 - Math.cos(a.roll));
  f.az -= lostLift / model.mass;
  f.moment -= lostLift * f.pressureArm;
  f.lift -= lostLift;
  moments.planing += wet.pressureY * f.lift;
  yaw += wet.pressureY * (f.drag - f.podDrag - f.mastDrag - f.rudderDrag)
    + f.propY * f.podDrag + mast.y * f.mastDrag + rudder.y * f.rudderDrag;
  f.drag -= trim.fx;
  const air = wind(a, sea, 0.085);
  // The earlier craft model has no explicit still-air term. Apply only
  // the incremental head/tail wind, preserving its calm resistance curve.
  const airX = air.fx + 0.6 * 0.085 * u * Math.abs(u);
  side(air.fy, 0.04, 0.13);
  f.ax += airX / model.mass;
  f.moment -= 0.13 * airX;

  const manual = h.manual;
  if (manual?.steering === 'rider' && tank.tow.released) {
    manual.steering = p.beater ? 'none' : 'rudder';
    manual.waitForNeutral = !!manual.rudder && !p.beater;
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
    const { z } = rudder;
    const top = rd.zTop - rudder.start * p.rudderDepth;
    const overlap = Math.max(0, Math.min(rd.jetTop, top) - Math.max(rd.jetZ - rd.jetR, top - span * 1000));
    const jetOffset = (p.propX - p.rudderX) * Math.tan(cfg.podYaw * rad);
    wash = p.rudderX < p.propX ? overlap / (span * 1000) * Math.sqrt(Math.max(0, 1 - (jetOffset / rd.jetR) ** 2)) : 0;
    const jetArea = Math.PI * (rd.jetR / 1000) ** 2;
    const jetSpeed2 = wash * 2 * f.drive.thrust / (rho * jetArea);
    const inflow = Math.sqrt(u ** 2 + jetSpeed2);
    const v = crossFlow(rudder) + (inflow - Math.abs(u)) * Math.sin(cfg.podYaw * rad), ar = span / chord;
    const alpha = (u < 0 && u ** 2 > jetSpeed2 ? -helm : helm) + Math.atan2(v, inflow);
    const cl = clamp(2 * Math.PI * ar / (ar + 2.5) * alpha, -0.9, 0.9);
    const qA = 0.5 * rho * span * chord * (inflow ** 2 + v ** 2);
    rudderForce = bladeLoad(rudder, -qA * cl);
    induced = Math.sign(u) * qA * cl ** 2 / (Math.PI * 0.8 * ar);
    yaw += rudder.y * induced;
    f.ax -= induced / model.mass;
    if (induced && f.drag + induced) f.dragHeight = (f.dragHeight * f.drag + induced * z) / (f.drag + induced);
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
    helm, rudderForce, rudderWet, wash, induced, mastForce, mast, rudder, towYaw, ay: fy / model.mass,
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

function recordSweep(tow, a, angle, speed) {
  const b = tow.state, bearing = Math.atan2(b.y - a.y, b.x - a.x);
  const sweep = tow.sweep ??= { bearing, angle: 0, minSpeed: Infinity };
  const delta = bearing - sweep.bearing;
  const taut = tow.rope.tension > 0;
  if (taut && sweep.taut) sweep.angle += Math.atan2(Math.sin(delta), Math.cos(delta));
  sweep.taut = taut;
  sweep.bearing = bearing;
  sweep.lineAngle = taut && speed > 0.5 ? Math.acos(clamp(Math.cos(angle), -1, 1)) : null;
  sweep.minSpeed = Math.min(sweep.minSpeed, Math.hypot(a.speed, a.sway));
}

function manualCarve(tow, manual, speed, beta, angle, rollMoment, yawMoment, mastYaw) {
  const { state: b, loads, front, rope, mass, rise, cfg } = tow;
  const progressive = cfg.hardCarve && loads.flying && !tow.released ? clamp(tow.held - .5, 0, 1) : 0;
  const edge = manual.bank * (.32 + .16 * progressive);
  const easing = rope.tension && edge * Math.sin(angle) > 0 ? Math.max(0, Math.cos(angle)) : 1;
  const grip = clamp(b.speed / 2, 0, 1);
  tow.twist = manual.yaw * (tow.stages ? tow.squat : rise);
  // A relaxed rider balances back towards the pull. Give way to foot
  // steering or an established carve, including at a beam reach.
  const follow = rope.tension && !tow.carving ? 1 - Math.min(1, progressive * 2) : 0;
  const error = Math.atan2(Math.sin(angle), Math.cos(angle));
  const lean = Math.atan2(b.speed * clamp(2.5 * error, -.9, .9) * grip, g);
  const target = clamp(follow * (1 - Math.abs(tow.twist)) * lean - edge * easing * rise, -.48, .48);
  // Spanwise velocity from rolling changes local incidence by -p*y/U.
  // Integrate the lift slope over an elliptical or tapered planform.
  const second = front.span ** 2 * (front.shape === 'ellipse' ? 1 / 16 : (3 - front.root / front.chord) / 24);
  const damping = .5 * tow.density * Math.abs(b.speed) * front.area * front.slope * second * loads.front.support;
  const rollI = tow.inertia;
  loads.rollAcc = 32 * (target - b.roll) - (7 + damping / rollI) * b.rollRate + rollMoment / rollI;

  // A foot couple twists the board against yaw damping and slip alignment.
  // No desired heading or tow-eye angle is commanded by the bank input.
  const yawI = mass * .42 ** 2;
  const courseRate = (b.speed * loads.ay - b.sway * loads.ax) / Math.max(4, speed ** 2);
  const align = yawI * 9 * (courseRate + 3 * beta * grip) - (1 - follow) * yawMoment;
  loads.twistMoment = mass * g * .075 * tow.twist * grip * loads.front.support;
  const bound = mass * g * .25 - Math.abs(loads.twistMoment);
  loads.yawAcc = (clamp(align, -bound, bound) + loads.twistMoment + yawMoment + mastYaw) / yawI - 9 * b.yawRate;
}

export function riderTurn(tank, dt) {
  const { tow, state, handling: h } = tank, { cfg, loads, rope, state: b } = tow;
  const elapsed = state.time - cfg.turnStart;
  const timed = elapsed >= 0 && elapsed < cfg.turnDuration;
  const { hand, eye } = rope;
  const bearing = Math.atan2(eye.y - hand.y, eye.x - hand.x);
  const mastArm = h.manual ? cfg.mastX / 1000 - tow.fraction * b.shift : 0;
  const crossflow = -(35 + 24 * Math.abs(b.speed)) * (b.sway + mastArm * b.yawRate);
  const yawMoment = hand.dx * rope.fy - hand.dy * rope.fx;
  const rollMoment = hand.dy * rope.fz - hand.dz * rope.fy;
  const air = wind(b, h.sea, tow.airArea);
  const lateral = loads.front.fy + loads.tail.fy + crossflow;
  loads.ay = (rope.fy + lateral + air.fy) / tow.mass;
  const extra = air.fx + 0.6 * tow.airArea * b.speed * Math.abs(b.speed);
  loads.ax += extra / tow.mass;
  loads.angular -= extra * (tow.airHeight - tow.cgHeight) / tow.inertia;

  const input = h.manual ? h.manual.bank : timed ? Math.sign(cfg.riderTurn) : 0;
  const speed = Math.hypot(b.speed, b.sway);
  const beta = Math.atan2(b.sway, b.speed);
  const angle = b.heading + beta - bearing;
  if (cfg.hardCarve && !tow.released && (input || h.manual?.yaw || tow.sweep)) recordSweep(tow, state, angle, speed);
  if (input && cfg.hardCarve && !tow.released && loads.flying) {
    if (Math.sign(input) !== Math.sign(tow.side)) tow.held = 0;
    tow.side = Math.sign(input);
    tow.held += dt;
    if (tow.held >= 1 && rope.tension > 0) tow.carving = true;
  } else tow.held = 0;
  if (!tow.released && !input && Math.cos(angle) > 0.97 && Math.abs(b.roll) < 0.1) tow.carving = false;
  if (h.manual) return manualCarve(tow, h.manual, speed, beta, angle, rollMoment, yawMoment, mastArm * crossflow);
  const yawInertia = tow.mass * 0.42 ** 2;
  if (tow.carving || !rope.tension) {
    // Edge the foil out, easing the bank as the course becomes beam-on
    // to the line. Let tension bend the path. Steer the board into its
    // actual velocity, not at the eye; the feet can counter limited yaw.
    const edge = tow.carving && !tow.released ? input * clamp(tow.held - 0.5, 0, 1) : 0;
    const easing = rope.tension > 0 && input * Math.sin(angle) > 0 ? Math.cos(angle) : 1;
    const bank = -0.48 * edge * easing;
    const rate = (b.speed * loads.ay - b.sway * loads.ax) / Math.max(4, speed ** 2);
    const steering = yawInertia * 9 * (rate + 3 * beta * clamp(b.speed / 2, 0, 1) - b.yawRate) - yawMoment;
    const maxMoment = tow.mass * g * 0.25;
    loads.yawAcc = (clamp(steering, -maxMoment, maxMoment) + yawMoment) / yawInertia;
    loads.rollAcc = 32 * (bank - b.roll) - 10 * b.rollRate + rollMoment / tow.inertia;
  } else {
    const target = bearing + cfg.riderTurn * command(cfg, state.time) * rad;
    const error = Math.atan2(Math.sin(target - b.heading), Math.cos(target - b.heading));
    const rate = clamp(2.5 * error, -0.9, 0.9) * clamp(b.speed / 2, 0, 1);
    const lean = -Math.atan2(b.speed * rate, g);
    loads.yawAcc = (rate - b.yawRate) * 5 + yawMoment / yawInertia;
    loads.rollAcc = 32 * (clamp(lean, -0.45, 0.45) - b.roll) - 10 * b.rollRate + rollMoment / tow.inertia;
  }
}
