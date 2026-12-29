import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { DRAWN, END, FALLS, FILLS, MAID_KIND, WIPED } from '../src/entities/grand/mobs/handmaid.js';
import { BASIN, EWER, MAID_BONES, MAID_U as U, TIPS } from '../src/entities/grand/handmaidForm.js';
import { noteBlow, strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { strokesOf } from '../src/entities/serverAnim.js';

/** The Crimson Handmaid's body (src/entities/grand/handmaidForm.js) and how she moves (src/entities/grand/mobs/handmaid.js). */
const TYPE = 'redhandmaid';
const DT = 1 / 60;
const FLOOR = 2;
const real = Date.now;
let clock = 1798286000000;
test.beforeEach(() => { clock = 1798286000000; Date.now = () => clock; });
test.afterEach(() => { Date.now = real; });

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const maid = (stateN = 1, spawnProjectile = () => {}) => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile, screenOf: () => [0, 0, false],
    world: { heightAt: () => FLOOR, zoneAt: () => null, onDock: () => false, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: FLOOR, z: 9 }, dead: false },
  };
  const m = new Monster(game, TYPE, 0, 0);
  return Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, y: FLOOR, serverAuthoritative: true, serverId: 'sangrave_test_2', stateN });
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
/** She is told that she is in `state`, and goes on so for `secs`: `each(seconds into it)`. */
function told(m, state, secs, each, how) {
  m.stateN++;
  m.applyServerAnimState(state);
  for (let i = 0; i < Math.round(secs / DT); i++) { frame(m, how); each?.(i * DT); }
}
const at = (g, x = 0, y = 0, z = 0) => g.localToWorld(V(x, y, z).multiplyScalar(U));
const way = (g, x, y, z) => V(x, y, z).transformDirection(g.matrixWorld);
const box = (g) => new THREE.Box3().setFromObject(g, true);
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const leans = (g) => Math.acos(Math.min(1, way(g, 0, 1, 0).y));
/** How far her hands are from what they hold: the ends of her fingers from under the basin, and her fist from the ewer's handle. */
const hold = (m) => {
  const { basin, ewer, handL, handR } = m.model.parts;
  return { basin: at(handL, TIPS.up, -TIPS.along, 0).distanceTo(at(basin)), ewer: at(handR).distanceTo(at(ewer)), tilt: leans(basin) };
};
/** Each of what falls, flies or runs: where it is, and how big. */
const M = new THREE.Matrix4();
const beads = (m) => { const o = m.model.beads[0]; return Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, M); return { at: V().setFromMatrixPosition(M).applyMatrix4(o.matrixWorld), big: V().setFromMatrixColumn(M, 0).length(), long: V().setFromMatrixColumn(M, 1).length() }; }).filter((q) => q.big > 0.01); };
/** One of her two throws from beginning to end: `seen(m, s)`, s seconds from where it goes. */
function shot(n, seen, spawn) {
  const m = maid(1, spawn);
  told(m, 'chase', 0.8);
  while (strokeOf({ ...m, blow: { n: m.stateN + 1 } }, 2) !== n) m.stateN++;
  let s = -0.55;
  for (const [state, secs] of [['windup', 0.55], ['attack', 0.35], ['recover', 0.55], ['chase', 1.6]]) told(m, state, secs, () => { s += DT; seen(m, s); });
  return m;
}
/** What she does by herself in `secs`: `seen(m, habit, how far into it)`, whenever she is wholly about one of them. */
function minding(secs, seen) {
  const m = maid();
  m.t = 0;
  m.applyServerAnimState('idle');
  const did = new Set();
  for (let i = 0; i < secs * 60; i++) {
    clock += 1000 * DT;
    m.t += DT;
    m.animate(DT, 9);
    if (i % 2) continue;
    const n = MAID_KIND.habits.indexOf(m.fighting.one);
    if (n < 0 || m.fighting.habit < 0.95) continue;
    did.add(n);
    m.obj.updateMatrixWorld(true);
    seen(m, n, m.carriage.into);
  }
  assert.deepEqual([...did].sort(), [0, 1, 2, 3], 'she has been about all she does');
}
/** All that she can be about but dying: `see(m, what)`. */
function always(see, still = () => {}) {
  for (const [state, how] of [['idle', {}], ['wander', { speed: 1.2 }], ['chase', { speed: 3.1 }], ['chase', { spin: 2.5 }]]) { const m = maid(); told(m, state, 2.5, () => see(m, `${state} ${JSON.stringify(how)}`), how); }
  for (const n of [0, 1]) shot(n, (m, s) => see(m, `${MAID_KIND.shots[n]} at ${s.toFixed(2)}`, n, s));
  minding(300, (m, n, u) => { see(m, `habit ${n} at ${u.toFixed(2)}`); still(m, n, u); });
}

