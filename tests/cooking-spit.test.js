import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { Gathering } from '../src/systems/gather.js';
import { FISH, cookTime } from '../src/data/gathering.js';
import { blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { COOK_AT, SERVE_AT, SERVE_TIME, catchHand, cooksByHand, heldFish } from '../src/systems/catchHaul.js';
import { SPIT, doneness, spitTurn } from '../src/systems/cookSpit.js';
import { strokeEvents } from '../src/systems/gatherFx.js';

const DT = 1 / 60;
const FAR = 1.05;
const quiet = () => new Proxy({}, { get: () => () => {} });
const RAW = Object.values(FISH).filter((f) => f.cooked).map((f) => f.id);

function fakeGame(extra = {}) {
  const mat = new THREE.MeshBasicMaterial();
  return {
    scene: new THREE.Scene(), monsters: [], time: 1.5, fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(),
    world: { mats: { solid: mat, glow: mat }, heightAt: () => 0, canStep: () => true, isWater: () => false, rockNodes: [], treeNodes: [], fishSpots: [] },
    ...extra,
  };
}

const cookAct = (name, u, fish, { dip = 0, at = [0, 0, FAR] } = {}) => cleanAct(JSON.parse(JSON.stringify(captureAct(
  { state: 'gather', stateT: 5, stateDur: 0, heldKind: null, gatherReady: true, gAnim: { name, u, dip, fish } }, { line: at },
))));

function cook(game = fakeGame()) {
  const remote = new RemoteHunter(game, 'cook', 'Cook');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  const at = (name, u, fish = 'trout', frames = 1, opts = {}) => {
    for (let i = 0; i < frames; i++) {
      remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: name === 'idle' ? cleanAct({ s: 'idle', hk: 'blade' }) : cookAct(name, u, fish, opts) });
      remote.update(DT);
    }
    return remote.body;
  };
  return { game, remote, at };
}

const boxOf = (o) => {
  o.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(o);
};
const worldOf = (o) => o.getWorldPosition(new THREE.Vector3());

test('what is on the spit, and the fire it is over, ride with the act through the world\'s checks', () => {
  assert.deepEqual([cookAct('cook', 0.4, 'salmon').g, cookAct('cook', 0.4, 'salmon').fi], [['cook', 0.4, 0], 'salmon']);
  const off = cookAct('serve', 0.5, 'burnt_king_crab', { dip: 1 });
  assert.deepEqual([off.g, off.fi, off.fl], [['serve', 0.5, 1], 'burnt_king_crab', [0, 0, FAR]]);
  assert.equal(cleanAct({ s: 'gather', g: ['cook', 0.4, 0], fi: '<b>' }).fi, undefined, 'only a plain id');
  assert.equal(blendAct(off, { ...off, g: ['serve', 0.6, 1] }, 0.5).g[1], 0.55);
  // Its last moment is its end: another screen must not see it start again.
  for (const [name, fish] of [['cook', 'trout'], ['serve', 'cooked_trout'], ['catch', 'trout']]) {
    const near = cookAct(name, 0.97, fish);
    const end = cookAct(name, 1, fish);
    assert.deepEqual([0.5, 1].map((u) => blendAct(near, end, u).g[1]), [0.985, 1], name);
    assert.equal(blendAct(end, end, 0.5).g[1], 1, name);
  }
  // A looping one still runs on across the wrap.
  assert.ok(Math.abs(blendAct(cookAct('mine', 0.9), cookAct('mine', 0.1), 0.75).g[1] - 0.05) < 1e-9);
  assert.equal(cooksByHand({ state: 'gather', gatherReady: true, gAnim: { name: 'cook', fish: 'nothing' } }), false);
});

