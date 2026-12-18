import { section, topHalf, bottomHalf, bottomZ, deckZ, sampleXs, notched, jetAt, batteryCase, towBolts, towEye, riderPose, rudderInfo, cassettePocket, WELL_TEST_DEG, WELL_LINER } from './geom.js';
import { servoBoxSpan } from './servobox.js';

const f0 = (v) => Math.round(v).toString();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Half-breadth of the hull side at height z (ruled side from chine to deck edge), or null if outside.
export function sideAt(p, x, z) {
  const r = bottomZ(p, x), D = deckZ(p, x);
  if (z < r - 1e-9 || z > D + 1e-9) return null;
  const b = bottomHalf(p, x), t = topHalf(p, x);
  return b + ((t - b) * (z - r)) / Math.max(1e-9, D - r);
}

class Svg {
  constructor(w, h) { this.w = w; this.h = h; this.out = []; }
  add(s) { this.out.push(s); }
  path(d, cls, extra = '') { this.add(`<path d="${d}" class="${cls}" ${extra}/>`); }
  line(x1, y1, x2, y2, cls, extra = '') { this.add(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${cls}" ${extra}/>`); }
  text(x, y, s, cls = '', anchor = 'middle', extra = '') { this.add(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" class="${cls}" ${extra}>${esc(s)}</text>`); }
  rect(x0, y0, x1, y1, cls, r = 0) { this.add(`<rect x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y1 - y0).toFixed(1)}"${r > 0 ? ` rx="${r.toFixed(1)}"` : ''} class="${cls}"/>`); }
  // Rectangle (screen px) with only the top (rt) and/or bottom (rb) corners rounded.
  rrect(x0, y0, x1, y1, rt, rb, cls) {
    const [l, r, t, b] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)].map((v) => +v.toFixed(1));
    const a = (rad, x, y) => (rad > 0 ? `A${rad.toFixed(1)} ${rad.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}` : '');
    this.path(`M${l + rt} ${t} H${r - rt} ${a(rt, r, t + rt)} V${b - rb} ${a(rb, r - rb, b)} H${l + rb} ${a(rb, l, b - rb)} V${t + rt} ${a(rt, l + rt, t)} Z`, cls);
  }
  circle(x, y, r, cls) { this.add(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" class="${cls}"/>`); }
  // force arrow in screen px with a filled head
  arrow(x0, y0, x1, y1, cls, head = 9) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, hl = Math.min(head, L * 0.6);
    const bx = x1 - ux * hl, by = y1 - uy * hl, w = hl * 0.42;
    this.line(x0, y0, bx, by, cls);
    this.path(poly([[x1, y1], [bx - uy * w, by + ux * w], [bx + uy * w, by - ux * w]]), `${cls} head`);
  }
  // dimension lines in screen px; label sits beside the line
  dimH(x0, x1, y, txt, yRef0 = null, yRef1 = null) {
    if (yRef0 !== null) this.line(x0, yRef0, x0, y + (y > yRef0 ? 4 : -4), 'ext');
    if (yRef1 !== null) this.line(x1, yRef1, x1, y + (y > yRef1 ? 4 : -4), 'ext');
    this.line(x0, y, x1, y, 'dim', 'marker-start="url(#ar)" marker-end="url(#ar)"');
    this.text((x0 + x1) / 2, y - 4, txt, 'dt');
  }
  dimV(y0, y1, x, txt, xRef0 = null, xRef1 = null, side = 'right', tpos = 0.5) {
    if (xRef0 !== null) this.line(xRef0, y0, x + (x > xRef0 ? 4 : -4), y0, 'ext');
    if (xRef1 !== null) this.line(xRef1, y1, x + (x > xRef1 ? 4 : -4), y1, 'ext');
    this.line(x, y0, x, y1, 'dim', 'marker-start="url(#ar)" marker-end="url(#ar)"');
    this.text(x + (side === 'right' ? 5 : -5), y0 + (y1 - y0) * tpos + 4, txt, 'dt', side === 'right' ? 'start' : 'end');
  }
  toString() {
    return `<svg class="tech" viewBox="0 0 ${this.w.toFixed(0)} ${this.h.toFixed(0)}" xmlns="http://www.w3.org/2000/svg"><defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1.5 L9 5 L0 8.5 z" fill="#9aa7b6"/></marker></defs>${this.out.join('')}</svg>`;
  }
}

const poly = (pts) => 'M' + pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join(' L') + ' Z';
const open = (pts) => 'M' + pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join(' L');

export function sideView(p, m, W = 1000) {
  const rd = m.rudder, fl = m.float, R = p.propD / 2;
  const xMin = -p.towBar - 80, xMax = p.L + 230;
  const hd = m.handles, zTop = Math.max(p.thickness, hd.bow.top + 10);
  const zMin = -p.shaftDepth - R - 40, zMax = zTop + 95;
  const s = (W - 40) / (xMax - xMin);
  const H = (zMax - zMin) * s + 60;
  const g = new Svg(W, H);
  const X = (x) => 20 + (x - xMin) * s, Z = (z) => 40 + (zMax - z) * s;
  g.text(14, 22, 'Side profile (bow →)', 'title', 'start');
  g.text(W - 14, 22, 'Z 0 = flat bottom aft. Dotted lines = 50 mm XPS layer joints.', 'note', 'end');
  for (let x = 0; x <= p.L; x += 100) g.line(X(x), Z(zMin), X(x), Z(zMax - 20), 'grid');
  const xs = sampleXs(p, 10);

  // hull and channel
  g.path(poly([...xs.map((x) => [X(x), Z(deckZ(p, x))]), ...[...xs].reverse().map((x) => [X(x), Z(bottomZ(p, x))])]), 'hull');
  if (p.channelLen > 0) {
    const Lc = Math.min(p.channelLen, p.L - 20);
    g.path(poly([[X(0), Z(p.floor)], [X(Lc), Z(p.floor)], [X(Lc), Z(deckZ(p, Lc))], [X(0), Z(deckZ(p, 0))]]), 'channel');
    g.text(X(Lc / 2 - 120), Z(p.floor) - 8, `channel floor ${p.floor} above bottom`, 'lbl-ch');
  }
  for (let z = 50; z < p.thickness; z += 50) {
    const seg = xs.filter((x) => bottomZ(p, x) < z && deckZ(p, x) > z);
    if (seg.length) g.line(X(seg[0]), Z(z), X(seg.at(-1)), Z(z), 'layer');
  }
  g.path(open(xs.map((x) => [X(x), Z(bottomZ(p, x))])), 'rocker');
  g.path(open(xs.map((x) => [X(x), Z(deckZ(p, x))])), 'deck');

  // plate, tracks, box
  g.rect(X(0), Z(0), X(p.plateLen), Z(p.plateT), 'plate hid');
  if (p.channelLen > 0) g.rect(X(p.trackFront - p.trackLen), Z(p.floor - 9.5), X(p.trackFront), Z(p.floor), 'track');
  const sc = batteryCase(p), bx0 = sc.x0, bz = sc.z0;
  g.rrect(X(sc.x0), Z(sc.seam), X(sc.x1), Z(sc.z0), 0, sc.e * s, 'box');
  g.rrect(X(sc.x0), Z(sc.top), X(sc.x1), Z(sc.seam), sc.e * s, 0, 'lid');
  g.rect(X(sc.x0 - 2.5), Z(sc.seam + 6), X(sc.x1 + 2.5), Z(sc.seam - 4), 'lid', 1);
  for (const [a, b] of sc.latches) g.rect(X(a), Z(sc.latchZ[1]), X(b), Z(sc.latchZ[0]), 'latch', 2);
  g.rect(X(sc.handle[0]), Z(sc.handleZ[1]), X(sc.handle[1]), Z(sc.handleZ[0]), 'latch', 4);
  g.text(X(sc.mid), Z(bz + p.boxBase / 2) + 4, sc.name, 'lbl-box');
  const vb = m.vesc;
  g.rect(X(vb.x0), Z(vb.z1), X(vb.x1), Z(vb.z0), 'vesc', 3);
  g.text(X((vb.x0 + vb.x1) / 2), Z(Math.max(vb.z1, deckZ(p, vb.x0))) - 8, 'VESC box', 'lbl-vesc');
  for (const pl of sc.plugs) g.rect(X(sc.x0 - Math.min(70, p.plugClear - 15)), Z(pl.z + 13), X(sc.x0), Z(pl.z - 13), pl.pos ? 'plug-p' : 'plug-n', 3);

  // pod, prop, jet
  const th = (p.thrustDeg * Math.PI) / 180, cz = -p.shaftDepth;
  const rot = (dx, dz) => [X(p.propX + dx * Math.cos(th) - dz * Math.sin(th)), Z(cz + dx * Math.sin(th) + dz * Math.cos(th))];
  const jetT = [], jetB = [];
  for (let x = p.propX - 12; x >= -p.towBar - 60; x -= 10) {
    const { z, r } = jetAt(p, x);
    jetT.push([X(x), Z(z + r)]);
    jetB.push([X(x), Z(z - r)]);
  }
  g.path(poly([...jetT, ...jetB.reverse()]), 'jet');
  const jl = jetAt(p, -p.towBar - 50);
  g.text(X(-p.towBar - 50), Z(jl.z + jl.r) + 16, `prop jet (${p.jetSpread}° cone, approx.)`, 'lbl-jet', 'start');
  const mt = m.mast, fr = mt.fairing;
  g.rect(X(fr.te), Z(mt.bot), X(fr.le), Z(mt.podTop), 'fair');
  g.rect(X(mt.x - mt.pr.a / 2), Z(mt.top - p.topPlateT), X(mt.x + mt.pr.a / 2), Z(mt.extBot), 'alu hid');
  g.rect(X(mt.plate.x0), Z(mt.plate.z1), X(mt.plate.x1), Z(mt.plate.z0), 'plate');
  g.path(poly([rot(20, R), rot(20 + p.podLen, R), rot(20 + p.podLen + 70, 6), rot(20 + p.podLen + 70, -6), rot(20 + p.podLen, -R), rot(20, -R)]), 'pod');
  g.line(...rot(-12, R), ...rot(-12, -R), 'prop');
  g.text(X(p.propX + 20 + p.podLen / 2), Z(cz) + 4, 'Flipsky 65161 pod', 'lbl-pod');

  // rudder, stock, servo box
  g.rect(X(rd.te), Z(rd.zTop), X(rd.le), Z(rd.zBot), 'rudder');
  g.line(X(p.rudderX), Z(rd.zBot + 15), X(p.rudderX), Z(p.floor + 100), 'stock');
  const sb = servoBoxSpan(p);
  g.rect(X(sb.x0), Z(p.floor), X(sb.x1), Z(p.floor + sb.h), 'servo');
  g.text(X(p.rudderX + 10), Z(p.floor + 110) - 6, 'servo box', 'lbl-rd');

  const tz0 = p.plateT, tz1 = p.plateT + p.towT, eye = towEye(p);
  g.rect(X(p.towBar ? -p.towBar - p.towW / 2 : 0), Z(tz1), X(p.towMount), Z(tz0), 'tow-s', 2);
  for (const bx of towBolts(p)) g.line(X(bx), Z(-1), X(bx), Z(tz1 + 9), 'bolt');
  if (p.towBar) g.rect(X(eye.x - 25), Z(eye.z + 5), X(eye.x + 25), Z(eye.z - 5), 'tow-s', 4);
  else g.line(X(0), Z(eye.z + 10), X(0), Z(eye.z - 10), 'tow');
  g.text(X(eye.x), Z(tz0) + 16, `eye X ${eye.x}, Z ${eye.z}`, 'lbl-tow', 'start');

  // carry handles: bow handle runs across (seen end-on), mid handle runs along X
  const hb = hd.bar, hs = p.handleGrip / 2 + hb / 2;
  g.rect(X(hd.bow.x - hb / 2), Z(hd.bow.top), X(hd.bow.x + hb / 2), Z(hd.bow.z0), 'handle', 3);
  g.text(X(hd.bow.x - hb / 2) - 6, Z(hd.bow.top) + 9, 'bow handle', 'lbl-h', 'end');
  g.path(open([[X(hd.mid.xc - hs), Z(hd.mid.z0)], [X(hd.mid.xc - hs), Z(hd.mid.zb)], [X(hd.mid.xc + hs), Z(hd.mid.zb)], [X(hd.mid.xc + hs), Z(hd.mid.z0)]]), 'handle-l', `stroke-width="${Math.max(2, hb * s).toFixed(1)}"`);
  g.text(X(hd.mid.xc), Z(hd.mid.top) - 6, 'mid handle', 'lbl-h');

  // waterline + CG
  if (fl && !fl.sinks) {
    const wx0 = -p.towBar - 60, wx1 = p.L + 60;
    g.line(X(wx0), Z(fl.h + fl.m * wx0), X(wx1), Z(fl.h + fl.m * wx1), 'wl');
    g.text(X(wx0), Z(fl.h + fl.m * wx0) - 6, `waterline at rest (${f0(fl.h)} mm at transom)`, 'wl-t', 'start');
  }
  g.circle(X(m.lcg), Z(70), 6, 'cg');
  g.line(X(m.lcg) - 6, Z(70), X(m.lcg) + 6, Z(70), 'ext');
  g.line(X(m.lcg), Z(70) - 6, X(m.lcg), Z(70) + 6, 'ext');
  g.text(X(m.lcg), Z(70) - 10, `CG X ${f0(m.lcg)}`, 'dt');

  // dimensions
  const top = Z(zTop);
  g.dimH(X(0), X(p.L), top - 40, `${p.L}`, Z(deckZ(p, 0)), Z(deckZ(p, p.L)));
  if (p.channelLen > 0) g.dimH(X(0), X(Math.min(p.channelLen, p.L)), top - 14, `channel ${p.channelLen}`, null, Z(deckZ(p, p.channelLen)));
  const xr = p.L - p.rockerFromBow;
  g.dimV(Z(0), Z(bottomZ(p, p.L)), X(p.L) + 40, `rocker ${f0(bottomZ(p, p.L))}`, X(p.L));
  g.dimV(Z(0), Z(deckZ(p, p.L)), X(p.L) + 100, `${f0(deckZ(p, p.L))}`, X(p.L), X(p.L));
  g.dimV(Z(0), Z(deckZ(p, 0)), X(0) - 12, `${f0(deckZ(p, 0))}`, null, X(0), 'left');
  const yb = Z(zMin) - 6;
  g.dimH(X(xr), X(p.L), Z(-28), `rocker starts ${p.rockerFromBow} from bow`, Z(0), Z(bottomZ(p, p.L)));
  g.dimH(X(0), X(p.propX), yb, `prop ${p.propX}`, null, null);
  g.line(X(p.propX), Z(cz - R), X(p.propX), yb + 4, 'ext');
  g.dimH(X(0), X(p.rudderX), yb - 22, `rudder stock ${p.rudderX}`);
  g.line(X(p.rudderX), Z(rd.zBot), X(p.rudderX), yb - 18, 'ext');
  g.dimH(X(0), X(p.plateLen), Z(-14) + 4, `plate ${p.plateLen}`, null, Z(0));
  g.dimV(Z(0), Z(rd.zBot), X(rd.le) + 10, `${p.rudderDepth}`, null, X(rd.le));
  g.dimV(Z(0), Z(cz), X(fr.le) + 16, `shaft ${p.shaftDepth}`, null, X(p.propX));
  return g.toString();
}

export function planView(p, m, W = 1000) {
  const xMin = -p.towBar - 80, xMax = p.L + 130;
  const s = (W - 40) / (xMax - xMin);
  const halfMax = Math.max(p.widest, p.sternWidth) / 2;
  const H = (2 * halfMax + 230) * s + 60;
  const g = new Svg(W, H);
  const X = (x) => 20 + (x - xMin) * s, Y = (y) => 40 + (halfMax + 110 + y) * s;
  g.text(14, 22, 'Plan view (bow →)', 'title', 'start');
  g.text(W - 14, 22, 'White = deck edge · cyan = bottom outline · dashed = 50 mm layer joints', 'note', 'end');
  const xs = sampleXs(p, 10);
  g.line(X(xMin + 20), Y(0), X(p.L + 60), Y(0), 'cl');
  for (let x = 0; x <= p.L; x += 100) g.line(X(x), Y(-halfMax - 10), X(x), Y(halfMax + 10), 'grid');

  const outline = (fn) => [...xs.map((x) => [X(x), Y(fn(x))]), ...[...xs].reverse().map((x) => [X(x), Y(-fn(x))])];
  g.path(poly(outline((x) => topHalf(p, x))), 'hull');
  g.path(poly(outline((x) => bottomHalf(p, x))), 'chine');
  for (let z = 50; z < p.thickness; z += 50) {
    for (const sg of [1, -1]) {
      const pts = xs.map((x) => [x, sideAt(p, x, z)]).filter(([, y]) => y !== null);
      if (pts.length > 1) g.path(open(pts.map(([x, y]) => [X(x), Y(sg * y)])), 'contour');
    }
  }
  if (p.channelLen > 0) {
    const cx = xs.filter((x) => notched(p, x));
    g.path(poly([...cx.map((x) => [X(x), Y(section(p, x, true).c)]), ...[...cx].reverse().map((x) => [X(x), Y(-section(p, x, true).c)])]), 'channel');
    for (const sg of [1, -1]) g.rect(X(p.trackFront - p.trackLen), Y(sg * p.trackSpacing / 2 - 9.5), X(p.trackFront), Y(sg * p.trackSpacing / 2 + 9.5), 'track');
  }
  g.rect(X(0), Y(-p.plateW / 2), X(p.plateLen), Y(p.plateW / 2), 'plate hid');
  const sc = batteryCase(p);
  g.rect(X(sc.x0), Y(sc.yA), X(sc.x1), Y(sc.yB), 'box', sc.r * s);
  for (const [a, b] of sc.latches) g.rect(X(a), Y(sc.yB - 3), X(b), Y(sc.yOut), 'latch', 2);
  for (const [a, b] of sc.hasps) g.rect(X(a), Y(sc.yB - 2), X(b), Y(sc.yOut - 3), 'latch', 1);
  g.rect(X(sc.handle[0]), Y(sc.yB + 3), X(sc.handle[1]), Y(sc.yOut), 'latch', 3);
  for (const [a, b] of sc.hinges) g.rect(X(a), Y(sc.yIn), X(b), Y(sc.yA + 6), 'latch', 2);
  g.text(X(sc.mid), Y(0) + 4, sc.name, 'lbl-box');
  const vb = m.vesc, pL = Math.min(70, p.plugClear - 15);
  g.rect(X(vb.x0), Y(vb.y0), X(vb.x1), Y(vb.y1), 'vesc', 3);
  g.text(X((vb.x0 + vb.x1) / 2), Y((vb.y0 + vb.y1) / 2) + 4, 'VESC', 'lbl-vesc');
  for (const pl of sc.plugs) g.rect(X(sc.x0 - pL), Y(pl.y - 13), X(sc.x0), Y(pl.y + 13), pl.pos ? 'plug-p' : 'plug-n', 3);
  const sbp = servoBoxSpan(p);
  g.rect(X(sbp.x0), Y(-sbp.y), X(sbp.x1), Y(sbp.y), 'servo');
  g.circle(X(p.rudderX), Y(0), Math.max(2, (p.stockD / 2) * s), 'rudder');
  g.line(X(p.propX - 12), Y(-p.propD / 2), X(p.propX - 12), Y(p.propD / 2), 'prop', 'stroke-dasharray="4 3"');
  g.rect(X(-p.towBar), Y(-p.towW / 2), X(p.towMount), Y(p.towW / 2), 'tow-s');
  if (p.towBar) g.circle(X(-p.towBar), Y(0), (p.towW / 2) * s, 'tow-s');
  for (const bx of towBolts(p)) g.circle(X(bx), Y(0), Math.max(1.5, 4 * s), 'bolt-h');
  if (p.towBar) g.circle(X(towEye(p).x), Y(0), 20 * s, 'tow');
  else g.line(X(0), Y(-10), X(0), Y(10), 'tow');
  const hd = m.handles, hb = hd.bar, hs = p.handleGrip / 2 + hb / 2, pad = hd.span - hs;
  for (const u of [-hs, hs]) {
    g.rect(X(hd.bow.x - 20), Y(u - pad), X(hd.bow.x + 20), Y(u + pad), 'h-pad', 2);
    g.rect(X(hd.mid.xc + u - pad), Y(-20), X(hd.mid.xc + u + pad), Y(20), 'h-pad', 2);
  }
  g.rect(X(hd.bow.x - hb / 2), Y(-hs - hb / 2), X(hd.bow.x + hb / 2), Y(hs + hb / 2), 'handle', (hb / 2) * s);
  g.rect(X(hd.mid.xc - hs - hb / 2), Y(-hb / 2), X(hd.mid.xc + hs + hb / 2), Y(hb / 2), 'handle', (hb / 2) * s);
  g.text(X(hd.bow.x), Y(hs + pad) + 14, `bow handle ${p.handleGrip}`, 'lbl-h');
  g.text(X(hd.mid.xc), Y(-20) - 5, `mid handle ${p.handleGrip}`, 'lbl-h');

  // dimensions
  const xw = p.L - p.widestFromBow;
  g.line(X(xw), Y(-p.widest / 2), X(xw), Y(p.widest / 2), 'ext');
  g.dimV(Y(-p.widest / 2), Y(p.widest / 2), X(xw) + 10, `${p.widest} widest`);
  g.dimV(Y(-p.sternWidth / 2), Y(p.sternWidth / 2), X(0) - 12, `${p.sternWidth}`, null, null, 'left', 0.3);
  const yTop = Y(-halfMax) - 40;
  g.dimH(X(xw), X(p.L), yTop, `${p.widestFromBow} from bow`, Y(-p.widest / 2), Y(0));
  g.dimH(X(0), X(p.L), yTop - 26, `${p.L}`, Y(-p.sternWidth / 2), null);
  const yBot = Y(halfMax) + 30;
  g.dimH(X(p.bottomMergeX), X(p.L), yBot, `bottom narrows from X ${p.bottomMergeX}`, Y(bottomHalf(p, p.bottomMergeX)), Y(0));
  if (p.channelLen > 0) {
    const c = section(p, 300, true).c, dx = Math.min(p.channelLen - 20, Math.max(p.rudderX + 130, 300));
    g.dimV(Y(-c), Y(c), X(dx), `${f0(2 * c)} channel`, null, null, 'right', 0.3);
    const wb = m.wallBox;
    if (Number.isFinite(wb.min)) g.text(X(wb.at) - 4, Y(-topHalf(p, wb.at)) - 6, `thinnest wall ${f0(wb.min)}`, 'lbl-ch', 'end');
  }
  return g.toString();
}

export function bodyPlan(p, m, W = 1000) {
  const half = Math.max(p.widest, p.sternWidth) / 2;
  const bh = m.handles.bow, zMax = Math.max(p.thickness, bh.top) + 30, zMin = -40;
  const s = Math.min((W / 2 - 60) / (half + 40), 1.6);
  const H = (zMax - zMin) * s + 110;
  const g = new Svg(W, H);
  const cx = W / 2;
  const Y = (y) => cx + y * s, Z = (z) => 50 + (zMax - z) * s;
  g.text(14, 22, 'Body plan (sections)', 'title', 'start');
  g.text(14, 38, '← aft half (from transom)', 'note', 'start');
  g.text(W - 14, 38, 'forward half (to bow) →', 'note', 'end');
  g.line(cx, Z(zMax), cx, Z(zMin), 'cl');
  for (let z = 0; z < p.thickness; z += 50) {
    g.line(Y(-half - 20), Z(z), Y(half + 20), Z(z), z ? 'layer' : 'ext');
    g.text(Y(-half - 26), Z(z) + 4, `${z}`, 'layer-t', 'end');
  }
  g.add(`<clipPath id="cL"><rect x="0" y="0" width="${cx}" height="${H}"/></clipPath><clipPath id="cR"><rect x="${cx}" y="0" width="${cx}" height="${H}"/></clipPath>`);
  const xr = p.L - p.rockerFromBow;
  const aft = [0, p.rudderX, p.propX, 500, Math.min(p.bottomMergeX, 750), 800, Math.min(p.channelLen, xr) - 1].filter((v, i, a) => v >= 0 && a.indexOf(v) === i).sort((a, b) => a - b);
  const fwd = [xr + 1, xr + (p.L - xr) * 0.35, xr + (p.L - xr) * 0.6, xr + (p.L - xr) * 0.8, p.L - 12].map(Math.round);
  const hue = (i, n, a, b) => `hsl(${a + ((b - a) * i) / Math.max(1, n - 1)}, 75%, 62%)`;
  const draw = (x, color, clip) => {
    const sec = section(p, x);
    g.path(poly(sec.pts.map(([y, z]) => [Y(y), Z(z)])), 'sec', `stroke="${color}" clip-path="url(#${clip})"`);
    return sec;
  };
  aft.forEach((x, i) => {
    const sec = draw(x, hue(i, aft.length, 200, 140), 'cL');
    g.text(Y(-sec.t) - 4, Z(sec.D) - 4 - i * 13 + (aft.length - 1) * 13, `X ${f0(x)}`, '', 'end', `style="fill:${hue(i, aft.length, 200, 140)}"`);
    if (i === aft.length - 1 || i === 0) g.line(Y(-sec.t) - 2, Z(sec.D) - 2, Y(-sec.t) - 2, Z(sec.D) - 2, 'ext');
  });
  fwd.forEach((x, i) => {
    const sec = draw(x, hue(i, fwd.length, 40, 0), 'cR');
    g.text(Y(sec.t) + 6, Z(sec.D) + 4 + (i - 2) * 0, `X ${f0(x)}`, '', 'start', `style="fill:${hue(i, fwd.length, 40, 0)}" dy="${(i - 2) * 13}"`);
  });
  const hs = p.handleGrip / 2 + m.handles.bar / 2;
  g.path(open([[cx, Z(bh.zb)], [Y(hs), Z(bh.zb)], [Y(hs), Z(bh.z0)]]), 'handle-l', `stroke-width="${Math.max(2, m.handles.bar * s).toFixed(1)}"`);
  g.text(Y(hs) + 10, Z(bh.zb) + 4, `bow handle (X ${p.bowHandleX})`, 'lbl-h', 'start');

  // dimensions on the aft half (largest channel section)
  if (p.channelLen > 0) {
    const sx = Math.min(p.boxFront - p.boxL / 2, p.channelLen - 1);
    const sec = section(p, sx, true);
    g.dimH(Y(-sec.c), cx, Z(sec.D) - 26, `${f0(2 * sec.c)} channel`, Z(sec.D), Z(sec.D));
    g.dimV(Z(sec.fz), Z(sec.D), Y(-sec.c) + 5, `${f0(sec.D - sec.fz)} deep`, null, null, 'right', 0.3);
    g.dimV(Z(0), Z(sec.fz), Y(-sec.c) + 14, `floor ${f0(sec.fz)}`);
    // box outline
    // latch side drawn on this half
    const sc = batteryCase(p), bz = sc.z0, yS = -sc.yB;
    g.rrect(Y(yS), Z(sc.seam), cx, Z(bz), 0, sc.e * s, 'box');
    g.rrect(Y(yS), Z(sc.top), cx, Z(sc.seam), sc.e * s, 0, 'lid');
    g.rect(Y(yS - 2.5), Z(sc.seam + 6), cx, Z(sc.seam - 4), 'lid', 1);
    g.rect(Y(-sc.yOut), Z(sc.latchZ[1]), Y(yS + 3), Z(sc.latchZ[0]), 'latch', 2);
    g.text(Y(-p.boxW / 4), Z(bz + p.boxBase / 2) + 4, sc.name.split(' ')[0], 'lbl-box');
    g.text(Y(yS) + 8, Z(sc.latchZ[1]) + 14, 'latch', 'lbl-box', 'start');
    for (const sg of [-1]) g.rect(Y(sg * p.trackSpacing / 2 - 9.5), Z(sec.fz - 9.5), Y(sg * p.trackSpacing / 2 + 9.5), Z(sec.fz), 'track');
    g.rect(Y(-p.plateW / 2), Z(0), cx, Z(p.plateT), 'plate');
  }
  const fl = m.float;
  if (fl && !fl.sinks) {
    const zt = fl.h;
    g.line(Y(-half - 10), Z(zt), cx, Z(zt), 'wl');
    g.text(Y(-half - 10), Z(zt) + 14, `WL ${f0(zt)} at transom`, 'wl-t', 'start');
  }
  const tb = section(p, 0);
  g.dimH(Y(-tb.t), cx, Z(zMin) + 26, `${f0(tb.t)} half (stern)`, Z(tb.D), Z(0));
  const xw = p.L - p.widestFromBow;
  g.dimH(cx, Y(topHalf(p, xw)), Z(zMin) + 26, `${f0(topHalf(p, xw))} half (widest)`, Z(0), Z(deckZ(p, xw)));
  return g.toString();
}

// ---------- Towing diagrams ----------
const RAD = Math.PI / 180, kgf = (n) => (n / 9.81).toFixed(1);
const STATE_NAME = { take: 'Takeoff', foil: 'Foiling' };

// Hull (x, z) → earth (x forward, z up from calm water) for a run.
const earthOf = (run) => {
  const t = run.tauDeg * RAD, c = Math.cos(t), s = Math.sin(t);
  return (x, z) => [x * c - z * s, -run.d + x * s + z * c];
};

// Running water surface along the centreline (earth x, mm) as a filled sea: falls back to calm water without a wake.
function seaProfile(g, run, X, Z, x0, x1, floor, fill = true) {
  const wk = run.wake, n = Math.max(2, Math.ceil(Math.abs(X(x1) - X(x0)) / 2));
  const top = Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [X(x), Z(wk ? wk.z(x, 0) : 0)]; });
  if (fill) g.path(poly([...top, [X(x1), floor], [X(x0), floor]]), 'sea');
  if (wk) g.line(X(x0), Z(0), X(x1), Z(0), 'calm');
  g.path(open(top), 'wl wake');
}

// Side outline of the craft at trim: hull, box, pod, rudder, tow eye. P(x, z) maps hull coords to screen.
function craftSide(g, p, m, P, s) {
  const xs = sampleXs(p, 20), rd = m.rudder ?? rudderInfo(p), sc = batteryCase(p), R = p.podD / 2;
  const q = (pts) => poly(pts.map(([x, z]) => P(x, z)));
  g.path(q([...xs.map((x) => [x, deckZ(p, x)]), ...[...xs].reverse().map((x) => [x, bottomZ(p, x)])]), 'hull');
  if (p.channelLen > 0) g.path(q([[0, p.floor], [Math.min(p.channelLen, p.L - 20), p.floor], [Math.min(p.channelLen, p.L - 20), deckZ(p, p.channelLen)], [0, deckZ(p, 0)]]), 'channel');
  g.path(q([[sc.x0, sc.z0], [sc.x1, sc.z0], [sc.x1, sc.top], [sc.x0, sc.top]]), 'lid');
  const th = p.thrustDeg * RAD, cz = -p.shaftDepth;
  const pr = (dx, dz) => [p.propX + dx * Math.cos(th) - dz * Math.sin(th), cz + dx * Math.sin(th) + dz * Math.cos(th)];
  const mt = m.mast, fr = mt.fairing;
  g.path(q([[fr.te, mt.bot], [fr.le, mt.bot], [fr.le, mt.podTop], [fr.te, mt.podTop]]), 'fair');
  g.path(q([pr(20, R), pr(20 + p.podLen, R), pr(20 + p.podLen + 70, 6), pr(20 + p.podLen + 70, -6), pr(20 + p.podLen, -R), pr(20, -R)]), 'pod');
  g.path(open([P(...pr(-12, p.propD / 2)), P(...pr(-12, -p.propD / 2))]), 'prop');
  g.path(q([[rd.te, rd.zTop], [rd.le, rd.zTop], [rd.le, rd.zBot], [rd.te, rd.zBot]]), 'rudder');
  const ey = towEye(p);
  if (p.towBar) {
    g.path(open([P(-p.towBar, ey.z), P(ey.x, ey.z)]), 'tow');
    g.circle(...P(ey.x, ey.z), Math.max(2.5, 20 * s), 'tow');
  } else g.path(open([P(0, ey.z - 10), P(0, ey.z + 10)]), 'tow');
}

// Rider, board and foil (earth coords from riderPose) in side view.
function riderSide(g, pose, E, s) {
  const [b0, b1, bz0, bz1] = pose.board;
  g.rect(E(b0, bz1)[0], E(b0, bz1)[1], E(b1, bz0)[0], E(b1, bz0)[1], 'board', Math.max(1, 0.5 * (bz1 - bz0) * s));
  g.path(open([E(pose.mast[0], pose.mast[2]), E(pose.mast[0], pose.mast[1])]), 'foil', `stroke-width="${Math.max(1.5, 16 * s).toFixed(1)}"`);
  g.path(open([E(pose.fus[0], pose.fus[2]), E(pose.fus[1], pose.fus[2])]), 'foil', `stroke-width="${Math.max(1.5, 24 * s).toFixed(1)}"`);
  for (const k of ['wing', 'stab']) g.path(open([E(pose[k][0], pose.fus[2]), E(pose[k][1], pose.fus[2])]), 'foil', `stroke-width="${Math.max(2, 22 * s).toFixed(1)}"`);
  pose.segs.forEach(([a, b, r], i) => g.path(open([E(a[0], a[2]), E(b[0], b[2])]), i >= pose.segs.length - 2 ? 'rider-arm' : 'rider', `stroke-width="${Math.max(1.5, 2 * r * s).toFixed(1)}"`));
  const [hx, hz] = E(pose.head[0], pose.head[2]);
  g.circle(hx, hz, Math.max(2, pose.head[3] * s).toFixed(1), 'rider-head');
}

// Rope geometry for takeoff and foiling, to scale on the same horizontal axis.
export function towView(p, m, W = 1000) {
  const tw = m.tow;
  if (!tw) return '';
  const rows = ['take', 'foil'].map((k) => {
    const run = tw[k], pose = riderPose(p, run, k);
    const zTop = Math.max(pose.standing ? pose.head[2] + pose.head[3] : pose.hands[1], p.thickness + 150);
    const zBot = Math.min(pose.fus[2] - 60, -p.shaftDepth - p.propD);
    return { k, run, pose, zTop, zBot };
  });
  const poseMinX = (q) => Math.min(q.board[0], q.fus[0], q.head[0] - q.head[3], ...q.segs.flatMap(([a, b, r]) => [a[0] - r, b[0] - r]));
  const xMin = Math.min(...rows.map((r) => poseMinX(r.pose))) - 250, xMax = p.L + 350;
  const s = (W - 40) / (xMax - xMin);
  let y = 30;
  for (const r of rows) { r.y0 = y; r.h = (r.zTop - r.zBot) * s + 62; y += r.h + 10; }
  const g = new Svg(W, y + 6);
  const X = (x) => 20 + (x - xMin) * s;
  g.text(14, 20, 'Towing geometry (to scale; running water surface, dashed = calm level)', 'title', 'start');
  const sb = X(xMax - 250);
  g.line(sb - 1000 * s, 16, sb, 16, 'dim');
  g.line(sb - 1000 * s, 12, sb - 1000 * s, 20, 'dim');
  g.line(sb, 12, sb, 20, 'dim');
  g.text(sb - 500 * s, 12, '1 m', 'note');
  for (const { k, run, pose, zTop, zBot, y0, h } of rows) {
    const Z = (z) => y0 + 40 + (zTop - z) * s, E = (x, z) => [X(x), Z(z)], toE = earthOf(run);
    const P = (x, z) => E(...toE(x, z));
    g.rect(X(xMin + 10), y0, X(xMax - 10), y0 + h, 'panel', 4);
    g.text(X(xMin + 10) + 10, y0 + 18, `${STATE_NAME[k]} · ${run.kmh.toFixed(0)} km/h · rope pull ${kgf(run.T)} kgf · rope ${(p.ropeLen / 1000).toFixed(1)} m`, 'title', 'start');
    g.text(X(xMax - 10) - 10, y0 + 18, `craft trim ${run.tauDeg.toFixed(1)}° · thrust needed ${kgf(run.Tp)} kgf · tow eye ${run.eyeZ >= 0 ? '+' : ''}${run.eyeZ.toFixed(0)} mm vs calm water${run.wake ? `, ${run.wake.eye.clear >= 0 ? '+' : ''}${run.wake.eye.clear.toFixed(0)} vs running surface` : ''}`, 'note', 'end');
    seaProfile(g, run, X, Z, xMin + 10, xMax - 10, Math.max(Z(0), Z(zBot) + 14));
    // keel line extended aft, to show the rope-to-keel angle
    const k0 = P(0, 0), k1 = P(-900, 0);
    g.line(...k0, ...k1, 'keel-ext');
    craftSide(g, p, m, P, s);
    riderSide(g, pose, E, s);
    const [ex, ez] = E(...pose.eye), [hx, hz] = E(...pose.hands);
    g.line(ex, ez, hx, hz, 'rope');
    g.circle(hx, hz, 3, 'rope-h');
    // angle arc at the eye
    const ra = 120, th = run.thetaDeg * RAD;
    g.line(ex, ez, ex - ra - 25, ez, 'ext');
    g.path(`M${(ex - ra).toFixed(1)} ${ez.toFixed(1)} A${ra} ${ra} 0 0 1 ${(ex - ra * Math.cos(th)).toFixed(1)} ${(ez - ra * Math.sin(th)).toFixed(1)}`, 'arc');
    // a near-flat rope leaves no room above it, so the angle goes under the water line
    const angTxt = `${run.thetaDeg.toFixed(1)}° to water · ${run.keelDeg.toFixed(1)}° to keel`;
    if (run.thetaDeg < 8) g.text(ex - 30, Math.max(ez, Z(0)) + 16, angTxt, 'lbl-rope', 'end');
    else g.text(ex - ra - 30, ez - 6 - ra * Math.sin(th) * 0.5, angTxt, 'lbl-rope', 'end');
    const ang = (Math.atan2(ez - hz, ex - hx) * 180) / Math.PI, mx = (ex + hx) / 2, my = (ez + hz) / 2;
    g.text(mx, my - 6, `rope ${(p.ropeLen / 1000).toFixed(1)} m`, 'lbl-rope', 'middle', `transform="rotate(${ang.toFixed(2)} ${mx.toFixed(1)} ${my.toFixed(1)})"`);
    g.text(hx + 8, hz - 8, `hands ${pose.hands[1].toFixed(0)} mm above water`, 'lbl-rope', 'start');
  }
  return g.toString();
}

// Forces on the craft at each towing state, drawn at trim. Arrows scaled to the largest force.
export function forceView(p, m, W = 1000) {
  const tw = m.tow;
  if (!tw) return '';
  const pw = W / 2, ey = towEye(p), Amm = 420;
  const xMin = ey.x - Amm - 120, xMax = p.L + 60, zTop = p.thickness + Amm * 0.95, zBot = -p.shaftDepth - Amm * 0.75;
  const s = (pw - 30) / (xMax - xMin), H = (zTop - zBot) * s + 119;
  const g = new Svg(W, H);
  const runs = ['take', 'foil'].map((k) => [k, tw[k]]);
  const Fmax = Math.max(...runs.flatMap(([, r]) => [m.mass * 9.81, r.N, r.Tp, r.T]));
  const A = (Amm * s) / Fmax; // px per N
  runs.forEach(([k, r], i) => {
    const ox = i * pw, X = (x) => ox + 15 + (x - xMin) * s, Z = (z) => 40 + (zTop - z) * s;
    const toE = earthOf(r), P = (x, z) => { const [a, b] = toE(x, z); return [X(a), Z(b)]; };
    const t = r.tauDeg * RAD, ct = Math.cos(t), st = Math.sin(t);
    g.rect(ox + 6, 30, ox + pw - 6, H - 6, 'panel', 4);
    g.text(ox + 16, 50, `${STATE_NAME[k]} · ${r.kmh.toFixed(0)} km/h`, 'title', 'start');
    g.text(ox + pw - 16, 50, `trim ${r.tauDeg.toFixed(1)}° (no rope ${r.free.tauDeg.toFixed(1)}°)`, 'note', 'end');
    seaProfile(g, r, X, Z, xMin + (ox + 10 - X(xMin)) / s, xMin + (ox + pw - 10 - X(xMin)) / s, Z(0), false);
    craftSide(g, p, m, P, s);
    // wetted planing bottom
    const Lw = Math.min(r.Lw, p.L), wx = sampleXs(p, 20).filter((x) => x < Lw);
    g.path(open([...wx, Lw].map((x) => P(x, bottomZ(p, x)))), 'wetted');
    // forces: [point (hull coords), direction (earth), N, class, label, label anchor]
    const ang = (p.thrustDeg * RAD) + t, th = r.thetaDeg * RAD;
    const F = [
      [[m.lcg, m.zcg], [0, -1], m.mass * 9.81, 'f-w', `weight ${kgf(m.mass * 9.81)}`],
      [[r.lp, 0], [-st, ct], r.N, 'f-n', `planing lift ${kgf(r.N)}`],
      [[p.propX, -p.shaftDepth], [Math.cos(ang), Math.sin(ang)], r.Tp, 'f-t', `thrust ${kgf(r.Tp)}`],
      [[ey.x, ey.z], [-Math.cos(th), Math.sin(th)], r.T, 'f-r', `rope ${kgf(r.T)}`],
      [[r.Lw / 2, 0], [-ct, -st], r.Df, 'f-d', ''],
      [[p.propX + 20 + p.podLen / 2, -p.shaftDepth], [-1, 0], r.app.pod, 'f-d', ''],
      [[m.mast.fairing.mid, m.mast.bot - m.mast.span / 2], [-1, 0], r.app.strut, 'f-d', ''],
      [[p.rudderX, -p.rudderDepth / 2], [-1, 0], r.app.rudder, 'f-d', ''],
      ...[r.prop.aft, r.prop.fwd].filter((q) => Math.abs(q.F) > 1).map((q) => [[q.x, 0], q.F > 0 ? [-st, ct] : [st, -ct], Math.abs(q.F), 'f-s', '']),
    ];
    for (const [pt, d, n, cls, lbl] of F) {
      const [x0, y0] = P(...pt), L = n * A, x1 = x0 + d[0] * L, y1 = y0 - d[1] * L;
      if (L < 2) continue;
      g.arrow(x0, y0, x1, y1, cls);
      if (!lbl) continue;
      const txt = `${lbl} kgf`, wTxt = txt.length * 6.3;
      const right = d[0] > 0.3, left = d[0] < -0.3;
      if (cls === 'f-t') g.text(x0 - 10, y0 + 4, txt, `t-${cls}`, 'end'); // left of the prop, clear of the pod
      else if (left && x1 - 6 - wTxt < ox + 10) g.text((x0 + x1) / 2, Math.min(y0, y1) - 8, txt, `t-${cls}`, 'middle');
      else g.text(x1 + (right ? 6 : left ? -6 : 0), y1 + (d[1] < -0.5 ? 14 : d[1] > 0.5 ? -6 : 4), txt, `t-${cls}`, right ? 'start' : left ? 'end' : 'middle');
    }
    const [cx, cy] = P(m.lcg, m.zcg);
    g.circle(cx, cy, 4.5, 'cg');
    const nm = (v) => `${Math.abs(v).toFixed(0)} N·m ${v >= 0 ? 'bow-up' : 'bow-down'}`;
    g.text(ox + 16, H - 45, `Pitch about CG: thrust ${nm(r.Mthrust)}, rope ${nm(r.Mrope)}`, 'note', 'start');
    g.text(ox + 16, H - 30, `prop suction on bottom ${nm(r.prop.M)} (net ${r.prop.F >= 0 ? '+' : '−'}${kgf(Math.abs(r.prop.F))} kgf), fin drag ${nm(r.Mapp)}`, 'note', 'start');
    g.text(ox + 16, H - 15, `Hull drag ${kgf(r.hullDrag)} (friction ${kgf(r.Df)}) · pod/rudder ${kgf(r.Dapp)} kgf · wetted ${r.Lw.toFixed(0)} mm`, 'note', 'start');
  });
  g.text(14, 20, 'Forces on the craft (calm sea, steady speed; arrows to scale; red = drag, violet = prop suction / push on the bottom; blue = water surface)', 'title', 'start');
  return g.toString();
}

// Running water surface behind the craft: centreline and quarter-beam profiles vs calm water, with the hull
// bottom, tow eye and rope. Heights are exaggerated so a few cm of wave stay readable.
export function wakeView(p, m, W = 1000) {
  const tw = m.tow;
  if (!tw || !tw.take.wake || !tw.foil.wake) return '';
  const runs = ['take', 'foil'].map((k) => [k, tw[k]]);
  const xMin = -4000, xMax = Math.ceil((p.L + 150) / 100) * 100;
  let zMin = -100, zMax = 60;
  for (const [, r] of runs) {
    zMin = Math.min(zMin, Math.floor((Math.min(r.wake.hollow.z, r.eyeZ) - 25) / 20) * 20);
    zMax = Math.max(zMax, Math.ceil((r.wake.crest.z + 30) / 20) * 20);
  }
  const L = 58, R = 18, s = (W - L - R) / (xMax - xMin), vs = Math.min(1.6, 250 / (zMax - zMin));
  const ph = (zMax - zMin) * vs + 66, g = new Svg(W, 58 + 2 * (ph + 12));
  const X = (x) => L + (x - xMin) * s;
  g.text(14, 20, 'Running water surface behind the craft (linear planing-wake theory, calm sea, no spray)', 'title', 'start');
  g.text(14, 38, `— centreline   - - quarter beam (B/4 off centre)   ··· calm water level   heights in mm, drawn ×${(vs / s).toFixed(0)} vs lengths`, 'note', 'start');
  runs.forEach(([k, r], i) => {
    const y0 = 50 + i * (ph + 12), Z = (z) => y0 + 34 + (zMax - z) * vs, top = Z(zMax), bot = Z(zMin);
    const wk = r.wake, t = r.tauDeg * RAD, c = Math.cos(t), sn = Math.sin(t), f1 = (v) => (v / 1000).toFixed(1);
    const sg = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(0)}`;
    g.rect(8, y0, W - 8, y0 + ph, 'panel', 4);
    g.text(18, y0 + 20, `${STATE_NAME[k]} · ${r.kmh.toFixed(0)} km/h · trim ${r.tauDeg.toFixed(1)}° · wetted ${r.Lw.toFixed(0)} mm · Cv ${r.Cv.toFixed(2)}`, 'title', 'start');
    // grid
    for (let z = zMin; z <= zMax + 1e-6; z += 20) {
      g.line(L, Z(z), W - R, Z(z), 'grid');
      g.text(L - 6, Z(z) + 3.5, `${z > 0 ? '+' : z < 0 ? '−' : ''}${Math.abs(z)}`, 'note', 'end');
    }
    for (let x = xMin; x <= xMax + 1e-6; x += 500) {
      g.line(X(x), top, X(x), bot, 'grid');
      g.text(X(x), bot + 14, x === 0 ? 'transom' : `${x < 0 ? '−' : '+'}${f1(Math.abs(x))} m`, 'note', x === xMin ? 'start' : 'middle');
    }
    // water: fill below the centreline, quarter-beam dashed
    const n = Math.ceil((X(xMax) - X(xMin)) / 2), xs = Array.from({ length: n + 1 }, (_, j) => xMin + ((xMax - xMin) * j) / n);
    const zc = (z) => Math.max(zMin, Math.min(zMax, z));
    const cl = xs.map((x) => [X(x), Z(zc(wk.z(x, 0)))]), qb = xs.map((x) => [X(x), Z(zc(wk.z(x, r.b / 4)))]);
    g.path(poly([...cl, [X(xMax), bot], [X(xMin), bot]]), 'sea');
    g.line(X(xMin), Z(0), X(xMax), Z(0), 'calm');
    g.path(open(qb), 'wake-q');
    // hull bottom (earth) from the transom forward, clipped at the top of the chart
    const hb = [];
    const hullTop = (zMax + r.d) / c;
    hb.push([-hullTop * sn, zMax]);
    for (let xh = 0; xh <= p.L; xh += 10) {
      const xe = xh * c - bottomZ(p, xh) * sn, ze = xh * sn + bottomZ(p, xh) * c - r.d;
      if (ze > zMax) { hb.push([xe, zMax]); break; }
      hb.push([xe, ze]);
    }
    g.path(poly(hb.map(([x, z]) => [X(x), Z(z)])), 'hull');
    g.path(open(cl), 'wl wake');
    const Lx = r.Lw * c, sr = [X(Lx), Z(Lx * sn + bottomZ(p, r.Lw) * c - r.d)];
    g.line(sr[0], sr[1], sr[0], sr[1] + 16, 'ext');
    g.text(sr[0] + 4, sr[1] + 26, 'spray root', 'note', 'start');
    // rope from the eye aft, clipped to the chart; red where it runs under the surface
    const th = r.thetaDeg * RAD, ex = wk.eye.x, ez = r.eyeZ, tn = Math.tan(th);
    const ropeZ = (x) => ez + (ex - x) * tn, xEnd = tn > 1e-6 ? Math.max(xMin, ex - (zMax - ez) / tn) : xMin;
    g.line(X(ex), Z(ez), X(xEnd), Z(Math.min(zMax, ropeZ(xEnd))), 'rope');
    if (wk.rope.wet) {
      const [a, b] = wk.rope.wet;
      g.line(X(a), Z(ropeZ(a)), X(Math.max(xMin, b)), Z(ropeZ(Math.max(xMin, b))), 'rope-wet');
      const mx = (a + Math.max(xMin, b)) / 2;
      g.text(X(mx), Z(ropeZ(mx)) + 26, `rope under the surface ${f1(-a)}–${f1(-b)} m aft (up to ${(-wk.rope.min).toFixed(0)} mm deep)`, 't-wet');
    } else g.text(X(Math.max(xEnd, xMin + 300)), Z(Math.min(zMax, ropeZ(xEnd))) + 14, `rope clears the wake by ≥ ${wk.rope.min.toFixed(0)} mm`, 'lbl-rope', 'start');
    g.circle(X(ex), Z(ez), 4, 'tow');
    g.text(X(ex) + 8, Z(ez) + 16, `tow eye ${sg(ez)} mm · ${wk.eye.clear >= 0 ? `${wk.eye.clear.toFixed(0)} mm above` : `${(-wk.eye.clear).toFixed(0)} mm under`} the water`, 'lbl-rope', 'start');
    // features
    const dot = (x, z, txt, dy, anchor = 'middle') => { g.circle(X(x), Z(z), 3.2, 'wk-pt'); g.text(X(x), Z(z) + dy, txt, 'wk-t', anchor); };
    dot(wk.hollow.x, wk.hollow.z, `transom hollow ${sg(wk.hollow.z)} mm, ${f1(-wk.hollow.x)} m aft`, 16, 'end');
    dot(wk.crest.x, wk.crest.z, `stern wave ${sg(wk.crest.z)} mm, ${f1(-wk.crest.x)} m aft`, -9);
    if (wk.back) { g.line(X(-wk.back), Z(0) - 5, X(-wk.back), Z(0) + 5, 'wl'); g.text(X(-wk.back) + 5, Z(0) + 15, `calm level ${f1(wk.back)} m aft`, 'wk-t', 'start'); }
  });
  return g.toString();
}

// Motor mast detail: side section through the centreline, fairing section and top ply from above.
export function mastView(p, m, W = 1000) {
  const mt = m.mast, f = mt.fairing, pr = mt.pr, wl = mt.well, R = p.podD / 2, PR = p.propD / 2;
  const sw = p.socketWall, topT = p.topPlateT, cl = p.fairingWall + p.fairingGap;
  const cut = { x0: wl.cx - wl.cutL / 2, x1: wl.cx + wl.cutL / 2, y0: -wl.cutW / 2, y1: wl.cutW / 2 };
  const th = (p.thrustDeg * Math.PI) / 180, cz = -p.shaftDepth;
  const podNose = p.propX + 20 + p.podLen + 70;
  const xMin = Math.min(f.te, p.propX) - 60, xMax = Math.max(f.le, mt.plate.x1, podNose) + 40;
  const deckAt = deckZ(p, mt.x), zMax = Math.max(mt.top, deckAt) + 40, zMin = cz - PR - 60;
  const sideW = W * 0.5, s = (sideW - 60) / (xMax - xMin);
  const sideH = (zMax - zMin) * s;
  const H = Math.max(sideH + 80, 600);
  const g = new Svg(W, H);
  const X = (x) => 30 + (x - xMin) * s, Z = (z) => 50 + (zMax - z) * s;
  g.text(14, 22, `Motor mast detail: ${p.mastProfile} extrusion in a swappable printed cassette + fairing`, 'title', 'start');
  g.text(14, 38, 'Side section on the centreline (bow →), straight cassette. The cassette fills the mast well; bolts go down through its top into the extrusion.', 'note', 'start');

  // hull around the mast: foam between bottom and floor/deck, channel above
  const xs = [];
  for (let x = xMin; x <= Math.min(xMax, p.L); x += 5) if (x >= 0) xs.push(x);
  const topAt = (x) => (notched(p, x) ? p.floor : deckZ(p, x));
  if (xs.length > 1) {
    g.path(poly([...xs.map((x) => [X(x), Z(topAt(x))]), ...[...xs].reverse().map((x) => [X(x), Z(bottomZ(p, x))])]), 'hull-cut');
    const ch = xs.filter((x) => notched(p, x));
    if (ch.length > 1) g.path(poly([...ch.map((x) => [X(x), Z(p.floor)]), ...[...ch].reverse().map((x) => [X(x), Z(deckZ(p, x))])]), 'channel');
    g.line(X(xs[0]), Z(0), X(xs.at(-1)), Z(0), 'ext');
    if (ch.length > 1) g.text(X(ch[0]) + 6, Z(zMax) + 30, 'channel (open)', 'note', 'start');
  }
  // battery case above the floor (it slides fore-aft on the tracks)
  const sc = batteryCase(p);
  if (sc.x1 > xMin && sc.x0 < xMax) g.rect(X(Math.max(sc.x0, xMin + 5)), Z(Math.min(sc.top, zMax - 5)), X(Math.min(sc.x1, xMax - 5)), Z(sc.z0), 'box');
  if (sc.x1 > xMin && sc.x0 < xMax) g.text((X(Math.max(sc.x0, xMin + 5)) + X(Math.min(sc.x1, xMax - 5))) / 2, Z(sc.z0) - 10, `${sc.name} case`, 'lbl-box');
  for (let z = 50; z < zMax; z += 50) if (z < mt.top - 1) g.line(X(xMin + 5), Z(z), X(xMax - 5), Z(z), 'layer');
  // bottom ply + top ply (with the flange rebate), both cut for the well
  if (p.plateLen > xMin) {
    g.rect(X(Math.max(0, xMin)), Z(p.plateT), X(cut.x0), Z(0), 'plate');
    if (p.plateLen > cut.x1) g.rect(X(cut.x1), Z(p.plateT), X(Math.min(p.plateLen, xMax - 5)), Z(0), 'plate');
  }
  const fx0 = wl.x0 - wl.f, fx1 = wl.x1 + wl.f, reb = mt.top - mt.rebate;
  g.rect(X(mt.plate.x0), Z(mt.plate.z1), X(fx0), Z(mt.plate.z0), 'plate');
  g.rect(X(fx1), Z(mt.plate.z1), X(mt.plate.x1), Z(mt.plate.z0), 'plate');
  g.rect(X(fx0), Z(reb), X(cut.x0), Z(mt.plate.z0), 'plate');
  g.rect(X(cut.x1), Z(reb), X(fx1), Z(mt.plate.z0), 'plate');
  // epoxy liner, cassette with flange, pocket for the extrusion + cable channel aft of it
  g.rect(X(cut.x0), Z(reb), X(wl.x0), Z(mt.bot), 'liner');
  g.rect(X(wl.x1), Z(reb), X(cut.x1), Z(mt.bot), 'liner');
  g.rect(X(wl.x0), Z(mt.top - wl.ft), X(wl.x1), Z(mt.bot), 'sock');
  g.rect(X(fx0), Z(mt.top), X(fx1), Z(mt.top - wl.ft), 'sock');
  // fairing and pod adapter below the hull
  g.rect(X(f.te), Z(mt.bot), X(f.le), Z(mt.podTop + p.podAdapterT), 'fair');
  g.rect(X(mt.x - pr.a / 2 - 15), Z(mt.podTop + p.podAdapterT), X(mt.x + pr.a / 2 + 15), Z(mt.podTop), 'sock');
  // extrusion
  g.rect(X(mt.x - pr.a / 2), Z(mt.top - topT), X(mt.x + pr.a / 2), Z(mt.extBot), 'alu');
  const bores = pr.bores === 2 ? [mt.x - pr.a / 4, mt.x + pr.a / 4] : [mt.x];
  for (const bx of bores) {
    g.line(X(bx), Z(mt.top + 3), X(bx), Z(mt.top - mt.cbore - mt.boltLen), 'bolt');
    g.rect(X(bx - 7), Z(mt.top - mt.cbore + 1), X(bx + 7), Z(mt.top - mt.cbore - 4), 'bolt-h');
    g.line(X(bx), Z(mt.extBot - p.podAdapterT - 6), X(bx), Z(mt.extBot + 20), 'bolt');
  }
  // motor cable: pod → duct → cassette channel → gland in the cassette top
  const cx = mt.x - pr.a / 2 - Math.max(cl, sw) - p.cableD / 2;
  if (p.cableD > 0) g.path(open([[X(mt.x - 10), Z(mt.podTop - 6)], [X(cx), Z(mt.podTop + p.podAdapterT + 8)], [X(cx), Z(mt.top + 24)]]), 'cable');
  // pod, prop
  const rot = (dx, dz) => [X(p.propX + dx * Math.cos(th) - dz * Math.sin(th)), Z(cz + dx * Math.sin(th) + dz * Math.cos(th))];
  g.path(poly([rot(20, R), rot(20 + p.podLen, R), rot(20 + p.podLen + 70, 6), rot(20 + p.podLen + 70, -6), rot(20 + p.podLen, -R), rot(20, -R)]), 'pod');
  g.line(...rot(-12, PR), ...rot(-12, -PR), 'prop');
  g.text(...rot(20 + p.podLen / 2, -4), 'Flipsky 65161', 'lbl-pod');

  // labels, spread vertically so they never overlap
  const lx = X(xMax) + 10;
  const tags = [
    [mt.plate.x1, mt.top - topT / 2, `top ply ${p.topPlateL}×${p.topPlateW}×${topT}, ${mt.rebate} rebate`, 'lbl-pl'],
    [mt.x + pr.a / 2, (mt.top - topT + mt.bot) / 2 + 8, `${p.mastProfile} extrusion, cut ${Math.ceil(mt.cut)}`, 'lbl-alu'],
    [wl.x1, (mt.top - topT + mt.bot) / 2 - 6, `printed cassette ${wl.L}×${wl.W}, flange ${wl.f}`, 'lbl-sock'],
    [cut.x1, mt.bot + p.plateT + 4, `${WELL_LINER} mm epoxy liner`, 'lbl-pl'],
    ...(p.plateLen > xMin ? [[Math.min(p.plateLen, xMax - 5), p.plateT / 2, `bottom ply ${p.plateT}`, 'lbl-pl']] : []),
    [f.le, mt.bot - mt.span * 0.35, `NACA 00${p.fairingTC} fairing`, 'lbl-fair'],
    [mt.x + pr.a / 2 + 15, mt.podTop + p.podAdapterT / 2, `pod adapter ${p.podAdapterT}`, 'lbl-sock'],
  ].map(([x, z, t, c]) => ({ x, y: Z(z), ly: Z(z), t, c })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < tags.length; i++) tags[i].ly = Math.max(tags[i].ly, tags[i - 1].ly + 15);
  for (const t of tags) { g.path(open([[X(t.x), t.y], [lx - 14, t.y], [lx - 4, t.ly]]), 'ext'); g.text(lx, t.ly + 4, t.t, t.c, 'start'); }
  g.text(X(cx) - 6, Z(mt.top + 24) - 4, `M8×${mt.boltLen} ×${mt.bolts} + cable gland`, 'lbl-cable', 'end');

  // dimensions
  const dx = X(fx0) - 14;
  g.dimV(Z(mt.top - topT), Z(mt.bot), dx, `in cassette ${f0(mt.socket)}`, null, null, 'left');
  g.dimV(Z(mt.bot), Z(mt.extBot), dx, `${f0(mt.below)}`, null, null, 'left');
  g.dimV(Z(mt.top), Z(mt.top - topT), dx - 60, `${topT}`, X(mt.plate.x0), null, 'left');
  g.dimV(Z(mt.top - topT), Z(mt.extBot), X(f.le) + 14, `cut ${Math.ceil(mt.cut)}`, X(mt.x + pr.a / 2), X(mt.x + pr.a / 2));
  const yb = Z(zMin) + 26;
  g.dimH(X(f.te), X(f.le), Z(mt.podTop) + 26 + R * s, `chord ${f0(f.c)}`, Z(mt.podTop), Z(mt.podTop));
  g.dimH(X(p.propX + 20), X(f.te), yb - 4, `${f0(f.propClear)} to prop`, Z(cz - R), Z(mt.podTop));
  g.dimH(X(Math.max(0, xMin + 10)), X(mt.x), Z(zMax) + 12, `mast X ${f0(mt.x)} from transom`, null, Z(mt.top));
  g.dimH(X(wl.x0), X(wl.x1), Z(mt.top) - 14, `well ${wl.L}`, Z(mt.top), Z(mt.top));

  // right column: fairing section and top ply from above
  const rx0 = sideW + 165, rw = W - rx0 - 16;
  const sp = Math.min(2.2 * s, (rw - 90) / Math.max(f.c, p.topPlateL));
  const PX = (x) => rx0 + 10 + (Math.max(f.le, mt.plate.x1) - x) * sp; // bow on the left, looking down
  // section A–A through the fairing
  const ay = 70 + f.thick * sp;
  g.text(rx0, 64, 'Section A–A: fairing from above (bow ←)', 'title', 'start');
  const top = f.outline.map(([x, y]) => [PX(x), ay - y * sp]), bot = [...f.outline].reverse().map(([x, y]) => [PX(x), ay + y * sp]);
  g.path(poly([...top, ...bot]), 'fair');
  g.rect(PX(mt.x + pr.a / 2), ay - (pr.b / 2) * sp, PX(mt.x - pr.a / 2), ay + (pr.b / 2) * sp, 'alu');
  if (p.cableD > 0) {
    const dc = mt.x - pr.a / 2 - cl - f.duct / 2;
    g.add(`<circle cx="${PX(dc).toFixed(1)}" cy="${ay.toFixed(1)}" r="${((p.cableD / 2) * sp).toFixed(1)}" class="cable"/>`);
  }
  g.line(PX(f.le) - 6, ay, PX(f.te) + 6, ay, 'cl');
  g.dimH(PX(f.le), PX(f.te), ay + f.thick * sp * 0.5 + 22, `chord ${f0(f.c)}`, ay, ay);
  g.dimV(ay - (f.thick / 2) * sp, ay + (f.thick / 2) * sp, PX(f.te) + 18, `${f0(f.thick)}`);
  g.text(PX(mt.x), ay - (f.thick / 2) * sp - 8, `${pr.a}×${pr.b}`, 'lbl-alu');

  // mast well, cassette and top ply from above; the pocket is drawn at the cassette angle, ±test angle dashed
  const ty = ay + f.thick * sp + 90, tH = p.topPlateW * sp, ty0 = ty, ty1 = ty + tH, tc = (ty0 + ty1) / 2;
  const deg = p.insertDeg || 0, Y = (y) => tc + y * sp, pg = (pts, cls) => g.path(poly(pts.map(([x, y]) => [PX(x), Y(y)])), cls);
  g.text(rx0, ty - 30, `Mast well + ${deg ? `${deg}° test` : 'straight'} cassette from above`, 'title', 'start');
  g.rect(PX(mt.plate.x1), ty0, PX(mt.plate.x0), ty1, 'plate');
  g.rect(PX(wl.x1 + wl.f), Y(wl.y0 - wl.f), PX(wl.x0 - wl.f), Y(wl.y1 + wl.f), 'sock');
  g.rect(PX(cut.x1), Y(cut.y0), PX(cut.x0), Y(cut.y1), 'liner');
  g.rect(PX(wl.x1), Y(wl.y0), PX(wl.x0), Y(wl.y1), 'sock');
  for (const d of [WELL_TEST_DEG, -WELL_TEST_DEG]) if (d !== deg) { const q = cassettePocket(p, d); pg(q.ext, 'alu hid'); if (q.chan) pg(q.chan, 'alu hid'); }
  const q = cassettePocket(p, deg);
  pg(q.ext, 'alu');
  if (q.chan) g.add(`<circle cx="${PX(q.chanC[0]).toFixed(1)}" cy="${Y(q.chanC[1]).toFixed(1)}" r="${((p.cableD / 2) * sp).toFixed(1)}" class="cable"/>`);
  for (const [bx, by] of q.bores) { g.add(`<circle cx="${PX(bx).toFixed(1)}" cy="${Y(by).toFixed(1)}" r="${(7 * sp).toFixed(1)}" class="bolt-h"/>`); g.add(`<circle cx="${PX(bx).toFixed(1)}" cy="${Y(by).toFixed(1)}" r="${(4 * sp).toFixed(1)}" class="bolt-h"/>`); }
  for (const sx of [-1, 0, 1]) for (const sy of [-1, 1]) g.add(`<circle cx="${PX(wl.cx + sx * (wl.L / 2 + wl.f / 2)).toFixed(1)}" cy="${Y(sy * (wl.W / 2 + wl.f / 2)).toFixed(1)}" r="${(2.5 * sp).toFixed(1)}" class="bolt-h"/>`);
  g.dimH(PX(mt.plate.x1), PX(mt.plate.x0), ty1 + 20, `ply ${p.topPlateL}`, ty1, ty1);
  g.dimV(ty0, ty1, PX(mt.plate.x0) + 16, `${p.topPlateW}`, PX(mt.plate.x0), PX(mt.plate.x0));
  g.dimH(PX(wl.x1), PX(wl.x0), ty0 - 6, `well ${wl.L}`, Y(wl.y0), Y(wl.y0));
  g.dimV(Y(wl.y0), Y(wl.y1), PX(mt.plate.x1) - 12, `${wl.W}`, PX(wl.x1), PX(wl.x1), 'left');
  let ny = ty1 + 56;
  const wrap = (t, n) => t.split(' ').reduce((L, w) => { if (L.length && (L.at(-1) + ' ' + w).length <= n) L[L.length - 1] += ' ' + w; else L.push(w); return L; }, []);
  [
    `Well: cut ${wl.cutL}×${wl.cutW} through both plies, then bed a ${WELL_LINER} mm thickened-epoxy liner (colloidal silica) around a taped dummy cassette.`,
    `Cassette: PETG, flange ${wl.f}×${wl.ft} in a ${mt.rebate} mm rebate on a 1 mm neoprene gasket, 6× M5 A4 countersunk into potted inserts.`,
    `${mt.bolts}× M8×${mt.boltLen} low-head cap screws A4 in ${mt.cbore} mm counterbores + bonded seal washers, Tef-Gel.`,
    `Cassette wall: ${wl.wall0.toFixed(1)} mm straight, ${wl.wallTest.toFixed(1)} mm at ${WELL_TEST_DEG}° (dashed).`,
    `Couple on the plies at ${p.mastDesignKgf} kgf: ${(mt.couple / 1000).toFixed(1)} kN. Extrusion on the print: ${mt.bearBottom.toFixed(1)} MPa at the bottom ply, ${mt.bearTop.toFixed(1)} MPa at the top.`,
    `Seal the gasket, gland and bolts airtight: air down the well ventilates the prop.`,
  ].forEach((t) => { for (const l of wrap(t, Math.max(30, Math.floor(rw / 6.3)))) { g.text(rx0, ny, l, 'note', 'start'); ny += 14; } ny += 3; });
  g.h = Math.max(g.h, ny + 10);
  return g.toString();
}
