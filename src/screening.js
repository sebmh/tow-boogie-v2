import { section, topHalf } from './geom.js';
import { createTank, HZ, stepTank } from './tank.js';
import { FRONT_WINGS } from './tow.js';

// Same field definitions as the tank sliders. V1's measured length stays fixed.
export const designFields = {
  L: ['L', 'Hull length', 1000, 1600, 10, 'mm'],
  widest: ['widest', 'Max width', 450, 700, 5, 'mm'],
  beaterWidth: ['widest', 'Max width', 400, 600, 5, 'mm'],
  boxFront: ['boxFront', 'Case front from stern', 300, 1200, 5, 'mm'],
  boxX: ['boxX', 'Box centre from tail', 600, 1100, 5, 'mm'],
  shaftDepth: ['shaftDepth', 'Shaft depth', 100, 300, 5, 'mm'],
  thrustDeg: ['thrustDeg', 'Thrust tilt', -4, 8, 0.5, '°'],
};

export function axes(p) {
  const f = designFields;
  return p.beater ? [f.beaterWidth, f.boxX, f.shaftDepth, f.thrustDeg]
    : [f.L, f.widest, f.boxFront, f.shaftDepth, f.thrustDeg];
}

export function wingName(tow) {
  return Object.values(FRONT_WINGS).find(wing =>
    Object.entries(wing.geometry).every(([k, v]) => tow[k] === v))?.name ?? 'Custom wing';
}

export function candidates(base, task, steps, wings) {
  const { riderMass, throttle, ramp } = task;
  const tow = { ...base.tow, riderMass, throttle, ramp };
  const gear = [tow];
  if (wings) {
    for (const wing of Object.values(FRONT_WINGS)) {
      if (wing.name !== wingName(tow)) gear.push({ ...tow, ...wing.geometry });
    }
  }
  const designs = [];
  function add(p, label) {
    for (const setup of gear) {
      designs.push({ ...base, p, tow: setup, label: designs.length ? label : 'Baseline', wing: wingName(setup) });
    }
  }
  add(base.p, 'Same hull');
  for (const [key, name, , , , unit] of axes(base.p)) {
    if (!steps[key]) continue;
    for (const sign of [-1, 1]) {
      const value = base.p[key] + sign * steps[key];
      add({ ...base.p, [key]: value }, `${name} ${value} ${unit}`);
    }
  }
  return designs;
}

export function probes(tow) {
  const checks = [{ name: 'Nominal' }];
  for (const sign of [-1, 1]) {
    checks.push({ name: `Static KT ${sign > 0 ? '+' : ''}${sign * 10}%`, kt: 1 + sign * 0.1 });
    if (tow.launch === 'prone') {
      checks.push({ name: `Wet rider CdA ${sign > 0 ? '+' : ''}${sign * 20}%`, area: 1 + sign * 0.2 });
    }
  }
  return checks;
}

export function fitIssue(p, model) {
  if (p.widest < p.sternWidth || p.rockerH > p.thickness - 10) return 'Check stern width or capped rocker.';
  if (model.mast.span <= 0 || p.shaftDepth <= p.propD / 2) return 'Insufficient pod or prop clearance.';
  if (p.beater) {
    for (const x of [p.boxX - p.boxL / 2, p.boxX + p.boxL / 2]) {
      if (x < 0 || x > p.L || topHalf(p, x) < p.boxW / 2) return 'Box extends beyond the soft-top.';
    }
  } else {
    if (model.box.rear < 0 || p.boxFront > p.channelLen || p.channelLen >= p.L) return 'Case or channel extends beyond its available length.';
    if (model.vesc.dcGap < p.plugClear || model.handles.mid.x[1] > model.box.rear) return 'Insufficient handle or DC plug clearance.';
    for (const x of [model.box.rear, p.boxFront]) {
      if (section(p, x).c * 2 < p.boxW + 4) return 'Insufficient case width clearance.';
    }
    if (!model.mast.fairing.ok || model.mast.fairing.propClear < 5) return 'Check mast fairing fit.';
    if (model.handles.bow.halfDeck < model.handles.span + 15) return 'Bow handle extends beyond the deck.';
  }
}

