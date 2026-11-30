import { DEFAULT_SPEC, INFERRED, STATION_COLUMNS, cloneSpec } from './spec.js';
import { createModel } from './hull.js';
import { HullViewer, LAYERS, VIEWS } from './viewer3d.js';
import { COLORS } from './colors.js';
import { sectionSVG, profileSVG, planSVG, sectionData, templatesSVG } from './tech.js';

const SPEC_KEY = 'towboogie-v2.spec.v1';
const UI_KEY = 'towboogie-v2.ui.v1';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const n0 = (v) => String(Math.round(v));
const n1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

const DISPLAYS = [['solid', 'Solid'], ['wire', 'Wireframe'], ['xray', 'Semi-transparent'], ['zebra', 'Zebra']];
const VIEW_KEYS = ['perspective', 'top', 'bottom', 'side', 'front', 'rear', 'bow'];
const GROUPS = [
  { key: 'stem', title: 'Stem', fields: [
    ['capLength', 'Cap length', 'Rounded cap ahead of station H. 0 = flat truncated face at X 1300 (LOA 1300).'],
    ['planRadius', 'Plan radius', 'Plan-view radius at the tip of the top outline (spec: 40–55 mm).'],
    ['forefootRadius', 'Forefoot R', 'Side-view radius where the keel turns up into the stem.'],
    ['topRadius', 'Top R', 'Side-view radius where the stem meets the deck.'],
  ] },
  { key: 'strip', title: 'Bow V-strip (TPU)', fields: [
    ['on', 'Flat foam + V-strip', 'Foam bottom flat across everywhere (rises along Foam Z); a separate bolt-on TPU strip on the centreline makes the V down to Keel Z. Off = the V is shaped into the foam using station Chine Z.', 'bool'],
    ['halfWidth', 'Half-width', 'Strip base half-width (±Y). Auto-limited to 85 % of the flat bottom near the stem. Wider = more V / softer entry, narrower = less slap reduction.'],
  ] },
  { key: 'recess', title: 'Box recess / channel', fields: [
    ['channel', 'Open to transom', 'Run the recess aft through the transom as an open channel (mounting spine, low tow point, self-draining). X aft is then ignored.', 'bool'],
    ['x0', 'X aft', 'Rear edge of the recess (only used when it is not open to the transom)'], ['x1', 'X fwd', 'Front edge of the recess'],
    ['halfWidth', 'Half-width', 'Recess half-width (±Y)'], ['floorZ', 'Floor Z', 'Recess floor height = underside of the box'],
  ] },
  { key: 'box', title: 'Enclosure box', fields: [
    ['x0', 'X aft', 'Rear face of the box – slide it fore/aft to tune the CoG'],
    ['length', 'Length', 'Outside length of the box body (along X)'], ['width', 'Width', 'Outside width of the box body (across)'],
    ['height', 'Body height', 'Bottom of the box up to the lid seam'], ['lid', 'Lid height', 'Lid height above the seam (stands proud of the deck)'],
    ['radius', 'Corner R', 'Plan-view corner radius'],
    ['deckFollows', 'Deck = seam', 'Keep the deck flush with the lid seam: changing body height or recess floor Z moves the whole deck (all stations) up or down', 'bool'],
  ] },
  { key: 'motors', title: 'Motor pods (visual only)', fields: [
    ['x0', 'X aft', 'Pod rear'], ['x1', 'X fwd', 'Pod front'], ['y', 'Y ±', 'Lateral pod centre'],
    ['diameter', 'Diameter', 'Pod diameter (visual guess)'], ['gap', 'Gap', 'Gap between hull bottom and pod top (visual guess)'],
  ] },
];

function mergeSpec(s) {
  if (!s || !Array.isArray(s.stations) || s.stations.length < 2 || !Array.isArray(s.rocker) || s.rocker.length < 2) return null;
  const d = cloneSpec(DEFAULT_SPEC);
  // older specs have [x, keelZ] rocker points: take the default foam Z at the same X, else no strip depth there
  const rocker = s.rocker.map((r) => {
    if (r.length >= 3) return r;
    const def = d.rocker.find((q) => q[0] === r[0]);
    return [r[0], r[1], def ? Math.max(r[1], def[2]) : r[1]];
  });
  return {
    stations: s.stations, rocker, stem: { ...d.stem, ...s.stem }, strip: { ...d.strip, ...s.strip }, recess: { ...d.recess, ...s.recess },
    box: { ...d.box, ...s.box }, motors: { ...d.motors, ...s.motors },
  };
}

