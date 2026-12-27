import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { QUAGMAW_RAGE, QUAGMAW_SKILLS } from '../src/data/quagmaw.js';
import { Monster } from '../src/entities/monsters.js';
import { FELL, QUAGMAW_SCALE, QUAGMAW_VENTS_M, blowOf, buildQuagmaw } from '../src/entities/quagmaw.js';

/** Quagmaw's body (src/entities/quagmawForm.js) and how she moves (src/entities/quagmaw.js). */
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const DT = 1 / 60;
const quiet = () => new Proxy({ scene: new THREE.Group() }, { get: (o, k) => (k === 'scene' ? o.scene : k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const hydra = (serverId = 'quagmaw_1') => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'quagmaw', 0, 0);
  return Object.assign(m, { spawnT: 0, t: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId, stateN: 1 });
};
function told(m, state, seconds, each, speed = 0) {
  if (state) {
    m.stateN++;
    m.applyServerAnimState(state);
  }
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    clock += DT * 1000;
    m.z += speed * DT;
    m.game.player.pos.z = m.z + 9;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i);
  }
  return m;
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const box = (g) => new THREE.Box3().setFromObject(g, true);
const own = (g) => box(g.children.find((o) => o.isMesh));
/** The front of a mouth: how far a head reaches. */
const nose = (n) => new THREE.Vector3(0, 0, { gator: 23, toad: 13, eel: 19 }[n.kind] * 0.05).applyMatrix4(n.head.matrixWorld);
/** The way a head faces. */
const ahead = (n) => new THREE.Vector3(0, 0, 1).transformDirection(n.head.matrixWorld);
/** What she does in a skill: `see(stage, seconds from when it lands)` every other frame. */
function strikes(m, name, see) {
  const K = QUAGMAW_SKILLS[name];
  const wind = K.wind / (m.enraged ? QUAGMAW_RAGE : 1);
  told(m, `${name}wind`, wind, (i) => i % 2 || see((i + 1) * DT - wind));
  told(m, name, K.strike, (i) => i % 2 || see((i + 1) * DT));
  told(m, 'recover', 0.5, (i) => i % 2 || see(K.strike + (i + 1) * DT));
}
const angry = (m) => Object.assign(m, { hp: m.maxHp * 0.4, enraged: true });

test('she stands on four webbed feet out to the sides of her, her tail along the ground and three heads over it', () => {
  const q = buildQuagmaw();
  q.root.updateMatrixWorld(true);
  const { parts: p, walk: W } = q;
  assert.equal(QUAGMAW_SCALE, 2);
  assert.ok(Math.abs(box(q.root).min.y) < 0.01);
  for (const L of W.legs) {
    assert.ok(Math.abs(at(L.foot).x) > Math.abs(at(L.hip).x) + 0.4, 'she sprawls');
    assert.ok(at(L.knee).y > at(L.foot).y + 0.4, 'her elbows and knees are up');
    assert.ok(new THREE.Vector3(0, 1, 0).transformDirection(L.foot.matrixWorld).y > 0.999, 'her feet are flat');
  }
  assert.ok(own(p.tail[3]).min.y < 0.06, 'her tail lies on the ground');
  const [gator, toad, eel] = p.necks.map((n) => at(n.head));
  assert.ok(gator.y > toad.y && toad.x > 1 && eel.x < -1 && Math.min(gator.y, toad.y, eel.y) > 2.5, 'one head over the others, and one out on either side');
  // The vents steam where they are cut in her.
  for (const [x, y, z] of QUAGMAW_VENTS_M) assert.ok(box(q.root).expandByScalar(0.1).containsPoint(new THREE.Vector3(x, y, z)));
});

