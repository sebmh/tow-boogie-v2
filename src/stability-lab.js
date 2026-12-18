import { DEFAULTS, bottomHalf, section } from './geom.js';
import { BEATER } from './beater.js';
import { DRIVE, V1_DRIVE } from './propulsion.js';
import { createTank, HZ, stepTank, TESTS } from './tank.js';
import { wideCarve } from './handling.js';
import { rightingPoint } from './rails.js';
import { fitIssue } from './screening.js';
import { servoBoxSpan } from './servobox.js';
import { TOW } from './tow.js';

export const ranges = [
  ['L', 'Length', 1100, 1500, 10],
  ['sternWidth', 'Stern', 350, 650, 5],
  ['thickness', 'Thickness', 150, 250, 5],
  ['rockerH', 'Rocker', 75, 200, 5],
  ['boxFront', 'Case front X', 890, 1000, 5],
  ['shaftDepth', 'Shaft depth', 150, 300, 5],
  ['propX', 'Prop X', 200, 600, 5],
  ['podYaw', 'Pod yaw ±°', 0, 5, 0.5],
  ['flapSpan', 'Flap span', 40, 180, 5],
  ['flapChord', 'Flap chord', 25, 120, 5],
  ['flapDeg', 'Flap angle °', -6, 10, 0.5],
];
export const scenarios = [
  { name: 'Gradual · cruise', cruise: true },
  { name: 'Hard launch', ramp: 1 },
  { name: 'Dip + reapply', dip: true },
  { name: 'Wide right', turn: 1 },
  { name: 'Wide left', turn: -1 },
  { name: 'Release', releaseAt: 16 },
  { name: 'Chop + crosswind', weather: true },
  { name: 'Cruise · KT −10%', cruise: true, kt: 0.9, check: 0 },
  { name: 'Hard · KT +10%', ramp: 1, kt: 1.1, check: 1 },
  { name: 'Dip · wet CdA +20%', dip: true, area: 1.2, check: 2 },
  { name: 'Right · sealed case', turn: 1, sealedBox: true, check: 3 },
  { name: 'Left · vent loss +20 pp', turn: -1, vent: 20, check: 4 },
];

// Successive Halton points cover the joint space without a Cartesian product.
function fraction(index, base) {
  let value = 0, place = 1;
  while (index > 0) {
    place /= base;
    value += place * (index % base);
    index = Math.floor(index / base);
  }
  return value;
}

export function sampleDesign(p, index, bounds) {
  const bases = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31];
  const fields = ranges.map(([key, , min, max, step], i) => {
    const [low, high] = bounds?.[key] ?? [min, max];
    if (!(low >= min && high <= max && low <= high && Number.isInteger((low - min) / step) &&
        Number.isInteger((high - min) / step))) throw new RangeError(`Invalid ${key} range.`);
    return [key, low + step * Math.floor(fraction(index, bases[i]) * (1 + Math.floor((high - low) / step)))];
  });
  const { podYaw, flapSpan, flapChord, flapDeg, ...shape } = Object.fromEntries(fields);
  const { L, sternWidth, propX } = shape;
  const channelLen = Math.min(p.channelLen, L - p.rockerFromBow);
  const hull = { ...p, ...shape, widest: Math.max(p.widest, sternWidth),
    channelLen, trackFront: Math.min(p.trackFront, channelLen - 5), bowHandleX: L - (p.L - p.bowHandleX),
    plateLen: Math.max(p.plateLen, propX + 20 + p.podLen) };
  const flapY = Math.min(260, Math.floor((sternWidth / 2 - flapSpan / 2 - 5) / 5) * 5);
  return { p: hull, podYaw, flap: { flap: true, flapSpan, flapChord, flapDeg, flapY } };
}

