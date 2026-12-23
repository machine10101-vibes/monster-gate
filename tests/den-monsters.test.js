import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { tuskBeetleKind } from '../src/entities/varkarnModel.js';
import { carveForm, ell } from '../src/entities/giantForm.js';

/** The guards, champions and bosses of the Titan's Fold, the Emberdeep and the Ironhide Hollow, and what each may cost to draw. */
const COST = {
  cyclopsbrute: 72, cyclopshurler: 58, herdmaster: 125, stoneseer: 75, cyclopsking: 175,
  cinderthrall: 65, embercaster: 60, furnacewarden: 105, flamecaller: 88, magmalord: 170,
  tuskbeetle: 45, varkarn: 178,
};
const GIANTS = Object.keys(COST).filter((t) => t !== 'varkarn' && t !== 'tuskbeetle');
const built = new Map();
const model = (type) => built.get(type) || built.set(type, MONSTER_BUILDERS[type]()).get(type);
const meshes = (root) => { const out = []; root.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
const tris = (root) => meshes(root).reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);

test('every den monster stays inside its drawing budget', () => {
  for (const [type, max] of Object.entries(COST)) {
    const n = tris(model(type).root);
    assert.ok(n > 25000 && n < max * 1000, `${type}: ${Math.round(n)} triangles, budget ${max}k`);
    assert.ok(meshes(model(type).root).length < 60, `${type} is drawn in too many pieces`);
  }
});

test('the giants keep every joint and prop their strokes move', () => {
  for (const type of GIANTS) {
    const { parts } = model(type);
    for (const k of ['head', 'body', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'sword']) assert.ok(parts[k]?.isObject3D, `${type} has no ${k}`);
    for (const k of ['armL', 'armR', 'legL', 'legR', 'head']) assert.ok(meshes(parts[k]).length, `${type}'s ${k} is empty`);
  }
  assert.ok(meshes(model('cyclopshurler').parts.bag).length, 'the hurler has no stone in hand');
  for (const type of ['cyclopsking', 'magmalord']) assert.ok(meshes(model(type).parts.boulder).length, `${type} has nothing to throw`);
  for (const type of ['cyclopshurler', 'stoneseer', 'embercaster', 'flamecaller']) assert.ok(model(type).parts.gun.userData.muzzle, `${type} has nowhere to cast from`);
});

test('Varkarn and the beetles keep the joints the game walks and strikes with', () => {
  const v = model('varkarn').parts;
  assert.equal(v.trunk.length, 5);
  assert.equal(v.legs.length, 6);
  const b = model('tuskbeetle').parts;
  assert.equal(b.legs.length, 6);
  for (const L of [...v.legs, ...b.legs]) assert.ok(meshes(L.u).length && meshes(L.l).length);
  // The one a hunter rides is the same beetle under a saddle: every joint in the same place.
  const [wild, ridden] = [tuskBeetleKind(false), tuskBeetleKind(true)];
  assert.deepEqual(ridden.spec.map((p) => [p.id, p.parent, p.pivot]), wild.spec.map((p) => [p.id, p.parent, p.pivot]));
  // Carved finer, with its tack on, and still well under a riding horse.
  assert.ok(ridden.tris > wild.tris && ridden.tris < 70000, `the battle beetle: ${ridden.tris} triangles`);
});

test('their feet reach the ground and nothing hangs below it', () => {
  for (const type of Object.keys(COST)) {
    const { root, parts } = model(type);
    root.updateMatrixWorld(true);
    // The boulder a boss throws is out of sight until it is called for.
    const low = Math.min(...meshes(root).filter((m) => !(parts.boulder && meshes(parts.boulder).includes(m))).map((m) => new THREE.Box3().setFromObject(m).min.y));
    assert.ok(Math.abs(low) < 0.01, `${type} stands ${low.toFixed(3)} from the ground`);
  }
});

test('every player sees the same monster: nothing in them is thrown by dice', () => {
  for (const f of ['giantForm', 'giantBody', 'cyclopsModel', 'cinderModel', 'varkarnModel', 'giantModel']) {
    assert.doesNotMatch(readFileSync(new URL(`../src/entities/${f}.js`, import.meta.url), 'utf8'), /Math\.random|Date\.now|performance\.now/, f);
  }
  const make = () => carveForm({ K: 1.5, box: [-6, 6, -6, 6, -6, 6], shapes: [ell('a', [0, 0, 0], [4, 5, 3]), ell('b', [2, 2, 0], [2, 2, 2])], paint: (q) => (q.d > 0 ? 0 : 0x804020 + Math.round(q.ny * 8)) });
  const [a, b] = [make(), make()];
  assert.deepEqual(a.M, b.M);
});

test('a form can be hung from any point without changing its shape', () => {
  const make = (pivot) => carveForm({ K: 2, box: [-4, 4, 0, 8, -4, 4], pivot, shapes: [ell('a', [0, 4, 0], [3, 3, 3])], paint: (q) => (q.d > 0 ? 0 : 0x336699) });
  const [a, b] = [make([0, 0, 0]), make([0, 6, 1])];
  assert.deepEqual(a.M, b.M);
  assert.equal(b.oy - a.oy, 12);
  assert.equal(b.oz - a.oz, 2);
});
