import { DEFAULTS, CASES, caseName, buildModel, topHalf, bottomHalf, bottomZ, deckZ, section, notched, fairingDrag } from './geom.js';
import { Viewer, LAYERS, VIEWS, STATES } from './viewer.js';
import { sideView, planView, bodyPlan, towView, forceView, wakeView, mastView, sideAt } from './drawings.js';
import { partsList, partsTotals, partsMarkdown, partsCsv, buildDims, STATUS } from './parts.js';
import { servoBoxSpan } from './servobox.js';

const KEY = 'towboogie-hullconcept.v1', PKEY = 'towboogie-parts.v1';
const $ = (s) => document.querySelector(s);

// [key, label, min, max, step, unit, hint]
const GROUPS = [
  { title: 'Plan outline', open: true, items: [
    ['L', 'Length', 1000, 1600, 10, 'mm'],
    ['widest', 'Max width', 450, 700, 5, 'mm'],
    ['widestFromBow', 'Widest point from bow', 150, 600, 10, 'mm'],
    ['sternWidth', 'Stern width', 350, 650, 5, 'mm'],
    ['noseShape', 'Nose fullness', 1.3, 4, 0.1, '', '2 = ellipse, higher = blunter'],
    ['aftShape', 'Aft taper curve', 1, 4, 0.1, '', '1 = straight taper'],
  ] },
  { title: 'Bottom & rocker', open: true, items: [
    ['bottomMergeX', 'Bottom = deck width aft of X', 300, 1000, 10, 'mm', 'sides are vertical aft of this'],
    ['bottomFull', 'Bottom nose fullness', 1.1, 4, 0.1, '', 'low = pointed'],
    ['rockerFromBow', 'Rocker starts from bow', 150, 600, 10, 'mm'],
    ['rockerH', 'Rocker height at bow', 50, 190, 5, 'mm'],
    ['rockerShape', 'Rocker curve', 1.2, 4, 0.1, '', '2 = progressive'],
  ] },
  { title: 'Thickness', open: true, quick: [['thickness', [150, 200]]], items: [
    ['thickness', 'Thickness at bow', 100, 250, 5, 'mm', '50 mm per XPS sheet'],
    ['deckDrop', 'Deck lower at stern by', 0, 75, 5, 'mm'],
  ] },
  { title: 'Channel & battery case', open: true, quick: [['floor', [50, 100]]], presets: ['Case', CASES], items: [
    ['channelLen', 'Channel length from stern', 0, 1200, 10, 'mm'],
    ['channelW', 'Channel width', 300, 460, 5, 'mm'],
    ['floor', 'Floor above bottom', 30, 120, 5, 'mm'],
    ['boxFront', 'Case front at X', 300, 1200, 5, 'mm'],
    ['bracket', 'Bracket height', 0, 30, 1, 'mm'],
    ['boxL', 'Case length', 300, 600, 1, 'mm', 'outside, incl. latches'],
    ['boxW', 'Case width', 250, 450, 1, 'mm', 'NANUK 925: measure, sheets say 356–376'],
    ['boxH', 'Case height', 100, 250, 1, 'mm'],
    ['boxBase', 'Case base (to lid seam)', 60, 200, 1, 'mm'],
    ['boxR', 'Case corner radius (plan)', 0, 80, 1, 'mm'],
    ['boxEdgeR', 'Case edge radius', 0, 30, 1, 'mm'],
  ] },
  { title: 'VESC box', items: [
    ['vescX', 'Centre at X', 100, 1100, 5, 'mm', 'close to the motor leads'],
    ['vescY', 'Centre off centreline', -200, 200, 5, 'mm', '+ = starboard, beside the servo box'],
    ['vescL', 'Length', 120, 300, 5, 'mm', '75200 Pro V2 is 130 × 68 × 41'],
    ['vescW', 'Width', 80, 200, 5, 'mm'],
    ['vescH', 'Height', 50, 150, 5, 'mm'],
    ['plugClear', 'DC plug room behind the case', 40, 200, 5, 'mm', 'plug + cable bend'],
  ] },
  { title: 'Bottom plate, tow strap & T-tracks', items: [
    ['plateW', 'Plate width', 150, 450, 10, 'mm'],
    ['plateLen', 'Plate length', 300, 1100, 10, 'mm'],
    ['plateT', 'Plate thickness', 6, 20, 1, 'mm'],
    ['trackSpacing', 'T-track spacing', 100, 320, 5, 'mm'],
    ['trackLen', 'T-track length', 200, 900, 10, 'mm'],
    ['trackFront', 'T-track front at X', 300, 1200, 5, 'mm'],
    ['towMount', 'Tow strap forward end at X', 40, 400, 5, 'mm', 'bolted through the plate'],
    ['towBar', 'Tow eye behind transom', 0, 400, 10, 'mm'],
    ['towW', 'Tow strap width', 20, 60, 1, 'mm'],
    ['towT', 'Tow strap thickness', 4, 12, 1, 'mm'],
  ] },
  { title: 'Drive & rudder', items: [
    ['propX', 'Prop from stern', 200, 600, 5, 'mm'],
    ['propD', 'Prop diameter', 100, 200, 5, 'mm'],
    ['shaftDepth', 'Shaft below hull', 100, 300, 5, 'mm'],
    ['thrustDeg', 'Thrust tilt (aft end lower)', -4, 8, 0.5, '°'],
    ['jetSpread', 'Prop jet spread (half-angle)', 0, 12, 0.5, '°', 'cone from the prop disk'],
    ['rudderX', 'Rudder stock from stern', 50, 300, 5, 'mm'],
    ['rudderDepth', 'Rudder depth below hull', 60, 260, 5, 'mm'],
    ['rudderChord', 'Rudder chord', 60, 180, 5, 'mm'],
    ['rudderBalance', 'Balance (ahead of stock)', 0, 30, 1, '%'],
    ['stockD', 'Stock diameter', 8, 20, 1, 'mm'],
  ] },
  { title: 'Motor mast', quick: [['mastProfile', [3030, 3060, 4040], '', 'Extrusion']], items: [
    ['mastOnPod', 'Mast on pod (from aft end)', 20, 90, 1, '%', 'fairing must clear the prop'],
    ['fairingTC', 'Fairing thickness', 12, 35, 1, '%', 'NACA 00xx t/c'],
    ['fairingWall', 'Fairing wall', 1.2, 4, 0.1, 'mm'],
    ['fairingGap', 'Fit gap to extrusion', 0, 2, 0.1, 'mm'],
    ['cableD', 'Cable duct Ø (0 = none)', 0, 30, 1, 'mm', 'motor leads, aft of the extrusion'],
    ['podAdapterT', 'Pod adapter thickness', 0, 30, 1, 'mm'],
    ['socketWall', 'Cassette wall around the extrusion', 2, 8, 0.5, 'mm'],
    ['wellL', 'Mast well length', 70, 160, 1, 'mm', 'fore-aft, finished size'],
    ['wellW', 'Mast well width', 50, 140, 1, 'mm', 'must take the 30° test cassette'],
    ['wellFlange', 'Cassette flange', 6, 25, 1, 'mm'],
    ['insertDeg', 'Test cassette angle', 0, 30, 5, '°', 'pod turned in the well (pinned-pod test)'],
    ['topPlateL', 'Top ply length', 100, 400, 5, 'mm'],
    ['topPlateW', 'Top ply width', 80, 300, 5, 'mm'],
    ['topPlateT', 'Top ply thickness', 6, 20, 1, 'mm'],
    ['mastDesignKgf', 'Design load at the shaft', 10, 100, 1, 'kgf', 'thrust peak / snag, fore-aft'],
  ] },
  { title: 'Carry handles', items: [
    ['bowHandleX', 'Bow handle at X', 900, 1290, 5, 'mm', 'runs across the deck'],
    ['midHandleX', 'Mid handle centre at X', 100, 900, 5, 'mm', 'runs lengthwise, between servo and box'],
    ['handleGrip', 'Grip width', 80, 200, 5, 'mm'],
    ['handleClear', 'Finger clearance under bar', 25, 80, 1, 'mm'],
  ] },
  { title: 'Tow rope & rider', open: true, items: [
    ['ropeLen', 'Rope length', 2000, 20000, 100, 'mm'],
    ['riderMass', 'Rider mass', 40, 120, 1, 'kg'],
    ['gearMass', 'Board + foil + wetsuit', 0, 20, 0.5, 'kg'],
    ['riderH', 'Rider height', 1500, 2000, 10, 'mm'],
    ['handFrac', 'Hands at × rider height', 0.3, 0.7, 0.01, '', 'foiling; 0.5 ≈ hip, arms straight'],
    ['boardT', 'Board thickness', 30, 150, 5, 'mm'],
    ['mastLen', 'Mast length', 300, 1100, 10, 'mm'],
    ['foilDepth', 'Wing depth when foiling', 50, 600, 10, 'mm', 'board rides at mast − this'],
    ['handTake', 'Hands above water at takeoff', 0, 600, 10, 'mm', 'lying on the board'],
    ['vTake', 'Takeoff speed', 6, 20, 0.5, 'km/h'],
    ['dragTake', 'Takeoff pull', 10, 60, 1, '%', '% of rider + gear weight'],
    ['vFoil', 'Foiling speed', 10, 30, 0.5, 'km/h'],
    ['foilLD', 'Foil lift / drag', 5, 20, 0.5, '', 'whole rig incl. mast'],
  ] },
  { title: 'Masses (rough)', items: [
    ['mBattery', 'Battery module (case + pack)', 4, 25, 0.5, 'kg'],
    ['mPod', 'Motor pod + prop (no mast)', 1, 5, 0.1, 'kg'],
    ['mVesc', 'VESC box (VESC, RX, BEC, DC leads)', 0, 5, 0.1, 'kg'],
    ['mRudder', 'Rudder + servo box', 0, 3, 0.1, 'kg'],
    ['mTow', 'Tow strap + eye', 0, 2, 0.1, 'kg'],
    ['mHandle', 'Each carry handle', 0, 1, 0.05, 'kg'],
    ['foamDensity', 'XPS density', 25, 45, 1, 'kg/m³'],
    ['skin', 'Glass + epoxy skin', 0.3, 2, 0.05, 'kg/m²'],
    ['plateDensity', 'Plate density', 400, 2800, 10, 'kg/m³', 'ply 680 · G10 1850 · alu 2700'],
  ] },
];