test('every catch that cooks fits the spit, clear of the stakes and the logs, and both hands reach', () => {
  assert.ok(RAW.length >= 17);
  for (const id of RAW) {
    const { remote, at } = cook();
    const b = at('cook', 0.6, id, 45);
    const s = b.spit;
    assert.ok(s.food.root.visible, id);
    s.root.updateMatrixWorld(true);
    // Measured along the spit and round it, however it is turned just now.
    const inv = s.bar.matrixWorld.clone().invert();
    const v = new THREE.Vector3();
    let along = 0;
    let round = 0;
    s.food.root.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 3) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        along = Math.max(along, Math.abs(v.x));
        round = Math.max(round, Math.hypot(v.y, v.z));
      }
    });
    assert.ok(along < SPIT.half - 0.03, `${id} is ${along.toFixed(2)} along the spit`);
    assert.ok(round < SPIT.y - 0.47, `${id} turns ${round.toFixed(2)} round it, over the logs`);
    assert.ok(worldOf(b.model.hand).distanceTo(b.model.upper.localToWorld(s.right.clone())) < 0.06, `${id}: the right hand is on the crank`);
    const g = at('serve', SERVE_AT.grab - 0.01, `cooked_${id}`, 45);
    assert.ok(worldOf(g.model.offhand).distanceTo(s.seat.hand) < 0.14, `${id}: the left hand reaches it on the spit`);
    remote.dispose();
  }
});

test('the raw fish comes out of the bag, goes on the spit, turns over the fire and browns until it is the cooked one', () => {
  const { at } = cook();
  const bag = at('cook', 0.03, 'trout', 40);
  assert.ok(bag.model.fishBag.root.visible, 'the bag is out');
  const mouth = bag.model.upper.localToWorld(bag.model.fishBag.mouth.clone());
  assert.ok(worldOf(bag.model.offhand).distanceTo(mouth) < 0.2, 'the hand is at the bag');
  assert.ok(boxOf(bag.spit.food.root).getSize(new THREE.Vector3()).y < 0.1, 'nothing out of it yet');
  const hand = at('cook', 0.14, 'trout', 20);
  assert.ok(worldOf(hand.spit.food.root).distanceTo(worldOf(hand.model.offhand)) < 0.12, 'then it is in the hand');
  const on = at('cook', 0.3, 'trout', 30);
  const mid = boxOf(on.spit.food.root).getCenter(new THREE.Vector3());
  assert.ok(Math.abs(mid.y - SPIT.y) < 0.12 && Math.hypot(mid.x, mid.z - FAR) < 0.45, `over the fire, at ${mid.toArray().map((n) => n.toFixed(2))}`);
  // Round it goes, never back, and rests as it started.
  let last = -1;
  for (let u = 0; u <= 1.0001; u += 0.01) {
    const t = spitTurn({ name: 'cook', u });
    assert.ok(t >= last, `turns on at ${u.toFixed(2)}`);
    last = t;
  }
  assert.ok(Math.abs(last - COOK_AT.turns * Math.PI * 2) < 1e-6);
  assert.ok(COOK_AT.turns >= 2 && Number.isInteger(COOK_AT.turns));
  // From its own colours to the cooked fish's, so nothing jumps as it comes off.
  const colours = (root) => { let c; root.traverse((o) => { if (o.isMesh) c ||= o.geometry.attributes.color.array; }); return c; };
  const raw = colours(heldFish('trout'));
  const done = colours(heldFish('cooked_trout'));
  const toward = (c) => { let d = 0; for (let i = 0; i < c.length; i++) d += Math.abs(c[i] - done[i]); return d; };
  const seen = [0.25, 0.5, 0.75, 1].map((u) => toward(colours(at('cook', u).spit.food.root)));
  assert.ok(toward(raw) > seen[0] * 0.9 && seen[0] > seen[1] && seen[1] > seen[2] && seen[2] > seen[3], `browner and browner: ${seen.map((n) => n.toFixed(0))}`);
  assert.ok(seen[3] < 1e-3 * done.length, 'to exactly the cooked fish');
  assert.equal(doneness(COOK_AT.seat), 0);
  assert.equal(toward(colours(heldFish('trout'))), toward(raw), 'the raw fish everywhere else keeps its colours');
});

