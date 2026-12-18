import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { riderView } from '../src/rider-view.js';
import { DEFAULTS } from '../src/geom.js';
import { V2_1300 } from '../src/params.js';
import { BEATER } from '../src/beater.js';
import { createTank, HZ, releaseTow, stepTank } from '../src/tank.js';
import { FRONT_WINGS, TOW } from '../src/tow.js';
import { FOOT_OFFSET, riderBoard, SWELL } from '../src/rider-board.js';
import { gamepadInput } from '../src/manual-controls.js';
import { drivePlayback, recordDrive } from '../src/drive-record.js';
import { driveLoad } from '../src/drive-loads.js';

function launch(tank, until, level = .7) {
  while (tank.state.tick < until * HZ) stepTank(tank, { throttle: tank.state.time < level * 5 ? 1 : 0 });
}

test('rider rig follows the moving hand through launch and release, including straight tows without roll', () => {
  for (const test of ['tow', 'manual']) {
    const tank = createTank(DEFAULTS, test, { riderHeight: 1720, leadFoot: 'left' });
    const { tow } = tank, body = new Group();
    const rig = riderView(body, tow.cfg, () => tow.cfg.boardThickness);
    for (const time of [0, 5.5, 7, 8, 12]) {
      launch(tank, time);
      rig.pose(tow, time, false);
      assert.ok(Number.isFinite(rig.eyes.length()));
      const hand = new Vector3(tow.reach + tow.state.shift, tow.gripY, tow.handHeight).multiplyScalar(1000);
      assert.ok(rig.grip.getWorldPosition(new Vector3()).distanceTo(hand) < 1e-8);
    }
    releaseTow(tank);
    rig.pose(tow, tank.state.time, true);
    assert.equal(rig.grip.visible, false);
  }
});

test('Swell mast fits under the rear foot and puts front lift near stance centre without moving the pod', () => {
  const { tow, p } = createTank(DEFAULTS, 'manual');
  const { cfg } = tow;
  const half = cfg.foilMastChord / 2;
  assert.ok(cfg.mastX - half > -cfg.boardLength / 2 && Math.abs(cfg.mastX + FOOT_OFFSET) < half);
  assert.ok(tow.mountZ > 0 && Math.abs(tow.front.x) < .04);
  const other = createTank(DEFAULTS, 'manual', { mastX: -310 });
  assert.equal(other.tow.front.x, 0);
  assert.ok(other.tow.tail.x < tow.tail.x && other.tow.mountZ > tow.mountZ);
  assert.equal(other.p.propX, p.propX);
  assert.equal(createTank(DEFAULTS, 'tow').tow.cfg.mastX, TOW.mastX);
  assert.throws(() => createTank(DEFAULTS, 'manual', { mastX: -550 }), /mast extends/);
});

test('Swell displacement shares rest support with the prone rider, not a full-volume prism', () => {
  const { tow, p } = createTank(DEFAULTS, 'manual');
  const { loads, cfg } = tow;
  assert.equal(tow.mass, 70 + cfg.gearMass);
  assert.equal(cfg.leadFoot, 'right');
  assert.equal(cfg.riderHeight, 1810);
  assert.ok(Math.abs(loads.buoyancy / (p.water * 9.81) - .028) < 1e-10);
  assert.ok(loads.immersed > .5 && loads.immersed < 1 && Math.abs(loads.az) < 1e-8);
  assert.ok(loads.rideHeight < -tow.height);
  const edited = createTank(DEFAULTS, 'manual', { boardVolume: 25, riderHeight: 1650, riderMass: 90 });
  assert.ok(edited.tow.loads.bodySupport > loads.bodySupport && edited.tow.reach < tow.reach);
  assert.ok(Math.abs(edited.tow.loads.buoyancy / (p.water * 9.81) - .025) < 1e-10);
  assert.throws(() => riderBoard({ ...SWELL, boardVolume: 50 }), /Board volume/);
  const { rings } = riderBoard(SWELL);
  const widths = rings.map(row => Math.max(...row.map(point => point[1])));
  assert.ok(widths.indexOf(Math.max(...widths)) > rings.length / 2);
  assert.ok(rings.at(-1)[0][2] > rings[0][0][2] && rings[0][0][2] > rings[24][0][2]);
});

