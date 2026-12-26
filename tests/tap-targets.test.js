import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { dropGhostClick, placeUnderRay, places, pressWorld, rayGap } from '../src/systems/tapTargets.js';
import { Gathering } from '../src/systems/gather.js';
import { WorldTrees } from '../src/world/woodland.js';
import { Input } from '../src/engine/input.js';

// The owner: tapping must work on everything that can be targeted, not only on fishing holes.

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const box = (x, y, z) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4, 1), new THREE.MeshBasicMaterial()); m.position.set(x, y + 0.7, z); g.add(m); g.updateMatrixWorld(true); return g; };
const spot = (x, z, more = {}) => ({ x, y: 0, z, group: box(x, 0, z), ...more });

/** A game around a hunter at the origin, whose taps are given as the world point under the finger. */
function bench({ hit = null, bodies = [], world = {}, foe = null } = {}) {
  const said = [];
  const open = (name) => (arg) => said.push(arg?.name ? `${name}:${arg.name}` : name);
  const g = {
    started: true, uiBlocking: false, player: { pos: { x: 0, y: 0, z: 0 }, dead: false, state: 'idle' },
    ray: new THREE.Raycaster(), input: { aim: { has: true }, touch: true },
    world: { realm: 'over', storageCrates: () => [], onDock: () => false, ...world },
    progress: { level: () => 99, crafted: () => true }, journal: { hasTool: () => true }, audio: { select() {} },
    screenOf: () => [1, 1, true], plates: new Map(),
    targeting: { pick(x, z) { aim(x, z); return hit; }, select: (kind, ref) => said.push(`target:${kind}:${ref}`), attackTarget: () => foe },
    pickBody: (x, z) => bodies.find((b) => Math.hypot(b.x - x, b.z - z) < 1) || null, openBody: () => said.push('body'),
    openStorage: open('storage'), attunePortal: open('portal'), useStation: (p) => said.push(`station:${p.kind}`), openColosseumBoard: open('board'),
    openWaygate: open('waygate'), openMarket: open('market'), openAlchemy: open('alchemy'), openCooking: open('cooking'), lootRift: open('chest'),
  };
  g.hud = { toast: (t) => said.push(t), plate: (id, h) => g.plates.set(id, h), placePlate() {}, removePlate: (id) => g.plates.delete(id) };
  function aim(x, z) {
    const o = new THREE.Vector3(x + 6, 9, z + 6);
    g.ray.set(o, new THREE.Vector3(x, 0.6, z).sub(o).normalize());
  }
  const gather = Object.create(Gathering.prototype);
  Object.assign(gather, { game: g, session: null, near: null, picked: null, fires: [], woodHinted: true });
  gather.flushDrops = gather.updateFlyers = gather.updateFires = () => {};
  g.gather = gather;
  return { g, said, tap: (x, z) => pressWorld(g, x, z, true), click: (x, z) => pressWorld(g, x, z, false) };
}

test('a tap opens every place a hunter can use, and says to come closer when it is out of reach', () => {
  const crate = spot(2, 0);
  const at = {
    storage: { storageCrates: () => [crate] },
    'portal:Oakhollow': { teleports: [spot(2, 0, { name: 'Oakhollow' })] },
    'station:smelt': { smelters: [spot(2, 0)] },
    'station:anvil': { anvils: [spot(2, 0)] },
    board: { colosseumBoard: spot(2, 0) },
    waygate: { waygate: spot(2, 0) },
    market: { market: { x: 2, y: 0, z: 0 } },
    alchemy: { alchemy: { x: 2, y: 0, z: 0 } },
  };
  for (const [want, world] of Object.entries(at)) {
    const { g, said, tap } = bench({ world });
    assert.equal(tap(2, 0), 'place', want);
    assert.deepEqual(said, [want]);
    g.player.pos.x = -6;
    said.length = 0;
    assert.equal(tap(2, 0), 'place');
    assert.match(said[0], /^Move closer to use .+\.$/);
    g.player.pos.x = -40;
    said.length = 0;
    assert.equal(tap(2, 0), null, 'far off it is a tap on the view');
    assert.deepEqual(said, []);
  }
});

