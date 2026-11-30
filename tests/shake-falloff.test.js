import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { SHAKE_FULL, SHAKE_NONE, shakeFalloff } from '../src/engine/shakeFalloff.js';

const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('a monster near the hunter shakes the screen at full strength', () => {
  assert.equal(shakeFalloff(0), 1);
  assert.equal(shakeFalloff(8), 1);
  assert.equal(shakeFalloff(SHAKE_FULL), 1);
});

test('the shake fades smoothly and is gone at a distance', () => {
  let last = 1;
  for (let d = SHAKE_FULL; d <= SHAKE_NONE; d += 1) {
    const f = shakeFalloff(d);
    assert.ok(f <= last + 1e-9, `no rise at ${d}`);
    assert.ok(f >= 0 && f <= 1);
    last = f;
  }
  assert.equal(shakeFalloff(SHAKE_NONE), 0);
  assert.equal(shakeFalloff(400), 0);
  assert.ok(Math.abs(shakeFalloff((SHAKE_FULL + SHAKE_NONE) / 2) - 0.5) < 1e-9);
});

test('a bad distance never turns a shake into NaN', () => {
  assert.equal(shakeFalloff(NaN), 1);
});

test('only monster updates are attenuated; the hunter\'s own shakes are not', () => {
  assert.match(mainSrc, /shake\(a\) \{[^}]*const src = this\.shakeFrom;[^}]*a \*= shakeFalloff\(/s, 'shake scales by distance when a monster is the source');
  const loop = mainSrc.match(/for \(const m of this\.monsters\) \{\s*this\.shakeFrom = m;\s*try \{\s*m\.update\(dt\);[\s\S]{0,200}?\} finally \{\s*this\.shakeFrom = null;/);
  assert.ok(loop, 'the source is set around each monster update and always cleared');
});
