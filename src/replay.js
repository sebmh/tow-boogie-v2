import { analyzeVescCsv } from './vesc.mjs';
import { cohort, errors, powerPairs, sagPairs, setupHistory } from './replay-match.js';
import { V1_DRIVE } from './propulsion.js';

const $ = (selector) => document.querySelector(selector);
const names = {
  idle: 'Idle', uncertain: 'Uncertain', tow_start_candidate: 'Possible tow start',
  abort_release_candidate: 'Possible abort / release', possible_liftoff: 'Possible lift-off',
  sustained_tow_candidate: 'Possible sustained tow', unloaded_candidate: 'Possible unloading',
};
const channels = [
  ['speedMps', 'GNSS speed', 'm/s', 2, '#57edc5'],
  ['powerW', 'DC power', 'W', 0, '#c2a2ff'],
  ['inputA', 'Battery', 'A', 1, '#ffba77'],
  ['erpm', 'Electrical RPM', '', 0, '#65e9fa'],
];

function plot(canvas, data, key, colour, start, end) {
  const ratio = window.devicePixelRatio || 1;
  const w = canvas.width = Math.round(canvas.clientWidth * ratio);
  const h = canvas.height = Math.round(canvas.clientHeight * ratio);
  const ctx = canvas.getContext('2d');
  const visible = data.filter(d => d.t >= start && d.t <= end);
  let low = 0, high = 0;
  for (const d of visible) {
    low = Math.min(low, d[key]);
    high = Math.max(high, d[key]);
  }
  ctx.strokeStyle = ctx.fillStyle = colour;
  ctx.lineWidth = 1.4 * ratio;
  ctx.beginPath();
  let last;
  for (const d of visible) {
    const x = (d.t - start) * w / (end - start);
    const y = h - 3 * ratio - (d[key] - low) * (h - 6 * ratio) / (high - low || 1);
    if (key === 'speedMps') {
      // Never interpolate a satellite speed, including over rejected fixes.
      ctx.fillStyle = d.flags.includes('unpoweredMotion') ? '#ffba77' : colour;
      ctx.fillRect(x - 1.5 * ratio, y - 1.5 * ratio, 3 * ratio, 3 * ratio);
    } else if (!last || d.block !== last.block || d.t - last.t > 0.5) {
      ctx.moveTo(x, y);
      ctx.fillRect(x, y, ratio, ratio);
    } else ctx.lineTo(x, y);
    last = d;
  }
  ctx.stroke();
}

// A cursor between disconnected blocks must not hold the last reading.
export function sampleAt(samples, t) {
  let a = 0, b = samples.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (samples[m].t <= t) a = m;
    else b = m;
  }
  if (samples[a].block !== samples[b].block && samples[a].t < t && t < samples[b].t) return -1;
  return t - samples[a].t <= samples[b].t - t ? a : b;
}

