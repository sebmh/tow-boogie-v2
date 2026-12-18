import { DEFAULTS } from './geom.js';
import { BEATER } from './beater.js';
import { HZ } from './tank.js';
import { RAILS } from './rails.js';
import { assess, candidate, dimensions, pairedHull } from './optimization-space.js';
import { probes, runTrial, suite } from './optimization-trials.js';

export function summarize(runs, tasks = suite) {
  const passed = tasks.filter(({ key, seconds, id, bank }) => {
    const r = runs.find(x => x.key === key);
    return r?.status === 'Pass' && r.tick === seconds * HZ &&
      [r.heel, r.launchHeel, r.rail, r.starboard, r.bow, r.launch, r.speed3].every(Number.isFinite) &&
      (!bank || Number.isFinite(r.halfTurn)) && (id !== 'cruise' || Number.isFinite(r.whKm));
  }).length;
  const eligible = runs.length === tasks.length && passed === tasks.length;
  const values = k => runs.map(r => r[k]).filter(Number.isFinite);
  const worst = (k, fn = Math.max) => values(k).length ? fn(...values(k)) : undefined;
  const energy = values('whKm');
  return { eligible, passed, heel: worst('heel'), rail: worst('rail', Math.min), bow: worst('bow', Math.min),
    starboard: worst('starboard', Math.min), launchHeel: worst('launchHeel'), launch: worst('launch'),
    turn: worst('halfTurn'), speed3: worst('speed3'),
    whKm: eligible ? energy.reduce((a, b) => a + b, 0) / energy.length : undefined };
}

function objectives(d) {
  const s = d.summary;
  return [s.heel, -s.rail, -s.bow, s.launchHeel, s.whKm, s.launch, s.turn, d.mass, d.foam, d.build];
}

// Non-dominated layers with normalized crowding within each layer. Never
// compare partial results to a fully evaluated population.
export function rank(designs) {
  let remaining = designs.filter(d => d.summary.eligible && !d.p.beater);
  const vectors = new Map(remaining.map(d => [d, objectives(d)]));
  const dominates = (a, b) => {
    const x = vectors.get(a), y = vectors.get(b);
    return x.every((v, i) => v <= y[i]) && x.some((v, i) => v < y[i]);
  };
  const order = [];
  let tier = 0;
  while (remaining.length) {
    const front = remaining.filter(b => !remaining.some(a => dominates(a, b)));
    tier++;
    for (const d of front) { d.tier = tier; d.space = 0; }
    for (const i of vectors.get(front[0]).keys()) {
      const value = d => vectors.get(d)[i];
      front.sort((a, b) => value(a) - value(b));
      const span = value(front.at(-1)) - value(front[0]);
      if (!span) continue;
      for (const [j, d] of front.entries()) {
        d.space += !j || j === front.length - 1 ? 1 : (value(front[j + 1]) - value(front[j - 1])) / span;
      }
    }
    order.push(...front.sort((a, b) => b.space - a.space));
    remaining = remaining.filter(d => !front.includes(d));
  }
  return order;
}

function breed(axes, parents, random) {
  const pick = () => Math.floor(random() * parents.length);
  const tournament = () => parents[Math.min(pick(), pick())]?.genes;
  const a = tournament(), b = tournament();
  const immigrant = !a || random() < .12;
  return Object.fromEntries(axes.map(({ key, low, step, steps }) => {
    const inherited = (random() < .5 ? a : b)?.[key];
    const value = immigrant || random() < .18 ? low + step * Math.floor(random() * (steps + 1)) : inherited;
    return [key, Number(value.toFixed(2))];
  }));
}

// Reserve lanes for compact and light craft, not just the largest static righting arms.
function screenSelection(pool, count, reference) {
  const chosen = new Set();
  const lanes = [
    [...pool].sort((a, b) => b.moment - a.moment),
    pool.filter(d => d.p.L < reference.p.L && d.mass < reference.mass).sort((a, b) => b.moment - a.moment),
    [...pool].sort((a, b) => a.mass - b.mass),
    pool.filter(d => d.moment >= reference.moment).sort((a, b) => a.mass - b.mass),
  ];
  while (chosen.size < Math.min(count, pool.length)) {
    for (const lane of lanes) {
      const d = lane.find(x => !chosen.has(x));
      if (d) chosen.add(d);
      if (chosen.size === count) break;
    }
  }
  return [...chosen];
}

