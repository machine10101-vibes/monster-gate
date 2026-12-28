import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_SPHINX_RAGE, GREAT_SPHINX_SKILLS as SK } from '../src/data/greatSphinx.js';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { DOWN } from '../src/entities/sphinx.js';
import { screen } from './support/monsterScreen.js';

/** Ankharet's body (src/entities/sphinxForm.js) and how she goes about it (src/entities/sphinx.js), as World 1 drives her. */
const DT = 1 / 60;
const SPHINX = 'greatsphinx';
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const at = (o) => { o.updateWorldMatrix(true, false); return o.localToWorld(V()); };
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);

function sphinx(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, SPHINX, 0, 0);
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
/** One of her attacks from the first moment of it until she is herself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how = {}) {
  const m = sphinx('chase', how);
  run(m, 1.6);
  // (Hurt, she winds up in less time.)
  const wind = SK[name].wind / (how.hp < 0.5 ? GREAT_SPHINX_RAGE : 1);
  let s = -wind;
  for (const [state, secs, speed] of [[`${name}wind`, wind], [name, SK[name].strike, (SK[name].lunge || 0) / SK[name].strike], ['recover', 0.8], ['chase', 0.6]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
const paws = (m) => m.model.walk.legs.slice(0, 2).map((L) => box(L.foot));
const span = (m) => { const b = m.model.parts.wings.reduce((t, w) => t.union(box(w.a)), new THREE.Box3()); return b.max.x - b.min.x; };
function dies(loot = [1]) {
  const m = sphinx('chase');
  run(m, 1.4);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot });
  return m;
}

test('every light on her burns by itself, and the carving is shared', () => {
  const [a, b] = [MONSTER_BUILDERS[SPHINX](), MONSTER_BUILDERS[SPHINX]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60 && one.every((m, i) => m.geometry === two[i].geometry), `${one.length} pieces`);
  for (const k of ['eyes', 'beetle', 'sunlight']) {
    assert.ok(one.some((m) => m.material === a.parts[k]), `${k} is on her`);
    assert.notEqual(a.parts[k], b.parts[k]);
  }
  assert.notEqual(a.till, b.till, 'and one of her turned to stone leaves the rest as they are');
});

test('she waits lying down with her paws out before her and her head up, and gets to her feet for a hunter', () => {
  const m = sphinx('idle');
  run(m, 2);
  const [back, head] = [at(m.model.parts.body).y, box(m.model.parts.head)];
  assert.ok(head.max.y > 6 && head.max.y < 9.5, `the crown of her head as she lies: ${head.max.y}`);
  for (const p of paws(m)) assert.ok(Math.abs(p.min.y) < 0.2 && p.max.z > head.max.z + 0.3, `a paw out before her face: ${p.min.y}, ${p.max.z} and ${head.max.z}`);
  const low = Math.min(box(m.model.parts.body.children[0]).min.y, box(m.model.parts.rump.children[0]).min.y);
  assert.ok(low > -0.1 && low < 1.2, `her belly is on the floor: ${low}`);
  m.stateN++;
  m.applyServerAnimState('chase');
  run(m, 1.8);
  assert.ok(at(m.model.parts.body).y > back + 2.4, 'up on her feet');
  assert.ok(box(m.model.parts.head).max.y > 10.2, `and eleven metres high: ${box(m.model.parts.head).max.y}`);
});

test('shut, her wings stand arched over her back, and the ends of them are off the floor even as she lies', () => {
  for (const state of ['chase', 'idle']) {
    const m = sphinx(state);
    run(m, 2.4);
    for (const w of m.model.parts.wings) {
      const [root, wrist, tip] = [at(w.a), at(w.c), at(w.tip)];
      assert.ok(wrist.y > root.y + 1.2, `${state}, the wrist over the shoulder: ${(wrist.y - root.y).toFixed(2)} m`);
      assert.ok(tip.z < wrist.z - 3 && tip.y < wrist.y - 1.5, `${state}, the ends behind her and lower`);
      assert.ok(box(w.a).min.y > -0.1, `${state}: ${box(w.a).min.y.toFixed(2)} m`);
    }
  }
});

test('the paw goes up beside her crown and comes down in the middle of the ring, whichever paw it is', () => {
  const which = new Set();
  for (let n = 0; n < 6; n++) {
    let high = [0, 0];
    let hit = null;
    const m = attack('pawfall', (k, s) => {
      const p = paws(k);
      if (s < -0.05) high = high.map((h, i) => Math.max(h, p[i].max.y));
      if (hit == null && s >= 0) hit = p;
    }, { id: `m${n}` });
    const i = high[0] > high[1] ? 0 : 1;
    which.add(i);
    assert.ok(high[i] > 9, `${high[i]} m up`);
    assert.ok(Math.abs(hit[i].min.y) < 0.35, `it is on the floor as it lands: ${hit[i].min.y}`);
    const mid = hit[i].getCenter(V());
    assert.ok(Math.hypot(mid.x, mid.z - SK.pawfall.off) < 2.4, `it lands at ${mid.x.toFixed(1)}, ${mid.z.toFixed(1)}, and the ring is ${SK.pawfall.off} out`);
    assert.ok(m);
  }
});

test('both paws go across the whole of the band she marks, one after the other', () => {
  const far = [[9, -9], [9, -9]];
  const when = [null, null];
  attack('clawrend', (m, s) => {
    if (s < -0.12 || s > 0.4) return;
    paws(m).forEach((p, i) => {
      const x = p.getCenter(V()).x;
      if (when[i] == null && Math.abs(x) < 0.5) when[i] = s;
      far[i] = [Math.min(far[i][0], x), Math.max(far[i][1], x)];
    });
  });
  for (const [a, b] of far) assert.ok(b - a > 2.6, `it goes from ${a} to ${b}`);
  assert.ok(Math.min(...far.map((f) => f[0])) < -2 && Math.max(...far.map((f) => f[1])) > 2, 'out to either side of her');
});

test('she is off the floor as she springs, and down on both paws where it ends', () => {
  let high = 0;
  let end = null;
  attack('pounce', (m, s) => {
    const p = paws(m);
    if (s > 0.1 && s < 0.45) high = Math.max(high, Math.min(...m.model.walk.legs.map((L) => box(L.foot).min.y)));
    if (end == null && s >= 0.62) end = p;
  });
  assert.ok(high > 0.8, `all four feet are ${high} m up`);
  for (const p of end) assert.ok(Math.abs(p.min.y) < 0.35, `down: ${p.min.y}`);
});

test('she looks up, and the obelisk is over the mark; it is on the floor there as the blow lands, and then the floor has it', () => {
  const seen = [];
  let up = 0;
  const m = attack('obeliskfall', (k, s) => {
    const o = k.model.parts.obelisk;
    up = Math.min(up, k.model.parts.head.rotation.x + k.model.parts.neck.rotation.x + k.model.parts.body.rotation.x);
    if (o.visible) seen.push({ s, p: at(o), top: box(o).max.y });
  });
  assert.ok(up < -0.9, `her face is to the roof: ${up}`);
  assert.ok(seen[0].p.y > 20, `it starts ${seen[0].p.y} m up`);
  for (const q of seen) assert.ok(Math.hypot(q.p.x, q.p.z - SK.obeliskfall.off) < 0.3, `over the mark: ${q.p.x}, ${q.p.z}`);
  const land = seen.find((q) => q.s >= 0);
  assert.ok(land && Math.abs(land.p.y) < 0.9 && land.top > 4, `it stands there as it lands: ${land?.p.y}, ${land?.top}`);
  assert.ok(seen.at(-1).top < 1.6 && !m.model.parts.obelisk.visible, `and goes down into the floor: ${seen.at(-1).top}`);
});

test('for the ring of light she is up on her hind legs with her wings to the walls and the scarab alight, and down on both paws', () => {
  let [tall, wide, bright] = [0, 0, 0];
  let down = null;
  const m = attack('sunstamp', (k, s) => {
    if (s < -0.05) { tall = Math.max(tall, Math.min(...paws(k).map((p) => p.min.y))); wide = Math.max(wide, span(k)); bright = Math.max(bright, k.model.parts.beetle.color.r); }
    if (down == null && s >= 0.02) down = paws(k);
  });
  assert.ok(tall > 5, `both paws ${tall} m up`);
  assert.ok(wide > 22, `her wings ${wide} m across`);
  assert.ok(bright > 1.5 && m.model.parts.beetle.color.r < 1, `the scarab: ${bright}`);
  for (const p of down) assert.ok(Math.abs(p.min.y) < 0.4, `down: ${p.min.y}`);
});

test('her eyes are shut while the light gathers and open as it goes out of them, with the sun behind her', () => {
  const lids = [];
  attack('sungaze', (m, s) => lids.push([s, m.model.parts.lids[0].rotation.x, m.model.parts.sun.visible]), { hp: 0.4 });
  const when = (a, b) => lids.filter(([s]) => s > a && s < b);
  assert.ok(when(-0.6, -0.1).every(([, r, sun]) => r > 0.7 && sun), 'shut');
  assert.ok(when(0.06, 0.8).every(([, r, sun]) => r < -1 && sun), 'open');
});

test('struck down she lies as she lay before anyone came, is stone from the paws up, and then sand from the crown down', () => {
  const m = dies(null);
  const { till } = m.model;
  run(m, DOWN.laid + 0.3);
  assert.ok(at(m.model.parts.body).y < 2.9, 'she is down');
  assert.ok(m.model.parts.head.getWorldDirection(V()).z > 0.8, 'and looks straight ahead');
  const stone = [];
  run(m, DOWN.blows - DOWN.laid - 0.3, { seen: () => stone.push(till.value.y) });
  assert.ok(stone.every((v, i) => !i || v >= stone[i - 1]) && stone.at(-1) > box(m.model.parts.cobra).max.y, `the stone is over her crown: ${stone.at(-1)}`);
  const still = m.model.parts.head.getWorldQuaternion(new THREE.Quaternion());
  const goes = [];
  run(m, DOWN.gone - DOWN.blows - 0.05, { seen: () => goes.push(till.value.z) });
  assert.ok(m.model.parts.head.getWorldQuaternion(new THREE.Quaternion()).angleTo(still) < 0.02, 'stone does not move');
  assert.ok(goes.every((v, i) => !i || v <= goes[i - 1]) && goes.at(-1) < 0, `and there is none of her left: ${goes.at(-1)}`);
  assert.ok(m.lasts >= DOWN.gone, 'the body stays for all of it');
});

test('her shadow goes with her', () => {
  const m = dies(null);
  const shades = () => meshes(m.model.root).filter((o) => o.customDepthMaterial);
  run(m, DOWN.blows - 0.2);
  assert.equal(shades().length, 0);
  run(m, 0.5);
  assert.equal(shades().length, meshes(m.model.root).length);
  assert.equal(new Set(shades().map((o) => o.customDepthMaterial)).size, 1, 'one material for all of her');
});

test('with something on her for a hunter to find she stays, a statue', () => {
  const m = dies([1]);
  run(m, DOWN.gone + 2);
  assert.ok(m.model.till.value.z > 100 && m.model.till.value.y > 9, 'all stone, and all there');
  assert.ok(m.obj.scale.y > 2.4, 'and as big as she was');
});

test('she sits up before the sun for the Wheel, and beats her wings as each half of it falls', () => {
  assert.equal(BOSS_SPECIALS.greatsphinx.name, 'sunwheel');
  const sp = BOSS_SPECIALS.greatsphinx;
  const s = screen(SPHINX, 3);
  const flaps = [];
  let T = 5000;
  const on = (state, secs, from, more) => {
    s.tell(T, { state, ...more });
    for (let t = DT; t < secs; t += DT) {
      s.frame((T += DT), DT);
      flaps.push([from + t, s.m.sphinx.wing.flap, s.m.model.parts.sun.visible]);
    }
  };
  on('chase', 1.4, -99);
  on(`${sp.name}wind`, sp.wind, -sp.wind, { sp: [0, 0, 0, 0, 8, 1] });
  on(sp.name, sp.strike, 0);
  const near = (t) => flaps.find(([when]) => when >= t);
  assert.ok(near(-0.16)[1] > 0.9 && near(0.1)[1] < 0, 'up, and down for the first');
  assert.ok(near(0.74)[1] > 0.9 && near(0.95)[1] < 0, 'and up, and down for the second');
  assert.ok(near(0)[2], 'and the sun is there');
});
