import * as THREE from 'three';
import { FOOT_OFFSET } from './rider-board.js';

const V = THREE.Vector3, up = new V(0, 0, 1);
const neoprene = 0x142331, panel = 0x28505e, rubber = 0x0b151e, tape = 0x86e1d6;
const vest = 0xff642d, piping = 0xffaa53, shell = 0xffeee0, skin = 0xc7825b;

// Keep smooth normals across the seams, but give each fabric panel a sharp colour boundary.
export function skinGeometry(rows, colour) {
  const n = rows[0].length, faces = [], colours = [], tint = new THREE.Color();
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n;
    faces.push(a - n, b - n, a, b - n, b, a);
    tint.set(colour(i, j));
    for (let k = 0; k < 6; k++) colours.push(tint.r, tint.g, tint.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const surface = geometry.toNonIndexed();
  surface.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return surface;
}

// Cross sections: height, fore/aft radius, lateral radius, base colour, centre offset.
function form(parent, material, sections, detail, sides = 16) {
  const rows = sections.map(([z, x, y, , dx = 0]) => Array.from({ length: sides }, (_, j) => {
    const a = 2 * Math.PI * j / sides;
    return [dx + x * Math.cos(a), y * Math.sin(a), z];
  }));
  const geometry = skinGeometry(rows, (i, j) => detail?.(i, Math.min(j, sides - 1 - j)) ?? sections[i][3]);
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

function connect(mesh, a, b) {
  const axis = b.clone().sub(a);
  mesh.position.copy(a);
  mesh.scale.z = axis.length();
  mesh.quaternion.setFromUnitVectors(up, axis.normalize());
}

// Bend in a preferred plane while keeping both ends at their simulated contacts.
function joint(a, b, pole, length) {
  const axis = b.clone().sub(a), half = axis.length() / 2;
  axis.normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  return a.clone().lerp(b, .5).addScaledVector(pole, Math.sqrt(Math.max(0, length ** 2 - half ** 2)));
}

function helmet(head, cloth, hard) {
  form(head, cloth, [
    [-109, 0, 0, skin, 46], [-96, 42, 44, skin, 41], [-56, 80, 72, skin, 12],
    [-20, 96, 82, skin], [8, 101, 86, rubber], [37, 99, 86, rubber], [81, 0, 0, skin],
  ], (i, j) => i === 5 && j < 3 ? 0x168597 : i < 4 && j >= 4 ? neoprene : null);
  form(head, hard, [
    [-30, 0, 0, rubber], [-21, 100, 88, rubber, -19], [24, 118, 101, neoprene, -8],
    [38, 122, 104, rubber, -5], [56, 121, 105, shell, -6], [92, 106, 94, shell, -10],
    [122, 71, 66, shell, -12], [134, 34, 34, shell, -12], [137, 0, 0, shell, -12],
  ], (i, j) => i === 5 && (j === 5 || j === 9) ? rubber :
    i >= 4 && j >= 10 ? vest : i === 6 && j === 3 ? neoprene : null, 24);
  form(head, cloth, [[-36, 0, 0, skin], [-24, 19, 15, skin], [12, 0, 0, skin]]).position.x = 91;
}

function limbs(body, side, cloth, hard) {
  const thigh = form(body, cloth, [
    [-.18, 0, 0], [-.11, 74, 67, neoprene], [.08, 97, 90, neoprene], [.32, 88, 84, neoprene],
    [.63, 74, 68, neoprene], [.86, 54, 53, neoprene], [1, 56, 54, rubber], [1.12, 0, 0, rubber],
  ], (i, j) => i >= 3 && i <= 5 && j === 4 ? panel : null);
  const shin = form(body, cloth, [
    [-.12, 0, 0], [0, 57, 55, rubber], [.16, 56, 50, rubber], [.36, 62, 54, panel],
    [.56, 55, 47, panel], [.84, 33, 32, neoprene], [.88, 34, 33, tape], [1.05, 32, 33, rubber],
  ]);
  const boot = form(body, cloth, [
    [0, 0, 0], [0, 115, 47, rubber, 48], [14, 119, 51, rubber, 48], [22, 118, 50, panel, 48],
    [45, 109, 48, neoprene, 45], [69, 67, 41, rubber, 8], [95, 39, 37, neoprene], [103, 0, 0, neoprene],
  ]);
  const sleeve = form(body, cloth, [
    [-.2, 0, 0], [-.12, 54, 57, panel], [.06, 68, 68, panel], [.28, 63, 60, panel],
    [.31, 62, 59, tape], [.6, 54, 50, neoprene], [.93, 41, 40, neoprene], [1.13, 0, 0, neoprene],
  ]);
  const forearm = form(body, cloth, [
    [-.13, 0, 0], [0, 42, 41, neoprene], [.24, 49, 45, panel], [.6, 39, 36, panel],
    [.79, 31, 30, neoprene], [.84, 32, 31, side > 0 ? piping : tape], [1, 27, 26, rubber],
  ]);
  const palm = new THREE.Group();
  body.add(palm);
  form(palm, cloth, [[-35, 0, 0], [-26, 29, 35, skin], [3, 42, 46, skin], [31, 36, 42, skin], [41, 0, 0, skin]]);
  form(palm, cloth, [[-24, 0, 0], [0, 21, 15, skin], [33, 15, 13, skin], [40, 0, 0, skin]])
    .position.set(23, -side * 32, 4);
  if (side < 0) {
    form(palm, hard, [
      [-57, 0, 0], [-51, 21, 21, rubber], [26, 25, 23, rubber], [48, 49, 35, neoprene],
      [67, 49, 35, piping], [73, 43, 31, rubber], [75, 0, 0, rubber],
    ]);
    form(palm, hard, [[73, 21, 17], [82, 20, 16, tape], [84, 0, 0, tape]]);
  }
  return { side, thigh, shin, boot, sleeve, forearm, palm };
}

export function riderView(body, cfg, deckAt) {
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .71 });
  const hard = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32 });
  const torso = new THREE.Group(), head = new THREE.Group(), eyes = new V();
  body.add(torso, head);
  form(torso, cloth, [
    [-111, 0, 0], [-75, 95, 126, neoprene, -17], [-10, 119, 160, neoprene, -14],
    [65, 111, 144, neoprene], [122, 101, 130, panel], [210, 110, 147, neoprene],
    [399, 119, 177, neoprene], [472, 96, 177, neoprene], [505, 74, 120, panel], [527, 59, 65, rubber],
  ]);
  form(torso, cloth, [
    [120, 99, 128], [132, 119, 150, rubber], [182, 124, 157, vest], [190, 119, 153, neoprene],
    [200, 126, 160, vest], [258, 132, 170, vest], [266, 129, 168, neoprene], [302, 132, 173, rubber],
    [310, 134, 177, piping], [385, 140, 191, vest], [438, 127, 182, vest], [492, 96, 151, vest],
    [510, 74, 123, piping], [488, 64, 110, rubber],
  ], (i, j) => {
    if (j === 0 && i > 1) return rubber;
    if (j >= 5 && j <= 6 && i < 11) return neoprene;
    if (i === 10 && j >= 9) return shell;
    if (i === 9 && j === 8) return piping;
  }, 24);
  const neck = form(body, cloth, [[0, 65, 65], [.42, 59, 57, neoprene], [1, 49, 48, skin]]);
  helmet(head, cloth, hard);
  const pairs = [-1, 1].map(side => limbs(body, side, cloth, hard));
  const grip = form(body, hard, [
    [-112, 0, 0], [-108, 24, 24, rubber], [-94, 24, 24, vest], [-88, 17, 17, shell],
    [-47, 16, 16, piping], [47, 15, 15, rubber], [88, 16, 16, piping],
    [94, 17, 17, shell], [108, 24, 24, vest], [112, 0, 0, rubber],
  ]);
  const scale = (cfg.riderHeight ?? 1810) / 1810;
  body.scale.setScalar(scale);
  const lead = cfg.leadFoot === 'left' ? -1 : 1;
  function pose(tow, time, firstPerson) {
    const t = tow.rise, twist = tow.twist ?? 0, shift = tow.state.shift * 1000;
    const knees = tow.stages ? tow.knees : t, squat = tow.stages ? tow.squat : t;
    const stand = tow.stages ? tow.stand : cfg.launch === 'prone' ? t : 0;
    const blend = (flat, kneel, low, high) => flat + knees * (kneel - flat) + squat * (low - kneel) + stand * (high - low);
    const free = THREE.MathUtils.smoothstep(time - (tow.releasedAt ?? time), 0, .48);
    const lean = Math.sin(tow.state.roll ?? 0) * t, flex = Math.min(1, Math.abs(lean) + Math.abs(tow.state.vz) * .25);
    const pull = Math.min(1, tow.rope.tension / 400);
    const deck = deckAt(0) / scale;
    // Clear the deck as the knees pass under the pelvis, including on an aborted rise.
    const tuck = tow.stages ? 4 * knees * (1 - knees) : 0;
    body.position.x = shift;
    const hip = new V(blend(-146, -103, -73, -39), -90 * lean + 39 * lead * squat,
      deck + blend(115, 331, 415, 811 - flex * 155) + 219 * tuck);
    const shoulder = new V(blend(317, 143, 184, 98 - pull * 55), 85 * lean - 43 * lead * squat,
      deck + blend(157, 713, 819, 1288 - flex * 175) + 253 * tuck);
    const spine = shoulder.clone().sub(hip);
    torso.position.copy(hip);
    torso.scale.z = spine.length() / 470;
    torso.quaternion.setFromUnitVectors(up, spine.normalize());
    torso.rotateZ(-lead * squat * .72 - twist * .32 - .18 * knees);
    head.visible = !firstPerson;
    head.position.copy(shoulder).add(new V(172 - 115 * t, 0, 83 + 106 * t));
    head.rotation.set(-.52 * lean, .15 + flex * .15, -lean * .72 - twist * .34);
    connect(neck, shoulder, head.position);
    eyes.copy(head.position).add(new V(92, 0, 5).applyQuaternion(head.quaternion));
    grip.position.set(tow.reach, tow.gripY, tow.handHeight).multiplyScalar(1000 / scale);
    grip.rotation.set(-Math.PI / 2, 0, Math.atan2(tow.gripY, tow.reach), 'ZYX');
    grip.visible = !tow.released;
    for (const { side, thigh, shin, boot, sleeve, forearm, palm } of pairs) {
      const step = side * lead;
      const root = new V(step * 69 * squat, side * (83 - 50 * squat), 0).add(hip);
      const planted = (step * FOOT_OFFSET - shift) / scale;
      const footX = blend(-960, (-338 - shift) / scale, planted, planted);
      const ground = deckAt(footX * scale + shift) / scale;
      const foot = new V(footX, side * (91 - 69 * squat) + lead * 42 * squat,
        ground + 240 * squat * (1 - squat) - (1 - knees) * cfg.overhang);
      boot.position.copy(foot);
      boot.rotation.z = -lead * (Math.PI - squat * (1.53 + step * .53));
      boot.rotation.y = (1 - knees) * .29 - (knees - squat) * .1;
      const ankle = foot.clone().add(new V(0, 0, 68));
      const knee = new V(-545, 95 * side, deck + 73).lerp(new V(44 - shift / scale, side * 91, deck + 56), knees);
      knee.y += side * 97 * tuck;
      const bend = new V(.64 + .52 * step, -lead * .96 - step * twist, .05);
      knee.lerp(joint(root, ankle, bend, 428), squat);
      connect(thigh, root, knee);
      connect(shin, knee, ankle);

      const socket = new V(0, side * 180, 0).applyQuaternion(torso.quaternion).add(shoulder);
      const hand = palm.position;
      if (side > 0) {
        hand.copy(grip.position).lerp(new V(135, 594, -164 + 220 * lean).add(shoulder), free);
        palm.rotation.z = grip.rotation.z * (1 - free) + free * 1.1;
      } else {
        hand.set(343 - 212 * flex - 185 * free, -322 - 96 * t - 157 * flex - free * 80,
          24 - t * (198 + 110 * lean)).add(shoulder);
        palm.rotation.y = -.38;
      }
      const elbow = joint(socket, hand, new V(-.48 * t, side * .78, -.25 - t), side > 0 ? 315 : 319);
      connect(sleeve, socket, elbow);
      connect(forearm, elbow, hand);
    }
    eyes.multiplyScalar(scale).add(body.position);
  }
  return { pose, eyes, grip };
}
