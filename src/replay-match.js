import { shaftDemand } from './propulsion.js';

const recordingDay = run => run.name.match(/2025-(\d\d-\d\d)(?!\d)/)?.[1];

export function cohort(run) {
  if (run.pack !== 'presumed_12s_lipo') return 'Excluded';
  const day = recordingDay(run);
  if (day >= '09-07') return 'Held out';
  if (day >= '07-23' && day <= '09-01') return 'Development · Jul 23–Sep 1';
  if (day >= '07-12' && day <= '07-15') return 'Development · Jul 12–15';
  return 'Excluded';
}

export function setupHistory(run) {
  if (cohort(run) === 'Excluded') return '';
  return recordingDay(run) < '07-23' ? 'Probable prior setup' : 'Likely EASYFOIL · possible VESC changes';
}

function median(values) {
  values.sort((a, b) => a - b);
  return (values[(values.length - 1) >> 1] + values[values.length >> 1]) / 2;
}

// Mirror the calibration windows. Candidate types select electrical activity,
// not rider labels. A review cannot change the frozen evaluation population.
export function sagPairs(run, resistance) {
  const pairs = [];
  if (cohort(run) === 'Excluded') return pairs;
  const { samples } = run;
  for (const event of run.events) {
    if (!['tow_start_candidate', 'sustained_tow_candidate'].includes(event.type)) continue;
    for (let i = event.startIndex; i <= event.endIndex && samples[i].t <= event.endS - 1.5; i++) {
      const t = samples[i].t;
      let j = i;
      while (j <= event.endIndex && samples[j].t < t + 1.5) j++;
      const rows = samples.slice(i, j);
      if (rows.some(s => s.inputA <= 0 || s.flags.some(f => f !== 'midnight'))) continue;
      const a = rows.filter(s => s.t < t + 0.5), b = rows.filter(s => s.t >= t + 1);
      const initial = a.map(s => s.inputA), final = b.map(s => s.inputA);
      if ([initial, final].some(x => x.length < 5 || Math.max(...x) - Math.min(...x) > 7)) continue;
      const rise = median(final) - median(initial);
      if (Math.abs(rise) < 15) continue;
      const measured = median(a.map(s => s.voltageV)) - median(b.map(s => s.voltageV));
      pairs.push({ t, measured, model: rise * resistance / 1000 });
      i = j - 1;
    }
  }
  return pairs;
}

// A hypothetical fully immersed prop at logged shaft speed and GNSS advance.
// No measured power, motor current or duty enters the prediction.
export function powerPairs(run, p, config, poles) {
  const pairs = [];
  if (cohort(run) === 'Excluded' || !p?.beater || !Number.isInteger(poles) || poles < 1) return pairs;
  let event = 0;
  for (const fix of run.fixes) {
    const i = fix.sampleIndex, s = run.samples[i];
    while (run.events[event].endIndex < i) event++;
    const e = run.events[event];
    if (e.review !== 'empty' || e.certainty !== 'high' || fix.flags.length ||
        s.fault || s.erpm <= 0 || s.inputA <= 0 || s.flags.includes('rpmFlare')) continue;
    const rpm = s.erpm / poles;
    if (fix.speedMps >= rpm * config.propPitch / 60000) continue;
    const point = shaftDemand(p, config, rpm, fix.speedMps, 1, 0);
    pairs.push({ t: fix.t, measured: s.powerW, model: point.demand, infeasible: point.motorVoltage > s.voltageV });
  }
  return pairs;
}

export function errors(pairs) {
  if (!pairs.length) return null;
  let model = 0, measured = 0, absolute = 0;
  for (const pair of pairs) {
    model += pair.model;
    measured += pair.measured;
    absolute += Math.abs(pair.model - pair.measured);
  }
  const count = pairs.length;
  return { count, model: model / count, measured: measured / count, mae: absolute / count, bias: (model - measured) / count };
}
