import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { FELL, VELTHRA_SCALE, buildVelthra } from '../src/entities/velthra.js';
import { VELTHRA } from '../src/entities/velthraForm.js';
import { VELTHRA_RAGE, VELTHRA_SKILLS as SKILLS } from '../src/data/velthra.js';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';

/** Velthra's body (src/entities/velthraForm.js) and how she moves (src/entities/velthra.js). */
// What she does when left alone goes by World 1's clock.
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const queen = (hp = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'velthra', 0, 0);
  return Object.assign(m, { spawnT: 0, t: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'velthra_1', stateN: 1, hp: m.maxHp * hp });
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
/** Where the points of her scythes are, left and right. */
const points = (m) => m.model.parts.arms.map((a) => a.c.localToWorld(new THREE.Vector3(...VELTHRA.point.map((v) => v * 0.05))));
/** Ready to fight, and then her attack: what `see` is told, every frame of the windup, as it lands, and after. */
function strikes(name, see = () => {}, hp = 1) {
  const { strike } = SKILLS[name];
  // (Angry, she takes less time over it.)
  const wind = SKILLS[name].wind / (hp < 0.5 ? VELTHRA_RAGE : 1);
  const m = told(queen(hp), 'chase', 1);
  told(m, `${name}wind`, wind, (i) => see(m, 'wind', i * DT - wind));
  told(m, name, strike, (i) => see(m, 'lands', i * DT));
  told(m, 'chase', 1, (i) => see(m, 'after', i * DT));
  return m;
}
const wide = (m) => m.model.parts.wings.map((w) => w.fan.scale.x);

test('she stands on four roots with her scythes folded before her and her wings shut', () => {
  const c = buildVelthra();
  c.root.updateMatrixWorld(true);
  assert.equal(c.walk.legs.length, 4);
  for (const L of c.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `a foot at ${at(L.foot).y}`);
  const all = box(c.root);
  assert.ok(all.max.y * VELTHRA_SCALE > 8 && all.max.y * VELTHRA_SCALE < 11, `she is ${(all.max.y * VELTHRA_SCALE).toFixed(1)} m to the tips of her feelers`);
  const p = c.parts;
  for (const a of p.arms) assert.ok(at(a.c).z > at(p.head).z + 0.6 && box(a.c).min.y < at(p.chest).y + 0.4 && box(a.c).max.y < box(p.crown).max.y, 'a scythe is folded in front of her');
  for (const w of p.wings) assert.ok(!w.fan.visible && box(w.g).max.y < box(p.head).max.y, 'her wings lie along her back');
  for (const seeds of p.tail.slice(0, 3)) assert.ok(seeds.children.some((o) => o.material === p.fire && o.geometry.index.count > 3000), 'her seeds can be seen between the canes');
  assert.notEqual(p.eyes, p.fire, 'her eyes and her seeds are lit apart');
  assert.notEqual(p.roses, c.mat, 'her roses can turn red without the rest of her');
});

test('she stalks on two feet or more, rocking, with her face kept still', () => {
  const m = told(queen(), 'chase', 0.5);
  let least = 4;
  const [bodies, heads] = [[], []];
  told(m, null, 5, (i) => {
    if (i < 90) return;
    least = Math.min(least, m.model.walk.legs.filter((L) => L.u >= 1).length);
    bodies.push(at(m.model.parts.body).z - m.z);
    heads.push(way(m.model.parts.head).y);
  }, 1.6);
  const swing = (l) => Math.max(...l) - Math.min(...l);
  assert.ok(least >= 2, `${least} down`);
  assert.ok(swing(bodies) > 0.15, `she rocks ${swing(bodies).toFixed(2)} m`);
  assert.ok(swing(heads) < 0.16, `her face nods ${swing(heads).toFixed(2)}`);
});

test('she cuts across with one scythe and then the other, three times, and five when she is angry', () => {
  for (const [hp, n] of [[1, 3], [0.4, 5]]) {
    const gap = SKILLS.flurry.strike / n;
    const hits = [];
    let raised = 0;
    const m = strikes('flurry', (q, when, s) => {
      const [L, R] = points(q);
      if (when === 'wind') raised = Math.max(raised, R.y);
      if (when === 'lands') hits.push([s, L, R]);
    }, hp);
    assert.equal(m.cuts, n, `${n} cuts are drawn`);
    assert.ok(raised > 6, `her scythes are ${raised.toFixed(1)} m up`);
    for (let k = 0; k < n; k++) {
      const [, L, R] = hits[Math.min(hits.length - 1, Math.round((k * gap + 0.04) / DT))];
      const [far, near] = k % 2 ? [L, R] : [R, L];
      assert.ok(far.z > near.z + 0.5, `cut ${k} of ${n} is the ${k % 2 ? 'left' : 'right'} one's (${far.z.toFixed(1)}, ${near.z.toFixed(1)})`);
      assert.ok(far.z > SKILLS.flurry.l * 0.62, `it reaches ${far.z.toFixed(1)} m`);
    }
  }
});

