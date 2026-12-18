import * as THREE from 'three';

function randomStream(seed) {
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
}

// A periodic slope/noise/cell atlas following Sierra Water's mipmapped
// surfaceAtlas technique (MIT). Each layer is sampled in a different basis.
export function rippleAtlas() {
  const n = 256, random = randomStream(725), data = new Uint8Array(n * n * 4);
  const field = Float32Array.from({ length: n * n }, random);
  const height = new Float32Array(field.length);
  const at = (x, y) => (x & 255) + (y & 255) * n;
  const fade = t => t * t * (3 - 2 * t);
  function sample(x, y, scale) {
    const i = Math.floor(x / scale), j = Math.floor(y / scale);
    const a = fade(x / scale - i), b = fade(y / scale - j);
    const get = (u, v) => field[at(u * scale, v * scale)];
    return (1 - b) * ((1 - a) * get(i, j) + a * get(i + 1, j)) +
      b * ((1 - a) * get(i, j + 1) + a * get(i + 1, j + 1));
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = at(x, y), a = sample(x, y, 32), b = sample(x, y, 16);
    const u = x + a * 11, v = y + b * 9;
    height[i] = 0.54 * sample(u, v, 16) + 0.3 * sample(u, v, 8) + 0.12 * sample(u, v, 4) + 0.04 * sample(u, v, 2);
    data[4 * i + 2] = Math.round(255 * (a * 0.35 + height[i] * 0.65));
    let first = Infinity, second = Infinity;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const cx = Math.floor(u / 12.8) + k, cy = Math.floor(v / 12.8) + j;
      const cell = (cx + 20) % 20 + 20 * ((cy + 20) % 20);
      const d = (u / 12.8 - cx - field[cell]) ** 2 + (v / 12.8 - cy - field[cell + 400]) ** 2;
      second = Math.min(second, Math.max(first, d));
      first = Math.min(first, d);
    }
    data[4 * i + 3] = Math.min(255, 430 * (Math.sqrt(second) - Math.sqrt(first)));
  }
  const pack = x => Math.max(0, Math.min(255, 128 + x * 1050));
  for (let i = 0; i < height.length; i++) {
    const x = i % n, y = i >> 8;
    data[4 * i] = pack(height[at(x + 1, y)] - height[at(x - 1, y)]);
    data[4 * i + 1] = pack(height[at(x, y + 1)] - height[at(x, y - 1)]);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

// Paint individual sunlit faces, scree, coves and branching firs once,
// rather than instancing a forest in every reflection pass.
export function skyline(compact) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = compact ? 4096 : 8192, h = canvas.height = w / 4;
  const ctx = canvas.getContext('2d'), random = randomStream(358);
  ctx.scale(w / 8192, w / 8192);
  const sky = ctx.createLinearGradient(0, 0, 0, 2048);
  for (const [y, colour] of [[0, '#245993'], [.72, '#73abd1'], [.85, '#a2c9d7'], [.94, '#ffe1b0'], [1, '#ffa56e']]) sky.addColorStop(y, colour);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 8192, 2048);
  for (let i = 0; i < 145; i++) {
    const x = random() * 8192, y = 1270 + random() * 640;
    for (let j = 0; j < 36; j++) {
      ctx.fillStyle = j < 20 ? '#ffead122' : '#f4b39311';
      ctx.beginPath();
      ctx.ellipse(x + random() * 260, y + random() * 22, 12 + random() * 70, 1 + random() * 7, -0.05, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  function pine(x, y, size, light) {
    ctx.fillStyle = light ? '#405a48' : '#172f30';
    ctx.fillRect(x - size * .015, y - size, size * .03, size);
    for (let i = 0; i < 9; i++) {
      const z = y - size + size * .088 * i, r = size * (.034 + .012 * i);
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(x - r * (.55 + random()), z + size * .19);
      ctx.lineTo(x, z + size * .14);
      ctx.lineTo(x + r * (.55 + random()), z + size * .18);
      ctx.fill();
    }
  }
  const layers = [['#77829b', '#f5be99'], ['#51647d', '#b19283'], ['#375361', '#718280'], ['#213f43', '#566554']];
  for (const [layer, [shadow, light]] of layers.entries()) {
    const ridge = new Float32Array(8193);
    for (let step = 1024; step >= 2; step /= 2) for (let i = step / 2; i < 8192; i += step) {
      ridge[i] = (ridge[i - step / 2] + ridge[i + step / 2]) / 2 + (random() - .5) * step ** .87;
    }
    for (let x = 0; x < 8192; x++) {
      const a = (x / 8192 - .5) * 2 * Math.PI, u = a + .363;
      const valley = Math.min(1, Math.abs(u) * 4.4);
      const base = [173, 104, 58, 19][layer] * (.8 + .33 * Math.sin(11 * a + layer * 3));
      const z = Math.max(2, base + ridge[x] * [1, .75, .33, .14][layer]) * (.27 + .73 * valley);
      const face = (ridge[x] - ridge[(x + 21) % 8192]) * Math.sign(u);
      const top = 2048 - z;
      ctx.fillStyle = shadow;
      ctx.fillRect(x, top, 1, z);
      for (let d = 0; d < z; d += 3) {
        const f = face + 9 * Math.sin(x * .052 + d * .09) + 4 * Math.sin((x - d) * .32) + random() * 7;
        const snow = layer === 0 && z - d > 152 + f * .8 + 13 * Math.cos(x * .12 + d * .2);
        ctx.fillStyle = snow ? (f > 1 ? '#fff1cf' : '#b7bcc9') : light;
        ctx.globalAlpha = snow ? .9 : Math.min(.85, Math.max(0, f / 30)) * (1 - d / z);
        ctx.fillRect(x, top + d, 1, 3);
      }
      ctx.globalAlpha = 1;
      if (layer >= 2 && random() < .55) pine(x, top + 3, 3 + random() ** 2 * (layer === 3 ? 16 : 9), random() < .2);
    }
  }
  for (const [mid, width, scale] of [[2950, 565, .8], [4700, 490, .58], [1830, 750, 1], [6560, 930, .9], [5290, 350, 1.2]]) {
    for (let x = mid - width; x <= mid + width; x++) {
      const taper = 1 - ((x - mid) / width) ** 2;
      const y = 2048 - taper * (28 + 12 * Math.sin(x * .03) + random() * 4);
      ctx.fillStyle = '#233b34';
      ctx.fillRect(x, y, 1, 2048 - y);
      if (random() < .34) pine(x, y + 4, scale * taper * (22 + 90 * random() ** 3), random() < .32);
      if (random() < .33) {
        ctx.fillStyle = random() < .4 ? '#96816a' : '#524f44';
        ctx.beginPath();
        ctx.ellipse(x, 2048, 2 + random() * 11, 1 + random() * taper * 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  return map;
}
