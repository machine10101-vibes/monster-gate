import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { CHIN, END, FOOTMAN_KIND } from '../src/entities/grand/mobs/footman.js';
import { FOOT_BONES, FOOT_U as U, SABRE, SALVER, TIPS } from '../src/entities/grand/footmanForm.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { strokesOf } from '../src/entities/serverAnim.js';

/** The Sangrave Footman's body (src/entities/grand/footmanForm.js) and how he moves (src/entities/grand/mobs/footman.js). */
const TYPE = 'palefootman';
const DT = 1 / 60;
const FLOOR = 2;
const real = Date.now;
let clock = 1798286000000;
test.beforeEach(() => { clock = 1798286000000; Date.now = () => clock; });
test.afterEach(() => { Date.now = real; });

const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const footman = (stateN = 1) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => FLOOR, zoneAt: () => null, onDock: () => false, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: FLOOR, z: 9 }, dead: false },
  };
  const m = new Monster(game, TYPE, 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, y: FLOOR, serverAuthoritative: true, serverId: 'sangrave_test_1', stateN });
};
/** One frame, going at `speed` and turning at `spin`. */
function frame(m, { speed = 0, spin = 0 } = {}) {
  clock += 1000 * DT;
  m.yaw += spin * DT;
  m.x += Math.sin(m.yaw) * speed * DT;
  m.z += Math.cos(m.yaw) * speed * DT;
  if (m.dead) m.deadAnim(DT);
  else { m.t += DT; m.hitT = Math.max(0, (m.hitT || 0) - DT); m.animate(DT, 9); }
  m.obj.updateMatrixWorld(true);
}
/** He is told that he is in `state`, and goes on so for `secs`: `each(seconds into it)`. */
function told(m, state, secs, each, how) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(secs / DT); i++) { frame(m, how); each?.(i * DT); }
}
const at = (g, x = 0, y = 0, z = 0) => g.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(U));
const way = (g, x, y, z) => new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld);
const point = (m) => at(m.model.parts.hand, 0, SABRE.point, -SABRE.back);
const box = (g) => new THREE.Box3().setFromObject(g, true);
/** How far from the middle of the underside of his salver the ends of his fingers are, and how far from level it is. */
const service = (m) => {
  const { salver, handL } = m.model.parts;
  return { off: at(handL, TIPS.up, -TIPS.along, 0).distanceTo(at(salver)), tilt: Math.acos(Math.min(1, way(salver, 0, 1, 0).y)) };
};
/** The blow `n` of side, lunge and overhead, from beginning to end: `seen(m, s)`, s seconds from where it lands. */
function blow(n, seen) {
  const m = footman();
  told(m, 'chase', 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 3) !== n) m.stateN++;
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55]]) told(m, state, secs, () => { s += DT; seen(m, s); });
  told(m, 'chase', 1);
  return m;
}
/** What he does by himself in `secs`: `seen(m, habit, how far into it)`, whenever he is wholly about one of them. */
function minding(secs, seen) {
  const m = footman();
  m.t = 0;
  m.applyServerAnimState('idle');
  const did = new Set();
  for (let i = 0; i < secs * 60; i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 3) continue;
    const n = FOOTMAN_KIND.habits.indexOf(m.fighting.one);
    if (n < 0 || m.fighting.habit < 0.95) continue;
    did.add(n);
    m.obj.updateMatrixWorld(true);
    seen(m, n, m.carriage.into);
  }
  assert.deepEqual([...did].sort(), [0, 1, 2, 3], 'he has been about all he does');
}

test('he is a tall man in livery with a salver on his fingers: a glass, a candle and a card, and it stands level', () => {
  const b = MONSTER_BUILDERS[TYPE]();
  b.root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'his wrists and ankles are his own');
  const p = b.parts;
  for (const k of ['salver', 'blood', 'flame', 'wig', 'bag', 'wick', 'jaw', 'tassel', 'skirts']) assert.ok(p[k], k);
  assert.ok(!p.wick.visible, 'nobody is to see his wick');
  assert.ok(box(p.wig).max.y > 2.1, 'he is tall');
  assert.ok(Math.abs(at(p.salver).x) > 0.25 && at(p.salver).x < 0, 'the salver is at his left');
  assert.ok(at(p.handL, TIPS.up, -TIPS.along, 0).distanceTo(at(p.salver)) < 0.03, 'on the ends of his fingers');
  assert.ok(way(p.salver, 0, 1, 0).y > 0.9999 && way(p.blood, 0, 1, 0).y > 0.9999);
  // The top of what is in the glass is where the glass is full to.
  assert.ok(Math.abs(at(p.blood).y - at(p.salver, 0, SALVER.full, 0).y) < 0.02);
  // Two of them have one carving between them, and each his own light.
  const o = MONSTER_BUILDERS[TYPE]();
  assert.ok(o.fire !== b.fire && o.mat !== b.mat);
});

