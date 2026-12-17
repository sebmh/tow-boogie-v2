import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadManifest, poses } from './cases.mjs';

const keys = ['resistanceN', 'supportN', 'bowUpNm', 'pressureDragN', 'viscousDragN'];
const metrics = fn => Object.fromEntries(keys.map(key => [key, fn(key)]));

// Foundation v10 writes ((pressure) (viscous)) twice: F and M about CofR.
// The body moves toward +X through still water. +Y moment tips its bow down.
export function readLoads(text, height) {
  if (!/^#\s*Time\s+forces\(pressure viscous\)\s+moments\(pressure viscous\)\s*$/m.test(text)) {
    throw new Error('Expected Foundation 10 pressure/viscous forces and moments, without bins or porosity.');
  }
  const centre = text.match(/^#\s*CofR\s*:\s*\(([^)]+)\)/m)?.[1].trim().split(/\s+/).map(Number);
  if (centre?.length !== 3 || centre[0] !== 0 || centre[1] !== 0 || !(Math.abs(centre[2] - height) < 1e-6)) {
    throw new Error('Force centre does not match the case CG.');
  }
  const series = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const values = line.replace(/[()]/g, ' ').trim().split(/\s+/).map(Number);
    if (values.length !== 13 || !values.every(Number.isFinite) || values[0] <= (series.at(-1)?.t ?? -1)) {
      throw new Error(`Malformed or non-monotone forces.dat at ${line.slice(0, 64)}`);
    }
    const [t, px, , pz, vx, , vz, , pyMoment, , , vyMoment] = values;
    series.push({ t, resistanceN: -px - vx, supportN: pz + vz, bowUpNm: -pyMoment - vyMoment,
      pressureDragN: -px, viscousDragN: -vx });
  }
  return series;
}

// Weight by physical duration, not sample count: interFoam adjusts deltaT.
function windowMean(series, from, to) {
  const sums = metrics(() => 0);
  for (let i = 1; i < series.length; i++) {
    const a = series[i - 1], b = series[i];
    const lo = Math.max(a.t, from), hi = Math.min(b.t, to);
    if (hi <= lo) continue;
    const fraction = ((lo + hi) / 2 - a.t) / (b.t - a.t);
    for (const key of keys) sums[key] += (hi - lo) * (a[key] + (b[key] - a[key]) * fraction);
  }
  return metrics(key => sums[key] / (to - from));
}

export function summarize(series, m) {
  const end = m.endTimeS, half = 2 * m.lengthM / m.speedMps, start = end - 2 * half;
  if (!series.length || series[0].t > start || series.at(-1).t < end - 1e-8 || series.at(-1).t > end + 1e-8) {
    throw new Error('Incomplete or mismatched time history: require the full final four hull transit times.');
  }
  for (let i = 1; i < series.length; i++) {
    if (series[i].t >= start && series[i].t - series[i - 1].t > half / 30) throw new Error('Gap in averaging window.');
  }
  const early = windowMean(series, start, end - half), late = windowMean(series, end - half, end);
  const mean = metrics(k => (early[k] + late[k]) / 2);
  const drift = metrics(k => Math.abs(early[k] - late[k]));
  const weight = m.massKg * 9.81;
  const steady = drift.resistanceN <= 0.03 * Math.abs(mean.resistanceN) &&
    drift.supportN <= 0.02 * weight && drift.bowUpNm <= 0.005 * weight * m.lengthM;
  return { mean, drift, steady, startS: start, endS: end };
}