test('she is a maid with lace over her eyes, a basin on her fingers, an ewer in her fist and a towel on her arm', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  a.root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'her wrists and ankles are her own');
  const p = a.parts;
  for (const k of ['cap', 'lappetL', 'lappetR', 'towel', 'rag', 'basin', 'bath', 'ewer', 'pool', 'skirts', 'gun']) assert.ok(p[k], k);
  assert.ok(!p.pool.visible && !p.rag.visible && !p.openR.visible && p.fistR.visible, 'nothing is spilt');
  assert.ok(at(p.basin).x < -0.1 && at(p.ewer).x > 0.2, 'the basin at her left and the ewer at her right');
  assert.ok(way(p.basin, 0, 1, 0).y > 0.9999 && Math.abs(at(p.bath).y - at(p.basin, 0, BASIN.full, 0).y) < 1e-6, 'level and full');
  assert.ok(at(p.handL, TIPS.up, -TIPS.along, 0).distanceTo(at(p.basin)) < 0.03 && at(p.handR).distanceTo(at(p.ewer)) < 0.03);
  assert.ok(box(p.skirts).min.y > -0.02 && box(p.skirts).min.y < 0.06, 'her skirts are to the floor');
  assert.equal(meshes(p.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(a.fire !== b.fire && a.mat !== b.mat, 'and each has her own light');
});

test('whatever she does, what she carries is in her hands, and the basin level but when she flings it', () => {
  const worst = { basin: [0], ewer: [0], tilt: [0] };
  const worse = (k, v, what) => { if (v > worst[k][0]) worst[k] = [v, what]; };
  always((m, what, n, s) => {
    const h = hold(m);
    worse('basin', h.basin, what);
    if (m.model.parts.fistR.visible && !(m.tub.free > 0)) worse('ewer', h.ewer, what);
    if (!(n === 0 && s > -0.55 && s < 0.9)) worse('tilt', h.tilt, what);
  });
  assert.ok(worst.basin[0] < 0.03, `her fingers are ${worst.basin} from it`);
  assert.ok(worst.ewer[0] < 0.04, `her fist is ${worst.ewer} from it`);
  assert.ok(worst.tilt[0] < 0.05, `it tips by ${worst.tilt}`);
});

test('and none of it goes through her, nor through the rest of it', () => {
  const worst = { head: [9], chest: [9], ewer: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const ring = Array.from({ length: 12 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)]);
  always((m, what) => {
    const p = m.model.parts;
    const size = U * m.baseScale;
    const head = at(p.head, 0, 5.5, 0);
    const see = (v, k) => {
      least('head', v.distanceTo(head) / size, `${what} ${k}`);
      const q = p.body.worldToLocal(v.clone()).divideScalar(U);
      least('chest', q.y < 0 || q.y > 12 ? 9 : Math.hypot(q.x / 4.6, q.z / 3.2), `${what} ${k} ${q.toArray().map((n) => n.toFixed(1))}`);
    };
    for (const [x, z] of ring) {
      see(at(p.basin, x * BASIN.r, BASIN.brim, z * BASIN.r), 'basin');
      for (const [y, r] of [[-1, 3.6], [EWER.foot, 1.8]]) see(at(p.ewer, x * r, y, EWER.mid + z * r), 'ewer');
    }
    // The body of the ewer against the bowl of the basin, but when it stands in it.
    if (!(m.tub.stands > 0)) for (const [x, z] of ring) {
      const v = p.basin.worldToLocal(at(p.ewer, x * 3.6, -1, EWER.mid + z * 3.6)).divideScalar(U);
      least('ewer', v.y > BASIN.brim || v.y < -1 ? 99 : Math.hypot(v.x, v.z) - BASIN.r, `${what} ${v.toArray().map((n) => n.toFixed(1))}`);
    }
  });
  assert.ok(worst.head[0] > 5, `${worst.head} from the middle of her head`);
  assert.ok(worst.chest[0] > 0.85, `in her chest: ${worst.chest}`);
  assert.ok(worst.ewer[0] > 0.6, `the ewer is ${worst.ewer} from the bowl of it`);
});

