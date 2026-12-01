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
  const loop = mainSrc.match(/for \(const m of this\.monsters\) \{\s*this\.shakeFrom = m;\s*this\.audio\.quiet = [^;]+;\s*try \{\s*m\.update\(dt\);[\s\S]{0,200}?\} finally \{\s*this\.shakeFrom = null;/);
  assert.ok(loop, 'the source is set around each monster update and always cleared');
});

test('monster sounds play only during the hunt and near the hunter', async () => {
  const { monsterAudible, SOUND_RANGE } = await import('../src/engine/shakeFalloff.js');
  const hunter = { pos: { x: 0, z: 0 } };
  assert.equal(monsterAudible(false, hunter, 1, 1), false, 'nothing behind the login and character screens');
  assert.equal(monsterAudible(true, null, 1, 1), false);
  assert.equal(monsterAudible(true, hunter, 10, 0), true);
  assert.equal(monsterAudible(true, hunter, SOUND_RANGE + 1, 0), false, 'a far-off sandworm fight is silent');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /this\.audio\.quiet = !monsterAudible\(this\.started, this\.player, m\.x, m\.z\);\s*try \{\s*m\.update\(dt\);/);
  assert.match(main, /finally \{\s*this\.shakeFrom = null;\s*this\.audio\.quiet = false;/);
  const audio = readFileSync(new URL('../src/engine/audio.js', import.meta.url), 'utf8');
  assert.equal((audio.match(/if \(!this\.ctx \|\| !this\.enabled \|\| this\.quiet\) return;/g) || []).length, 2, 'tone and noise honour it');
});
