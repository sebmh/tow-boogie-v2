import { BEATER } from './beater.js';
import { DEFAULTS } from './geom.js';
import { DRIVE, V1_DRIVE } from './propulsion.js';
import { RAILS } from './rails.js';
import { createTank, cutThrottle, HZ, releaseTow, riderFall, stepTank } from './tank.js';

const actions = { cut: cutThrottle, release: releaseTow, fall: riderFall };

// Geometry, station polygons and the sea spectrum are constant for a run.
// Keep only evolving state in each one-second keyframe.
export function capture(tank) {
  const { state, forces, tow, handling } = tank;
  const { sections, sea, bow, ...motion } = handling;
  const { stations, ...clearance } = bow;
  return structuredClone({ state, forces, tow, handling: { ...motion, bow: clearance } });
}

function restore(tank, keyframe) {
  const { sections, sea, bow } = tank.handling;
  Object.assign(tank, structuredClone(keyframe));
  Object.assign(tank.handling, { sections, sea });
  tank.handling.bow.stations = bow.stations;
}

function counterpart({ p, settings }) {
  const other = p.beater ? DEFAULTS : BEATER;
  return createTank({ ...other, water: p.water }, 'manual', {
    ...settings, ...(p.beater ? DRIVE : V1_DRIVE), ...RAILS, helm: 0,
  });
}

function ghostStep(pair, fn) {
  if (!pair.ghost) return;
  try {
    fn(pair.ghost);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    pair.limit = { tick: pair.tank.state.tick, message: error.message };
    pair.ghost = null;
  }
}

// One page-local run. Commands are sampled at the solver boundary, never
// inferred from frame times, measured telemetry or the recorded hull's path.
export function recordDrive(tank) {
  const config = structuredClone({ p: tank.p, settings: tank.settings });
  const tape = { ...config, tank, ghost: null, inputs: [], events: new Map(), checkpoints: [], track: [] };
  try {
    tape.ghost = counterpart(config);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    tape.limit = { tick: 0, message: error.message };
  }
  function save() {
    tape.checkpoints[tank.state.tick / HZ] = { main: capture(tank), other: tape.ghost && capture(tape.ghost) };
  }
  save();
  tape.advance = input => {
    stepTank(tank, input);
    const last = tape.inputs.at(-1);
    tape.inputs.push(last && last.throttle === input.throttle && last.bank === input.bank &&
      last.yaw === input.yaw && last.rudder === input.rudder &&
      last.cut === input.cut && last.level === input.level && last.pitch === input.pitch ? last : { ...input });
    ghostStep(tape, ghost => stepTank(ghost, input));
    if (!(tank.state.tick % HZ)) save();
  };
  tape.act = name => {
    const tick = tank.state.tick;
    actions[name](tank);
    ghostStep(tape, actions[name]);
    const events = tape.events.get(tick) ?? [];
    events.push(name);
    tape.events.set(tick, events);
    if (!(tick % HZ)) save();
  };
  return tape;
}

export function applyRecorded(tape, tank) {
  stepTank(tank, tape.inputs[tank.state.tick]);
  for (const name of tape.events.get(tank.state.tick) ?? []) actions[name](tank);
}

export function drivePlayback(tape, trial) {
  const tank = createTank(tape.p, 'manual', tape.settings);
  const other = trial ? createTank(trial.p, 'manual', trial.settings) :
    tape.checkpoints[0].other ? counterpart(tape) : null;
  const pair = { tank, ghost: other, name: trial?.name };
  function advance() {
    if (!tape.inputs[tank.state.tick]) return;
    applyRecorded(tape, tank);
    ghostStep(pair, ghost => applyRecorded(tape, ghost));
  }
  function seek(tick) {
    if (!Number.isInteger(tick) || tick < 0 || tick > tape.inputs.length) throw new RangeError('Outside recorded drive.');
    const index = Math.floor(tick / HZ), key = tape.checkpoints[index];
    restore(tank, key.main);
    const frame = trial ? trial.frames[index] : key.other;
    pair.ghost = frame ? other : null;
    pair.limit = frame ? null : (trial ?? tape).limit;
    if (pair.ghost) restore(pair.ghost, frame);
    while (tank.state.tick < tick) advance();
  }
  seek(0);
  return Object.assign(pair, { advance, seek });
}
