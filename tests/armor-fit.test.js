import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { VoxelModel } from '../src/engine/voxel.js';
import { GEAR } from '../src/data/catalog.js';
import { PAINTER_SETS } from '../src/entities/armorSets.js';
import { density, fineArmor, fitTorso, limbPiece, partingRow, tieLoose } from '../src/entities/armorFit.js';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { REAL } from '../src/entities/hunterReal.js';
import { buildRelicModel } from '../src/entities/relicModels.js';

const SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
const piecesOf = (id) => Object.fromEntries(SLOTS.filter((slot) => GEAR.some((g) => g.set === id && g.slot === slot)).map((slot) => [slot, id]));
const SETS = PAINTER_SETS.filter((id) => Object.keys(piecesOf(id)).length);
const LOOK = { hero: true, hd: true, style: 'real', kit: 'warrior', skin: 0xd8a070, hair: 0x3a281c, hairStyle: 'messy' };
const wearing = (armor, more = {}) => buildHumanoid({ ...LOOK, armor, ...more });

/** The extent of a part's own meshes in its own space, without the trophies and weapons mounted on it. */
function extent(group) {
  const box = new THREE.Box3();
  group.updateMatrixWorld(true);
  const back = group.matrixWorld.clone().invert();
  group.traverse((o) => { if (o.isMesh) box.union(o.geometry.boundingBox.clone().applyMatrix4(back.clone().multiply(o.matrixWorld))); });
  return box;
}

/** The colours of a mesh's vertices, as light; armour keeps them as they were painted. */
function coloursOf(o) {
  const c = o.isMesh && o.geometry.attributes.color;
  if (!c || !(c.array instanceof Uint8Array)) return c;
  const light = (v) => (v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return { count: c.count, getX: (i) => light(c.getX(i)), getY: (i) => light(c.getY(i)), getZ: (i) => light(c.getZ(i)) };
}

/** The linear colour a mesh vertex would have for this sRGB colour, for finding a colour on a model. */
function countColour(group, hex, near = 0.02) {
  const want = new THREE.Color(hex);
  let n = 0;
  group.traverse((o) => {
    const c = coloursOf(o);
    if (!c) return;
    for (let i = 0; i < c.count; i += 4) if (Math.abs(c.getX(i) - want.r) + Math.abs(c.getY(i) - want.g) + Math.abs(c.getZ(i) - want.b) < near) n++;
  });
  return n;
}

test('the chest a painter drew arrives on the body whole: every band and stud of it is still there', () => {
  // A cuirass painted in bands of its own colours over the block torso, with a row of studs down the front.
  const T = new VoxelModel(26, 56, 18);
  T.box(5, 16, 5, 21, 34, 13, 0x111111);
  const before = T.data.slice();
  const colours = [];
  for (let y = 16; y < 34; y++) {
    const c = (0x20 + y * 6) * 0x10000 + 0x4080;
    colours.push(c);
    for (let z = 4; z < 14; z++) for (let x = 5; x < 21; x++) if (z === 4 || z === 13 || x === 5 || x === 20) T.set(x, y, z, c);
  }
  for (let y = 18; y < 32; y += 4) T.set(13, y, 14, 0x00ff88);
  const R = fitTorso(T, before, new VoxelModel(52, 112, 36), 16, 0.84);
  const seen = new Map();
  for (const v of R.data) if (v) seen.set(v & 0xffffff, (seen.get(v & 0xffffff) || 0) + 1);
  for (const c of colours) assert.ok(seen.get(c) > 60, `band ${c.toString(16)} is still there`);
  assert.ok(seen.get(0x00ff88) >= 16, 'the studs are still there');
  // And it is a body now: the corners are gone, the waist is narrower than the chest.
  const width = (row) => {
    let lo = 99;
    let hi = -1;
    for (let x = 0; x < 52; x++) if (R.has(x, row, 18)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    return hi - lo + 1;
  };
  assert.ok(width((16 + 12) * 2) > width((16 + 6) * 2) + 1, 'the waist is drawn in');
  assert.equal(width((16 + 12) * 2) % 2, 0, 'both sides alike');
});

test('a diagonal is drawn as a line, a check pattern and the body beside a plate are left alone', () => {
  const M = new VoxelModel(8, 8, 3);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) M.set(x, y, 1, x > y ? 0xc02020 : 0x2020c0);
  const E = fineArmor(M, () => true);
  let mixed = 0;
  for (let y = 1; y < 7; y++) for (let x = 1; x < 7; x++) {
    const c = new Set([E.get(x * 2, y * 2, 2), E.get(x * 2 + 1, y * 2, 2), E.get(x * 2, y * 2 + 1, 2), E.get(x * 2 + 1, y * 2 + 1, 2)]);
    if (c.size > 1) mixed++;
  }
  assert.ok(mixed >= 5, 'the voxels along the diagonal are cut across');
  const C = new VoxelModel(6, 6, 3);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) C.set(x, y, 1, (x + y) % 2 ? 0xc02020 : 0x2020c0);
  const K = fineArmor(C, () => true);
  for (let y = 2; y < 10; y++) for (let x = 2; x < 10; x++) assert.equal(K.get(x, y, 2) & 0xffffff, C.get(x >> 1, y >> 1, 1) & 0xffffff);
});

