// Servo box + rudder trunk: exploded 3D assembly page. Z-up, millimetres, origin on the stock axis at the channel floor top.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULTS, buildModel, deckZ } from './geom.js';
import { partsList, STATUS } from './parts.js';
import { servoBoxLayout, linkage, servoFor, SERVO } from './servobox.js';

const KEY = 'towboogie-hullconcept.v1';
const p = { ...DEFAULTS };
try {
  for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(KEY) || '{}'))) if (k in DEFAULTS && typeof v === typeof DEFAULTS[k]) p[k] = v;
} catch { /* defaults */ }
const L = servoBoxLayout(p);
const m = buildModel(p);
const { box, trunk, tube, tiller, servo, horn, post, fork, blade, stock } = L;
const rad = (d) => (d * Math.PI) / 180;
const f0 = (v) => (Math.round(v * 10) / 10).toString();

// ---------- renderer ----------
const host = document.getElementById('view3d');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.localClippingEnabled = true;
host.appendChild(renderer.domElement);
const css = new CSS2DRenderer();
Object.assign(css.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
host.appendChild(css.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#12161c');
const camera = new THREE.PerspectiveCamera(32, 1, 2, 20000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
const hemi = new THREE.HemisphereLight('#e8f0fa', '#2a3038', 1.4);
hemi.position.set(0, 0, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 1.8);
sun.position.set(-400, -500, 900);
scene.add(sun);
const fill = new THREE.DirectionalLight('#cfe0ff', 0.6);
fill.position.set(500, 400, 200);
scene.add(fill);
const root = new THREE.Group();
scene.add(root);
const section = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// ---------- geometry helpers ----------
const V2 = (x, y) => new THREE.Vector2(x, y);
const boxG = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const cylG = (r, z0, z1, x = 0, y = 0, seg = 40) => new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
const hexG = (r, z0, z1, x = 0, y = 0) => cylG(r, z0, z1, x, y, 6);
function between(r, a, b, seg = 24) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
// One lathe per profile segment, merged: keeps the turned parts' edges crisp instead of smoothing every corner.
const lathe = (pts, seg = 64) => mergeGeometries(pts.slice(0, -1).map((a, i) => new THREE.LatheGeometry([V2(...a), V2(...pts[i + 1])], seg))).rotateX(Math.PI / 2);
const ringG = (r0, r1, z0, z1) => lathe([[r0, z0], [r1, z0], [r1, z1], [r0, z1], [r0, z0]]);
function rr(x0, x1, y0, y1, r, path = new THREE.Shape()) {
  r = Math.max(0.5, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2));
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0); path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - r); path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1); path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r); path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
const hole = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true);
const ext = (shape, z0, z1, seg = 12) => new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: seg }).translate(0, 0, z0);
function sector(r0, r1, a0, a1) {
  const s = new THREE.Shape(), A0 = rad(a0), A1 = rad(a1);
  s.moveTo(r1 * Math.cos(A0), r1 * Math.sin(A0));
  s.absarc(0, 0, r1, A0, A1, false);
  s.lineTo(r0 * Math.cos(A1), r0 * Math.sin(A1));
  s.absarc(0, 0, r0, A1, A0, true);
  return s;
}
const inset = (d, r) => rr(box.x0 + d, box.x1 - d, -box.y + d, box.y - d, r, new THREE.Path());

// ---------- parts ----------
const C = { petg: '#e6e9ed', bush: '#f0b429', seal: '#7a2f2f', ptfe: '#fafafa', alu: '#b8c4cf', steel: '#cfd6dd', blade: '#ff4fd8', servo: '#2b2f35', horn: '#3a7bd5', rubber: '#1b1b1b', g10: '#9fbf6a', ply: '#d6a35c', brass: '#c9a24a', xps: '#7aa7d8', vesc: '#5eead4', handle: '#7ee081', cord: '#d9534f' };
const PARTS = [];
const meshes = [];
function part(n, name, color, ex, anchor, o = {}) {
  const outer = new THREE.Group(), inner = new THREE.Group();
  outer.add(inner);
  root.add(outer);
  const P = { n, name, color, ex, anchor, outer, inner, mats: [], cut: !!o.cut, spin: o.spin || null, note: o.note || '' };
  if (o.pivot) inner.position.set(o.pivot[0], o.pivot[1], 0);
  PARTS.push(P);
  return P;
}
function M(P, color, o = {}) {
  const mt = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
  if (P.cut) mt.side = THREE.DoubleSide;
  P.mats.push(mt);
  return mt;
}
function add(P, geo, mt, parent = P.inner) {
  const mesh = new THREE.Mesh(geo, mt);
  mesh.userData.part = P;
  parent.add(mesh);
  meshes.push(mesh);
  return mesh;
}
const metal = (P, c = C.steel) => M(P, c, { metalness: 0.75, roughness: 0.3 });

