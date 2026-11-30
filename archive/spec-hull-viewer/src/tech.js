// 2D technical/debug views rendered as SVG strings (hull millimetres).
import { sectionOutline, motorLayout } from './hull.js';
import { COUNTS } from './section.js';

const CHINE_J = COUNTS.bottom + COUNTS.chineArc / 2;
const n0 = (v) => String(Math.round(v));
const n1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
const f = (v) => v.toFixed(1);
const P = (pts, close) => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])},${f(p[1])}`).join('') + (close ? 'Z' : '');
const svg = (w, h, body) => `<svg class="tech" viewBox="0 0 ${Math.round(w)} ${Math.round(h)}" width="${Math.round(w)}" height="${Math.round(h)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const T = (x, y, s, cls = '', anchor = 'start') => `<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" class="${cls}">${s}</text>`;
const L = (x1, y1, x2, y2, cls) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" class="${cls}"/>`;
const dot = (x, y, cls, r = 3.2) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" class="${cls}"/>`;

function hdim(x1, x2, y, label, cls, below = false) {
  return L(x1, y, x2, y, `dim ${cls}`) + L(x1, y - 5, x1, y + 5, `dim ${cls}`) + L(x2, y - 5, x2, y + 5, `dim ${cls}`)
    + T((x1 + x2) / 2, below ? y + 13 : y - 4, label, `dt ${cls}`, 'middle');
}

function flatRunEnd(model) {
  const rk = model.spec.rocker.slice().sort((a, b) => a[0] - b[0]);
  let end = rk[0][0];
  for (const [x, z] of rk) {
    if (Math.abs(z) > 1e-9) break;
    end = x;
  }
  return end;
}

export function sectionData(model, x) {
  const tip = model.xStart + model.loa;
  const xs = Math.max(model.xStart, Math.min(x, tip));
  const sec = model.sectionAt(xs);
  const st = model.stations.find((s) => Math.abs(s.x - xs) < 1e-6);
  const h = sec.half;
  let area = 0;
  for (let k = 0; k < h.length - 1; k++) area += h[k][0] * h[k + 1][1] - h[k + 1][0] * h[k][1];
  return { xs, sec, st, area: Math.abs(area) };
}

