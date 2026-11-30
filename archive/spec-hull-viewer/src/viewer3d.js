import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { COUNTS } from './section.js';
import { sectionOutline, motorLayout } from './hull.js';
import { COLORS } from './colors.js';

export { COLORS };
export const LAYERS = [
  { key: 'stations', label: 'Station sections', color: COLORS.station, on: true },
  { key: 'keel', label: 'Keel / rocker', color: COLORS.keel, on: true },
  { key: 'strip', label: 'Bow V-strip (TPU)', color: COLORS.strip, on: true },
  { key: 'chines', label: 'Chines (bottom outline)', color: COLORS.chine, on: true },
  { key: 'rail', label: 'Top outline (max width)', color: COLORS.rail, on: true },
  { key: 'recess', label: 'Recess / channel (cut)', color: COLORS.battery, on: true },
  { key: 'box', label: 'Enclosure box', color: COLORS.box, on: true },
  { key: 'motors', label: 'Motors', color: COLORS.motor, on: true },
  { key: 'dims', label: 'Dimensions', color: COLORS.dim, on: false },
  { key: 'floor', label: 'Plan outlines on floor', color: '#9aa7b6', on: true },
  { key: 'grid', label: 'Grid (100 mm)', color: '#5b6676', on: true },
  { key: 'through', label: 'Curves visible through hull', color: '#9aa7b6', on: false },
];
export const VIEWS = {
  perspective: { label: 'Perspective', dir: [1.0, 0.72, 1.15], fit: 1.02 },
  bow: { label: 'Bow ¾ low', dir: [1.2, -0.3, 0.8], fit: 0.95 },
  top: { label: 'Top', ortho: true, pos: [0, 4000, 1], frame: [1500, 950] },
  bottom: { label: 'Bottom', ortho: true, pos: [0, -4000, 1], frame: [1500, 950] },
  side: { label: 'Side', ortho: true, pos: [0, 0, 4000], frame: [1500, 440] },
  front: { label: 'Front', ortho: true, pos: [4000, 0, 0], frame: [760, 440] },
  rear: { label: 'Rear', ortho: true, pos: [-4000, 0, 0], frame: [760, 440] },
};

const FLOOR = -140;
const CHINE_J = COUNTS.bottom + COUNTS.chineArc / 2;
// Hull (x fwd, y stbd, z up; mm) -> three (x right/fwd, y up, z stbd). Mirror matrix (det -1);
// three.js flips the front face automatically so geometry is authored in hull coordinates.
const HULL_TO_WORLD = new THREE.Matrix4().set(1, 0, 0, -650, 0, 0, 1, -100, 0, 1, 0, 0, 0, 0, 0, 1);

