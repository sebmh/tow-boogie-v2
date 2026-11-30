// Shape-preserving piecewise cubic Hermite interpolation (Fritsch–Carlson / PCHIP).
// Passes exactly through every data point, is C1, never overshoots, keeps flat runs flat
// and gives a tangent (zero-slope) departure where a flat run ends.

export function pchip(xs, ys) {
  const n = xs.length;
  if (n === 1) {
    const y = ys[0];
    return { f: () => y, d: () => 0, xs, ys };
  }
  const h = [];
  const del = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(xs[i + 1] - xs[i]);
    del.push((ys[i + 1] - ys[i]) / h[i]);
  }
  const m = new Array(n).fill(0);
  if (n === 2) {
    m[0] = m[1] = del[0];
  } else {
    for (let i = 1; i < n - 1; i++) {
      if (del[i - 1] === 0 || del[i] === 0 || Math.sign(del[i - 1]) !== Math.sign(del[i])) {
        m[i] = 0;
      } else {
        const w1 = 2 * h[i] + h[i - 1];
        const w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / del[i - 1] + w2 / del[i]);
      }
    }
    m[0] = endSlope(h[0], h[1], del[0], del[1]);
    m[n - 1] = endSlope(h[n - 2], h[n - 3], del[n - 2], del[n - 3]);
  }

  function seg(x) {
    if (x <= xs[0]) return 0;
    if (x >= xs[n - 1]) return n - 2;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  function f(x) {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    const i = seg(x);
    const t = (x - xs[i]) / h[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i]
      + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  }

  function d(x) {
    if (x <= xs[0]) return m[0];
    if (x >= xs[n - 1]) return m[n - 1];
    const i = seg(x);
    const t = (x - xs[i]) / h[i];
    const t2 = t * t;
    return ((6 * t2 - 6 * t) * ys[i] + (3 * t2 - 4 * t + 1) * h[i] * m[i]
      + (-6 * t2 + 6 * t) * ys[i + 1] + (3 * t2 - 2 * t) * h[i] * m[i + 1]) / h[i];
  }

  return { f, d, xs, ys, m };
}

function endSlope(h0, h1, d0, d1) {
  let s = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
  if (d0 === 0 || Math.sign(s) !== Math.sign(d0)) s = 0;
  else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(s) > Math.abs(3 * d0)) s = 3 * d0;
  return s;
}

// Convexity-preserving C1 quadratic spline (Schumaker): passes through every point, uses the
// PCHIP node slopes and inserts one knot per interval so the second derivative is piecewise
// constant and never changes sign. Used for the keel rocker so it can never become S-shaped.
// Falls back to PCHIP when the data is not convex.
export function convexSpline(xs, ys) {
  const base = pchip(xs, ys);
  const n = xs.length;
  if (n < 3) return base;
  const del = [];
  for (let i = 0; i < n - 1; i++) del.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < del.length; i++) if (del[i] < del[i - 1] - 1e-12) return base;
  const m = base.m.slice();
  m[0] = Math.min(m[0], del[0]);
  m[n - 1] = Math.max(m[n - 1], del[n - 2]);
  const pieces = [];
  for (let i = 0; i < n - 1; i++) {
    const x0 = xs[i];
    const h = xs[i + 1] - x0;
    const dm = m[i + 1] - m[i];
    if (Math.abs(dm) < 1e-12) {
      pieces.push({ x0, z0: ys[i], m0: m[i], c: 0 });
      continue;
    }
    const la = (h * (m[i] + m[i + 1] - 2 * del[i])) / dm;
    const a = (Math.max(0, la) + Math.min(h, la + h)) / 2;
    const sBar = (2 * del[i] * h - m[i] * a - m[i + 1] * (h - a)) / h;
    pieces.push({ x0, z0: ys[i], m0: m[i], c: (sBar - m[i]) / (2 * a) });
    const zk = ys[i] + ((m[i] + sBar) / 2) * a;
    pieces.push({ x0: x0 + a, z0: zk, m0: sBar, c: (m[i + 1] - sBar) / (2 * (h - a)) });
  }
  const find = (x) => {
    let k = 0;
    while (k < pieces.length - 1 && x >= pieces[k + 1].x0) k++;
    return pieces[k];
  };
  const f = (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    const p = find(x);
    const t = x - p.x0;
    return p.z0 + p.m0 * t + p.c * t * t;
  };
  const d = (x) => {
    if (x <= xs[0]) return m[0];
    if (x >= xs[n - 1]) return m[n - 1];
    const p = find(x);
    return p.m0 + 2 * p.c * (x - p.x0);
  };
  return { f, d, xs, ys, m, pieces };
}

export function bezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}
