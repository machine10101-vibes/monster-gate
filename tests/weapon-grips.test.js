import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

// Every two-legged enemy that carries a weapon in its right hand, by how it holds it between blows.
const BLADES = ['orcscout', 'darkelfscout', 'darkelfrogue', 'darkdwarfwarrior', 'darkdwarfaxe', 'yetiking'];
const GUARDED = ['demonknight', 'demonthroneguard', 'hellmarshal', 'shadowking', 'holyknight', 'holythroneguard', 'keepwarden', 'pirate', 'corsair', 'cursedpirate', 'drownedpirate', 'gunner', 'firstmate', 'pirateking', 'darkelfblade', 'shadowguard', 'darkprince',
  'slagmaster', 'cyclopsbrute', 'cinderthrall', 'furnacewarden', 'hellbrute', 'tombjackal', 'embalmer'];
const SHOULDERED = ['blackrockking', 'cyclopsking', 'magmalord'];
const STAVES = ['herdmaster', 'stoneseer', 'flamecaller', 'holylightbearer', 'demonhellcaster', 'sunvizier'];
/** On its butt beside him at his post, and up and forward in both hands for a hunter. */
const GROUNDED = ['courtthrall'];

const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const field = () => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
});

/** The way each held weapon points, from the fist to its head. */
function weapons({ parts, root, fighter }) {
  root.updateMatrixWorld(true);
  const way = (o, x, y, z) => new THREE.Vector3(x, y, z).transformDirection(o.matrixWorld);
  // One whose fist turns only as far as a wrist goes: the weapon itself, not the fist round it.
  // (The Pirate King lays his other weapon, a blunderbuss, back on his shoulder: `muzzle` looks after that.)
  if (fighter?.weapon?.wrist) return [fighter.weapon, fighter.second].filter((w) => w && w.node.visible && !(parts.cape && w.node === parts.gun)).map((w) => way(w.node, 0, w.way ?? 1, 0));
  // What hangs on the model itself, and has both his hands come to it, one or none.
  if (parts.block && parts.pole) return [way(parts.pole, 0, 1, 0)];
  if (parts.swords) return parts.swords.map((o) => way(o, 0, 1, 0));
  return parts.blades?.length ? parts.blades.map((b) => way(b, 0, -1, 0)) : [way(parts.handR, 0, 0, 1)];
}

/**
 * Checks the hold as built (the codex and the landing page draw that), standing, and through a full stride. How far
 * into a breath they are goes by World 1's clock and by the number each is made with, so the test sets both, and looks at three.
 */
function eachHold(type, check) {
  check(weapons(MONSTER_BUILDERS[type]()), `${type} as built`);
  const real = Date.now;
  try {
    for (const [start, phase] of [[0, 9.1], [16900, 9.1], [27300, 4.7]]) {
      let now = 1798286000000 + start;
      Date.now = () => now;
      const m = new Monster(field(), type, 0, 0);
      Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, phase, orbitDir: 1 });
      for (const [state, speed] of [['idle', 0], ['chase', 2.6]]) {
        m.state = state;
        for (let i = 1; i <= 90; i++) {
          now += 1000 / 60;
          m.t = i / 60;
          m.z += speed / 60;
          m.animate(1 / 60, 12);
          if (i > 30) check(weapons(m.model), `${type} ${state}`);
        }
      }
    }
  } finally {
    Date.now = real;
  }
}

