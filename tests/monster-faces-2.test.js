import assert from 'node:assert/strict';
import test from 'node:test';
import { allFaces, facePrint } from '../scripts/face-print.mjs';
import { FACES } from '../src/ui/monsterFaces.data.js';

test('the pictures are of the models as they are now, second half', async () => {
  const old = (await allFaces()).filter((t, i) => i % 2 === 1 && facePrint(t) !== FACES[t]);
  assert.deepEqual(old, [], 'these models have changed: run node scripts/monster-faces.mjs and look at the pictures');
});