test('a throw is the same for the windup and the strike, on every screen, and she has two', () => {
  assert.equal(strokesOf(TYPE), 1);
  assert.deepEqual(MAID_KIND.shots, ['flings', 'slings']);
  const seen = new Set();
  for (let n = 1; n < 60; n++) {
    const [here, there] = [maid(n), { type: TYPE, serverId: 'sangrave_test_2', serverAuthoritative: true, stateN: n + 1 }];
    noteBlow(here, 'windup');
    const wound = strokeOf(here, 2);
    here.stateN++;
    noteBlow(here, 'attack');
    noteBlow(there, 'attack'); // one that came into sight as it went
    for (const m of [here, there]) assert.equal(strokeOf(m, 2), wound);
    seen.add(wound);
  }
  assert.equal(seen.size, 2);
});

test('you have the whole basin of it, and she fills it again from as high as she can reach', () => {
  let [back, out, tips, empty, high, runs, ends] = [9, -9, 0, 9, 0, 0, 9];
  let flown = 0;
  const level = (m) => m.model.parts.bath.position.y / U;
  shot(0, (m, s) => {
    const p = m.model.parts;
    if (s < 0) back = Math.min(back, at(p.basin).z);
    if (s > 0 && s < 0.25) { out = Math.max(out, at(p.basin).z); tips = Math.max(tips, way(p.basin, 0, 1, 0).z); flown = Math.max(flown, ...beads(m).map((q) => q.at.z)); }
    if (s > 0.2 && s < FILLS.up[0]) empty = Math.min(empty, level(m));
    if (s > FILLS.runs[0] + 0.3 && s < FILLS.runs[1] - 0.05) {
      // It is one stream, from the lip of the ewer to what is in the basin.
      const S = beads(m).filter((q) => q.long > 0.03);
      const [top, low] = [Math.max(...S.map((q) => q.at.y)), Math.min(...S.map((q) => q.at.y))];
      high = Math.max(high, top - low);
      runs = Math.max(runs, Math.abs(top - at(p.ewer, ...EWER.lip).y), Math.abs(low - at(p.bath).y));
    }
    if (s > 2) ends = Math.min(ends, level(m));
  });
  assert.ok(back < 0.1 && out > 0.85 && tips > 0.9, `from ${back.toFixed(2)} m to ${out.toFixed(2)} m before her, tipped out by ${tips.toFixed(2)}`);
  assert.ok(flown > 2.2, `what was in it flies ${flown.toFixed(1)} m`);
  assert.ok(empty < 1.5 && Math.abs(ends - BASIN.full) < 1e-6, `there is ${empty.toFixed(2)} left in it, and then ${ends.toFixed(2)}`);
  assert.ok(high > 0.6 && runs < 0.13, `it falls ${high.toFixed(2)} m, and its ends are ${runs.toFixed(2)} m from where they are to be`);
});

test('or she slings it out of the ewer, over her shoulder, at the end of her arm', () => {
  let [top, out, tips, flown, level] = [0, -9, 9, 0, 9];
  shot(1, (m, s) => {
    const p = m.model.parts;
    if (s < 0) top = Math.max(top, at(p.handR).y - at(p.head).y);
    if (s > 0 && s < 0.25) { out = Math.max(out, at(p.handR).z - at(p.body, 0, 11, 0).z); tips = Math.min(tips, way(p.ewer, 0, 1, 0).y); flown = Math.max(flown, ...beads(m).map((q) => q.at.z)); }
    level = Math.min(level, p.bath.position.y / U);
  });
  assert.ok(top > 0.4, `her hand is ${top.toFixed(2)} m over her chin`);
  assert.ok(out > 0.5 && tips < 0.3, `it is ${out.toFixed(2)} m before her shoulders, and lies over to ${tips.toFixed(2)}`);
  assert.ok(flown > 2.6 && level === BASIN.full, `it flies ${flown.toFixed(1)} m, and there is ${level} in the basin`);
});

test('what she throws leaves from where it was: the brim of the basin, or the lip of the ewer', () => {
  for (const n of [0, 1]) {
    let gun = null;
    shot(n, (m, s) => { if (s > 0.03 && !gun) { const p = m.model.parts; gun = Math.min(at(p.gun).distanceTo(at(p.basin, 0, BASIN.brim, 3)), 9); if (n) gun = at(p.gun).distanceTo(at(p.ewer, ...EWER.lip)); } });
    assert.ok(gun < 0.12, `${MAID_KIND.shots[n]}: ${gun.toFixed(2)} m`);
  }
});

