import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GEAR, GEAR_DROPS, DROPS, MATERIALS, MONSTER_SMITH, SETS, CORE_SLOTS, gearById, setById } from '../src/data/catalog.js';
import { PIT_SPHINX_WEAPONS, PIT_SPHINX_DROPS, PIT_SPHINX_GEAR_IDS, PIT_SPHINX_DROP_CHANCE } from '../src/data/pitSphinxGear.js';
import { RELIC_GEAR } from '../src/data/instanceRelics.js';
import { RARE_PROCS, PROC_MONSTER, procLine } from '../src/data/rareProcs.js';
import { buildWeaponVoxels, buildShieldModel, buildTrophies, isRegalia, gripRoll, HIP_WEAPONS, TALL_KINDS } from '../src/entities/weaponModels.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { weaponFamily, blocksShield } from '../src/entities/weaponCombat.js';
import { comboStyle } from '../src/entities/attackCombos.js';
import { BEAST_SETS } from '../src/entities/armorBeasts.js';
import { painterFor } from '../src/entities/armorSets.js';
import { PIT_SPHINX_ICONS } from '../src/ui/iconsPitSphinx.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';
import { GREAT_TYPES } from '../src/data/greatBosses.js';
import { GRAND_TYPES } from '../src/data/grandBosses.js';

/**
 * Gear of the Tomb of Riddles (Ankharet, the Great Sphinx) and the Hellmaw (Malzagoth, the Pit Tyrant). Each den
 * forges plate, leather and cloth, a shield and six weapons from its own three materials, and each boss drops five
 * rare weapons whole, one for each class.
 */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const RACK = { sword: 'onesword', dagger: 'dagger', hammer: 'hammer', hammer_twohand: 'twohammer', staff: 'staff', bow: 'longbow' };
const DENS = [
  { key: 'riddletomb', boss: 'greatsphinx', crew: ['tombjackal', 'embalmer', 'sunvizier'], pre: 'sphinx', plate: 90, light: 88, parts: ['gravelinen', 'jackalfang', 'sunplume'], prime: 'sunplume' },
  { key: 'hellmaw', boss: 'pittyrant', crew: ['hellbrute', 'hellcaller', 'chainwarden'], pre: 'hell', plate: 95, light: 93, parts: ['hellhide', 'ravagerclaw', 'tyranthorn'], prime: 'tyranthorn' },
];
for (const d of DENS) {
  d.sets = { metal: `${d.pre}set`, leather: `${d.pre}leather`, cloth: `${d.pre}cloth` };
  d.weapons = Object.fromEntries(Object.entries(RACK).map(([end, wtype]) => [d.pre + end, wtype]));
}
const CLASSES = { warrior: 'twosword', paladin: 'twohammer', ranger: 'longbow', mage: 'staff', rogue: 'dagger' };
const own = (d) => GEAR.filter((g) => g.monster === d.boss && !g.instance);
const isNew = (g) => g.monster === 'greatsphinx' || g.monster === 'pittyrant';
const filled = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i]) n++; return n; };
const GLOW = 0x2000000;
const lit = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & GLOW) n++; return n; };
const tier = (g) => setById(g.set)?.tier;

test('each den forges plate, leather and cloth of five pieces each, and a shield', () => {
  for (const d of DENS) {
    // Its slim rogue set is cut from the leather (tests/three-crafts.test.js).
    assert.deepEqual(SETS.filter((s) => s.monster === d.boss && !s.id.endsWith('stalker')).map((s) => s.id).sort(), Object.values(d.sets).sort());
    for (const [kind, id] of Object.entries(d.sets)) {
      const set = setById(id);
      assert.equal(set.tier, kind, id);
      const pieces = GEAR.filter((g) => g.set === id && g.slot !== 'shield');
      assert.deepEqual(pieces.map((g) => g.slot).sort(), [...CORE_SLOTS].sort(), `${id}: five pieces`);
      for (const g of pieces) {
        assert.equal(g.monster, d.boss, g.id);
        assert.equal(g.reqLevel, kind === 'metal' ? d.plate : d.light, `${g.id} level`);
        assert.ok(g.def > 0 && !g.found, g.id);
        assert.ok(g.name.length > 4 && g.desc.length > 40, `${g.id} is named and described`);
      }
    }
    assert.equal(gearById(`${d.pre}shield`).slot, 'shield');
    assert.equal(gearById(`${d.pre}shield`).set, d.sets.metal);
  }
});