// 1 Servo box (PETG): floor, walls, rim, upper trunk, servo towers, stop posts
const pBox = part(1, 'Servo box (print 1)', C.petg, [0, 0, 110], [box.x0 + 25, -box.y, 62], { cut: true,
  note: `One PETG print, floor down, no supports. ${box.x1 - box.x0} × ${2 * box.y} × ${box.h} mm body. Upper trunk, servo towers and stop posts are part of it.` });
{
  const mt = M(pBox, C.petg, { roughness: 0.7 });
  const floor = rr(box.x0, box.x1, -box.y, box.y, box.r);
  floor.holes.push(hole(0, 0, trunk.socket.r), ...L.holdDown.map(([x, y]) => hole(x, y, 3.3)));
  add(pBox, ext(floor, 0, box.base), mt);
  const wall = rr(box.x0, box.x1, -box.y, box.y, box.r);
  wall.holes.push(inset(box.wall, box.r - box.wall));
  add(pBox, ext(wall, box.base, box.stepZ), mt);
  const step = rr(box.x0, box.x1, -box.y, box.y, box.r);
  step.holes.push(inset(box.step, 3));
  add(pBox, ext(step, box.stepZ, box.ledgeZ), mt);
  const ledge = rr(box.x0, box.x1, -box.y, box.y, box.r);
  ledge.holes.push(inset(box.ledge, 6), ...box.screws.map(([x, y]) => hole(x, y, 2.8)));
  add(pBox, ext(ledge, box.ledgeZ, box.h), mt);
  const T = trunk;
  add(pBox, lathe([[T.socket.r, 0], [T.r + 6, 0], [T.r + 6, box.base], [T.r, box.base + 6], [T.r, T.top], [T.pocket.r, T.top], [T.pocket.r, T.pocket.z[0]], [T.cb.r, T.cb.z[1]], [T.cb.r, T.cb.z[0]], [T.seat.r, T.seat.z[1]], [T.seat.r, T.seat.z[0]], [T.bore.r, T.bore.z[0] + 31], [T.bore.r, T.socket.z[1]], [T.socket.r, T.socket.z[1]], [T.socket.r, 0]]), mt);
  for (const t of servo.towers) {
    add(pBox, boxG(t.x[0], t.x[1], t.y[0], t.y[1], t.z[0], t.z[1]), mt);
    const out = t.y[0] < 0 ? [-box.inner.y, t.y[0]] : [t.y[1], box.inner.y];
    add(pBox, boxG(servo.shaft.x - 2, servo.shaft.x + 2, out[0], out[1], box.base, t.z[1] - 6), mt);
  }
  const padDeg = (post.pad / 26) * (180 / Math.PI), span = 22;
  const f1 = -90 + post.face, f2 = -90 - post.face;
  for (const [a0, a1] of [[f1 + padDeg, f1 + padDeg + span], [f2 - padDeg - span, f2 - padDeg]]) {
    add(pBox, ext(sector(trunk.r - 0.5, post.r[1], a0, a1), box.base, 66, 16), mt);
    add(pBox, ext(sector(post.r[0], post.r[1], a0, a1), 66, post.z[1], 16), mt);
  }
}

// 2 Lid + gasket cord
const pLid = part(2, 'Lid + Ø3 silicone gasket cord', C.petg, [0, 0, 430], [box.x0 + 40, -box.y + 12, box.top + 2], { cut: true,
  note: `${box.lid} mm PETG lid. Ø${box.gasket.cord} silicone cord in a ${box.gasket.groove[0]} × ${box.gasket.groove[1]} groove in the rim, inside the 4 screws.` });
{
  const lid = rr(box.x0, box.x1, -box.y, box.y, box.r);
  lid.holes.push(...box.screws.map(([x, y]) => hole(x, y, 2.2)));
  add(pLid, ext(lid, box.h, box.top), M(pLid, C.petg, { roughness: 0.7, transparent: true, opacity: 0.92 }));
  const g = box.gasket, pts = rr(box.x0 + g.inset, box.x1 - g.inset, -box.y + g.inset, box.y - g.inset, g.r, new THREE.Path()).getSpacedPoints(160);
  const curve = new THREE.CatmullRomCurve3(pts.slice(0, -1).map((v) => new THREE.Vector3(v.x, v.y, box.h - 0.6)), true);
  add(pLid, new THREE.TubeGeometry(curve, 240, g.cord / 2, 8, true), M(pLid, C.cord, { roughness: 0.8 }));
}

// 3 Lid screws + heat-set inserts
const pLidS = part(3, 'Lid screws M4 A4 + heat-set inserts', C.steel, [0, 0, 480], [box.x1 - 7, box.y - 7, box.top + 5], { note: '4× M4 × 12 A4 into brass heat-set inserts in the rim corners.' });
for (const [x, y] of box.screws) {
  add(pLidS, cylG(3.6, box.top, box.top + 3, x, y, 24), metal(pLidS));
  add(pLidS, cylG(1.9, box.ledgeZ - 2, box.top, x, y, 12), metal(pLidS));
  add(pLidS, cylG(2.8, box.ledgeZ - 1, box.h, x, y, 12), M(pLidS, C.brass, { metalness: 0.8, roughness: 0.35 }));
}

// 4 Servo
const pServo = part(4, 'Servo DSServo DS51150', C.servo, [0, 0, 240], [servo.x[0], servo.y[0] + 6, (servo.z[0] + servo.z[1]) / 2], {
  note: `${SERVO.L} × ${SERVO.W} × ${SERVO.H} mm case (approx). Shaft ${-servo.shaft.x} mm aft and ${servo.shaft.y} mm to starboard of the stock.` });
{
  const mt = M(pServo, C.servo, { roughness: 0.45 });
  add(pServo, boxG(servo.x[0], servo.x[1], servo.y[0], servo.y[1], servo.z[0], servo.z[1]), mt);
  for (const [y0, y1] of servo.ears) add(pServo, boxG(servo.x[0] + 1, servo.x[1] - 1, y0, y1, servo.earZ[0], servo.earZ[1]), mt);
  add(pServo, cylG(horn.hubR, servo.boss[0], servo.boss[1] - 1, servo.shaft.x, servo.shaft.y), mt);
  add(pServo, cylG(3, servo.boss[1] - 1, servo.boss[1], servo.shaft.x, servo.shaft.y, 18), M(pServo, C.brass, { metalness: 0.8 }));
  const cable = new THREE.CatmullRomCurve3([[servo.x[1], servo.y[0] + 8, servo.z[0] + 8], [servo.x[1] + 10, servo.y[0] + 2, 14], [-44, -10, 12], [-44, 30, 14], [L.gland.x - 2, box.inner.y - 8, L.gland.z - 4], [L.gland.x, box.inner.y - 2, L.gland.z]].map((v) => new THREE.Vector3(...v)));
  add(pServo, new THREE.TubeGeometry(cable, 60, 2.6, 8, false), M(pServo, '#111', { roughness: 0.8 }));
}

