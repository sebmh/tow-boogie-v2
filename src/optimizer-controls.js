import { DEFAULTS, bottomZ, deckZ, topHalf } from './geom.js';
import { families } from './optimization-space.js';
import { suite } from './optimization-trials.js';
import { FRONT_WINGS } from './tow.js';
import { HZ } from './tank.js';

const $ = id => document.getElementById(id);
const num = (x, digits = 2) => Number.isFinite(x) ? x.toFixed(digits) : '—';
const signed = x => (x > 0 ? '+' : '') + num(x);

function svg(parent, tag, attrs, text = '') {
  const child = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) child.setAttribute(k, v);
  child.textContent = text;
  parent.append(child);
  return child;
}

function shapes(design) {
  const chart = $('opt-shapes');
  chart.replaceChildren();
  for (const [i, p] of [DEFAULTS, design.p].entries()) {
    const g = svg(chart, 'g', { transform: `translate(${8 + 210 * i} 48)`, color: i ? '#57edc5' : '#b4c6d6' });
    const xs = Array.from({ length: 81 }, (_, j) => j * p.L / 80);
    const line = fn => xs.map(x => `${x * .12},${fn(x) * .12}`);
    const outline = (a, b, y) => svg(g, 'polygon', {
      points: [...line(a), ...line(b).reverse()].join(' '), transform: `translate(0 ${y})`,
      fill: 'currentColor', 'fill-opacity': .1, 'stroke-width': 1.3,
    });
    outline(x => -topHalf(p, x), x => topHalf(p, x), 0);
    outline(x => -deckZ(p, x), x => -bottomZ(p, x), 78);
    const c = design.correction;
    const x = p.beater ? p.boxX - p.boxL / 2 : p.boxFront - p.boxL;
    const y = i ? (p.beater ? -15 : c.v2BoxY ?? 0) : 0;
    svg(g, 'rect', { x: x * .12, y: (y - p.boxW / 2) * .12, width: p.boxL * .12, height: p.boxW * .12,
      'stroke-dasharray': '3 3', 'stroke-width': 1 });
    svg(g, 'text', { x: 0, y: 102 }, `${i ? design.label : 'Stock V2'} · ${Math.round(p.L)} × ${p.widest}`);
  }
}

function plot(designs, select) {
  const chart = $('opt-plot');
  chart.replaceChildren();
  const points = designs.filter(d => d.tier);
  $('opt-key').textContent = points.length
    ? 'Lower left is better. Select a point or a table row. Orange marks stock V2.'
    : 'No V2 completed every task. Inspect the failures below.';
  if (!points.length) return;
  const values = points.map(d => d.summary.whKm);
  const low = Math.floor(Math.min(...values)) - .25, high = Math.ceil(Math.max(...values)) + .25;
  const top = Math.ceil(Math.max(...points.map(d => d.summary.heel))) + 1;
  const x = v => 42 + (v - low) / (high - low) * 338, y = v => 151 - 128 * v / top;
  for (let i = 0; i <= 4; i++) {
    const v = top * i / 4, u = low + (high - low) * i / 4;
    svg(chart, 'line', { x1: 42, y1: y(v), x2: 380, y2: y(v), stroke: '#385268', 'stroke-width': 1 });
    svg(chart, 'text', { x: 35, y: y(v) + 4, 'text-anchor': 'end' }, `${num(v, 1)}°`);
    svg(chart, 'text', { x: x(u), y: 170, 'text-anchor': 'middle' }, num(u, 1));
  }
  svg(chart, 'text', { x: 210, y: 191, 'text-anchor': 'middle' }, 'Battery Wh/km');
  for (const d of points) {
    const { heel, whKm } = d.summary;
    const label = `${d.label}: ${num(whKm)} Wh/km, ${num(heel)}°`;
    const dot = svg(chart, 'circle', { cx: x(whKm), cy: y(heel), r: 5, role: 'button', tabindex: 0,
      'aria-label': label, 'data-label': d.label, fill: d.label.startsWith('Stock') ? '#ffba77' : '#57edc5' });
    svg(dot, 'title', {}, label);
    dot.onclick = () => select(d);
    dot.onkeydown = e => {
      if (['Enter', ' '].includes(e.key)) { e.preventDefault(); select(d); }
    };
  }
}

