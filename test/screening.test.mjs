import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { V2_1300 } from '../src/params.js';
import { BEATER } from '../src/beater.js';
import { V1_DRIVE } from '../src/propulsion.js';
import { createTank, stepTank, TESTS } from '../src/tank.js';
import { candidates, probes, runTask, summarizeDesign } from '../src/screening.js';

const base = { p: DEFAULTS, drive: TESTS.acceleration, tow: TESTS.tow };
const task = { riderMass: 90, distance: 80, throttle: 75, ramp: 6, hold: 2, pull: 0 };

test('90 kg sweep replays the first rider crossing and interpolates equal-distance energy, not full-run Wh', () => {
  const original = structuredClone(base);
  const [code, axis] = candidates(base, task, {}, true);
  const a = runTask(code, task), b = runTask(axis, task);
  assert.deepEqual(a, runTask(code, task));
  assert.deepEqual(base, original);
  assert.equal(a.status, 'Success');
  assert.equal(b.status, 'Success');
  assert.ok(a.launch > b.launch && a.energy < b.energy);
  const tank = createTank(axis.p, 'tow', { ...axis.drive, ...axis.tow });
  const finish = tank.tow.state.x + task.distance;
  while (tank.state.tick < b.tick - 1) stepTank(tank);
  const before = tank.state.energyWh, x = tank.tow.state.x;
  stepTank(tank);
  assert.ok(x < finish && tank.tow.state.x >= finish && tank.tow.sustained);
  const expected = before + (tank.state.energyWh - before) * (finish - x) / (tank.tow.state.x - x);
  assert.ok(Math.abs(b.energy - expected) < 1e-10);
  assert.ok(b.time < tank.settings.duration);
  assert.ok(b.launch > b.stoodAt && b.flight >= task.hold);
});

test('sweep keeps the Beater length, pack and box convention separate; invalid installations are not simulated', () => {
  const beater = { p: BEATER, drive: V1_DRIVE, tow: { ...TESTS.tow, frontArea: 900 } };
  const designs = candidates(beater, task, { L: 50, boxFront: 50, boxX: 50 }, true);
  assert.equal(designs.length, 9);
  assert.deepEqual(designs.map(d => d.p.boxX), [870, 870, 870, 820, 820, 820, 920, 920, 920]);
  assert.ok(designs.every(d => d.p.L === BEATER.L && d.drive === V1_DRIVE && !('boxFront' in d.p)));
  assert.equal(runTask(designs[1], task).status, 'Success');
  const [, , overhang, shallow] = candidates(base, task, { boxFront: 50, shaftDepth: 90 }, false);
  assert.equal(runTask(overhang, task).status, 'Infeasible');
  assert.equal(runTask(shallow, task).status, 'Out of range');
  assert.equal(runTask({ ...base, tow: { ...base.tow, launch: 'crouched', boardThickness: 50 } }, task).status, 'Infeasible');
});

test('failure, release and constraint violations never receive comparable energy', () => {
  const [d] = candidates(base, task, {}, false);
  for (const [tow, limit, reason] of [
    [{ throttle: 30 }, {}, 'Stayed prone'],
    [{ releaseAt: 12 }, {}, 'Line released'],
    [{}, { pull: 250 }, 'Peak pull over limit'],
    [{}, { hold: 9 }, 'Flight too short at finish'],
    [{}, { distance: 140 }, 'Distance missed'],
  ]) {
    const r = runTask({ ...d, tow: { ...d.tow, ...tow } }, { ...task, ...limit });
    assert.equal(r.status, 'Failed');
    assert.equal(r.reason, reason);
    assert.equal(r.energy, undefined);
  }
});

test('paired sensitivity flags energy reversals and conditional feasibility without imputing failed runs', () => {
  const historical = { ...base, p: V2_1300 };
  const [code, , , narrowAxis] = candidates(historical, task, { widest: 25 }, true);
  const screen = d => probes(d.tow).map(q => runTask(d, task, q));
  const runs = screen(code);
  const comparison = summarizeDesign(screen(narrowAxis), runs);
  assert.ok(comparison.ambiguous && comparison.reversal && comparison.delta > 0);
  const [slow] = candidates(historical, { ...task, throttle: 65 }, {}, false);
  const conditional = screen(slow);
  const result = summarizeDesign(conditional, conditional);
  assert.ok(result.ambiguous && result.passed > 0 && result.passed < conditional.length);
  assert.equal(result.delta, null);
  assert.equal(result.nominal.energy, undefined);
  assert.equal(summarizeDesign(runs, conditional).delta, null);
  assert.equal(runTask({ ...code, drive: { ...code.drive, staticKT: 0.4 } }, task, { kt: 1.1 }).status, 'Out of range');
});
