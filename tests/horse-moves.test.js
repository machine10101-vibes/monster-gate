import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { MOUNTS } from '../src/data/mounts.js';
import { SPEC } from '../src/world/horseForm.js';
import { animateHorse, buildHorseModel, hoofFalls, horseStrideRate, whose } from '../src/world/horseModels.js';
import { habitAt } from '../src/world/horseMoves.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const { sin, cos, hypot, abs, max, min } = Math;
const DT = 1 / 60;
const V = new THREE.Vector3();

/** A horse that is ridden about a piece of ground, each frame as the game does it. */
function ride(kind, ground = () => 0) {
  const m = buildHorseModel(kind);
  const at = { x: 0, y: ground(0, 0), z: 0, yaw: 0 };
  const r = {
    m, at, ground, t: 1000, fell: 0, seat: null,
    go(speed, turn = 0, dt = DT, opts = {}) {
      r.t += dt;
      at.yaw += turn * dt;
      at.x += sin(at.yaw) * speed * dt;
      at.z += cos(at.yaw) * speed * dt;
      const g = ground(at.x, at.z);
      at.y += (g - at.y) * min(1, dt * 20);
      const from = m.phase;
      r.seat = animateHorse(m, r.t, dt, speed, { turn, at, ground, clock: r.t, ...opts });
      r.fell += hoofFalls(m, from, m.phase);
      m.root.position.set(at.x, at.y, at.z);
      m.root.rotation.y = at.yaw;
      m.root.updateMatrixWorld(true);
      return r;
    },
    run(secs, speed, turn, opts) {
      for (let i = 0; i < Math.round(secs / DT); i++) r.go(speed, turn, DT, opts);
      return r;
    },
    /** A place on hoof `i`, `fwd` metres ahead of its joint and at its sole, in the world. */
    sole: (i, fwd = 0) => m.legs[i].joints.at(-1).localToWorld(new THREE.Vector3(0, -m.legs[i].home.y, fwd)),
  };
  return r;
}
const TOE = 0.075;
/** Every joint's turn, to see whether anything jumps. */
const joints = (m) => {
  const out = [];
  m.root.traverse((o) => { if (!o.isMesh && o !== m.root) out.push(o); });
  return out;
};

test('it stands as it was carved, on the ground, when nothing moves it', () => {
  for (const kind of ['horse', 'alpha', 'dash']) {
    const m = buildHorseModel(kind);
    animateHorse(m, 2.2, 0, 0, { still: true });
    m.root.updateMatrixWorld(true);
    m.legs.forEach((L, i) => {
      L.joints.forEach((j, n) => assert.ok(2 * Math.acos(min(1, abs(j.quaternion.w))) < 0.14, `${kind}: leg ${i} joint ${n} is as carved (${(2 * Math.acos(min(1, abs(j.quaternion.w)))).toFixed(3)})`));
      const b = new THREE.Box3().setFromObject(L.joints.at(-1));
      assert.ok(abs(b.min.y) < 0.012, `${kind}: hoof ${i} is on the ground (${b.min.y.toFixed(3)})`);
    });
  }
});

test('a hoof stays where it came down until it is picked up, at every pace, on the flat, on a hill and in a turn', () => {
  const hill = (x, z) => z * 0.22 + x * 0.05;
  const tries = [
    ['horse', 1.6, 0], ['horse', 3.9, 0], ['horse', 7.5, 0], ['horse', 7.5, 1.1], ['horse', 2, 1], ['horse', 2.4, 0, hill], ['horse', 7.5, 0, hill],
    ['alpha', 1.6, 0], ['alpha', 5, 0], ['alpha', 15, 0], ['alpha', 15, 0.7], ['cronos', 15, 0],
  ];
  for (const [kind, speed, turn, ground] of tries) {
    const r = ride(kind, ground);
    const name = `${kind} at ${speed}${turn ? ' turning' : ''}${ground ? ' uphill' : ''}`;
    r.run(2, speed, turn);
    const was = [null, null, null, null];
    let slid = 0;
    let sunk = 0;
    let down = 0;
    for (let n = 0; n < 150; n++) {
      r.go(speed, turn);
      r.m.legs.forEach((L, i) => {
        const [toe, heel] = [r.sole(i, TOE), r.sole(i, -TOE * 0.7)];
        for (const p of [toe, heel]) sunk = max(sunk, r.ground(p.x, p.z) - p.y);
        if (!L.down) { was[i] = null; return; }
        down++;
        // Its toe is what stands: the heel comes up first. (The picture it comes down in is still the end of its swing.)
        if (L.load < 0.2) return;
        if (was[i]) slid = max(slid, hypot(toe.x - was[i].x, toe.z - was[i].z));
        was[i] ??= toe.clone();
      });
    }
    assert.ok(down > 40, `${name}: it does stand on them (${down})`);
    assert.ok(slid < 0.02, `${name}: a hoof slid ${slid.toFixed(3)} m`);
    assert.ok(sunk < (ground ? 0.05 : 0.02), `${name}: a hoof went ${sunk.toFixed(3)} m into the ground`);
  }
});

