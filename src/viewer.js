import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { section, sampleXs, bottomZ, deckZ, topHalf, bottomHalf, notched, jetAt, batteryCase, towBolts, towEye, riderPose, clamp, cassettePocket } from './geom.js';
import { servoBoxLayout, servoBoxSpan } from './servobox.js';

export const LAYERS = [
  { key: 'edges', label: 'Hull edges & 50 mm layers', color: '#c9d4e0', on: true },
  { key: 'plate', label: 'Bottom plate', color: '#d6a35c', on: true },
  { key: 'tracks', label: 'T-tracks', color: '#b8c2cc', on: true },
  { key: 'box', label: 'Battery case (removable)', color: '#8f86ff', on: true },
  { key: 'vesc', label: 'VESC box, DC plugs & leads', color: '#2dd4bf', on: true },
  { key: 'pod', label: 'Motor pod + prop', color: '#ffd60a', on: true },
  { key: 'mast', label: 'Motor mast, fairing & top ply', color: '#7ec8ff', on: true },
  { key: 'jet', label: 'Prop jet (cone, approx.)', color: '#4fd1ff', on: true },
  { key: 'rudder', label: 'Rudder, stock & servo box', color: '#ff4fd8', on: true },
  { key: 'tow', label: 'Tow eye & backing', color: '#e8eef5', on: true },
  { key: 'handles', label: 'Carry handles', color: '#7ee081', on: true },
  { key: 'water', label: 'Water surface (selected state)', color: '#3c8dff', on: true },
  { key: 'rope', label: 'Tow rope & rider', color: '#ffb347', on: true },
  { key: 'labels', label: 'Labels', color: '#8794a4', on: true },
];

export const STATES = { rest: 'At rest', take: 'Takeoff', foil: 'Foiling' };

export const VIEWS = {
  persp: { label: 'Perspective', dir: [-0.9, 0.75, 1.15] },
  bow: { label: 'Bow ¾', dir: [1.1, 0.45, 0.9] },
  under: { label: 'Under ¾', dir: [-0.8, -0.55, 1.0] },
  wake: { label: 'Wake', dir: [-0.75, 1.0, 0.75], dist: 5200, aft: 1500 },
  side: { label: 'Side', ortho: true, pos: [0, 0, 4000], up: [0, 1, 0] },
  tow: { label: 'Tow', ortho: true, pos: [0, 0, 4000], up: [0, 1, 0], wide: true },
  top: { label: 'Top', ortho: true, pos: [0, 4000, 0.001], up: [0, 0, -1] },
  bottom: { label: 'Bottom', ortho: true, pos: [0, -4000, 0.001], up: [0, 0, 1] },
  front: { label: 'Front', ortho: true, pos: [4000, 0, 0], up: [0, 1, 0] },
  rear: { label: 'Rear', ortho: true, pos: [-4000, 0, 0], up: [0, 1, 0] },
};

const LABELLED = ['box', 'vesc', 'pod', 'mast', 'rudder', 'tow', 'handles', 'water', 'rope'];
const Z_OFF = -80;
const HULL_TO_WORLD = (L) => new THREE.Matrix4().set(1, 0, 0, -L / 2 + 80, 0, 0, 1, Z_OFF, 0, 1, 0, 0, 0, 0, 0, 1);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });

function label(text, color, pos) {
  const div = document.createElement('div');
  div.className = 'lbl';
  div.style.color = color;
  div.textContent = text;
  const o = new CSS2DObject(div);
  o.position.set(...pos);
  return o;
}

