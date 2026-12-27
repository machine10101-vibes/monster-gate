import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { allFaces, facePrint } from '../scripts/face-print.mjs';
import { FACES } from '../src/ui/monsterFaces.data.js';
import { faceUrl, paintMonsterPortrait } from '../src/ui/hunterPortrait.js';

const dir = new URL('../public/faces/', import.meta.url);
const types = await allFaces();

test('everybody the Group Finder shows a face of has a picture ready', () => {
  assert.deepEqual(Object.keys(FACES).sort(), types, 'run node scripts/monster-faces.mjs');
  assert.deepEqual(readdirSync(dir).sort(), types.map((t) => `${t}.webp`).sort(), 'run node scripts/monster-faces.mjs');
  for (const t of types) assert.ok(statSync(new URL(`${t}.webp`, dir)).size > 400, `${t}: an empty picture`);
});

test('a face is a picture, and its model is not built for it', () => {
  const made = [];
  globalThis.document = { createElement: (tag) => { made.push(tag); return { tag }; } };
  try {
    const box = { dataset: {}, replaceChildren(...c) { this.children = c; for (const x of c) x.parentNode = this; } };
    paintMonsterPortrait(box, 'yetiking');
    assert.deepEqual(made, ['img']);
    assert.equal(box.children[0].src, `/faces/yetiking.webp?v=${FACES.yetiking}`);
    assert.equal(faceUrl('nobody'), null);
    assert.equal(faceUrl('constructor'), null);
    // No picture to be had, and none can be drawn here either: the box goes, as before.
    box.children[0].onerror();
    assert.equal(box.hidden, true);
  } finally { delete globalThis.document; }
  assert.ok(existsSync(new URL('yetiking.webp', dir)));
});

// The other half is in monster-faces-2.test.js: every model is built here, and the two run side by side.
test('the pictures are of the models as they are now, first half', () => {
  const old = types.filter((t, i) => i % 2 === 0 && facePrint(t) !== FACES[t]);
  assert.deepEqual(old, [], 'these models have changed: run node scripts/monster-faces.mjs and look at the pictures');
});