let spec = mergeSpec(load(SPEC_KEY)) || cloneSpec(DEFAULT_SPEC);
const ui = { display: 'solid', view: 'perspective', layers: {}, secX: 1100, overlay: true, show3d: true, ex: 2, tab: 'tech', drawer: window.innerWidth >= 1250, ...(load(UI_KEY) || {}) };
const saveUI = () => localStorage.setItem(UI_KEY, JSON.stringify(ui));
const saveSpec = () => localStorage.setItem(SPEC_KEY, JSON.stringify(spec));

const viewer = new HullViewer($('#view3d'));
for (const l of LAYERS) if (ui.layers[l.key] != null) viewer.vis[l.key] = ui.layers[l.key];
let model = null;

// ---------- toolbar / sidebar ----------
$('#views').innerHTML = VIEW_KEYS.map((k, i) => `<button data-view="${k}" title="Key ${i + 1}">${VIEWS[k].label}</button>`).join('');
$('#displays').innerHTML = DISPLAYS.map(([k, l]) => `<button data-display="${k}">${l}</button>`).join('');
$('#layers').innerHTML = LAYERS.map((l) => `<label class="layer"><input type="checkbox" data-layer="${l.key}"><span class="sw" style="--c:${l.color}"></span>${l.label}</label>`).join('');
$('#legend').innerHTML = [
  ['Hull surface', COLORS.hull], ['Keel / rocker (water line of the bottom)', COLORS.keel], ['Bow V-strip (TPU)', COLORS.strip], ['Chine = bottom outline', COLORS.chine],
  ['Top outline = max width', COLORS.rail], ['Stations A–H', COLORS.station], ['Recess / channel', COLORS.battery], ['Enclosure box', COLORS.box], ['Motors', COLORS.motor],
].map(([t, c]) => `<div><span class="sw" style="--c:${c}"></span>${t}</div>`).join('');
$('#notes').innerHTML = INFERRED.notes.map((t) => `<li>${t}</li>`).join('');

function syncToolbar() {
  $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === ui.view));
  $$('[data-display]').forEach((b) => b.classList.toggle('on', b.dataset.display === ui.display));
  $$('[data-layer]').forEach((c) => { c.checked = !!viewer.vis[c.dataset.layer]; });
}

function setView(k) {
  ui.view = k;
  viewer.setView(k);
  syncToolbar();
  saveUI();
}
$('#views').addEventListener('click', (e) => { const k = e.target.dataset.view; if (k) setView(k); });
$('#displays').addEventListener('click', (e) => {
  const k = e.target.dataset.display;
  if (!k) return;
  ui.display = k;
  viewer.setDisplay(k);
  syncToolbar();
  saveUI();
});
$('#layers').addEventListener('change', (e) => {
  const k = e.target.dataset.layer;
  if (!k) return;
  ui.layers[k] = e.target.checked;
  viewer.setLayer(k, e.target.checked);
  if (k === 'recess') rebuild();
  else if (k === 'motors' || k === 'box') { renderTech(); if (k === 'box') viewer.setModel(model); }
  saveUI();
});
window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  const i = Number(e.key) - 1;
  if (i >= 0 && i < VIEW_KEYS.length) setView(VIEW_KEYS[i]);
});

