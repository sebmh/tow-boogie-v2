import { boxLimit, rightingPoint } from './rails.js';
import { launchCases, railCases, railRun } from './rail-runs.js';

const $ = selector => document.querySelector(selector);
const deg = n => (n * 180 / Math.PI).toFixed(1);
const mm = n => (n * 1000).toFixed(1);
const onset = side => side.onset?.toFixed(2) ?? '—';
const shift = { boxShift: 90 };
const dipFields = [
  ['dipDelay', 'Delay from standing', 0, 5, 0.1, 's'],
  ['dipDown', 'Back off over', 0.05, 2, 0.05, 's'],
  ['dipFloor', 'Reduced command', 0, 80, 5, '%'],
  ['dipHold', 'Hold for', 0, 4, 0.1, 's'],
  ['dipUp', 'Reapply over', 0.05, 3, 0.05, 's'],
];
const finFields = [
  ['finX', 'Centre from tail', 80, 300, 5, 'mm'],
  ['finY', 'Each side of centre', 60, 180, 5, 'mm'],
  ['finDepth', 'Fin depth', 50, 180, 5, 'mm'],
  ['finChord', 'Fin chord', 50, 140, 5, 'mm'],
  ['lipSpan', 'Bent tip span inward', 0, 120, 5, 'mm'],
  ['lipDeg', 'Tip incidence', -6, 10, 0.5, '°'],
  ['endplate', 'Junction effect', 0, 100, 5, '%'],
];
const wedgeFields = [
  ['wedgeY', 'Centre to starboard', 100, 300, 5, 'mm'],
  ['wedgeSpan', 'Wedge span', 20, 90, 5, 'mm'],
  ['wedgeRun', 'Wedge run', 25, 120, 5, 'mm'],
  ['wedgeDeg', 'Wedge angle', .5, 10, .5, '°'],
];
const direction = ['podYaw', 'Thrust toward starboard', -5, 5, 0.5, '°'];
export const railFields = [direction, ['sealedBox', 'Intact battery case'], ['dip', 'Throttle dip'], ...dipFields, ['shaftSign', 'Shaft reaction'], ['fins', 'V1 fins'], ['wedge', 'V2 wedge'],
  ...finFields, ...wedgeFields, ['v1BoxY', 'Box offset'], ['v2BoxY', 'Case offset']];

export function offsetControl(p, config, sliders, reset) {
  const limit = boxLimit(p), key = p.beater ? 'v1BoxY' : 'v2BoxY';
  // Keep an invalid previous value visible on a fit change, never silently move the box.
  const max = Math.max(Math.abs(config[key]), limit);
  sliders($('#offset-control'), [[key, 'Box to starboard', -max, max, 1, 'mm']], config, reset);
  $('#offset-note').textContent = limit < 0 ? 'Case does not fit. Check size and position.' :
    `Available ±${limit} mm. ${p.beater ? 'Port offset is provisional.' : `VESC centre Y ${p.vescY} mm. Allow 2 mm per side.`}`;
}

export function railControls(p, config, sliders, reset) {
  const surface = p.beater ? 'fins' : 'wedge';
  $('#sealed-box').checked = config.sealedBox;
  $('#sealed-box').onchange = () => { config.sealedBox = $('#sealed-box').checked; reset(); };
  $('#dip').checked = config.dip;
  $('#dip').onchange = () => { config.dip = $('#dip').checked; reset(); };
  sliders($('#dip-controls'), dipFields, config, reset);
  sliders($('#shift-control'), [['boxShift', 'Comparison shift ±', 5, 150, 5, 'mm']], shift, () => {});
  $('#shaft-sign').value = config.shaftSign;
  $('#shaft-sign').onchange = () => { config.shaftSign = Number($('#shaft-sign').value); reset(); };
  sliders($('#pod-direction'), [direction], config, reset);
  $('#surface-name').textContent = p.beater ? 'Port fin + bent starboard fin' : 'Starboard underside wedge';
  $('#surface-on').checked = config[surface];
  $('#surface-controls').hidden = !config[surface];
  sliders($('#surface-controls'), p.beater ? finFields : wedgeFields, config, reset);
  $('#surface-on').onchange = () => {
    config[surface] = $('#surface-on').checked;
    $('#surface-controls').hidden = !config[surface];
    reset();
  };
}

