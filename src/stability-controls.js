import { labSettings, ranges, scenarios } from './stability-lab.js';
import { wingName } from './screening.js';
import { DEFAULTS, towEye } from './geom.js';
import { wedgeSpec } from './wedge.js';

const $ = selector => document.querySelector(selector);
const number = (n, decimals = 1) => Number.isFinite(n) ? n.toFixed(decimals) : '—';

function dimensions(p) {
  return `L ${p.L}, stern ${p.sternWidth}, max ${p.widest}, thickness ${p.thickness}, rocker ${p.rockerH}, ` +
    `${p.beater ? `box centre ${p.boxX}` : `case front ${p.boxFront}`}, prop X ${p.propX}, depth ${p.shaftDepth} mm`;
}

function action(row, text, click) {
  const button = document.createElement('button');
  button.textContent = text;
  button.onclick = click;
  row.insertCell().append(button);
}

function details(design, inspect) {
  const { p, correction: c, runs, moment, wall, label } = design;
  $('#lab-selected').textContent = `${label} · ${number(moment)} N·m weaker side at 20°`;
  $('#lab-geometry').textContent = dimensions(p) + (p.beater ? ' · V1 hardware, −15 mm box Y, bent fin' :
    ` · plate ${p.plateLen}, channel ${p.channelLen}, min wall ${number(wall)} mm · eye X ${towEye(p).x}, Z ${towEye(p).z} · pod ${c.podYaw ?? 0}°` +
    (c.wedge ? ` · ${wedgeSpec(c)}` : ' · no wedge'));
  const body = $('#lab-cases');
  body.replaceChildren();
  for (const [i, r] of runs.entries()) {
    const row = body.insertRow(), scenario = scenarios[i];
    row.insertCell().textContent = scenario.name;
    const result = row.insertCell();
    result.textContent = (r.reason ?? r.status) + (r.vent ? ' · vent risk' : '') +
      (r.sweep == null ? '' : ` · ${number(r.sweep, 0)}° sweep`) +
      (r.time != null && r.time < (scenario.turn ? 24 : 20) ? ` · stopped ${number(r.time, 2)} s` : '');
    if (r.reason || r.vent) result.className = 'caution';
    for (const value of [r.heel, r.rail, r.bow, r.stand, r.launch, r.energy]) row.insertCell().textContent = number(value, 2);
    if (scenario.check != null && r.heel != null && runs[scenario.check].heel != null) {
      const delta = r.heel - runs[scenario.check].heel;
      result.textContent += ` · Δ heel ${delta > 0 ? '+' : ''}${number(delta, 2)}°`;
    }
    if (r.tick != null) action(row, 'Inspect', () => inspect(design, scenario, r));
    else row.insertCell().textContent = '—';
  }
}

function display(plan, task, inspect) {
  const { designs, feasible, rejected } = plan;
  const rows = $('#lab-rows');
  rows.replaceChildren();
  const passing = designs.filter(d => d.summary?.eligible && !d.p.beater);
  const tested = designs.filter(d => d.runs && !d.p.beater).length;
  $('#lab-summary').textContent = `${feasible} of ${task.count} fit and restore · ${passing.length}/${tested} V2 configurations passed every check · ${passing.filter(d => d.summary.front).length} on stability front`;
  const excluded = $('#lab-exclusions');
  excluded.hidden = !rejected.length;
  excluded.querySelector('summary').textContent = `${task.count - feasible} excluded at screening · reasons and examples`;
  excluded.querySelector('div').replaceChildren(...rejected.map(({ count, reason, id, p }) => {
    const line = document.createElement('p');
    line.textContent = `${count} × ${reason} · e.g. ${id}: ${dimensions(p)}`;
    return line;
  }));
  let active;
  for (const d of designs) {
    const row = rows.insertRow(), s = d.summary;
    if (d.issue) {
      row.insertCell().textContent = d.label;
      const reason = row.insertCell();
      reason.colSpan = 9;
      reason.className = 'caution';
      reason.textContent = `Excluded · ${d.issue} · ${dimensions(d.p)}`;
      continue;
    }
    function select() {
      active?.removeAttribute('aria-current');
      row.setAttribute('aria-current', 'true');
      active = row;
      details(d, inspect);
    }
    action(row, d.label, () => {
      select();
      $('#lab-selected').scrollIntoView({ block: 'start' });
    });
    const status = row.insertCell();
    status.textContent = `${s.count}/${scenarios.length} · ${s.front ? 'Front' : s.status}` + (s.reversal ? ' · Δ flips' : '');
    status.className = s.reversal || !s.eligible ? 'caution' : s.front ? 'front' : '';
    for (const v of [s.heel, s.rail, s.bow, s.launch, s.energy, s.delta, d.mass]) row.insertCell().textContent = number(v, 2);
    const base = designs[0].p;
    const build = [d.p.widest > base.widest && 'beam', d.p.plateLen > base.plateLen && 'plate',
      d.p.channelLen !== base.channelLen && 'channel', d.correction.podYaw && 'angle', d.correction.wedge && 'wedge'].filter(Boolean);
    row.insertCell().textContent = d.p.beater ? 'Reference only' : build.join(', ') || 'Standard';
    if (!active || d === passing.find(candidate => candidate.summary.front)) select();
  }
  $('#lab-results').hidden = false;
}

