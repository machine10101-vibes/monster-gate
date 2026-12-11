import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AMBLE, FACE_TO_STRIKE, angDiff, idleStep, motionProfile, noticing, spaceApart, steer, turnToward } from '../monsterMotion.js';
import { createMonsters } from '../content.js';
import { ROAM_SPOTS } from '../roam-spots.js';
import { ROAM_MAX } from '../../src/world/roamSpots.js';
import { hello, open, startWorld } from './lib/helpers.js';

const beast = (extra = {}) => ({ id: 'b', type: 'timberwolf', x: 0, z: 0, yaw: 0, speed: 5, homeX: 0, homeZ: 0, ...extra });

test('a monster gathers speed, turns at its own rate and brakes to a stop at its goal', () => {
  const m = beast();
  const dt = 1 / 15;
  const speeds = [];
  for (let i = 0; i < 90; i++) {
    const next = steer(m, 0, 20, { maxSpeed: m.speed }, dt);
    if (next) Object.assign(m, next);
    speeds.push(m.mv);
  }
  assert.ok(speeds[0] < m.speed * 0.3, `no dead start (${speeds[0]})`);
  assert.ok(Math.max(...speeds) > m.speed * 0.95, 'reaches full speed');
  assert.ok(Math.abs(m.z - 20) < 0.05 && Math.abs(m.x) < 0.05, `stops on the goal (${m.x}, ${m.z})`);
  assert.ok(m.mv < 0.05, 'and stands');
  // Turning: a goal behind it is not reached by walking backwards; it turns at most its rate.
  const w = beast();
  const rate = motionProfile(w).turn;
  const next = steer(w, 0, -10, { maxSpeed: w.speed }, dt);
  assert.ok(Math.abs(angDiff(0, w.yaw)) <= rate * dt + 1e-9, 'one tick turns no more than its rate');
  assert.ok(!next || Math.hypot(next.x, next.z) < 0.05, 'facing away it barely moves while it turns');
  // A heavy beast turns slower than a light one.
  assert.ok(motionProfile({ type: 'trex', speed: 3.6 }).turn < motionProfile({ type: 'raptor', speed: 4.8 }).turn);
});

test('a path to a goal off to the side curves instead of snapping round', () => {
  const m = beast();
  const dt = 1 / 15;
  const pts = [];
  for (let i = 0; i < 40; i++) {
    const next = steer(m, 10, 2, { maxSpeed: m.speed }, dt);
    if (next) Object.assign(m, next);
    pts.push([m.x, m.z]);
  }
  // Facing +z at the start, it heads off forward a little before it comes round toward +x.
  assert.ok(pts.slice(0, 8).some(([x, z]) => z > x), 'first leg carries on the way it faced');
  assert.ok(Math.hypot(m.x - 10, m.z - 2) < 0.2, 'and gets there');
});

test('a monster takes a moment to notice a new hunter, and strikes only once it faces them', () => {
  const m = beast();
  assert.equal(noticing(m, { id: 'p1' }, 1000, () => 0), true);
  assert.equal(noticing(m, { id: 'p1' }, 1000 + 200, () => 0), true);
  assert.equal(noticing(m, { id: 'p1' }, 1000 + 300, () => 0), false, 'then it comes on');
  assert.equal(noticing(m, { id: 'p2' }, 2000, () => 0), true, 'a new hunter is noticed afresh');
  const t = beast({ yaw: Math.PI });
  const left = turnToward(t, 0, motionProfile(t).turn, 1 / 15);
  assert.ok(left > FACE_TO_STRIKE, 'still turning round: no strike yet');
});

test('at its post a monster rests, looks about and ambles only to its roam spots', () => {
  const m = beast({ roam: [[3, 0], [0, -4]], roamR: 4 });
  let seq = 0;
  const rolls = [0.1, 0.1, 0.0, 0.7, 0.5, 0.1, 0.3];
  const rand = () => rolls[seq++ % rolls.length];
  const goals = [];
  let t = 0;
  let maxSpeed = 0;
  let maxAway = 0;
  for (let i = 0; i < 2400; i++) {
    t += 1000 / 15;
    const next = idleStep(m, t, 1 / 15, rand);
    if (next) Object.assign(m, next);
    maxSpeed = Math.max(maxSpeed, m.mv || 0);
    maxAway = Math.max(maxAway, Math.hypot(m.x, m.z));
    if (m.goal && !goals.some((g) => g.x === m.goal.x && g.z === m.goal.z)) goals.push(m.goal);
  }
  assert.ok(goals.length >= 2, 'it went out and came back');
  for (const g of goals) assert.ok([[3, 0], [0, -4], [0, 0]].some(([x, z]) => x === g.x && z === g.z), `only to its spots or its post (${g.x}, ${g.z})`);
  assert.ok(maxSpeed <= m.speed * AMBLE + 1e-9, 'an amble, not a run');
  assert.ok(maxAway <= 4.3, `never past its spots (${maxAway})`);
  // No spots: it only turns where it stands.
  const still = beast();
  for (let i = 0; i < 600; i++) {
    const next = idleStep(still, i * 66, 1 / 15, () => 0.6);
    if (next) Object.assign(still, next);
  }
  assert.ok(Math.hypot(still.x, still.z) < 1e-9, 'no spots, no wandering');
  assert.notEqual(still.yaw, 0, 'but it looks about');
});

