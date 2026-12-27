import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bake } from '../src/engine/bakes.js';
import { order, painted } from '../src/engine/paintShop.js';
import { SHEET_PX } from '../src/engine/slate.js';
import { CLOUD_WRAP_S } from '../src/world/worldClock.js';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const N = SHEET_PX;

test('the clouds and the water come out the same for every player', () => {
  for (const kind of ['clouds', 'water']) {
    const a = bake({ kind });
    assert.equal(a.length, N * N * 4);
    assert.deepEqual(a, bake({ kind }));
  }
  for (const f of ['bakes', 'slate', 'groundPaint', 'dice']) {
    assert.doesNotMatch(src(`src/engine/${f}.js`), /Math\.random|Date\.now/);
    // The worker loads these: three would come with them.
    assert.doesNotMatch(src(`src/engine/${f}.js`), /from 'three'|voxel\.js/);
  }
});

test('a ray that strides over the open sky never strides over a cloud', () => {
  const c = bake({ kind: 'clouds' });
  const at = (x, z) => ((((z % N) + N) % N) * N + (((x % N) + N) % N)) * 4;
  let cloudy = 0;
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const k = at(x, z);
      const clear = c[k + 2];
      if (c[k] > 0) {
        cloudy++;
        assert.equal(clear, 0);
        assert.ok(c[k] <= 16, 'no cloud stands higher than a ray looks');
        assert.ok(c[k + 1] < c[k], 'every cloud has some thickness');
        continue;
      }
      assert.ok(clear > 0);
      if ((x * 7 + z * 13) % 11) continue;
      const r = Math.min(clear - 1, 12);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) assert.equal(c[at(x + i, z + j)], 0, `cloud ${i}, ${j} from ${x}, ${z}, said to be clear for ${clear}`);
    }
  }
  assert.ok(cloudy > N * N * 0.1 && cloudy < N * N * 0.4, `clouds over ${Math.round((cloudy / N / N) * 100)}% of the sky`);
});

test('the clouds are back where they began when their clock wraps', () => {
  const m = src('src/world/sky.js').match(/CLOUD_WIND = \[\((\d+) \* SHEET_PX\) \/ CLOUD_WRAP_S, SHEET_PX \/ CLOUD_WRAP_S\]/);
  assert.ok(m, 'whole plans in one round of the clock');
  assert.equal((((Number(m[1]) * N) / CLOUD_WRAP_S) * CLOUD_WRAP_S) % N, 0);
});

test('without a worker the painting is done on the spot, and the world waits for it with one', async () => {
  let got = null;
  order({ kind: 'clouds' }, (bytes) => { got = bytes; });
  assert.equal(got?.length, N * N * 4);
  await painted();
  assert.match(src('src/world/world.js'), /await painted\(\);\s*progress\(1,/);
});

test('a worker that fails or falls silent is replaced by painting here', async () => {
  const made = [];
  class Broken {
    constructor() { made.push(this); }
    postMessage() {}
    terminate() { this.gone = true; }
  }
  globalThis.Worker = Broken;
  try {
    const fresh = await import('../src/engine/paintShop.js?broken');
    let got = 0;
    fresh.order({ kind: 'clouds' }, () => { got++; });
    fresh.order({ kind: 'clouds' }, () => { got++; });
    assert.equal(got, 0, 'handed to the worker');
    const done = fresh.painted(300);
    await done;
    assert.equal(got, 2);
    assert.equal(made.length, 1);
    assert.ok(made[0].gone);
    fresh.order({ kind: 'clouds' }, () => { got++; });
    assert.equal(got, 3, 'and it is not asked again');
  } finally {
    delete globalThis.Worker;
  }
});