test('no blade, axe or club is carried pointing at the ground: up and forward, in guard', () => {
  for (const type of [...BLADES, ...GUARDED]) {
    eachHold(type, (ways, at) => {
      // Malgrath wears his other blade at his belt until somebody comes for him.
      assert.equal(ways.length, ['darkelfrogue', 'keepwarden', 'gunner'].includes(type) || at === 'hellmarshal chase' ? 2 : 1, at);
      for (const w of ways) assert.ok(w.y > 0.25 && w.z > 0.4, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
    });
  }
});

test('nor in anything those with habits of their own do between fights, however long they stand about', () => {
  for (const type of ['orcscout', 'darkelfscout', 'darkelfrogue', 'darkdwarfwarrior', 'darkdwarfaxe', 'slagmaster', 'cyclopsbrute', 'cinderthrall', 'furnacewarden', 'pirate', 'corsair', 'gunner', 'drownedpirate', 'firstmate', 'pirateking', 'darkelfblade', 'shadowguard', 'darkprince', 'demonknight', 'holyknight', 'holythroneguard', 'keepwarden', 'yetiking']) {
    for (const id of ['m1', 'm2', 'm3']) {
      const m = new Monster(field(), type, 0, 0);
      Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, serverId: id, state: 'idle' });
      for (let i = 1; i <= 60 * 45; i++) {
        m.t = i / 60;
        m.animate(1 / 60, 12);
        if (i < 30 || i % 5) continue;
        for (const w of weapons(m.model)) assert.ok(w.y > 0.25 && w.z > 0.4, `${type} ${id} at ${m.t.toFixed(1)} s: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
      }
    }
  }
});

test('the Pirate King never lets the mouth of his blunderbuss hang, on his shoulder or off it', () => {
  const m = new Monster(field(), 'pirateking', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, serverId: 'm1' });
  for (let i = 1; i <= 60 * 45; i++) {
    m.t = i / 60;
    m.state = i % 1200 < 900 ? 'idle' : 'chase';
    m.animate(1 / 60, 12);
    if (i % 5) continue;
    m.model.root.updateMatrixWorld(true);
    const { node, way = 1 } = m.model.fighter.second;
    const up = new THREE.Vector3(0, way, 0).transformDirection(node.matrixWorld).y;
    assert.ok(up > -0.15, `at ${m.t.toFixed(1)} s: up ${up.toFixed(2)}`);
  }
});

test('the hammer kings carry their great weapons on the shoulder', () => {
  for (const type of SHOULDERED) eachHold(type, ([w], at) => assert.ok(w.y > 0.5 && w.z < 0, `${at}: up ${w.y.toFixed(2)}, back ${w.z.toFixed(2)}`));
});

test('nor does the King Under the Black Rock ever take his down, whatever else he does as he stands there', () => {
  for (const id of ['m1', 'm2']) {
    const m = new Monster(field(), 'blackrockking', 0, 0);
    Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, serverId: id, state: 'idle' });
    for (let i = 1; i <= 60 * 50; i++) {
      m.t = i / 60;
      m.animate(1 / 60, 12);
      if (i < 30 || i % 5) continue;
      const [w] = weapons(m.model);
      assert.ok(w.y > 0.5 && w.z < 0, `${id} at ${m.t.toFixed(1)} s: up ${w.y.toFixed(2)}, back ${w.z.toFixed(2)}`);
    }
  }
});

test('staffs stand upright, held by the shaft with the butt clear of the floor', () => {
  for (const type of STAVES) {
    eachHold(type, ([w], at) => assert.ok(w.y > 0.9, `${at}: up ${w.y.toFixed(2)}`));
    const { parts, root } = MONSTER_BUILDERS[type]();
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(parts.sword, true);
    const fist = parts.handR.getWorldPosition(new THREE.Vector3()).y;
    assert.ok(box.min.y > 0, `${type}: butt at ${box.min.y.toFixed(2)}`);
    assert.ok(fist - box.min.y > 0.3 && box.max.y - fist > 0.3, `${type}: held by the middle of the shaft`);
  }
});

/**
 * What `type` does by itself in `secs` seconds: `check(weapons, at)` every twelfth of a second. When it does what goes by World 1's clock and by its
 * own `phase`, so both are set here: it is the same `secs` every time.
 */
function minding(type, check, secs = 120) {
  const real = Date.now;
  try {
    let now = 1798286000000;
    Date.now = () => now;
    const m = new Monster(field(), type, 0, 0);
    Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, phase: 0, serverId: 'm1', state: 'idle' });
    const did = new Set();
    m.t = 0;
    for (let i = 1; i <= 60 * secs; i++) {
      now += 1000 / 60;
      m.t += 1 / 60;
      m.animate(1 / 60, 12);
      if (i < 30 || i % 5) continue;
      did.add(m.fighting.one);
      check(weapons(m.model), `${type} at ${m.t.toFixed(1)} s`);
    }
    assert.ok(did.size >= 4, 'it has been about all it does');
  } finally {
    Date.now = real;
  }
}

test('Ser Corvin has his sword upright at his shoulder, whatever he does with his head, and before him for a hunter', () => {
  const check = ([w], at) => (/chase/.test(at) ? assert.ok(w.y > 0.45 && w.z > 0.4, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`) : assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`));
  eachHold('sercorvin', check);
  minding('sercorvin', check);
});

test('the Countess has her sickle up, out at her side, whatever she does with her fan, and before her for a hunter', () => {
  const check = ([w], at) => (/chase/.test(at) ? assert.ok(w.y > 0.35 && w.z > 0.35, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`) : assert.ok(w.y > 0.6, `${at}: up ${w.y.toFixed(2)}`));
  eachHold('countess', check);
  minding('countess', check, 200);
});