// Saved values that equal an older default follow the new default (only changes are saved now).
const OLD_DEFAULTS = { channelW: [365], boxL: [462], boxW: [353], boxH: [170], boxBase: [113], mBattery: [12] };
let p = { ...DEFAULTS };
try {
  for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(KEY) || '{}'))) {
    if (k in DEFAULTS && Number.isFinite(+v) && !OLD_DEFAULTS[k]?.includes(+v)) p[k] = +v;
  }
} catch { /* ignore */ }
const saveParams = () => localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== DEFAULTS[k]))));

const viewer = new Viewer($('#view3d'));
let model, tab = '3d';

// ---------- parameters ----------
const inputs = {};
function renderParams() {
  const root = $('#params');
  root.innerHTML = '';
  for (const g of GROUPS) {
    const d = document.createElement('details');
    d.className = 'grp';
    d.open = !!g.open;
    d.innerHTML = `<summary>${g.title}</summary>`;
    for (const [key, vals, unit = ' mm', lab] of g.quick || []) {
      const q = document.createElement('div');
      q.className = 'quick';
      q.innerHTML = (lab ? `<span class="ql">${lab}</span>` : '') + vals.map((v) => `<button data-q="${key}" data-v="${v}">${v}${unit}</button>`).join('');
      d.appendChild(q);
    }
    if (g.presets) {
      const [lab, list] = g.presets, q = document.createElement('div');
      q.className = 'quick';
      q.innerHTML = `<span class="ql">${lab}</span>` + list.map((c, i) => `<button data-preset="${g.title}|${i}">${c.name}</button>`).join('');
      d.appendChild(q);
    }
    for (const [key, lab, min, max, step, unit, hint] of g.items) {
      const row = document.createElement('div');
      row.className = 'prm';
      row.innerHTML = `<label for="n-${key}">${lab}${hint ? `<br><small>${hint}</small>` : ''}</label>
        <span><input type="number" id="n-${key}" min="${min}" max="${max}" step="${step}"><span class="unit">${unit}</span></span>
        <input type="range" min="${min}" max="${max}" step="${step}" aria-label="${lab}">`;
      const [num, rng] = [row.querySelector('input[type=number]'), row.querySelector('input[type=range]')];
      const set = (v, src) => {
        v = +v;
        if (!Number.isFinite(v)) return;
        p[key] = v;
        if (src !== num) num.value = v;
        if (src !== rng) rng.value = v;
        row.classList.toggle('mod', v !== DEFAULTS[key]);
        schedule();
      };
      rng.addEventListener('input', () => set(rng.value, rng));
      num.addEventListener('change', () => set(num.value, num));
      inputs[key] = { row, num, rng, set };
      d.appendChild(row);
    }
    root.appendChild(d);
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-q]');
    if (b) inputs[b.dataset.q].set(b.dataset.v);
    const pb = e.target.closest('button[data-preset]');
    if (pb) {
      const [t, i] = pb.dataset.preset.split('|');
      const { name, ...vals } = GROUPS.find((g) => g.title === t).presets[1][+i];
      for (const [k, v] of Object.entries(vals)) inputs[k].set(v);
    }
  });
  syncInputs();
}
function syncInputs() {
  for (const [k, { row, num, rng }] of Object.entries(inputs)) {
    num.value = p[k];
    rng.value = p[k];
    row.classList.toggle('mod', p[k] !== DEFAULTS[k]);
  }
  syncQuick();
}
function syncQuick() {
  for (const b of document.querySelectorAll('button[data-q]')) b.classList.toggle('on', +b.dataset.v === p[b.dataset.q]);
  for (const b of document.querySelectorAll('button[data-preset]')) b.classList.toggle('on', b.textContent === caseName(p));
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; update(); });
}

