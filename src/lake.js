// Sierra Water by Rehan, MIT (notice in tank.html). Open-water, forward
// branch of lake-swell.js + breeze.js, using spectrum.js dispersion.
// Each row is [kx, ky] rad/m, amplitude m, sine phase rad, frequency rad/s.
const modes = [
  [0.96, -0.36, 0.01904, 0.35],
  [1.15, -0.09, 0.0168, 2.48],
  [0.81, 0.31, 0.0224, 3.11],
  [1.27, 0.55, 0.01344, 5.80],
  [0.88, 1.87, 0.014, 0, 4.49],
  [-1.5, 1.23, 0.011, 0, 4.37],
  [0.21, 3.11, 0.009, 0, 5.53],
];

export function lakeSpectrum(cfg) {
  const angle = (cfg.windDir - 90) * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  return modes.map(([x, y, a, phase, omega]) => {
    const k = Math.hypot(x, y);
    const strength = omega ? 0.5 + cfg.windSpeed / 12 : 1;
    return {
      k, kx: x * c - y * s, ky: y * c + x * s,
      amplitude: a * strength * cfg.lakeStrength / 100,
      phase: omega ? phase : phase + Math.PI / 2,
      omega: omega ?? Math.sqrt(9.81 * k + 0.000074 * k ** 3),
    };
  });
}

// Rebase phases at each moving origin in double precision. The GPU receives
// the same local modes as a probe, with neither frame time nor camera motion.
export function lakeFrame(sea, x, y, time, heading) {
  const c = Math.cos(heading), s = Math.sin(heading);
  const t = Math.min(1, time / 2);
  const waves = sea.lake.map(m => ({
    along: m.kx * c + m.ky * s, across: m.ky * c - m.kx * s,
    phase: (m.kx * (x - sea.cx * time) + m.ky * (y - sea.cy * time)
      + m.phase - m.omega * time) % (2 * Math.PI),
    k: m.k, omega: m.omega, amplitude: m.amplitude * t * t * (3 - 2 * t),
    growth: m.amplitude * 3 * t * (1 - t),
  }));
  return { waves };
}

export function verticalFlow(frame, x = 0, y = 0, depth = 0) {
  if (!frame) return 0;
  if (!frame.waves) return frame.vertical * Math.exp(-frame.k * depth);
  let velocity = 0;
  for (const m of frame.waves) {
    const phase = m.phase + m.along * x + m.across * y;
    velocity += (m.growth * Math.sin(phase) - m.omega * m.amplitude * Math.cos(phase)) * Math.exp(-m.k * depth);
  }
  return velocity;
}
