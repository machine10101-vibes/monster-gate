import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildOrcScout, buildOrcWarrior, buildOrcWarlock } from '../src/entities/orc.js';
import { Monster, LOCAL_ONLY_ONLINE, MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { FX } from '../src/engine/fx.js';
import { FEL_BOLT, felBoltMs, felBoltStrikes } from '../src/data/orcWarband.js';
import { MONSTERS } from '../src/data/catalog.js';
import { STATS } from '../server/content.js';

const meshes = (root) => {
  const list = [];
  root.traverse((o) => { if (o.isMesh) list.push(o); });
  return list;
};

test('the warrior and the warlock are built on the scout\'s body, each with its own gear and poses', () => {
  for (const [build, count] of [[buildOrcWarrior, 15], [buildOrcWarlock, 20]]) {
    const a = build();
    const b = build();
    assert.notEqual(a.mat, b.mat);
    const first = meshes(a.root);
    const second = meshes(b.root);
    assert.equal(first.length, count);
    first.forEach((mesh, i) => {
      assert.equal(mesh.geometry, second[i].geometry, 'copies share their meshes');
      // The fel-lit parts (the warlock's eyes, rune, staff fire and orb) are drawn unlit; the rest takes the hit flash.
      assert.ok(mesh.material === a.mat || mesh.material.isMeshBasicMaterial);
      const box = new THREE.Box3().setFromObject(mesh, true);
      assert.ok(!box.isEmpty() && [...box.min, ...box.max].every(Number.isFinite));
    });
    const lit = first.filter((mesh) => mesh.material !== a.mat).length;
    assert.ok(build === buildOrcWarlock ? lit >= 4 : lit === 0, `fel-lit parts (${lit})`);
    for (const k of ['body', 'head', 'cloth', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'chin']) assert.ok(a.parts[k], k);
    assert.equal(a.parts.ears.length, 2, 'its ears move');
    const weapon = a.parts.elbowR.getObjectByName('orcHand');
    assert.ok(weapon && meshes(weapon).length, 'the weapon is in the right fist');
    const rest = b.parts.elbowR.rotation.x;
    assert.ok(rest < -0.5, 'it stands with its weapon held, not hanging straight down');
    a.parts.elbowR.rotation.x = -0.1;
    a.parts.head.rotation.y = 0.35;
    assert.ok(b.parts.elbowR.rotation.x === rest && b.parts.head.rotation.y === 0, 'a pose stays on its own copy');
  }
  // The scout keeps its own blade, the others share one hand name for their great axe and staff.
  assert.ok(buildOrcScout().parts.elbowR.getObjectByName('scoutHand'));
  const lock = buildOrcWarlock();
  assert.equal(lock.parts.orb.name, 'castOrb');
  assert.equal(lock.parts.orb.parent, lock.parts.elbowL, 'the fel fire gathers in the free hand');
  assert.equal(lock.parts.orb.visible, false);
  assert.equal(buildOrcWarrior().parts.orb, null);
});

test('both new orcs are in the codex, on World 1, and drawn the same way as the scout there', () => {
  for (const type of ['orcwarrior', 'orcwarlock']) {
    const entry = MONSTERS.find((m) => m.id === type);
    assert.ok(entry, `${type} is in the codex`);
    assert.equal(entry.level, STATS[type].level);
    assert.equal(MONSTER_STATS[type].hp, STATS[type].hp);
    assert.equal(MONSTER_STATS[type].dmg, STATS[type].dmg);
    assert.ok(LOCAL_ONLY_ONLINE.has(type), 'only World 1 spawns them online');
    assert.equal(serverAnimState(type, 'windup'), 'windup');
  }
  assert.equal(serverAnimState('orcwarrior', 'attack'), 'bite');
  assert.equal(serverAnimState('orcwarlock', 'attack'), 'cast');
});

test('the fel bolt strikes along its line and misses a hunter who stepped aside', () => {
  assert.equal(felBoltMs(FEL_BOLT.speed), 1000);
  assert.ok(felBoltStrikes(0, 0, 0, 8, 0, 8));
  assert.ok(felBoltStrikes(0, 0, 0, 8, 0.8, 5), 'close to the line, on the way');
  assert.ok(felBoltStrikes(0, 0, 0, 8, 0, 8 + FEL_BOLT.carry - 0.1), 'just past the point it was aimed at');
  assert.ok(!felBoltStrikes(0, 0, 0, 8, FEL_BOLT.width + 0.3, 8), 'a step aside');
  assert.ok(!felBoltStrikes(0, 0, 0, 8, 0, -1), 'behind the warlock');
  assert.ok(!felBoltStrikes(0, 0, 0, 8, 0, 8 + FEL_BOLT.carry + 0.5), 'well past it');
});

const quiet = () => new Proxy({}, { get: () => () => {} });
function screen() {
  const fx = Object.assign(Object.create(FX.prototype), { particles: [] });
  fx.telegraph = () => ({ mesh: new THREE.Object3D(), active: true });
  fx.cancelTelegraph = () => {};
  const vfx = new Proxy({}, { get: () => () => {} });
  fx.vfx = vfx;
  const shots = [];
  return {
    shots,
    scene: new THREE.Scene(),
    world: { heightAt: () => 0, realm: 'over', playable: () => true, zoneAt: () => 0, onDock: () => false, resolve() {} },
    fx, vfx, audio: quiet(), hud: quiet(),
    screenOf: () => [0, 0, false], shake() {}, punch() {}, slowmo() {}, onMonsterKilled() {}, strikeMonster() {},
    spawnProjectile: (o) => shots.push(o),
    player: { pos: { x: 400, y: 0, z: 400 }, dead: false },
    mmo: { entities: { monsters: [] } },
    time: 0,
  };
}

test('on World 1 the warlock gathers its fire and throws a bolt that only shows, at the point World 1 aimed it', () => {
  const game = screen();
  const m = new Monster(game, 'orcwarlock', 10, 10);
  m.serverId = 7;
  game.monsters = [m];
  const row = { id: 7, type: 'orcwarlock', x: 10, y: 0, z: 10, yaw: 0, hp: m.maxHp, maxHp: m.maxHp };
  game.mmo.entities.monsters = [row];
  m.applyServerState({ ...row, state: 'windup', sq: 1 });
  for (let i = 0; i < 30; i++) m.update(1 / 60);
  assert.equal(m.state, 'windup');
  assert.ok(m.model.parts.orb.visible, 'the fel fire shows in its hand while it gathers it');
  assert.equal(game.shots.length, 0);
  m.applyServerState({ ...row, state: 'attack', sq: 2, aim: [10, 1, 18] });
  assert.equal(m.state, 'cast');
  assert.equal(game.shots.length, 1);
  const [shot] = game.shots;
  assert.equal(shot.kind, 'felbolt');
  assert.ok(shot.cosmetic && shot.pierce && shot.dmg === 0, 'looks only: World 1 decides whether it lands');
  const end = [shot.x + shot.vx * shot.life, shot.y + shot.vy * shot.life, shot.z + shot.vz * shot.life];
  end.forEach((v, i) => assert.ok(Math.abs(v - [10, 1, 18][i]) < 0.05, `it bursts where it was aimed (${end})`));
  assert.ok(Math.abs(shot.life - felBoltMs(8) / 1000) < 0.05, 'it flies as long as World 1 waits');
  // The same throw told again (a late copy of the message) does not throw twice.
  m.applyServerState({ ...row, state: 'attack', sq: 2 });
  assert.equal(game.shots.length, 1);
  for (let i = 0; i < 12; i++) m.update(1 / 60);
  assert.equal(m.model.parts.orb.visible, false, 'the fire left its hand');
});

test('each orc holds its weapon the right way round: cleaver edge first, axe and staff head up, axe bit forward', () => {
  const box = (o) => new THREE.Box3().setFromObject(o, true);
  const fistOf = (o) => o.parts.hand.getWorldPosition(new THREE.Vector3());
  const settle = (o) => o.root.updateMatrixWorld(true);
  // The scout's cleaver is up in guard before it: point up and forward, its flat to the side.
  const scout = buildOrcScout();
  settle(scout);
  const blade = box(scout.parts.hand);
  const bs = blade.getSize(new THREE.Vector3());
  assert.ok(bs.z > bs.x * 2, `cleaver flat faces the side (${bs.x.toFixed(2)} wide across, ${bs.z.toFixed(2)} front to back)`);
  const mid = blade.getCenter(new THREE.Vector3());
  assert.ok(mid.y > fistOf(scout).y && mid.z > fistOf(scout).z, 'the cleaver points up and forward, never at the ground');
  // The warrior holds his axe upright before him, head above his fist and the bit facing forward.
  const war = buildOrcWarrior();
  settle(war);
  const fist = fistOf(war);
  const axe = box(war.parts.hand);
  assert.ok(axe.max.y - fist.y > (fist.y - axe.min.y) * 3, 'the axe head stands above the fist');
  assert.ok(axe.getCenter(new THREE.Vector3()).z > fist.z, 'the axe bit faces the way he faces');
  // At the end of the chop the head has come down in front of him.
  const p = war.parts;
  p.armR.rotation.x = -0.95;
  p.elbowR.rotation.x = -0.15;
  p.hand.rotation.x = 2.85;
  settle(war);
  const hit = box(p.hand).getCenter(new THREE.Vector3());
  const f2 = fistOf(war);
  assert.ok(hit.z > f2.z + 0.3 && hit.y < f2.y + 0.2, 'the chop lands in front of him, head low');
  // The warlock's staff stands upright out of its fist, the skull high above it.
  const lock = buildOrcWarlock();
  settle(lock);
  const staff = box(lock.parts.hand);
  const ss = staff.getSize(new THREE.Vector3());
  assert.ok(ss.y > ss.z * 3 && staff.max.y - fistOf(lock).y > ss.y * 0.5, 'the staff stands upright, skull up');
});

test('Casindora raiders share geometry and use the correct World 1 attacks', () => {
  for (const type of ['darkelfscout', 'darkdwarfcannoneer', 'darkelfrogue', 'darkdwarfhunter', 'darkelfmage', 'darkdwarfwarrior']) {
    const ranged = type === 'darkelfmage' || type === 'darkdwarfcannoneer' || type === 'darkdwarfhunter';
    const game = screen();
    const m = new Monster(game, type, 10, 10);
    const other = new Monster(game, type, 10, 10);
    assert.equal(meshes(m.model.root)[0].geometry, meshes(other.model.root)[0].geometry);
    assert.notEqual(m.model.mat, other.model.mat);
    assert.equal(MONSTERS.find(entry => entry.id === type).level, STATS[type].level);
    assert.ok(LOCAL_ONLY_ONLINE.has(type));
    m.serverId = 7;
    game.monsters = [m];
    const row = { id: 7, type, x: 10, y: 0, z: 10, yaw: 0, hp: m.maxHp, maxHp: m.maxHp };
    game.mmo.entities.monsters = [row];
    m.applyServerState({ ...row, state: 'windup', sq: 1 });
    for (let i = 0; i < 20; i++) m.update(1 / 60);
    m.applyServerState({ ...row, state: 'attack', sq: 2, aim: [10, 1, 18] });
    m.update(1 / 60);
    assert.equal(m.state, ranged ? 'cast' : 'bite');
    assert.equal(game.shots.length, ranged ? 1 : 0);
    if (ranged) {
      assert.equal(game.shots[0].kind, type === 'darkelfmage' ? 'moonbolt' : type === 'darkdwarfhunter' ? 'hunterbolt' : 'cannonball');
      assert.equal(game.shots[0].dmg, 0);
      if (type === 'darkelfmage') assert.ok(m.model.parts.orb);
      else assert.ok(m.model.parts.gun.position.z < 0.12);
    }
  }
});

test('solo camp raiders land one blade hit or fire one damaging projectile per attack', () => {
  for (const type of ['darkelfscout', 'darkdwarfcannoneer', 'darkelfrogue', 'darkdwarfhunter', 'darkelfmage', 'darkdwarfwarrior']) {
    const game = screen();
    const melee = type === 'darkdwarfwarrior' || type === 'darkelfscout' || type === 'darkelfrogue';
    const hits = [];
    game.player.pos = new THREE.Vector3(10, 0, melee ? 11.3 : 17);
    game.player.hurt = damage => hits.push(damage);
    const m = new Monster(game, type, 10, 10);
    game.monsters = [m];
    m.state = 'chase';
    m.cd = 0;
    for (let i = 0; i < 150 && m.state !== 'recover'; i++) m.update(1 / 60);
    assert.equal(m.state, 'recover');
    assert.deepEqual(hits, melee ? [STATS[type].dmg] : []);
    assert.deepEqual(game.shots.map(s => [s.kind, s.dmg]), melee ? [] : [[type === 'darkelfmage' ? 'moonbolt' : type === 'darkdwarfhunter' ? 'hunterbolt' : 'cannonball', STATS[type].dmg]]);
  }
});

test('dark raiders use the articulated warband rig and carry their weapons on the right joints', () => {
  for (const type of ['darkelfscout', 'darkelfrogue', 'darkdwarfcannoneer', 'darkdwarfhunter', 'darkelfmage', 'darkdwarfwarrior']) {
    const { root, parts } = new Monster(screen(), type, 10, 10).model;
    for (const side of ['L', 'R']) {
      assert.equal(parts['elbow' + side].parent, parts['arm' + side]);
      assert.equal(parts['knee' + side].parent, parts['leg' + side]);
    }
    assert.equal(parts.cloth.parent, parts.body.parent);
    assert.ok(meshes(root).every(mesh => mesh.userData.sharedGeo));
    if (type === 'darkelfmage' || type === 'darkdwarfwarrior') {
      assert.equal(parts.hand.parent, parts.elbowR);
      // The orb rides in the hand, which hangs from its own wrist.
      if (type === 'darkelfmage') assert.ok(parts.orb.parent.parent === parts.elbowL && parts.orb.parent !== parts.elbowL);
    } else if (type.startsWith('darkelf')) {
      assert.ok(parts.elbowR.getObjectByName('dagger'));
      assert.equal(!!parts.elbowL.getObjectByName('dagger'), type === 'darkelfrogue');
    } else {
      assert.equal(parts.muzzle.parent, parts.gun);
      assert.ok(parts.muzzle.position.z > 0);
    }
  }
});
