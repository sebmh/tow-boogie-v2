import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, CASES, appendageParts } from '../src/geom.js';
import { DRIVE, RUN_HARDWARE, drivePoint, propeller } from '../src/propulsion.js';
import { createTank, resetTank, stepTank, releaseTow, HZ } from '../src/tank.js';
import { FRONT_WINGS, TOW, ropeLoad, wingGeometry, wingLoad } from '../src/tow.js';
import { BEATER } from '../src/beater.js';
import { elevation, seaState, waveFrame, HANDLING } from '../src/handling.js';

function advance(tank, seconds) {
  for (let i = 0; i < seconds * HZ; i++) stepTank(tank);
  return { ...tank.state, ...tank.forces };
}

// Isolate the former symmetric control: centred equipment, no shaft
// reaction, no V1 fins. Actual handling defaults are no longer symmetric.
const centred = { ...DEFAULTS, vescY: 0 };
const symmetric = { v1BoxY: 0, fins: false, shaftSign: 0 };

test('symmetric handling control reproduces both straight-line powered experiments on V1 and V2', () => {
  for (const p of [centred, BEATER]) for (const withRider of [false, true]) {
    const options = { throttle: 75, ramp: 6 };
    const straight = createTank(p, withRider ? 'tow' : 'acceleration', options);
    const t = createTank(p, 'handling', { ...options, ...symmetric, withRider, helm: 0 });
    for (let i = 0; i < straight.settings.duration; i++) {
      advance(straight, 1);
      advance(t, 1);
      for (const key of ['x', 'speed', 'z', 'pitch', 'energyWh']) {
        assert.ok(Math.abs(straight.state[key] - t.state[key]) < 1e-10, key);
      }
      assert.equal(t.state.y, 0);
      assert.equal(t.state.roll, 0);
      assert.equal(t.state.heading, 0);
      if (withRider) assert.ok(Math.abs(straight.tow.rope.tension - t.tow.rope.tension) < 1e-9);
    }
    assert.equal(t.handling.turnRadius, null);
  }
});

test('mirrored helm turns mirror the track; held water radius shrinks with more helm', () => {
  const turn = helm => {
    const t = createTank(centred, 'handling', { ...symmetric, helm, withRider: false });
    advance(t, 20);
    return t;
  };
  const left = turn(-5), right = turn(5), tight = turn(10);
  assert.ok(right.state.y > 10 && right.state.heading > 0.3);
  assert.ok(Math.abs(left.state.y + right.state.y) < 0.0001); // 0.1 mm over the full run
  assert.ok(Math.abs(left.state.heading + right.state.heading) < 1e-8);
  assert.ok(Math.abs(left.handling.peakRoll - right.handling.peakRoll) < 1e-8);
  assert.ok(tight.handling.turnRadius > 0 && tight.handling.turnRadius < right.handling.turnRadius * 0.75);
  assert.ok(tight.handling.peakRoll > right.handling.peakRoll && Math.abs(right.state.roll) < 0.001);
  assert.equal(right.forces.helm, 0);
});

test('wet blade and prop jet matter at launch; V1 has no blade and a dry blade has no authority', () => {
  const start = p => createTank(p, 'handling', { ...symmetric, helm: 5, withRider: false, turnStart: 0, turnDuration: 8 });
  const t = start(DEFAULTS), shallow = start({ ...DEFAULTS, rudderDepth: 60 }), v1 = start(BEATER);
  const jet = advance(t, 0.5), clear = advance(shallow, 0.5);
  assert.ok(jet.wash > 0 && clear.wash === 0 && jet.speed < 0.1);
  assert.ok(Math.abs(jet.rudderForce) > 10 * Math.abs(clear.rudderForce));
  assert.ok(jet.induced > 0);
  advance(t, 5);
  advance(shallow, 5);
  assert.ok(t.handling.radius < shallow.handling.radius);
  t.state.z = 0.4;
  const dry = advance(t, 1 / HZ);
  assert.equal(dry.rudderWet, 0);
  assert.equal(Math.abs(dry.rudderForce), 0);
  assert.equal(advance(v1, 7).heading, 0);
  assert.equal(v1.forces.rudderDrag, 0);
});

