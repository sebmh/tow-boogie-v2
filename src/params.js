import { DEFAULTS } from './geom.js';

const KEY = 'towboogie-hullconcept.v1';
const OLD_DEFAULTS = { channelW: [365], boxL: [462], boxW: [353], boxH: [170], boxBase: [113], mBattery: [12] };

// Nonempty viewer diffs predating the compact hull depend on the old omitted dimensions.
export const V2_1300 = {
  ...DEFAULTS, L: 1300, widest: 580, widestFromBow: 300, sternWidth: 500, aftShape: 2,
  bottomFull: 2, rockerFromBow: 300, rockerH: 150, rockerShape: 2, deckDrop: 25,
  channelLen: 1000, boxFront: 990, trackFront: 995, bowHandleX: 1180,
};

export function isStockHull(p) {
  return Object.keys(DEFAULTS).every(k => p[k] === DEFAULTS[k]);
}

export function loadParams(storage) {
  const p = { ...DEFAULTS };
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(KEY) || '{}');
    if (saved._diff && !saved._base && Object.keys(DEFAULTS).some(k => Object.hasOwn(saved, k)))
      Object.assign(p, V2_1300);
    for (const [k, v] of Object.entries(saved)) {
      if (!Object.hasOwn(DEFAULTS, k) || !Number.isFinite(+v)) continue;
      // Legacy full snapshots included the old defaults. New diffs can explicitly select the Storm case.
      if (!saved._diff && OLD_DEFAULTS[k]?.includes(+v)) continue;
      p[k] = +v;
    }
  } catch (error) {
    console.warn('Could not read viewer settings; using defaults.', error);
  }
  return p;
}

export function saveParams(p, storage = localStorage) {
  const diff = Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== DEFAULTS[k]));
  storage.setItem(KEY, JSON.stringify({ _diff: true, _base: 'compact1250', ...diff }));
}
