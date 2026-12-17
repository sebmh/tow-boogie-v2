// Offline VESC Tool CSV analysis. No I/O, coordinates or shaft-derived speed.
const DAY = 86400000;
const required = ['ms_today', 'input_voltage', 'current_in', 'current_motor',
  'erpm', 'duty_cycle', 'fault_code', 'gnss_posTime', 'gnss_gVel', 'gnss_hAcc'];
const laterDates = new Set('07-12 07-13 07-14 07-15 07-23 07-30 08-10 08-14 08-18 08-23 09-01 09-07 09-08 09-22 10-17'.split(' '));
const median = a => {
  if (!a.length) return null;
  a.sort((x, y) => x - y);
  return (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2;
};
const mark = (s, flag) => { if (!s.flags.includes(flag)) s.flags.push(flag); };
const number = x => x?.trim() ? Number(x) : NaN;

function parse(text, quality) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const header = lines[0].split(';').map(s => s.trim());
  const cols = required.map(key => {
    const c = header.indexOf(key);
    if (c < 0 || header.lastIndexOf(key) !== c) throw new Error(`Missing or duplicate column: ${key}`);
    return c;
  });
  const samples = [], candidates = [];
  let base, prevMs, day = 0, block = 0, broken = false, lastFix = -Infinity;
  for (let line = 1; line < lines.length; line++) {
    if (!lines[line].trim()) continue;
    const row = lines[line].split(';');
    const [ms, voltageV, inputA, motorA, erpm, duty, fault, pos, speed, acc] =
      cols.map(c => number(row[c]));
    if (!Number.isInteger(ms) || ms < 0 || ms >= DAY ||
        ![voltageV, inputA, motorA, erpm, duty].every(Number.isFinite) ||
        voltageV <= 0 || !Number.isInteger(fault)) {
      throw new Error(`Invalid controller data on line ${line + 1}`);
    }
    const flags = [];
    if (prevMs > DAY - 3600000 && ms < 3600000) {
      day += DAY;
      flags.push('midnight');
      quality.rollovers++;
    } else if (ms <= prevMs) {
      quality.nonIncreasingRows++;
      broken = true;
      continue;
    }
    base ??= ms;
    const t = (day + ms - base) / 1000;
    const prev = samples.at(-1);
    const dt = prev ? t - prev.t : 0;
    if (broken) flags.push('clockDiscontinuity');
    if (dt > 0.5) {
      flags.push('gap');
      quality.gaps++;
      quality.longestGapS = Math.max(quality.longestGapS, dt);
    } else if (prev && (dt < 0.02 || dt > 0.25)) {
      flags.push('irregularTiming');
      quality.irregularIntervals++;
    }
    if (fault) {
      flags.push('fault');
      quality.faultRows++;
      quality.faultCodes[fault] = (quality.faultCodes[fault] ?? 0) + 1;
    }
    if (prev && (dt > 0.5 || broken || fault || prev.fault)) block++;
    const sample = {t, voltageV, inputA, motorA, powerW: voltageV * inputA, erpm,
      duty, fault, speedMps: null, state: 'uncertain', flags, block};
    samples.push(sample);
    prevMs = ms;
    broken = false;

    if (!Number.isInteger(pos) || pos < 0 || pos >= DAY) {
      flags.push('noFix');
      quality.noFixRows++;
      continue;
    }
    // Both clocks are ms of day. Choose the occurrence closest to receipt.
    const lag = ((ms - pos + 1.5 * DAY) % DAY - DAY / 2) / 1000;
    const stamp = day + ms - Math.round(lag * 1000);
    if (lag > 1.5 || lag < -0.05) {
      flags.push(lag > 1.5 ? 'staleFix' : 'futureFix');
      if (lag > 1.5) quality.staleRows++;
      else quality.futureRows++;
      continue;
    }
    if (stamp === lastFix) {
      quality.repeatedRows++;
      continue;
    }
    if (stamp < lastFix) {
      flags.push('fixOrder');
      quality.outOfOrderRows++;
      continue;
    }
    lastFix = stamp;
    if (!Number.isFinite(speed) || speed < 0 || speed > 15 || !(acc > 0 && acc <= 10)) {
      flags.push('invalidFix');
      if (speed > 15) {
        flags.push('speedJump');
        quality.jumpFixes++;
      }
      quality.invalidFixes++;
      continue;
    }
    candidates.push({t: (stamp - base) / 1000, speedMps: speed, hAccM: acc, lagS: lag,
      receipt: samples.length - 1});
  }
  if (samples.length < 2) throw new Error('Need at least two increasing controller timestamps');
  return {samples, candidates};
}

