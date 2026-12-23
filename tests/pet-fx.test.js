import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { PET_KINDS, buildPetModel, animatePet, petStride } from '../src/world/petModels.js';
import { attachPetFx, footfall, eyeshineLevel, blinking, PRINT_LIFE } from '../src/world/petFx.js';

const TAU = Math.PI * 2;

function fakeGame({ night = 0, water = () => false, height = () => 10 } = {}) {
  return {
    scene: new THREE.Scene(),
    sky: { night, indoors: false },
    world: { heightAt: height, isWater: water },
    player: { packT: 0 },
  };
}

function pet(kind) {
  const model = buildPetModel(kind, { scale: 1.12 });
  return { kind, model, mesh: model.root, x: 0, y: 10, z: 0, yaw: 0, legPh: 0, spd: 0, atk: 0 };
}

/** Walks a pet along +z (yaw 0) at speed spd for secs, `every` frames between the stride reaching the fx. */
function walk(game, w, { spd = 5, secs = 3, dt = 1 / 60, every = 1, t0 = 100, puppet = false } = {}) {
  w.puppet = puppet;
  const fx = (w.fx ||= attachPetFx(game, w));
  let t = t0;
  let stride = w.legPh;
  for (let i = 0; i < Math.round(secs / dt); i++) {
    t += dt;
    stride = petStride(stride, w.kind, Math.min(1.6, spd / 6), dt);
    w.z += spd * dt;
    if (i % every !== every - 1) continue;
    w.legPh = stride;
    w.spd = spd;
    animatePet(w.model, t, { speed: Math.min(1.6, spd / 6), phase: stride });
    w.mesh.position.set(w.x, w.y, w.z);
    fx.update(game, w, dt * every, t);
  }
  return { fx, t };
}

const live = (fx) => fx.stamps.filter(Boolean);

test('the eyes are recorded on every pet, one each side of the head', () => {
  for (const kind of PET_KINDS) {
    const m = buildPetModel(kind);
    assert.equal(m.eyes.length, 2, kind);
    const [a, b] = m.eyes;
    assert.ok(Math.abs(a.x + b.x) < 1e-6 && a.x < 0 && b.x > 0, `${kind}: mirrored`);
    assert.ok(a.z > 0, `${kind}: in front of the head joint`);
    // Inside the head's own bounds (a little slack for the surface).
    m.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m.parts.head).expandByScalar(0.02);
    for (const e of m.eyes) assert.ok(box.containsPoint(m.parts.head.localToWorld(e.clone())), `${kind}: eye on the head`);
  }
});

test('a foot lands once a stride, as cos(stride + phase) passes π/2', () => {
  for (const phase of [0, Math.PI]) {
    let n = 0;
    let s = 0.1;
    for (let i = 0; i < 300; i++) {
      const next = (s + TAU / 100) % TAU;
      if (footfall(s, next, phase) >= 0) n++;
      s = next;
    }
    assert.equal(n, 3, 'three strides, three landings');
  }
  assert.equal(footfall(1.0, 1.0 + Math.PI, 0), -1, 'half a turn or more at once is a fresh pose, not a step');
  assert.equal(footfall(1.6, 1.5, 0), -1, 'a stride running backwards (a late pose) is not a step');
  assert.equal(footfall(null, 1, 0), -1);
  assert.ok(footfall(1.0, 1.0 + 4, 0, TAU) >= 0, "the owner's screen takes a long slow-frame step");
  assert.ok(Math.abs(footfall(1.5, 1.7, 0) - (1.7 - Math.PI / 2)) < 1e-9, 'how far past the landing it is');
});

test('a walking pet leaves prints that fade out, and none while it stands', () => {
  for (const kind of PET_KINDS) {
    const game = fakeGame();
    const w = pet(kind);
    const { fx, t } = walk(game, w, { secs: 2 });
    const n = live(fx).length;
    assert.ok(n >= 8, `${kind}: prints after 2 s of walking (${n})`);
    for (const s of live(fx)) {
      assert.ok(Math.abs(s.x) < 0.3, `${kind}: under the pet's path`);
      assert.equal(s.y, 10, 'on the ground');
    }
    // Standing still: no new prints; the old ones fade out after PRINT_LIFE.
    w.spd = 0;
    fx.update(game, w, 0.016, t + 1);
    assert.equal(live(fx).length, n);
    fx.update(game, w, 0.016, t + PRINT_LIFE + 0.5);
    assert.equal(live(fx).length, 0, 'all faded');
    fx.dispose();
    assert.equal(game.scene.children.length, 0, 'disposed: nothing left in the scene');
  }
});

