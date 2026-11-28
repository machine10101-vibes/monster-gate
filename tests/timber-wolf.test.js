import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFS, TYPES } from '../src/entities/forestAI.js';
import { DEFS as BEAST_DEFS } from '../src/entities/beastAI.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import {
  think, ringAngle, isFlank, strikersAllowed, FLANK_ANGLE, HOWL_RANGE, WOLF_LEASH, WOLF_PACKS, WOLF_PACK_SIZE, WOLF_SCALE, ALPHA_SCALE,
} from '../src/entities/wolfAI.js';
import { buildTimberWolf, WOLF_CHAINS } from '../src/entities/wolfModel.js';
import { chainEnd, angDiff } from '../src/entities/beastMove.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { MONSTERS, DROPS, MATERIALS, MATERIAL_ORDER } from '../src/data/catalog.js';
import { Spawner } from '../src/entities/monsters.js';
import { NORTH_FOREST_KINDS } from '../src/world/northForest.js';
import { ZONE } from '../src/world/terrain.js';

const TAU = Math.PI * 2;

test('the Timberfang Wolf is a level 8 forest pack hunter between the jungle beasts and the yeti', () => {
  assert.ok(TYPES.has('timberwolf'));
  assert.equal(FAMILY_BY_TYPE.get('timberwolf')?.TYPES, TYPES, 'registered as a monster family');
  const d = DEFS.timberwolf;
  const cat = MONSTERS.find((m) => m.id === 'timberwolf');
  assert.equal(cat.level, 8);
  assert.equal(cat.style, 'Pack Hunter');
  for (const k of ['Darkbough', 'Mossmere', 'Rimewood', 'Pinestrand', 'Elmshade', 'Coldridge']) assert.match(cat.habitat, new RegExp(k));
  // One wolf is weaker than a level 6 raptor; the pack is the threat.
  assert.ok(d.hp < BEAST_DEFS.raptor.hp && d.dmg <= BEAST_DEFS.raptor.dmg);
  assert.ok(d.gold[1] < BEAST_DEFS.raptor.gold[1]);
  assert.ok(d.speed > BEAST_DEFS.raptor.speed, 'a wolf outruns a raptor');
});

test('wolf parts exist with models and the flat merchant price', () => {
  const drops = DROPS.timberwolf;
  assert.deepEqual(drops.map((x) => x.id), ['wolfpelt', 'wolffang']);
  for (const x of drops) {
    assert.ok(MATERIALS[x.id], x.id);
    assert.equal(MATERIALS[x.id].price, undefined, 'no per-part price: parts sell for the flat 5');
    assert.ok(MATERIAL_ORDER.includes(x.id), x.id);
    assert.ok(buildMaterialModel(x.id), `${x.id} has a 3D model`);
  }
});

test('the wolf model is rigged with four three-joint legs whose pads rest on the ground', () => {
  const w = buildTimberWolf();
  assert.equal(w.parts.legs.length, 4);
  assert.equal(w.parts.tail.length, 3);
  assert.equal(w.parts.ears.length, 2);
  for (const leg of w.parts.legs) for (const k of ['up', 'mid', 'paw']) assert.ok(leg[k], k);
  assert.ok(w.tris > 2000 && w.tris < 60000, `triangles ${w.tris}`);
  for (const chain of [WOLF_CHAINS.front, WOLF_CHAINS.hind]) {
    const [y] = chainEnd(chain, [0, 0, 0]);
    assert.ok(Math.abs(y - chain[chain.length - 1][0]) < 1e-9);
    assert.ok(chain[chain.length - 1][0] < 1, 'pad at ground level');
  }
});

test('the ring places wolves behind and beside the hunter, spread apart', () => {
  const yaw = 0.7;
  assert.ok(Math.abs(angDiff(yaw + Math.PI, ringAngle(yaw, 0, 1))) < 1e-9, 'a lone wolf goes for the back');
  for (const n of [2, 3, 4]) {
    const angs = Array.from({ length: n }, (_, i) => ringAngle(yaw, i, n));
    for (const a of angs) assert.ok(Math.abs(angDiff(yaw, a)) > 0.9, `${n} wolves: none straight in front`);
    for (let i = 1; i < n; i++) assert.ok(Math.abs(angDiff(angs[i - 1], angs[i])) > 0.9, `${n} wolves: spread apart`);
    // Symmetric about the hunter's back.
    assert.ok(Math.abs(angDiff(yaw + Math.PI, (angs[0] + angs[n - 1]) / 2)) < 1e-6);
  }
});