test('she draws back, and drives one scythe home at the full stretch of her body', () => {
  let [back, out, other] = [9, 0, 0];
  strikes('impale', (m, when, s) => {
    const [L, R] = points(m);
    if (when === 'wind') back = Math.min(back, at(m.model.parts.body).z);
    if (when === 'lands' && s < 0.2) [out, other] = [Math.max(out, R.z), Math.max(other, L.z)];
  });
  assert.ok(back < -0.8, `she draws back ${back.toFixed(1)} m`);
  // (She has lunged 7 m by now, and what she strikes ends 5 m from where that leaves her: tests/blow-reach.test.js.)
  assert.ok(out > 5.5 && out > other + 2, `it is ${out.toFixed(1)} m out, the other ${other.toFixed(1)}`);
});

test('she plunges both scythes into the ground for the briars, and holds them there while they run', () => {
  let high = 0;
  const low = [];
  strikes('thorns', (m, when, s) => {
    const P = points(m);
    if (when === 'wind') high = Math.max(high, Math.min(...P.map((p) => p.y)));
    if (when === 'lands' && s > 0.03 && s < 0.55) low.push(Math.max(...P.map((p) => p.y)));
  });
  assert.ok(high > 8, `both are raised over her crown (${high.toFixed(1)} m)`);
  assert.ok(Math.max(...low) < 0.05 && Math.min(...low) > -0.5, `both are in the ground (${Math.min(...low).toFixed(2)} to ${Math.max(...low).toFixed(2)})`);
});

test('she beats the pollen off her crown with her wings open', () => {
  let [up, fan, beat] = [0, 0, []];
  strikes('pollen', (m, when, s) => {
    if (when === 'wind') up = Math.max(up, way(m.model.parts.head).y);
    if (when === 'lands' && s > 0.2) {
      fan = Math.max(fan, ...wide(m));
      beat.push(m.model.parts.wings[0].g.rotation.x);
    }
  });
  assert.ok(up > 0.5, `her face is thrown back (${up.toFixed(2)})`);
  assert.ok(fan > 0.8, `her fans are ${fan.toFixed(2)} open`);
  let turns = 0;
  for (let i = 2; i < beat.length; i++) turns += (beat[i] - beat[i - 1]) * (beat[i - 1] - beat[i - 2]) < 0;
  assert.ok(turns >= 6, `her wings turn ${turns} times`);
});

test('she leaps: off the ground with her wings open, and down on both scythes as the ring is struck', () => {
  let [high, feet] = [0, 0];
  const m = strikes('leap', (q, when, s) => {
    if (when === 'lands' && s < 0.5) [high, feet] = [Math.max(high, at(q.model.parts.body).y), Math.max(feet, Math.min(...q.model.walk.legs.map((L) => at(L.foot).y)))];
    if (when === 'lands' && s > 0.6 && s < 0.7) for (const p of points(q)) assert.ok(p.y < 0.1, `a scythe is ${p.y.toFixed(2)} m up`);
  });
  assert.ok(feet > 2.5, `every foot is ${feet.toFixed(1)} m off the ground`);
  assert.ok(high > 6, `she goes up ${high.toFixed(1)} m`);
  assert.equal(m.landed, true);
  for (const L of m.model.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole * VELTHRA_SCALE) < 0.1, 'and she stands');
});

test('she shuts herself up like a bud, and flowers all at once', () => {
  const seen = {};
  strikes('bloom', (m, when, s) => {
    const p = m.model.parts;
    if ((when === 'wind' && s > -0.12 && s < -0.06) || (when === 'lands' && s > 0.15 && s < 0.2)) {
      const [L, R] = points(m);
      seen[when] = { tall: at(p.crown).y, apart: L.distanceTo(R), rose: p.crown.scale.x, fan: wide(m)[0] };
    }
  }, 0.4);
  assert.ok(seen.lands.tall > seen.wind.tall + 2, `she rises from ${seen.wind.tall.toFixed(1)} to ${seen.lands.tall.toFixed(1)} m`);
  assert.ok(seen.lands.apart > seen.wind.apart + 4, `her scythes are ${seen.wind.apart.toFixed(1)} m apart, and then ${seen.lands.apart.toFixed(1)}`);
  assert.ok(seen.lands.rose > seen.wind.rose * 1.6 && seen.wind.fan < 0.3 && seen.lands.fan > 0.9, JSON.stringify(seen));
});

