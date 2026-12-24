import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { GROUND, cleanGroundDrop, groundPhase, groundToss } from '../src/data/groundItems.js';
import { Snowfall } from '../src/world/snowfall.js';
import { Ashfall } from '../src/world/ashfall.js';
import { ClockBits, clockPuffs, seededBurst, seededRng, spotSeed, wrapNear } from '../src/world/ambientClock.js';
import { blendAct, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { petStride, petStrideRate } from '../src/world/petModels.js';
import { keepBuffAuras } from '../src/systems/skillfx.js';
import { MmoClient } from '../src/net/mmo.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a drop request is checked: known items only, whole stacks, gear one at a time', () => {
  assert.deepEqual(cleanGroundDrop({ kind: 'part', item: 'budgescale', qty: 3.7 }), { kind: 'material', id: 'budgescale', qty: 3 });
  assert.deepEqual(cleanGroundDrop({ kind: 'good', item: 'bones', qty: 5000 }), { kind: 'good', id: 'bones', qty: GROUND.maxQty });
  assert.deepEqual(cleanGroundDrop({ kind: 'gear', item: 'demonsword', qty: 9 }), { kind: 'gear', id: 'demonsword', qty: 1 });
  assert.deepEqual(cleanGroundDrop({ kind: 'held', item: 'potion', qty: 2 }), { kind: 'held', id: 'potion', qty: 2 });
  for (const bad of [{ kind: 'gold', item: 'gold', qty: 9 }, { kind: 'good', item: 'NOPE', qty: 1 }, { kind: 'good', item: 'bones', qty: 0 }, { kind: 'held', item: 'blade', qty: 1 }, null]) {
    assert.equal(cleanGroundDrop(bad), null);
  }
});

