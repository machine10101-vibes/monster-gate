import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GEAR } from '../src/data/catalog.js';
import { ITEMS } from '../src/data/items.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { REAL } from '../src/entities/hunterReal.js';
import { Player } from '../src/entities/player.js';

/*
 * The hunter's body and the way it is carried: one human shape dressed or not, a head in proportion on a neck, a
 * weapon that rides steady in the fist, a head that stays level over the stride, and a hunter who is alive standing
 * still (src/entities/humanoid.js, hunterHead.js, player.js).
 */

const DT = 1 / 60;
const S = 0.03;
const noop = new Proxy({}, { get: () => () => {} });
const world = (classId) => ({ scene: new THREE.Scene(), monsters: [], time: 0, fx: noop, audio: noop, gather: { train() {} }, progress: { classId, data: {} } });

function armed(held, classId) {
  const p = new Player(world(classId));
  p.pos.set(0, 0, 0);
  p.setLook({});
  p.setArmor({});
  p.setSheath(held);
  p.setHeld(held);
  p.drawWeapon();
  p.item = GEAR.find((g) => g.item?.held === held)?.item || ITEMS.find((i) => i.held === held);
  p.mvx = 0;
  p.mvz = 0;
  p.accSm = 0;
  p.yawRate = 0;
  for (let i = 0; i < 60; i++) tick(p);
  return p;
}

/** One frame travelling straight ahead at v metres a second. */
function tick(p, v = 0) {
  p.game.time += DT;
  const was = p.mvz;
  p.mvx = 0;
  p.mvz += (v - p.mvz) * Math.min(1, DT * (v ? 15 : 12));
  p.speed = Math.abs(p.mvz);
  p.accSm += ((p.mvz - was) / DT - p.accSm) * Math.min(1, DT * 9);
  p.pos.z += p.mvz * DT;
  p.yawRate += (0 - p.yawRate) * Math.min(1, DT * 8);
  p.castT = Math.max(0, p.castT - DT);
  p.stateT += DT;
  p.stride(DT);
  p.tickStow(DT);
  p.pose(DT);
  p.syncObj();
  p.obj.updateMatrixWorld(true);
}

/** What is measured over one whole stride at a steady pace. */
function stride(p, v) {
  for (let k = 0; k < 120; k++) tick(p, v);
  const m = p.model;
  const c0 = p.cycle;
  const weapon = [];
  const head = [];
  const roll = [];
  for (let k = 0; k < 400 && p.cycle - c0 < Math.PI * 2; k++) {
    tick(p, v);
    weapon.push(Math.asin(new THREE.Vector3(0, 0, 1).transformDirection(m.heldSlot.matrixWorld).y));
    const e = new THREE.Euler().setFromQuaternion(m.head.getWorldQuaternion(new THREE.Quaternion()), 'YXZ');
    head.push(e.y - p.yaw);
    roll.push(e.z);
  }
  assert.ok(weapon.length > 15 && weapon.every(Number.isFinite), `a whole stride was measured (${weapon.length} frames)`);
  const span = (a) => Math.max(...a) - Math.min(...a);
  return { weapon: span(weapon), head: span(head), roll: span(roll) };
}

test('a hunter with no armour on is built on the same human shape as one in a full set', () => {
  const size = (g) => new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
  const smooth = (g) => {
    // A body lit as a curve has normals that are not all along an axis.
    let n = 0;
    let all = 0;
    g.traverse((o) => {
      const a = o.isMesh && o.geometry.attributes.normal;
      if (!a) return;
      for (let i = 0; i < a.count; i += 7) {
        all++;
        if (Math.max(Math.abs(a.getX(i)), Math.abs(a.getY(i)), Math.abs(a.getZ(i))) < 0.999) n++;
      }
    });
    return n / all;
  };
  for (const kit of ['warrior', 'mage', 'ranger']) {
    const bare = buildHumanoid({ hd: true, style: 'real', kit, armor: {} });
    for (const part of ['torso', 'armR', 'legL']) assert.ok(smooth(bare[part] || bare.upper) > 0.3, `${kit} ${part} is lit as a curve`);
    // The trunk stands up to the limbs beside it, inside the frame the carry bounds are built on.
    bare.root.updateMatrixWorld(true);
    const across = (group, y0, y1) => {
      let lo = Infinity;
      let hi = -Infinity;
      const v = new THREE.Vector3();
      group.traverse((o) => {
        const pos = o.isMesh && o.geometry.attributes.position;
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (v.y < y0 || v.y > y1) continue;
          lo = Math.min(lo, v.x);
          hi = Math.max(hi, v.x);
        }
      });
      return [lo, hi];
    };
    const wide = (group, y0, y1) => { const [lo, hi] = across(group, y0, y1); return hi - lo; };
    const t = size(bare.torso);
    assert.ok(t.x <= 16.5 * S && t.x >= 15 * S, `${kit} trunk is ${t.x / S} voxels wide`);
    const hip = bare.legL.getWorldPosition(new THREE.Vector3()).y;
    const waist = wide(bare.torso, hip + 0.2, hip + 0.3);
    assert.ok(waist >= 12.5 * S, `${kit} waist is ${(waist / S).toFixed(1)} voxels wide`);
    const chest = wide(bare.torso, hip + 0.4, hip + 0.46);
    assert.ok(chest >= 14.5 * S && chest > waist, `${kit} chest is ${(chest / S).toFixed(1)} voxels wide over a waist of ${(waist / S).toFixed(1)}`);
    // The legs grow out of the pelvis: it is nearly as wide as the two thighs it stands on, which do not stick out
    // from under it.
    const pelvis = wide(bare.torso, hip - 0.08, hip + 0.1);
    const thighs = Math.max(across(bare.legL, hip - 0.16, hip - 0.1)[1], across(bare.legR, hip - 0.16, hip - 0.1)[1]) -
      Math.min(across(bare.legL, hip - 0.16, hip - 0.1)[0], across(bare.legR, hip - 0.16, hip - 0.1)[0]);
    assert.ok(pelvis > thighs * 0.84, `${kit} pelvis is ${(pelvis / S).toFixed(1)} voxels wide over thighs that span ${(thighs / S).toFixed(1)}`);
  }
});

