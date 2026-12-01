import test from 'node:test';
import assert from 'node:assert/strict';
import { staleSafe } from '../persistence/api.js';

test('a stale pose save does not overwrite a newer stored pose', () => {
  const stored = { hunter: { x: 50, z: 50, poseAt: 2000 } };
  const stale = { name: 'Alm', hunter: { x: 10, z: 10, poseAt: 1000 } };
  assert.deepEqual(staleSafe(stored, stale), { name: 'Alm' });
  const fresh = { hunter: { x: 60, z: 60, poseAt: 3000 } };
  assert.equal(staleSafe(stored, fresh), fresh);
  const legacy = { hunter: { rank: 2 } };
  assert.equal(staleSafe(stored, legacy), legacy, 'saves without poseAt are untouched');
  assert.equal(staleSafe({ hunter: { x: 1 } }, stale), stale, 'rows without poseAt accept the save');
});

test('a far-future poseAt is clamped so it cannot freeze later poses', async () => {
  const { sanitizeState } = await import('../persistence/schema.js');
  const out = sanitizeState({ hunter: { x: 1, z: 1, poseAt: 9e15 } });
  assert.ok(out.hunter.poseAt <= Date.now() + 60_000);
});
