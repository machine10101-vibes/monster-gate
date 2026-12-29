import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { buildShellscuttler, shellOf } from '../src/entities/shellscuttler.js';
import { SCUTTLER_SHELLS } from '../src/entities/shellscuttlerForm.js';
import { strokeOf } from '../src/entities/blow.js';

/** The Shellscuttler's body (src/entities/shellscuttlerForm.js) and how it moves (src/entities/shellscuttler.js). */
// (Time goes by with the frames and not with the machine the test runs on.)
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const crab = (serverId = 'shellscuttler_1', stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'shellscuttler', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId, stateN });
};
const DT = 1 / 60;
function told(m, state, seconds, each, speed = 0) {
  if (state) {
    m.stateN++;
    m.applyServerAnimState(state);
  }
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    clock += DT * 1000;
    m.z += speed * DT;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i);
  }
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const box = (g) => new THREE.Box3().setFromObject(g, true);
const way = (g) => new THREE.Vector3(0, 0, 1).transformDirection(g.matrixWorld);
/** One that is about to give blow `n`: 0 snaps, 1 claps, 2 ducks and shoots out. */
function about(n, id) {
  const m = crab(id);
  told(m, 'chase', 0.5);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  return m;
}

test('it stands on the points of six nails, in any of its three shells', () => {
  for (const kind of SCUTTLER_SHELLS) {
    const c = buildShellscuttler(kind);
    c.root.updateMatrixWorld(true);
    assert.equal(c.walk.legs.length, 6);
    assert.ok(c.tris > 25000 && c.tris < 34000, `${kind}: ${c.tris} triangles`);
    for (const L of c.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `${kind}: a foot at ${at(L.foot).y}`);
    assert.ok(box(c.root).min.y > -0.03, `${kind} stands ${box(c.root).min.y} m into the floor`);
    assert.ok(box(c.parts.home).max.y > at(c.parts.head).y + 0.3, `${kind} rises over its head`);
  }
});

test('the shell it lives in goes by its name on World 1, and is the same on every screen', () => {
  assert.deepEqual([0, 1, 2, 3].map((i) => shellOf({ serverId: `shellscuttler_${i}` })), ['lantern', 'helmet', 'jar', 'lantern']);
  assert.equal(new Set(Array.from({ length: 40 }, (_, i) => shellOf({ serverId: `crab-${i}x` }))).size, 3);
  assert.equal(new Set(Array.from({ length: 12 }, (_, i) => shellOf({ home: { x: 20 + i, z: 90 } }))).size, 3, 'with no name, by where it stands');
  for (let i = 0; i < 3; i++) {
    const seen = [1, 9].map((n) => {
      const m = crab(`tidescuttler_${i}`, n);
      told(m, 'idle', 0.1 * n);
      return m.model.parts.shellKind;
    });
    assert.deepEqual(seen, [SCUTTLER_SHELLS[i], SCUTTLER_SHELLS[i]]);
  }
});

test('it scuttles side-on, never on fewer than three nails, and squares up to strike', () => {
  const m = crab();
  told(m, 'chase', 0.5);
  let least = 6;
  const turned = [];
  told(m, null, 4, (i) => {
    if (i < 60) return;
    least = Math.min(least, m.model.walk.legs.filter((L) => L.u >= 1).length);
    turned.push(Math.abs(way(m.model.parts.body).x));
  }, 4);
  assert.ok(least >= 3, `${least} down`);
  assert.ok(Math.min(...turned) > 0.75, `its side is to where it goes (${Math.min(...turned).toFixed(2)})`);
  told(m, 'windup', 0.55);
  told(m, 'attack', 0.12);
  assert.ok(way(m.model.root).z > 0.95, `it faces what it strikes (${way(m.model.root).z.toFixed(2)})`);
});

test('it snaps with its crusher, claps from a rear, or ducks into its shell and shoots out', () => {
  for (const id of ['shellscuttler_0', 'shellscuttler_1', 'shellscuttler_2']) {
    const does = [0, 1, 2].map((n) => {
      const m = about(n, id);
      const { arms, chest, head } = m.model.parts;
      const seen = { up: 0, gape: [0, 0], out: -9, back: 9, sunk: 9 };
      const [rest, inside] = [at(chest).z, chest.position.z];
      const each = () => {
        seen.up = Math.max(seen.up, Math.min(...arms.map((a) => box(a.finger).max.y)) - at(head).y);
        seen.gape = seen.gape.map((v, i) => Math.max(v, -arms[i].finger.rotation.x));
        seen.back = Math.min(seen.back, chest.position.z - inside);
        seen.out = Math.max(seen.out, at(chest).z - rest);
        seen.sunk = Math.min(seen.sunk, box(m.model.root).min.y);
      };
      told(m, 'windup', 0.55, each);
      told(m, 'attack', 0.35, each);
      assert.ok(seen.sunk > -0.06, `${id}: blow ${n} goes ${seen.sunk.toFixed(2)} m into the floor`);
      assert.ok(seen.out > 0.15, `${id}: blow ${n} comes ${seen.out.toFixed(2)} m forward`);
      return seen;
    });
    assert.ok(does[0].gape[0] > 0.8 && does[0].gape[1] < 0.3, `snaps with the crusher alone (${does[0].gape.map((v) => v.toFixed(2))})`);
    assert.ok(does[1].up > 0.5 && does[0].up < 0.4, `claps from ${does[1].up.toFixed(2)} m over its head`);
    assert.ok(does[2].back < -0.3 && does[0].back > -0.05 && does[1].back > -0.05, `draws ${does.map((d) => d.back.toFixed(2))} m into its shell`);
  }
});

