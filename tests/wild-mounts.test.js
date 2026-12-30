import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { MOUNTS } from '../src/data/mounts.js';
import { animateHorse, buildHorseModel, disposeHorseModel, hoofFalls, layReins, whose } from '../src/world/horseModels.js';
import { habitAt } from '../src/world/horseMoves.js';

// The mounts that are wild beasts under a saddle (src/world/wildMount.js), ridden about as the game does it.
const { sin, cos, hypot, abs, max, min } = Math;
const DT = 1 / 60;
const KINDS = { battleraptor: { feet: 2, meshes: 60, tris: 70000 }, battlebeetle: { feet: 6, meshes: 60, tris: 100000 } };

function ride(kind, ground = () => 0) {
  const m = buildHorseModel(kind);
  const at = { x: 0, y: ground(0, 0), z: 0, yaw: 0 };
  const r = {
    m, at, t: 1000, fell: 0, seat: null,
    go(speed, turn = 0, opts = {}) {
      r.t += DT;
      at.yaw += turn * DT;
      at.x += sin(at.yaw) * speed * DT;
      at.z += cos(at.yaw) * speed * DT;
      at.y += (ground(at.x, at.z) - at.y) * min(1, DT * 20);
      const from = m.phase;
      r.seat = animateHorse(m, r.t, DT, speed, { turn, at, ground, clock: r.t, ridden: true, ...opts });
      r.fell += hoofFalls(m, from, m.phase);
      m.root.position.set(at.x, at.y, at.z);
      m.root.rotation.y = at.yaw;
      m.root.updateMatrixWorld(true);
      return r;
    },
    run(secs, speed, turn, opts) {
      for (let i = 0; i < Math.round(secs / DT); i++) r.go(speed, turn, opts);
      return r;
    },
  };
  return r;
}
const joints = (m) => {
  const out = [];
  m.root.traverse((o) => { if (!o.isMesh && o !== m.root) out.push(o); });
  return out;
};
const lowest = (m) => new THREE.Box3().setFromObject(m.parts.body, true).min.y;

test('each is its wild self in harness: its own joints, and no more to draw than a horse', () => {
  for (const [kind, { feet, meshes, tris }] of Object.entries(KINDS)) {
    const m = buildHorseModel(kind);
    assert.equal(m.wild.walk.legs.length, feet, `${kind}: feet`);
    let n = 0;
    let t = 0;
    m.root.traverse((o) => { if (o.isMesh) { n++; t += (o.geometry.index?.count ?? 0) / 3; } });
    assert.ok(n <= meshes && t <= tris, `${kind}: ${n} meshes, ${t} triangles`);
    assert.ok(m.stirrups.every((s) => s.y < m.seat.y - 0.3), `${kind}: its stirrups hang below its seat`);
    disposeHorseModel(m);
  }
});

test('it stands on the ground, and a frame of no length leaves it as it is', () => {
  for (const kind of Object.keys(KINDS)) {
    const m = buildHorseModel(kind);
    m.root.updateMatrixWorld(true);
    assert.ok(abs(lowest(m)) < 0.05, `${kind}: its soles are on the ground (${lowest(m).toFixed(3)})`);
    const before = joints(m).map((j) => j.quaternion.clone());
    const seat = animateHorse(m, 9, 0, 0, { still: true });
    joints(m).forEach((j, i) => assert.ok(abs(j.quaternion.dot(before[i])) > 1 - 1e-12));
    assert.ok(seat.distanceTo(m.seat) < 1e-6 && Number.isFinite(seat.pitch) && Number.isFinite(seat.roll));
  }
});