test('a rider carve transfers lateral tension; an offset eye also turns the craft without helm', () => {
  const t = createTank(DEFAULTS, 'handling', { helm: 0, riderTurn: 15 });
  advance(t, 14);
  const { rope, state } = t.tow;
  assert.ok(Math.abs(rope.craftFy) > 2 && Math.abs(t.state.yawRate) > 0.03);
  assert.ok(Math.abs(state.heading - t.state.heading) > 0.01);
  const worldY = (body, fx, fy) => fx * Math.sin(body.heading) + fy * Math.cos(body.heading);
  assert.ok(Math.abs(worldY(state, rope.fx, rope.fy) - worldY(t.state, rope.craftFx, rope.craftFy)) < 1e-9);
  releaseTow(t);
  assert.equal(Math.abs(t.tow.rope.craftFy) + Math.abs(t.tow.rope.fy), 0);
  const offset = createTank(DEFAULTS, 'handling', { helm: 0, eyeOffset: 70 });
  assert.ok(advance(offset, 10).heading > 0.2);
});

test('uniform co-moving air and current translate the track, not water-relative propulsion', () => {
  const base = createTank(centred, 'handling', { ...symmetric, helm: 0, withRider: false });
  const t = createTank(centred, 'handling', { ...symmetric, helm: 0, withRider: false,
    currentSpeed: 1, currentDir: 0, windSpeed: 1, windDir: 0 });
  const a = advance(base, 12), b = advance(t, 12);
  assert.ok(Math.abs(b.x - a.x - 12) < 1e-8);
  assert.ok(Math.abs(b.drive.inflow - a.drive.inflow) < 1e-9);
  assert.ok(Math.abs(b.energyWh - a.energyWh) < 1e-9);
  assert.ok(Math.abs(t.handling.groundSpeed - t.handling.waterSpeed - 1) < 1e-9);
  const crosswind = createTank(DEFAULTS, 'handling', { helm: 0, windSpeed: 5, launch: 'crouched' });
  assert.ok(Math.abs(advance(crosswind, 12).y) > 0.1);
});

test('waves share phase in moving frames, excite roll and pitch by direction and repeat after reset', () => {
  const sea = seaState({ ...HANDLING, waveHeight: 100, currentSpeed: 0.6 });
  const a = waveFrame(sea, 0, 0, 3);
  const b = waveFrame(sea, 2, 1 + sea.cy * 2.5, 5.5, Math.PI / 2);
  assert.ok(Math.abs(elevation(a, 2, 2) - elevation(b, 1)) < 1e-9);
  const options = { ...symmetric, helm: 0, waveHeight: 100, waveDir: 90 };
  const beam = createTank(centred, 'handling', options);
  const head = createTank(centred, 'handling', { ...options, waveDir: 180 });
  const end = advance(beam, 12);
  advance(head, 12);
  assert.ok(beam.handling.peakRoll > 0.02 && head.handling.peakRoll < 1e-8);
  assert.ok(head.handling.peakPitch > beam.handling.peakPitch * 1.3);
  resetTank(beam, 'handling', options);
  assert.deepEqual(advance(beam, 12), end);
  const heel = createTank(centred, 'handling', { ...symmetric, helm: 0, heel: 10, throttle: 0 });
  assert.ok(Math.abs(advance(heel, 4).roll) < 0.001);
});

test('dry drop enters water, then balances weight and moment near static float', () => {
  for (const p of [DEFAULTS, { ...DEFAULTS, ...CASES[1], mBattery: 18 }, { ...DEFAULTS, floor: 100 }]) {
    const t = createTank(p, 'float', { drop: 150 });
    assert.equal(t.forces.buoyancy, 0);
    assert.ok(advance(t, 0.1).vz < 0);
    const { z, pitch, vz, rate, lift, weight, buoyancy, moment } = advance(t, 5);
    const draft = t.cgZ + t.cgX * Math.tan(pitch) - z / Math.cos(pitch);
    assert.ok(Math.abs(draft * 1000 - t.model.float.h) < 1);
    // The viewer reports waterline slope in body axes, not bow-up pitch.
    assert.ok(Math.abs(pitch * 180 / Math.PI + t.model.float.trimDeg) < 0.1);
    assert.ok(Math.abs(vz) + Math.abs(rate) < 1e-5);
    assert.ok(Math.abs(weight - buoyancy) + Math.abs(moment) < 0.01);
    assert.equal(lift, 0);
  }
});