test('once cooked it is pulled off the spit, held up over the head and put in the bag', () => {
  for (const made of ['cooked_trout', 'burnt_trout']) {
    const { remote, at } = cook();
    const before = boxOf(at('cook', 1, 'trout', 40).spit.food.root).getCenter(new THREE.Vector3());
    const pull = at('serve', 0.02, made);
    assert.equal(pull.spit.food.root.visible, false, 'one fish, not two');
    assert.equal(pull.haul.fish, made);
    assert.ok(boxOf(pull.haul.root).getCenter(new THREE.Vector3()).distanceTo(before) < 0.05, 'it starts where it lay on the spit');
    const high = at('serve', 0.5, made, 50);
    const hand = worldOf(high.model.offhand);
    assert.ok(hand.distanceTo(high.haul.root.position) < 0.08, 'in the left hand');
    assert.ok(hand.y > worldOf(high.model.head).y + 0.1, 'up over the head');
    assert.ok(high.spit.root.visible, 'the empty spit still stands');
    const bag = at('serve', SERVE_AT.sink, made, 50);
    const mouth = bag.model.upper.localToWorld(bag.model.fishBag.mouth.clone());
    assert.ok(worldOf(bag.model.offhand).distanceTo(mouth) < 0.14, 'the hand is at the bag');
    assert.ok(bag.model.fishBag.lid.rotation.z < -1.5, 'which is open');
    assert.equal(at('serve', 0.96, made, 3).haul.root.visible, false, 'put away');
    remote.dispose();
  }
});

test('a cook who is called away leaves no fish and no rotisserie behind, on any screen', () => {
  for (const [name, u, fish] of [['cook', 0.12, 'pike'], ['cook', 0.6, 'pike'], ['serve', 0.4, 'cooked_pike']]) {
    const { game, remote, at } = cook();
    const count = game.scene.children.length;
    at(name, u, fish, 30);
    assert.ok(game.scene.getObjectByName('rotisserie'));
    at('idle', 0, '', 60);
    assert.equal(game.scene.getObjectByName('rotisserie'), undefined);
    assert.equal(remote.body.spit, null);
    assert.equal(remote.body.haul ?? null, null);
    assert.equal(remote.body.model.fishBag.root.visible, false, 'and the bag comes off');
    assert.equal(game.scene.children.length, count, `${name} ${u}`);
    // Gone from view altogether, mid-stroke.
    at(name, u, fish, 5);
    remote.dispose();
    assert.equal(game.scene.getObjectByName('rotisserie'), undefined);
  }
});

test('two screens draw the same rotisserie, one of them only just arrived', () => {
  const a = cook();
  const b = cook();
  for (let u = 0; u < 0.7; u += 0.005) a.at('cook', u, 'salmon');
  const A = a.at('cook', 0.7, 'salmon', 40);
  const B = b.at('cook', 0.7, 'salmon', 40);
  assert.ok(worldOf(A.spit.food.root).distanceTo(worldOf(B.spit.food.root)) < 1e-6);
  assert.ok(Math.abs(A.spit.bar.rotation.x - B.spit.bar.rotation.x) < 1e-9);
  assert.ok(worldOf(A.model.hand).distanceTo(worldOf(B.model.hand)) < 0.02);
});

test('the hand moves smoothly from the spit to the bag', () => {
  const mouth = new THREE.Vector3(-0.35, 0.1, 0.03);
  const from = new THREE.Vector3(-0.2, 0.36, 0.5);
  for (const spill of [false, true]) {
    const a = catchHand(0, mouth, spill, new THREE.Vector3(), SERVE_AT, from);
    for (let u = 0.005; u <= 1; u += 0.005) {
      const b = catchHand(u, mouth, spill, new THREE.Vector3(), SERVE_AT, from);
      assert.ok(a.distanceTo(b) < 0.05, `jump of ${a.distanceTo(b).toFixed(3)} at ${u.toFixed(3)}`);
      a.copy(b);
    }
  }
});

test('the sizzle, the fish coming off, the grab and the bag are heard once each', () => {
  assert.deepEqual(strokeEvents({ name: 'cook', u: 0.35 }, { name: 'cook', u: 0.37 }), ['sizzle']);
  assert.deepEqual(strokeEvents({ name: 'cook', u: 1 }, { name: 'serve', u: 0.01, fish: 'cooked_trout' }), ['cooked']);
  assert.deepEqual(strokeEvents({ name: 'cook', u: 1 }, { name: 'serve', u: 0.01, fish: 'burnt_trout' }), ['burnt']);
  assert.deepEqual(strokeEvents({ name: 'serve', u: SERVE_AT.grab - 0.01 }, { name: 'serve', u: SERVE_AT.grab + 0.01 }), ['grab']);
  assert.deepEqual(strokeEvents({ name: 'serve', u: 0.8 }, { name: 'serve', u: 0.9, dip: 0 }), ['stow']);
  assert.deepEqual(strokeEvents({ name: 'serve', u: 0.8 }, { name: 'serve', u: 0.9, dip: 1 }), ['spill']);
  assert.deepEqual(strokeEvents({ name: 'serve', u: 1 }, { name: 'cook', u: 0.01 }), []);
});

