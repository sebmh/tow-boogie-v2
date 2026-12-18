import { CASES, DEFAULTS, caseName } from './geom.js';
import { isStockHull, loadParams } from './params.js';
import { createTank, cutThrottle, HZ, releaseTow, riderFall, resetTank, stepTank, TESTS } from './tank.js';
import { DRIVE, V1_DRIVE, RUN_HARDWARE, drivePoint } from './propulsion.js';
import { TankView } from './tank-view.js';
import { BEATER } from './beater.js';
import { setupReplay } from './replay.js';
import { TOW } from './tow.js';
import { towControls, towFields } from './tow-controls.js';
import { designFields } from './screening.js';
import { setupScreening } from './screening-controls.js';
import { setupLab } from './stability-controls.js';
import { setupOptimizer } from './optimizer-controls.js';
import { handlingControls, handlingFields, handlingRows, handlingTraces, drawHandling, sampleCourse, weatherFields } from './handling-controls.js';
import { recordDrive as newDrive, drivePlayback } from './drive-record.js';
import { offsetControl, compareRails, showMoments } from './rail-controls.js';
import { manualControls, drawManual, setupFullscreen } from './manual-controls.js';
import { THROTTLE_SECONDS, wideCarve } from './handling.js';
import { setupStudio } from './hull-studio.js';
import { installation } from './hull-library.js';
import { setupComparison } from './drive-compare.js';

const $ = (selector) => document.querySelector(selector);
const setup = {
  float: {
    text: 'Release above the static waterline and watch heave and pitch settle.',
    inputs: [['drop', 'Drop height', 0, 150, 5, 'mm']],
  },
  resistance: {
    text: 'Six speed steps, each with a 1 s ramp and a 2 s hold. No prop thrust.',
    inputs: [['topSpeed', 'Final tow speed', 3, 8, 0.5, 'm/s']],
  },
  acceleration: {
    text: 'Ramp the requested duty from zero, then hold. The drive and hull determine speed.',
    inputs: [
      ['throttle', 'Target throttle', 0, 100, 5, '%'],
      ['ramp', 'Ramp time', 1, 8, 0.5, 's'],
    ],
  },
};
setup.tow = {
  text: 'Pull from rest. Compare board clearance, line tension and time on foil.',
  inputs: setup.acceleration.inputs,
};
setup.handling = {
  text: 'Compare steering, roll and stern freeboard. Select Stern to sight both rails. Wake is visual only.',
  inputs: setup.acceleration.inputs,
};
setup.manual = {
  text: `Hold ↑ for ${THROTTLE_SECONDS * .7} s to reach 70%. ↓ eases off. Release to hold. Space cuts thrust. ←/→ steer V2 even while towing. W shifts forward, S aft, even prone. A/D bank, Q/E twist with planted feet. R releases. Simulation only.`,
  inputs: [],
};
const hull = [
  ['mBattery', 'Battery module', 4, 25, 0.5, 'kg'],
  designFields.boxFront, designFields.L, designFields.widest,
  ['sternWidth', 'Stern width', 350, 650, 5, 'mm'],
  ['rockerH', 'Bow rocker', 50, 200, 5, 'mm'],
  ['thickness', 'Thickness at bow', 100, 250, 5, 'mm'],
  ['floor', 'Channel floor', 30, 120, 5, 'mm'],
];
const mount = [
  ['propD', 'Diameter', 100, 200, 1, 'mm'],
  ['propX', 'Prop from stern', 200, 600, 5, 'mm'],
  designFields.shaftDepth, designFields.thrustDeg,
];
const driveInputs = {
  prop: [
    ['propPitch', 'Pitch', 80, 240, 0.1, 'mm'],
    ['blades', 'Blades', 2, 5, 1, ''],
  ],
  motor: [
    ['kv', 'Motor Kv', 70, 160, 5, 'rpm/V'],
    ['motorResistance', 'Motor resistance', 5, 80, 1, 'mΩ'],
    ['lossCurrent', 'Loss at 4,000 rpm', 0, 10, 0.5, 'A'],
    ['phaseLimit', 'VESC phase limit', 20, 200, 5, 'A'],
    ['dcLimit', 'VESC battery limit', 10, 200, 5, 'A'],
    ['controllerEfficiency', 'VESC efficiency', 85, 100, 1, '%'],
  ],
  battery: [
    ['cells', 'Series cells', 8, 14, 1, 'S'],
    ['capacity', 'Capacity', 10, 80, 0.5, 'Ah'],
    ['charge', 'Starting charge', 0, 100, 5, '%'],
    ['packResistance', 'Pack to VESC', 0, 100, 0.01, 'mΩ'],
    ['packLimit', 'Pack current limit', 10, 200, 5, 'A'],
    ['minCell', 'Loaded voltage floor', 2.8, 3.5, 0.05, 'V/cell'],
  ],
  curve: [
    ['staticKT', 'Static thrust coefficient', 0.1, 0.4, 0.01, ''],
    ['profileKQ', 'Profile torque coefficient', 0.001, 0.012, 0.001, ''],
    ['propEfficiency', 'Induced efficiency', 50, 95, 1, '%'],
    ['ventLoss', 'Max ventilation loss', 0, 100, 5, '%'],
  ],
};
const drive = [
  ['mPod', 'Motor pod & prop', 1, 5, 0.1, 'kg'],
  ['mVesc', 'VESC & leads', 0, 5, 0.1, 'kg'],
  ['mRudder', 'Rudder & servo', 0, 3, 0.1, 'kg'],
  ['foamDensity', 'Foam density', 25, 45, 1, 'kg/m³'],
  ['skin', 'Glass & epoxy', 0.3, 2, 0.05, 'kg/m²'],
];
const board = [
  ['mBattery', 'Combined box mass', 5, 18, 0.1, 'kg'],
  designFields.boxX,
  ['boxL', 'Box length', 250, 550, 5, 'mm'],
  ['boxW', 'Box width', 200, 450, 5, 'mm'],
  ['boxH', 'Box height', 100, 250, 5, 'mm'],
  designFields.beaterWidth,
  ['widestFromBow', 'Widest from bow', 400, 800, 5, 'mm'],
  ['sternWidth', 'Tail width', 200, 480, 5, 'mm'],
  ['thickness', 'Board thickness', 50, 100, 5, 'mm'],
  ['rockerH', 'Bow rocker', 10, 90, 5, 'mm'],
  ['rockerFromBow', 'Rocker from bow', 200, 650, 10, 'mm'],
  ['noseShape', 'Nose fullness', 1.3, 4, 0.1, ''],
  ['aftShape', 'Tail fullness', 1, 4, 0.1, ''],
  ['bottomMergeX', 'Full bottom to X', 400, 1100, 10, 'mm'],
  ['bottomFull', 'Bottom fullness', 1.1, 4, 0.1, ''],
];
const stump = [
  ['boardMass', 'Board mass', 1, 8, 0.1, 'kg'],
  ['mStump', 'Stump & mounting', 0.2, 4, 0.1, 'kg'],
  ['mPod', 'Motor pod & prop', 1, 5, 0.1, 'kg'],
  ['mastChord', 'Stump chord', 70, 180, 1, 'mm'],
  ['mastThickness', 'Stump thickness', 10, 30, 1, 'mm'],
  ['mastOnPod', 'Mount from pod aft', 20, 90, 1, '%'],
  ['podD', 'Pod diameter', 60, 90, 1, 'mm'],
  ['podLen', 'Pod length', 160, 300, 5, 'mm'],
];
const settings = structuredClone(TESTS);
const rollPreview = ['#roll', '#stability'].includes(location.hash);
let test = ['#manual', '#lake', '#studio'].includes(location.hash) ? 'manual' : rollPreview || ['#handling', '#carve'].includes(location.hash) ? 'handling'
  : ['#tow', '#designs'].includes(location.hash) ? 'tow' : 'acceleration';
