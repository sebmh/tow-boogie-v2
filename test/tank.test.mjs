import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, CASES } from '../src/geom.js';
import { createTank, resetTank, stepTank, HZ } from '../src/tank.js';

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