/* ------------------------------------ the cooking itself ------------------------------------ */

/** A hunter beside a campfire with `goods` in a bag that takes `room` more kinds. `luck` is every dice rolled. */
function kitchen({ goods = { trout: 3 }, full = false, luck = 0.99, others = [], camera = null } = {}) {
  const bag = { ...goods };
  const acts = [];
  const xp = [];
  const spilled = [];
  const sent = [];
  const player = {
    pos: new THREE.Vector3(1.6, 0, 0), facing: new THREE.Vector3(-1, 0, 0), state: 'idle', heldKind: 'blade', gAnim: null,
    setHeld(k) { this.heldKind = k; },
    beginGather(kind, x, z) { this.state = 'gather'; this.gatherReady = true; this.pos.set(x, 0, z); },
    endGather() { this.state = 'idle'; this.gatherReady = false; },
  };
  const game = fakeGame({
    player, items: [{ held: 'blade' }], sel: 0, started: true, camera, screenOf: () => [0, 0, true],
    mmo: { sendGatherFx: (k, d) => sent.push([k, d.id]), hunterFigures: () => others },
    progress: {
      level: () => 1, good: (id) => bag[id] || 0,
      takeGood(id, n) { if ((bag[id] || 0) < n) return false; bag[id] -= n; return true; },
      addGood(id, n) { if (full) return 0; bag[id] = (bag[id] || 0) + n; return n; },
      act: (k, n, id) => acts.push([k, id]),
    },
    dropStack: (kind, id) => spilled.push(id),
  });
  const g = new Gathering(game);
  g.train = (skill, n) => xp.push(n);
  const fire = { x: 0, y: 0, z: 0, life: 200, t: 5 };
  g.fires.push(fire);
  const names = [];
  let now = 0;
  const run = (seconds, until = () => false) => {
    const random = Math.random;
    Math.random = () => luck;
    try {
      for (const end = now + seconds; now < end && g.session && !until(); now += DT) {
        g.run(g.session, DT);
        const a = player.gAnim;
        if (a && names.at(-1)?.name !== a.name) names.push({ name: a.name, fish: a.fish, dip: a.dip, from: now });
        if (a) names.at(-1).to = now;
      }
    } finally {
      Math.random = random;
    }
  };
  return { g, game, player, bag, acts, xp, spilled, sent, names, fire, run };
}

test('a stack is cooked one at a time: turned until done, taken off by hand, and the next one on', () => {
  const k = kitchen();
  assert.equal(k.g.cook('trout', 2), true);
  k.run(60);
  assert.deepEqual(k.names.map((n) => [n.name, n.fish]), [['cook', 'trout'], ['serve', 'cooked_trout'], ['cook', 'trout'], ['serve', 'cooked_trout']]);
  for (const n of k.names) assert.ok(Math.abs(n.to - n.from - (n.name === 'cook' ? cookTime(1) : SERVE_TIME)) < 0.08, `${n.name} plays whole`);
  assert.deepEqual([k.bag.trout, k.bag.cooked_trout], [1, 2]);
  assert.deepEqual(k.acts, [['cook', 'trout'], ['cook', 'trout']]);
  assert.equal(k.xp.length, 2);
  assert.equal(k.g.session, null);
  assert.equal(k.player.state, 'idle');
  assert.equal(k.player.heldKind, 'blade', 'the weapon is back in hand');
});

test('burnt, it is the burnt one that comes off, and it counts for no quest', () => {
  const k = kitchen({ goods: { trout: 1 }, luck: 0.001 });
  k.g.cook('trout');
  k.run(20);
  assert.deepEqual(k.names.map((n) => n.fish), ['trout', 'burnt_trout']);
  assert.deepEqual([k.bag.trout, k.bag.burnt_trout, k.acts.length], [0, 1, 0]);
});