let p, tank, view, viewerDiameter, running = false, lastTime, remainder;
let tape, recording, replay, live;
const controls = manualControls({
  manual: () => test === 'manual',
  active: () => test === 'manual' && !replay && !!tank?.handling?.manual && !$('#play').disabled && $('#graphics-status').hidden,
  running: () => running,
  start: () => $('#play').click(),
  pause: () => playback('Paused'),
  cut: () => { if (recording) recording.act('cut'); else cutThrottle(tank); draw(); },
});
setupFullscreen(controls.clear);
const scene = $('#water-scene');
scene.value = location.hash === '#lake' ? 'lake' : 'tank';
scene.onchange = () => {
  reset();
  $('#scene').focus({ preventScroll: true });
};

function sliders(container, fields, values, change, prefix = '') {
  container.replaceChildren();
  for (const [key, label, min, max, step, unit] of fields) {
    const row = document.createElement('div');
    row.className = 'slider';
    row.innerHTML = `<label for="${prefix}${key}">${label}<output for="${prefix}${key}"></output></label>
      <input type="range" id="${prefix}${key}" min="${min}" max="${max}" step="${step}">`;
    const input = row.querySelector('input');
    input.value = values[key];
    const show = () => {
      const value = `${values[key]} ${unit}`;
      row.querySelector('output').value = value;
      input.setAttribute('aria-valuetext', value);
    };
    show();
    input.oninput = () => {
      values[key] = input.valueAsNumber;
      show();
      change();
    };
    container.append(row);
  }
}

const studio = setupStudio(() => ({ p, handling: settings.handling }), () => {
  craftControls();
  build();
}, () => {
  if (running) playback('Paused');
  if (!tank) return;
  if (tank.tow) {
    $('#focus').value = 'craft';
    $('#focus').onchange();
  }
  $('[data-camera=orbit]').click();
}, () => { viewerDiameter = p.propD; });
$('#test-hull').onclick = () => {
  experiment('manual');
  $('#scene').focus();
};

function configure() {
  if (['candidate', 'draft'].includes($('#source').value)) $('#source').value = 'stock';
  const beater = $('#source').value === 'beater';
  const switching = !!p?.beater !== beater;
  const saved = studio.selected();
  p = saved ? { ...saved.p } : beater ? { ...BEATER } : $('#source').value === 'viewer' ? loadParams() : { ...DEFAULTS };
  Object.assign(settings.handling, saved?.mount ?? installation());
  viewerDiameter = p.propD;
  if (switching) {
    Object.assign(settings.acceleration, beater ? V1_DRIVE : DRIVE);
    driveControls();
  }
  craftControls();
  build();
}

function craftControls() {
  const beater = !!p.beater;
  $('#case-picker').hidden = beater;
  $('#beater-note').hidden = !beater;
  $('#restore-drive').textContent = beater ? 'V1 defaults' : 'V2 defaults';
  $('#case').replaceChildren(...CASES.map((c) => new Option(c.name, c.name)));
  if (!CASES.some((c) => c.name === caseName(p))) $('#case').add(new Option('Custom case', caseName(p)));
  $('#case').value = caseName(p);
  const original = { boxL: p.boxL, boxW: p.boxW, boxH: p.boxH, boxBase: p.boxBase };
  $('#case').onchange = () => {
    const { name, ...dims } = CASES.find((c) => c.name === $('#case').value) || original;
    Object.assign(p, dims);
    build();
  };
  sliders($('#hull'), beater ? board : hull, p, build);
  sliders($('#mount'), mount, p, build);
  sliders($('#drive'), beater ? stump : drive, p, build);
  handlingControls(p, settings.handling, sliders, build, reset);
}

function driveControls() {
  for (const [id, fields] of Object.entries(driveInputs)) {
    sliders($(`#${id}`), fields, settings.acceleration, id === 'prop' ? build : reset);
  }
}

function preset(hardware) {
  const { propD, ...values } = hardware;
  p.propD = propD;
  Object.assign(settings.acceleration, values);
  sliders($('#mount'), mount, p, build);
  driveControls();
  build();
}

function runSettings() {
  if (test === 'handling' || test === 'manual') {
    const rider = test === 'manual' ? settings.manual : settings.tow;
    const gear = Object.fromEntries(Object.keys(TOW).map(key => [key, rider[key]]));
    const config = { ...settings.acceleration, ...settings.handling, ...gear };
    if (test === 'handling' && config.withRider && $('#wide').value) {
      Object.assign(config, wideCarve(Number($('#wide').value), Number($('#wide-power').value)));
    }
    if (test === 'manual') Object.assign(config, {
      leadFoot: rider.leadFoot, riderHeight: rider.riderHeight, pitchAssist: rider.pitchAssist, kneeTime: rider.kneeTime,
      hardCarve: $('#progressive').checked,
      lake: scene.value === 'lake', lakeStrength: settings.manual.lakeStrength,
      duration: TESTS.manual.duration, releaseAt: 0, dip: false,
      helm: 0, riderTurn: 0, heel: 0, eyeOffset: 0,
    });
    return config;
  }
  return test === 'tow' ? { ...settings.acceleration, ...settings.tow } : settings[test];
}

function build() {
  studio.sync();
  offsetControl(p, settings.handling, sliders, reset);
  const fit = $('#fit');
  fit.hidden = true;
  try {
    tank = createTank(p, test, runSettings());
    view.build(tank, settings.acceleration);
    const { model, inertia } = tank;
    $('#summary').innerHTML = `<div>Mass<strong>${model.mass.toFixed(1)} kg</strong></div>
      <div>CG from aft<strong>${model.lcg.toFixed(0)} mm</strong></div>
      <div>Pitch inertia<strong>${inertia.toFixed(2)} kg·m²</strong></div>`;
    if (p.beater && (p.boxX + p.boxL / 2 > p.L || p.rockerH > p.thickness - 10)) {
      fit.textContent = 'Check the box footprint and rocker. Rocker is capped 10 mm below the deck.';
      fit.hidden = false;
    } else if (!p.beater && (model.box.rear < 0 || p.boxFront > Math.min(p.channelLen, p.L) || p.boxW > p.channelW || model.vesc.dcGap < 0)) {
      fit.textContent = 'Check case clearance: the battery extends beyond the channel or into the VESC space.';
      fit.hidden = false;
    }
    reset();
  } catch (error) {
    tank = null;
    recording = null;
    fit.textContent = error.message;
    fit.hidden = false;
    $('#summary').replaceChildren();
    $('#metrics').replaceChildren();
    for (const id of ['live', 'distance', 'phase', 'motion', 'clock']) $(`#${id}`).textContent = '';
    $('#table tbody').replaceChildren();
    $('#drive-strip').hidden = true;
    $('#tow-strip').hidden = true;
    $('#report').disabled = true;
    $('#progress').value = 0;
    fault(error);
  }
}