// 5 Servo screws + inserts
const pServoS = part(5, 'Servo screws M4 A4 + inserts', C.steel, [0, 0, 300], [servo.shaft.x + 8, servo.ears[0][0] - 2, servo.earZ[1] + 3], { note: '4× M4 through the servo ears into heat-set inserts in the towers.' });
for (const [y0, y1] of servo.ears) for (const dx of [-SERVO.holePitch / 2, SERVO.holePitch / 2]) {
  const x = servo.shaft.x + dx, y = (y0 + y1) / 2;
  add(pServoS, cylG(3.4, servo.earZ[1], servo.earZ[1] + 3, x, y, 20), metal(pServoS));
  add(pServoS, cylG(1.9, servo.earZ[0] - 10, servo.earZ[1], x, y, 12), metal(pServoS));
  add(pServoS, cylG(2.8, servo.earZ[0] - 9, servo.earZ[0], x, y, 12), M(pServoS, C.brass, { metalness: 0.8, roughness: 0.35 }));
}

// 6 Horn (rotates about the servo shaft)
const hornZ = [tiller.z[0], tiller.z[0] + horn.t];
const pHorn = part(6, `18T aluminium horn, ${horn.len} mm hole`, C.horn, [0, 0, 330], [servo.shaft.x - 12, servo.shaft.y, hornZ[1] + 2], { spin: 'servo', pivot: [servo.shaft.x, servo.shaft.y],
  note: `Clamp horn on the 18T spline. Rod-end hole at ${horn.len} mm, pointing to starboard at centre.` });
{
  const mt = M(pHorn, C.horn, { metalness: 0.6, roughness: 0.35 });
  add(pHorn, cylG(horn.hubR, hornZ[0], hornZ[1], 0, 0), mt);
  add(pHorn, boxG(-5, 5, 0, horn.len, hornZ[0], hornZ[1] - 1), mt);
  add(pHorn, cylG(5.5, hornZ[0], hornZ[1] - 1, 0, horn.len), mt);
}

// 8 Tiller (rotates with the stock)
const pTiller = part(8, 'Tiller, 8 mm 6082 + M5 cross-bolt + M6 pinch', C.alu, [0, 0, 320], [0, -tiller.tail + 2, tiller.z[1] + 4], { spin: 'rudder',
  note: `Hub Ø${2 * tiller.hubR}, arm ${tiller.arm} mm to the rod end, slit tail with an M6 pinch bolt. M5 cross-bolt through the stock.` });
{
  const mt = M(pTiller, C.alu, { metalness: 0.7, roughness: 0.35 }), [z0, z1] = tiller.z;
  add(pTiller, ringG(stock.r + 0.1, tiller.hubR, z0, z1), mt);
  add(pTiller, boxG(-tiller.armW / 2, tiller.armW / 2, tiller.hubR - 4, tiller.arm, z0, z1), mt);
  add(pTiller, cylG(tiller.armW / 2, z0, z1, 0, tiller.arm), mt);
  for (const s of [-1, 1]) add(pTiller, boxG(s > 0 ? 0.75 : -tiller.tailW / 2, s > 0 ? tiller.tailW / 2 : -0.75, -tiller.tail, -tiller.hubR + 4, z0, z1), mt);
  const st = metal(pTiller), py = -tiller.pinch.r, cz = tiller.cross.z, pz = (z0 + z1) / 2, pl = tiller.tailW / 2 + 5;
  add(pTiller, between(3, [-pl, py, pz], [pl, py, pz], 16), st);
  add(pTiller, between(5, [pl, py, pz], [pl + 4, py, pz], 6), st);
  add(pTiller, between(5, [-tiller.tailW / 2 - 4, py, pz], [-tiller.tailW / 2, py, pz], 6), st);
  add(pTiller, between(2.5, [-tiller.cross.len / 2, 0, cz], [tiller.cross.len / 2, 0, cz], 16), st);
  add(pTiller, between(4.3, [tiller.cross.len / 2, 0, cz], [tiller.cross.len / 2 + 3.5, 0, cz], 6), st);
  add(pTiller, between(4.3, [-tiller.cross.len / 2 - 4, 0, cz], [-tiller.cross.len / 2, 0, cz], 6), st);
}

