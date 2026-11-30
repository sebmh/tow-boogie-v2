import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SPEC, cloneSpec } from '../src/spec.js';
import { createModel, meshSignedVolume } from '../src/hull.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('every station section reproduces the specified dimensions exactly', () => {
  const spec = cloneSpec(DEFAULT_SPEC);
  spec.strip.on = false; // V in the foam: station chine Z is used as given
  const m = createModel(spec);
  for (const s of spec.stations) {
    const st = m.stations.find((q) => q.id === s.id);
    const { info, half } = st.sec;
    near(info.maxHalf, s.deckHalf, 0.01, `${s.id} max half-width`);
    near(info.chineHalf, s.chineHalf, 1e-9, `${s.id} chine half-width`);
    near(info.chineZ, s.chineZ, 1e-9, `${s.id} chine Z`);
    near(half[m.N - 1][1], s.deckZ, 1e-9, `${s.id} deck centre Z`);
    const rk = DEFAULT_SPEC.rocker.find((r) => r[0] === s.x);
    if (rk) near(half[0][1], rk[1], 1e-9, `${s.id} keel Z`);
  }
});

test('rocker is flat to X=750, hits every point and never reverses curvature', () => {
  const m = createModel(DEFAULT_SPEC);
  const f = (x) => m.paramsAt(x).rockerZ;
  for (let x = 0; x <= 750; x += 1) assert.equal(f(x), 0);
  for (const [x, z] of DEFAULT_SPEC.rocker) near(f(x), z, 1e-9, `rocker at ${x}`);
  for (let x = 751; x < 1300; x += 1) assert.ok(f(x + 1) - 2 * f(x) + f(x - 1) >= -1e-9, `S-shape at ${x}`);
  for (let x = 750; x < 1300; x += 1) assert.ok(f(x + 1) >= f(x), `rocker dips at ${x}`);
});

test('max width never exceeds the specified top outline', () => {
  const m = createModel(DEFAULT_SPEC);
  for (const r of m.rings) assert.ok(r.sec.info.maxHalf <= 300 + 1e-6, `ring ${r.x}`);
  near(m.maxBeam, 600, 0.01, 'beam');
});

test('mesh is closed, outward facing and matches the integrated volume', () => {
  for (const recess of [true, false]) {
    const m = createModel(DEFAULT_SPEC, { recess });
    assert.ok(m.positions.every(Number.isFinite), 'finite positions');
    let v = meshSignedVolume(m.positions, m.indices);
    if (m.recessMesh) v += meshSignedVolume(m.recessMesh.positions, m.recessMesh.indices);
    assert.ok(v > 0, 'positive volume');
    near(v / m.volume.net, 1, 0.003, `mesh vs integrated volume (recess ${recess})`);
  }
});

test('edited specs rebuild without NaNs (no cap, no recess fit, tiny bow)', () => {
  const s = cloneSpec(DEFAULT_SPEC);
  s.stem.capLength = 0;
  s.recess.halfWidth = 290;
  s.stations[7].deckHalf = 5;
  s.stations[7].chineHalf = 4;
  const m = createModel(s);
  assert.ok(m.positions.every(Number.isFinite));
  assert.ok(!m.cutRecess);
  assert.ok(m.warnings.length > 0);
  near(meshSignedVolume(m.positions, m.indices) / m.volume.gross, 1, 0.003, 'volume');
});

test('channel through the transom keeps the mesh watertight; box sits flush with the deck', () => {
  const openEdges = (m) => {
    const parts = [[m.positions, m.indices], [m.recessMesh.positions, m.recessMesh.indices]];
    const key = (p, i) => `${p[3 * i].toFixed(3)},${p[3 * i + 1].toFixed(3)},${p[3 * i + 2].toFixed(3)}`;
    const edges = new Map();
    for (const [p, idx] of parts) {
      for (let t = 0; t < idx.length; t += 3) {
        const k = [0, 1, 2].map((c) => key(p, idx[t + c]));
        for (let e = 0; e < 3; e++) edges.set(`${k[e]}|${k[(e + 1) % 3]}`, true);
      }
    }
    return [...edges.keys()].filter((e) => !edges.has(e.split('|').reverse().join('|'))).length;
  };
  for (const channel of [true, false]) {
    const s = cloneSpec(DEFAULT_SPEC);
    s.recess.channel = channel;
    const m = createModel(s);
    assert.ok(m.cutRecess);
    assert.equal(m.recessInfo.channel, channel);
    assert.equal(m.recessSpan.x0, channel ? 0 : s.recess.x0);
    assert.equal(openEdges(m), 0, `open edges (channel ${channel})`);
  }
  const b = createModel(DEFAULT_SPEC).box;
  assert.ok(b.fits);
  near(b.seamGap, 0, 1e-6, 'lid seam vs deck');
});

test('flat foam + V-strip: foam flat across and fair, strip apex on the rocker, strip part closed', () => {
  const m = createModel(DEFAULT_SPEC);
  const s = m.strip;
  assert.ok(s && s.dMax > 10, 'strip present');
  for (const st of m.stations) near(st.sec.info.deadriseDeg, 0, 1e-9, `foam deadrise at ${st.id}`);
  const foam = (x) => m.paramsAt(x).keelZ;
  for (let x = 751; x < 1300; x += 1) assert.ok(foam(x + 1) - 2 * foam(x) + foam(x - 1) >= -1e-9, `foam S-shape at ${x}`);
  for (const [x, , zf] of DEFAULT_SPEC.rocker) near(foam(x), zf, 1e-9, `foam at ${x}`);
  for (const q of s.rings) {
    const p = m.paramsAt(q.x);
    assert.ok(q.d >= 0, `d at ${q.x}`);
    near(q.zf - q.d, p.rockerZ, 1e-9, `strip apex on rocker at ${q.x}`);
    assert.ok(q.w <= 0.85 * Math.min(p.chineHalf, p.deckHalf) + 1e-9 || q.d === 0, `strip inside flat bottom at ${q.x}`);
  }
  for (let x = 0; x <= 750; x += 10) assert.equal(m.paramsAt(x).strip, null, `no strip at ${x}`);
  near(s.rings[s.rings.length - 1].d, 0, 1e-9, 'strip fades out at the stem');
  // keel curve (water contact) is the rocker, not the foam
  for (const [x, z] of DEFAULT_SPEC.rocker) {
    const k = m.curves.keel.find((q) => Math.abs(q[0] - x) < 1e-6);
    near(k[2], z, 1e-9, `keel curve at ${x}`);
  }
  const { positions: p, indices: idx } = s.mesh;
  const key = (i) => `${p[3 * i].toFixed(3)},${p[3 * i + 1].toFixed(3)},${p[3 * i + 2].toFixed(3)}`;
  const edges = new Set();
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) edges.add(`${key(idx[t + e])}|${key(idx[t + (e + 1) % 3])}`);
  const open = [...edges].filter((e) => !edges.has(e.split('|').reverse().join('|'))).length;
  assert.equal(open, 0, 'strip mesh open edges');
  near(meshSignedVolume(p, idx) / s.volume, 1, 0.002, 'strip mesh vs integrated volume');
  const off = cloneSpec(DEFAULT_SPEC);
  off.strip.on = false;
  assert.equal(createModel(off).strip, null);
});
