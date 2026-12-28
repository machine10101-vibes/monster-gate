import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { MONSTERS } from '../src/data/catalog.js';
import { strokeOf } from '../src/entities/blow.js';
import { HALBERD, THRALL_U as U } from '../src/entities/courtThrallForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const TYPE = 'courtthrall';
const DT = 1 / 60;
// His candle burns by World 1's clock: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** What the effects are told to throw up: every spark as [x, y, z, colour], every burst whole. */
const hears = () => {
  const seen = { emit: [], burst: [] };
  const fx = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'emit') seen.emit.push([a[0], a[1], a[2], a[6]]); if (k === 'burst') seen.burst.push(a); return { mesh: new THREE.Object3D() }; }) });
  return { seen, fx };
};
/** A Thrall as World 1 drives him, with nothing round him but flat ground and a hunter. */
function thrall(state = 'idle', { fx = quiet(), id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYPE, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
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
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const at = (o) => o.getWorldPosition(V());
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const on = (o, x, y, z) => o.localToWorld(V(x, y, z).multiplyScalar(U));
/** A place on the halberd: `y` up it and `z` toward the edge, in his own units. The point, unless it is said. */
const blade = (m, y = HALBERD.point, z = 0) => on(m.model.parts.hand, 0, y, z);
/** The number of one of his blows in a row of them, and that blow from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(kind, seen, { wind = 0.62, ...more } = {}) {
  let n = 2;
  while (strokeOf({ type: TYPE, serverId: 'm1', blow: { n } }, strokesOf(TYPE)) !== kind) n++;
  const m = thrall('chase', more);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(TYPE, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: each });
  return m;
}
/** The least and the most of one of `x`, `y`, `z` between two moments of [s, place] pairs. */
const span = (all, from, to, k) => {
  const seen = all.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]);
  return [Math.min(...seen), Math.max(...seen)];
};
const kill = (m, side = 1) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
/** How far he is into the habit `n`, or -1 when he is in another or none. */
const into = (m, n) => (m.fighting?.one === m.model.kind.habits[n] && m.fighting.habit > 0.95 ? 1 : -1);

test('a suit of black plate with a candle on its helm and a face of wax behind the bars', () => {
  const [a, b] = [MONSTER_BUILDERS[TYPE](), MONSTER_BUILDERS[TYPE]()];
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 62000 && tris < 76000, `${tris} triangles`);
  for (const k of ['skirts', 'visor', 'candle', 'light', 'sash', 'ribbon', 'capL', 'capR', 'tasL', 'tasR']) assert.ok(a.parts[k], k);
  assert.equal(meshes(a.parts.body)[0].geometry, meshes(b.parts.body)[0].geometry, 'they share the carving');
  assert.ok(a.fire !== b.fire && !JOINT_TYPES.includes(TYPE));
  // His eyes and the flame are lit, and nothing else on him.
  const lit = meshes(a.root).filter((o) => o.material === a.fire);
  const head = new Set(meshes(a.parts.head));
  assert.ok(lit.length >= 2 && lit.every((o) => head.has(o)), `${lit.length} lit`);
  const m = thrall();
  run(m, 0.5);
  const top = boxOf(m.model.parts.candle).max.y;
  assert.ok(top > 3.7 && top < 4.4, `the candle burns ${top} m up`);
  assert.match(MONSTERS.find((o) => o.id === TYPE).desc, /candle alight on the crown/);
});

test('at his post the halberd stands on its butt; on his round it is on his shoulder; for a hunter it comes down into both hands', () => {
  const held = (state, speed) => {
    const m = thrall(state);
    run(m, 2, { speed });
    const p = m.model.parts;
    const G = { up: 0, butt: -9, low: 9, left: 0, z: 0, n: 0 };
    run(m, 2.6, { speed, seen: () => {
      G.up += way(p.hand, 0, 1, 0).y;
      const foot = boxOf(p.hand).min.y - m.y;
      G.butt = Math.max(G.butt, foot);
      G.low = Math.min(G.low, foot);
      G.z += blade(m).z - at(p.head).z;
      // How far his other fist is from the haft.
      const [q, d] = [on(p.handL, 0.8, -2.6, 0), way(p.hand, 0, 1, 0)];
      const w = q.sub(at(p.hand));
      G.left += w.addScaledVector(d, -w.dot(d)).length();
      G.n++;
    } });
    for (const k of ['up', 'left', 'z']) G[k] /= G.n;
    return G;
  };
  const [post, round, hunt] = [held('idle', 0), held('wander', 1.1), held('chase', 2.6)];
  assert.ok(post.up > 0.99 && Math.abs(post.butt) < 0.06 && Math.abs(post.low) < 0.03, JSON.stringify(post));
  assert.ok(round.z < -0.4 && round.low > 0.3 && round.left > 0.5, JSON.stringify(round));
  assert.ok(hunt.z > 0.8 && hunt.low > 0.2 && hunt.left < 0.2, JSON.stringify(hunt));
});