// ---------- readouts ----------
const n0 = (v) => Math.round(v).toLocaleString('en-US');
const n1 = (v) => v.toFixed(1);
const kv = (rows) => rows.map(([k, v, cls]) => `<div>${k}</div><div${cls ? ` class="${cls}"` : ''}>${v}</div>`).join('');

function readouts() {
  const m = model, fl = m.float, rd = m.rudder, xw = p.L - p.widestFromBow;
  $('#kv-hull').innerHTML = kv([
    ['Length × max width', `<b>${p.L} × ${p.widest}</b> mm`],
    ['Widest at', `X ${xw} (${p.widestFromBow} from bow)`],
    ['Thickness bow / stern', `${n0(deckZ(p, p.L))} / ${n0(deckZ(p, 0))} mm`],
    ['XPS sheets (50 mm)', `${m.layers}${p.thickness % 50 ? ' (last one trimmed)' : ''}`],
    ['Rocker at bow', `${n0(bottomZ(p, p.L))} mm over ${p.rockerFromBow}`],
    ['Volume gross / net', `${n1(m.grossVol / 1e6)} / <b>${n1(m.vol / 1e6)}</b> L`],
    ['Flat bottom area', `${n1(flatArea() / 1e4)} dm²`],
  ]);
  const fr = p.floor - (fl.h ?? 0);
  $('#kv-float').innerHTML = fl.sinks ? kv([['Status', 'Sinks!', 'warn']]) : kv([
    ['Total mass', `<b>${n1(m.mass)}</b> kg`],
    ['CG from stern / bottom', `X ${n0(m.lcg)} · Z ${n0(m.zcg)} mm`],
    ['Carry: bow / mid handle', carry(m.mass, m.lcg)],
    ['Hull only (battery out)', `${n1(m.hullOnly.mass)} kg, CG X ${n0(m.hullOnly.lcg)} · ${carry(m.hullOnly.mass, m.hullOnly.lcg)}`],
    ['Draft at transom', `<b>${n0(fl.h)}</b> mm`],
    ['Draft at rocker start', `${n0(fl.h + fl.m * (p.L - p.rockerFromBow))} mm`],
    ['Static trim', `${Math.abs(fl.trimDeg).toFixed(1)}° ${fl.trimDeg > 0.05 ? 'bow down' : fl.trimDeg < -0.05 ? 'bow up' : 'level'}`],
    ['Reserve buoyancy', `${n0(m.vol / 1e6 - m.mass)} L (floats ${n1((m.vol / 1e6) / m.mass)}× weight)`],
    ...(p.channelLen > 0 ? [['Channel floor above WL', `${n0(fr)} mm at transom`, fr < 10 ? 'warn' : 'good']] : []),
  ]);
  $('#mass').innerHTML = '<tr><td></td><td></td><td><small>X / Z mm</small></td></tr>' + m.items.map((i) => `<tr><td>${i.name}</td><td>${i.kg.toFixed(2)} kg</td><td>${n0(i.x)} / ${n0(i.z ?? 0)}</td></tr>`).join('') +
    `<tr class="tot"><td>Total</td><td>${n1(m.mass)} kg</td><td>${n0(m.lcg)} / ${n0(m.zcg)}</td></tr>`;
  const b = m.box, vb = m.vesc;
  $('#h-box').textContent = `Channel, ${caseName(p)} & VESC box`;
  $('#kv-box').innerHTML = p.channelLen > 0 ? kv([
    ['Channel', `${p.channelLen} × ${n0(2 * section(p, 300, true).c)} mm`],
    ['Channel depth (mid)', `${n0(deckZ(p, 500) - p.floor)} mm`],
    ['Case', `${caseName(p)} · ${p.boxL} × ${p.boxW} × ${p.boxH} mm`],
    ['Case span', `X ${n0(b.rear)} → ${p.boxFront}`],
    ['Case lift when submerged', `${n1(b.liftKg)} kgf up (${n0(b.volL)} L − ${p.mBattery} kg): retention must hold it`],
    ['Case top vs deck (front)', `${b.proudFront > 0 ? '+' : ''}${n0(b.proudFront)} mm`, b.proudFront > 60 ? 'warn' : ''],
    ['Lid seam vs deck', b.seamBelowDeck > 0 ? `${n0(b.seamBelowDeck)} mm below` : `${n0(-b.seamBelowDeck)} mm above`],
    ['Thinnest wall by box', `${n0(m.wallBox.min)} mm at X ${n0(m.wallBox.at)}`, m.wallBox.min < 60 ? 'warn' : ''],
    ['Thinnest wall overall', `${n0(m.wallAll.min)} mm at X ${n0(m.wallAll.at)}`, m.wallAll.min < 60 ? 'warn' : ''],
    ['Case slide room (fwd/aft)', `${n0(Math.min(p.channelLen, p.trackFront) - p.boxFront)} / ${n0(b.rear - aftStop())} mm`],
    ['VESC box', `X ${n0(vb.x0)}–${n0(vb.x1)}, Y ${n0(vb.y0)}–${n0(vb.y1)}`],
    ['Phase leads pod → VESC', `≈ ${n0(vb.phaseRun)} mm + slack`],
    ['DC plug gap (case → VESC box)', `${n0(vb.dcGap)} mm`, vb.dcGap < p.plugClear ? 'warn' : ''],
  ]) : kv([['Channel', 'none']]);
  const sf = (y) => y / rd.sigma;
  $('#kv-rudder').innerHTML = kv([
    ['Prop tip below hull', `${n0(p.shaftDepth - p.propD / 2)} mm`],
    ['Rudder area', `${n0(rd.areaCm2)} cm²`],
    ['Blade bottom / jet edge at stock', `Z ${n0(rd.zBot)} / ${n0(rd.jetTop)}`],
    ['Blade in jet (cone edge)', rd.overlap > 0 ? `${n0(rd.overlap)} mm (${n0(rd.overlapFrac * 100)}% of blade)` : 'misses jet', rd.overlap >= 20 ? 'good' : 'warn'],
    ['Depth to reach jet centre', `${n0(-rd.jetZ - 3)} mm`],
    ['Stock bending at hull', `~${n0(rd.M)} Nm → ${n0(rd.sigma)} MPa`],
    ['Safety factor, 316 stainless', n1(sf(300)), sf(300) < 2 ? 'warn' : 'good'],
  ]);
  mastReadout();
  towReadout();
  const w = m.warnings;
  $('#warnings').innerHTML = w.length ? w.map((s) => `<li class="${/\(info\)$/.test(s) ? 'info' : ''}">${s.replace(/ \(info\)$/, '')}</li>`).join('') : '<li class="ok">✓ No issues found</li>';
}