test('Doctor Thorne has his saw up, out at his side, and its teeth away from him, whatever he reads', () => {
  const check = ([w], at) => assert.ok(w.y > (/chase/.test(at) ? 0.35 : 0.6), `${at}: up ${w.y.toFixed(2)}`);
  eachHold('doctorthorne', check);
  minding('doctorthorne', check);
});

test('Lady Evaine holds her candles upright, whatever she does with her flowers, and for a hunter too', () => {
  const check = ([w], at) => assert.ok(w.y > 0.9, `${at}: up ${w.y.toFixed(2)}`);
  eachHold('evaine', check);
  minding('evaine', check);
});

for (const [type, whose, n, work] of [['gravewright', 'the gravedigger has his spade', 2, 'digs with it'], ['hask', 'the headsman has his axe', 0, 'hones it']]) test(`${whose} over his shoulder but when he ${work}, and across him in both hands for a hunter`, () => {
  const back = ([w], at) => assert.ok(w.y > 0.5 && w.z < -0.3, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  back(weapons(MONSTER_BUILDERS[type]()), 'as built');
  const real = Date.now;
  try {
    // What he does next goes by World 1's clock: it is set here, and he is watched until he has done it.
    let now = 1798286000000;
    Date.now = () => now;
    const m = new Monster(field(), type, 0, 0);
    Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, phase: 0, serverId: 'm1', state: 'idle' });
    const works = m.model.kind.habits[n];
    const step = () => { now += 1000 / 60; m.t += 1 / 60; m.animate(1 / 60, 12); };
    let [seen, worked] = [0, 0];
    m.t = 0;
    for (let i = 1; i <= 60 * 240 && !(seen > 300 && worked > 30); i++) {
      step();
      if (i < 30 || i % 5) continue;
      if (m.fighting.one === works) { worked++; continue; }
      seen++;
      back(weapons(m.model), `at ${m.t.toFixed(1)} s`);
    }
    assert.ok(seen > 300 && worked > 30, `${seen} looks at it, and ${worked} as he ${work}`);
    m.state = 'chase';
    for (let i = 1; i <= 240; i++) {
      m.z += 2.6 / 60;
      step();
      const [w] = weapons(m.model);
      if (i > 60) assert.ok(w.y > 0.5 && w.z > 0.15, `hunting: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
    }
  } finally {
    Date.now = real;
  }
});

test('a halberd stands on its butt at his post, and comes down in guard for a hunter', () => {
  for (const type of GROUNDED) {
    eachHold(type, ([w], at) => assert.ok(at.endsWith('chase') ? w.y > 0.25 && w.z > 0.4 : w.y > 0.95, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
    const { parts, root } = MONSTER_BUILDERS[type]();
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(parts.sword, true);
    const fist = parts.handR.getWorldPosition(new THREE.Vector3()).y;
    assert.ok(Math.abs(box.min.y) < 0.03 && fist - box.min.y > 0.3 && box.max.y - fist > 0.3, `${type}: butt at ${box.min.y.toFixed(2)}`);
  }
});

test('the arbalest carries his crossbow level before him, the bow of it flat', () => {
  eachHold('darkdwarfbolt', ([w], at) => assert.ok(Math.abs(w.y) < 0.25 && w.z > 0.7, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
  const m = new Monster(field(), 'darkdwarfbolt', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, phase: 0, serverId: 'm1', state: 'idle' });
  for (let i = 1; i <= 60 * 45; i++) {
    m.t = i / 60;
    m.animate(1 / 60, 12);
    if (i < 30 || i % 5) continue;
    m.model.root.updateMatrixWorld(true);
    const e = m.model.parts.gun.matrixWorld.elements;
    const [up, across] = [e[5] / Math.hypot(e[4], e[5], e[6]), e[1] / Math.hypot(e[0], e[1], e[2])];
    assert.ok(Math.abs(up) < 0.6 && Math.abs(across) < 0.35, `at ${m.t.toFixed(1)} s: up ${up.toFixed(2)}, across ${across.toFixed(2)}`);
  }
});

test('Duke Valdric has his sword up at his side, whoever comes to sit on his hand, and before him for a hunter', () => {
  const check = ([w], at) => (/chase/.test(at) ? assert.ok(w.y > 0.5 && w.z > 0.2, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`) : assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`));
  eachHold('sunlessduke', check);
  minding('sunlessduke', check, 200);
});

test('Ser Brannoch has his sword up at his right shoulder, whoever is moving him, and it is only ever level when he points with it', () => {
  const check = ([w], at) => assert.ok(w.y > 0.6, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('brannoch', check);
  minding('brannoch', ([w], at) => assert.ok(w.y > -0.25, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`), 200);
});

