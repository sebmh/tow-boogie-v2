import { caseName, warnings } from './geom.js';
import { GROUPS } from './hull-fields.js';
import { installation, readDesigns, saveDesign } from './hull-library.js';
import { railFields } from './rail-controls.js';
import { boxLimit } from './rails.js';
import { fitIssue } from './screening.js';
import { wedgeIssue, wedgeSpec } from './wedge.js';

const $ = selector => document.querySelector(selector);

export function setupStudio(current, change, inspect, saved) {
  const panel = $('#studio-panel'), button = $('#edit-hull'), source = $('#source');
  const message = $('#save-message'), editor = $('#hull-editor');
  const fields = [];
  let designs = [];
  const selected = () => designs.find(d => source.value === `saved:${d.name}`);

  function library(items) {
    designs = items;
    const group = $('#saved-hulls');
    group.hidden = !items.length;
    group.replaceChildren(...items.map(item => new Option(item.name + (item.retiredTab ? ' (legacy tab off)' : ''), `saved:${item.name}`)));
  }
  function notice(text, error = false) {
    message.hidden = !text;
    message.classList.toggle('error', error);
    message.textContent = text;
  }
  try {
    library(readDesigns());
  } catch (error) {
    notice(`Cannot read local designs: ${error.message}`, true);
  }
  $('#save-design').onsubmit = event => {
    event.preventDefault();
    const input = $('#design-name'), { p, handling } = current();
    try {
      library(saveDesign({ name: input.value, p, mount: installation(handling) }));
      source.value = `saved:${designs.at(-1).name}`;
      saved();
      notice(`Saved ${designs.at(-1).name} in this browser.`);
      input.value = '';
    } catch (error) {
      notice(`Not saved: ${error.message}`, true);
    }
  };
  function open(show) {
    panel.hidden = !show;
    button.setAttribute('aria-expanded', show);
    button.textContent = show ? 'Close studio' : 'Hull studio';
    if (show) {
      fields.forEach(refresh => refresh());
      inspect();
    }
  }
  button.onclick = () => open(panel.hidden);

  function edit() {
    notice('');
    change();
  }
  function group(title) {
    const section = document.createElement('details');
    section.name = 'design-section';
    const summary = document.createElement('summary');
    summary.textContent = title;
    section.append(summary);
    editor.append(section);
    return section;
  }
  function choice(section, title, choices, value, select) {
    const label = document.createElement('label'), input = document.createElement('select');
    label.append(title, input);
    section.append(label);
    input.append(...choices.map(v => new Option(v, v)));
    input.onchange = () => { select(input.value); edit(); };
    fields.push(() => { input.value = value(); });
  }
  function control(section, [key, title, min, max, step, unit, hint], target = 'p') {
    const label = document.createElement('label');
    section.append(label);
    if (min == null) {
      const input = document.createElement('input');
      input.type = 'checkbox';
      label.append(input, ` ${title}`);
      input.onchange = () => { current()[target][key] = input.checked; edit(); };
      fields.push(() => { input.checked = current()[target][key]; });
      return;
    }
    const input = document.createElement('input'), slider = document.createElement('input');
    const name = title + (unit ? ` (${unit})` : '');
    label.htmlFor = input.id = `studio-${key}`;
    Object.assign(input, { type: 'number', min, max, step: 'any', required: true });
    Object.assign(slider, { type: 'range', min, max, step });
    slider.setAttribute('aria-label', name);
    label.append(name, input);
    if (hint) {
      const small = document.createElement('small');
      small.textContent = hint;
      label.append(small);
    }
    label.after(slider);
    function sync() {
      const value = current()[target][key];
      if (document.activeElement !== input || input.valueAsNumber !== value) input.value = value;
      slider.value = value;
    }
    fields.push(sync);
    input.oninput = slider.oninput = ({ target: field }) => {
      if (!field.validity.valid || !Number.isFinite(field.valueAsNumber)) return;
      current()[target][key] = field.valueAsNumber;
      edit();
    };
    input.onblur = () => {
      if (!input.validity.valid) notice(`${title}: enter ${min} to ${max} ${unit}. Kept the previous value.`, true);
      sync();
    };
  }
  for (const g of GROUPS) {
    if (g.viewerOnly) continue;
    const section = group(g.title);
    if (g.presets) {
      const [title, cases] = g.presets;
      choice(section, title, ['Custom', ...cases.map(c => c.name)], () => {
        const name = caseName(current().p);
        return cases.some(c => c.name === name) ? name : 'Custom';
      }, value => {
        if (value === 'Custom') return;
        const { name, ...dims } = cases.find(c => c.name === value);
        Object.assign(current().p, dims);
      });
    }
    for (const [key, choices, , title] of g.quick ?? []) {
      if (key === 'mastProfile') choice(section, title, choices, () => current().p[key], v => { current().p[key] = +v; });
    }
    for (const field of g.items) {
      const [key] = field;
      if (key === 'insertDeg') control(section, [...field.slice(0, 6), 'Fit only. The tank uses a straight cassette and separate thrust yaw.']);
      else if (key === 'rockerH') control(section, [...field.slice(0, 3), 200, ...field.slice(4)]);
      else control(section, field);
    }
  }
  editor.firstChild.open = true;
  const trim = group('Installation & trim');
  const note = document.createElement('p');
  trim.append(note);
  control(trim, ['v2BoxY', 'Battery offset', -105, 105, 1, 'mm'], 'handling');
  for (const field of railFields) {
    if (field[0] !== 'v2BoxY' && Object.hasOwn(installation(), field[0])) control(trim, field, 'handling');
  }
  function sync() {
    if (designs.length) notice('');
    button.hidden = !!current().p.beater;
    if (button.hidden) open(false);
    else fields.forEach(refresh => refresh());
    $('#fit-checks').hidden = true;
  }
  function fit(model) {
    const { p, handling } = current();
    note.textContent = 'Handling and Manual drive only. Positive offsets and thrust point to starboard. ' +
      (handling.wedge ? wedgeSpec(handling) : 'Fixed wedge runs forward from the transom, flush at its leading edge.');
    const original = selected();
    if (original && (Object.keys(original.p).some(k => p[k] !== original.p[k]) ||
        Object.keys(original.mount).some(k => handling[k] !== original.mount[k]))) notice('Unsaved copy. Save under a new name to keep these edits.');
    const issues = warnings(p, model).filter(text => !text.includes('(info)'));
    const issue = fitIssue(p, model);
    if (issue) issues.unshift(issue);
    if (Math.abs(handling.v2BoxY) > boxLimit(p)) issues.unshift('Check the lateral battery offset and channel width.');
    const wedge = wedgeIssue(p, handling);
    if (wedge) issues.unshift(wedge);
    if (original?.retiredTab) issues.unshift('Saved trailing tab is retired and inactive. Configure a new underside wedge separately.');
    const checks = $('#fit-checks');
    checks.hidden = !issues.length;
    checks.querySelector('summary').textContent = `Fit warnings (${issues.length})`;
    checks.querySelector('ul').replaceChildren(...issues.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }
  return { open, sync, fit, saved: () => designs, selected };
}