function mastReadout() {
  const mt = model.mast, f = mt.fairing, kg = (n) => (n / 9.81).toFixed(1);
  $('#kv-mast').innerHTML = kv([
    ['Extrusion', `<b>${p.mastProfile}</b> · ${mt.pr.a} fore-aft · ${mt.bolts}× M8`],
    ['Centre at', `X ${n0(mt.x)} (${p.mastOnPod}% along the pod)`],
    ['Cut length', `<b>${Math.ceil(mt.cut)}</b> mm (in cassette ${n0(mt.socket)} + ${n0(mt.below)})`],
    ['Hull at the mast', `${n0(mt.depth)} mm → ${n0(mt.socket)} in the cassette`, mt.socket < 25 ? 'warn' : ''],
    ['Mast well', `<b>${mt.well.L} × ${mt.well.W}</b> mm (cut ${mt.well.cutL} × ${mt.well.cutW} + liner)`],
    ['Cassette wall 0° / 30°', `${n1(mt.well.wall0)} / ${n1(mt.well.wallTest)} mm`, mt.well.wallTest < 4 ? 'warn' : 'good'],
    ['Fairing chord × thick', f.ok ? `<b>${n0(f.c)} × ${n0(f.thick)}</b> mm (NACA 00${p.fairingTC})` : 'does not fit', f.ok ? '' : 'warn'],
    ['Fairing LE / TE', `X ${n0(f.le)} / ${n0(f.te)} · ${n0(f.propClear)} clear of prop`, f.propClear < 5 ? 'warn' : ''],
    ['Fairing drag take / foil', `${kg(fairingDrag(f, p.vTake / 3.6))} / ${kg(fairingDrag(f, p.vFoil / 3.6))} kgf`],
    ['Printed parts', `fairing ${n0(f.grams)} g · cassette ${n0(mt.socketGrams)} g · adapter ${n0(mt.adapterGrams)} g`],
    [`Bending at ${p.mastDesignKgf} kgf`, `${n0(mt.M)} N·m → ${n1(mt.sigma)} MPa (SF ${n1(mt.sf)})`, mt.sf < 2 ? 'warn' : 'good'],
    ['Side load (50%) SF', `${n1(mt.sfSide)} · tip deflection ${mt.defl.toFixed(2)} / ${mt.deflSide.toFixed(2)} mm`, mt.sfSide < 2 ? 'warn' : ''],
    ['Couple on the plies', `${n1(mt.couple / 1000)} kN over ${n0(mt.lever)} mm`, mt.socket < 1.5 * mt.pr.a ? 'warn' : ''],
    ['Extrusion on the print', `${n1(mt.bearBottom)} / ${n1(mt.bearTop)} MPa (bottom / top ply)`, mt.bearBottom > 15 || mt.bearTop > 15 ? 'warn' : ''],
    ['Top bolts', `${mt.bolts}× M8 × ${mt.boltLen} low-head A4 · cassette 6× M5`],
  ]);
}

