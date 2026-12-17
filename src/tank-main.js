import { CASES, DEFAULTS, caseName } from './geom.js';
import { loadParams } from './params.js';
import { createTank, HZ, resetTank, stepTank, TESTS } from './tank.js';
import { TankView } from './tank-view.js';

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
    text: 'Ramp throttle from zero, then hold. Speed follows thrust and resistance.',
    inputs: [
      ['throttle', 'Target throttle', 0, 100, 5, '%'],
      ['ramp', 'Ramp time', 1, 8, 0.5, 's'],
      ['bollard', 'Static pull at 100%', 100, 350, 10, 'N'],
    ],
  },
};
const hull = [
  ['mBattery', 'Battery module', 4, 25, 0.5, 'kg'],
  ['boxFront', 'Case front from stern', 300, 1200, 5, 'mm'],
  ['L', 'Hull length', 1000, 1600, 10, 'mm'],
  ['widest', 'Max width', 450, 700, 5, 'mm'],
  ['sternWidth', 'Stern width', 350, 650, 5, 'mm'],
  ['rockerH', 'Bow rocker', 50, 190, 5, 'mm'],
  ['thickness', 'Thickness at bow', 100, 250, 5, 'mm'],
  ['floor', 'Channel floor', 30, 120, 5, 'mm'],
];
const drive = [
  ['propX', 'Prop from stern', 200, 600, 5, 'mm'],
  ['shaftDepth', 'Shaft depth', 100, 300, 5, 'mm'],
  ['thrustDeg', 'Thrust tilt', -4, 8, 0.5, '°'],
  ['mPod', 'Motor pod & prop', 1, 5, 0.1, 'kg'],
  ['mVesc', 'VESC & leads', 0, 5, 0.1, 'kg'],
  ['mRudder', 'Rudder & servo', 0, 3, 0.1, 'kg'],
  ['foamDensity', 'Foam density', 25, 45, 1, 'kg/m³'],
  ['skin', 'Glass & epoxy', 0.3, 2, 0.05, 'kg/m²'],
];
const settings = structuredClone(TESTS);
let test = 'acceleration', p, tank, view, running = false, lastTime, remainder;