test('both wings develop dynamic support, kneel, squat, stand and only then reach flight under the reference ramp', () => {
  for (const wing of Object.values(FRONT_WINGS)) {
    const t = createTank(DEFAULTS, 'manual', wing.geometry), rider = t.tow;
    let knees, squat, stable;
    const prone = rider.handHeight;
    for (let i = 0; i < 14 * HZ; i++) {
      stepTank(t, { throttle: i < 3.5 * HZ ? 1 : 0 });
      if (rider.progress && !knees) assert.ok(rider.popAt != null && rider.rope.tension > 0);
      if (rider.knees === 1) knees ??= t.state.time;
      if (rider.squat > 0) squat ??= t.state.time;
      if (rider.squat === 1 && !rider.stand) stable ??= t.state.time;
    }
    assert.ok(knees > rider.popAt && squat - knees >= 1 && squat - knees <= 2);
    assert.ok(stable > squat && rider.stoodAt > stable && rider.liftOff > rider.stoodAt);
    assert.ok(rider.sustained && rider.handHeight > prone && !rider.loads.bodyDrag);
  }
  const low = createTank(DEFAULTS, 'manual');
  launch(low, 12, .4);
  assert.equal(low.tow.popAt, null);
  const early = createTank(DEFAULTS, 'manual');
  launch(early, 7);
  releaseTow(early);
  launch(early, 10);
  assert.ok(early.tow.aborted && !early.tow.progress && early.tow.stoodAt == null && !early.tow.rope.tension);
});

test('Swell launches on stock V2 while retaining the previous hull’s Code lake limit', () => {
  for (const p of [DEFAULTS, V2_1300, { ...V2_1300, towBar: 180 }]) for (const lake of [false, true]) for (const [wing, fast] of [['code', false], ['axis', false], ['code', true]]) {
    const t = createTank(p, 'manual', { lake, ...FRONT_WINGS[wing].geometry });
    const accelerate = () => {
      while (t.state.time < 14) stepTank(t, fast ? { level: Math.min(1, t.state.time + 1 / HZ) } : { throttle: 1 });
    };
    if (p === V2_1300 && lake && wing === 'code' && !fast) {
      assert.throws(accelerate, /Standing board deeply submerged/);
      continue;
    }
    accelerate();
    const { tow } = t;
    assert.ok(tow.popAt > 0 && tow.stoodAt > tow.popAt && tow.liftOff > tow.stoodAt);
    assert.ok(tow.sustained && !tow.aborted);
    assert.equal(t.forces.helm, 0);
  }
});

test('opposite pressure from the same launch pose moves the rider and pitches the board in opposite directions', () => {
  const t = createTank(DEFAULTS, 'manual'), tape = recordDrive(t);
  const poses = new Map();
  while (t.state.time < 11) {
    tape.advance({ throttle: t.state.time < 3.5 ? 1 : 0 });
    const { knees, squat, stand, stoodAt } = t.tow;
    const pose = stoodAt != null ? 'planted' : stand > .4 ? 'standing up' : squat === 1 ? 'low'
      : squat > .4 ? 'spring' : knees === 1 ? 'knees' : knees > .4 ? 'tuck' : 'prone';
    if (!poses.has(pose)) poses.set(pose, t.state.tick);
  }
  assert.equal(poses.size, 7);
  const run = drivePlayback(tape);
  for (const [pose, tick] of poses) {
    const [up, neutral, down] = [1, 0, -1].map(pitch => {
      run.seek(tick);
      const { tank } = run, { tow } = tank;
      for (let i = 0; i < HZ / 5; i++) {
        const previous = tow.state.shift, hand = tow.rope.hand;
        stepTank(tank, { ...tape.inputs[tick + i], pitch });
        assert.equal(tow.pitchInput, pitch);
        assert.ok(Math.abs(tow.state.shift - previous) <= 1.2 / HZ + 1e-12);
        assert.ok(Math.abs(tow.rope.hand.x - hand.x) < .04 && Math.abs(tow.rope.hand.z - hand.z) < .015);
      }
      return tow.state;
    });
    assert.ok(up.shift < neutral.shift && neutral.shift < down.shift, pose);
    assert.ok(up.pitch > neutral.pitch && neutral.pitch > down.pitch, pose);
  }
});

