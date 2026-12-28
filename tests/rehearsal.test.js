import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ELEMENTALS } from '../src/data/elementals.js';
import { SKILLS } from '../src/data/skills.js';
import { Rehearsal } from '../src/engine/rehearsal.js';
import { buildElementalModel, buildElementalProp, hasElemental } from '../src/world/elementalModels.js';
import { PET_KINDS } from '../src/world/petModels.js';

/** Just enough of a page for the effects to paint their textures. */
function withPage(fn) {
  const had = globalThis.document;
  const pixels = (...a) => {
    const [w, h] = a.length > 2 ? a.slice(2) : a;
    return { data: new Uint8ClampedArray(w * h * 4) };
  };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createImageData' || k === 'getImageData') return pixels;
      if (/^create.*Gradient$/.test(String(k))) return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  try {
    return fn();
  } finally {
    if (had === undefined) delete globalThis.document;
    else globalThis.document = had;
  }
}

function hunt() {
  const told = [];
  const compiled = [];
  const loud = new Proxy({}, { get: (_, k) => () => told.push(String(k)) });
  const game = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), quality: { density: 1 }, monsters: [], projectiles: [], time: 5,
    audio: loud, hud: loud, mmo: loud, world: { realm: 'over', heightAt: () => 0, isWater: () => false }, sky: { night: 0, indoors: false },
    screenOf: () => [0, 0, true], shake: () => told.push('shake'), skillState: undefined, vfxAuras: {},
    spawnProjectile(o) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
      this.scene.add(mesh);
      this.projectiles.push({ ...o, mesh, age: 0 });
    },
    renderer: {
      info: { programs: [] },
      async compileAsync(root, camera, scene) {
        assert.ok(scene === game.scene, 'in the light of the world');
        root.traverse((o) => compiled.push(o));
      },
    },
  };
  return { game, told, compiled };
}

test('every skill, pet and elemental is rehearsed without a fault, and the hunt itself never hears of it', () => withPage(() => {
  const { game, told, compiled } = hunt();
  const r = new Rehearsal(game);
  const active = Object.keys(SKILLS).filter((id) => SKILLS[id].kind !== 'passive');
  assert.equal(r.left.length, active.length + PET_KINDS.length + Object.keys(ELEMENTALS).length);
  while (r.left.length) r.next();
  r.end();
  assert.deepEqual(r.failed, []);
  assert.ok(new Set(compiled.map((o) => o.material)).size > 40, 'their surfaces were made ready');
  assert.equal(game.scene.children.length, 0, 'nothing was put in the world');
  assert.deepEqual(told, []);
  assert.deepEqual([game.projectiles.length, game.monsters.length, game.time, game.skillState], [0, 0, 5, undefined]);
  assert.deepEqual(Object.keys(game.vfxAuras), []);
  assert.equal(r.stage.children.length, 0);
}));

test('it takes a few milliseconds of a frame at a time, and says when it is through', () => withPage(() => {
  const r = new Rehearsal(hunt().game);
  const all = r.left.length;
  let clock = 0;
  const now = () => (clock += 2);
  assert.equal(r.step(now), false);
  assert.ok(r.left.length < all && r.left.length > all - 5);
  r.left.length = 1;
  assert.equal(r.step(now), true);
}));

test('one that fails is written down and the rest go on', () => withPage(() => {
  const r = new Rehearsal(hunt().game);
  r.left = [['broken', () => { throw new Error('no'); }], r.left[0]];
  assert.equal(r.step(() => 0), true);
  assert.deepEqual(r.failed, ['broken: no']);
}));

test('an elemental is rehearsed in the very materials of the real one, without the carving', () => withPage(() => {
  const { game, compiled } = hunt();
  const r = new Rehearsal(game);
  r.left = r.left.filter(([name]) => ELEMENTALS[name]);
  while (r.left.length) r.next();
  assert.deepEqual(r.failed, []);
  for (const kind of Object.keys(ELEMENTALS)) assert.equal(hasElemental(kind), false, `${kind} is not carved for it`);
  // What tells one program from another: the kind of material, its source and defines, and what its shape brings along.
  const looks = (list) => new Set(list.filter((o) => o.material).map((o) => [
    o.material.type, o.material.customProgramCacheKey?.(), o.material.vertexShader, o.material.fragmentShader, JSON.stringify(o.material.defines), o.material.transparent, o.material.side,
  ].join('|')));
  const made = looks(compiled);
  const real = [];
  for (const kind of Object.keys(ELEMENTALS)) buildElementalModel(kind).root.traverse((o) => real.push(o));
  buildElementalProp('boulder').root.traverse((o) => real.push(o));
  const want = looks(real);
  assert.ok(want.size >= 7);
  for (const look of want) assert.ok(made.has(look), `made ready: ${look.slice(0, 120)}`);
}));
