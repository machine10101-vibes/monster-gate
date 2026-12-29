import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { MOUNTS } from '../src/data/mounts.js';
import { SPEC } from '../src/world/horseForm.js';
import { animateHorse, buildHorseModel, hoofFalls, horseKind, horseStrideRate, whose } from '../src/world/horseModels.js';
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

/** A horse a second before it begins a habit, and then `s` seconds into it. */
function doing(kind, name, who = 11) {
  const r = ride(kind);
  const opts = { who, habits: { [name]: 1 } };
  r.t = 5000 - habitAt(5000, who, opts.habits).s + 6.5 - 1;
  r.run(1, 0, 0, opts);
  r.on = () => r.go(0, 0, DT, opts);
  return r;
}
/** The lowest point of what a mesh is made of, as it is bent just now. */
function lowest(o) {
  let low = 9;
  o.traverse((m) => {
    if (!m.isMesh) return;
    const n = m.geometry.attributes.position.count;
    for (let i = 0; i < n; i += 3) low = min(low, m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld).y);
  });
  return low;
}

test('the alpha rears: up on two planted hooves, striking, his rider back in the saddle, and down with one knock', () => {
  const r = doing('alpha', 'rear');
  const { legs, gone } = r.m;
  const behind = [2, 3].map((i) => r.sole(i).clone());
  let [high, back, struck, thuds, puffs, low, jump] = [0, 0, 0, 0, 0, 9, 0];
  let was = null;
  for (let i = 0; i < 390; i++) {
    r.on();
    const fore = [0, 1].map((n) => r.sole(n).y);
    high = max(high, min(...fore));
    back = min(back, r.seat.pitch);
    struck = max(struck, abs(fore[0] - fore[1]));
    if (gone.thud) { thuds += gone.thud; gone.thud = 0; }
    if (gone.snort) { puffs++; gone.snort = false; }
    [2, 3].forEach((n, j) => {
      assert.ok(legs[n].down && r.sole(n).distanceTo(behind[j]) < 0.02, `hind hoof ${n} stays where it is (${r.sole(n).distanceTo(behind[j]).toFixed(3)} at ${(i * DT).toFixed(2)})`);
    });
    if (i % 5 === 0) low = min(low, lowest(r.m.parts.body));
    // (But for his ears, which flick.)
    const now = joints(r.m).filter((o) => o !== r.m.parts.earL && o !== r.m.parts.earR).map((o) => o.quaternion.clone());
    if (was) now.forEach((q, n) => { jump = max(jump, q.angleTo(was[n])); });
    was = now;
  }
  assert.ok(high > 0.75, `both fore hooves are up (${high.toFixed(2)} m)`);
  assert.ok(back < -0.6, `the saddle goes back with him (${back.toFixed(2)})`);
  assert.ok(struck > 0.2, `he strikes with one and then the other (${struck.toFixed(2)})`);
  assert.ok(low > -0.03, `nothing of him is in the ground (${low.toFixed(3)})`);
  assert.ok(jump < 0.35, `and nothing jumps (${jump.toFixed(2)})`);
  assert.equal(thuds, 1, 'he comes down once, hard');
  assert.equal(puffs, 1, 'and snorts');
  for (const i of [0, 1, 2, 3]) assert.ok(abs(r.sole(i).y) < 0.015, `hoof ${i} is on the ground again`);
});

test('he trots on the spot, two hooves and two, and arches his neck higher than the bay', () => {
  const r = doing('alpha', 'dance');
  const seen = new Set();
  for (let i = 0; i < 330; i++) {
    r.on();
    const up = [0, 1, 2, 3].filter((n) => r.sole(n, TOE).y > 0.05);
    if (up.length) seen.add(up.join(''));
  }
  assert.ok(seen.has('03') && seen.has('12'), `across: ${[...seen]}`);
  assert.ok(![...seen].some((s) => s.length > 2), `never more than two of them (${[...seen]})`);
  const arch = ['horse', 'alpha'].map((k) => {
    const m = ride(k).run(3, 3.6).m;
    return m.bent.neck[0].morphTargetInfluences[0];
  });
  assert.ok(arch[1] > arch[0] + 0.1, `${arch.map((v) => v.toFixed(2))}`);
});

