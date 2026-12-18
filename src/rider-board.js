// North Swell 2023 3'10" catalogue envelope. Shape below is an estimate.
export const SWELL = { boardLength: 1168.4, boardWidth: 479.425, boardThickness: 73.025, boardVolume: 28 };
export const SWELL_RIDER = { ...SWELL, mastX: -280, riderMass: 70, riderHeight: 1810, leadFoot: 'right', launch: 'prone' };
export const FOOT_OFFSET = 235;

// Half-section across the board: bevel, rail, shoulder and recessed deck.
const contour = [[0, 0], [.66, 0], [1, .33], [1, .75], [.86, 1], [.69, .92], [0, .92]];
const sections = 48;

function profile(x, length, width) {
  const u = 2 * x / length;
  const t = (u - .14) / (u > .14 ? .86 : 1.14);
  const half = width / 2 * (u > .14 ? Math.sqrt(Math.max(0, 1 - t * t)) : 1 - .44 * t * t);
  const rocker = .064 * Math.max(0, u) ** 3 + .012 * Math.min(0, u) ** 2;
  return { x, half, rocker, taper: Math.abs(t) };
}

export function mastMount(cfg, thickness) {
  const x = cfg.mastX / 1000, halfChord = cfg.foilMastChord / 2000;
  const length = cfg.boardLength / 1000, width = cfg.boardWidth / 1000;
  for (const end of [x - halfChord, x + halfChord]) {
    if (Math.abs(end) >= length / 2 || profile(end, length, width).half < halfChord * thickness) {
      throw new RangeError('Foil mast extends outside the Swell. Move it inboard or reduce its chord.');
    }
  }
  return profile(x, length, width).rocker;
}

// Integrate matching strips between the same section vertices as the mesh.
export function riderBoard(cfg) {
  const length = cfg.boardLength / 1000, width = cfg.boardWidth / 1000, height = cfg.boardThickness / 1000;
  const dx = length / sections;
  const stations = Array.from({ length: sections + 1 }, (_, i) => {
    const row = profile((i - sections / 2) * dx, length, width);
    return { ...row, area: 2 * row.half * dx * (i === 0 || i === sections ? .5 : 1) };
  });
  const fullness = submergedArea({ area: 1, thick: 1 }, 1);
  const thickness = (row, exponent) => height * (1 - .88 * row.taper ** exponent);
  const litres = exponent => 1000 * fullness * stations.reduce((v, row) => v + row.area * thickness(row, exponent), 0);
  // Hold length, beam and rail thickness fixed; vary longitudinal fullness.
  let lo = .12, hi = 20;
  const min = litres(lo), max = litres(hi);
  if (!(cfg.boardVolume >= min && cfg.boardVolume <= max)) {
    throw new RangeError(`Board volume must be ${Math.ceil(min * 10) / 10}–${Math.floor(max * 10) / 10} L for these dimensions. Change volume or dimensions.`);
  }
  for (let i = 0; i < 36; i++) {
    const mid = (hi + lo) / 2;
    if (litres(mid) < cfg.boardVolume) lo = mid;
    else hi = mid;
  }
  const rings = [];
  const strips = stations.map(row => {
    const { x, half, rocker, area } = row, thick = thickness(row, hi);
    const points = contour.map(([y, z]) => [x, half * y, rocker + thick * z]);
    rings.push([...points, ...points.slice(1, -1).reverse().map(([x, y, z]) => [x, -y, z])]);
    return { x, area, rocker, thick };
  });
  return { rings, strips, area: strips.reduce((sum, strip) => sum + strip.area, 0) };
}

// Integrate the submerged height of each linear panel across the half-beam.
export function submergedArea(strip, depth) {
  if (!strip.thick) return strip.area * depth;
  const h = depth / strip.thick;
  let sum = 0;
  for (let i = 1; i < contour.length; i++) {
    const [y0, z0] = contour[i - 1], [y1, z1] = contour[i];
    const low = Math.min(z0, z1), high = Math.max(z0, z1);
    if (h <= low || y0 === y1) continue;
    const mean = h >= high ? h - (low + high) / 2 : (h - low) ** 2 / (2 * (high - low));
    sum += (y1 - y0) * mean;
  }
  return strip.area * strip.thick * sum;
}