test('losing pull on the knees lets the attached rider settle prone and retry, unlike release', () => {
  const t = createTank(DEFAULTS, 'manual');
  launch(t, 6.6);
  assert.equal(t.tow.knees, 1);
  while (t.state.time < 9.2) stepTank(t, { cut: true });
  assert.ok(t.tow.aborted && !t.tow.progress && !t.tow.released && !t.tow.rope.tension);
  while (t.state.time < 20) stepTank(t, { level: .7 });
  assert.ok(t.tow.popAt > 9.2 && t.tow.stoodAt > t.tow.popAt && t.tow.sustained);
});

test('pitch input shifts weight and changes actual mast immersion, surface support and drag', () => {
  const t = createTank(DEFAULTS, 'manual');
  const tape = recordDrive(t);
  while (t.state.time < 16) tape.advance({ throttle: t.state.time < 3.5 ? 1 : 0 });
  const run = drivePlayback(tape);
  const results = [-1, 0, 1].map(pitch => {
    run.seek(16 * HZ);
    const { tow } = run.tank;
    const before = tow.state.z;
    stepTank(run.tank, { pitch });
    assert.ok(Math.abs(tow.state.z - before) < .001);
    const shift = tow.state.shift;
    for (let i = 1; i < HZ * 2; i++) stepTank(run.tank, { pitch });
    const { wetMast, mastDrag, rideHeight, front } = tow.loads;
    return { shift, wetMast, drag: mastDrag / tow.state.speed ** 2, rideHeight, support: front.support };
  });
  const [down, level, up] = results;
  for (const key of ['shift', 'wetMast', 'drag']) assert.ok(down[key] > level[key] && level[key] > up[key], key);
  assert.ok(up.rideHeight > level.rideHeight && down.rideHeight < level.rideHeight);
  assert.ok(up.support < 1 && up.rideHeight < t.tow.mast);
});

test('bank response depends on span and planform; twist leads with yaw and works alongside bank and pressure', () => {
  const bankChange = [];
  for (const { geometry } of Object.values(FRONT_WINGS)) {
    const tape = recordDrive(createTank(DEFAULTS, 'manual', geometry));
    while (tape.tank.state.time < 11) tape.advance({ throttle: Number(tape.tank.state.time < 3.5) });
    const play = drivePlayback(tape);
    function sample(input) {
      play.seek(11 * HZ);
      const { tank } = play;
      for (let i = 0; i < .75 * HZ; i++) stepTank(tank, input);
      assert.equal(tank.forces.helm, 0);
      assert.ok(tank.tow.loads.flying);
      return tank.tow.state;
    }
    const neutral = sample({});
    const bank = sample({ bank: 1 });
    bankChange.push(neutral.roll - bank.roll);
    for (const sign of [-1, 1]) {
      const twist = sample({ yaw: sign });
      assert.ok(sign * (twist.heading - neutral.heading) > .12 && sign * twist.sway < -.3);
      assert.ok(Math.abs(twist.roll - neutral.roll) < .04);
      const level = sample({ bank: sign, yaw: sign });
      const both = sample({ bank: sign, yaw: sign, pitch: .2 * sign });
      assert.ok(sign * (both.heading - twist.heading) > .04 && sign * both.roll < -.12);
      assert.ok(sign * (both.pitch - level.pitch) > 0);
    }
  }
  assert.ok(bankChange[1] > .1 && bankChange[0] > 1.25 * bankChange[1]);
});