test('the forged gear stands above every older monster\'s, and the Hellmaw\'s above the Tomb\'s', () => {
  const forged = (g) => !g.found && !g.legend && Object.keys(g.recipe || {}).length > 0;
  for (const g of GEAR.filter((x) => isNew(x) && forged(x))) {
    const same = (x) => x.type === g.type && forged(x) && x.monster && (g.type === 'weapon' ? x.wtype === g.wtype : x.slot === g.slot && tier(x) === tier(g));
    const worth = (x) => (x.type === 'weapon' ? x.item.dmg : x.def);
    for (const r of GEAR.filter((x) => same(x) && !isNew(x) && ![...GRAND_TYPES, ...GREAT_TYPES].includes(x.monster))) assert.ok(worth(g) > worth(r), `${g.id} (${worth(g)}) against ${r.id} (${worth(r)})`);
    if (g.monster === 'greatsphinx') {
      const deeper = GEAR.find((x) => same(x) && x.monster === 'pittyrant');
      assert.ok(worth(deeper) > worth(g), `${deeper.id} against ${g.id}`);
    }
  }
});

test('each den forges six weapons, held and swung as their kind is', () => {
  const FAMILY = { onesword: 'sword', dagger: 'sword', twosword: 'heavy', twohammer: 'heavy', hammer: 'hammer', staff: 'staff', longbow: 'bow' };
  const COMBO = { onesword: 'sword', dagger: 'sword', twosword: 'greatsword', twohammer: 'hammer', hammer: 'hammer' };
  const player = src('../src/entities/player.js');
  const fx = src('../src/systems/skillfx.js');
  for (const d of DENS) {
    assert.deepEqual(GEAR.filter((g) => g.type === 'weapon' && g.monster === d.boss && !g.found).map((g) => g.id).sort(), Object.keys(d.weapons).sort());
    for (const g of own(d).filter((x) => x.type === 'weapon')) {
      if (d.weapons[g.id]) assert.equal(g.wtype, d.weapons[g.id], g.id);
      assert.equal(g.item.held, g.id);
      assert.equal(g.item.icon, g.id);
      // The same answer from the item and from the held id alone: another hunter's figure knows only the id.
      assert.equal(weaponFamily(g.item, g.held), FAMILY[g.wtype], `${g.id} family`);
      assert.equal(weaponFamily({ kind: g.item.kind }, g.held), FAMILY[g.wtype], `${g.id} family from its id alone`);
      if (COMBO[g.wtype]) assert.equal(comboStyle(g.item, g.held), COMBO[g.wtype], `${g.id} combo`);
      assert.equal(blocksShield(g.item), !['onesword', 'dagger', 'hammer'].includes(g.wtype), `${g.id} and a shield`);
      assert.equal(HIP_WEAPONS.has(g.held), ['onesword', 'dagger', 'hammer'].includes(g.wtype), `${g.id} on the hip`);
      assert.equal(TALL_KINDS.has(g.held), g.wtype === 'longbow', `${g.id} stands tall`);
      const v = buildWeaponVoxels(g.held);
      if (g.item.kind === 'melee') {
        assert.equal(gripRoll(g.held), -Math.PI / 2, `${g.id} is stood on edge in the hand`);
        const trail = new RegExp(`\\n  ${g.id}: \\{ b: \\[([^\\]]+)\\], t: \\[([^\\]]+)\\], col: 0x[0-9a-f]{6}, hot: 0x[0-9a-f]{6} \\},`).exec(player);
        assert.ok(trail, `${g.id} has a swing trail`);
        const top = (v.M.sz - v.oz) * v.size;
        const end = Number(trail[2].split(',')[2]);
        assert.ok(end > top * 0.55 && end <= top + 0.05, `${g.id} trail ends at ${end}m, the weapon at ${top.toFixed(2)}m`);
        assert.match(player, new RegExp(`const BLADES = new Set\\(\\[[^\\]]*'${g.id}'`), `${g.id} is a blade`);
        assert.match(fx, new RegExp(`\\n  ${g.id}: \\{ c: 0x[0-9a-f]{6}, h: 0x[0-9a-f]{6} \\},`), `${g.id} has its slash colours`);
      } else if (g.wtype === 'staff') assert.ok(g.item.spell && g.item.proj, `${g.id} throws a spell`);
      else assert.ok(v.bowString && v.bowString.top[1] > 0.3 && v.bowString.bottom[1] < -0.3, `${g.id} is strung`);
    }
  }
});