test('left alone she draws the bath and tries it with her elbow; curtsies; cannot get her hand clean; and catches the drop', () => {
  const best = { high: 0, elbow: 9, under: 9, dip: 9, stood: 9, apron: 9, shown: 9, caught: 9, looks: 9, fell: 0 };
  const stands = (() => { const m = maid(); told(m, 'idle', 1); return at(m.model.parts.head).y - FLOOR; })();
  minding(300, (m, n, u) => {
    const p = m.model.parts;
    if (n === 0 && u > DRAWN.pours[0] + 0.08 && u < DRAWN.pours[1]) best.high = Math.max(best.high, at(p.ewer, ...EWER.lip).y - at(p.bath).y);
    if (n === 0 && u > DRAWN.dips[0] + 0.02 && u < DRAWN.dips[1] - 0.02) { const v = p.basin.worldToLocal(at(p.elbowR)).divideScalar(U); best.elbow = Math.min(best.elbow, Math.hypot(v.x, v.z)); best.under = Math.min(best.under, v.y - BASIN.full); }
    if (n === 1) best.dip = Math.min(best.dip, at(p.head).y - FLOOR);
    if (n === 2 && u > WIPED.stands[1] + 0.01 && u < WIPED.takes[0] - 0.01) { const v = p.basin.worldToLocal(at(p.ewer, 0, EWER.foot, EWER.mid)).divideScalar(U); best.stood = Math.min(best.stood, 3 - Math.hypot(v.x, v.z), 1.2 - Math.abs(v.y - BASIN.floor)); }
    if (n === 2 && u > WIPED.wipes[0] && u < WIPED.wipes[1]) best.apron = Math.min(best.apron, at(p.handR, 0, -2, 0).distanceTo(at(p.skirts, 3, -6, 7)));
    if (n === 2 && u > WIPED.shows[1] && u < WIPED.done[0]) best.shown = Math.min(best.shown, at(p.handR, 0, -4, 0).distanceTo(at(p.head, 0, 5, 5)));
    if (n === 3 && u > FALLS.goes && u < FALLS.goes + FALLS.far) for (const q of beads(m)) {
      const v = p.basin.worldToLocal(q.at.clone()).divideScalar(U);
      best.fell = Math.max(best.fell, v.y);
      if (v.y < 6) best.caught = Math.min(best.caught, Math.hypot(v.x, v.z));
      const f = way(p.head, 0, 0, 1);
      const d = q.at.clone().sub(at(p.head, 0, 5, 0)).normalize();
      best.looks = Math.min(best.looks, f.angleTo(d));
    }
  });
  assert.ok(best.high > 0.65, `she pours from ${best.high.toFixed(2)} m over it`);
  assert.ok(best.elbow < 0.5 && best.under < 0.8, `her elbow is ${best.elbow.toFixed(1)} from the middle, ${best.under.toFixed(1)} over the top of it`);
  assert.ok(stands - best.dip > 0.25, `she goes down ${(stands - best.dip).toFixed(2)} m`);
  assert.ok(best.stood > 0.9, 'the ewer stands on the bottom of it, in the middle');
  assert.ok(best.apron < 0.2 && best.shown < 0.4, `her hand is ${best.apron.toFixed(2)} m from her apron, and then ${best.shown.toFixed(2)} from her face`);
  assert.ok(best.fell > 8 && best.caught < BASIN.r - 2, `it falls ${best.fell.toFixed(1)}, to ${best.caught.toFixed(1)} from the middle of it`);
  assert.ok(best.looks > 0.45, `and she looks ${best.looks.toFixed(2)} away from it`);
});

test('struck, it slops over the brim, and she has it level again', () => {
  const m = maid();
  told(m, 'chase', 1);
  Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } });
  let [tilt, slops, swings] = [0, 0, 0];
  told(m, 'chase', 0.5, () => { tilt = Math.max(tilt, hold(m).tilt); slops = Math.max(slops, beads(m).length); swings = Math.max(swings, leans(m.model.parts.ewer)); });
  assert.ok(tilt > 0.15 && tilt < 0.45 && slops > 8 && swings > 0.25, `the basin tips ${tilt.toFixed(2)}, the ewer ${swings.toFixed(2)}, and ${slops} drops of it are out`);
  told(m, 'chase', 1.4);
  assert.ok(hold(m).tilt < 0.03 && !beads(m).length);
});