export function setupReplay(pauseTank) {
  const dialog = $('#replay'), picker = $('#recording'), event = $('#event'), seek = $('#seek');
  const play = $('#replay-play'), zoom = $('#zoom'), label = $('#label'), confidence = $('#confidence');
  const files = [];
  let run, selected, frame, lastTime, start, end, p, config, focused = false;
  const rows = channels.map(([key, title, unit, digits, colour]) => {
    const row = document.createElement('div');
    row.className = 'channel';
    row.style.setProperty('--ink', colour);
    row.innerHTML = `<span>${title}<strong></strong></span><div><canvas aria-label="${title} trace"></canvas></div>`;
    $('#channels').append(row);
    const canvas = row.querySelector('canvas');
    canvas.onclick = e => {
      pause();
      move(start + (end - start) * e.offsetX / canvas.clientWidth);
    };
    return { canvas, output: row.querySelector('strong'), key, unit, digits, colour };
  });

  function pause() {
    cancelAnimationFrame(frame);
    frame = null;
    play.textContent = 'Play';
  }

  function draw() {
    if (!run || !dialog.open) return;
    for (const { canvas, key, colour } of rows) {
      plot(canvas, key === 'speedMps' ? run.fixes : run.samples, key, colour, start, end);
    }
  }
  new ResizeObserver(draw).observe($('#channels'));

  function compare() {
    const power = $('#comparison-type').value === 'power', input = $('#pole-pairs');
    $('#pole-setting').hidden = !power;
    const body = $('#scores tbody');
    body.replaceChildren();
    $('#match-result').textContent = '';
    if (!run || !$('#matches').open) return;
    const ready = !power || (p?.beater && input.value && input.validity.valid);
    $('#scores').hidden = !ready;
    const resistance = p?.beater ? config.packResistance : V1_DRIVE.packResistance;
    $('#match-method').textContent = !power
      ? `Voltage drop vs current change × ${resistance} mΩ (${p?.beater ? 'V1 setting' : 'V1 default'}). Stable plateaus ≥15 A apart in clean 1.5 s windows from suggested starts and sustained tows. Negative values mean recovery. Reviews don’t change this electrical check.`
      : !p?.beater ? 'Select the V1 Beater in Craft configuration to test a prop hypothesis. V2 settings are never applied to recordings.'
      : !ready ? 'Enter an assumed pole-pair count to convert ERPM to shaft RPM. This is unconfirmed.'
      : `What if Ø${p.propD} × ${config.propPitch} mm, ${config.blades} blades, ${config.kv} Kv? GNSS as inflow, ERPM ÷ ${input.value} as shaft RPM. Full immersion, still water, no voltage clipping. Only high-confidence reviewed empty craft with powered, positive-slip fixes.`;
    if (!ready) return;
    const unit = power ? 'W' : 'V', digits = power ? 0 : 3;
    const heldOut = [];
    for (const file of files) {
      const group = cohort(file);
      const pairs = power ? powerPairs(file, p, config, input.valueAsNumber) : sagPairs(file, resistance);
      const score = errors(pairs);
      if (!power && group === 'Held out') heldOut.push(...pairs);
      const row = body.insertRow();
      row.setAttribute('aria-current', file === run);
      const name = row.insertCell(), note = document.createElement('small');
      name.textContent = file.name;
      note.textContent = [group, setupHistory(file)].filter(Boolean).join(' · ');
      name.append(note);
      row.insertCell().textContent = group === 'Excluded' ? '—' : pairs.length;
      for (const field of ['measured', 'model', 'bias', 'mae']) {
        row.insertCell().textContent = score ? `${score[field].toFixed(digits)} ${unit}` : '—';
      }
      if (file !== run) continue;
      const over = pairs.filter(pair => pair.infeasible).length;
      $('#match-result').textContent = group === 'Excluded' ? 'This recording is outside the presumed 12S groups.'
        : !score ? 'No eligible matches in this recording.'
        : `${score.count} matches in this recording${power ? ` from ${file.fixes.length} fixes · ${over} exceed available voltage` : ''}.`;
    }
    if (heldOut.length) {
      const baseline = heldOut.reduce((sum, pair) => sum + Math.abs(pair.measured), 0) / heldOut.length;
      $('#match-result').textContent += ` Held out: ${heldOut.length} steps · ${errors(heldOut).mae.toFixed(3)} V MAE vs ${baseline.toFixed(3)} V without sag.`;
    }
  }
  $('#matches').ontoggle = $('#comparison-type').onchange = $('#pole-pairs').oninput = compare;

  function showEvent(item) {
    selected = item;
    event.selectedIndex = run.events.indexOf(item);
    label.value = item.review || '';
    confidence.value = item.certainty || 'none';
    confidence.disabled = !item.review;
    zoom.disabled = item.endS === item.startS && !focused;
    $('#evidence').textContent = `Suggestion: ${names[item.type]} (${item.confidence}). ${item.evidence}. ${item.fixCount} fixes.`;
  }

  function move(t) {
    seek.value = t;
    const time = seek.valueAsNumber;
    $('#elapsed').value = `${time.toFixed(2)} / ${end.toFixed(2)} s`;
    $('#channels').style.setProperty('--cursor', `${100 * (time - start) / (end - start)}%`);
    const index = sampleAt(run.samples, time);
    const s = run.samples[index];
    for (const { key, output, digits, unit } of rows) {
      output.textContent = Number.isFinite(s?.[key]) ? `${s[key].toFixed(digits)} ${unit}` : '—';
    }
    label.disabled = !s;
    if (!s) {
      $('#sample-info').textContent = 'Controller gap · no measurements';
      confidence.disabled = zoom.disabled = true;
      event.selectedIndex = -1;
      label.value = '';
      confidence.value = 'none';
      $('#evidence').textContent = 'No event in this gap.';
      selected = null;
      return;
    }
    const fix = run.fixIndex.get(index);
    $('#sample-info').textContent = [
      `${s.voltageV.toFixed(1)} V`, `${s.motorA.toFixed(1)} A motor`, `${(s.duty * 100).toFixed(1)}% logged duty`,
      fix ? `Fix at ${fix.t.toFixed(3)} s` : 'No aligned fix', ...s.flags,
    ].join(' · ');
    if (!selected || index < selected.startIndex || index > selected.endIndex) {
      showEvent(run.events.find(e => e.endIndex >= index));
    }
  }

  function setRange(item) {
    pause();
    focused = focused && item.endS > item.startS;
    zoom.setAttribute('aria-pressed', focused);
    zoom.textContent = focused ? 'Full recording' : 'Focus event';
    seek.min = start = focused ? item.startS : Math.min(0, run.fixes[0]?.t ?? 0);
    seek.max = end = focused ? item.endS : Math.max(run.summary.durationS, run.fixes.at(-1)?.t ?? 0);
    showEvent(item);
    move(item.startS);
    draw();
  }

  function tick(now) {
    const t = seek.valueAsNumber + (now - lastTime) / 1000 * parseFloat($('#replay-rate').value);
    lastTime = now;
    move(t);
    if (t >= end) pause();
    else frame = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (frame != null) return pause();
    if (seek.valueAsNumber >= end) move(start);
    lastTime = performance.now();
    play.textContent = 'Pause';
    frame = requestAnimationFrame(tick);
  };
  seek.oninput = () => { pause(); move(seek.valueAsNumber); };
  for (const control of [event, label, confidence]) control.onfocus = pause;
  zoom.onclick = () => { focused = !focused; setRange(selected); };
  event.onchange = () => setRange(run.events[event.selectedIndex]);
  const caption = item => `${item.startS.toFixed(2)}–${item.endS.toFixed(2)} s · ${names[item.type]}${item.review ? ' ✓' : ''}`;
  label.onchange = confidence.onchange = e => {
    pause();
    if (e.target === label) confidence.value = 'none';
    selected.review = label.value;
    selected.certainty = confidence.value;
    event.selectedOptions[0].textContent = caption(selected);
    showEvent(selected);
    compare();
  };

  function selectRun() {
    pause();
    run = files[picker.selectedIndex];
    $('#intro').hidden = !!run;
    $('#review').hidden = picker.hidden = $('#clear-recordings').hidden = !run;
    selected = null;
    event.replaceChildren();
    compare();
    if (!run) return;
    const { summary: s, quality: q } = run;
    const pack = { likely_52v_liion: 'Likely 52 V Li-ion', presumed_12s_lipo: 'Presumed 12S LiPo', unknown: 'Unknown pack' };
    $('#run-summary').textContent = [pack[run.pack], cohort(run), setupHistory(run), `${s.peakVoltageV.toFixed(1)} V peak`,
      `${s.fixCount} fixes`, `${s.energyWh.toFixed(2)} Wh observed only (${s.observedS.toFixed(1)} of ${s.durationS.toFixed(1)} s)`].filter(Boolean).join(' · ');
    $('#quality').textContent = `${q.gaps} controller gaps · ${q.faultRows} fault rows · ${q.nonIncreasingRows} skipped times · ${q.fixGaps} GNSS gaps · ${q.jumpFixes} speed jumps · ${q.unpoweredMotionFixes} unpowered fixes (orange)`;
    event.replaceChildren(...run.events.map(e => new Option(caption(e))));
    focused = false;
    setRange(run.events[0]);
  }
  picker.onchange = selectRun;
  $('#clear-recordings').onclick = () => {
    files.length = 0;
    picker.replaceChildren();
    $('#import-status').textContent = '';
    selectRun();
    for (const id of ['run-summary', 'sample-info', 'quality', 'evidence', 'elapsed']) $(`#${id}`).textContent = '';
    label.value = '';
    confidence.value = 'none';
    for (const { canvas, output } of rows) {
      canvas.width = 0;
      output.textContent = '';
    }
  };
  $('#import').onclick = () => { pause(); $('#csv').click(); };
  $('#csv').onchange = async e => {
    const batch = Array.from(e.target.files), first = files.length, errors = [];
    e.target.value = '';
    $('#import').disabled = $('#clear-recordings').disabled = true;
    for (const file of batch) {
      if (files.some(f => f.name === file.name)) {
        errors.push(`${file.name}: already open`);
        continue;
      }
      $('#import-status').textContent = `Reading ${file.name}…`;
      try {
        const data = analyzeVescCsv(await file.text(), { name: file.name });
        data.fixIndex = new Map(data.fixes.map(f => [f.sampleIndex, f]));
        files.push(data);
        picker.add(new Option(file.name));
      } catch (error) {
        errors.push(`${file.name}: ${error.message}`);
      }
    }
    $('#import-status').textContent = errors.join('\n');
    $('#import').disabled = $('#clear-recordings').disabled = false;
    if (files.length > first) {
      picker.selectedIndex = first;
      selectRun();
    }
  };
  $('#recordings').onclick = () => {
    ({ p, config } = pauseTank());
    dialog.showModal();
    compare();
    draw();
  };
  dialog.onclose = pause;
}