// 7 Linkage: rod ends + M5 rod + lock nuts + bolts (rebuilt when steering)
const pLink = part(7, 'Rod ends CFX5-M5 + M5 A4 rod + lock nuts', C.steel, [0, 0, 360], [(L.H0[0] + L.T0[0]) / 2, L.T0[1] + 4, L.rod.zT + 6], { note: `One rod, ${f0(L.rod.c)} mm between rod-end centres. Rod ends sit on top of the horn and tiller arm.` });
const linkMat = metal(pLink), linkDark = metal(pLink, '#9aa5b1');
function buildLink(H, T) {
  for (const o of [...pLink.inner.children]) { o.geometry.dispose(); pLink.inner.remove(o); meshes.splice(meshes.indexOf(o), 1); }
  const A = new THREE.Vector3(H[0], H[1], L.rod.zH), B = new THREE.Vector3(T[0], T[1], L.rod.zT);
  const u = B.clone().sub(A).normalize(), at = (P0, s) => P0.clone().addScaledVector(u, s).toArray();
  const re = L.rodEnd;
  for (const [P0, s, armTop] of [[A, 1, hornZ[1]], [B, -1, tiller.z[1]]]) {
    add(pLink, ringG(re.bore / 2, re.head / 2, P0.z - re.w / 2, P0.z + re.w / 2), linkMat);
    add(pLink, between(4.5, at(P0, s * (re.head / 2 - 1)), at(P0, s * re.h), 16), linkMat);
    add(pLink, between(4.6, at(P0, s * re.h), at(P0, s * (re.h + 4)), 6), linkDark);
    add(pLink, cylG(2.5, armTop - 9, P0.z + re.w / 2 + 1, P0.x, P0.y, 12), linkDark);
    add(pLink, hexG(4.3, P0.z + re.w / 2, P0.z + re.w / 2 + 3.5, P0.x, P0.y), linkDark);
  }
  add(pLink, between(2.5, at(A, re.h), at(B, -re.h), 12), linkMat);
}

// 9 PTFE washer, 10 lip seal, 11 top bushing
const pPtfe = part(9, `PTFE washer ${L.p.sd}×28×1.5`, C.ptfe, [0, 0, 290], [L.ptfe.r, 0, L.ptfe.z[1]], { cut: true, note: 'Between the trunk top and the tiller hub. The tiller hub hangs the stock on it, so its thickness sets the blade gap.' });
add(pPtfe, ringG(stock.r + 0.1, L.ptfe.r, L.ptfe.z[0], L.ptfe.z[1]), M(pPtfe, C.ptfe, { roughness: 0.4 }));
const pSeal = part(10, `FKM lip seal ${L.p.sd}×${L.seal.od}×${L.seal.w}`, C.seal, [0, 0, 255], [L.seal.od / 2, 0, L.sealAt.z[1] - 2], { cut: true, note: 'In the pocket at the top of the trunk, lip facing down. Pocket is 14 deep so a second seal can go above it.' });
{
  const r0 = stock.r, r1 = L.seal.od / 2, [z0, z1] = L.sealAt.z;
  add(pSeal, lathe([[r1, z0], [r1, z1], [r0 + 2, z1], [r0 + 2, z1 - 2], [r1 - 3, z1 - 2], [r1 - 3, z0 + 3], [r0, z0], [r1, z0]]), M(pSeal, C.seal, { roughness: 0.7 }));
}
const bushProfile = (zf, up) => {
  const b = L.bush, ri = b.id / 2, ro = b.od / 2, rf = b.flange / 2, len = b.len, t = b.fl;
  return up ? [[ri, zf - len], [ro, zf - len], [ro, zf - t], [rf, zf - t], [rf, zf], [ri, zf], [ri, zf - len]] : [[ri, zf], [rf, zf], [rf, zf + t], [ro, zf + t], [ro, zf + len], [ri, zf + len], [ri, zf]];
};
const pTopB = part(11, 'Top bushing iglidur GFM-1517-17', C.bush, [0, 0, 210], [L.bush.flange / 2, 0, L.topBush.z[0] + 8], { cut: true, note: 'Pressed/epoxied into the seat in the upper trunk, flange up, resting in the counterbore.' });
add(pTopB, lathe(bushProfile(L.topBush.z[1], true)), M(pTopB, C.bush, { roughness: 0.6 }));

// 12 Stock + welded fork (rotates)
const pStock = part(12, `Stock Ø${L.p.sd} 316 + welded fork`, C.steel, [0, 0, -190], [0, 0, stock.z[1] + 3], { spin: 'rudder',
  note: `≈${Math.round(stock.len)} mm long. Fork: 2× ${fork.t} mm 316 plates, ${fork.gapW} mm gap, welded either side of the stock end.` });
{
  const st = metal(pStock);
  add(pStock, cylG(stock.r, stock.z[0], stock.z[1], 0, 0, 32), st);
  for (const s of [-1, 1]) add(pStock, boxG(fork.x[0], fork.x[1], s > 0 ? fork.gapW / 2 : -fork.gapW / 2 - fork.t, s > 0 ? fork.gapW / 2 + fork.t : -fork.gapW / 2, fork.z[0], fork.z[1]), st);
}

