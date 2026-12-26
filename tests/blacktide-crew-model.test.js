import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { KEDGE } from '../src/entities/drownedPirateForm.js';
import { BLADE } from '../src/entities/firstMateForm.js';
import { loading, rammed } from '../src/entities/gunner.js';
import { BORE, MUZZLE, ROD } from '../src/entities/gunnerForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MAN_U } from '../src/entities/manForm.js';
import { BLADE as TIDE } from '../src/entities/pirateKingForm.js';
import { PIRATE_KING_SKILLS } from '../src/data/pirateKing.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** One of the Pirate King's crew as World 1 drives him, with nothing round him but flat ground and a hunter. */
function hand(type, state = 'idle') {
  const shots = [];
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile: (p) => shots.push(p), screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 7 }, dead: false },
  }, type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1, shots });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 9);
    }
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
/** One of his blows from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(type, kind, seen, { wind = 0.55, after = 0.35 } = {}) {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  const m = hand(type, 'chase');
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(type, 'windup', kind));
  run(m, wind, each);
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, after, each);
  return m;
}

const LOOKS = {
  corsair: { tris: [28000, 60000], tall: [1.85, 2.2], own: ['skirts', 'sash', 'knot', 'scabbard', 'jaw', 'hand'] },
  gunner: { tris: [28000, 65000], tall: [2, 2.35], own: ['skirts', 'sash', 'hat', 'queue', 'horn', 'gun', 'shield', 'hand'] },
  drownedpirate: { tris: [40000, 75000], tall: [1.85, 2.2], own: ['skirts', 'mane', 'hankL', 'hankR', 'beard', 'tassel', 'lantern', 'lamp', 'eyes', 'jaw', 'hand'] },
  firstmate: { tris: [40000, 80000], tall: [1.95, 2.35], own: ['skirts', 'sash', 'hat', 'keys', 'jaw', 'hand'] },
  pirateking: { tris: [50000, 95000], tall: [2.1, 2.9], own: ['skirts', 'sash', 'hat', 'plume', 'cape', 'compass', 'gun', 'shield', 'jaw', 'hand'] },
};

test('each of the crew is a body of his own, carved once, standing on the ground', () => {
  for (const [type, L] of Object.entries(LOOKS)) {
    const a = MONSTER_BUILDERS[type]();
    const b = MONSTER_BUILDERS[type]();
    const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.ok(tris > L.tris[0] && tris < L.tris[1], `${type}: ${tris} triangles`);
    const box = new THREE.Box3().setFromObject(a.root, true);
    assert.ok(box.max.y > L.tall[0] && box.max.y < L.tall[1], `${type} stands ${box.max.y} m tall`);
    assert.ok(Math.abs(box.min.y) < 0.04, `${type}: his soles are at ${box.min.y}`);
    for (const k of L.own) assert.ok(a.parts[k] && (k === 'gun' || meshes(a.parts[k]).length), `${type}: ${k}`);
    assert.notEqual(a.mat, b.mat, 'he is lit by himself when struck');
    assert.equal(meshes(a.parts.head)[0].geometry, meshes(b.parts.head)[0].geometry, 'they share the carving');
    assert.ok(!JOINT_TYPES.includes(type), 'his wrists and ankles are his own');
  }
});

test('the Corsair draws his scimitar back across his chest, and the cut comes round from the side; the others come down and straight on', () => {
  const type = 'corsair';
  assert.equal(strokesOf(type), 3);
  /** Where the point of it goes between two moments: [least, most]. */
  const follow = (kind) => {
    const track = [];
    blow(type, kind, (m, s) => track.push([s, m.model.parts.hand.localToWorld(V(0, 23 * MAN_U, 0))]));
    return (from, to, k) => { const v = track.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]); return [Math.min(...v), Math.max(...v)]; };
  };
  const [side, lunge, chop] = [0, 1, 2].map(follow);
  assert.ok(side(-0.3, -0.15, 'x')[0] < -0.5, `across his chest: ${side(-0.3, -0.15, 'x')}`);
  assert.ok(side(0, 0.2, 'x')[1] > 0.9 && side(-0.1, 0.1, 'z')[1] > 1.3, `and out from the side: ${side(0, 0.2, 'x')} ${side(-0.1, 0.1, 'z')}`);
  assert.ok(side(-0.12, 0.1, 'y')[0] > 0.7 && side(-0.12, 0.1, 'y')[1] < 1.9, `flat: ${side(-0.12, 0.1, 'y')}`);
  assert.ok(lunge(-0.02, 0.15, 'z')[1] > 2.1, `the point goes through him: ${lunge(-0.02, 0.15, 'z')}`);
  assert.ok(chop(-0.35, -0.1, 'y')[1] > 2.2 && chop(0, 0.12, 'y')[0] < 0.8, `over his shoulder and down: ${chop(-0.35, -0.1, 'y')} ${chop(0, 0.12, 'y')}`);
});

