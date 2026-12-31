// Run with Node 22+. No sockets, accounts or writes. Pin the combat inputs so two revisions can be compared.
import assert from 'node:assert/strict';
import { World } from '../server/world.js';
import { createMemoryPersistence } from '../server/store.js';
import { STATS, createMonsters } from '../server/content.js';
import { meetsGear } from '../server/gearGate.js';
import { GEAR, SETS, GEAR_DROPS, corePieces, gearById } from '../src/data/catalog.js';
import { armoredDamage, hitChance, staminaPool, strengthMultiplier, hunterLevel } from '../src/data/combatStats.js';
import { scaleHeal } from '../src/data/healing.js';
import { GOODS, xpForLevel } from '../src/data/gathering.js';
import { finderLevel, firstRole, ROLE_EFFECTS, ROLE_SKILLS } from '../src/data/groupFinder.js';
import { INSTANCES, instanceLevel, instanceAt, instanceTuning } from '../src/data/instances.js';
import { gearInstance } from '../src/data/instanceGear.js';
import { rollInstanceRelic } from '../src/data/instanceRelicLoot.js';
import { RELIC_CHANCE, RELIC_CLASSES } from '../src/data/instanceRelics.js';
import { applyStatOverrides, boostedXp } from '../src/data/statOverrides.js';
import { killPay, ROLL_STAMINA } from '../src/data/skillXp.js';
import { rollMeleeDamage, attackContactInterval } from '../src/entities/combatMath.js';
import { blocksShield } from '../src/entities/weaponCombat.js';
import { blankSkills } from '../src/data/talents.js';
import { Progress } from '../src/systems/progress.js';
import config from '../agent-logs/instance-gameplay/world-157.json' with { type: 'json' };

applyStatOverrides(config, { stats: STATS });
const spawns = createMonsters().filter(m => m.zone === 'cave');
let clock = 100000;
const random = () => Math.random();
const world = new World({ monsters: [], nodes: [], persist: createMemoryPersistence(), now: () => clock,
  specialRandom: random, combatRandom: random, spikeRandom: random, evadeRandom: random });
const pay = m => killPay(m.level, instanceTuning(m.type, m.homeX, m.homeZ));
const step = world.tickMs;
world.runs.roleOf = id => world.players.get(id)?.role;
world.runs.guardOf = id => ROLE_EFFECTS[world.runs.roleOf(id)]?.guard || 0;

