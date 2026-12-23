import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { chopPose, chopSide, DRAWN_AT, FREE_AT } from '../src/entities/chopPose.js';
import { buildTree, buildWorldheart, NEW_TREE_TYPES } from '../src/world/treeModels.js';
import { gripRoll } from '../src/entities/weaponModels.js';
import { Player } from '../src/entities/player.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { STRIKE_AT } from '../src/systems/gatherFx.js';
import { BITS, chopStand } from '../src/systems/chopStand.js';
import { Gathering } from '../src/systems/gather.js';
import { blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';

const DT = 1 / 60;
const at = (v) => new THREE.Vector3(...v);
const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
/** Where the head is, from the keyed axe. */
const head = (k) => at(k.fist).addScaledVector(at(k.haft), 0.85 - k.grip);

test('each swing is a side cut: drawn back over its own shoulder, round, and into that side of the trunk', () => {
  for (const swing of [0, 1]) {
    const s = chopSide(swing);
    const drawn = head(chopPose(DRAWN_AT, swing));
    assert.ok(drawn.x * s > 0.4 && drawn.y > 0.8, `swing ${swing} is drawn high over its shoulder`);
    const hit = head(chopPose(STRIKE_AT, swing));
    assert.ok(hit.z > 1 && hit.y > 0.15 && hit.y < 0.5, `swing ${swing} lands at waist height, out ahead`);
    assert.ok(hit.x * s > 0.1, 'in the near side of the trunk');
    const before = head(chopPose(STRIKE_AT - 0.02, swing));
    const way = hit.clone().sub(before).normalize();
    assert.ok(Math.abs(way.x) > Math.abs(way.y), 'moving across, not straight down');
    assert.ok(chopPose(STRIKE_AT, swing).edge[0] * s < -0.7, 'the edge faces the trunk');
  }
  assert.equal(chopSide(0), -chopSide(1));
});

test('the cutting edge leads the axe all the way through the cut', () => {
  for (const swing of [0, 1]) {
    for (let u = DRAWN_AT + 0.04; u < STRIKE_AT; u += 0.01) {
      const way = head(chopPose(u + 0.004, swing)).sub(head(chopPose(u - 0.004, swing))).normalize();
      const k = chopPose(u, swing);
      assert.ok(way.dot(at(k.edge)) > 0.6, `swing ${swing} at ${u.toFixed(2)}: ${way.dot(at(k.edge)).toFixed(2)}`);
      assert.ok(Math.abs(dot(k.edge, k.haft)) < 1e-6, 'edge square to the haft');
    }
  }
});

test('one swing runs on into the next, and the bit rests in the wood after the blow', () => {
  for (const swing of [0, 1]) {
    const end = chopPose(0.9999, swing);
    const next = chopPose(0, 1 - swing);
    assert.ok(head(end).distanceTo(head(next)) < 0.01, 'no jump where the swings meet');
    assert.ok(at(end.edge).angleTo(at(next.edge)) < 0.02);
    assert.ok(head(chopPose(STRIKE_AT + 0.1, swing)).distanceTo(head(chopPose(FREE_AT - 0.01, swing))) < 0.03, 'held in the cut');
  }
});

test('the hunter stands where the bit reaches the trunk, thin or thick, and no further off than before', () => {
  for (const [trunk, reach] of [[0.12, 1.6], [0.2, 1.6], [0.35, 1.74], [1.2, 2.6], [1.7, 3.6], [0.34, 1.15]]) {
    const go = chopStand({ x: 5, z: 5, standX: 5 + reach, standZ: 5, trunk });
    const d = go.x - 5;
    assert.ok(d <= reach + 1e-9 && d > trunk + 0.7, `trunk ${trunk}: stands ${d.toFixed(2)} off`);
    for (const swing of [0, 1]) {
      const k = chopPose(0.7, swing);
      const bit = head(k).addScaledVector(at(k.edge), 0.25);
      assert.ok(Math.hypot(bit.x, bit.z - d) < trunk + 0.06, `trunk ${trunk}: the bit is in the wood (${Math.hypot(bit.x, bit.z - d).toFixed(2)})`);
    }
  }
});

test('on real trees both cuts land in the wood with the axe head in sight, from every side', () => {
  const ray = new THREE.Raycaster();
  const up = new THREE.Vector3(0, 1, 0);
  let cuts = 0;
  let bad = 0;
  for (const type of [...NEW_TREE_TYPES, 'worldheart']) {
    const parts = type === 'worldheart' ? buildWorldheart(1) : buildTree(type, 1);
    const tree = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    for (const p of parts) tree.add(new THREE.Mesh(p.geo, mat));
    const refs = parts.map((p) => ({ bucket: { geo: p.geo, matrices: [new THREE.Matrix4()] }, index: 0 }));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      const go = chopStand({ x: 0, y: 0, z: 0, standX: Math.sin(a) * 2, standZ: Math.cos(a) * 2, trunk: type === 'worldheart' ? 1.7 : 0.27, refs });
      assert.ok(Math.hypot(go.x, go.z) < 4, `${type}: within reach`);
      const yaw = Math.atan2(-go.x, -go.z);
      for (const bit of BITS) {
        const dir = at(bit.edge).normalize().applyAxisAngle(up, yaw);
        const hits = bit.at.map((q) => {
          ray.set(at(q).applyAxisAngle(up, yaw).add(new THREE.Vector3(go.x, 0, go.z)).addScaledVector(dir, -0.33), dir);
          return ray.intersectObject(tree, true)[0];
        });
        const sunk = hits.filter((h) => h && h.face.normal.dot(dir) > 0).length;
        cuts++;
        if (sunk > 1 || !hits.some((h) => h && h.distance < 0.36)) bad++;
      }
    }
  }
  assert.ok(bad <= cuts * 0.05, `${bad} of ${cuts} cuts miss or bury the head`);
});

