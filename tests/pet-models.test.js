import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { PET_KINDS, buildPetModel, animatePet } from '../src/world/petModels.js';
import { buildStable, placePetsInStable, STABLE, FLOOR_Y } from '../src/world/stable.js';

const JOINTS = ['body', 'neck', 'head', 'jaw', 'earL', 'earR', 'tail', 'tail2', 'tail3', 'legFL', 'legFR', 'legBL', 'legBR', 'lowFL', 'lowFR', 'lowBL', 'lowBR'];

function vertexCount(root) {
  let n = 0;
  root.traverse((o) => {
    if (o.isMesh) n += o.geometry.attributes.position.count;
  });
  return n;
}

function bounds(root) {
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root);
}

/** World position of the lowest vertex under a joint (the paw of a leg chain). */
function lowestPoint(obj) {
  obj.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(obj).min;
}

test('the pet kinds are the wolf, the boar and the cheetah', () => {
  assert.deepEqual(PET_KINDS, ['wolf', 'boar', 'cheetah']);
  assert.throws(() => buildPetModel('dragon'), /unknown pet kind/);
});

for (const kind of PET_KINDS) {
  test(`the ${kind} has every named joint, each a scene-graph node of the model`, () => {
    const m = buildPetModel(kind);
    assert.ok(m.root instanceof THREE.Group);
    for (const j of JOINTS) {
      assert.ok(m.parts[j] instanceof THREE.Object3D, `${kind} ${j}`);
      let p = m.parts[j];
      while (p.parent) p = p.parent;
      assert.equal(p, m.root, `${kind} ${j} hangs under the root`);
    }
    assert.equal(m.parts.legs.length, 4);
    assert.equal(m.parts.legFL.parent, m.parts.body, 'legs swing from the body at the shoulder / hip');
    assert.equal(m.parts.lowFL.parent, m.parts.legFL);
    assert.equal(m.parts.jaw.parent, m.parts.head);
    // Left legs on +x (the pet faces +z), front legs ahead of the hind legs.
    assert.ok(m.parts.legFL.getWorldPosition(new THREE.Vector3()).x > 0);
    assert.ok(m.parts.legFR.getWorldPosition(new THREE.Vector3()).x < 0);
    assert.ok(m.parts.legFL.getWorldPosition(new THREE.Vector3()).z > m.parts.legBL.getWorldPosition(new THREE.Vector3()).z);
  });

  test(`the ${kind} is a detailed voxel model of the right size standing on y = 0 facing +z`, () => {
    const m = buildPetModel(kind);
    const verts = vertexCount(m.root);
    assert.ok(verts > 20000 && verts < 250000, `${kind} vertices ${verts}`);
    assert.ok(m.tris > 10000, `${kind} triangles ${m.tris}`);
    let colored = 0;
    m.root.traverse((o) => {
      if (o.isMesh && o.geometry.attributes.color) colored++;
    });
    assert.ok(colored >= JOINTS.length - 1, 'vertex-coloured meshes on (nearly) every joint');

    const b = bounds(m.root);
    const len = b.max.z - b.min.z;
    const h = b.max.y - b.min.y;
    assert.ok(Math.abs(b.min.y) < 0.02, `${kind} stands on the ground (min y ${b.min.y})`);
    assert.ok(len > 1.1 && len < 1.5, `${kind} length ${len}`);
    assert.ok(h > 0.6 && h < 0.95, `${kind} height ${h}`);
    assert.ok(b.max.x - b.min.x < 0.5, `${kind} is narrower than it is long`);
    // The head is toward +z.
    const head = m.parts.head.getWorldPosition(new THREE.Vector3());
    const tail = m.parts.tail.getWorldPosition(new THREE.Vector3());
    assert.ok(head.z > 0.2 && tail.z < -0.2, `${kind} faces +z`);
    // Every paw touches the ground.
    for (const j of ['lowFL', 'lowFR', 'lowBL', 'lowBR']) assert.ok(Math.abs(lowestPoint(m.parts[j]).y) < 0.02, `${kind} ${j} on the ground`);
  });
}

test('the boar is stockier than the wolf and the cheetah and about 0.8 tall at the shoulder', () => {
  const sizes = {};
  for (const kind of PET_KINDS) {
    const m = buildPetModel(kind);
    const b = bounds(m.parts.body);
    sizes[kind] = { width: b.max.x - b.min.x, shoulder: m.parts.legFL.getWorldPosition(new THREE.Vector3()).y };
  }
  assert.ok(sizes.boar.width > sizes.wolf.width && sizes.boar.width > sizes.cheetah.width, JSON.stringify(sizes));
  const boar = bounds(buildPetModel('boar').parts.body);
  assert.ok(boar.max.y > 0.7 && boar.max.y < 0.9, `boar withers ${boar.max.y}`);
});

test('opts.scale scales the whole pet', () => {
  const a = bounds(buildPetModel('wolf').root);
  const b = bounds(buildPetModel('wolf', { scale: 2 }).root);
  assert.ok(Math.abs((b.max.z - b.min.z) / (a.max.z - a.min.z) - 2) < 1e-6);
});

