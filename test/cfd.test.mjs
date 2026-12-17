import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generate, loadManifest, poses } from '../tools/cfd/cases.mjs';
import { compare, readLoads, sensitivity, summarize } from '../tools/cfd/compare.mjs';
import { BEATER } from '../src/beater.js';
import { DEFAULTS, polyArea, sampleXs, section } from '../src/geom.js';
import { createTank, stepTank, HZ } from '../src/tank.js';

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'tow-cfd-'));
  t.after(() => rmSync(dir, { recursive: true }));
  return dir;
}

test('both transformed hulls retain volume, dimensions and mass; captive reference excludes appendage moments', t => {
  const dir = scratch(t);
  for (const [hull, p] of [['v1', BEATER], ['v2', DEFAULTS]]) {
    const root = join(dir, hull), m = generate(root, hull, 3, 'coarse');
    const xs = sampleXs(p, 1);
    let volume = 0;
    for (let i = 1; i < xs.length; i++) {
      volume += (xs[i] - xs[i - 1]) * polyArea(section(p, (xs[i] + xs[i - 1]) / 2).pts) / 1e9;
    }
    assert.ok(Math.abs(m.volumeM3 / volume - 1) < 0.005);
    const tank = createTank(p, 'resistance', { topSpeed: 3 });
    for (let i = 0; i < 18 * HZ; i++) stepTank(tank);
    assert.equal(m.massKg, tank.model.mass);
    assert.ok(Math.abs(m.fast.centre.supportN - m.massKg * 9.81) < 0.1);
    assert.ok(Math.abs(m.fast.centre.bowUpNm) < 0.01);
    assert.ok(tank.forces.drag > m.fast.centre.resistanceN);
    assert.ok(Math.abs(tank.state.pitch * 180 / Math.PI - m.fast.centre.trimDeg) > 0.001);
    for (const id of poses) {
      const stl = readFileSync(join(root, id, 'constant/geometry/hull.stl'), 'utf8');
      const points = [...stl.matchAll(/vertex (.+)/g)].map(x => x[1].split(' ').map(Number));
      assert.equal(points.length, 3 * m.triangles);
      const angle = m.fast[id].trimDeg * Math.PI / 180;
      const xs = points.map(([x, , z]) => x * Math.cos(angle) + (z - m.fast[id].cgHeightM) * Math.sin(angle));
      assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - p.L / 1000) < 1e-6);
      assert.ok(Math.abs(Math.min(...xs) + m.cgFromSternM) < 1e-6);
      assert.ok(Math.abs(Math.max(...points.map(v => v[1])) * 2 - p.widest / 1000) < 1e-6);
    }
    assert.throws(() => compare(root), /no centre CFD/);
    assert.throws(() => generate(root, hull, 3, 'coarse'), /EEXIST/);
    writeFileSync(join(root, 'centre/0.orig/U'), 'edited');
    assert.throws(() => loadManifest(root), /inputs changed/);
  }
});

// Algebraic parser fixtures only; never used by the generator or published as CFD.
function history(height, rows) {
  return `# CofR : (0 0 ${height})\n# Time forces(pressure viscous) moments(pressure viscous)\n` +
    rows.map(([t, d, f, m]) => `${t} ((${1 - d} 0 ${f}) (-1 0 0)) ((0 ${-m} 0) (0 0 0))`).join('\n');
}

test('nonuniform timesteps are time-weighted; drift, malformed data, gaps and incorrect origins are rejected', () => {
  const rows = Array.from({ length: 301 }, (_, i) => {
    const t = 4 * (i / 300) ** 2;
    return [t, 10 + t, 20, -2];
  });
  const m = { endTimeS: 4, lengthM: 1, speedMps: 1, massKg: 2 };
  const series = readLoads(history(0, rows), 0);
  const { mean, drift, steady } = summarize(series, m);
  assert.ok(Math.abs(mean.resistanceN - 12) < 1e-9 && Math.abs(drift.resistanceN - 2) < 1e-9);
  assert.equal(mean.pressureDragN, 11);
  assert.equal(mean.viscousDragN, 1);
  assert.equal(mean.bowUpNm, -2);
  assert.equal(steady, false);
  assert.throws(() => summarize(series.slice(0, -1), m), /Incomplete/);
  assert.throws(() => summarize(series.filter(a => a.t < 1 || a.t > 2), m), /Gap/);
  assert.throws(() => readLoads(history(1, rows), 0), /CG/);
  assert.throws(() => readLoads(history(0, rows) + '\n1 (bad)', 0), /Malformed/);
  assert.throws(() => readLoads(history(0, [...rows, rows[0]]), 0), /non-monotone/);
});

test('only complete stationary stencils yield a local trim estimate and only matched conditions compare', t => {
  const root = join(scratch(t), 'fixture'), m = generate(root, 'v2', 3, 'coarse');
  const offsets = { centre: [0, 0], lower: [-1, 0], higher: [1, 0], down: [0, -1], up: [0, 1] };
  function fixture(id, residual = 4) {
    const [z, a] = offsets[id], dir = join(root, id);
    const dest = join(dir, 'postProcessing/hullLoads/0');
    mkdirSync(dest, { recursive: true });
    const rows = Array.from({ length: 1001 }, (_, i) => [
      m.endTimeS * i / 1000, 30 + 2 * z - a, m.massKg * 9.81 + residual - 20 * z, 1 - 4 * a,
    ]);
    writeFileSync(join(dest, 'forces.dat'), history(m.fast[id].cgHeightM, rows));
    writeFileSync(join(dir, 'log.checkMesh'), 'Mesh OK.\n');
    writeFileSync(join(dir, 'log.interFoam'), 'End\n');
  }
  fixture('centre');
  assert.ok(compare(root).localEquilibrium.unavailable);
  for (const id of poses.slice(1)) fixture(id);
  const run = compare(root), eq = run.localEquilibrium;
  assert.ok(Math.abs(eq.trimDeltaDeg - 0.25) < 1e-8);
  assert.ok(Math.abs(eq.heightDeltaM - 0.002) < 1e-8);
  assert.ok(Math.abs(eq.resistanceN - 30.15) < 1e-8);
  assert.throws(() => sensitivity([run, { ...run, grid: 'medium', speedMps: 4 }]), /matched/);
  assert.equal(sensitivity([run, { ...run, grid: 'medium' }]).coarseToMedium.trimDeg, 0);
  fixture('centre', 45);
  assert.match(compare(root).localEquilibrium.unavailable, /Outside/);
});
