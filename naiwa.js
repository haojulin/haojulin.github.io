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

  function face(x, y, side, beat) {
    const laughing = beat != null;
    const centers = side ? [4] : [-7, 7];
    const lift = laughing ? round(beat * (side ? 2 : 3)) : 0;
    for (const dx of centers) {
      stamp(x + dx, y + (laughing ? 8 - lift : 6), laughing ? shut : eye);
    }
    if (!laughing) {
      bar(x + (side ? 8 : -2), y + 17, side ? 4 : 5, 'k');
      return;
    }

    // The two rows of pointed teeth move apart with the jaw.
    const mouth = [
      '..mmmmmmmmmmmmm..', '.mwwwwwwwwwwwwwm.', '.mmwmwmwmwmwmwmm.',
      ...Array(round(4 * beat)).fill('..mmmmmmmmmmmmm..'),
      '...mmmrrrrrmmm...', '...mmrtttttrmm...', '....mwrwrwrwm....',
      '....mwwwwwwwm....', '.....mmmmmmm.....'
    ];
    stamp(x + (side ? 7 : 0), y + (side ? 12 : 13) - lift, mouth, 1, side ? -.06 - .13 * beat : 0);
  }

  // Half-width of each row, from crown to hips. Head movement tapers off
  // above the belly so the hips stay pressed into the overhang.
  const widths = [
    4, 7, 9, 10, 11, 12, 12, 13, 13, 13, 14, 14, 14, 14, 15, 15,
    16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 20, 20, 21, 21, 21, 21,
    21, 20, 20, 19, 19, 18, 17, 15, 13, 10, 6
  ];
  function body(x, y, lean, side, beat) {
    const rock = beat == null ? 0 : 2 * beat - 1;
    const nod = side ? Math.min(2, -3 * rock) : rock;
    const head = round(x + lean + nod);
    const top = round(y - 23 - (side ? 1.5 : 2) * rock);
    const bottom = round(y + (side ? 19 : 16 - rock));
    const hip = round(x + (side ? 2 : 0));
    const rows = [];
    for (let j = top; j <= bottom; j++) {
      const t = Math.min(1, Math.max(0, (j - top - 8) / (y - top - 3)));
      // On the wall, count up from the hips below the shoulders. The head
      // can pitch without stretching the lower silhouette or its shadows.
      const row = side ? round(mix(j - top, widths.length - 1 + j - bottom, t))
        : round((j - top) * (widths.length - 1) / (bottom - top));
      const radius = widths[row];
      const center = round(mix(head, hip, t * t * (3 - 2 * t)));
      const left = center - radius, right = center + radius;
      rows.push({ left, right, row, j });
      bar(left - 1, j - 1, 2 * radius + 3, 'k', 3);
    }

    for (const { left, right, row, j } of rows) {
      const w = right - left + 1;
      bar(left, j, w, row >= 38 ? 's' : 'a');
      if (row < 41) bar(left, j, w - Math.max(0, row - 36), 'a');
      if (row < 38) bar(left, j, w - Math.min(4, row) - Math.max(0, row - 31), 'g');
      if (row < 18) bar(left, j, w - Math.min(6, row) - Math.max(0, row - 12) * 2, 'y');
      if (row > 16 && row < 34) bar(left + 1, j, round(5 - Math.abs(row - 25) / 2), 'y');
      if (row >= 1 && row < 7) bar(left + 2, j, row < 3 ? 4 : 2, 'h');
    }

    const belly = hip + (side ? 10 : 0);
    const radius = side ? 8 : 14;
    const mid = side ? y + 6 : bottom - 12;
    oval(belly, mid, radius, 9, 'c');
    oval(belly - 1, mid - 1, radius - 1, 8, 'b');
    face(head, top, side, beat);
  }

  // Taper each arm or leg along its elbow/knee curve. The final few pixels
  // are the same gold as the limb, with a crease at the fingers or toes.
  function limb({ x, y, jointX, jointY, tx, ty }, leg, far) {
    const points = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, u = 1 - t;
      points.push([
        round(u * u * x + 2 * u * t * jointX + t * t * tx),
        round(u * u * y + 2 * u * t * jointY + t * t * ty),
        round(mix(leg ? 5 : 4, 3, t))
      ]);
    }
    for (const [px, py, size] of points) oval(px, py, size + 1, size + 1, 'k');
    for (const [px, py, size] of points) oval(px, py, size, size, far ? 's' : 'a');
    for (const [px, py, size] of points) oval(px, py - 1, size - 1, size - 1, far ? 'a' : 'g');
    if (!far) oval(x - 1, y - 1, 2, 2, 'y');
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
    limb(highArm, false, true);
    body(x, y, lean, true, beat);
    stamp(highArm.px, highArm.py - 4, fingers);
    limb(nearLeg, true, false);
    stamp(nearLeg.px - 3, nearLeg.py - 3, toes);
    limb(lowArm, false, false);
    stamp(lowArm.px, lowArm.py - 4, fingers);
  }

  // Keep the feet planted when the head tilts back. In free fall the arms
  // reach out and the legs trail the jump, then settle onto the ground.
  function front({ airborne = 0, tilt = 0, heartHands = false, beat, raise = 0 }) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const x = 32, y = 26, lean = round(tilt * .32);
    const sides = [-1, 1];
    for (const d of sides) {
      const px = x + (11 + 6 * airborne) * d - lean;
      const py = 48 - airborne * (2 + d * 2);
      limb({ x: x + d * 9, y: 37, jointX: px, jointY: 42, tx: px, ty: py - 2 }, true, false);
      stamp(px + d, py - 3, toes, d);
    }
    body(x, y, lean, false, beat);

    for (const d of sides) {
      const laughing = beat != null;
      const reach = laughing ? mix(5, 12, raise) + 11 * Math.sin(raise * Math.PI)
        : heartHands ? 7 : 20 + 7 * airborne;
      const tx = x + d * reach + (laughing ? raise * (beat * 2 - 1) : 0);
      const ty = laughing ? mix(33 - 2 * beat, 8 - 4 * beat, raise)
        : heartHands ? 31 : 35 - 19 * airborne;
      limb({
        x: x + d * 15, y: 24, jointX: x + d * 25,
        jointY: (laughing ? 38 - raise * 16 : 31 - 3 * airborne), tx, ty
      }, false, false);
      if (laughing || heartHands) {
        stamp(tx, ty - 3, fingers, -d);
      } else {
        bar(tx + d, ty + 1, 1, 's', 2);
        bar(tx - d, ty + 1, 1, 's', 2);
      }
    }
    if (heartHands) stamp(x, 26, heart);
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
    front({ airborne, tilt: angle, heartHands });
  }

  function bellyLaugh() {
    stop();
    laugh((beat, frame) => {
      const raise = Math.max(0, Math.min(1, (frame - 3) / 4, (17 - frame) / 4));
      front({ beat, raise });
    });
  }

  return { climb, rescue, bellyLaugh, stop };
}