const trim = () => tank.state.pitch * 180 / Math.PI;
const speed = ['Speed', 'm/s', 2, '#57edc5', () => tank.state.speed];
const height = ['CG height', 'mm', 1, '#57edc5', () => tank.state.z * 1000];
const drag = ['Drag', 'N', 1, '#ff8791', () => tank.forces.drag];
const buoyancy = ['Buoyancy', 'N', 1, '#69baff', () => tank.forces.buoyancy];
const pitch = ['Trim', '°', 2, '#c0a5ff', trim];
const wetted = ['Wetted area', 'm²', 3, '#62ddf2', () => tank.forces.wetted];
const thrust = ['Thrust', 'N', 1, '#ffb572', () => tank.forces.drive.thrust];
const power = ['DC power', 'W', 0, '#c0a5ff', () => tank.forces.drive.power];
const energy = ['Battery used', 'Wh', 2, '#62ddf2', () => tank.state.energyWh];
const tension = ['Line tension', 'N', 1, '#ffb572', () => tank.tow.rope.tension];
const clearance = ['Clearance', 'mm', 0, '#62ddf2', () => tank.tow.loads.clearance * 1000];
let traces;

function makeTrace([name, unit, decimals, colour, value]) {
  const div = document.createElement('div');
  div.className = 'metric';
  div.style.setProperty('--trace', colour);
  div.innerHTML = `<span>${name}</span><div><strong></strong> <small>${unit}</small></div>
    <svg aria-hidden="true" viewBox="0 0 200 48" preserveAspectRatio="none">
    <path d="M0 46H200M0 24H200M0 2H200" stroke="#34485a" stroke-width="1" stroke-dasharray="2 4"/><path/></svg>`;
  $('#metrics').append(div);
  const samples = [];
  let min = 0, max = 0;
  return {
    sample(time = tank.state.time, y = value()) {
      samples.push([time, y]);
      if (test === 'manual' && samples.length > 401) samples.shift();
      min = Math.min(min, y);
      max = Math.max(max, y);
    },
    draw() {
      div.querySelector('strong').textContent = value().toFixed(decimals);
      const duration = test === 'manual' ? 20 : tank.settings.duration;
      const path = samples.map(([x, y]) => `${((x - samples[0][0]) / duration * 200).toFixed(2)},${(46 - 44 * (y - min) / (max - min || 1)).toFixed(2)}`);
      div.querySelector('path:last-child').setAttribute('d', `M${path.join('L')}`);
    },
  };
}

function sample() {
  for (const trace of traces) trace.sample();
  const { state: a, forces: f } = tank;
  if (tank.handling) sampleCourse(tank, view.track);
  if (recording && !replay) recording.track.push(view.track.at(-1));
  if (test === 'resistance' && a.time > 0 && a.time % 3 === 0) {
    const tr = $('#table tbody').insertRow();
    for (const v of [a.speed.toFixed(2), f.drag.toFixed(1), trim().toFixed(2), f.wetted.toFixed(3)]) tr.insertCell().textContent = v;
  }
}

const histories = { acceleration: [], tow: [], handling: [] };
const eventTime = time => time == null ? '—' : `${time.toFixed(2)} s`;
function posture(tow) {
  if (tow.cfg.launch === 'crouched') return 'Crouched';
  if (tow.stoodAt != null) return 'Standing';
  if (tow.aborted) return tow.progress ? 'Returning prone' : tow.stages ? 'Prone · Rise aborted' : 'Aborted';
  if (tow.stages && tow.popAt != null) {
    if (tow.knees < 1) return 'Tucking';
    if (!tow.squat) return 'Kneeling';
    if (tow.squat < 1) return 'Springing up';
    return tow.stand ? 'Standing up' : 'Low squat';
  }
  return tow.popAt == null ? 'Prone' : `Rising ${Math.round(tow.rise * 100)}%`;
}
let run;
function recordDrive() {
  const { state: a, forces: f, settings: config } = tank;
  run.peakThrust = Math.max(run.peakThrust, f.drive.thrust);
  run.peakAccel = Math.max(run.peakAccel, f.ax);
  if (a.time > config.duration - 1) {
    run.speed += (tank.handling?.waterSpeed ?? a.speed) / HZ;
    run.power += f.drive.power / HZ;
    run.steady &&= Math.abs(f.ax) < 0.1;
  }
  if (a.time === config.duration) {
    const completed = histories[test];
    run.energy = a.energyWh;
    run.inputs = { ...p, ...config };
    if (tank.handling) {
      const { peakRoll, peakPitch, peakYaw, groundSpeed, turnRadius, list, port, starboard, bow } = tank.handling;
      Object.assign(run, { peakRoll, peakPitch, peakYaw, groundSpeed, list, port, starboard, bow, radius: turnRadius, heading: a.heading, roll: a.roll });
    }
    if (tank.tow) {
      const { liftOff, longest, peak, loads, releasedAt } = tank.tow;
      const wing = $('#wing-preset').selectedOptions[0].textContent;
      Object.assign(run, { wing, liftOff, longest, peak, clearance: loads.clearance, releasedAt, sweep: tank.tow.sweep,
        posture: posture(tank.tow), popAt: tank.tow.popAt, stoodAt: tank.tow.stoodAt });
    }
    completed.unshift(run);
    completed.length = Math.min(completed.length, 2);
  }
}

