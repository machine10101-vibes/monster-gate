import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ghostLine, ghostRun, leaveGhost } from '../src/engine/afterimage.js';
import { SIGILS, Sigils, zoneGround } from '../src/engine/sigil.js';
import { WeaponTrail } from '../src/engine/trail.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';
import { turnBolt } from '../src/systems/boltArt.js';

const DT = 1 / 60;

function view(density = 1) {
  const scene = new THREE.Scene();
  const actors = [];
  return {
    scene, density, actors,
    add(a) { a.t = 0; actors.push(a); return a; },
    run(s) {
      for (let t = 0; t < s; t += DT) for (const a of [...actors]) {
        a.t += DT;
        if (!a.update(DT, a)) { a.dispose?.(); actors.splice(actors.indexOf(a), 1); }
      }
    },
  };
}

function body() {
  const obj = new THREE.Group();
  obj.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial()));
  return { obj, pos: new THREE.Vector3() };
}

test('afterimages are few, stand where the hunter was and leave nothing behind', () => {
  const v = view();
  const p = body();
  p.obj.position.set(4, 0, 0);
  ghostLine(v, p, { x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }, { count: 4 });
  assert.equal(v.scene.children.length, 4);
  // The first figure stands at the start of the way, though the body is already at its end.
  const g = v.scene.children[0];
  g.updateMatrixWorld(true);
  assert.ok(Math.abs(new THREE.Vector3().setFromMatrixPosition(g.children[0].matrixWorld).x) < 1e-6);
  for (let i = 0; i < 9; i++) leaveGhost(v, p);
  assert.ok(v.scene.children.length <= 5, 'never more than five');
  v.run(1);
  assert.equal(v.scene.children.length, 0);
  assert.ok(leaveGhost(v, p), 'there is room again');
  v.run(1);
  ghostRun(v, p, { gap: 1, time: 0.4, count: 3 });
  v.run(0.1);
  assert.equal(v.scene.children.length, 1, 'a hunter who does not move leaves one');
});

test('afterimages are left out on the low setting and for a stand-in without a body', () => {
  assert.equal(leaveGhost(view(0.55), body()), null);
  assert.equal(leaveGhost(view(), { pos: new THREE.Vector3() }), null);
});

test('each class has its own mark, laid on the ground it is drawn on', () => {
  assert.deepEqual(Object.keys(SIGILS).sort(), ['mage', 'paladin', 'ranger', 'rogue', 'warrior']);
  const scene = new THREE.Scene();
  const slope = { heightAt: (x) => x * 0.1 };
  const s = new Sigils(scene, () => slope);
  const m = s.add(2, 0.2, 0, { kind: 'mage', r: 2, life: 0.3 });
  const pos = m.mesh.geometry.attributes.position;
  const ys = Array.from({ length: pos.count }, (_, i) => pos.getY(i));
  assert.ok(Math.max(...ys) - Math.min(...ys) > 0.35, 'it follows the slope');
  s.update(0.1);
  assert.equal(m.mesh.visible, true);
  s.update(0.3);
  assert.equal(m.mesh.visible, false);
});

test('a lasting zone moves on the shared clock, so it is the same on every screen', () => {
  const world = { heightAt: () => 0 };
  const [mine, theirs] = [zoneGround(world, true, 10, 5, 4), zoneGround(world, true, 10.02, 5, 4)];
  mine.userData.tick(1, 6, 1234.5);
  // The other hunter came into view later.
  theirs.userData.tick(0.3, 6, 1234.5);
  for (const u of ['uTime', 'uSeed', 'uHoly', 'uA']) assert.equal(mine.material.uniforms[u].value, theirs.material.uniforms[u].value, u);
  mine.userData.tick(0.1, 0.1, 1235);
  assert.ok(mine.material.uniforms.uA.value < 0.25, 'it thins out as it ends');
});

test('Hurl Axe throws an axe that turns end over end, and the crescent bows keep their crescent', () => {
  const axe = buildProjectileMesh({ kind: 'crescent', skill: 'hurlaxe' });
  const flip = axe.children.find((c) => c.name === 'flip');
  assert.ok(flip && flip.children.length >= 6);
  turnBolt(axe, 0.1);
  assert.ok(flip.rotation.x > 1);
  assert.ok(!buildProjectileMesh({ kind: 'crescent' }).children.some((c) => c.name === 'flip'));
});

test('the ribbon of a swing is a curve through the blade\'s path', () => {
  const tr = new WeaponTrail(new THREE.Scene());
  const at = (a, r) => new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
  for (let i = 0; i < 6; i++) { tr.add(at(i * 0.4, 0.5), at(i * 0.4, 1.5)); tr.update(0.01); }
  const pos = tr.mesh.geometry.attributes.position;
  const n = tr.mesh.geometry.drawRange.count / 6 + 1;
  assert.ok(n > 12, 'several points between two samples');
  for (let i = 8; i < n - 8; i++) assert.ok(Math.abs(Math.hypot(pos.getX(i * 2 + 1), pos.getY(i * 2 + 1)) - 1.5) < 0.03, 'its edge keeps to the arc');
});