test('a warhorse\'s cloth hangs, is lifted by the knee under it, streams at a gallop, and is clear of the ground', () => {
  assert.equal(buildHorseModel('horse').bent.bib.length, 0, 'the bay has none');
  for (const kind of ['alpha', 'dash', 'solana', 'klever', 'cronos']) {
    const { bent } = buildHorseModel(kind);
    assert.ok(bent.capes.every((c) => c.length) && bent.bib.length, kind);
  }
  const hem = (r, list) => {
    let [y, z] = [9, 0];
    for (const m of list) {
      const n = m.geometry.attributes.position.count;
      for (let i = 0; i < n; i += 5) {
        m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld);
        r.m.root.worldToLocal(V);
        if (V.y < y) [y, z] = [V.y, V.z];
      }
    }
    return [y, z];
  };
  const r = ride('alpha').run(1, 0, 0, { still: true });
  const [y0, z0] = hem(r, r.m.bent.capes[0]);
  assert.ok(y0 > 0.6 && y0 < 0.9, `the cloth over his haunches ends at ${y0.toFixed(2)}`);
  r.run(3, 15);
  let [y, z] = [0, 0];
  for (let i = 0; i < 24; i++) {
    r.go(15);
    const h = hem(r, r.m.bent.capes[0]);
    y += h[0] / 24;
    z += h[1] / 24;
  }
  assert.ok(y > y0 + 0.02 && z < z0 + 0.05, `it flies (${y0.toFixed(2)}, ${z0.toFixed(2)} to ${y.toFixed(2)}, ${z.toFixed(2)})`);
  const t = ride('alpha').run(3, 3.9);
  let lift = 0;
  for (let i = 0; i < 90; i++) {
    t.go(3.9);
    lift = max(lift, t.m.bent.bib[0].morphTargetInfluences[0]);
  }
  assert.ok(lift > 0.5, `his knee takes the cloth before it with it (${lift.toFixed(2)})`);
});

/** How high and how far out and back the ends of a piece's meshes are, in the horse's own space. */
const reachOf = (r, o) => {
  const box = new THREE.Box3();
  o.traverse((m) => {
    if (!m.isMesh) return;
    for (let i = 0; i < m.geometry.attributes.position.count; i += 3) box.expandByPoint(r.m.root.worldToLocal(m.getVertexPosition(i, V).applyMatrix4(m.matrixWorld)));
  });
  return box;
};

test('the Dash horse: blades that fold for a run and open against the air, wings at its heels, and never at rest at the line', () => {
  const others = ['horse', 'alpha'].map((k) => buildHorseModel(k).bent.wings.flat().length);
  assert.deepEqual(others, [0, 0], 'the bay and the alpha have none');
  const r = ride('dash').run(1, 0, 0, { still: true });
  const [left, right] = r.m.parts.wings.map((w) => reachOf(r, w));
  assert.ok(abs(left.max.x + right.min.x) < 0.02 && abs(left.max.y - right.max.y) < 0.02, 'one is the mirror of the other');
  assert.ok(left.max.z < -0.38, `clear of the rider's back and legs (${left.max.z.toFixed(2)})`);
  assert.ok(left.min.x > 0.1, 'and of the mark on the croup');
  const tip = () => reachOf(r, r.m.parts.wings[0]);
  const folded = tip();
  r.run(3, 15);
  const run = tip();
  assert.ok(run.max.y < folded.max.y + 0.12, `laid back at a gallop (${folded.max.y.toFixed(2)} to ${run.max.y.toFixed(2)})`);
  let [wide, high] = [0, 0];
  for (let v = 15; v > 0; v -= 0.4) {
    r.go(v);
    wide = max(wide, tip().max.x);
    high = max(high, r.m.parts.wings[0].rotation.x);
  }
  assert.ok(wide > run.max.x + 0.08 && high > 0.1, `out against the air as it pulls up (${run.max.x.toFixed(2)} to ${wide.toFixed(2)})`);
  // The wings are on the outside of the fetlock, clear of the other leg.
  const [foot, bay] = ['dash', 'alpha'].map((k) => {
    const b = ride(k).run(1, 0, 0, { still: true });
    return reachOf(b, b.m.parts.legs[0].foot);
  });
  const mid = r.m.legs[0].home.x;
  assert.ok(foot.max.x > bay.max.x + 0.015 && foot.min.x > bay.min.x - 0.02 && foot.max.x - mid < 0.18, `${foot.min.x.toFixed(2)} to ${foot.max.x.toFixed(2)}`);
});

