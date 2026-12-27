import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { FELL, SKYREND_SCALE, buildSkyrend } from '../src/entities/skyrend.js';
import { SKYREND_RAGE, SKYREND_SKILLS as SKILLS } from '../src/data/skyrend.js';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';

/** Skyrend's body (src/entities/skyrendForm.js) and how it moves (src/entities/skyrend.js). */
// What it does when left alone goes by World 1's clock.
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const gryphon = (hp = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'skyrend', 0, 0);
  return Object.assign(m, { spawnT: 0, t: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'skyrend_1', stateN: 1, hp: m.maxHp * hp });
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
const way = (g, x = 0, y = 0, z = 1) => new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld);
/** The ends of its wings, left and right, how far apart they are, and its four feet: left and right fore, left and right hind. */
const tips = (m) => m.model.parts.wings.map((w) => at(w.tip));
const span = (m) => tips(m)[0].x - tips(m)[1].x;
const feet = (m) => m.model.walk.legs.map((L) => at(L.foot));
/** Ready to fight, and then its attack: what `see` is told, every frame of the windup, as it lands, and after. */
function strikes(name, see = () => {}, hp = 1) {
  const { strike } = SKILLS[name];
  // (Angry, it takes less time over it.)
  const wind = SKILLS[name].wind / (hp < 0.5 ? SKYREND_RAGE : 1);
  const m = told(gryphon(hp), 'chase', 1);
  told(m, `${name}wind`, wind, (i) => see(m, 'wind', i * DT - wind));
  told(m, name, strike, (i) => see(m, 'lands', i * DT));
  told(m, 'chase', 1, (i) => see(m, 'after', i * DT));
  return m;
}

test('it stands on an eagle\'s feet and a lion\'s, its wings shut along its sides and its head over all', () => {
  const c = buildSkyrend();
  c.root.updateMatrixWorld(true);
  assert.equal(c.walk.legs.length, 4);
  for (const L of c.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `a foot at ${at(L.foot).y}`);
  const all = box(c.root);
  assert.ok(all.max.y * SKYREND_SCALE > 8 && all.max.y * SKYREND_SCALE < 11, `it is ${(all.max.y * SKYREND_SCALE).toFixed(1)} m to the top of its crest`);
  const p = c.parts;
  for (const w of p.wings) {
    const wing = box(w.a);
    assert.ok(wing.max.x - wing.min.x < 1.2 && wing.min.z < at(p.rump).z && wing.max.y < box(p.head).max.y, 'a wing lies along its side');
  }
  assert.notEqual(p.eyes, p.fire, 'its eyes and the lightning in it are lit apart');
  assert.ok(p.crest.every((o) => o.children.some((q) => q.material === p.copper)) && p.copper !== c.mat, 'its crest can heat without the rest of it');
  // Carved once, and shared by every one that appears.
  const mesh = (m) => m.parts.head.children.find((o) => o.isMesh).geometry;
  assert.equal(mesh(c), mesh(buildSkyrend()));
});

test('it walks on two feet or more with its head kept level', () => {
  const m = told(gryphon(), 'chase', 0.5);
  let least = 4;
  const [bodies, heads] = [[], []];
  told(m, null, 6, (i) => {
    // (Its first steps are short quick ones.)
    if (i < 150) return;
    least = Math.min(least, m.model.walk.legs.filter((L) => L.u >= 1).length);
    bodies.push(m.model.parts.body.rotation.x);
    heads.push(way(m.model.parts.head).y);
  }, 1.4);
  const swing = (l) => Math.max(...l) - Math.min(...l);
  assert.ok(least >= 2, `${least} down`);
  assert.ok(swing(heads) < 0.16, `its head nods ${swing(heads).toFixed(2)}`);
  assert.ok(swing(bodies) > 0.01, 'and its back does not stand still');
});

test('it rakes with one foot and then the other, and wheels, and its tail comes round: twice, and four times when it is angry', () => {
  for (const [hp, n] of [[1, 3], [0.4, 5]]) {
    const gap = SKILLS.rake.strike / n;
    const hits = [];
    let raised = 0;
    let round = 0;
    const m = strikes('rake', (q, when, s) => {
      const F = feet(q);
      if (when === 'wind') raised = Math.max(raised, F[0].y);
      if (when === 'lands') hits.push([F[0], F[1]]);
      if (when !== 'wind') round = Math.max(round, at(q.model.parts.tail[2]).x);
    }, hp);
    assert.equal(m.cuts, n, `${n} cuts are drawn`);
    assert.ok(raised > 4, `its talons are ${raised.toFixed(1)} m up`);
    for (let k = 0; k < n - 1; k++) {
      const [L, R] = hits[Math.min(hits.length - 1, Math.round((k * gap + 0.008) / DT))];
      const [far, near] = k % 2 ? [R, L] : [L, R];
      assert.ok(far.z > near.z + 0.5, `cut ${k} of ${n} is the ${k % 2 ? 'right' : 'left'} one's (${far.z.toFixed(1)}, ${near.z.toFixed(1)})`);
      assert.ok((k % 2 ? 1 : -1) * far.x > -1, 'and goes across it');
    }
    assert.ok(round > 2.5, `its tail comes round ${round.toFixed(1)} m to its side`);
  }
});

