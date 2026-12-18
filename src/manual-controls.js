const $ = selector => document.querySelector(selector);
const keys = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyR'];

export function setupFullscreen(clear) {
  const panel = $('article'), button = $('#expand');
  function layout(expanded) {
    clear();
    panel.classList.toggle('expanded', expanded);
    $('header').inert = $('aside').inert = expanded;
    panel.scrollTop = 0;
    button.textContent = expanded ? 'Exit fullscreen' : 'Fullscreen';
    button.setAttribute('aria-pressed', expanded);
    $('#scene').focus({ preventScroll: true });
  }
  document.addEventListener('fullscreenchange', () => layout(document.fullscreenElement === panel));
  button.onclick = async () => {
    clear();
    if (document.fullscreenElement === panel) return document.exitFullscreen();
    if (panel.classList.contains('expanded')) return layout(false);
    if (document.fullscreenEnabled && panel.requestFullscreen) {
      try {
        await panel.requestFullscreen();
        return;
      } catch (error) {
        console.warn('Native fullscreen unavailable. Expanding within this page.', error);
      }
    }
    layout(true);
  };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.classList.contains('expanded') && !event.repeat) button.click();
  });
}

export function manualControls({ active, running, start, pause, cut }) {
  const held = new Map();
  const buttons = [...document.querySelectorAll('[data-drive]')];
  const input = { throttle: 0, turn: 0, cut: false };
  function sync() {
    const down = new Set(held.values());
    input.throttle = Number(down.has('KeyW')) - Number(down.has('KeyS'));
    input.turn = Number(down.has('KeyD')) - Number(down.has('KeyA'));
    input.cut = down.has('Space');
    for (const button of buttons) button.setAttribute('aria-pressed', down.has(button.dataset.drive));
  }
  function clear() {
    held.clear();
    sync();
  }
  function press(id, code) {
    if (code === 'KeyR') return $('#release').click();
    if (!running() && code === 'KeyW') start();
    if (code === 'Space') {
      // Require a fresh W press after a cut, even if the old key is still down.
      for (const [key, value] of held) if (value === 'KeyW') held.delete(key);
      cut();
    } else if (!running() || (input.cut && code === 'KeyW')) return;
    held.set(id, code);
    sync();
  }
  function release(id) {
    if (held.delete(id)) sync();
  }
  const editing = target => target instanceof Element &&
    (target.isContentEditable || target.closest('input, select, textarea, dialog, summary, a, [role=textbox]'));
  window.addEventListener('keydown', event => {
    if (!keys.includes(event.code) || !active() || document.hidden || document.querySelector('dialog[open]') ||
        event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey || editing(event.target)) return;
    if (event.code === 'Space' && event.target.closest?.('button:not([data-drive])') && !running()) return;
    event.preventDefault();
    if (!event.repeat) press(event.code, event.code);
  });
  window.addEventListener('keyup', event => release(event.code));
  document.addEventListener('focusin', event => {
    if (active() && editing(event.target)) clear();
  });
  for (const button of buttons) {
    button.onpointerdown = event => {
      if (event.button || !active()) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(event.pointerId, button.dataset.drive);
    };
    button.onlostpointercapture = button.onpointercancel = button.onpointerup = event => release(event.pointerId);
    button.onkeydown = event => {
      if (!active() || event.code !== 'Enter' || event.metaKey || event.altKey || event.ctrlKey) return;
      event.preventDefault();
      if (!event.repeat) press('Enter', button.dataset.drive);
    };
  }
  function suspend() {
    clear();
    if (active() && running()) pause();
  }
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  function clearTurn() {
    for (const [key, code] of held) if (code === 'KeyA' || code === 'KeyD') held.delete(key);
    sync();
  }
  return { input, clear, clearTurn };
}

export function drawManual({ handling: h, state: a, p, tow, settings, forces }) {
  const { throttle, angle, steering } = h.manual;
  const degrees = n => (n * 180 / Math.PI).toFixed(1);
  $('#manual-throttle').textContent = `${(throttle * 100).toFixed(1)}%`;
  $('#manual-bar').value = throttle;
  $('#manual-mode').textContent = steering === 'rider' ? (p.beater ? 'Rider carve · no rudder' : 'Rider carve · zero helm')
    : steering === 'rudder' ? 'V2 recovery' : 'Throttle only';
  $('#manual-helm').textContent = steering === 'rider' && tow.carving ? `Bank ${degrees(-tow.state.roll)}°` : steering === 'none' ? 'No steering' :
    `${steering === 'rider' ? 'Rider' : 'Rudder'} ${angle.toFixed(1)}°`;
  $('#manual-speed').textContent = `${h.waterSpeed.toFixed(2)} m/s`;
  $('#manual-trim').textContent = `${degrees(a.pitch)}° / ${degrees(a.roll)}°`;
  const warning = $('#manual-warning');
  const alerts = [];
  if (h.bow.onset != null) alerts.push('Bow deck wet · beyond model');
  else if (h.bow.plough) alerts.push('Plough risk');
  if (h.port.freeboard <= 0) alerts.push('Port rail wet');
  if (h.starboard.freeboard <= 0) alerts.push('Starboard rail wet');
  if (h.events.beamEnds != null) alerts.push('Beam ends');
  else if (Math.abs(a.roll) >= 35 * Math.PI / 180) alerts.push('Large heel · exploratory');
  if (h.outward) alerts.push('Buoyancy acting outward');
  if (throttle && forces.drive.ventilation > 0) alerts.push(forces.drive.immersion < 1 ? 'Partial prop disk' : 'Ventilation risk');
  if (throttle && forces.axialFlow < -0.01) alerts.push('Reverse inflow · static prop estimate');
  warning.textContent = alerts.join(' · ');
  $('#manual-guide').textContent = h.manual.waitForNeutral ? 'Line released. Let go of A / D before steering the rudder.' :
    steering === 'rudder' ? 'A / D steer the V2 rudder left / right.' :
    steering === 'rider' ? 'A: rider left, bow right. D: rider right, bow left.' +
      (settings.hardCarve ? ' Hold on foil to bank out. R releases.' : ' R releases.') :
      'V1 has no rudder. Throttle only.';
  for (const button of document.querySelectorAll('[data-drive=KeyA], [data-drive=KeyD]')) {
    button.disabled = steering === 'none';
  }
}
