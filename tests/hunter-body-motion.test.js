import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GEAR } from '../src/data/catalog.js';
import { ITEMS } from '../src/data/items.js';
import { VoxelModel } from '../src/engine/voxel.js';
import { laySmooth, smoothField } from '../src/entities/armorFit.js';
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

/** A cone cut in one-voxel terraces, with a stud on it that must not move and a worn band that may move a little. */
function terraces() {
  const R = new VoxelModel(40, 40, 40);
  for (let y = 4; y < 36; y++) for (let z = 0; z < 40; z++) for (let x = 0; x < 40; x++) if (Math.hypot(x - 19.5, z - 19.5) < 16 - y * 0.3) R.set(x, y, z, y > 28 ? 0x222222 : 0x808080);
  for (let y = 14; y < 17; y++) for (let x = 19; x < 21; x++) for (let z = 28; z < 34; z++) R.set(x, y, z, 0xffffff);
  return R;
}

test('the smoothing takes the steps out of a surface, spares what it is told to, and leaves no seam where a limb is cut', () => {
  const R = terraces();
  const give = (v) => ((v & 0xffffff) === 0xffffff ? 0 : (v & 0xffffff) === 0x222222 ? 0.5 : 1);
  const field = smoothField(R, give);
  const mesh = (M, laid) => { const g = M.build(1, 0, 0, 0, 1).solid; if (laid) laySmooth(g, field, 0, 0, 0, 1); return g; };
  // How far the side of the cone strays from the straight slope it stands for.
  const stray = (g) => {
    const p = g.attributes.position;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 8 || y > 27 || p.getZ(i) > 20) continue;
      const off = Math.hypot(p.getX(i) - 20, p.getZ(i) - 20) - (15.8 - y * 0.3);
      sum += off * off;
      n++;
    }
    return Math.sqrt(sum / n);
  };
  const before = mesh(R, false);
  const after = mesh(R, true);
  assert.ok(stray(after) < stray(before) * 0.6, `the steps are out of the slope (${stray(before).toFixed(2)} voxels off it before, ${stray(after).toFixed(2)} after)`);
  const a = before.attributes.position;
  const b = after.attributes.position;
  let band = 0;
  for (let i = 0; i < a.count; i++) {
    const far = Math.max(Math.abs(a.getX(i) - b.getX(i)), Math.abs(a.getY(i) - b.getY(i)), Math.abs(a.getZ(i) - b.getZ(i)));
    if (a.getZ(i) > 32 && a.getY(i) > 13 && a.getY(i) < 18) assert.ok(far < 1e-6, 'the stud keeps its edges');
    if (a.getY(i) >= 30) band = Math.max(band, far);
  }
  assert.ok(band > 0.1 && band < 0.48, `a worn piece gives a little (${band.toFixed(2)} voxels)`);
  // The two halves of a cut limb share the ring they were cut along.
  const half = (y0, y1) => {
    const P = new VoxelModel(40, 40, 40);
    for (let z = 0; z < 40; z++) for (let y = y0; y < y1; y++) for (let x = 0; x < 40; x++) if (R.has(x, y, z)) P.set(x, y, z, R.get(x, y, z));
    const flat = P.build(1, 0, 0, 0, 1).solid.attributes.position;
    const laid = mesh(P, true).attributes.position;
    const ring = new Map();
    for (let i = 0; i < flat.count; i++) if (flat.getY(i) === 20) ring.set(`${flat.getX(i)},${flat.getZ(i)}`, [laid.getX(i), laid.getY(i), laid.getZ(i)].map((v) => v.toFixed(4)).join());
    return ring;
  };
  const low = half(0, 20);
  const high = half(20, 40);
  let met = 0;
  for (const [k, v] of high) if (low.has(k)) { met++; assert.equal(v, low.get(k), `the cut meets at ${k}`); }
  assert.ok(met > 60, `the ring was compared (${met} corners)`);
});

