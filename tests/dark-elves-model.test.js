import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { DARK_PRINCE_SKILLS } from '../src/data/darkPrince.js';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A dark elf as World 1 drives him, with nothing round him but flat ground and a hunter. */
function elf(type, state = 'idle') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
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
const light = (m) => m.model.fire.color.g;
const at = (o) => o.getWorldPosition(V());
/** The point of what he holds. */
const point = (m, node = m.model.parts.sword || m.model.parts.hand) => node.localToWorld(V(0, m.model.edge[1], 0));
/** One of his blows, from its first moment: where the point of his weapon goes, by `s` seconds from the landing. */
function blow(type, kind, node) {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  const m = elf(type, 'chase');
  run(m, 1);
  const calm = light(m);
  const track = [];
  const seen = (s0) => { let s = s0; return () => track.push([(s += DT), point(m, node?.(m.model.parts)), at(m.model.parts.hip).y]); };
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(type, 'windup', kind));
  run(m, 0.55, { seen: seen(-0.55) });
  const lit = light(m);
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: seen(0) });
  const span = (from, to, k) => { const v = track.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]); return [Math.min(...v), Math.max(...v)]; };
  return { m, track, span, brighter: lit - calm };
}

const LOOKS = {
  darkelfscout: { tris: [38000, 62000], tall: [2.2, 2.7], own: ['cloak', 'tail', 'skirts', 'capL', 'capR', 'earL', 'earR', 'jaw', 'sword'], lit: ['head', 'hip', 'capR', 'sword'] },
  darkelfrogue: { tris: [36000, 62000], tall: [2.1, 2.6], own: ['skirts', 'ends', 'capL', 'capR', 'earL', 'earR', 'sword', 'shield'], lit: ['head', 'hip', 'body', 'sword', 'shield'] },
  darkelfmage: { tris: [40000, 64000], tall: [2.2, 2.7], own: ['skirts', 'mane', 'capL', 'capR', 'earL', 'earR', 'jaw', 'hand', 'orb'], lit: ['head', 'hip', 'body', 'skirts', 'capL', 'capR', 'hand', 'orb'] },
  darkelfblade: { tris: [38000, 70000], tall: [2.1, 2.5], own: ['skirts', 'cape', 'plait', 'scabbard', 'capL', 'capR', 'earL', 'earR', 'jaw', 'hand'], lit: ['head', 'body', 'hand'] },
  darkelfhexer: { tris: [44000, 80000], tall: [2.2, 2.8], own: ['skirts', 'halo', 'knot', 'wisps', 'capL', 'capR', 'earL', 'earR'], lit: ['head', 'body', 'skirts', 'halo', 'knot'] },
  shadowguard: { tris: [55000, 95000], tall: [2.2, 2.8], own: ['skirts', 'cape', 'plume', 'capL', 'capR', 'earL', 'earR', 'hand'], lit: ['head', 'body', 'hip', 'skirts', 'cape', 'hand'] },
  darkprince: { tris: [50000, 95000], tall: [2.3, 2.9], own: ['skirts', 'cape', 'crown', 'mane', 'forelocks', 'capL', 'capR', 'earL', 'earR', 'jaw', 'hand', 'orb', 'corona', 'orbit'], lit: ['head', 'body', 'crown', 'cape', 'capL', 'capR', 'hand', 'corona'] },
};

test('each dark elf is a body of his own, carved once and lit by himself', () => {
  for (const [type, L] of Object.entries(LOOKS)) {
    const a = MONSTER_BUILDERS[type]();
    const b = MONSTER_BUILDERS[type]();
    const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.ok(tris > L.tris[0] && tris < L.tris[1], `${type}: ${tris} triangles`);
    const box = new THREE.Box3().setFromObject(a.root, true);
    assert.ok(box.max.y > L.tall[0] && box.max.y < L.tall[1], `${type} stands ${box.max.y} m tall`);
    for (const k of L.own) assert.ok(a.parts[k], `${type}: ${k}`);
    for (const k of L.lit) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `${type}: light in his ${k}`);
    assert.notEqual(a.fire, b.fire, 'each shines by himself');
    assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
    assert.equal(meshes(a.parts.head)[0].geometry, meshes(b.parts.head)[0].geometry, 'they share the carving');
    assert.ok(!JOINT_TYPES.includes(type), 'his wrists and ankles are his own');
  }
});