export function optimize(base, task, progress = () => {}) {
  const { family, samples, generations, population, finalists } = task;
  const axes = dimensions(family, task.bounds);
  const draft = { ...base.p, water: DEFAULTS.water };
  const template = task.draft && !base.p.beater ? draft : DEFAULTS;
  let seed = task.seed;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const counts = { generated: 0, screened: 0, feasible: 0, probed: 0, trials: 0, full: 0 };
  const notify = (phase, done, total) => progress({ phase, done, total, counts: { ...counts } });
  const rejected = new Map(), seen = new Set(), tested = [], generationsLog = [];
  const control = (label, p, correction = {}) => ({ label, p, correction, ...assess({ p, correction }) });
  const stock = control('Stock V2', DEFAULTS);
  const controls = [stock];
  if (!base.p.beater) {
    const mount = base.mount ?? {};
    const same = Object.keys(DEFAULTS).every(k => draft[k] === DEFAULTS[k]) &&
      Object.keys(mount).every(k => mount[k] === RAILS[k]);
    if (same) stock.label += ' = draft';
    else controls.push(control('Draft V2', draft, mount));
  }

  controls.push(control('V1 reference', BEATER));
  function simulate(d, tasks, phase) {
    d.runs ??= [];
    for (const c of tasks) {
      if (d.runs.some(r => r.key === c.key)) continue;
      notify(`${phase} · ${d.label} · ${c.wing} ${c.name}`, d.runs.length, tasks.length);
      d.runs.push(runTrial(d, c));
      counts.trials++;
    }
    d.runs = tasks.map(c => d.runs.find(r => r.key === c.key));
    d.summary = summarize(d.runs, tasks);
    if (tasks === suite) counts.full++;
    else counts.probed++;
  }
  let parents = [];
  for (let gen = 1; gen <= generations; gen++) {
    const pool = [], phase = `Generation ${gen}/${generations}`;
    for (let i = 0; i < samples; i++) {
      if (i % 16 === 0) notify(`${phase} · fit + righting`, i, samples);
      const genes = breed(axes, parents, random);
      const d = candidate(template, genes), key = JSON.stringify(genes);
      d.label = `G${gen}.${i + 1}`;
      counts.generated++;
      if (seen.has(key)) d.issue = 'Duplicate';
      else {
        seen.add(key);
        counts.screened++;
        Object.assign(d, assess(d));
      }
      if (d.issue) {
        const group = rejected.get(d.issue) ?? { reason: d.issue, count: 0, label: d.label, genes };
        group.count++;
        rejected.set(d.issue, group);
      } else pool.push(d);
    }
    counts.feasible += pool.length;
    const batch = screenSelection(pool, population, stock);
    for (const d of batch) simulate(d, probes, phase);
    tested.push(...batch);
    const archive = [...parents, ...batch];
    const passing = rank(archive);
    const failed = archive.filter(d => !d.summary.eligible).sort((a, b) => b.summary.passed - a.summary.passed);
    parents = [...passing, ...failed].slice(0, population);
    generationsLog.push({ feasible: pool.length, probed: batch.length, parents: parents.map(d => d.label) });
  }
  const passing = rank(tested);
  const selected = passing.slice(0, finalists);
  const compact = passing.find(d => d.p.L < stock.p.L && d.mass < stock.mass);
  if (compact && finalists > 1 && !selected.includes(compact)) selected[finalists - 1] = compact;
  const paired = [];
  if (family !== 'hull' && selected.length) {
    const { p, correction } = pairedHull(template, selected[0]);
    paired.push(control(`${selected[0].label} neutral`, p, correction));
  }
  const designs = [...controls, ...selected, ...paired];
  for (const d of designs) {
    delete d.tier;
    delete d.space;
    if (!d.issue) simulate(d, suite, 'Confirm');
  }
  const ordered = rank(designs.filter(d => !d.issue));
  const screenedOut = tested.filter(d => !selected.includes(d));
  return { task, counts, generationsLog, rejected: [...rejected.values()], screenedOut,
    designs: [...ordered, ...designs.filter(d => !ordered.includes(d))] };
}

export function sensitivity(base, task, design, progress = () => {}) {
  const template = task.draft && !base.p.beater ? { ...base.p, water: DEFAULTS.water } : DEFAULTS;
  const axes = dimensions(task.family, task.bounds).filter(g => g.steps > 0);
  const checks = probes.filter(c => c.wing === 'code');
  return axes.map(({ key, name, low, high, step, steps }, i) => {
    progress({ phase: `Checking ${name}`, done: i, total: axes.length });
    const original = design.genes[key], amount = Math.max(1, Math.round(steps / 10)) * step;
    const next = Number((original + (original + amount <= high + 1e-8 ? amount : -amount)).toFixed(2));
    if (next < low || next > high) throw new RangeError(`Invalid perturbation for ${name}`);
    const d = candidate(template, { ...design.genes, [key]: next });
    const { issue } = assess(d);
    const row = { name, delta: Number((next - original).toFixed(2)) };
    if (issue) return { ...row, issue };
    for (const c of checks) {
      const trial = runTrial(d, c);
      if (trial.status !== 'Pass') return { ...row, issue: `${c.name}: ${trial.reason}` };
      const metric = c.bank ? 'heel' : 'whKm';
      row[metric] = trial[metric] - design.runs.find(r => r.key === c.key)[metric];
    }
    return row;
  });
}
