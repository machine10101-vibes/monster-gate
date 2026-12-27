import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { CYCLOPS_KING_SKILLS as SK } from '../src/data/cyclopsKing.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { glance } from '../src/entities/beastMoves.js';
import { SHUT } from '../src/entities/cyclopsRig.js';
import { TANTRUM } from '../src/entities/cyclopsKing.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

/** Urgoth's body (src/entities/cyclopsKingForm.js) and how he goes about it (src/entities/cyclopsKing.js), as World 1 drives him. */
const DT = 1 / 60;
const KING = 'cyclopsking';
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const at = (o) => o.getWorldPosition(V());
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
const lid = (m) => m.model.parts.lid.rotation.x;

function king(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, KING, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.hp = m.maxHp * hp;
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let i = 0; i < Math.round(secs / DT); i++) {
    clock += DT * 1000;
    m.z += speed * DT;
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 9);
    }
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
/** One of his attacks from the first moment of it until he is himself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how = {}) {
  const m = king('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs, speed] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike, SK[name].lunge], ['recover', 0.55], ['chase', 0.6]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** The middle of the boulder in the roots of his oak, from where he stands. */
const ball = (m) => { const [a, b] = m.model.edge; return m.model.parts.hand.localToWorld(V(0, (a + b) / 2, 0)).sub(m.obj.position); };
/** How far his left palm is from the trunk, by the size of him. */
const off = (m) => { const F = m.model.fighter; const q = F.weapon.node.worldToLocal(at(F.handL)); return Math.hypot(q.x, q.z); };

test('Urgoth is a body of his own, twice the size of his giants, with everything he ever took hung about him', () => {
  const a = MONSTER_BUILDERS[KING]();
  const b = MONSTER_BUILDERS[KING]();
  const { parts: p, fire } = a;
  const n = meshes(a.root).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 120000 && n < 165000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(KING), 'his wrists and ankles are his own');
  assert.equal(p.boulder.visible, false, 'nothing in his left hand until he tears it out of the floor');
  assert.equal(p.blaze.visible, false, 'and no fire in his eye until he is hurt');
  for (const k of ['jaw', 'gut', 'skirts', 'capL', 'capR', 'cape', 'stirrup', 'meat', 'crown', 'eye', 'lid', 'blaze', 'boulder']) assert.ok(meshes(p[k]).length, k);
  assert.equal(p.crown.parent, p.head, 'the crown is not part of his head');
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.equal(one.length, two.length);
  one.forEach((m, i) => assert.equal(m.geometry, two[i].geometry, 'every one of him shares the carving'));
  assert.notEqual(a.fire, b.fire, 'each burns by himself');
  const m = king('idle');
  const brute = new Monster(m.game, 'cyclopsbrute', 0, 0);
  brute.obj.updateMatrixWorld(true);
  run(m, 0.5);
  assert.ok(fire && box(m.model.parts.head).max.y > 7.5, `${box(m.model.parts.head).max.y} m to the points of his crown`);
  assert.ok(box(m.model.parts.head).max.y > 1.8 * box(brute.model.parts.head).max.y, 'he stands over his own');
});

test('the oak goes up in one hand while he aims with the other, and comes down on the middle of the ring in both', () => {
  let high = 0;
  let low = 9;
  let out = 0;
  let worst = 0;
  let aimed = null;
  attack('clubfall', (m, s) => {
    const r = ball(m);
    if (s < -0.1) high = Math.max(high, r.y - box(m.model.parts.crown).max.y);
    if (s > -0.35 && s < -0.3) aimed = at(m.model.parts.handL).sub(m.obj.position);
    if (s > 0.02 && s < 0.4) worst = Math.max(worst, off(m));
    if (s < 0 || s > 0.35) return;
    low = Math.min(low, box(m.model.parts.hand).min.y);
    out = Math.max(out, r.z);
  });
  assert.ok(high > 1, `${high} m over the top of his crown`);
  assert.ok(aimed.z > 3 && aimed.y > 4.5, `his free hand is out over the mark: ${aimed.toArray()}`);
  assert.ok(worst < 0.12, `his left hand is ${worst} off the trunk`);
  assert.ok(low < 0.3 && low > -0.15, `it strikes the floor: ${low}`);
  assert.ok(out > SK.clubfall.off - 1 && out < SK.clubfall.off + SK.clubfall.r - 1, `${out} m out, where the ring is ${SK.clubfall.off}`);
});

test('the sweep goes from out behind his right shoulder to his left, no higher than a hunter and off the floor all the way', () => {
  let from = -9;
  let to = 9;
  let low = 9;
  let over = 0;
  attack('clubsweep', (m, s) => {
    const r = ball(m);
    if (s > -0.4 && s < -0.2) from = Math.max(from, r.x);
    if (s > 0 && s < 0.3) to = Math.min(to, r.x);
    if (s > -0.2 && s < 0.3) low = Math.min(low, box(m.model.parts.hand).min.y);
    if (s > -0.03 && s < 0.12) over = Math.max(over, box(m.model.parts.hand).min.y);
  });
  assert.ok(from > 5 && to < -2.4, `from ${from} to ${to}`);
  assert.ok(low > -0.12, `${low} m off the floor`);
  assert.ok(over < 1.5, `the lowest of it is ${over} m up: a hunter is taller`);
});