test('nothing hangs in the air: loose work is tied to the piece it belongs to', () => {
  const M = new VoxelModel(16, 16, 16);
  M.box(4, 4, 4, 12, 12, 12, 0x808080);
  const before = M.data.slice();
  M.set(8, 14, 8, 0xffcc00);
  M.set(1, 8, 8, 0xffcc00);
  M.set(0, 0, 0, 0xffcc00);
  tieLoose(M, before, 3);
  assert.ok(M.has(8, 13, 8) && M.has(8, 12, 8), 'the stud above has a stalk');
  assert.ok(M.has(2, 8, 8) && M.has(3, 8, 8), 'and so has the one beside it');
  assert.ok(!M.has(1, 0, 0), 'what is farther off than a fixing reaches is left as drawn');
});

test('the space round a voxel is the same worked out whole or in bands', () => {
  const M = new VoxelModel(12, 30, 12);
  for (let y = 2; y < 28; y++) for (let z = 3; z < 9; z++) for (let x = 3 + (y % 5 === 0 ? 1 : 0); x < 9; x++) M.set(x, y, z, 0x777777);
  const all = density(M);
  const bands = density(M, 2, density(M, 2, density(M, 2, null, 0, 9), 9, 17), 17, 30);
  for (let i = 0; i < all.length; i++) assert.ok(Math.abs(all[i] - bands[i]) < 1e-6);
});

test('every set keeps the clearance the arms swing in, and its two sides match', () => {
  for (const id of SETS) {
    const m = wearing(piecesOf(id));
    const { min, max } = m.torsoBounds;
    assert.ok(max.x <= 0.2701 && min.x >= -0.2701 && max.z <= 0.2701, `${id}: chest ${min.x.toFixed(3)}..${max.x.toFixed(3)}, front ${max.z.toFixed(3)}`);
    // The limbs of a pair are mirrored about their own joints.
    for (const [l, r] of [['elbowL', 'elbowR'], ['kneeL', 'kneeR']]) {
      const L = extent(m[l].children[0]);
      const R = extent(m[r].children[0]);
      assert.ok(Math.abs(L.min.x + R.max.x) < 0.001 && Math.abs(L.max.x + R.min.x) < 0.001, `${id}: ${l} and ${r}`);
    }
  }
});

test('a bent joint is closed: each half of a limb ends in a round inside the other', () => {
  const R = new VoxelModel(28, 60, 28);
  for (let y = 0; y < 60; y++) for (let z = 6; z < 22; z++) for (let x = 6; x < 22; x++) R.set(x, y, z, y < 30 ? 0xaa3333 : 0x3333aa);
  const upper = limbPiece(R, 30, 60, ['bottom'], [14, 14]);
  const lower = limbPiece(R, 0, 30, ['top'], [14, 14]);
  const width = (P, y) => { let n = 0; for (let x = 0; x < 28; x++) if (P.has(x, y, 14)) n++; return n; };
  assert.ok(width(upper, 29) > 0 && width(upper, 26) > 0 && width(lower, 30) > 0 && width(lower, 33) > 0, 'both reach past the joint');
  assert.ok(width(upper, 25) < width(upper, 29) && width(upper, 29) < 16, 'and are rounded off');
  assert.ok(width(lower, 30) < width(upper, 29), 'the lower one goes inside the upper one');
  assert.equal(upper.get(14, 28, 14) & 0xffffff, 0x3333aa, 'made of what the piece is made of');
});