test('a foot stays where it came down until it is picked up: on the flat, on a hill, and in a turn', () => {
  const hill = (x, z) => z * 0.2 + x * 0.04;
  for (const kind of Object.keys(KINDS)) for (const [speed, turn, ground] of [[1.6, 0], [4, 0], [7.5, 0], [15, 0], [7.5, 1.1], [15, 0.7], [2.4, 0, hill], [7.5, 0, hill]]) {
    const r = ride(kind, ground).run(2, speed, turn);
    const name = `${kind} at ${speed}${turn ? ' turning' : ''}${ground ? ' uphill' : ''}`;
    const { legs } = r.m.wild.walk;
    const was = legs.map(() => null);
    let worst = 0;
    let stood = 0;
    const down = legs.map(() => 0);
    for (let i = 0; i < 180; i++) {
      r.go(speed, turn);
      legs.forEach((L, n) => {
        const p = L.toes ? L.toes.getWorldPosition(new THREE.Vector3()) : L.foot.getWorldPosition(new THREE.Vector3());
        if (L.u >= 1) {
          if (was[n]) worst = max(worst, hypot(p.x - was[n].x, p.z - was[n].z));
          was[n] = p;
          stood++;
          down[n]++;
        } else was[n] = null;
      });
    }
    assert.ok(stood > 40 && down.every((d) => d > 5), `${name}: every foot stands in its turn (${down})`);
    assert.ok(worst < 0.03, `${name}: no foot slides (${worst.toFixed(3)} m in a frame)`);
  }
});

test('each foot that comes down is heard, and more of them the faster it goes', () => {
  for (const kind of Object.keys(KINDS)) {
    const falls = [1.6, 7.5, 15].map((v) => {
      const r = ride(kind).run(1.5, v);
      r.fell = 0;
      r.run(4, v);
      const { at } = r.m.gone;
      assert.ok(hypot(at.x - r.at.x, at.z - r.at.z) < 3, `${kind}: the dust goes up where the foot came down`);
      return r.fell / 4;
    });
    assert.ok(falls[0] > 1 && falls[1] > falls[0] && falls[2] > falls[1] && falls[2] < 24, `${kind}: ${falls} a second`);
  }
});

test('its rider is carried smoothly: the saddle never jumps and stays over its back', () => {
  for (const kind of Object.keys(KINDS)) {
    const r = ride(kind).run(1, 0);
    let was = null;
    let step = 0;
    const paces = [[1, 1.6], [1, 7.5], [1.5, 15], [1, 15, 1], [1, 4], [1, 0], [1, 0, 1.8]];
    for (const [secs, speed, turn = 0] of paces) for (let i = 0; i < secs * 60; i++) {
      const v = max(0, r.v = (r.v ?? 0) + max(-16 * DT, min(16 * DT, speed - (r.v ?? 0))));
      r.go(v, turn);
      const s = r.seat;
      if (was) step = max(step, abs(s.y - was[0]), abs(s.z - was[1]));
      was = [s.y, s.z];
      assert.ok(abs(s.y - r.m.seat.y) < 0.35 && abs(s.z - r.m.seat.z) < 0.3 && abs(s.pitch) < 0.5 && abs(s.roll) < 0.3, `${kind} at ${v.toFixed(1)}: seat ${s.toArray().map((n) => n.toFixed(2))} pitch ${s.pitch.toFixed(2)} roll ${s.roll.toFixed(2)}`);
    }
    assert.ok(step < 0.05, `${kind}: the saddle moves ${step.toFixed(3)} m in a frame at most`);
  }
});