test('the hooves come down in the order they do in life', () => {
  const [LF, RF, LH, RH] = [0, 1, 2, 3];
  const order = (kind, speed, secs = 5) => {
    const r = ride(kind).run(secs, speed);
    const falls = [];
    let was = r.m.legs.map((L) => L.down);
    for (let n = 0; n < 200; n++) {
      r.go(speed);
      r.m.legs.forEach((L, i) => { if (L.down && !was[i]) falls.push([i, n]); });
      was = r.m.legs.map((L) => L.down);
    }
    return falls;
  };
  const after = (falls, i) => falls.slice(falls.findIndex((f, n) => n > 2 && f[0] === i)).slice(0, 5);
  assert.deepEqual(after(order('horse', 1.6), LH).map((f) => f[0]), [LH, LF, RH, RF, LH], 'walk: hind, fore of that side, the other hind, its fore');
  // (The two of a pair come down in the same picture, the one with the lower number written first.)
  const trot = after(order('horse', 3.9), RF);
  const pairs = trot.slice(0, 4).map((f) => f[0]);
  assert.deepEqual([pairs.slice(0, 2).sort(), pairs.slice(2).sort()], [[RF, LH], [LF, RH]], 'trot: two and two, across');
  assert.ok(trot[1][1] - trot[0][1] <= 2, 'together');
  const canter = after(order('horse', 7.5), RH).slice(0, 4).map((f) => f[0]);
  assert.equal(canter[0], RH, 'canter: the off hind first');
  assert.deepEqual(canter.slice(1, 3).sort(), [RF, LH], 'then the pair');
  assert.equal(canter[3], LF, 'then the leading fore');
  const gallop = after(order('alpha', 15), RH).slice(0, 4).map((f) => f[0]);
  assert.deepEqual(gallop, [RH, LH, RF, LF], 'gallop: the hinds, then the fores');
});

test('a horse runs with all four off the ground at some time in a canter and a gallop, never at a walk', () => {
  const aloft = (kind, speed) => {
    const r = ride(kind).run(3, speed);
    let n = 0;
    for (let i = 0; i < 120; i++) if (r.go(speed).m.legs.every((L) => !L.down)) n++;
    return n / 120;
  };
  assert.equal(aloft('horse', 1.6), 0);
  assert.ok(aloft('horse', 7.5) > 0.06);
  assert.ok(aloft('alpha', 15) > 0.15);
});

test('strides lengthen and quicken with the pace, and hoofFalls counts the hooves that came down', () => {
  for (let v = 0.5; v < 15; v += 0.5) {
    assert.ok(horseStrideRate(v + 0.5) >= horseStrideRate(v));
    assert.ok((v + 0.5) / horseStrideRate(v + 0.5) >= v / horseStrideRate(v), `a longer stride past ${v}`);
  }
  const r = ride('horse').run(2, 7.5);
  r.fell = 0;
  r.run(4, 7.5);
  const strides = 4 * horseStrideRate(7.5);
  assert.ok(abs(r.fell - strides * 4) <= 4, `${r.fell} in ${strides.toFixed(1)} strides`);
});

test('nothing jumps as it sets off, changes its pace, turns, pulls up and stands', () => {
  for (const [kind, top] of [['horse', 7.5], ['alpha', 15]]) {
    const r = ride(kind);
    const list = joints(r.m);
    let was = null;
    let worst = [0, ''];
    const plan = (s) => (s < 0.5 ? 0 : s < 2 ? ((s - 0.5) / 1.5) * top : s < 4 ? top : s < 4.6 ? top * (1 - (s - 4) / 0.6) : 0);
    for (let s = 0; s < 7; s += DT) {
      r.go(plan(s), s > 2.6 && s < 3.4 ? 1.6 : s > 5 && s < 5.5 ? 2 : 0);
      const now = list.map((o) => o.quaternion.clone());
      if (was) now.forEach((q, i) => { const a = q.angleTo(was[i]); if (a > worst[0]) worst = [a, `${list[i].name || i} at ${s.toFixed(2)} s`]; });
      was = now;
      // A leg is as long as it is: the fetlock is where the pastern begins.
      for (const L of r.m.legs) assert.ok(L.joints.every((j) => Number.isFinite(j.quaternion.x + j.quaternion.w)));
    }
    assert.ok(worst[0] < (top > 10 ? 1.2 : 0.9), `${kind}: ${worst[1]} turned ${worst[0].toFixed(2)} in a sixtieth of a second`);
    assert.ok(r.m.legs.every((L) => L.down), `${kind}: it stands on all four in the end`);
    r.m.legs.forEach((L, i) => {
      const p = r.m.root.worldToLocal(r.sole(i));
      assert.ok(hypot(p.x - L.home.x, p.z - L.home.z) < 0.2, `${kind}: hoof ${i} is under it (${hypot(p.x - L.home.x, p.z - L.home.z).toFixed(2)})`);
    });
  }
});

