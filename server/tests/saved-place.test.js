import test from 'node:test';
import assert from 'node:assert/strict';
import { persistStateFromSession, spawnPoseFromRow, zoneAt } from '../content.js';
import { WORLD_MAX, WORLD_MAX_X, WORLD_MIN, WORLD_MIN_Z } from '../protocol.js';
import { WORLD_BOUNDS, blankState, sanitizeState } from '../persistence/schema.js';
import { CAS_DENS } from '../../src/data/casindoraDens.js';

/** Where a hunter comes back who left World 1 at (x, z), through the same steps their save takes. */
const comeBack = (x, z, zone) => {
  const state = persistStateFromSession({ x, y: 3, z, yaw: 1, zone, hp: 50, name: 'Mira' });
  return spawnPoseFromRow({ name: 'Mira', state: sanitizeState({ ...blankState('Mira'), ...state }) });
};

test('a saved place reaches as far as World 1 lets a hunter walk', () => {
  assert.deepEqual([WORLD_BOUNDS.minX, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxX, WORLD_BOUNDS.maxZ], [WORLD_MIN, WORLD_MIN_Z, WORLD_MAX_X, WORLD_MAX]);
  for (const [key, den] of Object.entries(CAS_DENS)) assert.ok(den.ox + den.w <= WORLD_MAX_X && den.oz + den.d <= WORLD_MAX, `${key} lies inside it`);
});

test('a hunter who leaves inside an instance comes back where they stood', () => {
  for (const [key, den] of Object.entries(CAS_DENS)) {
    const x = den.ox + den.spawn.x, z = den.oz + den.spawn.z - 6;
    const p = comeBack(x, z, 'cave');
    assert.deepEqual([p.x, p.z, p.zone], [x, z, 'cave'], key);
  }
});

test('a hunter saved off the map, as inside a Casindora instance was before, comes back at its entrance', () => {
  for (const key of ['blackrock', 'titanfold', 'emberdeep', 'hellmaw', 'riddletomb', 'hollowmere', 'loomdeep']) {
    const den = CAS_DENS[key], x = den.ox + 40;
    assert.notEqual(zoneAt(x, 900), 'cave', `${key}: nothing stands there`);
    const p = spawnPoseFromRow({ name: 'Mira', state: { hunter: { x, y: 3, z: 900, realm: 'cave' } } }, { zone: 'cave' });
    assert.deepEqual([p.x, p.z, p.zone], [den.ox + den.spawn.x, den.oz + den.spawn.z, 'cave'], key);
  }
  const lost = spawnPoseFromRow({ name: 'Mira', state: { hunter: { x: 2450, y: 3, z: 900, realm: 'cave' } } }, { zone: 'cave' });
  assert.deepEqual([lost.x, lost.z, lost.zone], [72, 72.5, 'Oakhollow'], 'with no instance in line, in Oakhollow');
});