function align(samples, candidates, quality) {
  const fixes = [];
  let i = 0, previous;
  for (const c of candidates) {
    while (i + 1 < samples.length && Math.abs(samples[i + 1].t - c.t) < Math.abs(samples[i].t - c.t)) i++;
    const s = samples[i];
    if (Math.abs(s.t - c.t) > 0.15 || s.block !== samples[c.receipt].block || s.fault ||
        fixes.at(-1)?.sampleIndex === i) {
      mark(samples[c.receipt], 'unalignedFix');
      quality.unalignedFixes++;
      continue;
    }
    const dt = c.t - (previous?.t ?? -Infinity);
    const jump = previous && s.block === previous.block && dt <= 1.5 &&
      Math.abs(c.speedMps - previous.speedMps) > Math.max(1.5, 3 * dt);
    previous = {t: c.t, speedMps: c.speedMps, block: s.block};
    if (jump) {
      mark(s, 'speedJump');
      quality.jumpFixes++;
      continue;
    }
    const last = fixes.at(-1);
    const flags = [];
    if (last && (c.t - last.t > 1.5 || s.block !== samples[last.sampleIndex].block)) {
      flags.push('fixGap');
      mark(s, 'fixGap');
      quality.fixGaps++;
    }
    s.speedMps = c.speedMps;
    if (c.speedMps >= 2 && Math.abs(s.powerW) < 50 && Math.abs(s.erpm) < 500) {
      flags.push('unpoweredMotion');
      mark(s, 'unpoweredMotion');
      quality.unpoweredMotionFixes++;
    }
    fixes.push({t: c.t, speedMps: c.speedMps, hAccM: c.hAccM, lagS: c.lagS,
      sampleIndex: i, flags});
  }
  return fixes;
}

function ranges(rows, predicate, visit) {
  for (let i = 0; i < rows.length;) {
    if (!predicate(rows[i])) { i++; continue; }
    const start = i++;
    while (i < rows.length && rows[i].block === rows[start].block && predicate(rows[i])) i++;
    visit(start, i - 1);
  }
}

// One observation per fix, with robust electrical context, never per held row.
function observations(samples, fixes) {
  let block = 0;
  return fixes.map((f, index) => {
    const k = f.sampleIndex;
    const same = s => s && s.block === samples[k].block && Math.abs(s.t - f.t) <= 0.5;
    let a = k, b = k;
    while (same(samples[a - 1])) a--;
    while (same(samples[b + 1])) b++;
    const window = samples.slice(a, b + 1);
    const good = window.length >= 6 && samples[b].t - samples[a].t >= 0.65 &&
      !window.some(s => s.fault || s.flags.includes('speedJump') || s.flags.includes('rpmFlare'));
    if (!good || f.flags.includes('fixGap') || (index && f.t - fixes[index - 1].t < 0.65)) block++;
    const point = {t: f.t, v: f.speedMps, p: median(window.map(s => s.powerW)),
      r: median(window.map(s => s.erpm)), block, a, b, good, state: 'uncertain'};
    if (!good) block++;
    return point;
  });
}

function classify(samples, fixes) {
  for (const s of samples) {
    if (s.erpm >= 11000) mark(s, 'rpmFlare');
    if (!s.fault && Math.abs(s.powerW) <= 50 && Math.abs(s.erpm) < 500) s.state = 'idle';
  }
  const points = observations(samples, fixes);
  const set = (a, b, state) => {
    for (let k = a; k <= b; k++) points[k].state = state;
  };
  const powered = x => x.good && x.p >= 350 && x.r >= 3000;
  ranges(points, powered, (a, b) => {
    const before = points[a - 1];
    const launch = before && before.block === points[a].block && before.p < 350 &&
      before.v <= 1.6 && points[a].v <= 2 && b - a >= 3;
    let start = false;
    if (launch) {
      const initial = points.slice(a, Math.min(a + 12, b + 1));
      start = initial.filter(x => x.p >= 1400).length >= 2 &&
        initial.some(x => x.v >= before.v + 0.8);
      if (start) {
        let end = a;
        while (end < b && end < a + 11 && points[end].v < 4) end++;
        set(a, end, 'tow_start_candidate');
      }
    }
    // Fast response straight from slow motion is compatible with a rider-free
    // boat, but throttle, waves and current can give the same trace.
    if (launch && b >= a + 5 && points.slice(a, a + 4).some(x => x.v >= 5) &&
        points.slice(a + 3, a + 6).every(x => x.v >= 4.5)) {
      set(a, a + 5, 'unloaded_candidate');
      return;
    }
    let sustained = false;
    ranges(points.slice(a, b + 1), x => x.v >= 4 && x.v <= 7.2 && x.p >= 650, (lo, hi) => {
      lo += a; hi += a;
      if (hi - lo < 9 || points[hi].t - points[lo].t < 8.5) return;
      // Require a continuous progression from a launch, not just fast travel.
      if (!start || (!sustained && lo - a > 30)) return;
      if (!sustained && lo - a >= 3) {
        const pre = points.slice(Math.max(a, lo - 6), lo);
        const post = points.slice(lo, lo + 6);
        if (median(pre.map(x => x.p)) - median(post.map(x => x.p)) >= 350 &&
            median(post.map(x => x.v)) - median(pre.map(x => x.v)) >= 1 &&
            post.every(x => x.r >= 4500 && x.r < 10500)) {
          set(lo - 1, lo, 'possible_liftoff');
          lo++;
        }
      }
      set(lo, hi, 'sustained_tow_candidate');
      sustained = true;
    });
    const after = points.slice(b + 1, b + 5);
    if (start && after.length === 4 && after.every(x => x.block === points[b].block && x.p < 200) &&
        after[3].v < 2 && (points[b].v - after[3].v >= 1 || (!sustained && b - a <= 20))) {
      set(b + 1, b + 4, 'abort_release_candidate');
    }
  });
  for (let i = 0; i < points.length; i++) {
    const x = points[i];
    const prev = points[i - 1];
    if (prev && prev.block === x.block && prev.state === x.state && x.state !== 'uncertain') {
      x.a = prev.b + 1;
    }
    if (x.state === 'uncertain' && x.v < 2) continue;
    for (let j = x.a; j <= x.b; j++) {
      if (x.state !== 'uncertain' || samples[j].state === 'idle') samples[j].state = x.state;
    }
  }
  // A motor-side load loss is not proof that the tow line was released.
  ranges(samples, s => !s.fault && s.erpm >= 11000 && s.powerW >= 0 && s.powerW < 600 &&
    s.duty >= 0.65, (a, b) => {
    if (samples[b].t - samples[a].t < 0.15 || b - a < 2) return;
    for (let i = a; i <= b; i++) samples[i].state = 'unloaded_candidate';
  });
}

