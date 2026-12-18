import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { BEATER } from '../src/beater.js';
import { assess, candidate, dimensions, pairedHull } from '../src/optimization-space.js';
import { commands, probes, runTrial, suite } from '../src/optimization-trials.js';
import { optimize, rank, sensitivity, summarize } from '../src/optimizer.js';

test('installation is isolated, lateral fit uses the channel and dependent parts follow geometry', () => {
  assert.throws(() => dimensions('hull', { L: [1195, 1200] }), /Length/);
  const genes = Object.fromEntries(dimensions('hull').map(({ key }) => [key, DEFAULTS[key]]));
  const hull = candidate(DEFAULTS, { ...genes, widest: 630 });
  assert.ok(!assess(hull).issue && assess(hull).moment > assess(candidate(DEFAULTS, genes)).moment);
  assert.deepEqual(hull.correction, { podYaw: 0, v2BoxY: 0 });
  const custom = candidate(DEFAULTS, { ...hull.genes, propX: 570, podYaw: -3, towBar: 90 });
  assert.ok(custom.p.plateLen >= 570 + 20 + custom.p.podLen);
  assert.deepEqual(pairedHull(DEFAULTS, custom), hull);
  const check = g => assess(candidate(DEFAULTS, g)).issue;
  assert.equal(check({ v2BoxY: -3 }), undefined);
  assert.match(check({ v2BoxY: 4 }), /Box outside/);
  assert.match(check({ thickness: 180, rockerH: 190 }), /rocker/);
  assert.match(check({ sternWidth: 410, flapSpan: 180, flapChord: 80, flapDeg: 3 }), /strap/);
  assert.match(check({ propX: 200 }), /Drive/);
  assert.match(check({ topPlateW: 100 }), /reinforcement/);
});

test('event gates reject a short turn, non-standing launch and beam ends without crediting energy', () => {
  const right = suite.find(c => c.key === 'code:right');
  const early = runTrial({ p: DEFAULTS }, { ...right, seconds: 15 });
  assert.ok(early.launch > 0 && early.sweep < 0 && early.sweep > -180);
  assert.match(early.reason, /Half turn/);
  const slow = runTrial({ p: DEFAULTS }, { ...right, id: 'gradual', bank: 0, seconds: 6 });
  assert.match(slow.reason, /stand|aborted/);
  const stop = runTrial({ p: BEATER }, probes[1]);
  assert.equal(stop.status, 'Unresolved');
  assert.match(stop.reason, /Beam ends/);
  assert.equal(stop.whKm, undefined);
  for (const c of suite) assert.equal(commands(c, 15).rudder, 0);
});

test('Pareto sorting separates strict dominance, opposing objectives, failures and V1', () => {
  const make = (heel, whKm) => ({ p: DEFAULTS, build: 4, foam: 60, mass: 25,
    summary: { eligible: true, heel, rail: 50, bow: 90, launchHeel: 5, whKm, launch: 10, turn: 6 } });
  const stable = make(5, 150), efficient = make(7, 145), worse = make(7, 151);
  const v1 = { ...make(1, 100), p: BEATER }, failed = make(1, 95);
  failed.summary.eligible = false;
  const sorted = rank([worse, v1, stable, failed, efficient]);
  assert.equal(sorted.length, 3);
  assert.equal(stable.tier, 1);
  assert.equal(efficient.tier, 1);
  assert.equal(worse.tier, 2);
  assert.ok(!failed.tier && !v1.tier);
});

test('seeded generations are repeatable and confirmation reuses exactly three matched probes', () => {
  const base = { p: { ...DEFAULTS } };
  const task = { family: 'hull', seed: 647, samples: 48, generations: 2, population: 2, finalists: 1 };
  const result = optimize(base, task);
  const { designs, counts, generationsLog } = result;
  assert.deepEqual(base.p, DEFAULTS);
  assert.equal(counts.generated, 96);
  assert.equal(counts.feasible + result.rejected.reduce((sum, r) => sum + r.count, 0), counts.generated);
  assert.equal(counts.probed, 4);
  assert.equal(counts.full, 3);
  assert.equal(counts.trials, 3 * 18 + 3 * 3);
  assert.ok(generationsLog[1].parents.some(label => label.startsWith('G2.')));
  const stock = designs.find(d => d.label.startsWith('Stock'));
  const d = designs.find(d => d.genes);
  assert.equal(stock.summary.passed, 18);
  assert.equal(d.summary.passed, 18);
  assert.ok(d.summary.heel < stock.summary.heel && d.summary.whKm > stock.summary.whKm);
  assert.ok(d.runs.filter(r => r.halfTurn).every(r => Math.abs(r.sweep) >= 180));
  assert.equal(d.runs.filter(r => r.whKm != null).length, 2);
  assert.equal(designs.find(d => d.p.beater).summary.whKm, undefined);
  const missing = d.runs.slice(1);
  for (const runs of [missing, [...missing, missing[0]], [{ ...d.runs[0], tick: 1 }, ...missing]]) {
    assert.equal(summarize(runs).whKm, undefined);
    assert.equal(summarize(runs).eligible, false);
  }
  const bounds = Object.fromEntries(Object.entries(d.genes).map(([k, v]) => [k, [v, v]]));
  bounds.widest = [675, 700];
  const [delta] = sensitivity(base, { ...task, bounds }, d);
  assert.ok(delta.heel > 0 && delta.whKm < 0);
  assert.deepEqual(optimize(base, task), result);
});
