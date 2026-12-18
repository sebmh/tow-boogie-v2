import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { V2_1300 } from '../src/params.js';
import { BEATER } from '../src/beater.js';
import { createTank, HZ, stepTank, TESTS } from '../src/tank.js';
import { compareLab, labRun, labSettings, sampleDesign, scenarios, shortlist, summarizeLab } from '../src/stability-lab.js';

// Historical 90 kg Stability Lab fixture, including its original tow lever.
const base = { p: { ...V2_1300, towBar: 180 }, drive: TESTS.acceleration, tow: TESTS.tow };
const task = { count: 1, seed: 647, finalists: 1, riderMass: 90, throttle: 70, distance: 60, yaw: true, wedge: true };
const [baseline, neutral, port, starboard, wedge, reference] = shortlist(base, task).designs;

test('joint screening repeats, respects fit and preserves the captured hull and separate V1 installation', () => {
  const snapshot = structuredClone(base);
  const batch = { ...task, count: 48, seed: 1, finalists: 3 };
  const plan = shortlist(base, batch);
  assert.deepEqual(plan, shortlist(base, batch));
  assert.deepEqual(snapshot, base);
  assert.ok(plan.feasible > 3 && plan.feasible < batch.count);
  assert.equal(plan.rejected.reduce((n, r) => n + r.count, plan.feasible), batch.count);
  assert.deepEqual(baseline.p, base.p);
  assert.deepEqual(reference.p, BEATER);
  assert.deepEqual(shortlist({ ...base, p: BEATER }, task).designs[0].p, DEFAULTS);
  assert.ok(neutral.moment > baseline.moment && neutral.mass > baseline.mass);
  for (const bounds of [{ L: [1100, 1100] }, { propX: [200, 200] }, { thickness: [150, 150], rockerH: [200, 200] }]) {
    assert.equal(shortlist(base, { ...task, bounds }).feasible, 0);
  }
  assert.throws(() => sampleDesign(DEFAULTS, 1, { propX: [405, 401] }), /propX/);
  const deep = sampleDesign(DEFAULTS, 647, { propX: [600, 600] }).p;
  assert.ok(deep.plateLen >= deep.propX + 20 + deep.podLen && deep.plateLen > DEFAULTS.plateLen);
});

test('matched passive variants use neutral helm, centred V2 case and the same wide right input', () => {
  const stale = { ...base, tow: { ...base.tow, launch: 'crouched', releaseAt: 1, helm: 12, v2BoxY: 3, wedge: true } };
  const right = scenarios.find(s => s.turn === 1);
  const results = [neutral, port, starboard, wedge].map(design => {
    assert.deepEqual(design.p, neutral.p);
    const cfg = labSettings(stale, task, design, right);
    assert.equal(cfg.launch, 'prone');
    assert.equal(cfg.v2BoxY, 0);
    assert.equal(cfg.helm, 0);
    assert.equal(cfg.wedge, design === wedge);
    const r = labRun(stale, task, design, right);
    assert.ok(r.sweep < -180 && r.tick === 24 * HZ && r.status === 'Pass');
    return r;
  });
  assert.equal(port.correction.podYaw, -starboard.correction.podYaw);
  assert.ok(results[1].heel > results[0].heel && results[2].heel < results[0].heel);
  assert.ok(results[3].rail > results[0].rail);
  const v1 = labSettings(stale, task, reference, right);
  assert.equal(v1.packResistance, 17.53);
  assert.ok(v1.v1BoxY < 0 && !v1.wedge);
});

test('cruise interpolates battery energy at rider travel, then continues to the full horizon', () => {
  const result = labRun(base, task, baseline, scenarios[0]);
  const t = createTank(baseline.p, 'handling', labSettings(base, task, baseline, scenarios[0]));
  let travel = 0;
  while (travel < task.distance && t.state.time < t.settings.duration) {
    const a = t.state, v = Math.hypot(t.tow.state.speed, t.tow.state.sway);
    stepTank(t);
    const dx = (v + Math.hypot(t.tow.state.speed, t.tow.state.sway)) / (2 * HZ);
    if (travel + dx >= task.distance) {
      assert.ok(t.tow.sustained && t.state.tick < result.tick);
      assert.ok(Math.abs(result.energy - (a.energyWh + (t.state.energyWh - a.energyWh) * (task.distance - travel) / dx)) < 1e-10);
    }
    travel += dx;
  }
  assert.ok(travel >= task.distance && result.tick === 20 * HZ);
  assert.equal(labRun(base, { ...task, distance: 30 }, baseline, scenarios[0]).energy, undefined);
  assert.equal(labRun(base, { ...task, distance: 100 }, baseline, scenarios[0]).energy, undefined);
});

test('only full matched successes reach the stability front; model stops, wet rails and probe failures are inspectable', () => {
  const runs = scenarios.map(s => labRun(base, task, baseline, s));
  const right = scenarios.findIndex(s => s.turn === 1);
  const wet = labRun(base, task, shortlist(base, { ...task, seed: 430 }).designs[1], scenarios[right]);
  const limit = labRun(base, task, reference, scenarios[1]);
  const high = labRun(base, { ...task, throttle: 75 }, baseline, scenarios[right]);
  assert.equal(wet.reason, 'Wet stern rail');
  assert.ok(limit.tick < 20 * HZ && limit.status === 'Unresolved' && /Beam ends/.test(limit.reason));
  assert.ok(high.tick === 24 * HZ && high.heel >= 35 && high.status === 'Unresolved');
  const summary = summarizeLab(runs);
  assert.ok(summary.eligible && summary.energy > 0 && summary.heel >= runs[right].heel);
  assert.equal(summarizeLab(runs.slice(0, -1)).eligible, false);
  const mixed = summarizeLab(runs.map((r, i) => i === right ? wet : r));
  assert.equal(mixed.status, 'Mixed');
  assert.equal(mixed.energy, undefined);
  const designs = [{ ...baseline, runs, summary }, { ...neutral, summary: mixed },
    { ...reference, summary: { ...summary, heel: 0, rail: 200, bow: 300 } }];
  compareLab(designs);
  assert.ok(summary.front && !mixed.front && !designs[2].summary.front);
});