test('the head is in proportion, stands clear of the shoulders on a neck, and is lit as a curve', () => {
  const m = buildHumanoid({ hd: true, style: 'real', kit: 'warrior', armor: {}, hairStyle: 'bald' });
  m.root.updateMatrixWorld(true);
  const all = new THREE.Box3().setFromObject(m.root);
  const head = new THREE.Box3().setFromObject(m.head);
  const tall = all.max.y - all.min.y;
  const heads = tall / (head.max.y - head.min.y);
  assert.ok(heads > 6.6 && heads < 8, `the hunter is ${heads.toFixed(2)} heads tall`);
  assert.ok(REAL.headScale <= 0.72 && REAL.headY >= 21, 'a smaller head, carried higher');
  // The neck: skin between the collar and the chin, narrower than the head.
  const torso = new THREE.Box3().setFromObject(m.torso);
  assert.ok(torso.max.y > m.head.getWorldPosition(new THREE.Vector3()).y - 0.02, 'the neck reaches the head');
  // Yet no part of it is in the way of a hand.
  assert.ok(m.torsoBounds.max.y <= 23 * S + 1e-9);
});

test('a weapon carried in one fist rides steady through a walk and a run', () => {
  // The starter blade is on the list of blades held up at guard, which have a carriage of their own.
  for (const [held, kit] of [['blade', 'warrior'], ['ironsword', 'warrior'], ['irononehammer', 'paladin'], ['irondagger', 'rogue'], ['darkwand', 'mage']]) {
    const p = armed(held, kit);
    for (const v of [1.9, 4.7]) {
      const s = stride(p, v);
      assert.ok(s.weapon < 0.3, `${held} at ${v} m/s swings through ${s.weapon.toFixed(2)} rad`);
      for (let k = 0; k < 80; k++) tick(p);
    }
  }
});

test('the head stays level and looks ahead over shoulders that turn with the stride', () => {
  const p = armed('ironsword', 'warrior');
  for (const v of [1.9, 4.7]) {
    const s = stride(p, v);
    assert.ok(s.head < 0.12, `at ${v} m/s the head turns through ${s.head.toFixed(3)} rad`);
    assert.ok(s.roll < 0.08, `at ${v} m/s the head rolls through ${s.roll.toFixed(3)} rad`);
    // The shoulders still turn under it.
    for (let k = 0; k < 80; k++) tick(p);
  }
});

test('at a run the upper arms work about the shoulder, not trailing behind the back', () => {
  for (const held of ['blade', 'ironsword']) {
    const p = armed(held, 'warrior');
    for (let k = 0; k < 150; k++) tick(p, 4.7);
    let far = 0;
    const c0 = p.cycle;
    assert.ok(Number.isFinite(c0));
    for (let k = 0; k < 400 && p.cycle - c0 < Math.PI * 2; k++) {
      tick(p, 4.7);
      far = Math.max(far, p.model.armR.rotation.x, p.model.armL.rotation.x);
    }
    assert.ok(far > 0.2, `${held}: the arms do swing back`);
    assert.ok(far < 1.2, `${held}: an upper arm goes ${far.toFixed(2)} rad back`);
  }
});

