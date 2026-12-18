import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, clipBelow, polyArea, section } from '../src/geom.js';
import { V2_1300 } from '../src/params.js';
import { BEATER } from '../src/beater.js';
import { createTank, resetTank, stepTank, releaseTow, riderFall, cutThrottle } from '../src/tank.js';
import { boxLimit, heeledImmersion, orientation, rightingPoint, surfaceLoads } from '../src/rails.js';
import { wideCarve } from '../src/handling.js';
import { launchCases, railCases, railRun } from '../src/rail-runs.js';

const close = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);
const centred = { v1BoxY: 0, shaftSign: 0, lipSpan: 0 };
function until(t, time) {
  while (t.state.time < time) stepTank(t);
  return t;
}

test('under tension the rope acts at the transom, legacy ring or V1 deck edge in hull coordinates', () => {
  for (const [p, x, z] of [[DEFAULTS, 0, 14], [{ ...DEFAULTS, towBar: 180 }, -212, 14], [BEATER, 0, BEATER.thickness]]) {
    const t = until(createTank(p, 'handling'), 5);
    const { eye, tension } = t.tow.rope;
    const pos = orientation(t.state)(x / 1000 - t.cgX, -t.handling.cgY, z / 1000 - t.cgZ);
    assert.ok(tension > 0);
    close(eye.dx, pos.x);
    close(eye.dy, pos.y);
    close(eye.dz, pos.z);
  }
});

test('lateral equipment sets the resting list, not a continuing roll bias', () => {
  for (const p of [BEATER, DEFAULTS]) {
    const t = createTank(p, 'handling');
    const { list, cgY, port, starboard } = t.handling;
    assert.ok(p.beater ? cgY < 0 && list > 0 : cgY > 0 && list < 0);
    close(starboard.freeboard - port.freeboard, p.sternWidth / 1000 * Math.sin(list) * Math.cos(t.state.pitch));
    close(t.forces.az, 0, 1e-6);
    close(t.forces.roll, 0, 1e-6);
    close(t.forces.moment, 0, 1e-6);
    const key = p.beater ? 'v1BoxY' : 'v2BoxY';
    assert.throws(() => createTank(p, 'handling', { [key]: boxLimit(p) + 1 }), /Box outside/);
  }
  close(createTank(BEATER, 'handling', { v1BoxY: 15 }).handling.list, -createTank(BEATER, 'handling').handling.list);
});

test('heeled volume and forward reserve agree with independently clipped hull polygons including channel', () => {
  for (const p of [BEATER, { ...DEFAULTS, vescY: 0 }]) {
    const t = createTank(p, 'handling', centred);
    const a = { ...t.state, pitch: -0.03, roll: -0.22, z: 0 };
    const wet = heeledImmersion(t, a, null);
    let volume = 0, reserve = 0;
    for (const { x, dx } of t.strips) {
      const pts = section(p, x * 1000).pts.map(([y, z]) => {
        const r = orientation(a)(x - t.cgX, y / 1000, z / 1000 - t.cgZ);
        return [r.y, r.z];
      });
      const immersed = polyArea(clipBelow(pts, 0)) / Math.cos(a.pitch);
      volume += immersed * dx;
      reserve += (polyArea(pts) / Math.cos(a.pitch) - immersed) *
        Math.max(0, Math.min(dx, x + dx / 2 - p.L * 0.0008));
    }
    close(wet.volume, volume, 1e-10);
    close(wet.bowReserve, reserve, 1e-10);
    assert.ok(wet.rollArm > 0 && wet.pressureY > 0);
    const other = heeledImmersion(t, { ...a, roll: -a.roll }, null);
    close(other.rollArm, -wet.rollArm);
    close(other.pressureY, -wet.pressureY);
  }
});

test('shaft torque reverses independently of the thrust lever and vanishes without load', () => {
  for (const p of [BEATER, { ...DEFAULTS, vescY: 0 }]) {
    const run = (shaftSign, podYaw = 0) => {
      const t = createTank(p, 'handling', { ...centred, withRider: false, shaftSign, podYaw, fins: false });
      close(t.forces.moments.shaft, 0);
      return until(t, podYaw ? 0.5 : 4);
    };
    const right = run(-1), left = run(1), f = right.forces;
    assert.ok(right.state.roll < 0 && f.drive.torque > 0);
    close(right.state.roll, -left.state.roll);
    close(right.handling.starboard.min, left.handling.port.min);
    close(f.moments.shaft, -f.drive.torque * f.shaft.x);
    close(f.roll, Object.values(f.moments).reduce((s, n) => s + n, 0));
    const plus = run(0, 2).forces, minus = run(0, -2).forces;
    assert.ok(plus.thrustY > 0 && plus.moments.thrust > 0 && plus.thrustYaw < 0);
    close(plus.thrustYaw, -minus.thrustYaw);
    close(plus.moments.thrust, -minus.moments.thrust);
    close(plus.shaft.z, minus.shaft.z);
  }
});

