import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DEFAULTS } from '../../src/geom.js';
import { BEATER } from '../../src/beater.js';
import { bareHullReference } from '../../src/tank.js';
import { hullSurface } from './geometry.mjs';
import { foamFiles, grids } from './foam.mjs';

export const poses = ['centre', 'lower', 'higher', 'down', 'up'];

function digest({ inputHash, ...manifest }, read) {
  const hash = createHash('sha256').update(JSON.stringify(manifest));
  for (const path of manifest.paths) hash.update(path).update('\0').update(read(path)).update('\0');
  return hash.digest('hex');
}

export function generate(root, hull, speedMps, grid) {
  if (!['v1', 'v2'].includes(hull) || !Object.hasOwn(grids, grid) || !(speedMps >= 1 && speedMps <= 8)) {
    throw new Error('Choose v1 or v2, speed in [1, 8] m/s and coarse, medium, fine or halfCo.');
  }
  const p = hull === 'v1' ? BEATER : DEFAULTS;
  const ref = bareHullReference(p, speedMps);
  const { cgHeightM: z, trimDeg: pitch } = ref.equilibrium;
  const manifest = {
    solver: 'OpenFOAM Foundation 10 interFoam', hull, speedMps, grid,
    lengthM: p.L / 1000, beamM: p.widest / 1000, massKg: ref.model.mass, density: p.water,
    cgFromSternM: ref.cgX, cgFromKeelM: ref.cgZ, hullCellM: 1 / (grids[grid].cellsPerM * 8),
    endTimeS: Math.ceil(16 * p.L / 1000 / speedMps * 2) / 2,
    fast: {
      centre: ref.equilibrium,
      lower: ref.captive(z - 0.01, pitch), higher: ref.captive(z + 0.01, pitch),
      down: ref.captive(z, pitch - 1), up: ref.captive(z, pitch + 1),
    },
  };
  const files = {};
  for (const id of poses) {
    const pose = manifest.fast[id];
    const surface = hullSurface(p, ref, pose);
    if (id === 'centre') {
      manifest.volumeM3 = surface.volumeM3;
      manifest.triangles = surface.triangles;
    }
    const input = foamFiles(manifest, pose);
    input['constant/geometry/hull.stl'] = surface.stl;
    for (const [path, text] of Object.entries(input)) files[join(id, path)] = text;
  }
  manifest.paths = Object.keys(files).sort();
  manifest.inputHash = digest(manifest, path => files[path]);
  // Never merge a new condition with old meshes or force histories.
  mkdirSync(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  writeFileSync(join(root, 'case.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

export function loadManifest(root) {
  const m = JSON.parse(readFileSync(join(root, 'case.json'), 'utf8'));
  if (!m.paths.every(path => /^(centre|lower|higher|down|up)\/(system|constant|0\.orig)\/(geometry\/)?[\w.]+$/.test(path))
    || digest(m, path => readFileSync(join(root, path))) !== m.inputHash) {
    throw new Error(`Case inputs changed: regenerate ${root} in a fresh directory.`);
  }
  return m;
}