test('the Scout has three cuts: down from over his head, up across him, and a thrust from almost on the ground', () => {
  assert.equal(strokesOf('darkelfscout'), 3);
  const fall = blow('darkelfscout', 0);
  assert.ok(fall.span(-0.3, -0.05, 'y')[1] > 2.7, `the blade goes up over him: ${fall.span(-0.3, -0.05, 'y')}`);
  assert.ok(fall.span(0, 0.12, 'y')[0] < 0.8 && fall.span(0, 0.12, 'z')[1] > 1.4, 'and comes down before him');
  assert.ok(fall.brighter > 0.3, 'its edge blazes as it gathers');
  const back = blow('darkelfscout', 1);
  assert.ok(back.span(-0.3, -0.05, 'x')[1] < 0.6 && back.span(0, 0.2, 'x')[1] > 0.9, `from one side to the other: ${back.span(-0.3, -0.05, 'x')} ${back.span(0, 0.2, 'x')}`);
  const dart = blow('darkelfscout', 2);
  const low = Math.min(...dart.track.map(([, , y]) => y));
  assert.ok(low < 0.85, `he goes right down: his hips are ${low} m up`);
  assert.ok(dart.span(0, 0.1, 'z')[1] > 1.9, `and out at full stretch: ${dart.span(0, 0.1, 'z')}`);
});

test('the Rogue has three: both blades from wide open to crossed, right round in the air, and down on you from above', () => {
  assert.equal(strokesOf('darkelfrogue'), 3);
  const left = (p) => p.shield;
  // The nearest a blade's point comes to where the other hand's side is: out to his own side as he draws back, across the middle after.
  const [right, other] = [blow('darkelfrogue', 0), blow('darkelfrogue', 0, left)];
  assert.ok(right.span(-0.25, -0.12, 'x')[1] > 0.9 && other.span(-0.25, -0.12, 'x')[0] < -0.9, `wide open: ${right.span(-0.25, -0.12, 'x')} ${other.span(-0.25, -0.12, 'x')}`);
  assert.ok(right.span(0, 0.12, 'x')[0] < 0.05 && other.span(0, 0.12, 'x')[1] > -0.05, `then crossed: ${right.span(0, 0.12, 'x')} ${other.span(0, 0.12, 'x')}`);
  assert.ok(right.brighter > 0.3, 'both edges blaze as they gather');
  const whirl = blow('darkelfrogue', 1);
  const behind = whirl.track.filter(([s]) => s > -0.4 && s < 0);
  assert.ok(Math.min(...behind.map(([, p]) => p.z)) < -0.5, `his blade goes round behind him: ${Math.min(...behind.map(([, p]) => p.z))}`);
  assert.ok(whirl.span(0, 0.12, 'z')[1] > 1, 'and lands before him');
  const last = whirl.m.model.root.rotation.y;
  assert.ok(Math.abs(Math.sin(last / 2)) < 0.02, `he faces the hunter again: ${last}`);
  const pounce = blow('darkelfrogue', 2);
  const hips = (from, to) => { const v = pounce.track.filter(([s]) => s >= from && s <= to).map(([, , y]) => y); return [Math.min(...v), Math.max(...v)]; };
  assert.ok(hips(-0.4, -0.05)[1] > 1.45, `he leaves the ground: his hips are ${hips(-0.4, -0.05)[1]} m up`);
  assert.ok(hips(0.03, 0.2)[0] < 0.95, `and is down on it as it lands: ${hips(0.03, 0.2)[0]}`);
  assert.ok(pounce.span(-0.3, -0.05, 'y')[1] > 3 && pounce.span(0, 0.12, 'y')[0] < 0.7, `from over his head to the ground: ${pounce.span(-0.3, -0.05, 'y')} ${pounce.span(0, 0.12, 'y')}`);
});

