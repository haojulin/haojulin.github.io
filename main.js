(() => {
  const experiment = document.querySelector('.experiment');
  const buttons = experiment.querySelectorAll('[data-mode]');
  const beam = document.querySelector('#beam');
  const mascot = document.querySelector('#mascot');
  const bubble = document.querySelector('#bubble');
  const position = document.querySelector('#position');
  const material = document.querySelector('#material');
  const volume = document.querySelector('#volume');
  const save = document.querySelector('#save');
  const dialog = document.querySelector('#explanation');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = beam.getContext('2d');
  const iterations = 50;
  const positions = { wall: designs.wall.start, bridge: designs.bridge.start };
  const initialLayouts = {};
  const naiwa = createNaiwa(mascot.querySelector('#naiwa'), reducedMotion);
  const climber = createClimber(mascot, reducedMotion, naiwa);
  const rescue = createRescue({ experiment, beam, mascot, naiwa, save, paintWall, reducedMotion });
  let hasLayout = false;
  let mode, width, height, scale, margin, w, h, inside;
  let frame, messageTimer;

  function selectMode(next) {
    if (next === mode || experiment.dataset.phase) return;
    mode = experiment.dataset.design = next;
    const wall = mode === 'wall';
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.mode === mode);
    const design = designs[mode];
    width = design.width;
    height = design.height;
    scale = wall ? 5 : 3;
    margin = wall ? 14 : 0;
    w = width * scale;
    h = height * scale;
    inside = new Uint8Array(w * h);
    hasLayout = false;
    beam.width = w + (wall ? (margin + 2) * scale : 0);
    beam.height = h;
    beam.setAttribute('aria-label', wall ? 'Supports behind the climbing wall' : 'A simply supported bridge');
    position.min = design.min;
    position.max = design.max;
    position.value = positions[mode];
    position.setAttribute('aria-label', wall ? 'Naiwa’s climbing hold' : 'Cat position across the bridge');
    position.setAttribute('aria-orientation', wall ? 'vertical' : 'horizontal');
    clearMessage();
    optimize(true);
  }

  // A fixed orange panel covers the stair-stepped boundary of the square mesh.
  function paintWall(target = ctx) {
    function block(x, y, dx, dy, color) {
      target.fillStyle = color;
      target.fillRect(Math.round(x), Math.round(y), dx, dy);
    }
    const edge = '#26283c';
    const offset = margin * scale;
    for (let y = 0; y < h; y++) {
      const x = offset + Math.floor(y / 2);
      block(x - 3, y, 17, 1, edge);
      if (y < 2 || y >= h - 2) continue;
      block(x - 1, y, 13, 1, '#c96730');
      block(x - 1, y, 10, 1, '#ff9d38');
      block(x - 1, y, 2, 1, '#ffdf90');
      if (y % 40 === 0) block(x, y, 12, 1, '#92482d');
      if (y % 20 === 8) block(x + 6, y, 2, 2, '#874825');
    }
    const colors = ['#ef607c', '#5fdfbb', '#ffda56', '#b797ff'];
    for (let i = 1; i <= designs.wall.max; i++) {
      const hold = designs.wall.load(i);
      const x = offset + hold.x * scale, y = hold.y * scale;
      block(x - 10, y - 4, 11, 8, edge);
      block(x - 12, y - 2, 15, 5, edge);
      block(x - 9, y - 3, 9, 6, colors[(i - 1) % colors.length]);
      block(x - 11, y - 1, 12, 3, colors[(i - 1) % colors.length]);
      block(x - 9, y - 3, 6, 1, '#fff9dd');
      block(x - 4, y - 1, 2, 2, edge);
    }
  }

  // Sample the density field at pixel centers, then light the exposed edges.
  function paint(density, fraction) {
    // Very light designs may have no cells above the usual display threshold.
    const threshold = Math.min(.4, fraction * 1.6);
    const cell = (x, y) => density[Math.max(0, Math.min(height - 1, y)) * width
      + Math.max(0, Math.min(width - 1, x))];
    for (let y = 0; y < h; y++) {
      const v = (y + .5) / scale - .5, j = Math.floor(v), b = v - j;
      for (let x = 0; x < w; x++) {
        const u = (x + .5) / scale - .5, i = Math.floor(u), a = u - i;
        const top = cell(i, j) * (1 - a) + cell(i + 1, j) * a;
        const bottom = cell(i, j + 1) * (1 - a) + cell(i + 1, j + 1) * a;
        inside[y * w + x] = (1 - b) * top + b * bottom >= threshold;
      }
    }
    ctx.clearRect(0, 0, beam.width, h);
    for (let i = 0; i < inside.length; i++) {
      if (!inside[i]) continue;
      const x = i % w, y = Math.floor(i / w);
      let color = (x + y) % 9 < 2 ? '#3e92eb' : '#3988e9';
      if (!x || x === w - 1 || !inside[i-1] || !inside[i+1] || !inside[i-w] || !inside[i+w]) {
        color = '#192f56';
      } else if (!inside[i-w*2] || x < 2 || !inside[i-2]) {
        color = '#b3eeff';
      } else if (!inside[i+w*3] || x > w - 3 || !inside[i+2]) {
        color = '#2354af';
      } else if (!inside[i-w*3]) {
        color = '#6dcbff';
      } else if (x % 13 === 5 && y % 10 === 5) {
        color = '#96d9fa';
      }
      ctx.fillStyle = color;
      ctx.fillRect(x + margin * scale, y, 1, 1);
    }
    if (mode === 'wall') paintWall();
    hasLayout = true;
  }

  function clearMessage() {
    clearTimeout(messageTimer);
    bubble.textContent = 'Drag me!';
  }

  function say(text = mode === 'wall' ? 'Up we go!' : 'Meow!') {
    clearMessage();
    bubble.textContent = text;
    messageTimer = setTimeout(clearMessage, 1600);
  }

  function optimize(first = false) {
    if (experiment.dataset.phase) return;
    cancelAnimationFrame(frame);
    const current = positions[mode] = position.valueAsNumber;
    const budget = material.valueAsNumber;
    const wall = mode === 'wall';
    if (wall) {
      if (budget) climber.move(current, margin, first);
      else climber.stop();
    } else {
      climber.stop();
      mascot.classList.remove('summit', 'beside-slope');
      mascot.style.left = current / width * 100 + '%';
      mascot.style.top = '';
    }
    position.setAttribute('aria-valuetext', wall ? 'Hold ' + current + ' of ' + position.max
      : Math.round(current / width * 100) + '% across the bridge');
    volume.value = budget + '%';
    material.setAttribute('aria-valuetext', volume.value);
    const fill = (budget - material.min) / (material.max - material.min);
    material.style.setProperty('--fill', fill * 100 + '%');
    const fraction = budget / 100;
    const initial = current === designs[mode].start && material.value === material.defaultValue;
    if (!budget) {
      clearMessage();
      // The slider can reach zero before the first frame has been drawn.
      if (!hasLayout) {
        const seed = createModel(mode, current, +material.defaultValue / 100);
        for (let i = 0; i < 6; i++) seed.step();
        paint(seed.density, +material.defaultValue / 100);
      }
      rescue.collapse();
      hasLayout = false;
      return;
    }
    if (initial && initialLayouts[mode]) {
      paint(initialLayouts[mode], fraction);
      if (!first) say();
      return;
    }
    const model = createModel(mode, current, fraction);
    if (budget === 100) {
      paint(model.density, fraction);
      say('Solid!');
      return;
    }
    if (first && wall) paintWall();
    if (!first) say('Solving…');
    // Keep the last structure visible while a fast slider drag restarts the solver.
    const firstPaint = hasLayout ? 6 : 1;
    let iteration = 0;
    function tick() {
      model.step();
      iteration++;
      if (iteration === iterations && initial) initialLayouts[mode] = model.density;
      if (iteration === iterations || (!reducedMotion.matches && iteration >= firstPaint
        && (iteration < 12 || iteration % 3 === 0))) {
        paint(model.density, fraction);
      }
      if (iteration < iterations) frame = requestAnimationFrame(tick);
      else if (!first) say();
    }
    frame = requestAnimationFrame(tick);
  }

  // Move vertically between holds, horizontally along the bridge. Keep the
  // initial grip offset so the mascot stays under the pointer.
  const scene = beam.parentElement;
  let offset = 0;
  function pointerPosition(event) {
    const rect = beam.getBoundingClientRect();
    if (mode === 'bridge') return width * (event.clientX - rect.left) / rect.width;
    const y = height * (event.clientY - rect.top) / rect.height;
    const first = designs.wall.load(1).y;
    return 1 + (first - y) / (first - designs.wall.load(2).y);
  }
  function move(event) {
    if (position.disabled) return;
    const next = Math.round(pointerPosition(event) + offset);
    const value = Math.max(+position.min, Math.min(+position.max, next));
    if (position.valueAsNumber === value) return;
    position.value = value;
    optimize();
  }
  scene.addEventListener('pointerdown', event => {
    if (position.disabled || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    scene.setPointerCapture(event.pointerId);
    const box = mascot.getBoundingClientRect();
    // Let taps on the next grip count even when a foot overlaps it.
    const grabbed = event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom
      && (mode !== 'wall' || event.clientX < box.left + .56 * box.width
        || Math.abs(pointerPosition(event) - position.valueAsNumber) < .83);
    offset = grabbed ? position.valueAsNumber - pointerPosition(event) : 0;
    say();
    move(event);
  });
  for (const type of ['pointermove', 'pointerup']) {
    scene.addEventListener(type, event => {
      if (scene.hasPointerCapture(event.pointerId)) move(event);
    });
  }
  buttons.forEach(b => b.addEventListener('click', () => selectMode(b.dataset.mode)));
  position.addEventListener('input', () => optimize());
  material.addEventListener('input', () => optimize());
  function reset(first = false) {
    position.value = designs[mode].start;
    material.value = material.defaultValue;
    optimize(first);
  }
  document.querySelector('#reset').addEventListener('click', () => {
    if (!experiment.dataset.phase) reset();
  });
  save.addEventListener('click', () => {
    if (experiment.dataset.phase !== 'waiting') return;
    const returnFocus = document.activeElement === save;
    rescue.clear();
    ctx.clearRect(0, 0, beam.width, h);
    reset(true);
    rescue.rebuild(() => {
      if (mode === 'wall') climber.move(positions.wall, margin, true);
      say('Thanks!');
      if (returnFocus && (document.activeElement === save || document.activeElement === document.body)) {
        material.focus({ preventScroll: true });
      }
    });
  });
  document.querySelector('#help').addEventListener('click', () => dialog.showModal());
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  selectMode(experiment.dataset.design);
})();
