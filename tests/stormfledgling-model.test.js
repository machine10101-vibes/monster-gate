import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { STORMFLEDGLING_SCALE, blowOf, buildStormfledgling } from '../src/entities/stormfledgling.js';
import { DUR } from '../src/entities/stormfledglingAI.js';
import { strokeOf } from '../src/entities/blow.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

/** The Stormfledgling's body (src/entities/stormfledglingForm.js) and how it moves (src/entities/stormfledgling.js). */
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const chick = (serverId = 'stormfledgling_1') => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'stormfledgling', 0, 0);
  return Object.assign(m, { spawnT: 0, t: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId, stateN: 1 });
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
  return m;
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const box = (g) => new THREE.Box3().setFromObject(g, true);
const span = (m) => Math.abs(at(m.model.parts.wings[0].hand).x - at(m.model.parts.wings[1].hand).x);
/** One that is about to give blow `n`: 0 pecks, 1 rakes, 2 beats up a gust, 3 lets its static go. */
function about(n) {
  const m = told(chick(), 'chase', 0.6);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 4) !== n) m.stateN++;
  return m;
}

test('it stands on two eagle\'s feet and two lion\'s, its wings folded', () => {
  const c = buildStormfledgling();
  c.root.updateMatrixWorld(true);
  const { parts: p, walk: W } = c;
  assert.equal(STORMFLEDGLING_SCALE, 1.4);
  assert.equal(W.legs.length, 4);
  for (const L of W.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `a foot at ${at(L.foot).y}`);
  assert.ok(W.legs.every((L, i) => !!L.toes === i > 1), 'talons before and paws behind');
  assert.ok(at(W.legs[0].knee).z < at(W.legs[0].hip).z && at(W.legs[2].knee).z > at(W.legs[2].hip).z, 'its elbows go back and its knees forward');
  const all = box(c.root);
  assert.ok(all.min.y > -0.02, `it stands ${all.min.y.toFixed(3)} m into the floor`);
  assert.ok(all.max.y * 1.4 > 1.9 && all.max.y * 1.4 < 2.6, `it is ${(all.max.y * 1.4).toFixed(2)} m to the tips of its crown`);
  for (const w of p.wings) assert.ok(at(w.hand).z < at(w.arm).z && Math.abs(at(w.hand).x) < 0.5, 'its wings lie along its sides');
  assert.notEqual(p.eyes, p.fire, 'its eyes and its sparks are lit apart');
  assert.equal(p.strikers.length, 2);
});

test('it walks with its head held still between steps, and at a run it hops: both hind feet, then both fore', () => {
  const m = told(chick(), 'chase', 1, null, 1.2);
  const [body, head] = [[], []];
  told(m, null, 4, () => { body.push(at(m.model.parts.body).z - m.z); head.push(at(m.model.parts.head).z - m.z); }, 1.2);
  const sway = (l) => Math.max(...l) - Math.min(...l);
  assert.ok(sway(head) > 0.04 && sway(head) > 2 * sway(body), `its head goes ${sway(head).toFixed(2)} m to and fro on a body that goes ${sway(body).toFixed(2)}`);
  told(m, null, 1.5, null, 4.4);
  const [together, off] = [[0, 0], [0, 0]];
  let open = 0;
  told(m, null, 3, () => {
    const down = m.model.walk.legs.map((L) => L.u >= 1);
    for (const k of [0, 1]) (down[2 * k] === down[2 * k + 1] ? together : off)[k]++;
    open = Math.max(open, span(m));
  }, 4.4);
  for (const k of [0, 1]) assert.ok(together[k] > 2.4 * off[k], `its ${k ? 'hind' : 'fore'} feet are together for ${together[k]} frames and apart for ${off[k]}`);
  assert.ok(open > 1.3, `its wings come ${open.toFixed(2)} m apart as it hops`);
});

test('World 1 has it peck, rake, beat its wings or let its static go', () => {
  assert.equal(strokesOf('stormfledgling'), 4);
  for (const n of [0, 1, 2, 3]) assert.deepEqual([serverAnimState('stormfledgling', 'windup', n), serverAnimState('stormfledgling', 'attack', n)], ['peckwind', 'peck']);
  const [peck, rake, gust, jolt] = [0, 1, 2, 3].map((n) => {
    const m = about(n);
    const { head, jaw, talons, wings, fire, crest } = m.model.parts;
    const y0 = at(head).y;
    const seen = { high: -9, dips: 0, feet: 9, span: 0, tips: [9, -9], hot: 0, crest: 0, jaw: 0, low: 9 };
    const each = () => {
      const tips = Math.min(...wings.map((w) => at(w.fan.children[0]).y + box(w.fan).min.y)) / 2;
      seen.high = Math.max(seen.high, at(head).y - y0);
      seen.dips = Math.max(seen.dips, y0 - at(head).y);
      seen.span = Math.max(seen.span, span(m));
      seen.tips = [Math.min(seen.tips[0], tips), Math.max(seen.tips[1], tips)];
      seen.hot = Math.max(seen.hot, fire.color.r);
      seen.crest = Math.max(seen.crest, crest.rotation.x);
      seen.jaw = Math.max(seen.jaw, jaw.rotation.x);
      seen.low = Math.min(seen.low, box(m.model.root).min.y);
    };
    let up = 0;
    told(m, 'windup', 0.55, () => { each(); up = Math.max(up, Math.min(at(talons[0]).y, at(talons[1]).y)); });
    told(m, 'attack', 0.35, each);
    seen.feet = up;
    seen.reach = Math.max(at(talons[0]).z, at(talons[1]).z) - m.obj.position.z;
    assert.ok(seen.low > -0.08, `blow ${n} goes ${seen.low.toFixed(2)} m into the floor`);
    return seen;
  });
  assert.ok(peck.dips > 0.45, `its beak comes down ${peck.dips.toFixed(2)} m`);
  assert.ok(rake.high > 0.4 && rake.feet > 0.7 && peck.feet < 0.3 && jolt.feet < 0.3, `it rears ${rake.high.toFixed(2)} m, both feet ${rake.feet.toFixed(2)} m up`);
  assert.ok(gust.span > 1.7 && gust.tips[1] - gust.tips[0] > 1, `its wings go from ${gust.tips[1].toFixed(2)} m down to ${gust.tips[0].toFixed(2)}`);
  assert.ok(jolt.hot > 1.7 && jolt.hot > peck.hot + 0.3 && jolt.jaw > 0.45 && jolt.crest > peck.crest, `its pins light to ${jolt.hot.toFixed(2)}`);
});