test('the Deckhand has both hands on the anchor in all he does, brings it down into the ground before him or right round, and its chain comes after', () => {
  const type = 'drownedpirate';
  assert.equal(strokesOf(type), 2);
  /** How far his left fist is from the shank. */
  const off = (m) => {
    const { hand: anchor, handL } = m.model.parts;
    const at = anchor.worldToLocal(handL.getWorldPosition(V()));
    assert.ok(at.y > (KEDGE.ring + 1) * MAN_U && at.y < 0, `below the other one: ${at.y}`);
    return Math.hypot(at.x, at.z);
  };
  const m = hand(type, 'chase');
  run(m, 1.5, (o) => { if (o.t > 0.7) assert.ok(off(o) < 0.1, `on guard: ${off(o)}`); });
  const follow = (kind) => {
    const track = [];
    blow(type, kind, (o, s) => {
      if (s > -0.4 && s < 0.3) assert.ok(off(o) < 0.12, `blow ${kind} at ${s.toFixed(2)}: ${off(o)}`);
      const { links } = o.model.parts;
      track.push([s, o.model.parts.hand.localToWorld(V(0, KEDGE.crown * MAN_U, 0)), links.at(-1).getWorldPosition(V()), new THREE.Box3().setFromObject(o.model.parts.hand, true).min.y]);
    });
    return track;
  };
  const between = (track, from, to) => track.filter(([s]) => s >= from && s <= to);
  const smash = follow(0);
  assert.ok(Math.max(...between(smash, -0.45, -0.1).map(([, p]) => p.y)) > 2.2, 'up over his head');
  const landed = between(smash, 0, 0.12);
  assert.ok(Math.min(...landed.map((e) => e[3])) < 0.12, 'a fluke of it bites the ground');
  assert.ok(Math.max(...landed.map(([, p]) => p.z)) > 1.2, 'before him');
  assert.ok(Math.max(...smash.map((e) => e[2].y)) > 1.2, 'the end of the chain is thrown up');
  const round = follow(1);
  const x = (from, to) => between(round, from, to).map(([, p]) => p.x);
  assert.ok(Math.max(...x(-0.4, -0.12)) > 0.7 && Math.min(...x(0, 0.25)) < -0.5, `from one side to the other: ${Math.max(...x(-0.4, -0.12))} ${Math.min(...x(0, 0.25))}`);
  for (const [s, p] of between(round, -0.12, 0.12)) assert.ok(p.y > 0.6 && p.y < 1.7, `at the height of a man's ribs at ${s.toFixed(2)}: ${p.y}`);
});

test('and comes apart when he is struck down: the anchor first, all of him on the ground, the lantern last to go out', () => {
  const m = hand('drownedpirate', 'chase');
  run(m, 0.6);
  Object.assign(m, { dead: true, state: 'dead', deadT: 0, t: 0 });
  run(m, 0.3);
  const { parts: p } = m.model;
  assert.equal(p.hand.parent, m.obj, 'the anchor has gone');
  assert.notEqual(p.head.parent, m.obj, 'his head is still on');
  run(m, 1.1);
  assert.ok(p.eyes.scale.x < 0.1 && p.lamp.scale.x > 0.7, `eyes ${p.eyes.scale.x}, lamp ${p.lamp.scale.x}`);
  for (const k of ['hand', 'body', 'hip', 'armL', 'armR', 'kneeL', 'kneeR', 'lantern']) {
    const [low, high] = ['min', 'max'].map((e) => new THREE.Box3().setFromObject(p[k], true)[e].y - m.obj.position.y);
    assert.ok(low > -0.05 && low < 0.08 && high < 0.85, `${k}: ${low} to ${high}`);
  }
  const skull = new THREE.Box3().setFromObject(meshes(p.head)[0], true);
  assert.ok(Math.abs(skull.min.y - m.obj.position.y) < 0.12, `his skull lies on the ground: ${skull.min.y - m.obj.position.y}`);
  run(m, 0.6);
  assert.ok(p.lamp.scale.x < 0.1);
});

const SHOT = { wind: 0.8, after: 1.5 };
/** The line of the barrel: where the mouth of it is and which way it points. */
const bore = (m) => {
  const g = m.model.parts.gun;
  return [g.localToWorld(V(0, MUZZLE * MAN_U, (BORE - 0.2) * MAN_U)), V(0, 1, 0).transformDirection(g.matrixWorld)];
};

