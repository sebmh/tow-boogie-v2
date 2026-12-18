import * as THREE from 'three';
import { MASTS } from './tow.js';
import { FOOT_OFFSET, riderBoard } from './rider-board.js';

export function boardGeometry(cfg, pad = false) {
  if (!cfg.boardVolume) {
    const geometry = new THREE.CylinderGeometry(1, 1, cfg.boardThickness, 64);
    geometry.rotateX(Math.PI / 2);
    geometry.scale(cfg.boardLength / 2, cfg.boardWidth / 2, 1);
    return geometry.translate(0, 0, cfg.boardThickness / 2);
  }
  const { rings } = riderBoard(cfg);
  const vertices = [], faces = [];
  const rows = pad ? rings.slice(4, 40).map(ring => [ring[7], ring[5]]) : rings;
  const count = rows[0].length;
  rows.forEach((row, i) => {
    row.forEach(([x, y, z], j) => {
      vertices.push(1000 * x, 1000 * y, 1000 * z + (pad ? 3 : 0));
      if (!i || (pad && j)) return;
      const a = i * count + j, b = i * count + (j + 1) % count;
      faces.push(a - count, b - count, a, b - count, b, a);
    });
  });
  if (!pad) for (let j = 1; j < count - 1; j++) faces.push(0, j + 1, j);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function wingMesh(wing, material) {
  const vertices = [], triangles = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 20 - 1;
    const width = wing.shape === 'ellipse' ? Math.sqrt(1 - u * u) : 1 - 2 * (1 - wing.chord / wing.root) * Math.abs(u);
    const chord = 1000 * wing.root * width;
    for (let j = 0; j < 32; j++) {
      const a = j * Math.PI / 16, x = (1 - Math.cos(a)) / 2;
      const camber = -wing.profile.zero * 0.04 * x * (1 - x);
      const thickness = 0.5 * wing.profile.thickness * Math.sin(a) * (1.35 - 0.7 * x);
      vertices.push(chord * (0.25 - x), u * wing.span * 500, chord * (camber + thickness));
      if (!i) continue;
      const k = i * 32 + j, next = i * 32 + (j + 1) % 32;
      triangles.push(k - 32, next - 32, k, k, next - 32, next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.y = -wing.incidence;
  return mesh;
}

// Board frame: X forward, Y across, Z up. The line is in the tracking frame.
export function towView(viewer, tow) {
  const group = new THREE.Group(), board = new THREE.Group(), body = new THREE.Group();
  viewer.scene.add(group);
  group.add(board);
  board.add(body);
  board.matrixAutoUpdate = false;
  const mat = color => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide });
  const orange = mat('#ff9645'), suit = mat('#173d58'), skin = mat('#df9d72'), white = mat('#e7f4fc');
  const foil = mat('#63def4'), dark = mat('#276983');
  const { cfg, front, tail } = tow;
  const scale = (cfg.riderHeight ?? 1810) / 1810;
  body.scale.setScalar(scale);
  const deck = (cfg.boardVolume ? cfg.boardThickness * .92 + 3 : cfg.boardThickness) / scale;
  board.add(new THREE.Mesh(boardGeometry(cfg), white));
  if (cfg.boardVolume) board.add(new THREE.Mesh(boardGeometry(cfg, true), dark));
  const chord = cfg.foilMastChord;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, cfg.mastLength, 24), foil);
  mast.rotation.x = Math.PI / 2;
  mast.scale.set(chord / 2, 1, chord * MASTS[cfg.mastProfile].thickness / 2);
  const foilZ = tow.mountZ * 1000 - cfg.mastLength;
  mast.position.set(cfg.mastX, 0, foilZ + cfg.mastLength / 2);
  board.add(mast);
  viewer.cylX(board, tail.x * 1000, front.x * 1000, cfg.fuselageD / 2, 0, foilZ, dark);
  for (const wing of [front, tail]) {
    const mesh = wingMesh(wing, foil);
    mesh.position.set(wing.x * 1000, 0, foilZ);
    board.add(mesh);
  }
  // Reuse the same capsules from the prone reach through the knee tuck and stance.
  const segments = [], up = new THREE.Vector3(0, 1, 0);
  const head = new THREE.Group(), eyes = new THREE.Vector3();
  body.add(head);
  function oval(parent, centre, size, material) {
    const part = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), material);
    part.position.set(...centre);
    part.scale.set(...size);
    parent.add(part);
    return part;
  }
  oval(head, [0, 0, 0], [105, 88, 120], skin);
  oval(head, [-12, 0, 48], [119, 104, 102], suit);
  oval(head, [80, 0, 16], [41, 88, 32], dark);
  oval(head, [-12, 0, 111], [94, 21, 41], orange);
  const chest = oval(body, [0, 0, 0], [123, 191, 210], orange);
  const belt = oval(body, [0, 0, 0], [126, 192, 38], suit);
  const grip = viewer.seg(body, [0, -82, 0], [0, 82, 0], 17, orange);
  const remote = new THREE.Group();
  body.add(remote);
  oval(remote, [15, 0, 26], [56, 30, 40], suit);
  oval(remote, [18, 0, 61], [22, 18, 8], orange);
  remote.rotation.y = -.33;
  const palms = [-1, 1].map(() => oval(body, [0, 0, 0], [47, 40, 44], dark));
  function poseRider(tow, time, firstPerson) {
    const t = tow.rise;
    const free = THREE.MathUtils.smoothstep(time - (tow.releasedAt ?? time), 0, .48);
    const bank = Math.sin(tow.state.roll), flex = Math.min(1, Math.abs(bank) + Math.abs(tow.state.vz) * .25);
    const lean = bank * t, pull = Math.min(1, tow.rope.tension / 400);
    let index = 0;
    function segment(a, b, radius, material) {
      const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
      const axis = vb.clone().sub(va);
      if (!segments[index]) segments.push(viewer.seg(body, [0, 0, 0], [0, 300, 0], radius, material));
      const mesh = segments[index++];
      mesh.position.copy(va).add(vb).multiplyScalar(0.5);
      mesh.scale.y = (axis.length() + 2 * radius) / (300 + 2 * radius);
      mesh.quaternion.setFromUnitVectors(up, axis.normalize());
    }
    const mix = (a, b) => a + t * (b - a);
    const lead = cfg.leadFoot === 'left' ? -1 : 1;
    const twist = tow.twist ?? 0;
    const knees = tow.stages ? tow.knees : t, squat = tow.stages ? tow.squat : t;
    const stand = tow.stages ? tow.stand : cfg.launch === 'prone' ? t : 0;
    const pose = (flat, kneel, low, high) => flat + knees * (kneel - flat) + squat * (low - kneel) + stand * (high - low);
    const hip = [pose(-150, -112, -130, -78), -65 * lean, deck + pose(115, 290, 402, 760 - flex * 105)];
    const shoulder = [pose(310, 46, 130, 96 - pull * 70), 65 * lean, deck + pose(170, 717, 824, 1240 - flex * 126)];
    segment(hip, shoulder, 110, suit);
    const spine = new THREE.Vector3(...shoulder).sub(new THREE.Vector3(...hip));
    chest.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), spine.clone().normalize());
    chest.rotateZ(-lead * squat * .48 - twist * .25);
    belt.quaternion.copy(chest.quaternion);
    chest.position.set(...hip).addScaledVector(spine, .7);
    belt.position.set(...hip).addScaledVector(spine, .54);
    head.visible = !firstPerson;
    head.position.set(shoulder[0] + mix(182, 54), shoulder[1], shoulder[2] + mix(74, 185));
    head.rotation.set(-.5 * lean, .09 + flex * .18, -lean * .65 - twist * .3);
    eyes.copy(head.position).add(new THREE.Vector3(118, 0, 20));
    const reach = tow.reach * 1000 / scale, hands = tow.handHeight * 1000 / scale, across = tow.gripY * 1000 / scale;
    grip.position.set(reach, across, hands);
    grip.rotation.z = Math.atan2(across, reach);
    grip.visible = !tow.released;
    for (const side of [-1, 1]) {
      const shift = tow.state.shift * 1000 / scale;
      const step = side * lead;
      const knee = [pose(-534, 100, step * 220 + 125, step * 170 + 48 + 70 * flex) - .5 * knees * shift,
        side * 88 - lean * 84 - lead * squat * (185 - 138 * stand) - step * 62 * twist, deck + pose(74, 66, 292, 420 - flex * 55)];
      const planted = step * FOOT_OFFSET / (cfg.boardVolume ? scale : 1);
      const foot = [pose(-940, -295, planted, planted) - knees * shift,
        side * (90 - 40 * squat), deck + pose(40 - cfg.overhang, 47, 46, 46) + 290 * squat * (1 - squat)];
      segment([hip[0], hip[1] + side * 68, hip[2]], knee, 75, suit);
      segment(knee, foot, 54, suit);
      segment(foot, [foot[0] - 100 + (step > 0 ? 215 : 100) * squat, foot[1] - lead * 115 * squat, foot[2]], 43, dark);
      const socket = [shoulder[0] + step * 76 * squat, shoulder[1] + side * 150, shoulder[2]];
      const hand = side > 0 ? [reach + free * (shoulder[0] + 145 - reach), across * (1 - free) + free * 580,
        hands + free * (shoulder[2] - 145 + 250 * lean - hands)] :
        [shoulder[0] + mix(346, 385 - 180 * flex), -244 - 183 * flex - free * 145, shoulder[2] + mix(42, -162 - 125 * lean)];
      if (side < 0) remote.position.set(...hand);
      const elbow = [(socket[0] + hand[0]) / 2 - (side < 0 ? 123 : 60 - pull * 45) * t,
        (socket[1] + hand[1]) / 2 + side * (side < 0 ? 112 : 44),
        (socket[2] + hand[2]) / 2 - mix(42, side < 0 ? 226 : 85 - pull * 65)];
      segment(socket, elbow, 53, suit);
      segment(elbow, hand, 42, side > 0 ? skin : suit);
      palms[(side + 1) / 2].position.set(...hand);
    }
  }
  const line = viewer.line(group, Array.from({ length: 25 }, () => [0, 0, 0]), '#ffc072');
  line.frustumCulled = false;
  const offset = viewer.line(group, [[0, 0, 0], [0, 0, 0]], '#ffca8d');
  offset.frustumCulled = false;
  offset.visible = !!cfg.eyeOffset;
  return {
    group, eyes,
    pose(tow, frame, time, firstPerson) {
      const { loads: { origin }, state, rope } = tow;
      frame.pose(board, state, origin);
      poseRider(tow, time, firstPerson);
      body.position.x = state.shift * 1000;
      eyes.multiplyScalar(scale).add(body.position).applyMatrix4(board.matrix);
      line.visible = !tow.released;
      const { eye, hand, length, extension } = rope;
      const sag = Math.sqrt(Math.max(0, -extension * length * 3 / 8));
      const points = line.geometry.attributes.position;
      const a = frame.local(hand), b = frame.local(eye);
      if (offset.visible) {
        const support = offset.geometry.attributes.position;
        const centre = frame.local(eye.centre);
        support.setXYZ(0, centre.x * 1000, eye.centre.z * 1000, centre.y * 1000);
        support.setXYZ(1, b.x * 1000, eye.z * 1000, b.y * 1000);
        support.needsUpdate = true;
      }
      for (let i = 0; i < points.count; i++) {
        const t = i / (points.count - 1);
        points.setXYZ(i, 1000 * (a.x + (b.x - a.x) * t),
          1000 * (hand.z + (eye.z - hand.z) * t - 4 * sag * t * (1 - t)), 1000 * (a.y + (b.y - a.y) * t));
      }
      points.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    },
  };
}
