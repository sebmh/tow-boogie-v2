import { clamp, deckZ, polyArea, section, topHalf } from './geom.js';
import { verticalFlow } from './lake.js';
import { wedgeGeometry, wedgeIssue } from './wedge.js';

const rad = Math.PI / 180;
export const RAILS = {
  shaftSign: -1, podYaw: 0, v1BoxY: -15, v2BoxY: 0,
  fins: true, finX: 150, finY: 120, finDepth: 100, finChord: 85, lipSpan: 65, lipDeg: 3,
  wedge: false, wedgeY: 220, wedgeSpan: 40, wedgeRun: 60, wedgeDeg: 5,
  endplate: 50, sealedBox: false,
};

export function boxLimit(p) {
  const front = p.beater ? p.boxX + p.boxL / 2 : p.boxFront;
  const rear = front - p.boxL;
  if (rear < 0 || front > (p.beater ? p.L : p.channelLen)) return -1;
  const width = x => p.beater ? topHalf(p, x) : section(p, x).c - 2;
  return Math.floor(Math.min(width(front), width(rear)) - p.boxW / 2);
}

export function elevation(wave, x, y = 0) {
  if (wave?.waves) {
    let height = 0;
    for (const m of wave.waves) height += m.amplitude * Math.sin(m.phase + m.along * x + m.across * y);
    return height;
  }
  return wave ? wave.amplitude * Math.sin(wave.phase + wave.along * x + wave.across * y) : 0;
}

function transverseSlope(wave, x) {
  if (!wave) return 0;
  if (!wave.waves) return wave.amplitude * wave.across * Math.cos(wave.phase + wave.along * x);
  let slope = 0;
  for (const m of wave.waves) slope += m.amplitude * m.across * Math.cos(m.phase + m.along * x);
  return slope;
}

// Heading frame about the actual CG, X forward, Y starboard, Z up.
export function orientation(a) {
  const c = Math.cos(a.pitch), s = Math.sin(a.pitch), cr = Math.cos(a.roll), sr = Math.sin(a.roll);
  return (x, y, z) => {
    const up = z * cr + y * sr;
    return { x: x * c - up * s, y: y * cr - z * sr, z: x * s + up * c };
  };
}

export function heeledImmersion(tank, a, wave) {
  const { cgX, cgZ, handling: h } = tank;
  const c = Math.cos(a.pitch), s = Math.sin(a.pitch), cr = Math.cos(a.roll), sr = Math.sin(a.roll);
  let volume = 0, pitch = 0, roll = 0, wetted = 0, footprint = 0, aft = Infinity, fore = 0;
  let pressure = 0, lateral = 0, height = 0, bowReserve = 0, waterI = 0;
  for (const strip of h.sections) {
    const { polygon, dx } = strip, x = strip.x - cgX;
    // Linearize only the wave across this slice. In (y,q) the water is
    // q=0, so closing edges of even disconnected wet regions contribute
    // nothing to the polygon area or first moments.
    const level = (elevation(wave, x * c) - a.z - x * s) / c;
    const slope = transverseSlope(wave, x * c) / c;
    let y, q, area = 0, my = 0, mq = 0;
    for (let i = 0; i <= polygon.length; i++) {
      const pt = polygon[i === polygon.length ? 0 : i];
      const dy = pt[0] - h.cgY, dz = pt[1] - cgZ;
      let y0 = y, q0 = q;
      y = dy * cr - dz * sr;
      q = dy * sr + dz * cr - level - slope * y;
      if (!i || (q0 >= 0 && q >= 0)) continue;
      let y1 = y, q1 = q;
      if (q0 > 0) {
        y0 += (y1 - y0) * q0 / (q0 - q1);
        q0 = 0;
      } else if (q1 > 0) {
        y1 += (y0 - y1) * q1 / (q1 - q0);
        q1 = 0;
      }
      // Signed ends of wet intervals include both shoulders of the open channel.
      if (q1 === 0) waterI += dx * y1 ** 3 / 3;
      if (q0 === 0) waterI -= dx * y0 ** 3 / 3;
      const cross = y0 * q1 - y1 * q0;
      area += cross / 2;
      my += (y0 + y1) * cross / 6;
      mq += (q0 + q1) * cross / 6;
      if (strip.box) continue;
      const up = q1 - q0 + slope * (y1 - y0);
      const width = Math.sqrt((y1 - y0) ** 2 + up ** 2);
      wetted += width * dx * (i === 1 ? strip.bottom : 1);
      if (i === 1) {
        footprint += width * dx;
        aft = Math.min(aft, strip.x - dx / 2);
        fore = strip.x + dx / 2;
        // Linear immersion weighting locates (but does not increase) the
        // single planing resultant toward the deeper side of the wet bottom.
        const load = -width * dx * (q0 + q1) / 2;
        const fraction = (q0 + 2 * q1) / (3 * (q1 + q0));
        pressure += load;
        lateral += load * (y0 + fraction * (y1 - y0));
        height += load * (x * s + c * (level + slope * y0 + q0 + fraction * up));
      }
    }
    volume += dx * area;
    if (strip.bowLength) bowReserve += strip.bowLength * Math.max(0, strip.fullArea - area);
    roll += dx * my;
    pitch += dx * (x * c * area - s * (mq + level * area + slope * my));
  }
  return { volume, bowReserve, arm: volume ? pitch / volume : 0, rollArm: volume ? roll / volume : 0,
    pressureY: pressure ? lateral / pressure : 0, pressureZ: pressure ? height / pressure : 0,
    waterI: Math.max(0, waterI), wetted, footprint, aft, length: Math.max(0, fore - aft) };
}