export function drawRails({ state: a, forces: f, handling: h, tow, settings }) {
  $('#list-heel').textContent = `${deg(h.list)}° → ${deg(a.roll)}°`;
  $('#shaft-roll').textContent = `${f.moments.shaft.toFixed(2)} / ${f.roll.toFixed(2)} N·m`;
  for (const side of ['port', 'starboard']) {
    const rail = h[side], element = $(`#${side}-height`);
    element.textContent = `${mm(rail.freeboard)} / ${mm(rail.min)} mm / ${rail.onset == null ? '—' : `${onset(rail)} s`}`;
    element.classList.toggle('wet', rail.freeboard <= 0);
  }
  const e = h.events;
  $('#rail-state').textContent = e.beamEnds != null ? 'Beam ends · inversion unresolved'
    : h.outward ? 'Buoyancy acting outward' : Math.abs(a.roll) >= 35 * Math.PI / 180 ? 'Large heel · exploratory'
    : Math.min(h.port.freeboard, h.starboard.freeboard) <= 0 ? 'Wet rail ≠ capsize' : '';
  $('#reserve').textContent = `${(h.reserve * 1000).toFixed(1)} / ${(h.minReserve * 1000).toFixed(1)} L`;
  $('#righting').textContent = `${mm(f.buoyancyY)} mm / ${f.moments.hydro.toFixed(1)} N·m`;
  $('#tip-load').textContent = `${(100 * f.trim.tipWet).toFixed()}% / ${f.trim.tipRoll.toFixed(2)} N·m`;
  $('#prop-depth').textContent = `${mm(f.drive.tipDepth)} / ${mm(h.minTip)} mm`;
  const labels = { large: '35°', outward: 'Outward moment', righted: 'Near level', vent: 'Vent risk', disk: 'Partial disk', beamEnds: 'Beam ends', fall: 'Fall imposed' };
  $('#rail-events').textContent = Object.entries(e).map(([key, time]) => `${labels[key]} ${time.toFixed(2)} s`).join(' · ');
  const b = h.bow, r = tow?.rope;
  $('#bow-deck').textContent = `${mm(b.freeboard)} / ${mm(b.min)} mm / ${b.onset == null ? '—' : `${onset(b)} s`}`;
  $('#bow-deck').classList.toggle('wet', b.onset != null);
  $('#bow-volume').textContent = `${mm(b.keelDepth)} mm · ${(b.reserve * 1000).toFixed(2)} L`;
  $('#stern-lift').textContent = r ? `${deg(r.angle)}° · ${(-r.fz).toFixed(1)} N / ${r.craftMoment.toFixed(1)} N·m` : '—';
  $('#command').textContent = `${Math.round(f.throttle * 100)}% · ${Math.round(f.drive.thrust)} N / ${f.driveMoment.toFixed(1)} N·m`;
  const profile = h.manual ? 'Manual' : settings.dip ? h.dipPhase ?? 'Dip not triggered' : 'Steady ramp';
  const warning = b.buriedAt != null ? `Both edges at 90% submerged at ${b.buriedAt.toFixed(2)} s · Dive unresolved` +
    (b.emergedAt != null ? ` · Deck cleared at ${b.emergedAt.toFixed(2)} s` : '')
    : b.onset != null ? `Bow edge wet at ${onset(b)} s · Overtopping unresolved`
    : b.ploughAt != null ? `Plough risk ${b.plough ? 'now' : `at ${b.ploughAt.toFixed(2)} s`} · Deck clear` : 'Deck clear';
  $('#bow-status').textContent = `${profile} · Forward 20% · Low edge X ${Math.round(b.x)} mm · ${warning}`;
  $('#bow-status').classList.toggle('warn', b.onset != null || b.plough);
}