function installation(p, m) {
  const issue = fitIssue(p, m);
  if (issue || p.beater) return issue;
  const servo = servoBoxSpan(p), v = m.vesc, mast = m.mast;
  if (p.channelLen > p.L - p.rockerFromBow || m.wallAll.min < 10 ||
      p.channelW < p.boxW + 4 || p.trackFront > p.channelLen || p.trackFront < p.trackLen ||
      p.trackSpacing / 2 + 10 > p.channelW / 2) return 'Channel, tracks or wall clearance';
  if (p.bowHandleX - 20 < p.channelLen || p.bowHandleX + 20 > p.L ||
      m.handles.mid.x[0] < servo.x1 || servo.x0 < 0 || servo.x1 > m.box.rear) return 'Handle or servo clearance';
  if (!v.onFloor || v.x0 < 0 || Math.max(-v.y0, v.y1) + 5 > Math.min(section(p, v.x0).c, section(p, v.x1).c)
      || (v.x0 < m.handles.mid.x[1] && v.x1 > m.handles.mid.x[0] && v.y0 < 45 && v.y1 > -45)
      || (v.x0 < servo.x1 && v.x1 > servo.x0 && v.y0 < servo.y && v.y1 > -servo.y)) return 'VESC clearance';
  if (p.propX < p.rudderX + 60 || p.towMount + 10 > p.rudderX - 22 ||
      p.plateLen < Math.max(p.propX + 20 + p.podLen, mast.well.x1 + 50) ||
      p.plateLen > p.L - p.rockerFromBow || p.plateW > 2 * Math.min(bottomHalf(p, 0), bottomHalf(p, p.plateLen)) ||
      mast.socket < 25 || mast.well.wall0 < 4 || p.topPlateW > p.channelW - 20 || mast.plate.x0 < servo.x1 ||
      mast.plate.x1 > p.channelLen || mast.bot > 0) return 'Drive, mount or plate clearance';
}

export function screen(p, correction = {}, construction = false) {
  try {
    const t = createTank(p, 'handling', { withRider: false, ...correction });
    const issue = installation(p, t.model);
    if (issue) return { issue };
    const { mast, layers, foamVol } = t.model;
    if (construction && !p.beater) {
      if (mast.well.wallTest < 4 || mast.well.wallShown < 4 || mast.sf < 2 ||
          Math.max(mast.bearBottom, mast.bearTop) > 15 || p.plateW < mast.well.W + 100 ||
          p.topPlateL < mast.well.L + 2 * mast.well.f + 40 || p.topPlateW < mast.well.W + 2 * mast.well.f + 30)
        return { issue: 'Cassette wall, bearing or reinforcement' };
      if (p.thickness - p.deckDrop < p.floor + 10 || p.shaftDepth - p.propD / 2 < 70 ||
          p.towMount > p.plateLen) return { issue: 'Deck, tow strap or prop tip clearance' };
    }
    const heel = Math.PI / 9;
    const moment = Math.min(rightingPoint(t, -heel).moment, -rightingPoint(t, heel).moment);
    if (!(moment > 0)) return { issue: 'No restoring moment on both sides at 20°' };
    return { mass: t.model.mass, moment, wall: t.model.wallAll?.min, layers, foam: p.beater ? undefined : foamVol / 1e6 };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { issue: error.message };
  }
}