test('a cuff just over the elbow goes with the gauntlet it finishes', () => {
  const R = new VoxelModel(28, 60, 28);
  R.box(5, 0, 5, 23, 28, 23, 0x333333);
  R.box(4, 28, 4, 24, 30, 24, 0xffffff);
  R.box(8, 30, 8, 20, 60, 20, 0x222266);
  assert.equal(partingRow(R, 28), 30, 'parted over the cuff');
  assert.equal(partingRow(R, 14), 14, 'and at the joint where there is none');
  // Grandiose leather has such a band: all of its white moves with the forearm.
  const m = wearing({ arms: 'grandioseleather' });
  const white = (g) => {
    let n = 0;
    g.traverse((o) => {
      const c = !o.userData.trophy && coloursOf(o);
      if (c) for (let i = 0; i < c.count; i++) if (Math.min(c.getX(i), c.getY(i), c.getZ(i)) > 0.6) n++;
    });
    return n;
  };
  assert.ok(white(m.elbowR.children[0]) > 200, 'the band is on the forearm');
});

test('a set that paints no belt is worn with the brown belt the class wears', () => {
  const brown = (g) => {
    let n = 0;
    g.traverse((o) => {
      const c = coloursOf(o);
      const p = c && o.geometry.attributes.position;
      if (c) for (let i = 0; i < c.count; i++) if (p.getY(i) > 0.01 && p.getY(i) < 0.07 && c.getX(i) < 0.05 && c.getX(i) > c.getZ(i) * 1.4) n++;
    });
    return n;
  };
  for (const id of ['platinum', 'holyset', 'demonset', 'yetiset']) assert.ok(brown(wearing({ chest: id }, { parts: ['torso'] }).upper) > 300, id);
});

test('a hat is worn over hair, and none of it comes out above the brim', () => {
  for (const id of ['meadowrobes', 'highlandrobes', 'starfleecerobes']) {
    const HAIR = 0xff00ff;
    const hatted = wearing({ helm: id }, { hair: HAIR }).head;
    const isHair = (c, i) => c.getX(i) > 0.3 && c.getY(i) < 0.05 && c.getZ(i) > 0.3;
    let n = 0;
    let top = -1;
    let all = -1;
    hatted.updateMatrixWorld(true);
    hatted.traverse((o) => {
      const c = coloursOf(o);
      if (!c) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < c.count; i++) {
        all = Math.max(all, p.getY(i));
        if (isHair(c, i)) { n++; top = Math.max(top, p.getY(i)); }
      }
    });
    assert.ok(n > 400, `${id}: hair shows under the hat`);
    assert.ok(top < 0.39 && all > top + 0.03, `${id}: hair to ${top.toFixed(3)}, hat to ${all.toFixed(3)}`);
  }
  assert.equal(countColour(wearing({ helm: 'meadowrobes' }, { hair: 0xff00ff, hairStyle: 'bald' }).head, 0xff00ff), 0, 'a bald hunter stays bald');
});

test('a fur cap comes down to the hairline at the back, and starter sets keep the class scarf', () => {
  // Hair that faces backwards; what is under the cap and faces up or down is not seen.
  const behind = (head) => {
    let n = 0;
    head.traverse((o) => {
      const c = coloursOf(o);
      if (!c) return;
      const p = o.geometry.attributes.position;
      const d = o.geometry.attributes.normal;
      for (let i = 0; i < c.count; i++) if (p.getZ(i) < -0.03 && d.getZ(i) < -0.6 && c.getX(i) > 0.3 && c.getY(i) < 0.05 && c.getZ(i) > 0.3) n++;
    });
    return n;
  };
  const hair = { hair: 0xff00ff };
  assert.ok(behind(wearing({}, hair).head) > 500, 'hair at the back of a bare head');
  for (const id of ['rimefurs', 'bearfurs', 'tigerfurs']) assert.equal(behind(wearing({ helm: id }, hair).head), 0, id);
  const green = (id) => {
    let n = 0;
    wearing({ chest: id }, { kit: 'ranger', parts: ['torso'] }).upper.traverse((o) => {
      const c = coloursOf(o);
      if (c) for (let i = 0; i < c.count; i++) if (c.getY(i) > c.getX(i) * 1.5 && c.getY(i) > c.getZ(i) * 1.3) n++;
    });
    return n;
  };
  assert.ok(green('noviceleather') > 1000 && green('footpad') > 1000, 'green scarf');
});

