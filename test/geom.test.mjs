import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, topHalf, bottomHalf, bottomZ, deckZ, section, polyArea, hullMesh, buildModel, rudderInfo, towEye, towLength, towFitIssue } from '../src/geom.js';
import { buildDims, partsList } from '../src/parts.js';

const p = { ...DEFAULTS };

test('stern eye is flush regardless of backing width; positive extensions retain the original ring and loading', () => {
  const old = { ...p, towBar: 180 };
  assert.deepEqual(towEye({ ...p, towW: 55 }), { x: 0, z: 14 });
  assert.deepEqual(towEye(old), { x: -212, z: 14 });
  assert.equal(towLength(p), p.L);
  assert.equal(towLength(old), p.L + 237);
  const now = buildModel(p), before = buildModel(old);
  assert.equal(now.mass, before.mass);
  assert.ok(Math.abs(now.lcg - before.lcg - 90 * p.mTow / now.mass) < 1e-8);
  assert.equal(towFitIssue(p), undefined);
  assert.match(towFitIssue({ ...p, towMount: 130 }), /rudder/);
  assert.match(towFitIssue({ ...p, plateT: 6, towT: 4 }), /eyelet/);
  assert.match(buildDims(p, now).find(([name]) => name === 'Tow eye')[1], /Flush at X 0, Y 0, Z 14/);
  for (const [hull, model] of [[p, now], [old, before]]) {
    const ids = partsList(hull, model).flatMap(s => s.rows.map(row => row.id));
    assert.equal(ids.includes('stern-eye'), hull === p);
    assert.equal(ids.includes('shackle'), hull === old);
  }
});

test('outline hits the described widths and rocker', () => {
  assert.equal(topHalf(p, 1060) * 2, 600);
  assert.equal(topHalf(p, 0) * 2, 600);
  assert.equal(topHalf(p, 1250), 0);
  assert.equal(bottomZ(p, 1040), 0);
  assert.equal(bottomZ(p, 1250), 165);
  assert.equal(deckZ(p, 1250), 200);
  assert.equal(deckZ(p, 0), 185);
  for (let x = 0; x <= p.L; x += 5) {
    assert.ok(bottomHalf(p, x) <= topHalf(p, x) + 1e-9, `bottom inside top at ${x}`);
    assert.ok(bottomZ(p, x) < deckZ(p, x), `bottom below deck at ${x}`);
    if (x <= 650) assert.equal(bottomHalf(p, x), topHalf(p, x));
  }
  assert.ok(bottomHalf(p, 1100) < topHalf(p, 1100) - 50, 'bottom narrower than top at the bow');
});

test('channel section is a valid CCW polygon with walls inside the hull', () => {
  const s = section(p, 600, true);
  assert.ok(polyArea(s.pts) > 0);
  assert.ok(s.wallDeck > 0 && s.wallFloor > 0);
  assert.equal(s.fz, 50);
  assert.ok(polyArea(section(p, 1100).pts) > 0);
});

test('mesh is closed except at the bow tip and has outward normals on the bottom', () => {
  const m = hullMesh(p);
  const key = (i) => [0, 1, 2].map((k) => m.positions[3 * i + k].toFixed(3)).join(',');
  const edges = new Map();
  for (let t = 0; t < m.indices.length; t += 3) {
    const v = [0, 1, 2].map((k) => key(m.indices[t + k]));
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3], e = a < b ? a + '|' + b : b + '|' + a;
      edges.set(e, (edges.get(e) || 0) + 1);
    }
  }
  const open = [...edges].filter(([e, n]) => n === 1 && !e.split('|').every((s) => +s.split(',')[0] >= 1299.9));
  assert.ok(open.length <= 4, `open edges: ${open.slice(0, 5).map(([e]) => e).join(' ; ')}`);
});

test('model volume, mass and float are sane', () => {
  const m = buildModel(p);
  assert.equal(m.box.rear, 500);
  assert.equal(m.wallAll.at, 990);
  assert.ok(m.wallAll.min > 80 && p.channelLen - p.boxFront === 15);
  assert.ok(m.handles.bow.halfDeck > m.handles.span && m.handles.bow.x === 1130);
  assert.deepEqual(m.warnings.filter(w => !w.includes('(info)')), []);
  assert.ok(m.vol > 50e6 && m.vol < 120e6, `vol ${m.vol / 1e6} L`);
  assert.ok(m.float.ok, 'float converged');
  assert.ok(m.float.h > 10 && m.float.h < 120);
});

test('rudder reaches more of the prop wash as the jet cone spreads', () => {
  const narrow = rudderInfo({ ...p, jetSpread: 0 }), wide = rudderInfo({ ...p, jetSpread: 8 }), def = rudderInfo(p);
  assert.ok(wide.overlap > narrow.overlap, `${wide.overlap} vs ${narrow.overlap}`);
  assert.ok(def.overlap > 20 && def.overlap <= p.rudderDepth, `default overlap ${def.overlap}`);
});

