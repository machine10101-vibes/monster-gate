import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CORE_SLOTS, DROPS, GEAR, GEAR_DROPS, MATERIALS, gearById, setById } from '../src/data/catalog.js';
import { GOODS } from '../src/data/gathering.js';
import { GRAND_BOSSES, GRAND_MOBS } from '../src/data/grandBosses.js';
import { LOW_BOSSES } from '../src/data/lowBosses.js';
import { MID_BOSSES } from '../src/data/midCasBosses.js';
import { GIDRA_BOSSES } from '../src/data/gidraBosses.js';
import {
  GRAND_FLASKS, GRAND_FORGED_SUITS, GRAND_FORGED_WEAPONS, GRAND_FOUND_SUITS, GRAND_GEAR_IDS, GRAND_PARTS, GRAND_SUITS, GRAND_TRINKETS,
  MASTER_PIECE_CHANCE, NINE_PIECE_CHANCE,
} from '../src/data/grandGear.js';
import { HIP_WEAPONS, TALL_KINDS, buildCapeModel, buildNecklaceModel, buildShieldModel, buildTrophies, buildWeaponVoxels, gripRoll, isRegalia } from '../src/entities/weaponModels.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { buildRingModel } from '../src/entities/ringModels.js';
import { buildHeld, buildHumanoid, buildOffhand, syncCarriedWeapon } from '../src/entities/humanoid.js';
import { blocksShield, weaponFamily } from '../src/entities/weaponCombat.js';
import { comboStyle } from '../src/entities/attackCombos.js';
import { BEAST_SETS } from '../src/entities/armorBeasts.js';
import { painterFor } from '../src/entities/armorSets.js';
import { GRAND_SLASHES, GRAND_TRAILS } from '../src/entities/grand/wardrobe.js';
import { REWARD_GEAR } from '../server/persistence/rewardGear.js';

/**
 * Everything the Starfall Orrery and Castle Sangrave give up (src/data/grandGear.js): who leaves what, and that every
 * piece of it is sculpted, held, swung and lit as its kind is.
 *
 * One piece at a time: node --test --test-name-pattern="^ilvanestaff" tests/grand-gear.test.js
 */
const filled = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i]) n++; return n; };
/** The voxels that hang together with the one at `from`, or with any there is. */
function joined({ M }, from = null) {
  const layer = M.sx * M.sy;
  const seen = new Uint8Array(M.data.length);
  const queue = [from ?? M.data.findIndex((c) => c)];
  if (!M.data[queue[0]]) return 0;
  seen[queue[0]] = 1;
  for (const c of queue) for (const s of [-1, 1, -M.sx, M.sx, -layer, layer]) if (M.data[c + s] && !seen[c + s]) { seen[c + s] = 1; queue.push(c + s); }
  return queue.length;
}
const FAMILY = { onesword: 'sword', dagger: 'sword', dual: 'dual', twosword: 'heavy', twohammer: 'heavy', hammer: 'hammer', staff: 'staff', longbow: 'bow' };
const COMBO = { onesword: 'sword', dagger: 'sword', twosword: 'greatsword', twohammer: 'hammer', hammer: 'hammer' };
/** Theirs, but for the class trophies of the two instances (tests/instance-relics.test.js). */
const THEIRS = GEAR.filter((g) => g.monster && GRAND_BOSSES[g.monster] && !g.instance);
const wear = (slot) => THEIRS.filter((g) => g.slot === slot);
const WEAPONS = THEIRS.filter((g) => g.type === 'weapon');
const PEOPLE = new Set(GRAND_FOUND_SUITS.map((s) => s.monster));

/* ------------------------------ who leaves what ------------------------------ */

