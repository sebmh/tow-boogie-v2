import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { BEATER } from '../src/beater.js';
import { createTank, cutThrottle, HZ, releaseTow, resetTank, stepTank } from '../src/tank.js';

function drive(tank, seconds, input) {
  for (let i = 0; i < seconds * HZ; i++) stepTank(tank, input);
}

test('manual throttle matches a real ramp, holds past scripted duration, coasts on cut and resets', () => {
  const t = createTank(DEFAULTS, 'manual');
  const scripted = createTank(DEFAULTS, 'handling');
  assert.equal(t.forces.throttle, 0);
  drive(t, 6, { throttle: 1 });
  drive(scripted, 6, { throttle: -1, turn: 1 });
  assert.ok(Math.abs(t.forces.throttle - 0.75) < 1e-9);
  assert.ok(Math.abs(t.state.speed - scripted.state.speed) < 1e-7);
  assert.ok(t.tow.stoodAt > 0);
  const held = t.forces.throttle;
  drive(t, 20);
  assert.equal(t.state.time, 26);
  assert.equal(t.forces.throttle, held);
  assert.ok(t.tow.sustained && t.state.energyWh > scripted.state.energyWh);
  drive(t, 1, { throttle: -1 });
  assert.ok(Math.abs(t.forces.throttle - 0.625) < 1e-9);
  const before = { ...t.state };
  cutThrottle(t);
  assert.deepEqual(t.state, before);
  assert.equal(t.forces.drive.thrust, 0);
  drive(t, 0.5, { throttle: -1 });
  assert.equal(t.forces.throttle, 0);
  drive(t, 0.5, { throttle: 1, turn: -1 });
  assert.ok(t.forces.throttle > 0 && t.forces.helm < 0);
  resetTank(t, 'manual');
  assert.equal(t.forces.throttle, 0);
  assert.equal(t.forces.helm, 0);
  assert.equal(t.state.time, 0);
  assert.throws(() => cutThrottle(scripted), /Manual drive/);
});

test('the same right input steers the V2 rudder or the rider, with opposite bow response on foil', () => {
  for (const [p, steering] of [[DEFAULTS, 'rudder'], [DEFAULTS, 'rider'], [BEATER, 'rider']]) {
    const t = createTank(p, 'manual', { steering });
    drive(t, 6, { throttle: 1 });
    drive(t, 5);
    drive(t, 2, { turn: 1 });
    assert.ok(t.tow.loads.flying && t.handling.manual.angle > 0);
    if (steering === 'rudder') {
      assert.ok(t.forces.helm > 0 && t.forces.rudderForce < 0 && t.state.yawRate > 0);
    } else {
      assert.equal(t.forces.helm, 0);
      assert.ok(t.handling.riderY > 0 && t.forces.towYaw < 0 && t.state.yawRate < 0);
    }
    drive(t, 0.6);
    assert.equal(t.handling.manual.angle, 0);
    releaseTow(t);
    drive(t, 0.5, { turn: -1 });
    assert.equal(t.handling.manual.steering, steering === 'rudder' ? 'rudder' : 'none');
    assert.equal(Math.abs(t.forces.towYaw), 0);
  }
});

test('unloaded V1 has no artificial steering, and manual runs retain motion limits', () => {
  const t = createTank(BEATER, 'manual', { withRider: false });
  const coast = createTank(BEATER, 'manual', { withRider: false });
  drive(t, 2, { throttle: 1, turn: 1 });
  drive(coast, 2, { throttle: 1 });
  assert.deepEqual(t.state, coast.state);
  assert.equal(t.handling.manual.steering, 'none');
  t.state.rollRate = 200;
  assert.throws(() => stepTank(t), /Handling limit/);
});