export function runTask(design, task, probe = {}) {
  const { p, drive, tow } = design;
  for (const [key, name, min, max, , unit] of axes(p)) {
    if (!(p[key] >= min && p[key] <= max)) return { status: 'Out of range', reason: `${name}: ${min}–${max} ${unit}.` };
  }
  const staticKT = drive.staticKT * (probe.kt ?? 1), bodyDragArea = tow.bodyDragArea * (probe.area ?? 1);
  if (!(staticKT >= 0.1 && staticKT <= 0.4 && bodyDragArea >= 0.02 && bodyDragArea <= 0.2)) {
    return { status: 'Out of range', reason: 'KT or wet rider CdA outside tank controls.' };
  }
  let tank;
  try {
    tank = createTank(p, 'tow', { ...drive, ...tow, staticKT, bodyDragArea });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { status: 'Infeasible', reason: error.message };
  }
  const issue = fitIssue(p, tank.model);
  if (issue) return { status: 'Infeasible', reason: issue };
  const rider = tank.tow, start = rider.state.x;
  let flightStart = null, previous, lastX;
  let partialDisk = false;
  try {
    do {
      previous = tank.state;
      lastX = rider.state.x;
      stepTank(tank);
      partialDisk ||= tank.forces.drive.immersion < 1;
      const upright = tow.launch === 'crouched' || rider.stoodAt != null;
      if (upright && rider.loads.flying) flightStart ??= tank.state.time;
      else flightStart = null;
    } while (rider.state.x - start < task.distance && tank.state.time < tank.settings.duration && !rider.released);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { status: 'Out of range', reason: error.message };
  }

  // Interpolate only time and energy at the rider's finish line. Replaying
  // the first tick at or beyond it preserves the actual simulated state.
  const a = tank.state, distance = rider.state.x - start;
  const fraction = distance > task.distance ? (start + task.distance - lastX) / (rider.state.x - lastX) : 1;
  const time = previous.time + fraction / HZ;
  const flight = flightStart == null ? 0 : Math.max(0, time - flightStart);
  const reason = rider.released ? 'Line released' : rider.aborted ? 'Pop-up aborted'
    : tow.launch === 'prone' && rider.stoodAt == null ? 'Stayed prone'
    : distance < task.distance ? 'Distance missed'
    : flight < task.hold ? 'Flight too short at finish'
    : task.pull && rider.peak > task.pull ? 'Peak pull over limit' : null;
  const result = { time, tick: a.tick, distance: Math.min(distance, task.distance), peak: rider.peak,
    flight, liftOff: rider.liftOff, stoodAt: rider.stoodAt, partialDisk };
  if (reason) return { ...result, status: 'Failed', reason };
  return { ...result, status: 'Success', launch: flightStart,
    energy: previous.energyWh + fraction * (a.energyWh - previous.energyWh) };
}

// Compare like perturbations, never the low end of one range to the high end of another.
export function summarizeDesign(runs, baseline) {
  const passed = runs.filter(r => r.status === 'Success');
  const deltas = [];
  for (const [i, run] of runs.entries()) {
    if (run.status === 'Success' && baseline[i].status === 'Success') deltas.push(run.energy - baseline[i].energy);
  }
  const nominal = runs[0];
  const delta = nominal.status === 'Success' && baseline[0].status === 'Success' ? nominal.energy - baseline[0].energy : null;
  const mixed = passed.length > 0 && passed.length < runs.length;
  const reversal = Math.min(...deltas) < 0 && Math.max(...deltas) > 0;
  const ambiguous = mixed || reversal || runs.some(r => r.partialDisk);
  return { nominal, passed: passed.length, delta, ambiguous, reversal,
    energyRange: passed.length ? [Math.min(...passed.map(r => r.energy)), Math.max(...passed.map(r => r.energy))] : null };
}