test('the loot: each of the twenty leaves something for the pack, a weapon, armour and a trinket', () => {
  // Those of the low halls and of the two in between have lists of their own: tests/low-dens.test.js, tests/mid-dens.test.js. So have
  // Gidra's raids: tests/gidra-raids.test.js.
  const twenty = Object.entries(GRAND_BOSSES).filter(([type]) => !LOW_BOSSES[type] && !MID_BOSSES[type] && !GIDRA_BOSSES[type]);
  assert.equal(twenty.length, 20);
  for (const [type, B] of twenty) {
    const whole = GEAR_DROPS[type].map((d) => gearById(d.id));
    const chance = B.main ? MASTER_PIECE_CHANCE : NINE_PIECE_CHANCE;
    for (const d of GEAR_DROPS[type]) {
      const g = gearById(d.id);
      assert.ok(g.found && g.monster === type && Object.keys(g.recipe).length === 0, `${d.id} is ${B.name}'s, found and never forged`);
      assert.equal(d.chance, ['neck', 'ring', 'cape'].includes(g.slot) ? chance / 2 : chance, d.id);
      assert.ok(REWARD_GEAR.has(d.id), `World 1 may grant ${d.id}`);
    }
    assert.ok(DROPS[type].some((d) => d.chance === 1), `${type} always leaves something`);
    assert.ok(whole.some((g) => ['neck', 'ring', 'cape'].includes(g.slot)), `${type} leaves a trinket`);
    const parts = DROPS[type].filter((d) => GRAND_PARTS[d.id]);
    if (PEOPLE.has(type)) {
      const suit = GRAND_FOUND_SUITS.find((s) => s.monster === type);
      assert.deepEqual(whole.filter((g) => g.set === suit.id && g.slot !== 'shield').map((g) => g.slot).sort(), [...CORE_SLOTS].sort(), `${type} leaves a whole suit`);
      assert.ok(whole.filter((g) => g.type === 'weapon').length >= 2, `${type} leaves two weapons`);
      assert.ok(DROPS[type].some((d) => GRAND_FLASKS[d.id]), `${type} had something to drink`);
      assert.deepEqual(parts, [], `${type} is a person and leaves no parts`);
      assert.ok(!GEAR.some((g) => g.monster === type && !g.found), `nothing is forged of ${type}`);
    } else {
      // A beast's parts make a full suit or a full rack of weapons, and its own part goes into every one of them.
      const suit = GRAND_FORGED_SUITS.find((s) => s.monster === type);
      const rack = GRAND_FORGED_WEAPONS.filter((w) => w.monster === type);
      assert.ok(parts.length >= 2, `${type} leaves parts`);
      assert.ok(suit ? suit.pieces.length === 5 : rack.length === 5, `${type}'s parts make a full set`);
      const made = GEAR.filter((g) => g.monster === type && !g.found);
      for (const g of made) assert.ok(Object.keys(g.recipe).some((id) => parts.some((p) => p.id === id)), `${g.id} takes a part of it`);
      assert.ok(whole.some((g) => g.type === 'weapon' || g.slot === 'shield'), `${type} now and then leaves a finished piece`);
    }
    // One way or the other: a weapon and armour from every one of them.
    const all = GEAR.filter((g) => g.monster === type);
    assert.ok(all.some((g) => g.type === 'weapon'), `${type}: a weapon`);
    assert.ok(all.some((g) => g.type === 'armor' && ['helm', 'chest', 'arms', 'legs', 'boots', 'shield'].includes(g.slot)), `${type}: armour`);
  }
  for (const type of Object.keys(GRAND_MOBS)) assert.ok(DROPS[type]?.length, `${type} leaves something`);
  assert.equal(new Set(GRAND_GEAR_IDS).size, GRAND_GEAR_IDS.length);
});

/* ------------------------------ suits ------------------------------ */

const U = 0.015;
const spot = new THREE.Vector3();
for (const suit of GRAND_SUITS) {
  test(`${suit.id}: ${suit.name} hangs sculpted pieces over a body of its own`, () => {
    const id = suit.id;
    assert.equal(setById(id).tier, suit.tier);
    assert.ok(BEAST_SETS.includes(id) && isRegalia(id), `${id} is a suit of sculpted pieces`);
    assert.ok(!GRAND_SUITS.some((s) => s !== suit && painterFor(s.id) === painterFor(id)), `${id} has a painter of its own`);
    for (const slot of CORE_SLOTS) {
      const pieces = buildTrophies(id, slot);
      assert.ok(pieces.length > 0, `${id} ${slot}`);
      for (const { at, r } of pieces) assert.ok(at && r.fine && filled(r.M) > 200, `${id} ${slot} ${at}`);
    }
    // No sleeve shows through the bracers.
    const { elbowR: arm, wristR } = buildHumanoid({ armor: { helm: id, chest: id, arms: id, legs: id, boots: id }, hd: true, style: 'real', kit: 'warrior' });
    arm.updateMatrixWorld(true);
    const inv = arm.matrixWorld.clone().invert();
    const rows = {};
    for (const piece of arm.children) {
      if (piece === wristR) continue;
      piece.traverse((o) => {
        if (!o.isMesh) return;
        const at = o.geometry.attributes.position;
        const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        const corners = [];
        for (let i = 0; i < at.count; i++) corners.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(m).divideScalar(U));
        const { array: index } = o.geometry.index;
        // Along the sides of every face, not only at its corners: a flat stretch of plate is one long face.
        const mark = (a, b) => {
          const steps = Math.max(1, Math.ceil(a.distanceTo(b)));
          for (let k = 0; k < steps; k++) {
            spot.lerpVectors(a, b, k / steps);
            const row = (rows[`${Math.round(spot.y / 2)},${Math.floor((Math.atan2(spot.z, spot.x) / Math.PI + 1) * 8) % 16}`] ||= { sleeve: 0, bracer: 0 });
            const of = piece.userData.trophy ? 'bracer' : 'sleeve';
            row[of] = Math.max(row[of], Math.hypot(spot.x, spot.z));
          }
        };
        for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) mark(corners[index[i + k]], corners[index[i + (k + 1) % 3]]);
      });
    }
    const both = Object.values(rows).filter((r) => r.sleeve && r.bracer);
    assert.ok(both.length > 60, `${id}: the bracer covers the forearm (${both.length})`);
    for (const r of both) assert.ok(r.sleeve <= r.bracer + 0.05, `${id}: the sleeve stands ${(r.sleeve - r.bracer).toFixed(1)} out of the bracer`);
  });
}