test('recipes take only the den\'s own parts and smithed bars (plates and leather for light armor), and the boss\'s part goes into the best of it', () => {
  for (const d of DENS) {
    assert.ok(MONSTER_SMITH[d.boss] > 0);
    const forged = GEAR.filter((g) => g.monster === d.boss && !g.found && !g.stalker);
    assert.equal(forged.length, 15 + 1 + 6, `${d.boss}: three sets, a shield, six weapons`);
    for (const g of forged) {
      const mats = Object.keys(g.recipe);
      for (const mat of mats) assert.ok(d.parts.includes(mat) || (g.light ? /_(plate|leather)$/ : g.tailored ? /_cloth$/ : /_bar$/).test(mat), `${g.id} needs ${mat}`);
      assert.ok(mats.some((mat) => d.parts.includes(mat)), `${g.id} takes a part from the den`);
      for (const n of Object.values(g.recipe)) assert.ok(Number.isInteger(n) && n > 0, g.id);
      if (g.type === 'weapon' || ['chest', 'shield'].includes(g.slot)) assert.ok(g.recipe[d.prime] > 0, `${g.id} takes ${MATERIALS[d.prime].name}`);
    }
    // The boss always leaves some of each part. Of his crew only the captain carries the rare one, a kill in four.
    const row = (type, id) => DROPS[type].find((x) => x.id === id);
    for (const id of d.parts) assert.equal(row(d.boss, id)?.chance, 1, `${d.boss} always leaves ${id}`);
    assert.equal(row(d.crew[2], d.prime)?.chance, 0.25, `${d.crew[2]} carries ${d.prime} one time in four`);
    for (const type of d.crew.slice(0, 2)) assert.ok(!row(type, d.prime), `${type} does not`);
    for (const id of d.parts) assert.ok(buildMaterialModel(id)?.isObject3D, `${id} has a model`);
  }
});