// 13 Bottom bushing, 14 lower tube, 15 doubler
const pBotB = part(13, 'Bottom bushing iglidur GFM-1517-17', C.bush, [0, 0, -70], [L.bush.flange / 2, 0, L.botBush.z[0] + 6], { cut: true, note: 'Inserted from below into the lower tube, flange down, flush with the hull bottom.' });
add(pBotB, lathe(bushProfile(L.botBush.z[0], false)), M(pBotB, C.bush, { roughness: 0.6 }));
const pTube = part(14, 'Lower tube (print 2)', C.petg, [0, 0, 0], [tube.flange.r - 6, 0, -2], { cut: true,
  note: `PETG, bedded in thickened epoxy through the bottom ply and channel floor. Ø${2 * tube.flange.r} flange flush with the floor top, spigot locates in the box.` });
{
  const T = tube, fl = -L.p.fl, prof = [[T.cb.r, fl], [T.r, fl]];
  for (const z of T.ribs) prof.push([T.r, z - 1.5], [T.r + 2.5, z - 1.5], [T.r + 2.5, z + 1.5], [T.r, z + 1.5]);
  prof.push([T.r, -T.flange.t], [T.flange.r, -T.flange.t], [T.flange.r, 0], [T.spigot.r, 0], [T.spigot.r, T.spigot.z[1]], [T.bore.r, T.spigot.z[1]], [T.bore.r, T.seat.z[1]], [T.seat.r, T.seat.z[1]], [T.seat.r, T.seat.z[0]], [T.cb.r, T.cb.z[1]], [T.cb.r, fl]);
  add(pTube, lathe(prof), M(pTube, C.petg, { roughness: 0.7 }));
}
const pDbl = part(15, 'G10 doubler 3 mm', C.g10, [0, 0, 0], [L.doubler.x[1], -L.doubler.y, L.doubler.z[1]], { cut: true,
  note: `${L.doubler.x[1] - L.doubler.x[0]} × ${2 * L.doubler.y} × ${L.doubler.t} mm, bonded on top of the bottom ply around the tube. Stops short of the tow strap.` });
{
  const s = new THREE.Shape(); rr(L.doubler.x[0], L.doubler.x[1], -L.doubler.y, L.doubler.y, 2, s);
  s.holes.push(hole(0, 0, L.doubler.hole));
  add(pDbl, ext(s, L.doubler.z[0], L.doubler.z[1]), M(pDbl, C.g10, { roughness: 0.6 }));
}

// 16 Blade + bolts (rotate)
const pBlade = part(16, 'Rudder blade (printed) + 2× M6 A4', C.blade, [0, 0, -310], [blade.te + 20, 0, (blade.z[0] + blade.z[1]) / 2], { spin: 'rudder',
  note: `${blade.chord} chord × ${blade.depth} deep, 16 mm root in the fork, notch around the stock end, 2× M6 through the fork.` });
{
  const c = blade.chord, tt = 16 / c, n = 28, sh = new THREE.Shape();
  const yt = (u) => 5 * tt * c * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
  for (let i = 0; i <= n; i++) { const u = (1 - Math.cos((Math.PI * i) / n)) / 2; i ? sh.lineTo(blade.le - u * c, yt(u)) : sh.moveTo(blade.le, 0); }
  for (let i = n - 1; i > 0; i--) { const u = (1 - Math.cos((Math.PI * i) / n)) / 2; sh.lineTo(blade.le - u * c, -yt(u)); }
  add(pBlade, ext(sh, blade.z[0], blade.z[1], 4), M(pBlade, C.blade, { roughness: 0.55 }));
}
const pBladeB = part(16, '', C.steel, [0, 70, -200], null, { spin: 'rudder' });
pBladeB.alias = pBlade;
for (const bx of fork.bolts) {
  const z = (fork.z[0] + fork.z[1]) / 2, y = fork.gapW / 2 + fork.t;
  add(pBladeB, between(3, [bx, -y - 1, z], [bx, y + 1, z], 16), metal(pBladeB));
  add(pBladeB, between(5, [bx, y, z], [bx, y + 4, z], 6), metal(pBladeB));
  add(pBladeB, between(5, [bx, -y - 5, z], [bx, -y, z], 6), metal(pBladeB));
}

// 17 Hold-down bolts + potted inserts
const pHold = part(17, 'Hold-down 4× M6 × 30 A4 + bonded washers', C.steel, [0, 0, 190], [L.holdDown[3][0], L.holdDown[3][1], box.base + 8], {
  note: 'Through the box floor into epoxy-potted M6 inserts in the channel floor. Bonded (Dowty) washers keep the box sealed.' });
for (const [x, y] of L.holdDown) {
  add(pHold, cylG(L.washerR, box.base, box.base + 2, x, y, 24), M(pHold, '#3b3f45', { roughness: 0.6 }));
  add(pHold, hexG(5.2, box.base + 2, box.base + 6, x, y), metal(pHold));
  add(pHold, cylG(3, box.base + 2 - 30, box.base + 2, x, y, 12), metal(pHold));
  add(pHold, cylG(4.5, -28, -6, x, y, 16), M(pHold, C.brass, { metalness: 0.8, roughness: 0.35 }));
}

// 18 IP68 gland + lead to the VESC box
const pGland = part(18, `IP68 ${L.gland.size} cable gland`, '#2f3742', [0, 70, 110], [L.gland.x, box.y + 18, L.gland.z + 10], { note: `On the starboard wall, ${-L.gland.x} mm aft of the stock. Servo lead out to the BEC in the VESC box.` });
{
  const mt = M(pGland, '#2f3742', { roughness: 0.5 }), { x, z } = L.gland, y = box.y;
  add(pGland, between(9.5, [x, box.inner.y - 4, z], [x, box.inner.y, z], 6), mt);
  add(pGland, between(9.5, [x, y, z], [x, y + 6, z], 6), mt);
  add(pGland, between(7.5, [x, y + 6, z], [x, y + 16, z], 20), mt);
  const vb = m.vesc, vx = vb.x0 - p.rudderX;
  const lead = new THREE.CatmullRomCurve3([[x, y + 16, z], [x, y + 30, z], [vx - 25, y + 34, z + 5], [vx, y + 34, z + 5]].map((v) => new THREE.Vector3(...v)));
  add(pGland, new THREE.TubeGeometry(lead, 30, 2.6, 8, false), M(pGland, '#111', { roughness: 0.8 }));
}

