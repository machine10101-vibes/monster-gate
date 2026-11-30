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
  assert.equal(session.accountStrengthXp, 59891);
  assert.equal(session.strengthXp, 529, 'the World 1 row value is not overwritten');
});

test('account strength never lowers XP earned in World 1', async () => {
  const world = worldWithRoster({ chars: [{ name: 'Machine', hunt: { xp: { strength: 100 } } }] });
  const session = { name: 'machine', userId: 'u1', strengthXp: 900 };
  await world.refreshAppearance(session);
  assert.equal(session.strengthXp, 900);
});

test('monster strikes respect armor, the dodge roll and the hit grace window', async () => {
  const { armorReduction, monsterStrikeDamage, noteRoll } = await import('../world.js');
  const { GEAR } = await import('../../src/data/catalog.js');
  const helm = GEAR.find((g) => g.slot === 'helm' && g.def > 0);
  assert.equal(armorReduction({ helm: helm.id }, {}), 0, 'armor not recorded as crafted is ignored');
  const reduction = armorReduction({ helm: helm.id }, { [helm.id]: true });
  assert.ok(reduction > 0 && reduction <= 0.5);
  const hunter = { anim: 2 };
  noteRoll(hunter, 0, 5000);
  assert.equal(monsterStrikeDamage(hunter, 10, 5200), 0, 'inside the dodge window');
  assert.equal(monsterStrikeDamage(hunter, 10, 5500), 10, 'a held roll pose does not extend the window');
  noteRoll(hunter, 0, 5600);
  assert.equal(monsterStrikeDamage(hunter, 10, 5700), 10, 'rolls are on cooldown');
  noteRoll(hunter, 0, 6300);
  assert.equal(monsterStrikeDamage(hunter, 10, 6400), 0, 'after the cooldown a roll dodges again');
  assert.equal(monsterStrikeDamage({ anim: 0, lastMonsterHitAt: 4500 }, 10, 5000), 0, 'grace after a hit');
  assert.equal(monsterStrikeDamage({ anim: 0 }, 10, 5000), 10);
  assert.equal(monsterStrikeDamage({ anim: 0, damageReduction: 0.5 }, 10, 5000), 5);
  assert.equal(monsterStrikeDamage({ anim: 0, damageReduction: 0.5 }, 1, 5000), 1, 'never below 1');
});

test('an inflated account Strength XP is capped at level 99', async () => {
  const { xpForLevel, MAX_LEVEL } = await import('../../src/data/gathering.js');
  const world = worldWithRoster({ chars: [{ name: 'Machine', hunt: { xp: { strength: 1e12 } } }] });
  const session = { name: 'Machine', userId: 'u1', strengthXp: 10 };
  await world.refreshAppearance(session);
  assert.equal(session.accountStrengthXp, xpForLevel(MAX_LEVEL));
  assert.equal(session.strengthXp, 10);
});
