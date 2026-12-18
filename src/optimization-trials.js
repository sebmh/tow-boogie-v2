import { createTank, HZ, releaseTow, stepTank } from './tank.js';
import { FRONT_WINGS } from './tow.js';
import { modelLimit } from './stability-lab.js';

const cases = [
  ['full', 'Full power', 17],
  ['gradual', 'Gradual launch', 18],
  ['trim', 'Prone to stand · trim', 17],
  ['dip', 'Dip and reapply', 19],
  ['right', 'Hard right', 21, 1],
  ['left', 'Hard left', 21, -1],
  ['cruise', 'Sustained flight', 20],
  ['release', 'Release and coast', 21],
  ['chop', 'Chop and crosswind', 20],
];
export const suite = Object.keys(FRONT_WINGS).flatMap(wing => cases.map(([id, name, seconds, bank]) =>
  ({ id, wing, name, seconds, bank, key: `${wing}:${id}` })));
export const probes = suite.filter(c => ['code:cruise', 'code:right', 'axis:full'].includes(c.key));

export function trialSettings(design, scenario) {
  return { ...design.correction, fins: !!design.p.beater, ...FRONT_WINGS[scenario.wing].geometry, duration: scenario.seconds,
    ...(scenario.id === 'chop' ? { waveHeight: 70, waveDir: 135, wavePeriod: 2.5, windSpeed: 3, currentSpeed: .5 } : {}) };
}

// Drive the same 240 Hz solver as the keyboard, never prescribe speed, flight or helm.
export function commands({ id, bank }, time) {
  let level = Math.min(id === 'full' ? 1 : .7, time / (id === 'gradual' ? 10 : 5));
  if (id === 'dip' && time >= 12 && time < 13) level = .25;
  if (id === 'release' && time >= 15) level = 0;
  const pitch = id === 'trim' && time >= 4 && time < 10 ? (time < 7 ? .1 : -.1) : 0;
  return { level, bank: time >= 12 ? bank ?? 0 : 0, pitch, rudder: 0 };
}

export function runTrial(design, scenario) {
  const { id, key, seconds, bank } = scenario;
  let tank, stop, launch, start, speed3, before, dipped, released, energy, halfTurn;
  let knees = false, squat = false, aft = false, forward = false, aborted = false, backflow = false;
  let distance = 0, glide = 0, launchHeel = 0, maxPower = 0, drift = 0, wedgeResistance = 0;
  try {
    tank = createTank(design.p, 'manual', trialSettings(design, scenario));
    const r = tank.tow, h = tank.handling;
    while (tank.state.tick < seconds * HZ) {
      const prev = tank.state, s = prev.time, v = Math.hypot(r.state.speed, r.state.sway);
      if (id === 'release' && s === 15) {
        released = start != null && s - start >= 2 && r.rope.tension > 0;
        releaseTow(tank);
      }
      if (id === 'dip' && s === 12 && r.stoodAt != null && r.loads.flying) before = h.waterSpeed;
      if (id === 'dip' && s === 13 && tank.forces.throttle <= .25) dipped = h.waterSpeed;
      stepTank(tank, commands(scenario, s));
      const a = tank.state;
      maxPower = Math.max(maxPower, tank.forces.throttle);
      if (id === 'cruise') drift = Math.max(drift, Math.abs(a.y));
      if (id === 'cruise' && tank.settings.wedge) wedgeResistance -= tank.forces.trim.fx;
      if (tank.forces.throttle > 0 && tank.forces.axialFlow < -1e-6) backflow = true;
      if (a.time <= 12) launchHeel = Math.max(launchHeel, Math.abs(a.roll) * 180 / Math.PI);
      if (a.speed >= 3) speed3 ??= a.time;
      if (r.knees >= .99) knees = true;
      if (knees && r.squat >= .99) squat = true;
      if (r.pressure > .09) aft = true;
      if (aft && r.pressure < -.09) forward = true;
      aborted ||= r.aborted;
      if (r.stoodAt != null && r.loads.flying && !r.released) start ??= a.time;
      else start = null;
      if (start != null && a.time - start >= 2) launch ??= start;
      if (bank && r.carving && r.sweep && -bank * r.sweep.angle >= Math.PI) halfTurn ??= a.time - 12;
      if (r.released && a.time <= 16 && r.loads.flying) glide++;
      if (id === 'cruise' && distance < 60) {
        const dx = (v + Math.hypot(r.state.speed, r.state.sway)) / (2 * HZ);
        if (distance + dx >= 60) {
          const f = (60 - distance) / dx;
          if (start != null && s + f / HZ - start >= 2)
            energy = prev.energyWh + (a.energyWh - prev.energyWh) * f;
        }
        distance += dx;
      }
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    stop = error.message;
    if (!tank) return { key, status: 'Unresolved', reason: stop, tick: 0 };
  }
  const { state: a, handling: h, tow: r } = tank;
  const rail = Math.min(h.starboard.min, h.port.min) * 1000;
  const sweep = r.sweep && r.sweep.angle * 180 / Math.PI;
  const limit = stop ?? modelLimit(h) ?? (backflow ? 'Reverse inflow outside prop map' : null);
  const failure = !squat || r.stoodAt == null ? (aborted ? 'Pop-up aborted' : 'Did not stand')
    : launch == null ? 'No sustained flight'
    : !(rail > 0) ? 'Wet stern rail'
    : maxPower < (id === 'full' ? 1 : .7) || speed3 == null ? 'Launch missed'
    : id === 'release' ? (!released || r.releasedAt !== 15 || r.rope.tension || glide < HZ ||
        h.waterSpeed > 1 || Math.abs(a.roll - h.list) > Math.PI / 36 || Math.abs(a.rollRate) > .1
      ? 'Release, glide or upright coast missed' : null)
    : start == null || a.time - start < (id === 'cruise' ? 8 : 2) || !r.rope.tension ? 'Flight or tow lost'
    : bank && (halfTurn == null || !(-bank * sweep >= 180) || start > 12) ? 'Half turn on foil missed'
    : id === 'trim' && !forward ? 'Trim reversal missed'
    : id === 'dip' && !(before - dipped > .5 && h.waterSpeed >= before * .9 && tank.forces.throttle === .7)
      ? 'Dip or speed recovery missed'
    : id === 'cruise' && energy == null ? '60 m flight gate missed' : null;
  const status = limit ? 'Unresolved' : failure ? 'Failed' : 'Pass';
  return { key, status, reason: limit ?? failure, tick: a.tick, stand: r.stoodAt, launch, speed3,
    heel: h.peakRoll * 180 / Math.PI, launchHeel, rail, starboard: h.starboard.min * 1000, bow: h.bow.min * 1000,
    sweep, halfTurn, drift: id === 'cruise' ? drift : undefined,
    wedgeDrag: id === 'cruise' && tank.settings.wedge && !stop ? wedgeResistance / a.tick : undefined,
    whKm: status === 'Pass' && energy != null ? energy / .06 : undefined,
    aborted, vent: h.events.vent != null, buried: h.bow.buriedAt != null };
}