test('the ends of the Rogue\'s scarf hang down his back, and fly straight out behind him as he runs', () => {
  const m = elf('darkelfrogue', 'idle');
  run(m, 2);
  const tip = () => { const e = m.model.parts.ends[0]; return e[0].worldToLocal(at(e[2])); };
  const drop = () => { const [a, b] = [at(m.model.parts.ends[0][0]), at(m.model.parts.ends[0][2])]; return [a.y - b.y, a.z - b.z]; };
  assert.ok(tip().y < 0);
  const [hung] = drop();
  assert.ok(hung > 0.45, `it hangs: ${hung}`);
  m.applyServerAnimState('chase');
  run(m, 1.5, { speed: 4.1 });
  let far = 0;
  run(m, 0.6, { speed: 4.1, seen: () => { far += drop()[1] / 36; } });
  assert.ok(far > 0.4, `it streams: ${far}`);
});

/** One of the Mage's two casts, by World 1's clock: `seen(m, s)` each frame, s seconds from the light going. */
function cast(kind, seen) {
  let n = 2;
  while (strokeOf({ type: 'darkelfmage', serverId: 'm1', blow: { n } }, 2) !== kind) n++;
  const m = elf('darkelfmage', 'chase');
  run(m, 1);
  let s = -0.8;
  m.stateN = n;
  m.applyServerAnimState('windup');
  run(m, 0.8, { seen: () => seen(m, (s += DT)) });
  m.stateN++;
  m.applyServerAnimState('attack');
  assert.equal(m.state, 'cast');
  run(m, 0.35, { seen: () => seen(m, (s += DT)) });
  return m;
}
test('the Mage throws from his open hand or from the head of his staff; his three shards run in to the light and burst from it', () => {
  assert.equal(strokesOf('darkelfmage'), 2);
  for (const kind of [0, 1]) {
    let [big, near, far, low] = [0, 9, 0, 9];
    const m = cast(kind, ({ model: { parts: p, edge } }, s) => {
      const orb = at(p.orb);
      if (s > -0.16 && s < -0.02) {
        assert.ok(p.orb.visible);
        big = Math.max(big, p.orb.scale.x);
        const from = kind ? p.hand.localToWorld(V(0, edge[1] - 0.24, 0)) : p.handL.localToWorld(V(0, -0.1, 0));
        near = Math.min(near, from.distanceTo(orb));
        for (const o of p.shards) assert.ok(at(o).distanceTo(orb) < 0.4, `stroke ${kind}: a shard is ${at(o).distanceTo(orb)} m from it`);
      }
      if (s > 0.03) assert.equal(p.orb.visible, false, 'then it has left him');
      if (s > 0.08) far = Math.max(far, ...p.shards.map((o) => Math.hypot(at(o).x - m0(p).x, at(o).z - m0(p).z)));
      if (kind && s > 0.03 && s < 0.12) low = Math.min(low, p.hand.localToWorld(V(0, edge[1], 0)).y);
    });
    assert.ok(big > 0.9, `it gathers: ${big}`);
    assert.ok(near < (kind ? 0.25 : 0.3), `stroke ${kind}: it is ${near} m from what he throws it with`);
    assert.ok(far > 1.05, `the shards fly out: ${far}`);
    if (kind) assert.ok(low < 1.9, `the staff has come down level: ${low}`);
    assert.ok(m.model.parts.shards.length === 3);
  }
});
const m0 = (p) => at(p.hip);

