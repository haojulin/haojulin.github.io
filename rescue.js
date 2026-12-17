// The zero-budget scene is a playful animation, separate from the static FEM.
function createRescue({ experiment, beam, mascot, naiwa, save, paintWall, reducedMotion }) {
  const ctx = beam.getContext('2d');
  const cat = mascot.querySelector('svg');
  const status = document.querySelector('#rescue-status');
  const controls = experiment.querySelectorAll('input, button:not(#save)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, p) => a + (b - a) * p;
  let frame, home;

  function animate(duration, render, done) {
    const start = performance.now();
    function step(now) {
      const time = reducedMotion.matches ? duration : Math.min(duration, (now - start) / 1000);
      render(Math.max(0, time));
      if (time < duration) frame = requestAnimationFrame(step);
      else done();
    }
    step(start);
  }

  // Track the center of each sprite across the sitting and climbing poses.
  function begin(phase) {
    const wall = experiment.dataset.design === 'wall';
    const box = mascot.getBoundingClientRect();
    const area = beam.getBoundingClientRect();
    home = { left: mascot.style.left, top: mascot.style.top };
    experiment.dataset.phase = phase;
    for (const control of controls) control.disabled = true;
    return {
      wall,
      x: (box.left - area.left + box.width / 2) / area.width,
      y: (box.top - area.top + box.height / 2) / area.height,
      landing: 1 - (wall ? .46 : .25) * box.height / area.height
    };
  }

  function pose(name, x, y, angle, progress) {
    mascot.dataset.pose = name;
    mascot.style.left = x * 100 + '%';
    mascot.style.top = y * 100 + '%';
    if (experiment.dataset.design === 'wall') {
      naiwa.rescue(name, progress, angle, experiment.dataset.phase === 'rebuilding');
    } else {
      cat.style.transform = 'rotate(' + angle + 'deg)';
    }
  }

  function clear() {
    if (!home) return;
    cancelAnimationFrame(frame);
    naiwa.stop();
    delete experiment.dataset.phase;
    delete mascot.dataset.pose;
    mascot.style.left = home.left;
    mascot.style.top = home.top;
    mascot.style.translate = cat.style.transform = '';
    beam.style.translate = beam.style.clipPath = '';
    save.hidden = true;
    status.textContent = '';
    for (const control of controls) control.disabled = false;
    home = null;
  }

  // Split the actual layout on screen, including off-center loads. The orange
  // face has its own joints and falls independently of the blue supports.
  function fragments(wall, loadX) {
    const w = beam.width, h = beam.height;
    const layout = document.createElement('canvas');
    layout.width = w;
    layout.height = h;
    const copy = layout.getContext('2d');
    copy.drawImage(beam, 0, 0);
    const pieces = [];
    if (wall) {
      const panel = layout.cloneNode();
      paintWall(panel.getContext('2d'));
      copy.globalCompositeOperation = 'destination-out';
      copy.drawImage(panel, 0, 0);
      for (let i = 0; i < 4; i++) {
        const size = h / 4, y = (i + .5) * size, x = 75 + y / 2;
        pieces.push({
          image: panel, left: 0, top: i * size, width: w, height: size, x, y,
          dx: 39 + 36 * i - x, dy: h - 10 - 10 * (i % 2) - y,
          angle: -Math.atan(2) + (i % 2 ? -.1 : .1), delay: .25 + .026 * i
        });
      }
    }
    const tile = wall ? 24 : 29;
    const rowHeight = wall ? 25 : 22;
    for (let top = 0; top < h; top += rowHeight) {
      const stagger = (top / rowHeight) % 2 ? 0 : -Math.floor(tile / 2);
      for (let start = stagger; start < w; start += tile) {
        const left = Math.max(0, start);
        const width = Math.min(start + tile, w) - left;
        const height = Math.min(rowHeight, h - top);
        const x = left + width / 2, y = top + height / 2;
        const distance = Math.abs(x / w - loadX);
        const twist = Math.sin(x * 41 + y * 17);
        pieces.push({
          image: layout, left, top, width, height, x, y,
          dx: 14 * twist, dy: h + tile - y,
          angle: twist * 1.8, delay: .16 + distance * .28 + .055 * twist
        });
      }
    }
    return pieces;
  }

  function drawPieces(pieces, time) {
    ctx.clearRect(0, 0, beam.width, beam.height);
    ctx.imageSmoothingEnabled = false;
    for (const p of pieces) {
      const elapsed = Math.max(0, time - p.delay);
      const fall = Math.sqrt(p.dy / (beam.height * 1.95));
      const progress = clamp(elapsed / fall);
      const rebound = clamp((elapsed - fall) / .2);
      const bounce = 4 * rebound * (1 - rebound);
      if (p.y + p.dy > beam.height && progress === 1) continue;
      ctx.save();
      ctx.translate(p.x + p.dx * progress, p.y + p.dy * progress ** 2 - 6 * bounce);
      ctx.rotate(p.angle * progress ** 2 + .15 * bounce);
      ctx.drawImage(p.image, p.left, p.top, p.width, p.height,
        p.left - p.x, p.top - p.y, p.width, p.height);
      ctx.restore();
    }
  }

  // Short ballistic arcs for splashes and dust. Use the same trajectories
  // at every frame rate, including after a tab has been in the background.
  function spray(x, elapsed, wall) {
    if (elapsed < 0 || elapsed > .58) return;
    const colors = wall ? ['#d39155', '#fff0bb', '#f2bb6e'] : ['#2faadf', '#f2ffff', '#73ddfa'];
    for (let i = 0; i < 22; i++) {
      const t = clamp(elapsed / (.34 + .04 * (i % 7)));
      const arc = 4 * t * (1 - t);
      const dx = (i % 2 ? 1 : -1) * (5 + t * (18 + (i * 31 % 42)));
      const dy = arc * (12 + (i * 23 % 41)) * (wall ? .72 : 1);
      const size = Math.round((wall ? 8 : 5) * (1 - t));
      ctx.fillStyle = colors[i % 3];
      ctx.fillRect(Math.round(x + dx), Math.round(beam.height - dy), size, size + 1);
    }
  }

  function collapse() {
    const previousFocus = document.activeElement;
    const start = begin('falling');
    const { wall, landing } = start;
    const pieces = fragments(wall, start.x);
    const impact = .98;
    mascot.querySelector('#bubble').textContent = '?!';
    status.textContent = wall ? 'The climbing wall is falling.' : 'The bridge is collapsing.';
    // Let Naiwa sit for a second after impact before the belly laugh.
    animate(wall ? impact + 1 : 1.56, time => {
      if (time < .18) {
        const wobble = Math.round(3 * Math.sin(time * 96));
        beam.style.translate = mascot.style.translate = wobble + 'px 0';
        return;
      }
      beam.style.translate = mascot.style.translate = '';
      drawPieces(pieces, time);
      const p = clamp((time - .18) / (impact - .18));
      if (p < 1) {
        const rise = wall ? .35 : .22;
        const y = mix(start.y, landing, p * p) - rise * 4 * p * (1 - p);
        pose('jump', mix(start.x, .5, p), y, 17 * Math.sin(p * 2 * Math.PI), p);
      } else {
        const t = time - impact;
        const bounce = Math.exp(-7 * t) * Math.sin(16 * t);
        pose(wall ? 'land' : 'float', .5, landing + (wall ? -.10 : .25) * bounce, -10 * bounce);
      }
      if (wall) {
        spray(beam.width * .32, time - .69, true);
        spray(beam.width * .76, time - .83, true);
      } else {
        spray(beam.width * .24, time - .61, false);
        spray(beam.width * .79, time - .68, false);
      }
      spray(beam.width / 2, time - impact, wall);
    }, () => {
      experiment.dataset.phase = 'waiting';
      mascot.style.top = '100%';
      mascot.style.translate = wall ? '0 -46%' : '0 -25%';
      cat.style.transform = '';
      if (wall) naiwa.bellyLaugh();
      save.hidden = false;
      if (experiment.contains(previousFocus) &&
          (document.activeElement === previousFocus || document.activeElement === document.body)) {
        save.focus({ preventScroll: true });
      }
      status.textContent = wall ? 'Choose Save me to rescue Naiwa and rebuild the wall.'
        : 'Choose Save me to rescue the cat and rebuild the bridge.';
    });
  }

  function rebuild(done) {
    const end = begin('rebuilding');
    status.textContent = 'Rebuilding at 40% material.';
    animate(.95, time => {
      const p = time / .95;
      const y = mix(end.landing, end.y, p) - 4 * p * (1 - p) * (end.wall ? .56 : 1);
      pose('jump', mix(.5, end.x, p), y, 12 * Math.sin(2 * Math.PI * p), p);
      beam.style.clipPath = 'inset(' + 100 * (1 - clamp(p / .8)) + '% 0 0)';
    }, () => {
      clear();
      done();
    });
  }

  return { clear, collapse, rebuild };
}
