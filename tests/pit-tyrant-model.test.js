import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { PIT_TYRANT_SKILLS as SK } from '../src/data/pitTyrant.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { DOWN, HELLFALL, TYRANT_KIND } from '../src/entities/pitTyrant.js';
import { SHARDS, SWORD, TYRANT_U as U } from '../src/entities/pitTyrantForm.js';

/** Malzagoth's body (src/entities/pitTyrantForm.js) and how he goes about it (src/entities/pitTyrant.js), as World 1 drives him. */
const DT = 1 / 60;
const TYRANT = 'pittyrant';
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const at = (o, x = 0, y = 0, z = 0) => { o.updateWorldMatrix(true, false); return o.localToWorld(V(x * U, y * U, z * U)); };
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
const show = (v) => v.toArray().map((n) => n.toFixed(2)).join(' ');

function tyrant(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, TYRANT, 0, 0);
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
  const m = tyrant('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs, speed] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike, SK[name].lunge], ['recover', 0.55], ['chase', 0.6]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** The point of his sword, and the end of each wing, from where he stands. */
const tip = (m) => at(m.model.parts.hand, 0, SWORD.tip).sub(m.obj.position);
const span = (m) => { const b = meshes(m.model.parts.rack).reduce((t, o) => t.union(box(o)), new THREE.Box3()); return b.max.x - b.min.x; };
const letters = (m) => m.model.glyphs.map((g) => g.color.r);
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  let from = 0;
  while (Math.floor(glance(m, from + 0.1, TYRANT_KIND.beat.every).what * 0.999 * (TYRANT_KIND.habits.length + 1)) !== n) from += TYRANT_KIND.beat.every;
  run(m, from - m.t);
}
function dies(side = 1, loot = [1]) {
  const m = tyrant('chase');
  run(m, 0.5);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot });
  return m;
}

test('Malzagoth is a body of his own, wears the Seal in pieces, and every fire on him burns by itself', () => {
  const a = MONSTER_BUILDERS[TYRANT]();
  const b = MONSTER_BUILDERS[TYRANT]();
  const { parts: p } = a;
  const n = meshes(a.root).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 120000 && n < 170000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(TYRANT), 'his wrists and hooves are his own');
  assert.ok(!p.boulder.visible && !p.pit.visible, 'no ball in his hand and no hole in the floor until there is one');
  for (const k of ['jaw', 'crown', 'skirts', 'boss', 'boulder', 'pit', ...SHARDS.map((_, i) => `shard${i}`)]) assert.ok(meshes(p[k]).length, k);
  assert.equal(p.wing.length, 2);
  assert.equal(p.tail.length, 6);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.equal(one.length, two.length);
  // (A wing's sheet hangs between its bones, so each of him has his own.)
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the rest of the carving is shared');
  for (const mat of ['fire', 'crown', 'forge', 'hem']) {
    assert.ok(one.some((m) => [m.material].flat().includes(a[mat])), `${mat} is on him`);
    assert.notEqual(a[mat], b[mat], 'each burns by himself');
  }
  a.glyphs.forEach((g, i) => assert.ok(one.some((m) => m.material === g) && g !== b.glyphs[i], `the letters of piece ${i}`));
  const m = tyrant('idle');
  run(m, 0.5);
  const tall = box(m.model.parts.head).max.y;
  assert.ok(tall > 10 && tall < 14, `${tall} m to the points of his horns`);
});

test('the sword goes up over his crown and comes down on the middle of the ring', () => {
  let high = 0;
  let low = 9;
  let out = 0;
  attack('hellcleave', (m, s) => {
    const r = tip(m);
    if (s < -0.1) high = Math.max(high, r.y - box(m.model.parts.head).max.y);
    if (s < 0 || s > 0.35) return;
    low = Math.min(low, box(m.model.parts.hand).min.y);
    out = Math.max(out, r.z);
  });
  assert.ok(high > 1, `${high} m over the points of his horns`);
  assert.ok(low < 0.6 && low > -0.35, `it strikes the floor: ${low}`);
  assert.ok(out > SK.hellcleave.off - 1.5 && out < SK.hellcleave.off + SK.hellcleave.r, `${out} m out, where the ring is ${SK.hellcleave.off}`);
});