test('tow sim: rope steepens when foiling or shortened, default trim is sane', () => {
  const m = buildModel(p), t = m.tow;
  assert.ok(t.foil.thetaDeg > t.take.thetaDeg);
  const short = buildModel({ ...p, ropeLen: 3000 }).tow.foil.thetaDeg;
  const long = buildModel({ ...p, ropeLen: 12000 }).tow.foil.thetaDeg;
  assert.ok(short > t.foil.thetaDeg && t.foil.thetaDeg > long);
  for (const r of [t.take, t.foil]) {
    assert.ok(r.tauDeg > 0.5 && r.tauDeg < 20, `trim ${r.tauDeg}`);
    assert.ok(!r.flags.bowDown && !r.flags.bowUp && !r.flags.sinks);
    assert.ok(r.T > 0 && r.Tp > r.T * 0.5);
  }
  assert.ok(t.take.T > t.foil.T);
});

test('handles sit on the deck and on the channel floor', () => {
  const m = buildModel(p), h = m.handles;
  assert.ok(h.mid.onFloor);
  assert.equal(h.mid.z0, p.floor);
  assert.ok(h.span < h.bow.halfDeck);
  assert.ok(!m.warnings.some((w) => /(mid|bow) handle/i.test(String(w))));
  assert.ok(buildModel({ ...p, midHandleX: p.rudderX }).warnings.some((w) => /handle/i.test(String(w))));
});

test('running wake: transom hollow, stern wave aft, and rope/eye clearance follow the tow point', () => {
  const tw = buildModel(p).tow;
  for (const r of [tw.take, tw.foil]) {
    const w = r.wake;
    // water leaves the transom near the transom draft and dips further just behind it
    assert.ok(Math.abs(w.transom + r.d) < 20, `transom water ${w.transom} vs draft ${r.d}`);
    assert.ok(w.hollow.z < -r.d * 0.9 && w.hollow.x < 0 && w.hollow.x > -800);
    // the hollow fills back to calm and is followed by a stern wave crest 0.8–3 m aft
    assert.ok(w.back > -w.hollow.x && w.back < 2500);
    assert.ok(w.crest.z > 5 && w.crest.z < 80 && w.crest.x < -800 && w.crest.x > -3000);
    // display surface never pokes through the hull bottom
    assert.ok(w.z(300, 0) <= 300 * Math.sin((r.tauDeg * Math.PI) / 180) - r.d + 1e-6);
  }
  // slower (takeoff, flatter rope) gives a deeper hollow and a wet rope; foiling rope is steep enough to clear
  assert.ok(tw.take.wake.hollow.z < tw.foil.wake.hollow.z);
  assert.ok(tw.take.wake.rope.wet && !tw.foil.wake.rope.wet);
  // a shorter (steeper) rope gets more clearance over the takeoff stern wave
  const short = buildModel({ ...p, ropeLen: 3000 }).tow.take.wake;
  assert.ok(short.rope.min > tw.take.wake.rope.min);
});

test('prop suction: pod position and depth trim the craft, strut ahead of the spray root warns', () => {
  const p = { ...DEFAULTS }, run = (o) => buildModel({ ...p, ...o }).tow.take;
  const r = run({});
  assert.ok(r.prop.aft.F > 0 && r.prop.fwd.F < 0, 'push up behind the prop, suction ahead');
  assert.ok(r.prop.aft.x < p.propX && r.prop.fwd.x > p.propX);
  assert.ok(r.prop.M < 0, 'prop under the aft bottom trims bow-down');
  assert.ok(run({ propX: 250 }).tauDeg - run({ propX: 500 }).tauDeg > 0.8, 'prop forward → less trim');
  assert.ok(Math.abs(run({ shaftDepth: 130 }).prop.fwd.F) > Math.abs(run({ shaftDepth: 250 }).prop.fwd.F), 'shallower → more suction');
  assert.ok(r.vent.sealed && r.vent.tip > 0);
  const deep = buildModel({ ...p, shaftDepth: 300 });
  assert.ok(!deep.tow.take.vent.sealed);
  assert.ok(deep.warnings.some((w) => /strut leading edge/.test(w)));
});

