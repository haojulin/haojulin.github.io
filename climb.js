// The climbing pose uses the same eight holds as the load slider. Feet and
// hands are placed in wall coordinates, so planted contacts stay put as the
// body moves. The solver still uses just the selected hold for the load.
function createClimber(mascot, reducedMotion, naiwa) {
  const wall = designs.wall;
  const mix = (a, b, t) => a + (b - a) * t;
  let level, target, frame;

  // Bend a pair of equal-length segments toward the knee or elbow.
  function limb(length, bend, foot = false) {
    return (x, y, [px, py]) => {
      const tx = px - (foot ? 5 : 2), ty = py - (foot ? 2 : 0);
      const dx = tx - x, dy = ty - y;
      const distance = Math.max(.01, Math.hypot(dx, dy));
      const offset = bend * Math.min(6, Math.sqrt(Math.max(0, length ** 2 - distance ** 2 / 4)));
      const jointX = (x + tx) / 2 - dy / distance * offset;
      const jointY = (y + ty) / 2 + dx / distance * offset;
      return { x, y, jointX, jointY, tx, ty, px, py };
    };
  }
  const highArm = limb(9, 1.35);
  const lowArm = limb(10, 1.6);
  const nearLeg = limb(10, -1.6, true);
  const farLeg = limb(10, -1.3, true);

  function draw(value, margin) {
    level = value;
    const hold = Math.floor(value), t = value - hold;
    function phase(start, end) {
      const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
      return u * u * (3 - 2 * u);
    }

    // Match hands, step a foot up, press the hips in, then reach. Reversing
    // this sequence gives the descent the same planted contacts.
    const rise = phase(.12, .91);
    const press = phase(.21, .53) - phase(.63, 1);
    const center = wall.load(Math.max(2, hold + rise));
    const span = wall.width + margin + 2;
    const units = 64 / (span * .23); // Sprite pixels per mesh cell
    mascot.style.left = (margin + center.x - 1.4) / span * 100 + '%';
    mascot.style.top = center.y / wall.height * 100 + '%';
    mascot.classList.toggle('summit', value === wall.max);
    mascot.classList.toggle('beside-slope', value < wall.max - 1);

    // The selected grip is at (45, 9) in the 64 x 52 sprite.
    function contact(n, dx, dy) {
      const point = wall.load(Math.max(wall.min, n));
      return [45 + (point.x - center.x) * units + dx, 9 + (point.y - center.y) * units + dy];
    }
    function foot(n, far) {
      if (n < wall.min) return [far ? 36 : 52, 9 + (wall.height - center.y) * units - 2];
      // One foot edges onto the hold, the other presses against the panel.
      return far ? contact(n + .58, 4, -1) : contact(n, -1, -3);
    }
    function step(from, to, u) {
      const lift = 4 * u * (1 - u);
      return [mix(from[0], to[0], u) - 3 * lift, mix(from[1], to[1], u) - 2 * lift];
    }
    const ground = Math.max(0, 2 - hold - rise);
    const x = 34 + 2 * (press + ground);
    const y = 26 + Math.sin(2 * Math.PI * t);
    const hip = x + 9 + press;
    naiwa.climb({
      x, y, lean: -7 - 2 * press + 3 * ground,
      highArm: highArm(x + 4, y - 4, step(contact(hold, 2, 0), contact(hold + 1, 2, 0), phase(.72, 1))),
      lowArm: lowArm(x - 2, y + 3, step(contact(hold - 1, -3, 0), contact(hold, -3, 0), phase(0, .22))),
      farLeg: farLeg(hip + 3, y + 10, step(foot(hold - 2, true), foot(hold - 1, true), phase(.22, .44))),
      nearLeg: nearLeg(hip, y + 13, step(foot(hold - 2, false), foot(hold - 1, false), phase(.44, .72)))
    }, value === wall.max);
  }

  function stop() {
    cancelAnimationFrame(frame);
    naiwa.stop();
    target = null;
  }

  function move(next, margin, instant) {
    if (next === target && !instant) return;
    stop();
    target = next;
    if (instant || reducedMotion.matches || level == null || level === next) return draw(next, margin);
    const from = level, start = performance.now();
    const duration = Math.min(1000, 520 * Math.abs(next - from));
    function tick(now) {
      const progress = reducedMotion.matches ? 1 : Math.max(0, (now - start) / duration);
      if (progress >= 1) return draw(next, margin);
      draw(mix(from, next, progress), margin);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  return { move, stop };
}