test('roused, he stands with both feet flat on the floor and a stride apart', () => {
  const m = thrall('chase');
  run(m, 2);
  const p = m.model.parts;
  let [tilt, high] = [0, 0];
  run(m, 2, { seen: () => { for (const f of [p.footL, p.footR]) [tilt, high] = [Math.max(tilt, Math.abs(way(f, 0, 0, 1).y)), Math.max(high, Math.abs(boxOf(f).min.y - m.y))]; } });
  assert.ok(tilt < 0.05 && high < 0.03, `tipped ${tilt}, ${high} m off it`);
  assert.ok(at(p.footL).z - at(p.footR).z > 0.45, `${at(p.footL).z - at(p.footR).z} m apart`);
});

test('he brings it round the whole width of the hall, flat, at the height of a hunter', () => {
  assert.equal(strokesOf(TYPE), 2);
  const [tip, flat, feet] = [[], [], [[], []]];
  let low = 9;
  blow(0, (m, s) => {
    const p = m.model.parts;
    tip.push([s, blade(m)]);
    flat.push([s, way(p.hand, 1, 0, 0)]);
    [p.footL, p.footR].forEach((f, i) => feet[i].push([s, at(f)]));
    if (Math.abs(s) < 0.12) low = Math.min(low, boxOf(p.hand).min.y - m.y);
  });
  assert.ok(span(tip, -0.32, -0.16, 'x')[1] > 2.2 && span(tip, 0.02, 0.2, 'x')[0] < -2.2, `from ${span(tip, -0.32, -0.16, 'x')} to ${span(tip, 0.02, 0.2, 'x')}`);
  assert.ok(span(tip, -0.08, 0.08, 'z')[1] > 3.4, `out to ${span(tip, -0.08, 0.08, 'z')}`);
  const y = span(tip, -0.05, 0.08, 'y');
  assert.ok(y[0] > 0.8 && y[1] < 1.9 && low > 0.4, `at ${y} m, the lowest of it ${low}`);
  assert.ok(Math.abs(span(flat, -0.05, 0.08, 'y')[0]) > 0.8, `and flat: ${span(flat, -0.05, 0.08, 'y')}`);
});

test('or up over the flame and down, till the blade is in the floor', () => {
  const { seen, fx } = hears();
  const [tip, neck] = [[], []];
  let [bite, near] = [9, 9];
  blow(1, (m, s) => {
    const p = m.model.parts;
    tip.push([s, blade(m)]);
    neck.push([s, at(p.head)]);
    if (s > 0.02) bite = Math.min(bite, boxOf(p.hand).min.y - m.y);
    // The haft does not go through the candle.
    const [c, a, d] = [at(p.light), at(p.hand), way(p.hand, 0, 1, 0)];
    const w = c.sub(a);
    near = Math.min(near, w.addScaledVector(d, -w.dot(d)).length());
  }, { fx });
  assert.ok(span(tip, -0.32, -0.16, 'y')[1] > 4.4 && span(tip, 0.05, 0.25, 'z')[0] > 3, `over his head and down before him: ${span(tip, -0.32, -0.16, 'y')} ${span(tip, 0.05, 0.25, 'z')}`);
  assert.ok(bite > -0.25 && bite < 0.1, `to ${bite} m of the floor`);
  assert.ok(near > 0.12, `the haft goes by ${near} m from the flame`);
  assert.ok(span(neck, 0.1, 0.25, 'y')[1] < span(neck, -0.36, -0.26, 'y')[0] - 0.35, `and he goes down with it: ${span(neck, 0.1, 0.25, 'y')}`);
  assert.equal(seen.burst.filter((b) => b[1] < 0.5 && b[2] > 2.5).length, 1, 'the floor jumps there once');
});