test('nothing of it jumps, whatever it goes from and to', () => {
  for (const kind of Object.keys(KINDS)) {
    const r = ride(kind).run(1, 0, 0, { who: 4 });
    const legs = new Set(r.m.wild.walk.legs.flatMap((L) => [L.hip, L.knee, L.foot, L.toes, L.swivel].filter(Boolean)));
    // (A beetle's wings are a blur: they beat faster than a screen can show.)
    const body = joints(r.m).filter((j) => !legs.has(j) && !r.m.parts.wings?.includes(j));
    let last = body.map((j) => j.quaternion.clone());
    // Its knees and feet, about its body.
    const bones = r.m.wild.walk.legs.flatMap((L) => [L.knee, L.foot]);
    const where = () => bones.map((j) => r.m.root.worldToLocal(j.getWorldPosition(new THREE.Vector3())));
    let were = where();
    let v = 0;
    for (const [secs, speed, turn = 0] of [[8, 0], [2, 15], [2, 0], [7, 0], [1.5, 7.5, 1.2], [1.5, 7.5, -1.2], [2, 0]]) for (let i = 0; i < secs * 60; i++) {
      v += max(-20 * DT, min(16 * DT, speed - v));
      r.go(v, turn, { who: 4 });
      body.forEach((j, n) => {
        const a = j.quaternion.angleTo(last[n]);
        assert.ok(a < 0.5, `${kind}: joint ${n} turns ${a.toFixed(2)} in a frame at ${r.t.toFixed(2)} (${r.m.doing}, ${v.toFixed(1)})`);
      });
      last = body.map((j) => j.quaternion.clone());
      const now = where();
      now.forEach((p, n) => assert.ok(p.distanceTo(were[n]) < 0.45, `${kind}: ${n % 2 ? 'foot' : 'knee'} ${n >> 1} goes ${p.distanceTo(were[n]).toFixed(2)} m in a frame at ${r.t.toFixed(2)} (${r.m.doing}, ${v.toFixed(1)})`));
      were = now;
    }
  }
});

test('what it does as it stands comes from the world clock and its rider: the same on every screen, and gone when it sets off', () => {
  for (const kind of Object.keys(KINDS)) {
    const who = whose('Falla');
    const [a, b] = [ride(kind), ride(kind)];
    a.run(6, 0, 0, { who });
    b.t = a.t - 3;
    b.run(3, 0, 0, { who });
    assert.equal(a.m.doing, b.m.doing);
    // (Its glances and its breath are its own; what it is doing is near enough the same to the eye.)
    a.run(4, 0, 0, { who });
    b.run(4, 0, 0, { who });
    assert.equal(a.m.doing, b.m.doing);
    assert.ok(Object.keys(a.m.manner.habits).every((n) => a.m.manner.ways[n]), `${kind}: it has a way for each habit`);
    a.run(1, 7.5, 0, { who });
    assert.equal(a.m.doing, null);
  }
});

test('every one of its habits moves it, keeps its feet out of the ground, and puts it back', () => {
  for (const kind of Object.keys(KINDS)) {
    const names = Object.keys(buildHorseModel(kind).manner.habits).filter((n) => n !== 'stand');
    assert.ok(names.length >= 5, `${kind}: ${names}`);
    for (const name of names) {
      const r = ride(kind);
      let who = 0;
      const T = 5000;
      for (; who < 9000 && habitAt(T, who, r.m.manner.habits).name !== name; who++);
      r.t = T - habitAt(T, who, r.m.manner.habits).s - 1.5;
      r.run(1.5, 0);
      const rest = joints(r.m).map((j) => j.quaternion.clone());
      let most = 0;
      let low = 0;
      for (let i = 0; i < 380; i++) {
        r.go(0, 0, { who });
        joints(r.m).forEach((j, n) => { most = max(most, j.quaternion.angleTo(rest[n])); });
        if (i % 12 === 0) low = min(low, lowest(r.m));
      }
      assert.ok(most > 0.3, `${kind} ${name}: it moves (${most.toFixed(2)})`);
      assert.ok(low > -0.06, `${kind} ${name}: nothing of it is in the ground (${low.toFixed(3)})`);
    }
  }
});

test('its reins run from its bit to the hands that hold them, or lie on its shoulders', () => {
  for (const kind of Object.keys(KINDS)) {
    const r = ride(kind).run(1, 7.5);
    layReins(r.m, null);
    for (const rein of r.m.reins) {
      const a = r.m.parts.head.localToWorld(rein.bit.clone());
      const first = rein.segs[0].getWorldPosition(new THREE.Vector3());
      const last = rein.segs.at(-1).getWorldPosition(new THREE.Vector3());
      assert.ok(first.distanceTo(a) < 0.25, `${kind}: from its bit (${first.distanceTo(a).toFixed(2)})`);
      assert.ok(last.distanceTo(r.m.root.localToWorld(r.m.seat.clone())) < 1.6, `${kind}: to its saddle`);
    }
    assert.ok(MOUNTS[kind]);
  }
});
