import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CAS_DENS, casDenCell, planDen } from '../src/data/casindoraDens.js';
import { GREAT_BOSSES, GREAT_TYPES, greatBossesOf } from '../src/data/greatBosses.js';
import { GREAT_KITS, greatDenKit } from '../src/data/greatKits.js';
import { GREAT_MOBS } from '../src/data/greatMobs.js';
import { GREAT_CHANCE, GREAT_DROPS, GREAT_FOUND_IDS, GREAT_MATERIAL_ORDER, GREAT_SETS, GREAT_TRINKETS, GREAT_WEAPONS } from '../src/data/greatGear.js';
import { GREAT_QUESTS } from '../src/data/greatQuests.js';
import { questById } from '../src/data/quests.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { CORE_SLOTS, DROPS, GEAR_DROPS, MATERIALS, MONSTERS, MONSTER_SMITH, gearById, setById } from '../src/data/catalog.js';
import { RARE_PROCS, PROC_MONSTER, procLine } from '../src/data/rareProcs.js';
import { RELIC_GEAR } from '../src/data/instanceRelics.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';
import { STATS } from '../server/content.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { buildWeaponVoxels } from '../src/entities/weaponModels.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { weaponFamily } from '../src/entities/weaponCombat.js';
import { comboStyle } from '../src/entities/attackCombos.js';
import { FORGED_GREAT } from '../src/entities/forgedGreat.js';
import { GREAT_ICONS } from '../src/ui/iconsGreat.js';

/**
 * Castle Hollowmere and the Loomdeep, the two great instances of Casindora: a lord and nine lieutenants in each, what
 * every one of them does and leaves, the ways between their halls, and the quests that go there.
 */
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const KEYS = ['hollowmere', 'loomdeep'];
/** Every other instance but the two built beside them, which are as large (src/data/grandDens.js). */
const other = Object.entries(CAS_DENS).filter(([k]) => ![...KEYS, 'orrery', 'sangrave'].includes(k));

/** The cells a hunter can walk to from the gate, wards in `gates` standing. */
function reach(kit, gates = []) {
  const { den } = kit, P = planDen(den), seen = new Set(), key = (x, z) => z * P.W + x;
  const shut = (x, z) => gates.some((g) => { const dx = den.ox + x + 0.5 - g.x, dz = den.oz + z + 0.5 - g.z; return Math.abs(dx * g.nx + dz * g.nz) < 1 && Math.abs(dx * g.nz - dz * g.nx) < g.half; });
  const run = [[Math.floor(den.spawn.x), Math.floor(den.spawn.z)]];
  seen.add(key(...run[0]));
  for (const [x, z] of run) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const X = x + dx, Z = z + dz;
    if (seen.has(key(X, Z)) || shut(X, Z) || !casDenCell(den.ox + X + 0.5, den.oz + Z + 0.5)?.open) continue;
    seen.add(key(X, Z)); run.push([X, Z]);
  }
  return { has: (x, z) => seen.has(key(Math.floor(x - den.ox), Math.floor(z - den.oz))), size: seen.size };
}

