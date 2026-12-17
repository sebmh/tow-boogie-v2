import * as THREE from 'three';
import { Viewer } from './viewer.js';
import { towView } from './tow-view.js';

// A tracking camera above a fixed tank: the graduations pass the craft in world metres.
function waterSurface() {
  const material = new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, reach: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy / 1000.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float travel;
      uniform float reach;
      float ticks(float v, float width) {
        float d = abs(fract(v + .5) - .5);
        return 1. - smoothstep(0., max(.0001, fwidth(v)) * width, d);
      }
      void main() {
        vec2 at = p + vec2(travel, 0.);
        float edge = abs(p.y);
        float glow = exp(-dot(p,p) * .48);
        float grid = max(ticks(at.x * 4., 1.), ticks(at.y * 4., 1.));
        float major = max(ticks(at.x, 1.3), ticks(at.y, 1.3));
        float rail = 1. - smoothstep(.002, .006, abs(edge - .68));
        float scale = step(.68, edge) * (1. - step(.715, edge)) * ticks(at.x * 20., 1.2);
        float mark = step(.68, edge) * (1. - step(.76, edge)) * ticks(at.x * 4., 2.);
        float lines = grid * .07 + major * .1 + rail * .5 + max(scale, mark) * .65;
        vec3 water = vec3(.018, .090, .157) + glow * vec3(.006, .21, .255);
        vec2 offset = vec2(max(0., abs(p.x + .06) - reach), p.y + .05) * vec2(1.7, 4.);
        water *= 1. - .8 * exp(-dot(offset,offset));
        vec3 colour = water + vec3(.22, .77, .90) * lines;
        gl_FragColor = vec4(colour, (.6 + .28 * lines) * (1. - smoothstep(1.3, 4.8, length(vec2(max(0., abs(p.x) - reach), p.y)))));
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(36000, 14000), material);
  water.rotation.x = -Math.PI / 2;
  return water;
}

function vector(svg, name, colour, labelBelow = false) {
  const g = document.createElementNS(svg.namespaceURI, 'g');
  g.innerHTML = `<path stroke="#081824" stroke-width="6"/><path stroke="${colour}" stroke-width="3"/>
    <path fill="${colour}" d="M0 0L-13 -6L-13 6Z"/><circle r="4" fill="${colour}" stroke="#0d1c29" stroke-width="1.5"/>
    <g><rect rx="5" height="23" y="-12" fill="#071725" fill-opacity=".94"/><text fill="${colour}" y="4" text-anchor="middle"></text></g>`;
  svg.append(g);
  const [outline, line, tip, dot, label] = g.children;
  return (project, x, z, fx, fz, offset = 0) => {
    const n = Math.hypot(fx, fz);
    g.style.display = n < 0.5 ? 'none' : '';
    if (n < 0.5) return;
    const [x0, y0] = project(x, z);
    const length = 0.025 / Math.sqrt(n);
    const [x1, y1] = project(x + fx * length, z + fz * length);
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const d = `M${x0} ${y0}L${x1 - 7 * Math.cos(angle)} ${y1 - 7 * Math.sin(angle)}`;
    outline.setAttribute('d', d);
    line.setAttribute('d', d);
    tip.setAttribute('transform', `translate(${x1} ${y1}) rotate(${angle * 180 / Math.PI})`);
    dot.setAttribute('transform', `translate(${x0} ${y0})`);
    const text = `${name} ${Math.round(n)} N`, w = text.length * 6.6 + 14;
    label.lastChild.textContent = text;
    label.firstChild.setAttribute('x', -w / 2);
    label.firstChild.setAttribute('width', w);
    const dx = Math.abs(fx) > Math.abs(fz) ? (w / 2 + 6) * Math.sign(Math.cos(angle)) : 0;
    const dy = dx ? 0 : -Math.sign(fz) * 17;
    label.setAttribute('transform', `translate(${x1 + dx} ${labelBelow ? y0 + 20 : y1 + dy + offset})`);
  };
}

export class TankView {
  constructor(el, overlay) {
    const v = this.viewer = new Viewer(el);
    Object.assign(v.vis, { jet: false, rope: false, water: false, labels: false, edges: false });
    v.scene.remove(v.grid);
    v.scene.background.set('#091623');
    v.scene.add(this.water = waterSurface());
    v.scene.add(new THREE.HemisphereLight(0xdff5ff, 0xa3d9ff, 1));
    v.controls.enablePan = false;
    v.controls.minDistance = 900;
    v.controls.maxDistance = 6500;
    v.controls.addEventListener('change', () => this.drawForces());
    this.vectors = [
      vector(overlay, 'Weight', '#ffba77'), vector(overlay, 'Buoyancy', '#65e9fa'),
      vector(overlay, 'Lift', '#bba5ff'), vector(overlay, 'Drag', '#ff8791'),
      vector(overlay, 'Thrust', '#54efba'),
      vector(overlay, 'Line', '#ffba77'), vector(overlay, 'Foil', '#65e9fa', true),
    ];
    new ResizeObserver(() => this.camera(this.mode)).observe(el);
  }