function report() {
  const { forces: f, state: a } = tank, d = f.drive;
  const completed = histories[test];
  $('#run-title').textContent = `Last two ${test} runs`;
  $('#snapshot').textContent = `Snapshot at ${a.time.toFixed(2)} s · ${d.limit} · ${(d.duty * 100).toFixed(1)}% applied duty`;
  const rows = [
    ['Open / loaded voltage', `${d.openVoltage.toFixed(2)} / ${d.voltage.toFixed(2)} V`],
    ['Battery / phase current', `${d.current.toFixed(1)} / ${d.phase.toFixed(1)} A`],
    ['Charge / used', `${(d.soc * 100).toFixed(2)}% / ${a.usedAh.toFixed(3)} Ah`],
    ['DC / shaft power', `${d.power.toFixed(0)} / ${d.shaftPower.toFixed(0)} W`],
    ['Shaft speed / torque', `${Math.round(d.rpm)} rpm / ${d.torque.toFixed(2)} N·m`],
    ['Inflow / advance ratio', `${d.inflow.toFixed(2)} m/s / ${d.rpm ? d.advance.toFixed(2) : '—'}`],
    ['Prop disk immersed', `${(d.immersion * 100).toFixed(1)}%`],
    ['Mast leading edge', d.mastGap > 0 ? 'Exposed' : 'Under wet hull'],
    ['Ventilation loss estimate', `${(d.ventilation * tank.settings.ventLoss).toFixed(1)}%`],
    ['Pod / mast drag', `${f.podDrag.toFixed(1)} / ${f.mastDrag.toFixed(1)} N`],
    ['Total drag / axial thrust', `${f.drag.toFixed(1)} / ${d.thrust.toFixed(1)} N`],
    ['Dynamic lift / buoyancy', `${f.lift.toFixed(1)} / ${f.buoyancy.toFixed(1)} N`],
  ];
  if (tank.handling) {
    rows.push(['Rudder side / induced drag', `${f.rudderForce.toFixed(1)} / ${f.induced.toFixed(1)} N`],
      ['Ground / through water', `${tank.handling.groundSpeed.toFixed(2)} / ${tank.handling.waterSpeed.toFixed(2)} m/s`]);
  }
  if (tank.tow) {
    const { loads, rope, flight, peak, front, tail } = tank.tow;
    rows.push(
      ['Posture / hand height', `${posture(tank.tow)} / ${Math.round(tank.tow.handHeight * 1000)} mm`],
      ['Body support / water drag', `${loads.bodySupport.toFixed(1)} / ${loads.bodyDrag.toFixed(1)} N`],
      ['Tension / peak', `${rope.tension.toFixed(1)} / ${peak.toFixed(1)} N`],
      ['Board buoyancy / planing', `${loads.buoyancy.toFixed(1)} / ${loads.planing.toFixed(1)} N`],
      ['Front / tail vertical', `${loads.front.fz.toFixed(1)} / ${loads.tail.fz.toFixed(1)} N`],
      ['Effective incidence', `${loads.front.angle.toFixed(1)}° / ${loads.tail.angle.toFixed(1)}°`],
      ['Front / tail AR', `${front.ar.toFixed(2)} / ${tail.ar.toFixed(2)}`],
      ['Current flight', `${flight.toFixed(2)} s`],
    );
  }
  $('#operating-point').innerHTML = rows.map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`).join('');
  const sweep = $('#prop-sweep tbody');
  sweep.replaceChildren();
  for (const inflow of [0, 2, 4, 6, 8, 10, 12]) {
    const point = drivePoint(p, tank.settings, {
      throttle: tank.settings.throttle / 100, inflow, depth: 1, axis: 0, mastGap: 0, usedAh: 0,
    });
    const tr = sweep.insertRow();
    for (const value of [inflow, Math.round(point.rpm), point.thrust.toFixed(1), point.torque.toFixed(2), Math.round(point.power)]) {
      tr.insertCell().textContent = value;
    }
  }
  $('#compare-help').textContent = completed.length ? 'Speed and DC power average the final second. * Still accelerating or decelerating (≥0.1 m/s²).' : 'Complete a run, change a setting and run again to compare.';
  if (tank.handling && completed.length) $('#compare-help').textContent = 'Radius = water distance / net course change during the held command (above 0.5 m/s, over 2°). Water speed and DC power average the last second.';
  const table = $('#comparison');
  table.replaceChildren();
  if (completed.length) {
    for (const [name, format] of [
      ['Metric', (_, i) => i ? 'Previous' : 'Latest'],
      ...(tank.handling ? handlingRows : []),
      ...(completed.some(r => r.posture) ? [
        ['End posture', r => r.posture ?? '—'],
        ['Pop-up began', r => eventTime(r.popAt)],
        ['Standing', r => eventTime(r.stoodAt)],
        ['First lift-off', r => eventTime(r.liftOff)],
      ] : []),
      ['Peak thrust', (r) => `${r.peakThrust.toFixed(1)} N`],
      ['Peak accel', (r) => `${r.peakAccel.toFixed(2)} m/s²`],
      [tank.handling ? 'Water speed' : 'Cruise estimate', (r) => `${r.speed.toFixed(2)} m/s${r.steady || tank.handling ? '' : '*'}`],
      ['DC power', (r) => `${Math.round(r.power)} W`],
      ['Battery used', (r) => `${r.energy.toFixed(2)} Wh`],
      ...(test === 'tow' ? [
        ['Front reference', r => r.wing],
        ['Peak line pull', r => `${r.peak.toFixed(1)} N`],
        ['Longest flight', r => `${r.longest.toFixed(2)} s`],
        ['End clearance', r => `${Math.round(r.clearance * 1000)} mm`],
        ['Line release', r => r.releasedAt == null ? 'Attached' : `${r.releasedAt.toFixed(2)} s`],
      ] : []),
    ]) {
      const tr = table.insertRow();
      for (const text of [name, ...completed.map(format)]) tr.insertCell().textContent = text;
    }
  }
  const [latest, previous] = completed;
  const changes = [];
  if (previous) {
    const sameHull = previous.inputs.beater === latest.inputs.beater;
    if (!sameHull) changes.push(latest.inputs.beater ? 'V2 → V1 Beater' : 'V1 Beater → V2');
    const fields = [...setup.acceleration.inputs, ...mount, ...Object.values(driveInputs).flat(),
      ...(test === 'tow' || tank.handling ? towFields : []),
      ...(tank.handling ? handlingFields : []),
      ...(sameHull && latest.inputs.beater ? [...board, ...stump] : [...drive, ...hull])];
    for (const [key, label, , , , unit = ''] of fields) {
      const before = previous.inputs[key], after = latest.inputs[key];
      if (before !== after && before !== undefined && after !== undefined) changes.push(`${label}: ${before} → ${after} ${unit}`);
    }
    if (sameHull && !latest.inputs.beater && caseName(previous.inputs) !== caseName(latest.inputs)) changes.push(`${caseName(previous.inputs)} → ${caseName(latest.inputs)}`);
  }
  $('#changes').textContent = changes.join(' · ');
  $('#drive-data').showModal();
}

function draw() {
  const { state: a, forces: f, settings: config } = tank;
  if (test === 'manual') {
    $('[data-camera=eyes]').hidden = !tank.tow;
    if (!tank.tow && view.mode === 'eyes') $('[data-camera=chase]').click();
    const pair = replay ?? recording;
    const show = $('#ghost-toggle').getAttribute('aria-pressed') === 'true';
    view.ghost = show ? pair?.ghost : null;
    $('#drive-replay').disabled = !tape?.inputs.length;
    $('#drive-seek').value = a.tick;
    const version = tank.p.beater ? 'V1' : 'V2', other = pair?.name ?? (tank.p.beater ? 'V2' : 'V1');
    $('#tape-status').textContent = replay ? `Recording · ${version} ${tank.p.L} × ${tank.p.widest} mm · ${config.lake ? 'Lake' : 'Tank'} · ${tape.stop ?? 'Local'}` :
      recording ? `${version} · Recorded ${(tape.inputs.length / HZ).toFixed(1)} s in this tab` :
      tape?.inputs.length ? 'Last drive available · starting replaces it' : `${version} · Records in this tab`;
    const output = $('#ghost-result');
    output.hidden = !show;
    const ghost = view.ghost;
    output.textContent = !show ? '' : pair?.limit ? `${other} stopped ${(pair.limit.tick / HZ).toFixed(2)} s · ${pair.limit.message}` :
      !ghost ? `Pink · stock ${other} starts with you` :
      `${other} ghost · ${ghost.handling.waterSpeed.toFixed(2)} m/s · roll ${(ghost.state.roll * 180 / Math.PI).toFixed(1)}° · ${ghost.state.energyWh.toFixed(2)} Wh · separation ${Math.hypot(ghost.state.x - a.x, ghost.state.y - a.y).toFixed(1)} m` +
      (ghost.handling.events.large != null || ghost.handling.bow.onset != null ? ' · beyond model' : '');
  }
  $('#fall').hidden = test !== 'manual' || !tank.tow || tank.tow.released;
  $('#fall').disabled = !a.tick || a.time >= config.duration;
  if (!tank.handling) $('#sweep').hidden = true;
  if (tank.tow?.released && view.focus === 'pair') {
    $('#focus').value = view.focus = test === 'manual' && !tank.tow.carving ? 'craft' : 'rider';
    view.camera(view.mode);
  }
  view.pose();
  for (const trace of traces) trace.draw();
  $('#progress').value = a.time;
  $('#clock').textContent = `${a.time.toFixed(2)} / ${replay ? (tape.inputs.length / HZ).toFixed(2) : config.duration} s`;
  $('#distance').textContent = `${a.x.toFixed(1)} m travelled`;
  $('#live').textContent = test === 'acceleration' ? `${(f.throttle * 100).toFixed(0)}% throttle · ${(a.speed * 3.6).toFixed(1)} km/h`
    : test === 'resistance' ? `Step ${Math.min(6, 1 + Math.floor(a.time / 3))}/6 · ${f.ax ? 'Ramp' : 'Hold'}`
    : `Vertical speed ${a.vz.toFixed(2)} m/s`;
  $('#phase').textContent = `Dynamic lift ${f.lift.toFixed(0)} N · Buoyancy ${f.buoyancy.toFixed(0)} N`;
  if (f.drive) {
    const d = f.drive;
    $('#phase').textContent = `Drag ${f.drag.toFixed(1)} N · Trim ${trim().toFixed(2)}° · ${f.wetted.toFixed(3)} m² wet`;
    $('#shaft').textContent = `${Math.round(d.rpm)} rpm · ${d.torque.toFixed(2)} N·m`;
    $('#pack').textContent = `${d.voltage.toFixed(1)} V · ${d.current.toFixed(1)} A`;
    $('#controller').textContent = `${d.phase.toFixed(1)} A · ${d.limit}`;
    $('#risk').textContent = `${Math.round(d.tipDepth * 1000)} mm · ${d.immersion < 1 ? 'Partial disk' : d.ventilation > 0 ? 'Elevated' : 'Low'}`;
    $('#risk').classList.toggle('warn', d.ventilation > 0);
  }
  if (tank.tow) {
    const { loads, state, rope, flight, sustained, released } = tank.tow;
    const phase = sustained ? 'Sustained flight' : loads.flying ? 'Lift-off' : loads.clearance > 0 ? 'Airborne' : 'Board wet';
    const line = released ? 'Released' : rope.tension > 0 ? 'Taut' : 'Slack';
    const limit = loads.front.stalled || loads.tail.stalled ? 'Stall' : loads.front.support < 1 ? 'Near surface' : '';
    $('#release').disabled = released || !a.tick || a.time >= config.duration;
    $('#release').textContent = released ? 'Released' : test === 'manual' ? 'Release · R' : 'Release line';
    $('#focus option[value=pair]').disabled = released;
    $('#live').textContent = `${posture(tank.tow)} · ${phase}${loads.flying ? ` · ${flight.toFixed(1)} s` : ''} · ${line}`;
    $('#posture').textContent = posture(tank.tow);
    $('#pop-time').textContent = `${eventTime(tank.tow.popAt)} · ${eventTime(tank.tow.stoodAt)}`;
    $('#hands').textContent = `${Math.round(tank.tow.handHeight * 1000)} mm`;
    $('#body-water').textContent = `${loads.bodySupport.toFixed(1)} N · ${loads.bodyDrag.toFixed(1)} N`;
    $('#distance').textContent = limit || `${a.x.toFixed(1)} m travelled`;
    $('#phase').textContent = `Peak ${tank.tow.peak.toFixed(0)} N · Longest flight ${tank.tow.longest.toFixed(1)} s`;
    $('#rider-speed').textContent = `${Math.hypot(state.speed, state.sway ?? 0).toFixed(2)} m/s`;
    $('#foil-support').textContent = `${loads.foil.toFixed(0)} N · ${Math.round(loads.front.depth * 1000)} mm`;
    $('#balance').textContent = `${(state.pitch * 180 / Math.PI).toFixed(1)}° · ${Math.round(state.shift * 1000)} mm`;
    $('#tow-energy').textContent = `${a.energyWh.toFixed(2)} Wh`;
  }
  if (tank.handling) drawHandling(tank);
  if (tank.handling?.manual) drawManual(tank);
  $('#motion').textContent = `CG ${Math.round(a.z * 1000)} mm · Pitch rate ${Math.round(a.rate * 1800 / Math.PI) / 10} °/s · Accel ${Math.round(f.ax * 100) / 100} m/s²`;
}

function playback(status) {
  running = status === 'Running';
  if (!running) controls.clear();
  $('#state').textContent = status;
  $('#state').classList.toggle('running', running);
  $('#play span').textContent = running ? 'Pause' : status === 'Complete' ? 'Replay' : status === 'Paused' ? 'Resume' : 'Run';
  $('#symbol').setAttribute('d', running ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3v18l14-9z');
}

function fault(error, duringRun = false) {
  playback('Stopped');
  if (duringRun && tank?.handling) draw();
  else $('#handling-strip').hidden = $('#course').hidden = $('#rail-data').hidden = $('#direction').hidden = $('#rail-marks').hidden = true;
  $('#turn-point').disabled = $('#finish').disabled = $('#before-release').disabled = true;
  $('#fault').textContent = error.message;
  $('#fault').hidden = false;
  $('#play').disabled = true;
  $('#release').disabled = $('#fall').disabled = true;
  $('#focus').disabled = true;
  $('#report').disabled = true;
  if (!duringRun) {
    $('#manual-panel').hidden = $('#sweep').hidden = true;
    $('#drive-replay').disabled = !tape?.inputs.length;
    $('#ghost-toggle').disabled = $('#drive-options').disabled = true;
  }
}

function reset() {
  $('#checkpoint').hidden = true;
  if (!p) return;
  const source = $('#source');
  if (source.value === 'stock' || source.value === 'draft') {
    const stock = isStockHull(p) &&
      Object.entries(installation()).every(([k, v]) => settings.handling[k] === v);
    source.value = stock ? 'stock' : 'draft';
  }
  recording = null;
  view.ghost = null;
  document.body.classList.toggle('lake', test === 'manual' && scene.value === 'lake');
  if (test === 'handling' || test === 'manual') {
    const empty = !settings.handling.withRider;
    const wide = test === 'handling' && !empty && !!$('#wide').value;
    document.body.classList.toggle('wide', wide);
    $('#progressive-control').hidden = test !== 'manual' || empty;
    $('#wide-control').hidden = test !== 'handling' || empty;
    $('[data-test=handling] span').textContent = wide ? '24 s' : '20 s';
    $('#rider-cases').hidden = $('#carve').hidden = $('#tow-setup').hidden = $('#tow-tools').hidden = empty;
    $('#compare-launch').hidden = $('#dip-setup').hidden = test === 'manual' || empty || settings.tow.launch !== 'prone';
    $('#steer').hidden = !empty || !!p.beater;
    if (test === 'handling' && $('#dip-setup').hidden) settings.handling.dip = $('#dip').checked = false;
  }
  if (!tank) return build();
  if (!p.beater) studio.fit(tank.model);
  try {
    if (tank.tow?.released || tank.handling?.events.fall != null) $('#focus').value = 'pair';
    // Reject incompatible dimensions without exposing a half-reset rig to ResizeObserver.
    const next = { ...tank };
    resetTank(next, test, runSettings());
    tank = view.tank = next;
    view.rig($('#focus').value, !$('#studio-panel').hidden && view.mode === 'orbit');
  } catch (error) {
    $('#metrics').replaceChildren();
    $('#tow-strip').hidden = $('#drive-strip').hidden = true;
    return fault(error);
  }
  playback('Ready');
  remainder = 0;
  $('#play').disabled = false;
  $('#focus').disabled = false;
  $('#fault').hidden = true;
  $('#progress').max = tank.settings.duration;
  const config = settings.acceleration;
  const nominal = config.cells * 3.7;
  $('#spec').textContent = `${config.cells}S · ${config.capacity} Ah · ${nominal.toFixed(1)} V · ${(nominal * config.capacity).toFixed(1)} Wh\n${config.kv} Kv · Ø${p.propD} × ${config.propPitch} mm · ${config.blades} blades`;
  const reference = Object.entries(RUN_HARDWARE).every(([k, v]) => (k === 'propD' ? p.propD : config[k]) === v);
  $('#reference').hidden = !reference;
  $('#run-drive').setAttribute('aria-pressed', reference);
  const defaults = p.beater ? V1_DRIVE : DRIVE;
  $('#restore-drive').setAttribute('aria-pressed', p.propD === viewerDiameter && Object.entries(defaults).every(([k, v]) => config[k] === v));
  $('#drive-strip').hidden = !tank.forces.drive;
  $('#tow-strip').hidden = !tank.tow;
  $('#handling-strip').hidden = $('#course').hidden = !tank.handling;
  $('#rail-data').hidden = $('#direction').hidden = !tank.handling;
  $('#manual-panel').hidden = test !== 'manual';
  $('#ghost-toggle').disabled = $('#drive-options').disabled = false;
  $('#report').disabled = false;
  run = { peakThrust: 0, peakAccel: 0, speed: 0, power: 0, steady: true };
  $('#metrics').replaceChildren();
  traces = (test === 'float' ? [height, buoyancy, pitch, wetted]
    : tank.handling ? [...handlingTraces(tank), pitch]
    : test === 'tow' ? [speed, tension, clearance, power]
    : test === 'acceleration' ? [speed, thrust, power, energy] : [speed, drag, pitch, wetted]).map(makeTrace);
  $('#table tbody').replaceChildren();
  sample();
  draw();
}

function experiment(name, rebuild = false) {
  studio.open(false);
  test = name;
  const manual = name === 'manual', handling = name === 'handling' || manual;
  document.body.classList.toggle('manual', manual);
  document.body.classList.remove('wide');
  controls.updateGamepad();
  towControls(manual ? settings.manual : settings.tow, sliders, reset);
  $('[data-camera=follow]').hidden = $('[data-camera=chase]').hidden = $('[data-camera=eyes]').hidden = !manual;
  if (!manual) {
    $('#load-readout').hidden = true;
    view.inspect = '';
    $('#load-picker').value = '';
  }
  for (const button of document.querySelectorAll('[data-test]')) button.setAttribute('aria-pressed', button.dataset.test === name);
  $('#description').textContent = setup[name].text + (handling ? '' : ' Roll is omitted.');
  $('[data-camera=top]').hidden = $('[data-camera=stern]').hidden = !handling;
  if ((!handling && ['stern', 'top'].includes(view.mode)) || (!manual && ['follow', 'eyes', 'chase'].includes(view.mode))) $('[data-camera=orbit]').click();
  sliders($('#settings'), setup[name].inputs, settings[name], reset);
  if (manual) sliders($('#settings'), [['lakeStrength', 'Lake waves', 0, 100, 5, '%']], settings.manual, reset);
  $('#results').hidden = name !== 'resistance';
  const powered = name === 'acceleration' || name === 'tow' || handling;
  $('#handling-setup').hidden = !handling;
  $('#report').hidden = !powered || manual;
  $('#powertrain').hidden = !powered;
  $('#installation').hidden = powered;
  $('#tow-setup').hidden = $('#tow-tools').hidden = name !== 'tow';
  $('.context').textContent = name === 'tow' ? 'Calm water · Rider tow' : 'Calm water · Empty craft';
  if (name === 'tow' || handling) $('#focus').value = 'pair';
  if (powered) $('#prop').before($('#mount'));
  else $('#installation').append($('#mount'));
  $('#design').open = !powered;
  if (rebuild) build();
  else reset();
  if (manual && tank) $('[data-camera=follow]').click();
}

let frame;
function advance() {
  if (replay) {
    replay.advance();
    if (view.rider && !tank.tow) {
      $('#tow-tools').hidden = $('#tow-strip').hidden = true;
      view.rig('craft');
    }
  } else if (test === 'manual') {
    if (!recording) {
      tape = recording = newDrive(tank);
      tape.track.push(view.track[0]);
    }
    recording.advance(controls.input);
  } else stepTank(tank, controls.input);
  if (tank.forces.drive && test !== 'manual') recordDrive();
  if (tank.state.tick % (HZ / 20) === 0) sample();
  if (replay ? tank.state.tick >= tape.inputs.length : tank.state.time >= tank.settings.duration) playback('Complete');
}

function jumpTo(time) {
  cancelAnimationFrame(frame);
  playback('Paused');
  remainder = 0;
  try {
    while (tank.state.time < Math.min(time, tank.settings.duration)) advance();
    draw();
  } catch (error) {
    fault(error, true);
  }
}

$('#turn-point').onclick = () => jumpTo(tank.settings.turnStart + tank.settings.turnDuration / 2);
$('#wide-power').onchange = $('#wide').onchange = () => {
  $('#focus').value = 'pair';
  reset();
  if ($('#wide').value && !$('#play').disabled) $('[data-camera=top]').click();
};
$('#before-release').onclick = () => jumpTo(tank.settings.releaseAt - 0.1);
$('#progressive').onchange = reset;
for (const button of document.querySelectorAll('[data-rider]')) button.onclick = () => {
  Object.assign(settings.handling, { helm: 0, eyeOffset: 0, riderTurn: Number(button.dataset.rider) });
  handlingControls(p, settings.handling, sliders, build, reset);
  $('#focus').value = 'pair';
  reset();
  if ($('#play').disabled) return;
  $('[data-camera=top]').click();
  $('#turn-point').click();
};
$('#finish').onclick = () => jumpTo(tank.settings.duration);
$('#show-moments').onclick = () => {
  if (running) playback('Paused');
  showMoments(tank);
};
function compare(launch) {
  if (running) playback('Paused');
  compareRails(p, runSettings(), launch, (hull, config, at, label) => {
    p = { ...hull };
    if (config.releaseAt != null) {
      settings.tow.releaseAt = config.releaseAt;
      towControls(settings.tow, sliders, reset);
    }
    Object.assign(settings.handling, config);
    craftControls();
    experiment('handling', true);
    if ($('#play').disabled) return;
    if (label === 'bow' || label === 'reapply') {
      $('#focus').value = 'craft';
      view.focus = 'craft';
      $('[data-camera=side]').click();
    } else $('[data-camera=stern]').click();
    jumpTo(at);
  }).catch(error => {
    $('#rail-report').close();
    fault(error);
  });
}
$('#compare-rails').onclick = () => compare(false);
$('#compare-launch').onclick = () => compare(true);

function animate(now) {
  if (!running) return;
  remainder += Math.min(0.25, (now - lastTime) / 1000) * HZ * Number($('#rate').value);
  lastTime = now;
  try {
    while (remainder >= 1 && running) {
      advance();
      remainder--;
    }
    draw();
    if (running) frame = requestAnimationFrame(animate);
  } catch (error) {
    if (recording && !replay) recording.stop = error.message;
    fault(error, true);
  }
}

$('#play').onclick = () => {
  if (!$('#graphics-status').hidden) return;
  cancelAnimationFrame(frame);
  if (running) {
    playback('Paused');
    if (test === 'manual') $('#scene').focus({ preventScroll: true });
    return;
  }
  if (replay && tank.state.tick >= tape.inputs.length) seekDrive(0);
  else if (!replay && tank.state.time >= tank.settings.duration) reset();
  playback('Running');
  if (test === 'manual') $('#scene').focus({ preventScroll: true });
  lastTime = performance.now();
  frame = requestAnimationFrame(animate);
};
$('#reset').onclick = () => replay ? seekDrive(0) : reset();
$('#fall').onclick = () => {
  if (replay) return;
  if (recording) recording.act('fall');
  else riderFall(tank);
  $('#tow-tools').hidden = $('#tow-strip').hidden = true;
  view.rig('craft');
  sample();
  draw();
  $('#scene').focus({ preventScroll: true });
};
$('#release').onclick = () => {
  if (replay || !tank?.tow || tank.tow.released) return;
  if (recording) recording.act('release');
  else releaseTow(tank);
  draw();
};

function restoreDriveView(track, focus) {
  $('#focus').value = focus;
  $('#tow-tools').hidden = $('#tow-strip').hidden = !tank.tow;
  document.body.classList.toggle('lake', tank.settings.lake);
  scene.value = tank.settings.lake ? 'lake' : 'tank';
  if (view.reframe || !!view.rider !== !!tank.tow || view.focus !== focus) view.rig(focus);
  view.track = track.filter(a => a.time < tank.state.time).slice(-400);
  $('#metrics').replaceChildren();
  traces = [...handlingTraces(tank), pitch].map(makeTrace);
  for (const point of view.track) traces.forEach((trace, i) => trace.sample(point.time, point.values[i]));
  for (const trace of traces) trace.sample();
  sampleCourse(tank, view.track);
  draw();
}

function seekDrive(tick) {
  cancelAnimationFrame(frame);
  playback('Paused');
  remainder = 0;
  replay.seek(tick);
  const focus = !tank.tow ? 'craft' : tank.tow.released && view.focus === 'pair' ? 'rider' : view.focus;
  restoreDriveView(tape.track, focus);
}

function showReplay(enter, trial) {
  if (!tape?.inputs.length) return;
  cancelAnimationFrame(frame);
  playback('Paused');
  remainder = 0;
  const tick = replay ? tank.state.tick : 0;
  document.body.classList.toggle('playing-tape', enter);
  $('header').inert = $('aside').inert = enter || $('article').classList.contains('expanded');
  $('#drive-replay').textContent = enter ? 'Back to live' : 'Replay';
  $('#drive-seek').hidden = !enter;
  scene.disabled = enter;
  view.ghost = null;
  if (enter) {
    if (!replay) live = { tank, track: view.track, focus: view.focus, scene: scene.value,
      invalid: $('#manual-panel').hidden, error: $('#fault').hidden ? null : $('#fault').textContent };
    replay = drivePlayback(tape, trial);
    tank = replay.tank;
    $('#manual-panel').hidden = false;
    $('#ghost-toggle').disabled = $('#drive-options').disabled = false;
    if (trial) $('#ghost-toggle').setAttribute('aria-pressed', 'true');
    $('#ghost-toggle').title = trial ? `Matched ghost: ${trial.name}` : 'Compare the other stock hull with identical pilot input';
    $('#play').disabled = false;
    $('#focus').disabled = false;
    $('#fault').hidden = true;
    $('#drive-seek').max = tape.inputs.length;
    view.build(tank, tank.settings);
    seekDrive(tick);
  } else {
    replay = null;
    tank = live.tank;
    scene.value = live.scene;
    $('#ghost-toggle').title = 'Compare the other stock hull with identical pilot input';
    if (live.invalid) build();
    else {
      view.build(tank, tank.settings);
      restoreDriveView(live.track, live.focus);
      if (live.error) fault(new Error(live.error), true);
    }
    live = null;
  }
  $('#scene').focus({ preventScroll: true });
}
$('#drive-replay').onclick = () => showReplay(!replay);
setupComparison(() => {
  if (running) playback('Paused');
  return { tape, saved: studio.saved(), draft: p.beater ? null :
    { name: 'Current draft', p: { ...p }, mount: installation(settings.handling) } };
}, trial => showReplay(true, trial));
$('#drive-seek').oninput = event => seekDrive(event.target.valueAsNumber);
$('#ghost-toggle').onclick = event => {
  const button = event.currentTarget;
  button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
  draw();
  $('#scene').focus({ preventScroll: true });
};
$('#drive-options').onclick = () => {
  playback('Paused');
  const values = { ...settings.handling, lakeStrength: settings.manual.lakeStrength };
  const fields = scene.value === 'lake' ? [['lakeStrength', 'Lake waves', 0, 100, 5, '%'],
    ...weatherFields.filter(([k]) => !k.startsWith('wave'))] : weatherFields;
  sliders($('#water-inputs'), fields, values, () => {}, 'water-');
  $('#water-apply').onclick = () => {
    for (const [key] of fields) {
      if (key === 'lakeStrength') settings.manual[key] = values[key];
      else settings.handling[key] = values[key];
    }
    handlingControls(p, settings.handling, sliders, build, reset);
    sliders($('#settings'), [['lakeStrength', 'Lake waves', 0, 100, 5, '%']], settings.manual, reset);
    $('#drive-config').close();
    reset();
  };
  $('#drive-config').showModal();
};
$('#drive-config').onclose = () => {
  view.inspect = $('#load-picker').value;
  view.pose();
  $('#scene').focus({ preventScroll: true });
};
$('#focus').onchange = () => {
  view.focus = $('#focus').value;
  view.pose();
  view.camera(view.mode);
};
$('#reset-gear').onclick = () => {
  const manual = test === 'manual', rider = manual ? settings.manual : settings.tow;
  const defaults = manual ? TESTS.manual : TOW;
  for (const key of Object.keys(TOW)) rider[key] = defaults[key];
  if (manual) for (const key of ['leadFoot', 'riderHeight', 'pitchAssist', 'kneeTime']) rider[key] = defaults[key];
  towControls(rider, sliders, reset);
  reset();
};
$('#notes').onclick = () => {
  if (test === 'manual' && running) playback('Paused');
  $('#info').showModal();
};
setupReplay(() => {
  if (running) playback('Paused');
  return { p, config: settings.acceleration };
});
function snapshot() {
  if (running) playback('Paused');
  return structuredClone({ p, drive: settings.acceleration, tow: settings.tow, source: $('#source').value, viewerDiameter });
}
setupOptimizer(() => ({ ...snapshot(), mount: installation(settings.handling) }), (design, wing) => {
  if (replay) showReplay(false);
  p = { ...design.p };
  viewerDiameter = p.propD;
  $('#source').value = p.beater ? 'beater' : 'candidate';
  $('#source option[value=candidate]').textContent = `V2 · ${design.label} (unsaved)`;
  settings.acceleration = { ...TESTS.acceleration, ...(p.beater ? V1_DRIVE : DRIVE) };
  Object.assign(settings.handling, TESTS.handling, design.correction);
  settings.manual = { ...TESTS.manual, ...wing.geometry };
  scene.value = 'tank';
  $('#progressive').checked = true;
  $('#wide').value = '';
  driveControls();
  craftControls();
  experiment('manual', true);
  $('#scene').focus({ preventScroll: true });
});
setupScreening(snapshot, (design, result) => {
  const copy = structuredClone(design);
  p = copy.p;
  viewerDiameter = copy.viewerDiameter;
  $('#source').value = copy.source;
  settings.acceleration = copy.drive;
  settings.tow = copy.tow;
  driveControls();
  craftControls();
  experiment('tow', true);
  if (!result || !tank || $('#play').disabled) return;
  jumpTo(result.tick / HZ);
  $('#checkpoint').hidden = false;
  $('#checkpoint').textContent = `${design.label} · ${design.wing} · ${design.tow.riderMass} kg · ${result.distance.toFixed(1)} m rider travel · ${result.reason ?? `${result.energy.toFixed(2)} Wh at finish`}`;
});
setupLab(snapshot, (design, cfg, result, name) => {
  p = { ...design.p };
  viewerDiameter = p.propD;
  $('#source').value = p.beater ? 'beater' : 'stock';
  // Wide manoeuvres are applied by runSettings, not stored in the underlying straight tow.
  const preset = cfg.hardCarve ? wideCarve(1) : {};
  for (const group of ['acceleration', 'tow', 'handling']) {
    const defaults = TESTS[group];
    settings[group] = Object.fromEntries(Object.keys(defaults).map(key =>
      [key, key === 'duration' || (key in preset && key !== 'throttle') ? defaults[key] : cfg[key]]));
  }
  $('#wide').value = cfg.hardCarve ? String(Math.sign(cfg.riderTurn)) : '';
  $('#wide-power').value = String(cfg.throttle);
  driveControls();
  craftControls();
  experiment('handling', true);
  if (!tank || $('#play').disabled) return;
  $('[data-camera=stern]').click();
  jumpTo(result.time < cfg.duration ? cfg.duration : result.peakTick / HZ);
  $('#checkpoint').hidden = false;
  $('#checkpoint').textContent = `${design.label} · ${name} · ${cfg.riderMass} kg · ${result.reason ?? result.status} · Reset to replay`;
});
$('#results').onclick = () => $('#table').showModal();
$('#report').onclick = report;
$('#restore-drive').onclick = () => preset({ ...(p.beater ? V1_DRIVE : DRIVE), propD: viewerDiameter });
$('#run-drive').onclick = () => preset(RUN_HARDWARE);
$('#source').onchange = $('#revert').onclick = configure;
for (const button of document.querySelectorAll('[data-test]')) button.onclick = () => experiment(button.dataset.test);
const cameras = document.querySelectorAll('[data-camera]');
for (const button of cameras) button.onclick = () => {
  $('#focus').hidden = ['stern', 'eyes', 'chase'].includes(button.dataset.camera);
  $('#forces').hidden = ['top', 'stern', 'follow', 'chase', 'eyes'].includes(button.dataset.camera);
  view.camera(button.dataset.camera);
  for (const option of cameras) option.setAttribute('aria-pressed', option === button);
};
$('#forces').onclick = () => {
  const show = $('#forces').getAttribute('aria-pressed') !== 'true';
  $('#forces').setAttribute('aria-pressed', show);
  $('#overlay').style.display = show ? '' : 'none';
};
try {
  view = new TankView($('#scene'), $('#overlay'), error => {
    console.error(error);
    if (!view.onLake) return;
    scene.querySelector('[value=lake]').disabled = true;
    scene.value = 'tank';
    reset();
    $('#lake-error').hidden = false;
  });
  const canvas = view.viewer.renderer.domElement;
  canvas.addEventListener('webglcontextlost', () => {
    if (running) playback('Paused');
    controls.clear();
    $('#graphics-status').hidden = false;
    $('#play').inert = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    // Three restores GPU resources, but a paused or idle tank has no frame loop.
    view.viewer.request();
    $('#graphics-status').hidden = true;
    $('#play').inert = false;
  });
  driveControls();
  experiment(test);
  if (isStockHull(loadParams())) $('#source').value = 'stock';
  configure();
  if (test === 'manual' && tank) $('[data-camera=follow]').click();
  if (location.hash === '#studio') studio.open(true);
  if (location.hash === '#carve' || location.hash === '#stability') {
    $('#source').value = 'stock';
    configure();
    $('#wide').value = '1';
    $('#wide-power').value = rollPreview ? '75' : '70';
    $('#wide').onchange();
    if (!$('#play').disabled) jumpTo(rollPreview ? 17 : 19.9);
  }
  if (rollPreview && tank) {
    $('[data-camera=stern]').click();
    $('#rail-setup').open = true;
  }
  if (location.hash === '#optimizer') {
    $('#source').value = 'stock';
    configure();
    $('#optimize-hull').click();
  } else if (location.hash === '#lab') {
    $('#source').value = 'stock';
    configure();
    $('#designs').click();
    $('#lab-tab').click();
  } else if (location.hash === '#designs') $('#designs').click();
} catch (error) {
  console.error(error);
  fault(/creating WebGL context/i.test(error.message)
    ? new Error('WebGL 2 is unavailable. The simulator needs it for 3D. Reload this tab, or try the same URL in another WebGL 2 browser. Saved designs stay in the original browser.')
    : error);
  for (const element of document.querySelectorAll('aside, #transport, #stage .controls, #tow-tools, #telemetry')) element.inert = true;
}