const momentLabels = { hydro: 'Buoyancy', shaft: 'Shaft reaction', thrust: 'Thrust at prop',
  planing: 'Planing support', tow: 'Tow line', lateral: 'Hull, mast, helm & wind',
  surfaces: 'Fins or wedge', damping: 'Damping', net: 'Net roll' };

export function showMoments(tank) {
  const { forces: f, handling: h, state: a } = tank;
  $('#moment-time').textContent = `${a.time.toFixed(2)} s · CG Y ${mm(h.cgY)} mm · Heel ${deg(a.roll)}°`;
  const body = $('#moment-report tbody');
  body.replaceChildren();
  for (const [key, value] of Object.entries({ ...f.moments, net: f.roll })) {
    const row = body.insertRow();
    row.insertCell().textContent = momentLabels[key];
    row.insertCell().textContent = value.toFixed(3);
  }
  $('#yaw-account').textContent = `Thrust Y ${f.thrustY.toFixed(1)} N (+ starboard) at X ${mm(f.propArm)}, Y ${mm(f.propY)}, Z ${mm(f.propHeight)} mm from CG. Jet opposite. Yaw (+ right): thrust ${f.thrustYaw.toFixed(2)}, shaft ${f.shaftYaw.toFixed(2)}, net ${f.yaw.toFixed(2)} N·m. Surface lift ${f.trim.fz.toFixed(1)} N.`;
  const curves = [-1, 1].map(sign => Array.from({ length: 19 }, (_, i) =>
    -sign * rightingPoint(tank, sign * i * Math.PI / 36).moment));
  const scale = 80 / Math.max(1, ...curves.flat().map(Math.abs));
  const summaries = curves.map((values, side) => {
    const peak = Math.max(...values), at = values.indexOf(peak);
    const lost = values.findIndex((v, i) => i > at && v <= 0);
    $(`#arm-${side}`).setAttribute('d', 'M' + values.map((v, i) => `${36 + i * 21},${100 - v * scale}`).join('L'));
    return `${side ? 'Port' : 'Starboard'} down: ${peak.toFixed(1)} N·m at ${at * 5}° · ${lost > 0 ? `reversal by ${lost * 5}°` : 'no reversal to 90°'}`;
  });
  $('#arm-summary').textContent = summaries.join('\n');
  $('#arm-max').textContent = (80 / scale).toFixed(1);
  $('#moment-report').showModal();
}