test('whatever he does, the salver is on his fingers, and level', () => {
  const worst = { off: 0, tilt: 0 };
  const see = (m, what) => { const { off, tilt } = service(m); assert.ok(off < 0.09, `${what}: his fingers are ${off.toFixed(2)} m from it`); assert.ok(tilt < 0.03, `${what}: it tips by ${tilt.toFixed(3)}`); worst.off = Math.max(worst.off, off); worst.tilt = Math.max(worst.tilt, tilt); };
  for (const [state, how] of [['idle', {}], ['wander', { speed: 1.2 }], ['chase', { speed: 3.5 }], ['chase', { spin: 2.5 }]]) { const m = footman(); told(m, state, 2.5, () => see(m, `${state} ${JSON.stringify(how)}`), how); }
  for (const n of [0, 1, 2]) blow(n, (m, s) => see(m, `${FOOTMAN_KIND.plain[n]} at ${s.toFixed(2)}`));
  minding(260, (m, n, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
});

test('and it goes through neither his head nor his chest', () => {
  const head = new THREE.Vector3();
  const see = (m, what) => {
    const p = m.model.parts;
    head.copy(at(p.head, 0, 5.5, 0));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (const y of [0.5, 7]) {
        const v = at(p.salver, Math.sin(a) * SALVER.r * (y > 1 ? 0.5 : 1), y, Math.cos(a) * SALVER.r * (y > 1 ? 0.5 : 1));
        assert.ok(v.distanceTo(head) > 3.6 * U * m.baseScale, `${what}: ${(v.distanceTo(head) / U / m.baseScale).toFixed(1)} from the middle of his head`);
        const q = p.body.worldToLocal(v.clone()).divideScalar(U);
        assert.ok(q.y < 0 || q.y > 13 || Math.hypot(q.x / 5.4, q.z / 3.6) > 1, `${what}: in his chest at ${q.toArray().map((n) => n.toFixed(1))}`);
      }
    }
  };
  const m = footman();
  told(m, 'chase', 1, () => see(m, 'chase'), { speed: 3.5 });
  for (const n of [0, 1, 2]) blow(n, (q, s) => see(q, `${FOOTMAN_KIND.plain[n]} at ${s.toFixed(2)}`));
  minding(260, (q, n, u) => see(q, `habit ${n} at ${u.toFixed(2)}`));
});

test('a blow is the same for the windup and the strike, on every screen, and he has three', () => {
  assert.equal(strokesOf(TYPE), 3);
  assert.deepEqual(FOOTMAN_KIND.plain, ['side', 'lunge', 'overhead']);
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [footman(n), { type: TYPE, serverId: 'sangrave_test_1', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = strokeOf(here, 3);
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as the blow fell
    for (const m of [here, there]) assert.equal(strokeOf(m, 3), wound);
    seen.add(wound);
  }
  assert.equal(seen.size, 3);
});

test('he bows, and the cut comes up out of the bow', () => {
  let [bowed, low, high, across] = [0, 9, 0, [9, -9]];
  const stood = at((() => { const m = footman(); told(m, 'chase', 0.8); return m.model.parts.head; })()).y;
  blow(0, (m, s) => {
    const p = m.model.parts;
    if (s < -0.2) { bowed = Math.max(bowed, stood - at(p.head).y); low = Math.min(low, at(p.hand).y - FLOOR); }
    if (s > -0.2 && s < 0.12) { high = Math.max(high, point(m).y - FLOOR); const { x } = point(m); across = [Math.min(across[0], x), Math.max(across[1], x)]; }
  });
  assert.ok(bowed > 0.55, `his head goes down by ${bowed.toFixed(2)} m`);
  assert.ok(low < 1.2 && high > 3.4, `his hand is as low as ${low.toFixed(2)}, and the point goes up to ${high.toFixed(2)}`);
  assert.ok(across[1] - across[0] > 1.6, `${(across[1] - across[0]).toFixed(1)} m across`);
});

test('he goes down in a lunge as long as he is, his point straight at you and the salver up behind him', () => {
  let [far, near, straight, behind, up] = [-9, 9, 0, 9, 0];
  blow(1, (m, s) => {
    const p = m.model.parts;
    if (s < -0.1) near = Math.min(near, point(m).z);
    if (s > -0.02 && s < 0.2) { far = Math.max(far, point(m).z); straight = Math.max(straight, way(p.hand, 0, 1, 0).z); }
    if (s > 0.1 && s < 0.2) { behind = Math.min(behind, at(p.salver).z - at(p.body).z); up = Math.max(up, at(p.salver).y - at(p.body, ...FOOT_BONES.shoulder).y); }
  });
  assert.ok(far - near > 1.3 && far > 2.6, `his point goes ${(far - near).toFixed(1)} m, to ${far.toFixed(1)} m before him`);
  assert.ok(straight > 0.94, `${straight.toFixed(2)} straight`);
  assert.ok(behind < -0.4 && up > 0.2, `the salver is ${(-behind).toFixed(2)} m behind him and ${up.toFixed(2)} over his shoulder`);
});

test('he carves from over his head to the floor, and does not look', () => {
  let [top, low, looks] = [0, 9, 0];
  blow(2, (m, s) => {
    const y = Math.max(point(m).y, at(m.model.parts.hand).y) - FLOOR;
    if (s < -0.1) top = Math.max(top, y);
    if (s > 0 && s < 0.3) { low = Math.min(low, box(m.model.parts.hand).min.y - FLOOR); const f = way(m.model.parts.head, 0, 0, 1); looks = Math.max(looks, Math.abs(Math.atan2(f.x, f.z))); }
  });
  assert.ok(top > 3.3, `up to ${top.toFixed(1)}`);
  assert.ok(low < 0.75 && low > -0.1, `and down to ${low.toFixed(2)}`);
  assert.ok(looks > 0.35, `he looks away by ${looks.toFixed(2)}`);
});

test('left alone he bows to nobody, looks for himself in the sabre, has a look at the glass, and puts his chin back', () => {
  const best = { bow: 0, face: 9, flat: 0, nose: 9, sag: 0, shut: 9, hand: 9 };
  minding(260, (m, n, u) => {
    const p = m.model.parts;
    if (n === 0) best.bow = Math.max(best.bow, way(p.body, 0, 1, 0).z);
    // The blade before his eyes, and the flat of it to them.
    if (n === 1 && u > 0.3 && u < 0.6) { const eyes = at(p.head, 0, 4.7, 2.6); const v = p.hand.worldToLocal(eyes.clone()).divideScalar(U); if (v.y > SABRE.from && v.y < SABRE.point) { best.face = Math.min(best.face, Math.hypot(v.x, v.z)); best.flat = Math.max(best.flat, Math.abs(v.x) / Math.hypot(v.x, v.z)); } }
    if (n === 2 && u > 0.42 && u < 0.6) best.nose = Math.min(best.nose, at(p.head, 0, 3, 4.6).distanceTo(at(p.salver, SALVER.glass[0], SALVER.full, SALVER.glass[2])));
    if (n === 3) {
      if (u < CHIN.shut[0]) best.sag = Math.max(best.sag, p.jaw.rotation.x);
      if (u > CHIN.hand[1] && u < CHIN.shut[1]) best.hand = Math.min(best.hand, at(p.hand).distanceTo(at(p.jaw, 0, -2, 2.4)));
      if (u > CHIN.shut[1] + 0.03) best.shut = Math.min(best.shut, p.jaw.rotation.x);
    }
  });
  assert.ok(best.bow > 0.75, `he bows to ${best.bow.toFixed(2)}`);
  assert.ok(best.face < 14 && best.flat > 0.7, `the blade is ${best.face.toFixed(1)} from his eyes, ${best.flat.toFixed(2)} flat to them`);
  assert.ok(best.nose < 0.5, `his nose is ${best.nose.toFixed(2)} m from the glass`);
  assert.ok(best.sag > 0.35 && best.shut < 0.1 && best.hand < 0.36, `his chin goes down ${best.sag.toFixed(2)}, and up to ${best.shut.toFixed(2)}, with his hand ${best.hand.toFixed(2)} m from it`);
});

test('struck, his wig jumps and the salver tips, and he has it level again', () => {
  const m = footman();
  told(m, 'chase', 1);
  const p = m.model.parts;
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let [wig, tilt, wet] = [0, 0, 0];
  told(m, 'chase', 0.5, () => { wig = Math.max(wig, p.wig.position.y / U); tilt = Math.max(tilt, service(m).tilt); wet = Math.max(wet, Math.abs(p.blood.rotation.x)); });
  assert.ok(wig > 0.7 && tilt > 0.08 && tilt < 0.45 && wet > 0.05, `wig ${wig.toFixed(1)}, salver ${tilt.toFixed(2)}, glass ${wet.toFixed(2)}`);
  told(m, 'chase', 1.2);
  assert.ok(p.wig.position.y / U < 0.1 && service(m).tilt < 0.02 && Math.abs(p.blood.rotation.x) < 0.08);
});

test('struck down he puts the salver on the floor first, and nothing is spilt; then he lies down, and goes out', () => {
  for (const side of [1, -1]) {
    const m = footman();
    told(m, 'chase', 1);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });
    const p = m.model.parts;
    let least = 9;
    let deep = '';
    let tilt = 0;
    let stands = null;
    let stirs = 0;
    const seen = {};
    for (let i = 1; i <= 60 * 3.2; i++) {
      frame(m);
      const u = i * DT;
      tilt = Math.max(tilt, service(m).tilt);
      if (u > END.down + 0.1) { stands ??= at(p.salver); stirs = Math.max(stirs, at(p.salver).distanceTo(stands)); }
      if (u > 0.4 && u < 0.5) seen.lit = p.wick.visible;
      if (Math.abs(u - 1.2) < DT / 2) seen.up = way(p.body, 0, 1, 0).y;
      if (Math.abs(u - 2.65) < DT / 2) Object.assign(seen, { out: p.wick.visible, eyes: m.model.fire.color.r, candle: p.flame.scale.x });
      if (i % 4 === 0) for (const k of ['hand', 'head', 'armL', 'armR', 'legL', 'legR', 'wig', 'salver', 'skirts']) { const y = box(p[k]).min.y - FLOOR; if (y < least) [least, deep] = [y, `${k} at ${u.toFixed(2)}`]; }
    }
    assert.ok(seen.lit, 'his wig is off, and his wick is alight');
    assert.ok(seen.up > 0.8, 'he is up till it is down');
    assert.ok(tilt < 0.06, `not a drop: it tips by ${tilt.toFixed(3)}`);
    assert.ok(Math.abs(stands.y - FLOOR) < 0.05 && stirs < 1e-6, `it stands at ${(stands.y - FLOOR).toFixed(2)}, and is not kicked over`);
    assert.ok(least > -0.12, `${deep}: ${least.toFixed(2)}`);
    assert.ok(Math.abs(way(p.body, 0, 1, 0).y) < 0.25 && way(p.body, 0, 0, 1).y > 0.8, 'he lies on his back');
    for (const k of ['kneeL', 'footL', 'kneeR', 'footR']) assert.ok(p.salver.worldToLocal(at(p[k])).setY(0).length() / U > SALVER.r, `${k} is clear of it`);
    assert.ok(box(p.wig).min.y - FLOOR < 0.08 && at(p.wig).distanceTo(at(p.head)) > 0.6, 'his wig is on the floor');
    assert.ok(!seen.out && seen.eyes < 0.05 && seen.candle > 0.5, 'he is out, and the candle is still burning');
    assert.ok(p.flame.scale.x < 0.01, 'and then that is');
  }
});

test('however the last blow had him leaning, and on uneven ground, the salver stands flat on the floor under it', () => {
  for (const [x, z] of [[0.13, 0.1], [-0.2, -0.12]]) {
    const m = footman();
    const slope = (px, pz) => FLOOR - 0.05 * px + 0.03 * pz;
    m.game.world.heightAt = slope;
    told(m, 'chase', 1);
    m.model.root.rotation.set(x, 0, z);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1], keepBody: true });
    for (let i = 0; i < 24; i++) { clock += 50; m.deadAnim(0.05); m.obj.updateMatrixWorld(true); }
    const { salver } = m.model.parts;
    const v = at(salver);
    const over = v.y - slope(v.x, v.z);
    assert.ok(way(salver, 0, 1, 0).y > 0.9999, 'flat');
    assert.ok(over > 0.02 && over < 0.05, `${over.toFixed(3)} m over the ground`);
  }
});
