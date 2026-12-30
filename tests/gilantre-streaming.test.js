import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { NPC, npcDetail } from '../src/entities/ambient.js';
import { HIRELINGS, hireLooks, newHire } from '../src/data/hirelings.js';
import { HirelingNPC } from '../src/entities/hireling.js';
import { buildHeld, buildHumanoid } from '../src/entities/humanoid.js';
import { lookFrom } from '../src/entities/remote.js';
import { townQueue, TownQueue } from '../src/entities/townQueue.js';
import { packTownRig, unpackTownRig } from '../src/entities/townRig.js';

function travel(model) {
  const { packet, buffers } = packTownRig(model);
  return structuredClone(packet, { transfer: buffers });
}

function objects(model) {
  const out = [];
  model.root.updateMatrixWorld(true);
  model.root.traverse(o => out.push(o));
  return out;
}

function sameBytes(a, b) {
  assert.equal(a.constructor, b.constructor);
  const bytes = x => Buffer.from(x.buffer, x.byteOffset, x.byteLength);
  assert.ok(bytes(a).equals(bytes(b)));
}

test('Gilantre tavern models retain joints, paint, equipment shaders and mesh data across the worker', () => {
  for (const spec of HIRELINGS) {
    const { held, armor } = hireLooks(spec, newHire(1));
    const look = lookFrom('npc-hire_' + spec.id, { ...spec.look, cls: spec.cls });
    const original = buildHumanoid({ ...look, kit: spec.cls, armor, hd: true, style: 'real' });
    original.heldSlot.add(buildHeld(held));
    const rebuilt = unpackTownRig(travel(original));
    assert.ok(rebuilt.torsoBounds.equals(original.torsoBounds));
    for (const m of [original, rebuilt]) {
      m.armR.rotation.z = -0.37;
      m.head.rotation.y = 0.2;
      assert.equal(m.heldSlot.children.length, 1);
    }
    const a = objects(original), b = objects(rebuilt);
    assert.equal(a.length, b.length);
    const checked = new Set();
    for (const [i, src] of a.entries()) {
      const dest = b[i];
      assert.equal(src.visible, dest.visible);
      assert.ok(src.matrixWorld.equals(dest.matrixWorld));
      if (!src.isMesh) continue;
      assert.equal(src.castShadow, dest.castShadow);
      assert.equal(src.receiveShadow, dest.receiveShadow);
      const g = src.geometry, h = dest.geometry;
      if (g.index) sameBytes(g.index.array, h.index.array);
      for (const [key, attr] of Object.entries(g.attributes)) {
        assert.equal(attr.normalized, h.attributes[key].normalized);
        sameBytes(attr.array, h.attributes[key].array);
      }
      assert.equal(src.material.customProgramCacheKey(), dest.material.customProgramCacheKey());
      const stack = src.material.look?.stack;
      if (stack && !checked.has(stack)) {
        sameBytes(stack.texture.image.data, dest.material.look.stack.texture.image.data);
        checked.add(stack);
      }
    }
    assert.ok(checked.size);
  }
});

test('cancelled routes, changed outfits, unsupported materials and blocked workers fall back safely', () => {
  const worker = { postMessage() {}, terminate() {} }, q = new TownQueue(() => worker);
  const npc = {}, other = {};
  try {
    q.warm(npc, 'old', {});
    q.warm(other, 'other', {});
    assert.equal(q.job.npc, npc);
    q.forget(npc);
    worker.onmessage({ data: {} });
    assert.equal(q.ready.size, 0);
    q.warm(npc, 'old', {});
    worker.onmessage({ data: {} });
    assert.equal(q.take(npc, 'new'), null);
    assert.equal(q.ready.size, 0);
    q.warm(npc, 'new', {});
    worker.onmessage({ data: null });
    assert.equal(q.canBuild(npc, 'new'), false);
    assert.equal(q.canBuild(npc, 'replacement'), true);
    q.warm(other, 'other', {});
    worker.onerror();
    assert.equal(q.canBuild(other, 'other'), false);
    assert.equal(q.job, null);
  } finally { q.stop(); }
});

test('townsfolk prepare ahead, preserve pose at the detail boundary and release after retreat', () => {
  const game = {}, originalWorker = globalThis.Worker;
  globalThis.Worker = class {};
  const q = townQueue(game);
  let options;
  q.create = () => ({ postMessage(o) { options = o; }, terminate() {} });
  try {
    const npc = Object.assign(Object.create(NPC.prototype), {
      game, def: { look: { seed: 4 } }, x: 0, z: 0, obj: new THREE.Group(), hd: false,
    });
    const plain = npc.model = npc.buildBody(false);
    npc.obj.add(plain.root);
    plain.head.rotation.y = 0.4;
    plain.hip.position.y = plain.hipY + 0.02;
    assert.equal(npcDetail([npc], 50, 0), null);
    assert.ok(options.hd);
    assert.equal(npcDetail([npc], 29, 0), null);
    assert.equal(npc.model, plain);
    q.finish(travel(buildHumanoid(options)));
    npc.buildBody = () => assert.fail('synchronous rebuild');
    assert.equal(npcDetail([npc], 31, 0), null);
    assert.equal(npcDetail([npc], 29, 0), 'up');
    assert.equal(npc.model.head.rotation.y, 0.4);
    assert.equal(npc.model.hip.position.y, plain.hip.position.y);
    assert.equal(npcDetail([npc], 80, 0), 'down');
    assert.equal(npc.model, plain);
    assert.equal(q.ready.size, 0);
  } finally {
    q.stop();
    if (originalWorker === undefined) delete globalThis.Worker;
    else globalThis.Worker = originalWorker;
  }
});

test('a cold tavern arrival still permits conversation, drops out of range and does not build twice', () => {
  const originalWorker = globalThis.Worker;
  globalThis.Worker = class {};
  const game = {
    scene: new THREE.Scene(), player: { pos: new THREE.Vector3(414, 3, 132) }, remotes: new Map(),
    world: { heightAt: () => 3, npcSpots: { bar: { x: 414, z: 132 } }, circle() {} },
    progress: { hunterLevel: 1 }, hud: { placePlate() {}, plate() {}, removePlate() {} },
    screenOf: () => [0, 0, true], time: 1,
  };
  const q = townQueue(game);
  let jobs = 0;
  q.create = () => ({ postMessage() { jobs++; }, terminate() {} });
  try {
    const spec = HIRELINGS.find(s => s.id === 'ashdown');
    const n = new HirelingNPC(game, { hire: spec.id, name: spec.name, spot: 'bar', id: 'hire_' + spec.id, yaw: 0 });
    n.update(0.016);
    assert.ok(n.near && n.hunter.obj.visible);
    const held = hireLooks(spec, newHire(1)).held;
    assert.equal(n.hunter.heldKind, held);
    assert.equal(n.hunter.sheathKind, held);
    assert.ok(n.hunter.body.bowStr);
    assert.equal(n.hunter.body.nockArrow, null);
    assert.equal(jobs, 0);
    game.player.pos.x += 125;
    n.update(0.016);
    assert.equal(n.hunter, null);
    assert.equal(n.near, false);
    game.player.pos.x -= 50;
    n.update(0.016);
    assert.equal(jobs, 1);
    assert.equal(n.hunter, null);
    game.player.pos.x += 50;
    n.update(0.016);
    q.finish({});
    assert.equal(q.ready.size, 0);
  } finally {
    q.stop();
    if (originalWorker === undefined) delete globalThis.Worker;
    else globalThis.Worker = originalWorker;
  }
});
