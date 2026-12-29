import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { screen } from './support/monsterScreen.js';
import { buildSickleclaw } from '../src/entities/sickleRaptor.js';
import { SICKLERAPTOR_SCALE, sickleRaptorForm } from '../src/entities/sickleRaptorForm.js';
import { strokeOf } from '../src/entities/blow.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { buildHorseModel } from '../src/world/horseModels.js';

/** The Sickleclaw Raptor's body, feathers and blows. Its steps are in tests/monster-steps.test.js, and that every screen shows the same in tests/monster-same-view.test.js. */
const DT = 1 / 60;
const at = (o) => o.getWorldPosition(new THREE.Vector3());
function hunt() {
  const s = screen('sickleraptor', 11);
  let T = 5000;
  const go = (secs, each) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      s.frame((T += DT), DT);
      s.m.obj.updateMatrixWorld(true);
      each?.();
    }
  };
  const tell = (state) => s.tell(T, { state });
  tell('idle');
  go(1);
  return { s, m: s.m, go, tell };
}
/** World 1 strikes with it until it is blow `n`: `see` is asked through the wind-up and the blow. */
function strike(h, n, see) {
  for (let i = 0; i < 60; i++) {
    let mine = false;
    h.tell('windup');
    h.go(0.55, () => {
      mine = strokeOf(h.m, 3) === n;
      if (mine) see('wind');
    });
    h.tell('attack');
    h.go(0.35, () => mine && see('strike'));
    h.tell('recover');
    h.go(0.55);
    h.tell('chase');
    h.go(0.4);
    if (mine) return;
  }
  assert.fail(`never struck with blow ${n}`);
}
/** Where the far end of flight feather `i` is, in the world. */
function tip(m, i, len = 0.46) {
  const M = new THREE.Matrix4();
  const { mesh } = m.model.quills.flight;
  mesh.getMatrixAt(i, M);
  return new THREE.Vector3(0, 0, -len).applyMatrix4(M).applyMatrix4(mesh.matrixWorld);
}
const span = (m) => tip(m, 8).distanceTo(tip(m, 20));

test('it is as tall as a hunter and four strides long, and lighter than it was', () => {
  const { root, quills } = buildSickleclaw();
  root.scale.setScalar(SICKLERAPTOR_SCALE);
  root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  assert.ok(s.y > 1.7 && s.y < 2.6, `${s.y.toFixed(2)} m high`);
  assert.ok(s.z > 3.6 && s.z < 4.8, `${s.z.toFixed(2)} m long`);
  const { tris } = sickleRaptorForm();
  const all = tris + [quills.flight, quills.crest].reduce((n, { mesh }) => n + (mesh.geometry.index.count / 3) * mesh.count, 0);
  assert.ok(all < 70000, `${all} triangles`);
  let drawn = 0;
  root.traverse((o) => { drawn += o.isMesh ? 1 : 0; });
  assert.ok(drawn <= 32, `${drawn} pieces to draw`);
});

test('its wings lie shut along its sides, and are thrown wide as it springs', () => {
  const h = hunt();
  let shut = 9;
  h.go(8, () => { shut = Math.min(shut, span(h.m)); });
  let wide = 0;
  strike(h, 0, () => { wide = Math.max(wide, span(h.m)); });
  assert.ok(shut < 1.2, `shut, ${shut.toFixed(2)} m from tip to tip`);
  assert.ok(wide > 2, `and ${wide.toFixed(2)} m thrown wide`);
});

test('every quill stays rooted in the bone it grows from, whatever it does', () => {
  const h = hunt();
  const { flight, crest } = h.m.model.quills;
  const M = new THREE.Matrix4();
  let far = 0;
  const see = () => {
    for (const { mesh, quills } of [flight, crest]) quills.forEach((f, i) => {
      mesh.getMatrixAt(i, M);
      const root = new THREE.Vector3().setFromMatrixPosition(M).applyMatrix4(mesh.matrixWorld);
      far = Math.max(far, root.distanceTo(f.pos.clone().applyMatrix4(f.joint.matrixWorld)));
    });
  };
  h.tell('chase');
  h.go(0.5, see);
  for (const n of [0, 1, 2]) strike(h, n, see);
  // The body is let down for its feet after the feathers are laid, by a hair.
  assert.ok(far < 0.08, `a quill is ${far.toFixed(3)} m from its root`);
});