test('a dropped stack flies, lands, bobs and turns the same on every screen', () => {
  const item = { id: 'g123', x: 10, z: 20, fx: 8.6, fz: 20 };
  const mid = groundToss(item, GROUND.tossS / 2);
  assert.ok(mid.x > 8.6 && mid.x < 10 && mid.lift > 1, 'half way, in the air');
  assert.deepEqual(groundToss(item, 5), { x: 10, z: 20, lift: 0, landed: true });
  assert.equal(groundPhase('g123'), groundPhase('g123'));
  assert.notEqual(groundPhase('g123'), groundPhase('g124'));
  // The client places World 1 stacks by World 1's clock and never pulls them toward its own hunter.
  const main = src('../src/main.js');
  assert.match(main, /const T = sceneClock\(\) \+ k\.phase \* 10;/);
  assert.match(main, /if \(k\.serverGround\) \{\n\s+this\.updateGroundPickup\(k, P\);/);
  assert.match(main, /if \(this\.mmo\?\.groundReady\) return this\.dropToWorld\(spec\);/);
});

test('two screens see the same snow and ash flakes in the same places, whatever their cameras', () => {
  const scene = new THREE.Scene();
  for (const Kind of [Snowfall, Ashfall]) {
    const a = new Kind(scene);
    const b = new Kind(scene);
    const T = 1_765_000_123.25;
    const camA = { x: 100, y: 20, z: -40 };
    const camB = { x: 112, y: 22, z: -31 };
    const pa = new Float32Array(3);
    const pb = new Float32Array(3);
    let shared = 0;
    for (let i = 0; i < a.count; i++) {
      a.place(i, T, camA.x, camA.y, camA.z, pa, 0);
      b.place(i, T, camB.x, camB.y, camB.z, pb, 0);
      const inB = Math.abs(pa[0] - camB.x) < b.box.x - 0.5 && Math.abs(pa[1] - camB.y) < b.box.y - 0.5 && Math.abs(pa[2] - camB.z) < b.box.z - 0.5;
      if (!inB) continue;
      shared++;
      for (let j = 0; j < 3; j++) assert.ok(Math.abs(pa[j] - pb[j]) < 1e-3, `${Kind.name} flake ${i} is in the same place on both screens`);
    }
    assert.ok(shared > a.count / 3, `${Kind.name}: most flakes are in both views (${shared})`);
    // A moment later the flakes have moved: falling, not frozen.
    a.place(1, T + 0.5, camA.x, camA.y, camA.z, pb, 0);
    a.place(1, T, camA.x, camA.y, camA.z, pa, 0);
    assert.notDeepEqual([...pa], [...pb]);
  }
  assert.equal(wrapNear(105, 0, 46), 105 - 92);
});

test('chimney smoke and forge sparks puff on the world clock: the same puffs, with the same dice, on every screen', () => {
  const early = {};
  const late = {};
  clockPuffs(early, 7, 1000.0);
  const a = clockPuffs(early, 7, 1000.5);
  clockPuffs(late, 7, 1000.3);
  const b = clockPuffs(late, 7, 1000.5);
  const ka = a.map((p) => p.k);
  for (const p of b) assert.ok(ka.includes(p.k), 'the later screen gives off the same puffs, none of its own');
  assert.deepEqual(clockPuffs({}, 7, 5000.5).length, 1, 'a fresh screen does not make up the past');
  const ra = seededRng(spotSeed(12.5, -3, 1), 42);
  const rb = seededRng(spotSeed(12.5, -3, 1), 42);
  for (let i = 0; i < 8; i++) assert.equal(ra(), rb());
  const shots = [[], []];
  for (const s of shots) seededBurst({ emit: (...args) => s.push(args) }, seededRng(9, 9), 1, 2, 3, [1, 2], 3, 1, 0.1, 1, 9, 1, 0.1);
  assert.deepEqual(shots[0], shots[1], 'the same burst, the same way');
  // The world's emitters use it; the snow, ash, motes and torch flicker have no dice of their own left.
  const main = src('../src/main.js');
  assert.match(main, /clockPuffs\(s\.puffs, 7\)/);
  assert.match(main, /clockPuffs\(a\.puffs, 8\)/);
  assert.match(main, /clockPuffs\(s\.sparkPuffs, 8\)/);
  for (const f of ['../src/world/snowfall.js', '../src/world/ashfall.js']) assert.doesNotMatch(src(f), /Math\.random/);
  assert.match(src('../src/engine/fx.js'), /uTime\.value = sceneClock\(\);/);
  assert.match(src('../src/world/world.js'), /phase\[i\] = seedHash\(spotSeed\(s\.x, s\.z, 0x7c4\)\) \* 10;/);
});

test('a den\'s drifting bits are where World 1\'s clock says, whenever a screen came in', () => {
  const den = () => {
    const bits = new ClockBits(12, 0x7e17);
    const state = Array.from({ length: 12 }, (_, k) => ({ phase: bits.fixed(k)() * 6 }));
    const respawn = (k) => {
      const s = state[k];
      s.x = bits.r() * 20;
      s.y = 5 + bits.r() * 3;
      s.vy = -(0.5 + bits.r());
      s.max = 3 + bits.r() * 4;
    };
    const move = (s, dt) => {
      s.age += dt;
      s.x += Math.sin(s.age * 1.7 + s.phase) * 0.3 * dt;
      s.y += s.vy * dt;
    };
    return { bits, state, step: (T) => state.forEach((s, k) => bits.tick(k, s, T, respawn, move)) };
  };
  const a = den();
  const b = den();
  // Screen a has watched for a while, frame by frame; screen b walks in later.
  for (let T = 5000; T < 5009; T += 1 / 60) a.step(T);
  a.step(5009.25);
  b.step(5009.25);
  for (let k = 0; k < 12; k++) {
    assert.ok(Math.abs(a.state[k].x - b.state[k].x) < 1e-3, `bit ${k}: same x`);
    assert.ok(Math.abs(a.state[k].y - b.state[k].y) < 1e-3, `bit ${k}: same y`);
    assert.ok(Math.abs(a.state[k].age - b.state[k].age) < 1e-9, `bit ${k}: same age`);
  }
  const dens = ['velthraDen', 'quagmawDen', 'skyrendDen', 'grimthreshDen', 'iceDen'];
  for (const d of dens) {
    const f = src(`../src/world/${d}.js`);
    assert.doesNotMatch(f, /Math\.random/, `${d} has no dice of its own`);
    assert.match(f, /clock\.tick\(k, s, T, respawn, move\);/, `${d} runs its bits on the clock`);
  }
  // The rebuilt dens draw their dust, sparks, fire, water and falling sand from the clock alone: nothing is kept from frame to frame.
  for (const d of ['darksycleDen', 'varkarnDen', 'wardedDen', 'tideDen', 'morrowgauntDen', 'bellwardenDen', 'volcanoDen', 'budgeNest']) assert.match(src(`../src/world/${d}.js`), /time\.value = worldSeconds\(\) % 4096;|const t = worldSeconds\(\) % 4096;\s+made\.time\.value = t;/, `${d} runs its bits on the clock`);
  for (const d of ['darksycleDen', 'darksycleProps', 'varkarnDen', 'hollowProps', 'wardedDen', 'titanFold', 'foldProps', 'emberdeep', 'emberProps', 'tideDen', 'seaProps', 'morrowgauntDen', 'barrowProps', 'bellwardenDen', 'belfryProps', 'volcanoDen', 'craterProps', 'budgeNest', 'nestProps', 'nestAir', 'denCraft', 'denStone']) assert.doesNotMatch(src(`../src/world/${d}.js`), /Math\.random|performance\.now|Date\.now/, `${d} has no dice or clock of its own`);
});

test('a pet\'s stride rides with its owner\'s act, runs forward across the turn, and older acts still pass', () => {
  const pet = ['wolf', 1, 2, 3, 0.5, 6, 0, 0, 4, 1, 6.1];
  const act = captureAct({ state: 'idle', stateT: 0, stateDur: 0 }, { pet, crate: true });
  assert.equal(act.pe.length, 11);
  assert.equal(act.sc, 1, 'an open storage crate rides too');
  const clean = cleanAct(JSON.parse(JSON.stringify(act)));
  assert.equal(clean.pe[10], 6.1);
  assert.equal(clean.sc, 1);
  assert.equal(cleanAct({ s: 'idle', pe: pet.slice(0, 10) }).pe.length, 10, 'an older client\'s pet still shows');
  const later = { ...clean, pe: [...clean.pe.slice(0, 10), 0.3] };
  const mid = blendAct(clean, later, 0.5);
  const TAU = Math.PI * 2;
  assert.ok(Math.abs(mid.pe[10] - ((6.1 + ((0.3 - 6.1 + TAU) % TAU) / 2) % TAU)) < 1e-9, 'forward over the turn, never back');
  assert.ok(petStrideRate('boar', 1) < petStrideRate('cheetah', 1));
  const s = petStride(6.2, 'wolf', 1, 0.1);
  assert.ok(s >= 0 && s < TAU);
  const sc = src('../src/systems/skillcast.js');
  assert.match(sc, /if \(Number\.isFinite\(stride\)\) w\.legPh = stride;/);
  assert.match(sc, /animatePet\(w\.model, sceneClock\(\), \{\s*speed: pace, attack, phase: w\.legPh \|\| 0, lift,\s*pouncing: !!w\.pounce, turn: w\.turn, landing: w\.landing \|\| 0,\s*\}\);/);
});

test('a hunter seen only after their War Cry or Pack Tactics still shows the rest of its aura', () => {
  const made = [];
  const game = {
    player: { warcryT: 3, packT: 0, pos: new THREE.Vector3() },
    vfx: { add: (o) => (made.push(o), o), density: 1, spark() {}, glowNow() {} },
  };
  keepBuffAuras(game);
  assert.ok(game.vfxAuras.warcry, 'the war cry aura is drawn');
  assert.ok(!game.vfxAuras.pack, 'no pack aura without the buff');
  keepBuffAuras(game);
  assert.equal(made.length, 1, 'one aura, not one a frame');
  game.player.warcryT = 0;
  assert.equal(made[0].update(0.016, made[0]), false, 'and it ends with the buff');
  assert.match(src('../src/net/remoteFx.js'), /keepBuffAuras\(g\);/);
});

test('a PvP blow flushes and bursts the struck hunter like a monster\'s blow', () => {
  const calls = [];
  const player = { hp: 20, pos: { x: 0, y: 0, z: 0 }, facing: { x: 0, z: 1 }, hurtFx: (...a) => calls.push(a) };
  const game = { player, remotes: new Map([['b', { x: 3, z: 4 }]]), refreshHud() {} };
  const fake = { game, you: { id: 'a' }, nearby: new Map(), updatePvpBoard() {} };
  MmoClient.prototype.onFrame.call(fake, JSON.stringify({ v: 1, type: 'pvp_hit', target: 'a', attacker: 'b', damage: 5, hp: 15 }));
  assert.equal(player.hp, 15);
  assert.ok(player.hurtT > 0.3, 'flushed red (the act carries it to every screen)');
  assert.deepEqual(calls, [[3, 4, false]], 'the burst from the attacker\'s side (and told to every screen)');
  MmoClient.prototype.onFrame.call(fake, JSON.stringify({ v: 1, type: 'pvp_hit', target: 'a', attacker: 'b', damage: 0, hp: 15 }));
  assert.equal(calls.length, 1, 'a miss draws nothing');
});

test('the storage crate lid opens on every screen while any hunter nearby uses it', () => {
  const main = src('../src/main.js');
  assert.match(main, /if \(r\.act\?\.sc && Math\.hypot\(r\.x - crate\.x, r\.z - crate\.z\) < 4\.8\) open = true;/);
  assert.match(src('../src/net/worldView.js'), /crate: !!this\.game\?\.crateInUse/);
  assert.match(src('../src/world/world.js'), /for \(const crate of this\.storageCrates\(\)\)/);
  assert.match(main, /for \(const crate of this\.world\.storageCrates\(\)\)/);
});

test('what spills from a full bag on World 1 lies on the shared ground, not on one screen', async () => {
  const { Gathering } = await import('../src/systems/gather.js');
  const sent = [];
  const local = [];
  const game = {
    progress: { addGood: (id, n) => n - 2 },
    hud: { toast() {} },
    mmo: { groundReady: true, dropToGround: (...a) => sent.push(a) },
    dropStack: (...a) => local.push(a),
  };
  assert.equal(Gathering.prototype.bagGood.call({ game }, 'trout', 3, 1, 2, 3), 1);
  assert.deepEqual(sent, [['good', 'trout', 2]]);
  assert.equal(local.length, 0);
});