test('animatePet breathes at rest, swings the legs with speed and opens the jaw on attack', () => {
  for (const kind of PET_KINDS) {
    const m = buildPetModel(kind);
    const p = m.parts;
    animatePet(m, 0.3);
    const restLeg = p.legFL.rotation.x;
    const y0 = p.body.position.y;
    animatePet(m, 1.1);
    assert.notEqual(p.body.position.y, y0, `${kind} breathes`);
    assert.ok(Math.abs(p.legFL.rotation.x) < 1e-9 && Math.abs(restLeg) < 1e-9, `${kind} legs still at rest`);

    // Walking: legs swing at the hip and the diagonal pairs move opposite each other.
    let maxSwing = 0;
    for (let t = 0; t < 1; t += 0.05) {
      animatePet(m, t, { speed: 1 });
      maxSwing = Math.max(maxSwing, Math.abs(p.legFL.rotation.x));
      if (Math.abs(p.legFL.rotation.x) > 0.05) assert.ok(Math.sign(p.legFL.rotation.x) !== Math.sign(p.legFR.rotation.x), `${kind} trot pairs`);
    }
    assert.ok(maxSwing > 0.3, `${kind} leg swing ${maxSwing}`);
    // The swing moves the paw: the lower leg's world position changes between frames.
    animatePet(m, 0.1, { speed: 1 });
    const a = p.lowFL.getWorldPosition(new THREE.Vector3());
    animatePet(m, 0.25, { speed: 1 });
    const b = p.lowFL.getWorldPosition(new THREE.Vector3());
    assert.ok(a.distanceTo(b) > 0.01, `${kind} paw moves`);

    animatePet(m, 0.5, { attack: 0 });
    const jaw0 = p.jaw.rotation.x;
    const z0 = p.body.position.z;
    animatePet(m, 0.5, { attack: 1 });
    assert.ok(p.jaw.rotation.x > jaw0 + 0.5, `${kind} jaw opens`);
    assert.ok(p.body.position.z > z0 + 0.1, `${kind} lunges forward`);
    for (const j of JOINTS) for (const v of ['x', 'y', 'z']) assert.ok(Number.isFinite(p[j].rotation[v]), `${kind} ${j}`);
  }
});

test('the stable is a 12 x 6 timber barn with three stalls for the wolf, the boar and the cheetah', () => {
  const st = buildStable();
  assert.ok(st.group instanceof THREE.Group);
  assert.deepEqual(st.size, { width: 12, depth: 6, height: 4.5 });
  assert.equal(STABLE.width, 12);
  const verts = vertexCount(st.group);
  assert.ok(verts > 50000, `stable vertices ${verts}`);
  assert.ok(st.parts.some((p) => p.kind === 'glow'), 'lanterns glow');

  const b = bounds(st.group);
  assert.ok(b.min.y > -0.15 && b.min.y <= 0, `on the ground, floor slab sunk just below it (min y ${b.min.y})`);
  assert.ok(b.max.y > 4.4 && b.max.y < 5, `ridge height ${b.max.y}`);
  assert.ok(b.min.z < -6 && b.min.z > -7, 'back wall about 6 behind the open front');
  assert.ok(b.min.x < -6 && b.max.x > 6, 'about 12 wide');

  assert.equal(st.stalls.length, 3);
  assert.deepEqual(st.stalls.map((s) => s.kind), ['wolf', 'boar', 'cheetah']);
  for (const s of st.stalls) {
    assert.ok(Math.abs(s.x) <= 4.5 && s.z < -1 && s.z > -5, `${s.kind} stall inside the barn`);
    assert.equal(s.yaw, 0, 'pets face out of the open front');
  }
  // Each stall sits between its dividers, 4 apart.
  const xs = st.stalls.map((s) => s.x).sort((a, c) => a - c);
  assert.ok(xs[1] - xs[0] >= 3.5 && xs[2] - xs[1] >= 3.5);
});

test('placePetsInStable stands each pet in its stall, inside the barn, ready to animate', () => {
  const st = buildStable();
  const pets = placePetsInStable(st);
  assert.deepEqual(pets.map((p) => p.kind), ['wolf', 'boar', 'cheetah']);
  for (const { kind, model } of pets) {
    const stall = st.stalls.find((s) => s.kind === kind);
    assert.equal(model.root.parent, st.group);
    assert.equal(model.root.position.x, stall.x);
    assert.equal(model.root.position.z, stall.z);
    assert.ok(Math.abs(model.root.position.y - FLOOR_Y) < 1e-9);
    const b = bounds(model.root);
    assert.ok(b.min.x > stall.x - 2 && b.max.x < stall.x + 2, `${kind} fits between the dividers`);
    assert.ok(b.min.z > -6 && b.max.z < 0, `${kind} inside the barn`);
    assert.doesNotThrow(() => animatePet(model, 2.4, { speed: 0.2 }));
  }
});