test('she walks as a crocodile does, and her heads keep their places while her body swings under them', () => {
  for (const v of [1, 2.6]) {
    const m = told(hydra(), 'chase', 2, null, v);
    const { body, tail, necks } = m.model.parts;
    let [with_, against] = [0, 0];
    const seen = { body: [9, -9], tail: [9, -9], head: [9, -9] };
    told(m, null, 4, () => {
      const up = m.model.walk.legs.map((L) => L.u < 1);
      for (const [a, b, c] of [[0, 3, 2], [1, 2, 3]]) {
        if (up[a] !== up[b]) against++;
        else if (up[a] !== up[c]) with_++;
      }
      const y = { body: body.rotation.y, tail: tail.reduce((s, g) => s + g.rotation.y, 0), head: new THREE.Euler().setFromQuaternion(necks[0].head.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y };
      for (const k in y) seen[k] = [Math.min(seen[k][0], y[k]), Math.max(seen[k][1], y[k])];
    }, v);
    const wide = Object.fromEntries(Object.entries(seen).map(([k, [a, b]]) => [k, b - a]));
    assert.ok(with_ > 1.4 * against, `at ${v} m/s her feet go across from each other ${with_} times to ${against}`);
    assert.ok(wide.body > 0.15 && wide.tail > wide.body, `her body swings ${wide.body.toFixed(2)} and her tail ${wide.tail.toFixed(2)}`);
    assert.ok(wide.head < wide.body * 0.6, `the gator's head turns ${wide.head.toFixed(2)}`);
  }
});

test('no neck folds over on itself or comes apart, and nothing of her goes through the floor, whatever she does', () => {
  for (const wild of [false, true]) {
    const m = told(hydra(), 'chase', 1);
    if (wild) told(angry(m), null, 3);
    for (const name of Object.keys(QUAGMAW_SKILLS)) {
      let low = 9;
      let near = 9;
      strikes(m, name, () => {
        for (const n of m.model.parts.necks) near = Math.min(near, at(n.segs[0]).distanceTo(at(n.head)) / (n.long * QUAGMAW_SCALE));
        // (She dives into the mire.)
        if (name !== 'submerge') low = Math.min(low, box(m.model.root).min.y);
      });
      assert.ok(near > 0.55, `${name}: a head comes to ${near.toFixed(2)} of its neck from the root of it`);
      assert.ok(low > -0.12, `${name}: ${low.toFixed(2)} m into the floor`);
      told(m, 'chase', 0.6);
    }
  }
});

test('she bites with one head after another; enraged, with all three at once', () => {
  const snaps = (m) => {
    const when = {};
    let far = 0;
    const open = {};
    strikes(m, 'bite', (s) => {
      for (const n of m.model.parts.necks) {
        // The moment the jaws come together out in front of her.
        open[n.kind] ||= n.jaw.rotation.x > 0.5;
        if (s > -0.1 && open[n.kind] && n.jaw.rotation.x < 0.25) when[n.kind] ??= s;
        if (Math.abs(s - (when[n.kind] ?? 9)) < 0.02) far = Math.max(far, nose(n).z);
      }
    });
    return { when, far };
  };
  const calm = snaps(told(hydra(), 'chase', 1));
  assert.ok(calm.when.gator < 0.12 && calm.when.toad > calm.when.gator + 0.12 && calm.when.eel > calm.when.toad + 0.12, JSON.stringify(calm));
  assert.ok(calm.far > QUAGMAW_SKILLS.bite.l - 1, `they reach ${calm.far.toFixed(1)} m`);
  const wild = snaps(told(angry(hydra()), 'chase', 1));
  const all = Object.values(wild.when);
  assert.ok(all.length === 3 && Math.max(...all) < 0.12, JSON.stringify(wild));
});

test('each of her other attacks has its own part for each head', () => {
  const m = told(hydra(), 'chase', 1);
  const { necks, pouch, body } = m.model.parts;
  const [gator, toad, eel] = necks;
  const stood = at(body).y;
  const watch = (name) => {
    const W = { pouch: 0, sunk: 9, rose: 0, low: 9, arc: [9, -9], gape: [0, 0, 0], high: 0 };
    strikes(m, name, (s) => {
      if (s < 0) W.pouch = Math.max(W.pouch, pouch.scale.y);
      W.sunk = Math.min(W.sunk, box(m.model.root).max.y);
      if (s > 0) W.rose = Math.max(W.rose, at(gator.head).y);
      if (s < 0) W.high = Math.max(W.high, at(gator.head).y);
      if (s > 0) W.low = Math.min(W.low, at(body).y);
      const a = Math.atan2(at(gator.head).x, at(gator.head).z);
      W.arc = [Math.min(W.arc[0], a), Math.max(W.arc[1], a)];
      if (s > 0.05) necks.forEach((n, i) => { W.gape[i] = Math.max(W.gape[i], n.jaw.rotation.x); });
    });
    told(m, 'chase', 0.8);
    return W;
  };
  const W = Object.fromEntries(['spit', 'sweep', 'submerge', 'gas', 'ignite'].map((k) => [k, watch(k)]));
  assert.ok(W.spit.pouch > 2 && W.sweep.pouch < 1.5, `the toad's throat swells to ${W.spit.pouch.toFixed(2)}`);
  assert.ok(W.sweep.arc[0] < -1.2 && W.sweep.arc[1] > 1.2 && W.gas.arc[1] - W.gas.arc[0] < 0.8, `her necks go round her from ${W.sweep.arc.map((v) => v.toFixed(2))}`);
  assert.ok(W.submerge.sunk < 1.6 && W.submerge.rose > 7.5, `she goes under to ${W.submerge.sunk.toFixed(1)} m and comes up ${W.submerge.rose.toFixed(1)} m high`);
  assert.ok(W.gas.gape[2] > 0.6 && W.gas.gape[1] < 0.3, 'the eel breathes and the toad keeps its mouth shut');
  assert.ok(Math.min(...W.ignite.gape) > 0.6 && W.ignite.high > 7.5 && W.ignite.low < stood - 0.4, 'all three heads go up, and she comes down with them roaring');
  assert.ok(toad.kind === 'toad' && eel.kind === 'eel');
});

test('on the landing tour her own attacks run the same poses, each landing as its strike begins', () => {
  for (const [name, K] of Object.entries(QUAGMAW_SKILLS)) {
    const m = Object.assign(hydra(), { serverAuthoritative: false, blow: null, atk: name, state: `${name}wind`, t: K.wind - 0.1 });
    assert.ok(Math.abs(blowOf(m).s + 0.1) < 1e-9 && blowOf(m).name === name, `${name}: ${blowOf(m).s}`);
    Object.assign(m, { state: name, t: 0.05 });
    assert.equal(blowOf(m).s, 0.05);
    Object.assign(m, { state: 'recover', t: 0.1 });
    assert.ok(Math.abs(blowOf(m).s - K.strike - 0.1) < 1e-9);
    Object.assign(m, { state: 'chase' });
    assert.equal(blowOf(m), null);
  }
});

test('below half her health the gator loses its head and grows it again; one first seen so has it already', () => {
  const m = told(hydra(), 'chase', 1);
  const { head } = m.model.parts.necks[0];
  assert.equal(head.scale.x, 1);
  angry(m);
  let least = 1;
  told(m, null, 1, () => { least = Math.min(least, head.scale.x); });
  assert.ok(least < 0.05, `it is ${least.toFixed(2)} of itself`);
  told(m, null, 2.5);
  assert.ok(Math.abs(head.scale.x - 1) < 1e-6);
  const late = angry(hydra());
  told(late, 'chase', 0.5, () => assert.ok(late.model.parts.necks[0].head.scale.x > 0.999));
});

test('left alone the gator drinks, basks and snaps at the toad, the toad sings, the eel fishes, and one of them keeps watch', () => {
  const m = told(hydra(), 'idle', 1);
  const { necks: [gator, toad, eel], pouch, lids } = m.model.parts;
  const did = {};
  let low = 9;
  told(m, null, 260, (i) => {
    const B = m.hydra;
    if (i % 6 || B.does < 0.9) return;
    const s = Object.assign(did[B.habit] ||= {}, { gator: 9, toad: 9, eel: 9, watch: 0, pouch: 0, shut: 0, gape: 0, turns: 0, fishes: 0, ...did[B.habit] });
    if (i % 24 === 0) low = Math.min(low, box(m.model.root).min.y);
    s.gator = Math.min(s.gator, at(gator.head).y);
    s.toad = Math.min(s.toad, at(toad.head).y);
    s.eel = Math.min(s.eel, at(eel.head).y);
    s.watch = Math.max(s.watch, at(eel.head).y);
    s.pouch = Math.max(s.pouch, pouch.scale.y);
    s.shut = Math.max(s.shut, lids[0].rotation.x);
    s.gape = Math.max(s.gape, gator.jaw.rotation.x);
    s.fishes = Math.max(s.fishes, eel.jaw.rotation.x);
    // (How squarely the two of them face each other.)
    s.turns = Math.max(s.turns, -ahead(gator).dot(ahead(toad)));
  });
  assert.deepEqual(Object.keys(did).sort(), ['basks', 'drinks', 'fishes', 'quarrels', 'sings', 'sleeps']);
  assert.ok(low > -0.1, `she goes ${low.toFixed(2)} m into the floor`);
  assert.ok(did.drinks.gator < 2 && did.sings.gator > 6, 'it puts its head down to drink');
  assert.ok(did.sings.pouch > 2 && did.sleeps.pouch < 1.2, `the toad's throat swells to ${did.sings.pouch.toFixed(2)}`);
  assert.ok(did.fishes.eel < 3 && did.fishes.fishes > 0.4, 'the eel lets its light down to the water');
  assert.ok(did.quarrels.turns > 0.2 && did.sings.turns < did.quarrels.turns - 0.2, `they turn on each other (${did.quarrels.turns.toFixed(2)}, and otherwise ${did.sings.turns.toFixed(2)})`);
  assert.ok(did.basks.gape > 0.45 && did.sleeps.gape < 0.3);
  assert.ok(did.sleeps.gator < 1.2 && did.sleeps.toad < 1.4 && did.sleeps.watch > 4 && did.sleeps.shut > 0.6, 'two of them sleep on the ground, and the eel looks out for them');
});

test('struck down she goes down on her belly, and her necks fall one after another, the gator last, and lie there', () => {
  for (const side of [1, -1]) {
    const m = told(hydra(), 'chase', 0.5);
    const { parts: p } = m.model;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let low = 9;
    const down = {};
    for (let i = 0; i < 2.5 / DT; i++) {
      clock += DT * 1000;
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      if (i % 3) continue;
      low = Math.min(low, box(m.model.root).min.y - m.y);
      for (const n of p.necks) if (box(n.head).min.y - m.y < 0.1) down[n.kind] ??= m.deadT;
    }
    assert.ok(low > -0.15, `she goes ${low.toFixed(2)} m into the floor`);
    assert.ok(down.toad < down.eel && down.eel < down.gator && down.gator < FELL + 0.1, JSON.stringify(down));
    assert.ok(own(p.body).min.y - m.y < 0.06, 'she is on her belly');
    for (const n of p.necks) assert.ok(box(n.head).min.y - m.y < 0.05 && own(n.head).max.y - m.y < 2.4, `the ${n.kind}'s head lies on the ground`);
    assert.ok(p.lids[0].rotation.x > 0.4 && p.eyes.color.r < 0.2 && p.wisp.color.r < 0.2, 'her eyes are shut and her lights are out');
  }
});