test('a campfire and a rift chest answer a tap', () => {
  const a = bench();
  a.g.gather.fires = [{ x: 1.5, y: 0, z: 0, life: 30 }];
  assert.equal(a.tap(1.5, 0), 'place');
  assert.deepEqual(a.said, ['cooking']);
  const chest = { x: 1.5, y: 0, z: 0, obj: box(1.5, 0, 0), ready: true, looted: false };
  const b = bench({ world: { realm: 'rift', rift: { chest } } });
  assert.equal(b.tap(1.5, 0), 'place');
  assert.deepEqual(b.said, ['chest']);
  chest.looted = true;
  assert.equal(b.tap(1.5, 0), null);
});

test('nothing out in the world opens from a Colosseum match', () => {
  assert.deepEqual(places(bench({ world: { realm: 'colosseum', waygate: spot(1, 0) } }).g), []);
});

test('creatures come first, then bodies, then places', () => {
  const world = { storageCrates: () => [spot(2, 0)] };
  const bodies = [{ x: 2, z: 0 }];
  for (const kind of ['monster', 'hunter', 'npc']) {
    const { said, tap } = bench({ hit: { kind, ref: 'r', direct: true }, world, bodies });
    assert.equal(tap(2, 0), 'creature');
    assert.deepEqual(said, [`target:${kind}:r`]);
  }
  const nearMiss = bench({ hit: { kind: 'monster', ref: 'r', direct: false }, world, bodies });
  assert.equal(nearMiss.tap(2, 0), 'creature', 'a living monster wins on a near miss');
  const passer = bench({ hit: { kind: 'hunter', ref: 'r', direct: false }, world });
  passer.tap(2, 0);
  assert.deepEqual(passer.said, ['storage'], 'someone standing beside it does not take the tap');
  passer.said.length = 0;
  passer.tap(9, 9);
  assert.deepEqual(passer.said, ['target:hunter:r'], 'with nothing else there the near miss still targets them');
  const body = bench({ world, bodies });
  assert.equal(body.tap(2, 0), 'body');
  // With a mouse, bodies open on the right button and places on the attack click.
  body.said.length = 0;
  assert.equal(body.click(2, 0), null);
  assert.deepEqual(body.said, []);
});

test('rocks, trees and sheep answer a tap from farther off than walking up, and F then works the one tapped', () => {
  const rocks = [{ id: 'a', type: 'copper', x: 1.5, y: 0, z: 0, ready: true }, { id: 'b', type: 'iron', x: 0, y: 0, z: 2.6, ready: true }];
  const treeNodes = [{ id: 'oak0', type: 'oak', x: -8, y: 0, z: 0, ready: true }];
  const sheepNodes = [{ id: 's', type: 'meadow', x: 0, y: 0, z: -8, ready: true }];
  const trees = new WorldTrees({});
  const wild = trees.add('birch', 9, 0, 9, 0, 1, []);
  const { g, tap } = bench({ world: { rockNodes: rocks, treeNodes, sheepNodes, worldTrees: trees } });
  const gt = g.gather;
  gt.update(0.016);
  assert.equal(gt.near.node, rocks[0], 'the nearest one by itself');
  assert.equal(tap(0, 2.6), 'node');
  gt.update(0.016);
  assert.equal(gt.near.node, rocks[1], 'the tapped one over the nearest');
  assert.match(g.plates.get('gather'), /F · mine iron/);
  assert.equal(g.plates.has('picked'), false, 'one text, not two');
  for (const [n, x, z] of [[treeNodes[0], -8, 0], [wild, 9, 9]]) {
    assert.equal(tap(x, z), 'node');
    gt.update(0.016);
    assert.equal(gt.picked.node, n);
    assert.match(g.plates.get('picked'), / tree<small>Walk closer<\/small>$/);
  }
  treeNodes[0].ready = false;
  tap(-8, 0);
  gt.update(0.016);
  assert.match(g.plates.get('picked'), /Cut down · growing back/);
  assert.equal(tap(0, -8), 'node');
  assert.equal(gt.picked.node, sheepNodes[0]);
  g.player.pos.x = 60;
  gt.update(0.016);
  assert.equal(gt.picked, null);
  assert.equal(g.plates.has('picked'), false);
});

test('a mouse click in a fight names no trees', () => {
  const world = { rockNodes: [{ id: 'a', type: 'copper', x: 2, y: 0, z: 0, ready: true }] };
  assert.equal(bench({ world, foe: {} }).click(2, 0), null);
  assert.equal(bench({ world }).click(2, 0), 'node');
  assert.equal(bench({ world, foe: {} }).tap(2, 0), 'node');
});