// Quasi-static cross curve, independent of the running heave/trim solution.
// At each prescribed heel re-float to the loaded displacement at rest trim.
export function rightingPoint(tank, roll) {
  const { handling: h, model, p } = tank;
  const a = { roll, pitch: h.restPitch };
  const displacement = model.mass / p.water;
  let low = -1, high = 1, wet;
  for (let i = 0; i < 26; i++) {
    a.z = (low + high) / 2;
    wet = heeledImmersion(tank, a, null);
    if (wet.volume < displacement) high = a.z;
    else low = a.z;
  }
  const moment = wet.rollArm * model.mass * 9.81;
  return { roll, z: a.z, arm: wet.rollArm, moment, bowReserve: wet.bowReserve };
}

function equilibrium(tank) {
  const { state: a, p, model, handling: h } = tank;
  const residual = () => {
    const w = heeledImmersion(tank, a, null), mass = p.water * w.volume;
    return [mass - model.mass, mass * w.arm, mass * w.rollArm];
  };
  const keys = ['z', 'pitch', 'roll'];
  for (let i = 0; i < 12; i++) {
    const r = residual();
    const columns = keys.map(key => {
      const old = a[key];
      a[key] += 1e-6;
      const next = residual();
      a[key] = old;
      return next.map((v, j) => (v - r[j]) * 1e6);
    });
    if (Math.max(...r.map(Math.abs)) < 1e-7 && columns[2][2] < 0) {
      h.stiffness = -9.81 * columns[2][2];
      h.list = a.roll;
      return;
    }
    // Newton step for heave, trim and heel; eliminate the three coupled residuals.
    const rows = r.map((v, j) => [...columns.map(col => col[j]), -v]);
    for (let j = 0; j < 3; j++) {
      if (Math.abs(rows[j][j]) < 1e-9) throw new RangeError('No resolved flotation stiffness at this load.');
      const pivot = rows[j].map(v => v / rows[j][j]);
      rows[j] = pivot;
      for (let k = 0; k < 3; k++) {
        if (k !== j) rows[k] = rows[k].map((v, n) => v - rows[k][j] * pivot[n]);
      }
    }
    keys.forEach((key, j) => { a[key] += rows[j][3]; });
    if (Math.abs(a.roll) >= Math.PI / 2 || Math.abs(a.pitch) >= 30 * rad) break;
  }
  throw new RangeError('No resolved upright equilibrium. Check transverse loading and flotation.');
}