test('standard controller maps proportional inputs and rejects non-standard and disconnected devices', () => {
  const pad = { connected: true, mapping: 'standard', axes: [.13, 0, 0, .08],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
  pad.buttons[7].value = .05;
  assert.ok(!Object.values(gamepadInput(pad)).some(Boolean));
  pad.axes[0] = -.57;
  pad.axes[2] = .57;
  pad.axes[3] = -.57;
  pad.buttons[14].pressed = true;
  pad.buttons[7].value = .43;
  pad.buttons[6].value = .3;
  pad.buttons[0].pressed = pad.buttons[9].pressed = true;
  const input = gamepadInput(pad);
  assert.ok(Math.abs(input.bank + .5) < 1e-12 && Math.abs(input.pitch + .5) < 1e-12);
  assert.ok(input.rudder === -1 && Math.abs(input.yaw - .5) < 1e-12);
  assert.ok(Math.abs(input.level - .4) < 1e-12 && input.cut && input.release && input.pause);
  assert.equal(gamepadInput({ ...pad, mapping: '' }), null);
  assert.equal(gamepadInput({ ...pad, connected: false }), null);
});

test('tick replay restores both solvers through changing stick, trim, release, neutral and cut', () => {
  const t = createTank(DEFAULTS, 'manual', { lake: true }), tape = recordDrive(t);
  const states = new Map();
  const sample = pair => structuredClone([pair.tank.state, pair.tank.tow.state, pair.tank.tow.rope,
    pair.tank.handling.manual, pair.ghost.state, pair.ghost.tow.state, pair.ghost.forces.helm]);
  for (let i = 1; i <= 15 * HZ; i++) {
    const bank = i <= 11 * HZ || i > 13 * HZ ? 0 : .6 + .1 * Math.sin(i / 100);
    const yaw = i > 13 * HZ + 12 && i < 13 * HZ + 80 ? -.45 : 0;
    const rudder = i > 12 * HZ ? 1 : 0;
    const aft = (i > 1300 && i < 2230) || (i > 2900 && i < 2950);
    const pitch = i > 900 && i < 1020 ? -.5 : Number(aft);
    const throttle = i > 13 * HZ + 25 && i < 13 * HZ + 85 ? -1 : 0;
    tape.advance({ level: i <= 13 * HZ ? Math.min(i / (8 * HZ), .7) : undefined, throttle, bank, yaw, rudder, pitch });
    if (i === 13 * HZ) {
      assert.ok(t.tow.carving && t.forces.helm > .2 && t.tow.rope.tension > 0);
      assert.equal(tape.ghost.forces.helm, 0);
      const line = driveLoad(t, 'line');
      assert.equal(line.x * line.fy - line.y * line.fx, driveLoad(t, 'towYaw').value);
      tape.act('release');
      assert.equal(driveLoad(t, 'line').magnitude, 0);
    }
    if (i === 13 * HZ + 1) assert.ok(t.forces.helm > .2);
    if (i === 14 * HZ + 17) tape.act('cut');
    if (i % 137 === 0 || [2933, 3120, 3121, 3377, 3600].includes(i)) states.set(i, sample(tape));
  }
  assert.ok(t.forces.helm > 0 && tape.ghost.p.beater && tape.ghost.forces.helm === 0);
  assert.equal(driveLoad(tape.ghost, 'blade'), null);
  const play = drivePlayback(tape);
  for (const [tick, expected] of [...states].reverse()) {
    play.seek(tick);
    assert.deepEqual(sample(play), expected);
  }
  assert.throws(() => play.seek(3601), /Outside/);
});

test('one ghost can stop without ending the live trace; backward seeking restores it and undoes falls', () => {
  const run = recordDrive(createTank(DEFAULTS, 'manual'));
  for (let i = 0; i < 3 * HZ; i++) run.advance({ level: .7 });
  assert.ok(run.limit.tick < run.inputs.length && !run.ghost);
  const play = drivePlayback(run);
  play.seek(run.limit.tick);
  assert.deepEqual(play.limit, run.limit);
  assert.equal(play.ghost, null);
  play.seek(run.limit.tick - 1);
  assert.ok(play.ghost && !play.limit);
  const v1 = recordDrive(createTank(BEATER, 'manual'));
  for (let i = 0; i < HZ; i++) v1.advance({ throttle: 1 });
  v1.act('fall');
  const review = drivePlayback(v1);
  review.seek(HZ);
  assert.ok(!review.tank.tow && !review.ghost.tow);
  review.seek(HZ - 1);
  assert.ok(review.tank.tow && review.ghost.tow && !review.ghost.p.beater);
});