test('the ray gap is the true distance to an upright shape', () => {
  const ray = { origin: { x: 0, y: 1, z: 10 }, direction: { x: 0, y: 0, z: -1 } };
  assert.deepEqual(rayGap(ray, { x: 0.5, y: 0, z: 0 }, 2), { gap: 0.5, t: 10 });
  assert.equal(rayGap(ray, { x: 0, y: 2, z: 0 }, 2).gap, 1, 'passing under it');
  const down = { origin: { x: 0, y: 10, z: 0 }, direction: { x: 0, y: -1, z: 0 } };
  assert.equal(rayGap(down, { x: 0.3, y: 0, z: 0 }, 2).gap.toFixed(3), '0.300');
  assert.ok(rayGap(ray, { x: 0, y: 0, z: 20 }, 2).t === 0, 'behind the camera');
});

/** The touch half of Input, on a bare window. */
function touchScreen() {
  const on = { window: {}, canvas: {} };
  const canvas = { addEventListener: (k, f) => (on.canvas[k] = f) };
  const listeners = {};
  const el = { addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} }, style: {}, querySelector: () => null };
  const keep = { window: globalThis.window, document: globalThis.document };
  globalThis.window = { innerWidth: 1000, innerHeight: 600, addEventListener: (k, f) => (listeners[k] ||= []).push(f) };
  globalThis.document = { hidden: false, body: el, addEventListener() {}, getElementById: () => el, querySelectorAll: () => [], querySelector: () => null };
  const input = new Input(canvas);
  input.enabled = true;
  input.showStick = input.resetStick = () => {};
  const taps = [];
  input.onPrimary = (x, y, tap) => taps.push([x, y, tap]);
  const fire = (type, x, y, id = 1, timeStamp = 1000) => { for (const f of listeners[type] || []) f({ type, timeStamp, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, target: { closest: () => null }, preventDefault() {} }); };
  return { input, taps, fire, done: () => Object.assign(globalThis, keep) };
}

test('a tap counts anywhere on the view, the stick corner too; steering and a cancelled press do not', () => {
  const s = touchScreen();
  try {
    s.fire('pointerdown', 700, 300); s.fire('pointerup', 700, 300);
    s.fire('pointerdown', 80, 500); s.fire('pointerup', 80, 500);
    assert.deepEqual(s.taps, [[700, 300, true], [80, 500, true]]);
    s.fire('pointerdown', 80, 500); s.fire('pointermove', 120, 480); s.fire('pointermove', 81, 500); s.fire('pointerup', 81, 500);
    s.fire('pointerdown', 700, 300); s.fire('pointercancel', 700, 300);
    s.fire('pointerdown', 80, 500); s.fire('pointercancel', 80, 500);
    assert.equal(s.taps.length, 2);
    // A long press is not a tap; how late the page hears of a quick one does not matter.
    s.fire('pointerdown', 700, 300, 1, 1000); s.fire('pointerup', 700, 300, 1, 1500);
    assert.equal(s.taps.length, 2);
    // Walking with one thumb, tapping with the other hand.
    s.fire('pointerdown', 80, 500, 1); s.fire('pointermove', 120, 480, 1);
    s.fire('pointerdown', 600, 200, 2); s.fire('pointerup', 600, 200, 2);
    assert.deepEqual(s.taps[2], [600, 200, true]);
  } finally { s.done(); }
});

test('the click Safari sends after a tap does not press a button in the window that tap opened', () => {
  const win = new EventTarget();
  let pressed = 0;
  const send = (type) => { const e = new Event(type, { cancelable: true }); win.dispatchEvent(e); if (type === 'click' && !e.defaultPrevented) pressed++; };
  dropGhostClick(win, 50);
  send('click');
  assert.equal(pressed, 0);
  send('click');
  assert.equal(pressed, 1, 'only the one');
  dropGhostClick(win, 50);
  send('pointerdown'); send('click');
  assert.equal(pressed, 2, 'a real press goes through');
});

test('the game sends clicks and taps through it', () => {
  assert.match(main, /const got = pressWorld\(this, x, y, tap\)/);
  assert.match(main, /if \(tap && this\.uiBlocking\) dropGhostClick\(\)/);
  assert.match(main, /!this\.clickColosseumBoard\(\) && !this\.clickPlace\(\)/);
  assert.equal(typeof placeUnderRay, 'function');
});
