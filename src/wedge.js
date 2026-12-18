import { bottomHalf } from './geom.js';

// X is forward of the transom. The run is horizontal, not the sloping face length.
export function wedgeGeometry({ wedgeSpan: span, wedgeRun: run, wedgeY: y, wedgeDeg }) {
  const angle = wedgeDeg * Math.PI / 180;
  return { span, run, y, angle, drop: run * Math.tan(angle) };
}

export function wedgeSpec(settings) {
  const { span, run, y, drop } = wedgeGeometry(settings);
  return `Underbody wedge: ${span} mm span, ${run} mm run, ${drop.toFixed(2)} mm aft drop (${settings.wedgeDeg}°), Y ${y} mm`;
}

export function outboardWedge(p, wedgeSpan, wedgeRun, wedgeDeg) {
  const wedgeY = Math.min(300, Math.floor((p.sternWidth - wedgeSpan - 10) / 10) * 5);
  return { wedge: true, wedgeSpan, wedgeRun, wedgeDeg, wedgeY };
}

export function wedgeIssue(p, cfg) {
  if (p.beater || !cfg.wedge) return;
  const { span, run, y, drop } = wedgeGeometry(cfg);
  if (!(span >= 20 && span <= 90 && run >= 25 && run <= 120 && cfg.wedgeDeg >= .5 && cfg.wedgeDeg <= 10 && drop > 0))
    return 'Check wedge span (20–90 mm), run (25–120 mm) and angle (0.5–10°).';
  // The flat stern widens monotonically ahead of X=0. Keep the entire bond
  // outboard of the channel, plate and centreline hardware, even over the floor.
  const inner = Math.max(p.channelLen ? p.channelW / 2 : 0, p.plateW / 2, p.towW / 2, p.stockD / 2);
  if (!(run <= Math.min(p.L - p.rockerFromBow, p.bottomMergeX) && y - span / 2 >= inner + 5 &&
      y + span / 2 <= Math.min(bottomHalf(p, 0), bottomHalf(p, run)) - 5))
    return 'Wedge needs 5 mm clearance from the channel, hardware and starboard edge on the flat underside.';
}