// ---------- drawer ----------
function syncDrawer() {
  $('#app').classList.toggle('drawer-off', !ui.drawer);
  $('#drawer-toggle').textContent = ui.drawer ? 'Hide panel ›' : '‹ Technical / data';
  $$('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  $('#tech').hidden = ui.tab !== 'tech';
  $('#data').hidden = ui.tab !== 'data';
}
const toggleDrawer = () => { ui.drawer = !ui.drawer; syncDrawer(); saveUI(); renderTech(); };
$('#drawer-toggle').addEventListener('click', toggleDrawer);
$('#drawer-close').addEventListener('click', toggleDrawer);
$('.tabs').addEventListener('click', (e) => {
  const t = e.target.dataset.tab;
  if (!t) return;
  ui.tab = t;
  syncDrawer();
  saveUI();
  renderTech();
});

// ---------- technical views ----------
function syncSectionControls() {
  const tip = model.xStart + model.loa;
  const r = $('#sec-x');
  r.min = model.xStart;
  r.max = tip.toFixed(1);
  r.value = ui.secX;
  $('#sec-xn').value = n1(ui.secX);
  $('#stn-btns').innerHTML = model.stations.map((s) => `<button data-x="${s.x}" class="${Math.abs(s.x - ui.secX) < 1e-6 ? 'on' : ''}" title="X ${s.x}">${s.id}</button>`).join('');
  $('#sec-overlay').checked = ui.overlay;
  $('#sec-3d').checked = ui.show3d;
  $$('[data-ex]').forEach((b) => b.classList.toggle('on', Number(b.dataset.ex) === ui.ex));
}

function sectionTable() {
  const { xs, sec, st, area } = sectionData(model, ui.secX);
  const i = sec.info;
  const s = i.strip;
  const keelRows = model.stripOn
    ? [['Keel Z', s ? `${n1(s.keelZ)} <small>(strip apex)</small>` : n1(i.keelZ)], ['Foam bottom Z', `${n1(i.keelZ)} <small>(flat across)</small>`],
      ['V-strip', s ? `${n1(s.d)} deep × ${n1(2 * s.w)} wide · ${n1(s.deadriseDeg)}°` : '—']]
    : [['Keel Z', n1(i.keelZ)], ['Chine Z', n1(i.chineZ)]];
  const dead = i.chineHalf > 0.5 ? `${n1(i.deadriseDeg)}°${model.stripOn ? ' <small>(foam)</small>' : ''}` : '— <small>(no flat bottom)</small>';
  const rows = [
    ['X', `${n1(xs)}${st ? ` (Station ${st.id})` : ''}`], ['Overall width', n1(2 * i.maxHalf)],
    ['Bottom width', n1(2 * i.chineHalf)], ...keelRows,
    ['Deck centre Z', n1(i.deckZ)], ['Deck edge Z', n1(i.edgeZ)], ['Max width at Z', n1(i.zAtMax)],
    ['Deadrise', dead], ['Side flare', `${n1(i.flareDeg)}°`],
    ['Chine R', n1(i.rcEff)], ['Shoulder R', `${n1(i.rsEff)}${i.shoulderLimited ? ` <span class="warn">(req ${n1(i.rsReq)})</span>` : ''}`],
    ['Section area', `${n0(area / 100)} cm²`],
  ];
  return rows.map(([k, v]) => `<div>${k}</div><div>${v}</div>`).join('');
}

let techQueued = false;
function renderTech() {
  if (!model || !ui.drawer || ui.tab !== 'tech' || techQueued) return;
  techQueued = true;
  requestAnimationFrame(() => {
    techQueued = false;
    const w = Math.floor($('#tech').clientWidth - 28);
    if (w < 100) return;
    syncSectionControls();
    $('#sec-svg').innerHTML = sectionSVG(model, ui.secX, { width: w, overlay: ui.overlay, motors: viewer.vis.motors, box: viewer.vis.box });
    $('#sec-table').innerHTML = sectionTable();
    $('#prof-svg').innerHTML = profileSVG(model, { width: w, exaggeration: ui.ex, motors: viewer.vis.motors, box: viewer.vis.box });
    $('#plan-svg').innerHTML = planSVG(model, { width: w, box: viewer.vis.box });
  });
}
new ResizeObserver(() => renderTech()).observe($('#tech'));

function setSectionX(x) {
  ui.secX = Math.round(x * 10) / 10;
  viewer.setHighlight(ui.show3d ? ui.secX : null);
  renderTech();
  saveUI();
}
$('#stn-btns').addEventListener('click', (e) => { if (e.target.dataset.x) setSectionX(Number(e.target.dataset.x)); });
$('#sec-x').addEventListener('input', (e) => setSectionX(Number(e.target.value)));
$('#sec-xn').addEventListener('change', (e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setSectionX(v); });
$('#sec-overlay').addEventListener('change', (e) => { ui.overlay = e.target.checked; renderTech(); saveUI(); });
$('#sec-3d').addEventListener('change', (e) => { ui.show3d = e.target.checked; setSectionX(ui.secX); });
$('#ex-btns').innerHTML = [1, 2, 4].map((k) => `<button data-ex="${k}">×${k}</button>`).join('');
$('#ex-btns').addEventListener('click', (e) => { if (e.target.dataset.ex) { ui.ex = Number(e.target.dataset.ex); renderTech(); saveUI(); } });

// ---------- readout ----------
function renderReadout() {
  const v = model.volume;
  const L = (mm3) => `${n1(mm3 / 1e6)} L`;
  const rk = spec.rocker.slice().sort((a, b) => a[0] - b[0]);
  let flatEnd = rk[0][0];
  for (const [x, z] of rk) { if (Math.abs(z) > 1e-9) break; flatEnd = x; }
  const len = model.xEnd - model.xStart;
  const ri = model.recessInfo;
  const lim = model.stations.filter((s) => s.sec.info.shoulderLimited);
  const rows = [
    ['LOA', `${n0(model.loa)} mm${model.capLength > 0 ? ` <small>(A–H ${n0(len)} + ${n1(model.capLength)} cap)</small>` : ''}`],
    ['Max beam', `${n1(model.maxBeam)} mm`],
    ['Depth', `${n1(Math.max(...spec.stations.map((s) => s.deckZ)))} mm <small>(deck ctr max)</small>`],
    ['Flat keel', `X ${n0(model.xStart)}–${n0(flatEnd)} <small>(${n0((100 * (flatEnd - model.xStart)) / len)}% of ${n0(len)})</small>`],
    ['Volume', `${L(v.gross)}${model.cutRecess ? ` − ${L(v.recess)} bay = <b>${L(v.net)}</b>` : ''}`],
    ['Buoyancy', `≈ ${n0(v.net / 1e6)} kgf fresh · ${n0((v.net / 1e6) * 1.025)} kgf sea`],
    ['Fwd of X 950', `${L(v.fwd950)} <small>(${n0((100 * v.fwd950) / v.gross)}%)</small>`],
    ['Fwd of X 1100', `${L(v.fwd1100)} <small>(${n0((100 * v.fwd1100) / v.gross)}%)</small>`],
  ];
  const sp = model.strip;
  if (sp) {
    rows.push(['V-strip', `X ${n0(sp.x0)}–${n0(sp.x1)} · ${n0(2 * sp.wAtMax)} wide × ${n1(sp.dMax)} deep <small>(max at X ${n0(sp.xAtMax)}, ${n1(sp.deadriseAtMax)}°)</small>`]);
    rows.push(['Strip part', `${n0(sp.volume / 1000)} cm³ · ${n0(sp.mass)} g solid TPU <small>(separate part, not in hull volume)</small>`]);
  }
  if (ri.valid && ri.fits) {
    rows.push([ri.channel ? 'Channel' : 'Recess', `X ${n0(model.recessSpan.x0)}–${n0(model.recessSpan.x1)} × ${n0(2 * spec.recess.halfWidth)}${ri.channel ? ' <small>(open at transom)</small>' : ''}`]);
    rows.push(['Foam under box', `${n0(ri.clearance)} mm min <small>(${n0(ri.keelClearance)} at keel)</small>`]);
    rows.push(['Side walls', `${n0(ri.sideWall)} mm min`]);
  }
  const bx = model.box;
  if (bx) {
    const g = bx.seamGap;
    const seam = Math.abs(g) < 0.5 ? 'flush with deck' : g > 0 ? `<span class="warn">${n0(g)} mm above deck</span>` : `${n0(-g)} mm below deck`;
    rows.push(['Box', `${n0(bx.length)} × ${n0(bx.width)} × ${n0(bx.height)}+${n0(bx.lid)} <small>(${n1(bx.volume / 1e6)} L)</small>`]);
    rows.push(['Box position', `X ${n0(bx.x0)}–${n0(bx.x1)} · centre ${n0((bx.x0 + bx.x1) / 2)}`]);
    rows.push(['Lid seam', `Z ${n1(bx.seamZ)} · ${seam} <small>· lid top Z ${n1(bx.lidTop)}</small>`]);
    if (bx.fits) rows.push(['Box clearance', `aft ${n0(bx.gaps.aft)} · fwd ${n0(bx.gaps.fwd)} · sides ${n0(bx.gaps.side)}`]);
    if (model.cutRecess) rows.push(['Hull + sealed box', `${L(v.net + bx.bodyVolume)} <small>(reserve if the recess floods)</small>`]);
  }
  if (lim.length) rows.push(['Shoulder R', lim.map((s) => `${s.id} ${n1(s.sec.info.rsEff)} <small>(req ${n1(s.sec.info.rsReq)})</small>`).join(' · ')]);
  $('#readout').innerHTML = rows.map(([k, val]) => `<div>${k}</div><div>${val}</div>`).join('');
  const warns = [...model.warnings];
  if (lim.length) warns.push(`Shoulder radius auto-reduced at ${lim.map((s) => s.id).join(', ')}: the section is too small to keep the full top width with a convex chine.`);
  $('#warnings').innerHTML = warns.length ? warns.map((w) => `<li>${w}</li>`).join('') : '<li class="ok">No geometry warnings.</li>';
}

// ---------- data editor ----------
const isInferred = (key, id) => (INFERRED.stations[key] || []).includes(id);
const defaultAt = (a, i, k) => {
  if (a === 'st') return DEFAULT_SPEC.stations[i]?.[k];
  if (a === 'rk') return DEFAULT_SPEC.rocker[i]?.[k];
  return DEFAULT_SPEC[a]?.[k];
};
const input = (a, i, k, v, cls = '', title = '', off = false) => `<input type="number" step="any" data-a="${a}" data-i="${i}" data-k="${k}" value="${v}" class="${cls}" title="${title}"${off ? ' disabled' : ''}>`;
const check = (a, k, v) => `<input type="checkbox" data-a="${a}" data-i="0" data-k="${k}"${v ? ' checked' : ''}>`;

function renderData() {
  const so = !!spec.strip.on;
  const st = `<table class="data"><thead><tr><th></th>${STATION_COLUMNS.map((c) => `<th title="${c.title}">${c.label}</th>`).join('')}<th title="Effective shoulder radius after automatic limiting">R eff</th></tr></thead><tbody>${
    spec.stations.map((s, i) => `<tr><th>${s.id}</th>${STATION_COLUMNS.map((c) => {
      const inf = isInferred(c.key, s.id);
      if (so && c.key === 'chineZ') return `<td>${input('st', i, c.key, s[c.key], '', 'Ignored while "Flat foam + V-strip" is on: the foam bottom is flat at Foam Z', true)}</td>`;
      return `<td>${input('st', i, c.key, s[c.key], inf ? 'inf' : '', inf ? 'Inferred – not given explicitly in the spec' : c.title)}</td>`;
    }).join('')}<td class="ro" data-reff="${i}"></td></tr>`).join('')}</tbody></table>`;
  const foamTitle = so ? 'Flat foam bottom height (the line you cut). Strip depth = Foam Z − Keel Z.' : 'Only used with "Flat foam + V-strip" on';
  const rk = `<table class="data rk"><tbody><tr><th>X</th>${spec.rocker.map((r, i) => `<td>${input('rk', i, 0, r[0])}</td>`).join('')}</tr>`
    + `<tr><th title="Keel rocker = lowest line of the bottom (V-strip apex when the strip is on)">Keel Z</th>${spec.rocker.map((r, i) => `<td>${input('rk', i, 1, r[1], '', 'Keel rocker = lowest line of the bottom (V-strip apex when the strip is on)')}</td>`).join('')}</tr>`
    + `<tr><th title="${foamTitle}">Foam Z</th>${spec.rocker.map((r, i) => `<td>${input('rk', i, 2, r[2] ?? r[1], '', foamTitle, !so)}</td>`).join('')}</tr></tbody></table>`;
  const groups = GROUPS.map((g) => `<fieldset><legend>${g.title}</legend>${g.fields.map(([k, l, t, type]) => (type === 'bool'
    ? `<label class="chk" title="${t}">${check(g.key, k, spec[g.key][k])}${l}</label>`
    : `<label title="${t}">${l}${input(g.key, 0, k, spec[g.key][k])}</label>`)).join('')}</fieldset>`).join('');
  $('#data-stations').innerHTML = st;
  $('#data-rocker').innerHTML = rk;
  $('#data-groups').innerHTML = groups;
  markData();
}

function markData() {
  for (const el of $$('#data input[data-a]')) {
    const { a, i, k } = el.dataset;
    const d = defaultAt(a, Number(i), a === 'rk' ? Number(k) : k);
    const cur = el.type === 'checkbox' ? el.checked : Number(el.value);
    (el.type === 'checkbox' ? el.parentNode : el).classList.toggle('mod', d !== undefined && cur !== d);
  }
  if (!model) return;
  for (const td of $$('[data-reff]')) {
    const s = spec.stations[Number(td.dataset.reff)];
    const m = model.stations.find((q) => q.id === s.id);
    if (!m) continue;
    td.textContent = n1(m.sec.info.rsEff);
    td.classList.toggle('warn', m.sec.info.shoulderLimited);
  }
  const mods = $$('#data .mod').length;
  $('#mod-count').textContent = mods ? `${mods} value${mods > 1 ? 's' : ''} changed from spec` : 'All values match the spec';
}

let rebuildTimer = 0;
let followDeck = false;
$('#data').addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset.a) return;
  const { a, k } = el.dataset;
  const i = Number(el.dataset.i);
  if (el.type === 'checkbox') {
    spec[a][k] = el.checked;
    if (a === 'strip' && k === 'on') renderData();
  } else {
    const v = parseFloat(el.value);
    el.classList.toggle('bad', !Number.isFinite(v));
    if (!Number.isFinite(v)) return;
    if (a === 'st') spec.stations[i][k] = v;
    else if (a === 'rk') spec.rocker[i][Number(k)] = v;
    else spec[a][k] = v;
  }
  if ((a === 'box' && (k === 'height' || k === 'deckFollows')) || (a === 'recess' && k === 'floorZ')) followDeck = true;
  saveSpec();
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(rebuild, 120);
});

