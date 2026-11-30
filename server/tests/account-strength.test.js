import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../world.js';

function worldWithRoster(roster) {
  const social = {
    features: [],
    parties: { partyOf: () => null, parties: new Map() },
    onZone() {}, onPose() {}, onLeave() {}, onHp() {},
  };
  return new World({ env: {}, social, persist: { adapter: { loadRoster: async () => roster } } });
}

test('damage strength comes from the account record when the World 1 row is behind', async () => {
  const world = worldWithRoster({ chars: [{ name: 'Machine', hunt: { xp: { strength: 59891 } } }] });
  const session = { name: 'Machine', userId: 'u1', strengthXp: 529 };
  await world.refreshAppearance(session);
  assert.equal(session.strengthXp, 59891);
});

test('account strength never lowers XP earned in World 1', async () => {
  const world = worldWithRoster({ chars: [{ name: 'Machine', hunt: { xp: { strength: 100 } } }] });
  const session = { name: 'machine', userId: 'u1', strengthXp: 900 };
  await world.refreshAppearance(session);
  assert.equal(session.strengthXp, 900);
});