test('Quill Marrow leans on his dipper with its foot on the floor, and takes it up when there is a hunter', () => {
  eachHold('quillmarrow', ([w], at) => assert.ok(w.y > (/idle/.test(at) ? 0.97 : 0.7), `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
  minding('quillmarrow', ([w], at) => assert.ok(w.y > 0.97, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`), 200);
});

test('Mother Oletha holds her distaff upright at her side, whatever she is doing and whoever is moving her', () => {
  eachHold('oletha', ([w], at) => assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
  minding('oletha', ([w], at) => assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`), 200);
});

test('a Hive Guard has its spear on its butt at its post, whatever it smells or feels for, and levels it for a hunter', () => {
  const check = ([w], at) => (/chase/.test(at) ? assert.ok(w.y > 0 && w.z > 0.6, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`) : assert.ok(w.y > 0.95, `${at}: up ${w.y.toFixed(2)}`));
  eachHold('hiveguard', check);
  minding('hiveguard', check, 200);
});

test('a Sangrave Footman has his sabre upright at his shoulder, even when he bows, and before him for a hunter', () => {
  const check = ([w], at) => (/chase/.test(at) ? assert.ok(w.y > 0.3 && w.z > 0.4, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`) : assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`));
  eachHold('palefootman', check);
  minding('palefootman', check, 260);
});

