import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';

/** A figure with a body and a blade, on its own screen or on another's. */
function figure(cls, own = true) {
  const asked = [];
  const game = { progress: { classId: own ? cls : 'warrior' }, readyLook: (list) => asked.push(...list) };
  const p = Object.create(Player.prototype);
  Object.assign(p, { game, obj: new THREE.Group(), lookOpts: { cls } });
  if (own) game.player = p;
  const wear = (parent = p.obj) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshToonMaterial());
    parent.add(mesh);
    return mesh;
  };
  return { p, asked, wear, body: wear() };
}

test('a rogue in plain sight has the very copies made ready that they wear hidden, on every screen', () => {
  for (const own of [true, false]) {
    const { p, asked, wear, body } = figure('rogue', own);
    const blade = wear(body);
    p.readyShades(0.1);
    const plain = [body.material, blade.material];
    assert.deepEqual(asked.map((o) => o.geometry), [body.geometry, blade.geometry]);
    assert.ok(asked.every((o) => o.material.transparent && o.material.opacity < 0.5));
    assert.deepEqual([body.material, blade.material], plain, 'they are still seen as they were');
    // Each stands for itself alone: what it carries was given out in its own right.
    let met = 0;
    asked[0].traverse(() => met++);
    assert.equal(met, 1);
    p.veil(true);
    assert.equal(body.material, asked[0].material);
    assert.equal(blade.material, asked[1].material);
    p.veil(false);
    assert.deepEqual([body.material, blade.material], plain);
  }
});

test('they are looked over once a second and only what is new is made ready', () => {
  const { p, asked, wear } = figure('rogue');
  p.readyShades(0.1);
  assert.equal(asked.length, 1);
  const bow = wear();
  p.readyShades(0.5);
  assert.equal(asked.length, 1);
  p.readyShades(0.6);
  assert.deepEqual(asked.slice(1).map((o) => o.geometry), [bow.geometry]);
  for (let i = 0; i < 5; i++) p.readyShades(1.1);
  assert.equal(asked.length, 2);
  p.veil(true);
  wear();
  p.readyShades(1.1);
  assert.equal(asked.length, 2, 'not while they are hidden');
});

test('no other class can hide, so none is made ready', () => {
  for (const own of [true, false]) {
    const { p, asked } = figure('mage', own);
    p.readyShades(2);
    assert.equal(asked.length, 0);
  }
});
