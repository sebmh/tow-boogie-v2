import { DEFAULTS, towEye } from './geom.js';
import { ranges, screen } from './stability-lab.js';
import { outboardWedge } from './wedge.js';

const minLength = 1200, maxLength = 1300, maxBeam = 600;
const stretchLength = ['L', 'Stretch length', 1310, 1370, 10];
const shape = [
  ['L', 'Length', minLength, maxLength, 10], ['widest', 'Beam', 450, maxBeam, 5], ['widestFromBow', 'Widest from bow', 150, 500, 10],
  ['sternWidth', 'Stern', 350, maxBeam, 5], ['aftShape', 'Aft taper', 1, 4, .1], ranges[2], ['deckDrop', 'Deck drop', 0, 75, 5],
  ['rockerH', 'Bow rise', 75, 190, 5], ['rockerFromBow', 'Rocker from bow', 150, 400, 10],
  ['rockerShape', 'Rocker curve', 1.2, 4, .1], ranges[4], ['bottomFull', 'Bottom fullness', 1.1, 4, .1],
];
const placement = [['v2BoxY', 'Case Y (+ right)', -3, 3, 1]];
const mount = [ranges[5], ranges[6], ['thrustDeg', 'Thrust tilt °', -4, 8, .5],
  ['towBar', 'Tow bar', 80, 320, 10], ['podYaw', 'Thrust right °', -5, 5, .5]];
export const families = {
  hull: shape, offset: [...shape, ...placement], install: [...shape, ...mount],
  wedge: [...shape, ...ranges.slice(8)],
};

export function searchFields(family, stretch) {
  return stretch ? [stretchLength, ...families[family].slice(1)] : families[family];
}

export function dimensions(family, bounds = {}, stretch = false) {
  return searchFields(family, stretch).map(([key, name, min, max, step]) => {
    const [low, high] = bounds[key] ?? [min, max];
    const aligned = n => Math.abs(n - Math.round(n)) < 1e-7;
    if (!(low >= min && low <= high && high <= max && aligned((low - min) / step) && aligned((high - min) / step)))
      throw new RangeError(`Invalid ${name} limits.`);
    return { key, name, low, high, step, steps: Math.round((high - low) / step) };
  });
}

export function candidate(template, genes) {
  const { v2BoxY = 0, podYaw = 0, wedgeSpan, wedgeRun, wedgeDeg, ...hull } = genes;
  const p = { ...template, ...hull };
  p.bowHandleX = p.L - (template.L - template.bowHandleX);
  p.channelLen = Math.min(template.channelLen, p.L - p.rockerFromBow);
  p.trackFront = Math.min(template.trackFront, p.channelLen - 5);
  p.plateLen = Math.max(template.plateLen, p.propX + 20 + p.podLen);
  const correction = { v2BoxY, podYaw };
  if (wedgeSpan != null) Object.assign(correction, outboardWedge(p, wedgeSpan, wedgeRun, wedgeDeg));
  return { p, correction, genes };
}

export function assess({ p, correction, genes }, stretch = false) {
  const limit = stretch ? stretchLength[3] : maxLength;
  if (genes && p.L < (stretch ? stretchLength[2] : minLength)) return { issue: 'Length below search range' };
  if (!p.beater && p.L > limit) return { issue: `V2 exceeds the ${limit} mm optimizer limit` };
  if (!p.beater && Math.max(p.widest, p.sternWidth) > maxBeam) return { issue: `V2 exceeds ${maxBeam} mm beam` };
  const fit = screen(p, correction, true);
  if (fit.issue) return fit;
  // Keep existing controls measurable even if they trigger the viewer's wall advisory.
  if (genes && fit.wall < 60) return { issue: 'Channel wall below 60 mm' };
  if (genes && p.channelLen - p.boxFront < 5) return { issue: 'Case front clearance below 5 mm' };
  const aft = p.beater ? 0 : -towEye(p).x;
  fit.footprint = p.L * p.widest / 1e6;
  fit.transport = (p.L + aft) * p.widest / 1e6;
  if (p.beater) return fit;
  fit.carry = fit.mass - p.mBattery;
  // Count separate build operations, not cost or strength.
  const changes = ['propX', 'shaftDepth', 'thrustDeg', 'towBar', 'plateLen'].filter(k => p[k] !== DEFAULTS[k]);
  const extras = [correction.v2BoxY, correction.podYaw, correction.wedge].filter(Boolean);
  return { ...fit, build: fit.layers + changes.length + extras.length };
}

export function pairedHull(template, design) {
  return candidate(template, Object.fromEntries(shape.map(([key]) => [key, design.genes[key]])));
}
