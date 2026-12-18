import { FRONT_WINGS, MASTS, PROFILES, SHAPES, TOW, wingGeometry } from './tow.js';
import { SWELL_RIDER } from './rider-board.js';

const $ = selector => document.querySelector(selector);
const fields = {
  launch: [
    ['popAfter', 'Earliest pop-up', 0, 15, 0.5, 's'],
    ['popSpeed', 'Minimum board speed', 0.5, 5, 0.1, 'm/s'],
    ['popDuration', 'Pop-up duration', 1, 3, 0.1, 's'],
    ['proneReach', 'Prone reach', 650, 1100, 10, 'mm'],
    ['proneHand', 'Grip above deck', 70, 300, 10, 'mm'],
    ['proneShift', 'Prone position', -120, 120, 5, 'mm'],
    ['overhang', 'Limb depth below deck', 0, 140, 5, 'mm'],
    ['bodyDragArea', 'Wet drag area × Cd', 0.02, 0.2, 0.005, 'm²'],
  ],
  line: [
    ['ropeLen', 'Rest length', 3000, 12000, 100, 'mm'],
    ['slack', 'Initial slack', 0, 1500, 50, 'mm'],
    ['stiffness', 'Line stiffness', 400, 4000, 50, 'N/m'],
    ['lineDamping', 'Line damping', 0, 250, 5, 'N·s/m'],
    ['releaseAt', 'Release at', 0, 20, 0.5, 's'],
  ],
  balance: [
    ['riderMass', 'Rider', 40, 120, 1, 'kg'],
    ['gearMass', 'Board & foil', 4, 20, 0.5, 'kg'],
    ['stance', 'Stance from centre', -150, 150, 5, 'mm'],
    ['shiftLimit', 'Travel each way', 0, 340, 5, 'mm'],
    ['targetHeight', 'Target centre height', 100, 700, 10, 'mm'],
    ['trimBias', 'Pitch bias', -4, 4, 0.25, '°'],
    ['handleHeight', 'Handle above base', 550, 1150, 10, 'mm'],
  ],
  board: [
    ['boardLength', 'Board length', 1300, 2300, 10, 'mm'],
    ['boardWidth', 'Board width', 450, 800, 5, 'mm'],
    ['boardThickness', 'Thickness', 70, 200, 5, 'mm'],
  ],
  front: [
    ['frontArea', 'Front area', 500, 3000, 1, 'cm²'],
    ['frontSpan', 'Front span', 600, 1500, 1, 'mm'],
    ['frontIncidence', 'Front incidence', -4, 8, 0.25, '°'],
  ],
  tail: [
    ['tailArea', 'Stabilizer area', 120, 650, 1, 'cm²'],
    ['tailSpan', 'Stabilizer span', 260, 650, 5, 'mm'],
    ['tailIncidence', 'Tail incidence', -7, 4, 0.25, '°'],
  ],
  foil: [
    ['mastLength', 'Foil mast length', 450, 1100, 5, 'mm'],
    ['foilMastChord', 'Mast chord', 70, 200, 5, 'mm'],
    ['mastX', 'Mast from centre', -350, 0, 5, 'mm'],
    ['frontOffset', 'Front ahead of mast', 150, 420, 5, 'mm'],
    ['fuselage', 'Wing spacing', 450, 1000, 5, 'mm'],
    ['fuselageD', 'Fuselage diameter', 15, 50, 1, 'mm'],
  ],
};
const choices = [
  ['front', 'frontShape', 'Front outline', SHAPES], ['front', 'frontProfile', 'Front profile', PROFILES],
  ['tail', 'tailShape', 'Tail outline', SHAPES], ['tail', 'tailProfile', 'Tail profile', PROFILES],
  ['foil', 'mastProfile', 'Mast profile', MASTS],
];
export const towFields = [['launch', 'Launch'], ...Object.values(fields).flat(), ...choices.map(([, key, title]) => [key, title])];