test('prescribed tow holds each speed without prop thrust and transfers support to dynamic lift', () => {
  const t = createTank(DEFAULTS, 'resistance');
  const initialArea = t.forces.wetted;
  for (let speed = 1; speed <= 6; speed++) {
    assert.equal(advance(t, 1).speed, speed);
    const r = advance(t, 2);
    assert.equal(r.speed, speed);
    assert.equal(r.thrustX, 0);
    assert.equal(r.drive, null);
    assert.equal(r.energyWh, 0);
    assert.ok(r.drag > 0 && r.wetted > 0 && Number.isFinite(r.pitch));
    assert.ok(Math.abs(r.lift + r.buoyancy - r.weight) < 0.5);
    assert.ok(Math.abs(r.vz) + Math.abs(r.rate) < 0.005);
    if (speed === 1) assert.equal(r.lift, 0);
  }
  assert.ok(t.forces.lift > t.forces.buoyancy);
  assert.ok(t.forces.wetted < initialArea);
  assert.equal(t.state.x.toFixed(2), '60.00');
});

test('powered run is repeatable, load-sensitive and driven by ramp and thrust, not prescribed speed', () => {
  const t = createTank(DEFAULTS, 'acceleration');
  const early = advance(t, 2);
  const end = advance(t, 10);
  assert.ok(end.speed > early.speed && early.speed > 0);
  assert.ok(Math.abs(end.thrustX - end.drag) < 0.1);
  assert.ok(Math.abs(end.rate) + Math.abs(end.vz) < 0.001);
  resetTank(t, 'acceleration');
  assert.deepEqual(advance(t, 12), end);
  resetTank(t, 'acceleration', { ramp: 8 });
  assert.ok(advance(t, 2).speed < early.speed);
  resetTank(t, 'acceleration', { throttle: 0 });
  assert.equal(advance(t, 12).speed, 0);
  const heavy = createTank({ ...DEFAULTS, mBattery: 22 }, 'acceleration');
  assert.ok(heavy.inertia > t.inertia);
  assert.ok(advance(heavy, 2).speed < early.speed);
  const aft = createTank({ ...DEFAULTS, boxFront: 900 }, 'acceleration');
  assert.ok(advance(aft, 2).pitch > early.pitch);
});

const bollard = { throttle: 1, inflow: 0, depth: 0.18, axis: 0, mastGap: -0.01, usedAh: 0 };

test('coupled operating point respects independent current and voltage limits and power balance', () => {
  for (const [change, limit, key, expected] of [
    [{ phaseLimit: 55 }, 'VESC phase', 'phase', 55],
    [{ packLimit: 30 }, 'Pack current', 'current', 30],
    [{ dcLimit: 35 }, 'VESC battery', 'current', 35],
    [{ charge: 20, packResistance: 100 }, 'Pack voltage', 'voltage', 36],
  ]) {
    const config = { ...DRIVE, ...change };
    const d = drivePoint(DEFAULTS, config, bollard);
    assert.equal(d.limit, limit);
    assert.ok(Math.abs(d[key] - expected) < 0.001);
    assert.ok(d.thrust > 0 && d.duty < 1 && d.voltage < d.openVoltage);
    assert.ok(d.phase <= config.phaseLimit && d.current <= Math.min(config.packLimit, config.dcLimit));
    const losses = d.phase ** 2 * config.motorResistance / 1000 + d.rpm / config.kv * config.lossCurrent * d.rpm / 4000;
    assert.ok(Math.abs(d.power * config.controllerEfficiency / 100 - d.shaftPower - losses) < 1e-6);
    assert.ok(Math.abs(d.openVoltage - d.voltage - d.current * config.packResistance / 1000) < 1e-6);
  }
});

test('positive static thrust falls with inflow at fixed rpm; pitch, blades and diameter affect loading', () => {
  const prop = (v, params = {}, drive = {}) => propeller({ ...DEFAULTS, ...params }, { ...DRIVE, ...drive }, 3600, v, 1, 0);
  const start = prop(0), cruise = prop(5);
  assert.ok(start.thrust > cruise.thrust && cruise.thrust > 0);
  assert.ok(cruise.thrust * 5 < cruise.shaftPower && start.shaftPower > 0);
  assert.equal(prop(10).thrust, 0);
  assert.ok(prop(5, {}, { propPitch: 180 }).thrust > cruise.thrust);
  assert.ok(prop(5, {}, { blades: 2 }).torque < cruise.torque);
  assert.ok(prop(5, { propD: 170 }).torque > cruise.torque);
});

