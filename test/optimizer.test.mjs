import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/geom.js';
import { V2_1300 } from '../src/params.js';
import { BEATER } from '../src/beater.js';
import { assess, candidate, dimensions, families, pairedHull } from '../src/optimization-space.js';
import { commands, probes, runTrial, suite } from '../src/optimization-trials.js';
import { optimize, rank, sensitivity, summarize } from '../src/optimizer.js';

test('V2 search limits are inclusive and never resize an oversized draft or the V1 reference', () => {
  for (const family of Object.keys(families)) {
    assert.throws(() => dimensions(family, { L: [1200, 1310] }), /Length/);
    assert.throws(() => dimensions(family, { L: [1310, 1380] }, true), /length/);
    assert.doesNotThrow(() => dimensions(family, { L: [1310, 1370] }, true));
    assert.doesNotThrow(() => dimensions(family, { L: [1200, 1300], widest: [600, 600] }));
    for (const key of ['widest', 'sternWidth']) for (const stretch of [true, false])
      assert.throws(() => dimensions(family, { [key]: [580, 605] }, stretch), /Beam|Stern/);
  }
  const draft = { ...DEFAULTS, L: 1430 };
  assert.match(assess({ p: draft, correction: {} }).issue, /1300/);
  assert.equal(draft.L, 1430);
  assert.match(assess({ p: draft, correction: {} }, true).issue, /1370/);
  assert.match(assess({ p: { ...DEFAULTS, widest: 605 }, correction: {} }).issue, /600/);
  assert.equal(assess({ p: BEATER, correction: {} }).issue, undefined);
});

test('installation is isolated, lateral fit uses the channel and dependent parts follow geometry', () => {
  assert.throws(() => dimensions('hull', { L: [1195, 1200] }), /Length/);
  const genes = Object.fromEntries(dimensions('hull').map(({ key }) => [key, DEFAULTS[key]]));
  assert.match(assess(candidate(DEFAULTS, { ...genes, bottomFull: 2 })).issue, /wall/);
  Object.assign(genes, { widest: 580, sternWidth: 565 });
  const hull = candidate(DEFAULTS, { ...genes, widest: 600 });
  assert.ok(!assess(hull).issue && assess(hull).moment > assess(candidate(DEFAULTS, genes)).moment);
  assert.deepEqual(hull.correction, { podYaw: 0, v2BoxY: 0 });
  const extended = { ...DEFAULTS, towBar: 180 };
  const custom = candidate(extended, { ...hull.genes, propX: 570, podYaw: -3 });
  assert.equal(custom.p.towBar, 0);
  assert.equal(extended.towBar, 180);
  assert.ok(!dimensions('install').some(d => d.key === 'towBar'));
  assert.ok(custom.p.plateLen >= 570 + 20 + custom.p.podLen);
  assert.deepEqual(pairedHull(DEFAULTS, custom), hull);
  const check = g => assess(candidate(DEFAULTS, { ...genes, ...g })).issue;
  assert.equal(check({ v2BoxY: -3 }), undefined);
  assert.match(check({ v2BoxY: 4 }), /Box outside/);
  assert.match(check({ thickness: 180, rockerH: 190 }), /rocker/);
  assert.match(check({ sternWidth: 410, wedgeSpan: 40, wedgeRun: 80, wedgeDeg: 3 }), /channel/);
  assert.match(check({ boxFront: 990 }), /front clearance/);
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
  const make = (heel, whKm) => ({ p: DEFAULTS, build: 4, transport: .8, carry: 12, mass: 25,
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
  const base = { p: { ...V2_1300 } };
  const task = { family: 'hull', seed: 647, samples: 48, generations: 2, population: 2, finalists: 2, twins: true,
    bounds: { L: [1260, 1300], widest: [580, 600], sternWidth: [555, 580], bottomFull: [3.5, 4],
      thickness: [180, 200], deckDrop: [0, 15], rockerH: [90, 140], rockerFromBow: [150, 240], boxFront: [900, 980] } };
  const result = optimize(base, task);
  const { designs, counts, generationsLog } = result;
  assert.deepEqual(base.p, V2_1300);
  assert.equal(counts.generated, 96);
  assert.equal(counts.feasible + result.rejected.reduce((sum, r) => sum + r.count, 0), counts.generated);
  assert.equal(counts.probed, 4);
  assert.equal(counts.full, 8);
  assert.equal(counts.trials, 8 * 18 + 2 * 3);
  assert.ok([...designs, ...result.screenedOut].every(d => d.p.beater || (d.p.L <= 1300 && d.p.widest <= 600)));
  assert.ok(result.rejected.every(r => r.genes.L <= 1300));
  assert.ok(generationsLog[1].parents.some(label => label.startsWith('G2.')));
  const stock = designs.find(d => d.label.startsWith('Stock'));
  const d = designs.find(d => d.genes && d.tier);
  const wedge = designs.find(x => x.correction.wedge);
  const bare = designs.find(x => x.genes && x.p === wedge.p);
  assert.equal(wedge.transport, bare.transport);
  assert.ok(wedge.summary.rail > bare.summary.rail && wedge.summary.whKm > bare.summary.whKm);
  assert.ok(!bare.summary.reserve && bare.transport < stock.transport);
  assert.equal(bare.transport, bare.footprint);
  assert.equal(bare.carry, bare.mass - bare.p.mBattery);
  const previous = designs.find(d => d.label === 'Draft V2');
  assert.equal(previous.summary.passed, 16);
  assert.deepEqual(previous.runs.filter(r => r.reason).map(r => r.key), ['code:right', 'axis:right']);
  assert.equal(previous.summary.whKm, undefined);
  assert.equal(stock.summary.passed, 18);
  assert.ok(stock.summary.reserve && stock.summary.heel < 10);
  assert.equal(d.summary.passed, 18);
  assert.ok(d.summary.heel < previous.summary.heel && d.summary.drift > 0);
  assert.ok(d.runs.filter(r => r.halfTurn).every(r => Math.abs(r.sweep) >= 180));
  assert.equal(d.runs.filter(r => r.whKm != null).length, 2);
  assert.equal(designs.find(d => d.p.beater).summary.whKm, undefined);
  const missing = d.runs.slice(1);
  for (const runs of [missing, [...missing, missing[0]], [{ ...d.runs[0], tick: 1 }, ...missing]]) {
    assert.equal(summarize(runs).whKm, undefined);
    assert.equal(summarize(runs).eligible, false);
  }
  const bounds = Object.fromEntries(Object.entries(d.genes).map(([k, v]) => [k, [v, v]]));
  delete bounds.L;
  delete bounds.widest;
  const [length, delta] = sensitivity(base, { ...task, bounds }, d);
  assert.ok(length.delta > 0 && d.p.L + length.delta <= 1300);
  assert.ok(delta.heel < 0 && delta.whKm > 0 && d.p.widest + delta.delta <= 600);
  assert.deepEqual(optimize(base, task), result);
});