$('#reset-spec').addEventListener('click', () => {
  if (!confirm('Reset all hull data to the original specification values?')) return;
  spec = cloneSpec(DEFAULT_SPEC);
  saveSpec();
  renderData();
  rebuild();
});

// ---------- exports ----------
function download(name, data, type) {
  const url = typeof data === 'string' && data.startsWith('data:') ? data : URL.createObjectURL(new Blob([data], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (!url.startsWith('data:')) setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function stl(parts, head) {
  const tris = parts.reduce((n, [, idx]) => n + idx.length / 3, 0);
  const buf = new ArrayBuffer(84 + 50 * tris);
  const dv = new DataView(buf);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, tris, true);
  let o = 84;
  for (const [p, idx] of parts) {
    for (let t = 0; t < idx.length; t += 3) {
      const v = [idx[t], idx[t + 1], idx[t + 2]].map((j) => [p[3 * j], p[3 * j + 1], p[3 * j + 2]]);
      const u = [0, 1, 2].map((c) => v[1][c] - v[0][c]);
      const w = [0, 1, 2].map((c) => v[2][c] - v[0][c]);
      const nx = u[1] * w[2] - u[2] * w[1];
      const ny = u[2] * w[0] - u[0] * w[2];
      const nz = u[0] * w[1] - u[1] * w[0];
      const l = Math.hypot(nx, ny, nz) || 1;
      for (const c of [nx / l, ny / l, nz / l, ...v.flat()]) { dv.setFloat32(o, c, true); o += 4; }
      dv.setUint16(o, 0, true);
      o += 2;
    }
  }
  return buf;
}

function offsetsCSV() {
  const xs = new Set();
  for (let x = model.xStart; x <= model.xEnd + 1e-6; x += 25) xs.add(Math.round(x * 10) / 10);
  for (const s of model.stations) xs.add(s.x);
  const rows = [['x', 'station', 'keel_z', 'foam_bottom_z', 'strip_depth', 'strip_half_width', 'bottom_half_width', 'chine_z', 'top_half_width', 'z_at_max_width', 'deck_edge_z', 'deck_centre_z', 'shoulder_r_eff', 'section_area_cm2'].join(',')];
  for (const x of [...xs].sort((a, b) => a - b)) {
    const { sec, st, area } = sectionData(model, x);
    const i = sec.info;
    const s = i.strip;
    rows.push([x, st ? st.id : '', s ? s.keelZ : i.keelZ, i.keelZ, s ? s.d : 0, s ? s.w : 0, i.chineHalf, i.chineZ, i.maxHalf, i.zAtMax, i.edgeZ, i.deckZ, i.rsEff, area / 100].map((v) => (typeof v === 'number' ? n1(v) : v)).join(','));
  }
  return rows.join('\n');
}

const hullParts = () => [[model.positions, model.indices], ...(model.recessMesh ? [[model.recessMesh.positions, model.recessMesh.indices]] : [])];
const EXPORTS = [
  ['STL (mm)', 'Closed hull foam mesh in millimetres (recess cut if shown; V-strip not included)', () => download('tow-boogie-v2-hull.stl', stl(hullParts(), 'Tow Boogie V2 hull, mm, X fwd Y stbd Z up'), 'model/stl')],
  ['V-strip STL', 'Bow V-strip as a separate closed part (mm, in hull position: flat top on the foam bottom)', () => {
    if (!model.strip) { alert('Turn on "Flat foam + V-strip" (Data tab) to export the strip.'); return; }
    download('tow-boogie-v2-v-strip.stl', stl([[model.strip.mesh.positions, model.strip.mesh.indices]], 'Tow Boogie V2 bow V-strip, mm, hull coords'), 'model/stl');
  }],
  ['Offsets CSV', 'Keel / foam / strip / chine / max-width / deck values every 25 mm', () => download('tow-boogie-v2-offsets.csv', offsetsCSV(), 'text/csv')],
  ['Station templates SVG', 'All station sections 1:1 in mm (print / foam templates / Onshape import)', () => download('tow-boogie-v2-stations-1to1.svg', templatesSVG(model), 'image/svg+xml')],
  ['Spec JSON', 'Current dimensions (re-importable)', () => download('tow-boogie-v2-spec.json', JSON.stringify(spec, null, 2), 'application/json')],
  ['Import JSON', 'Load dimensions from a spec JSON file', () => $('#import-file').click()],
  ['Screenshot PNG', 'Current 3D view', () => download('tow-boogie-v2-view.png', viewer.screenshot(), 'image/png')],
];
$('#exports').innerHTML = EXPORTS.map(([l, t], i) => `<button data-exp="${i}" title="${t}">${l}</button>`).join('');
$('#exports').addEventListener('click', (e) => { const i = e.target.dataset.exp; if (i != null) EXPORTS[Number(i)][2](); });
$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const s = mergeSpec(JSON.parse(await file.text()));
    if (!s) throw new Error('Not a hull spec file.');
    spec = s;
    saveSpec();
    renderData();
    rebuild();
  } catch (err) {
    alert(`Import failed: ${err.message}`);
  }
});