export function startRails(tank) {
  const { p, model, settings: cfg, handling: h, state: a } = tank;
  const offset = p.beater ? cfg.v1BoxY : cfg.v2BoxY;
  if (Math.abs(offset) > boxLimit(p)) throw new RangeError('Box outside the available deck or channel. Check its size and position.');
  const y = item => (item.battery ? offset : item.y ?? 0) / 1000;
  h.cgY = model.items.reduce((sum, item) => sum + item.kg * y(item), 0) / model.mass;
  h.boxY = offset;
  h.surfaces = trimSurfaces(p, cfg);
  h.sections = tank.strips;
  h.volume = 0;
  const transverse = model.items.reduce((sum, item) => sum + item.kg * (y(item) - h.cgY) ** 2, 0);
  h.rollInertia += transverse;
  h.yawInertia += transverse;
  const stations = [0.8, 0.9, 1].map(fraction => section(p, fraction * p.L));
  for (const strip of tank.strips) {
    strip.polygon ??= section(p, strip.x * 1000).pts.map(([y, z]) => [y / 1000, z / 1000]);
    strip.bowLength = clamp(strip.x + strip.dx / 2 - 0.8 * p.L / 1000, 0, strip.dx);
    strip.fullArea = polyArea(strip.polygon);
    h.volume += strip.fullArea * strip.dx;
    if (strip.bowLength) stations.push(section(p, strip.x * 1000));
  }
  if (cfg.sealedBox) {
    const bottom = (p.beater ? p.thickness : model.box.z0) / 1000, top = bottom + p.boxH / 1000;
    const rear = (p.beater ? p.boxX - p.boxL / 2 : model.box.rear) / 1000;
    const left = (offset - p.boxW / 2) / 1000, right = left + p.boxW / 1000;
    const polygon = [[left, bottom], [right, bottom], [right, top], [left, top]];
    const dx = p.boxL / 1000 / 32;
    h.sections = [...tank.strips];
    for (let i = 0; i < 32; i++) {
      const x = rear + dx * (i + 0.5);
      const s = section(p, x * 1000);
      if ((s.fz ?? s.D) / 1000 > bottom || (!p.beater && Math.max(-left, right) > s.c / 1000)) {
        throw new RangeError('Battery overlaps hull. Check channel, rocker or sealed case assumption.');
      }
      h.sections.push({ x, dx, polygon, box: true });
    }
    h.volume += p.boxL * p.boxW * p.boxH / 1e9;
  }
  h.bow = { stations, min: Infinity, onset: null, ploughAt: null };
  const { z, pitch } = a;
  equilibrium(tank);
  // A perfectly symmetric control keeps the original upright strip solution.
  if (!h.cgY && !cfg.sealedBox) Object.assign(a, { z, pitch, roll: 0 });
  h.restPitch = a.pitch;
  h.restWaterI = heeledImmersion(tank, a, null).waterI;
  if (!(h.restWaterI > 0)) throw new RangeError('No resolved resting waterplane.');
  h.events = {};
  a.roll += cfg.heel * rad;
  if (Math.abs(a.roll) >= Math.PI / 2) throw new RangeError('Initial heel must be short of beam ends.');
  h.port = { min: Infinity, onset: null };
  h.starboard = { min: Infinity, onset: null };
}

// V1 uses rectangular equivalents; the starboard fin tip extends inboard.
function trimSurfaces(p, cfg) {
  if (p.beater && cfg.fins) {
    const { finX: x, finY: y, finDepth: span, finChord: chord, lipSpan } = cfg;
    if (y + 3 > topHalf(p, x - chord / 2) || lipSpan >= y * 2) throw new RangeError('Check fin spacing and bent tip span.');
    const surfaces = [-y, y].map(at => ({ x, y: at, z: -span / 2, vertical: true, chord, span, angle: 0 }));
    if (lipSpan) surfaces.push({ x, y: y - lipSpan / 2, z: -span, span: lipSpan, chord, angle: cfg.lipDeg * rad });
    return surfaces;
  }
  if (!p.beater && cfg.wedge) {
    const issue = wedgeIssue(p, cfg);
    if (issue) throw new RangeError(issue);
    return [wedgeGeometry(cfg)];
  }
  return [];
}