export function shortlist(base, task, progress = () => {}) {
  const p = base.p.beater ? DEFAULTS : base.p;
  const candidates = [], rejected = new Map(), seen = new Set();
  const baseline = { label: 'Baseline', p, ...screen(p), correction: {} };
  const v1 = { ...BEATER, water: p.water };
  const reference = { label: 'V1 reference', p: v1, ...screen(v1), correction: {} };
  for (let i = 0; i < task.count; i++) {
    const id = task.seed + i;
    const sample = sampleDesign(p, id, task.bounds);
    const key = JSON.stringify([sample.p, task.yaw && sample.podYaw, task.flap && sample.flap]);
    const fit = seen.has(key) ? { issue: 'Duplicate sample' } : screen(sample.p);
    seen.add(key);
    if (fit.issue) {
      const group = rejected.get(fit.issue) ?? { reason: fit.issue, count: 0, id, p: sample.p };
      group.count++;
      rejected.set(fit.issue, group);
    } else candidates.push({ ...sample, id, ...fit });
    if (i % 16 === 0 || i + 1 === task.count) progress(i + 1, task.count);
  }
  candidates.sort((a, b) => b.moment - a.moment || a.mass - b.mass || a.id - b.id);
  // Retain a lighter alternative instead of shortlisting only the largest hulls.
  if (task.finalists > 1 && baseline.moment) {
    const light = candidates.filter(c => c.moment >= baseline.moment).sort((a, b) => a.mass - b.mass)[0];
    if (light && light !== candidates[0]) candidates.splice(1, 0, ...candidates.splice(candidates.indexOf(light), 1));
  }
  const designs = [baseline];
  for (const { p, id, mass, moment, wall, podYaw, flap } of candidates.slice(0, task.finalists)) {
    const add = (label, correction) => designs.push({ id, p, mass, moment, wall, label: `${id} · ${label}`, correction });
    add('Neutral', {});
    if (task.yaw && podYaw) for (const sign of [-1, 1]) add(`${sign * podYaw}°`, { podYaw: sign * podYaw });
    if (task.flap) {
      if (flap.flapY < flap.flapSpan / 2 || flap.flapY > 260) {
        designs.push({ id, p, label: `${id} · Flap`, issue: 'Flap does not fit starboard half', correction: flap });
      } else {
        add('Flap', flap);
        if (task.combined && task.yaw && podYaw) for (const sign of [-1, 1]) {
          add(`Flap ${sign * podYaw}°`, { ...flap, podYaw: sign * podYaw });
        }
      }
    }
  }
  designs.push(reference);
  return { designs, feasible: candidates.length, rejected: [...rejected.values()] };
}

export function labSettings(base, task, design, scenario) {
  const drive = design.p.beater ? V1_DRIVE : base.p.beater ? DRIVE : base.drive;
  const gear = Object.fromEntries(Object.keys(TOW).map(k => [k, base.tow[k]]));
  const cfg = { ...TESTS.handling, ...Object.fromEntries(Object.keys(DRIVE).map(k => [k, drive[k]])),
    ...gear, launch: 'prone', riderMass: task.riderMass, throttle: task.throttle, ramp: scenario.ramp ?? 6,
    releaseAt: scenario.releaseAt ?? 0, dip: !!scenario.dip, sealedBox: !!scenario.sealedBox, ...design.correction };
  if (scenario.turn) Object.assign(cfg, wideCarve(scenario.turn, task.throttle));
  if (scenario.weather) Object.assign(cfg, { waveHeight: 70, waveDir: 135, wavePeriod: 2.5, windSpeed: 3, currentSpeed: 0.5 });
  cfg.staticKT *= scenario.kt ?? 1;
  cfg.bodyDragArea *= scenario.area ?? 1;
  cfg.ventLoss += scenario.vent ?? 0;
  return cfg;
}

export function modelLimit(h) {
  return h.bow.onset != null ? 'Bow deck wet' : h.events.large != null ? 'Heel ≥35°'
    : h.events.disk != null ? 'Disk emerged' : h.events.outward != null ? 'Outward buoyancy' : null;
}

