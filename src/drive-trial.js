import { applyRecorded, capture } from './drive-record.js';
import { fitIssue } from './screening.js';
import { createTank, HZ } from './tank.js';
import { installation } from './hull-library.js';

// Only the hull, installed masses and mounting vary. The recorded prop is
// part of the matched drive even when the saved design uses another diameter.
export function driveTrial(tape, design) {
  const p = design ? { ...design.p, water: tape.p.water, propD: tape.p.propD } : { ...tape.p };
  const settings = { ...tape.settings, ...(design && installation(design.mount)) };
  const result = { name: design?.name ?? 'Recorded hull', p, settings, frames: [] };
  let tank, tick = 0;
  try {
    tank = createTank(p, 'manual', settings);
    result.mass = tank.model.mass;
    result.fit = fitIssue(p, tank.model);
    if (design) result.frames.push(capture(tank));
    let distance = 0, flying = false;
    while (tick < tape.inputs.length) {
      const speed = tank.handling.waterSpeed;
      applyRecorded(tape, tank);
      tick++;
      distance += (speed + tank.handling.waterSpeed) / (2 * HZ);
      if (tank.state.speed >= 3) result.accel ??= tank.state.time;
      if (tank.tow && (!tank.tow.released || tank.tow.releasedAt === tank.state.time)) {
        flying = tank.tow.sustained;
        if (flying) result.takeoff ??= tank.state.time - tank.tow.flight + 1 / HZ;
      }
      if (design && tick % HZ === 0) result.frames.push(capture(tank));
    }
    const { handling: h, state } = tank;
    const warnings = [];
    if (tape.stop) warnings.push('Partial source');
    if (result.fit) warnings.push(result.fit);
    if (h.events.large != null) warnings.push('Heel ≥35°');
    if (h.bow.onset != null) warnings.push('Bow wet');
    if (h.events.fall != null) warnings.push('Imposed fall');
    if (settings.withRider && !flying) warnings.push(result.takeoff == null ? 'No sustained takeoff' : 'Lost sustained flight');
    if (distance < 10) warnings.push('Under 10 m');
    result.warning = warnings.join(' · ');
    result.released = !!tank.tow?.released;
    result.heel = h.peakRoll * 180 / Math.PI;
    result.rail = Math.min(h.port.min, h.starboard.min) * 1000;
    result.bow = h.bow.min * 1000;
    result.distance = distance;
    if (!warnings.length) {
      result.energy = state.energyWh;
      result.efficiency = state.energyWh * 1000 / distance;
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    result.limit = { tick: tank ? tick + 1 : 0, message: error.message };
    result.warning = `Stopped ${(result.limit.tick / HZ).toFixed(2)} s · ${error.message}`;
  }
  return result;
}