test('the sweep goes from his right to his left, no higher than a hunter and off the floor all the way', () => {
  let from = -9;
  let to = 9;
  let low = 9;
  let over = 0;
  attack('reaping', (m, s) => {
    const r = tip(m);
    if (s > -0.4 && s < -0.2) from = Math.max(from, r.x);
    if (s > 0 && s < 0.3) to = Math.min(to, r.x);
    if (s > -0.2 && s < 0.3) low = Math.min(low, box(m.model.parts.hand).min.y);
    if (s > -0.03 && s < 0.12) over = Math.max(over, box(m.model.parts.hand).min.y);
  });
  assert.ok(from > 5 && to < -4, `from ${from} to ${to}`);
  assert.ok(low > -0.2, `${low} m off the floor`);
  assert.ok(over < 1.8, `the lowest of it is ${over} m up: a hunter is taller`);
});

test('he comes down the hall behind his horns, running all the while, his sword and his wings behind him', () => {
  const ahead = [];
  attack('wingrush', (m, s) => {
    if (s < 0.12 || s > 0.42) return;
    const p = m.model.parts;
    assert.ok(tip(m).z < 0, `it trails him: ${tip(m).z}`);
    assert.ok(at(p.head).z - m.obj.position.z > 1.6, `his horns lead: ${at(p.head).z - m.obj.position.z}`);
    assert.ok(box(p.rack).min.z < at(p.body).z - 3, 'his wings are laid back');
    ahead.push(Math.sign(at(p.kneeL).z - at(p.kneeR).z));
  });
  const changes = ahead.filter((v, i) => i && v !== ahead[i - 1]).length;
  assert.ok(changes >= 1, `his legs pass one another ${changes} times`);
});

test('brimstone gathers over his palm, grows, goes with his hand, and is on the mark as the blow lands', () => {
  const track = [];
  const m = attack('doomfall', (k, s) => { const b = k.model.parts.boulder; track.push({ s, on: b.visible, p: at(b), hand: at(k.model.parts.handL), big: b.scale.x }); });
  const wind = SK.doomfall.wind;
  const held = track.filter((q) => q.on && q.s < -wind * 0.45);
  assert.ok(held.length > 15 && held[0].big < held.at(-1).big * 0.6, `it grows from ${held[0].big} to ${held.at(-1).big}`);
  assert.ok(held.every((q) => q.p.distanceTo(q.hand) < 2.8), `over his palm: ${Math.max(...held.map((q) => q.p.distanceTo(q.hand)))}`);
  assert.ok(held.at(-1).p.y > 7, `and high: ${held.at(-1).p.y}`);
  const last = track.findLast((q) => q.on);
  assert.ok(last.s < 0.02 && last.s > -0.05 && last.p.y < 3, `it is there as it lands: ${last.p.y} at ${last.s}`);
  assert.ok(Math.abs(last.p.z - SK.doomfall.off) < 2, `where the mark lies: ${last.p.z}`);
  assert.ok(track.filter((q) => q.s > 0.02).every((q) => !q.on) && m.throwTo, 'and there is nothing over his hand after it');
});

test('a hoof goes up with every wing he has, and comes down as the ring goes out', () => {
  let up = 0;
  let wide = 0;
  let down = 9;
  let shut = 0;
  attack('hoofquake', (m, s) => {
    const y = box(m.model.walk.legs[0].foot).min.y;
    if (s < -SK.hoofquake.wind + 0.05) shut = span(m);
    if (s < -0.1) { up = Math.max(up, y); wide = Math.max(wide, span(m)); }
    if (s > 0.02 && s < 0.3) down = Math.min(down, Math.abs(y));
  });
  assert.ok(up > 1.6, `his hoof is ${up} m up`);
  assert.ok(wide > shut * 1.25, `his wings from ${shut} m to ${wide} m`);
  assert.ok(down < 0.15, `and down: ${down}`);
});

test('to breathe he goes back to fill his chest, and then comes forward over it with his mouth wide open', () => {
  let back = 9;
  let fwd = -9;
  let jaw = 0;
  attack('hellbreath', (m, s) => {
    const z = at(m.model.parts.head).z - m.obj.position.z;
    if (s < -0.15) back = Math.min(back, z);
    if (s > 0.15 && s < 0.7) { fwd = Math.max(fwd, z); jaw = Math.max(jaw, m.model.parts.jaw.rotation.x); }
  }, { hp: 0.4 });
  assert.ok(fwd > back + 2.4, `from ${back} to ${fwd}`);
  assert.ok(jaw > 0.45, `his mouth: ${jaw}`);
});