const reasons = {
  idle: 'Low input and low electrical RPM; not necessarily stationary',
  uncertain: 'Insufficient or conflicting evidence; no rider inference',
  tow_start_candidate: 'Slow entry, rising ground speed and repeated high input',
  possible_liftoff: 'Start followed by persistent fast powered motion; drop in median input with speed gain',
  sustained_tow_candidate: 'Start-linked sustained powered speed band; compatible with foiling or free running',
  abort_release_candidate: 'Low input and slowing or early cutoff after start; intentional stop also possible'
};

function summarize(samples, fixes) {
  const events = [];
  let observedS = 0, energyWh = 0, peakVoltageV = 0, peakPowerW = -Infinity, peakInputA = -Infinity;
  let start = 0, speeds = [], powers = [], eventWh = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i], prev = samples[i - 1], next = samples[i + 1];
    peakVoltageV = Math.max(peakVoltageV, s.voltageV);
    peakPowerW = Math.max(peakPowerW, s.powerW);
    peakInputA = Math.max(peakInputA, s.inputA);
    if (prev && s.block === prev.block) {
      const dt = s.t - prev.t;
      observedS += dt;
      const wh = (s.powerW + prev.powerW) * dt / 7200;
      energyWh += wh;
      if (i > start) eventWh += wh;
    }
    powers.push(s.powerW);
    if (s.speedMps !== null) speeds.push(s.speedMps);
    if (next && next.state === s.state && next.block === s.block) continue;
    const type = s.state;
    const evidence = reasons[type] ?? (s.flags.includes('rpmFlare')
      ? 'High electrical RPM at low input; motor-side unloading only, rider unknown'
      : 'Rapid acceleration from slow entry; possible rider-free run, not established');
    events.push({type, startS: samples[start].t, endS: s.t, startIndex: start, endIndex: i,
      confidence: type === 'idle' ? 'high' : type === 'uncertain' ? 'none' :
        type === 'tow_start_candidate' || type === 'sustained_tow_candidate' ? 'medium' : 'low',
      evidence, fixCount: speeds.length, medianSpeedMps: median(speeds),
      medianPowerW: median(powers), energyWh: eventWh});
    start = i + 1;
    speeds = []; powers = []; eventWh = 0;
  }
  return {events, summary: {sampleCount: samples.length, fixCount: fixes.length,
    durationS: samples.at(-1).t, observedS, energyWh, peakVoltageV, peakPowerW, peakInputA}};
}

export function analyzeVescCsv(text, {name = ''} = {}) {
  if (typeof text !== 'string' || typeof name !== 'string') throw new TypeError('Expected CSV text and optional filename strings');
  const quality = {gaps: 0, longestGapS: 0, irregularIntervals: 0, rollovers: 0, nonIncreasingRows: 0,
    faultRows: 0, faultCodes: {}, noFixRows: 0, staleRows: 0, futureRows: 0, repeatedRows: 0,
    outOfOrderRows: 0, invalidFixes: 0, unalignedFixes: 0, jumpFixes: 0, fixGaps: 0, unpoweredMotionFixes: 0};
  const {samples, candidates} = parse(text, quality);
  const fixes = align(samples, candidates, quality);
  classify(samples, fixes);
  const {events, summary} = summarize(samples, fixes);
  const date = name.match(/2025-(\d\d-\d\d)(?!\d)/)?.[1];
  const pack = date === '07-06' ? 'likely_52v_liion' :
    laterDates.has(date) && summary.peakVoltageV <= 51 ? 'presumed_12s_lipo' : 'unknown';
  return {name, pack, samples, fixes, events, summary, quality};
}