test('walking away never costs a fish: raw until it is done, cooked from the moment it comes off', () => {
  const early = kitchen({ goods: { trout: 2 } });
  early.g.cook('trout');
  early.run(cookTime(1) * 0.9);
  early.g.cancel();
  assert.deepEqual([early.bag.trout, early.bag.cooked_trout || 0, early.player.gAnim], [2, 0, null]);
  const late = kitchen({ goods: { trout: 2 } });
  late.g.cook('trout');
  late.run(60, () => late.player.gAnim?.name === 'serve' && late.player.gAnim.u > 0.05);
  late.g.cancel();
  assert.deepEqual([late.bag.trout, late.bag.cooked_trout, late.acts.length, late.xp.length], [1, 1, 1, 1]);
});

test('with a full bag the cooked fish is dropped, not lost, and the hand lets it fall', () => {
  const k = kitchen({ goods: { trout: 1 }, full: true });
  k.g.cook('trout');
  k.run(20);
  assert.deepEqual(k.spilled, ['cooked_trout']);
  assert.equal(k.names.find((n) => n.name === 'serve').dip, 1);
});

test('the fire going out stops the cooking, but not a fish already coming off it', () => {
  const k = kitchen({ goods: { trout: 3 } });
  k.g.cook('trout');
  k.run(60, () => k.player.gAnim?.name === 'serve');
  k.fire.life = 0;
  k.run(60);
  assert.deepEqual([k.bag.trout, k.bag.cooked_trout], [2, 1]);
  assert.ok(k.names.find((n) => n.name === 'serve').to - k.names.find((n) => n.name === 'serve').from > SERVE_TIME - 0.1);
  assert.equal(k.g.session, null);
});

test('a cook who cannot get to the fire is told so, and no spit turns with nobody at it', () => {
  const k = kitchen();
  k.player.beginGather = function begin() { this.state = 'gather'; this.gatherReady = true; this.pos.set(3, 0, 0); };
  k.g.cook('trout');
  k.run(5);
  assert.deepEqual([k.g.session, k.names.length, k.bag.trout], [null, 0, 3]);
});

test('the fire is told to other screens, and only while cooking at it', () => {
  const k = kitchen();
  assert.equal(k.g.shareLine(), null);
  k.g.cook('trout');
  assert.equal(k.g.shareLine(), null, 'still walking over');
  k.run(0.2);
  assert.deepEqual(k.g.shareLine(), [0, 0, 0]);
});

test('the cook stands where the hands reach, not with their back to the camera, nor across another cook\'s spit', () => {
  const stand = (opts) => kitchen(opts).g.standByFire({ x: 0, z: 0 });
  const plain = stand({});
  assert.ok(plain.x > 0.9 && Math.abs(plain.z) < 0.01, 'the near side');
  const seen = stand({ camera: { position: new THREE.Vector3(8, 6, 0) } });
  assert.ok(Math.atan2(Math.abs(seen.z), seen.x) > Math.PI / 4 - 0.01, 'round to the side of the camera\'s line');
  assert.ok(Math.hypot(seen.x - 1.6, seen.z) < 2, 'without walking through the fire');
  assert.ok(stand({ camera: { position: new THREE.Vector3(-8, 6, 0) } }).x > 0.9, 'facing the camera it stays');
  const other = { state: 'gather', gatherReady: true, gAnim: { name: 'cook', fish: 'trout' }, pos: new THREE.Vector3(1, 0, 0) };
  const across = stand({ others: [other] });
  assert.ok(Math.hypot(across.x - 1, across.z) > 1.5, `across the fire from them, at ${across.x.toFixed(2)} ${across.z.toFixed(2)}`);
  // A stall to one side: round the other way.
  const k = kitchen({ camera: { position: new THREE.Vector3(8, 6, 0) } });
  k.game.world.resolve = (p) => p.z > 0.4;
  const round = k.g.standByFire({ x: 0, z: 0 });
  assert.ok(round.z < -0.6, `clear of the stall, at ${round.z.toFixed(2)}`);
  for (const s of [plain, seen, across, round]) assert.ok(Math.abs(Math.hypot(s.x, s.z) - 1) < 0.01);
});