const metals = ['dragonite', 'platinum', 'titanium', 'rune', 'adamite', 'mithril', 'steel', 'iron', 'copper'];
function hunter(cls, level, tier = 0, trained = false, trophies = false) {
  const xp = {}, stats = {};
  for (const stat of ['attack', 'strength', 'defense', 'stamina', 'agility', 'spirit', 'smithing', 'fletching']) {
    stats[stat + 'Xp'] = xp[stat] = xpForLevel(level, stat);
  }
  const earlier = g => gearInstance(g) && instanceLevel(gearInstance(g)) < tier && finderLevel(gearInstance(g).id) <= level;
  const legal = g => g && (!gearInstance(g) || earlier(g)) && meetsGear(stats, g) && (g.reqSmith || 0) <= level;
  const earlierSets = SETS.filter(s => earlier(s) && s.tier === 'metal' && corePieces(s.id).length === 5);
  const metal = [...metals, ...earlierSets.map(s => s.id)].filter(id => corePieces(id).every(legal))
    .sort((a, b) => defense(b) - defense(a) || (SETS.find(s => s.id === b)?.hp || 0) - (SETS.find(s => s.id === a)?.hp || 0))[0];
  function defense(id) { return corePieces(id).reduce((sum, g) => sum + g.def, 0); }
  const armor = Object.fromEntries(corePieces(metal).map(g => [g.slot, g.id]));
  const family = { warrior: 'sword', paladin: 'onehammer', rogue: 'dagger' }[cls];
  const choices = family ? metals.map(id => id + family) : cls === 'mage'
    ? ['rexstaff', 'cinderstaff', 'bonestaff', 'apprenticewand'] : ['rexbow', 'cinderbow', 'tigershortbow', 'hunterbow'];
  const kind = { warrior: 'onesword', paladin: 'hammer', rogue: 'dagger', mage: 'staff', ranger: 'longbow' }[cls];
  const upgrades = GEAR.filter(g => g.wtype === kind && earlier(g) && (trophies ? !g.cls || g.cls === cls : !g.found && !g.cls));
  const weapon = [...choices.map(gearById), ...upgrades].filter(legal).sort((a, b) => b.item.dmg - a.item.dmg || a.item.stam - b.item.stam)[0];
  assert.ok(weapon, cls);
  const item = weapon.item;
  if (!blocksShield(item) && legal(gearById(metal + 'shield'))) armor.shield = metal + 'shield';
  if (cls === 'ranger') armor.quiver = 'quiver';
  // A separate upper-bound run with earlier drops. Keep rare pieces out of the baseline.
  if (trophies) {
    const power = cls === 'mage' ? 'spell' : cls === 'ranger' ? 'ranged' : 'melee';
    const score = g => (g.bonus?.[power] || 0) + 0.8 * (g.bonus?.crit || 0) + (g.bonus?.hp || 0) / 2000;
    const extras = cls === 'mage' ? ['book'] : cls === 'ranger' ? ['quiver'] : [];
    for (const slot of ['neck', 'ring', 'cape', ...extras]) {
      const choices = GEAR.filter(g => g.slot === slot && (!g.cls || g.cls === cls) && earlier(g) && legal(g));
      const best = choices.sort((a, b) => score(b) - score(a) || b.def - a.def)[0];
      if (best) armor[slot] = best.id;
    }
  }
  const progress = new Progress();
  progress.sessionOnly = true;
  const crafted = Object.fromEntries([...Object.values(armor), weapon.id].map(id => [id, true]));
  const skills = blankSkills(cls);
  if (trained) {
    // The save normalizer keeps only attributes and masteries available to this class.
    skills.attrs = { might: 3, valor: 3, precision: 3, arcana: 3, vitality: 3, agility: 3, endurance: 3 };
    skills.weapons = { [cls === 'rogue' ? 'daggers' : item.style]: 3 };
  }
  progress.loadRaw({ xp, armor, crafted, weapon: weapon.id, skills,
    ...(cls === 'ranger' ? { ammo: 'iron_arrow', goods: { iron_arrow: 99 } } : {}) });
  if (cls === 'ranger') assert.equal(progress.drawArrow(), 'iron_arrow');
  for (const [slot, id] of Object.entries(armor)) assert.equal(progress.data.armor[slot], id);
  assert.equal(progress.classId, cls);
  const { earned, spent } = progress.skillPoints();
  assert.ok(spent <= earned && (!trained || spent > 0));
  assert.equal(hunterLevel(stat => progress.level(stat)), level);
  assert.equal(progress.data.weapon, weapon.id);
  // Basic-attack modifiers from skillMods, with no active skills or temporary effects.
  const bonus = progress.gearBonus;
  const attr = id => progress.attrRank(id);
  const rank = id => progress.weaponRank(id);
  bonus.stamina += attr('endurance') * 8;
  bonus.crit += attr('agility') * 0.03 + (rank('longbow') + rank('daggers')) * 0.04;
  bonus.melee = (1 + bonus.melee) * (1 + (attr('might') + attr('valor')) * 0.06) * (1 + (rank('swordshield') + rank('daggers')) * 0.08) - 1;
  bonus.ranged = (1 + bonus.ranged) * (1 + attr('precision') * 0.06) * (1 + rank('longbow') * 0.1) * (1 + rank('shortbow') * 0.06) - 1;
  bonus.spell = (1 + bonus.spell) * (1 + attr('arcana') * 0.06) * (1 + rank('staff') * 0.08) * (1 + rank('wand') * 0.05) - 1;
  const speed = Math.max(0.7, 1 - rank('shortbow') * 0.07) * Math.max(0.75, 1 - rank('wand') * 0.06);
  return { ...stats, speed, id: cls, classId: cls, level, armor, weapon: weapon.id, item, bonus, metal,
    maxHp: 20 + progress.bonusHp + attr('vitality') * 40, pool: 100 + staminaPool(level) + bonus.stamina,
    zone: 'cave', champion: true }; // Same damage path without socket and save notifications.
}

