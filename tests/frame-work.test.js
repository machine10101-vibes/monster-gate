import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { World } from '../src/world/world.js';
import { HUD } from '../src/ui/hud.js';
import { RigGroup, RigPass } from '../src/engine/rigPass.js';

test('idle hotbars stay quiet while cooldowns, level caps and new characters still refresh', (t) => {
  const calls = [];
  const button = () => ({
    dataset: {}, classList: { toggle: (...args) => calls.push(args) },
    style: { setProperty: (...args) => calls.push(args) },
    querySelector: () => null,
  });
  const cast = button();
  const doc = { body: { dataset: { skillsWired: '1' } }, querySelectorAll: () => [cast], getElementById: () => null };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  t.after(() => prior ? Object.defineProperty(globalThis, 'document', prior) : delete globalThis.document);
  const game = { progress: { equipped: () => ['spark'], classId: 'mage' }, player: { cds: {} } };
  const h = Object.create(HUD.prototype);
  h.slots = [{ b: button(), cnt: {} }];
  const item = { kind: 'good', count: 8 };
  const draw = () => { h.updateSkillbar(game); h.updateSlots([item], 0); };
  draw();
  calls.length = 0;
  draw();
  assert.deepEqual(calls, []);
  game.player.cds.spark = 0.2;
  item.count = 0;
  draw();
  assert.equal(cast.dataset.left, 1);
  assert.equal(h.slots[0].cnt.textContent, '0');
  assert.ok(calls.some(([key, value]) => key === 'cd' && value));
  calls.length = 0;
  game.player.cds.spark = 0.1;
  draw();
  assert.deepEqual(calls.map(([key]) => key), ['--cd']);
  game.player.cds.spark = 0;
  game.mmo = { coliseum: { overCap: () => true } };
  draw();
  assert.equal(cast.dataset.left, '');
  assert.ok(calls.some(([key, value]) => key === 'over-cap' && value));
  const next = { ...game, progress: { classId: 'rogue', equipped: () => [] } };
  h.updateSkillbar(next);
  assert.equal(cast._skillPickerContext.game, next);
  assert.equal(cast.title, 'Empty (Z)');
});

const row = (x, z = 0, r = 0) => ({ sphere: { x, z, r }, obj: { x, z } });
const reveal = (world, x, z, budget) => World.prototype.revealAround.call(world, x, z, budget);

test('the region drains in nearest order, including large objects underfoot, with no repeated distant scans', () => {
  let reads = 0;
  const distant = { get sphere() { reads++; return { x: 1000, z: 0, r: 1 }; }, obj: { x: 1000 } };
  const shown = [];
  const w = { parked: [distant, row(49), row(22), row(11), row(99, 0, 94)], streamRadius: 50, group: { add: (obj) => shown.push(obj.x) } };
  assert.equal(reveal(w, 0, 0, 1), 1);
  assert.deepEqual(shown, [11, 99]);
  reveal(w, 0, 0, 1);
  reveal(w, 0, 0, 1);
  for (let i = 0; i < 40; i++) reveal(w, i / 2, 0, 3);
  assert.equal(reads, 1);
  assert.deepEqual(shown, [11, 99, 22, 49]);
  reveal(w, 999, 0, 1);
  assert.equal(shown.at(-1), 1000);
});

test('small steps, fog distance, additions, a replaced list and a teleport cannot strand scenery', () => {
  const shown = [];
  const w = { parked: [row(51), row(210), row(-500)], streamRadius: 50, group: { add: (obj) => shown.push(obj.x) } };
  reveal(w, 0, 0, 4);
  reveal(w, 1, 0, 4);
  w.streamRadius = 209;
  reveal(w, 1, 0, 4);
  w.parked.push(row(8));
  reveal(w, 1, 0, 4);
  w.parked = [row(10), row(-500)];
  reveal(w, 1, 0, 4);
  reveal(w, -500, 0, 4);
  assert.deepEqual(shown, [51, 210, 8, 10, -500]);
});