test('the Gunner lays his pistol level down the line before he fires, and the ball leaves from the mouth of it', () => {
  let most = 0;
  let aimed = null;
  const m = blow('gunner', 0, (o, s) => {
    const [at, way] = bore(o);
    if (s > -0.3 && s < -0.02) {
      assert.ok(way.z > 0.985, `he aims down the line at ${s.toFixed(2)}: ${way.toArray().map((v) => v.toFixed(2))}`);
      assert.ok(at.z > 1.1 && at.y > 1.2 && at.y < 1.75, `at the end of a straight arm: ${at.toArray().map((v) => v.toFixed(2))}`);
    }
    if (s > 0.02 && s < 0.2) most = Math.max(most, way.y);
    if (o.shots.length && !o.seenShot) {
      o.seenShot = true;
      const p = o.shots[0];
      assert.ok(aimed.distanceTo(p) < 0.05, `the ball starts at the muzzle: ${aimed.distanceTo(p)}`);
    }
    aimed = at;
  }, SHOT);
  assert.ok(most > 0.35, `it kicks: ${most}`);
  assert.equal(m.shots.length, 1);
});

test('then he loads it: the rammer goes down the barrel in line with it, twice, and comes out again', () => {
  assert.equal(loading(null), 0);
  assert.equal(loading(-0.3), 0);
  assert.equal(loading(2), 0);
  let deep = 0;
  let turns = 0;
  let was = 0;
  let up = 1;
  for (let s = 0; s < 1.6; s += 0.01) {
    const r = rammed(s);
    deep = Math.max(deep, r);
    if (up * (r - was) < -1e-6) { turns++; up = -up; }
    was = r;
  }
  assert.ok(deep > 0.99 && turns === 3, `in, half out, home and out: ${turns}`);
  let seen = 0;
  blow('gunner', 0, (m, s) => {
    if (s < 0.6 || s > 1) return;
    seen++;
    const [at, way] = bore(m);
    const { hand: fist } = m.model.parts;
    const q = fist.getWorldPosition(V()).sub(at);
    const along = q.dot(way);
    const k = m.baseScale;
    assert.ok(q.addScaledVector(way, -along).length() < 0.03, `his fist is over the bore at ${s.toFixed(2)}: ${q.length()}`);
    assert.ok(V(0, -1, 0).transformDirection(fist.matrixWorld).dot(way) > 0.99, `and the rod points down it at ${s.toFixed(2)}`);
    assert.ok(along > 0 && along < ROD * MAN_U * k, `the end of it is in the barrel at ${s.toFixed(2)}: ${along}`);
  }, SHOT);
  assert.ok(seen > 20);
});

test('struck down, each lies on the ground with what he carried beside him', () => {
  for (const type of ['corsair', 'gunner', 'pirateking']) {
    const m = hand(type, 'chase');
    run(m, 0.6);
    m.dead = true;
    m.state = 'dead';
    m.deadT = 0;
    m.t = 0;
    // (The King is a big man, and goes down slower.)
    const [secs, high] = type === 'pirateking' ? [2.4, 1.6] : [1.3, 1.1];
    run(m, secs);
    const top = new THREE.Box3().setFromObject(m.model.parts.body, true).max.y;
    assert.ok(top < high, `${type} lies ${top} m high`);
    for (const node of [m.model.parts.hand, m.model.parts.shield].filter(Boolean)) {
      const box = new THREE.Box3().setFromObject(node, true);
      assert.ok(box.min.y > -0.05 && box.max.y < (type === 'pirateking' ? 0.65 : 0.5), `${type}: what he held is at ${box.min.y} to ${box.max.y}`);
    }
  }
});

test('First Mate Ironjaw takes the cutlass in both hands to bring it down, sweeps it flat, and charges with the spikes before him', () => {
  const type = 'firstmate';
  assert.equal(strokesOf(type), 3);
  const [down, flat, charge] = [0, 1, 2].map((kind) => {
    const track = [];
    blow(type, kind, (m, s) => {
      const { hand: blade, handL, armR, armL } = m.model.parts;
      const left = blade.worldToLocal(handL.getWorldPosition(V()));
      track.push({ s, point: blade.localToWorld(V(0, BLADE * MAN_U, 0)), off: Math.hypot(left.x, left.z), at: left.y, iron: armR.getWorldPosition(V()).z - armL.getWorldPosition(V()).z });
    });
    return (from, to) => track.filter(({ s }) => s >= from && s <= to);
  });
  for (const { s, off, at } of [...down(-0.3, -0.08), ...down(0.02, 0.25)]) assert.ok(off < 0.1 && at < -0.1, `both hands to it at ${s.toFixed(2)}: ${off} at ${at}`);
  assert.ok(Math.min(...down(-0.3, -0.1).map(({ point }) => point.z)) < -0.8, 'back over his head until it points behind him');
  const landed = down(0, 0.15).map(({ point }) => point);
  assert.ok(Math.min(...landed.map((p) => p.y)) < 0.75 && Math.max(...landed.map((p) => p.z)) > 2.2, 'and down before him');
  const x = (from, to) => flat(from, to).map(({ point }) => point.x);
  assert.ok(Math.max(...x(-0.35, -0.12)) > 1 && Math.min(...x(0, 0.25)) < -1, `from one side to the other: ${Math.max(...x(-0.35, -0.12))} ${Math.min(...x(0, 0.25))}`);
  for (const { s, point } of flat(-0.06, 0.2)) assert.ok(point.y > 0.8 && point.y < 2.2, `level at ${s.toFixed(2)}: ${point.y}`);
  const hit = charge(0, 0.2);
  assert.ok(Math.min(...hit.map(({ iron }) => iron)) > 0.5, 'the iron shoulder goes first');
  assert.ok(Math.max(...hit.map(({ point }) => point.z)) < 0.6, 'and the blade is out of the way');
});