test('a spot the hunter cannot stand on is passed over', () => {
  const parts = buildTree('ironbark', 1);
  const refs = parts.map((p) => ({ bucket: { geo: p.geo, matrices: [new THREE.Matrix4()] }, index: 0 }));
  const n = { x: 0, y: 0, z: 0, standX: 0, standZ: 1.35, trunk: 0.27, refs };
  const go = chopStand(n, (x) => x > 0.2);
  assert.ok(go.x > 0.2, 'round the side that is free');
  const stuck = chopStand(n, () => false);
  assert.ok(Math.abs(stuck.x) < 1e-9 && stuck.z > 1, 'nowhere free: where they came from');
});

test('the measured bit is where the posed axe puts it', () => {
  const p = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
  p.setHeld('ironhatchet');
  p.state = 'gather';
  p.stateDur = 1e9;
  p.gatherReady = true;
  for (let i = 0; i <= 72 * 3 + 50; i++) {
    const swing = Math.floor(i / 72) % 2;
    p.gAnim = { name: 'chop', u: (i % 72) / 72, dip: swing };
    p.game.time += DT; p.stateT += DT; p.tickStow(DT); p.pose(DT); p.syncObj();
    if (i < 72 * 2 || i % 72 !== 50) continue;
    p.obj.updateMatrixWorld(true);
    const slot = p.model.heldSlot;
    const edge = new THREE.Vector3(0, 1, 0).transformDirection(slot.matrixWorld);
    assert.ok(edge.angleTo(at(BITS[swing].edge)) < 0.1, `swing ${swing}: the edge faces ${edge.toArray().map((x) => x.toFixed(2))}`);
    [0.7, 0.98].forEach((k, n) => {
      const bit = slot.localToWorld(new THREE.Vector3(0, 0.33, k + slot.children[0].position.z)).sub(p.obj.position);
      // (Measured on the hunter in the game; builds differ by a few centimetres.)
      assert.ok(bit.distanceTo(at(BITS[swing].at[n * 3])) < 0.1, `swing ${swing}: the bit is at ${bit.toArray().map((x) => x.toFixed(2))}`);
    });
  }
});

test('chops alternate sides, and the side reaches other screens without flipping mid-swing', () => {
  const game = { player: {}, progress: { inv: {} } };
  const gather = Object.create(Gathering.prototype);
  gather.game = game;
  gather.chopStrike = () => {};
  const s = { u: 0 };
  const seen = [];
  for (let i = 0; i < 60 * 8; i++) {
    gather.runChop(s, DT, 1);
    if (seen[seen.length - 1] !== game.player.gAnim.dip) seen.push(game.player.gAnim.dip);
  }
  assert.ok(seen.length >= 3);
  seen.forEach((d, i) => assert.equal(d, i % 2, 'first one side, then the other'));
  const act = (u, dip) => cleanAct(JSON.parse(JSON.stringify(captureAct({ state: 'gather', gAnim: { name: 'chop', u, dip }, gatherReady: true, heldKind: 'ironhatchet' }))));
  for (const [u0, u1] of [[0.94, 0.02], [0.9, 0], [0.97, 0.05]]) {
    for (let w = 0; w <= 1; w += 0.1) {
      const g = blendAct(act(u0, 0), act(u1, 1), w).g;
      assert.equal(g[2], g[1] > 0.5 ? 0 : 1, `at ${g[1].toFixed(2)} the swing is still its own`);
    }
  }
});