function draw(pass, game) {
  pass.draw(game, () => game.renderer.render(game.scene, game.camera));
}

function worldWithRigs() {
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 150);
  const scene = new T.Scene();
  const sun = new T.DirectionalLight();
  sun.position.set(0, 60, 0);
  sun.castShadow = true;
  scene.add(sun, sun.target);
  const obj = new T.Group(), pivot = new RigGroup(), boar = new RigGroup(), boss = new RigGroup();
  obj.add(pivot);
  scene.add(obj, boar, boss);
  for (const o of [obj, boar, boss]) o.position.z = 40;
  const remote = { obj, pivot, body: {} };
  const game = { camera, scene, sky: { sun }, remotes: new Map([['a', remote]]),
    monsters: [{ obj: boar, type: 'boar' }, { obj: boss, type: 'volcanum' }],
    renderer: { shadowMap: { enabled: true }, render: (s) => s.updateMatrixWorld() } };
  return { game, sun, remote, pivot, boar, boss };
}

test('off-screen animated joints skip only the render pass and immediately follow a camera turn', () => {
  const { game, pivot, boar, boss } = worldWithRigs();
  const pass = new RigPass();
  const visits = [];
  for (const rig of [pivot, boar, boss]) {
    const child = new T.Group();
    child.updateMatrixWorld = () => visits.push(rig);
    rig.add(child);
  }
  draw(pass, game);
  assert.deepEqual(visits, [boss]);
  assert.ok(pivot.visible && boar.visible);
  visits.length = 0;
  game.camera.lookAt(0, 0, 40);
  draw(pass, game);
  assert.deepEqual(visits, [pivot, boar, boss]);
});

test('shadow casters, mounts and hidden effects remain safe even on a render exception', () => {
  const { game, sun, remote, pivot, boar } = worldWithRigs();
  const pass = new RigPass();
  sun.position.set(0, 1, 60);
  game.renderer.render = () => assert.ok(pivot.visible && boar.visible);
  draw(pass, game);
  remote.body.mountModel = {};
  sun.position.set(0, 60, 0);
  game.renderer.render = () => {
    assert.ok(pivot.visible && !boar.visible);
    throw new Error('render interrupted');
  };
  assert.throws(() => draw(pass, game), /render interrupted/);
  assert.ok(boar.visible && !boar.outOfFrame);
  boar.visible = false;
  game.renderer.render = () => {};
  draw(pass, game);
  assert.equal(boar.visible, false);
});

test('large and small scenery batches preserve order even when distances tie after a move', () => {
  const all = Array.from({ length: 230 }, (_, i) => ({ sphere: { x: (i * 71) % 149, z: i % 13, r: i % 5 }, obj: i }));
  const shown = [];
  const w = { parked: all.slice(), group: { add: (obj) => shown.push(obj) } };
  let expected = all.slice();
  for (let i = 0; i < 150; i++) {
    const x = i < 70 ? i : 140 - i;
    const z = i % 7;
    const budget = i % 5;
    const radius = w.streamRadius = 18 + (i % 13);
    const distance = ({ sphere: s }) => Math.hypot(s.x - x, s.z - z);
    const near = [], far = [], next = [];
    for (const r of expected) (distance(r) - r.sphere.r <= radius ? near : far).push(r);
    let added = 0;
    for (const r of near.sort((a, b) => distance(a) - distance(b))) {
      const under = distance(r) <= r.sphere.r + 6;
      if (!under && added >= budget) far.push(r);
      else {
        next.push(r.obj);
        if (!under) added++;
      }
    }
    expected = far;
    assert.equal(reveal(w, x, z, budget), added);
    assert.deepEqual(shown.splice(0), next);
    assert.deepEqual(w.parked, expected);
  }
});

test('the landing tour keeps its own camera and glow pass', () => {
  const { game, pivot, boar } = worldWithRigs();
  const pass = new RigPass();
  game.showcase = { active: true };
  let frames = 0;
  pass.draw(game, () => {
    assert.ok(pivot.visible && boar.visible);
    frames++;
  });
  assert.equal(frames, 1);
});