const ZEBRA_VS = `
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = projectionMatrix[2][3] == 0.0 ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const ZEBRA_FS = `
uniform float freq; varying vec3 vN; varying vec3 vV;
void main() {
  vec3 n = normalize(vN);
  vec3 r = reflect(-normalize(vV), n);
  float v = r.y * freq;
  float w = fwidth(v) * 0.75;
  float s = smoothstep(0.25 - w, 0.25 + w, abs(fract(v) - 0.5));
  float shade = 0.6 + 0.4 * max(dot(n, normalize(vec3(0.3, 0.6, 1.0))), 0.0);
  gl_FragColor = vec4(vec3(mix(0.07, 0.97, s) * shade), 1.0);
}`;

function label(html, cls, pos) {
  const div = document.createElement('div');
  div.className = `lbl ${cls || ''}`;
  div.innerHTML = html;
  const o = new CSS2DObject(div);
  o.position.set(...pos);
  return o;
}

export class HullViewer {
  constructor(el) {
    this.el = el;
    this.vis = Object.fromEntries(LAYERS.map((l) => [l.key, l.on]));
    this.display = 'solid';
    this.lineMats = new Set();
    this.keyLineMats = new Set();

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(r.domElement);
    this.css = new CSS2DRenderer();
    Object.assign(this.css.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    el.appendChild(this.css.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1a2029');
    this.scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x3a4350, 1.3));
    const top = new THREE.DirectionalLight(0xffffff, 0.7);
    top.position.set(300, 2000, 600);
    this.scene.add(top);
    this.headlight = new THREE.DirectionalLight(0xffffff, 2.0);
    this.headlight.position.set(-600, 900, 0);

    this.persp = new THREE.PerspectiveCamera(30, 1, 10, 50000);
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);
    this.scene.add(this.persp, this.ortho);
    this.orthoHalfH = 500;
    this.controls = new OrbitControls(this.persp, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.addEventListener('change', () => this.requestRender());

    this.root = new THREE.Group();
    this.root.matrixAutoUpdate = false;
    this.root.matrix.copy(HULL_TO_WORLD);
    this.root.matrixWorldNeedsUpdate = true;
    this.scene.add(this.root);

    const grid = new THREE.GridHelper(3000, 30, 0x4a5563, 0x313a46);
    grid.position.set(50, FLOOR - 100 - 1, 0);
    this.grid = grid;
    this.scene.add(grid);

    const po = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
    this.mats = {
      solid: new THREE.MeshStandardMaterial({ color: COLORS.hull, roughness: 0.62, metalness: 0, ...po }),
      wire: new THREE.MeshBasicMaterial({ color: '#232b36', ...po }),
      xray: new THREE.MeshStandardMaterial({ color: '#cfe0f5', roughness: 0.5, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }),
      zebra: new THREE.ShaderMaterial({ uniforms: { freq: { value: 7 } }, vertexShader: ZEBRA_VS, fragmentShader: ZEBRA_FS, ...po }),
      recessSolid: new THREE.MeshStandardMaterial({ color: '#e8c590', roughness: 0.7, ...po }),
      recessXray: new THREE.MeshStandardMaterial({ color: COLORS.battery, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    };

    this.groups = {};
    for (const k of ['hull', 'iso', 'stations', 'keel', 'strip', 'chines', 'rail', 'recess', 'box', 'motors', 'dims', 'floor', 'highlight']) {
      this.groups[k] = new THREE.Group();
      this.root.add(this.groups[k]);
    }

    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    this.setView('perspective');
  }

  // ---------- helpers ----------
  line(points, color, width, opts = {}) {
    const g = new LineGeometry();
    g.setPositions(points.flat());
    const m = new LineMaterial({
      color, linewidth: width, transparent: true, side: THREE.DoubleSide, dashed: !!opts.dashed,
      dashSize: opts.dash || 12, gapSize: opts.gap || 8, opacity: opts.opacity ?? 1,
    });
    m.resolution.set(this.w || 1, this.h || 1);
    const l = new Line2(g, m);
    if (opts.dashed) l.computeLineDistances();
    this.lineMats.add(m);
    if (opts.key) {
      this.keyLineMats.add(m);
      m.depthTest = !this.vis.through;
      l.renderOrder = this.vis.through ? 5 : 0;
    }
    return l;
  }

  clear(group) {
    group.traverse((o) => {
      if (o.isCSS2DObject && o.element.parentNode) o.element.remove();
      if (o.geometry) o.geometry.dispose();
      if (o.material && !Object.values(this.mats).includes(o.material)) {
        this.lineMats.delete(o.material);
        this.keyLineMats.delete(o.material);
        o.material.dispose();
      }
    });
    group.clear();
  }

  ringLoop(model, sec, x) {
    return sectionOutline(model, sec, x).map(([y, z]) => [x, y, z]);
  }

  // ---------- model ----------
  setModel(model) {
    this.model = model;
    for (const g of Object.values(this.groups)) this.clear(g);
    this.buildHull(model);
    this.buildIso(model);
    this.buildCurves(model);
    this.buildRecess(model);
    this.buildStrip(model);
    this.buildBox(model);
    this.buildMotors(model);
    this.buildDims(model);
    this.buildFloor(model);
    if (this.highlightX != null) this.setHighlight(this.highlightX);
    this.applyVisibility();
    this.setDisplay(this.display);
  }

  buildHull(model) {
    const mk = (positions, indices) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setIndex(new THREE.BufferAttribute(indices, 1));
      g.computeVertexNormals();
      return g;
    };
    this.hullMesh = new THREE.Mesh(mk(model.positions, model.indices), this.mats.solid);
    this.groups.hull.add(this.hullMesh);
    this.recessMesh = null;
    if (model.recessMesh) {
      this.recessMesh = new THREE.Mesh(mk(model.recessMesh.positions, model.recessMesh.indices), this.mats.recessSolid);
      this.groups.hull.add(this.recessMesh);
    }
  }

  buildIso(model) {
    const { rings, M, N, S } = model;
    const span = model.recessSpan;
    const p = [];
    const inRecess = (x) => model.cutRecess && x > span.x0 + 1e-6 && x < span.x1 - 1e-6;
    const deckJ = (j) => j >= S && j + 1 <= 2 * N - 2 - S;
    rings.forEach((ring) => {
      const onGrid = Math.abs(ring.x / 25 - Math.round(ring.x / 25)) < 1e-6;
      if (!onGrid && !ring.cap) return;
      for (let j = 0; j < M - 1; j++) {
        if (inRecess(ring.x) && deckJ(j)) continue;
        p.push(...model.ringPoint(ring, j), ...model.ringPoint(ring, j + 1));
      }
    });
    const cols = new Set([CHINE_J]);
    for (let j = 0; j < N; j += 4) cols.add(j);
    cols.add(N - 1);
    for (const j0 of cols) {
      for (const j of new Set([j0, 2 * N - 2 - j0])) {
        for (let i = 0; i < rings.length - 1; i++) {
          if (model.cutRecess && j > S && j < 2 * N - 2 - S && rings[i].x >= span.x0 - 1e-6 && rings[i + 1].x <= span.x1 + 1e-6) continue;
          p.push(...model.ringPoint(rings[i], j), ...model.ringPoint(rings[i + 1], j));
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    this.groups.iso.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#8fa6bf' })));
  }

  buildCurves(model) {
    const { rings, curves } = model;
    for (const s of model.stations) {
      this.groups.stations.add(this.line(this.ringLoop(model, s.sec, s.x), COLORS.station, 2, { key: true }));
      const i = s.sec.info;
      this.groups.stations.add(label(`<b>${s.id}</b> ${s.x}`, 'st', [s.x, i.maxHalf + 28, i.zAtMax + 18]));
    }
    this.groups.keel.add(this.line(curves.keel, COLORS.keel, 3.5, { key: true }));
    for (const sgn of [1, -1]) {
      this.groups.chines.add(this.line(curves.chine.map((q) => [q[0], sgn * q[1], q[2]]), COLORS.chine, 3, { key: true }));
      this.groups.rail.add(this.line(curves.rail.map((q) => [q[0], sgn * q[1], q[2]]), COLORS.rail, 3, { key: true }));
    }
  }

  buildRecess(model) {
    if (!model.cutRecess) return;
    const { halfWidth: hw, floorZ } = model.spec.recess;
    const { x0, x1 } = model.recessSpan;
    const top = Math.max(...model.rings.filter((r) => r.x >= x0 && r.x <= x1).map((r) => r.sec.half[model.S][1]));
    const geo = new THREE.BoxGeometry(x1 - x0, 2 * hw, top - floorZ);
    geo.translate((x0 + x1) / 2, 0, (floorZ + top) / 2);
    this.groups.recess.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: COLORS.battery })));
    const name = model.recessInfo.channel ? 'Channel' : 'Recess';
    const lx = model.recessInfo.channel ? x0 + 120 : (x0 + x1) / 2;
    this.groups.recess.add(label(`${name} X ${x0}–${x1} × ${2 * hw}<br>floor Z ${floorZ} · ${model.recessInfo.clearance.toFixed(0)} mm foam below`, 'bat', [lx, 0, model.box && this.vis.box ? floorZ + 30 : top + 40]));
  }

  buildStrip(model) {
    const s = model.strip;
    if (!s) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(s.mesh.positions, 3));
    geo.setIndex(new THREE.BufferAttribute(s.mesh.indices, 1));
    geo.computeVertexNormals();
    const g = this.groups.strip;
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: COLORS.strip, roughness: 0.6, metalness: 0.0, flatShading: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
    // outboard edges of the strip base, where it meets the flat foam
    for (const sgn of [1, -1]) g.add(this.line(s.rings.map((q) => [q.x, sgn * q.w, q.zf]), '#0f766e', 1.5));
    g.add(label(`V-strip ${(2 * s.wAtMax).toFixed(0)} × ${s.dMax.toFixed(0)} · ${s.deadriseAtMax.toFixed(0)}°`, 'strip', [s.xAtMax, 0, s.rings.find((q) => q.x === s.xAtMax).zf - s.dMax - 40]));
  }

  buildBox(model) {
    const b = model.box;
    if (!b) return;
    const shape = new THREE.Shape();
    const { x0, x1, r } = b;
    const hw = b.width / 2;
    shape.moveTo(x0 + r, -hw);
    shape.lineTo(x1 - r, -hw);
    shape.absarc(x1 - r, -hw + r, r, -Math.PI / 2, 0);
    shape.lineTo(x1, hw - r);
    shape.absarc(x1 - r, hw - r, r, 0, Math.PI / 2);
    shape.lineTo(x0 + r, hw);
    shape.absarc(x0 + r, hw - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(x0, -hw + r);
    shape.absarc(x0 + r, -hw + r, r, Math.PI, Math.PI * 1.5);
    const part = (z0, h, color) => {
      if (h <= 0) return;
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, z0);
      this.groups.box.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
      this.groups.box.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 40), new THREE.LineBasicMaterial({ color: '#1b1d33' })));
    };
    part(b.z0, b.height, COLORS.box);
    part(b.seamZ, b.lid, COLORS.lid);
    const seam = Math.abs(b.seamGap) < 0.5 ? 'seam flush with deck' : `seam ${Math.abs(b.seamGap).toFixed(0)} mm ${b.seamGap > 0 ? 'above' : 'below'} deck`;
    this.groups.box.add(label(`Box ${b.length} × ${b.width} × ${b.height}+${b.lid}<br>${seam}${b.fits ? '' : ' · <b>does not fit</b>'}`, 'box', [(x0 + x1) / 2, 0, b.lidTop + 40]));
  }

  buildMotors(model) {
    const { x0, x1, xm, y, r, len, zb, zc } = motorLayout(model);
    const mat = new THREE.MeshStandardMaterial({ color: COLORS.motor, roughness: 0.45, metalness: 0.1 });
    const disk = new THREE.MeshBasicMaterial({ color: COLORS.motor, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
    const strut = zb + 4 - zc;
    for (const s of [1, -1]) {
      const yy = s * y;
      const add = (g, m = mat) => this.groups.motors.add(new THREE.Mesh(g, m));
      add(new THREE.CylinderGeometry(r, r, len, 32).rotateZ(-Math.PI / 2).translate(xm, yy, zc));
      add(new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).translate(x1, yy, zc));
      add(new THREE.ConeGeometry(r, r * 1.1, 32).rotateZ(Math.PI / 2).translate(x0 - r * 0.55, yy, zc));
      add(new THREE.BoxGeometry(len * 0.55, 6, strut).translate(xm, yy, zc + strut / 2));
      add(new THREE.TorusGeometry(r * 1.4, 2.5, 8, 48).rotateY(Math.PI / 2).translate(x0 - r * 1.3, yy, zc));
      add(new THREE.CircleGeometry(r * 1.4, 48).rotateY(Math.PI / 2).translate(x0 - r * 1.3, yy, zc), disk);
    }
    this.groups.motors.add(label(`Motors Y ±${y} · X ${x0}–${x1}`, 'mot', [x1 + 30, y + 50, zc - r - 25]));
  }

  dim(a, b, text, tick, cls = 'dim') {
    const g = this.groups.dims;
    g.add(this.line([a, b], COLORS.dim, 1.2, { opacity: 0.85 }));
    for (const p of [a, b]) g.add(this.line([p.map((v, i) => v - tick[i]), p.map((v, i) => v + tick[i])], COLORS.dim, 1.2));
    g.add(label(text, cls, a.map((v, i) => (v + b[i]) / 2)));
  }

  buildDims(model) {
    const tip = model.xStart + model.loa;
    const yL = -(model.maxBeam / 2 + 70);
    const z = FLOOR;
    const xH = model.xEnd;
    this.dim([model.xStart, yL, z], [xH, yL, z], `${(xH - model.xStart).toFixed(0)} (stations A–H)`, [0, 12, 0]);
    if (model.capLength > 0) this.dim([model.xStart, yL - 60, z], [tip, yL - 60, z], `LOA ${model.loa.toFixed(0)} (incl. ${model.capLength.toFixed(0)} stem cap)`, [0, 12, 0]);
    const zt = 245;
    const ib = model.rings.reduce((b, r, i) => (r.sec.info.maxHalf > model.rings[b].sec.info.maxHalf ? i : b), 0);
    const xb = model.rings[ib].x;
    this.dim([xb, -model.maxBeam / 2, zt], [xb, model.maxBeam / 2, zt], `max beam ${model.maxBeam.toFixed(0)}`, [12, 0, 0]);
    const s0 = model.stations[0];
    this.dim([-45, -s0.sec.info.maxHalf, 0], [-45, -s0.sec.info.maxHalf, s0.sec.half[model.N - 1][1]], `depth ${s0.sec.half[model.N - 1][1].toFixed(0)}`, [0, 12, 0]);
    const kz = model.stations.at(-1).sec.info.keelZ;
    this.groups.dims.add(this.line([[600, 0, 0], [tip + 60, 0, 0]], COLORS.keel, 1.2, { dashed: true, opacity: 0.8 }));
    this.dim([tip + 45, 0, 0], [tip + 45, 0, kz], `bow rocker ${kz.toFixed(0)}`, [12, 0, 0]);
    for (const s of model.stations) {
      const i = s.sec.info;
      this.groups.dims.add(label(`W ${(2 * i.maxHalf).toFixed(0)}<br><span class="c">B ${(2 * i.chineHalf).toFixed(0)}</span>`, 'dimw', [s.x, -(i.maxHalf + 40), i.zAtMax]));
    }
  }

  buildFloor(model) {
    const g = this.groups.floor;
    const outline = (pts, color, opacity, z) => {
      const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      const geo = new THREE.ShapeGeometry(shape).translate(0, 0, z);
      g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })));
      g.add(this.line([...pts, pts[0]].map(([x, y]) => [x, y, z + 0.5]), color, 2));
    };
    const loop = (s) => [...s, ...s.slice().reverse().map(([x, y]) => [x, -y])];
    outline(loop(model.curves.rail.map((q) => [q[0], q[1]])), COLORS.rail, 0.14, FLOOR);
    outline(loop(model.curves.chine.map((q) => [q[0], q[1]])), COLORS.chine, 0.22, FLOOR + 1);
    for (const s of model.stations) {
      const h = s.sec.info.maxHalf;
      g.add(this.line([[s.x, -h, FLOOR + 2], [s.x, h, FLOOR + 2]], COLORS.station, 1, { opacity: 0.6 }));
    }
    g.add(this.line([[model.xStart - 40, 0, FLOOR + 2], [model.xStart + model.loa + 40, 0, FLOOR + 2]], '#9aa7b6', 1, { dashed: true, dash: 30, gap: 10 }));
  }

  setHighlight(x) {
    this.highlightX = x;
    this.clear(this.groups.highlight);
    if (x == null || !this.model) return this.requestRender();
    const m = this.model;
    const sec = m.sectionAt(x);
    const xs = Math.min(x, m.xStart + m.loa);
    this.groups.highlight.add(this.line(this.ringLoop(m, sec, xs), COLORS.highlight, 3.5, { key: true }));
    this.groups.highlight.add(label(`X ${xs.toFixed(0)}`, 'hl', [xs, -(sec.info.maxHalf + 30), sec.info.zAtMax + 20]));
    this.requestRender();
  }

  // ---------- display ----------
  setDisplay(mode) {
    this.display = mode;
    if (!this.hullMesh) return;
    this.hullMesh.material = this.mats[mode];
    if (this.recessMesh) {
      this.recessMesh.material = mode === 'solid' ? this.mats.recessSolid : mode === 'xray' ? this.mats.recessXray : this.mats[mode];
    }
    this.groups.iso.visible = mode === 'wire';
    this.requestRender();
  }

  setLayer(key, on) {
    this.vis[key] = on;
    if (key === 'through') {
      for (const m of this.keyLineMats) m.depthTest = !on;
      this.root.traverse((o) => { if (o.isLine2) o.renderOrder = on && this.keyLineMats.has(o.material) ? 5 : 0; });
    }
    this.applyVisibility();
  }

  applyVisibility() {
    for (const k of ['stations', 'keel', 'strip', 'chines', 'rail', 'recess', 'box', 'motors', 'dims', 'floor']) this.groups[k].visible = this.vis[k];
    this.requestRender();
  }

  setView(name) {
    const v = VIEWS[name];
    this.viewName = name;
    const target = new THREE.Vector3(0, 0, 0);
    const aspect = (this.w || 1) / (this.h || 1);
    if (v.ortho) {
      const [W, H] = v.frame;
      this.orthoHalfH = Math.max(H / 2, W / 2 / aspect) * 1.05;
      this.ortho.zoom = 1;
      this.ortho.position.set(...v.pos);
      this.ortho.up.set(0, 1, 0);
      this.useCamera(this.ortho);
      this.updateOrtho();
    } else {
      const half = THREE.MathUtils.degToRad(this.persp.fov / 2);
      const fov = Math.min(half, Math.atan(Math.tan(half) * aspect));
      const r = this.model ? 0.5 * Math.hypot(this.model.loa, this.model.maxBeam, 380) : 750;
      const d = new THREE.Vector3(...v.dir).normalize().multiplyScalar((v.fit * r) / Math.sin(fov));
      this.persp.position.copy(target).add(d);
      this.useCamera(this.persp);
    }
    this.controls.target.copy(target);
    this.camera.lookAt(target);
    this.controls.update();
    this.requestRender();
  }

  useCamera(cam) {
    this.camera = cam;
    this.controls.object = cam;
    cam.add(this.headlight);
  }

  updateOrtho() {
    const a = (this.w || 1) / (this.h || 1);
    const hh = this.orthoHalfH;
    Object.assign(this.ortho, { left: -hh * a, right: hh * a, top: hh, bottom: -hh });
    this.ortho.updateProjectionMatrix();
  }

  resize() {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h);
    this.css.setSize(w, h);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    this.updateOrtho();
    for (const m of this.lineMats) m.resolution.set(w, h);
    this.requestRender();
  }

  requestRender() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this.controls.update();
      // the floor outlines and grid would hide the hull when looking up from underneath
      const above = this.camera.position.y > FLOOR - 100 + 5;
      this.groups.floor.visible = this.vis.floor && above;
      this.grid.visible = this.vis.grid && above;
      this.renderer.render(this.scene, this.camera);
      this.css.render(this.scene, this.camera);
    });
  }

  screenshot() {
    const above = this.camera.position.y > FLOOR - 100 + 5;
    this.groups.floor.visible = this.vis.floor && above;
    this.grid.visible = this.vis.grid && above;
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }
}