test('a hatchet at rest has its edge down and ahead, not back at the hunter', () => {
  for (const held of ['copperhatchet', 'ironhatchet', 'dragonitehatchet']) assert.equal(gripRoll(held), Math.PI, held);
});

/** What a hunter's figure shows of the axe, in the hunter's own frame. */
function shown(p) {
  const m = p.model;
  p.obj.updateMatrixWorld(true);
  const z = m.heldSlot.children[0].position.z;
  const on = (v) => p.pivot.worldToLocal(m.heldSlot.localToWorld(v));
  const eye = on(new THREE.Vector3(0, 0, 0.85 + z));
  return {
    eye, edge: on(new THREE.Vector3(0, 1, 0.85 + z)).sub(eye),
    low: on(new THREE.Vector3(0, 0, p.heldFootZ + 0.04 + z)).distanceTo(p.pivot.worldToLocal(m.offhand.getWorldPosition(new THREE.Vector3()))),
    fist: m.upper.worldToLocal(m.hand.getWorldPosition(new THREE.Vector3())),
  };
}

test('the hunter works the axe with both hands on the haft, and lets it go again after', () => {
  for (const held of ['ironhatchet', 'dragonitehatchet', 'axe']) {
    const p = new Player({ scene: new THREE.Scene(), monsters: [], time: 0 });
    p.setHeld(held);
    const step = () => { p.game.time += DT; p.stateT += DT; p.tickStow(DT); p.pose(DT); p.syncObj(); };
    p.state = 'gather';
    p.stateDur = 1e9;
    p.gatherReady = true;
    let was = null;
    for (let i = 0; i < 72 * 4; i++) {
      const u = (i % 72) / 72;
      const swing = Math.floor(i / 72) % 2;
      p.gAnim = { name: 'chop', u, dip: swing };
      step();
      const now = shown(p);
      if (i > 30) {
        assert.ok(now.low < 0.09, `${held} at ${u.toFixed(2)}: the lower hand is on the haft (${now.low.toFixed(3)})`);
        assert.ok(!p.model.torsoBounds.containsPoint(now.fist), `${held} at ${u.toFixed(2)}: fist outside the chest`);
        assert.ok(now.eye.distanceTo(was.eye) < 0.45, 'the head travels, it does not jump');
        if (Math.abs(u - 0.6) < 0.01) {
          assert.ok(now.edge.x * chopSide(swing) < -0.7, `${held}: the edge is in the trunk`);
          assert.ok(now.eye.x * chopSide(swing) > 0.1 && now.eye.z > 1, `${held}: from its own side (${now.eye.x.toFixed(2)})`);
        }
      }
      was = now;
    }
    p.state = 'idle';
    p.gatherReady = false;
    p.gAnim = null;
    for (let i = 0; i < 120; i++) step();
    if (held !== 'axe') assert.equal(p.model.heldSlot.children[0].position.z, 0, 'held by the grip again');
  }
});

test("another hunter's chop shows the same side cuts", () => {
  const remote = new RemoteHunter({ scene: new THREE.Scene(), monsters: [], time: 0 }, 'chop-test', 'Feller');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  const sides = new Set();
  for (let i = 0; i < 72 * 4; i++) {
    const u = (i % 72) / 72;
    const swing = Math.floor(i / 72) % 2;
    remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'gather', t: 1, d: 0, c: 0, hk: 'ironhatchet', g: ['chop', u, swing], gr: 1 } });
    remote.update(DT);
    if (i > 60 && Math.abs(u - 0.6) < 0.01) {
      const now = shown(remote.body);
      assert.ok(now.edge.x * chopSide(swing) < -0.7);
      sides.add(Math.sign(now.eye.x));
    }
  }
  assert.equal(sides.size, 2, 'one side, then the other');
  remote.dispose();
});
