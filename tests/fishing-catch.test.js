import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { Gathering } from '../src/systems/gather.js';
import { FISH } from '../src/data/gathering.js';
import { NODE_RESPAWN } from '../server/content.js';
import { blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { CATCH_AT, CATCH_TIME, catchHand, heldFish, lidOpen } from '../src/systems/catchHaul.js';
import { rodTip, strokeEvents } from '../src/systems/gatherFx.js';
import { CHARTER_FISH_SPOTS, FISHING_CHARTER } from '../src/data/fishingCharter.js';
import { buildFishingCharterDen } from '../src/world/fishingCharterDen.js';
import { fishingStatus } from '../src/systems/fishFeel.js';

const DT = 1 / 60;
const quiet = () => new Proxy({}, { get: () => () => {} });

function fakeGame(extra = {}) {
  const mat = new THREE.MeshBasicMaterial();
  return {
    scene: new THREE.Scene(), monsters: [], time: 1.5, fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(),
    world: { mats: { solid: mat, glow: mat }, heightAt: () => 0, rockNodes: [], treeNodes: [], fishSpots: [] },
    ...extra,
  };
}

const catchAct = (u, { fish = 'trout', dip = 0, hk = 'fishrod' } = {}) => cleanAct({ s: 'gather', t: 5, d: 0, c: 0, hk, g: ['catch', u, dip], gr: 1, fi: fish, fl: [0, -0.4, 5] });

function landing(opts) {
  const game = fakeGame();
  const remote = new RemoteHunter(game, 'angler', 'Angler');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  const at = (u, frames = 1) => {
    for (let i = 0; i < frames; i++) {
      remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: catchAct(u, opts) });
      remote.update(DT);
    }
    return remote.body;
  };
  return { game, remote, at };
}

test('the fish landed rides with the act through the world\'s checks', () => {
  const sent = captureAct({ state: 'gather', heldKind: 'fishrod', gatherReady: true, gAnim: { name: 'catch', u: 0.4, dip: 0, fish: 'salmon' } }, { line: [1, 2, 3] });
  const act = cleanAct(JSON.parse(JSON.stringify(sent)));
  assert.deepEqual([act.g, act.fi], [['catch', 0.4, 0], 'salmon']);
  assert.equal(cleanAct({ s: 'gather', g: ['catch', 0.4, 0], fi: '<b>' }).fi, undefined, 'only a plain id');
  assert.equal(cleanAct({ s: 'gather', g: ['wait', 0.4, 0], fi: 'trout' }).fi, undefined, 'only while landing it');
  assert.equal(blendAct(act, { ...act, g: ['catch', 0.5, 0] }, 0.5).fi, 'salmon');
});

test('landing a fish is over before any fishing spot is ready again', () => {
  for (const id of Object.keys(FISH)) assert.ok((NODE_RESPAWN[id] ?? 12) > CATCH_TIME + 1, id);
});

test('every catch hangs from the hand at a size a hunter can hold', () => {
  for (const id of Object.keys(FISH)) {
    const g = heldFish(id);
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.y > 0.2 && size.y <= 1.001 && Math.max(size.x, size.z) <= 0.73, `${id}: ${size.toArray().map((v) => v.toFixed(2))}`);
    assert.ok(Math.abs(box.max.y) < 1e-6, `${id} hangs below its grip`);
  }
  assert.equal(heldFish('nothing'), null);
});

test('the fish comes from the water to the hand, is raised above the head, and goes into the bag', () => {
  const { remote, at } = landing();
  const start = at(0.01, 40);
  assert.ok(start.haul.root.position.z > 4, 'out at the float');
  assert.ok(start.haul.root.position.y < 0, 'in the water');
  assert.ok(start.haul.hooked && remote.gatherLook.line.visible, 'on the line');
  const hand = new THREE.Vector3();
  const head = new THREE.Vector3();
  const high = at(0.55, 60);
  high.model.offhand.getWorldPosition(hand);
  high.model.head.getWorldPosition(head);
  assert.ok(hand.distanceTo(high.haul.root.position) < 0.08, 'in the left hand');
  assert.ok(hand.y > head.y + 0.1, `held up over the shoulder (${hand.y} over ${head.y})`);
  assert.equal(remote.gatherLook.line.visible, false, 'off the hook');
  const bag = at(0.84, 60);
  const mouth = bag.model.upper.localToWorld(bag.model.fishBag.mouth.clone());
  bag.model.offhand.getWorldPosition(hand);
  assert.ok(hand.distanceTo(mouth) < 0.12, `the hand is at the bag (${hand.distanceTo(mouth)})`);
  assert.ok(bag.model.fishBag.root.visible && lidOpen(0.84) > 0.9, 'and the bag is open');
  const box = new THREE.Box3().setFromObject(bag.haul.root);
  const basket = new THREE.Box3().setFromObject(bag.model.fishBag.body);
  assert.ok(box.min.y > basket.min.y - 0.02, 'the fish does not come out through the bottom');
  assert.equal(at(0.95, 5).haul.root.visible, false, 'put away');
  assert.equal(lidOpen(1), 0);
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: cleanAct({ s: 'idle', hk: 'blade' }) });
  for (let i = 0; i < 60; i++) remote.update(DT);
  assert.equal(remote.body.haul, null);
  assert.equal(remote.body.model.fishBag.root.visible, false, 'the bag comes off away from the water');
});