function details(d, stock) {
  const { p, correction: c, summary: s } = d;
  $('opt-selected').textContent = d.label;
  $('opt-test').disabled = !!d.issue;
  $('opt-inspect').open = !s?.eligible;
  $('opt-detail').textContent = `${d.label} · dimensions and ${d.runs?.length ?? 0} task results`;
  $('opt-delta').textContent = d.issue ?? (!s.eligible ? 'Incomplete or failed tasks. Energy comparison withheld.'
    : !stock.summary.eligible || d === stock ? 'Reference values shown in the table.'
    : `vs stock: ${signed(s.heel - stock.summary.heel)}° heel, ${signed(s.rail - stock.summary.rail)} mm rail, ` +
      `${signed(s.whKm - stock.summary.whKm)} Wh/km, ${signed(d.mass - stock.mass)} kg`);
  $('opt-spec').textContent = `${p.L} × ${p.widest} mm, stern ${p.sternWidth}, thickness ${p.thickness}, drop ${p.deckDrop}, ` +
    `widest ${p.widestFromBow} from bow, aft curve ${p.aftShape}, rocker ${p.rockerH} over ${p.rockerFromBow}, exponent ${p.rockerShape}. ` +
    `Prop Ø${p.propD}, X ${p.propX}, depth ${p.shaftDepth}, tilt ${p.thrustDeg}°. ` +
    (p.beater ? 'V1 hardware, −15 mm case offset, bent fin. Reference only.' :
      `Yaw ${c.podYaw ?? 0}°, tow bar ${p.towBar}, case front ${p.boxFront}, Y ${c.v2BoxY ?? 0}, plate ${p.plateLen}, channel ${p.channelLen}, ` +
      `wall ${num(d.wall)} mm. ${c.flap ? `Flap ${c.flapSpan} × ${c.flapChord} at Y ${c.flapY}, ${c.flapDeg}°.` : 'No flap.'}` +
      (c.sealedBox ? ' Intact case buoyancy.' : ''));
  shapes(d);
  const body = $('opt-cases');
  body.replaceChildren();
  for (const r of d.runs ?? []) {
    const a = suite.find(c => c.key === r.key), row = body.insertRow();
    row.insertCell().textContent = `${a.wing === 'code' ? 'Code' : 'AXIS'} · ${a.name}`;
    const result = row.insertCell();
    result.textContent = (r.reason ?? r.status) + (r.tick < a.seconds * HZ ? ` · stopped ${num(r.tick / HZ)} s` : '') +
      (r.buried ? ' · bow buried' : '') + (r.vent ? ' · vent risk' : '') + (r.aborted ? ' · aborted attempt' : '');
    if (r.reason || r.vent || r.aborted) result.className = 'caution';
    for (const v of [r.heel, r.rail, r.bow, r.speed3, r.stand, r.launch, r.sweep, r.whKm]) row.insertCell().textContent = num(v);
  }
}

function bars(rows) {
  const box = $('opt-bars');
  box.replaceChildren();
  if (!rows.length) box.textContent = 'All dimensions locked.';
  const metrics = ['heel', 'whKm'];
  const max = metrics.map(k => Math.max(.001, ...rows.map(r => Math.abs(r[k] ?? 0))));
  for (const r of rows) {
    const line = document.createElement('div');
    line.textContent = `${r.name} ${r.delta > 0 ? '+' : ''}${r.delta}`;
    if (r.issue) {
      const note = document.createElement('span');
      note.className = 'caution';
      note.textContent = r.issue;
      line.append(note);
    } else metrics.forEach((k, i) => {
      const value = document.createElement('span'), mark = document.createElement('i');
      value.textContent = `${signed(r[k])}${i ? ' Wh/km' : '°'}`;
      mark.style.width = `${50 * Math.abs(r[k]) / max[i]}%`;
      mark.style[r[k] < 0 ? 'right' : 'left'] = '50%';
      mark.style.background = r[k] < 0 ? 'var(--mint)' : '#ffba77';
      value.append(mark);
      line.append(value);
    });
    box.append(line);
  }
}

