import { section } from '../../src/geom.js';

const subtract = (a, b) => a.map((x, i) => x - b[i]);
const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];

// The viewer duplicates vertices at hard edges. Its continuous deck also has
// a T-junction where the notch ends. Split that triangle, not the hull shape.
export function hullSurface(p, reference, pose) {
  const { positions, indices } = reference.model.mesh;
  const angle = pose.trimDeg * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  const seam = p.channelLen ? section(p, p.channelLen, true) : null;
  const edges = new Map(), faces = [];
  let volumeM3 = 0;
  function transform([x, y, z]) {
    const dx = x / 1000 - reference.cgX, dz = z / 1000 - reference.cgZ;
    return [dx * c - dz * s, y / 1000, pose.cgHeightM + dx * s + dz * c];
  }
  function add(vertices) {
    const [a, b, c] = vertices.map(transform);
    const normal = cross(subtract(b, a), subtract(c, a)), size = Math.hypot(...normal);
    if (!(size > 1e-14)) throw new Error('Degenerate STL triangle');
    volumeM3 += normal.reduce((sum, n, i) => sum + n * a[i], 0) / 6;
    const ids = vertices.map(v => v.join(','));
    for (let i = 0; i < 3; i++) {
      const u = ids[i], v = ids[(i + 1) % 3], key = [u, v].sort().join('|');
      const edge = edges.get(key) ?? { count: 0, balance: 0 };
      edge.count++;
      edge.balance += u < v ? 1 : -1;
      edges.set(key, edge);
    }
    faces.push(`facet normal ${normal.map(x => x / size).join(' ')}
  outer loop
    vertex ${a.join(' ')}
    vertex ${b.join(' ')}
    vertex ${c.join(' ')}
  endloop
endfacet`);
  }
  for (let i = 0; i < indices.length; i += 3) {
    const v = indices.slice(i, i + 3).map(j => Array.from(positions.subarray(j * 3, j * 3 + 3)));
    if (new Set(v.map(a => a.join(','))).size < 3) continue; // collapsed bow
    const j = seam ? v.findIndex(([x, y, z], k) => {
      const b = v[(k + 1) % 3];
      return x === Math.fround(seam.x) && z === Math.fround(seam.D)
        && b[0] === x && b[2] === z && Math.abs(y - b[1]) > 2 * seam.c;
    }) : -1;
    if (j < 0) add(v);
    else {
      const a = v[j], b = v[(j + 1) % 3], tip = v[(j + 2) % 3];
      const y = Math.sign(a[1]) * Math.fround(seam.c);
      const left = [a[0], y, a[2]], right = [a[0], -y, a[2]];
      add([a, left, tip]);
      add([left, right, tip]);
      add([right, b, tip]);
    }
  }
  if (!(volumeM3 > 0) || [...edges.values()].some(e => e.count !== 2 || e.balance !== 0)) {
    throw new Error('Hull must be closed, manifold and outward oriented');
  }
  return { stl: `solid hull\n${faces.join('\n')}\nendsolid hull\n`, volumeM3, triangles: faces.length };
}
