const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createModel, designs } = require('../topopt.js');

function optimize(kind, position, budget) {
  const model = createModel(kind, position, budget);
  const { variable, density } = model;
  const count = variable.reduce((total, v) => total + v);
  let initial, compliance;
  for (let i = 0; i < 50; i++) {
    compliance = model.step();
    if (i === 0) initial = compliance;
    assert.ok(Number.isFinite(compliance) && compliance > 0);
    const mean = density.reduce((total, v, index) => total + v * variable[index], 0) / count;
    assert.ok(Math.abs(mean - budget) < 1e-6);
  }
  assert.ok(compliance < initial);
  return { compliance, density };
}

test('mirrored cat positions have equal bridge compliance', () => {
  const left = optimize('bridge', 12, .25);
  const right = optimize('bridge', 78, .25);
  assert.ok(Math.abs(left.compliance - right.compliance) < 1e-6);
});

test('a centered load deflects less as the material budget increases', () => {
  const baseline = optimize('bridge', 45, .40);
  assert.ok(optimize('bridge', 45, .25).compliance > baseline.compliance);
  assert.ok(optimize('bridge', 45, .60).compliance < baseline.compliance);
});

for (const kind of ['bridge', 'wall']) {
  test(kind + ' supports a 1% budget and excludes zero from the static solve', () => {
    const position = designs[kind].start;
    assert.throws(() => createModel(kind, position, 0), RangeError);
    const light = optimize(kind, position, .01);
    assert.ok(light.density.every(value => value >= 0 && value <= 1));
  });

  test(kind + ' at 100% fills all available space and is stiffer than at 99%', () => {
    const position = designs[kind].start;
    const solid = createModel(kind, position, 1);
    const compliance = solid.step();
    assert.ok(compliance > 0 && compliance < optimize(kind, position, .99).compliance);
    assert.ok(solid.density.every((v, i) => !solid.variable[i] || v === 1));
  });
}

test('all eight holds change the backing without changing the panel or filling air', () => {
  const { width, height, min, max, load } = designs.wall;
  let last;
  for (let hold = min; hold <= max; hold++) {
    const { density } = optimize('wall', hold, .4);
    const { x, y } = load(hold);
    assert.equal(x, y / 2);
    for (let row = 0; row < height; row++) {
      const front = Math.floor(row / 2);
      for (let col = 0; col < front + 2; col++) {
        assert.equal(density[row * width + col], col < front ? 0 : 1);
      }
    }
    if (last) assert.ok(density.some((v, i) => Math.abs(v - last[i]) > .5));
    last = density;
  }
});
