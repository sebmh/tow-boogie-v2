// Positions and force components are in each body's horizontal heading
// frame. Moments are signed about the craft CG, not camera coordinates.
export function driveLoad(tank, key) {
  const { state, forces: f, tow } = tank;
  const rope = tow?.rope;
  const force = (x, y, z, fx, fy, fz, body = state) => ({ body, x, y, z, fx, fy, fz, magnitude: Math.hypot(fx, fy, fz) });
  switch (key) {
    case 'weight': return force(0, 0, 0, 0, 0, -f.weight);
    case 'buoyancy': return force(f.buoyancyArm, f.buoyancyY, 0, 0, 0, f.buoyancy);
    case 'lift': return force(f.pressureArm, f.pressureY, f.pressureZ, 0, f.liftY, f.lift);
    case 'drag': return force(0, 0, f.dragHeight, -f.drag, 0, 0);
    case 'thrust': return force(f.propArm, f.propY, f.propHeight, f.thrustX, f.thrustY, f.thrustZ);
    case 'mast': return force(f.mast.x, f.mast.y, f.mast.z, 0, f.mastForce, 0);
    case 'blade': return tank.p.beater ? null : force(f.rudder.x, f.rudder.y, f.rudder.z, 0, f.rudderForce, 0);
    case 'line': return rope && force(rope.eye.dx, rope.eye.dy, rope.eye.dz, -rope.craftFx, -rope.craftFy, -rope.fz);
    case 'foil': {
      const wing = tow?.loads.front;
      return wing && force(wing.point.dx, wing.point.dy, wing.point.dz, wing.fx, wing.fy, wing.fz, tow.state);
    }
    case 'yaw': case 'towYaw': case 'thrustYaw': return { axis: 'yaw', value: f[key] };
    case 'pitch': return { axis: 'pitch', value: f.moment };
    case 'driveMoment': return { axis: 'pitch', value: f.driveMoment };
    case 'linePitch': return rope && { axis: 'pitch', value: rope.craftMoment };
    case 'roll': return { axis: 'roll', value: f.roll };
    default: return { axis: 'roll', value: f.moments[key === 'pod' ? 'thrust' : key] };
  }
}

export function drawLoad(tank, key, frame, project) {
  const load = driveLoad(tank, key);
  const label = document.querySelector('#load-picker').selectedOptions[0].text;
  const output = document.querySelector('#load-readout');
  const path = document.querySelector('#inspect-path');
  output.hidden = false;
  path.removeAttribute('d');
  if (!load) {
    output.textContent = `${label} · not fitted`;
    return;
  }
  const body = load.body ?? tank.state;
  const at = frame.local(body), cg = frame.local(tank.state);
  const angle = body.heading - Math.atan2(frame.s, frame.c), c = Math.cos(angle), s = Math.sin(angle);
  function point(x, y, z) {
    return project(at.x - cg.x + c * x - s * y, body.z - tank.state.z + z, at.y - cg.y + s * x + c * y, true);
  }
  const points = [];
  if (load.axis) {
    const { axis, value } = load;
    output.textContent = `${label} · ${value.toFixed(2)} N·m`;
    if (Math.abs(value) < .005) return;
    for (let i = 0; i <= 36; i++) {
      const phase = Math.sign(value) * i * .12;
      const x = .39 * Math.cos(phase), y = .39 * Math.sin(phase);
      points.push(axis === 'roll' ? point(0, x, y) : axis === 'pitch' ? point(x, 0, y) : point(x, y, 0));
    }
  } else {
    const { x, y, z, fx, fy, fz, magnitude: n } = load;
    output.textContent = `${label} · ${n.toFixed(1)} N · XYZ ${fx.toFixed(1)}, ${fy.toFixed(1)}, ${fz.toFixed(1)}`;
    if (n < .05) return;
    const scale = Math.min(.8, .055 * Math.sqrt(n)) / n;
    points.push(point(x, y, z), point(x + scale * fx, y + scale * fy, z + scale * fz));
  }
  if (points.every(Boolean)) path.setAttribute('d', `M${points.join('L')}`);
}