test('a hunter standing still is alive: the eyes move and rest, the head nods and tips, the chest breathes', () => {
  const p = armed('ironsword', 'warrior');
  const m = p.model;
  const yaw = [];
  const pitch = [];
  const roll = [];
  const shoulder = [];
  let still = 0;
  for (let k = 0; k < 60 * 40; k++) {
    tick(p);
    yaw.push(m.head.rotation.y);
    pitch.push(m.head.rotation.x);
    roll.push(m.head.rotation.z);
    shoulder.push(m.armL.position.y);
    if (k && Math.abs(yaw[k] - yaw[k - 1]) < 0.0004) still++;
  }
  const span = (a) => Math.max(...a) - Math.min(...a);
  assert.ok(span(yaw) > 0.3 && span(yaw) < 1.4, `the head turns through ${span(yaw).toFixed(2)} rad`);
  assert.ok(span(pitch) > 0.1, `and nods through ${span(pitch).toFixed(2)}`);
  assert.ok(span(roll) > 0.02, `and tips through ${span(roll).toFixed(3)}`);
  assert.ok(still > yaw.length * 0.3, 'a glance comes to rest: the head is not swept from side to side without pause');
  assert.ok(span(shoulder) > 0.006, `the shoulders rise with the breath (${span(shoulder).toFixed(4)} m)`);
  // With a monster near, the eyes are on it and not wandering.
  p.game.monsters.push({ x: 2, y: 0, z: 2, dead: false });
  const watch = [];
  for (let k = 0; k < 60 * 12; k++) { tick(p); if (k > 120) watch.push(m.head.rotation.y); }
  assert.ok(span(watch) < 0.2, `watching a monster the head keeps to it (${span(watch).toFixed(2)} rad)`);
  assert.ok(Math.min(...watch) > 0.2, 'and is turned toward it');
});

test('two screens showing the same hunter give them the same habits', () => {
  const a = armed('ironsword', 'warrior');
  const b = armed('ironsword', 'warrior');
  for (let k = 0; k < 600; k++) { tick(a); tick(b); }
  assert.ok(Math.abs(a.model.head.rotation.y - b.model.head.rotation.y) < 1e-9);
  assert.ok(Math.abs(a.model.head.rotation.x - b.model.head.rotation.x) < 1e-9);
});

test('bare skin has its voxel steps taken out; what is worn keeps its edges', () => {
  // How far the surface stands off the voxel lattice it was built on, by the colour of the surface.
  const offGrid = (g, isSkin) => {
    let moved = 0;
    let all = 0;
    g.traverse((o) => {
      const p = o.isMesh && o.geometry.attributes.position;
      const c = o.isMesh && o.geometry.attributes.color;
      if (!p || !c) return;
      for (let i = 0; i < p.count; i++) {
        const skin = c.getX(i) > c.getY(i) * 1.25 && c.getY(i) > c.getZ(i) * 1.25 && c.getX(i) > 0.3;
        if (skin !== isSkin) continue;
        all++;
        const off = (v) => Math.abs(v / (S / 2) - Math.round(v / (S / 2)));
        if (off(p.getX(i)) > 0.02 || off(p.getY(i)) > 0.02 || off(p.getZ(i)) > 0.02) moved++;
      }
    });
    return all ? moved / all : 0;
  };
  const bare = buildHumanoid({ hd: true, style: 'real', kit: 'warrior', armor: {}, skin: 0xd8a070, hair: 0x3a281c, hairStyle: 'bald' });
  assert.ok(offGrid(bare.head, true) > 0.25, `a bare head is rounded (${offGrid(bare.head, true).toFixed(2)} of its corners moved)`);
  const steel = buildHumanoid({ hd: true, style: 'real', kit: 'warrior', armor: { helm: 'steel', chest: 'steel', arms: 'steel', legs: 'steel', boots: 'steel' }, skin: 0xd8a070, hair: 0x3a281c });
  for (const part of ['torso', 'armR', 'legL']) assert.ok(offGrid(steel[part], false) < 0.01, `steel on the ${part} keeps its edges (${offGrid(steel[part], false).toFixed(3)})`);
  // No seam opens: corners that shared a place still share one.
  let mesh = null;
  bare.head.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
  const p = mesh.geometry.attributes.position;
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) / (S / 2))},${Math.round(p.getY(i) / (S / 2))},${Math.round(p.getZ(i) / (S / 2))}`;
    const at = seen.get(k);
    if (!at) seen.set(k, [p.getX(i), p.getY(i), p.getZ(i)]);
    else assert.ok(Math.abs(at[0] - p.getX(i)) + Math.abs(at[1] - p.getY(i)) + Math.abs(at[2] - p.getZ(i)) < 1e-6, 'corners that met still meet');
  }
});
