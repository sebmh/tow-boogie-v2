import { axes, candidates, probes, runTask, summarizeDesign, wingName } from './screening.js';

const $ = selector => document.querySelector(selector);
const format = n => n == null ? '—' : n.toFixed(2);
const offsets = { L: 50, widest: 25, boxX: 50, boxFront: 50, shaftDepth: 30, thrustDeg: 2 };

function details(row, runs, checks, summary) {
  const extra = row.parentElement.insertRow(row.sectionRowIndex + 1);
  extra.hidden = true;
  const cell = extra.insertCell();
  cell.colSpan = row.cells.length;
  cell.className = 'probe-list';
  const messages = [];
  if (summary.reversal) messages.push('Energy difference changes sign against the matched baseline.');
  if (summary.passed && summary.passed < runs.length) messages.push('Success depends on assumptions.');
  if (runs.some(r => r.partialDisk)) messages.push('Prop disk partially emerged. Ventilation losses are uncertain.');
  if (messages.length) cell.textContent = messages.join(' ');
  for (const [i, r] of runs.entries()) {
    const line = document.createElement('div');
    const key = document.createElement('strong');
    key.textContent = checks[i].name;
    const text = [r.reason ?? `${format(r.energy)} Wh`];
    if (r.tick != null) {
      text.push(`${r.distance.toFixed(1)} m in ${format(r.time)} s`, `peak ${r.peak.toFixed(1)} N`,
        r.liftOff == null ? 'no lift' : `first lift ${format(r.liftOff)} s`, `final flight ${format(r.flight)} s`);
    }
    line.append(key, text.join(' · '));
    cell.append(line);
  }
  const button = row.querySelector('button');
  button.setAttribute('aria-expanded', 'false');
  button.onclick = () => {
    extra.hidden = !extra.hidden;
    button.setAttribute('aria-expanded', String(!extra.hidden));
  };
}

function display(design, runs, checks, baseline, open) {
  const summary = summarizeDesign(runs, baseline);
  const { nominal, passed, ambiguous, delta, energyRange } = summary;
  const row = $('#screen-results tbody').insertRow();
  const button = document.createElement('button'), wing = document.createElement('small');
  button.type = 'button';
  button.textContent = design.label;
  wing.textContent = design.wing;
  button.append(wing);
  row.insertCell().append(button);
  const outcome = row.insertCell();
  outcome.textContent = nominal.status;
  if (nominal.status !== 'Success' || ambiguous) outcome.className = 'caution';
  if (ambiguous) {
    const note = document.createElement('small');
    note.textContent = 'Ambiguous';
    outcome.append(note);
  }
  for (const text of [format(nominal.launch), format(nominal.flight), format(nominal.energy),
    runs === baseline || delta == null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(3)}`,
    `${passed}/${runs.length}`, energyRange ? energyRange.map(format).join('–') : '—']) {
    row.insertCell().textContent = text;
  }
  const action = row.insertCell();
  if (nominal.tick != null) {
    const view = document.createElement('button');
    view.textContent = 'View';
    view.setAttribute('aria-label', `View ${design.label}, ${design.wing} in tank`);
    view.onclick = () => open(design, nominal);
    action.append(view);
  }
  details(row, runs, checks, summary);
}

export function setupScreening(snapshot, apply) {
  const dialog = $('#screening'), form = $('#conditions-form'), fields = $('#screen-fields');
  const results = $('#screen-results'), status = $('#screen-status'), progress = $('#screen-progress');
  let base, running = false;

  function inputs() {
    const number = key => form.elements.namedItem(key).valueAsNumber;
    const task = Object.fromEntries(['riderMass', 'throttle', 'ramp', 'distance', 'hold', 'pull'].map(k => [k, number(k)]));
    const steps = Object.fromEntries(axes(base.p).map(([k]) => [k, number(k)]));
    return { task, designs: candidates(base, task, steps, $('#both-wings').checked) };
  }

  function clear() {
    results.hidden = true;
    $('#screen-results tbody').replaceChildren();
    status.textContent = '';
    const count = form.checkValidity() ? inputs().designs.length : 0;
    $('#steps-title').textContent = `Design changes · ${count} configurations including baseline`;
  }

  function capture(current) {
    base = current;
    const { p, tow } = base;
    const checks = probes(tow);
    $('#base-name').textContent = `${p.beater ? 'V1 Beater' : 'V2'} baseline · ${wingName(tow)}`;
    $('#base-spec').textContent = `${p.L} × ${p.widest} mm · ${p.beater ? `Box centre ${p.boxX}` : `Case front ${p.boxFront}`} mm · Shaft ${p.shaftDepth} mm at ${p.thrustDeg}° · ${tow.launch} · ${tow.gearMass} kg gear · ${tow.releaseAt ? `Release at ${tow.releaseAt} s` : 'No release'}`;
    form.elements.throttle.value = tow.throttle;
    form.elements.ramp.value = tow.ramp;
    $('#steps').replaceChildren();
    for (const [key, name, min, max, step, unit] of axes(p)) {
      const label = document.createElement('label'), input = document.createElement('input');
      Object.assign(input, { type: 'number', name: key, required: true, min: 0, max: max - min, step, value: offsets[key] });
      label.append(`${name} ±${unit}`, input);
      $('#steps').append(label);
    }
    $('#screen-help').textContent = `Select a design to inspect each run. Launch is the start of uninterrupted flight to the finish. Energy and Δ require nominal success. Passed counts nominal and separate tests of static KT ±10%${checks.length > 3 ? ' and wet rider CdA ±20%' : ''}. Range covers passes only.`;
    clear();
  }

  function open(design, result) {
    dialog.close();
    apply(design, result);
  }

  function busy(active) {
    running = active;
    fields.disabled = $('#lab-tab').disabled = $('#opt-tab').disabled = $('#recapture').disabled = $('#restore-base').disabled = active;
    $('#screen-run').hidden = active;
    $('#screen-stop').hidden = progress.hidden = !active;
  }

  $('#designs').onclick = () => {
    const current = snapshot();
    if (!base || base.p.beater !== current.p.beater) capture(current);
    dialog.showModal();
  };
  $('#recapture').onclick = () => capture(snapshot());
  $('#restore-base').onclick = () => open(base);
  form.oninput = clear;
  $('#screen-stop').onclick = dialog.onclose = () => { running = false; };
  form.onsubmit = async event => {
    event.preventDefault();
    if (fields.disabled) return;
    clear();
    const { task, designs } = inputs(), checks = probes(base.tow);
    progress.max = designs.length * checks.length;
    progress.value = 0;
    busy(true);
    let baseline, successes = 0;
    try {
      for (const [i, design] of designs.entries()) {
        status.textContent = `${i + 1} / ${designs.length} · ${design.label}`;
        const runs = [];
        for (const check of checks) {
          if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
          else await new Promise(resolve => setTimeout(resolve, 0));
          if (!running) {
            clear();
            status.textContent = 'Stopped. Partial results discarded.';
            return;
          }
          runs.push(runTask(design, task, check));
          progress.value++;
        }
        baseline ??= runs;
        if (runs[0].status === 'Success') successes++;
        display(design, runs, checks, baseline, open);
      }
      results.hidden = false;
      results.scrollTop = results.scrollLeft = 0;
      status.textContent = `${successes} of ${designs.length} passed the nominal task`;
      results.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      clear();
      status.textContent = `Sweep stopped: ${error.message}`;
      console.error(error);
    } finally {
      busy(false);
    }
  };
}
