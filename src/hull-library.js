import { DEFAULTS } from './geom.js';
import { RAILS } from './rails.js';

const key = 'towboogie-designs.v1';
const mounting = ['v2BoxY', 'podYaw', 'sealedBox', 'wedge', 'wedgeY', 'wedgeSpan', 'wedgeRun', 'wedgeDeg'];

export function installation(settings = RAILS) {
  return Object.fromEntries(mounting.map(k => [k, settings[k]]));
}

function variant({ name, p, mount }) {
  const legacy = typeof mount?.flap === 'boolean' && mount.wedge == null;
  if (legacy) mount = { ...installation(), ...mount };
  if (typeof name !== 'string' || !name.trim() || name.length > 40 || !p || p.beater || p.L < 1000 || p.L > 1600 ||
      !Object.keys(DEFAULTS).every(k => Number.isFinite(p[k])) ||
      !mounting.every(k => typeof RAILS[k] === 'boolean' ? typeof mount?.[k] === 'boolean' : Number.isFinite(mount?.[k]))) {
    throw new RangeError('Invalid V2 design. Check the name, dimensions and installation.');
  }
  return { name: name.trim(), p: Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, p[k]])), mount: installation(mount),
    ...(legacy && mount.flap ? { retiredTab: true } : {}) };
}

function stored(storage) {
  const items = JSON.parse(storage.getItem(key) ?? '[]');
  if (!Array.isArray(items)) throw new RangeError('Invalid local design library.');
  return items;
}

export function readDesigns(storage = localStorage) {
  return stored(storage).map(variant);
}

export function saveDesign(design, storage = localStorage) {
  const next = variant(design);
  const raw = stored(storage), items = raw.map(variant);
  if (['Stock V2', 'Current draft', 'Recorded hull', ...items.map(item => item.name)]
    .some(name => name.toLowerCase() === next.name.toLowerCase())) {
    throw new RangeError('That name is taken. Use a new name to save a copy.');
  }
  items.push(next);
  storage.setItem(key, JSON.stringify([...raw, next]));
  return items;
}