test('left alone he looks for the sun, pinches his wick, drags a stuck elbow loose and presses his sash', () => {
  const m = thrall('idle');
  const p = m.model.parts;
  const did = [0, 0, 0, 0];
  const G = { open: 0, shut: 0, rim: 9, dim: 9, tall: 0, wick: 9, give: [], sash: 9, knock: 0, stray: 0 };
  run(m, 210, { seen: () => {
    const n = [0, 1, 2, 3].find((k) => into(m, k) > 0);
    if (!(m.fighting.habit > 0.01)) G.stray = Math.max(G.stray, -p.visor.rotation.x);
    if (n === undefined) return;
    did[n]++;
    const hand = on(p.handL, 0, -3, 0.6);
    if (n === 0) {
      G.open = Math.min(G.open, p.visor.rotation.x);
      if (p.visor.rotation.x < -1.1) G.rim = Math.min(G.rim, hand.distanceTo(on(p.visor, -2.6, -4.6, 6.6)));
    }
    if (n === 1) {
      G.dim = Math.min(G.dim, p.light.scale.y);
      G.tall = Math.max(G.tall, p.light.scale.y);
      if (p.light.scale.y < 0.4) G.wick = Math.min(G.wick, hand.distanceTo(on(p.candle, 0, 6, 0)));
    }
    if (n === 2) G.give.push(p.elbowL.rotation.x);
    if (n === 3) G.sash = Math.min(G.sash, on(p.body, 0, 7, 7).distanceTo(hand));
    if (n === 3) G.knock = Math.max(G.knock, boxOf(p.hand).min.y - m.y);
  } });
  assert.ok(did.every((n) => n > 60), `${did} frames of each`);
  assert.ok(G.open < -1.1 && G.rim < 0.4 && G.stray < 0.05, `the visor goes up ${G.open}, his hand ${G.rim} m from its rim, and stays shut otherwise: ${G.stray}`);
  assert.ok(G.dim < 0.36 && G.tall > 1.3 && G.wick < 0.35, `the flame goes down to ${G.dim} and up to ${G.tall}, his fingers ${G.wick} m from the wick`);
  assert.ok(Math.max(...G.give) - Math.min(...G.give) > 0.7, 'the elbow gives');
  assert.ok(G.sash < 0.4 && G.knock > 0.02 && G.knock < 0.2, `his palm comes within ${G.sash} m of the sash, and the butt ${G.knock} m off the floor`);
});

test('the flame lies back from the way he goes', () => {
  const m = thrall('chase');
  run(m, 1, { speed: 3.4 });
  let back = 0;
  let n = 0;
  run(m, 2, { speed: 3.4, seen: () => { back += way(m.model.parts.light, 0, 1, 0).z; n++; } });
  assert.ok(back / n < -0.12, `it leans ${back / n}`);
});

test('dead, he keeps his post on his knees until the candle is out, and there was nobody in the armour', () => {
  for (const side of [1, -1]) {
    const m = thrall('chase');
    run(m, 1);
    const p = m.model.parts;
    kill(m, side);
    const T = {};
    let [low, tall] = [9, 0];
    run(m, 3.6, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      f('kneels', at(p.hip).y - m.y < 1.1);
      f('looks', p.visor.rotation.x < -0.9);
      f('out', !p.light.visible);
      f('falls', way(p.hand, 0, 1, 0).y < 0.8 && u > 0.6);
      f('dark', m.model.fire.color.r < 0.1);
      f('down', boxOf(m.obj).max.y - m.y < 1.8);
      if (u > 0.5 && u < 1.7) assert.ok(way(p.hand, 0, 1, 0).y > 0.99 && Math.abs(boxOf(p.hand).min.y - m.y) < 0.06, `${u}: the halberd stands`);
      tall = Math.max(tall, p.light.scale.y);
      low = Math.min(low, boxOf(m.obj).min.y - m.y);
    } });
    assert.ok(T.kneels < T.looks && T.looks < T.out && T.out < T.falls && T.falls < T.down && T.dark < T.down + 0.3, JSON.stringify(T));
    assert.ok(tall > 1.5, `it burns up to ${tall} first`);
    assert.ok(low > -0.1, `side ${side}: ${low} m under the floor`);
    const parts = [p.head, p.body, p.hip, p.hand, p.capL, p.capR, p.armL, p.armR].map(at);
    for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) assert.ok(a.distanceTo(b) > 0.12, 'each piece lies by itself');
    assert.ok(m.lasts > 4, `${m.lasts} s`);
  }
});