test('three blows on World 1: both feet, one foot, its jaws', () => {
  assert.equal(strokesOf('sickleraptor'), 3);
  const h = hunt();
  h.tell('chase');
  h.go(1);
  const [L, R] = h.m.model.parts.strikers.map((s) => s.node);
  const rest = [at(L).y, at(R).y];
  const nose = at(h.m.model.parts.jaw).z;
  const did = [0, 1, 2].map((n) => {
    const most = { left: 0, right: 0, out: 0, body: 0 };
    strike(h, n, () => {
      most.left = Math.max(most.left, at(L).y - rest[0]);
      most.right = Math.max(most.right, at(R).y - rest[1]);
      most.out = Math.max(most.out, at(h.m.model.parts.jaw).z - nose);
    });
    return most;
  });
  const [spring, rake, dart] = did;
  assert.ok(spring.left > 0.6 && spring.right > 0.6, `it springs with both feet: ${spring.left.toFixed(2)}, ${spring.right.toFixed(2)} m`);
  assert.ok(rake.left > 0.8 && rake.left > 2 * rake.right, `it hops on one and strikes with the other: ${rake.left.toFixed(2)}, ${rake.right.toFixed(2)} m`);
  assert.ok(dart.out > 0.5, `its head darts ${dart.out.toFixed(2)} m out`);
  assert.ok(dart.left < 0.45 && dart.right < 0.45, `with no more than a step: ${dart.left.toFixed(2)}, ${dart.right.toFixed(2)} m`);
});

test('its sickles are held clear of the ground as it runs, and brought down as it strikes', () => {
  const h = hunt();
  const [, s] = h.m.model.parts.sickles;
  assert.ok(Math.abs(s.rotation.x) < 0.2, 'cocked up as it stands');
  let down = 0;
  strike(h, 0, (when) => { if (when === 'strike') down = Math.max(down, s.rotation.x); });
  assert.ok(down > 0.5, `driven ${down.toFixed(2)} down`);
});

test('its crest goes up as it catches sight of someone, and lies along its neck as it runs', () => {
  const h = hunt();
  // How far the middle plume stands up from the skull.
  const up = () => h.m.model.quills.crest.quills[4].turn.x;
  let raised = -1;
  h.tell('chase');
  h.go(0.5, () => { raised = Math.max(raised, up()); });
  for (let i = 0; i < 20; i++) {
    h.s.row.z += 0.5;
    h.tell('chase');
    h.go(0.1);
  }
  assert.ok(h.m.sickle.run > 0.5, 'it runs');
  assert.ok(raised > 0.8, `raised ${raised.toFixed(2)}`);
  assert.ok(up() < 0.35, `and ${up().toFixed(2)} as it runs`);
});

test('struck down, it ends on its side on the ground with its feathers about it', () => {
  const h = hunt();
  const { m } = h;
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1] });
  for (let i = 0; i < 100; i++) m.deadAnim(DT);
  m.obj.updateMatrixWorld(true);
  const head = at(m.model.parts.head);
  const hips = at(m.model.parts.body);
  assert.ok(hips.y < 0.6 && hips.y > 0.1, `its hips at ${hips.y.toFixed(2)} m`);
  assert.ok(head.y < 0.8 && head.y > 0, `its head at ${head.y.toFixed(2)} m`);
  const M = new THREE.Matrix4();
  for (const { mesh } of Object.values(m.model.quills)) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, M);
    const y = new THREE.Vector3(0, 0, mesh.geometry.boundingBox.min.z).applyMatrix4(M).applyMatrix4(mesh.matrixWorld).y;
    assert.ok(y > -0.02, `the tip of a feather is ${y.toFixed(2)} m off the floor`);
  }
  assert.ok(m.deadFlags.quillFell, 'and its feathers fall');
});

test('the one a hunter rides is the same beast, in harness and with its wings clipped', () => {
  const m = buildHorseModel('battleraptor');
  const wild = buildSickleclaw();
  assert.equal(m.quills.flight.count, wild.quills.flight.count);
  assert.equal(m.quills.crest.count, wild.quills.crest.count);
  const joints = (o) => { let n = 0; o.traverse((g) => { if (!g.isMesh) n++; }); return n; };
  // Its own joints, the irons and the reins besides.
  assert.ok(joints(m.hull) >= joints(wild.root));
  assert.ok(m.tris > sickleRaptorForm().tris, `${m.tris} triangles in steel, ${sickleRaptorForm().tris} without`);
});