test('each boss drops five rare weapons whole, one for each class, one kill in fifty each', () => {
  assert.equal(PIT_SPHINX_DROP_CHANCE, 0.02);
  assert.equal(PIT_SPHINX_GEAR_IDS.length, 10);
  const fx = src('../src/systems/rareProcs.js');
  for (const d of DENS) {
    assert.equal(GEAR_DROPS[d.boss], PIT_SPHINX_DROPS[d.boss]);
    assert.equal(GEAR_DROPS[d.boss].length, 5);
    for (const type of d.crew) assert.equal(GEAR_DROPS[type], undefined, `${type} leaves parts, not gear`);
    const rare = PIT_SPHINX_WEAPONS.filter((w) => w.monster === d.boss);
    assert.deepEqual(Object.fromEntries(rare.map((w) => [w.cls, w.wtype])), CLASSES);
    for (const drop of GEAR_DROPS[d.boss]) {
      const g = gearById(drop.id);
      assert.equal(drop.chance, PIT_SPHINX_DROP_CHANCE);
      assert.ok(g.found, `${g.id} is found, not forged`);
      assert.deepEqual(g.recipe, {});
      assert.ok(REWARD_GEAR.has(g.id), `World 1 may grant ${g.id}`);
      assert.equal(PROC_MONSTER[g.id], d.boss);
      assert.ok(g.desc.includes(procLine(RARE_PROCS[d.boss])), `${g.id} says what it does`);
      // Better than the one a hunter can forge from the same den.
      const made = GEAR.find((x) => x.monster === d.boss && x.wtype === g.wtype && !x.found);
      if (made) assert.ok(g.item.dmg > made.item.dmg, `${g.id} (${g.item.dmg}) against ${made.id} (${made.item.dmg})`);
    }
    assert.match(fx, new RegExp(`\\n  ${d.boss}\\(game, m, dmg, x, y, z\\) \\{`), `${d.boss}'s proc has an effect`);
  }
  for (const w of PIT_SPHINX_WEAPONS.filter((x) => x.monster === 'greatsphinx')) {
    const deeper = PIT_SPHINX_WEAPONS.find((x) => x.monster === 'pittyrant' && x.cls === w.cls);
    assert.ok(deeper.it.dmg > w.it.dmg, `${deeper.id} against ${w.id}`);
  }
});

test('the last room of each den gives its own class trophies', () => {
  for (const d of DENS) {
    assert.equal(RELIC_GEAR.filter((g) => g.id.startsWith(`relic${d.key}`)).length, 5);
  }
});

test('every weapon and shield is sculpted, whole and unlike any other', () => {
  const shapes = new Map();
  for (const d of DENS) {
    const models = [...own(d).filter((g) => g.type === 'weapon').map((g) => [g.id, buildWeaponVoxels(g.held)]), [`${d.pre}shield`, buildShieldModel(d.sets.metal)]];
    assert.equal(models.length, 6 + 5 + 1);
    for (const [id, v] of models) {
      const { M, ox, oy, oz } = v;
      assert.ok(v.fine, `${id} is a fine sculpt`);
      const n = filled(M);
      assert.ok(n > 25000, `${id}: ${n} voxels`);
      const key = `${M.sx}x${M.sy}x${M.sz}:${n}`;
      assert.ok(!shapes.has(key), `${id} is not ${shapes.get(key)} again`);
      shapes.set(key, id);
      if (id.endsWith('shield')) continue;
      // Nothing floats: every voxel is joined to the grip.
      const layer = M.sx * M.sy, seen = new Uint8Array(M.data.length), queue = [M.idx(ox, oy, oz)];
      assert.ok(M.data[queue[0]], `${id} has something in the hand`);
      seen[queue[0]] = 1;
      for (const c of queue) for (const s of [-1, 1, -M.sx, M.sx, -layer, layer]) if (M.data[c + s] && !seen[c + s]) { seen[c + s] = 1; queue.push(c + s); }
      assert.equal(queue.length, n, `${id} has loose voxels`);
    }
  }
  // Hellfire burns in what comes out of the Pit, and the sun in the Sphinx's staves.
  for (const id of ['hellsword', 'hellhammer', 'hellhammer_twohand', 'hellstaff', 'hellbow', 'malzagothgreatsword', 'malzagothmaul', 'malzagothstaff', 'ankharetstaff']) assert.ok(lit(buildWeaponVoxels(id).M) > 100, `${id} is alight`);
});

test('every set hangs sculpted pieces over a body of its own on every slot', () => {
  const covers = new Set();
  for (const d of DENS) for (const id of Object.values(d.sets)) {
    assert.ok(BEAST_SETS.includes(id), `${id} is painted on the hunter`);
    assert.ok(isRegalia(id), `${id} is a suit of sculpted pieces`);
    covers.add(painterFor(id));
    for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots']) {
      const pieces = buildTrophies(id, slot);
      assert.ok(pieces.length > 0, `${id} ${slot}`);
      for (const { at, r } of pieces) assert.ok(at && r.fine && filled(r.M) > 200, `${id} ${slot} ${at}`);
    }
  }
  assert.equal(covers.size, 6, 'six suits, six painters');
});