test('partial immersion unloads the prop; an exposed mast increases near-surface risk', () => {
  const point = (depth, mastGap) => drivePoint(DEFAULTS, DRIVE, { ...bollard, throttle: 0.5, depth, mastGap });
  const dry = point(-0.1, 0.01), half = point(0, 0.01), deep = point(0.2, -0.01);
  assert.equal(dry.thrust, 0);
  assert.equal(half.immersion, 0.5);
  assert.ok(half.thrust > 0 && half.thrust < deep.thrust && half.rpm > deep.rpm);
  assert.ok(point(0.12, 0.01).ventilation > point(0.12, 0).ventilation);
  const near = advance(createTank({ ...DEFAULTS, propX: 600, shaftDepth: 100, thrustDeg: 8 }, 'acceleration'), 12);
  assert.ok(near.drive.ventilation > 0 && Math.abs(near.rate) < 0.001);
});

test('cruise balances gross thrust against drag once, with charge and sag losses integrated until reset', () => {
  const t = createTank(DEFAULTS, 'acceleration');
  const r = advance(t, 12);
  const app = appendageParts(DEFAULTS, r.speed, t.model.mast);
  assert.ok(Math.abs(r.podDrag + r.mastDrag + r.rudderDrag - app.total) < 1e-6);
  assert.ok(r.thrustX > app.total && Math.abs(r.thrustX - r.drag) < 0.1);
  assert.ok(r.usedAh > 0 && r.drive.soc < DRIVE.charge / 100);
  assert.ok(r.energyWh > r.usedAh * r.drive.openVoltage && r.energyWh < r.usedAh * 50.4);
  resetTank(t, 'acceleration', { kv: 100 });
  assert.equal(t.state.energyWh, 0);
  assert.ok(advance(t, 12).speed < r.speed);
  resetTank(t, 'acceleration', { charge: 0 });
  const flat = advance(t, 12);
  assert.equal(flat.speed, 0);
  assert.equal(flat.energyWh, 0);
  assert.equal(flat.drive.limit, 'Empty');
});

test('run hardware on the V2 hull changes prop loading and depletes the smaller pack faster', () => {
  const { propD, ...settings } = RUN_HARDWARE;
  const p = { ...DEFAULTS, propD };
  const reference = createTank(p, 'acceleration', settings);
  const start = reference.forces.drive.soc;
  const result = advance(reference, 12);
  const larger = advance(createTank(p, 'acceleration', { ...settings, capacity: 50 }), 12);
  const standard = advance(createTank(DEFAULTS, 'acceleration'), 12);
  assert.ok(start - result.drive.soc > 2 * (start - larger.drive.soc));
  assert.ok(Math.abs(result.drive.torque - standard.drive.torque) > 0.1);
  assert.ok(Math.abs(result.ax) < 0.01 && result.speed > 0);
  assert.equal(reference.model.mass, createTank(DEFAULTS, 'float').model.mass);
});

test('V1 floats on its own four masses and uses stump drag without V2 appendages', () => {
  const t = createTank(BEATER, 'float');
  const rest = advance(t, 6);
  const expectedMass = BEATER.boardMass + BEATER.mBattery + BEATER.mPod + BEATER.mStump;
  assert.ok(Math.abs(rest.buoyancy - expectedMass * 9.81) < 0.01);
  assert.ok(Math.abs(rest.moment) < 0.01);
  const aft = createTank({ ...BEATER, boxX: BEATER.boxX - 100 }, 'float');
  assert.ok(advance(aft, 6).pitch > rest.pitch);
  resetTank(t, 'resistance');
  const tow = advance(t, 18);
  assert.equal(tow.rudderDrag, 0);
  assert.ok(tow.mastDrag > 0 && tow.podDrag > 0 && tow.drag > tow.podDrag + tow.mastDrag);
  resetTank(t, 'acceleration', RUN_HARDWARE);
  const end = advance(t, 12);
  assert.ok(end.speed > 0 && Math.abs(end.ax) < 0.01 && end.energyWh > 0);
});

