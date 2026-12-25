import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MATERIAL_ORDER, MONSTERS, MONSTER_SMITH, WEAPON_ORDER, SETS as ALL_SETS, corePieces, dropsOf, gearById, setById, weapons, barMetalFor } from '../src/data/catalog.js';
import { RARE_PROCS, PROC_MONSTER, procChances, procLine } from '../src/data/rareProcs.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildWeaponVoxels, buildShieldModel, buildBookModel, buildQuiverModel, buildTrophies } from '../src/entities/weaponModels.js';
import { BEAST_SETS } from '../src/entities/armorBeasts.js';
import { trophyFamily } from '../src/entities/monsterTrophies.js';
import { weaponFamily } from '../src/entities/weaponCombat.js';
import { gearReqs } from '../src/data/gearReq.js';
import { fireRareProc, rollRareProcs } from '../src/systems/rareProcs.js';
import { cleanHunterFx } from '../src/net/hunterFx.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';

/** Gear made from Sobekar the River King and his Sickleclaw raptors: forged from their parts, and four rare drops. */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const BOSS_PARTS = ['sobekhide', 'sobekspine', 'sobekfang', 'sobeksail', 'sobekclaw'];
const GUARD_PARTS = ['sickleclaw', 'sicklequill'];
const PARTS = [...BOSS_PARTS, ...GUARD_PARTS];
const SETS = ['sobekarset', 'sobekarleather', 'sobekarcloth'];
const RARE = ['sobekaraegis', 'sobekarfang', 'sobekarbow', 'sobekarquiver'];
const PROCS = { sobekaraegis: 'Sailguard', sobekarfang: 'Death Roll', sobekarbow: 'Spine Volley', sobekarquiver: 'Riptide' };
// The monster's own rack and three sets; its slim rogue set is cut from one of them (tests/three-crafts.test.js).
const sobek = GEAR.filter((g) => g.monster === 'sobekar' && !g.stalker);
const forged = sobek.filter((g) => !g.found);
const filled = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i]) n++; return n; };
const shape = (m) => { const c = []; for (let i = 0; i < m.data.length; i++) if (m.data[i]) c.push(i); return `${m.sx}x${m.sy}x${m.sz}:${c.join(',')}`; };

test('Sobekar and the Sickleclaws drop parts with models and codex entries', () => {
  for (const id of PARTS) {
    assert.ok(MATERIALS[id], id);
    assert.ok(MATERIAL_ORDER.includes(id), `${id} is ordered`);
    assert.ok(buildMaterialModel(id), `${id} has a model`);
  }
  assert.deepEqual(DROPS.sobekar.map((d) => d.id).sort(), [...BOSS_PARTS, 'raptorwhistle'].sort());
  assert.deepEqual(DROPS.sickleraptor.map((d) => d.id).sort(), [...GUARD_PARTS].sort());
  for (const type of ['sobekar', 'sickleraptor']) for (const d of dropsOf(type)) assert.ok(d.chance > 0 && d.chance <= 1 && d.qty[0] <= d.qty[1], `${type} ${d.id}`);
  assert.equal(GEAR_DROPS.sickleraptor, undefined, 'the raptors drop no finished gear');
  for (const [id, level] of [['sobekar', 120], ['sickleraptor', 55]]) {
    const m = MONSTERS.find((x) => x.id === id);
    assert.equal(m.level, level, id);
    for (const k of ['desc', 'lore', 'habitat']) assert.ok(m[k] && m[k].length > 10, `${id} ${k}`);
  }
});

test('a full weapon rack, a shield, a book and three armour sets are forged from those parts and bars', () => {
  const types = new Set(weapons('sobekar').map((g) => g.wtype));
  for (const t of WEAPON_ORDER.filter((w) => w !== 'twoaxe')) assert.ok(types.has(t), `a Sobekar ${t}`);
  for (const id of ['sobeksword', 'sobekgreatsword', 'sobekdual', 'sobekhammer', 'sobekhammer_twohand', 'sobekspear', 'sobekscythe', 'sobekstaff', 'sobekwand', 'sobekshortbow', 'sobekbow', 'sobekcrossbow', 'sobekdagger', 'sobekshield', 'sobekbook']) {
    assert.equal(gearById(id)?.monster, 'sobekar', id);
  }
  assert.ok(MONSTER_SMITH.sobekar > 0);
  for (const g of forged) {
    assert.ok(g.id.startsWith('sobek'), g.id);
    assert.ok(!g.found && Object.keys(g.recipe).length > 0, `${g.id} is crafted`);
    const metal = barMetalFor(g.reqSmith);
    const bar = g.light ? plateIdFor(metal.id) : g.tailored ? Object.keys(g.recipe).find((k) => k.endsWith('_cloth')) : metal.barId;
    assert.ok(g.recipe[bar] > 0, `${g.id} takes ${bar}`);
    for (const mat of Object.keys(g.recipe)) assert.ok(PARTS.includes(mat) || mat === bar || (g.light && LEATHER_IDS.includes(mat)), `${g.id} needs ${mat}`);
    assert.ok(Object.keys(g.recipe).some((mat) => BOSS_PARTS.includes(mat)), `${g.id} takes a part of the boss`);
  }
  for (const id of SETS) {
    assert.ok(setById(id), id);
    assert.equal(corePieces(id).length, 5, `${id} has five pieces`);
    assert.ok(ALL_SETS.find((s) => s.id === id).name, `${id} has a set bonus`);
  }
  assert.equal(gearById('sobekshield').set, 'sobekarset');
  assert.equal(gearById('sobekbook').set, 'sobekarcloth');
  assert.equal(gearById('sobekwand').item.proj, 'waterbolt');
  assert.ok(JSON.stringify(gearById('sobekwand')).includes('"Brine"'), 'the wand throws brine');
});