// ---------- build ----------
function rebuild() {
  const t0 = performance.now();
  try {
    model = createModel(spec, { recess: viewer.vis.recess });
    // keep the lid seam flush with the deck: shift every station's deck heights by the seam gap
    if (followDeck && spec.box.deckFollows && model.box && Math.abs(model.box.seamGap) > 0.01) {
      const dz = model.box.seamGap;
      const r2 = (v) => Math.round(v * 100) / 100;
      for (const s of spec.stations) { s.deckZ = r2(s.deckZ + dz); s.edgeZ = r2(s.edgeZ + dz); }
      for (const el of $$('#data-stations input[data-k="deckZ"], #data-stations input[data-k="edgeZ"]')) el.value = spec.stations[Number(el.dataset.i)][el.dataset.k];
      saveSpec();
      model = createModel(spec, { recess: viewer.vis.recess });
    }
    followDeck = false;
  } catch (err) {
    $('#warnings').innerHTML = `<li>Geometry error: ${err.message}</li>`;
    console.error(err);
    return;
  }
  viewer.setModel(model);
  viewer.setHighlight(ui.show3d ? ui.secX : null);
  renderReadout();
  markData();
  renderTech();
  $('#build-ms').textContent = `${model.rings.length} sections · ${n0(performance.now() - t0)} ms`;
}

syncToolbar();
syncDrawer();
renderData();
viewer.setDisplay(ui.display);
rebuild();
viewer.setView(ui.view);
window.hull = { get model() { return model; }, viewer, get spec() { return spec; } };