test('on the landing tour its own three attacks run the same poses, each landing as its strike begins', () => {
  for (const name of ['peck', 'gust', 'spark']) {
    const m = Object.assign(chick(), { serverAuthoritative: false, blow: null, state: `${name}wind`, t: DUR[`${name}wind`] - 0.1 });
    const before = blowOf(m);
    assert.ok(Math.abs(before.s + 0.1) < 1e-9, `${name}: ${before.s}`);
    Object.assign(m, { state: name, t: 0.05 });
    assert.deepEqual([blowOf(m).s, blowOf(m).way], [0.05, before.way]);
    Object.assign(m, { state: 'recover', t: 0.1 });
    assert.ok(Math.abs(blowOf(m).s - DUR[name] - 0.1) < 1e-9);
    Object.assign(m, { state: 'chase' });
    assert.equal(blowOf(m), null);
  }
});

test('left alone it preens, tries its wings, begs, shakes itself, and roosts on its belly with its eyes shut', () => {
  const m = told(chick(), 'chase', 1);
  const p = m.model.parts;
  const open = p.lids[0].rotation.x;
  told(m, 'idle', 1);
  const did = {};
  let low = 9;
  told(m, null, 130, (i) => {
    const B = m.chick;
    if (i % 6 || !B.habit || B.does < 0.9) return;
    const s = (did[B.habit] ||= { belly: 9, shut: -9, span: 0, jaw: 0, looks: 0 });
    const b = box(m.model.root);
    low = Math.min(low, b.min.y);
    s.belly = Math.min(s.belly, box(p.body.children[0]).min.y);
    s.shut = Math.max(s.shut, p.lids[0].rotation.x);
    s.span = Math.max(s.span, span(m));
    s.jaw = Math.max(s.jaw, p.jaw.rotation.x);
    s.looks = Math.max(s.looks, Math.abs(p.neck.rotation.y + p.head.rotation.y));
  });
  assert.deepEqual(Object.keys(did).sort(), ['begs', 'flaps', 'preens', 'roosts', 'shakes']);
  assert.ok(low > -0.06, `it goes ${low.toFixed(2)} m into the floor`);
  assert.ok(did.roosts.belly < 0.12 && did.roosts.shut > 0.9 && open < 0, `it lies ${did.roosts.belly.toFixed(2)} m off the ground with its lids at ${did.roosts.shut.toFixed(2)}`);
  assert.ok(did.flaps.span > 1.7, `its wings come ${did.flaps.span.toFixed(2)} m apart`);
  assert.ok(did.preens.looks > 1.4, `it turns ${did.preens.looks.toFixed(2)} to its own shoulder`);
  assert.ok(did.begs.jaw > 0.35, 'it begs with its beak open');
});

test('struck down it lies on its side with its eyes shut and its sparks out', () => {
  for (const side of [1, -1]) {
    const m = told(chick(), 'chase', 0.5);
    const { parts: p } = m.model;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let low = 9;
    for (let i = 0; i < 2.4 / DT; i++) {
      clock += DT * 1000;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      // (The ground a body comes down on is never lower than the water: m.y.)
      low = Math.min(low, box(m.obj).min.y - m.y);
    }
    assert.ok(low > -0.12, `it goes ${low.toFixed(2)} m into the floor`);
    assert.ok(box(p.body).min.y - m.y < 0.08, 'it is on the ground');
    const over = new THREE.Vector3(1, 0, 0).transformDirection(p.body.matrixWorld).y * side;
    assert.ok(over > 0.9, `it is over on its side (${over.toFixed(2)})`);
    const upper = p.wings.find((w) => w.side === side);
    assert.ok(box(upper.arm).max.y - m.y < 1.75, `its upper wing has come down across it (${(box(upper.arm).max.y - m.y).toFixed(2)} m)`);
    assert.ok(p.lids[0].rotation.x > 0.8 && p.fire.color.r < 0.2 && p.eyes.color.r < 0.2);
  }
});
