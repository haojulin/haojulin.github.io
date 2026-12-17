// All poses use the same 64 × 52 pixel grid. The supplied artwork and laugh
// loop are the references for the silhouette, expression and timing.
function createNaiwa(canvas, reducedMotion) {
  const ctx = canvas.getContext('2d');
  const palette = {
    k: '#47282a', s: '#cc7321', a: '#f5a120', g: '#ffca27', y: '#ffdf43', h: '#fff596',
    b: '#ffedbf', c: '#ffd88b', w: '#fffdec', p: '#100f19', o: '#586922', l: '#89bf33',
    v: '#d5ed57', m: '#351324', r: '#be3d53', t: '#ff7883'
  };
  const round = Math.round;
  const mix = (a, b, t) => a + (b - a) * t;
  let timer;

  function bar(x, y, w, color, height = 1) {
    ctx.fillStyle = palette[color];
    ctx.fillRect(round(x), round(y), round(w), height);
  }

  function stamp(x, y, rows, flip = 1, slope = 0) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const u = i - Math.floor(row.length / 2);
        if (row[i] !== '.') bar(x + u * flip, y + j + u * slope, 1, row[i]);
      }
    });
  }

  function oval(x, y, rx, ry, color) {
    for (let j = -ry; j <= ry; j++) {
      const d = round(rx * Math.sqrt(1 - (j / (ry + .25)) ** 2));
      bar(x - d, y + j, 2 * d + 1, color);
    }
  }

  const eye = [
    '..ooooo..', '.olllvlo.', 'olpwwpplo', 'olpwwpppo', 'olppppppo',
    'olppppplo', 'ovlppplvo', '.ovvllvo.', '..ooooo..'
  ];
  const shut = ['..kkkkk..', '.kkssskk.', 'kaaaaaaak'];
  const heart = [
    '.rrr...rrr.', 'rtttr.rtttr', 'rtwtttttttr', 'rtttttttttr',
    '.rtttttttr.', '..rtttttr..', '...rtttr...', '....rtr....', '.....r.....'
  ];

  const profile = Math.PI / 2;
  const landingYaw = -Math.PI / 6;
  const narrowEye = [
    '..ooo..', '.olllo.', 'olpwwpo', 'olpwwpo', 'olppppo',
    'olppplo', 'ovllpvo', '.ovvvo.', '..ooo..'
  ];
  const farShut = ['.kkk.', 'ksssk', '.aaa.'];

  // In profile the corner stays on the cheek, while the lips open right
  // out to the silhouette. Each line ends at the visible edge of the jaw.
  function profileMouth(head, top, beat) {
    if (beat == null) return { x: head + 10, y: top + 16, rows: ['kkkkk'] };
    const gap = ['..mmmmmmmm', '...mmmmmmm', '...mmmmmmm', '....mmmmmmm'];
    const rows = [
      '.......mmmmm', '....mmmwwwwm', '.mmmwwwmwmw', 'mmwwmwmwmm',
      ...gap.slice(0, round(beat * gap.length)),
      '...mmrrrmmm', '....mrtttmmm', '.....mwrwrwm', '......mwwwwm', '.......mmmm'
    ];
    return { x: head + 4, y: top + 11 - round(beat * 2), rows };
  }

  function face({ head, top, yaw, beat }, lips) {
    const laughing = beat != null;
    if (lips) {
      stamp(head + 5, top + (laughing ? 7 - round(beat * 2) : 5), laughing ? shut : narrowEye);
      lips.rows.forEach((line, j) => {
        for (let i = 0; i < line.length; i++) {
          if (line[i] !== '.') bar(lips.x + i, lips.y + j, 1, line[i]);
        }
      });
      return;
    }

    // Both eyes follow the same turn as the chest. The far eye narrows
    // as it rounds the left cheek.
    const turn = yaw / landingYaw;
    const pitch = laughing ? 2 * beat - 1 : 0;
    const eyeY = top + (laughing ? 8 - 2 * pitch : 6);
    stamp(head - 7 - 2 * turn, eyeY - pitch, laughing ? farShut : turn > .5 ? narrowEye : eye, -1);
    stamp(head + 7 - 5 * turn, eyeY + pitch, laughing ? shut : eye, -1);
    const center = head + round(11 * Math.sin(yaw));
    if (!laughing) {
      bar(center - 2, top + 17, 5, 'k');
      return;
    }

    const mouth = [
      '.mmmmmmmmmmmm..', 'mwwwwwwwwwwwmm.', 'mmwmwmwmwmwmmm.',
      ...Array(round(4 * beat)).fill('.mmmmmmmmmmmm..'),
      '.mmmrrrrrmmm...', '..mrtttttrmm...', '..mwrwrwrwm....',
      '...mwwwwwm.....', '....mmmmm......'
    ];
    const mouthY = top + 12 - 2 * pitch;
    oval(center, round(mouthY) + mouth.length - 2, 6, 3, 'g');
    stamp(center, mouthY, mouth, 1, .13 * pitch);
  }

  // Half-width of each row, from crown to hips.
  const widths = [
    4, 7, 9, 10, 11, 12, 12, 13, 13, 13, 14, 14, 14, 14, 15, 15,
    16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 20, 20, 21, 21, 21, 21,
    21, 20, 20, 19, 19, 18, 17, 15, 13, 10, 6
  ];

  // Project the cream patch around each horizontal section of the torso.
  // It becomes a narrow strip at the outer edge when viewed from the side.
  function belly(left, right, yaw, j, mid) {
    const v = (j - mid) / 9;
    if (Math.abs(v) >= 1) return;
    const halfAngle = Math.asin(.73 * Math.sqrt(1 - v * v));
    const edge = a => round(mix(left, right, (1 + Math.sin(Math.max(-profile, Math.min(profile, a)))) / 2));
    const start = edge(yaw - halfAngle), end = edge(yaw + halfAngle);
    bar(start, j, end - start + 1, 'c');
    if (v < .77) bar(start, j, Math.max(0, end - start - 1), 'b');
  }

  function body(pose, farArm) {
    const { head, hip, top, bottom, yaw, beat } = pose;
    const side = yaw === profile;
    const lips = side && profileMouth(head, top, beat);
    const mid = bottom - (side ? 17 : 10);
    const chin = side && lips.y + lips.rows.length;
    const rows = [];
    for (let j = top; j <= bottom; j++) {
      const t = Math.min(1, Math.max(0, (j - top - 8) / (bottom - top - 22)));
      // Anchor the lower half to the hips during the summit laugh.
      const row = side ? round(mix(j - top, widths.length - 1 + j - bottom, t))
        : round((j - top) * (widths.length - 1) / (bottom - top));
      const radius = widths[row];
      const center = mix(head, hip, t * t * (3 - 2 * t));
      const left = round(center - radius);
      const lip = side && lips.rows[j - lips.y];
      let right = round(center + radius);
      if (side) {
        const neck = Math.max(0, Math.min(1, (j - chin) / (bottom - 15 - chin)));
        right = Math.min(right, round(mix(head + 15, hip + 21, neck * neck)));
        if (lip) right = lips.x + lip.length - 1;
      }
      rows.push({ left, right, row, j });
      bar(left - 1, j - 1, right - left + 3, 'k', 3);
    }

    if (farArm) shade(farArm, false);
    for (const { left, right, row, j } of rows) {
      const w = right - left + 1;
      bar(left, j, w, row >= 38 ? 's' : 'a');
      if (row < 41) bar(left, j, w - Math.max(0, row - 36), 'a');
      if (row < 38) bar(left, j, w - Math.min(4, row) - Math.max(0, row - 31), 'g');
      if (row < 18) bar(left, j, w - Math.min(6, row) - Math.max(0, row - 12) * 2, 'y');
      if (row > 16 && row < 34) bar(left + 1, j, round(5 - Math.abs(row - 25) / 2), 'y');
      if (row >= 1 && row < 7) bar(left + 2, j, row < 3 ? 4 : 2, 'h');
      if (!side || j > chin) belly(left, right, yaw, j, mid);
    }
    face(pose, lips);
  }

  // Taper each arm or leg along its elbow/knee curve. The final few pixels
  // are the same gold as the limb, with a crease at the fingers or toes.
  function curve({ x, y, jointX, jointY, tx, ty }, width) {
    const points = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, u = 1 - t;
      points.push([
        round(u * u * x + 2 * u * t * jointX + t * t * tx),
        round(u * u * y + 2 * u * t * jointY + t * t * ty),
        round(mix(width, 3, t))
      ]);
    }
    return points;
  }

  function outline(points) {
    for (const [x, y, r] of points) oval(x, y, r + 1, r + 1, 'k');
  }

  function shade(points, far) {
    for (const [x, y, r] of points) oval(x, y, r, r, far ? 's' : 'a');
    for (const [x, y, r] of points) oval(x, y - 1, r - 1, r - 1, far ? 'a' : 'g');
  }

  function limb(joints, leg, far) {
    const points = curve(joints, leg ? 5 : 4);
    outline(points);
    shade(points, far);
    if (!far) oval(joints.x - 1, joints.y - 1, 2, 2, 'y');
  }

  const fingers = [
    '..kkkkk..', '.kyyhyyk.', 'kyygggyyk', '.gggggggk',
    '.gggsgsak', '..gaaask.', '...kkk...'
  ];
  const toes = [
    '...kkkkk..', '..gggyyyk.', '..gggggyyk', '.aaggsgagk',
    '..aaaaaak.', '...kkkkk..'
  ];
  function climbing(pose, beat) {
    const { x, y, lean, highArm, lowArm, nearLeg, farLeg } = pose;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    limb(farLeg, true, true);
    stamp(farLeg.px - 3, farLeg.py - 3, toes);
    limb({ ...highArm, jointX: highArm.jointX + 4 }, false, true);
    const pitch = beat == null ? 0 : 2 * beat - 1;
    body({
      head: round(x + lean - 2 + Math.min(2, -3 * pitch)), hip: round(x + 2),
      top: round(y - 23 - 1.5 * pitch), bottom: round(y + 19), yaw: profile, beat
    });
    stamp(highArm.px, highArm.py - 4, fingers);
    limb(nearLeg, true, false);
    stamp(nearLeg.px - 3, nearLeg.py - 3, toes);
    limb(lowArm, false, false);
    stamp(lowArm.px, lowArm.py - 4, fingers);
  }

  // Start the turn on the way down. Keep the feet in the same stance from
  // impact through the entire laugh, rocking the shoulders around the hips.
  function freePose({ airborne = 0, tilt = 0, heartHands = false, beat, raise = 0, turn = 1 }) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const laughing = beat != null;
    const pitch = laughing ? 2 * beat - 1 : 0;
    const yaw = landingYaw * turn;
    const lean = round(tilt * .32);
    const hip = round(32 - 1.5 * pitch);
    const head = round(32 + lean - 2 * turn + 6 * pitch);
    const top = round(3 + (laughing ? 1 - 3 * pitch : 0));
    const bottom = round(42 - pitch);
    const shoulders = mix(hip, head, .42);
    const arms = [];

    for (const d of [-1, 1]) {
      const depth = d === -1 ? turn : 0;
      const px = 32 + (11 + 6 * airborne) * d - lean;
      const py = 48 - 2 * depth - airborne * (2 + d * 2);
      const foot = turn > .5 ? -1 : d;
      limb({ x: 32 + d * 9, y: 37, jointX: px, jointY: 42, tx: px, ty: py - 2 }, true, false);
      stamp(px + foot, py - 3, toes, foot);

      const sx = shoulders + d * (15 - 3 * turn) - 4 * depth;
      const sy = 24 - 2 * pitch + depth;
      let tx, ty, jointY;
      if (laughing) {
        const bellyX = hip + 14 * Math.sin(yaw);
        // Swing the far hand out before it rises past the mouth.
        const arc = Math.sin(raise * Math.PI);
        const lift = raise * raise * (3 - 2 * raise);
        const reach = d < 0 ? 13 * Math.min(1, 1.4 * arc) : 11 * arc;
        const temple = head + (d < 0 ? -14 : 10);
        tx = mix(bellyX + d * 5, temple, raise) + d * reach;
        ty = mix(bottom - 9 - depth, top + 4 - depth, lift) - 2 * Math.sin(lift * Math.PI);
        jointY = mix(bottom - 3, top + 19, raise);
      } else {
        tx = heartHands ? 32 + d * 7 : sx + d * (5 + 7 * airborne) - 2 * turn;
        ty = heartHands ? 31 : 35 - 19 * airborne - depth;
        jointY = 31 - 3 * airborne;
      }
      tx = Math.max(5, tx);
      const jointX = shoulders + d * (25 - 2 * depth) - 3 * turn;
      const arm = curve({ x: sx, y: sy, jointX, jointY, tx, ty }, 5 - depth);
      arms.push(arm);
      // Only the outer contour gets ink. The torso covers the inner outline,
      // and gold shading joins each arm to the shoulder without a seam.
      outline(arm);
    }
    body({ head, hip, top, bottom, yaw, beat }, arms[0]);
    for (const [index, arm] of arms.entries()) {
      // The far upper arm is behind the chest. Just the forearm comes
      // around the belly or reaches up past the far cheek.
      const start = index === 0 && laughing ? round(8 + 7 * raise) : 0;
      shade(arm.slice(start), false);
      const [x, y] = arm[arm.length - 1];
      bar(x - 1, y + 1, 1, 's', 2);
      bar(x + 1, y + 1, 1, 's', 2);
    }
    if (heartHands) stamp(32, 26, heart);
  }

  function stop() {
    clearTimeout(timer);
  }

  // Three laughs and a breath. Keep the jaw, nod and hands on one clock.
  function laugh(paint) {
    const beats = [.2, .65, 1, .94, .56, .15, 0, .26, .75, 1, .8, .36, 0,
      .14, .63, .96, 1, .67, .31, .1, 0, 0, .06, .1];
    const start = performance.now();
    function tick() {
      if (reducedMotion.matches) return paint(1, 0);
      const frame = Math.floor((performance.now() - start) / 85) % beats.length;
      paint(beats[frame], frame);
      timer = setTimeout(tick, 85);
    }
    tick();
  }

  function climb(pose, summit) {
    stop();
    climbing(pose);
    if (summit) timer = setTimeout(() => laugh(beat => climbing(pose, beat)), 1500);
  }

  function rescue(name, progress, angle, heartHands) {
    const airborne = name === 'jump' ? Math.sin(progress * Math.PI) : 0;
    const turn = heartHands ? 0 : name === 'land' ? 1 : Math.max(0, Math.min(1, (progress - .35) / .55));
    freePose({ airborne, tilt: angle, heartHands, turn });
  }

  function bellyLaugh() {
    stop();
    laugh((beat, frame) => {
      const raise = Math.max(0, Math.min(1, (frame - 3) / 4, (17 - frame) / 4));
      freePose({ beat, raise });
    });
  }

  return { climb, rescue, bellyLaugh, stop };
}
