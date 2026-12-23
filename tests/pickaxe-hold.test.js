import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildWeaponVoxels, gripRoll, WEAPON_SIZE, PICK_SCALE } from '../src/entities/weaponModels.js';
import { weaponFamily, blocksShield, isTwoHandedFamily } from '../src/entities/weaponCombat.js';
import { GEAR } from '../src/data/catalog.js';
import { buildHeld } from '../src/entities/humanoid.js';
import { METALS } from '../src/data/metals.js';

const length = (kind) => new THREE.Box3().setFromObject(buildHeld(kind)).getSize(new THREE.Vector3()).z;

test('every pickaxe is drawn a little bigger than its sculpt; other tools keep their size', () => {
  assert.ok(PICK_SCALE > 1 && PICK_SCALE <= 1.3, 'slightly bigger, not a different tool');
  for (const kind of ['pick', ...METALS.map((m) => `${m.id}pickaxe`)]) {
    assert.equal(buildWeaponVoxels(kind).size, WEAPON_SIZE * PICK_SCALE, kind);
  }
  for (const kind of ['axe', 'ironhatchet', 'ironhammer']) {
    assert.equal(buildWeaponVoxels(kind).size, WEAPON_SIZE, kind);
  }
  // The sword is sculpted at a finer grain (forgeKit.js) but is as long as it was: about 1.3 m from the hand.
  const sword = buildWeaponVoxels('ironsword');
  const reach = (sword.M.sz - sword.oz) * sword.size;
  assert.ok(sword.size < WEAPON_SIZE && Math.abs(reach - 1.3) < 0.06, `the sword reaches ${reach.toFixed(2)} m`);
});

test('in the hand the pickaxe is longer by the same factor, grip still at the hand', () => {
  // The iron pickaxe shares the hatchet's haft length at sculpt size (-8..68 against -6..66), so it now clearly outreaches it.
  const pick = length('ironpickaxe');
  const hatchet = length('ironhatchet');
  assert.ok(pick > hatchet * 1.15, `pickaxe ${pick.toFixed(3)} m vs hatchet ${hatchet.toFixed(3)} m`);
  const box = new THREE.Box3().setFromObject(buildHeld('ironpickaxe'));
  assert.ok(box.min.z < 0 && box.max.z > 0, 'the grip (the hand, z = 0) is still on the haft');
});

test('a pickaxe is a one-handed tool, carried like the other one-handed weapons', () => {
  const picks = GEAR.filter((g) => g.wtype === 'pickaxe');
  assert.ok(picks.length >= METALS.length, 'every metal has its pickaxe');
  for (const g of picks) {
    const fam = weaponFamily(g, g.held);
    assert.equal(fam, 'hammer', `${g.id}: one-handed, not the two-handed axe its name suggests`);
    assert.ok(!isTwoHandedFamily(fam), g.id);
    assert.equal(blocksShield(g), false, `${g.id}: its gear is sword-and-shield`);
  }
  assert.equal(weaponFamily({ kind: 'melee' }, 'pick'), 'hammer', 'the starter pick too');
  // Words that only look like a pick keep their own families.
  assert.equal(weaponFamily({ kind: 'melee' }, 'yetispear'), 'spear');
  assert.equal(weaponFamily({ kind: 'melee' }, 'yetikingaxe'), 'heavy');
  assert.equal(weaponFamily({ kind: 'melee', style: 'swordshield' }, 'ironhatchet'), 'sword');
});

test('a pick is held spike-down: the point hangs at rest and leads the mining stroke', () => {
  // The pick head is sculpted with its spike along +y; a half turn about the haft puts it below the haft at rest.
  for (const kind of ['pick', 'ironpickaxe', 'dragonitepickaxe']) assert.equal(gripRoll(kind), Math.PI, kind);
  const slot = new THREE.Object3D();
  slot.rotation.z = gripRoll('ironpickaxe');
  const spike = new THREE.Vector3(0, 1, 0).applyEuler(slot.rotation);
  assert.ok(spike.y < -0.99, 'with the haft level, the spike points at the ground');
  assert.equal(gripRoll('irononehammer'), -Math.PI / 2, 'hammers keep their own hold');
  assert.equal(gripRoll('ironhatchet'), Math.PI, 'a hatchet has one edge, sculpted along +y too: it faces down and ahead, not back at the hunter');
});