for (const key of KEYS) {
  const kit = greatDenKit(key), { den } = kit, posts = kit.posts();

  test(`${den.name}: larger than any older instance, nine lieutenants and a lord, and a fight in nearly every hall`, () => {
    for (const [name, o] of other) assert.ok(den.w * den.d > o.w * o.d && den.rooms.length > o.rooms.length && den.posts.length > o.posts.length, `larger than ${name}`);
    const bosses = greatBossesOf(key);
    assert.equal(bosses.length, 10);
    assert.equal(bosses.filter((t) => GREAT_BOSSES[t].lord).length, 1);
    for (const t of bosses) assert.equal(posts.filter((p) => p.type === t).length, 1, `one ${t}`);
    assert.equal(new Set(bosses.map((t) => GREAT_BOSSES[t].room)).size, 10, 'a hall each');
    for (const r of den.rooms.slice(1)) assert.ok(den.posts.some((p) => p[1] === r.id), `somebody stands in ${r.name}`);
    for (const p of posts) assert.ok(GREAT_MOBS[p.type]?.den === key || GREAT_BOSSES[p.type]?.den === key, `${p.type} belongs here`);
  });

  test(`${den.name}: every post can be walked to, and no hall is entered before the host that keeps the way is down`, () => {
    const all = reach(kit), shut = reach(kit, kit.gates);
    for (const p of posts) assert.ok(all.has(p.x, p.z), `${p.type} stands on floor a hunter can reach`);
    const lord = posts[kit.bossPost];
    assert.ok(!shut.has(lord.x, lord.z), 'the lord is behind a ward');
    assert.ok(!reach(kit, [kit.gates.at(-1)]).has(lord.x, lord.z), 'and the last ward is his own door');
    // Taken in order: with a host's wards up, that host can be fought; the ones after it wait for it.
    const hosts = [...new Set(kit.gates.map((g) => g.crew))].sort((a, b) => a - b);
    const down = new Set();
    for (let round = 0; round < 12 && down.size < hosts.length; round++) {
      const at = reach(kit, kit.gates.filter((g) => !down.has(g.crew)));
      const free = hosts.filter((n) => !down.has(n) && kit.crew(n).every((i) => at.has(posts[i].x, posts[i].z)));
      assert.ok(free.length, `after ${[...down]} another host can be reached`);
      for (const n of free) down.add(n);
    }
    assert.equal(down.size, hosts.length, 'and so on to the last');
    for (const n of hosts) assert.ok(kit.crew(n).some((i) => GREAT_BOSSES[posts[i].type]), `host ${n} has a boss at its head`);
  });

  test(`${den.name}: a Monster Gate of its own on the mainland, listed both ways and known to the quests`, () => {
    for (const way of ['in', 'out']) assert.ok(DEN_LANDINGS.some((l) => l.id === `${key}-${way}`), way);
    const spot = QUEST_PLACES[`${key}-gate`], { landing, gate } = den.outer;
    assert.ok(spot && Math.hypot(spot.x - landing.x, spot.z - landing.z) < 1);
    assert.ok(Math.hypot(landing.x - gate.x, landing.z - gate.z) > 3, 'a hunter who comes out is not pulled back in');
    for (const [name, o] of Object.entries(CAS_DENS)) if (o !== den) assert.ok(Math.hypot(o.outer.gate.x - gate.x, o.outer.gate.z - gate.z) > 40, `clear of the gate to ${name}`);
    assert.match(src('../src/ui/hud.js'), new RegExp(`cave\\.kind === '${key}'|\\b${key}: '`), 'and its keeper is named on the minimap');
  });
}

test('every boss has five attacks or more, each marked before it lands, wide enough for a party, and with room to step out', () => {
  for (const type of GREAT_TYPES) {
    const { skills, name } = GREAT_BOSSES[type], kit = GREAT_KITS[type];
    assert.ok(Object.keys(skills).length >= 5, name);
    assert.equal(new Set(Object.values(skills).map((s) => s.part)).size >= 4, true, `${name} moves its body in at least four ways`);
    for (const [id, s] of Object.entries(skills)) {
      assert.ok(s.label && s.wind >= 0.7 && s.dmg > 0, `${id} is named and telegraphed`);
      // Hunters standing two strides apart, on a floor of sixty by sixty.
      let caught = 0, cells = 0;
      for (let x = -30; x <= 30; x += 2) for (let z = -30; z <= 30; z += 2) { cells++; if (kit.hits(id, 0, 0, 0, x, z)) caught++; }
      assert.ok(caught >= 5, `${id} can catch a whole party: ${caught}`);
      assert.ok(caught < cells * 0.5, `${id} can be stepped out of`);
    }
    for (const d of [2, 6, 10]) for (let r = 0; r < 1; r += 0.05) assert.ok(skills[kit.pick(d, r)] && !skills[kit.pick(d, r)].rage, `${name} has an answer at ${d}`);
  }
  assert.equal(new Set(GREAT_TYPES.flatMap((t) => Object.keys(GREAT_BOSSES[t].skills))).size, GREAT_TYPES.reduce((n, t) => n + Object.keys(GREAT_BOSSES[t].skills).length, 0), 'no attack is used twice');
});