export function sectionSVG(model, x, o = {}) {
  const W = Math.max(320, o.width || 520);
  const { xs, sec, st } = sectionData(model, x);
  const i = sec.info;
  const mot = motorLayout(model);
  const zMin = o.motors ? Math.min(-48, mot.zc - mot.r - 12) : -48;
  const bx = o.box ? model.box : null;
  const zMax = Math.max(262, bx ? bx.lidTop + 22 : 0);
  const yMax = 335;
  const s = Math.min((W - 16) / (2 * yMax), 1.8);
  const H = (zMax - zMin) * s + 6;
  const X = (y) => W / 2 + y * s;
  const Y = (z) => 3 + (zMax - z) * s;
  const pts = (arr) => arr.map(([y, z]) => [X(y), Y(z)]);
  let b = '';
  for (let y = -300; y <= 300; y += 50) b += L(X(y), Y(zMax), X(y), Y(zMin), y === 0 ? 'cl' : 'grid');
  for (let z = Math.ceil(zMin / 50) * 50; z <= zMax; z += 50) {
    b += L(X(-yMax), Y(z), X(yMax), Y(z), z === 0 ? 'base' : 'grid');
    b += T(X(-yMax) + 2, Y(z) - 3, z === 0 ? 'Z 0' : String(z), z === 0 ? 'bt' : 'gt');
  }
  if (o.overlay) for (const q of model.stations) b += `<path class="ghost" d="${P(pts(sectionOutline(model, q.sec, q.x)), true)}"/>`;
  const R = model.spec.recess;
  const span = model.recessSpan;
  if (model.cutRecess && xs >= span.x0 && xs <= span.x1) {
    const top = sec.half[model.S][1];
    b += `<rect class="bat" x="${f(X(-R.halfWidth))}" y="${f(Y(top))}" width="${f(2 * R.halfWidth * s)}" height="${f((top - R.floorZ) * s)}"/>`;
    b += T(X(0), Y(R.floorZ) + 14, `${model.recessInfo.channel ? 'channel' : 'recess'} floor Z ${n1(R.floorZ)}`, 'bat-t', 'middle');
  }
  if (bx && xs >= bx.x0 && xs <= bx.x1) {
    const hw = bx.width / 2;
    b += `<rect class="box" x="${f(X(-hw))}" y="${f(Y(bx.seamZ))}" width="${f(bx.width * s)}" height="${f(bx.height * s)}"/>`;
    if (bx.lid > 0) b += `<rect class="lid" x="${f(X(-hw))}" y="${f(Y(bx.lidTop))}" width="${f(bx.width * s)}" height="${f(bx.lid * s)}" rx="${f(Math.min(4, bx.lid * s / 3))}"/>`;
    b += T(X(0), Y((bx.z0 + bx.seamZ) / 2) + 4, `box ${n0(bx.width)} · seam Z ${n1(bx.seamZ)}`, 'box-t', 'middle');
  }
  if (o.motors) {
    const inside = xs >= mot.x0 - mot.r && xs <= mot.x1 + mot.r;
    for (const sg of [1, -1]) {
      b += L(X(sg * mot.y), Y(mot.zc + mot.r), X(sg * mot.y), Y(mot.zb), `mot-s${inside ? '' : ' proj'}`);
      b += `<circle class="mot${inside ? '' : ' proj'}" cx="${f(X(sg * mot.y))}" cy="${f(Y(mot.zc))}" r="${f(mot.r * s)}"/>`;
    }
    b += T(X(mot.y) + mot.r * s + 4, Y(mot.zc) + 4, inside ? `motor Y ${n0(mot.y)}` : 'motor (projected)', 'mot-t');
  }
  b += `<path class="sec" d="${P(pts(sectionOutline(model, sec, xs)), true)}"/>`;
  const bottom = [];
  for (let j = CHINE_J; j >= 0; j--) bottom.push([-sec.half[j][0], sec.half[j][1]]);
  for (let j = 1; j <= CHINE_J; j++) bottom.push(sec.half[j]);
  b += `<path class="sec-bot" d="${P(pts(bottom))}"/>`;

  const sp = i.strip;
  const zLow = sp ? sp.keelZ : i.keelZ;
  if (sp) {
    b += `<path class="strip" d="${P(pts([[-sp.w, i.keelZ], [0, sp.keelZ], [sp.w, i.keelZ]]), true)}"/>`;
    b += T(X(-sp.w) - 6, Y(i.keelZ - sp.d / 2) + 4, `V-strip ${n1(sp.d)} × ${n0(2 * sp.w)} · ${n1(sp.deadriseDeg)}°`, 'strip-t', 'end');
  }
  const Hc = i.chineHalf;
  const mh = i.maxHalf;
  b += hdim(X(-mh), X(mh), Y(i.deckZ + 30), `overall width ${n0(2 * mh)}`, 'rail');
  b += hdim(X(-Hc), X(Hc), Y(zLow - 30), `bottom width ${n0(2 * Hc)}`, 'chine', true);
  for (const sg of [1, -1]) {
    b += dot(X(sg * Hc), Y(i.chineZ), 'pc');
    b += dot(X(sg * mh), Y(i.zAtMax), 'pr');
  }
  b += dot(X(0), Y(zLow), 'pk');
  b += dot(X(0), Y(i.deckZ), 'pd');
  b += T(X(0), Y(zLow) + 15, `keel Z ${n1(zLow)}${sp ? ' (strip)' : ''}`, 'k', 'middle');
  b += T(X(0), Y(i.deckZ) - 7, `deck Z ${n1(i.deckZ)}`, 'd', 'middle');
  const chineLbl = model.stripOn ? `foam Z ${n1(i.chineZ)}` : `chine Z ${n1(i.chineZ)}`;
  if (Hc * s > 95) b += T(X(Hc) - 2, Y(i.chineZ) + 15, chineLbl, 'c', 'end');
  else b += T(X(Hc) + 8, Y(i.chineZ) + 4, chineLbl, 'c');
  const edgeLbl = `edge Z ${n1(i.edgeZ)} · R ${n1(i.rsEff)}`;
  if (X(-mh) - 8 - 128 > 0) b += T(X(-mh) - 8, Y(i.zAtMax) + 4, edgeLbl, 'r', 'end');
  else b += T(X(-mh) + 8, Y(i.zAtMax) + 18, edgeLbl, 'r');
  const title = `X ${n1(xs)}${st ? ` · Station ${st.id}` : ''}${xs > model.xEnd ? ' · stem cap' : ''}`;
  b += T(6, Y(zMin) - 6, title, 'title');
  b += T(W - 6, Y(zMin) - 6, 'viewed from astern · stbd →', 'note', 'end');
  return svg(W, H, b);
}

