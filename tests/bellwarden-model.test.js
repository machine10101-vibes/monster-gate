import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { BELLWARDEN_SCALE, FELL, buildBellwarden } from '../src/entities/bellwarden.js';
import { BELLWARDEN_SKILLS as SKILLS } from '../src/data/bellwarden.js';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';

/** Bellwarden's body (src/entities/bellwardenForm.js) and how it moves (src/entities/bellwarden.js). */
// What it does when left alone goes by World 1's clock.
const real = Date.now;
let clock = 1.7e12;
before(() => { Date.now = () => clock; });
after(() => { Date.now = real; });
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const crab = () => {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'bellwarden', 0, 0);
  return Object.assign(m, { spawnT: 0, t: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'bellwarden_1', stateN: 1 });
};
const DT = 1 / 60;
function told(m, state, seconds, each, speed = 0) {
  if (state) {
    m.stateN++;
    m.applyServerAnimState(state);
  }
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    clock += DT * 1000;
    m.z += speed * DT;
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    each?.(i);
  }
  return m;
}
const at = (g) => g.getWorldPosition(new THREE.Vector3());
const box = (g) => new THREE.Box3().setFromObject(g, true);
const way = (g, x = 0, y = 0, z = 1) => new THREE.Vector3(x, y, z).transformDirection(g.matrixWorld);
/** Ready to fight, and then its attack: what `see` gives back at the end of the windup, every frame of it, and as it lands. */
function strikes(name, { wind, strike } = SKILLS[name], see = () => {}) {
  const m = told(crab(), 'chase', 1);
  told(m, `${name}wind`, wind, () => see(m, 'wind'));
  told(m, name, 0.05, () => see(m, 'lands'));
  told(m, null, strike - 0.05, () => see(m, 'after'));
  told(m, 'recover', 0.6, () => see(m, 'after'));
  return m;
}

test('it stands on six nails in the doorway of its tower, which clears the ground and rises over all of it', () => {
  const b = buildBellwarden();
  b.root.updateMatrixWorld(true);
  assert.equal(b.walk.legs.length, 6);
  for (const L of b.walk.legs) assert.ok(Math.abs(at(L.foot).y - L.sole) < 0.02, `a foot at ${at(L.foot).y}`);
  const [tower, chest] = [box(b.parts.shell), box(b.parts.chest)];
  assert.ok(tower.min.y > 0.02 && tower.min.y < 0.4, `the tower is ${tower.min.y.toFixed(2)} m off the ground`);
  assert.ok(tower.max.y * BELLWARDEN_SCALE > 9 && tower.max.y > chest.max.y * 2, `it is ${(tower.max.y * BELLWARDEN_SCALE).toFixed(1)} m tall`);
  assert.ok(chest.max.z > tower.max.z + 1, 'the crab comes out of the door');
  // The one claw to crush with, and the other to cut.
  const wide = b.parts.arms.map((a) => box(a.hand).getSize(new THREE.Vector3()).x);
  assert.ok(wide[0] > wide[1] * 1.3, wide.map((v) => v.toFixed(2)).join());
});

test('it goes with its side to its way, never on fewer than three nails, with its bell hanging plumb', () => {
  const m = told(crab(), 'chase', 0.5);
  const seen = { least: 6, turned: 9, plumb: 1, leant: 0 };
  told(m, null, 5, (i) => {
    if (i < 90) return;
    seen.least = Math.min(seen.least, m.model.walk.legs.filter((L) => L.u >= 1).length);
    seen.turned = Math.min(seen.turned, Math.abs(way(m.model.parts.body).x));
    seen.plumb = Math.min(seen.plumb, way(m.model.parts.bell, 0, 1, 0).y);
    seen.leant = Math.max(seen.leant, Math.abs(m.model.parts.shell.rotation.z));
  }, 2.4);
  assert.ok(seen.least >= 3, `${seen.least} down`);
  assert.ok(seen.turned > 0.55, `its side is to where it goes (${seen.turned.toFixed(2)})`);
  assert.ok(seen.plumb > 0.9, `the bell hangs down (${seen.plumb.toFixed(2)})`);
  assert.ok(seen.leant > 0.02, 'the tower rocks');
});

test('it crushes with the one claw, from over its head to the floor in front of it', () => {
  let [up, other, down] = [0, 0, 9];
  let reach = 0;
  strikes('crush', undefined, (m, when) => {
    const [L, R] = m.model.parts.arms.map((a) => box(a.hand));
    if (when === 'wind') [up, other] = [Math.max(up, L.max.y - at(m.model.parts.head).y), Math.max(other, R.max.y - at(m.model.parts.head).y)];
    if (when === 'lands') [down, reach] = [Math.min(down, L.min.y), Math.max(reach, L.max.z)];
  });
  assert.ok(up > 3 && other < up / 2, `the crusher is raised ${up.toFixed(1)} m, the cutter ${other.toFixed(1)}`);
  assert.ok(down < 0.15 && down > -0.15, `it strikes ${down.toFixed(2)} m from the floor`);
  assert.ok(reach > SKILLS.crush.l * 0.85, `it reaches ${reach.toFixed(1)} m`);
});

test('it whirls once right round for the sweep, and ends as it began', () => {
  const turned = [];
  let wide = 0;
  const m = strikes('sweep', undefined, (n, when) => {
    turned.push(Math.atan2(way(n.model.root).x, way(n.model.root).z));
    if (when !== 'wind') wide = Math.max(wide, ...n.model.parts.arms.map((a) => at(a.finger).distanceTo(at(n.model.parts.chest))));
  });
  let round = 0;
  for (let i = 1; i < turned.length; i++) round += Math.atan2(Math.sin(turned[i] - turned[i - 1]), Math.cos(turned[i] - turned[i - 1]));
  assert.ok(Math.abs(round - Math.PI * 2) < 0.1, `it goes round ${round.toFixed(2)}`);
  assert.ok(way(m.model.root).z > 0.98, 'facing as it did');
  assert.ok(wide > 4, `a claw is ${wide.toFixed(1)} m out`);
});