test('however it shudders as it winds up, its shell stays off the floor as it lunges', () => {
  // The shudder goes by World 1's clock, and decides which of its feet are left behind: about one snap in ninety has one so
  // far back that the body comes down for it. So the clock is set here, over enough moments to meet some of those.
  const real = Date.now;
  let deepest = 9;
  try {
    for (let moment = 0; moment < 160; moment++) {
      let ms = 1.7e12 + moment * 137.7;
      Date.now = () => ms;
      const m = about(0, 'shellscuttler_1');
      const each = () => {
        ms += DT * 1000;
        if (m.crab.s > 0) deepest = Math.min(deepest, box(m.model.parts.home).min.y);
      };
      told(m, 'windup', 0.55, each);
      told(m, 'attack', 0.15, each);
    }
  } finally {
    Date.now = real;
  }
  assert.ok(deepest > -0.02, `its shell goes ${deepest.toFixed(3)} m`);
});

test('struck, it flinches into its shell; left alone it hides, and nothing of it goes into the floor', () => {
  for (const id of ['shellscuttler_0', 'shellscuttler_1', 'shellscuttler_2']) {
    const m = crab(id);
    told(m, 'idle', 1);
    const rest = m.model.parts.chest.position.z;
    m.hitT = 0.34;
    let back = 0;
    told(m, null, 0.4, () => { m.hitT = Math.max(0, m.hitT - DT); back = Math.min(back, m.model.parts.chest.position.z - rest); });
    assert.ok(back < -0.1, `${id} flinches ${back.toFixed(2)} m into its shell`);
    m.crab.duck = 1.2;
    let low = 9;
    told(m, null, 2.4, () => { low = Math.min(low, box(m.model.root).min.y); });
    assert.ok(low > -0.06, `${id} goes ${low.toFixed(2)} m into the floor as it hides`);
  }
});

test('what trails from its shell lies on the floor and not in it, all through its hiding, whenever that begins', () => {
  for (const id of ['shellscuttler_0', 'shellscuttler_1', 'shellscuttler_2']) {
    const m = crab(id);
    // (Where its clock starts is thrown by dice, and what it does with itself goes by that.)
    m.t = 0;
    let [low, seen] = [9, 0];
    told(m, 'idle', 70, (i) => {
      if (m.crab.habit !== 'hides' || m.crab.does < 0.03 || i % 3) return;
      seen++;
      low = Math.min(low, ...m.model.parts.trail.map((o) => box(o).min.y));
    });
    assert.ok(seen > 60, `${id} hides`);
    assert.ok(low > -0.04, `${id}: ${low.toFixed(3)} m`);
  }
});

test('struck down it goes over with its shell, its legs drawn in and its light out', () => {
  for (const id of ['shellscuttler_0', 'shellscuttler_1', 'shellscuttler_2']) for (const side of [1, -1]) {
    const m = crab(id);
    told(m, 'chase', 0.5);
    const lit = m.model.parts.fire.color.r;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    for (let i = 0; i < 150; i++) m.deadAnim(DT);
    m.obj.updateMatrixWorld(true);
    const { body, fire } = m.model.parts;
    const up = new THREE.Vector3(0, 1, 0).transformDirection(body.matrixWorld).y;
    assert.ok(up < -0.1, `${id}: it is over (${up.toFixed(2)})`);
    const all = box(m.obj);
    assert.ok(all.min.y > -0.12 && all.min.y < 0.14, `${id}: it lies ${all.min.y.toFixed(2)} m from the ground`);
    const c = at(body);
    for (const L of m.model.walk.legs) assert.ok(at(L.foot).distanceTo(c) < 0.75, `${id}: a foot is ${at(L.foot).distanceTo(c).toFixed(2)} m out`);
    assert.ok(fire.color.r < lit * 0.3, 'its light is out');
  }
});