export function profileSVG(model, o = {}) {
  const W = Math.max(360, o.width || 520);
  const ex = o.exaggeration || 2;
  const tip = model.xStart + model.loa;
  const mot = motorLayout(model);
  const zMin = o.motors ? Math.min(-20, mot.zc - mot.r - 8) : -20;
  const bx = o.box ? model.box : null;
  const zMax = Math.max(232, bx ? bx.lidTop + 12 : 0);
  const xMin = model.xStart - 30;
  const xMax = tip + 40;
  const s = (W - 12) / (xMax - xMin);
  const sz = s * ex;
  const top = 30;
  const H = top + (zMax - zMin) * sz + 64;
  const X = (x) => 6 + (x - xMin) * s;
  const Y = (z) => top + (zMax - z) * sz;
  const R = { ...model.spec.recess, ...model.recessSpan };
  const open = model.cutRecess && model.recessInfo.channel;
  let b = '';
  for (let x = Math.ceil(xMin / 100) * 100; x <= xMax; x += 100) b += L(X(x), Y(zMax), X(x), Y(zMin), 'grid');
  for (let z = Math.ceil(zMin / 50) * 50; z <= zMax; z += 50) {
    b += L(X(xMin), Y(z), X(xMax), Y(z), z === 0 ? 'base' : 'grid');
    if (z) b += T(X(xMin) + 2, Y(z) - 3, String(z), 'gt');
  }
  for (const st of model.stations) {
    b += L(X(st.x), Y(zMax), X(st.x), Y(zMin), 'stn');
    b += T(X(st.x), 12, st.id, 'stl', 'middle') + T(X(st.x), 24, n0(st.x), 'stx', 'middle');
  }
  // water-contact keel (V-strip apex where fitted) and the foam centreline (= keel without a strip)
  const keel = model.curves.keel.map((q) => [q[0], q[2]]);
  const foam = model.rings.map((r) => [r.x, r.sec.half[0][1]]);
  const deck = [];
  for (const r of model.rings) {
    const z = r.sec.half[model.N - 1][1];
    if (open && Math.abs(r.x - R.x0) < 1e-6) deck.push([r.x, R.floorZ]);
    else if (model.cutRecess && Math.abs(r.x - R.x0) < 1e-6) deck.push([r.x, z], [r.x, R.floorZ]);
    else if (model.cutRecess && Math.abs(r.x - R.x1) < 1e-6) deck.push([r.x, R.floorZ], [r.x, z]);
    else if (model.cutRecess && r.x > R.x0 && r.x < R.x1) deck.push([r.x, R.floorZ]);
    else deck.push([r.x, z]);
  }
  const pp = (arr) => arr.map(([x, z]) => [X(x), Y(z)]);
  b += `<path class="prof" d="${P(pp([...foam, ...deck.slice().reverse()]), true)}"/>`;
  const sp = model.strip;
  if (sp) b += `<path class="strip" d="${P(pp([...sp.rings.map((q) => [q.x, q.zf]), ...sp.rings.slice().reverse().map((q) => [q.x, q.zf - q.d])]), true)}"/>`;
  if (model.cutRecess) {
    const zt = model.paramsAt(R.x0).deckZ;
    b += `<rect class="bat" x="${f(X(R.x0))}" y="${f(Y(zt))}" width="${f((R.x1 - R.x0) * s)}" height="${f((zt - R.floorZ) * sz)}"/>`;
    b += T(X((R.x0 + R.x1) / 2), Y(R.floorZ) + 13, `${open ? 'channel' : 'recess'} ${n0(R.x0)}–${n0(R.x1)} · floor Z ${n1(R.floorZ)}`, 'bat-t', 'middle');
  }
  if (bx) {
    b += `<rect class="box hid" x="${f(X(bx.x0))}" y="${f(Y(bx.seamZ))}" width="${f(bx.length * s)}" height="${f(bx.height * sz)}"/>`;
    if (bx.lid > 0) b += `<rect class="lid" x="${f(X(bx.x0))}" y="${f(Y(bx.lidTop))}" width="${f(bx.length * s)}" height="${f(bx.lid * sz)}" rx="3"/>`;
    b += T(X((bx.x0 + bx.x1) / 2), Y(bx.lidTop) - 5, `box X ${n0(bx.x0)}–${n0(bx.x1)} · seam Z ${n1(bx.seamZ)} · lid top ${n1(bx.lidTop)}`, 'box-t', 'middle');
  }
  if (o.motors) {
    b += L(X(mot.xm), Y(mot.zc + mot.r), X(mot.xm), Y(mot.zb), 'mot-s');
    b += `<rect class="mot" x="${f(X(mot.x0))}" y="${f(Y(mot.zc + mot.r))}" width="${f(mot.len * s)}" height="${f(2 * mot.r * sz)}" rx="${f(Math.min(mot.r * s, mot.len * s / 2))}"/>`;
    b += L(X(mot.x0 - 1.3 * mot.r), Y(mot.zc + 1.4 * mot.r), X(mot.x0 - 1.3 * mot.r), Y(mot.zc - 1.4 * mot.r), 'mot-s');
  }
  b += `<path class="ln-chine" d="${P(pp(model.curves.chine.map((q) => [q[0], q[2]])))}"/>`;
  b += `<path class="ln-rail" d="${P(pp(model.curves.rail.map((q) => [q[0], q[2]])))}"/>`;
  b += `<path class="ln-deck" d="${P(pp(deck))}"/>`;
  b += `<path class="ln-keel" d="${P(pp(keel))}"/>`;
  if (sp) {
    b += `<path class="ln-foam" d="${P(pp(sp.rings.map((q) => [q.x, q.zf])))}"/>`;
    for (const r of model.spec.rocker) if (r[2] != null && r[2] > r[1] + 1e-9) b += dot(X(r[0]), Y(r[2]), 'pd', 2);
  }
  const lastEnd = [-1e9, -1e9];
  for (const [x, z] of model.spec.rocker.slice().sort((a, c) => a[0] - c[0])) {
    b += dot(X(x), Y(z), 'pk', 2.6);
    if (z <= 0) continue;
    const txt = n1(z);
    const w = txt.length * 6.2;
    const row = X(x) - w / 2 > lastEnd[0] + 3 ? 0 : X(x) - w / 2 > lastEnd[1] + 3 ? 1 : -1;
    if (row < 0) continue;
    b += T(X(x), row ? Y(z) - 7 : Y(z) + 14, txt, 'k', 'middle');
    lastEnd[row] = X(x) + w / 2;
  }
  const xl = X(xMax) - 4;
  const lastRing = model.rings.at(-1);
  b += T(xl, Y(lastRing.sec.half[model.N - 1][1]) - 6, 'deck ctr', 'd', 'end');
  b += T(X(model.xEnd) - 4, Y(model.paramsAt(model.xEnd).chineZ) + 14, 'chine', 'c', 'end');
  b += T(X(model.xStart + 60), Y(model.paramsAt(model.xStart + 60).deckZ) + 12 + (model.paramsAt(model.xStart + 60).deckZ - model.stations[0].sec.info.zAtMax) * sz / 2, 'max-width line', 'r');
  b += T(X(xMin) + 26, Y(0) - 3, 'Z 0', 'bt');
  const fe = flatRunEnd(model);
  const y0 = Y(zMin) + 16;
  b += hdim(X(model.xStart), X(fe), y0, `flat keel Z 0 · ${n0(fe - model.xStart)} (${n0((100 * (fe - model.xStart)) / (model.xEnd - model.xStart))}%)`, 'keel');
  if (sp) b += hdim(X(sp.x0), X(sp.x1), y0, `V-strip ≤ ${n1(sp.dMax)} deep · dashed = foam cut`, 'strip');
  b += hdim(X(model.xStart), X(model.xEnd), y0 + 22, `${n0(model.xEnd - model.xStart)} (A–H)`, 'plain');
  if (model.capLength > 0) b += hdim(X(model.xEnd), X(tip), y0 + 22, '', 'plain') + T(X(tip) + 3, y0 + 36, `LOA ${n0(model.loa)}`, 'dt plain', 'end');
  b += T(W - 6, 12, `vertical scale ×${ex}`, 'note', 'end');
  return svg(W, H, b);
}

