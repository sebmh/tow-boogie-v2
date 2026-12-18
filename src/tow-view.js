import * as THREE from 'three';
import { MASTS } from './tow.js';
import { riderBoard } from './rider-board.js';
import { riderView, skinGeometry } from './rider-view.js';

export function boardGeometry(cfg, rings = cfg.boardVolume && riderBoard(cfg).rings) {
  if (!cfg.boardVolume) {
    const geometry = new THREE.CylinderGeometry(1, 1, cfg.boardThickness, 64);
    geometry.rotateX(Math.PI / 2);
    geometry.scale(cfg.boardLength / 2, cfg.boardWidth / 2, 1);
    return geometry.translate(0, 0, cfg.boardThickness / 2);
  }
  const rows = rings.map(row => row.map(p => p.map(v => v * 1000)));
  const tail = rows[0].map(() => [rows[0][0][0], 0, (rows[0][0][2] + rows[0][6][2]) / 2]);
  return skinGeometry([tail, ...rows], (i, j) => {
    const edge = Math.min(j, 11 - j);
    if (i < 5 || i === 38 || i === 40) return 0xff6734;
    if (edge === 2) return 0x105469;
    if (edge === 3) return i < 39 ? 0x35cfbc : 0xffad4f;
    return edge === 4 ? 0x86cfc8 : 0xfff5dc;
  });
}

// A single mipmapped tread for both pads, with a recessed centre groove.
function deckPad(rings) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#101f2b';
  ctx.fillRect(0, 0, 1024, 384);
  for (const y of [0, 197]) {
    for (const [x, width, colour] of [[0, 88, '#f37744'], [97, 397, '#29505b'], [504, 520, '#35717a']]) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.roundRect(x, y, width, 187, 16);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#06132166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = -384; x < 1024; x += 32) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 384, 384);
    ctx.moveTo(x, 384);
    ctx.lineTo(x + 384, 0);
  }
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const vertices = [], uv = [], indices = [];
  const rows = rings.slice(3, 41);
  const quad = (a, b, c, d) => indices.push(a, b, c, c, b, d);
  rows.forEach((row, i) => {
    const [x, width, z] = row[5], end = Math.min(i, rows.length - 1 - i);
    const half = width * 1000 * (end === 0 ? .68 : end === 1 ? .91 : .99);
    const kick = Math.max(0, 3 - i) * 9;
    const top = z * 1000 + 4 + kick;
    for (const side of [1, -1]) {
      vertices.push(x * 1000, side * half, top);
      uv.push(i / (rows.length - 1), (side + 1) / 2);
    }
    for (const side of [1, -1]) {
      vertices.push(x * 1000, side * half, z * 1000);
      uv.push(i / (rows.length - 1), (side + 1) / 2);
    }
    const a = 4 * i;
    if (i) {
      quad(a - 4, a - 3, a, a + 1);
      quad(a - 2, a - 4, a + 2, a);
      quad(a - 3, a - 1, a + 1, a + 3);
    } else quad(0, 2, 1, 3);
    if (i === rows.length - 1) quad(a, a + 1, a + 2, a + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, roughness: .92 }));
}

function wingMesh(wing, material) {
  const rows = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 20 - 1;
    const width = wing.shape === 'ellipse' ? Math.sqrt(1 - u * u) : 1 - 2 * (1 - wing.chord / wing.root) * Math.abs(u);
    const chord = 1000 * wing.root * width;
    const row = [];
    for (let j = 0; j < 32; j++) {
      const a = j * Math.PI / 16, x = (1 - Math.cos(a)) / 2;
      const camber = -wing.profile.zero * 0.04 * x * (1 - x);
      const thickness = 0.5 * wing.profile.thickness * Math.sin(a) * (1.35 - 0.7 * x);
      row.push([chord * (0.25 - x), u * wing.span * 500, chord * (camber + thickness)]);
    }
    rows.push(row.reverse());
  }
  const geometry = skinGeometry(rows, (i, j) => {
    const tip = Math.min(i, 41 - i);
    if (tip <= 2) return 0xff7234;
    if (tip === 4 || j === 0 || j === 30) return 0x62d9cb;
    return 0x386479;
  });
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
  const mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const alloy = mat('#668597', .32, .4), dark = mat('#152834', .38, .18);
  const foil = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .27, metalness: .15, side: THREE.DoubleSide });
  const { cfg, front, tail } = tow;
  const rings = cfg.boardVolume && riderBoard(cfg).rings;
  const resin = new THREE.MeshStandardMaterial({ vertexColors: !!rings, roughness: .31 });
  board.add(new THREE.Mesh(boardGeometry(cfg, rings), resin));
  if (rings) board.add(deckPad(rings));
  function deckAt(x) {
    if (!rings) return cfg.boardThickness;
    const index = THREE.MathUtils.clamp((x / cfg.boardLength + .5) * (rings.length - 1), 3, 40);
    const i = Math.floor(index);
    return 4 + 1000 * THREE.MathUtils.lerp(rings[i][6][2], rings[i + 1][6][2], index - i);
  }
  const { pose: poseRider, eyes } = riderView(body, cfg, deckAt);
  const { foilMastChord: chord, mastX: x, mastLength: length } = cfg;
  const mount = tow.mountZ * 1000, foilZ = mount - length;
  const thickness = chord * MASTS[cfg.mastProfile].thickness;
  const rows = [0, .05, .065, .7, .73, .75, .88, .91, 1].map(u => Array.from({ length: 24 }, (_, j) => {
    const a = j * Math.PI / 12;
    return [chord * .5 * Math.cos(a), thickness * .5 * Math.sin(a) * (.96 + .3 * Math.cos(a)), length * u];
  }));
  const mast = new THREE.Mesh(skinGeometry(rows, (i, j) => {
    if (i === 2 || i === 7) return 0xff7234;
    if (i === 4 || j === 0 || j === 23) return 0x7de6da;
    return i === 6 ? 0x277789 : 0x192c3d;
  }), foil);
  mast.position.set(x, 0, foilZ);
  board.add(mast);
  const plate = Math.min(chord * .8, cfg.boardLength / 2 - Math.abs(x));
  viewer.rbox(board, [x - plate, x + plate], [-61, 61], [mount - 12, mount + 2], 19, 3, dark);
  for (const end of [-1, 1]) for (const side of [-1, 1]) {
    viewer.cylZ(board, mount - 14, mount - 11, 7, x + end * plate * .8, side * 44, alloy);
  }
  viewer.cylX(board, tail.x * 1000, front.x * 1000, cfg.fuselageD / 2, 0, foilZ, alloy);
  viewer.cylX(board, x - chord * .55, x + chord * .55, cfg.fuselageD * .64, 0, foilZ, dark);
  for (const wing of [front, tail]) {
    const mesh = wingMesh(wing, foil);
    mesh.position.set(wing.x * 1000, 0, foilZ);
    board.add(mesh);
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
      eyes.applyMatrix4(board.matrix);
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
      group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    },
  };
}