function display(result, apply, vary) {
  const { counts: n, designs, generationsLog, screenedOut, rejected, task } = result;
  const stock = designs.find(d => d.label.startsWith('Stock'));
  const log = $('opt-log');
  log.replaceChildren();
  const note = text => {
    const p = document.createElement('p');
    p.textContent = text;
    log.append(p);
  };
  generationsLog.forEach((g, i) => note(`G${i + 1}: ${g.feasible} feasible, ${g.probed} probed. Selected: ${g.parents.join(', ') || 'none'}.`));
  rejected.forEach(r => note(`${r.count} × ${r.reason} · ${r.label}: ${JSON.stringify(r.genes)}`));
  screenedOut.forEach(d => note(`${d.label} · ${d.summary.passed}/3 preliminary only · ` +
    (d.runs.filter(r => r.reason).map(r => `${r.key}: ${r.reason}`).join('; ') || 'Not shortlisted')));
  const passed = designs.filter(d => d.genes && d.tier).length;
  $('opt-counts').textContent = `${n.generated} generated · ${n.screened} unique screens · ${n.feasible} feasible · ${n.probed} probed · ` +
    `${n.full} full suites including controls · ${n.trials} dynamic trials · ` +
    (passed ? `${passed} candidate${passed === 1 ? '' : 's'} passed · ${designs.filter(d => d.tier === 1).length} on front`
      : 'No generated hull qualified. See screening and exclusions below.');
  const body = $('opt-rows'), rows = new Map();
  let selected;
  body.replaceChildren();
  function select(d) {
    selected = d;
    for (const [design, row] of rows) row.setAttribute('aria-current', design === d);
    for (const dot of $('opt-plot').querySelectorAll('circle')) dot.setAttribute('aria-pressed', dot.dataset.label === d.label);
    details(d, stock);
    $('opt-test').onclick = () => apply(d, FRONT_WINGS[$('opt-wing').value]);
    $('opt-vary').disabled = !(d.genes && d.tier);
    $('opt-vary').onclick = () => vary(d);
    $('opt-bars').textContent = $('opt-vary').disabled ? 'Select a passing generated hull.' : '';
    if (d.sensitivity) bars(d.sensitivity);
  }
  for (const d of designs) {
    const row = body.insertRow(), button = document.createElement('button'), s = d.summary;
    rows.set(d, row);
    button.textContent = d.label;
    button.onclick = () => select(d);
    row.insertCell().append(button);
    const status = row.insertCell();
    status.textContent = d.issue ? 'Fit excluded' : d.tier ? `Tier ${d.tier}` :
      d.runs.some(r => r.status === 'Unresolved') ? 'Unresolved' : 'Failed';
    if (!d.tier) status.className = 'caution';
    row.insertCell().textContent = s ? `${s.passed}/${suite.length}` : '—';
    for (const v of [s?.heel, s?.rail, s?.starboard, s?.bow, s?.whKm, s?.launch, s?.turn, s?.launchHeel, d.mass, d.foam])
      row.insertCell().textContent = num(v);
    row.insertCell().textContent = d.build ?? '—';
  }
  const sort = $('opt-sort');
  sort.onchange = () => {
    const metric = d => sort.value === 'mass' ? d.mass : d.summary?.[sort.value];
    const order = [...designs].sort((a, b) => (a.tier ?? 999) - (b.tier ?? 999) ||
      (a.tier ? (metric(a) - metric(b)) * (sort.value === 'starboard' ? -1 : 1) : 0));
    for (const d of order) body.append(rows.get(d));
    if (!selected) select(order.find(d => d.tier && d.genes) ?? order.find(d => d.genes) ?? order[0]);
  };
  plot(designs, select);
  sort.onchange();
  $('opt-results').hidden = false;
  $('opt-help').hidden = true;
  $('opt-config').open = false;
  $('opt-status').textContent = `${task.generations} generations · seed ${task.seed}`;
}