test('the forged gear sits just under Tyrant Rex', () => {
  let compared = 0;
  for (const g of forged.filter((x) => x.type === 'weapon')) {
    const rex = GEAR.find((x) => x.monster === 'trex' && x.type === 'weapon' && !x.legend && !x.found && x.wtype === g.wtype);
    if (!rex) continue;
    compared += 1;
    assert.ok(g.item.dmg < rex.item.dmg, `${g.id} (${g.item.dmg}) under ${rex.id} (${rex.item.dmg})`);
    assert.ok(g.item.dmg >= rex.item.dmg * 0.8, `${g.id} is close behind ${rex.id}`);
    assert.ok((g.reqLevel || 0) <= (rex.reqLevel || 0), `${g.id} asks no more than ${rex.id}`);
  }
  assert.ok(compared >= 3, 'compared against the Rex rack');
  for (const g of forged.filter((x) => x.set === 'sobekarset' && x.def > 0)) {
    const rex = GEAR.find((x) => x.set === 'rexset' && x.slot === g.slot);
    if (rex) assert.ok(g.def <= rex.def, `${g.id} (${g.def}) not above ${rex.id} (${rex.def})`);
  }
});

test('every weapon, the shield, the book, the quiver and the armour have a model of their own', () => {
  const seen = new Set();
  for (const g of sobek.filter((x) => x.type === 'weapon')) {
    const v = buildWeaponVoxels(g.held);
    assert.ok(filled(v.M) > 300, `${g.id} has a detailed model`);
    assert.notEqual(weaponFamily(g.item, g.held), 'tool', `${g.id} handles like a weapon`);
    const s = shape(v.M);
    assert.ok(!seen.has(s), `${g.id} has a shape of its own`);
    seen.add(s);
  }
  assert.notEqual(shape(buildShieldModel('sobekarset').M), shape(buildShieldModel('sobekaraegis').M), 'the Aegis is not the forged shield');
  assert.ok(buildBookModel('sobekarcloth'), 'the codex');
  assert.notEqual(shape(buildQuiverModel('sobekarquiver').M), shape(buildQuiverModel('quiver').M), 'the Riptide Quiver is dressed');
  for (const id of SETS) {
    assert.ok(BEAST_SETS.includes(id), `${id} is painted on the hunter`);
    assert.equal(trophyFamily(id), 'sobek');
    // The plate carries bone on every piece; the leathers and robes keep their legs and feet clear.
    for (const slot of id === 'sobekarset' ? ['helm', 'chest', 'arms', 'legs', 'boots'] : ['helm', 'chest', 'arms']) assert.ok(buildTrophies(id, slot).length > 0, `${id} ${slot} trophies`);
  }
  const icons = src('../src/ui/icons.js');
  assert.match(icons, /ART\['sobek' \+ t\] = /);
  assert.match(icons, /sobekdagger: /);
  for (const id of ['sobekaraegis', 'sobekarfangdagger', 'sobekarbow', 'sobekarquiver']) assert.ok(icons.includes(`ART.${id} = [`), `${id} icon`);
  const player = src('../src/entities/player.js');
  for (const id of ['sobeksword', 'sobekgreatsword', 'sobekdual', 'sobekhammer', 'sobekspear', 'sobekscythe', 'sobekarfangdagger']) assert.ok(player.includes(`  ${id}: { b: [`), `${id} swing trail`);
});

test('Sobekar alone drops the Aegis, Riverfang, Spinebow and Riptide Quiver, one kill in a hundred each', () => {
  assert.deepEqual(GEAR_DROPS.sobekar, RARE.map((id) => ({ id, chance: 0.01 })));
  for (const [who, list] of Object.entries(GEAR_DROPS)) if (who !== 'sobekar') for (const d of list) assert.ok(!RARE.includes(d.id), `${who} does not drop ${d.id}`);
  for (const id of RARE) {
    const g = gearById(id);
    assert.equal(g.monster, 'sobekar');
    assert.equal(g.found, true, `${id} is found, not forged`);
    assert.deepEqual(g.recipe, {});
    assert.ok(gearReqs(g).length >= 2, `${id} asks for more than one skill`);
    assert.ok(REWARD_GEAR.has(id), `World 1 may grant ${id}`);
  }
  assert.equal(gearById('sobekaraegis').slot, 'shield');
  assert.equal(gearById('sobekarfang').wtype, 'dagger');
  assert.equal(gearById('sobekarbow').wtype, 'longbow');
  assert.equal(gearById('sobekarquiver').slot, 'quiver');
  assert.ok(gearById('sobekaraegis').def > gearById('sobekshield').def);
  assert.ok(gearById('sobekarfang').item.dmg > gearById('sobekdagger').item.dmg);
  assert.ok(gearById('sobekarbow').item.dmg > gearById('sobekbow').item.dmg);
});

