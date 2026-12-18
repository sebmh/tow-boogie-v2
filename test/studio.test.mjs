import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { V2_1300, loadParams, saveParams } from '../src/params.js';
import { BEATER } from '../src/beater.js';
import { createTank, HZ } from '../src/tank.js';
import { drivePlayback, recordDrive } from '../src/drive-record.js';
import { driveTrial } from '../src/drive-trial.js';
import { installation, readDesigns, saveDesign } from '../src/hull-library.js';

function design(name, edits = {}) {
  return { name, p: { ...DEFAULTS, ...edits }, mount: installation() };
}

test('local V2 snapshots preserve loading and mounts, refuse replacement and never write viewer settings', () => {
  const data = new Map([['towboogie-hullconcept.v1', '{"widest":610}']]);
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const draft = design(' Original ', { mBattery: 14 });
  draft.mount.podYaw = -1;
  saveDesign(draft, storage);
  draft.p.widest += 50;
  draft.mount.podYaw = 2;
  assert.throws(() => saveDesign({ ...draft, name: 'original' }, storage), /name is taken/);
  saveDesign({ ...draft, name: 'Wide' }, storage);
  const copies = readDesigns(storage);
  assert.deepEqual(copies.map(d => [d.name, d.p.widest, d.p.mBattery, d.mount.podYaw]),
    [['Original', 600, 14, -1], ['Wide', 650, 14, 2]]);
  assert.equal(data.get('towboogie-hullconcept.v1'), '{"widest":610}');
  assert.throws(() => saveDesign(design('Invalid', { L: NaN }), storage), /Invalid V2/);
  assert.throws(() => saveDesign({ ...draft, p: BEATER }, storage), /Invalid V2/);
  assert.equal(readDesigns(storage).length, 2);
});

test('empty viewer settings follow stock; edited pre-1250 hulls keep their omitted dimensions on reload', () => {
  let raw = JSON.stringify({ _diff: true });
  const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
  assert.deepEqual(loadParams(storage), DEFAULTS);
  raw = JSON.stringify({ _diff: true, widest: 610, mBattery: 14 });
  const custom = loadParams(storage);
  assert.deepEqual(custom, { ...V2_1300, widest: 610, mBattery: 14 });
  saveParams(custom, storage);
  assert.deepEqual(loadParams(storage), custom);
  saveParams({ ...DEFAULTS, widest: 610 }, storage);
  assert.deepEqual(loadParams(storage), { ...DEFAULTS, widest: 610 });
  saveParams(DEFAULTS, storage);
  assert.deepEqual(loadParams(storage), DEFAULTS);
});

test('a saved trailing tab stays archived, never becoming a wedge when another variant is saved', () => {
  const original = design('Legacy');
  original.mount = { v2BoxY: 1, podYaw: 2, sealedBox: false, flap: true, flapChord: 80, flapY: 125, flapSpan: 90, flapDeg: -4 };
  let raw = JSON.stringify([original]);
  const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
  const next = design('Test');
  next.mount.wedge = true;
  saveDesign(next, storage);
  assert.deepEqual(JSON.parse(raw)[0], original);
  const [old, saved] = readDesigns(storage);
  assert.ok(old.retiredTab && !old.mount.wedge && old.mount.podYaw === 2);
  assert.deepEqual(saved, next);
});

test('an unchanged trial and custom ghost reproduce a captured drive across edits, cut, release and backward seeks', () => {
  const p = { ...DEFAULTS }, tape = recordDrive(createTank(p, 'manual', { lake: true, currentSpeed: .3 }));
  for (let i = 0; i < 14 * HZ; i++) {
    if (i === 13 * HZ) tape.act('release');
    if (i === 13 * HZ + 7) tape.act('cut');
    tape.advance({ throttle: +(i < 3.5 * HZ), rudder: +(i >= 12 * HZ), bank: +(i >= 12 * HZ), yaw: -.1 });
  }
  p.widest += 50;
  const original = driveTrial(tape), wide = driveTrial(tape, design('Wide', { widest: 630 }));
  const same = driveTrial(tape, design('Same'));
  for (const key of ['heel', 'rail', 'bow', 'takeoff', 'accel', 'distance', 'efficiency', 'energy']) {
    assert.ok(Number.isFinite(same[key]), `${key}: ${same.warning}`);
    assert.equal(original[key], same[key]);
  }
  assert.equal(same.energy, tape.tank.state.energyWh);
  assert.notEqual(wide.heel, same.heel);
  const exact = drivePlayback(tape, same), other = drivePlayback(tape, wide);
  for (const tick of [14 * HZ, 13 * HZ, 13 * HZ + 7, 20, 12 * HZ + 19, 14 * HZ]) {
    exact.seek(tick);
    other.seek(tick);
    assert.deepEqual(exact.tank.state, exact.ghost.state);
    assert.deepEqual(exact.tank.tow.state, exact.ghost.tow.state);
    assert.deepEqual(exact.tank.state, other.tank.state);
    assert.equal(other.ghost.p.widest, 630);
  }
  assert.equal(other.ghost.state.energyWh, wide.energy);
  assert.equal(other.ghost.tow.released, true);
});

test('V1 source preserves drive, water and gear on V2, with independent mounts and no score for an incomplete launch', () => {
  const tape = recordDrive(createTank({ ...BEATER, water: 1020 }, 'manual', { riderMass: 84, v1BoxY: -10 }));
  for (let i = 0; i < 3 * HZ; i++) tape.advance({ rudder: 1, throttle: 1 });
  const next = design('Mounted');
  next.mount.v2BoxY = 2;
  const result = driveTrial(tape, next), pair = drivePlayback(tape, result);
  pair.seek(3 * HZ);
  assert.equal(pair.tank.forces.helm, 0);
  assert.ok(pair.ghost.forces.helm > 0);
  assert.equal(pair.ghost.handling.boxY, 2);
  assert.equal(pair.ghost.p.propD, BEATER.propD);
  assert.equal(pair.ghost.p.water, 1020);
  for (const key of ['riderMass', 'capacity', 'propPitch', 'packResistance']) assert.equal(result.settings[key], tape.settings[key]);
  assert.match(result.warning, /No sustained takeoff/);
  assert.equal(result.energy, undefined);
  const rejected = driveTrial(tape, design('Too narrow', { channelW: 300 }));
  assert.match(rejected.warning, /Stopped.*Box outside/);
  assert.equal(rejected.efficiency, undefined);
  assert.equal(rejected.frames.length, 0);
});

test('a stopped recording cannot reward a short run even with eligible empty-craft travel', () => {
  const tape = recordDrive(createTank(DEFAULTS, 'manual', { withRider: false }));
  for (let i = 0; i < 6 * HZ; i++) tape.advance({ throttle: +(i < 2.5 * HZ) });
  const full = driveTrial(tape);
  assert.ok(full.efficiency > 0);
  tape.stop = 'Stopped at model limit';
  const partial = driveTrial(tape, design('Control'));
  assert.equal(partial.distance, full.distance);
  assert.match(partial.warning, /Partial source/);
  assert.equal(partial.efficiency, undefined);
});
