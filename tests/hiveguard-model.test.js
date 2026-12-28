import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { HIVE_KIND, buildHiveGuard } from '../src/entities/hiveGuard.js';
import { HIVE_U, SPEAR } from '../src/entities/hiveGuardForm.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { strokesOf } from '../src/entities/serverAnim.js';

/** The Hive Guard's body (src/entities/hiveGuardForm.js) and how it moves (src/entities/hiveGuard.js). */
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const guard = (stateN = 1, id = 'loom_test_hiveguard_1') => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'hiveguard', 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: id, stateN });
};
const DT = 1 / 60;
function told(m, state, seconds, each) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i * DT);
  }
}
const at = (g, x = 0, y = 0, z = 0) => g.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(HIVE_U));
const box = (g) => new THREE.Box3().setFromObject(g, true);
const point = (m) => at(m.model.parts.hand, 0, SPEAR.point, 0);
/** One that is about to give blow `n`: 0 sweeps, 1 goes in behind the point, 2 stabs down over its shoulder. */
function about(n) {
  const m = guard();
  told(m, 'chase', 0.6);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  return m;
}

test('it stands like a man at its post, and is a hornet: four wings, a tail in three, and a pair of arms to spare', () => {
  const b = buildHiveGuard();
  b.root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes('hiveguard'), 'its wrists and heels are its own');
  for (const k of ['wingL', 'wingR', 'hindL', 'hindR', 'tail1', 'tail2', 'tail3', 'midL', 'midR', 'feelL', 'feelR', 'mandL', 'mandR', 'apron']) assert.ok(b.parts[k], k);
  const spear = box(b.parts.hand);
  assert.ok(Math.abs(spear.min.y) < 0.03 && spear.max.y > box(b.parts.head).max.y, 'its spear stands by it, and over its head');
  assert.ok(at(b.parts.tail3).z < at(b.parts.hip).z - 0.1, 'its tail is behind it');
});