// Basic attacks only. Follow the target in contact or at short range, pause to recover stamina.
// Resolve hits like Player and strikeMonster, then run World 1's actual AI and incoming damage.
async function attack(p, m) {
  const { item, bonus, combo } = p;
  const melee = item.kind === 'melee';
  const next = melee ? (combo + 1) % 3 : 0;
  p.ready = clock + attackContactInterval(item, combo, next, p.speed) + 35 + (melee ? 70 : 0);
  p.combo = next;
  p.stam = Math.max(0, p.stam - item.stam);
  p.regen = clock + 700;
  const spell = item.style === 'staff' || item.style === 'wand';
  let raw;
  if (melee) {
    raw = rollMeleeDamage(item, combo, { crit: bonus.crit, melee: strengthMultiplier(p.level) * (1 + bonus.melee) }).damage;
  } else {
    raw = Math.round(Math.round(item.dmg * (0.9 + Math.random() * 0.25)) * (1 + (spell ? bonus.spell : bonus.ranged)));
    if (Math.random() < bonus.crit) raw = Math.round(raw * 1.8);
  }
  if (!spell && Math.random() >= hitChance(p.level, m.level)) return;
  const hit = armoredDamage(raw, m.level);
  await world.combatLoot.strike(p, m, hit, false);
}

async function fight(post, team, seed, adds = [], potions = 0) {
  clock = 100000;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pack = [post, ...adds].map(m => ({ ...m }));
  let m = pack[0];
  world.monsters.splice(0, world.monsters.length, ...pack);
  world.players.clear();
  const party = team.map(p => ({ ...p, role: team.length > 1 ? firstRole(p.id) : null, hp: p.maxHp,
    combo: 0, stam: p.pool, ready: clock + 300, regen: clock, dodge: clock }));
  for (const p of party) world.players.set(p.id, p);
  const start = clock;
  let heal = start, damage = 0;
  for (; clock - start < 300000; clock += step) {
    if (!party.some(p => p.hp > 0)) break;
    if (clock >= heal && party.some(p => p.hp > 0 && p.role === 'healer') && party.some(p => p.hp < 0.7 * p.maxHp)) {
      for (const p of party) if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + Math.round(ROLE_SKILLS.healer.share * p.maxHp));
      heal = clock + ROLE_SKILLS.healer.rest;
    }
    for (const p of party) {
      if (p.hp <= 0) continue;
      if (p.item.kind === 'melee' || p.x == null || Math.hypot(p.x - m.x, p.z - m.z) > 9) {
        p.x = m.x + (p.item.kind === 'melee' ? 1.4 : 5);
        p.y = m.y;
        p.z = m.z;
      }
      if (clock >= p.regen) p.stam = Math.min(p.pool, p.stam + 34 * step / 1000);
      if (p.sip && clock >= p.sip) {
        p.hp = Math.min(p.maxHp, p.hp + scaleHeal(GOODS.potion_large.heal, p.maxHp));
        p.sip = 0;
      }
      if (clock < p.drinking) continue;
      if (potions && clock >= p.ready && p.hp <= p.maxHp / 2) {
        potions--;
        p.sip = clock + 300;
        p.ready = p.drinking = clock + 600;
        continue;
      }
      if (clock >= p.dodge && p.stam >= ROLL_STAMINA && pack.some(o => o.hp > 0 && world.dangerAt(o, p.x, p.z))) {
        p.rollUntil = clock + 380;
        p.dodge = clock + 2000;
        p.ready = Math.max(p.ready, clock + 420);
        p.stam -= ROLL_STAMINA;
        p.regen = clock + 800;
      }
      if (p.stam < 3) p.resting = true;
      if (p.stam >= p.pool * 0.75) p.resting = false;
      if (!p.resting && clock >= p.ready) await attack(p, m);
      if (m.hp <= 0) m = pack.find(m => m.hp > 0);
      if (!m) return { won: true, standing: party.filter(p => p.hp > 0).length, seconds: (clock - start) / 1000, damage };
    }
    const before = party.reduce((n, p) => n + p.hp, 0);
    world.tickUncontrolledMonsters(clock);
    damage += before - party.reduce((n, p) => n + p.hp, 0);
  }
  return { won: false, seconds: (clock - start) / 1000, damage };
}