test('each rare piece has a chance-on-hit proc of its own', () => {
  const fx = src('../src/systems/rareProcs.js');
  const names = new Set();
  for (const id of RARE) {
    assert.equal(PROC_MONSTER[id], id, `${id} is keyed by its own id`);
    const p = RARE_PROCS[id];
    assert.equal(p.name, PROCS[id]);
    names.add(p.name);
    assert.ok(gearById(id).desc.includes(`chance of ${p.name}`), `${id} describes its proc`);
    assert.ok(procLine(id).includes(p.name), `${id} proc line`);
    assert.match(fx, new RegExp(`\\n {2}${id}\\(game, m, dmg, x, y, z\\) \\{`), `${id} has an effect`);
  }
  assert.equal(names.size, 4);
  // All four worn together roll four separate procs.
  const c = procChances('sobekarbow', ['sobekaraegis', 'sobekarquiver']);
  for (const id of ['sobekarbow', 'sobekaraegis', 'sobekarquiver']) assert.ok(c[id] > 0 && c[id] <= 0.2, `${id} chance ${c[id]}`);
  assert.ok(procChances('sobekarfang').sobekarfang > 0, 'the dagger procs from the hand');
});

function stubGame() {
  const anything = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : anything()), apply: () => anything() });
  const log = { hits: [], afflicts: [], healed: 0, sent: [] };
  const monster = (id, x) => ({ serverId: id, x, y: 0, z: 0, dead: false, afflict(kind, time, power) { log.afflicts.push({ id, kind, time, power }); } });
  const monsters = [monster('a', 0), monster('b', 1.5), monster('c', -2), monster('d', 2.5)];
  const base = {
    monsters,
    world: { heightAt: () => 0 },
    player: { pos: { x: -1, y: 0, z: 0 }, maxHp: 1000, dead: false, heal(n) { log.healed += n; } },
    strikeMonster(m, dmg) { log.hits.push({ id: m.serverId, dmg }); },
    screenOf: () => [0, 0],
    mmo: { sendHunterFx(fx) { log.sent.push(fx); } },
    items: [],
    _rareProc: false,
    progress: { data: { armor: {} } },
  };
  const game = new Proxy(base, { get: (t, k) => (k in t ? t[k] : anything()), set: (t, k, v) => ((t[k] = v), true) });
  return { game, log, monsters };
}

test('each of the four procs fires, does something of its own, and is sent on for other hunters to see', () => {
  const seen = new Map();
  for (const id of RARE) {
    const { game, log, monsters } = stubGame();
    assert.equal(fireRareProc(game, id, monsters[0], 100), true, id);
    assert.deepEqual(log.hits[0], { id: 'a', dmg: Math.round(100 * RARE_PROCS[id].bonus) }, `${id} bonus hit`);
    assert.ok(log.afflicts.length > 0 || log.healed > 0 || log.hits.length > 1, `${id} does more than one hit`);
    assert.equal(log.sent.length, 1, `${id} is told to the world`);
    assert.ok(cleanHunterFx(log.sent[0]), `${id} message is accepted`);
    assert.equal(log.sent[0].a, id);
    assert.equal(game._rareProc, false);
    const k = JSON.stringify([log.hits.map((h) => `${h.id}:${h.dmg}`), log.afflicts.map((a) => `${a.id}:${a.kind}:${a.time}`), log.healed]);
    assert.ok(!seen.has(k), `${id} does exactly what ${seen.get(k)} does`);
    seen.set(k, id);
  }
  // Rolled from what the hunter holds and wears: the bow in hand, the shield and quiver worn.
  const { game, monsters } = stubGame();
  game.items = [{ id: 'sobekarbow', _equippedWeapon: true }];
  game.progress.data.armor = { shield: 'sobekaraegis', quiver: 'sobekarquiver' };
  assert.equal(rollRareProcs(game, monsters[0], 50, () => 0), 'sobekarbow');
  const order = [0.99, 0];
  assert.equal(rollRareProcs(game, monsters[0], 50, () => order.shift() ?? 0.99), 'sobekaraegis');
});

test('the World 1 reward migration adds only the four ids', () => {
  const sql = src('../supabase/migrations/20261218150000_world_reward_sobekar_gear.sql');
  const prev = src('../supabase/migrations/20261205123126_world_reward_ground_items.sql');
  const body = (s) => s.slice(s.search(/CREATE OR REPLACE FUNCTION/i));
  assert.equal(body(sql), body(prev).replace("'grimthreshscythe','grimthreshlantern'\n", "'grimthreshscythe','grimthreshlantern',\n      'sobekaraegis','sobekarfang','sobekarbow','sobekarquiver'\n"));
});
