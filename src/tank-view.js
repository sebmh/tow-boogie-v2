import * as THREE from 'three';
import { Viewer } from './viewer.js';
import { towLength } from './geom.js';
import { boardGeometry, towView } from './tow-view.js';
import { elevation, waveFrame } from './handling.js';
import { lakeView } from './lake-view.js';
import { drawLoad } from './drive-loads.js';

function ghostView(scene, tank) {
  const group = new THREE.Group(), hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.BufferAttribute(tank.model.mesh.positions, 3));
  hull.setIndex(tank.model.mesh.indices);
  const material = new THREE.MeshBasicMaterial({ color: '#ff79d0', transparent: true, opacity: .38,
    depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  const craft = new THREE.Mesh(hull, material);
  const board = new THREE.Mesh(tank.tow ? boardGeometry(tank.settings) : new THREE.BufferGeometry(), material);
  craft.matrixAutoUpdate = board.matrixAutoUpdate = false;
  craft.renderOrder = board.renderOrder = 4;
  group.add(craft, board);
  scene.add(group);
  return {
    group, model: tank.model, hasBoard: !!tank.tow,
    pose(frame, other) {
      frame.pose(craft, other.state, other.state, other.cgX, other.cgZ, other.handling.cgY);
      board.visible = !!other.tow;
      if (other.tow) frame.pose(board, other.tow.state, other.tow.loads.origin);
    },
    dispose() {
      group.removeFromParent();
      hull.dispose();
      board.geometry.dispose();
      material.dispose();
    },
  };
}

// Follow and Top translate with the target but retain the launch axes.
function trackingFrame(tank, focus, fixed) {
  const a = tank.state, b = tank.tow?.state;
  const mix = !b || focus === 'craft' ? 0 : focus === 'pair' ? 0.5 : 1;
  const x = a.x + mix * ((b?.x ?? a.x) - a.x), y = (a.y ?? 0) + mix * ((b?.y ?? 0) - (a.y ?? 0));
  const heading = fixed ? 0 : (focus === 'rider' && b ? b.heading : a.heading) ?? 0;
  const c = Math.cos(heading), s = Math.sin(heading);
  function local(point) {
    const dx = point.x - x, dy = (point.y ?? 0) - y;
    return { x: dx * c + dy * s, y: dy * c - dx * s };
  }
  function pose(group, body, origin, cgX = 0, cgZ = 0, cgY = 0) {
    const at = local(origin), cp = Math.cos(body.pitch), sp = Math.sin(body.pitch);
    const yaw = (body.heading ?? 0) - heading;
    const matrix = group.matrix;
    matrix.set(cp, 0, -sp, 0, sp, 0, cp, 0, 0, 1, 0, 0, 0, 0, 0, 1);
    matrix.multiply(new THREE.Matrix4().makeRotationX(body.roll ?? 0));
    matrix.premultiply(new THREE.Matrix4().makeRotationY(-yaw));
    matrix.setPosition(at.x * 1000, origin.z * 1000, at.y * 1000);
    matrix.multiply(new THREE.Matrix4().makeTranslation(-cgX * 1000, -cgY * 1000, -cgZ * 1000));
    group.matrixWorldNeedsUpdate = true;
  }
  return { x, y, c, s, local, pose, wave: waveFrame(tank.handling?.sea, x, y, a.time, heading) };
}

// Cosmetic crest ribbons expand from past stern positions, advected with
// current. Sampling at simulation ticks makes the wake independent of FPS.
function wakeSurface() {
  const geometry = new THREE.BufferGeometry(), count = 81;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 4 * 3), 3);
  const colours = new THREE.BufferAttribute(new Float32Array(count * 4 * 4), 4);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colours);
  const indices = [];
  for (let i = 0; i < count - 1; i++) {
    for (const j of [i * 4, i * 4 + 2]) indices.push(j, j + 1, j + 4, j + 1, j + 5, j + 4);
  }
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide, vertexColors: true, transparent: true, depthWrite: false,
  }));
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  function update(tank, frame, track) {
    const h = tank.handling;
    mesh.visible = !!h && track.length > 1;
    if (!mesh.visible) return;
    const n = Math.min(count, track.length);
    for (let i = 0; i < n; i++) {
      const a = track[track.length - i - 1], age = tank.state.time - a.time;
      const c = Math.cos(a.heading), s = Math.sin(a.heading);
      const centre = { x: a.x + age * h.sea.cx - tank.cgX * c, y: a.y + age * h.sea.cy - tank.cgX * s };
      const strength = Math.min(1, a.speed / 5) * (1 - i / count) ** 2;
      for (let j = 0; j < 4; j++) {
        const spread = (j < 2 ? -1 : 1) * (tank.p.sternWidth / 2200 + age * a.speed * 0.19 + (j % 2 ? 0.05 : -0.06) * (1 + age));
        const at = frame.local({ x: centre.x - spread * s, y: centre.y + spread * c });
        positions.setXYZ(i * 4 + j, at.x * 1000, elevation(frame.wave, at.x, at.y) * 1000 + 4, at.y * 1000);
        colours.setXYZW(i * 4 + j, 0.42, 0.95, 1, strength * (j % 2 ? 0.8 : 0.02));
      }
    }
    positions.needsUpdate = colours.needsUpdate = true;
    geometry.setDrawRange(0, (n - 1) * 12);
  }
  return { mesh, update };
}