test('it rears for the toll, and the bell is at the end of its swing as it lands', () => {
  let [high, before_, swung] = [0, 0, 0];
  const rest = at(told(crab(), 'chase', 1).model.parts.body).y;
  strikes('toll', undefined, (m, when) => {
    const s = Math.abs(way(m.model.parts.bell, 0, 1, 0).z);
    if (when === 'wind') [high, before_] = [Math.max(high, at(m.model.parts.body).y - rest), Math.max(before_, s)];
    if (when === 'lands') swung = Math.max(swung, s);
  });
  assert.ok(high > 0.4, `it rears ${high.toFixed(2)} m`);
  assert.ok(swung > 0.7 && swung > before_ - 0.12, `the bell is swung ${swung.toFixed(2)}`);
});

test('it charges low behind its claws, and shuts itself in its church before it spits', () => {
  strikes('surge', undefined, (m, when) => {
    if (when === 'lands') for (const a of m.model.parts.arms) assert.ok(box(a.hand).max.z > box(m.model.parts.head).max.z + 1.5, 'its claws go first');
  });
  const seen = {};
  strikes('spray', undefined, (m, when) => {
    const { shell, body, chest } = m.model.parts;
    if (when === 'wind' && m.warden.hide < 0.99) return;
    seen[when] = { up: way(shell, 0, Math.cos(0.26), -Math.sin(0.26)).y, base: box(shell).min.y, out: at(chest).z - at(body).z, legs: Math.max(...m.model.walk.legs.map((L) => at(L.foot).distanceTo(at(body)))) };
  });
  assert.ok(seen.wind.up > 0.99 && Math.abs(seen.wind.base) < 0.1, `the tower stands on the ground, upright (${seen.wind.up.toFixed(3)}, ${seen.wind.base.toFixed(2)} m)`);
  assert.ok(seen.lands.out > seen.wind.out + 0.6, 'it comes out of the door');
  assert.ok(seen.after.legs > seen.wind.legs + 0.8, `its legs were drawn in (${seen.wind.legs.toFixed(1)} m, then ${seen.after.legs.toFixed(1)})`);
});

test('for the Drowned Bells it hammers the floor with both claws, twice', () => {
  const sp = BOSS_SPECIALS.bellwarden;
  const m = told(crab(), 'chase', 1);
  m.serverSp = [0, 0, 0, 0, 8, 1];
  const low = [];
  const each = () => low.push(Math.max(...m.model.parts.arms.map((a) => box(a.hand).min.y)));
  told(m, `${sp.name}wind`, sp.wind, each);
  told(m, sp.name, sp.strike, each);
  assert.equal(m.special?.failed, undefined);
  const s = (secs) => low.slice(Math.round((sp.wind + secs) / DT) - 2, Math.round((sp.wind + secs) / DT) + 7);
  assert.ok(Math.max(...low.slice(0, Math.round(sp.wind / DT))) > 2, 'both claws are over its head');
  assert.ok(Math.min(...s(0)) < 0.3 && Math.min(...s(0.6)) < 0.3, `they strike at 0 and 0.6 s (${Math.min(...s(0)).toFixed(2)}, ${Math.min(...s(0.6)).toFixed(2)})`);
  assert.ok(Math.max(...s(0.42)) > 1.5, 'and are raised between');
});

test('left alone it shuts itself in, the same on every screen, and nothing of it goes into the floor', () => {
  const mine = told(crab(), 'idle', 1);
  let [shut, low] = [0, 9];
  told(mine, null, 60, (i) => {
    shut = Math.max(shut, mine.warden.hide);
    if (i % 15 === 0) low = Math.min(low, box(mine.model.root).min.y);
  });
  assert.ok(shut > 0.95, `it is shut in (${shut.toFixed(2)})`);
  assert.ok(low > -0.12, `it goes ${low.toFixed(2)} m into the floor`);
  // Someone else, who comes to see it when it has stood there for some time.
  const theirs = told(crab(), 'idle', DT);
  theirs.t = 40;
  told(theirs, null, 61 - 40);
  assert.equal(theirs.warden.habit, mine.warden.habit);
  assert.ok(Math.abs(theirs.warden.hide - mine.warden.hide) < 0.05, `${theirs.warden.hide} and ${mine.warden.hide}`);
});

test('struck down, the tower drops where it stands, goes over on its side with the crab in it, and its lights go out', () => {
  for (const side of [1, -1]) {
    const m = told(crab(), 'chase', 1);
    const tall = box(m.obj).max.y;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const go = (to) => { while (m.deadT < to) m.deadAnim(DT); m.obj.updateMatrixWorld(true); };
    go(FELL.goes - 0.1);
    const { shell, fire } = m.model.parts;
    assert.ok(Math.abs(box(shell).min.y) < 0.15 && way(shell, 0, 1, 0).y > 0.9, 'it stands on its own foot');
    go(FELL.lands + 0.5);
    const all = box(m.obj);
    assert.ok(way(shell, 0, 1, 0).x * side < -0.9, `it goes over to its ${side > 0 ? 'right' : 'left'}`);
    assert.ok(all.max.y < tall * 0.62, `it lies ${all.max.y.toFixed(1)} m high`);
    assert.ok(all.min.y > -0.12 && all.min.y < 0.12, `it lies ${all.min.y.toFixed(2)} m from the ground`);
    assert.ok(m.model.glow.color.r < 0.2 && fire.color.r < 0.2, 'the lights are out');
  }
});