test('every piece has an icon made from its own sculpt, or the set icon it is listed under', () => {
  const rare = PIT_SPHINX_WEAPONS.map((w) => w.id);
  const forged = DENS.flatMap((d) => Object.keys(d.weapons));
  for (const id of [...rare, ...forged]) assert.ok(PIT_SPHINX_ICONS[id], `${id} has an icon`);
  assert.equal(new Set(Object.values(PIT_SPHINX_ICONS).map((x) => JSON.stringify(x))).size, Object.keys(PIT_SPHINX_ICONS).length, 'no two alike');
  const blurbs = src('../src/ui/catalog.js');
  for (const d of DENS) for (const id of Object.values(d.sets)) assert.match(blurbs, new RegExp(`\\n  ${id}: ['"\`]`), `${id} has its own words in the catalog`);
});

test('the database lets World 1 grant all twenty new pieces and changes nothing else', () => {
  const fn = (s) => s.slice(s.search(/create or replace function public\.grant_world_reward\(/i));
  const before = fn(src('../supabase/migrations/20261223173054_world_reward_throne_gear.sql'));
  const after = fn(src('../supabase/migrations/20261224003808_world_reward_pit_sphinx_gear.sql'));
  const lines = (s) => s.split('\n').map((l) => l.replace(/,$/, ''));
  const had = new Set(lines(before));
  const added = lines(after).filter((l) => !had.has(l)).join('\n');
  assert.deepEqual(lines(before).filter((l) => !lines(after).includes(l)), [], 'nothing is taken out');
  const ids = [...added.matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]).sort();
  const trophies = RELIC_GEAR.filter((g) => /^relic(hellmaw|riddletomb)/.test(g.id)).map((g) => g.id);
  assert.deepEqual(ids, [...PIT_SPHINX_GEAR_IDS, ...trophies].sort());
  assert.equal(added.replace(/'[a-z_0-9]+'/g, '').replace(/[\s,]/g, ''), '', 'and only ids are added');
});

test('no sleeve shows through the bracers of the six suits', () => {
  const U = 0.015, v = new THREE.Vector3();
  for (const set of ['hellset', 'hellleather', 'hellcloth', 'sphinxset', 'sphinxleather', 'sphinxcloth']) {
    const { elbowR: arm, wristR } = buildHumanoid({ armor: { helm: set, chest: set, arms: set, legs: set, boots: set }, hd: true, style: 'real', kit: 'warrior' });
    arm.updateMatrixWorld(true);
    const inv = arm.matrixWorld.clone().invert(), rows = {};
    for (const piece of arm.children) {
      if (piece === wristR) continue;
      piece.traverse((o) => {
        if (!o.isMesh) return;
        const at = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        for (let i = 0; i < at.count; i++) {
          v.fromBufferAttribute(at, i).applyMatrix4(m).divideScalar(U);
          const key = `${Math.round(v.y / 2)},${Math.floor((Math.atan2(v.z, v.x) / Math.PI + 1) * 8) % 16}`;
          const row = (rows[key] ||= { sleeve: 0, bracer: 0 }), of = piece.userData.trophy ? 'bracer' : 'sleeve';
          row[of] = Math.max(row[of], Math.hypot(v.x, v.z));
        }
      });
    }
    const both = Object.values(rows).filter((r) => r.sleeve && r.bracer);
    assert.ok(both.length > 60, `${set}: the bracer covers the forearm (${both.length})`);
    for (const r of both) assert.ok(r.sleeve <= r.bracer + 0.05, `${set}: the sleeve stands ${(r.sleeve - r.bracer).toFixed(1)} out of the bracer`);
  }
});