export function planSVG(model, o = {}) {
  const W = Math.max(360, o.width || 520);
  const tip = model.xStart + model.loa;
  const xMin = model.xStart - 30;
  const xMax = tip + 30;
  const s = (W - 12) / (xMax - xMin);
  const yMax = 325;
  const top = 26;
  const H = top + 2 * yMax * s + 70;
  const X = (x) => 6 + (x - xMin) * s;
  const Y = (y) => top + (yMax + y) * s;
  const R = { ...model.spec.recess, ...model.recessSpan };
  const bx = o.box ? model.box : null;
  const mot = motorLayout(model);
  let b = '';
  for (let x = Math.ceil(xMin / 100) * 100; x <= xMax; x += 100) b += L(X(x), Y(-yMax), X(x), Y(yMax), 'grid');
  for (let y = -300; y <= 300; y += 100) b += L(X(xMin), Y(y), X(xMax), Y(y), 'grid');
  const loop = (pts) => {
    const a = pts.map((q) => [X(q[0]), Y(-q[1])]);
    const c = pts.map((q) => [X(q[0]), Y(q[1])]).reverse();
    return P([...a, ...c], true);
  };
  b += `<path class="pl-rail" d="${loop(model.curves.rail)}"/>`;
  b += `<path class="pl-chine" d="${loop(model.curves.chine)}"/>`;
  const sp = model.strip;
  if (sp) {
    b += `<path class="strip pl-strip" d="${loop(sp.rings.map((q) => [q.x, q.w]))}"/>`;
    b += T(X(sp.x0) + 4, Y(sp.halfWidth) + 12, `V-strip ${n0(2 * sp.halfWidth)}`, 'strip-t');
  }
  if (model.cutRecess || o.recess) {
    b += `<rect class="bat" x="${f(X(R.x0))}" y="${f(Y(-R.halfWidth))}" width="${f((R.x1 - R.x0) * s)}" height="${f(2 * R.halfWidth * s)}"/>`;
    b += T(X(R.x0) + 4, Y(-R.halfWidth) + 12, `${model.recessInfo.channel ? 'channel' : 'recess'} ${n0(R.x1 - R.x0)} × ${n0(2 * R.halfWidth)}`, 'bat-t');
  }
  if (bx) {
    b += `<rect class="box" x="${f(X(bx.x0))}" y="${f(Y(-bx.width / 2))}" width="${f(bx.length * s)}" height="${f(bx.width * s)}" rx="${f(bx.r * s)}"/>`;
    b += T(X((bx.x0 + bx.x1) / 2), Y(0) - 5, `box ${n0(bx.length)} × ${n0(bx.width)}`, 'box-t', 'middle');
  }
  b += L(X(xMin), Y(0), X(xMax), Y(0), 'cl');
  b += T(X(xMin) + 2, Y(0) + 12, 'CL', 'gt');
  for (const sg of [1, -1]) {
    const cx = X(mot.xm);
    const cy = Y(sg * mot.y);
    b += `<rect class="mot-o" x="${f(X(mot.x0))}" y="${f(Y(sg * mot.y - mot.r))}" width="${f(mot.len * s)}" height="${f(2 * mot.r * s)}" rx="3"/>`;
    b += L(cx - 7, cy, cx + 7, cy, 'mot-x') + L(cx, cy - 7, cx, cy + 7, 'mot-x') + dot(cx, cy, 'mot-c', 2.2);
  }
  b += T(X(mot.x1) + 5, Y(mot.y) + 4, `motor Y ±${n0(mot.y)}`, 'mot-t');
  const rowW = Y(yMax) + 14;
  b += T(X(xMin), rowW, 'top', 'r') + T(X(xMin), rowW + 13, 'bottom', 'c');
  for (const st of model.stations) {
    const i = st.sec.info;
    b += L(X(st.x), Y(-i.maxHalf), X(st.x), Y(i.maxHalf), 'stn-p');
    b += T(X(st.x), 11, st.id, 'stl', 'middle') + T(X(st.x), 22, n0(st.x), 'stx', 'middle');
    b += T(X(st.x), rowW, n0(2 * i.maxHalf), 'r', 'middle') + T(X(st.x), rowW + 13, n0(2 * i.chineHalf), 'c', 'middle');
  }
  b += hdim(X(model.xStart), X(model.xEnd), rowW + 34, `${n0(model.xEnd - model.xStart)} (A–H)${model.capLength > 0 ? ` · LOA ${n0(model.loa)}` : ''}`, 'plain', true);
  b += T(W - 6, Y(-yMax) + 10, 'bow →  port ↑', 'note', 'end');
  return svg(W, H, b);
}