/* ------------------------------ weapons and shields ------------------------------ */

const shapes = new Map();
const own = (id, v) => {
  const key = `${v.M.sx}x${v.M.sy}x${v.M.sz}:${filled(v.M)}`;
  assert.ok(!shapes.has(key), `${id} is not ${shapes.get(key)} again`);
  shapes.set(key, id);
};

for (const g of WEAPONS) {
  test(`${g.id}: ${g.name} is sculpted, held and swung as a ${g.wtype} is`, () => {
    const { id } = g;
    assert.equal(g.item.held, id);
    assert.equal(g.item.icon, id);
    // The same answer from the item and from the held id alone: another hunter's figure knows only the id.
    assert.equal(weaponFamily(g.item, id), FAMILY[g.wtype] || weaponFamily(g.item, id), `${id} family`);
    assert.equal(weaponFamily({ kind: g.item.kind }, id), weaponFamily(g.item, id), `${id} family from its id alone`);
    if (COMBO[g.wtype]) assert.equal(comboStyle(g.item, id), COMBO[g.wtype], `${id} combo`);
    assert.equal(blocksShield(g.item), !['onesword', 'dagger', 'hammer'].includes(g.wtype), `${id} and a shield`);
    assert.equal(HIP_WEAPONS.has(id), ['onesword', 'dagger', 'hammer'].includes(g.wtype), `${id} on the hip`);
    assert.equal(TALL_KINDS.has(id), g.wtype === 'longbow', `${id} stands tall`);
    const v = buildWeaponVoxels(id);
    assert.ok(v.fine, `${id} is a sculpt`);
    const n = filled(v.M);
    assert.ok(n > (g.wtype === 'dagger' ? 12000 : 25000), `${id}: ${n} voxels`);
    own(id, v);
    // Nothing floats: every voxel is joined to the grip. (A pair of blades is one sculpt of two.)
    const grip = v.M.idx(v.ox, v.oy, v.oz);
    if (g.wtype !== 'dual') {
      assert.ok(v.M.data[grip], `${id} has something in the hand`);
      assert.equal(joined(v, grip), n, `${id} has loose voxels`);
    }
    if (g.item.kind === 'melee') {
      // A spear or a scythe is held as it was drawn, like every other in the game; the rest turn a quarter.
      assert.equal(gripRoll(id) + 0, ['spear', 'scythe'].includes(g.wtype) ? 0 : -Math.PI / 2, `${id} is stood on edge in the hand`);
      const trail = GRAND_TRAILS[id];
      assert.ok(trail, `${id} has a swing trail`);
      const top = (v.M.sz - v.oz) * v.size;
      if (g.wtype === 'scythe') {
        // Its blade runs out to the side from the head of the haft: the trail goes from there to the point.
        const side = v.ox * v.size;
        assert.ok(-trail.t[0] > side * 0.55 && -trail.t[0] <= side + 0.05, `${id} trail ends at ${-trail.t[0]}m, the blade at ${side.toFixed(2)}m`);
        assert.ok(trail.b[2] > top * 0.55 && trail.b[2] <= top + 0.05 && -trail.b[0] < -trail.t[0] - 0.1, `${id} trail starts at the haft`);
      } else {
        assert.ok(trail.t[2] > top * 0.55 && trail.t[2] <= top + 0.05, `${id} trail ends at ${trail.t[2]}m, the weapon at ${top.toFixed(2)}m`);
        assert.ok(trail.b[2] > 0 && trail.b[2] < trail.t[2] - 0.1, `${id} trail starts at ${trail.b[2]}m`);
      }
      assert.ok(Number.isInteger(trail.col) && Number.isInteger(trail.hot));
      assert.deepEqual(GRAND_SLASHES[id], { c: trail.col, h: trail.hot });
    } else if (g.wtype === 'staff') assert.ok(g.item.spell && g.item.proj, `${id} throws a spell`);
    else assert.ok(v.bowString && v.bowString.top[1] > 0.3 && v.bowString.bottom[1] < -0.3, `${id} is strung`);
  });
}