// What the case can slide back to: servo box, end of the tracks, the mid handle, or the VESC box + DC plug room.
function aftStop() {
  const hd = model.handles, vb = model.vesc, stops = [servoBoxSpan(p).x1 + 10, p.trackFront - p.trackLen];
  if (hd.mid.onFloor && hd.mid.xc < model.box.rear) stops.push(hd.mid.x[1] + 10);
  if (vb.x1 <= model.box.rear && vb.y1 > -p.boxW / 2 && vb.y0 < p.boxW / 2) stops.push(vb.x1 + p.plugClear);
  return Math.max(...stops);
}

// Share of the weight on each handle (bow / mid) when lifted by both (moments about the CG).
function carry(mass, lcg) {
  const xb = p.bowHandleX, xm = p.midHandleX;
  if (Math.abs(xb - xm) < 1) return '–';
  const fb = (mass * (lcg - xm)) / (xb - xm), fm = mass - fb;
  const cls = fb < 0 || fm < 0 ? ' class="warn"' : '';
  return `<span${cls}>${n1(fb)} / ${n1(fm)} kg</span>`;
}

function towReadout() {
  const tw = model.tow, kg = (n) => (n / 9.81).toFixed(1);
  const sgn = (v) => `${v >= 0 ? '+' : '−'}${n0(Math.abs(v))}`;
  const mom = (v) => `${v >= 0 ? '+' : '−'}${n0(Math.abs(v))} N·m`;
  const row = (k, f, cls = '') => `<tr class="${cls}"><td>${k}</td>${[tw.take, tw.foil].map((r) => {
    const [v, c] = [].concat(f(r));
    return `<td${c ? ` class="${c}"` : ''}>${v}</td>`;
  }).join('')}</tr>`;
  const bad = (r) => r.flags.bowDown || r.flags.bowUp || r.flags.sinks;
  $('#tow').innerHTML = '<tr><th></th><th>Takeoff</th><th>Foiling</th></tr>' + [
    row('Speed', (r) => `${n1(r.kmh)} km/h`),
    row('Rope pull', (r) => `<b>${kg(r.T)}</b> kgf`),
    row('Hands height', (r) => `${n0(r.rider.H)} mm`),
    row('Rope ∠ water', (r) => `<b>${n1(r.thetaDeg)}°</b>`),
    row('Rope ∠ keel', (r) => `${n1(r.keelDeg)}°`),
    row('Pull back / up', (r) => `${kg(r.Th)} / ${kg(r.Tv)} kgf`),
    row('Rope moment', (r) => mom(r.Mrope)),
    row('Thrust moment', (r) => mom(r.Mthrust)),
    row('Prop suction', (r) => mom(r.prop.M)),
    row('Fin drag', (r) => mom(r.Mapp)),
    row('Running trim', (r) => [bad(r) ? (r.flags.sinks ? 'ploughing' : r.flags.bowUp ? '> 20° bow up' : '< 0.5° digs') : `<b>${n1(r.tauDeg)}°</b> <small>(${n1(r.free.tauDeg)})</small>`, bad(r) || r.tauDeg < 2 || r.tauDeg > 8 ? 'warn' : ''], 'sep'),
    row('Wetted length', (r) => [`${n0(r.Lw)} <small>(${n0(r.free.Lw)})</small>`, r.flags.rocker ? 'warn' : '']),
    row('Transom draft', (r) => `${n0(r.d)} mm`),
    row('Eye vs calm water', (r) => `${r.eyeZ >= 0 ? '+' : ''}${n0(r.eyeZ)} mm`),
    row('Strut vs spray root', (r) => r.vent.sealed ? [`sealed ${n0(r.Lw - r.vent.lead)} mm`, 'good'] : [`open ${n0(r.vent.open)} mm`, 'warn']),
    row('Prop top depth', (r) => [`${n0(r.vent.tip)} mm`, r.vent.tip < 50 ? 'warn' : '']),
    row('Transom hollow', (r) => `${sgn(r.wake.hollow.z)} mm <small>@ ${n1(-r.wake.hollow.x / 1000)} m</small>`, 'sep'),
    row('Stern wave crest', (r) => `${sgn(r.wake.crest.z)} mm <small>@ ${n1(-r.wake.crest.x / 1000)} m</small>`),
    row('Eye vs wake surface', (r) => [`${sgn(r.wake.eye.clear)} mm`, r.wake.eye.clear < 0 ? 'warn' : '']),
    row('Rope vs wake', (r) => r.wake.rope.wet ? [`in water ${n1(-r.wake.rope.wet[0] / 1000)}–${n1(-r.wake.rope.wet[1] / 1000)} m`, 'warn'] : `clears ≥ ${n0(r.wake.rope.min)} mm`),
    row('Drag hull + fins', (r) => `${kg(r.hullDrag + r.Dapp)} kgf`, 'sep'),
    row('Thrust needed', (r) => `<b>${kg(r.Tp)}</b> <small>(${kg(r.free.Tp)})</small>`),
    row('Power thrust/batt', (r) => `${n0(r.Pthrust)} / ${n0(r.Pthrust / 0.5)} W`),
    row('Cv (speed coef.)', (r) => [r.Cv.toFixed(2), r.Cv < 1 ? 'warn' : '']),
  ].join('');
  $('#tow-note').innerHTML = `(Brackets) = same speed without the rider. Moments about the CG: + bow-up, − bow-down. Takeoff pull = ${p.dragTake}% of rider + gear weight (board ploughing). Foiling pull = weight ÷ L/D ${p.foilLD} + air drag. Hull: Savitsky flat-plate planing in a calm sea. Prop suction: linear actuator-disk theory with the flat bottom as a wall. The working prop sucks the bottom down ahead of it and pushes it up between the prop and the transom, so moving the prop forward or shallower trims the bow down (roughly ±50%). Fin drag acts at the pod, strut and rudder heights. Strut: its leading edge must sit under the wetted bottom (aft of the spray root), or air can run down it to the prop. Wake: linear pressure-patch theory (the planing load spread over the wetted bottom, solved by FFT), cross-checked against Savitsky &amp; Morabito 2010; expect ±40 mm, no spray or breaking. Distances are aft of the transom. Battery power assumes ~50% prop + motor efficiency. Not modelled: sea waves, porpoising, yaw from an off-centre rope, craft air drag. Pick Takeoff / Foiling above the 3D view to see it.`;
}