export function setupLab(snapshot, apply) {
  const dialog = $('#screening'), form = $('#lab-form'), status = $('#lab-status'), progress = $('#lab-progress');
  const field = name => form.elements.namedItem(name);
  let base, worker, url;
  for (const [key, name, min, max, step] of ranges) {
    const label = document.createElement('label');
    label.append(name);
    for (const end of ['min', 'max']) {
      const el = document.createElement('input');
      Object.assign(el, { type: 'number', required: true, name: key + end, step, min, max, value: end === 'min' ? min : max });
      el.setAttribute('aria-label', `${name} ${end}`);
      label.append(el);
    }
    $('#lab-bounds').append(label);
  }
  function clear() {
    status.textContent = '';
    $('#lab-results').hidden = true;
  }
  function capture() {
    clear();
    base = snapshot();
    const p = base.p.beater ? DEFAULTS : base.p;
    $('#lab-base').textContent = `${base.p.beater ? 'Stock V2 (V1 in tank)' : 'V2 snapshot'} · ${p.L} × ${p.sternWidth} × ${p.thickness} mm · ${wingName(base.tow)}`;
  }
  function mode(tab) {
    for (const [id, panel] of [['lab', '#lab'], ['calm', '#calm-panel'], ['opt', '#opt-panel']]) {
      $(panel).hidden = tab !== id;
      $(`#${id}-tab`).setAttribute('aria-pressed', String(tab === id));
    }
    if (tab === 'lab' && !base) capture();
  }
  function busy(value) {
    $('#lab-fields').disabled = $('#lab-capture').disabled = $('#calm-tab').disabled = $('#opt-tab').disabled = value;
    $('#lab-run').hidden = value;
    $('#lab-stop').hidden = progress.hidden = !value;
  }
  function stop(message) {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    worker = url = null;
    busy(false);
    status.textContent = message;
  }
  for (const tab of ['lab', 'calm', 'opt']) $(`#${tab}-tab`).onclick = () => mode(tab);
  $('#lab-capture').onclick = capture;
  $('#lab-stop').onclick = () => stop('Cancelled. No partial rankings retained.');
  dialog.addEventListener('close', () => { if (worker) $('#lab-stop').click(); });
  form.oninput = () => {
    clear();
    field('combined').disabled = !field('yaw').checked || !field('wedge').checked;
  };
  form.addEventListener('invalid', e => { if (e.target.closest('details')) e.target.closest('details').open = true; }, true);
  form.onsubmit = e => {
    e.preventDefault();
    if (worker) return;
    clear();
    const task = Object.fromEntries(['count', 'finalists', 'seed', 'riderMass', 'throttle', 'distance'].map(k => [k, Number(field(k).value)]));
    for (const k of ['yaw', 'wedge', 'combined']) task[k] = field(k).checked;
    task.bounds = {};
    for (const [key, name] of ranges) {
      const low = field(key + 'min').valueAsNumber, high = field(key + 'max').valueAsNumber;
      if (low > high) {
        status.textContent = `${name}: minimum exceeds maximum.`;
        return;
      }
      task.bounds[key] = [low, high];
    }
    progress.value = 0;
    status.textContent = 'Starting local worker…';
    busy(true);
    try {
      url = URL.createObjectURL(new Blob([__STABILITY_WORKER__], { type: 'text/javascript' }));
      const current = worker = new Worker(url);
      current.onerror = error => { if (current === worker) stop(`Trials stopped: ${error.message || 'local worker blocked'}`); };
      current.onmessage = ({ data }) => {
        if (current !== worker) return;
        if (!data.plan) {
          progress.max = data.total;
          progress.value = data.done;
          status.textContent = `${data.phase} · ${data.done}/${data.total}`;
          return;
        }
        stop(`${data.plan.designs.filter(d => d.runs).length * scenarios.length} dynamic trials · index ${task.seed}`);
        display(data.plan, task, (design, scenario, result) => {
          dialog.close();
          apply(design, labSettings(base, task, design, scenario), result, scenario.name);
        });
      };
      current.postMessage({ base, task });
    } catch (error) {
      stop(`Cannot start local trials: ${error.message}`);
    }
  };
}
