import { DEFAULTS, towEye } from './geom.js';
import { GROUPS } from './hull-fields.js';
import { installation } from './hull-library.js';
import { HZ } from './tank.js';
import { wingName } from './screening.js';
import { wedgeSpec } from './wedge.js';

const $ = selector => document.querySelector(selector);
const number = (v, digits = 2) => Number.isFinite(v) ? v.toFixed(digits) : '—';
const size = p => `${p.L} × ${p.widest} × ${p.thickness} mm`;

function differences({ p, settings: s }, tape, design) {
  const specs = [size(p), `stern ${p.sternWidth} mm`, `battery ${p.mBattery} kg at X ${p.beater ? p.boxX : p.boxFront} (${p.beater ? 'centre' : 'front'}), Y ${p.beater ? s.v1BoxY : s.v2BoxY} mm`,
    s.sealedBox ? 'sealed case' : 'case lift off', `pod X ${p.propX}, depth ${p.shaftDepth} mm, tilt ${p.thrustDeg}°, yaw ${s.podYaw}°`];
  if (p.beater) specs.push(s.fins ? 'V1 fins' : 'no fins');
  else specs.push(`tow eye X ${towEye(p).x}, Z ${towEye(p).z} mm`,
    s.wedge ? wedgeSpec(s) : design?.retiredTab ? 'legacy tab inactive, no wedge' : 'no wedge');
  if (design && design.p.propD !== p.propD) specs.push(`saved Ø${design.p.propD} replaced by Ø${p.propD} mm`);
  if (design && !tape.p.beater) {
    for (const group of GROUPS) {
      if (group.viewerOnly) continue;
      for (const [key, title, , , , unit] of group.items) {
        if (p[key] !== tape.p[key]) specs.push(`${title} ${tape.p[key]} → ${p[key]} ${unit}`);
      }
    }
    if (p.mastProfile !== tape.p.mastProfile) specs.push(`extrusion ${p.mastProfile}`);
  }
  return specs.join(' · ');
}

function display(trials, tape, designs, replay) {
  const rows = $('#trial-rows'), diffs = $('#trial-diffs');
  rows.replaceChildren();
  diffs.replaceChildren();
  for (const [i, trial] of trials.entries()) {
    const row = rows.insertRow(), name = row.insertCell();
    if (i && trial.frames.length) {
      const button = document.createElement('button');
      button.textContent = trial.name;
      button.title = `Replay with ${trial.name} ghost`;
      button.onclick = () => {
        $('#drive-trials').close();
        replay(trial);
      };
      name.append(button);
    } else name.textContent = trial.name;
    for (const value of [trial.mass, trial.heel, trial.rail, trial.bow, trial.accel, trial.takeoff, trial.distance, trial.energy, trial.efficiency]) {
      row.insertCell().textContent = number(value);
    }
    const status = row.insertCell();
    status.textContent = trial.warning || (trial.released ? 'Foiled · released' : trial.settings.withRider ? 'On foil' : 'Empty');
    if (trial.warning) status.className = 'caution';
    const diff = document.createElement('p');
    diff.textContent = `${trial.name}: ${differences(trial, tape, designs[i - 1])}`;
    diffs.append(diff);
  }
  $('#trial-report').hidden = false;
}

export function setupComparison(getDrive, replay) {
  const dialog = $('#drive-trials'), choices = $('#trial-choices'), start = $('#trial-start');
  const cancel = $('#trial-cancel'), progress = $('#trial-progress'), report = $('#trial-report');
  let worker, previous;
  function stop(message, error = false) {
    worker?.terminate();
    worker = null;
    start.disabled = false;
    cancel.hidden = true;
    progress.classList.toggle('error', error);
    progress.textContent = message;
    for (const input of choices.querySelectorAll('input')) input.disabled = false;
  }
  dialog.onclose = cancel.onclick = () => {
    if (worker) stop('Cancelled. Rerun for a complete set.');
  };
  $('#drive-compare').onclick = () => {
    const { tape, saved, draft } = getDrive();
    const ready = !!tape?.inputs.length;
    $('#trial-plan').hidden = !ready;
    $('#trial-stop').hidden = !tape?.stop;
    dialog.showModal();
    if (!ready) {
      $('#trial-source').textContent = 'Drive first. Hold ↑ for 3.5 simulation seconds for 70% throttle, release to hold, then pause after your manoeuvre. Return here to test the same inputs on V2 designs.';
      return;
    }
    const { p, settings: s, inputs, events } = tape;
    const crew = s.withRider ? `${s.riderMass} kg + ${s.gearMass} kg gear · ${wingName(s)}` : 'Empty';
    const water = s.lake ? `Sierra ${s.lakeStrength}%` : `Tank ${s.waveHeight} mm waves`;
    $('#trial-source').textContent = `${p.beater ? 'V1 Beater' : 'V2'} · ${size(p)} · ${number(inputs.length / HZ)} s · ${crew} · ${water} · ${s.cells}S ${s.capacity} Ah · Ø${p.propD} × ${s.propPitch} mm`;
    $('#trial-stop').textContent = `Recording stopped: ${tape.stop}. Only completed steps can be replayed.`;
    const revision = [tape, inputs.length, events.get(inputs.length)?.length, tape.stop];
    if (!previous || revision.some((value, i) => value !== previous[i])) {
      report.hidden = true;
      $('#trial-rows').replaceChildren();
      stop('');
    }
    previous = revision;
    choices.replaceChildren();
    const options = [...saved, { name: 'Stock V2', p: DEFAULTS, mount: installation() }];
    if (draft) options.push(draft);
    for (const [i, design] of options.entries()) {
      const label = document.createElement('label'), box = document.createElement('input'), hint = document.createElement('small');
      box.type = 'checkbox';
      box.checked = saved.length ? i < Math.min(saved.length, 5) : true;
      hint.textContent = size(design.p);
      label.append(box, design.name, hint);
      choices.append(label);
    }
    start.onclick = () => {
      const designs = options.filter((_, i) => choices.children[i].querySelector('input').checked);
      if (!designs.length || designs.length > 8) return stop('Select one to eight designs.', true);
      report.hidden = true;
      const trials = [];
      start.disabled = true;
      cancel.hidden = false;
      for (const input of choices.querySelectorAll('input')) input.disabled = true;
      progress.classList.remove('error');
      progress.textContent = 'Replaying recorded hull…';
      const url = URL.createObjectURL(new Blob([__STABILITY_WORKER__], { type: 'text/javascript' }));
      try {
        const current = worker = new Worker(url);
        current.onerror = error => {
          if (current === worker) stop(`Comparison stopped: ${error.message || 'local worker blocked'}`, true);
        };
        current.onmessage = ({ data: { trial } }) => {
          if (current !== worker) return;
          trials.push(trial);
          if (trials.length <= designs.length) {
            progress.textContent = `Replaying ${designs[trials.length - 1].name} · ${trials.length}/${designs.length}`;
            return;
          }
          stop(`Last comparison · ${designs.length} V2 ${designs.length === 1 ? 'design' : 'designs'} + recording`);
          display(trials, tape, designs, replay);
        };
        current.postMessage({ tape: { p, settings: s, inputs, events, stop: tape.stop }, designs });
      } catch (error) {
        stop(`Cannot start comparison: ${error.message}`, true);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
  };
}