test('he charges behind the points of his crown, running all the while', () => {
  const ahead = [];
  let point = -9;
  attack('charge', (m, s) => {
    if (s < 0.12 || s > 0.45) return;
    const p = m.model.parts;
    const up = V(0, 1, 0).transformDirection(p.head.matrixWorld);
    point = Math.max(point, up.z);
    assert.ok(ball(m).z < 0, `the oak trails him: ${ball(m).z}`);
    ahead.push(Math.sign(at(p.kneeL).z - at(p.kneeR).z));
  });
  assert.ok(point > 0.75, `his head is down: ${point}`);
  const changes = ahead.filter((v, i) => i && v !== ahead[i - 1]).length;
  assert.ok(changes >= 1, `his legs pass one another ${changes} times`);
});

test('the block comes up out of the floor in his left hand, goes over his head on it, and is on the mark as the blow lands', () => {
  const track = [];
  const wind = SK.rockthrow.wind;
  const m = attack('rockthrow', (k, s) => {
    const b = k.model.parts.boulder;
    track.push({ s, on: b.visible, p: at(b), hand: at(k.model.parts.handL) });
  });
  const [first] = track.filter((q) => q.on);
  const last = track.findLast((q) => q.on);
  assert.ok(first.p.y < 0.2 && first.s < -wind * 0.6, `out of the floor: ${first.p.y} at ${first.s}`);
  const carried = track.filter((q) => q.s > -wind * 0.62 && q.s < -wind * 0.3);
  assert.ok(carried.length > 10 && carried.every((q) => q.on && q.p.distanceTo(q.hand) < 2.4), `with his hand on it: ${Math.max(...carried.map((q) => q.p.distanceTo(q.hand)))}`);
  const top = carried.at(-1);
  assert.ok(top.p.y > top.hand.y + 0.6 && top.p.y > 7.5, `over his head: ${top.p.y}`);
  assert.ok(last.s < 0.02 && last.s > -0.05 && last.p.y < 2.4, `it is there as it lands: ${last.p.y} at ${last.s}`);
  assert.ok(Math.abs(last.p.z - SK.rockthrow.off) < 1.4, `where the mark lies: ${last.p.z}`);
  assert.ok(track.filter((q) => q.s > 0.02).every((q) => !q.on) && m.throwTo, 'and he has nothing in his hand after it');
});

test('his foot comes up and stamps, and his belly goes on after it', () => {
  let up = 0;
  let down = 9;
  let [least, most] = [9, -9];
  attack('stomp', (m, s) => {
    const L = m.model.walk.legs[1];
    const y = L.foot.localToWorld(V(0, -L.sole, 0)).y;
    if (s > -0.8 && s < -0.2) up = Math.max(up, y);
    if (s > 0.05 && s < 0.3) down = Math.min(down, y);
    if (s > 0) { least = Math.min(least, m.model.parts.gut.position.y); most = Math.max(most, m.model.parts.gut.position.y); }
  });
  assert.ok(up > 0.9, `${up} m off the floor`);
  assert.ok(Math.abs(down) < 0.12, `and flat on it: ${down}`);
  assert.ok(most - least > 0.04, `it moves ${most - least} on him`);
});

test('before the gaze he shuts his eye; then it opens as wide as it goes, in flames, over the line it burns', () => {
  let shut = -9;
  let wide = 9;
  let eye = null;
  let fire = 0;
  const m = attack('gaze', (k, s) => {
    if (s > -0.6 && s < -0.25) shut = Math.max(shut, lid(k));
    if (s > 0.1 && s < 0.3) { wide = Math.min(wide, lid(k) - k.model.parts.eye.rotation.x * 0.35); eye = at(k.model.parts.eye).sub(k.obj.position); fire = Math.max(fire, k.model.parts.blaze.scale.y); }
  }, { hp: 0.4 });
  assert.ok(shut > SHUT * 0.8, `it shuts: ${shut}`);
  assert.ok(wide < -0.5, `it opens: ${wide}`);
  assert.ok(fire > 0.9 && m.model.parts.blaze.visible, `it burns: ${fire}`);
  assert.ok(eye.z > 2.2 && eye.y > 4 && eye.y < 6.6, `he leans over it: ${eye.toArray()}`);
});

test('the eye burns from half his strength on, and does not go out between blows', () => {
  const [well, hurt] = [king('chase'), king('chase', { hp: 0.4 })];
  run(well, 3);
  run(hurt, 3);
  assert.equal(well.model.parts.blaze.visible, false);
  assert.equal(hurt.model.parts.blaze.visible, true);
  assert.ok(hurt.model.parts.blaze.scale.y > 0.3);
});