test('at the line it sinks back on its haunches with every hoof where it was, and springs up', () => {
  const r = doing('dash', 'ready');
  const { legs, gone } = r.m;
  const z0 = r.m.parts.body.position.z;
  const stood = [0, 1, 2, 3].map((i) => r.sole(i, TOE).clone());
  let [back, high, thuds, jump, low, was] = [0, 0, 0, 0, 9, null];
  for (let i = 0; i < 390; i++) {
    r.on();
    const s = i * DT;
    if (s < 4) {
      back = min(back, r.m.parts.body.position.z - z0);
      for (const n of [0, 1, 2, 3]) assert.ok(legs[n].down && r.sole(n, TOE).distanceTo(stood[n]) < 0.03, `hoof ${n} has not moved (${r.sole(n, TOE).distanceTo(stood[n]).toFixed(3)} at ${s.toFixed(2)})`);
    }
    high = max(high, min(r.sole(0).y, r.sole(1).y));
    if (gone.thud) { thuds++; gone.thud = 0; }
    if (i % 5 === 0) low = min(low, lowest(r.m.parts.body));
    const now = joints(r.m).filter((o) => o !== r.m.parts.earL && o !== r.m.parts.earR).map((o) => o.quaternion.clone());
    if (was) now.forEach((q, n) => { jump = max(jump, q.angleTo(was[n])); });
    was = now;
  }
  assert.ok(back < -0.18, `it leans back (${back.toFixed(2)} m)`);
  assert.ok(high > 0.12 && high < 0.6, `both fore hooves leave the ground (${high.toFixed(2)} m)`);
  assert.ok(low > -0.03, `nothing of it is in the ground (${low.toFixed(3)})`);
  assert.ok(jump < 0.35, `and nothing jumps (${jump.toFixed(2)})`);
  assert.equal(thuds, 1, 'it comes down with a knock');
  for (const i of [0, 1, 2, 3]) assert.ok(abs(r.sole(i).y) < 0.015, `hoof ${i} is on the ground again`);
});

test('the Solana horse: hair of light that hangs in the air, a crown of rays that does not, and stars in its coat', () => {
  const lit = (geo) => (geo?.glow ? geo.glow.index.count / 3 : 0);
  const { geos } = horseKind('solana');
  for (const id of ['mane', 'lock', 'tail', 'tail3', 'tail5', 'footFL', 'footBL', 'head', 'body']) assert.ok(lit(geos[id]) > 0, `${id} has light in it`);
  assert.equal(lit(horseKind('alpha').geos.mane), 0, 'the alpha has plain hair');
  assert.ok(lit(geos.mane) > 3000, `most of its mane (${lit(geos.mane)})`);
  // Over a minute at rest its mane is never as low as it would hang, and the hair on the bay lies still.
  const rest = (kind) => {
    const r = ride(kind).run(2, 0, 0, { habits: { stand: 1 } });
    let [lo, hi] = [9, -9];
    for (let i = 0; i < 900; i++) {
      r.go(0, 0, DT, { habits: { stand: 1 } });
      const v = r.m.bent.mane[0].morphTargetInfluences[6];
      [lo, hi] = [min(lo, v), max(hi, v)];
    }
    return [lo, hi];
  };
  const [bay, sol] = ['horse', 'solana'].map(rest);
  assert.ok(abs(bay[0]) < 0.05 && abs(bay[1]) < 0.05, `the bay's ${bay}`);
  assert.ok(sol[0] > 0.1 && sol[1] - sol[0] > 0.1, `its own ${sol}`);
  // The crown is part of the head: nothing bends it, and it stands clear of the ears.
  const r = ride('solana').run(1, 0, 0, { still: true });
  const head = reachOf(r, r.m.parts.head);
  const ears = reachOf(r, r.m.parts.earL);
  assert.ok(head.max.y > ears.max.y + 0.05, `over its ears (${head.max.y.toFixed(2)}, ${ears.max.y.toFixed(2)})`);
  assert.ok(!r.m.parts.head.children.some((o) => o.isMesh && o.morphTargetInfluences), 'and of metal');
  // The tail is clear of the ground however it stands.
  assert.ok(lowest(r.m.parts.tails[0]) > 0.02, `${lowest(r.m.parts.tails[0]).toFixed(3)}`);
});