test('fixed-trim cross curves refloat each angle; optional dry case is counted once and changes righting', () => {
  for (const p of [BEATER, { ...V2_1300, vescY: 0 }, { ...DEFAULTS, vescY: 0 }]) {
    const hull = createTank(p, 'handling', centred);
    const sealed = createTank(p, 'handling', { ...centred, sealedBox: true });
    const at = (tank, roll) => rightingPoint(tank, roll);
    const r = at(hull, 1.1), l = at(hull, -1.1);
    close(r.moment, -l.moment, 1e-5);
    const wet = heeledImmersion(hull, { ...r, pitch: hull.handling.restPitch }, null);
    close(wet.volume * p.water, hull.model.mass, 1e-4);
    assert.ok(wet.waterI < hull.handling.restWaterI && r.moment < 0);
    const sunk = { pitch: 0, roll: 1, z: -1 };
    const extra = heeledImmersion(sealed, sunk, null).volume - heeledImmersion(hull, sunk, null).volume;
    close(extra, p.boxL * p.boxH * p.boxW * 1e-9);
    // At 1.1 rad the broader stern still carries most of the load. Compare nearer beam ends.
    assert.ok(at(sealed, 1.5).moment < at(hull, 1.5).moment);
    assert.ok(Math.abs(at(hull, 1.5).moment) < Math.abs(r.moment));
  }
});

test('high heel may recover without inversion, while outward buoyancy, ventilation and beam ends are separate', () => {
  const t = until(createTank({ ...V2_1300, towBar: 180 }, 'handling', wideCarve(1, 75)), 17);
  assert.ok(t.state.roll < -35 * Math.PI / 180 && t.forces.moments.hydro > 0);
  const e = t.handling.events;
  assert.ok(e.vent < e.large && e.disk == null && e.righted == null);
  until(t, 24);
  assert.ok(e.righted > t.tow.releasedAt && e.beamEnds == null);
  const hard = railRun(BEATER, {}, wideCarve(1)).handling.events;
  assert.ok(hard.disk < hard.outward && hard.outward < hard.beamEnds);
});

test('imposed fall preserves craft momentum, unlike a continuing glide; bow edge and crown events are separate', () => {
  const t = createTank(DEFAULTS, 'manual');
  for (let i = 0; i < 120; i++) stepTank(t, { throttle: 1, bank: 1, rudder: 1 });
  const a = { ...t.state };
  riderFall(t);
  assert.deepEqual(t.state, a);
  assert.equal(t.tow, null);
  assert.equal(t.handling.events.fall, a.time);
  stepTank(t, { bank: 1, rudder: 1 });
  assert.ok(t.forces.helm > .2);
  const b = t.handling.bow;
  t.state.z = -0.3;
  cutThrottle(t);
  assert.ok(b.buried && b.buriedAt != null && b.onset != null && b.reserve < 1e-9);
  t.state.z = 0.2;
  cutThrottle(t);
  assert.ok(!b.buried && b.emergedAt != null && b.reserve > 0);
});

test('bent tip and fixed wedge require local immersion and flow, with distinct pressure models', () => {
  for (const p of [BEATER, DEFAULTS]) {
    const t = createTank(p, 'handling', { wedge: true });
    const loads = () => surfaceLoads(t, null, orientation(t.state));
    close(loads().fz, 0);
    Object.assign(t.state, { speed: 4, z: 0, pitch: 0, roll: 0 });
    const up = loads();
    assert.ok(up.fz > 0 && up.roll > 0 && up.fx < 0 && up.pitch < 0);
    const surface = t.handling.surfaces.at(-1);
    if (p.beater) {
      surface.angle *= -1;
      close(loads().fz, -up.fz);
    } else {
      const { run, drop } = surface;
      close(drop, run * Math.tan(5 * Math.PI / 180));
      close(up.pitch, (run / 2000 - t.cgX) * up.fz + (t.cgZ + drop / 2000) * up.fx);
      assert.ok(up.yaw > 0);
      t.state.speed = 2;
      close(loads().fz, up.fz / 4);
      t.state.z = t.cgZ + drop / 2000;
      close(loads().tipWet, .5);
      close(loads().fz, up.fz / 8);
      t.state.speed = -2;
      close(loads().fz, 0);
    }
    t.state.z = 1;
    close(loads().fx, 0);
    close(loads().fz, 0);
  }
});

test('wedge must bond outboard of the cutout and hardware with room at the rail', () => {
  const mount = (settings, hull = {}) => createTank({ ...DEFAULTS, ...hull }, 'handling', { wedge: true, ...settings });
  assert.throws(() => mount({ wedgeY: 210 }), /channel/);
  assert.throws(() => mount({ wedgeY: 280 }), /starboard edge/);
  assert.throws(() => mount({}, { plateW: 410 }), /hardware/);
  assert.throws(() => mount({ wedgeDeg: -2 }), /angle/);
});