export function labRun(base, task, design, scenario) {
  const cfg = labSettings(base, task, design, scenario);
  if (!(cfg.staticKT >= 0.1 && cfg.staticKT <= 0.4 && cfg.ventLoss <= 100 && cfg.bodyDragArea <= 0.2)) {
    return { status: 'Unresolved', reason: 'Probe exceeds drive or drag range' };
  }
  let t, reason, launch, flightStart, releaseFlight, energy, distance = 0, peakTick = 0;
  try {
    t = createTank(design.p, 'handling', cfg);
    const r = t.tow;
    let peak = Math.abs(t.state.roll);
    while (t.state.tick < cfg.duration * HZ) {
      const prev = t.state, v0 = Math.hypot(r.state.speed, r.state.sway);
      if (cfg.releaseAt && prev.tick + 1 === cfg.releaseAt * HZ) {
        releaseFlight = flightStart != null && prev.time - flightStart >= 2;
      }
      stepTank(t);
      const a = t.state;
      if (Math.abs(a.roll) > peak) { peak = Math.abs(a.roll); peakTick = a.tick; }
      if (r.loads.flying && r.stoodAt != null && !r.released) flightStart ??= a.time;
      else flightStart = null;
      if (flightStart != null && a.time - flightStart >= 2) launch ??= flightStart;
      if (scenario.cruise && distance < task.distance) {
        const step = (v0 + Math.hypot(r.state.speed, r.state.sway)) / (2 * HZ);
        if (distance + step >= task.distance) {
          const fraction = (task.distance - distance) / step;
          const time = prev.time + fraction / HZ;
          if (flightStart != null && time - flightStart >= 2) {
            energy = prev.energyWh + fraction * (a.energyWh - prev.energyWh);
          }
        }
        distance += step;
      }
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    reason = error.message;
    if (!t) return { status: 'Unresolved', reason };
  }
  const { handling: h, tow: r, state: a } = t;
  const rail = Math.min(h.starboard.min, h.port.min);
  const uncertainty = reason ?? modelLimit(h);
  const failed = r.aborted ? 'Pop-up aborted' : r.stoodAt == null ? 'Stayed prone' : launch == null ? 'No sustained flight'
    : scenario.dip && !(h.reapplyAt != null && h.dipPhase === 'Recovered command') ? 'No reapplication'
    : cfg.releaseAt && (!releaseFlight || r.releasedAt !== cfg.releaseAt || r.rope.tension) ? 'Release not from flight'
    : !cfg.releaseAt && (flightStart == null || a.time - flightStart < 2) ? 'Flight lost'
    : scenario.turn && (!r.carving || !r.sweep || -scenario.turn * r.sweep.angle < Math.PI) ? 'Less than a half sweep'
    : scenario.cruise && energy == null ? 'Distance or final flight missed' : rail <= 0 ? 'Wet stern rail' : null;
  const status = uncertainty ? 'Unresolved' : failed ? 'Failed' : 'Pass';
  return { status, reason: uncertainty ?? failed, time: a.time, tick: a.tick, peakTick,
    heel: h.peakRoll * 180 / Math.PI, rail: rail * 1000, bow: h.bow.min * 1000, stand: r.stoodAt, launch,
    energy: status === 'Pass' ? energy : undefined, vent: h.events.vent != null,
    sweep: r.sweep && r.sweep.angle * 180 / Math.PI };
}

export function summarizeLab(runs) {
  const pass = r => r.status === 'Pass';
  const complete = runs.length === scenarios.length && runs.every((r, i) => r.tick === (scenarios[i].turn ? 24 : 20) * HZ);
  const paired = runs.filter((r, i) => scenarios[i].check != null && pass(r) !== pass(runs[scenarios[i].check]));
  const count = runs.filter(pass).length;
  const eligible = complete && count === scenarios.length && runs.every((r, i) =>
    [r.heel, r.rail, r.bow, r.launch].every(Number.isFinite) && (!scenarios[i].cruise || Number.isFinite(r.energy)));
  const status = eligible ? 'All passed' : paired.length ? 'Mixed' :
    !complete || runs.some(r => r.status === 'Unresolved') ? 'Unresolved' : 'Failed';
  const measures = runs.filter(r => r.tick != null);
  if (!measures.length) return { status: 'Unresolved', eligible: false, count };
  return { status, eligible, count, heel: Math.max(...measures.map(r => r.heel)),
    rail: Math.min(...measures.map(r => r.rail)), bow: Math.min(...measures.map(r => r.bow)),
    launch: runs[0].launch, energy: eligible ? runs[0].energy : undefined };
}

export function compareLab(designs) {
  const complete = designs.filter(d => !d.p.beater && d.summary?.eligible);
  const base = designs[0];
  for (const d of complete) {
    const b = d.summary;
    b.front = !complete.some(({ summary: a }) => a.heel <= b.heel && a.rail >= b.rail && a.bow >= b.bow &&
      (a.heel < b.heel || a.rail > b.rail || a.bow > b.bow));
    if (base.summary?.eligible && d !== base) {
      b.delta = b.energy - base.summary.energy;
      const reduced = scenarios.findIndex(c => c.cruise && c.kt);
      b.reversal = b.delta * (d.runs[reduced].energy - base.runs[reduced].energy) < 0;
    }
  }
}