test('it shines: its head up, a hoof held, its hair rising, and nothing jumps', () => {
  const r = doing('solana', 'shine');
  const { legs } = r.m;
  let [held, rise, jump, was] = [0, 0, 0, null];
  const from = r.m.bent.mane[0].morphTargetInfluences[6];
  for (let i = 0; i < 390; i++) {
    r.on();
    held = max(held, r.sole(0, TOE).y, r.sole(1, TOE).y);
    rise = max(rise, r.m.bent.mane[0].morphTargetInfluences[6] - from);
    assert.ok(legs.filter((L) => L.down).length >= 3, 'on three hooves');
    const now = joints(r.m).filter((o) => o !== r.m.parts.earL && o !== r.m.parts.earR).map((o) => o.quaternion.clone());
    if (was) now.forEach((q, n) => { jump = max(jump, q.angleTo(was[n])); });
    was = now;
  }
  assert.ok(held > 0.12, `a hoof up (${held.toFixed(2)} m)`);
  assert.ok(rise > 0.3, `its mane lifts (${rise.toFixed(2)})`);
  assert.ok(jump < 0.3, `${jump.toFixed(2)}`);
});

test('the Klever horse: lit crystals down its neck, over its quarters and at its heels, which bristle and lie down', () => {
  const { geos } = horseKind('klever');
  for (const id of ['neck', 'wingL', 'wingR', 'footFL', 'footFR', 'footBL', 'footBR']) assert.ok(geos[id].glow.index.count > 300, id);
  const r = ride('klever').run(1, 0, 0, { still: true });
  const [left, right] = r.m.parts.wings.map((w) => reachOf(r, w));
  assert.ok(abs(left.max.x + right.min.x) < 0.02 && left.max.y > 1.7, `a pair of them, over its back (${left.max.y.toFixed(2)})`);
  assert.ok(left.max.z < -0.36, `behind the rider (${left.max.z.toFixed(2)})`);
  const lie = r.m.parts.wings[0].rotation.x;
  r.run(3, 15);
  assert.ok(r.m.parts.wings[0].rotation.x < lie - 0.08, 'laid back at a gallop');
});

test('it kicks: one hind hoof, and then both behind it with its quarters up, on planted fore hooves', () => {
  const r = doing('klever', 'kick');
  const { legs } = r.m;
  const fore = [0, 1].map((i) => r.sole(i, TOE).clone());
  const z0 = [2, 3].map((i) => r.sole(i).z);
  let [far, high, seat, low, jump, was, apart] = [0, 0, 0, 9, 0, null, 0];
  for (let i = 0; i < 390; i++) {
    r.on();
    [0, 1].forEach((n) => assert.ok(legs[n].down && r.sole(n, TOE).distanceTo(fore[n]) < 0.03, `fore hoof ${n} stays where it is (${r.sole(n, TOE).distanceTo(fore[n]).toFixed(3)} at ${(i * DT).toFixed(2)})`));
    const [a, b] = [2, 3].map((n) => r.sole(n));
    if (i * DT < 2.2) apart = max(apart, abs(a.y - b.y));
    else {
      far = min(far, max(a.z - z0[0], b.z - z0[1]));
      high = max(high, min(a.y, b.y));
    }
    seat = max(seat, r.seat.pitch);
    if (i % 5 === 0) low = min(low, lowest(r.m.parts.body));
    const now = joints(r.m).filter((o) => o !== r.m.parts.earL && o !== r.m.parts.earR).map((o) => o.quaternion.clone());
    if (was) now.forEach((q, n) => { jump = max(jump, q.angleTo(was[n])); });
    was = now;
  }
  assert.ok(apart > 0.4, `one first (${apart.toFixed(2)} m)`);
  assert.ok(far < -0.5 && high > 0.5, `then both, ${(-far).toFixed(2)} m behind it and ${high.toFixed(2)} m up`);
  assert.ok(seat > 0.25 && seat < 0.6, `its rider is tipped forward (${seat.toFixed(2)})`);
  assert.ok(low > -0.03, `nothing of it is in the ground (${low.toFixed(3)})`);
  assert.ok(jump < 0.35, `and nothing jumps (${jump.toFixed(2)})`);
  for (const i of [0, 1, 2, 3]) assert.ok(abs(r.sole(i).y) < 0.015, `hoof ${i} is on the ground again`);
});