test('the hand moves smoothly the whole way through', () => {
  const mouth = new THREE.Vector3(-0.35, 0.1, 0.03);
  for (const spill of [false, true]) {
    const a = catchHand(0, mouth, spill);
    for (let u = 0.005; u <= 1; u += 0.005) {
      const b = catchHand(u, mouth, spill);
      assert.ok(a.distanceTo(b) < 0.045, `jump of ${a.distanceTo(b)} at ${u}`);
      a.copy(b);
    }
  }
});

test('a hunter called away mid-catch leaves no fish in the air', () => {
  const { game, remote, at } = landing();
  at(0.5, 30);
  const mesh = remote.body.haul.root;
  assert.equal(mesh.parent, game.scene);
  remote.dispose();
  assert.equal(mesh.parent, null);
});

test('the splash, the grab and the bag are heard once each', () => {
  assert.deepEqual(strokeEvents({ name: 'bite', u: 1 }, { name: 'catch', u: 0.01 }), ['haul']);
  assert.deepEqual(strokeEvents({ name: 'net', u: 0.9 }, { name: 'catch', u: 0.01 }), ['haul']);
  assert.deepEqual(strokeEvents({ name: 'catch', u: CATCH_AT.grab - 0.01 }, { name: 'catch', u: CATCH_AT.grab + 0.01 }), ['grab']);
  assert.deepEqual(strokeEvents({ name: 'catch', u: 0.8 }, { name: 'catch', u: 0.9, dip: 0 }), ['stow']);
  assert.deepEqual(strokeEvents({ name: 'catch', u: 0.8 }, { name: 'catch', u: 0.9, dip: 1 }), ['spill']);
  assert.equal(fishingStatus({ kind: 'net', phase: 'catch', name: 'Shrimp' }).what, 'Landing a shrimp');
});

/** A fishing session driven frame by frame against a World 1 that answers `delay` seconds after it is asked. */
function fish(kind, { delay, spilled = null, seconds = 60, miss = false }) {
  const spot = { x: 0, y: -0.4, z: 5, ready: true, serverId: 'n1', catches: [kind === 'rod' ? 'trout' : 'shrimp'], kind };
  const asked = [];
  const queue = [];
  let now = 0;
  const player = { pos: new THREE.Vector3(), facing: new THREE.Vector3(0, 0, 1), state: 'gather', gatherReady: true, heldKind: kind === 'rod' ? 'fishrod' : 'fishnet', setHeld() {} };
  const game = fakeGame({
    player, progress: { level: () => 99 }, journal: { hasTool: () => true },
    mmo: {
      marketReady: true,
      gatherNode(id, cb, fishId) {
        asked.push(now);
        queue.push({ at: now + delay, run: () => {
          if (miss) return cb({ miss: true });
          spot.ready = false;
          queue.push({ at: now + 8, run: () => { spot.ready = true; } });
          return cb({ ok: true, reward_id: fishId, ...(spilled ? { spilled } : {}) });
        } });
        return true;
      },
    },
  });
  const g = new Gathering(game);
  g.tipWorld = () => new THREE.Vector3(0, 2, 1);
  g.onSpilled = () => {};
  const id = spot.catches[0];
  g.session = { kind, node: spot, fish: FISH[id], tool: player.heldKind, ready: true, u: 0, prevU: 0, t: 0, wait: 0, struck: false, phase: kind === 'rod' ? 'cast' : 'work' };
  const names = [];
  const random = Math.random;
  Math.random = () => 0.01;
  try {
    for (; now < seconds; now += DT) {
      for (const q of queue.splice(0)) if (q.at <= now) q.run(); else queue.push(q);
      g.session.t += DT;
      if (kind === 'rod') g.runRod(g.session, DT, 99);
      else g.runNet(g.session, DT, 99);
      const a = player.gAnim;
      if (names.at(-1)?.name !== a.name) names.push({ name: a.name, u: a.u, dip: a.dip, fish: a.fish, from: now });
    }
  } finally {
    Math.random = random;
  }
  return { asked, names, g };
}

