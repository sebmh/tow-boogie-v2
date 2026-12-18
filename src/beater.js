// V1: a separate, approximate intact soft-top. Dimensions in mm. Only the
// length, approximate tail width, thickness, shaft depth and drive are reported.
import { floatAt, hullMesh, sampleXs, strutX } from './geom.js';
import { RUN_HARDWARE } from './propulsion.js';

export const BEATER = {
  beater: true, L: 1371.6, widest: 510, sternWidth: 370, widestFromBow: 610,
  noseShape: 2, aftShape: 2, bottomMergeX: 740, bottomFull: 2,
  rockerFromBow: 440, rockerH: 45, rockerShape: 2, thickness: 70,
  deckDrop: 0, channelLen: 0, water: 1000,
  boxX: 870, boxL: 420, boxW: 300, boxH: 170, boardMass: 3.5, mBattery: 10,
  mPod: 2.5, mStump: 1.4, mastChord: 115, mastThickness: 17, mastOnPod: 60,
  propX: 310, propD: RUN_HARDWARE.propD, shaftDepth: 250, podLen: 230, podD: 74, thrustDeg: 0,
};

export function buildBeater(p) {
  const mesh = hullMesh(p), x = strutX(p);
  const shaftZ = -p.shaftDepth + (x - p.propX) * Math.tan(p.thrustDeg * Math.PI / 180);
  const span = -shaftZ - p.podD / 2;
  const fairing = {
    c: p.mastChord, thick: p.mastThickness, tc: p.mastThickness / p.mastChord,
    mid: x, le: x + p.mastChord / 2, span,
  };
  const items = [
    { name: 'Soft-top', kg: p.boardMass, x: mesh.areaX, z: p.thickness / 2, length: p.L, height: p.thickness },
    { name: 'Combined forward box', battery: true, kg: p.mBattery, x: p.boxX, z: p.thickness + p.boxH / 2, length: p.boxL, height: p.boxH },
    { name: 'Mast stump and mount', kg: p.mStump, x, z: -span / 2, height: span, length: p.mastChord },
    { name: 'Pod and prop', kg: p.mPod, x: p.propX + 20 + p.podLen / 2, z: shaftZ, length: p.podLen, height: p.podD },
  ];
  const mass = items.reduce((sum, i) => sum + i.kg, 0);
  const centre = (axis) => items.reduce((sum, i) => sum + i.kg * i[axis], 0) / mass;
  const lcg = centre('x'), zcg = centre('z');
  return { mesh, mass, lcg, zcg, items, mast: { x, span, bot: 0, fairing }, float: floatAt(p, mass, lcg, sampleXs(p)) };
}