for (const g of wear('shield')) {
  test(`${g.id}: ${g.name} is a shield of its own`, () => {
    const v = buildShieldModel(g.set);
    assert.ok(v?.fine, `${g.id} is a sculpt`);
    const n = filled(v.M);
    assert.ok(n > 25000, `${g.id}: ${n} voxels`);
    assert.equal(joined(v), n, `${g.id} has loose voxels`);
    own(g.id, v);
  });
}

/* ------------------------------ trinkets, parts and flasks ------------------------------ */

for (const g of GRAND_TRINKETS) {
  test(`${g.id}: ${g.name} is a ${g.slot} of its own`, () => {
    const made = g.slot === 'neck' ? [buildNecklaceModel(g.id), buildNecklaceModel(g.id, true)] : [g.slot === 'ring' ? buildRingModel(g.id) : buildCapeModel(g.id)];
    for (const v of made) {
      assert.ok(v?.fine, `${g.id} is a sculpt`);
      assert.ok(filled(v.M) > 2000, `${g.id}: ${filled(v.M)} voxels`);
      own(g.id, v);
    }
  });
}

for (const [id, part] of Object.entries(GRAND_PARTS)) {
  test(`${id}: ${part.name} can be picked up and looked at`, () => {
    assert.equal(MATERIALS[id].name, part.name);
    const model = buildMaterialModel(id);
    assert.ok(model?.isObject3D, `${id} has a model`);
    let tris = 0;
    model.traverse((o) => { if (o.isMesh) tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; });
    assert.ok(tris > 400, `${id}: ${tris} triangles`);
  });
}

test('every flask is one of the goods', () => {
  for (const [id, f] of Object.entries(GRAND_FLASKS)) assert.equal(GOODS[id].name, f.name);
});

/* ------------------------------ how it is listed ------------------------------ */

test('every weapon and flask has an icon made from its own sculpt, and every suit words of its own in the catalogue', async () => {
  const { GRAND_ICONS } = await import('../src/ui/iconsGrand.js');
  for (const g of WEAPONS) assert.ok(GRAND_ICONS[g.id], `${g.id} has an icon`);
  for (const id of Object.keys(GRAND_FLASKS)) assert.ok(GRAND_ICONS[id], `${id} has an icon`);
  const drawn = Object.values(GRAND_ICONS).map((x) => JSON.stringify(x));
  assert.equal(new Set(drawn).size, drawn.length, 'no two alike');
  const catalog = readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  for (const s of GRAND_SUITS) assert.ok(s.blurb.length > 80 && /GRAND_SUITS/.test(catalog), `${s.id} has its own words in the catalog`);
});

test('the five pairs that are not two of the same show each blade in its own hand, and both on the back', () => {
  for (const [kind, other] of Object.entries({ vaelisdual: 'vaelisdusk', veydual: 'veyreply', amanitadual: 'amanitabride', farrowsdual: 'farrowscream', unfinisheddual: 'unfinishedshear' })) {
    const one = (k) => { let n = 0; buildHeld(k).traverse((o) => { if (o.isMesh) n += o.geometry.attributes.position.count; }); return n; };
    const seen = (g) => { let n = 0; g.traverse((o) => { if (o.isMesh) n += o.geometry.attributes.position.count; }); return n; };
    assert.notEqual(one(kind), one(other), `${kind}'s blades differ`);
    assert.equal(seen(buildOffhand(kind)), one(other));
    const m = buildHumanoid();
    syncCarriedWeapon(m, kind);
    assert.equal(seen(m.backSlot) + seen(m.hipSlot), one(kind) + one(other), `${kind} is carried as a pair`);
  }
});
