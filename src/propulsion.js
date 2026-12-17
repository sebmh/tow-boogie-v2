// Quasi-steady, forward motoring only. No hardware interface. See README for
// project targets vs assumed winding, electrical losses and open-water curve.
import { clamp } from './geom.js';

export const DRIVE = {
  cells: 12, capacity: 50, charge: 90, packResistance: 25, packLimit: 150, minCell: 3,
  dcLimit: 110, phaseLimit: 160, controllerEfficiency: 97,
  kv: 120, motorResistance: 22, lossCurrent: 3,
  propPitch: 150, blades: 3, staticKT: 0.25, propEfficiency: 78, profileKQ: 0.004,
  ventLoss: 45,
};

// Measured-run hardware, not a model of the previous hull. The winding,
// prop blade count and electrical settings are deliberately not inferred.
export const RUN_HARDWARE = { cells: 12, capacity: 24, propD: 153, propPitch: 152.4 };
// Short-step pack-to-controller response, including wiring. Not cell ESR.
export const V1_DRIVE = {
  ...DRIVE, cells: RUN_HARDWARE.cells, capacity: RUN_HARDWARE.capacity,
  propPitch: RUN_HARDWARE.propPitch, packResistance: 17.53,
};

export function submergedFraction(depth, radius) {
  const h = clamp(depth / radius, -1, 1);
  return (Math.acos(-h) + h * Math.sqrt(1 - h * h)) / Math.PI;
}

// First-quadrant surrogate, NOT a measured KT/KQ map. Momentum theory puts
// a lower bound on shaft power, including when advance speed is zero.
export function propeller(p, config, rpm, inflow, immersion, ventilation) {
  const n = rpm / 60, d = p.propD / 1000, pitchRatio = config.propPitch / p.propD;
  const advance = n > 0 ? inflow / (n * d) : 0;
  const solidity = config.blades / 3;
  const load = immersion * (1 - ventilation * config.ventLoss / 100);
  const kt = config.staticKT * solidity ** 0.8 * pitchRatio * Math.max(0, 1 - advance / pitchRatio);
  const thrust = p.water * n ** 2 * d ** 4 * kt * load;
  const area = Math.PI * d * d / 4 * immersion;
  const induced = area > 0 ? (Math.sqrt(inflow ** 2 + 2 * thrust / (p.water * area)) - inflow) / 2 : 0;
  const profile = p.water * n ** 2 * d ** 5 * config.profileKQ * solidity * load;
  const torque = n > 0 ? thrust * (inflow + induced) / (2 * Math.PI * n * config.propEfficiency / 100) + profile : 0;
  return { thrust, torque, advance, shaftPower: 2 * Math.PI * n * torque };
}

// Demand at a specified shaft speed, before checking available pack voltage
// and controller limits. Replay uses this direction of the model only.
export function shaftDemand(p, config, rpm, inflow, immersion, ventilation) {
  const prop = propeller(p, config, rpm, inflow, immersion, ventilation);
  const kt = 60 / (2 * Math.PI * config.kv);
  const phase = prop.torque / kt + config.lossCurrent * rpm / 4000;
  const motorVoltage = rpm / config.kv + phase * config.motorResistance / 1000;
  const demand = motorVoltage * phase / (config.controllerEfficiency / 100);
  return { ...prop, rpm, phase, motorVoltage, demand };
}

export function drivePoint(p, config, { throttle, inflow, depth, axis, mastGap, usedAh }) {
  const radius = p.propD / 2000 * Math.cos(axis);
  const immersion = submergedFraction(depth, radius);
  const tipDepth = depth - radius;
  // A dry mast leading edge opens an air path. Use a wider warning band, not
  // an abrupt thrust cut at the instant the leading edge leaves the wet patch.
  const exposure = clamp(mastGap / 0.01, 0, 1);
  const ventilation = clamp(1 - tipDepth / (radius * 0.6 * (1 + exposure)), 0, 1);
  const soc = Math.max(0, config.capacity * config.charge / 100 - usedAh) / config.capacity;
  const openVoltage = config.cells * (3.2 + soc);
  const packR = config.packResistance / 1000;
  const floor = config.minCell * config.cells;
  const point = (rpm) => {
    const shaft = shaftDemand(p, config, rpm, inflow, immersion, ventilation);
    const { phase, motorVoltage, demand } = shaft;
    // Low-current root of Pdc = I (Voc - I R). Reject points past maximum
    // deliverable power, even if phase and DC current limits are high.
    const disc = openVoltage ** 2 - 4 * packR * demand;
    const current = 2 * demand / (openVoltage + Math.sqrt(Math.max(0, disc)));
    const voltage = openVoltage - packR * current;
    const limit = phase > config.phaseLimit ? 'VESC phase'
      : current > config.packLimit ? 'Pack current'
      : current > config.dcLimit ? 'VESC battery'
      : disc < 0 || voltage < floor ? 'Pack voltage'
      : motorVoltage > throttle * voltage ? 'Duty' : null;
    return { ...shaft, voltage, current, duty: motorVoltage / voltage, power: voltage * current, limit };
  };

  let low = point(0), high = openVoltage * config.kv;
  let limit = !throttle ? 'Off' : !soc ? 'Empty' : openVoltage <= floor ? 'Pack voltage' : null;
  if (!limit) {
    // The prop load, required motor voltage and currents increase monotonically
    // with rpm at fixed inflow. Find the fastest feasible operating point.
    for (let i = 0; i < 26; i++) {
      const next = point((low.rpm + high) / 2);
      if (next.limit) {
        high = next.rpm;
        limit = next.limit;
      } else low = next;
    }
  }
  return { ...low, limit: limit || 'Duty', soc, openVoltage, inflow, tipDepth, immersion, ventilation, mastGap };
}