function wedgeLoads(tank, wave, rotate, { run, span, y: centre, angle, drop }, total) {
  const { handling: h, state: a, cgX, cgZ, p } = tank;
  const forward = rotate(1, 0, 0), up = rotate(0, 0, 1);
  const slope = drop / run;
  const band = Math.max(.001, (Math.abs(forward.z * run + up.z * drop) + Math.abs(rotate(0, 1, 0).z * span)) / 4000);
  const cp = incidence => clamp(2 * Math.sin(incidence), 0, 1);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const u = (i + .5) / 4;
    const { x, y, z } = rotate(run * u / 1000 - cgX, (centre + span * ((j + .5) / 4 - .5)) / 1000 - h.cgY,
      -drop * (1 - u) / 1000 - cgZ);
    const wet = clamp(.5 + (elevation(wave, x, y) - a.z - z) / band, 0, 1);
    if (!wet) continue;
    total.tipWet += wet / 16;
    const vx = a.speed - a.rate * z - a.yawRate * y;
    const vy = a.sway + a.yawRate * x - a.rollRate * z;
    const vz = a.vz + a.rate * x + a.rollRate * y - verticalFlow(wave, x, y);
    const along = vx * forward.x + vy * forward.y + vz * forward.z;
    if (along <= 0) continue;
    const incidence = Math.atan2(-(vx * up.x + vy * up.y + vz * up.z), along);
    // Increment over the already loaded flat hull. Positive pressure only;
    // no foil suction, added lifting area or duplicate hull skin friction.
    const qArea = .5 * p.water * along ** 2 * run * span * wet / 16e6;
    const lift = qArea * Math.max(0, cp(incidence + angle) - cp(incidence));
    const drag = slope * (lift + .5 * qArea);
    const fx = lift * up.x - drag * forward.x, fy = lift * up.y - drag * forward.y, fz = lift * up.z - drag * forward.z;
    total.fx += fx;
    total.fy += fy;
    total.fz += fz;
    total.roll += y * fz - z * fy;
    total.yaw += x * fy - y * fx;
    total.pitch += x * fz - z * fx;
  }
  total.tipLift = total.fz;
  total.tipRoll = total.roll;
}

export function surfaceLoads(tank, wave, rotate) {
  const { handling: h, state: a, cgX, cgZ, p } = tank;
  const total = { fx: 0, fy: 0, fz: 0, pitch: 0, roll: 0, yaw: 0, tipRoll: 0, tipLift: 0, tipWet: 0 };
  for (const surface of h.surfaces) {
    if (surface.run) {
      wedgeLoads(tank, wave, rotate, surface, total);
      continue;
    }
    const { vertical, span, chord, angle } = surface;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const tangent = rotate(ca, 0, sa);
    const normal = vertical ? rotate(0, 1, 0) : rotate(-sa, 0, ca);
    // Only a submerged junction can suppress a tip vortex. The mirror-wing
    // limit doubles effective span and area, never the actual loaded area.
    const root = rotate(surface.x / 1000 - cgX, (surface.y + (vertical ? 0 : span / 2)) / 1000 - h.cgY,
      (surface.z + (vertical ? span / 2 : 0)) / 1000 - cgZ);
    const rootWet = clamp((elevation(wave, root.x, root.y) - a.z - root.z) * 1000 / chord, 0, 1);
    const ar = span / chord * (1 + (p.beater ? tank.settings.endplate / 100 * rootWet : 0));
    const slope = 2 * Math.PI * ar / (ar + 2.5);
    const halfBand = Math.abs(tangent.z) * chord / 2 + Math.abs(rotate(0, vertical ? 0 : 1, vertical ? 1 : 0).z) * span / 16;
    for (let i = 0; i < 8; i++) {
      const offset = span * ((i + 0.5) / 8 - 0.5);
      const { x, y, z } = rotate(surface.x / 1000 - cgX,
        (surface.y + (vertical ? 0 : offset)) / 1000 - h.cgY,
        (surface.z + (vertical ? offset : 0)) / 1000 - cgZ);
      const depth = elevation(wave, x, y) - a.z - z;
      const wet = clamp(0.5 + depth * 500 / Math.max(halfBand, 0.5), 0, 1);
      if (!wet) continue;
      const vx = a.speed - a.rate * z - a.yawRate * y;
      const vy = a.sway + a.yawRate * x - a.rollRate * z;
      const vz = a.vz + a.rate * x + a.rollRate * y - verticalFlow(wave, x, y);
      const along = vx * tangent.x + vy * tangent.y + vz * tangent.z;
      const across = vx * normal.x + vy * normal.y + vz * normal.z;
      const cl = along > 0 ? clamp(-slope * Math.atan2(across, along), -0.9, 0.9) : 0;
      const cd = 0.014 + cl * cl / (Math.PI * 0.8 * ar);
      const scale = 0.5 * p.water * span * chord / 8e6 * wet * Math.hypot(along, across);
      const t = -scale * (cd * along + cl * across), n = scale * (cl * along - cd * across);
      const fx = t * tangent.x + n * normal.x, fy = t * tangent.y + n * normal.y, fz = t * tangent.z + n * normal.z;
      total.fx += fx;
      total.fy += fy;
      total.fz += fz;
      total.roll += y * fz - z * fy;
      if (!vertical) {
        total.tipWet += wet / 8;
        total.tipRoll += y * fz - z * fy;
        total.tipLift += fz;
      }
      total.yaw += x * fy - y * fx;
      total.pitch += x * fz - z * fx;
    }
  }
  return total;
}