test('every boss and guard is the same on both sides, and has its page', () => {
  for (const type of [...GREAT_TYPES, ...Object.keys(GREAT_MOBS)]) {
    const page = MONSTERS.find((m) => m.id === type);
    assert.ok(page && page.desc.length > 120 && page.lore.length > 70, `${type} has a page`);
    assert.equal(page.name, STATS[type].name);
    for (const k of ['hp', 'dmg']) assert.equal(STATS[type][k], MONSTER_STATS[type][k], `${type} ${k}`);
    assert.ok(DROPS[type]?.length, `${type} leaves something`);
  }
});

test('each boss leaves an item, a weapon, armour and a trinket: people whole pieces, monsters the parts to make them', () => {
  const crafted = (g) => Object.keys(g.recipe || {}).length > 0;
  for (const type of GREAT_TYPES) {
    const { humanoid, name } = GREAT_BOSSES[type], drops = GREAT_DROPS[type];
    assert.equal(GEAR_DROPS[type], drops);
    const arms = GREAT_WEAPONS.filter((w) => w.monster === type), sets = GREAT_SETS.filter((s) => s.monster === type), jewels = GREAT_TRINKETS.filter((t) => t.monster === type);
    assert.equal(arms.length, 5, `${name}: a weapon for each class`);
    assert.ok(sets.length >= 1 && jewels.length >= 1, `${name}: a suit and a trinket`);
    for (const s of sets) assert.deepEqual(setById(s.id) && s.pieces.map((p) => p[0]).sort(), [...CORE_SLOTS].sort(), `${s.id} is a full suit`);
    const whole = new Set(drops.map((d) => d.id));
    for (const t of jewels) assert.ok(whole.has(t.id), `${t.id} is found`);
    const made = [...arms.map((w) => w.id), ...sets.flatMap((s) => s.pieces.map((p) => p[1]))].map(gearById);
    const always = DROPS[type].filter((d) => d.chance === 1).map((d) => d.id);
    assert.ok(always.length >= 1, `${name} always leaves something for the bag`);
    if (humanoid) {
      for (const g of made) assert.ok(whole.has(g.id) && g.found && !crafted(g), `${g.id} drops whole`);
      assert.ok(!always.some((id) => GREAT_MATERIAL_ORDER.includes(id)), `${name} leaves no parts of itself`);
      assert.equal(MONSTER_SMITH[type], undefined);
    } else {
      const parts = always.filter((id) => GREAT_MATERIAL_ORDER.includes(id));
      assert.ok(parts.length >= 2, `${name} leaves its own parts`);
      for (const g of made) {
        assert.ok(!whole.has(g.id) && !g.found && crafted(g), `${g.id} is forged`);
        for (const id of Object.keys(g.recipe)) assert.ok(MATERIALS[id] || (g.light ? /_(plate|leather)$/ : g.tailored ? /_cloth$/ : /_bar$/).test(id), `${g.id}: ${id}`);
        assert.ok(Object.keys(g.recipe).some((id) => parts.includes(id)), `${g.id} takes a part of ${name}`);
        for (const id of Object.keys(g.recipe)) if (GREAT_MATERIAL_ORDER.includes(id)) assert.ok(parts.includes(id), `${g.id}: nothing of another boss`);
      }
      assert.ok(MONSTER_SMITH[type] > 0);
    }
  }
  assert.deepEqual(Object.values(GREAT_CHANCE), [0.05, 0.03, 0.03]);
  for (const id of GREAT_MATERIAL_ORDER) assert.ok(MATERIALS[id] && buildMaterialModel(id)?.isObject3D, `${id} has a model`);
});