function sliders(container, fields, values, change) {
  container.replaceChildren();
  for (const [key, label, min, max, step, unit] of fields) {
    const row = document.createElement('div');
    row.className = 'slider';
    row.innerHTML = `<label for="${key}">${label}<output for="${key}"></output></label>
      <input type="range" id="${key}" min="${min}" max="${max}" step="${step}">`;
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

function configure() {
  p = $('#source').value === 'viewer' ? loadParams() : { ...DEFAULTS };
  p.insertDeg = 0;
  $('#case').replaceChildren(...CASES.map((c) => new Option(c.name, c.name)));
  if (!CASES.some((c) => c.name === caseName(p))) $('#case').add(new Option('Custom case', caseName(p)));
  $('#case').value = caseName(p);
  const original = { boxL: p.boxL, boxW: p.boxW, boxH: p.boxH, boxBase: p.boxBase };
  $('#case').onchange = () => {
    const { name, ...dims } = CASES.find((c) => c.name === $('#case').value) || original;
    Object.assign(p, dims);
    build();
  };
  sliders($('#hull'), hull, p, build);
  sliders($('#drive'), drive, p, build);
  build();
}

function build() {
  const fit = $('#fit');
  fit.hidden = true;
  try {
    tank = createTank(p, test, settings[test]);
    view.build(tank);
    const { model, inertia } = tank;
    $('#summary').innerHTML = `<div>Mass<strong>${model.mass.toFixed(1)} kg</strong></div>
      <div>CG from aft<strong>${model.lcg.toFixed(0)} mm</strong></div>
      <div>Pitch inertia<strong>${inertia.toFixed(2)} kg·m²</strong></div>`;
    if (model.box.rear < 0 || p.boxFront > Math.min(p.channelLen, p.L) || p.boxW > p.channelW || model.vesc.dcGap < 0) {
      fit.textContent = 'Check case clearance: the battery extends beyond the channel or into the VESC space.';
      fit.hidden = false;
    }
    reset();
  } catch (error) {
    tank = null;
    $('#summary').replaceChildren();
    $('#metrics').replaceChildren();
    for (const id of ['live', 'distance', 'phase', 'motion', 'clock']) $(`#${id}`).textContent = '';
    $('tbody').replaceChildren();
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
    sample() {
      const y = value();
      samples.push([tank.state.time / tank.settings.duration * 200, y]);
      min = Math.min(min, y);
      max = Math.max(max, y);
    },
    draw() {
      div.querySelector('strong').textContent = value().toFixed(decimals);
      const path = samples.map(([x, y]) => `${x.toFixed(2)},${(46 - 44 * (y - min) / (max - min || 1)).toFixed(2)}`);
      div.querySelector('path:last-child').setAttribute('d', `M${path.join('L')}`);
    },
  };
}

function sample() {
  for (const trace of traces) trace.sample();
  const { state: a, forces: f } = tank;
  if (test === 'resistance' && a.time > 0 && a.time % 3 === 0) {
    const tr = $('tbody').insertRow();
    for (const v of [a.speed.toFixed(2), f.drag.toFixed(1), trim().toFixed(2), f.wetted.toFixed(3)]) tr.insertCell().textContent = v;
  }
}

function draw() {
  const { state: a, forces: f, settings: config } = tank;
  view.pose();
  for (const trace of traces) trace.draw();
  $('#progress').value = a.time;
  $('#clock').textContent = `${a.time.toFixed(2)} / ${config.duration} s`;
  $('#distance').textContent = `${a.x.toFixed(1)} m travelled`;
  $('#live').textContent = test === 'acceleration' ? `${(f.throttle * 100).toFixed(0)}% throttle · ${(a.speed * 3.6).toFixed(1)} km/h`
    : test === 'resistance' ? `Step ${Math.min(6, 1 + Math.floor(a.time / 3))}/6 · ${f.ax ? 'Ramp' : 'Hold'}`
    : `Vertical speed ${a.vz.toFixed(2)} m/s`;
  $('#phase').textContent = `Dynamic lift ${f.lift.toFixed(0)} N · Buoyancy ${f.buoyancy.toFixed(0)} N`;
  $('#motion').textContent = `CG ${Math.round(a.z * 1000)} mm · Pitch rate ${Math.round(a.rate * 1800 / Math.PI) / 10} °/s · Accel ${Math.round(f.ax * 100) / 100} m/s²`;
}

function playback(status) {
  running = status === 'Running';
  $('#state').textContent = status;
  $('#state').classList.toggle('running', running);
  $('#play span').textContent = running ? 'Pause' : status === 'Complete' ? 'Replay' : status === 'Paused' ? 'Resume' : 'Run';
  $('#symbol').setAttribute('d', running ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3v18l14-9z');
}

function fault(error) {
  playback('Stopped');
  $('#fault').textContent = error.message;
  $('#fault').hidden = false;
  $('#play').disabled = true;
}

function reset() {
  if (!tank) return;
  resetTank(tank, test, settings[test]);
  playback('Ready');
  remainder = 0;
  $('#play').disabled = false;
  $('#fault').hidden = true;
  $('#progress').max = tank.settings.duration;
  $('#metrics').replaceChildren();
  traces = (test === 'float' ? [height, buoyancy, pitch, wetted] : [speed, drag, pitch, wetted]).map(makeTrace);
  $('tbody').replaceChildren();
  sample();
  draw();
}

function experiment(name) {
  test = name;
  for (const button of document.querySelectorAll('[data-test]')) button.setAttribute('aria-pressed', button.dataset.test === name);
  $('#description').textContent = setup[name].text;
  sliders($('#settings'), setup[name].inputs, settings[name], reset);
  $('#results').hidden = name !== 'resistance';
  reset();
}

let frame;
function animate(now) {
  if (!running) return;
  remainder += Math.min(0.25, (now - lastTime) / 1000) * HZ * Number($('#rate').value);
  lastTime = now;
  try {
    while (remainder >= 1 && running) {
      stepTank(tank);
      remainder--;
      if (tank.state.tick % (HZ / 20) === 0) sample();
      if (tank.state.time >= tank.settings.duration) playback('Complete');
    }
    draw();
    if (running) frame = requestAnimationFrame(animate);
  } catch (error) {
    fault(error);
  }
}

$('#play').onclick = () => {
  cancelAnimationFrame(frame);
  if (running) return playback('Paused');
  if (tank.state.time >= tank.settings.duration) reset();
  playback('Running');
  lastTime = performance.now();
  frame = requestAnimationFrame(animate);
};
$('#reset').onclick = reset;
$('#notes').onclick = () => $('#info').showModal();
$('#results').onclick = () => $('#table').showModal();
$('#source').onchange = $('#revert').onclick = configure;
for (const button of document.querySelectorAll('[data-test]')) button.onclick = () => experiment(button.dataset.test);
const cameras = document.querySelectorAll('[data-camera]');
for (const button of cameras) button.onclick = () => {
  view.camera(button.dataset.camera);
  for (const option of cameras) option.setAttribute('aria-pressed', option === button);
};
$('#forces').onclick = () => {
  const show = $('#forces').getAttribute('aria-pressed') !== 'true';
  $('#forces').setAttribute('aria-pressed', show);
  $('#overlay').style.display = show ? '' : 'none';
};
try {
  view = new TankView($('#scene'), $('#overlay'));
  experiment(test);
  configure();
} catch (error) {
  fault(error);
}
