import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeVescCsv } from '../src/vesc.mjs';
import { sampleAt } from '../src/replay.js';
import { cohort, errors, powerPairs, sagPairs, setupHistory } from '../src/replay-match.js';
import { BEATER } from '../src/beater.js';
import { DRIVE, RUN_HARDWARE, drivePoint } from '../src/propulsion.js';
import { DEFAULTS } from '../src/geom.js';

const header = 'ms_today;input_voltage;current_in;current_motor;erpm;duty_cycle;fault_code;gnss_posTime;gnss_gVel;gnss_hAcc;speed_meters_per_sec';
function row(t, { stamp = -1, speed = 0, amps = 20, volts = 48, erpm = 7000, fault = 0, acc = 2 } = {}) {
  return [t, volts, amps, 2 * amps, erpm, 0.6, fault, stamp, speed, acc, 1234].join(';');
}
const analyze = (rows, date = '07-12') => analyzeVescCsv(['\uFEFF' + header, ...rows].join('\r\n'), { name: `2025-${date}.csv` });

test('GNSS is timed once per valid fix and never filled from the shaft or repeated rows', () => {
  const run = analyze(Array.from({ length: 61 }, (_, i) => {
    const t = i * 100;
    if (i < 2) return row(t);
    if (i < 12) return row(t, { stamp: 20, speed: 1 });
    if (i < 32) return row(t, { stamp: 1000, speed: 7 });
    if (i < 42) return row(t, { stamp: 3000, speed: 2, acc: 25, amps: 0, erpm: 0 });
    if (i < 52) return row(t, { stamp: 4000, speed: 3, amps: 0, erpm: 0 });
    return row(t, { stamp: 8000, speed: 2 });
  }));
  assert.deepEqual(run.fixes.map(f => f.t), [0.02, 4]);
  assert.deepEqual(run.samples.filter(s => s.speedMps !== null).map(s => s.speedMps), [1, 3]);
  assert.equal(run.samples[2].speedMps, null);
  assert.ok(run.fixes[1].flags.includes('fixGap') && run.fixes[1].flags.includes('unpoweredMotion'));
  assert.ok(run.quality.jumpFixes && run.quality.invalidFixes && run.quality.staleRows && run.quality.futureRows);
  assert.throws(() => analyzeVescCsv('not;a;recording'), /ms_today/);
});

test('elapsed time crosses midnight but gaps, faults and duplicate times do not add energy', () => {
  const run = analyze([row(86399900), row(0), row(0), row(100), row(1200), row(1300, { fault: 4 }), row(1400), row(1500)]);
  assert.equal(run.quality.rollovers, 1);
  assert.equal(run.quality.nonIncreasingRows, 1);
  assert.equal(run.quality.faultRows, 1);
  assert.equal(sampleAt(run.samples, 0.6), -1);
  assert.equal(sampleAt(run.samples, 1.3), 3);
  assert.ok(Math.abs(run.summary.observedS - 0.2) < 1e-9);
  assert.ok(Math.abs(run.summary.energyWh - 0.2 * 48 * 20 / 3600) < 1e-9);
  assert.equal(run.fixes.length, 0);
});

test('the two development groups, held-out recordings and unknown or earlier packs stay separate', () => {
  const rows = [row(0), row(100)];
  assert.notEqual(cohort(analyze(rows, '07-15')), cohort(analyze(rows, '07-23')));
  assert.match(setupHistory(analyze(rows, '07-15')), /prior/);
  assert.match(setupHistory(analyze(rows, '07-23')), /Likely EASYFOIL.*possible VESC/);
  assert.equal(setupHistory(analyze(rows, '07-23')), setupHistory(analyze(rows, '09-07')));
  assert.equal(cohort(analyze(rows, '09-07')), 'Held out');
  assert.notEqual(cohort(analyze(rows, '09-01')), 'Held out');
  for (const run of [analyze(rows, '07-06'), analyze(rows, '01-01'), analyze([row(0, { volts: 57 }), row(100)])]) {
    assert.equal(cohort(run), 'Excluded');
    assert.equal(setupHistory(run), '');
    assert.deepEqual(sagPairs(run, 20), []);
  }
});

test('event suggestions remain separate from reviews and do not label an entire file', () => {
  const speed = [0, 0, 1, 2, 3, ...Array(12).fill(5), 0, 0, 0, 0, 0];
  const run = analyze(Array.from({ length: speed.length * 10 }, (_, k) => {
    const j = Math.floor(k / 10), g = Math.floor((k + 4) / 10) - 1;
    const amps = j === 0 || j >= 17 ? 0 : j < 5 ? 45 : 30;
    return row(k * 100, { amps, erpm: amps ? 6500 : 0, stamp: g < 0 ? -1 : g * 1000 + 500, speed: speed[g] });
  }));
  for (const type of ['tow_start_candidate', 'possible_liftoff', 'sustained_tow_candidate']) {
    assert.ok(run.events.some(e => e.type === type));
  }
  assert.deepEqual(powerPairs(run, BEATER, DRIVE, 2), []);
  for (const e of run.events) assert.equal(e.review, undefined);
});

test('hypothetical shaft demand predicts power independently of logged duty and DC current', () => {
  const config = { ...DRIVE, ...RUN_HARDWARE };
  const ref = drivePoint(BEATER, config, { throttle: 0.65, inflow: 4, depth: 1, axis: 0, usedAh: 0, mastGap: 0 });
  const run = analyze([row(0, { erpm: ref.rpm * 2, speed: 4, stamp: 0 }), row(100)], '09-08');
  const event = run.events[0];
  event.review = 'empty';
  event.certainty = 'medium';
  assert.deepEqual(powerPairs(run, BEATER, config, 2), []);
  event.certainty = 'high';
  assert.deepEqual(powerPairs(run, DEFAULTS, config, 2), []);
  assert.deepEqual(powerPairs(run, BEATER, config, NaN), []);
  const [first] = powerPairs(run, BEATER, config, 2);
  assert.ok(Math.abs(first.model - ref.power) < 1e-6);
  Object.assign(run.samples[0], { duty: 0.1, motorA: 2, inputA: 5, powerW: 240 });
  const [second] = powerPairs(run, BEATER, config, 2);
  assert.equal(first.model, second.model);
  assert.notEqual(first.measured, second.measured);
  assert.equal(errors([second]).bias, second.model - 240);
  assert.equal(errors([second]).mae, Math.abs(second.model - 240));
  for (const label of ['uncertain', 'fall', 'release', 'tow', 'flare']) {
    event.review = label;
    assert.deepEqual(powerPairs(run, BEATER, config, 2), []);
  }
});

test('sag check uses disjoint clean steps, including recovery, with no endpoint voltage leakage', () => {
  const rows = Array.from({ length: 41 }, (_, i) => {
    const amps = i >= 10 && i < 25 ? 45 : 20;
    return row(i * 100, { amps, volts: 49 - 0.02 * amps, stamp: Math.floor(i / 10) * 1000, speed: 5 });
  });
  const run = analyze(rows, '09-22');
  assert.deepEqual(sagPairs(run, 18), []);
  run.events[0].type = 'sustained_tow_candidate';
  const pairs = sagPairs(run, 18);
  assert.deepEqual(pairs.map(p => p.measured), [0.5, -0.5]);
  assert.deepEqual(pairs.map(p => p.model), [0.45, -0.45]);
  assert.ok(Math.abs(errors(pairs).mae - 0.05) < 1e-10);
  run.samples[8].flags.push('speedJump');
  assert.deepEqual(sagPairs(run, 18).map(p => p.measured), [-0.5]);
});