test('turned where it stands, it steps round, and set down somewhere else it stands there', () => {
  const r = ride('horse').run(1, 0);
  let steps = 0;
  let was = r.m.legs.map((L) => L.down);
  for (let i = 0; i < 90; i++) {
    r.go(0, 1.8);
    r.m.legs.forEach((L, n) => { if (L.down && !was[n]) steps++; });
    was = r.m.legs.map((L) => L.down);
    assert.ok(was.filter(Boolean).length >= 2, 'never fewer than two on the ground');
  }
  assert.ok(steps >= 8, `${steps} steps in two and a half quarters of a turn`);
  Object.assign(r.at, { x: 300, z: -80 });
  r.go(0);
  r.m.legs.forEach((L, i) => {
    const p = r.sole(i);
    assert.ok(hypot(p.x - 300, p.z + 80) < 1.4, `hoof ${i} came too`);
  });
});

test('on terraces its hooves are on the terrace they are over', () => {
  const steps = (x, z) => max(0, min(6, Math.floor((z - 3) / 1.7) + 1)) * 0.3;
  const r = ride('horse', steps).run(0.5, 0);
  for (let i = 0; i < 420; i++) {
    r.go(2.6);
    r.m.legs.forEach((L, n) => {
      if (L.down && L.load > 0.9 && L.tipped < 0.05) assert.ok(abs(r.sole(n).y - L.y) < 0.05, `hoof ${n}: ${(r.sole(n).y - L.y).toFixed(3)} from where it stands`);
    });
  }
});

test('what it does as it stands goes by World 1\'s clock and by who rides it, so every hunter sees the same', () => {
  assert.equal(whose('Ann'), whose('Ann'));
  assert.notEqual(whose('Ann'), whose('Bea'));
  const seen = new Set();
  for (let t = 0; t < 900; t += 6.5) {
    seen.add(habitAt(t, whose('Ann')).name);
    assert.deepEqual(habitAt(t, whose('Ann')), habitAt(t, whose('Ann')));
  }
  assert.ok(seen.size >= 9, `it has many (${[...seen]})`);
  // Two screens with other frame rates, one of them come into view later.
  const [a, b] = [ride('horse'), ride('horse')];
  const who = whose('Ann');
  a.t = 5000;
  b.t = 5003;
  while (a.t < 5011) a.go(0, 0, 1 / 60, { who });
  while (b.t < 5011) b.go(0, 0, 1 / 34, { who });
  assert.equal(a.m.doing, b.m.doing);
  assert.ok(a.m.doing, 'it is doing something');
  assert.ok(a.m.parts.head.getWorldPosition(new THREE.Vector3()).distanceTo(b.m.parts.head.getWorldPosition(V)) < 0.06, 'and its head is in the same place');
  assert.doesNotMatch(src('../src/world/horseMoves.js'), /Math\.random|Date\.now|performance\.now/);
  assert.match(src('../src/entities/player.js'), /clock: worldSeconds\(\), ridden: true/);
  assert.match(src('../src/entities/remote.js'), /b\.riderName = this\.name;/);
});

test('each habit keeps it on its feet, and grazing takes its mouth to the grass and no further', () => {
  const names = ['stand', 'look', 'graze', 'shake', 'paw', 'rest', 'stamp', 'toss', 'snort', 'round', 'whinny'];
  for (const name of names) {
    const r = ride('horse');
    const habits = { [name]: 1 };
    const who = 11;
    r.t = 5000 - habitAt(5000, who, habits).s + 6.5 - 1;
    r.run(1, 0, 0, { who, habits });
    let low = 9;
    for (let i = 0; i < 390; i++) {
      r.go(0, 0, DT, { who, habits });
      assert.ok(r.m.legs.filter((L, n) => L.down && abs(r.sole(n, TOE).y) < 0.02).length >= 3, `${name}: three hooves on the ground`);
      if (name === 'graze' && i % 6 === 0) low = min(low, new THREE.Box3().setFromObject(r.m.parts.jaw).min.y, new THREE.Box3().setFromObject(r.m.parts.head).min.y);
    }
    if (name === 'graze') assert.ok(low > 0.02 && low < 0.16, `its mouth is at the grass (${low.toFixed(2)})`);
  }
});

test('the seat goes with the back, and the token warhorses and the alpha have the bay\'s joints', () => {
  const r = ride('horse').run(2, 3.9);
  let [lo, hi] = [9, -9];
  for (let i = 0; i < 60; i++) {
    r.go(3.9);
    [lo, hi] = [min(lo, r.seat.y), max(hi, r.seat.y)];
  }
  assert.ok(hi - lo > 0.03 && hi - lo < 0.16, `it posts at a trot (${(hi - lo).toFixed(3)})`);
  for (const kind of Object.keys(MOUNTS).filter((k) => !k.startsWith('battle'))) {
    const m = buildHorseModel(kind);
    assert.equal(m.legs.length, 4, kind);
    assert.equal(m.parts.tails.length, 5, kind);
    assert.ok(m.bent.body.length && m.bent.neck.length, kind);
  }
  for (const id of ['croup', 'mane', 'jaw', 'lidL', 'stirR', 'bladeFL', 'gasBR', 'hoofBL', 'tail5']) assert.ok(SPEC.some((p) => p.id === id), id);
});