test('the Mage\'s robe goes over his knees and never under the ground, walking or casting', () => {
  const m = elf('darkelfmage', 'chase');
  const { parts: p, fighter: F, walk: W } = m.model;
  const robe = F.drapes.find((d) => d.long);
  assert.ok(robe);
  run(m, 1, { speed: 2.6 });
  const g = robe.mesh.geometry;
  const [pos, bend] = [g.getAttribute('position'), g.morphAttributes.position];
  const v = V();
  /** How far ahead of the hips the front of the robe is, at a height and to one side. */
  const front = (x, y) => {
    let z = -9;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getX(i) - x) > 0.03 || Math.abs(pos.getY(i) - y) > 0.03) continue;
      v.fromBufferAttribute(pos, i);
      bend.forEach((b, k) => { v.z += b.getZ(i) * robe.mesh.morphTargetInfluences[k]; });
      z = Math.max(z, v.z);
    }
    return z;
  };
  let most = 0;
  run(m, 0.8, { speed: 2.6, seen: () => {
    for (const L of W.legs) {
      const knee = V(0, -0.52, 0).applyQuaternion(L.hip.quaternion);
      most = Math.max(most, knee.z);
      if (knee.z > 0.1) assert.ok(front(L.hip.position.x, -0.52) > knee.z + 0.06, `his knee is ${knee.z} ahead and his robe ${front(L.hip.position.x, -0.52)}`);
    }
  } });
  assert.ok(most > 0.15, `he does stride out: ${most}`);
  let low = 9;
  for (const kind of [0, 1]) cast(kind, ({ model: { parts: q } }) => { low = Math.min(low, new THREE.Box3().setFromObject(q.skirts, true).min.y); });
  assert.ok(low > -0.05, `its hem stays on the ground: ${low}`);
  assert.ok(p.skirts);
});

test('his cloak and his hair stream behind him as he runs, and hang as he stands', () => {
  const m = elf('darkelfscout', 'idle');
  run(m, 2);
  const back = (k) => m.model.parts[k].rotation.x + (k === 'cloak' ? m.model.parts.hip.rotation.x + m.model.parts.body.rotation.x : 0);
  const [cloak, tail] = [back('cloak'), back('tail')];
  m.applyServerAnimState('chase');
  run(m, 1.5, { speed: 3.8 });
  assert.ok(back('cloak') > cloak + 0.25, `his cloak blows out: ${cloak} to ${back('cloak')}`);
  assert.ok(back('tail') > tail + 0.15, `and his hair: ${tail} to ${back('tail')}`);
});

test('the Sunless Blade draws from the scabbard across to the other side, thrusts at the end of a long step, and cuts straight down', () => {
  const type = 'darkelfblade';
  assert.equal(strokesOf(type), 3);
  const [draw, thrust, chop] = [0, 1, 2].map((k) => blow(type, k));
  assert.ok(draw.span(-0.3, -0.16, 'z')[0] < -0.3 && draw.span(-0.3, -0.16, 'x')[0] < -0.3, `back along the scabbard: ${draw.span(-0.3, -0.16, 'x')} ${draw.span(-0.3, -0.16, 'z')}`);
  assert.ok(draw.span(-0.12, 0.1, 'z')[1] > 1.5 && draw.span(0, 0.25, 'x')[1] > 1.3, `and out across: ${draw.span(-0.12, 0.1, 'z')} ${draw.span(0, 0.25, 'x')}`);
  assert.ok(thrust.span(-0.02, 0.12, 'z')[1] > 2.4, `the point goes through: ${thrust.span(-0.02, 0.12, 'z')}`);
  assert.ok(chop.span(-0.4, -0.12, 'y')[1] > 2.4 && chop.span(0, 0.12, 'y')[0] < 1.1, `up over the head and down: ${chop.span(-0.4, -0.12, 'y')} ${chop.span(0, 0.12, 'y')}`);
  // The free hand keeps the scabbard's mouth between fights, and goes to the hilt for the cut that needs two.
  const m = elf(type, 'idle');
  run(m, 1);
  const { handL, scabbard } = m.model.parts;
  assert.ok(at(handL).distanceTo(at(scabbard)) < 0.2, `at the scabbard: ${at(handL).distanceTo(at(scabbard))}`);
  let far = 0;
  const two = elf(type, 'chase');
  run(two, 1);
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, 3) !== 2) n++;
  two.stateN = n;
  two.applyServerAnimState('windup');
  run(two, 0.4);
  run(two, 0.15, { seen: ({ model: { parts: q } }) => { const v = q.hand.worldToLocal(at(q.handL)); far = Math.max(far, Math.hypot(v.x, v.z)); } });
  assert.ok(far < 0.12, `both hands: ${far}`);
});