export async function compareRails(p, settings, launch, inspect) {
  const dialog = $('#rail-report'), body = $('#rail-report tbody');
  body.replaceChildren();
  const hardware = p.beater ? 'V1 · fins fitted unless noted' : 'V2 · no wedge unless noted';
  const load = settings.withRider ? `${settings.riderMass} kg rider` : 'Empty craft';
  $('#roll-head').hidden = launch;
  $('#dip-head').hidden = !launch;
  $('#rail-title').textContent = launch ? 'After standing · Bow & battery' : 'Roll & stern immersion';
  $('#rail-scenario').textContent = launch
    ? `${p.beater ? 'V1 · box centre' : 'V2 · case front'} from stern · ${load} · ${settings.throttle}% in ${settings.ramp} s · ${settings.dipDelay} s after standing, ease to ${settings.dipFloor}% over ${settings.dipDown} s, hold ${settings.dipHold} s, return over ${settings.dipUp} s.`
    : `${hardware} · ${load} · ${settings.throttle}% throttle · ${settings.shaftSign === 0 ? 'Reaction off' : settings.shaftSign < 0 ? 'Starboard-down reaction' : 'Starboard-up reaction'}`;
  $('#rail-help').textContent = launch
    ? 'Same handling, gear and release settings. Trim, heel, thrust and tension at the post-standing bow minimum. Select a clearance to inspect that instant. Wet = bow deck immersion.'
    : `Calm, zero helm, centred eye, steady ramp. ${settings.withRider ? 'No release. Rider commands ±15° from 11 to 17 s.' : 'Empty craft.'} No heading hold. Select a minimum to inspect it.`;
  const status = $('#rail-status');
  const cases = launch ? launchCases(p, shift.boxShift) : railCases(p, settings);
  const stopReasons = new Set();
  dialog.showModal();
  const controller = new AbortController();
  dialog.addEventListener('close', () => controller.abort(), { once: true });
  for (const [i, { name, config, hull = p }] of cases.entries()) {
    status.textContent = `Simulating ${i + 1} / ${cases.length}`;
    await new Promise(resolve => setTimeout(resolve, 0));
    if (!dialog.open || controller.signal.aborted) return;
    const { handling: h, time, error } = railRun(hull, settings, config);
    const row = body.insertRow();
    if (launch ? i && i % 2 === 0 : i === cases.length / 2) row.className = 'group';
    row.insertCell().textContent = name;
    row.insertCell().textContent = launch ? hull.boxX ?? hull.boxFront : config.ramp;
    function minimum(value, at, label) {
      const cell = row.insertCell();
      if (at == null) { cell.textContent = '—'; return; }
      const button = document.createElement('button');
      button.textContent = mm(value);
      button.setAttribute('aria-label', `Inspect ${name}, ${launch ? `${hull.boxX ?? hull.boxFront} mm` : `${config.ramp} s ramp`}, ${label} at ${at.toFixed(2)} s`);
      button.onclick = () => { dialog.close(); inspect(hull, config, at, label); };
      cell.append(button);
    }
    if (h && launch) {
      const b = h.bow, after = b.after;
      minimum(after?.min, after?.time, 'bow');
      row.insertCell().textContent = after ? `${deg(after.trim)} / ${deg(after.roll)}` : 'No stand';
      row.insertCell().textContent = after ? `${Math.round(after.thrust)} / ${Math.round(after.tension)}` : '—';
      minimum(b.reapply, h.reapplyAt, 'reapply');
      row.insertCell().textContent = `${b.ploughAt?.toFixed(2) ?? '—'} / ${onset(b)}`;
      minimum(h.starboard.min, h.starboard.time, 'starboard');
    } else if (h) {
      row.insertCell().textContent = `${deg(h.minRoll)} … ${deg(h.maxRoll)}`;
      minimum(h.port.min, h.port.time, 'port');
      minimum(h.starboard.min, h.starboard.time, 'starboard');
      row.insertCell().textContent = `${onset(h.port)} / ${onset(h.starboard)}`;
      minimum(h.starboard.turnMin, h.starboard.turnTime, 'starboard during turn');
      row.insertCell().textContent = h.headingChange == null ? '—' : deg(h.headingChange);
    } else row.insertCell().colSpan = 6;
    const end = row.insertCell();
    if (error) stopReasons.add(error);
    const wet = h?.bow.onset != null;
    if (error || wet) end.className = 'stopped';
    end.textContent = error ? `${time == null ? 'Invalid' : `Stopped ${time.toFixed(2)} s`} [${[...stopReasons].indexOf(error) + 1}]`
      : wet ? `Beyond model ${onset(h.bow)} s` : config.dip && h.reapplyAt == null ? 'No reapply' : `${time} s`;
  }
  status.textContent = (launch ? 'Plough risk: bow down, 90% keel wet, forward speed above 1 m/s.' :
    'P = port, S = starboard. Positive heel lifts starboard. Positive yaw turns right.')
    + [...stopReasons].map((reason, i) => ` [${i + 1}] ${reason}`).join('');
}

export const railRows = [
  ['Rest list', r => `${deg(r.list)}°`],
  ['Port / starboard minima', r => `${mm(r.port.min)} / ${mm(r.starboard.min)} mm`],
  ['First wet · P / S (s)', r => `${onset(r.port)} / ${onset(r.starboard)}`],
  ['Bow minimum / first wet', r => `${mm(r.bow.min)} mm / ${r.bow.onset == null ? '—' : `${onset(r.bow)} s · Beyond model`}`],
  ['After standing · bow minimum', r => r.bow.after ? `${mm(r.bow.after.min)} mm` : '—'],
];