export function towControls(cfg, sliders, reset) {
  const manual = cfg.leadFoot != null;
  const shaped = !!cfg.boardVolume;
  $('#manual-gear').hidden = !manual;
  $('#board-preset').value = shaped ? 'swell' : 'generic';
  $('#board-preset').onchange = () => {
    const swell = $('#board-preset').value === 'swell';
    if (swell) Object.assign(cfg, SWELL_RIDER);
    else for (const key of ['boardLength', 'boardWidth', 'boardThickness', 'boardVolume', 'mastX']) cfg[key] = TOW[key];
    towControls(cfg, sliders, reset);
    reset();
  };
  $('#lead-foot').value = cfg.leadFoot ?? 'right';
  $('#lead-foot').onchange = () => { cfg.leadFoot = $('#lead-foot').value; reset(); };
  $('#pitch-assist').checked = cfg.pitchAssist;
  $('#pitch-assist').onchange = () => { cfg.pitchAssist = $('#pitch-assist').checked; reset(); };
  $('#launch option[value=crouched]').disabled = shaped;
  $('#board-note').textContent = shaped ? 'North Swell 2023 · 3′10″ · 28 L reference. Estimated rocker, rails and deck. Fullness adapts to volume.' :
    'Generic elliptical board. Crouched starts need enough volume to float the full load.';
  $('#launch-note').textContent = shaped ? 'W shifts forward, S aft, even while prone. A loaded line and board support start the rise. A failed rise can retry while attached. Pop-up duration excludes the knee hold and settling time.' :
    'Wait for line pull above 20 N and at least 90% support from the board and foil. Releasing during the rise aborts it.';
  $('#launch').value = cfg.launch;
  $('#launch').onchange = () => { cfg.launch = $('#launch').value; change(); };
  const preset = $('#wing-preset');
  const custom = new Option('Custom geometry', '');
  custom.disabled = true;
  preset.replaceChildren(...Object.entries(FRONT_WINGS).map(([key, item]) => new Option(item.name, key)), custom);
  preset.onchange = () => {
    Object.assign(cfg, FRONT_WINGS[preset.value].geometry);
    towControls(cfg, sliders, reset);
    reset();
  };
  for (const [id, inputs] of Object.entries(fields)) {
    let rows = inputs;
    if (manual && id === 'balance') rows = [['riderHeight', 'Rider height', 1400, 2100, 10, 'mm'], ...inputs];
    if (shaped && id === 'board') rows = [
      ['boardVolume', 'Displacement', 10, 50, .1, 'L'],
      ['boardLength', 'Board length', 950, 1600, .1, 'mm'],
      ['boardWidth', 'Board width', 400, 650, .025, 'mm'],
      ['boardThickness', 'Thickness', 50, 125, .025, 'mm'],
    ];
    if (shaped && id === 'launch') rows = [...inputs, ['kneeTime', 'Knee hold', 1, 2, .1, 's']];
    sliders($(`#${id}-inputs`), rows, cfg, change);
  }
  for (const [id, key, title, options] of choices) {
    const label = document.createElement('label'), select = document.createElement('select');
    label.append(title, select);
    select.id = key;
    for (const [value, option] of Object.entries(options)) select.add(new Option(option.name, value));
    select.value = cfg[key];
    select.onchange = () => { cfg[key] = select.value; change(); };
    $(`#${id}-inputs`).append(label);
  }
  for (const key of ['front', 'tail']) {
    const label = document.createElement('label'), chord = document.createElement('input');
    chord.type = 'number';
    chord.step = 'any';
    chord.required = true;
    chord.id = `${key}Chord`;
    label.append('Mean chord (mm) · edits area', chord);
    chord.onchange = () => {
      if (!chord.reportValidity()) return;
      const area = $(`#${key}Area`);
      area.value = Math.round(chord.valueAsNumber * cfg[key + 'Span'] / 100);
      area.dispatchEvent(new Event('input'));
    };
    $(`#${key}-inputs`).append(label);
  }
  function summary() {
    $('#launch-controls').hidden = cfg.launch !== 'prone';
    preset.value = Object.keys(FRONT_WINGS).find(key =>
      Object.entries(FRONT_WINGS[key].geometry).every(([field, value]) => cfg[field] === value)) || '';
    $('#wing-note').textContent = preset.value === 'axis'
      ? 'Projected area for loads · 1778 cm² true area · 180 mm maximum chord. Published mean 148.9 mm.'
      : preset.value === 'code' ? 'Listed area · 99.5 mm mean chord from area ÷ span.' : 'Custom area and span. Mean chord = area ÷ span.';
    for (const key of ['front', 'tail']) {
      const geom = wingGeometry(cfg, key);
      const chord = $(`#${key}Chord`), area = $(`#${key}Area`);
      chord.min = Math.floor(area.min / geom.span) / 10;
      chord.max = Math.ceil(area.max / geom.span) / 10;
      chord.value = (geom.chord * 1000).toFixed(1);
    }
    const litres = cfg.boardVolume || Math.PI * cfg.boardLength * cfg.boardWidth * cfg.boardThickness / 4e6;
    $('#gear-summary').textContent = (manual ? `Rider ${cfg.riderMass} kg · ${cfg.riderHeight} mm · Gear ${cfg.gearMass} kg\n` : '') +
      `${cfg.riderMass + cfg.gearMass} kg · ${litres.toFixed(1)} L board · ${cfg.ropeLen / 1000} m line\n${cfg.frontArea} cm² · ${cfg.frontSpan} mm · AR ${wingGeometry(cfg, 'front').ar.toFixed(2)}` +
      (shaped ? `\nMast ${cfg.mastX} mm · Front lift ${cfg.mastX + cfg.frontOffset} mm from stance centre` : '');
  }
  function change() {
    summary();
    reset();
  }
  summary();
}
