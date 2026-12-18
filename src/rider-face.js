import * as THREE from 'three';

// Share the perimeter with the turned-in edge of the hood. X faces forward, Z up.
const taper = v => 1 + .24 * Math.min(0, v);
const segments = 64;
export function faceRing(x, width, height, z, r = 1) {
  return Array.from({ length: segments }, (_, i) => {
    const angle = i * 2 * Math.PI / segments, v = r * Math.sin(angle);
    return [x, width * r * Math.cos(angle) * taper(v), z + height * v];
  });
}
export const opening = faceRing(62, 61, 89, -11);

function depth(y, z) {
  const v = (z + 11) / 89, u = y / (61 * taper(v));
  const fullness = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  const d = Math.abs(y);
  const mound = (at, height, w, h) => Math.exp(-(((d - at) / w) ** 2 + ((z - height) / h) ** 2));
  const brow = 3 * mound(25, 16, 19, 9) - 4 * mound(26, 1, 16, 9);
  const cheek = 5 * mound(33, -16, 18, 16);
  const bridge = THREE.MathUtils.clamp((18 - z) * .44, 0, 20) * THREE.MathUtils.smoothstep(z, -37, -26);
  const nose = bridge * Math.exp(-((y / 8) ** 2)) + 7 * mound(10, -28, 6, 5);
  const jaw = 6 * mound(0, -49, 28, 17) + 11 * mound(0, -79, 26, 13);
  return 62 + 36 * fullness + Math.min(1, 3 * fullness) * (brow + cheek + nose + jaw);
}

export function faceGeometry() {
  const vertices = [], colours = [], indices = [], tint = new THREE.Color();
  function point(y, z, offset, colour, shade = 1) {
    vertices.push(depth(y, z) + offset, y, z);
    tint.set(colour).multiplyScalar(shade);
    colours.push(tint.r, tint.g, tint.b);
  }
  const n = opening.length;
  for (let i = 0; i <= 32; i++) {
    const r = 1 - i / 32;
    const row = faceRing(62, 61, 89, -11, r);
    for (let j = 0; j < n; j++) {
      const [, y, z] = row[j];
      const socket = Math.exp(-(((Math.abs(y) - 26) / 18) ** 2 + (z / 11) ** 2));
      const nose = Math.exp(-(((Math.abs(y) - 10) / 6) ** 2 + ((z + 16) / 17) ** 2));
      point(y, z, 0, 0xda9463, 1 - .42 * socket - .23 * nose - .28 * r ** 6);
      if (!i) continue;
      const a = i * n + j, b = i * n + (j + 1) % n;
      indices.push(a - n, b - n, a, b - n, b, a);
    }
  }

  // Tapered strips sit on the cheek, brow and lip contours rather than a flat decal.
  function strip(left, right, profile, colour, offset = .6) {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, y = THREE.MathUtils.lerp(left, right, t);
      const [centre, radius] = profile(t, Math.abs(y));
      for (let j = 0; j < 4; j++) {
        const a = vertices.length / 3;
        point(y, centre + radius * (2 * j / 3 - 1), offset, colour);
        if (i && j) indices.push(a - 5, a - 1, a - 4, a - 4, a - 1, a);
      }
    }
  }
  const hair = 0x2c1e19;
  const arch = t => Math.sin(Math.PI * t);
  for (const side of [-1, 1]) {
    const eye = side * 26;
    strip(eye - 18 + side, eye + 18 + side, (t, d) =>
      [12 + 6 * arch(t) + .07 * (d - 26), 3.1 * arch(t) ** .48], hair);
    strip(eye - 14, eye + 14, t => [1 + arch(t), 4.7 * arch(t)], 0xe9ceb0);
    const iris = eye - 2.6;
    strip(iris - 5, iris + 5, t => [2.1, 9 * Math.sqrt(t * (1 - t))], 0x2e1b14, 1.1);
    strip(eye - 14, eye + 14, t => [1 + 5.5 * arch(t), 1.3 * Math.sqrt(arch(t))], hair, 1.5);
    strip(eye - 14, eye + 14, t => [1 - 3.9 * arch(t), .65 * arch(t)], 0x724537, 1.2);
    strip(iris - 2, iris, t => [3.3, arch(t)], 0xffefc9, 1.8);
    strip(side * 9 - 4, side * 9 + 4, t => [-31, 1.5 * arch(t)], 0x613426, 1);
    strip(side * 13 - 12, side * 13 + 12, (t, d) =>
      [-39 - 10 * (d / 25) ** 2, 3.5 * Math.sqrt(arch(t))], hair, 1);
  }
  strip(-20, 20, (t, d) => [-51 + 1.5 * Math.sin(d / 5), 5.4 * arch(t)], 0xb2654b);
  strip(-20, 20, (t, d) => [-50 - .08 * d, 1.1 * arch(t)], 0x502a25, 1.1);
  strip(-7, 7, (t, d) => [-64 + .4 * d, 4.5 * arch(t)], 0x402922);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
