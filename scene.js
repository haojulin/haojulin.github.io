// A low-resolution canvas keeps the landscape aligned to both structures.
(() => {
  const sky = document.querySelector('.sky');
  const canvas = document.querySelector('#landscape');
  const beam = document.querySelector('#beam');
  const ctx = canvas.getContext('2d');

  function draw() {
    const bounds = sky.getBoundingClientRect();
    const span = beam.getBoundingClientRect();
    const wall = beam.closest('.experiment').dataset.design === 'wall';
    const mobile = bounds.width <= 800;
    const pixel = mobile ? 2.3 : 3;
    const w = canvas.width = Math.round(bounds.width / pixel);
    const h = canvas.height = Math.round(bounds.height / pixel);
    const ground = Math.round((span.bottom - bounds.top) * h / bounds.height);
    const left = Math.round((span.left - bounds.left) * w / bounds.width);
    const right = Math.round((span.right - bounds.left) * w / bounds.width);
    const gap = right - left;
    let seed = 941;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const pick = array => array[Math.floor(random() * array.length)];
    function rect(x, y, width, height, fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
    }
    function oval(x, y, rx, ry, color) {
      for (let i = -ry; i <= ry; i++) {
        const half = Math.round(rx * Math.sqrt(1 - (i / (ry + .15)) ** 2));
        rect(x - half, y + i, half * 2 + 1, 1, color);
      }
    }
    function cloud(x, y, size) {
      const puffs = [[-23, 0, 7, 3], [-15, -5, 7, 7], [-4, -8, 10, 11],
                     [9, -4, 6, 8], [17, -1, 6, 5], [24, 1, 6, 2]];
      for (const [offset, color] of [[2, '#c3e4f7'], [0, '#e7f6ff'], [-3, '#fffefa']]) {
        for (const [a, b, rx, ry] of puffs) {
          oval(x + a * size, y + (b + offset) * size, Math.round(rx * size), Math.round(ry * size), color);
        }
        rect(x - 28 * size, y + offset * size, size * 56, size * 4, color);
      }
      rect(x - 35 * size, y, 12 * size, 2 * size, '#fffefa');
      rect(x + 17 * size, y + 1, 18 * size, 1, '#fffefa');
      rect(x + 37 * size, y + 1, 3 * size, 1, '#fffefa');
    }
    function bird(x, y) {
      for (const d of [-1, 1]) {
        rect(x + d * 3, y, 2, 1, '#3a698b');
        rect(x + d, y + 1, 2, 1, '#3a698b');
      }
      rect(x, y + 2, 2, 1, '#3a698b');
    }
    if (mobile) {
      cloud(-6, 65, .65);
      cloud(w + 5, 94, .68);
      cloud(.1 * w, ground - gap * .34 - 13, .61);
      cloud(.95 * w, ground - gap * .35 - 28, .58);
    } else {
      cloud(-18, h * .29, .87);
      cloud(w * .41, h * .215, .91);
      cloud(w * .94, h * .32, 1.26);
      cloud(w * .54, h * .5, .64);
      cloud(w * .80, h * .21, .45);
      bird(left + gap * .08, h * .31);
      bird(left + gap * .08 + 13, h * .31 - 7);
      bird(right - gap * .065, h * .43);
    }

    // Several ridgelines recede behind the river. Leave the text area unobstructed.
    const ridge = (x, layer) => {
      const a = Math.sin(.057 * x + 3.1 * layer), b = Math.cos(.116 * x - layer * 6.8);
      const c = Math.sin(.36 * x + .75 * layer);
      const depth = 1 - Math.min(1, Math.abs(x - left - gap / 2) / (gap * .5));
      const height = [25, 15, 9][layer] + (6 * a + 2.5 * b + 1.5 * c) / (1 + layer * .4);
      return ground - height * (1 - depth * .77);
    };
    function peak(x, size) {
      for (let i = -size; i <= size; i++) {
        const t = Math.abs(i) / size;
        const rise = Math.round(size * (.87 - .81 * t) + Math.sin(.4 * i) + random());
        const y = ground - rise;
        const shade = i > 0 ? '#97c9ec' : '#b0daf4';
        rect(x + i, y, 1, rise, shade);
        const cap = .29 - t * .8 + .08 * Math.sin(i * .62) + .05 * Math.cos(i * .26);
        if (cap > 0) rect(x + i, y, 1, Math.ceil(size * cap), i > 0 ? '#def3ff' : '#fffefa');
        if (i > 0 && i % 4 < 2) rect(x + i, y + rise * .5, 1, rise * .4, '#9dd1f1');
      }
    }
    if (!mobile) {
      peak(-2, 60);
      peak(left - 9, Math.min(59, Math.round(gap * .34)));
      peak(left + 14, 40);
      peak(right + 10, 62);
      peak(right - 20, 44);
    } else {
      peak(1, 44);
      peak(w - 3, 43);
    }
    for (const layer of [0, 1, 2]) {
      for (let x = 0; x < w; x++) {
        const y = Math.round(ridge(x, layer));
        const base = ['#96c9e5', '#78c1c8', '#51aaa5'][layer];
        rect(x, y, 1, ground - y + 3, base);
        if (layer && random() < .32) {
          const height = 1 + Math.floor(random() * 4);
          rect(x, y - height, 1, height, base);
          rect(x - 1, y - height + 2, 3, height, base);
        }
      }
    }
    function pine(x, y, height) {
      const dark = '#207778', mid = '#319980', bright = '#65ba7c';
      rect(x - 1, y - height * .45, 3, height * .45, '#675b53');
      for (let tier = 3; tier >= 0; tier--) {
        const top = y - height + tier * height * .16;
        const rows = Math.round(height * (.24 + tier * .045));
        for (let j = 0; j < rows; j++) {
          const radius = Math.floor(j * .54);
          rect(x - radius, top + j, 1 + 2 * radius, 1, dark);
          if (j < rows - 1) {
            rect(x - radius, top + j, radius + Math.round(j * .16) + 1, 1, mid);
            rect(x - radius, top + j, Math.round(radius * random() * .7 + 1), 1, bright);
          }
        }
      }
    }
    function shrub(x, y, size) {
      for (let i = 0; i < 6; i++) {
        const r = Math.ceil(size * (.3 + .65 * random()));
        const dx = x + (random() - .5) * size * 2.4;
        oval(dx, y, r, r, '#278779');
        oval(dx, y - 2, r - 1, r - 1, '#5fba6a');
        rect(dx - 1, y - r - 1, 3, 1, '#a2d75d');
      }
    }
    function island(start, end) {
      for (let x = start; x < end; x += 6 + Math.floor(random() * 15)) {
        if (x > start + 5 && x < end - 8) pine(x, ground, 9 + Math.floor(random() * 13));
      }
      if (end - start > 56) {
        pine(start + 5, ground, 33);
        pine(start + 18, ground, 24);
        pine(end - 17, ground, 32);
        pine(end - 26, ground, 20);
      }
      for (let x = start + 5; x < end - 4; x += 6 + Math.floor(random() * 11)) {
        shrub(x, ground, Math.ceil(3 + random() * 6));
      }
      rect(start, ground, end - start, h - ground, '#99654b');
      for (let y = ground + 4; y < h; y += 6) {
        for (let x = start; x < end;) {
          const len = Math.min(end - x, Math.round(4 + random() * 11));
          const rock = pick(['#bf8051', '#c28955', '#d99b66', '#ce8c54']);
          rect(x, y, len, 5, rock);
          rect(x + 1, y, len - 1, 1, '#e9a96a');
          rect(x + len - 1, y + 2, 1, 4, '#a86d49');
          rect(x, y + 5, len - 2, 1, rock);
          if (len > 6) rect(x + 2, y + 2, 2, 1, '#ad714b');
          x += len;
        }
      }
      rect(start, ground, end - start, 6, '#39834d');
      rect(start, ground, end - start, 4, '#74bc42');
      rect(start, ground, end - start, 2, '#b7e75d');
      for (let x = start; x < end - 2; x += 2) {
        rect(x, ground + 3, 2, Math.round(random() * 5), '#39834d');
        rect(x, ground + 2, 2, Math.round(random() * 4), '#74bc42');
        if (random() < .4) rect(x, ground - 1, 1, 2, '#a3dc51');
        if (random() < .16 && x > start + 2 && x < end - 4) {
          const color = pick(['#fffdf2', '#ffd454', '#ff855a']);
          rect(x, ground - 3, 1, 4, '#478744');
          rect(x, ground - 5, 1, 3, color);
          rect(x - 1, ground - 4, 3, 1, color);
          rect(x, ground - 4, 1, 1, '#ffb226');
        }
      }
    }
    if (wall) {
      island(0, w);
    } else {
      rect(left, ground, gap, h - ground, '#54b4dc');
      rect(left, ground, gap, 7, '#81d9ed');
      rect(left, ground, gap, 1, '#efffff');
      for (let i = 0; i < gap * 1.2; i++) {
        rect(left + random() * (gap - 3), ground + random() * (h - ground), 1 + random() * 7, 1,
          pick(['#a3eaf2', '#6bcbe7', '#4497d2', '#dcffff']));
      }
      island(0, left + 2);
      island(right - 2, w);
    }
    const supports = wall ? [left + gap / 2, right - gap * 2 / 64] : [left, right];
    for (const x of supports) {
      rect(x - 5, ground, 10, 5, '#203956');
      rect(x - 4, ground + 1, 8, 3, '#9eb2bc');
      rect(x - 4, ground + 1, 8, 1, '#eaf3ed');
    }
  }
  const observer = new ResizeObserver(draw);
  observer.observe(sky);
  observer.observe(beam);
  draw();
})();