// 19 Rubber stop pads
const pPads = part(19, 'Rubber stop pads, 3 mm', C.rubber, [0, 0, 140], [post.r[1] * Math.cos(rad(-90 + post.face)), post.r[1] * Math.sin(rad(-90 + post.face)) - 4, post.z[1] + 3], { cut: true,
  note: `Glued on the faces of the two printed posts. The tiller tail hits them at ±${L.stopDeg}° rudder.` });
{
  const padDeg = (post.pad / 26) * (180 / Math.PI), f1 = -90 + post.face, f2 = -90 - post.face;
  for (const [a0, a1] of [[f1, f1 + padDeg], [f2 - padDeg, f2]]) add(pPads, ext(sector(post.r[0], post.r[1], a0, a1), 66, post.z[1], 6), M(pPads, C.rubber, { roughness: 0.9 }));
}

// ---------- hull context (not numbered) ----------
const ctx = new THREE.Group();
root.add(ctx);
const ctxMats = [];
const ghost = (color, opacity, o = {}) => { const mt = new THREE.MeshStandardMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, roughness: 0.8, ...o }); ctxMats.push(mt); return mt; };
const X0 = -Math.min(p.rudderX, 150), X1 = 250, cw = p.channelW / 2, wallH = deckZ(p, p.rudderX) - p.floor, fl = -p.floor;
{
  const slab = new THREE.Shape(); rr(X0, X1, -cw, cw, 0.5, slab);
  slab.holes.push(hole(0, 0, tube.r + 0.5));
  ctx.add(new THREE.Mesh(ext(slab, fl + p.plateT, 0, 24), ghost(C.xps, 0.16)));
  for (const s of [-1, 1]) ctx.add(new THREE.Mesh(boxG(X0, X1, s > 0 ? cw : -cw - 45, s > 0 ? cw + 45 : -cw, fl + p.plateT, wallH), ghost(C.xps, 0.1)));
  const ply = new THREE.Shape(); rr(X0, Math.min(X1, p.plateLen - p.rudderX), -p.plateW / 2, p.plateW / 2, 0.5, ply);
  ply.holes.push(hole(0, 0, L.doubler.hole));
  ctx.add(new THREE.Mesh(ext(ply, fl, fl + p.plateT, 24), ghost(C.ply, 0.55)));
  ctx.add(new THREE.Mesh(boxG(X0, L.tow, -p.towW / 2, p.towW / 2, fl + p.plateT, fl + p.plateT + p.towT), ghost(C.steel, 0.6, { metalness: 0.6 })));
  const vb = m.vesc, vbm = new THREE.Mesh(boxG(vb.x0 - p.rudderX, Math.min(X1, vb.x1 - p.rudderX), vb.y0, vb.y1, 0, p.vescH), ghost(C.vesc, 0.14));
  ctx.add(vbm);
  const hd = m.handles.mid, hx = hd.x[0] - p.rudderX;
  if (hd.onFloor && hx < X1) ctx.add(new THREE.Mesh(boxG(hx, hx + m.handles.foot, -12, 12, 0, hd.top - hd.z0), ghost(C.handle, 0.3)));
  for (const mt of ctxMats) mt.clippingPlanes = [];
}
const ctxLabels = [];
const tag = (text, color, pos) => { const d = document.createElement('div'); d.className = 'ctx-lbl'; d.textContent = text; d.style.color = color; const o = new CSS2DObject(d); o.position.set(...pos); ctx.add(o); ctxLabels.push(o); };
tag('XPS channel floor', '#9cc3ee', [X1 - 70, -cw + 30, -10]);
tag('Bottom ply', C.ply, [X0 + 40, -p.plateW / 2 + 10, fl - 6]);
tag('Tow backing', '#c4ccd6', [(X0 + L.tow) / 2, 0, fl + p.plateT + p.towT + 6]);
tag('VESC box', C.vesc, [Math.min(X1, m.vesc.x1 - p.rudderX) - 40, m.vesc.y1 - 20, p.vescH + 10]);
tag('Mid handle foot', C.handle, [m.handles.mid.x[0] - p.rudderX + 12, 0, 75]);
tag('Transom', '#9cc3ee', [X0, Math.min(cw - 40, 110), wallH - 20]);

// ---------- labels ----------
const dark = (hex) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b < 0.1; };
const allParts = PARTS.filter((P) => P.anchor);
for (const P of allParts) {
  const d = document.createElement('div');
  d.className = dark(P.color) ? 'num dk' : 'num';
  d.textContent = P.n;
  d.style.setProperty('--c', P.color);
  d.addEventListener('pointerenter', () => hover(P));
  d.addEventListener('pointerleave', () => hover(null));
  const o = new CSS2DObject(d);
  o.position.set(...P.anchor);
  P.outer.add(o);
  P.label = o;
}

// ---------- state ----------
const state = { e: 0, servo: 0, lid: false, hull: true, blade: true, labels: true, section: false, seeThrough: false };
const sMin = servoFor(L, -L.stopDeg), sMax = servoFor(L, L.stopDeg), endPt = Math.round(Math.min(-servoFor(L, -35), servoFor(L, 35)));