test('elastic line cannot push; both moments and forces cancel about a common origin', () => {
  const eye = { x: 6.2, z: 0, dx: -0.8, dz: -0.1, u: 4, w: 0 };
  const hand = { x: 0, z: 1, dx: 0.5, dz: 0.2, u: 3, w: 0 };
  const load = ropeLoad(eye, hand, TOW, false);
  assert.ok(load.tension > TOW.stiffness * load.extension);
  assert.ok(load.fx > 0 && load.fz < 0);
  const craft = load.craftMoment - (eye.x - eye.dx) * load.fz + (eye.z - eye.dz) * load.fx;
  const rider = load.riderMoment + (hand.x - hand.dx) * load.fz - (hand.z - hand.dz) * load.fx;
  assert.ok(Math.abs(craft + rider) < 1e-9);
  assert.equal(ropeLoad({ ...eye, x: 5 }, hand, TOW, false).tension, 0);
  assert.equal(ropeLoad(eye, { ...hand, u: 10 }, TOW, false).tension, 0);
  assert.equal(ropeLoad(eye, hand, TOW, true).tension, 0);
});

test('wing area is conserved; finite-span lift stalls, fades at the surface and vanishes dry', () => {
  const wing = wingGeometry(TOW, 'front');
  assert.ok(Math.abs(wing.chord * 1000 - 99.51) < 0.01 && Math.abs(wing.ar - 8.2) < 0.03);
  assert.ok(Math.abs(wing.chord * wing.span - wing.area) < 1e-10);
  assert.ok(Math.abs(wing.root * wing.span * Math.PI / 4 - wing.area) < 1e-9);
  const at = (degrees, depth) => wingLoad(wing, { u: 5, w: 0, z: -depth }, degrees * Math.PI / 180, 1000);
  const full = at(9, 1), stalled = at(20, 1);
  assert.ok(!full.stalled && stalled.stalled && stalled.fz < full.fz && stalled.fx < full.fx);
  assert.equal(at(9, wing.chord / 2).fz, full.fz / 2);
  assert.equal(Math.abs(at(9, -0.02).fx) + Math.abs(at(9, -0.02).fz), 0);
  const backing = wingLoad(wing, { u: -2, w: 0, z: -1 }, 0.1, 1000);
  assert.ok(backing.fx > 0 && backing.fz === 0);
});

test('AXIS uses projected area and its wider outline changes takeoff after identical pop-ups', () => {
  const code = createTank(DEFAULTS, 'tow', { throttle: 55 });
  const axis = createTank(DEFAULTS, 'tow', { throttle: 55, ...FRONT_WINGS.axis.geometry });
  const wing = axis.tow.front;
  assert.ok(Math.abs(wing.root - 0.18) < 1e-9 && Math.abs(wing.ar - 7.72) < 0.01);
  assert.ok(Math.abs(wing.chord * wing.span - 0.1713) < 1e-9);
  advance(code, 20);
  advance(axis, 20);
  assert.ok(code.tow.stoodAt > 0 && axis.tow.stoodAt === code.tow.stoodAt);
  assert.equal(code.tow.liftOff, null);
  assert.ok(axis.tow.sustained && axis.tow.loads.foil > code.tow.loads.foil);
});

test('tow lifts off through support, repeats after reset and stays wet with insufficient wing area', () => {
  const t = createTank(DEFAULTS, 'tow');
  assert.ok(Math.abs(t.tow.loads.buoyancy + t.tow.loads.bodySupport - t.tow.mass * 9.81) < 1e-8);
  assert.equal(t.tow.rope.tension, 0);
  advance(t, 6);
  assert.ok(t.tow.rope.tension > 0 && t.tow.loads.planing > 0 && !t.tow.sustained);
  const end = advance(t, 14);
  assert.ok(t.tow.sustained && t.tow.liftOff > 6 && t.tow.longest > 5);
  assert.ok(t.tow.loads.clearance > 0 && t.tow.loads.foil > t.tow.mass * 9.81);
  assert.equal(t.tow.loads.buoyancy + t.tow.loads.planing, 0);
  const first = t.tow;
  resetTank(t, 'tow');
  assert.deepEqual(advance(t, 20), end);
  assert.deepEqual(t.tow.state, first.state);
  resetTank(t, 'tow', { frontArea: 600, frontSpan: 700 });
  advance(t, 20);
  assert.equal(t.tow.liftOff, null);
  assert.ok(t.tow.loads.wet > 0 && t.tow.loads.clearance < 0);
  resetTank(t, 'tow', { stance: 60 });
  advance(t, 20);
  assert.ok(t.tow.loads.clearance < first.loads.clearance - 0.04);
  assert.throws(() => resetTank(t, 'tow', { launch: 'crouched', boardThickness: 50 }), /cannot float/);
});