function recordBow(tank, wave, rotate, wet) {
  const { handling: h, state: a, cgX, cgZ, tow, forces: f } = tank;
  const b = h.bow;
  // Check both outside deck edges, not the open channel floor. The centre
  // keel depth at 90% distinguishes bow entry from water reaching the deck.
  const clearance = (x, y, z) => {
    const pos = rotate(x / 1000 - cgX, y / 1000 - h.cgY, z / 1000 - cgZ);
    return a.z + pos.z - elevation(wave, pos.x, pos.y);
  };
  b.freeboard = Infinity;
  for (const { x, t, D } of b.stations) {
    const low = Math.min(clearance(x, -t, D), clearance(x, t, D));
    if (low < b.freeboard) {
      b.freeboard = low;
      b.x = x;
    }
  }
  const nose = b.stations[1];
  b.buried = Math.max(clearance(nose.x, -nose.t, nose.D), clearance(nose.x, nose.t, nose.D)) <= 0;
  if (b.buried) b.buriedAt ??= a.time;
  else if (b.buriedAt != null && b.freeboard > 0) b.emergedAt ??= a.time;
  b.keelDepth = -clearance(nose.x, 0, nose.r);
  b.reserve = wet.bowReserve ?? heeledImmersion(tank, a, wave).bowReserve;
  b.plough = a.speed > 1 && a.pitch < 0 && b.keelDepth > 0;
  if (b.plough) b.ploughAt ??= a.time;
  if (b.freeboard <= 0) b.onset ??= a.time;
  if (h.reapplyAt === a.time) b.reapply = b.freeboard;
  if (b.freeboard < b.min) {
    b.min = b.freeboard;
    b.time = a.time;
  }
  if (tow?.stoodAt != null && b.freeboard < (b.after?.min ?? Infinity)) {
    b.after = { min: b.freeboard, time: a.time, trim: a.pitch, roll: a.roll,
      thrust: f.drive.thrust, tension: tow.rope.tension, lift: -tow.rope.fz };
  }
}

export function recordRails(tank, wave, rotate, wet) {
  const { p, handling: h, state: a, settings: cfg, cgX, cgZ, forces: f } = tank;
  const events = h.events;
  h.reserve = Math.max(0, h.volume - wet.volume);
  h.minReserve = Math.min(h.minReserve ?? Infinity, h.reserve);
  h.minTip = Math.min(h.minTip ?? Infinity, f.drive.tipDepth);
  if (f.drive.immersion < 1 && f.throttle > 0) events.disk ??= a.time;
  if (f.drive.ventilation > 0 && f.throttle > 0) events.vent ??= a.time;
  if (Math.abs(a.roll) >= 35 * rad) events.large ??= a.time;
  if (events.large != null && Math.abs(a.roll - h.list) < 5 * rad && Math.abs(a.rollRate) < 0.1) events.righted ??= a.time;
  h.outward = Math.abs(a.roll - h.list) > 5 * rad && (a.roll - h.list) * f.moments.hydro > 0;
  if (h.outward) events.outward ??= a.time;
  if (Math.abs(a.roll) >= Math.PI / 2) events.beamEnds ??= a.time;
  recordBow(tank, wave, rotate, wet);
  h.minRoll = Math.min(h.minRoll ?? a.roll, a.roll);
  h.maxRoll = Math.max(h.maxRoll ?? a.roll, a.roll);
  const inTurn = !h.manual && a.time >= cfg.turnStart && a.time <= cfg.turnStart + cfg.turnDuration;
  if (inTurn) {
    h.turnHeading ??= a.heading;
    h.headingChange = a.heading - h.turnHeading;
  }
  for (const sign of [-1, 1]) {
    const side = sign < 0 ? h.port : h.starboard;
    const pos = rotate(-cgX, sign * p.sternWidth / 2000 - h.cgY, deckZ(p, 0) / 1000 - cgZ);
    const surface = elevation(wave, pos.x, pos.y);
    side.y = pos.y;
    side.z = pos.z + a.z;
    side.freeboard = side.z - surface;
    if (side.freeboard < side.min) {
      side.min = side.freeboard;
      side.time = a.time;
      side.roll = a.roll;
    }
    if (side.freeboard <= 0) side.onset ??= a.time;
    if (inTurn && (side.turnMin == null || side.freeboard < side.turnMin)) {
      side.turnMin = side.freeboard;
      side.turnTime = a.time;
    }
  }
}