test('motor mast: 3060 stiffer than 3030 but needs a longer fairing; cut = socket + below; deeper floor halves the couple', async () => {
  const { mastInfo, ventCheck } = await import('../src/geom.js');
  const m60 = mastInfo({ ...p, mastProfile: 3060 }), m30 = mastInfo({ ...p, mastProfile: 3030 });
  assert.ok(m60.sigma < m30.sigma / 2, 'stress');
  assert.ok(m60.fairing.c > m30.fairing.c, 'chord');
  assert.ok(m60.fairing.ok && m60.fairing.propClear >= 5, 'default fairing clears the prop');
  assert.ok(Math.abs(m60.cut - (m60.socket + m60.below)) < 1e-9);
  assert.equal(m60.socket, p.floor - p.topPlateT);
  // fairing wraps the extrusion: thicker than the profile + walls
  assert.ok(m60.fairing.thick >= m60.pr.b + 2 * (p.fairingWall + p.fairingGap) - 0.5);
  const deep = mastInfo({ ...p, floor: 100 });
  assert.ok(deep.couple < 0.55 * m60.couple, 'deeper socket lowers the couple');
  // ventilation lead is the fairing leading edge
  const m = buildModel(p);
  assert.equal(ventCheck(p, m.tow.take, m.mast).lead, m.mast.fairing.le);
  // moving the mast aft on the pod pushes the fairing into the prop and warns
  const aft = buildModel({ ...p, mastOnPod: 20 });
  assert.ok(aft.warnings.some((w) => /into the prop/.test(w)));
});

test('mast well: default takes the 30° test cassette, a small well warns, turning keeps the bores inside', async () => {
  const { cassettePocket } = await import('../src/geom.js');
  const m = buildModel(p), wl = m.mast.well;
  assert.ok(wl.wall0 > wl.wallTest && wl.wallTest >= 4, 'walls at 0° and 30°');
  assert.ok(!m.warnings.some((w) => /Mast well/.test(w)));
  assert.ok(buildModel({ ...p, wellL: 90, wellW: 75 }).warnings.some((w) => /30° test angle/.test(w)));
  assert.ok(buildModel({ ...p, wellL: 80 }).warnings.some((w) => /too small for the straight cassette/.test(w)));
  // the pocket turns about the mast axis: bore spacing kept, centre fixed
  const q = cassettePocket(p, 30), b = q.bores;
  assert.ok(Math.abs(Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) - m.mast.pr.a / 2) < 1e-9);
  assert.ok(Math.abs((b[0][0] + b[1][0]) / 2 - m.mast.x) < 1e-9);
  const { buildDims } = await import('../src/parts.js');
  assert.match(Object.fromEntries(buildDims(p, m))['Mast well'], /^100 × 85 finished.*cut 106 × 91/);
});

test('parts list follows the parameters', async () => {
  const { partsList, partsTotals, partsMarkdown } = await import('../src/parts.js');
  const m = buildModel(p), secs = partsList(p, m), rows = secs.flatMap((s) => s.rows);
  const ext = rows.find((r) => r.id === 'extrusion');
  assert.match(ext.spec, new RegExp(`Cut to ${Math.ceil(m.mast.cut)} mm`));
  assert.match(ext.url, /30x60/);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, 'unique ids');
  const p2 = { ...p, mastProfile: 3030 }, r2 = partsList(p2, buildModel(p2)).flatMap((s) => s.rows);
  assert.match(r2.find((r) => r.id === 'extrusion').url, /30x30/);
  assert.equal(r2.find((r) => r.id === 'mast-bolts-top').qty, '1');
  const t = partsTotals(secs), t2 = partsTotals(secs, { servo: 1 });
  assert.ok(t.hi > 0 && t2.hi === t.hi - 900 && t2.n === t.n - 1);
  assert.match(partsMarkdown(secs), /\| \[x\] \| 1 \| Flipsky 75200 Pro V2/);
  // battery case: NANUK is bought, the Storm preset is already owned; retention quotes the case lift
  assert.equal(rows.find((r) => r.id === 'case').status, 'buy');
  assert.match(rows.find((r) => r.id === 'retention').spec, new RegExp(`≈${Math.round(m.box.liftKg)} kgf`));
  const ps = { ...p, boxL: 462, boxW: 353, boxH: 170, boxBase: 113 };
  assert.equal(partsList(ps, buildModel(ps)).flatMap((s) => s.rows).find((r) => r.id === 'case').status, 'have');
});

test('removable battery: hull-only mass, case lift and VESC box placement warnings', () => {
  const m = buildModel(p);
  assert.ok(Math.abs(m.hullOnly.mass + p.mBattery - m.mass) < 1e-6);
  assert.ok(m.box.liftKg > 5 && m.box.liftKg < 30);
  assert.ok(m.vesc.dcGap >= p.plugClear && m.vesc.phaseRun > m.mast.span);
  // the case keeps T-track slide room aft of it, past the VESC box's DC plug room
  assert.ok(m.box.rear - (m.vesc.x1 + p.plugClear) >= 80);
  assert.ok(!m.warnings.some((w) => /VESC box (collides|is wider)|Only \d+ mm between the VESC/.test(w)));
  assert.ok(buildModel({ ...p, vescX: p.rudderX + 20, vescY: 0 }).warnings.some((w) => /collides with the servo box/.test(w)));
  assert.ok(buildModel({ ...p, vescX: p.boxFront - p.boxL - 140 }).warnings.some((w) => /Only \d+ mm between the VESC box/.test(w)));
});