test('the Sunless Hexer keeps the knot of shadow over the left palm, draws it out between both, and lets it go from there', () => {
  const type = 'darkelfhexer';
  const palm = (p, k) => at(p[`hand${k}`]);
  const m = elf(type, 'idle');
  run(m, 1.5, { seen: ({ model: { parts: p }, t }) => { if (t > 1) assert.ok(p.knot.visible && at(p.knot).distanceTo(palm(p, 'L')) < 0.26 && at(p.knot).y > palm(p, 'L').y, `over the hand: ${at(p.knot).distanceTo(palm(p, 'L'))}`); } });
  const small = m.model.parts.knot.scale.x;
  // The black sun stands behind the hood, and turns.
  const { halo, head } = m.model.parts;
  assert.ok(at(halo).z < at(head).z - 0.15 && at(halo).y > at(head).y, 'behind the head');
  const was = halo.rotation.z;
  run(m, 1);
  assert.ok(Math.abs(halo.rotation.z - was) > 0.2, `it turns: ${halo.rotation.z - was}`);

  m.applyServerAnimState('chase');
  run(m, 1);
  m.stateN = 2;
  m.applyServerAnimState('windup');
  assert.equal(m.state, 'windP');
  let s = -0.8;
  let [big, off, low] = [0, 0, 9];
  const hem = (p) => { low = Math.min(low, new THREE.Box3().setFromObject(p.skirts, true).min.y); };
  run(m, 0.78, { seen: ({ model: { parts: p } }) => {
    s += DT;
    if (s < -0.1) return;
    big = Math.max(big, p.knot.scale.x);
    off = Math.max(off, Math.abs(at(p.knot).distanceTo(palm(p, 'L')) - at(p.knot).distanceTo(palm(p, 'R'))));
    hem(p);
  } });
  assert.ok(big > small * 1.7, `it grows: ${small} to ${big}`);
  assert.ok(off < 0.12, `between the two of them: ${off}`);
  m.stateN = 3;
  m.applyServerAnimState('attack');
  let out = 0;
  run(m, 0.35, { seen: ({ model: { parts: p } }) => { out = Math.max(out, palm(p, 'L').z, palm(p, 'R').z); hem(p); } });
  assert.equal(m.model.parts.knot.visible, false, 'then it is on its way');
  assert.ok(out > 0.85, `both arms go out after it: ${out}`);
  assert.ok(low > -0.06, `the hem stays on the ground: ${low}`);
  assert.equal(m.model.parts.gun, m.model.parts.knot, 'what is thrown starts where it was');
});

test('Vael keeps the great sabre upright in both hands, brings it down from over the helm, and carries it right round from behind', () => {
  const type = 'shadowguard';
  assert.equal(strokesOf(type), 2);
  const [chop, round] = [0, 1].map((k) => blow(type, k));
  assert.ok(chop.span(-0.4, -0.14, 'y')[1] > 3 && chop.span(-0.3, -0.14, 'z')[0] < -0.8, `up and back over the helm: ${chop.span(-0.4, -0.14, 'y')} ${chop.span(-0.3, -0.14, 'z')}`);
  assert.ok(chop.span(0, 0.12, 'y')[0] < 1 && chop.span(0, 0.12, 'z')[1] > 3, `and down to the floor in front: ${chop.span(0, 0.12, 'y')} ${chop.span(0, 0.12, 'z')}`);
  assert.ok(chop.span(0, 0.3, 'y')[0] > 0, 'but not through it');
  assert.ok(round.span(-0.3, -0.16, 'z')[0] < -0.8, `right behind: ${round.span(-0.3, -0.16, 'z')}`);
  assert.ok(round.span(-0.16, 0.05, 'z')[1] > 2 && Math.abs(round.span(0, 0.3, 'x')[0] - round.span(-0.3, -0.05, 'x')[1]) > 2.5, `round before, and out at the other side: ${round.span(-0.16, 0.05, 'z')} ${round.span(-0.3, -0.05, 'x')} ${round.span(0, 0.3, 'x')}`);
  assert.ok(chop.brighter > 0.3 && round.brighter > 0.3, 'the runes blaze as it gathers');
  // Both hands are on the grip whatever Vael does, one below the other.
  const held = ({ state, model: { parts: q } }) => {
    const v = q.hand.worldToLocal(at(q.handL));
    assert.ok(Math.hypot(v.x, v.z) < 0.07 && v.y < -0.1 && v.y > -0.4, `${state}: the second hand is ${v.toArray().map((n) => n.toFixed(2))} from the first`);
  };
  const m = elf(type, 'idle');
  run(m, 0.5);
  run(m, 14, { seen: held });
  m.applyServerAnimState('chase');
  run(m, 2, { speed: 3.5, seen: held });
  for (const n of [2, 4, 6]) {
    m.stateN = n;
    m.applyServerAnimState('windup');
    run(m, 0.55, { seen: held });
    m.stateN = n + 1;
    m.applyServerAnimState('attack');
    run(m, 1, { seen: held });
  }
});