export class Viewer {
  constructor(el) {
    this.el = el;
    this.vis = Object.fromEntries(LAYERS.map((l) => [l.key, l.on]));
    this.display = 'solid';
    this.view = 'persp';
    this.state = 'rest';
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(r.domElement);
    this.css = new CSS2DRenderer();
    Object.assign(this.css.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    el.appendChild(this.css.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1a2029');
    this.scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x3a4350, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(-500, 1800, 900);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(900, -600, -700);
    this.scene.add(fill);

    this.persp = new THREE.PerspectiveCamera(30, 1, 10, 50000);
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);
    this.camera = this.persp;
    this.controls = new OrbitControls(this.persp, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.addEventListener('change', () => this.request());

    this.root = new THREE.Group();
    this.root.matrixAutoUpdate = false;
    this.scene.add(this.root);
    this.groups = {};
    for (const k of ['hull', ...LAYERS.map((l) => l.key)]) this.root.add((this.groups[k] = new THREE.Group()));

    this.grid = new THREE.GridHelper(3000, 30, 0x4a5563, 0x2a323d);
    this.scene.add(this.grid);

    const po = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
    this.mats = {
      solid: mat('#e9edf1', { roughness: 0.75, ...po }),
      xray: mat('#cfe0f5', { transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    };
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
  }

  request() {
    if (this.pending) return;
    this.pending = true;
    requestAnimationFrame(() => {
      this.pending = false;
      if (this.controls.enabled) this.controls.update();
      this.grid.visible = this.state === 'rest' && this.camera.position.y > this.grid.position.y + 1;
      this.renderer.render(this.scene, this.camera);
      this.css.render(this.scene, this.camera);
      if (this.controls.enabled && this.controls.enableDamping && this.camera === this.persp) {
        // keep damping going until it settles
        const p = this.persp.position, last = this.lastPos;
        if (!last || p.distanceToSquared(last) > 0.01) { this.lastPos = p.clone(); this.request(); }
      }
    });
  }

  resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.css.setSize(w, h);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    if (this.camera === this.ortho) this.fitOrtho();
    this.request();
  }

  fitOrtho() {
    const v = VIEWS[this.view], w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, b = v.wide ? this.wideBounds : this.bounds;
    if (!b) return;
    const size = new THREE.Vector3();
    b.getSize(size);
    let fw, fh;
    if (this.view === 'side' || v.wide) { fw = size.x; fh = size.y; }
    else if (this.view === 'top' || this.view === 'bottom') { fw = size.x; fh = size.z; }
    else { fw = size.z; fh = size.y; }
    const s = Math.max((fw * 1.12) / w, (fh * 1.25) / h);
    const c = new THREE.Vector3();
    b.getCenter(c);
    Object.assign(this.ortho, { left: (-w / 2) * s, right: (w / 2) * s, top: (h / 2) * s, bottom: (-h / 2) * s });
    this.ortho.position.set(c.x + v.pos[0], c.y + v.pos[1], c.z + v.pos[2]);
    this.ortho.up.set(...v.up);
    this.ortho.lookAt(c);
    this.ortho.updateProjectionMatrix();
  }

  setView(name) {
    this.view = name;
    const v = VIEWS[name];
    this.labelVis(this.vis.labels);
    if (v.ortho) {
      this.camera = this.ortho;
      this.controls.enabled = false;
      this.fitOrtho();
    } else {
      this.camera = this.persp;
      this.controls.enabled = true;
      const c = new THREE.Vector3();
      this.bounds.getCenter(c);
      c.x -= v.aft || 0;
      const d = new THREE.Vector3(...v.dir).normalize();
      this.persp.position.copy(c).addScaledVector(d, v.dist || 3100);
      this.persp.up.set(0, 1, 0);
      this.controls.target.copy(c);
      this.lastPos = null;
    }
    this.request();
  }

  setDisplay(mode) {
    this.display = mode;
    if (this.hullMesh) this.hullMesh.material = this.mats[mode];
    if (this.lastBuild) this.build(...this.lastBuild);
    this.request();
  }

  setLayer(key, on) {
    this.vis[key] = on;
    this.groups[key].visible = on;
    this.request();
  }

  setState(state) {
    this.state = state;
    if (this.lastBuild) this.build(...this.lastBuild);
  }

  clear() {
    for (const g of Object.values(this.groups)) {
      g.traverse((o) => {
        o.geometry?.dispose();
        if (o.isCSS2DObject) o.element.remove();
      });
      g.clear();
    }
  }

  line(group, pts, color, opts = {}) {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
    const m = new THREE.LineBasicMaterial({ color, transparent: !!opts.opacity, opacity: opts.opacity ?? 1, depthTest: opts.depthTest ?? true });
    const l = new THREE.Line(g, m);
    if (opts.order) l.renderOrder = opts.order;
    group.add(l);
    return l;
  }

  box(group, [x0, x1], [y0, y1], [z0, z1], material) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(m);
    return m;
  }

  // Box with rounded vertical corners (rPlan) and rounded top/bottom edges (rEdge), smooth shaded.
  rbox(group, [x0, x1], [y0, y1], [z0, z1], rPlan, rEdge, material) {
    const w = x1 - x0, d = y1 - y0, h = z1 - z0;
    const e = Math.max(0, Math.min(rEdge, h / 2 - 0.05, w / 2 - 1, d / 2 - 1));
    const iw = w - 2 * e, id = d - 2 * e;
    const r = Math.max(0.5, Math.min(rPlan - e, iw / 2 - 0.05, id / 2 - 0.05));
    const ax = -iw / 2, ay = -id / 2, sh = new THREE.Shape();
    sh.moveTo(ax + r, ay);
    sh.lineTo(ax + iw - r, ay);
    sh.absarc(ax + iw - r, ay + r, r, -Math.PI / 2, 0);
    sh.lineTo(ax + iw, ay + id - r);
    sh.absarc(ax + iw - r, ay + id - r, r, 0, Math.PI / 2);
    sh.lineTo(ax + r, ay + id);
    sh.absarc(ax + r, ay + id - r, r, Math.PI / 2, Math.PI);
    sh.lineTo(ax, ay + r);
    sh.absarc(ax + r, ay + r, r, Math.PI, 1.5 * Math.PI);
    let g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.05, h - 2 * e), bevelEnabled: e > 0, bevelThickness: e, bevelSize: e, bevelSegments: 5, curveSegments: 8 });
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g, 1e-3);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z0 + e);
    group.add(m);
    return m;
  }

  // Cylinder along hull X from x0 to x1 centred at (y, z)
  cylX(group, x0, x1, r, y, z, material, r2 = r) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, x1 - x0, 32), material);
    m.rotation.z = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, z);
    group.add(m);
    return m;
  }

  cylZ(group, z0, z1, r, x, y, material) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 24), material);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, (z0 + z1) / 2);
    group.add(m);
    return m;
  }

  // Capsule from a to b (points in the group's frame)
  seg(group, a, b, r, material) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(1, len), 4, 12), material);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    group.add(m);
    return m;
  }

  // Grab handle: bent bar (radius r) from foot to foot. P(u, z) maps the handle axis coordinate u to a point.
  bentBar(group, P, s, z0, zb, r, material) {
    const V = (u, z) => new THREE.Vector3(...P(u, z)), rb = Math.min(16, zb - z0 - 1), cp = new THREE.CurvePath();
    cp.add(new THREE.LineCurve3(V(-s, z0), V(-s, zb - rb)));
    cp.add(new THREE.QuadraticBezierCurve3(V(-s, zb - rb), V(-s, zb), V(-s + rb, zb)));
    cp.add(new THREE.LineCurve3(V(-s + rb, zb), V(s - rb, zb)));
    cp.add(new THREE.QuadraticBezierCurve3(V(s - rb, zb), V(s, zb), V(s, zb - rb)));
    cp.add(new THREE.LineCurve3(V(s, zb - rb), V(s, z0)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(cp, 120, r, 14, false), material);
    group.add(m);
    return m;
  }

  addHull(model, material = this.mats[this.display]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(model.mesh.positions, 3));
    geo.setIndex(model.mesh.indices);
    geo.computeVertexNormals();
    this.hullMesh = new THREE.Mesh(geo, material);
    this.groups.hull.add(this.hullMesh);
  }

  addPod(p, propeller) {
    const pod = new THREE.Group();
    pod.position.set(p.propX, 0, -p.shaftDepth);
    pod.rotation.y = -p.thrustDeg * Math.PI / 180;
    this.groups.pod.add(pod);
    const podMat = mat('#2b2f36', { roughness: 0.5, metalness: 0.3 });
    const yellow = mat('#ffd60a', { roughness: 0.5 });
    const R = p.podD / 2;
    this.cylX(pod, 20, 20 + p.podLen, R, 0, 0, podMat);
    this.cylX(pod, 20 + p.podLen, 20 + p.podLen + 70, R, 0, 0, podMat, 6);
    this.cylX(pod, 0, 20, 14, 0, 0, podMat, R * 0.8);
    this.cylX(pod, -40, 0, 4, 0, 0, yellow, 18);
    const blades = propeller?.blades ?? 3;
    for (let i = 0; i < blades; i++) {
      const blade = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), yellow);
      blade.scale.set(5, p.propD * 0.2, p.propD / 4);
      const a = (i * 2 * Math.PI) / blades;
      blade.position.set(-12, Math.sin(a) * p.propD / 4 * 1.05, Math.cos(a) * p.propD / 4 * 1.05);
      blade.rotation.x = -a;
      if (propeller) blade.rotateZ(Math.atan2(propeller.propPitch, Math.PI * p.propD * 0.7));
      else blade.rotateY(0.5);
      pod.add(blade);
    }
    const disk = new THREE.Mesh(new THREE.RingGeometry(p.propD / 2 - 1.5, p.propD / 2, 48), new THREE.MeshBasicMaterial({ color: '#ffd60a', side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    disk.rotation.y = Math.PI / 2;
    disk.position.x = -12;
    pod.add(disk);
  }

  build(p, model, propeller) {
    const t0 = performance.now();
    this.lastBuild = [p, model, propeller];
    this.clear();
    // Running states: tilt the craft to its trim and sink it to its transom draft so the water stays level.
    const run = this.state !== 'rest' && model.tow ? model.tow[this.state] : null;
    const H2W = HULL_TO_WORLD(p.L);
    if (run) {
      const t = (run.tauDeg * Math.PI) / 180;
      H2W.multiply(new THREE.Matrix4().makeTranslation(0, 0, -run.d)).multiply(new THREE.Matrix4().makeRotationY(-t));
    }
    this.root.matrix.copy(H2W);
    this.root.matrixWorldNeedsUpdate = true;
    const G = this.groups;
    this.addHull(model);

    // ---- edges: longitudinal lines through every section corner + 50 mm layer contours ----
    const xs = sampleXs(p, 10);
    const Lc = Math.min(p.channelLen, p.L - 20);
    const edge = this.display === 'xray' ? '#9fb1c6' : '#3a4452';
    const runs = [];
    if (Lc > 0) runs.push(xs.filter((x) => x <= Lc).map((x) => section(p, x, true)));
    runs.push(xs.filter((x) => x >= Lc).map((x) => section(p, x, false)));
    const xray = this.display === 'xray';
    for (const run of runs) {
      const n = run[0].pts.length;
      for (let k = 0; k < n; k++) {
        // 0,1 = chines (bottom outline), 2 and n-1 = deck edge, others = channel corners
        const col = k < 2 ? '#00c8ff' : k === 2 || k === n - 1 ? (xray ? '#e9edf1' : '#2b333d') : '#ff9f0a';
        this.line(G.edges, run.map((s) => [s.x, ...s.pts[k]]), col);
      }
    }
    this.line(G.edges, xs.map((x) => [x, 0, bottomZ(p, x) - 0.3]), '#ff5a4f');
    const tr = section(p, 0);
    this.line(G.edges, [...tr.pts, tr.pts[0]].map(([y, z]) => [0, y, z]), edge);
    if (Lc > 0) {
      const s = section(p, Lc, true);
      this.line(G.edges, [[Lc, s.c, s.D], [Lc, s.c, s.fz], [Lc, -s.c, s.fz], [Lc, -s.c, s.D]], edge);
    }
    const layerCol = xray ? '#8796a8' : '#66717e';
    // layer joints at 50 mm (what the XPS stack looks like on the outside)
    for (let z = 50; z < p.thickness + p.deckDrop; z += 50) {
      for (const sgn of [1, -1]) {
        const pts = [];
        for (const x of xs) {
          const r = bottomZ(p, x), D = deckZ(p, x);
          if (z <= r || z >= D) { if (pts.length > 1) { this.line(G.edges, pts.splice(0), layerCol); } pts.length = 0; continue; }
          const b = bottomHalf(p, x), t = topHalf(p, x);
          pts.push([x, sgn * (b + ((t - b) * (z - r)) / (D - r)), z]);
        }
        if (pts.length > 1) this.line(G.edges, pts, layerCol);
      }
    }

    // ---- bottom plate (flush in the bottom) ----
    const wood = mat('#d6a35c', { roughness: 0.8 });
    this.box(G.plate, [0, p.plateLen], [-p.plateW / 2, p.plateW / 2], [-0.6, p.plateT], wood);

    // ---- channel floor items ----
    const fz = p.floor;
    const alu = mat('#b8c2cc', { metalness: 0.5, roughness: 0.4 });
    if (p.channelLen > 0) {
      for (const s of [1, -1]) {
        this.box(G.tracks, [p.trackFront - p.trackLen, p.trackFront], [s * p.trackSpacing / 2 - 9.5, s * p.trackSpacing / 2 + 9.5], [fz - 9.5, fz + 0.6], alu);
      }
    }
    // ---- battery case: rounded shell, lid rim at the seam, latches/handle/hasps on +Y, hinges on −Y ----
    const sc = batteryCase(p), bx0 = sc.x0, bz0 = sc.z0, mt0 = model.mast;
    const baseMat = mat('#5f58d6', { roughness: 0.55 }), lidMat = mat('#8f86ff', { roughness: 0.5 });
    const hw = mat('#2b2840', { roughness: 0.6 });
    // Base and lid overlap by the edge radius so the shell is continuous; the rim covers the seam.
    this.rbox(G.box, [sc.x0, sc.x1], [sc.yA, sc.yB], [sc.z0, sc.seam + sc.e], sc.r, sc.e, baseMat);
    this.rbox(G.box, [sc.x0, sc.x1], [sc.yA, sc.yB], [sc.seam - sc.e, sc.top], sc.r, sc.e, lidMat);
    this.rbox(G.box, [sc.x0 - 2.5, sc.x1 + 2.5], [sc.yA - 2.5, sc.yB + 2.5], [sc.seam - 4, sc.seam + 6], sc.r + 2.5, 2, lidMat);
    if (sc.x1 - sc.x0 > 120 && sc.yB - sc.yA > 120) this.rbox(G.box, [sc.x0 + 32, sc.x1 - 32], [sc.yA + 32, sc.yB - 32], [sc.top - 1, sc.top + 2.5], sc.r - 12, 1.5, lidMat);
    for (const [a, b] of sc.latches) this.rbox(G.box, [a, b], [sc.yB - 3, sc.yOut], sc.latchZ, 6, 3, hw);
    for (const [a, b] of sc.hasps) this.rbox(G.box, [a, b], [sc.yB - 2, sc.yOut - 3], sc.haspZ, 3, 2, hw);
    this.rbox(G.box, sc.handle, [sc.yB + 3, sc.yOut], sc.handleZ, 8, 5, hw);
    for (const xh of sc.handle) this.box(G.box, [xh - 8, xh + 8], [sc.yB - 1, sc.yB + 6], [sc.handleZ[0] - 4, sc.handleZ[1] + 4], hw);
    for (const [a, b] of sc.hinges) this.cylX(G.box, a, b, 6, sc.yA, sc.seam + 2, hw);
    // brackets: two rails on the T-tracks under the box
    if (p.bracket > 0.5) for (const s of [1, -1]) this.box(G.box, [bx0 + 25, sc.x1 - 25], [s * p.trackSpacing / 2 - 15, s * p.trackSpacing / 2 + 15], [fz + 0.6, bz0 + 1], alu);
    G.box.add(label(`${sc.name} battery (lifts out)`, '#b9b3ff', [sc.mid, 0, sc.top + 30]));

    // ---- VESC box, DC plugs in the case's aft wall, phase leads up from the mast duct ----
    const vb = model.vesc, teal = mat('#5f7f86', { metalness: 0.55, roughness: 0.4 });
    this.rbox(G.vesc, [vb.x0, vb.x1], [vb.y0, vb.y1], [vb.z0, vb.z1], 6, 3, teal);
    for (let x = vb.x0 + 20; x < vb.x1 - 15; x += 18) this.box(G.vesc, [x, x + 6], [vb.y0 + 10, vb.y1 - 10], [vb.z1, vb.z1 + 8], teal);
    const lead = mat('#1f2329', { roughness: 0.7 }), plugLen = Math.min(70, p.plugClear - 15);
    for (const pl of sc.plugs) {
      this.cylX(G.vesc, sc.x0 - plugLen, sc.x0 + 2, 13, pl.y, pl.z, mat(pl.pos ? '#ff7a1a' : '#202020', { roughness: 0.5 }));
      this.seg(G.vesc, [sc.x0 - plugLen, pl.y, pl.z], [vb.x1, clamp(pl.y, vb.y0 + 20, vb.y1 - 20), vb.z0 + p.vescH * 0.45], 6, lead);
    }
    const duct0 = cassettePocket(p).chanC;
    if (p.cableD > 0) this.seg(G.vesc, [duct0[0], duct0[1], mt0.top + 14], [clamp(mt0.ductX, vb.x0 + 20, vb.x1 - 20), vb.y0 > 0 ? vb.y0 + 15 : vb.y1 - 15, vb.z0 + p.vescH * 0.6], 7, lead);
    G.vesc.add(label('VESC box', '#5eead4', [(vb.x0 + vb.x1) / 2, vb.y1 + 30, vb.z1 + 20]));

    // ---- motor pod, strut, prop ----
    const th = (p.thrustDeg * Math.PI) / 180;
    this.addPod(p, propeller);

    // ---- motor mast: extrusion in a printed cassette in the mast well, NACA fairing below the hull, top ply + bolts ----
    const mt = model.mast, fr = mt.fairing, pr = mt.pr, wel = mt.well;
    // An angled test cassette turns the mast, fairing, pod and jet about the mast axis.
    const turnA = ((p.insertDeg || 0) * Math.PI) / 180, turn = new THREE.Group();
    for (const g of [turn, G.pod, G.jet]) {
      g.rotation.set(0, 0, turnA);
      g.position.set(mt.x * (1 - Math.cos(turnA)), -mt.x * Math.sin(turnA), 0);
    }
    G.mast.add(turn);
    const aluMast = mat('#c3ccd6', { metalness: 0.6, roughness: 0.35 });
    const extTop = mt.top - p.topPlateT;
    this.box(turn, [mt.x - pr.a / 2, mt.x + pr.a / 2], [-pr.b / 2, pr.b / 2], [mt.extBot, extTop], aluMast);
    if (mt.span > 1 && fr.ok) {
      const fs = new THREE.Shape();
      fr.outline.forEach(([x, y], i) => (i ? fs.lineTo(x, y) : fs.moveTo(x, y)));
      for (let i = fr.outline.length - 2; i > 0; i--) fs.lineTo(fr.outline[i][0], -fr.outline[i][1]);
      const fz0 = mt.podTop + p.podAdapterT, fh = Math.max(1, mt.bot - fz0);
      const fMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: fh, bevelEnabled: false, curveSegments: 4 }),
        mat('#7ec8ff', { transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide, roughness: 0.4 }));
      fMesh.position.z = fz0;
      fMesh.renderOrder = 3;
      turn.add(fMesh);
    }
    // cassette (fills the well) with its flange flush in the top ply rebate; the top ply is a frame around it
    const printMat = mat('#c084fc', { transparent: true, opacity: 0.45, depthWrite: false });
    const fx = [wel.x0 - wel.f, wel.x1 + wel.f], fy = [wel.y0 - wel.f, wel.y1 + wel.f];
    this.box(G.mast, [wel.x0, wel.x1], [wel.y0, wel.y1], [mt.bot, mt.top - wel.ft], printMat).renderOrder = 2;
    this.box(G.mast, fx, fy, [mt.top - wel.ft, mt.top + 0.9], printMat).renderOrder = 2;
    const frame = (o, i, z) => {
      this.box(G.mast, [o.x0, o.x1], [o.y0, i.y0], z, wood);
      this.box(G.mast, [o.x0, o.x1], [i.y1, o.y1], z, wood);
      this.box(G.mast, [o.x0, i.x0], [i.y0, i.y1], z, wood);
      this.box(G.mast, [i.x1, o.x1], [i.y0, i.y1], z, wood);
    };
    const flangeR = { x0: fx[0], x1: fx[1], y0: fy[0], y1: fy[1] }, cutR = { x0: wel.cx - wel.cutL / 2, x1: wel.cx + wel.cutL / 2, y0: -wel.cutW / 2, y1: wel.cutW / 2 };
    frame({ x0: mt.plate.x0, x1: mt.plate.x1, y0: -p.topPlateW / 2, y1: p.topPlateW / 2 }, flangeR, [mt.plate.z0, mt.plate.z1 + 0.8]);
    frame(flangeR, cutR, [mt.plate.z0, mt.plate.z1 - mt.rebate]);
    const steelB = mat('#e8eef5', { metalness: 0.7, roughness: 0.3 });
    for (const sx of [-1, 0, 1]) for (const sy of [-1, 1]) this.cylZ(G.mast, mt.top + 0.9, mt.top + 1.6, 4.5, wel.cx + sx * (wel.L / 2 + wel.f / 2), sy * (wel.W / 2 + wel.f / 2), steelB);
    this.box(turn, [mt.x - pr.a / 2 - 15, mt.x + pr.a / 2 + 15], [-pr.b / 2 - 15, pr.b / 2 + 15], [mt.podTop - 2, mt.podTop + p.podAdapterT], mat('#9b6ad6', { roughness: 0.6 }));
    const bores = pr.bores === 2 ? [mt.x - pr.a / 4, mt.x + pr.a / 4] : [mt.x];
    for (const bx of bores) this.cylZ(turn, mt.top + 0.9, mt.top + 2.5, 8, bx, 0, steelB);
    if (p.cableD > 0) this.cylZ(turn, mt.top, mt.top + 14, p.cableD / 2 + 5, mt.ductX, 0, mat('#2b2f36'));
    turn.add(label(`${p.mastProfile} mast · fairing ${Math.round(fr.c)}×${Math.round(fr.thick)}`, '#9fd6ff', [fr.le + 40, 80, mt.bot - mt.span / 2]));
    G.mast.add(label(`Mast well ${wel.L}×${wel.W} · ${p.insertDeg ? `${p.insertDeg}° test` : 'straight'} cassette`, '#d8b4fe', [wel.x1 + 30, -wel.W / 2 - 60, mt.top + 40]));
    G.pod.add(label(`Prop Ø${p.propD}${run ? ` · thrust ${(run.Tp / 9.81).toFixed(0)} kgf` : ''}`, '#ffd60a', [p.propX, p.propD / 2 + 40, -p.shaftDepth - p.propD / 2 - 25]));

    // ---- prop jet ----
    const rd = model.rudder;
    const jx0 = p.propX - 12, jetLen = jx0 + 200;
    const prof = [];
    for (let s = 0; s <= jetLen; s += 10) prof.push(new THREE.Vector2(jetAt(p, jx0 - s).r, s));
    const jet = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), new THREE.MeshBasicMaterial({ color: '#4fd1ff', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    jet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.cos(th), 0, -Math.sin(th)));
    jet.position.set(p.propX - 12, 0, -p.shaftDepth);
    G.jet.add(jet);
    const jetTop = (x) => { const j = jetAt(p, x); return [x, 0, j.z + j.r]; };
    this.line(G.jet, [-200, -100, 0, 100, 200, jx0].map(jetTop), '#4fd1ff');

    // ---- rudder ----
    const pink = mat('#ff4fd8', { roughness: 0.55 });
    const shape = new THREE.Shape();
    const c = p.rudderChord, tt = 0.12 * c, n = 24;
    const yt = (u) => 5 * tt * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
    for (let i = 0; i <= n; i++) { const u = (1 - Math.cos((Math.PI * i) / n)) / 2; i ? shape.lineTo(rd.le - u * c, yt(u)) : shape.moveTo(rd.le, 0); }
    for (let i = n - 1; i > 0; i--) { const u = (1 - Math.cos((Math.PI * i) / n)) / 2; shape.lineTo(rd.le - u * c, -yt(u)); }
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: p.rudderDepth, bevelEnabled: false, curveSegments: 4 }), pink);
    blade.name = 'rudder-blade';
    blade.geometry.translate(-p.rudderX, 0, 0);
    blade.position.x = p.rudderX;
    blade.position.z = rd.zBot;
    G.rudder.add(blade);
    const steel = mat('#cfd6dd', { metalness: 0.7, roughness: 0.3 });
    const sbl = servoBoxLayout(p), sbs = servoBoxSpan(p);
    this.cylZ(G.rudder, fz + sbl.stock.z[0], fz + sbl.stock.z[1], p.stockD / 2, p.rudderX, 0, steel);
    this.cylZ(G.rudder, fz, fz + sbl.trunk.top, sbl.trunk.r, p.rudderX, 0, mat('#3a3f47'));
    const sv = this.box(G.rudder, [sbs.x0, sbs.x1], [-sbs.y, sbs.y], [fz, fz + sbs.h], new THREE.MeshStandardMaterial({ color: '#ff4fd8', transparent: true, opacity: 0.22, depthWrite: false }));
    sv.renderOrder = 2;
    G.rudder.add(label('Sealed servo box', '#ff9ef0', [p.rudderX + 10, -95, fz + 130]));
    G.rudder.add(label(`Rudder ${p.rudderDepth} deep`, '#ff9ef0', [rd.te - 20, 90, rd.zBot - 22]));

    // The flush fitting is drawn on the transom face, not as a ring hanging behind it.
    const white = mat('#e8eef5', { metalness: 0.6, roughness: 0.35 });
    const tz0 = p.plateT, tz1 = p.plateT + p.towT, eye = towEye(p);
    this.box(G.tow, [-p.towBar, p.towMount], [-p.towW / 2, p.towW / 2], [tz0, tz1], white);
    if (p.towBar) {
      this.cylZ(G.tow, tz0, tz1, p.towW / 2, -p.towBar, 0, white);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(20, 5, 12, 32), white);
      ring.position.set(eye.x, 0, eye.z);
      G.tow.add(ring);
    } else {
      const face = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
      for (const [inner, outer, color] of [[0, 6, '#10202e'], [6, 9, '#b7c6d4'], [9, 10, '#374859']]) {
        const rim = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40), mat(color, face));
        rim.rotation.y = -Math.PI / 2;
        rim.position.set(eye.x, 0, eye.z);
        G.tow.add(rim);
      }
    }
    for (const bx of towBolts(p)) {
      this.cylZ(G.tow, -0.8, tz1 + 9, 4, bx, 0, steel);
      this.cylZ(G.tow, tz1, tz1 + 6, 7, bx, 0, steel);
    }
    G.tow.add(label(p.towBar ? `Extended tow eye · X ${eye.x}` : `Flush stern eyelet · X 0, Z ${eye.z}`, '#e8eef5', [eye.x, -80, tz1 + 70]));

    // ---- carry handles: bow across the deck, mid along the channel floor ----
    const hd = model.handles, green = mat('#7ee081', { roughness: 0.45 }), padMat = mat('#2f3a33');
    const s = p.handleGrip / 2 + hd.bar / 2, pad = hd.span - s;
    this.bentBar(G.handles, (u, z) => [hd.bow.x, u, z], s, hd.bow.z0, hd.bow.zb, hd.bar / 2, green);
    this.bentBar(G.handles, (u, z) => [hd.mid.xc + u, 0, z], s, hd.mid.z0, hd.mid.zb, hd.bar / 2, green);
    for (const u of [-s, s]) {
      this.rbox(G.handles, [hd.bow.x - 20, hd.bow.x + 20], [u - pad, u + pad], [hd.bow.z0 - 0.5, hd.bow.z0 + 6], 6, 2, padMat);
      this.rbox(G.handles, [hd.mid.xc + u - pad, hd.mid.xc + u + pad], [-20, 20], [hd.mid.z0 - 0.5, hd.mid.z0 + 6], 6, 2, padMat);
    }
    G.handles.add(label('Bow handle', '#7ee081', [hd.bow.x - 130, s + 90, hd.bow.top + 10]));
    G.handles.add(label('Mid handle', '#7ee081', [hd.mid.xc, 55, hd.mid.top + 25]));

    // ---- water: level plane at rest, or the running state (earth frame E, x fwd, z up from calm water) ----
    const fl = model.float, water = (o) => { o.renderOrder = 3; return o; };
    const waterMat = () => new THREE.MeshBasicMaterial({ color: '#3c8dff', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    let wl = null;
    if (run) {
      const t = (run.tauDeg * Math.PI) / 180, E = new THREE.Group();
      E.rotation.y = t;
      E.position.set(run.d * Math.sin(t), 0, run.d * Math.cos(t));
      G.water.add(E);
      const pose = riderPose(p, run, this.state), wk = run.wake;
      const x0 = pose.board[0] - 600, x1 = p.L + 600, yW = 1800;
      // finer mesh near the hull, coarser (field grid) in the far wake
      const axis = (a, b, f0, f1, fine, coarse) => {
        const v = [];
        for (let x = a; x < b - 1; x += x >= f0 - 1 && x < f1 ? fine : coarse) v.push(x);
        v.push(b);
        return v;
      };
      const ax = axis(x0, x1, -1500, p.L + 300, 25, 62.5), ay = axis(-yW, yW, -600, 600, 25, 62.5), na = ay.length;
      const sp = new Float32Array(ax.length * na * 3), col = new Float32Array(ax.length * na * 3), si = [];
      const c0 = new THREE.Color('#2f78d6'), cLo = new THREE.Color('#071a40'), cHi = new THREE.Color('#f2f9ff'), cc = new THREE.Color();
      ax.forEach((x, i) => ay.forEach((y, j) => {
        const q = (i * na + j) * 3, zz = wk.z(x, y), k = Math.max(-1, Math.min(1, zz / 35));
        sp[q] = x; sp[q + 1] = y; sp[q + 2] = zz;
        cc.copy(c0).lerp(k < 0 ? cLo : cHi, Math.abs(k) ** 0.8);
        col[q] = cc.r; col[q + 1] = cc.g; col[q + 2] = cc.b;
        if (i && j) { const a = (i - 1) * na + j - 1, b = a + na; si.push(a, b, a + 1, b, b + 1, a + 1); }
      }));
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      sg.setIndex(si);
      sg.computeVertexNormals();
      E.add(water(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }))));
      this.line(E, [[x0, 0, 0], [x1, 0, 0]], '#3c8dff', { opacity: 0.35 });
      this.line(E, wk.centre.filter(([x]) => x >= x0 && x <= x1).map(([x, zz]) => [x, 0, zz + 1]), '#bfe0ff', { opacity: 0.95, order: 4 });
      const f0 = (v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}`;
      E.add(label(`Transom hollow ${f0(wk.hollow.z)} mm`, '#7fb6ff', [wk.hollow.x, 420, wk.hollow.z]));
      E.add(label(`Stern wave ${f0(wk.crest.z)} mm`, '#d9ecff', [wk.crest.x, 420, wk.crest.z + 30]));
      // wetted planing bottom (from the transom to the spray root)
      const Lw = Math.min(run.Lw, p.L), n = Math.max(2, Math.ceil(Lw / 10)), pos = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const x = (Lw * i) / n, b = bottomHalf(p, x), z = bottomZ(p, x) - 0.8;
        pos.push(x, -b, z, x, b, z);
        if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      wg.setIndex(idx);
      G.water.add(water(new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: '#3c8dff', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }))));
      this.line(G.water, [-1, 1].map((sg) => [Lw, sg * bottomHalf(p, Lw), bottomZ(p, Lw) - 1]), '#7fb6ff');
      G.water.add(label(`Wetted ${run.Lw.toFixed(0)} · trim ${run.tauDeg.toFixed(1)}°`, '#7fb6ff', [Lw * 0.75, bottomHalf(p, Lw * 0.75) + 120, -40]));

      // ---- rope, handle bar and rider ----
      const R = new THREE.Group();
      R.rotation.y = t;
      R.position.copy(E.position);
      G.rope.add(R);
      const orange = mat('#ffb347', { roughness: 0.6 }), skin = mat('#c9a27e', { roughness: 0.8 });
      const suit = mat('#39424e', { roughness: 0.8 }), boardMat = mat('#f2f4f6', { roughness: 0.5 }), foilMat = mat('#2a2f36', { roughness: 0.4, metalness: 0.4 });
      const [ex, ez] = pose.eye, [hx, hz] = pose.hands;
      this.seg(R, [ex, 0, ez], [hx, 0, hz], 4, orange);
      this.seg(R, [hx, -160, hz], [hx, 160, hz], 13, orange);
      for (const sg of [-1, 1]) this.seg(R, [hx + 4, sg * 160, hz], [hx + 260, 0, hz + (ez - hz) * (260 / (ex - hx))], 3, orange);
      const [b0, b1, bz0, bz1] = pose.board;
      this.rbox(R, [b0, b1], [-260, 260], [bz0, bz1], 200, 25, boardMat);
      const [mx, mz0, mz1] = pose.mast;
      this.box(R, [mx - 60, mx + 60], [-8, 8], [mz0, mz1], foilMat);
      this.cylX(R, pose.fus[0], pose.fus[1], 13, 0, pose.fus[2], foilMat);
      this.rbox(R, [pose.wing[0], pose.wing[1]], [-pose.wing[2], pose.wing[2]], [pose.fus[2] - 8, pose.fus[2] + 8], 60, 6, foilMat);
      this.rbox(R, [pose.stab[0], pose.stab[1]], [-pose.stab[2], pose.stab[2]], [pose.fus[2] - 5, pose.fus[2] + 5], 30, 4, foilMat);
      pose.segs.forEach(([a, b, r], i) => this.seg(R, a, b, r, i >= pose.segs.length - 2 ? skin : suit));
      const hh = pose.head;
      const head = new THREE.Mesh(new THREE.SphereGeometry(hh[3], 20, 14), skin);
      head.position.set(hh[0], hh[1], hh[2]);
      R.add(head);
      const kg = (n) => (n / 9.81).toFixed(0);
      const mid = [(ex + hx) / 2, 0, (ez + hz) / 2 + 90];
      R.add(label(`Rope ${(p.ropeLen / 1000).toFixed(1)} m · pull ${kg(run.T)} kgf`, '#ffb347', mid));
      R.add(label(`${run.thetaDeg.toFixed(1)}° to water · ${run.keelDeg.toFixed(1)}° to keel`, '#ffb347', [ex - 520, 0, ez + 170 + (hz - ez) * 0.09]));
      R.add(label(`Hands ${hz.toFixed(0)} mm up`, '#ffb347', [hx + 150, 0, hz + 130]));
    } else if (fl && !fl.sinks) {
      const W = 1300, x0 = -400, x1 = p.L + 300;
      const wp = water(new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, W), waterMat()));
      wp.rotation.y = -Math.atan(fl.m);
      const xc = (x0 + x1) / 2;
      wp.position.set(xc, 0, fl.h + fl.m * xc);
      G.water.add(wp);
      wl = fl;
    }
    // waterline traced on the hull sides
    if (wl) {
      for (const sgn of [1, -1]) {
        const pts = [];
        for (const x of xs) {
          const zw = wl.h + wl.m * x, r = bottomZ(p, x), D = deckZ(p, x);
          if (zw <= r) { if (pts.length) break; continue; }
          const b = bottomHalf(p, x), t = topHalf(p, x);
          pts.push([x, sgn * (b + ((t - b) * Math.min(1, (zw - r) / (D - r))) + 0.5), zw]);
        }
        if (pts.length > 1) this.line(G.water, pts, '#3c8dff');
      }
    }

    // ---- labels ----
    G.labels.add(label('BOW', '#8794a4', [p.L + 60, 0, deckZ(p, p.L)]));
    if (notched(p, 0)) G.labels.add(label(`Channel ${p.channelLen} long, open aft`, '#ff9f0a', [60, p.channelW / 2 + 90, deckZ(p, 0) + 30]));
    G.labels.add(label(`Plate ${p.plateW} × ${p.plateLen}`, '#d6a35c', [p.plateLen * 0.6, p.plateW / 2 + 50, -10]));

    for (const l of LAYERS) G[l.key].visible = this.vis[l.key];
    // keep labels in their own layers too
    this.labelVis(this.vis.labels);

    // grid below everything
    this.scene.updateMatrixWorld(true);
    const b = new THREE.Box3();
    for (const k of ['hull', 'pod', 'rudder', 'tow']) b.expandByObject(G[k]);
    this.bounds = b;
    this.wideBounds = b.clone();
    if (run) this.wideBounds.expandByObject(G.rope);
    this.grid.position.set(b.getCenter(new THREE.Vector3()).x, b.min.y - 30, 0);
    this.grid.visible = !run;

    if (!this.started) { this.started = true; this.setView(this.view); }
    else if (this.camera === this.ortho) this.fitOrtho();
    this.request();
    return performance.now() - t0;
  }

  // In the zoomed-out Tow view the craft is tiny, so only the rope/rider labels are shown.
  labelVis(on) {
    const wide = !!VIEWS[this.view]?.wide;
    this.groups.labels.visible = on && !wide;
    for (const k of LABELLED) this.groups[k].traverse((o) => { if (o.isCSS2DObject) o.visible = on && (!wide || k === 'rope'); });
  }

  setLabels(on) {
    this.vis.labels = on;
    this.labelVis(on);
    this.request();
  }
}
