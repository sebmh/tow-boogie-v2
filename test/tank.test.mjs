import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, CASES, appendageParts } from '../src/geom.js';
import { DRIVE, RUN_HARDWARE, drivePoint, propeller } from '../src/propulsion.js';
import { createTank, resetTank, stepTank, HZ } from '../src/tank.js';
import { BEATER } from '../src/beater.js';

function advance(tank, seconds) {
  for (let i = 0; i < seconds * HZ; i++) stepTank(tank);
  return { ...tank.state, ...tank.forces };
}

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