test('for the Crossing Scythes the right goes over the hunter, and then the left, with the eyes on her wings open', () => {
  const sp = BOSS_SPECIALS.velthra;
  const m = told(queen(), 'chase', 1);
  m.serverSp = [0, 0, 0, 0, 8, 1];
  const seen = [];
  const each = () => seen.push([...points(m), wide(m)[0]]);
  told(m, `${sp.name}wind`, sp.wind, each);
  told(m, sp.name, sp.strike, each);
  assert.equal(m.special?.failed, undefined);
  const s = (secs) => seen[Math.round((sp.wind + secs) / DT)];
  assert.ok(Math.min(s(-0.1)[0].y, s(-0.1)[1].y) > 6, 'both are raised');
  assert.ok(s(0.05)[1].z > s(0.05)[0].z + 1 && s(0.05)[1].y < 5, 'the right crosses');
  assert.ok(s(0.44)[0].z > s(0.44)[1].z + 0.5 && s(0.44)[0].y < 5, 'and then the left');
  assert.ok(s(0)[2] > 0.9, 'behind her are two great eyes');
});

test('below half her health every rose on her opens and turns red, and stays so', () => {
  const [calm, angry] = [1, 0.45].map((hp) => told(queen(hp), 'chase', 5));
  const [a, b] = [calm, angry].map((m) => m.model.parts);
  assert.ok(b.blooms.every((r, i) => r.scale.x > a.blooms[i].scale.x * 1.6), 'the buds have opened');
  assert.ok(b.roses.color.r > b.roses.color.g * 6 && a.roses.color.g > b.roses.color.g * 10, 'blood red');
  assert.ok(wide(angry)[0] > wide(calm)[0] + 0.1, 'her wings stand open as she hunts');
});

test('left alone she does what a mantis does, the same on every screen, and nothing of her goes into the floor', () => {
  const mine = told(queen(), 'idle', 1);
  const habits = new Set();
  let [low, shown, bent] = [9, 0, 9];
  told(mine, null, 175, (i) => {
    if (mine.queen.does > 0.9) habits.add(mine.queen.habit);
    if (i % 6 === 0) [shown, bent] = [Math.max(shown, wide(mine)[0]), Math.min(bent, at(mine.model.parts.head).y)];
    if (i % 90 === 0) low = Math.min(low, box(mine.model.root).min.y);
  });
  assert.deepEqual([...habits].sort(), ['cleans', 'scents', 'shows', 'sways', 'tends']);
  assert.ok(shown > 0.95, 'she shows her wings');
  assert.ok(bent < 4.8, `she puts her face down to ${bent.toFixed(1)} m`);
  assert.ok(low > -0.06, `she goes ${low.toFixed(2)} m into the floor`);
  // Someone else, who comes to see her when she has stood there for some time.
  const theirs = told(queen(), 'idle', DT);
  theirs.t = 140;
  told(theirs, null, 176 - 140);
  assert.equal(theirs.queen.habit, mine.queen.habit);
  assert.ok(Math.abs(theirs.queen.does - mine.queen.does) < 0.05, `${theirs.queen.does} and ${mine.queen.does}`);
});

test('struck down she rears, goes down over her forelegs, folds up, and her seeds go dark', () => {
  for (const side of [1, -1]) {
    const m = told(queen(), 'chase', 1);
    const [tall, head] = [box(m.obj).max.y, at(m.model.parts.head).y];
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const go = (to) => { while (m.deadT < to) m.deadAnim(DT); m.obj.updateMatrixWorld(true); };
    go(0.3);
    assert.ok(at(m.model.parts.head).y > head + 0.3 && wide(m)[0] > 0.8, 'she rears, her wings open');
    go(FELL.kneels + 0.2);
    assert.ok(at(m.model.parts.head).y < head * 0.75, 'her forelegs have given');
    go(FELL.lands + 0.8);
    const all = box(m.obj);
    assert.ok(all.max.y < tall * 0.62, `she lies ${all.max.y.toFixed(1)} m high`);
    assert.ok(all.min.y > -0.12 && all.min.y < 0.12, `she lies ${all.min.y.toFixed(2)} m from the ground`);
    const { fire, eyes } = m.model.parts;
    assert.ok(fire.color.r < 0.15 && eyes.color.r < 0.2, 'the lights are out');
  }
});