export function setupOptimizer(snapshot, drive) {
  const dialog = $('screening'), form = $('opt-form'), fields = $('opt-fields'), f = form.elements;
  const status = $('opt-status'), progress = $('opt-progress');
  let worker, url, base, task;
  $('optimize-hull').onclick = () => { $('designs').click(); $('opt-tab').click(); };
  function configure() {
    const limits = $('opt-bounds');
    limits.replaceChildren();
    for (const [key, name, min, max, step] of families[f.family.value]) {
      const label = document.createElement('label');
      label.textContent = name;
      for (const end of ['min', 'max']) {
        const input = document.createElement('input');
        Object.assign(input, { type: 'number', name: key + end, min, max, required: true, value: end === 'min' ? min : max, step });
        input.setAttribute('aria-label', `${name} ${end}`);
        label.append(input);
      }
      limits.append(label);
    }
  }
  configure();
  f.family.onchange = configure;
  const clear = () => {
    $('opt-results').hidden = true;
    $('opt-help').hidden = false;
    status.textContent = `${f.samples.valueAsNumber * f.generations.valueAsNumber || 0} proposals`;
  };
  form.oninput = clear;
  form.addEventListener('invalid', () => { $('opt-config').open = true; }, true);
  clear();
  function busy(active) {
    fields.disabled = $('calm-tab').disabled = $('lab-tab').disabled = active;
    $('opt-results').inert = active;
    $('opt-run').hidden = active;
    progress.hidden = $('opt-stop').hidden = !active;
  }
  function stop(message) {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    url = worker = null;
    busy(false);
    status.textContent = message;
  }
  $('opt-stop').onclick = () => stop('Cancelled. No partial ranking.');
  dialog.addEventListener('close', () => { if (worker) $('opt-stop').click(); });
  function launch(vary) {
    busy(true);
    progress.removeAttribute('value');
    status.textContent = 'Starting local trials…';
    if (vary) $('opt-stop').scrollIntoView({ block: 'nearest' });
    try {
      url = URL.createObjectURL(new Blob([__STABILITY_WORKER__], { type: 'text/javascript' }));
      const current = worker = new Worker(url);
      current.onerror = e => { if (current === worker) stop(`Search stopped: ${e.message || 'local worker blocked'}`); };
      current.onmessage = ({ data }) => {
        if (worker !== current) return;
        if (!data.result) {
          const { phase, done, total, counts } = data;
          progress.max = total;
          progress.value = done;
          status.textContent = `${phase} · ${done}/${total}` + (counts ? ` · ${counts.generated} generated, ${counts.trials} runs` : '');
        } else {
          stop(`Seed ${task.seed} · ${task.generations} generations`);
          if (vary) {
            vary.sensitivity = data.result;
            bars(data.result);
          } else display(data.result, (d, wing) => { dialog.close(); drive(d, wing); }, launch);
        }
      };
      current.postMessage({ task, base, vary });
    } catch (error) {
      stop(`Cannot start local trials: ${error.message}`);
    }
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (worker) return;
    clear();
    base = snapshot();
    task = { family: f.family.value, draft: f.template.value === 'draft', bounds: {} };
    if (task.draft && base.p.beater) {
      status.textContent = 'Choose Stock V2 or load a V2 draft first.';
      return;
    }
    for (const key of ['seed', 'samples', 'generations', 'population', 'finalists']) task[key] = f[key].valueAsNumber;
    for (const [key, name] of families[task.family]) {
      const low = f[key + 'min'].valueAsNumber, high = f[key + 'max'].valueAsNumber;
      if (low > high) {
        status.textContent = `${name}: minimum exceeds maximum.`;
        $('opt-config').open = true;
        return;
      }
      task.bounds[key] = [low, high];
    }
    $('opt-config').open = false;
    launch();
  };
}