function flatArea() {
  let a = 0;
  for (let x = 0; x < p.L; x += 5) if (bottomZ(p, x + 2.5) < 1) a += 2 * bottomHalf(p, x + 2.5) * 5;
  return a;
}

// ---------- offsets ----------
function offsetRows() {
  const key = new Set([0, p.rudderX, p.propX, p.bottomMergeX, p.L - p.rockerFromBow, p.L - p.widestFromBow, p.channelLen, p.L].filter((x) => x >= 0 && x <= p.L));
  const xs = new Set(key);
  for (let x = 0; x <= p.L; x += 50) xs.add(x);
  const zs = [50, 100, 150, 200].filter((z) => z < p.thickness);
  return { zs, rows: [...xs].sort((a, b) => a - b).map((x) => {
    const t = topHalf(p, x), b = bottomHalf(p, x), r = bottomZ(p, x), D = deckZ(p, x);
    return { x, key: key.has(x), fromBow: p.L - x, deckW: 2 * t, botW: 2 * b, r, D, thk: D - r,
      at: zs.map((z) => { const y = sideAt(p, x, z); return y === null ? null : 2 * y; }),
      flare: (Math.atan2(t - b, D - r) * 180) / Math.PI, ch: notched(p, x) ? 2 * section(p, x, true).c : null };
  }) };
}
function renderOffsets() {
  const { zs, rows } = offsetRows();
  const head = ['X (from stern)', 'from bow', 'deck width', 'bottom width', 'bottom Z (rocker)', 'deck Z', 'thickness', ...zs.map((z) => `width @ Z ${z}`), 'side flare °', 'channel width'];
  const cell = (v, d = 0) => (v === null ? '<td class="na">–</td>' : `<td>${v.toFixed(d)}</td>`);
  $('#offsets').innerHTML = `<div class="btns"><button id="csv">Copy as CSV</button><small>All widths are full widths (both sides) in mm. Bold rows are key positions. Width @ Z = width where each 50 mm sheet joint meets the outside.</small></div>
    <table class="off"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) =>
      `<tr class="${r.key ? 'key' : ''}">${cell(r.x)}${cell(r.fromBow)}${cell(r.deckW)}${cell(r.botW)}${cell(r.r)}${cell(r.D)}${cell(r.thk)}${r.at.map((v) => cell(v)).join('')}${cell(r.flare, 1)}${cell(r.ch)}</tr>`).join('')}</tbody></table>`;
  $('#csv').onclick = async () => {
    const csv = [head.join(','), ...rows.map((r) => [r.x, r.fromBow, r.deckW, r.botW, r.r, r.D, r.thk, ...r.at, r.flare, r.ch].map((v) => (v === null ? '' : (+v).toFixed(1))).join(','))].join('\n');
    try { await navigator.clipboard.writeText(csv); $('#csv').textContent = 'Copied ✓'; } catch { $('#csv').textContent = 'Copy failed'; }
    setTimeout(() => ($('#csv').textContent = 'Copy as CSV'), 1500);
  };
}