test('after a hunt a monster walks home to its post, facing the way it goes', () => {
  const m = beast({ x: 20, z: 0, yaw: 0 });
  for (let i = 0; i < 300; i++) {
    const next = idleStep(m, i * 66, 1 / 15, () => 0.99);
    if (next) {
      const heading = Math.atan2(next.x - m.x, next.z - m.z);
      if (i > 20) assert.ok(Math.abs(angDiff(m.yaw, heading)) < 0.5, 'it faces the way it walks');
      Object.assign(m, next);
    }
  }
  assert.ok(Math.hypot(m.x, m.z) < 0.4, `home (${m.x}, ${m.z})`);
});

test('monsters on the move keep a body apart', () => {
  const a = beast({ id: 'a', x: 0, z: 0 });
  const b = beast({ id: 'b', x: 0.2, z: 0 });
  for (let i = 0; i < 30; i++) spaceApart([a, b], 1 / 15);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1, `spread out (${Math.hypot(a.x - b.x, a.z - b.z)})`);
});

test('the roam spots are near their posts, and the server gives them to the posts', () => {
  let n = 0;
  for (const [id, [x, z, spots]] of Object.entries(ROAM_SPOTS)) {
    for (const [sx, sz] of spots) assert.ok(Math.hypot(sx - x, sz - z) <= ROAM_MAX + 0.1, `${id} spot within reach`);
    n += spots.length;
  }
  assert.ok(Object.keys(ROAM_SPOTS).length > 300 && n > 1500, 'most overworld posts have spots');
  const list = createMonsters();
  const withSpots = list.filter((m) => m.roam);
  assert.ok(withSpots.length > 300);
  for (const m of withSpots) assert.ok(m.roamR > 0 && m.roamR <= ROAM_MAX + 0.1);
  assert.ok(!list.some((m) => m.roam && (m.zone === 'cave' || m.passive)), 'dens and hens keep their own ways');
});

test('on World 1 a monster notices, comes on gathering speed, and turns to face before it strikes', async () => {
  const src = createMonsters().find((m) => m.id === 'wild_harefield_boar_0');
  const boar = { ...src, state: 'idle', yaw: Math.PI };
  let clock = 80_000;
  const srv = await startWorld({ monsters: [boar], now: () => clock });
  const a = await open(srv.url);
  try {
    const msg = await hello(a, 'ann', { name: 'Ann' });
    const ann = srv.world.players.get(msg.you.id);
    // The hunter stands behind the boar (it faces away), 8 units off.
    Object.assign(ann, { x: boar.x, z: boar.z + 8, y: boar.y, hp: 100, zone: boar.zone });
    const x0 = boar.x;
    const z0 = boar.z;
    clock += 66;
    srv.world.tickUncontrolledMonsters(clock);
    assert.equal(Math.hypot(boar.x - x0, boar.z - z0), 0, 'it stops to notice first');
    assert.notEqual(boar.yaw, Math.PI, 'turning toward the hunter');
    const steps = [];
    let wound = -1;
    for (let i = 0; i < 90; i++) {
      clock += 66;
      const px = boar.x;
      const pz = boar.z;
      srv.world.tickUncontrolledMonsters(clock);
      steps.push(Math.hypot(boar.x - px, boar.z - pz));
      if (boar.state === 'windup' && wound < 0) {
        wound = i;
        const face = Math.abs(angDiff(boar.yaw, Math.atan2(ann.x - boar.x, ann.z - boar.z)));
        assert.ok(face <= FACE_TO_STRIKE + 1e-6, `faces the hunter as it winds up (${face})`);
      }
    }
    const moving = steps.filter((s) => s > 0);
    assert.ok(moving.length > 3, 'it came on');
    assert.ok(moving[0] < Math.max(...moving) * 0.6, 'gathering speed rather than starting flat out');
    assert.ok(wound >= 0, 'and struck once in reach');
  } finally {
    a.close();
    await srv.close();
  }
});
