import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { Progress, BAG_SLOTS, STORAGE_SLOTS } from '../src/systems/progress.js';
import { Gathering } from '../src/systems/gather.js';
import { GROUND, gatherRoomFor, groundPrivate } from '../src/data/groundItems.js';
import { GROUND_ITEM_SIZE, groundItemMesh } from '../src/world/groundItemModel.js';
import { INVENTORY_FULL } from '../src/systems/stacks.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** A hunter whose bag holds `used` one-slot stacks of oak logs. */
function bag(used) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: used ? { oak_logs: used } : {}, materials: {}, crafted: {}, storage: Array.from({ length: STORAGE_SLOTS }, () => null) });
  return p;
}
const room = (p, s, catchId) => Gathering.prototype.gatherRoom.call({ game: { progress: p }, yieldOf: Gathering.prototype.yieldOf }, s, catchId);

test('a spill lies 5 minutes for its finder alone, then 5 more for everyone', () => {
  assert.equal(GROUND.spillPrivateMs, 5 * 60_000);
  assert.equal(GROUND.spillPublicMs, 5 * 60_000);
  const item = { privateUntil: 1000 };
  assert.equal(groundPrivate(item, 999), true);
  assert.equal(groundPrivate(item, 1000), false);
  assert.equal(groundPrivate({}, 0), false, 'a stack dropped from the bag is never private');
  assert.equal(gatherRoomFor({ birch_logs: 0 }, 'birch_logs'), 0);
  assert.equal(gatherRoomFor({ birch_logs: '3' }, 'birch_logs'), 3);
  assert.equal(gatherRoomFor({ birch_logs: -2 }, 'birch_logs'), 0);
  assert.equal(gatherRoomFor(null, 'birch_logs'), Infinity, 'an older page that does not say keeps the old way');
  assert.equal(gatherRoomFor({ other: 1 }, 'birch_logs'), Infinity);
});

test('the gatherer tells World 1 how much of the yield the bag still takes', () => {
  assert.deepEqual(room(bag(BAG_SLOTS), { kind: 'chop', node: { type: 'birch' } }), { birch_logs: 0 });
  assert.deepEqual(room(bag(BAG_SLOTS - 1), { kind: 'chop', node: { type: 'birch' } }), { birch_logs: 1 });
  assert.deepEqual(room(bag(BAG_SLOTS), { kind: 'mine', node: { type: 'copper' } }), { copper_ore: 0 });
  // A rare from the tree comes on top of the log: one free slot takes the log, not both.
  assert.deepEqual(room(bag(BAG_SLOTS - 1), { kind: 'chop', node: { type: 'bloodthorn' } }), { bloodthorn_logs: 1, bloodthorn_sap: 0 });
  assert.deepEqual(room(bag(BAG_SLOTS - 2), { kind: 'chop', node: { type: 'bloodthorn' } }), { bloodthorn_logs: 2, bloodthorn_sap: 1 });
  assert.equal(room(bag(0), { kind: 'chop', node: { type: 'no_such_tree' } }), null);
});

test('a spill is told to the hunter, and still counts as gathered for the journal', () => {
  const toasts = [];
  const counted = [];
  const game = {
    hud: { toast: (t) => toasts.push(t) },
    journal: { onGather: (id, n) => ({ id, n }) },
    applyJournal: (e) => counted.push(e),
  };
  Gathering.prototype.onSpilled.call({ game }, [{ id: 'birch_logs', qty: 1 }]);
  assert.equal(toasts[0], `${INVENTORY_FULL}: Birch logs dropped at your feet. Only you can see it for 5 minutes.`);
  assert.deepEqual(counted, [{ id: 'birch_logs', n: 1 }]);
});

test('a stack on the ground is the item\'s own 3D model, one size, with geometry of its own', () => {
  for (const [kind, id] of [['good', 'birch_logs'], ['good', 'copper_ore'], ['good', 'oak_logs'], ['part', 'budgescale'], ['material', 'budgescale']]) {
    const a = groundItemMesh(kind, id);
    assert.ok(a, `${kind} ${id} has a model`);
    const dims = new THREE.Box3().setFromObject(a).getSize(new THREE.Vector3());
    assert.ok(Math.abs(Math.max(dims.x, dims.y, dims.z) - GROUND_ITEM_SIZE) < 0.01, `${id} is drawn ${GROUND_ITEM_SIZE} across`);
    const b = groundItemMesh(kind, id);
    const geo = (o) => { const out = []; o.traverse((m) => { if (m.isMesh) out.push(m.geometry); }); return out; };
    assert.ok(geo(a).length > 0);
    assert.ok(geo(a).every((g) => !geo(b).includes(g)), 'disposing one stack leaves the next whole');
  }
  assert.equal(groundItemMesh('good', 'no_such_good'), null);
  assert.equal(groundItemMesh('held', 'potion'), null, 'held things keep their block');
});

test('the page sends the room, draws stacks as models, keeps quiet on its own spill and lets each stack lie its own time', () => {
  const main = src('../src/main.js');
  assert.match(main, /stackMesh\(k, id = null\) \{\s*const model = id \? groundItemMesh\(k, id\) : null;/);
  assert.match(main, /mesh = this\.stackMesh\(msg\.kind, msg\.item\)/);
  assert.match(main, /if \(!g\.spill\) this\.hud\.toast\(INVENTORY_FULL, 1400\);/);
  assert.match(main, /this\.time > \(k\.expireAt \?\? k\.bornAt \+ GROUND\.ttlMs \/ 1000 \+ 20\)/);
  assert.match(main, /k\.n = msg\.qty;/);
  const mmo = src('../src/net/mmo.js');
  const send = mmo.slice(mmo.indexOf('gatherNode(nodeId, done, catchId = null, room = null)'));
  assert.ok(send.length < mmo.length, 'gatherNode takes the room');
  assert.match(send.slice(0, 800), /encode\('gather', \{ node_id: String\(nodeId\), catch_id: catchId, request_id, \.\.\.\(room \? \{ room \} : \{\}\) \}\)/);
  assert.match(src('../src/systems/gather.js'), /\}, catchId, this\.gatherRoom\(s, catchId\)\)\) s\.serverPending = false;/);
});