test('struck down he goes full length, what he held rings beside him, and the light goes out of him', () => {
  for (const [type] of Object.entries(LOOKS)) for (const side of [1, -1]) {
    const m = elf(type, 'chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    // The Prince takes longer over it, and is larger.
    const [secs, size] = type === 'darkprince' ? [2.4, 1.7] : [1.9, 1];
    run(m, secs);
    const p = m.model.parts;
    // One who goes over on his back may have a knee up.
    for (const k of ['head', 'body', 'hip', 'kneeL', 'kneeR']) assert.ok(at(p[k]).y - m.y < (type === 'darkelfrogue' && k.startsWith('knee') ? 0.75 : 0.6) * size, `${type}: his ${k} is on the ground (${at(p[k]).y - m.y})`);
    const low = new THREE.Box3().setFromObject(m.obj, true).min.y - m.y;
    assert.ok(low > -0.12 * size, `${type}: nothing of him goes into it: ${low}`);
    for (const o of [...(p.shards || []), p.halo].filter(Boolean)) assert.ok(at(o).y - m.y < 0.12, `what floated about him has dropped: ${at(o).y - m.y}`);
    for (const held of [p.sword, p.shield, !/scout|rogue/.test(type) && p.hand].filter(Boolean)) assert.ok(new THREE.Box3().setFromObject(held, true).max.y - m.y < 0.4 * size, 'what he held lies flat');
    assert.ok(light(m) < 0.3, `${type}: ${light(m)}`);
  }
});

/** One of the Prince's six, as World 1 has him do it: `seen(m, s)` each frame, s seconds from its landing. */
function skill(name, seen, state = 'chase') {
  const { wind, strike } = DARK_PRINCE_SKILLS[name];
  const m = elf('darkprince', state);
  run(m, 1);
  let s = -wind;
  m.applyServerAnimState(`${name}wind`);
  run(m, wind, { seen: () => seen(m, (s += DT)) });
  m.applyServerAnimState(name);
  run(m, strike, { seen: () => seen(m, (s += DT)) });
  m.applyServerAnimState('recover');
  run(m, 0.8, { seen: () => seen(m, (s += DT)) });
  return m;
}
test('Prince Noctyr rends from over his crown to the floor, cuts right round him level, and goes through and out at the far side', () => {
  const path = (name) => { const out = []; skill(name, (m, s) => out.push([s, point(m), m.model.root.rotation.y])); return (from, to, k) => { const v = out.filter(([s]) => s >= from && s <= to).map(([, p, turn]) => (k === 'turn' ? turn : p[k])); return [Math.min(...v), Math.max(...v)]; }; };
  const rend = path('rend');
  assert.ok(rend(-0.4, -0.1, 'y')[1] > 4.6, `up over the crown: ${rend(-0.4, -0.1, 'y')}`);
  assert.ok(rend(0, 0.12, 'y')[0] < 1.6 && rend(0, 0.12, 'z')[1] > 3.4 && rend(0, 0.5, 'y')[0] > 0, `and down before him: ${rend(0, 0.12, 'y')} ${rend(0, 0.12, 'z')}`);
  const round = path('crescent');
  // The hunters at his feet stand as high as his belt: the blade goes round level, out at the length of his arm.
  assert.ok(round(-0.12, 0.3, 'z')[0] < -2 && round(-0.12, 0.3, 'z')[1] > 2 && round(-0.12, 0.3, 'x')[0] < -2 && round(-0.12, 0.3, 'x')[1] > 2, `all round: ${round(-0.12, 0.3, 'x')} ${round(-0.12, 0.3, 'z')}`);
  assert.ok(round(0, 0.3, 'y')[1] - round(0, 0.3, 'y')[0] < 0.7, `and level: ${round(0, 0.3, 'y')}`);
  const step = path('shadowstep');
  assert.ok(step(-0.4, -0.12, 'x')[0] < -0.9 && step(0.05, 0.3, 'x')[1] > 1.8, `from one side of him to the other: ${step(-0.4, -0.12, 'x')} ${step(0.05, 0.3, 'x')}`);
});

test('the black sun turns over his open left hand, and goes where he sends it', () => {
  const S = 1.7;
  const over = ({ model: { parts: p } }) => { const [o, h] = [at(p.orb), at(p.handL)]; return [o.distanceTo(h) / S, (o.y - h.y) / S]; };
  const calm = elf('darkprince', 'idle');
  run(calm, 1);
  run(calm, 12, { seen: (m) => { const [d, up] = over(m); assert.ok(m.model.parts.orb.visible && d < 0.34 && up > 0.03, `${d} m from his palm, ${up} m over it`); } });
  const turn = calm.model.parts.corona.rotation.z;
  run(calm, 1);
  assert.ok(Math.abs(calm.model.parts.corona.rotation.z - turn) > 0.5, 'its fire turns');

  // The lance: it swells before his palm, and is gone as it lands, with his arm straight out after it.
  let [big, out] = [0, 0];
  const lance = skill('lance', (m, s) => {
    const { orb, handL } = m.model.parts;
    if (s > -0.2 && s < -0.03) big = Math.max(big, orb.scale.x);
    if (s > 0.1 && s < 0.4) assert.ok(!orb.visible, 'it has gone down the line');
    if (s > 0 && s < 0.2) out = Math.max(out, at(handL).z / S);
  });
  assert.ok(big > 1.5 && out > 0.7, `it gathers (${big}) and his hand goes out after it (${out})`);
  assert.ok(lance.model.parts.orb.visible, 'and he has it again');
  assert.equal(lance.model.parts.gun, lance.model.parts.orb, 'what he throws starts where it was');

  // The eclipse: over the whole hall, four times the size.
  let [high, wide] = [0, 0];
  skill('eclipse', (m, s) => { if (s > -0.2 && s < 0) { high = Math.max(high, at(m.model.parts.orb).y); wide = Math.max(wide, m.model.parts.orb.scale.x); } });
  assert.ok(high > 5.5 && wide > 3.5, `${high} m up, ${wide} times as large`);

  // Nightfall: the sabre goes into the floor with both his hands on it, the sun on the pommel, and that goes in after it.
  let [far, deep, near] = [0, 9, 9];
  skill('nightfall', (m, s) => {
    const { hand, handL, orb } = m.model.parts;
    if (s > 0.02 && s < 0.6) {
      deep = Math.min(deep, point(m).y);
      const v = hand.worldToLocal(at(handL));
      far = Math.max(far, Math.hypot(v.x, v.z));
    }
    if (s > -0.3 && s < -0.12) near = Math.min(near, at(orb).distanceTo(hand.localToWorld(V(0, -0.43, 0))));
    if (s > 0.25 && s < 0.8) assert.ok(!orb.visible, 'it has gone into the floor');
  });
  assert.ok(deep < 0 && deep > -1.1, `the point is in the floor: ${deep}`);
  assert.ok(far < 0.1, `both hands: ${far}`);
  assert.ok(near < 0.35, `on the pommel: ${near}`);
});