test('a blow is the same for the windup and the strike, on every screen, and it has three', () => {
  assert.equal(strokesOf('hiveguard'), 3);
  assert.deepEqual(HIVE_KIND.plain, ['side', 'lunge', 'overhead']);
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [guard(n), { type: 'hiveguard', serverId: 'loom_test_hiveguard_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = strokeOf(here, 3);
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.equal(strokeOf(m, 3), wound);
    seen.add(wound);
  }
  assert.equal(seen.size, 3);
});

test('the point of its spear goes across you, or straight into you, or down in front of you', () => {
  const way = (n) => {
    const m = about(n);
    const all = [];
    told(m, 'windup', 0.55, (t) => all.push([t - 0.55, point(m)]));
    told(m, 'attack', 0.35, (t) => all.push([t, point(m)]));
    const over = (from, to) => new THREE.Box3().setFromPoints(all.filter(([s]) => s >= from && s <= to).map(([, p]) => p));
    return { wound: over(-0.24, -0.16), swung: over(-0.14, 0.04), all: over(-1, 1) };
  };
  const [sweep, thrust, stab] = [way(0), way(1), way(2)];
  const wide = sweep.all.max.x - sweep.all.min.x;
  assert.ok(wide > 4, `it goes ${wide.toFixed(1)} m across`);
  assert.ok(thrust.all.max.z > thrust.wound.min.z + 2, `it goes ${(thrust.all.max.z - thrust.wound.min.z).toFixed(1)} m forward`);
  const aside = Math.max(thrust.swung.max.x, -thrust.swung.min.x);
  assert.ok(aside < 0.7, `and no more than ${aside.toFixed(2)} m to a side`);
  assert.ok(stab.wound.max.y > 2.6 && stab.all.min.y < 0.2 && stab.all.min.y > -0.2, `down from ${stab.wound.max.y.toFixed(1)} to ${stab.all.min.y.toFixed(2)}`);
});

test('its wings are down its back at its post, and open as it strikes', () => {
  const m = guard();
  told(m, 'idle', 1);
  const wide = () => { const [l, r] = [box(m.model.parts.wingL), box(m.model.parts.wingR)]; return r.max.x - l.min.x; };
  const folded = wide();
  const s = about(1);
  let most = 0;
  told(s, 'windup', 0.55, () => { const [l, r] = [box(s.model.parts.wingL), box(s.model.parts.wingR)]; most = Math.max(most, r.max.x - l.min.x); });
  assert.ok(folded < 2 && most > folded * 1.8, `from ${folded.toFixed(1)} to ${most.toFixed(1)} m`);
});

test('at its post it cleans a feeler, fans the hall, smells for its relief, and feels for the sting it had', () => {
  const real = Date.now;
  try {
    let now = 1798286000000;
    Date.now = () => now;
    const m = guard();
    m.t = 0;
    m.applyServerAnimState('idle');
    const best = { hand: Infinity, open: 0, ends: Infinity };
    const did = new Set();
    for (let i = 0; i < 60 * 200; i++) {
      now += 1000 / 60;
      m.t += DT;
      m.animate(DT, 9);
      if (i % 4 || !m.fighting.one) continue;
      const n = HIVE_KIND.habits.indexOf(m.fighting.one);
      if (n < 0 || m.fighting.habit < 0.95) continue;
      did.add(n);
      m.obj.updateMatrixWorld(true);
      const p = m.model.parts;
      if (n === 0) best.hand = Math.min(best.hand, at(p.handL).distanceTo(at(p.tipL, 0, 3, 0)));
      if (n === 1) best.open = Math.max(best.open, m.hive.open);
      if (n === 3) {
        best.ends = Math.min(best.ends, at(p.handL).distanceTo(at(p.tail3, 0, -7, 0)));
        // Round its left hip: never between its legs.
        const end = at(p.tail3, 0, -7, 0);
        assert.ok(end.z < at(p.hip).z || end.x < at(p.hip).x - 0.3, `the end of its tail is at ${end.x.toFixed(2)}, ${end.z.toFixed(2)}`);
      }
    }
    assert.deepEqual([...did].sort(), [0, 1, 2, 3]);
    assert.ok(best.hand < 0.45, `its fist comes within ${best.hand.toFixed(2)} m of its feeler`);
    assert.ok(best.open > 0.8, `its wings open ${best.open.toFixed(2)}`);
    assert.ok(best.ends < 0.45, `its fist comes within ${best.ends.toFixed(2)} m of the end of its tail`);
  } finally {
    Date.now = real;
  }
});

test('struck down it lets go of its spear and flies, and comes down on its side, on the floor and not in it', () => {
  for (const side of [1, -1]) {
    const m = guard();
    told(m, 'chase', 1);
    const stood = at(m.model.parts.head).y;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });
    const ones = ['wingL', 'wingR', 'hindL', 'hindR', 'head', 'tail1', 'hand', 'legL', 'legR', 'armL', 'armR'];
    let [top, least] = [0, 9];
    for (let i = 0; i < 60 * 4; i++) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      top = Math.max(top, at(m.model.parts.head).y);
      if (i % 6 === 0) for (const k of ones) least = Math.min(least, box(m.model.parts[k]).min.y);
    }
    assert.ok(top > stood + 0.5, `up to ${top.toFixed(1)} m from ${stood.toFixed(1)}`);
    assert.ok(least > -0.12, `as low as ${least.toFixed(2)}`);
    const spear = box(m.model.parts.hand);
    assert.ok(spear.max.y - spear.min.y < 1 && spear.min.y > -0.05, 'its spear lies on the floor');
    const lain = box(m.model.fighter.base);
    assert.ok(lain.min.y > -0.05 && lain.min.y < 0.12, `it lies at ${lain.min.y.toFixed(2)}`);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(m.model.parts.body.matrixWorld).y;
    assert.ok(Math.abs(up) < 0.45, `on its side: ${up.toFixed(2)}`);
  }
});