function apply() {
  const e = state.e;
  for (const P of PARTS) {
    P.outer.position.set(P.ex[0] * e * 0.75, P.ex[1] * e * 0.75, P.ex[2] * e * 0.75);
    const cutOn = state.section && P.cut;
    for (const mt of P.mats) { mt.clippingPlanes = cutOn ? [section] : []; }
  }
  for (const mt of ctxMats) mt.clippingPlanes = state.section ? [section] : [];
  pLid.outer.visible = state.lid; pLidS.outer.visible = state.lid;
  pBlade.outer.visible = state.blade; pBladeB.outer.visible = state.blade; pStock.outer.visible = true;
  ctx.visible = state.hull;
  for (const o of ctxLabels) o.visible = state.hull && state.labels;
  for (const P of allParts) P.label.visible = state.labels && P.outer.visible;
  for (const mt of pBox.mats) { mt.transparent = state.seeThrough; mt.opacity = state.seeThrough ? 0.28 : 1; mt.depthWrite = !state.seeThrough; mt.needsUpdate = true; }
  steer();
}

function steer() {
  const k = linkage(L, state.servo);
  if (!k) return;
  for (const P of PARTS) if (P.spin) P.inner.rotation.z = rad(P.spin === 'servo' ? state.servo : k.rudderDeg);
  buildLink(k.H, k.T);
  document.getElementById('steer-out').innerHTML = `Servo <b>${state.servo > 0 ? '+' : ''}${f0(state.servo)}°</b> → rudder <b>${k.rudderDeg > 0 ? '+' : ''}${f0(k.rudderDeg)}°</b> · leverage ${k.ratio.toFixed(2)}:1`;
}

// ---------- camera ----------
const VIEWS = { persp: [-0.55, -0.66, 0.52], top: [0, -0.12, 1], section: [0, -1, 0.1], under: [-0.4, -0.6, -0.55] };
let view = 'persp';
function frame(dirArr = VIEWS[view], instant = true) {
  const bb = new THREE.Box3();
  for (const P of PARTS) if (P.outer.visible && !(view === 'section' && P.n === 16)) bb.expandByObject(P.outer);
  const c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
  const dir = new THREE.Vector3(...dirArr).normalize();
  // Fit the projected box corners (perspective-aware), with a margin.
  const tv = Math.tan(rad(camera.fov) / 2) * 0.86, th = tv * camera.aspect;
  const u = new THREE.Vector3().crossVectors(camera.up, dir).normalize(), v = new THREE.Vector3().crossVectors(dir, u);
  let dist = 50;
  for (let i = 0; i < 8; i++) {
    const q = new THREE.Vector3(i & 1 ? s.x / 2 : -s.x / 2, i & 2 ? s.y / 2 : -s.y / 2, i & 4 ? s.z / 2 : -s.z / 2);
    const d = q.dot(dir);
    dist = Math.max(dist, Math.abs(q.dot(u)) / th + d, Math.abs(q.dot(v)) / tv + d);
  }
  controls.target.copy(c);
  camera.position.copy(c).addScaledVector(dir, dist);
  if (instant) controls.update();
}
function setView(v) {
  view = v;
  state.section = v === 'section';
  if (v === 'section') state.lid = false;
  if (v === 'top') state.lid = false;
  syncUI();
  apply();
  frame();
}

// ---------- hover ----------
const tip = document.getElementById('tip');
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let hot = null;
function hover(P) {
  P = P?.alias || P;
  if (hot === P) return;
  for (const Q of PARTS) {
    const on = P && (Q === P || Q.alias === P);
    for (const mt of Q.mats) mt.emissive.set(on ? '#3a6fb0' : '#000000');
  }
  for (const li of document.querySelectorAll('#plist li')) li.classList.toggle('hot', !!P && +li.dataset.n === P.n);
  hot = P;
  if (!P) tip.style.display = 'none';
}
renderer.domElement.addEventListener('pointermove', (ev) => {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(meshes.filter((o) => o.visible), false).find((h) => {
    const P = h.object.userData.part;
    if (!P.outer.visible) return false;
    return !(state.section && P.cut && h.point.y - P.outer.position.y < 0);
  });
  const P = hit ? hit.object.userData.part.alias || hit.object.userData.part : null;
  hover(P);
  if (P) {
    tip.style.display = 'block';
    tip.style.left = `${ev.clientX - r.left + 14}px`;
    tip.style.top = `${ev.clientY - r.top + 12}px`;
    tip.innerHTML = `<b>${P.n} · ${P.name}</b><br>${P.note}`;
  }
});
renderer.domElement.addEventListener('pointerleave', () => hover(null));

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
const ex = $('explode'), sv = $('servo');
sv.min = Math.ceil(sMin); sv.max = Math.floor(sMax);
ex.addEventListener('input', () => { state.e = ex.value / 100; apply(); });
ex.addEventListener('change', () => frame(camera.position.clone().sub(controls.target).toArray()));
sv.addEventListener('input', () => { state.servo = +sv.value; steer(); });
for (const b of document.querySelectorAll('[data-servo]')) b.addEventListener('click', () => { state.servo = b.dataset.servo === 'L' ? -endPt : b.dataset.servo === 'R' ? endPt : 0; sv.value = state.servo; steer(); });
for (const b of document.querySelectorAll('[data-explode]')) b.addEventListener('click', () => { state.e = +b.dataset.explode; ex.value = state.e * 100; apply(); frame(camera.position.clone().sub(controls.target).toArray()); });
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => setView(b.dataset.view));
const toggles = { lid: 't-lid', seeThrough: 't-see', hull: 't-hull', blade: 't-blade', labels: 't-labels', section: 't-section' };
for (const [k, id] of Object.entries(toggles)) $(id).addEventListener('change', (ev) => { state[k] = ev.target.checked; apply(); });
function syncUI() {
  for (const [k, id] of Object.entries(toggles)) $(id).checked = state[k];
  for (const b of document.querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === view);
}