// ---------- parts & build list ----------
let ticked = {}, hideGot = false;
try { ticked = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch { /* ignore */ }
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const sekCell = ([lo, hi]) => (hi === 0 ? '–' : lo === hi ? n0(lo) : `${n0(lo)}–${n0(hi)}`);
function renderParts() {
  const secs = partsList(p, model), t = partsTotals(secs, ticked);
  const row = (r) => {
    const got = r.status === 'have' || !!ticked[r.id];
    if (hideGot && got) return '';
    const where = r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${esc(r.where || 'link')}</a>` : esc(r.where || '');
    return `<tr class="${got ? 'got' : ''}"><td><input type="checkbox" data-part="${r.id}" ${got ? 'checked' : ''} ${r.status === 'have' ? 'disabled' : ''} aria-label="Got ${esc(r.item)}"></td>
      <td class="q">${esc(r.qty)}</td><td class="it">${esc(r.item)}</td><td class="sp">${esc(r.spec)}</td><td class="sek">${sekCell(r.sek)}</td>
      <td><span class="st st-${r.status}">${STATUS[r.status]}</span></td><td>${where}</td></tr>`;
  };
  $('#parts').innerHTML = `<div class="parts-head">
      <div class="ptot">Still to get <b>≈ ${n0(t.lo)}–${n0(t.hi)} SEK</b> · ${t.n} items <small>(everything you don't have: ${n0(t.all[0])}–${n0(t.all[1])} SEK)</small></div>
      <div class="btns"><button id="p-md">Copy Markdown</button><button id="p-csv">Copy CSV</button><button id="p-clear">Clear ticks</button>
      <label class="chk"><input type="checkbox" id="p-hide" ${hideGot ? 'checked' : ''}> Hide what I have</label></div>
      <small>Sizes, lengths, bolt sizes and print weights follow the sliders. Tick a row when you have it (saved in this browser). Prices are rough SEK incl. VAT, excl. shipping; check before ordering. Links without a product page are to the shop only.</small>
    </div>
    <h3>Key build dimensions <small>(mm, X from the transom)</small></h3>
    <table class="dims">${buildDims(p, model).map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table>
    ${secs.map((s) => `<h3>${s.title}${s.title === 'Rudder steering' ? ' <small><a href="servo-box.html">servo box &amp; trunk in 3D →</a></small>' : ''}</h3><table class="parts"><thead><tr><th></th><th>Qty</th><th>Item</th><th>Size / note</th><th>≈ SEK</th><th>Status</th><th>Where</th></tr></thead><tbody>${s.rows.map(row).join('')}</tbody></table>`).join('')}`;
}
function copyBtn(id, text, label) {
  const b = $(id);
  navigator.clipboard.writeText(text).then(() => (b.textContent = 'Copied ✓'), () => (b.textContent = 'Copy failed'));
  setTimeout(() => (b.textContent = label), 1500);
}
$('#parts').addEventListener('change', (e) => {
  const id = e.target.dataset.part;
  if (id) { if (e.target.checked) ticked[id] = 1; else delete ticked[id]; localStorage.setItem(PKEY, JSON.stringify(ticked)); renderParts(); }
  if (e.target.id === 'p-hide') { hideGot = e.target.checked; renderParts(); }
});
$('#parts').addEventListener('click', (e) => {
  const id = e.target.id;
  if (id === 'p-md') copyBtn('#p-md', partsMarkdown(partsList(p, model), ticked, buildDims(p, model)), 'Copy Markdown');
  if (id === 'p-csv') copyBtn('#p-csv', partsCsv(partsList(p, model), ticked), 'Copy CSV');
  if (id === 'p-clear') { ticked = {}; localStorage.setItem(PKEY, '{}'); renderParts(); }
});

function renderDrawings() {
  const W = Math.max(700, Math.min(1400, $('#pane-draw').clientWidth - 30));
  $('#drawings').innerHTML = [sideView(p, model, W), mastView(p, model, W), planView(p, model, W), bodyPlan(p, model, W), towView(p, model, W), forceView(p, model, W), wakeView(p, model, W)].map((s) => `<div class="svgbox">${s}</div>`).join('');
}

// ---------- main update ----------
function update() {
  const t0 = performance.now();
  model = buildModel(p);
  const ms3d = viewer.build(p, model);
  readouts();
  syncQuick();
  if (tab === 'draw') renderDrawings();
  if (tab === 'off') renderOffsets();
  if (tab === 'parts') renderParts();
  saveParams();
  $('#build-ms').textContent = `rebuilt in ${(performance.now() - t0).toFixed(0)} ms (3D ${ms3d.toFixed(0)} ms)`;
}

// ---------- UI wiring ----------
$('#views').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button data-view="${k}" class="${k === 'persp' ? 'on' : ''}">${v.label}</button>`).join('');
$('#views').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-view]');
  if (!b) return;
  for (const x of $('#views').children) x.classList.toggle('on', x === b);
  if (b.dataset.view === 'tow' && viewer.state === 'rest') setState('foil');
  viewer.setView(b.dataset.view);
});
$('#states').innerHTML = Object.entries(STATES).map(([k, v]) => `<button data-state="${k}" class="${k === 'rest' ? 'on' : ''}">${v}</button>`).join('');
function setState(st) {
  for (const x of $('#states').children) x.classList.toggle('on', x.dataset.state === st);
  viewer.setState(st);
}
$('#states').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-state]');
  if (b) setState(b.dataset.state);
});
$('#displays').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-display]');
  if (!b) return;
  for (const x of $('#displays').children) x.classList.toggle('on', x === b);
  viewer.setDisplay(b.dataset.display);
});
$('#legend').innerHTML = LAYERS.map((l) => `<label><input type="checkbox" data-layer="${l.key}" ${l.on ? 'checked' : ''}><span class="sw" style="--c:${l.color}"></span>${l.label}</label>`).join('');
$('#legend').addEventListener('change', (e) => {
  const k = e.target.dataset.layer;
  if (k === 'labels') viewer.setLabels(e.target.checked);
  else if (k) viewer.setLayer(k, e.target.checked);
});
for (const b of document.querySelectorAll('.main-tabs button')) {
  b.addEventListener('click', () => {
    tab = b.dataset.tab;
    for (const x of document.querySelectorAll('.main-tabs button')) x.classList.toggle('on', x === b);
    for (const pane of document.querySelectorAll('.pane')) pane.classList.toggle('on', pane.id === `pane-${tab}`);
    if (tab === '3d') viewer.resize();
    if (tab === 'draw') renderDrawings();
    if (tab === 'off') renderOffsets();
    if (tab === 'parts') renderParts();
  });
}
$('#reset').addEventListener('click', () => { p = { ...DEFAULTS }; syncInputs(); update(); });
$('#share').addEventListener('click', async () => {
  const diff = Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== DEFAULTS[k]));
  try { await navigator.clipboard.writeText(JSON.stringify(Object.keys(diff).length ? diff : p, null, 1)); $('#share').textContent = 'Copied ✓'; } catch { $('#share').textContent = 'Copy failed'; }
  setTimeout(() => ($('#share').textContent = 'Copy params'), 1500);
});
window.addEventListener('resize', () => { if (tab === 'draw') renderDrawings(); });

renderParams();
update();
window.__hc = { get p() { return p; }, get model() { return model; }, get viewer() { return viewer; }, set: (o) => { Object.assign(p, o); syncInputs(); update(); }, setState };
