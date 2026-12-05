import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { Gathering } from '../src/systems/gather.js';
import { NET_DIP_AT, NET_LIFT_AT, STRIKE_AT, lineShape, strokeEvents } from '../src/systems/gatherFx.js';
import { blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { ROCKS, TREES } from '../src/data/gathering.js';

const DT = 1 / 60;

/** Effects asked for, by kind and colours. */
function spyFx() {
  const calls = [];
  const rec = (kind) => (...args) => calls.push({ kind, args });
  return { calls, fx: { burst: rec('burst'), ring: rec('ring'), shockwave: rec('shockwave') }, vfx: { sparks: rec('sparks'), flash: rec('flash'), ring: rec('vring') } };
}

function fakeGame(extra = {}) {
  const spy = spyFx();
  const mat = new THREE.MeshBasicMaterial();
  return {
    spy,
    scene: new THREE.Scene(),
    monsters: [],
    time: 1.5,
    fx: spy.fx,
    vfx: spy.vfx,
    world: { mats: { solid: mat, glow: mat }, heightAt: () => 0, rockNodes: [], treeNodes: [], fishSpots: [], ...extra.world },
    ...extra,
  };
}

function remoteIn(game) {
  const remote = new RemoteHunter(game, 'gather-test', 'Gatherer');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  return remote;
}

const pose = (act) => ({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act });

/**
 * The hunter's own stroke clock at 60 fps, sent ten times a second, blended on the other screen as the world
 * view does (SnapshotBuffer: blendAct between the two acts either side of the render time).
 */
function replicate(name, dur, seconds) {
  const local = [];
  const sent = [];
  let u = 0;
  let prevU = 0;
  let since = 0;
  for (let t = 0; t < seconds; t += DT) {
    prevU = u;
    u += DT / dur;
    if (prevU < STRIKE_AT && u >= STRIKE_AT) local.push(t);
    if (u >= 1) u -= 1;
    since += DT;
    if (since >= 0.1) {
      since = 0;
      sent.push({ t, act: cleanAct(JSON.parse(JSON.stringify(captureAct({ state: 'gather', gAnim: { name, u }, gatherReady: true, heldKind: 'axe' })))) });
    }
  }
  const seen = [];
  let prev = null;
  for (let r = 0.25; r < seconds - 0.1; r += DT) {
    const i = sent.findIndex((s) => s.t > r);
    if (i < 1) continue;
    const a = sent[i - 1];
    const b = sent[i];
    const act = blendAct(a.act, b.act, (r - a.t) / (b.t - a.t));
    const cur = { name: act.g[0], u: act.g[1] };
    if (strokeEvents(prev, cur).length) seen.push(r);
    prev = cur;
  }
  return { local: local.filter((t) => t > 0.3 && t < seconds - 0.2), seen };
}

test('every axe and pick stroke lands on the other screen too, once each', () => {
  for (const [name, dur] of [['chop', 1.2], ['mine', 2.1 / 1.5]]) {
    const { local, seen } = replicate(name, dur, 12);
    assert.ok(local.length >= 7, `${name}: strokes on the hunter's screen (${local.length})`);
    assert.equal(seen.length, local.length, `${name}: the same number of strokes land on the other screen`);
    for (let i = 0; i < local.length; i++) assert.ok(Math.abs(seen[i] - local[i]) < 0.2, `${name}: stroke ${i} lands at the same moment`);
  }
});

test('the stroke moments are the ones the hunter\'s own screen plays', () => {
  assert.deepEqual(strokeEvents({ name: 'net', u: 0.3 }, { name: 'net', u: 0.8 }), ['netDip', 'netLift']);
  assert.ok(NET_DIP_AT < NET_LIFT_AT);
  assert.deepEqual(strokeEvents({ name: 'cast', u: 0.99 }, { name: 'wait', u: 0.01 }), ['land']);
  assert.deepEqual(strokeEvents({ name: 'wait', u: 0.5 }, { name: 'wait', u: 0.6 }), ['nibble']);
  assert.deepEqual(strokeEvents({ name: 'wait', u: 0.9 }, { name: 'bite', u: 0 }), ['bite']);
  assert.deepEqual(strokeEvents({ name: 'light', u: 0.6 }, { name: 'light', u: 0.65 }), ['light']);
  assert.deepEqual(strokeEvents({ name: 'chop', u: 0.6 }, { name: 'chop', u: 0.58 }), [], 'a jitter backwards is no stroke');
  assert.deepEqual(strokeEvents(null, { name: 'chop', u: 0.6 }), [], 'nothing on first sight');
});

test('the line is out as far, and the float as far under, as the stroke says', () => {
  assert.equal(lineShape({ name: 'cast', u: 0.5 }), null);
  assert.ok(Math.abs(lineShape({ name: 'cast', u: 0.65 }).k - 0.5) < 1e-9);
  assert.deepEqual(lineShape({ name: 'wait', u: 0.7, dip: 0.5 }), { k: 1, dip: 0.06 });
  assert.ok(Math.abs(lineShape({ name: 'bite', u: 0.25 }).dip - 0.075) < 1e-9);
  assert.equal(lineShape({ name: 'net', u: 0.5 }), null);
});

test('the fishing spot rides with the act through the world\'s checks', () => {
  const act = cleanAct(JSON.parse(JSON.stringify(captureAct({ state: 'gather', heldKind: 'fishrod', gAnim: { name: 'wait', u: 0.4, dip: 0.3 }, gatherReady: true }, { line: [12.345, 1.2, -40.5] }))));
  assert.deepEqual(act.fl, [12.35, 1.2, -40.5]);
  assert.equal(cleanAct({ s: 'gather', fl: [1, 2] }).fl, undefined, 'the wrong shape is dropped');
  assert.deepEqual(cleanAct({ s: 'gather', fl: [1e9, 0, 0] }).fl, [4000, 0, 0]);
});

test("another hunter's line is drawn by the same code, from their rod to the same float", () => {
  const game = fakeGame();
  const remote = remoteIn(game);
  const act = { s: 'gather', t: 2, d: 0, c: 0, hk: 'fishrod', g: ['wait', 0.4, 0.5], gr: 1, fl: [0, -0.4, 6] };
  for (let i = 0; i < 20; i++) {
    remote.present(pose(act));
    remote.update(DT);
  }
  const line = remote.gatherLook?.line;
  assert.ok(line?.visible, 'the line is out');
  const bob = line.bobber.position;
  const want = -0.4 + 0.06 - 0.06 + Math.sin(game.time * 2.4) * 0.025;
  assert.ok(Math.abs(bob.x) < 1e-6 && Math.abs(bob.z - 6) < 1e-6 && Math.abs(bob.y - want) < 1e-6, `float on the spot (${bob.x}, ${bob.y}, ${bob.z})`);

  // The local hunter's own drawing of the same pose gives the very same line.
  const own = new Gathering({ ...fakeGame(), scene: new THREE.Scene(), player: remote.body, time: game.time });
  own.drawLine({ node: { y: -0.4 } }, 0, 6);
  assert.deepEqual([...own.fline.pts], [...line.pts]);
  assert.equal(own.shareLine(), null, 'no line to share without a session');

  // Reeled in: the line goes.
  remote.present(pose({ ...act, s: 'idle', g: undefined, fl: undefined, hk: 'blade' }));
  remote.update(DT);
  assert.equal(line.visible, false);
  remote.dispose();
  assert.equal(remote.gatherLook, null);
});

test("another hunter's pick strikes the rock with the rock's own sparks", () => {
  const rockType = Object.keys(ROCKS)[0];
  const scaled = [];
  const rock = { type: rockType, x: 0, y: 0, z: 1.4, root: { scale: { set: (...v) => scaled.push(v) } } };
  const game = fakeGame({ world: { rockNodes: [rock] } });
  const remote = remoteIn(game);
  for (const u of [0.3, 0.5, 0.6, 0.7]) {
    remote.present(pose({ s: 'gather', t: 1, d: 0, c: 0, hk: 'pick', g: ['mine', u, 0], gr: 1 }));
    remote.update(DT);
  }
  const bursts = game.spy.calls.filter((c) => c.kind === 'burst' && c.args[3] === ROCKS[rockType].spark);
  assert.equal(bursts.length, 1, 'one strike, one shower of sparks');
  assert.ok(game.spy.calls.some((c) => c.kind === 'flash'), 'and the flash');
  assert.deepEqual(scaled[0], [1.04, 0.95, 1.04], 'the rock flinches');
});

test("another hunter's axe throws the tree's chips and shakes it", () => {
  const tree = { type: 'oak', x: 0, y: 0, z: 1.4, full: { rotation: { z: 0 } } };
  const game = fakeGame({ world: { treeNodes: [tree] } });
  const remote = remoteIn(game);
  for (const u of [0.5, 0.6]) {
    remote.present(pose({ s: 'gather', t: 1, d: 0, c: 0, hk: 'axe', g: ['chop', u, 0], gr: 1 }));
    remote.update(DT);
  }
  assert.ok(game.spy.calls.some((c) => c.kind === 'burst' && c.args[3] === TREES.oak.chip));
  assert.notEqual(tree.full.rotation.z, 0, 'the tree shudders');
});

test('campfires World 1 tells about are lit once, the hunter\'s own is matched, and one out of view goes', () => {
  const game = fakeGame();
  game.player = { pos: new THREE.Vector3() };
  const gather = new Gathering(game);
  const row = { id: 'fire1', tree: 'oak', x: 1, y: 0, z: 2, rot: 1.25, life: 30, age: 12 };
  gather.syncFires([row]);
  gather.syncFires([row]);
  assert.equal(gather.fires.length, 1);
  const f = gather.fires[0];
  assert.deepEqual([f.serverId, f.root.rotation.y, f.life, f.t, f.mine], ['fire1', 1.25, 30, 12, false]);
  assert.equal(game.spy.calls.filter((c) => c.kind === 'burst').length, 0, 'a fire long lit does not flare up as if just lit');
  const own = gather.spawnFire(5, 0, 5, TREES.oak, { mine: true });
  gather.syncFires([row, { ...row, id: 'fire2', x: 5.1, z: 5, life: 64, age: 0 }]);
  assert.equal(gather.fires.length, 2, 'the lighter\'s own fire is not drawn twice');
  assert.equal(own.serverId, 'fire2');
  gather.syncFires([{ ...row, id: 'fire2', x: 5.1, z: 5 }]);
  assert.deepEqual(gather.fires.map((x) => x.serverId), ['fire2'], 'the other fire left view');
  const smokeBefore = game.spy.calls.filter((c) => c.kind === 'burst').length;
  assert.equal(smokeBefore, 1, 'leaving view is quiet; only the own fire flared when lit');
  own.until = Date.now() + 500;
  gather.syncFires([]);
  assert.equal(gather.fires.length, 0, 'World 1 says the time is up: the fire goes on this screen too');
  assert.equal(game.spy.calls.filter((c) => c.kind === 'burst').length, 2, 'with its puff of smoke');
});

test('a gather World 1 tells about flies the prize to whoever won it', () => {
  const game = fakeGame();
  game.player = { pos: new THREE.Vector3(50, 0, 50), facing: new THREE.Vector3(0, 0, 1) };
  const gather = new Gathering(game);
  const other = { pos: new THREE.Vector3(2, 0, 0), facing: new THREE.Vector3(0, 0, 1) };
  gather.onGathered({ caster_id: 'x', node_id: 'n', kind: 'mine', node_type: Object.keys(ROCKS)[0], x: 0, y: 0, z: 1, id: Object.values(ROCKS)[0].ore }, other);
  assert.equal(gather.flyers.length, 1);
  assert.equal(gather.flyers[0].to, other.pos, 'into the other hunter, not this one');
  assert.ok(game.spy.calls.some((c) => c.kind === 'shockwave'), 'with the rock breaking');
  gather.onGathered({ node_id: 'n', kind: 'rod', x: 3, y: -0.4, z: 9, id: 'shrimp' }, game.player);
  assert.equal(gather.flyers[1].to, null, 'the hunter\'s own catch comes to them');
  gather.onGatherFx({ k: 'lvl', id: 'fishing' }, other);
  assert.ok(game.spy.calls.some((c) => c.kind === 'vring'), 'a level-up rings out around the other hunter');
});
