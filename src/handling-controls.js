import { HANDLING } from './handling.js';
import { railControls, railFields, drawRails, railRows } from './rail-controls.js';

const $ = selector => document.querySelector(selector);
const deg = n => (n * 180 / Math.PI).toFixed(1);
const fields = {
  steer: [['helm', 'Rudder command', -18, 18, 1, '°']],
  carve: [
    ['riderTurn', 'Rider aim (+ right)', -25, 25, 1, '°'],
    ['eyeOffset', 'Tow eye to right', -150, 150, 5, 'mm'],
  ],
  timing: [
    ['turnStart', 'Turn start', 0, 12, 0.5, 's'],
    ['turnDuration', 'Turn duration', 2, 8, 0.5, 's'],
    ['heel', 'Heel added to list', -75, 75, 1, '°'],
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
export const handlingFields = [...Object.values(fields).flat(), ['withRider', 'Tow rider'], ...railFields];
export const weatherFields = fields.conditions;

export function handlingControls(p, config, sliders, build, reset) {
  $('#no-rudder').hidden = !p.beater;
  $('#rudder-setup').hidden = !!p.beater;
  for (const [id, group] of Object.entries(fields)) {
    if (id === 'rudder') sliders($('#rudder'), p.beater ? [] : group, p, build);
    else sliders($(`#${id}`), group, config, reset);
  }
  railControls(p, config, sliders, reset);
  $('#crew').value = config.withRider ? 'tow' : 'empty';
  $('#crew').onchange = () => {
    config.withRider = $('#crew').value === 'tow';
    $('#focus').value = 'pair';
    reset();
  };
  $('#calm').onclick = () => {
    for (const group of [fields.steer, fields.carve, fields.timing, fields.conditions]) {
      for (const [key] of group) config[key] = HANDLING[key];
    }
    handlingControls(p, config, sliders, build, reset);
    reset();
  };
}

export function sampleCourse(tank, track) {
  const { x, y, time, speed, heading } = tank.state;
  const board = tank.tow?.state;
  const point = { x, y, time, speed, heading, bx: board?.x, by: board?.y, bHeading: board?.heading,
    values: [tank.handling.waterSpeed, tank.state.yawRate * 180 / Math.PI, tank.state.roll * 180 / Math.PI, tank.state.pitch * 180 / Math.PI] };
  if (tank.handling.sea.lake) Object.assign(point, {
    waterSpeed: tank.handling.waterSpeed, hullWet: Math.min(1, tank.forces.wetted * 8),
    wash: Math.min(1, tank.forces.drive.thrust / 170),
    bSpeed: board ? Math.hypot(board.speed, board.sway) : 0,
    contact: board ? Math.min(1, tank.tow.loads.wet * 5) : 0,
  });
  track.push(point);
  if (tank.handling.manual && track.length > 401) track.shift();
  const xs = track.map(a => a.x), ys = track.map(a => a.y);
  if (board) {
    xs.push(...track.map(a => a.bx));
    ys.push(...track.map(a => a.by));
  }
  const left = Math.min(...xs), top = Math.min(...ys);
  const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
  const scale = 108 / Math.max(15, width, height);
  const sx = y => 62 + (y - top - height / 2) * scale;
  const sy = x => 62 - (x - left - width / 2) * scale;
  const path = (x, y) => 'M' + track.map(a => `${sx(a[y]).toFixed(1)},${sy(a[x]).toFixed(1)}`).join('L');
  $('#craft-path').setAttribute('d', path('x', 'y'));
  $('#board-path').setAttribute('d', board ? path('bx', 'by') : '');
  $('#bow-arrow').setAttribute('transform', `translate(${sx(y)} ${sy(x)}) rotate(${heading * 180 / Math.PI - 90})`);
  $('#rider-dot').style.display = board ? '' : 'none';
  if (board) {
    $('#rider-dot').setAttribute('cx', sx(board.y));
    $('#rider-dot').setAttribute('cy', sy(board.x));
  }
  for (const [id, a] of [['start-dot', track[0]], ['end-dot', track.at(-1)]]) {
    $(`#${id}`).setAttribute('cx', sx(a.y));
    $(`#${id}`).setAttribute('cy', sy(a.x));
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
  drawRails(tank);
  const { state: a, forces: f, handling: h, tow, settings: cfg } = tank;
  const rope = tow?.rope;
  $('#turn-point').disabled = a.time >= cfg.turnStart + cfg.turnDuration / 2;
  $('#before-release').disabled = a.time >= cfg.releaseAt - 0.1 || tow?.released;
  $('#finish').disabled = a.time >= cfg.duration;
  const water = cfg.lake ? `Sierra lake · ${cfg.lakeStrength}%` : cfg.waveHeight ? `${cfg.waveHeight} mm waves` : 'Flat water';
  const attached = h.manual && !tank.p.beater ? 'Helm + rider' : 'Rider carve';
  $('.context').textContent = `${water} · ${tow?.released ? 'Released' : tow ? attached : 'Empty craft'}`;
  if (!tow) $('#live').textContent = h.events.fall != null ? `Fall imposed at ${h.events.fall.toFixed(2)} s · Rider no longer modelled` :
    `Peak roll ${deg(h.peakRoll)}° · ${a.energyWh.toFixed(2)} Wh`;
  $('#distance').textContent = `X ${a.x.toFixed(1)} · Y ${a.y.toFixed(1)} m`;
  $('#ground-speed').textContent = `${h.groundSpeed.toFixed(2)} m/s`;
  $('#heading').textContent = `${deg(a.heading)}° · ${a.sway.toFixed(2)} m/s`;
  $('#radius').textContent = h.radius ? `${h.radius.toFixed(1)} m` : '—';
  $('#helm-force').textContent = tank.p.beater ? 'No rudder' : `${deg(f.helm)}° · ${f.rudderForce.toFixed(0)} N`;
  $('#blade-wet').textContent = tank.p.beater ? '—' : `${Math.round(f.rudderWet * 100)}% · ${Math.round(f.wash * 100)}%`;
  $('#use').textContent = `${Math.round(f.drive.power)} W · ${Math.round(f.drive.thrust)} N`;
  $('#side-pull').textContent = rope ? `${rope.tension.toFixed(0)} N · ${(-rope.craftFy).toFixed(0)} N` : 'No rider';
  $('#air-gap').textContent = tow ? `${Math.round(tow.loads.clearance * 1000)} mm` : '—';
  $('#rider-offset').textContent = tow ? `${h.riderY.toFixed(2)} m` : '—';
  $('#line-yaw').textContent = rope ? `${f.towYaw.toFixed(2)} N·m` : '—';
  $('#side-loads').textContent = `${f.mastForce.toFixed(1)} / ${f.trim.fy.toFixed(1)} N`;
  $('#turn-delta').textContent = h.headingChange == null ? '—' : `${deg(h.headingChange)}°`;
  const side = n => n > 0 ? 'right' : 'left';
  const rider = tow && !tow.released ? `Rider ${Math.abs(h.riderY) < 0.02 ? 'centred' : `${Math.abs(h.riderY).toFixed(2)} m ${side(h.riderY)}`} · ` : '';
  const yaw = Math.abs(a.yawRate) < 0.001 ? 'steady' : `${side(a.yawRate)} ${deg(Math.abs(a.yawRate))}°/s`;
  const change = n => n == null ? '—' : `${deg(Math.abs(n))}° ${Math.abs(n) < 0.001 ? '' : side(n)}`;
  $('#direction').textContent = `${rider}Bow ${yaw}` + (h.turn ?
    `\nSince input: bow ${change(a.heading - h.turn.heading)} · track ${change(h.turn.courseChange)}` : '');
  const sweep = tow?.sweep;
  $('#sweep').hidden = !sweep || !cfg.hardCarve;
  if (sweep && cfg.hardCarve) {
    const angle = sweep.lineAngle == null ? '—' : `${deg(sweep.lineAngle)}°`;
    $('#sweep').textContent = `Sweep ${deg(sweep.angle)}° · ${tow.released ? 'At release' : 'To line'} ${angle}` +
      `\nCraft ${h.waterSpeed.toFixed(2)} · rider ${Math.hypot(tow.state.speed, tow.state.sway).toFixed(2)} m/s` +
      `\n${rope.tension.toFixed()} N · ${(f.throttle * 100).toFixed()}% · ${f.drive.power.toFixed()} W · craft min ${sweep.minSpeed.toFixed(2)} m/s`;
  }
}

export const handlingRows = [
  ['Load', r => r.inputs.withRider ? r.wing : 'Empty'],
  ['Helm / rider', r => `${r.inputs.beater ? '—' : r.inputs.helm + '°'} / ${!r.inputs.withRider ? '—' :
    r.inputs.hardCarve ? (r.inputs.riderTurn > 0 ? 'Wide right' : 'Wide left') : r.inputs.riderTurn + '°'}`],
  ['Taut sweep / min craft speed', r => r.sweep ? `${deg(r.sweep.angle)}° / ${r.sweep.minSpeed.toFixed(2)} m/s` : '—'],
  ['Turn radius', r => r.radius ? `${r.radius.toFixed(1)} m` : '—'],
  ['Heading change', r => `${deg(r.heading)}°`],
  ['Peak yaw rate', r => `${deg(r.peakYaw)}°/s`],
  ['Peak roll / trim', r => `${deg(r.peakRoll)}° / ${deg(r.peakPitch)}°`],
  ['Final roll', r => `${deg(r.roll)}°`],
  ...railRows,
  ['End ground speed', r => `${r.groundSpeed.toFixed(2)} m/s`],
  ['Peak line pull', r => r.peak == null ? '—' : `${r.peak.toFixed(1)} N`],
  ['Longest flight', r => r.longest == null ? '—' : `${r.longest.toFixed(2)} s`],
];