test('a bite from behind or beside counts as a flank; one from in front does not', () => {
  const at = (deg) => [Math.sin((deg * Math.PI) / 180) * 3, Math.cos((deg * Math.PI) / 180) * 3];
  assert.equal(isFlank(0, 0, 0, ...at(0)), false);
  assert.equal(isFlank(0, 0, 0, ...at(60)), false);
  assert.equal(isFlank(0, 0, 0, ...at(90)), false);
  assert.equal(isFlank(0, 0, 0, ...at(120)), true);
  assert.equal(isFlank(0, 0, 0, ...at(180)), true);
  assert.equal(isFlank(0, 0, 0, ...at(-130)), true);
  assert.equal(isFlank(undefined, 0, 0, ...at(180)), false, 'no facing, no flank');
  assert.ok(FLANK_ANGLE > Math.PI / 2 && FLANK_ANGLE < Math.PI * 0.75);
  assert.equal(strikersAllowed(false), 1);
  assert.equal(strikersAllowed(true), 2);
});

/** A flat forest of six lands with nothing in the way. */
function forestGame(player) {
  const lands = NORTH_FOREST_KINDS.map((kind, i) => ({ kind, x0: 288 + (i % 3) * 144, z0: -576 + Math.floor(i / 3) * 144 }));
  const game = {
    world: {
      lands: [{ kind: 'oak', x0: 0, z0: 0 }, ...lands],
      realm: 'over',
      playable: () => true,
      heightAt: () => 3,
      zoneAt: () => ZONE.FIELD,
      isWater: () => false,
      free: () => true,
    },
    monsters: [],
    player: { pos: player },
  };
  const s = new Spawner(game);
  s.spawn = (type, x, z) => {
    const m = { type, x, z, dead: false, home: { x, z }, phase: Math.random() * 10 };
    game.monsters.push(m);
    return m;
  };
  return { game, s, lands };
}

test('wolf packs den in the Northern Forest only while a hunter is near, up to the pack limit', () => {
  const far = forestGame({ x: 72, z: 73 });
  for (let i = 0; i < 40; i++) far.s.fillWolves();
  assert.equal(far.game.monsters.length, 0, 'no wolves while the hunter is in Oakhollow');

  const P = { x: 288 + 72, z: -432 + 72 };
  const { game, s, lands } = forestGame(P);
  for (let i = 0; i < 200; i++) s.fillWolves();
  const wolves = game.monsters.filter((m) => m.type === 'timberwolf');
  const dens = new Map();
  for (const m of wolves) {
    const k = `${m.home.x},${m.home.z}`;
    if (!dens.has(k)) dens.set(k, []);
    dens.get(k).push(m);
  }
  assert.equal(dens.size, WOLF_PACKS);
  for (const pack of dens.values()) {
    assert.ok(pack.length >= WOLF_PACK_SIZE[0] && pack.length <= WOLF_PACK_SIZE[1], `pack of ${pack.length}`);
    const alphas = pack.filter((m) => m.alpha);
    assert.equal(alphas.length, 1, 'one alpha per pack');
    assert.ok(Math.abs(alphas[0].baseScale - WOLF_SCALE * ALPHA_SCALE) < 1e-9);
    assert.ok(pack.every((m) => m.phase >= alphas[0].phase), 'the alpha leads');
    const { x, z } = pack[0].home;
    assert.ok(lands.some((l) => x >= l.x0 + 18 && x <= l.x0 + 126 && z >= l.z0 + 18 && z <= l.z0 + 126), 'den inside a forest tile');
    assert.ok(Math.hypot(x - P.x, z - P.z) >= 34, 'den out of sight of the hunter');
  }
  const homes = [...dens.values()].map((p) => p[0].home);
  for (let i = 0; i < homes.length; i++) for (let j = i + 1; j < homes.length; j++) assert.ok(Math.hypot(homes[i].x - homes[j].x, homes[i].z - homes[j].z) >= 40, 'dens apart');

  // A pack wiped out returns later.
  for (const m of [...dens.values()][0]) m.dead = true;
  assert.equal(s.wolfPacks(), WOLF_PACKS - 1);
  for (let i = 0; i < 8; i++) s.fillWolves();
  assert.equal(s.wolfPacks(), WOLF_PACKS - 1, 'not straight away');
  for (let i = 0; i < 40; i++) s.fillWolves();
  assert.equal(s.wolfPacks(), WOLF_PACKS);
});

