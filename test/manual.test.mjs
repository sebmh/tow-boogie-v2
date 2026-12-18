import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { V2_1300 } from '../src/params.js';
import { BEATER } from '../src/beater.js';
import { createTank, cutThrottle, HZ, releaseTow, resetTank, stepTank } from '../src/tank.js';
import { advanceMotion, elevation, ground, seaState, waveFrame, wideCarve } from '../src/handling.js';
import { verticalFlow } from '../src/lake.js';
import { TOW } from '../src/tow.js';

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

test('extended-eye lake waves move both hull and board, replace the tank wave and repeat after reset', () => {
  const t = createTank({ ...V2_1300, towBar: 180 }, 'manual');
  function launch(config) {
    resetTank(t, 'manual', { ...TOW, ...config, hardCarve: false });
    drive(t, 6, { throttle: 5 / 8 });
    drive(t, 5);
    drive(t, 6, { bank: 1 });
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

test('manual throttle reaches 75% in 3.75 seconds, holds past scripted duration, coasts on cut and resets', () => {
  const t = createTank(DEFAULTS, 'manual', TOW);
  const scripted = createTank(DEFAULTS, 'handling');
  assert.equal(t.forces.throttle, 0);
  drive(t, 3.75, { throttle: 1 });
  drive(scripted, 3.75, { throttle: 1, bank: 1 });
  assert.ok(Math.abs(t.forces.throttle - 0.75) < 1e-9);
  assert.ok(t.state.speed > scripted.state.speed);
  const held = t.forces.throttle;
  drive(t, 22.25);
  assert.equal(t.state.time, 26);
  assert.equal(t.forces.throttle, held);
  assert.ok(t.tow.sustained && t.state.energyWh > scripted.state.energyWh);
  drive(t, .75, { throttle: -1 });
  const reduced = t.forces.throttle;
  assert.ok(Math.abs(reduced - .60) < 1e-9);
  drive(t, .5);
  assert.equal(t.forces.throttle, reduced);
  const before = { ...t.state };
  cutThrottle(t);
  assert.deepEqual(t.state, before);
  assert.equal(t.forces.drive.thrust, 0);
  drive(t, 0.5, { throttle: 1, cut: true });
  assert.equal(t.forces.throttle, 0);
  drive(t, 0.5, { throttle: 1, bank: -1 });
  assert.ok(t.forces.throttle > 0 && t.forces.helm === 0 && t.handling.manual.bank < 0);
  drive(t, .75, { throttle: -1 });
  assert.equal(t.forces.throttle, 0);
  resetTank(t, 'manual');
  assert.equal(t.forces.throttle, 0);
  assert.equal(t.forces.helm, 0);
  assert.equal(t.state.time, 0);
  assert.throws(() => cutThrottle(scripted), /Manual drive/);
});

test('held and released carves change heading, ground course and path opposite the rider on both hulls', () => {
  for (const p of [DEFAULTS, BEATER]) for (const mode of ['manual', 'handling']) {
    const runs = [0, 1, -1].map(sign => {
      const t = createTank(p, mode, { riderTurn: sign * 15, helm: 12, steering: 'rudder', hardCarve: false });
      drive(t, 6, { throttle: 5 / 8 });
      drive(t, 5);
      const start = t.state;
      const samples = [];
      for (const seconds of [1, 2, 3, 2]) {
        drive(t, seconds, { bank: t.state.time < 17 ? sign : 0 });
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

test('manual V2 helm turns a loaded tow both ways and centres independently of rider commands', () => {
  for (const sign of [-1, 1]) {
    const t = createTank(DEFAULTS, 'manual');
    drive(t, 3.5, { throttle: 1 });
    drive(t, 8.5);
    const entry = t.state.heading;
    drive(t, 1, { rudder: sign });
    assert.ok(t.tow.rope.tension > 0 && t.tow.loads.flying);
    assert.equal(t.handling.manual.bank, 0);
    assert.equal(t.handling.manual.yaw, 0);
    assert.ok(sign * t.forces.helm > .2 && sign * t.forces.rudderForce < -50);
    assert.ok(sign * (t.state.heading - entry) > .2);
    drive(t, .5, { bank: sign, yaw: -sign, pitch: .1 });
    assert.equal(t.forces.helm, 0);
    assert.ok(t.handling.manual.bank * sign > 0 && t.tow.loads.twistMoment * sign < 0);
  }
});

test('held helm continues through manual release; V1 and scripted tows ignore helm inputs', () => {
  for (const p of [DEFAULTS, BEATER]) {
    const t = createTank(p, 'manual');
    drive(t, 6, { throttle: 5 / 8 });
    drive(t, 5);
    drive(t, .6, { bank: 1, yaw: -.5, pitch: .15, rudder: -1 });
    const helm = t.forces.helm;
    assert.ok(t.handling.manual.bank > 0 && t.tow.loads.twistMoment < 0 && t.tow.pitchInput === .15);
    assert.ok(p.beater ? helm === 0 : helm < -.2);
    releaseTow(t);
    assert.equal(t.forces.helm, helm);
    drive(t, .25, { bank: 1, rudder: -1 });
    assert.equal(t.forces.helm, helm);
    assert.equal(Math.abs(t.forces.towYaw), 0);
    drive(t, 0.6, { bank: 1, yaw: 1 });
    assert.equal(t.forces.helm, 0);
    assert.ok(t.tow.loads.twistMoment > 0);
    drive(t, 0.6, { rudder: 1 });
    if (p.beater) assert.equal(t.forces.helm, 0);
    else assert.ok(t.forces.helm > 0 && t.forces.rudderForce < 0 && t.state.yawRate > 0);
  }
  const scripted = createTank(DEFAULTS, 'handling', { helm: 12, releaseAt: 12 });
  drive(scripted, 14, { rudder: 1 });
  assert.ok(scripted.tow.released && scripted.forces.helm === 0);
});

test('extended-eye progressive bank sustains a loaded sweep and glides along the release velocity', () => {
  const extended = { ...V2_1300, towBar: 180 };
  for (const turn of [1, -1]) {
    const t = createTank(extended, 'manual', TOW);
    drive(t, 5.6, { throttle: 5 / 8 });
    drive(t, 5.4);
    let loaded = 0, braking = 0, angle = 0, previous;
    for (let i = 0; i < 9 * HZ; i++) {
      stepTank(t, { bank: turn });
      const { state: a, forces: f, handling: h, tow: { state: b, rope, loads } } = t;
      const x = b.x - a.x, y = b.y - a.y;
      if (previous) angle += Math.atan2(previous.x * y - previous.y * x, previous.x * x + previous.y * y);
      previous = { x, y };
      assert.ok(rope.tension > 0 && f.helm === 0);
      for (const wing of [loads.front, loads.tail]) {
        const { u, v, w } = wing.point;
        assert.ok(wing.fx * u + wing.fy * v + wing.fz * w <= 0);
      }
      if (rope.craftFx > f.thrustX) braking++;
      const v = ground(b, h.sea), speed = Math.hypot(v.x, v.y);
      const alignment = (rope.worldX * v.x + rope.worldY * v.y) / (rope.tension * speed);
      if (loads.flying && h.waterSpeed < 2 && speed > 5 && Math.abs(alignment) < 0.25 &&
          rope.tension > 250 && f.drive.power > 2500) loaded++;
    }
    assert.ok(loaded > 5 * HZ && braking > HZ);
    assert.ok(-turn * angle > 5.5 && Math.abs(t.tow.sweep.angle - angle) < 1e-10);
    const before = { ...t.tow.state }, craft = { ...t.state };
    const v = ground(before, t.handling.sea), speed = Math.hypot(v.x, v.y);
    releaseTow(t);
    assert.equal(t.tow.rope.tension, 0);
    assert.deepEqual(t.tow.state, before);
    assert.deepEqual(t.state, craft);
    drive(t, 2);
    const b = t.tow.state, dx = b.x - before.x, dy = b.y - before.y;
    assert.equal(t.forces.helm, 0);
    assert.ok((dx * v.x + dy * v.y) / speed > 9 && Math.abs(dx * v.y - dy * v.x) / speed < 0.5);
    assert.ok(t.tow.loads.flying && Math.hypot(b.speed, b.sway) < speed);
    const timed = createTank(extended, 'handling', wideCarve(turn));
    drive(timed, 21);
    assert.ok(timed.tow.released && timed.tow.loads.flying && timed.tow.rope.tension === 0);
    assert.ok(-turn * timed.tow.sweep.angle > 5.5);
  }
});

test('yaw transports signed momentum through zero surge; backing drag opposes motion without reversing the motor', () => {
  const t = createTank(DEFAULTS, 'manual', { withRider: false });
  const a = { ...t.state, speed: 0.001, sway: -2, yawRate: 1 };
  const b = { speed: a.speed };
  advanceMotion(a, b, { yawAcc: 0, rollAcc: 0, ay: 0 }, t.handling.sea, 1 / HZ);
  assert.ok(b.speed < 0);
  const v = ground(b, t.handling.sea);
  assert.ok(Math.abs(v.x - a.speed) < 1e-12 && Math.abs(v.y - a.sway) < 1e-12);
  t.state.speed = -1;
  cutThrottle(t);
  assert.ok(t.forces.ax > 0 && t.forces.lift === 0 && t.forces.axialFlow < 0);
  assert.equal(t.forces.drive.inflow, 0);
  drive(t, 0.1, { throttle: 1 });
  assert.ok(t.state.speed < 0 && t.forces.drive.thrust > 0);
});

test('unloaded V1 has no artificial steering, and manual runs retain motion limits', () => {
  const t = createTank(BEATER, 'manual', { withRider: false });
  const coast = createTank(BEATER, 'manual', { withRider: false });
  drive(t, 2, { throttle: 1, bank: 1, yaw: 1, rudder: 1 });
  drive(coast, 2, { throttle: 1 });
  assert.deepEqual(t.state, coast.state);
  assert.equal(t.forces.helm, 0);
  t.state.rollRate = 200;
  assert.throws(() => stepTank(t), /Handling limit/);
});