test('an open helm leaves the eyes clear and a closed one covers them', () => {
  // Looked at from the front through the middle of an eye: what is met first?
  const first = (id) => {
    const m = wearing({ helm: id });
    m.root.updateMatrixWorld(true);
    const box = extent(m.head);
    const ray = new THREE.Raycaster();
    const out = [];
    // The middle of an eye, measured on the head at the size it was first worn at (0.76) and following its size since.
    const k = REAL.headScale / 0.76;
    for (const x of [-0.068 * k, 0.068 * k]) {
      const from = m.head.localToWorld(new THREE.Vector3(x, 0.1425 * k, box.max.z + 1));
      ray.set(from, new THREE.Vector3(0, 0, -1).transformDirection(m.head.matrixWorld));
      const hit = ray.intersectObject(m.head, true)[0];
      out.push(hit ? box.max.z + 1 - hit.distance / m.head.getWorldScale(new THREE.Vector3()).z : null);
    }
    return out;
  };
  const bare = first(undefined);
  for (const id of ['mithril', 'holyset', 'cyclopsset', 'budgecloth', 'varkarncloth', 'meadowrobes', 'pirateset']) for (const [i, z] of first(id).entries()) assert.ok(Math.abs(z - bare[i]) < 0.035, `${id}: eye ${i} at ${z} (bare ${bare[i]})`);
  for (const id of ['iron', 'steel', 'magmaset', 'grimthreshset']) for (const [i, z] of first(id).entries()) assert.ok(z > bare[i] - 0.01, `${id}: covered eye ${i}`);
});

test('a relic helm is drawn in to the skull and still covers it', () => {
  const relic = GEAR.find((g) => g.slot === 'helm' && g.set?.startsWith('relic')).set;
  const sculpt = buildRelicModel(relic);
  const wide = (sculpt.M.sx - 2) * sculpt.size;
  const m = wearing({ helm: relic });
  const head = m.head.children[0].children.length > 1 ? m.head.children[0] : m.head;
  const casque = head.children[head.children.length - 1];
  const worn = extent(casque);
  assert.ok(worn.max.x - worn.min.x < wide - 0.03, 'narrower than the sculpt');
  const skull = head.children[0].geometry.boundingBox;
  assert.ok(worn.max.x > skull.max.x && worn.min.x < skull.min.x && worn.min.z < skull.min.z, 'the head is inside it');
  assert.ok(worn.max.y > skull.max.y, 'and under it');
});

test('what is mounted on a set stands out of the armour, in one piece', () => {
  // Pieces that were buried when the fit moved them in with the body: a pincer, a lure, a cage of scales, a crystal.
  const joints = { forearm: 'elbowR', knee: 'kneeR', foot: 'ankleR', shoulder: 'shoulderR' };
  for (const [id, slot, at] of [['bellwardenset', 'arms', 'forearm'], ['velthraset', 'arms', 'forearm'], ['varkarnset', 'arms', 'forearm'], ['sobekarset', 'arms', 'forearm'], ['skyrendleather', 'arms', 'forearm'], ['darksyceset', 'legs', 'knee'], ['budgeset', 'legs', 'knee'], ['varkarnset', 'boots', 'foot']]) {
    const m = wearing(piecesOf(id));
    const part = m[joints[at]];
    part.updateMatrixWorld(true);
    const back = part.matrixWorld.clone().invert();
    // Seen square on (the outside of a forearm, the front of a knee or a foot), what is nearest at each spot?
    const seen = new Map();
    const v = new THREE.Vector3();
    part.traverse((o) => {
      if (!o.isMesh) return;
      let is;
      for (let p = o; p && p !== part; p = p.parent) is ??= p.userData.trophy;
      if (is && is !== at) return;
      const pos = o.geometry.attributes.position;
      const M = back.clone().multiply(o.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M);
        const [deep, side] = at === 'forearm' ? [v.x, v.z] : [v.z, v.x];
        const key = `${Math.round(v.y / 0.015)} ${Math.round(side / 0.015)}`;
        const spot = seen.get(key) ?? seen.set(key, { on: -1, off: -1 }).get(key);
        spot[is ? 'on' : 'off'] = Math.max(spot[is ? 'on' : 'off'], deep);
      }
    });
    const spots = [...seen.values()].filter((p) => p.on > 0);
    const clear = spots.filter((p) => p.on > p.off).length;
    assert.ok(spots.length > 20, `${id} ${at} is mounted`);
    assert.ok(clear / spots.length > 0.5, `${id} ${at}: ${clear} of ${spots.length} spots stand out`);
  }
});
