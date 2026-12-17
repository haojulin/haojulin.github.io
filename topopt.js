// JavaScript implementation for this demo. SIMP and optimality criteria reference:
// Andreassen et al. (2011), https://doi.org/10.1007/s00158-010-0594-7
const designs = {
  bridge: {
    width: 90, height: 28, min: 12, max: 78, start: 45,
    load: position => ({ x: position, y: 0 })
  },
  wall: {
    width: 48, height: 36, min: 1, max: 8, start: 6,
    // Eight holds along a 1:2 overhang, numbered from the ground up.
    load: hold => ({ x: 17 - 2 * hold, y: 34 - 4 * hold })
  }
};

// Degrees of freedom are ordered by column so the stiffness matrix has a narrow band.
function createModel(kind, position, fraction) {
  if (!(fraction > 0 && fraction <= 1)) {
    throw new RangeError('The solver needs a material fraction in (0, 1].');
  }
  const {width, height, load: pointAt} = designs[kind];
  const wall = kind === 'wall';
  const stride = 2 * (height + 1);
  const n = stride * (width + 1);
  const band = stride + 4;
  const stiffness = new Float64Array(n * band);
  const u = new Float64Array(n);
  const local = [0, 1, 2, 3, stride, stride + 1, stride + 2, stride + 3];
  const toe = (wall ? height / 2 : 0) * stride + 2 * height;
  const fixed = [toe, toe + 1, n - 1];
  if (wall) fixed.push(n - 2); // The rear anchor also resists horizontal motion.
  const point = pointAt(position);
  const load = point.x * stride + 2 * point.y + 1;
  const count = width * height;
  const density = new Float64Array(count).fill(fraction);
  const energy = new Float64Array(count);
  const update = new Float64Array(count);
  const origin = new Int32Array(count);
  const variable = new Uint8Array(count);
  let freeCount = 0;
  for (let e = 0; e < count; e++) {
    const x = e % width, y = Math.floor(e / width);
    origin[e] = x * stride + 2 * y;
    // Leave air in front of the panel and retain a solid two-element skin.
    const front = Math.floor(y / 2);
    if (wall && x < front) density[e] = 0;
    else if (wall && x < front + 2) density[e] = 1;
    else {
      variable[e] = 1;
      freeCount++;
    }
  }

  // Plane stress, unit square Q4 element. Integrate BᵀDB at four Gauss points.
  const nu = 0.3;
  const ke = new Float64Array(64);
  const gauss = [-1 / Math.sqrt(3), 1 / Math.sqrt(3)];
  for (const r of gauss) {
    for (const s of gauss) {
      const B = [];
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          const dx = x * (1 + y * s) / 2;
          const dy = y * (1 + x * r) / 2;
          B.push([dx, 0, dy], [0, dy, dx]);
        }
      }
      B.forEach(([x, y, z], i) => B.forEach(([a, b, c], j) => {
        ke[8 * i + j] += (x * (a + nu * b) + y * (b + nu * a)
          + z * c * (1 - nu) / 2) / (4 * (1 - nu * nu));
      }));
    }
  }

  function solve() {
    stiffness.fill(0);
    for (let e = 0; e < count; e++) {
      if (density[e] === 0) continue;
      const modulus = 1e-6 + (1 - 1e-6) * density[e] ** 3;
      for (let i = 0; i < 8; i++) {
        const row = (origin[e] + local[i]) * band - local[i];
        for (let j = i; j < 8; j++) {
          stiffness[row + local[j]] += modulus * ke[i * 8 + j];
        }
      }
    }
    // Nodes in the air have no incident elements. Give those unused DOFs
    // a unit diagonal so they do not enter the physical system.
    if (wall) {
      for (let i = 0; i < n; i++) {
        if (stiffness[i * band] === 0) stiffness[i * band] = 1;
      }
    }
    for (const dof of fixed) {
      const start = dof * band;
      stiffness.fill(0, start, start + band);
      for (let j = 1; j <= Math.min(band - 1, dof); j++) {
        stiffness[start - j * (band - 1)] = 0;
      }
      stiffness[start] = 1;
    }
    u.fill(0);
    u[load] = 1;
    // In-place banded Cholesky with forward and back substitution.
    for (let i = 0; i < n; i++) {
      const row = i * band;
      const end = Math.min(n - i, band);
      const inv = 1 / Math.sqrt(stiffness[row]);
      stiffness[row] = inv;
      u[i] *= inv;
      for (let j = 1; j < end; j++) stiffness[row + j] *= inv;
      for (let j = 1; j < end; j++) {
        const v = stiffness[row + j];
        if (v === 0) continue;
        u[i + j] -= v * u[i];
        const offset = row + j * (band - 1);
        for (let k = j; k < end; k++) {
          stiffness[offset + k] -= v * stiffness[row + k];
        }
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      const row = i * band;
      let v = u[i];
      for (let j = 1; j < Math.min(n - i, band); j++) {
        v -= stiffness[row + j] * u[i + j];
      }
      u[i] = v * stiffness[row];
    }
  }

  function step() {
    solve();
    // At full volume there is only one feasible layout.
    if (fraction === 1) return u[load];
    for (let e = 0; e < count; e++) {
      if (!variable[e]) continue;
      let strain = 0;
      for (let i = 0; i < 8; i++) {
        let force = 0;
        for (let j = 0; j < 8; j++) {
          force += ke[i * 8 + j] * u[origin[e] + local[j]];
        }
        strain += force * u[origin[e] + local[i]];
      }
      energy[e] = Math.max(0, strain) * density[e] ** 3;
    }
    // Sensitivity filter, radius 1.5 elements. The common factor cancels in bisection.
    let maxUpdate = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const e = y * width + x;
        if (!variable[e]) continue;
        let sum = 0, weights = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
            if (!variable[e + dy * width + dx]) continue;
            const w = 1.5 - Math.sqrt(dx * dx + dy * dy);
            sum += w * energy[e + dy * width + dx];
            weights += w;
          }
        }
        update[e] = Math.sqrt(sum * density[e] / weights);
        maxUpdate = Math.max(maxUpdate, update[e]);
      }
    }
    // Optimality criteria update with a move limit and a fixed material budget.
    let lo = 0, hi = maxUpdate / fraction;
    for (let pass = 0; pass < 28; pass++) {
      const mid = (lo + hi) / 2;
      let used = 0;
      for (let e = 0; e < count; e++) {
        if (!variable[e]) continue;
        const next = Math.max(0.001, density[e] - 0.2,
          Math.min(1, density[e] + 0.2, update[e] / mid));
        used += next;
        if (pass === 27) density[e] = next;
      }
      if (used > fraction * freeCount) lo = mid;
      else hi = mid;
    }
    return u[load];
  }
  return { density, variable, step };
}

if (typeof module !== "undefined") module.exports = { createModel, designs };