test('struck down she drops the lot, and is on her knees with the towel until she stops', () => {
  for (const side of [1, -1]) {
    const m = maid();
    told(m, 'chase', 1);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });
    const p = m.model.parts;
    let [least, deep] = [9, ''];
    const went = [];
    const seen = {};
    for (let i = 1; i <= 60 * 4.6; i++) {
      frame(m);
      const u = i * DT;
      if (Math.abs(u - 1.3) < DT / 2) Object.assign(seen, { up: way(p.body, 0, 1, 0).y, knees: Math.max(at(p.kneeL).y, at(p.kneeR).y) - FLOOR, wide: box(p.pool).getSize(V()).x, basin: at(p.basin), ewer: at(p.ewer) });
      if (u > END.wipes + 0.1 && u < END.lies[0]) { went.push(at(p.rag).x); seen.hands = Math.max(seen.hands || 0, at(p.handL, 0, -2, 0).distanceTo(at(p.rag)), at(p.handR, 0, -2, 0).distanceTo(at(p.rag))); }
      if (i % 4 === 0) for (const k of ['handR', 'handL', 'head', 'armL', 'armR', 'legL', 'legR', 'ewer', 'basin', 'skirts', 'pool', 'rag']) { if (!p[k].visible) continue; const y = box(p[k]).min.y - FLOOR; if (y < least) [least, deep] = [y, `${k} at ${u.toFixed(2)}`]; }
    }
    const strokes = went.filter((x, i) => i > 0 && i < went.length - 1 && (went[i + 1] - x) * (x - went[i - 1]) < 0).length;
    const end = { body: way(p.body, 0, 1, 0).y, head: at(p.head, 0, 5, 0).y - FLOOR, wide: box(p.pool).getSize(V()).x, flat: box(p.pool).max.y - FLOOR, basin: box(p.basin).max.y - FLOOR, ewer: box(p.ewer).max.y - FLOOR, stirs: at(p.basin).distanceTo(seen.basin) + at(p.ewer).distanceTo(seen.ewer) };
    assert.ok(least > -0.12, `${deep}: ${least.toFixed(2)}`);
    assert.ok(seen.knees < 0.12 && seen.up > 0.2, `she is on her knees, ${seen.knees.toFixed(2)} m, and up, ${seen.up.toFixed(2)}`);
    assert.ok(seen.hands < 0.2, `with both her hands to the towel, ${seen.hands.toFixed(2)} m`);
    assert.ok(strokes >= 4 && Math.max(...went) - Math.min(...went) > 0.45, `${strokes} times she wipes it, ${(Math.max(...went) - Math.min(...went)).toFixed(2)} m across`);
    assert.ok(end.wide > 1.4 && end.wide > seen.wide * 1.2 && end.flat < 0.08, `and there is more of it all the while: ${seen.wide.toFixed(1)} m, ${end.wide.toFixed(1)} m`);
    assert.ok(end.body < -0.1 && end.head < 0.65, `she is down over it, ${end.head.toFixed(2)} m`);
    assert.ok(end.basin < 0.3 && end.ewer < 0.6 && end.stirs < 0.06, 'the basin and the ewer lie where they fell');
  }
});

test('however the last blow had her leaning, and on uneven ground, what she spilt lies flat on the floor', () => {
  for (const [x, z] of [[0.13, 0.1], [-0.2, -0.12]]) {
    const m = maid();
    const slope = (px, pz) => FLOOR - 0.05 * px + 0.03 * pz;
    m.game.world.heightAt = slope;
    told(m, 'chase', 1);
    m.model.root.rotation.set(x, 0, z);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1], keepBody: true });
    for (let i = 0; i < 40; i++) { clock += 50; m.deadAnim(0.05); m.obj.updateMatrixWorld(true); }
    const { pool } = m.model.parts;
    const v = at(pool);
    const over = v.y - slope(v.x, v.z);
    const lies = way(pool, 0, 1, 0).angleTo(V(0.05, 1, -0.03));
    assert.ok(over > 0.02 && over < 0.04 && lies < 0.01, `${over.toFixed(3)} m over the ground, ${lies.toFixed(3)} off the way it slopes`);
  }
});