test('left alone he takes the haunch from his belt, puts it to his mouth and hangs it up again', () => {
  // The first stretch in which it is what he does, by the dice every screen throws.
  const m = king('idle');
  let from = 0;
  while (Math.floor(glance(m, from + 0.1, 6).what * 0.999 * 5) !== 0) from += 6;
  run(m, from - m.t);
  const p = m.model.parts;
  const rest = at(p.meat).sub(at(p.hip)).length();
  let near = 9;
  let held = 9;
  run(m, 6, { seen: () => {
    const mouth = p.head.localToWorld(V(0, 0.6 * 0.042, 9 * 0.042));
    const end = p.meat.localToWorld(V(0, -9 * 0.042, 0));
    if (end.distanceTo(mouth) < near) { near = end.distanceTo(mouth); held = at(p.meat).distanceTo(at(p.handL)); }
  } });
  assert.ok(near < 1.1, `it gets to ${near} m from his mouth`);
  assert.ok(held < 0.9, `in his hand: ${held}`);
  run(m, 0.6);
  assert.ok(Math.abs(at(p.meat).sub(at(p.hip)).length() - rest) < 0.4, 'and it hangs at his belt again');
});

test('his tantrum is struck on its marks: right, left, both, and both with all of him', () => {
  const rows = TANTRUM();
  for (const [when] of rows) assert.ok(Number.isFinite(when));
  assert.ok(rows.every((r, i) => !i || r[0] > rows[i - 1][0]), 'one after another');
  const m = king('chase');
  run(m, 0.7);
  const seen = {};
  let s = -1;
  m.serverSp = [0, 0, 0, 0, 8, 1];
  for (const [state, secs] of [['tantrumwind', 1], ['tantrum', 1.9]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => {
      s += DT;
      for (const [k, t] of [['right', 0.06], ['left', 0.4], ['both', 0.78], ['last', 1.36]]) if (Math.abs(s - t) < DT / 2) seen[k] = { ball: ball(m), fist: at(m.model.parts.handL).sub(m.obj.position), off: off(m) };
    } });
  }
  assert.ok(seen.right.ball.x > 1.5 && seen.right.ball.y < 2, `the oak on his right: ${seen.right.ball.toArray()}`);
  assert.ok(seen.left.fist.x < -1 && seen.left.fist.y < 1.8 && seen.left.fist.z > 3, `his fist on his left: ${seen.left.fist.toArray()}`);
  for (const k of ['both', 'last']) assert.ok(seen[k].off < 0.14 && seen[k].ball.y < 2 && Math.abs(seen[k].ball.x) < 1, `${k}: ${seen[k].off} ${seen[k].ball.toArray()}`);
});

test('nothing of him goes through the floor', () => {
  for (const name of Object.keys(SK)) {
    let least = [9, ''];
    attack(name, (m, s) => {
      if (Math.round(s / DT) % 6) return;
      const p = m.model.parts;
      for (const k of ['legL', 'legR', 'skirts', 'gut', 'cape', 'meat', 'elbowL', 'elbowR']) {
        const y = box(p[k]).min.y;
        if (y < least[0]) least = [y, `${k} at ${s.toFixed(2)}`];
      }
    }, { hp: name === 'gaze' ? 0.4 : 1 });
    assert.ok(least[0] > -0.3, `${name}: ${least[0].toFixed(3)} m, his ${least[1]}`);
  }
});

test('beaten, he sits down, his crown goes over his eye and off him, and he lies back', () => {
  for (const side of [1, -1]) {
    const m = king('chase');
    run(m, 0.5);
    const p = m.model.parts;
    const stood = at(p.hip).y;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(m, 0.95);
    assert.ok(at(p.hip).y < stood * 0.55, `he sits: ${at(p.hip).y} of ${stood}`);
    assert.ok(V(0, 1, 0).transformDirection(p.body.matrixWorld).y > 0.7, 'and is upright yet');
    assert.ok(at(p.legL).z < at(p.kneeL).z && at(p.legR).z < at(p.kneeR).z, 'his legs out in front of him');
    assert.ok(p.crown.position.y < 9 * 0.042, 'his crown is over his eye');
    run(m, 1.75);
    for (const k of ['head', 'body', 'hip']) assert.ok(at(p[k]).y < 3, `his ${k} is on the ground (${at(p[k]).y})`);
    assert.ok(at(p.crown).distanceTo(at(p.head)) > 3, 'the crown lies by itself');
    const low = box(m.obj).min.y;
    assert.ok(low > -0.3, `nothing of him goes into it: ${low}`);
    assert.ok(box(p.hand).max.y < 3.6, `the oak lies flat: ${box(p.hand).max.y}`);
    assert.equal(p.blaze.visible, false);
  }
});
