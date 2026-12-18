import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { BEATER } from '../src/beater.js';
import { createTank, cutThrottle, HZ, releaseTow, resetTank, stepTank } from '../src/tank.js';
import { elevation, seaState, waveFrame } from '../src/handling.js';
import { verticalFlow } from '../src/lake.js';

function drive(tank, seconds, input) {
  for (let i = 0; i < seconds * HZ; i++) stepTank(tank, input);
}

test('Sierra probes agree across moving frames, including current and vertical flow', () => {
  const cfg = createTank(DEFAULTS, 'manual', { lake: true, windDir: -30, windSpeed: 4, currentSpeed: 0.8, currentDir: 35 }).settings;
  const sea = seaState(cfg), calm = seaState({ ...cfg, currentSpeed: 0 });
  for (const time of [0.8, 14, 173]) {
    const world = t => waveFrame(sea, 21 + t * sea.cx, -31 + t * sea.cy, t);
    const local = waveFrame(sea, 19 + time * sea.cx, -30 + time * sea.cy, time, Math.PI / 2);
    const surface = elevation(world(time), 0);
    assert.ok(Math.abs(surface - elevation(local, -1, -2)) < 1e-12);
    assert.ok(Math.abs(surface - elevation(waveFrame(calm, 21, -31, time), 0)) < 1e-12);
    const dt = 1e-5;
    const rate = (elevation(world(time + dt), 0) - elevation(world(time - dt), 0)) / (2 * dt);
    assert.ok(Math.abs(rate - verticalFlow(local, -1, -2)) < 1e-8);
    assert.ok(Math.abs(verticalFlow(local, -1, -2, 20)) < 1e-7);
  }
});

test('lake waves move both hull and board, replace the tank wave and repeat after reset', () => {
  const t = createTank(DEFAULTS, 'manual');
  function launch(config) {
    resetTank(t, 'manual', config);
    drive(t, 6, { throttle: 1 });
    drive(t, 5);
    drive(t, 6, { turn: 1 });
    assert.ok(t.tow.sustained && t.state.heading < 0 && t.forces.helm === 0);
    return { craft: { ...t.state }, rider: { ...t.tow.state }, foil: t.tow.loads.foil };
  }
  const flat = launch({}), lake = launch({ lake: true });
  assert.ok(Math.abs(flat.craft.z - lake.craft.z) > 0.005);
  assert.ok(Math.abs(flat.craft.roll - lake.craft.roll) > 0.005);
  assert.ok(Math.abs(flat.rider.z - lake.rider.z) > 0.001 && Math.abs(flat.foil - lake.foil) > 1);
  assert.deepEqual(launch({ lake: true, waveHeight: 180, waveDir: 125 }), lake);
  assert.deepEqual(launch({ lake: true, lakeStrength: 0 }), flat);
  assert.deepEqual(launch({}), flat);
});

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
  assert.ok(t.forces.throttle > 0 && t.forces.helm === 0 && t.handling.manual.angle < 0);
  resetTank(t, 'manual');
  assert.equal(t.forces.throttle, 0);
  assert.equal(t.forces.helm, 0);
  assert.equal(t.state.time, 0);
  assert.throws(() => cutThrottle(scripted), /Manual drive/);
});

test('held and released carves change heading, ground course and path opposite the rider on both hulls', () => {
  for (const p of [DEFAULTS, BEATER]) for (const mode of ['manual', 'handling']) {
    const runs = [0, 1, -1].map(sign => {
      const t = createTank(p, mode, { riderTurn: sign * 15, helm: 12, steering: 'rudder' });
      drive(t, 6, { throttle: 1 });
      drive(t, 5);
      const start = t.state;
      const samples = [];
      for (const seconds of [1, 2, 3, 2]) {
        drive(t, seconds, { turn: t.state.time < 17 ? sign : 0 });
        const { state: a, forces: f, handling: h, tow } = t;
        assert.equal(f.helm, 0);
        const x = a.x - start.x, y = a.y - start.y;
        const course = a.heading + Math.atan2(a.sway, a.speed);
        if (sign && a.time <= 17) {
          assert.ok(tow.loads.flying && sign * h.riderY > 0.1);
          assert.ok(sign * tow.rope.craftFy < 0 && sign * f.towYaw < 0);
          assert.ok(sign * f.mastForce < 0 && (p.beater || sign * f.rudderForce < 0));
        }
        if (sign) assert.ok(Math.abs(h.turn.courseChange - (course - start.heading - Math.atan2(start.sway, start.speed))) < 0.001);
        samples.push({ heading: a.heading, course, cross: y * Math.cos(start.heading) - x * Math.sin(start.heading) });
      }
      if (mode === 'manual') assert.equal(t.handling.manual.angle, 0);
      return samples;
    });
    for (const [run, sign] of [[runs[1], 1], [runs[2], -1]]) {
      for (const [i, point] of run.entries()) {
        const neutral = runs[0][i];
        for (const key of ['heading', 'course', 'cross']) {
          assert.ok(sign * (point[key] - neutral[key]) < 0, `${p.L} ${mode} ${sign} ${i}: ${key}`);
        }
        if (i >= 2) assert.ok(sign * point.cross < -2);
      }
    }
  }
});

test('release centres steering and requires fresh recovery input on V2; V1 remains rudderless', () => {
  for (const p of [DEFAULTS, BEATER]) {
    const t = createTank(p, 'manual');
    drive(t, 6, { throttle: 1 });
    drive(t, 5);
    drive(t, 2, { turn: 1 });
    assert.ok(t.handling.manual.angle > 0 && t.forces.helm === 0);
    releaseTow(t);
    drive(t, 1, { turn: 1 });
    assert.equal(t.forces.helm, 0);
    assert.equal(t.handling.manual.angle, 0);
    assert.equal(t.handling.manual.steering, p.beater ? 'none' : 'rudder');
    assert.equal(Math.abs(t.forces.towYaw), 0);
    drive(t, 0.1);
    drive(t, 0.6, { turn: 1 });
    if (p.beater) assert.equal(t.forces.helm, 0);
    else assert.ok(t.forces.helm > 0 && t.forces.rudderForce < 0 && t.state.yawRate > 0);
  }
  const scripted = createTank(DEFAULTS, 'handling', { helm: 12, releaseAt: 12 });
  drive(scripted, 14);
  assert.ok(scripted.tow.released && scripted.forces.helm === 0);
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