test('it bunches itself, and pounces: off the ground with its talons before it, and down as the ring is struck', () => {
  let [low, high, off, out] = [9, 0, 0, 0];
  const stands = at(told(gryphon(), 'chase', 1).model.parts.body).y;
  const m = strikes('pounce', (q, when, s) => {
    const b = at(q.model.parts.body).y;
    if (when === 'wind') low = Math.min(low, b);
    if (when === 'lands' && s < 0.5) [high, off] = [Math.max(high, b), Math.max(off, Math.min(...feet(q).map((p) => p.y)))];
    if (when === 'lands' && s > 0.44 && s < 0.5) out = Math.max(out, feet(q)[0].z - at(q.model.parts.body).z);
    if (when === 'lands' && s > 0.64 && s < 0.7) for (const L of q.model.walk.legs) assert.ok(at(L.foot).y - L.sole * SKYREND_SCALE < 0.25, `a foot is ${at(L.foot).y.toFixed(2)} m up`);
  });
  assert.ok(low < stands - 0.8, `it crouches from ${stands.toFixed(1)} to ${low.toFixed(1)} m`);
  assert.ok(off > 3 && high > stands + 3, `every foot is ${off.toFixed(1)} m off the ground`);
  assert.ok(out > 1.5, `its talons are ${out.toFixed(1)} m before it`);
  assert.equal(m.landed, true);
  for (const L of m.model.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole * SKYREND_SCALE) < 0.1, 'and it stands');
});

test('it opens its wings wide and beats a gale at the hunter with the flat of them, twice', () => {
  let wide = 0;
  const z = [];
  strikes('gale', (m, when) => {
    wide = Math.max(wide, span(m));
    z.push(tips(m)[0].z);
  });
  assert.ok(wide > 12, `they are ${wide.toFixed(1)} m across`);
  // Each beat brings the ends of them forward past its breast; between them they go back again.
  const [w, k] = [Math.round(SKILLS.gale.wind / DT), (s) => Math.round(s / DT)];
  const [back, first, between, second] = [Math.min(...z.slice(0, w)), Math.max(...z.slice(w, w + k(0.3))), Math.min(...z.slice(w + k(0.3), w + k(0.46))), Math.max(...z.slice(w + k(0.46), w + k(0.8)))];
  assert.ok(first > back + 6 && second > between + 3, `${[back, first, between, second].map((n) => n.toFixed(1))}`);
});

test('for the lightning it throws its beak to the sky, its crest standing and hot, and stamps', () => {
  let [up, hot, lifted, stamped] = [0, 0, 0, 9];
  const crest = [];
  strikes('storm', (m, when, s) => {
    const p = m.model.parts;
    if (when === 'wind') [up, hot, lifted] = [Math.max(up, way(p.head).y), Math.max(hot, p.copper.emissive.r), Math.max(lifted, feet(m)[0].y)];
    if (when === 'wind' && s > -0.1) crest.push(p.crest[0].rotation.x);
    if (when === 'lands' && s > 0.05 && s < 0.12) stamped = Math.min(stamped, feet(m)[0].y);
  });
  assert.ok(up > 0.6, `its face is thrown back (${up.toFixed(2)})`);
  assert.ok(hot > 0.5, `its crest is hot (${hot.toFixed(2)})`);
  assert.ok(Math.max(...crest) > -0.1, 'and stands');
  assert.ok(lifted > 1.4 && stamped < 0.4, `a foot goes up ${lifted.toFixed(1)} m, and comes down (${stamped.toFixed(2)})`);
});

test('it brings its wings together over its back for the thunderclap', () => {
  let [apart, high] = [99, 0];
  strikes('clap', (m, when, s) => {
    if (when !== 'lands' || s > 0.1) return;
    apart = Math.min(apart, span(m));
    high = Math.max(high, Math.min(...tips(m).map((p) => p.y)));
  });
  assert.ok(apart < 4, `the ends of them are ${apart.toFixed(1)} m apart`);
  assert.ok(high > 9, `and ${high.toFixed(1)} m up`);
});