test('the Cronos horse: one crest from its brow to its withers, and shields over its quarters', () => {
  const r = ride('cronos').run(1, 0, 0, { still: true });
  const [left, right] = r.m.parts.wings.map((w) => reachOf(r, w));
  assert.ok(abs(left.max.x + right.min.x) < 0.02 && left.max.z < -0.36 && left.max.x < 0.5, `a pair of them, behind the rider and close in (${left.max.x.toFixed(2)}, ${left.max.z.toFixed(2)})`);
  const crest = reachOf(r, r.m.parts.lock);
  assert.ok(crest.max.x < 0.07 && crest.min.x > -0.07, `narrow (${crest.min.x.toFixed(2)} to ${crest.max.x.toFixed(2)})`);
  const ears = reachOf(r, r.m.parts.earL);
  assert.ok(crest.max.y > ears.max.y && crest.max.z - crest.min.z > 0.3, 'an arch over its ears');
});

test('it bows, one leg put out and the other drawn back, and holds a levade with its fore hooves folded', () => {
  const r = doing('cronos', 'bow');
  const { legs } = r.m;
  const z0 = [0, 1].map((i) => r.sole(i, TOE).z);
  let [seat, low, jump, was, knee, out] = [0, 9, 0, null, 9, 0];
  const chest = () => r.m.parts.body.localToWorld(V.set(0, -0.1, 0.5)).y;
  const [c0, down] = [chest(), []];
  for (let i = 0; i < 390; i++) {
    r.on();
    assert.ok(legs[2].down && legs[3].down, 'on its hind legs all along');
    seat = max(seat, r.seat.pitch);
    out = max(out, r.sole(0, TOE).z - z0[0], r.sole(1, TOE).z - z0[1]);
    knee = min(knee, ...[0, 1].map((n) => legs[n].joints[1].getWorldPosition(V).y));
    down.push(chest());
    if (i % 5 === 0) low = min(low, lowest(r.m.parts.body));
    const now = joints(r.m).filter((o) => o !== r.m.parts.earL && o !== r.m.parts.earR).map((o) => o.quaternion.clone());
    if (was) now.forEach((q, n) => { jump = max(jump, q.angleTo(was[n])); });
    was = now;
  }
  assert.ok(c0 - min(...down) > 0.3, `its chest goes down ${(c0 - min(...down)).toFixed(2)} m`);
  assert.ok(out > 0.25, `one hoof put forward (${out.toFixed(2)} m)`);
  assert.ok(knee > 0.04 && knee < 0.5, `its knees low (${knee.toFixed(2)})`);
  assert.ok(seat > 0.2 && seat < 0.5, `${seat.toFixed(2)}`);
  assert.ok(low > -0.03, `nothing of it is in the ground (${low.toFixed(3)})`);
  assert.ok(jump < 0.3, `and nothing jumps (${jump.toFixed(2)})`);
  for (const i of [0, 1, 2, 3]) assert.ok(abs(r.sole(i).y) < 0.015, `hoof ${i} is on the ground again`);

  const l = doing('cronos', 'levade');
  const high = [];
  let apart = 0;
  for (let i = 0; i < 390; i++) {
    l.on();
    const [a, b] = [l.sole(0).y, l.sole(1).y];
    if (i * DT > 2.1 && i * DT < 4.1) {
      high.push(min(a, b));
      apart = max(apart, abs(a - b));
    }
  }
  assert.ok(min(...high) > 0.45 && max(...high) - min(...high) < 0.08, `held at ${min(...high).toFixed(2)} to ${max(...high).toFixed(2)} m`);
  assert.ok(apart < 0.2, `both alike (${apart.toFixed(2)})`);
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