test('the Pirate King: each of his six attacks goes where the deck is marked, and the blunderbuss is fired from its mouth', () => {
  const type = 'pirateking';
  /** One attack as World 1 sends it: where the point of the cutlass and the mouth of the gun are, s seconds from the landing. */
  const attack = (skill) => {
    const { wind, strike } = PIRATE_KING_SKILLS[skill];
    const m = hand(type, 'chase');
    run(m, 1);
    const track = [];
    let s = -wind;
    const seen = () => {
      const { hand: blade, gun, handL } = m.model.parts;
      track.push({
        s: (s += DT), point: blade.localToWorld(V(0, TIDE * MAN_U, 0)), fist: blade.getWorldPosition(V()), low: new THREE.Box3().setFromObject(m.model.root, true).min.y,
        bore: V(0, 1, 0).transformDirection(gun.matrixWorld), mouth: gun.getWorldPosition(V()), left: handL.getWorldPosition(V()),
      });
    };
    m.applyServerAnimState(`${skill}wind`);
    run(m, wind, seen);
    m.applyServerAnimState(skill);
    run(m, strike, seen);
    return (from, to) => track.filter((f) => f.s >= from && f.s <= to);
  };
  const k = hand(type).baseScale;
  const cleave = attack('cleave');
  assert.ok(Math.max(...cleave(-0.3, -0.1).map((f) => f.fist.y)) > 1.9 * k, 'the cutlass goes up over his hat');
  assert.ok(cleave(0, 0.2).some((f) => f.point.y < 0.4 * k && f.point.z > 1.6 * k), 'and comes down before him');
  const sweep = attack('sweep')(-0.1, 0.45);
  const turned = sweep.reduce((n, f, i) => {
    if (!i) return 0;
    const a = Math.atan2(f.point.x, f.point.z) - Math.atan2(sweep[i - 1].point.x, sweep[i - 1].point.z);
    return n + Math.atan2(Math.sin(a), Math.cos(a));
  }, 0);
  assert.ok(Math.abs(turned) > 4.5, `it goes round him: ${turned}`);
  for (const f of sweep) assert.ok(f.point.y > 0.6 * k && f.point.y < 1.9 * k, `at the height of a hunter: ${f.point.y} at ${f.s.toFixed(2)}`);
  for (const f of attack('shot')(-0.3, -0.04)) assert.ok(f.bore.z > 0.97, `levelled down the line at ${f.s.toFixed(2)}: ${f.bore.z}`);
  for (const f of attack('board')(0, 0.4)) assert.ok(f.point.z > f.fist.z + 0.8 * k && f.point.y > 0.4 * k, `the point goes first at ${f.s.toFixed(2)}`);
  for (const f of attack('powder')(-0.4, -0.05)) assert.ok(f.bore.y > 0.9, `the signal goes up at ${f.s.toFixed(2)}: ${f.bore.y}`);
  const tide = attack('tide');
  assert.ok(Math.min(...tide(-0.5, -0.2).map((f) => f.fist.y)) > 1.8 * k, 'as high as he can reach');
  for (const f of tide(0.08, 0.6)) assert.ok(f.point.y < -0.3 * k && f.fist.y > 0.3 * k, `it stands in the deck at ${f.s.toFixed(2)}: ${f.point.y}`);
});

test('and when he falls the hat with the crown on it rolls away from him, and the light goes out of his blade', () => {
  const m = hand('pirateking', 'chase');
  run(m, 0.6);
  const lit = m.model.fire.color.r;
  Object.assign(m, { dead: true, state: 'dead', deadT: 0, t: 0 });
  run(m, 2.6);
  const at = (node) => new THREE.Box3().setFromObject(node, true);
  const [hat, head] = [at(m.model.parts.hat), at(m.model.parts.bust)];
  assert.ok(hat.min.y > 0 && hat.min.y < 0.2, `it lies on the deck: ${hat.min.y}`);
  assert.ok(hat.getCenter(V()).distanceTo(head.getCenter(V())) > m.baseScale, 'away from his head');
  assert.ok(m.model.fire.color.r < lit * 0.2);
});