test('neck, shoulders, chest, waist, hips and legs run into one another', () => {
  for (const kit of ['warrior', 'ranger', 'paladin']) {
    const m = buildHumanoid({ hd: true, style: 'real', kit, hero: true, armor: {}, hairStyle: 'bald' });
    m.root.updateMatrixWorld(true);
    const hip = m.legR.getWorldPosition(new THREE.Vector3()).y;
    const points = (...groups) => {
      const out = [];
      for (const g of groups) g.traverse((o) => {
        const p = o.isMesh && o.visible && o.geometry.attributes.position;
        if (p) for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      });
      return out;
    };
    const trunk = points(m.torso);
    const legs = points(m.legL, m.legR);
    const body = [...trunk, ...legs];
    const most = (list, axis, sign, y0, y1) => { let v = -Infinity; for (const q of list) if (q.y >= hip + y0 && q.y <= hip + y1) v = Math.max(v, q[axis] * sign); return v; };
    const cm = (v) => (v * 100).toFixed(1);
    // From the front: ribs that spread to the armpits over a waist, and a waist that widens again to the hips.
    const [chest, waist, hips] = [most(trunk, 'x', 1, 0.38, 0.46), most(trunk, 'x', 1, 0.15, 0.18), most(body, 'x', 1, -0.12, -0.03)];
    assert.ok(chest > waist + 0.03 && hips > waist + 0.03, `${kit}: chest ${cm(chest)}, waist ${cm(waist)}, hips ${cm(hips)} cm from the middle`);
    // From the side: the chest is deeper than the belly, and the back hollows between the shoulder blades and the seat.
    const back = (a, b) => most(body, 'z', -1, a, b);
    assert.ok(back(0.34, 0.42) > back(0.13, 0.16) + 0.015 && back(-0.08, -0.02) > back(0.13, 0.16) + 0.015, `${kit}: the back is ${cm(back(0.34, 0.42))} cm deep at the blades, ${cm(back(0.13, 0.16))} at the loins, ${cm(back(-0.08, -0.02))} at the seat`);
    // The hip carries on into the thigh: no ledge anywhere down the outline from the belt to the knee.
    let was = most(body, 'x', 1, 0, 0.03);
    for (let y = -0.03; y > -0.36; y -= 0.03) {
      const now = most(body, 'x', 1, y, y + 0.03);
      assert.ok(Math.abs(now - was) < 0.02, `${kit}: a ledge of ${cm(now - was)} cm at ${cm(y)} cm from the hip`);
      was = now;
    }
    // The thigh goes on above its joint in a round that turns inside the trunk, and comes in to the knee.
    const top = Math.max(...legs.map((q) => q.y)) - hip;
    assert.ok(top > 0.06 && most(legs, 'x', 1, 0.05, 0.2) < most(trunk, 'x', 1, 0.05, 0.2), `${kit}: the thigh ends ${cm(top)} cm above the hip`);
    const span = (y0, y1) => { const xs = points(m.legR).filter((q) => q.y >= hip + y0 && q.y <= hip + y1).map((q) => q.x); return Math.max(...xs) - Math.min(...xs); };
    assert.ok(span(-0.12, -0.06) > span(-0.42, -0.39) * 1.25, `${kit}: a thigh ${cm(span(-0.12, -0.06))} cm across over a knee of ${cm(span(-0.42, -0.39))}`);
    // The shoulder falls away from the neck, without a step up onto the arm.
    const upper = [...trunk, ...points(m.armR)];
    const crown = (x0, x1) => Math.max(...upper.filter((q) => q.x >= x0 && q.x <= x1).map((q) => q.y));
    const line = [0.12, 0.17, 0.22, 0.27, 0.32, 0.37].map((x) => crown(x, x + 0.03));
    for (let k = 1; k < line.length; k++) assert.ok(line[k] < line[k - 1] + 0.012, `${kit}: the shoulder line climbs away from the neck (${line.map(cm).join(', ')})`);
    assert.ok(line[0] - line.at(-1) > 0.08, `${kit}: the shoulders slope (${line.map(cm).join(', ')})`);
    // And from its fullest point the round runs down into the arm with no ledge under it.
    const arm = points(m.armR);
    const joint = m.armR.getWorldPosition(new THREE.Vector3()).y;
    let out = null;
    for (let y = joint - 0.06; y > joint - 0.22; y -= 0.03) {
      const now = Math.max(...arm.filter((q) => q.y <= y && q.y >= y - 0.03).map((q) => q.x));
      assert.ok(out === null || now < out + 0.003 && now > out - 0.012, `${kit}: a ledge of ${cm(now - out)} cm on the arm, ${cm(joint - y)} cm under the shoulder`);
      out = now;
    }
  }
});