/** Runs the pack brain against a still hunter with simple stubs. */
function huntSim({ yaw = 0, wolves = 3, seconds = 14, enraged = false } = {}) {
  const tones = [];
  const P = { pos: { x: 0, y: 3, z: 0 }, yaw, dead: false, hits: [], hurt(d, x, z) { this.hits.push({ d, x, z }); return true; } };
  const game = {
    monsters: [],
    audio: { tone: (...a) => tones.push(a), hit: () => {} },
    hud: { floatText: () => {} },
    screenOf: () => [0, 0],
    fx: { burst: () => {}, dust: () => {}, ring: () => {}, emit: () => {} },
    world: { heightAt: () => 3 },
    shake: () => {},
  };
  for (let i = 0; i < wolves; i++) {
    const a = (i / wolves) * 1.2 + 2.6;
    const m = {
      game, type: 'timberwolf', dead: false, puppet: false, state: 'idle', t: 0, cd: 0.5, x: Math.sin(a) * 15, z: Math.cos(a) * 15, y: 3,
      yaw: a + Math.PI, vx: 0, vz: 0, radius: 0.75, hp: 80, maxHp: 80, enraged, roared: enraged, phase: i, wanderT: 0, kick: 0,
      def: { ...DEFS.timberwolf }, home: { x: Math.sin(a) * 15, z: Math.cos(a) * 15 }, target: null, stun: 0,
      warn() {}, clearWarn() {},
      moveBy(dx, dz) { this.x += dx; this.z += dz; },
    };
    game.monsters.push(m);
  }
  const dt = 1 / 30;
  const log = { states: [], maxStrikers: 0, howls: 0 };
  for (let f = 0; f < seconds * 30; f++) {
    let striking = 0;
    for (const m of game.monsters) {
      m.t += dt;
      m.cd -= dt;
      const dx = P.pos.x - m.x;
      const dz = P.pos.z - m.z;
      const dist = Math.hypot(dx, dz);
      const before = m.state;
      const [mvx, mvz] = think(m, dt, { g: game, P, dx, dz, dist, sees: dist < m.def.aggro, toP: Math.atan2(dx, dz) });
      if (m.state === 'howl' && before !== 'howl') log.howls++;
      m.x += (mvx + m.vx) * dt;
      m.z += (mvz + m.vz) * dt;
      m.vx *= 1 - dt * 7;
      m.vz *= 1 - dt * 7;
      if (['snapwind', 'lungewind', 'snap', 'lunge'].includes(m.state)) striking++;
      log.states.push(m.state);
    }
    log.maxStrikers = Math.max(log.maxStrikers, striking);
  }
  return { P, game, log, tones };
}

test('one wolf howls the pack in, the pack rings the hunter and the wolves take turns biting', () => {
  const { P, game, log } = huntSim({ yaw: 0 });
  assert.equal(log.howls, 1, 'only the first wolf howls');
  assert.ok(P.hits.length >= 3, `bites landed: ${P.hits.length}`);
  assert.equal(log.maxStrikers, 1, 'one wolf darts in at a time');
  assert.ok(log.states.includes('retreat'), 'hit and run');
  for (const m of game.monsters) assert.ok(Math.hypot(m.x, m.z) < 12, 'the pack stays on the hunter');
  // Facing still at yaw 0, most bites come from behind or beside.
  const flanks = P.hits.filter((h) => isFlank(0, 0, 0, h.x, h.z)).length;
  assert.ok(flanks / P.hits.length >= 0.5, `flank share ${flanks}/${P.hits.length}`);
  assert.ok(P.hits.some((h) => h.d === DEFS.timberwolf.dmg + 1 || h.d === DEFS.timberwolf.dmg + 2), 'flank bites land harder');
});

test('an enraged pack may send two wolves in together; a lone wolf still hunts', () => {
  const rage = huntSim({ enraged: true, seconds: 16 });
  assert.ok(rage.log.maxStrikers <= 2);
  const lone = huntSim({ wolves: 1, seconds: 10 });
  assert.equal(lone.log.howls, 0, 'nobody to call');
  assert.ok(lone.P.hits.length >= 1);
});

test('the pack gives up past its leash and goes home', () => {
  assert.ok(WOLF_LEASH > 30 && HOWL_RANGE >= 24);
  const { game } = huntSim({ seconds: 0 });
  const m = game.monsters[0];
  m.state = 'circle';
  m.x = m.home.x + WOLF_LEASH + 5;
  m.z = m.home.z;
  const P = { pos: { x: m.x + 3, y: 3, z: m.z }, yaw: 0, dead: false, hurt: () => true };
  think(m, 1 / 30, { g: game, P, dx: 3, dz: 0, dist: 3, sees: true, toP: Math.PI / 2 });
  assert.equal(m.state, 'wander');
  assert.deepEqual(m.target, m.home);
  void TAU;
});
