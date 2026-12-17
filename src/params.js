import { DEFAULTS } from './geom.js';

const KEY = 'towboogie-hullconcept.v1';
const OLD_DEFAULTS = { channelW: [365], boxL: [462], boxW: [353], boxH: [170], boxBase: [113], mBattery: [12] };

export function loadParams() {
  const p = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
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

export function saveParams(p) {
  const diff = Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== DEFAULTS[k]));
  localStorage.setItem(KEY, JSON.stringify({ _diff: true, ...diff }));
}