test('on foil, a starboard rider pulls the stern right and turns the bow left despite positive ground Y', () => {
  for (const p of [BEATER, DEFAULTS]) {
    const turn = (riderTurn, helm = 0) => until(createTank(p, 'handling', { riderTurn, helm }), 14);
    const right = turn(15), left = turn(-15), straight = until(createTank(p, 'handling'), 14);
    assert.equal(straight.settings.helm, 0);
    for (const [t, sign] of [[right, 1], [left, -1]]) {
      const { state: a, tow: { state: b, rope, loads }, forces: f, handling: h } = t;
      assert.ok(loads.flying && rope.tension > 0 && rope.eye.dx < 0);
      close(h.riderY, (b.y - a.y) * Math.cos(a.heading) - (b.x - a.x) * Math.sin(a.heading));
      assert.ok(sign * h.riderY > 0.5 && -sign * rope.craftFy > 0);
      assert.ok(sign * f.towYaw < 0 && sign * a.yawRate < 0 && sign * h.headingChange < 0);
      assert.ok(sign * a.sway > 0 && sign * f.mastForce < 0);
      if (p.beater) assert.ok(sign * f.trim.fy < 0);
    }
    assert.ok(right.state.y > 0 && right.state.heading < straight.state.heading && straight.state.heading < left.state.heading);
    assert.ok(right.handling.starboard.turnMin < straight.handling.starboard.turnMin);
    assert.ok(right.state.roll < straight.state.roll && straight.state.roll < left.state.roll);
    if (!p.beater) {
      const conflict = turn(15, 5);
      assert.deepEqual(conflict.state, right.state);
      assert.equal(conflict.forces.helm, 0);
      assert.ok(conflict.forces.rudderForce < 0);
    }
    const mirror = sign => until(createTank({ ...p, vescY: 0 }, 'handling', { ...centred, riderTurn: sign * 15 }), 14);
    const a = mirror(1), b = mirror(-1);
    for (const key of ['heading', 'roll', 'sway', 'y']) close(a.state[key], -b.state[key]);
    close(a.forces.towYaw, -b.forces.towYaw);
  }
});

test('a wet rail is not a stop, and a stopped launch does not imply any turn result', () => {
  const cases = railCases(BEATER, { withRider: true });
  const run = ramp => railRun(BEATER, { dip: true, releaseAt: 2 }, cases.find(c => c.config.ramp === ramp).config);
  const slow = run(6), fast = run(1);
  assert.equal(slow.time, 20);
  assert.ok(slow.handling.starboard.onset < slow.handling.starboard.time);
  assert.ok(slow.handling.starboard.min < 0 && slow.handling.starboard.turnMin > 0);
  assert.ok(fast.time < 11 && fast.handling.starboard.onset < fast.time);
  assert.match(fast.error, /unresolved/);
  assert.equal(fast.handling.starboard.turnTime, undefined);
  assert.equal(fast.handling.headingChange, undefined);
  assert.deepEqual(run(1), fast);
});

test('dip follows actual standing, with signed line lift only under tension and a repeatable return', () => {
  const cfg = { dip: true, dipHold: 0.75, dipFloor: 5 };
  const t = until(createTank(BEATER, 'handling', cfg), 3);
  const prone = t.tow.rope;
  until(t, 5.5);
  const standing = t.tow.rope;
  assert.ok(t.tow.stoodAt && standing.angle > prone.angle && -standing.fz > -prone.fz);
  close(-standing.fz, standing.tension * Math.sin(standing.angle));
  assert.ok(standing.craftMoment < 0);
  until(t, 6.5);
  close(t.handling.dipAt, t.tow.stoodAt + t.settings.dipDelay);
  close(t.forces.throttle, 0.05);
  assert.ok(t.tow.rope.angle > 0 && t.tow.rope.tension === 0);
  close(t.tow.rope.craftMoment, 0);
  until(t, 8);
  close(t.forces.throttle, 0.75);
  const end = t.state;
  resetTank(t, 'handling', cfg);
  assert.deepEqual(until(t, 8).state, end);
  resetTank(t, 'handling', cfg);
  releaseTow(t);
  until(t, 7);
  assert.equal(t.handling.dipAt, undefined);
  close(t.forces.throttle, 0.75);
});

test('matched launch comparisons distinguish wet keel, deck contact and physically invalid positions', () => {
  const cases = launchCases(BEATER, 90);
  const run = ({ hull, config }) => railRun(hull, {}, config).handling.bow;
  const steady = run(cases[0]), dip = run(cases[1]), forward = run(cases.at(-1));
  assert.ok(dip.after.min < steady.after.min && dip.ploughAt > 0 && dip.onset === null);
  assert.ok(forward.onset > forward.ploughAt && forward.after.min < 0);
  assert.equal(forward.buriedAt, undefined);
  assert.ok(forward.after.time >= forward.onset && forward.after.trim < 0);
  const invalid = launchCases(DEFAULTS, 90).at(-1);
  assert.match(railRun(invalid.hull, {}, invalid.config).error, /channel/);
});