test('for the tempest it stands up on its hind legs with its wings wide, and comes down on both its feet', () => {
  let [tall, wide, down] = [0, 0, 9];
  const stands = at(told(gryphon(0.4), 'chase', 1).model.parts.head).y;
  strikes('tempest', (m, when, s) => {
    if (when === 'wind') [tall, wide] = [Math.max(tall, at(m.model.parts.head).y), Math.max(wide, span(m))];
    if (when === 'lands' && s > 0.06 && s < 0.2) down = Math.min(down, Math.max(feet(m)[0].y, feet(m)[1].y));
  }, 0.4);
  assert.ok(tall > stands + 1.6, `its head goes from ${stands.toFixed(1)} to ${tall.toFixed(1)} m`);
  assert.ok(wide > 11, `its wings are ${wide.toFixed(1)} m across`);
  assert.ok(down < 0.5, `its feet are ${down.toFixed(2)} m up`);
});

test('for the Feather Volley it beats its wings at the hunter three times', () => {
  const sp = BOSS_SPECIALS.skyrend;
  const m = told(gryphon(), 'chase', 1);
  m.serverSp = [0, 0, 0, 0, 8, 1];
  const z = [];
  const each = () => z.push(tips(m)[0].z);
  told(m, `${sp.name}wind`, sp.wind, each);
  told(m, sp.name, sp.strike, each);
  assert.equal(m.special?.failed, undefined);
  let beats = 0;
  for (let i = 6; i < z.length - 6; i++) if (z[i] > z[i - 1] && z[i] >= z[i + 1] && z[i] - Math.min(...z.slice(Math.max(0, i - 12), i)) > 1.5) beats++;
  assert.equal(beats, 3, `${beats} beats`);
});

test('below half its health its crest stays hot and stands, and the storm in it is brighter', () => {
  const [calm, angry] = [1, 0.45].map((hp) => told(gryphon(hp), 'chase', 4).model.parts);
  assert.ok(angry.copper.emissive.r > calm.copper.emissive.r + 0.1, 'hot');
  assert.ok(angry.crest[0].rotation.x > calm.crest[0].rotation.x + 0.1, 'it stands');
});

test('left alone it does what an eagle does and what a lion does, the same on every screen, and nothing of it goes into the floor', () => {
  const mine = told(gryphon(), 'idle', 1);
  const habits = new Set();
  let [low, wide, down] = [9, 0, 9];
  told(mine, null, 165, (i) => {
    if (mine.gryphon.does > 0.9) habits.add(mine.gryphon.habit);
    if (i % 6 === 0) [wide, down] = [Math.max(wide, span(mine)), Math.min(down, at(mine.model.parts.body).y)];
    if (i % 90 === 0) low = Math.min(low, box(mine.model.root).min.y);
  });
  assert.deepEqual([...habits].sort(), ['lies', 'preens', 'rouses', 'screams', 'spreads']);
  assert.ok(wide > 12, `it spreads its wings ${wide.toFixed(1)} m`);
  assert.ok(down < 2.6, `it lies down (${down.toFixed(1)} m)`);
  assert.ok(low > -0.08, `it goes ${low.toFixed(2)} m into the floor`);
  // Someone else, who comes to see it when it has stood there for some time.
  const theirs = told(gryphon(), 'idle', DT);
  theirs.t = 130;
  told(theirs, null, 166 - 130);
  assert.equal(theirs.gryphon.habit, mine.gryphon.habit);
  assert.ok(Math.abs(theirs.gryphon.does - mine.gryphon.does) < 0.05, `${theirs.gryphon.does} and ${mine.gryphon.does}`);
});

test('struck down it rears with its wings open, its forelegs give, and it lies on its side with one wing over it and the storm gone out of it', () => {
  for (const side of [1, -1]) {
    const m = told(gryphon(), 'chase', 1);
    const [tall, head] = [box(m.obj).max.y, at(m.model.parts.head).y];
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const go = (to) => { while (m.deadT < to) m.deadAnim(DT); m.obj.updateMatrixWorld(true); };
    go(0.4);
    assert.ok(at(m.model.parts.head).y > head + 0.3 && span(m) > 8, 'it rears, its wings open');
    go(FELL.lands + 0.9);
    const all = box(m.obj);
    assert.ok(all.max.y < tall * 0.62, `it lies ${all.max.y.toFixed(1)} m high`);
    assert.ok(all.min.y > -0.12 && all.min.y < 0.14, `it lies ${all.min.y.toFixed(2)} m from the ground`);
    assert.ok(Math.abs(way(m.model.parts.body, 0, 1, 0).y) < 0.4, 'on its side');
    const { fire, eyes, copper } = m.model.parts;
    assert.ok(fire.color.r < 0.15 && eyes.color.r < 0.2 && copper.emissive.r === 0, 'the lights are out');
  }
});
