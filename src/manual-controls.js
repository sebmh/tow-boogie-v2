const $ = selector => document.querySelector(selector);
const keys = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'KeyR',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

function axis(value, dead) {
  return Math.sign(value) * Math.min(1, Math.max(0, (Math.abs(value) - dead) / (1 - dead)));
}

export function gamepadInput(pad) {
  if (!pad?.connected || pad.mapping !== 'standard' || !Number.isFinite(pad.axes[0]) ||
      !Number.isFinite(pad.buttons[7]?.value) || pad.buttons.length < 10) return null;
  return { bank: axis(pad.axes[0], .14), yaw: axis(pad.axes[2] ?? 0, .14),
    pitch: axis(pad.axes[3] ?? 0, .14), level: axis(pad.buttons[7].value, .05),
    rudder: Number(!!pad.buttons[15]?.pressed) - Number(!!pad.buttons[14]?.pressed),
    cut: pad.buttons[6].value > .2, release: pad.buttons[0].pressed, pause: pad.buttons[9].pressed };
}

export function setupFullscreen(clear) {
  const panel = $('article'), button = $('#expand');
  function layout(expanded) {
    clear();
    panel.classList.toggle('expanded', expanded);
    $('header').inert = $('aside').inert = expanded || document.body.classList.contains('playing-tape');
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
    if (event.key === 'Escape' && panel.classList.contains('expanded') && !event.repeat && !document.querySelector('dialog[open]')) button.click();
  });
}

export function manualControls({ active, running, start, pause, cut, manual }) {
  const held = new Map();
  const buttons = [...document.querySelectorAll('[data-drive]')];
  const input = { throttle: 0, bank: 0, yaw: 0, rudder: 0, pitch: 0, cut: false };
  let pad, ready = false, connected, used = false, blocked = false, centreHelm = false, centreTrigger = false;
  function sync() {
    const down = new Set(held.values());
    const pair = (neg, pos, stick) => down.has(neg) || down.has(pos)
      ? Number(down.has(pos)) - Number(down.has(neg)) : stick ?? 0;
    input.throttle = Number(down.has('ArrowUp'));
    input.bank = pair('KeyA', 'KeyD', pad?.bank);
    input.yaw = pair('KeyQ', 'KeyE', pad?.yaw);
    input.pitch = pair('KeyW', 'KeyS', pad?.pitch);
    input.rudder = pair('ArrowLeft', 'ArrowRight', centreHelm ? 0 : pad?.rudder);
    input.cut = down.has('Space') || down.has('ArrowDown') || !!pad?.cut;
    if (input.cut || input.throttle) input.level = undefined;
    else if (pad?.level && !centreTrigger) input.level = pad.level;
    else if (input.level) input.level = 0;
    for (const button of buttons) button.setAttribute('aria-pressed', !button.disabled && down.has(button.dataset.drive));
  }
  function clear() {
    held.clear();
    ready = false;
    pad = undefined;
    centreTrigger = false;
    input.level = undefined;
    sync();
  }
  function press(id, code) {
    if (code === 'KeyR') return $('#release').click();
    if (code === 'ArrowUp' && input.cut) return;
    if (!running() && code === 'ArrowUp') start();
    if (code === 'Space' || code === 'ArrowDown') {
      for (const [key, value] of held) if (value === 'ArrowUp') held.delete(key);
      centreTrigger = true;
      cut();
    } else if (!running() && !['KeyW', 'KeyS'].includes(code)) return;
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
    if (manual() && running()) pause();
  }
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  function clearHelm() {
    centreHelm = true;
    for (const [key, code] of held) if (code === 'ArrowLeft' || code === 'ArrowRight') held.delete(key);
    sync();
  }

  const status = $('#pad-status');
  function disconnect() {
    if (used && active()) {
      if (running()) pause();
      cut();
    }
    clear();
    connected = undefined;
    used = false;
    status.textContent = 'Pad disconnected';
  }
  window.addEventListener('gamepaddisconnected', e => {
    if (connected === e.gamepad.index) disconnect();
  });
  function poll() {
    if (!manual() || blocked) return;
    polling = requestAnimationFrame(poll);
    if (!navigator.getGamepads) {
      blocked = true;
      status.textContent = 'Pad unavailable';
      return;
    }
    let pads;
    try {
      pads = navigator.getGamepads();
    } catch (error) {
      blocked = true;
      disconnect();
      status.textContent = `Pad blocked: ${error.name}`;
      return;
    }
    const device = connected == null ? Array.from(pads).find(p => gamepadInput(p)) : pads[connected];
    const next = gamepadInput(device);
    if (!next) {
      if (connected != null) disconnect();
      else if (Array.from(pads).some(Boolean)) status.textContent = 'Non-standard pad';
      return;
    }
    connected = device.index;
    if (!active() || document.hidden || !document.hasFocus() || editing(document.activeElement) ||
        document.querySelector('dialog[open]')) {
      if (ready) clear();
      return;
    }
    if (!ready) {
      ready = !Object.values(next).some(Boolean);
      if (ready) centreHelm = false;
      status.textContent = ready ? 'Pad ready' : 'Centre pad';
      return;
    }
    if (next.pause && !pad?.pause) {
      if (running()) pause();
      else start();
      clear();
      return;
    }
    if (next.cut && !pad?.cut) press('pad-cut', 'ArrowDown');
    if (!next.cut) release('pad-cut');
    if (!next.level && !input.cut && !next.cut) centreTrigger = false;
    if (next.level && !centreTrigger && !running() && !input.cut) start();
    if (!running()) {
      pad = next;
      sync();
      return;
    }
    if (next.release && !pad?.release) $('#release').click();
    if (!next.rudder) centreHelm = false;
    if (next.bank || next.yaw || next.rudder || next.level || next.pitch) used = true;
    pad = next;
    sync();
  }
  let polling;
  return { input, clear, clearHelm, updateGamepad() {
    cancelAnimationFrame(polling);
    polling = requestAnimationFrame(poll);
  } };
}