test('prone support and line geometry change during the rise, separately from flight', () => {
  const t = createTank(DEFAULTS, 'tow', { popAfter: 6 });
  const r = t.tow, hand = r.handHeight, reach = r.reach, inertia = r.inertia;
  assert.equal(r.rise, 0);
  assert.ok(r.loads.bodySupport > 0 && r.loads.immersed < 1);
  assert.ok(Math.abs(r.rope.extension + TOW.slack / 1000) < 1e-10);
  advance(t, 6);
  assert.equal(r.popAt, null);
  assert.ok(r.loads.bodyDrag > 0);
  advance(t, 0.8);
  assert.ok(Math.abs(r.rise - 0.5) < 1e-9 && r.handHeight > hand && r.reach < reach);
  assert.ok(r.state.shift < 0 && r.inertia !== inertia && r.rope.tension > 0);
  advance(t, 0.8);
  assert.equal(r.popAt, 6);
  assert.equal(r.stoodAt, 7.6);
  assert.equal(r.loads.bodySupport + r.loads.bodyDrag, 0);
  assert.equal(r.liftOff, null);
  advance(t, 5);
  assert.ok(r.liftOff > r.stoodAt && r.sustained);
});

test('insufficient pull or support leaves the rider prone; release during the pop-up aborts it', () => {
  for (const options of [{ throttle: 30 }, { boardThickness: 70 }, { releaseAt: 3 }]) {
    const t = createTank(DEFAULTS, 'tow', options);
    assert.ok(Math.abs(t.tow.loads.buoyancy + t.tow.loads.bodySupport - t.tow.mass * 9.81) < 1e-8);
    advance(t, 20);
    assert.equal(t.tow.popAt, null);
    assert.equal(t.tow.liftOff, null);
    assert.ok(t.tow.loads.immersed > 0);
  }
  const t = createTank(DEFAULTS, 'handling', { releaseAt: 5 });
  advance(t, 5);
  assert.ok(t.tow.rise > 0 && t.tow.rise < 1 && t.tow.rope.tension === 0);
  advance(t, 10);
  assert.ok(t.tow.aborted && t.tow.rise === 0 && t.tow.stoodAt === null);
  resetTank(t, 'tow', { launch: 'crouched', throttle: 60 });
  advance(t, 20);
  assert.equal(t.tow.popAt, null);
  assert.equal(t.tow.liftOff, null);
  assert.equal(t.tow.loads.immersed, 0);
});

test('manual and scheduled release match, remove both loads and allow independent coast-down', () => {
  const t = createTank(BEATER, 'tow'), scheduled = createTank(BEATER, 'tow', { releaseAt: 12 });
  advance(t, 12);
  const before = t.forces, line = t.tow.rope, rider = t.tow.loads;
  assert.ok(t.tow.sustained && line.tension > 0);
  releaseTow(t);
  assert.ok(Math.abs((t.forces.ax - before.ax) * t.model.mass - line.fx) < 1e-9);
  assert.ok(Math.abs((rider.az - t.tow.loads.az) * t.tow.mass - line.fz) < 1e-9);
  assert.ok(Math.abs(before.moment - t.forces.moment - line.craftMoment) < 1e-9);
  assert.equal(t.tow.rope.tension, 0);
  assert.deepEqual(advance(t, 8), advance(scheduled, 20));
  assert.ok(t.tow.released && t.tow.rope.tension === 0 && !t.tow.sustained);
  assert.ok(t.tow.loads.clearance < 0 && t.tow.state.speed < t.state.speed / 2);
});