test('no prints in water, and none mid-pounce', () => {
  const game = fakeGame({ water: (x, z) => z > 3 });
  const w = pet('wolf');
  const { fx } = walk(game, w, { secs: 2 });
  assert.ok(live(fx).length > 0);
  assert.ok(live(fx).every((s) => s.z <= 3), 'none where the water is');
  const air = fakeGame();
  const w2 = pet('cheetah');
  w2.y = 11.2; // leaping: a metre over the ground
  const r = walk(air, w2, { secs: 1 });
  assert.equal(live(r.fx).length, 0);
});

test("another hunter's screen, told the stride a few times a second, puts the prints where the owner's does", () => {
  for (const kind of PET_KINDS) {
    const own = walk(fakeGame(), pet(kind), { secs: 2, every: 1 }).fx;
    const far = walk(fakeGame(), pet(kind), { secs: 2, every: 6, puppet: true }).fx;
    // The owner's own screen at a few frames a second still leaves every print.
    const slow = walk(fakeGame(), pet(kind), { secs: 2, every: 20 }).fx;
    // (Its last third of a second is not drawn yet: up to a stride's prints fewer.)
    assert.ok(live(slow).length >= live(own).length - 4, `${kind}: a slow owner screen keeps its prints (${live(slow).length} / ${live(own).length})`);
    const a = live(own).sort((p, q) => p.t - q.t);
    const b = live(far).sort((p, q) => p.t - q.t);
    assert.ok(Math.abs(a.length - b.length) <= 1, `${kind}: same number of prints (${a.length} / ${b.length})`);
    for (const p of [...b, ...live(slow)]) {
      const near = a.reduce((m, q) => Math.min(m, Math.hypot(p.x - q.x, p.z - q.z) + Math.abs(p.t - q.t)), Infinity);
      assert.ok(near < 0.03, `${kind}: same spot and moment (${near.toFixed(3)})`);
    }
  }
});

test('eyeshine follows the shared night and dens, and blinks on the world clock', () => {
  assert.equal(eyeshineLevel(fakeGame({ night: 0 })), 0, 'none by day');
  assert.equal(eyeshineLevel(fakeGame({ night: 1 })), 1, 'full at night');
  const den = fakeGame();
  den.sky.indoors = true;
  assert.ok(eyeshineLevel(den) > 0.9, 'and in a den');
  let shut = 0;
  for (let t = 0; t < 43; t += 0.01) if (blinking(t, 1)) shut++;
  assert.ok(shut > 5 && shut < 200, `a few short blinks (${shut} of 4300 samples)`);

  const game = fakeGame({ night: 1 });
  const w = pet('boar');
  const fx = attachPetFx(game, w);
  let t = 0;
  while (blinking(t, w.kind.length * 1.7)) t += 0.05;
  fx.update(game, w, 0.016, t);
  assert.ok(fx.eyes.every((e) => e.visible && e.parent === w.model.parts.head), 'glowing, riding the head');
  assert.ok(fx.eyes[0].material.opacity > 0.7);
  fx.update(fakeGame({ night: 0 }), w, 0.016, t);
  fx.dispose();
  assert.ok(fx.eyes.every((e) => !e.parent), 'taken off the head when sent home');
});

test('the layer never moves the pet itself', () => {
  const game = fakeGame({ night: 1 });
  const w = pet('wolf');
  animatePet(w.model, 3, { speed: 1, phase: 1 });
  const snap = () => {
    const out = [];
    w.model.root.traverse((o) => {
      if (o.isMesh) return;
      out.push(...o.position.toArray(), ...o.rotation.toArray().slice(0, 3), ...o.scale.toArray());
    });
    return out.map((v) => v.toFixed(6)).join(',');
  };
  const before = snap();
  const fx = attachPetFx(game, w);
  w.spd = 5;
  w.legPh = 1.2;
  fx.update(game, w, 0.016, 3);
  w.legPh = 1.9;
  fx.update(game, w, 0.016, 3.1);
  const after = [];
  w.model.root.traverse((o) => {
    if (o.isMesh || o.isSprite) return;
    after.push(...o.position.toArray(), ...o.rotation.toArray().slice(0, 3), ...o.scale.toArray());
  });
  assert.equal(after.map((v) => v.toFixed(6)).join(','), before);
  assert.deepEqual([w.x, w.y, w.z, w.yaw], [0, 10, 0, 0]);
});

test('a grounded Gore leaves hoof prints while Pounce and Sprint Strike leave no midair tracks', () => {
  for (const kind of PET_KINDS) {
    const w = pet(kind);
    w.pounce = { t: 0.1 };
    const { fx } = walk(fakeGame(), w, { spd: 9.5, secs: 0.4 });
    assert.equal(live(fx).length > 0, kind === 'boar');
    fx.dispose();
  }
});
