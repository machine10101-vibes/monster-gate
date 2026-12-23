import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, SKILLS } from '../../src/data/skills.js';
import { GEAR, SETS } from '../../src/data/catalog.js';
import { ENCHANTS } from '../../src/data/enchanting.js';
import { armoredDamage } from '../../src/data/combatStats.js';
import { scaleDmg } from '../../src/systems/skillcast.js';
import { budgetFor, checkClientHit, hitCap, mageSpellBlow } from '../damageCheck.js';

const mage = CLASSES.mage;
const top = (list) => Math.max(0, ...list.map((v) => Number(v) || 0));
const worn = GEAR.filter((g) => g.type !== 'weapon' && g.bonus?.spell);
/** The most spell damage gear gives: the best robes, and the best piece in every slot with a bonus of its own. */
const BEST_GEAR = top(SETS.map((s) => s.spell)) + [...new Set(worn.map((g) => g.slot))].reduce((n, slot) => n + top(worn.filter((g) => g.slot === slot).map((g) => g.bonus.spell)), 0);
const BEST_ENCHANT = top(ENCHANTS.map((e) => e.stats?.spell));
const WEAKEST = Math.min(...GEAR.filter((g) => ['staff', 'wand'].includes(g.item?.style)).map((g) => g.item.dmg));

/** The hardest hit of each spell for this many points, spent for damage along one path. */
function blows(points, path, first) {
  let left = points;
  const learned = {};
  const attrs = {};
  const weapons = {};
  const take = (list, into) => {
    for (const s of list) {
      const n = Math.min(left, (s.max || 1) - (into[s.id] || 0));
      if (n > 0) { into[s.id] = (into[s.id] || 0) + n; left -= n; }
    }
  };
  if (first) take(path.skills, learned);
  take(mage.weapons.filter((w) => w.id !== 'wand'), weapons);
  take(mage.attributes.filter((a) => a.id === 'arcana'), attrs);
  take(path.skills, learned);
  const all = mage.paths.flatMap((p) => p.skills);
  take(all.filter((s) => s.mods?.spell || ['phoenixheart', 'shatter'].includes(s.id)), learned);
  take(all, learned);
  const game = {
    items: [{ style: 'staff' }], sel: 0, player: { hp: 1, maxHp: 1 },
    progress: {
      classId: 'mage', bookWorn: true, data: { skills: { learned } }, hasSkill: (id) => !!learned[id], level: () => 1,
      attrRank: (id) => attrs[id] || 0, weaponRank: (id) => weapons[id] || 0,
      gearBonus: { stamina: 0, spell: BEST_GEAR, melee: 0, ranged: 0, crit: 0, hp: 0, mana: 0 }, wornEnchants: { all: [{ stats: { spell: BEST_ENCHANT } }] },
    },
  };
  const mul = 1 + points * 0.05;
  const power = (id) => Math.round(SKILLS[id].power * mul);
  const out = {
    // A bolt at the top of its roll, critical.
    frostbolt: Math.round(scaleDmg(game, Math.round(power('frostbolt') * 1.15), 'spell') * 1.8),
    inferno: scaleDmg(game, power('inferno'), 'spell'),
    meteor: scaleDmg(game, 24 + (learned.immolate ? 6 : 0), 'spell'),
    chainlightning: scaleDmg(game, Math.round(11 * mul) + (learned.overcharge ? 3 : 0), 'spell'),
  };
  for (const id of ['cataclysm', 'absolutezero', 'tempest']) if (learned[id]) out[id] = scaleDmg(game, power(id), 'spell');
  // Shatter on a frozen foe, an ally's mark at its strongest, and next to no armor.
  for (const id of Object.keys(out)) out[id] = armoredDamage(Math.round(Math.round(out[id] * (learned.shatter ? 1.25 : 1)) * 1.7), 1);
  return out;
}

test('World 1 takes every honest Mage spell, whatever the wand, at every number of talent points', () => {
  for (let points = 0; points <= 63; points++) {
    for (const path of mage.paths) for (const first of [true, false]) {
      for (const [skill, damage] of Object.entries(blows(points, path, first))) {
        const r = checkClientHit({ kind: 'spell', skill, damage, weaponDmg: WEAKEST, classId: 'mage', grown: { points }, dist: 10 });
        assert.equal(r.ok, true, `${skill} at ${points} points: ${damage} (${r.reason})`);
      }
    }
  }
});

test('the room is for a Mage\'s spells alone, grows with their level, and stays near what they can do', () => {
  const grown = { points: 63, strength: 1 };
  assert.equal([...mage.paths.flatMap((p) => p.skills), ...mage.attributes, ...mage.weapons].reduce((n, s) => n + (s.max || 1), 0), 63, 'all there is to spend');
  assert.equal(mageSpellBlow(100), mageSpellBlow(63), 'a point that buys nothing gives no room');
  assert.equal(hitCap(8, 'spell', 'mage', { points: 2 }), 120, 'a new Mage is held where they were');
  assert.equal(hitCap(8, 'spell', 'mage'), 120, 'and so is one whose level is not known');
  for (const cls of ['warrior', 'ranger', 'paladin', 'rogue', null]) assert.equal(hitCap(8, 'spell', cls, grown), 120, `${cls}`);
  for (const kind of ['melee', 'ranged', 'dot']) assert.equal(hitCap(8, kind, 'mage', grown), hitCap(8, kind), kind);
  const cap = hitCap(8, 'spell', 'mage', grown);
  assert.ok(cap <= 1500);
  assert.ok(cap < 1.1 * Math.max(...mage.paths.flatMap((p) => Object.values(blows(63, p, true)))), 'no more than a tenth above the hardest');
  assert.equal(checkClientHit({ kind: 'spell', damage: cap + 1, weaponDmg: 8, classId: 'mage', grown, dist: 2 }).ok, false);
  assert.equal(budgetFor(8, 'mage', grown), cap * 6);
});