  build(tank, propeller) {
    const v = this.viewer;
    if (tank.p.beater) {
      const { p, model } = tank, { x, span } = model.mast;
      v.clear();
      v.addHull(model, new THREE.MeshStandardMaterial({ color: '#ff9354' }));
      v.addPod(p, propeller);
      const dark = new THREE.MeshStandardMaterial({ color: '#243545' });
      const ends = [p.boxX - p.boxL / 2, p.boxX + p.boxL / 2], sides = [-p.boxW / 2, p.boxW / 2];
      v.rbox(v.groups.box, ends, sides, [p.thickness, p.thickness + p.boxH], 16, 6, dark);
      v.rbox(v.groups.box, ends, sides, [p.thickness + p.boxH - 32, p.thickness + p.boxH - 26],
        16, 1, new THREE.MeshStandardMaterial({ color: '#6b8196' }));
      v.rbox(v.groups.mast, [x - p.mastChord / 2, x + p.mastChord / 2], [-p.mastThickness / 2, p.mastThickness / 2],
        [-span, 0], p.mastThickness / 2, 0, dark);
    } else v.build(tank.p, tank.model, propeller);
    this.tank = tank;
    this.reframe = true;
  }

  rig(focus) {
    const reframe = this.reframe || !!this.rider !== !!this.tank.tow || this.focus !== focus;
    this.rider?.dispose();
    this.rider = this.tank.tow ? towView(this.viewer, this.tank.tow) : null;
    this.focus = focus;
    this.pose();
    if (reframe || this.rider) this.camera(this.mode);
    this.reframe = false;
  }

  camera(mode = 'orbit') {
    if (!this.tank) return;
    this.mode = mode;
    const v = this.viewer, { p } = this.tank;
    v.el.classList.toggle('side', mode === 'side');
    const tow = this.tank.tow, wide = tow && this.focus === 'pair', rider = tow && this.focus === 'rider';
    const width = wide ? tow.cfg.ropeLen + 3700 : rider ? tow.cfg.boardLength + 700 : p.L + (p.towBar ?? 0) + 100;
    const target = wide || rider ? new THREE.Vector3(0, 600, 0) : new THREE.Vector3(-80, 40, 0);
    const height = wide || rider ? 3200 : 850;
    v.controls.maxDistance = wide ? 44000 : 10000;
    v.bounds.setFromCenterAndSize(target, new THREE.Vector3(width * 1.1, height, p.widest));
    if (mode === 'side') {
      v.setView('side');
    } else {
      const distance = Math.max(height * 2.55, width * (wide ? 2.15 : 2.6) / v.persp.aspect);
      v.camera = v.persp;
      v.controls.enabled = true;
      v.controls.target.copy(target);
      v.persp.position.set(wide ? -0.24 : -0.58, wide ? 0.26 : 0.54, 1).setLength(distance).add(target);
      v.controls.update();
    }
    v.camera.updateMatrixWorld();
    if (mode === 'side') {
      const line = new THREE.Vector3().project(v.camera);
      v.el.style.setProperty('--waterline', `${(1 - line.y) * 50}%`);
    }
    this.drawForces();
    v.request();
  }

  pose() {
    const { state, cgX, cgZ, tow } = this.tank;
    const v = this.viewer, c = Math.cos(state.pitch), s = Math.sin(state.pitch);
    const pair = tow && this.focus === 'pair';
    const anchor = pair ? (state.x + tow.state.x) / 2 : tow && this.focus === 'rider' ? tow.state.x : state.x;
    this.anchor = anchor;
    this.rider?.pose(tow, anchor);
    v.root.matrix.set(
      c, 0, -s, 1000 * (state.x - anchor - c * cgX + s * cgZ),
      s, 0, c, 1000 * (state.z - s * cgX - c * cgZ),
      0, 1, 0, 0,
      0, 0, 0, 1,
    );
    v.root.matrixWorldNeedsUpdate = true;
    this.water.material.uniforms.travel.value = anchor % 1;
    this.water.material.uniforms.reach.value = pair ? tow.cfg.ropeLen / 2000 + 1 : 0;
    this.drawForces();
    v.request();
  }

  drawForces() {
    if (!this.tank) return;
    const { state, forces: f, tow } = this.tank;
    const { el, camera } = this.viewer;
    camera.updateMatrixWorld();
    const project = (x, z) => {
      const pos = new THREE.Vector3((state.x - this.anchor + x) * 1000, (state.z + z) * 1000, 0).project(camera);
      return [(pos.x + 1) * el.clientWidth / 2, (1 - pos.y) * el.clientHeight / 2];
    };
    const [weight, buoyancy, lift, drag, thrust, line, foil] = this.vectors;
    const craft = !tow || this.focus === 'craft';
    weight(project, 0, 0, 0, craft ? -f.weight : 0, this.tank.p.beater && f.thrustX > 0 ? 30 : 0);
    buoyancy(project, f.buoyancyArm, 0, 0, craft ? f.buoyancy : 0);
    lift(project, f.pressureArm, 0, 0, craft ? f.lift : 0);
    drag(project, 0, f.dragHeight, craft ? -f.drag : 0, 0);
    thrust(project, f.propArm, f.propHeight, craft ? f.thrustX : 0, craft ? f.thrustZ : 0);
    const rope = tow?.rope;
    if (tow && !craft) {
      line(project, rope.hand.x - state.x, rope.hand.z - state.z, rope.fx, rope.fz);
      const { origin } = tow.loads, c = Math.cos(tow.state.pitch), s = Math.sin(tow.state.pitch);
      foil(project, origin.x - state.x + tow.front.x * c + tow.mast * s,
        origin.z - state.z + tow.front.x * s - tow.mast * c, 0, tow.loads.foil);
    } else {
      line(project, 0, 0, 0, 0);
      foil(project, 0, 0, 0, 0);
    }
  }
}
