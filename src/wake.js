// Running water surface around the planing hull: linearised steady free surface under a moving pressure patch
// (Havelock). The wetted bottom becomes a patch carrying the Savitsky lift at Savitsky's centre of pressure:
// a flat-plate planing load (peak at the spray root, zero at the transom) plus a hydrostatic part (deepest at
// the transom). Solved by FFT on a periodic grid; a little Rayleigh damping makes the waves trail astern and fade.
// Earth frame, mm: x forward with x = 0 at the transom, y starboard, z up from calm water.
const G = 9.81, RHO = 1000;
export const WAKE_GRID = { nx: 512, ny: 128, dx: 62.5, behind: 27000, smooth: 50 };

const tables = new Map();
function table(n) {
  if (tables.has(n)) return tables.get(n);
  const rev = new Uint32Array(n), bits = Math.log2(n), cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  const t = { rev, cos, sin };
  tables.set(n, t);
  return t;
}

// In-place radix-2 complex FFT of n values at off, off + st, … (inv: +i exponent, no scaling).
function fft(re, im, n, off, st, inv) {
  const { rev, cos, sin } = table(n), sg = inv ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (i < j) {
      const a = off + i * st, b = off + j * st;
      let t = re[a]; re[a] = re[b]; re[b] = t;
      t = im[a]; im[a] = im[b]; im[b] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step], wi = sg * sin[k * step];
        const a = off + (i + k) * st, b = a + half * st;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
}

function fft2(re, im, nx, ny, inv) {
  for (let j = 0; j < ny; j++) fft(re, im, nx, j * nx, 1, inv);
  for (let i = 0; i < nx; i++) fft(re, im, ny, i, nx, inv);
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FD = (u) => Math.asin(Math.sqrt(u)) - Math.sqrt(u * (1 - u)); // ∫ √(s/(1−s)) ds
const FH = (u) => u - (u * u) / 2; // ∫ (1 − s) ds
const FS = (e) => (e * Math.sqrt(1 - e * e) + Math.asin(e)) / 2; // ∫ √(1−η²) dη

// U m/s, tau rad, Lw (wetted keel length), lp (centre of pressure from transom) in mm, N (normal force) in N,
// half(xh) = flat-bottom half-width (mm) at hull X. Returns the raw linear surface on the grid (mm).
export function wakeField({ U, tau, Lw, lp, N, half }) {
  const { nx, ny, dx, smooth } = WAKE_GRID, ix0 = Math.round(WAKE_GRID.behind / dx), h = dx / 1000;
  const c = Math.cos(tau), Lx = Lw * c, xcp = lp * c, cells = [];
  for (let i = 0; (i - 0.5) * dx < Lx; i++) {
    const x = i * dx, x0 = Math.max(0, x - dx / 2), x1 = Math.min(Lx, x + dx / 2);
    if (x1 <= x0) continue;
    const s0 = x0 / Lx, s1 = x1 / Lx, b = half(((x0 + x1) / 2) / c), cD = FD(s1) - FD(s0), cH = FH(s1) - FH(s0);
    if (!(b > 0)) continue;
    for (let j = -Math.ceil(b / dx + 1); j <= Math.ceil(b / dx + 1); j++) {
      const e0 = clamp((j * dx - dx / 2) / b, -1, 1), e1 = clamp((j * dx + dx / 2) / b, -1, 1);
      if (e1 <= e0) continue;
      const sp = (FS(e1) - FS(e0)) * b;
      cells.push([ix0 + i, (j + ny) % ny, (x0 + x1) / 2, cD * sp, cH * sp]);
    }
  }
  // Scale both parts so the patch carries N with its centre at lp (both ≥ 0).
  let SD = 0, SDx = 0, SH = 0, SHx = 0;
  for (const [, , x, d, hh] of cells) { SD += d; SDx += d * x; SH += hh; SHx += hh * x; }
  const Nz = N * c, det = SD * SHx - SH * SDx;
  let kD = det ? (Nz * SHx - SH * Nz * xcp) / det : Nz / SD, kH = det ? (SD * Nz * xcp - SDx * Nz) / det : 0;
  if (kH < 0) { kH = 0; kD = Nz / SD; } else if (kD < 0) { kD = 0; kH = Nz / SH; }

  const re = new Float64Array(nx * ny), im = new Float64Array(nx * ny);
  for (const [i, j, , d, hh] of cells) re[j * nx + i] += (kD * d + kH * hh) / (h * h);
  fft2(re, im, nx, ny, false);
  // ζ̂ = −(p̂/ρ)·k / (g·k − (U·kx + iε)²): waves only astern, damped over ~12 m; Gaussian smoothing of the grid.
  const eps = U / 12, sg = smooth / 1000, Lxm = nx * h, Lym = ny * h;
  for (let j = 0; j < ny; j++) {
    const ky = (2 * Math.PI * (j < ny / 2 ? j : j - ny)) / Lym;
    for (let i = 0; i < nx; i++) {
      const q = j * nx + i, kx = (2 * Math.PI * (i < nx / 2 ? i : i - nx)) / Lxm, k = Math.hypot(kx, ky);
      if (!k) { re[q] = im[q] = 0; continue; }
      const ar = G * k - (U * kx) ** 2 + eps * eps, ai = -2 * U * kx * eps, den = ar * ar + ai * ai;
      const f = (-k / RHO) * Math.exp(-0.5 * (k * sg) ** 2), hr = (f * ar) / den, hi = (-f * ai) / den;
      const a = re[q], b = im[q];
      re[q] = a * hr - b * hi;
      im[q] = a * hi + b * hr;
    }
  }
  fft2(re, im, nx, ny, true);
  const z = new Float32Array(nx * ny), sc = 1000 / (nx * ny);
  for (let q = 0; q < z.length; q++) z[q] = re[q] * sc;
  return { nx, ny, dx, ix0, z, kD, kH, Lx };
}

// Bilinear sample of a raw field at earth (x, y) mm; periodic across, clamped along.
export function sampleField(f, x, y) {
  const u = clamp(x / f.dx + f.ix0, 0, f.nx - 1.001), v = y / f.dx;
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const row = (jj) => ((jj % f.ny) + f.ny) % f.ny * f.nx;
  const r0 = row(j), r1 = row(j + 1);
  return (f.z[r0 + i] * (1 - a) + f.z[r0 + i + 1] * a) * (1 - b) + (f.z[r1 + i] * (1 - a) + f.z[r1 + i + 1] * a) * b;
}
