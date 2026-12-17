import { HANDLING } from './handling.js';

const $ = selector => document.querySelector(selector);
const deg = n => (n * 180 / Math.PI).toFixed(1);
const fields = {
  steer: [['helm', 'Rudder command', -18, 18, 1, '°']],
  carve: [
    ['riderTurn', 'Rider turn', -25, 25, 1, '°'],
    ['eyeOffset', 'Tow eye to right', -150, 150, 5, 'mm'],
  ],
  timing: [
    ['turnStart', 'Turn start', 0, 12, 0.5, 's'],
    ['turnDuration', 'Turn duration', 2, 8, 0.5, 's'],
    ['heel', 'Initial heel', -12, 12, 1, '°'],
  ],
  rudder: [
    ['rudderDepth', 'Blade depth', 60, 260, 5, 'mm'],
    ['rudderChord', 'Blade chord', 60, 180, 5, 'mm'],
    ['rudderX', 'Stock from stern', 50, 300, 5, 'mm'],
  ],
  conditions: [
    ['waveHeight', 'Wave height', 0, 200, 10, 'mm'],
    ['wavePeriod', 'Period', 1.5, 5, 0.1, 's'],
    ['waveDir', 'Wave direction', -180, 180, 5, '°'],
    ['windSpeed', 'Wind speed', 0, 12, 0.5, 'm/s'],
    ['windDir', 'Wind direction', -180, 180, 5, '°'],
    ['currentSpeed', 'Current', 0, 2, 0.1, 'm/s'],
    ['currentDir', 'Current direction', -180, 180, 5, '°'],
  ],
};
export const handlingFields = [...Object.values(fields).flat(), ['withRider', 'Tow rider']];

export function handlingControls(p, config, sliders, build, reset) {
  $('#no-rudder').hidden = !p.beater;
  $('#steer').hidden = $('#rudder-setup').hidden = !!p.beater;
  for (const [id, group] of Object.entries(fields)) {
    if (id === 'rudder') sliders($('#rudder'), p.beater ? [] : group, p, build);
    else sliders($(`#${id}`), group, config, reset);
  }
  $('#crew').onchange = () => {
    config.withRider = $('#crew').value === 'tow';
    $('#focus').value = 'pair';
    reset();
  };
  $('#calm').onclick = () => {
    Object.assign(config, HANDLING, { helm: 0, withRider: config.withRider });
    handlingControls(p, config, sliders, build, reset);
    reset();
  };
}

export function sampleCourse(tank, track) {
  const { x, y, time, speed, heading } = tank.state;
  const board = tank.tow?.state;
  track.push({ x, y, time, speed, heading, bx: board?.x, by: board?.y });
  const xs = track.map(a => a.x), ys = track.map(a => a.y);
  if (board) {
    xs.push(...track.map(a => a.bx));
    ys.push(...track.map(a => a.by));
  }
  const left = Math.min(...xs), top = Math.min(...ys);
  const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
  const scale = Math.min(140 / Math.max(15, width), 68 / Math.max(1, height));
  const sx = x => 77 + (x - left - width / 2) * scale;
  const sy = y => 40 + (y - top - height / 2) * scale;
  const path = (x, y) => 'M' + track.map(a => `${sx(a[x]).toFixed(1)},${sy(a[y]).toFixed(1)}`).join('L');
  $('#craft-path').setAttribute('d', path('x', 'y'));
  $('#board-path').setAttribute('d', board ? path('bx', 'by') : '');
  for (const [id, a] of [['start-dot', track[0]], ['end-dot', track.at(-1)]]) {
    $(`#${id}`).setAttribute('cx', sx(a.x));
    $(`#${id}`).setAttribute('cy', sy(a.y));
  }
}

export function handlingTraces(tank) {
  return [
    ['Water speed', 'm/s', 2, '#57edc5', () => tank.handling.waterSpeed],
    ['Yaw rate', '°/s', 1, '#ffb572', () => tank.state.yawRate * 180 / Math.PI],
    ['Roll', '°', 2, '#62ddf2', () => tank.state.roll * 180 / Math.PI],
  ];
}

export function drawHandling(tank) {
  const { state: a, forces: f, handling: h, tow, settings: cfg } = tank;
  const rope = tow?.rope;
  $('#turn-point').disabled = a.time >= cfg.turnStart + cfg.turnDuration / 2;
  $('#finish').disabled = a.time >= cfg.duration;
  $('.context').textContent = `${cfg.waveHeight ? `${cfg.waveHeight} mm waves` : 'Flat water'} · ${tow ? 'Rider tow' : 'Empty craft'}`;
  if (!tow) $('#live').textContent = `Peak roll ${deg(h.peakRoll)}° · ${a.energyWh.toFixed(2)} Wh`;
  $('#distance').textContent = `X ${a.x.toFixed(1)} · Y ${a.y.toFixed(1)} m`;
  $('#ground-speed').textContent = `${h.groundSpeed.toFixed(2)} m/s`;
  $('#heading').textContent = `${deg(a.heading)}° · ${a.sway.toFixed(2)} m/s`;
  $('#radius').textContent = h.radius ? `${h.radius.toFixed(1)} m` : '—';
  $('#helm-force').textContent = tank.p.beater ? 'No rudder' : `${deg(f.helm)}° · ${f.rudderForce.toFixed(0)} N`;
  $('#blade-wet').textContent = tank.p.beater ? '—' : `${Math.round(f.rudderWet * 100)}% · ${Math.round(f.wash * 100)}%`;
  $('#use').textContent = `${Math.round(f.drive.power)} W · ${Math.round(f.drive.thrust)} N`;
  $('#side-pull').textContent = rope ? `${rope.tension.toFixed(0)} N · ${(-rope.craftFy).toFixed(0)} N` : 'No rider';
  $('#air-gap').textContent = tow ? `${Math.round(tow.loads.clearance * 1000)} mm` : '—';
}

export const handlingRows = [
  ['Load', r => r.inputs.withRider ? r.wing : 'Empty'],
  ['Helm / rider', r => `${r.inputs.beater ? '—' : r.inputs.helm + '°'} / ${r.inputs.withRider ? r.inputs.riderTurn + '°' : '—'}`],
  ['Turn radius', r => r.radius ? `${r.radius.toFixed(1)} m` : '—'],
  ['Heading change', r => `${deg(r.heading)}°`],
  ['Peak yaw rate', r => `${deg(r.peakYaw)}°/s`],
  ['Peak roll / trim', r => `${deg(r.peakRoll)}° / ${deg(r.peakPitch)}°`],
  ['Final roll', r => `${deg(r.roll)}°`],
  ['End ground speed', r => `${r.groundSpeed.toFixed(2)} m/s`],
  ['Peak line pull', r => r.peak == null ? '—' : `${r.peak.toFixed(1)} N`],
  ['Longest flight', r => r.longest == null ? '—' : `${r.longest.toFixed(2)} s`],
];