// A tracking camera above a fixed tank: the graduations pass the craft in world metres.
function waterSurface() {
  const material = new THREE.ShaderMaterial({
    uniforms: { travel: { value: new THREE.Vector4() }, wave: { value: new THREE.Vector4() },
      reach: { value: 0 }, handling: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 p;
      uniform vec4 wave;
      void main() {
        p = vec2(position.x, -position.y) / 1000.;
        float z = wave.w * sin(dot(wave.xy, p) + wave.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 1000. * z, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform vec4 travel;
      uniform vec4 wave;
      uniform float handling;
      uniform float reach;
      float ticks(float v, float width) {
        float d = abs(fract(v + .5) - .5);
        return 1. - smoothstep(0., max(.0001, fwidth(v)) * width, d);
      }
      void main() {
        vec2 at = mat2(travel.z, travel.w, -travel.w, travel.z) * p + travel.xy;
        float edge = abs(p.y);
        float glow = exp(-dot(p,p) * .48);
        float grid = max(ticks(at.x * 4., 1.), ticks(at.y * 4., 1.));
        float major = max(ticks(at.x, 1.3), ticks(at.y, 1.3));
        float rail = 1. - smoothstep(.002, .006, abs(edge - .68));
        float scale = step(.68, edge) * (1. - step(.715, edge)) * ticks(at.x * 20., 1.2);
        float mark = step(.68, edge) * (1. - step(.76, edge)) * ticks(at.x * 4., 2.);
        float lines = grid * .07 + major * .1 + (1. - handling) * (rail * .5 + max(scale, mark) * .65);
        vec3 water = vec3(.018, .090, .157) + glow * vec3(.006, .21, .255);
        float phase = dot(wave.xy, p) + wave.z;
        water += handling * vec3(.008,.065,.085) + vec3(.28,1.,1.2) * wave.w * (1. + sin(phase) + .75 * cos(phase));
        vec2 offset = vec2(max(0., abs(p.x + .06) - reach), p.y + .05) * vec2(1.7, 4.);
        if (handling > 0. && reach > 0.) offset = vec2(max(0., length(p) - reach));
        water *= 1. - .8 * exp(-dot(offset,offset));
        vec3 colour = water + vec3(.22, .77, .90) * lines;
        float distance = handling > 0. ? length(p) - reach : length(vec2(max(0., abs(p.x) - reach), p.y));
        gl_FragColor = vec4(colour, (.6 + .28 * lines) * (1. - smoothstep(1.3 + handling * 2., 4.8 + handling * 2., distance)));
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000, 200, 200), material);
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
  return (project, x, z, fx, fz, offset = 0, y = 0, fy = 0) => {
    const n = Math.hypot(fx, fz, fy);
    g.style.display = n < 0.5 ? 'none' : '';
    if (n < 0.5) return;
    const [x0, y0] = project(x, z, y);
    const length = 0.025 / Math.sqrt(n);
    const [x1, y1] = project(x + fx * length, z + fz * length, y + fy * length);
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
  constructor(el, overlay, lakeError) {
    const v = this.viewer = new Viewer(el);
    this.lakeError = lakeError;
    this.surfaces = new THREE.Group();
    v.root.add(this.surfaces);
    this.surfaceMaterial = new THREE.MeshStandardMaterial({ color: '#63def4' });
    Object.assign(v.vis, { jet: false, rope: false, water: false, labels: false, edges: false });
    v.scene.remove(v.grid);
    v.scene.background.set('#091623');
    v.scene.add(this.water = waterSurface());
    this.wake = wakeSurface();
    v.scene.add(this.wake.mesh);
    this.guides = ['#57edc5', '#ffba77', '#a9bed8'].map(colour => v.line(v.scene, [[0, 0, 0], [0, 0, 0]],
      colour, { opacity: 0.85, depthTest: false, order: 2 }));
    for (const guide of this.guides) guide.frustumCulled = guide.visible = false;
    this.trails = ['#57edc5', '#ffba77'].map(colour => v.line(v.scene,
      Array.from({ length: 241 }, () => [0, 0, 0]), colour, { opacity: 0.85, depthTest: false, order: 3 }));
    for (const trail of this.trails) trail.frustumCulled = trail.visible = false;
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
      vector(overlay, 'Helm', '#ff8fe4'),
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
    } else {
      // The pinned test cassette is a fit check. Only the simulated thrust yaw turns the pod here.
      v.build({ ...tank.p, insertDeg: 0 }, tank.model, propeller);
    }
    this.blade = v.groups.rudder.getObjectByName('rudder-blade');
    this.tank = tank;
    this.reframe = true;
  }

  rig(focus, keepOrbit = false) {
    const lake = !!this.tank.handling?.sea.lake;
    const reframe = this.reframe || !!this.rider !== !!this.tank.tow || this.focus !== focus || lake !== this.onLake;
    this.onLake = lake;
    this.viewer.renderer.debug.onShaderError = lake ? (gl, program, vertex, fragment) => {
      const log = gl.getProgramInfoLog(program) || gl.getShaderInfoLog(vertex) || gl.getShaderInfoLog(fragment);
      queueMicrotask(() => this.lakeError(new Error(`Lake shader failed: ${log}`)));
    } : null;
    if (lake && !this.lake) {
      try {
        this.lake = lakeView(this.viewer.renderer);
        this.viewer.scene.add(this.lake.group);
      } catch (error) {
        queueMicrotask(() => this.lakeError(error));
        return;
      }
    }
    this.rider?.dispose();
    this.rider = this.tank.tow ? towView(this.viewer, this.tank.tow) : null;
    const { handling, settings } = this.tank, groups = this.viewer.groups;
    groups.box.position.y = handling?.boxY ?? 0;
    const pod = groups.pod.children[0];
    pod.rotation.order = 'ZYX';
    pod.rotation.z = (settings.podYaw ?? 0) * Math.PI / 180;
    for (const child of this.surfaces.children) child.geometry.dispose();
    this.surfaces.clear();
    for (const { x, y, z, angle, chord, span, vertical, run, drop } of handling?.surfaces ?? []) {
      if (run) {
        const face = new THREE.Shape();
        face.moveTo(0, 0);
        face.lineTo(run, 0);
        face.lineTo(0, -drop);
        face.closePath();
        const geometry = new THREE.ExtrudeGeometry(face, { depth: span, bevelEnabled: false });
        geometry.rotateX(Math.PI / 2);
        const mesh = new THREE.Mesh(geometry, this.surfaceMaterial);
        mesh.position.set(0, y + span / 2, 0);
        this.surfaces.add(mesh);
        continue;
      }
      const rect = new THREE.BoxGeometry(chord, vertical ? 6 : span, vertical ? span : 5);
      const mesh = new THREE.Mesh(rect, this.surfaceMaterial);
      mesh.position.set(x, y, z);
      mesh.rotation.y = -angle;
      this.surfaces.add(mesh);
    }
    this.focus = focus;
    this.track = [];
    this.pose();
    if (!keepOrbit && (reframe || this.rider || this.mode === 'side')) this.camera(this.mode);
    this.reframe = false;
  }

  camera(mode = 'orbit') {
    if (!this.tank) return;
    this.mode = mode;
    const v = this.viewer, { p } = this.tank;
    v.el.classList.toggle('side', mode === 'side' && !this.onLake && !this.tank.handling?.sea.amplitude);
    const stern = mode === 'stern';
    const tow = this.tank.tow, wide = !stern && tow && this.focus === 'pair', rider = !stern && tow && this.focus === 'rider';
    const width = wide ? tow.cfg.ropeLen + 3700 : rider ? tow.cfg.boardLength + 700 : (p.beater ? p.L : towLength(p)) + 100;
    const target = wide || rider ? new THREE.Vector3(0, 600, 0) : new THREE.Vector3(-80, 40, 0);
    const height = wide || rider ? 3200 : 850;
    const scenic = this.onLake && mode === 'follow';
    const moving = mode === 'eyes' || mode === 'chase';
    v.persp.up.set(0, 1, 0);
    v.persp.far = this.onLake ? 2200000 : 50000;
    v.persp.fov = mode === 'eyes' ? 82 : mode === 'chase' ? 53 : scenic ? 38 : 30;
    v.persp.updateProjectionMatrix();
    v.controls.maxDistance = wide ? 44000 : 10000;
    v.bounds.setFromCenterAndSize(target, new THREE.Vector3(width * 1.1, height, p.widest));
    if (moving) {
      v.camera = v.persp;
      v.controls.enabled = false;
    } else if (stern) {
      v.bounds.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(p.L, 850, p.widest + 440));
      v.setView('rear');
    } else if (mode === 'top') {
      const span = tow?.carving ? (tow.cfg.ropeLen + 4200) * 2.3 : wide ? width : Math.max(width, 2600);
      v.bounds.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(span, height, span));
      v.setView('top');
      v.ortho.up.set(1, 0, 0);
      v.ortho.lookAt(0, 0, 0);
    } else if (mode === 'side') {
      v.setView('side');
    } else {
      const follow = mode === 'follow';
      const distance = follow ? Math.max(width * 1.48, width * 1.15 / v.persp.aspect, height * 2.6)
        : Math.max(height * 2.55, width * (wide ? 2.15 : 2.6) / v.persp.aspect);
      if (follow && wide) target.y = 200;
      v.camera = v.persp;
      v.controls.enabled = !follow;
      v.controls.target.copy(target);
      // Look just past the rider's shoulder so the standing body cannot
      // obscure the tow craft on a straight launch. Azimuth stays fixed.
      if (scenic) v.persp.position.set(-1, 0.135, 0.15);
      else if (follow) v.persp.position.set(-1, 0.56, 0);
      else v.persp.position.set(wide ? -0.24 : -0.58, wide ? 0.26 : 0.54, 1);
      v.persp.position.setLength(distance).add(target);
      v.controls.update();
    }
    v.camera.updateMatrixWorld();
    if (mode === 'side') {
      const line = new THREE.Vector3().project(v.camera);
      v.el.style.setProperty('--waterline', `${(1 - line.y) * 50}%`);
    }
    this.pose();
  }

  driveCamera(frame) {
    const { tow, state } = this.tank, camera = this.viewer.persp;
    const body = tow?.state ?? state, here = frame.local(body);
    const centre = new THREE.Vector3(here.x * 1000, body.z * 1000, here.y * 1000);
    const heading = body.heading, forward = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading));
    camera.up.set(0, 1, 0);
    if (this.mode === 'eyes' && tow) {
      camera.position.copy(this.rider.eyes);
      const target = camera.position.clone().addScaledVector(forward, 6000);
      target.y -= 920 + 2840 * tow.rise;
      if (!tow.released) {
        const craft = frame.local(state);
        target.lerp(new THREE.Vector3(craft.x * 1000, state.z * 1000, craft.y * 1000), .38);
      }
      camera.up.applyAxisAngle(forward, -body.roll * .48);
      camera.lookAt(target);
    } else {
      // Smooth over simulated history, not rendered frames, including after seeking.
      const behind = forward.clone();
      for (const sample of this.track.slice(-9)) {
        const yaw = tow ? sample.bHeading : sample.heading;
        if (yaw == null) continue;
        const weight = Math.max(0, 1 - (state.time - sample.time) / .45);
        behind.x += Math.cos(yaw) * weight;
        behind.z += Math.sin(yaw) * weight;
      }
      behind.normalize();
      camera.position.copy(centre).addScaledVector(behind, -3900);
      camera.position.x -= behind.z * 930;
      camera.position.z += behind.x * 930;
      camera.position.y = 1850 + (tow ? tow.rise * 620 : 0);
      centre.addScaledVector(forward, 1750);
      centre.y = tow ? 360 + tow.rise * 480 : 140;
      camera.lookAt(centre);
    }
    camera.updateMatrixWorld();
  }

  pose() {
    const { state, cgX, cgZ, tow, handling, forces } = this.tank;
    const v = this.viewer;
    const stern = this.mode === 'stern' && !!handling;
    const pair = !stern && tow && this.focus === 'pair';
    const showTrails = this.mode === 'top' && !!tow?.carving;
    if (showTrails !== this.trails[0].visible) {
      for (const trail of this.trails) trail.visible = showTrails;
      if (this.mode === 'top') return this.camera('top');
    }
    const moving = this.mode === 'eyes' || this.mode === 'chase';
    const fixed = this.mode === 'top' || this.mode === 'follow';
    const frame = this.frame = trackingFrame(this.tank, moving ? (tow ? 'rider' : 'craft') : stern ? 'craft' : this.focus, fixed || moving);
    this.drawHeading(pair && fixed && !showTrails && (!this.onLake || this.mode === 'top'));
    if (showTrails) {
      for (const [index, trail] of this.trails.entries()) {
        const points = trail.geometry.attributes.position;
        const count = Math.min(points.count, this.track.length);
        for (let i = 0; i < count; i++) {
          const sample = this.track[this.track.length - count + i];
          const pos = frame.local(index ? { x: sample.bx, y: sample.by } : sample);
          points.setXYZ(i, 1000 * pos.x, 0, 1000 * pos.y);
        }
        points.needsUpdate = true;
        trail.geometry.setDrawRange(0, count);
      }
    }
    if (this.rider) this.rider.group.visible = !stern;
    this.rider?.pose(tow, frame, state.time, this.mode === 'eyes');
    if (moving) this.driveCamera(frame);
    if (this.ghost && (this.ghostView?.model !== this.ghost.model || (this.ghost.tow && !this.ghostView.hasBoard))) {
      this.ghostView?.dispose();
      this.ghostView = ghostView(v.scene, this.ghost);
    }
    if (this.ghostView) {
      this.ghostView.group.visible = !!this.ghost && !stern;
      if (this.ghost) this.ghostView.pose(frame, this.ghost);
    }
    frame.pose(v.root, state, state, cgX, cgZ, handling?.cgY);
    if (this.blade) this.blade.rotation.z = -(forces.helm ?? 0);
    const uniforms = this.water.material.uniforms, wave = frame.wave;
    uniforms.travel.value.set(frame.x % 1, frame.y % 1, frame.c, frame.s);
    uniforms.reach.value = pair ? tow.cfg.ropeLen / 2000 + 1 : 0;
    uniforms.handling.value = handling ? 1 : 0;
    uniforms.wave.value.set(wave?.along ?? 0, wave?.across ?? 0, wave?.phase ?? 0, wave?.amplitude ?? 0);
    if (!this.onLake) this.wake.update(this.tank, frame, this.track);
    else this.wake.mesh.visible = false;
    this.water.visible = !stern && !this.onLake;
    if (this.lake) {
      this.lake.group.visible = !stern && this.onLake;
      if (this.lake.group.visible) this.lake.update(frame, this.tank, this.track);
    }
    if (stern) this.wake.mesh.visible = false;
    this.drawForces();
    v.request();
  }

  drawHeading(show) {
    for (const guide of this.guides) guide.visible = !!show;
    if (!show) return;
    const { state, tow, handling } = this.tank;
    const craft = this.frame.local(state), rider = this.frame.local(tow.state);
    const c = Math.cos(state.heading), s = Math.sin(state.heading);
    const foot = { x: rider.x + s * handling.riderY, y: rider.y - c * handling.riderY };
    const bow = { x: craft.x + 1.5 * c, y: craft.y + 1.5 * s };
    const reference = handling.turn?.heading ?? 0;
    const entry = { x: craft.x - 7 * Math.cos(reference), y: craft.y - 7 * Math.sin(reference) };
    this.guides[2].visible = !!handling.turn;
    for (const [guide, start, end] of [[this.guides[0], foot, bow], [this.guides[1], foot, rider], [this.guides[2], craft, entry]]) {
      const points = guide.geometry.attributes.position;
      points.setXYZ(0, start.x * 1000, 0, start.y * 1000);
      points.setXYZ(1, end.x * 1000, 0, end.y * 1000);
      points.needsUpdate = true;
    }
  }

  drawForces() {
    if (!this.tank || !this.frame) return;
    const { state, forces: f, tow } = this.tank;
    const { el, camera } = this.viewer;
    camera.updateMatrixWorld();
    const frame = this.frame, at = frame.local(state);
    const project = (x, z, y, clip = false) => {
      const pos = new THREE.Vector3((at.x + x) * 1000, (state.z + z) * 1000, (at.y + y) * 1000).project(camera);
      if (clip && !(Math.abs(pos.z) <= 1)) return null;
      return [(pos.x + 1) * el.clientWidth / 2, (1 - pos.y) * el.clientHeight / 2];
    };
    const [weight, buoyancy, lift, drag, thrust, line, foil, helm] = this.vectors;
    const stern = this.mode === 'stern' && !!this.tank.handling;
    const top = this.mode === 'top';
    const follow = ['follow', 'chase', 'eyes'].includes(this.mode);
    document.querySelector('#overlay').style.visibility = top || stern || follow ? 'hidden' : '';
    document.querySelector('#rail-marks').hidden = !stern;
    if (stern) this.drawRails(project, el);
    const debug = this.inspect && this.tank.handling?.manual;
    document.querySelector('#load-readout').hidden = !debug;
    document.querySelector('#inspect-overlay').style.display = debug ? '' : 'none';
    if (debug) {
      document.querySelector('#overlay').style.visibility = 'hidden';
      return drawLoad(this.tank, this.inspect, frame, project);
    }
    if (top || stern || follow) return;
    const craft = !tow || this.focus === 'craft';
    weight(project, 0, 0, 0, craft ? -f.weight : 0, this.tank.p.beater && f.thrustX > 0 ? 30 : 0);
    buoyancy(project, f.buoyancyArm, 0, 0, craft ? f.buoyancy : 0, 0, f.buoyancyY);
    lift(project, f.pressureArm, 0, 0, craft ? f.lift : 0, 0, f.pressureY);
    drag(project, 0, f.dragHeight, craft ? -f.drag : 0, 0);
    thrust(project, f.propArm, f.propHeight, craft ? f.thrustX : 0, craft ? f.thrustZ : 0, 0, f.propY, craft ? f.thrustY : 0);
    const rope = tow?.rope;
    const { p, cgX, cgZ } = this.tank;
    helm(project, p.beater ? 0 : p.rudderX / 1000 - cgX, p.beater ? 0 : -cgZ - p.rudderDepth / 2000,
      0, 0, 36, 0, craft ? f.rudderForce ?? 0 : 0);
    if (tow && !craft) {
      const hand = frame.local(rope.hand);
      line(project, hand.x - at.x, rope.hand.z - state.z, rope.worldX * frame.c + rope.worldY * frame.s,
        rope.fz, 0, hand.y - at.y, rope.worldY * frame.c - rope.worldX * frame.s);
      const front = frame.local(tow.loads.front.point);
      foil(project, front.x - at.x, tow.loads.front.point.z - state.z, 0, tow.loads.foil, 0, front.y - at.y);
    } else {
      line(project, 0, 0, 0, 0);
      foil(project, 0, 0, 0, 0);
    }
  }

  drawRails(project, el) {
    const { state, handling } = this.tank;
    const markers = [];
    for (const key of ['port', 'starboard']) {
      const r = handling[key], sign = key === 'port' ? -1 : 1;
      const [x, y] = project(0, r.z - state.z, r.y);
      const [, water] = project(0, r.z - state.z - r.freeboard, r.y);
      markers.push([x, water]);
      const group = document.querySelector(`#${key}-mark`);
      const [line, dot, text] = group.children;
      group.classList.toggle('wet', r.freeboard <= 0);
      line.setAttribute('d', `M${x} ${water}V${y}l${sign * 16} -28`);
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
      text.setAttribute('x', sign < 0 ? Math.max(87, x - 18) : Math.min(el.clientWidth - 87, x + 18));
      text.setAttribute('y', y - 34);
      text.textContent = `${sign < 0 ? 'P' : 'S'} ${(r.freeboard * 1000).toFixed(1)} mm`;
    }
    const [[x0, y0], [x1, y1]] = markers, w = el.clientWidth, h = el.clientHeight;
    document.querySelector('#stern-water').setAttribute('d', `M0 ${y0}H${x0}L${x1} ${y1}H${w}V${h}H0Z`);
  }
}