// Local captive estimate, not a free-motion CFD trim solution. Differences
// are in units of the stencil half-width so conditioning is scale independent.
export function equilibrium(m, results) {
  if (!poses.every(id => results[id]?.steady)) return { unavailable: 'Need five stationary load histories.' };
  const at = id => results[id].mean, base = at('centre');
  const dz = metrics(k => (at('higher')[k] - at('lower')[k]) / 2);
  const dp = metrics(k => (at('up')[k] - at('down')[k]) / 2);
  const det = dz.supportN * dp.bowUpNm - dp.supportN * dz.bowUpNm;
  const scale = Math.hypot(dz.supportN, dz.bowUpNm / m.lengthM) * Math.hypot(dp.supportN, dp.bowUpNm / m.lengthM);
  if (!(Math.abs(det) > 0.05 * scale * m.lengthM) || dz.supportN >= 0 || dp.bowUpNm >= 0 || det <= 0) {
    return { unavailable: 'Weak, singular or non-restoring load response.' };
  }
  const lift = m.massKg * 9.81 - base.supportN, pitch = -base.bowUpNm;
  const z = (lift * dp.bowUpNm - pitch * dp.supportN) / det;
  const angle = (pitch * dz.supportN - lift * dz.bowUpNm) / det;
  if (Math.abs(z) + Math.abs(angle) > 1) return { unavailable: 'Outside the sampled diamond. Re-centre and rerun.' };
  const fast = m.fast.centre;
  const trimDeltaDeg = angle * (m.fast.up.trimDeg - fast.trimDeg);
  const heightDeltaM = z * (m.fast.higher.cgHeightM - fast.cgHeightM);
  const resistanceN = base.resistanceN + dz.resistanceN * z + dp.resistanceN * angle;
  return { trimDeg: fast.trimDeg + trimDeltaDeg, trimDeltaDeg, cgHeightM: fast.cgHeightM + heightDeltaM,
    heightDeltaM, resistanceN, resistanceDeltaN: resistanceN - fast.resistanceN };
}

export function compare(root) {
  const m = loadManifest(root), results = {};
  for (const id of poses) {
    const dir = join(root, id), file = join(dir, 'postProcessing/hullLoads/0/forces.dat');
    if (!existsSync(file)) continue;
    if (!/Mesh OK/.test(readFileSync(join(dir, 'log.checkMesh'), 'utf8')) ||
        !/^End\s*$/m.test(readFileSync(join(dir, 'log.interFoam'), 'utf8'))) {
      throw new Error(`${dir}: require a passing mesh check and completed interFoam log.`);
    }
    const fast = m.fast[id], loads = readLoads(readFileSync(file, 'utf8'), fast.cgHeightM);
    const stats = summarize(loads, m);
    results[id] = { ...stats, fast, deltaN: stats.mean.resistanceN - fast.resistanceN,
      supportDeltaN: stats.mean.supportN - fast.supportN, momentDeltaNm: stats.mean.bowUpNm - fast.bowUpNm };
  }
  if (!results.centre) throw new Error(`${root}: no centre CFD forces.dat. Generated inputs are not CFD results.`);
  return { hull: m.hull, speedMps: m.speedMps, grid: m.grid, hullCellM: m.hullCellM, inputHash: m.inputHash,
    results, missing: poses.filter(id => !results[id]), localEquilibrium: equilibrium(m, results) };
}

export function sensitivity(runs) {
  const byGrid = new Map(runs.map(r => [r.grid, r]));
  if (byGrid.size !== runs.length || runs.some(r => r.hull !== runs[0].hull || r.speedMps !== runs[0].speedMps ||
    JSON.stringify(r.results.centre.fast) !== JSON.stringify(runs[0].results.centre.fast))) {
    throw new Error('Sensitivity requires distinct grids with matched hull, speed and fast-model pose.');
  }
  const changes = {};
  for (const [from, to] of [['coarse', 'medium'], ['medium', 'fine'], ['medium', 'halfCo']]) {
    const a = byGrid.get(from), b = byGrid.get(to);
    if (!a?.results.centre.steady || !b?.results.centre.steady) continue;
    const delta = metrics(key => b.results.centre.mean[key] - a.results.centre.mean[key]);
    if (!a.localEquilibrium.unavailable && !b.localEquilibrium.unavailable) {
      delta.trimDeg = b.localEquilibrium.trimDeg - a.localEquilibrium.trimDeg;
    }
    changes[`${from}To${to[0].toUpperCase()}${to.slice(1)}`] = delta;
  }
  return changes;
}