export function drawManual({ handling: h, state: a, p, tow, settings, forces }) {
  const { throttle, angle, steering } = h.manual;
  const degrees = n => (n * 180 / Math.PI).toFixed(1);
  $('#manual-throttle').textContent = `${(throttle * 100).toFixed(1)}%`;
  $('#manual-bar').value = throttle;
  $('#manual-mode').textContent = p.beater ? 'V1 boogie' : steering === 'rider' ? 'V2 tow · locked' : 'V2 recovery';
  $('#manual-helm').textContent = p.beater ? 'No rudder' : `Rudder ${angle.toFixed(1)}°`;
  $('#manual-speed').textContent = `${h.waterSpeed.toFixed(2)} m/s`;
  $('#manual-trim').textContent = `${degrees(a.pitch)}° / ${degrees(a.roll)}°`;
  const warning = $('#manual-warning');
  const alerts = [];
  const ride = $('#ride-data');
  ride.hidden = !tow;
  if (tow) {
    const { front, tail, wetMast, rideHeight } = tow.loads;
    const command = tow.pitchInput > 0 ? 'S nose up' : tow.pitchInput < 0 ? 'W nose down'
      : tow.stoodAt == null && settings.launch === 'prone' ? 'Launch' : settings.pitchAssist ? 'Assist' : 'Trim';
    const shift = Math.round(tow.state.shift * 1000);
    const position = shift ? `${Math.abs(shift)} mm ${shift < 0 ? 'aft' : 'fwd'}` : 'centred';
    const twist = h.manual.yaw && !tow.twist ? 'feet not set' : `${Math.round(tow.loads.twistMoment)} N·m`;
    ride.textContent = `${tow.released ? 'Glide' : 'Rider'} · Bank ${degrees(-tow.state.roll)}° · Twist ${twist} · Yaw ${degrees(tow.state.yawRate)}°/s` +
      `\n${command} · ${position} · Pitch ${degrees(tow.state.pitch)}° · Ride ${Math.round(rideHeight * 1000)} mm · Wet mast ${Math.round(wetMast * 1000)} mm`;
    if (!settings.shiftLimit && tow.pitchInput) alerts.push('Fixed stance · increase travel to shift weight');
    if (tow.stages && !tow.released) {
      if (tow.aborted) alerts.push(tow.progress ? 'Lost support or line pull' : 'Waiting for pull and support to retry');
      else if (tow.popAt != null && rideHeight < -tow.height && tow.state.pitch < 0 && tow.loads.origin.w < 0) alerts.push('Nose sinking · shift aft with S');
    }
    if (front.support <= 0 || tail.support <= 0) alerts.push('Wing breached');
    else if (front.support < 1 || tail.support < 1) alerts.push('Near surface · reduced foil support');
    if (front.stalled || tail.stalled) alerts.push('Foil stall');
  }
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
  $('#manual-guide').textContent = h.manual.waitForNeutral ? 'Centre ← / → before steering.' :
    steering === 'rider' ? 'Rider right pulls the bow left. R releases.' :
    (steering === 'rudder' ? '← / → steer V2.' : 'V1 has no rudder.') + (tow ? ' Rider controls still work in glide.' : '');
  $('#rider-keys').hidden = !tow;
  for (const button of document.querySelectorAll('[data-drive=ArrowLeft], [data-drive=ArrowRight]')) {
    button.disabled = steering !== 'rudder';
    button.hidden = p.beater;
  }
}