test('the letters of the Seal light one after another as he winds up, and the last is lit when he strikes', () => {
  for (const name of Object.keys(SK)) {
    const lit = [];
    let before = null;
    attack(name, (m, s) => {
      const L = letters(m);
      before ||= L;
      if (s < 0.03) L.forEach((v, i) => { if (lit[i] == null && v > 0.8) lit[i] = s; });
    }, { hp: name === 'hellbreath' ? 0.4 : 1 });
    assert.ok(before.every((v) => v < 0.8), `${name}: dark to begin with: ${before}`);
    assert.equal(lit.filter((v) => v != null).length, 6, `${name}: every one of them is lit: ${lit}`);
    assert.ok(lit.every((v, i) => !i || v >= lit[i - 1]) && lit[5] > lit[0] + SK[name].wind * 0.4, `${name}: one after another: ${lit.map((v) => v.toFixed(2))}`);
  }
});

test('left alone he follows the letter on his belt round with a claw until it burns him', () => {
  const m = tyrant('idle');
  until(m, 0);
  const p = m.model.parts;
  let on = 0;
  let far = 0;
  let flash = 0;
  let bent = 0;
  let u = 0;
  run(m, TYRANT_KIND.beat.every, { seen: () => {
    u += DT / TYRANT_KIND.beat.every;
    const claw = at(p.handL, 3, -10.6, -1.3).distanceTo(at(p.boss));
    if (u > 0.32 && u < 0.58) {
      on += claw < 1 ? 1 : 0;
      bent = Math.max(bent, 2 * Math.acos(Math.min(1, Math.abs(p.handL.quaternion.w))));
    }
    if (u > 0.62 && u < 0.72) { flash = Math.max(flash, Math.min(...letters(m))); far = Math.max(far, claw); }
  } });
  assert.ok(on > 90, `his claw is on it for ${on} frames`);
  assert.ok(bent < 1.5, `and his wrist bends no further than one does: ${bent}`);
  assert.ok(flash > 1 && far > 2.4, `all of it lights (${flash}) and he has his hand away (${far} m)`);
});

test('and he shakes his wings out, whets his sword with fire from his crown, and leans on it and yawns', () => {
  const m = tyrant('idle');
  until(m, 1);
  const shut = span(m);
  let wide = 0;
  run(m, TYRANT_KIND.beat.every, { seen: () => { wide = Math.max(wide, span(m)); } });
  assert.ok(wide > shut * 1.8, `his wings from ${shut} m to ${wide} m`);

  const w = tyrant('idle');
  until(w, 2);
  const p = w.model.parts;
  let crown = 9;
  let blade = 9;
  run(w, TYRANT_KIND.beat.every, { seen: () => {
    crown = Math.min(crown, at(p.handL, 0, -3).distanceTo(at(p.crown)));
    const q = p.hand.worldToLocal(at(p.handL, 0, -3)).divideScalar(U);
    if (q.y > SWORD.heel && q.y < SWORD.tip) blade = Math.min(blade, Math.hypot(q.x, q.z));
  } });
  assert.ok(crown < 2.2 && blade < 6, `his palm ${crown} m off the fire, then ${blade} off the blade`);

  const y = tyrant('idle');
  until(y, 3);
  let deep = 9;
  let jaw = 0;
  run(y, TYRANT_KIND.beat.every, { seen: () => { deep = Math.min(deep, tip(y).y); jaw = Math.max(jaw, y.model.parts.jaw.rotation.x); } });
  assert.ok(deep < -0.4 && deep > -SWORD.tip * U * y.baseScale * 0.4, `the point of it is in the floor: ${deep}`);
  assert.ok(jaw > 0.45, `he yawns: ${jaw}`);
});

test('his special is struck on its marks: down, up into the roof, and the sword into the floor under him', () => {
  const rows = HELLFALL();
  assert.ok(rows.every((r, i) => Number.isFinite(r[0]) && (!i || r[0] > rows[i - 1][0])), 'one after another');
  const m = tyrant('chase');
  run(m, 0.7);
  let s = -1.1;
  let top = 0;
  const seen = {};
  m.serverSp = [0, 0, 0, 0, 8, 1];
  for (const [state, secs] of [['skydivewind', 1.1], ['skydive', 1.6]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => {
      s += DT;
      top = Math.max(top, at(m.model.parts.hip).y);
      for (const [k, t] of [['down', -0.1], ['landed', 1]]) if (Math.abs(s - t) < DT / 2) seen[k] = { hip: at(m.model.parts.hip).y, tip: tip(m).y };
    } });
  }
  assert.ok(top > seen.down.hip + 5, `he goes up ${top - seen.down.hip} m`);
  assert.ok(seen.landed.tip < 0.3 && seen.landed.hip < 5.4, `and is down with the point in the floor: ${show(V(seen.landed.tip, seen.landed.hip))}`);
});