for (const kind of ['rod', 'net']) {
  for (const delay of [0.05, 0.4, 1.5]) {
    test(`${kind}: every haul is asked for and landed whole, World 1 answering after ${delay}s`, () => {
      const { asked, names } = fish(kind, { delay });
      const caught = names.filter((n) => n.name === 'catch');
      assert.ok(asked.length >= 3, `asked ${asked.length} times`);
      assert.ok(Math.abs(caught.length - asked.length) <= 1, `${caught.length} landed of ${asked.length} asked`);
      const work = kind === 'rod' ? 'bite' : 'net';
      names.forEach((n, i) => {
        if (n.name === work && names[i + 1]) assert.equal(names[i + 1].name, 'catch', `after ${work} ${i} comes the landing, not ${names[i + 1].name}`);
        if (n.name === 'catch') {
          assert.ok(n.u < 0.02, 'from its start');
          assert.equal(n.fish, kind === 'rod' ? 'trout' : 'shrimp');
          if (names[i + 1]) assert.ok(Math.abs(names[i + 1].from - n.from - CATCH_TIME) < 0.1, 'to its end');
        }
      });
    });
  }
}

test('a fish the full bag cannot take is let drop, and a fish World 1 refuses is not landed', () => {
  assert.equal(fish('rod', { delay: 0.1, spilled: [{ id: 'trout', qty: 1 }], seconds: 12 }).names.find((n) => n.name === 'catch').dip, 1);
  const missed = fish('rod', { delay: 0.1, miss: true, seconds: 25 });
  assert.ok(missed.asked.length >= 2);
  assert.equal(missed.names.some((n) => n.name === 'catch'), false);
});

test('from the charter boat every fish comes in over the rail, and below the rod tip', () => {
  const src = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => quiet() }) };
  const mat = new THREE.MeshBasicMaterial();
  const world = { mats: { solid: mat, glow: mat, window: mat } };
  let den;
  try { den = buildFishingCharterDen(world); } finally { globalThis.document = src; }
  const hull = (den?.group || world.fishingCharter.group).getObjectByName('charter-vessel');
  hull.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const top = (x, z) => { ray.set(new THREE.Vector3(x, 12, z), down); return ray.intersectObject(hull, true).filter((h) => h.point.y < 4)[0]?.point.y ?? -9; };
  for (const spot of CHARTER_FISH_SPOTS.filter((s) => s.kind === 'rod')) {
    for (const fishId of spot.catches) {
      const remote = new RemoteHunter(fakeGame(), 'mate', 'Mate');
      remote.driven = true;
      remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
      const show = (u) => {
        remote.present({ x: spot.standX, y: FISHING_CHARTER.deckY, z: spot.standZ, yaw: Math.PI / 2, move: 0, anim: 0, hp: 20,
          act: { ...catchAct(u, { fish: fishId, hk: spot.tool }), fl: [spot.x, FISHING_CHARTER.waterY, spot.z] } });
        remote.update(DT);
      };
      for (let i = 0; i < 90; i++) show(0.001);
      let crossed = 0;
      for (let u = 0.005; u < CATCH_AT.grab; u += DT / CATCH_TIME) {
        show(u);
        const box = new THREE.Box3().setFromObject(remote.body.haul.root);
        const p = remote.body.haul.root.position;
        assert.ok(p.y < rodTip(remote.body).y, `${fishId} hangs below the rod tip at ${u.toFixed(2)}`);
        for (const x of [box.min.x, (box.min.x + box.max.x) / 2, box.max.x]) {
          const rail = top(x, spot.standZ);
          if (rail < FISHING_CHARTER.deckY + 0.3 || x < spot.standX + 0.6) continue;
          crossed += 1;
          assert.ok(box.min.y > rail - 0.02, `${fishId} clears the rail at ${u.toFixed(2)}: ${box.min.y.toFixed(2)} over ${rail.toFixed(2)} (x ${x.toFixed(2)})`);
        }
      }
      assert.ok(crossed > 0, 'it did cross the rail');
      remote.dispose();
    }
  }
});
