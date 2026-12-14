import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildHumanoid } from '../src/entities/humanoid.js';
import { NPC, NPC_DETAIL, npcDetail } from '../src/entities/ambient.js';

const tris = (m) => {
  let n = 0;
  m.root.traverse((o) => { if (o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return n;
};
const FOLK = { skin: 0xe0a878, hair: 0xd8d4cc, hairStyle: 'short', beard: true, tunic: 0xb8452f, sleeve: 0xb8452f, pants: 0x3f68a8, boots: 0x3a2a1f, hat: 'straw', seed: 8 };

test('an NPC on the hd realistic body is built like a hunter: finer, rounded, sculpted head, elves included', () => {
  for (const look of [FOLK, { ...FOLK, hat: null, ears: 'elf', beard: false }]) {
    const plain = buildHumanoid({ ...look, hero: false, style: 'real', kit: 'folk' });
    const hd = buildHumanoid({ ...look, hero: false, style: 'real', kit: 'folk', hd: true });
    assert.ok(tris(hd) > tris(plain) * 2, 'hd is the finer model');
    // Same joints for the animation code to drive.
    for (const k of ['hip', 'head', 'armL', 'armR', 'legL', 'legR']) assert.ok(hd[k] && plain[k], k);
    assert.equal(hd.hipY, plain.hipY);
  }
});

/** An NPC without a world: the swap only needs its look, its group and its model. */
function fakeNpc(x, z, look = FOLK) {
  const n = Object.create(NPC.prototype);
  n.def = { look, id: 'x' + x };
  n.x = x;
  n.z = z;
  n.obj = new THREE.Group();
  n.model = n.buildBody(false);
  n.hd = false;
  n.obj.add(n.model.root);
  return n;
}

test('an NPC swaps to the hd body and back, keeping its pose', () => {
  const n = fakeNpc(0, 0);
  const plain = n.model;
  plain.head.rotation.y = 0.3;
  plain.armR.rotation.x = -0.9;
  n.setDetail(true);
  assert.equal(n.hd, true);
  assert.notEqual(n.model, plain);
  assert.equal(n.obj.children.length, 1);
  assert.equal(n.obj.children[0], n.model.root);
  assert.equal(n.model.head.rotation.y, 0.3);
  assert.equal(n.model.armR.rotation.x, -0.9);
  n.setDetail(false);
  assert.equal(n.hd, false);
  assert.equal(n.model, plain, 'the plain body is kept, not rebuilt');
  assert.equal(n.obj.children[0], plain.root);
});

test('npcDetail rebuilds the nearest NPC in reach, one per call, within the preset\'s budget', () => {
  const near = NPC_DETAIL.low.near;
  const npcs = [fakeNpc(near + 5, 0), fakeNpc(3, 0), fakeNpc(1, 0), fakeNpc(2, 0)];
  assert.equal(npcDetail(npcs, 0, 0, 'low'), 'up');
  assert.deepEqual(npcs.map((n) => n.hd), [false, false, true, false], 'nearest first');
  npcDetail(npcs, 0, 0, 'low');
  npcDetail(npcs, 0, 0, 'low');
  assert.deepEqual(npcs.map((n) => n.hd), [false, true, true, true], 'one per call; out of reach stays plain');
  assert.equal(npcDetail(npcs, 0, 0, 'low'), null);

  // Walk away: once well past reach, every hd NPC goes back to plain in the same call.
  assert.equal(npcDetail(npcs, -(near + 8), 0, 'low'), null, 'within the slack, nothing changes');
  assert.equal(npcDetail(npcs, 500, 0, 'low'), 'down');
  assert.equal(npcs.filter((n) => n.hd).length, 0);

  // A full budget trades its farthest hd NPC for a nearer plain one.
  const crowd = Array.from({ length: NPC_DETAIL.low.max + 1 }, (_, i) => fakeNpc(1 + i, 0));
  for (let i = 0; i < NPC_DETAIL.low.max; i++) npcDetail(crowd, 0, 0, 'low');
  assert.equal(crowd.filter((n) => n.hd).length, NPC_DETAIL.low.max);
  assert.equal(crowd.at(-1).hd, false, 'over budget, the farthest stays plain');
  // The hunter turns round: the last NPC is now the nearest.
  assert.equal(npcDetail(crowd, crowd.at(-1).x + 0.5, 0, 'low'), 'down');
  assert.equal(npcDetail(crowd, crowd.at(-1).x + 0.5, 0, 'low'), 'up');
  assert.equal(crowd.at(-1).hd, true);
  assert.equal(crowd.filter((n) => n.hd).length, NPC_DETAIL.low.max);
});