test('nothing of him goes through the floor', () => {
  for (const name of Object.keys(SK)) {
    let least = [9, ''];
    attack(name, (m, s) => {
      if (Math.round(s / DT) % 6) return;
      const p = m.model.parts;
      for (const k of ['legL', 'legR', 'skirts', 'body', 'elbowL', 'hand', 'rack']) {
        const y = box(p[k]).min.y;
        if (y < least[0]) least = [y, `${k} at ${s.toFixed(2)}`];
      }
    }, { hp: name === 'hellbreath' ? 0.4 : 1 });
    assert.ok(least[0] > -0.4, `${name}: ${least[0].toFixed(3)} m, his ${least[1]}`);
  }
});

test('beaten, he goes down on one knee, and then on both, and the fire between his horns goes out', () => {
  for (const side of [1, -1]) {
    const m = dies(side);
    const p = m.model.parts;
    const stood = at(p.hip).y;
    const burned = p.crown.scale.y;
    const knees = () => ['kneeL', 'kneeR'].map((k) => at(p[k]).y).sort((a, b) => a - b);
    run(m, DOWN.knee + 0.06);
    const one = knees();
    assert.ok(one[0] < 1.2 && one[1] > one[0] + 0.8, `one knee: ${one}`);
    assert.ok(tip(m).y < -0.4 && tip(m).z > 2, `his weight is on the sword before him: ${show(tip(m))}`);
    run(m, DOWN.both - DOWN.knee);
    const two = knees();
    assert.ok(two[1] < 1.4, `and both: ${two}`);
    assert.ok(at(p.hip).y < stood * 0.8, `he is down: ${at(p.hip).y} of ${stood}`);
    run(m, DOWN.out - DOWN.both + 0.3);
    assert.ok(p.crown.scale.y < burned * 0.2 && m.model.crown.color.r < 0.3, `and it is out: ${p.crown.scale.y} of ${burned}`);
  }
});

test('the Seal comes off him, lies down round him, and shuts over him; and his sword is in the crack', () => {
  const m = dies();
  const p = m.model.parts;
  const shards = SHARDS.map((_, i) => p[`shard${i}`]);
  const ring = () => shards.map((o) => Math.hypot(...['x', 'z'].map((k) => at(o)[k] - m.obj.position[k])));
  run(m, 1.7);
  for (const o of shards) assert.ok(box(o).max.y < 0.9 && box(o).min.y > -0.1, `a piece of it lies on the floor: ${box(o).min.y} to ${box(o).max.y}`);
  assert.ok(letters(m).slice(0, 5).every((v) => v > 0.9), `and is lit: ${letters(m)}`);
  const wide = Math.min(...ring());
  assert.ok(wide > 3, `round him: ${wide} m`);
  assert.ok(p.pit.visible, 'the floor is open');
  // Down by pulls: he never comes back up more than a little.
  let last = 99;
  run(m, DOWN.under - 1.7, { seen: () => { const y = at(p.hip).y; assert.ok(y < last + 0.05, `${y} after ${last}`); last = y; } });
  assert.ok(box(p.head).max.y < 0, `he is under it: ${box(p.head).max.y}`);
  run(m, DOWN.gone - DOWN.under + 0.2);
  assert.ok(Math.max(...ring()) < wide * 0.95, 'it has shut');
  assert.ok(!p.pit.visible && !m.model.fighter.base.visible, 'and there is nothing under it to be seen');
  assert.ok(at(p.boss).y < 0.6 && Math.hypot(at(p.boss).x, at(p.boss).z) < 0.2, `the last of it is the lid: ${show(at(p.boss))}`);
  const stands = V(0, 1, 0).transformDirection(p.hand.matrixWorld).y;
  assert.ok(stands < -0.98 && tip(m).y < -0.4 && box(p.hand).max.y > 3, `his sword stands in the crack: ${stands}, ${show(tip(m))}`);
  assert.ok(letters(m).every((v) => v > 0.4), `it is still lit, a little: ${letters(m)}`);
  // As long as somebody has yet to search him, it stays.
  run(m, 3);
  assert.ok(m.obj.visible && at(p.boss).y < 0.6, 'it is there for whoever searches him');
});

test('with nothing left on him the Seal goes too, but not before it has shut', () => {
  const m = dies(1, null);
  assert.ok(DOWN.gone > DOWN.falls && DOWN.falls > DOWN.shut && DOWN.shut > DOWN.under);
  run(m, DOWN.gone - 0.1);
  assert.ok(m.model.mat.opacity > 0.98 || !m.model.mat.transparent, 'it is all there until then');
  assert.ok(!m.removed, 'and he is still in the hall');
});