test('every piece is named, described, says what it does, is sculpted whole and has its own icon', () => {
  const ids = [...GREAT_WEAPONS.map((w) => w.id), ...GREAT_SETS.flatMap((s) => s.pieces.map((p) => p[1])), ...GREAT_TRINKETS.map((t) => t.id)];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(ids.map((id) => gearById(id).name)).size, ids.length, 'no two share a name');
  for (const id of ids) {
    const g = gearById(id);
    assert.ok(g.name.length > 3 && g.desc.length > 40, `${id} is described`);
    assert.equal(PROC_MONSTER[id], g.monster, `${id} carries the proc of its boss`);
    assert.ok(g.desc.includes(procLine(RARE_PROCS[g.monster])), `${id} says so`);
  }
  assert.equal(new Set(GREAT_TYPES.map((t) => RARE_PROCS[t].name)).size, 20);
  // Another hunter's figure knows a weapon by its id alone, and must hold and swing it the same way.
  for (const { id } of GREAT_WEAPONS) {
    const { item, wtype } = gearById(id);
    assert.equal(weaponFamily({ kind: item.kind }, id), weaponFamily(item, id), `${id} is held the same by its id alone`);
    if (item.kind === 'melee') assert.equal(comboStyle({}, id), { twosword: 'greatsword', twohammer: 'hammer', dagger: 'sword' }[wtype], `${id} is swung as what it is`);
  }
  const shapes = new Map();
  for (const { id } of GREAT_WEAPONS) {
    const v = buildWeaponVoxels(id);
    assert.ok(v.fine && v.M.data.some(Boolean), `${id} is a fine sculpt`);
    const grip = v.M.data[v.ox + v.M.sx * (v.oy + v.M.sy * v.oz)];
    if (!/bow$/.test(id)) assert.ok(grip, `${id} is held where it can be held`);
    // A few splinters may be trimmed away; a hilt may not.
    assert.ok((FORGED_GREAT[id]().lost || 0) <= 120, `${id} lost no part of itself`);
    let n = 0; for (const c of v.M.data) if (c) n++;
    const sig = `${v.M.sx}x${v.M.sy}x${v.M.sz}:${n}`;
    assert.ok(!shapes.has(sig), `${id} is the same shape as ${shapes.get(sig)}`);
    shapes.set(sig, id);
    assert.ok(GREAT_ICONS[id], `${id} has an icon`);
  }
  assert.equal(new Set(Object.values(GREAT_ICONS).map((x) => JSON.stringify(x))).size, 100);
});

test('World 1 and its database may grant everything found here, and its migration only adds it', () => {
  const trophies = RELIC_GEAR.filter((g) => KEYS.includes(g.instance)).map((g) => g.id);
  assert.equal(trophies.length, 10);
  for (const id of [...GREAT_FOUND_IDS, ...trophies]) assert.ok(REWARD_GEAR.has(id), id);
  const fn = (s) => s.slice(s.search(/create or replace function public\.grant_world_reward\(/i));
  const lines = (s) => s.split('\n').map((l) => l.replace(/,$/, ''));
  const before = lines(fn(src('../supabase/migrations/20261224114856_world_reward_grand_instances.sql')));
  const after = lines(fn(src('../supabase/migrations/20261224130506_world_reward_great_instances_gear.sql')));
  assert.deepEqual(before.filter((l) => !after.includes(l)), [], 'nothing is taken out');
  const added = after.filter((l) => !before.includes(l)).join('\n');
  assert.deepEqual([...added.matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]).sort(), [...GREAT_FOUND_IDS, ...trophies].sort());
  assert.equal(added.replace(/'[a-z_0-9]+'/g, '').replace(/[\s,]/g, ''), '', 'and only ids are added');
});

test('two quest lines of five go to every hall and every boss, each quest opening the next', () => {
  for (const [series, key] of [['The Sunless Duke', 'hollowmere'], ['The Loom-Mother', 'loomdeep']]) {
    const line = GREAT_QUESTS.filter((q) => q.series === series);
    assert.equal(line.length, 5, series);
    line.forEach((q, i) => {
      assert.equal(questById(q.id)?.name, q.name, `${q.id} is in the game`);
      assert.deepEqual(q.requires, i ? [line[i - 1].id] : []);
      assert.equal(q.steps.at(-1).kind, 'talk', `${q.id} ends with somebody to tell`);
      for (const s of q.steps) assert.ok(s.objective && (s.journal || s.lines), `${s.id}`);
      for (const s of q.steps.filter((x) => x.kind === 'visit')) assert.ok(QUEST_PLACES[s.spot], `${s.spot} is a place`);
    });
    const killed = new Set(line.flatMap((q) => q.steps.filter((s) => s.kind === 'kill').flatMap((s) => s.types)));
    for (const type of greatBossesOf(key)) assert.ok(killed.has(type), `${type} falls in ${series}`);
    assert.ok(line.at(-1).steps.some((s) => s.types?.includes(greatDenKit(key).den.posts[greatDenKit(key).bossPost][0])), 'the lord last');
    assert.ok(line.flatMap((q) => q.steps).some((s) => s.spot === `${key}-gate`), 'by way of the gate');
  }
});
