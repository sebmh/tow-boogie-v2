import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, buildModel } from '../src/geom.js';
import { servoBoxLayout, servoBoxSpan, linkage, servoFor } from '../src/servobox.js';

const p = { ...DEFAULTS };
const L = servoBoxLayout(p);
const inside = ([x0, x1], [y0, y1]) => x0 >= L.box.inner.x0 && x1 <= L.box.inner.x1 && y0 >= -L.box.inner.y && y1 <= L.box.inner.y;

test('servo, towers and hold-downs fit inside the box and clear the trunk, posts and tiller', () => {
  const { servo, post, tiller, rodEnd, holdDown, washerR, tube } = L;
  assert.ok(inside(servo.x, servo.y), 'servo body');
  for (const t of servo.towers) assert.ok(inside(t.x, t.y), 'servo tower');
  // Nearest servo-body point to the stock axis must clear the posts and the tiller's rod end.
  const near = Math.min(Math.abs(servo.x[0]), Math.abs(servo.x[1]));
  assert.ok(near > post.r[1] && near > tiller.arm + rodEnd.head / 2, `servo ${near} mm from the stock`);
  for (const [x, y] of holdDown) {
    assert.ok(inside([x - washerR, x + washerR], [y - washerR, y + washerR]), `hold-down ${x},${y} inside`);
    const r = Math.hypot(x, y);
    assert.ok(r - 3 > tube.flange.r, `M6 at ${x},${y} clears the tube flange`);
    assert.ok(r - washerR > post.r[1], `hold-down ${x},${y} clears the posts`);
    for (const t of servo.towers) {
      const dx = Math.max(t.x[0] - x, x - t.x[1], 0), dy = Math.max(t.y[0] - y, y - t.y[1], 0);
      assert.ok(Math.hypot(dx, dy) >= washerR, `hold-down ${x},${y} clears a servo tower`);
    }
  }
  assert.ok(L.rod.c >= L.rod.minC, 'rod long enough for two rod ends');
  assert.ok(L.doubler.x[0] > L.tow, 'doubler stops short of the tow strap');
});

test('linkage gives ±35° rudder inside the servo travel and never goes over centre', () => {
  const lo = servoFor(L, -L.stopDeg), hi = servoFor(L, L.stopDeg);
  assert.ok(lo !== null && hi !== null && Math.abs(lo) < 89 && Math.abs(hi) < 89, `stops reachable (${lo}, ${hi})`);
  for (const s of [-53, 53]) {
    const r = Math.abs(linkage(L, s).rudderDeg);
    assert.ok(r > 33 && r < 37, `servo ${s}° → rudder ${r}°`);
  }
  let prev = -Infinity;
  for (let s = Math.ceil(lo); s <= Math.floor(hi); s++) {
    const k = linkage(L, s);
    assert.ok(k.rudderDeg > prev, `monotonic at servo ${s}°`);
    // Firm push in the working range (±35° rudder); only past it, toward the hard stops, may it drop.
    assert.ok(k.transmission > (Math.abs(k.rudderDeg) <= 35 ? 30 : 20), `transmission ${k.transmission.toFixed(0)}° at servo ${s}°`);
    prev = k.rudderDeg;
  }
});

test('servo box sits in the channel without new model warnings', () => {
  const sb = servoBoxSpan(p);
  assert.ok(sb.x0 >= 0 && sb.y <= p.channelW / 2, 'box inside the channel');
  const m = buildModel(p);
  assert.deepEqual(m.warnings.filter((w) => /servo/i.test(w)), []);
});