test('a Castle Halberdier has his halberd upright beside him, knocking the hour or asleep on it, and up across him for a hunter', () => {
  const check = ([w], at) => assert.ok(/chase/.test(at) ? w.y > 0.4 : w.y > 0.95, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('castlehalberd', check);
  minding('castlehalberd', check, 420);
});

test('a Dustviper has his sword up before him, whether he sways, knocks on his buckler or looks along it', () => {
  const check = ([w], at) => assert.ok(w.y > 0.3 && w.y + w.z > 0.8, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('dustviper', check);
  minding('dustviper', check, 260);
});

test('a Glowgill Lampbearer has his crook on its foot beside him, and his lantern off the floor, whatever he is looking for', () => {
  const check = ([w], at) => assert.ok(w.y > 0.7, `${at}: up ${w.y.toFixed(2)}`);
  eachHold('glowgill', check);
  minding('glowgill', check, 260);
});

test('Amanita has both her knives folded before her, points down and not out at anybody, and one of them up for a hunter', () => {
  eachHold('amanita', (ways, at) => assert.ok(ways.length === 2 && (/chase/.test(at) ? Math.max(...ways.map((w) => w.y)) > 0.2 : ways.every((w) => w.y > -0.95 && w.z > 0)), `${at}: ${ways.map((w) => `up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`)}`));
  minding('amanita', (ways, at) => assert.ok(ways.every((w) => w.y > -0.95), `${at}: ${ways.map((w) => w.y.toFixed(2))}`), 260);
});

test('a Squibworks Sapper has his pick up at his shoulder and his charge up and away from him, and knocks on nothing but his own bowl', () => {
  const check = ([w, c], at) => assert.ok(w.y > (/chase/.test(at) ? 0.25 : -0.1) && c.y > 0.6, `${at}: the pick ${w.y.toFixed(2)} up, the charge ${c.y.toFixed(2)}`);
  eachHold('squibsapper', check);
  minding('squibsapper', check, 260);
});

test('a Midnight Clown has his mallet over his shoulder, for a hunter too, or stood on its head to lean on', () => {
  const check = ([w], at) => assert.ok(w.y > 0.2 || (/idle/.test(at) && w.y < -0.85), `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('malletclown', check);
});

test('a Knife-Thrower has both fans out and no point of them at their own face, whatever they are listening for', () => {
  const check = (ways, at) => assert.ok(ways.length === 2 && ways.every((w) => w.z > -0.7), `${at}: ${ways.map((w) => `up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`)}`);
  eachHold('knifethrower', check);
  minding('knifethrower', check, 260);
});

test('Mister Midnight has his cane upright, for a hunter nearly so, and the stock of the whip forward of him or hanging at his side', () => {
  const check = ([cane, whip], at) => assert.ok(cane.y > (/chase/.test(at) ? 0.7 : 0.9) && (whip.z > 0 || Math.abs(whip.y) < 0.7), `${at}: the cane ${cane.y.toFixed(2)} up, the whip ${whip.y.toFixed(2)} up and ${whip.z.toFixed(2)} forward`);
  eachHold('ringmaster', check);
  minding('ringmaster', check, 260);
});

test('Sir Crease has his sword at the carry, but to salute with it or see to the edge, and across him for a hunter', () => {
  const check = ([w], at) => assert.ok(/built/.test(at) ? w.y > 0.95 : /chase/.test(at) ? w.y > 0.3 : w.y > -0.6, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('foldedknight', check);
  minding('foldedknight', check, 260);
});

test('Vellora has her sceptre upright, for anybody', () => {
  const check = ([w], at) => assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('paperqueen', check);
  minding('paperqueen', check, 260);
});

test('a Marginal Hare has its axe up, whatever it has thought of, and its snail-shell out before it', () => {
  const check = ([w], at) => assert.ok(w.y > 0.2, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('marginhare', check);
  minding('marginhare', check, 260);
});

test('a Blotted Scribe has the nib of his quill down and before him, as one who is about to write, and up for a hunter', () => {
  const check = ([w], at) => assert.ok(/chase/.test(at) ? w.y > 0 && w.z > 0.4 : w.y < -0.2, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`);
  eachHold('inkscribe', check);
  minding('inkscribe', check, 260);
});

test('Madam Squib has her lance on its bell beside her, whatever she does to it, and level before her for a hunter', () => {
  eachHold('madamsquib', ([w], at) => assert.ok(/chase/.test(at) ? Math.abs(w.y) < 0.4 && w.z > 0.8 : w.y > 0.85, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
  minding('madamsquib', ([w], at) => assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`), 260);
});

test('a Rimewake Raider lets his axe hang before him, and has it up at his shoulder for a hunter; and it never drags', () => {
  eachHold('rimeraider', ([w], at) => assert.ok(/chase/.test(at) ? w.y > 0.5 : w.y > -0.75 && w.z > 0.6, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
  minding('rimeraider', ([w], at) => assert.ok(w.y > -0.85, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`), 200);
});

test('Sigrunn has her spear on its foot beside her but to look along it, and out past her shield for a hunter', () => {
  eachHold('sigrunn', ([w], at) => assert.ok(/chase/.test(at) ? w.y > -0.1 && w.z > 0.6 : w.y > 0.9 || (w.y > -0.1 && w.z > 0), `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
  minding('sigrunn', ([w], at) => assert.ok(w.y > -0.1, `${at}: up ${w.y.toFixed(2)}`), 260);
});

test('Jarl Hrodvar has his axe on its foot beside him but to row with it, and across him, head up, for a hunter', () => {
  eachHold('rimejarl', ([w], at) => assert.ok(/chase/.test(at) ? w.y > 0.5 : w.y > 0.9 || w.x > -0.2, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`));
  minding('rimejarl', ([w], at) => assert.ok(w.y > -0.4, `${at}: up ${w.y.toFixed(2)}`), 260);
});

test('a Brass Sentinel has its sword upright at its shoulder, on whatever errand its head is, and up before it for a hunter', () => {
  const check = ([w], at) => (/chase/.test(at) ? assert.ok(w.y > 0.35 && w.z > 0.4, `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`) : assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`));
  eachHold('brasssentinel', check);
  minding('brasssentinel', check, 260);
});

test('a Star-Reader has its sextant upright on its foot, whatever it looks up at, and before it for a hunter', () => {
  const check = ([w], at) => assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`);
  eachHold('starreader', check);
  minding('starreader', check, 320);
});

test('a Moth-Caller has its staff on its foot beside it, and up before it for a hunter, whatever it does with the light', () => {
  const check = ([w], at) => assert.ok(w.y > 0.88, `${at}: up ${w.y.toFixed(2)}`);
  eachHold('mothcaller', check);
  minding('mothcaller', check, 200);
});

test('the Winder has its key upright at its post but to wind itself with, and over its shoulder for a hunter', () => {
  eachHold('springwinder', ([w], at) => (/chase/.test(at) ? assert.ok(w.y > 0.5, `${at}: up ${w.y.toFixed(2)}`) : assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`)));
  minding('springwinder', ([w], at) => assert.ok(w.y > 0.85 || (w.y > -0.35 && w.z > 0.3), `${at}: up ${w.y.toFixed(2)}, forward ${w.z.toFixed(2)}`), 420);
});

test('the Lantern Maiden has her crook on its foot beside her, and never points it at the ground', () => {
  eachHold('lanternmaiden', ([w], at) => assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`));
  minding('lanternmaiden', ([w], at) => assert.ok(w.y > 0.7, `${at}: up ${w.y.toFixed(2)}`), 200);
});

test('Ser Aldric has the Weeping Oath on his shoulder, and up across him for a hunter; he holds it out level to his lord, and never lets the point of it hang', () => {
  eachHold('bleedingknight', ([w], at) => assert.ok(w.y > 0.6, `${at}: up ${w.y.toFixed(2)}`));
  minding('bleedingknight', ([w], at) => assert.ok(w.y > -0.08, `${at}: up ${w.y.toFixed(2)}`), 260);
});

test('the Stitched Larder has its cleaver on its shoulder, and up beside its head for a hunter; and never lets that hang', () => {
  eachHold('larderthing', ([w], at) => assert.ok(w.y > 0.3, `${at}: up ${w.y.toFixed(2)}`));
  minding('larderthing', ([w], at) => assert.ok(w.y > 0.2, `${at}: up ${w.y.toFixed(2)}`), 260);
});

test('the Star Archer has her bow standing by her, level at her side when she goes, and its upper end is never the lower', () => {
  eachHold('stararcher', ([w], at) => (/idle/.test(at) ? assert.ok(w.y > 0.85, `${at}: up ${w.y.toFixed(2)}`) : assert.ok(w.y > 0.1, `${at}: up ${w.y.toFixed(2)}`)));
  minding('stararcher', ([w], at) => assert.ok(w.y > 0.7, `${at}: up ${w.y.toFixed(2)}`), 200);
});

test('Vaelis Twainblade has the sun\'s sword up and the moon\'s level, whichever of him is at it', () => {
  eachHold('twainblade', ([sun, moon], at) => {
    // (Left alone it is pressed down now and then, and then it is level too.)
    assert.ok(sun.y > (/idle/.test(at) ? -0.12 : 0.8), `${at}: the sun's is up ${sun.y.toFixed(2)}`);
    assert.ok(moon.y > -0.12, `${at}: the moon's is up ${moon.y.toFixed(2)}`);
  });
  minding('twainblade', (ways, at) => { for (const w of ways) assert.ok(w.y > -0.12, `${at}: up ${w.y.toFixed(2)}`); }, 200);
});

test('Oramund has the gavel over his shoulder as he stands and as he goes, upright before him for a hunter, and never lets the drum of it hang', () => {
  eachHold('weigher', ([w], at) => assert.ok(w.y > 0.5, `${at}: up ${w.y.toFixed(2)}`));
  minding('weigher', ([w], at) => assert.ok(w.y > 0.5, `${at}: up ${w.y.toFixed(2)}`), 200);
});

test('Orsolen goes with his staff as a man does with a stick, and has the jaw of the spanner up, whatever is in his head', () => {
  eachHold('starwright', ([staff, spanner], at) => {
    // (Left alone he has it level now and then: it is on the wheel of the staff.)
    assert.ok(staff.y > 0.75, `${at}: the staff is up ${staff.y.toFixed(2)}`);
    assert.ok(spanner.y > (/idle/.test(at) ? -0.12 : 0.5), `${at}: the spanner is up ${spanner.y.toFixed(2)}`);
  });
  minding('starwright', ([staff, spanner], at) => { assert.ok(staff.y > 0.75, `${at}: the staff is up ${staff.y.toFixed(2)}`); assert.ok(spanner.y > -0.12, `${at}: the spanner is up ${spanner.y.toFixed(2)}`); }, 200);
});

test('the Red Huntress has her bow leaned out from her, the top of it up, and does not lay it on the ground', () => {
  eachHold('redhuntress', ([w], at) => assert.ok(w.y > (/idle/.test(at) ? 0.5 : 0.05), `${at}: up ${w.y.toFixed(2)}`));
  minding('redhuntress', ([w], at) => assert.ok(w.y > 0.45, `${at}: up ${w.y.toFixed(2)}`), 260);
});

test('Abbess Marrowen holds her crosier upright, with the crook of it over her head, and does not touch the floor with it', () => {
  const check = ([w], at) => assert.ok(w.y > 0.8, `${at}: up ${w.y.toFixed(2)}`);
  eachHold('bloodabbess', check);
  minding('bloodabbess', check, 260);
});

test('Mordrake has his axe on its foot beside him, with the door of it over his head, and across him with that uppermost for a hunter', () => {
  eachHold('headsman', ([w], at) => assert.ok(w.y > (/idle/.test(at) ? 0.9 : 0.4), `${at}: up ${w.y.toFixed(2)}`));
  // (Left alone he has it over his knee to whet it, and level to measure with. It does not hang from his hand.)
  minding('headsman', ([w], at) => assert.ok(w.y > -0.12, `${at}: up ${w.y.toFixed(2)}`), 260);
});

test('the Count has the Compliment up before him, and has the Reply up as well for a hunter', () => {
  eachHold('maskedcount', ([w, r], at) => {
    assert.ok(w.y > (/chase/.test(at) ? 0.25 : 0.5), `${at}: up ${w.y.toFixed(2)}`);
    // (Until there is somebody to use it on, the other is in its sheath.)
    if (/chase/.test(at)) assert.ok(r.y > 0.2, `${at}: the other up ${r.y.toFixed(2)}`);
  });
  // (Left alone he bends it, with his other hand on the point of it. It does not hang from his hand.)
  minding('maskedcount', ([w], at) => assert.ok(w.y > -0.2, `${at}: up ${w.y.toFixed(2)}`), 260);
});