// Full-size (1:1, mm) station templates for printing / foam templates.
export function templatesSVG(model) {
  const cols = 2;
  const cw = 700;
  const ch = 300;
  let b = '';
  model.stations.forEach((st, k) => {
    const ox = (k % cols) * cw + 350;
    const oy = Math.floor(k / cols) * ch + 260;
    const pts = sectionOutline(model, st.sec, NaN).map(([y, z]) => [ox + y, oy - z]);
    const i = st.sec.info;
    b += `<path d="${P(pts, true)}" fill="none" stroke="#000" stroke-width="0.4"/>`;
    const sp = i.strip;
    if (sp) b += `<path d="${P([[-sp.w, i.keelZ], [0, sp.keelZ], [sp.w, i.keelZ]].map(([y, z]) => [ox + y, oy - z]), true)}" fill="none" stroke="#0a7" stroke-width="0.3" stroke-dasharray="3 2"/>`;
    const R = { ...model.spec.recess, ...model.recessSpan };
    if (model.cutRecess && st.x >= R.x0 - 1e-6 && st.x <= R.x1 + 1e-6) {
      const top = st.sec.half[model.S][1];
      b += `<rect x="${f(ox - R.halfWidth)}" y="${f(oy - top)}" width="${f(2 * R.halfWidth)}" height="${f(top - R.floorZ)}" fill="none" stroke="#c60" stroke-width="0.3" stroke-dasharray="4 2"/>`;
    }
    const bx = model.box;
    if (bx && st.x >= bx.x0 - 1e-6 && st.x <= bx.x1 + 1e-6) {
      b += `<rect x="${f(ox - bx.width / 2)}" y="${f(oy - bx.lidTop)}" width="${f(bx.width)}" height="${f(bx.lidTop - bx.z0)}" fill="none" stroke="#55c" stroke-width="0.3" stroke-dasharray="2 2"/>`;
      b += `<line x1="${f(ox - bx.width / 2)}" y1="${f(oy - bx.seamZ)}" x2="${f(ox + bx.width / 2)}" y2="${f(oy - bx.seamZ)}" stroke="#55c" stroke-width="0.3"/>`;
    }
    b += `<line x1="${ox}" y1="${oy - 230}" x2="${ox}" y2="${oy + 10}" stroke="#888" stroke-width="0.3" stroke-dasharray="6 3"/>`;
    b += `<line x1="${ox - 320}" y1="${oy}" x2="${ox + 320}" y2="${oy}" stroke="#888" stroke-width="0.3"/>`;
    b += `<text x="${ox - 330}" y="${oy - 235}" font-size="12" font-family="sans-serif">Station ${st.id} · X ${n0(st.x)} · W ${n0(2 * i.maxHalf)} · B ${n0(2 * i.chineHalf)} · ${sp ? `foam Z ${n1(i.keelZ)} (flat) · V-strip ${n1(sp.d)} × ${n0(2 * sp.w)} to keel Z ${n1(sp.keelZ)}` : `keel Z ${n1(i.keelZ)} · chine Z ${n1(i.chineZ)}`} · deck Z ${n1(i.deckZ)} (Z 0 = baseline)</text>`;
  });
  const w = cols * cw;
  const h = Math.ceil(model.stations.length / cols) * ch + 20;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">${b}</svg>`;
}