// ---------- side panel content ----------
const plist = $('plist');
plist.innerHTML = PARTS.filter((P) => P.name).map((P) => `<li data-n="${P.n}"><span class="num${dark(P.color) ? ' dk' : ''}" style="--c:${P.color}">${P.n}</span><span><b>${P.name}</b><small>${P.note}</small></span></li>`).join('');
for (const li of plist.querySelectorAll('li')) {
  const P = PARTS.find((Q) => Q.n === +li.dataset.n && Q.name);
  li.addEventListener('pointerenter', () => hover(P));
  li.addEventListener('pointerleave', () => hover(null));
}

const T = trunk, d2 = (r) => f0(2 * r);
const towerTop = servo.earZ[0];
$('dims').innerHTML = [
  ['Box outside', `${box.x1 - box.x0} × ${2 * box.y} × ${box.h} + ${box.lid} lid, R${box.r}`],
  ['Walls / floor', `${box.wall} / ${box.base} mm`],
  ['Position', `X ${L.p.rx + box.x0}–${L.p.rx + box.x1}, Y ±${box.y}`],
  ['Upper trunk', `Ø${2 * T.r}, top ${T.top} above floor`],
  ['Spigot socket (under)', `Ø${d2(T.socket.r)} × ${T.socket.z[1]} deep`],
  ['Stock bore', `Ø${d2(T.bore.r)}`],
  ['Top bushing seat', `Ø${d2(T.seat.r)} × ${T.seat.z[1] - T.seat.z[0]}, flange Ø${d2(T.cb.r)} × 1`],
  ['Lip-seal pocket', `Ø${d2(T.pocket.r)} × ${T.pocket.z[1] - T.pocket.z[0]} deep`],
  ['Servo shaft', `${-servo.shaft.x} aft, ${servo.shaft.y} stbd of the stock`],
  ['Tower top (ear seat)', `${f0(towerTop)} above floor`],
  ['Horn / tiller face', `${f0(hornZ[0])} above floor`],
  ['Stop posts', `r ${post.r[0]}–${post.r[1]}, faces ±${f0(post.face)}° from the tail`],
  ['Rim', `ledge ${box.ledge} wide, groove ${box.gasket.groove[0]} × ${box.gasket.groove[1]}, 4× M4 inserts`],
  ['Hold-down', L.holdDown.filter(([, y]) => y > 0).map(([x, y]) => `(${x}, ±${y})`).join(' ') + ' M6'],
  ['Gland', `${L.gland.size}, stbd wall, x ${L.gland.x}, ${L.gland.z} up`],
  ['Lower tube', `Ø${2 * tube.r} × ${L.p.fl} + ${tube.spigot.z[1]} spigot, flange Ø${2 * tube.flange.r} × ${tube.flange.t}`],
  ['Doubler', `G10 ${L.doubler.x[1] - L.doubler.x[0]} × ${2 * L.doubler.y} × ${L.doubler.t}, X ${L.p.rx + L.doubler.x[0]}–${L.p.rx + L.doubler.x[1]}`],
  ['Stock', `Ø${L.p.sd} × ≈${Math.round(stock.len)}, cross-hole ${f0(stock.z[1] - tiller.cross.z)} below the top`],
  ['Blade gap', '3 mm under the hull'],
].map(([k, v]) => `<div>${k}</div><div><b>${v}</b></div>`).join('');

const rows = [-sMax, -endPt, -30, 0, 30, endPt, sMax].map((s, i) => (i === 0 ? sMin : s));
$('link').innerHTML = `<tr><th>Servo</th><th>Rudder</th><th>Leverage</th><th></th></tr>` + rows.map((s) => {
  const k = linkage(L, s), tag = Math.abs(Math.abs(k.rudderDeg) - L.stopDeg) < 0.3 ? 'stop' : Math.abs(s) === endPt ? 'end point' : '';
  return `<tr><td>${s > 0 ? '+' : ''}${f0(s)}°</td><td>${k.rudderDeg > 0 ? '+' : ''}${f0(k.rudderDeg)}°</td><td>${k.ratio.toFixed(2)}:1</td><td><small>${tag}</small></td></tr>`;
}).join('');
$('link-note').innerHTML = `Horn ${horn.len} mm, tiller arm ${tiller.arm} mm (1.4×), rod ${f0(L.rod.c)} mm. Set the servo end points to <b>±${endPt}°</b> (±35° rudder). The stops catch the tail at ±${L.stopDeg}°, before the horn gets near dead-centre. If your horn hole is at another radius R, make the tiller arm 1.4 × R.`;

const sec = partsList(p, m).flatMap((s) => s.rows);
const want = ['servo', 'horn', 'rod-ends', 'pushrod', 'tiller', 'stock', 'fork', 'bushings', 'seal', 'servo-box', 'box-hw', 'trunk', 'doubler', 'blades', 'sealant', 'filament'];
const sek = (r) => (r.sek[1] ? `${r.sek[0]}–${r.sek[1]}` : '–');
$('order').innerHTML = want.map((id) => sec.find((r) => r.id === id)).filter(Boolean)
  .map((r) => `<tr><td>${r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${r.item}</a>` : r.item} <span class="st st-${r.status}">${STATUS[r.status] || r.status}</span>${r.where && !r.url ? ` <small>${r.where}</small>` : ''}</td><td>${r.qty}</td><td>${sek(r)}</td></tr>`).join('');

// ---------- loop ----------
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h);
  css.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(() => { resize(); }).observe(host);
resize();
syncUI();
apply();
frame();
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  css.render(scene, camera);
});
window.servoBox = { state, apply, frame, setView, L, camera, controls, PARTS, THREE };
