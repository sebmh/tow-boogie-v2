import * as THREE from 'three';
import { MASTS } from './tow.js';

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
  const deck = cfg.boardThickness;
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, deck, 64), white);
  slab.rotation.x = Math.PI / 2;
  slab.scale.set(cfg.boardLength / 2, 1, cfg.boardWidth / 2);
  slab.position.z = deck / 2;
  board.add(slab);
  const chord = cfg.foilMastChord;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, cfg.mastLength, 24), foil);
  mast.rotation.x = Math.PI / 2;
  mast.scale.set(chord / 2, 1, chord * MASTS[cfg.mastProfile].thickness / 2);
  mast.position.set(cfg.mastX, 0, -cfg.mastLength / 2);
  board.add(mast);
  viewer.cylX(board, tail.x * 1000, front.x * 1000, cfg.fuselageD / 2, 0, -cfg.mastLength, dark);
  for (const wing of [front, tail]) {
    const mesh = wingMesh(wing, foil);
    mesh.position.set(wing.x * 1000, 0, -cfg.mastLength);
    board.add(mesh);
  }
  const hip = [-95, 0, deck + 460], shoulder = [30, 0, deck + 910];
  viewer.seg(body, hip, shoulder, 131, suit);
  viewer.seg(body, [-42, 0, deck + 683], shoulder, 140, orange);
  viewer.seg(body, [64, 0, deck + 1090], [65, 0, deck + 1130], 106, skin);
  viewer.seg(body, [60, 0, deck + 1170], [64, 0, deck + 1190], 113, suit);
  viewer.seg(body, [460, -180, cfg.handleHeight], [460, 180, cfg.handleHeight], 16, orange);
  for (const side of [-1, 1]) {
    const knee = [118 + side * 220, side * 85, deck + 300];
    const foot = [side * 240, side * 80, deck + 45];
    viewer.seg(body, hip, knee, 82, suit);
    viewer.seg(body, knee, foot, 60, suit);
    viewer.seg(body, foot, [foot[0] + 100, foot[1], foot[2]], 45, dark);
    const elbow = [205, side * 178, deck + 674];
    viewer.seg(body, [30, side * 127, shoulder[2]], elbow, 53, suit);
    viewer.seg(body, elbow, [460, side * 118, cfg.handleHeight], 44, skin);
  }
  const line = viewer.line(group, Array.from({ length: 25 }, () => [0, 0, 0]), '#ffc072');
  line.frustumCulled = false;
  const offset = viewer.line(group, [[0, 0, 0], [0, 0, 0]], '#ffca8d');
  offset.frustumCulled = false;
  offset.visible = !!cfg.eyeOffset;
  return {
    pose(tow, frame) {
      const { loads: { origin }, state, rope } = tow;
      frame.pose(board, state, origin);
      body.position.x = state.shift * 1000;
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