// Keep the world, combat clock and random stream isolated between fights.
async function series(xs, run) {
  const out = [];
  for (const [i, x] of xs.entries()) out.push(await run(x, i));
  return out;
}
const sum = xs => xs.reduce((a, b) => a + b, 0);
const mean = xs => Math.round(10 * sum(xs) / xs.length) / 10;
const original = Math.random;
const results = [];
try {
  for (const inst of [...INSTANCES].sort((a, b) => instanceLevel(a) - instanceLevel(b))) {
    const stage = spawns.filter(m => instanceAt(m.homeX, m.homeZ) === inst);
    const bosses = stage.filter(m => rollInstanceRelic(m, () => 0).length);
    assert.ok(bosses.length, inst.id);
    const level = finderLevel(inst.id);
    const chars = RELIC_CLASSES.map(cls => hunter(cls, level, instanceLevel(inst)));
    const basic = RELIC_CLASSES.filter(cls => cls !== 'rogue').map(cls => hunter(cls, level));
    const group = chars.filter(p => p.id !== 'rogue');
    const gear = GEAR.filter(g => gearInstance(g) === inst);
    for (const m of stage) {
      for (const drop of GEAR_DROPS[m.type] || []) {
        assert.ok(gearById(drop.id) && drop.chance >= 0 && drop.chance <= 1, drop.id);
      }
    }
    for (const m of bosses) {
      for (let i = 0; i < 5; i++) {
        const [drop] = rollInstanceRelic(m, () => (i + 0.5) * RELIC_CHANCE);
        assert.equal(gearById(drop.id).instance, inst.id);
      }
      assert.deepEqual(rollInstanceRelic(m, () => 5 * RELIC_CHANCE), []);
    }
    const trials = (team, potions = 0) => series(Array(10), (_, i) => fight(bosses[i % bosses.length], team, 1234 + i * 997, [], potions));
    const solo = await series(chars, async p => (await trials([p])).filter(r => r.won).length);
    const supplied = await series(RELIC_CLASSES, async cls => (await trials([hunter(cls, level, instanceLevel(inst), true)], 5)).filter(r => r.won).length);
    const collectors = RELIC_CLASSES.map(cls => hunter(cls, level, instanceLevel(inst), true, true));
    const equipped = await series(collectors, async p => (await trials([p], 5)).filter(r => r.won).length);
    const kits = collectors.map(p => ({ weapon: p.weapon, ...p.armor }));
    const party = await trials(group);
    const entry = (await trials(basic)).filter(r => r.won).length;
    const full = await series(stage, (m, i) => fight(m, group, 54321 + i));
    // Pull the nearest guards within aggro of a guard, up to three together, at their actual home positions.
    const guards = stage.filter(m => !bosses.includes(m));
    const pulls = guards.map(m => [m, ...guards.filter(o => o !== m && Math.hypot(o.x - m.x, o.z - m.z) <= o.aggro)
      .sort((a, b) => b.maxHp - a.maxHp).slice(0, 2)]);
    const hp = pack => sum(pack.map(m => m.maxHp));
    const [lead, ...adds] = pulls.sort((a, b) => hp(b) - hp(a))[0];
    const testPack = async ([target, ...others]) => (await series(Array(10), (_, n) =>
      fight(target, group, 27182 + n * 991, others))).filter(r => r.won).length;
    const pack = await testPack([lead, ...adds]);
    const weakFirst = await testPack([lead, ...adds].sort((a, b) => a.maxHp - b.maxHp));
    const bossXp = Math.round(boostedXp(pay(bosses[0]).xp));
    const row = { bossXp, bossGold: pay(bosses[0]).gold, pack: adds.length + 1, survived: pack, weakFirst,
      standing: mean(party.map(r => r.standing || 0)), id: inst.id, name: inst.name, level, boss: bosses[0].level, count: stage.length,
      armor: chars[0].metal, entry, weapons: chars.map(p => p.weapon), solo, supplied, equipped, kits, wins: party.filter(r => r.won).length,
      seconds: mean(party.map(r => r.seconds)), taken: mean(party.map(r => r.damage)),
      pullsLost: full.filter(r => !r.won).length, total: Math.round(sum(full.map(r => r.seconds))),
      xp: sum(stage.map(m => Math.round(boostedXp(pay(m).xp)))), gold: sum(stage.map(m => pay(m).gold)),
      relics: bosses.length, items: gear.length, locked: gear.filter(g => !meetsGear(chars[0], g)).length,
      drops: (GEAR_DROPS[inst.boss] || []).map(g => [g.id, g.chance]) };
    results.push(row);
    console.error(row.id, level, row.armor, row.entry, supplied.join('/'), row.wins, row.seconds, row.taken, row.pullsLost, row.total, row.locked, row.pack, row.survived, row.weakFirst, row.standing);
  }
} finally {
  Math.random = original;
}
assert.equal(sum(results.map(r => r.count)), spawns.length);
console.log(JSON.stringify(results, null, 2));
