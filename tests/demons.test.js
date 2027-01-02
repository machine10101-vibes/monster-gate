import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';
import { TYPES, DEFS, FX, DEMON_KIND, think, clawSide } from '../src/entities/demonAI.js';
import { GREATER_DEMON_SCALE } from '../src/entities/demonModel.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { MONSTERS, DROPS, MATERIALS, MATERIAL_ORDER } from '../src/data/catalog.js';
import { MONSTER_BUILDERS, MONSTER_STATS } from '../src/entities/monsters.js';
import { STATS as SERVER_STATS, createMonsters } from '../server/content.js';
import { OVERWORLD_POSTS } from '../server/overworld-posts.js';
import { motionProfile, bodyOf } from '../server/monsterMotion.js';
import { STORY_QUESTS } from '../src/data/quests.js';

const BOTH = ['lesserdemon', 'greaterdemon'];

test('the Lesser and Greater Demons are monsters of the volcanic wastes, the Greater far the stronger', () => {
  for (const type of BOTH) {
    assert.ok(TYPES.has(type));
    assert.equal(FAMILY_BY_TYPE.get(type)?.TYPES, TYPES, 'registered as a monster family');
    assert.equal(typeof MONSTER_BUILDERS[type], 'function');
    assert.ok(FX[type].deathDur > 0 && FX[type].plateY > 2);
  }
  const lesser = MONSTERS.find((m) => m.id === 'lesserdemon');
  const greater = MONSTERS.find((m) => m.id === 'greaterdemon');
  assert.equal(lesser.name, 'Lesser Demon');
  assert.equal(greater.name, 'Greater Demon');
  assert.equal(lesser.level, 12);
  assert.equal(greater.level, 160);
  assert.match(lesser.habitat, /Cinderfall/);
  assert.match(greater.habitat, /Caldera/);
  // What the hunter was promised: red skin, horns, long claws, fangs, shackles and dragging chains.
  for (const m of [lesser, greater]) for (const word of [/red/, /horns/, /claws/, /fangs/, /shackle/, /chain/]) assert.match(m.desc, word, `${m.id}: ${word}`);
  assert.ok(DEFS.greaterdemon.hp > DEFS.lesserdemon.hp * 2 && DEFS.greaterdemon.dmg > DEFS.lesserdemon.dmg);
  assert.ok(DEFS.lesserdemon.speed > DEFS.greaterdemon.speed, 'the Lesser is the quicker');
  assert.ok(GREATER_DEMON_SCALE > 1.3);
});

test('World 1 and the game agree on the demons, and World 1 moves the Greater as a heavy monster', () => {
  for (const type of BOTH) {
    const sv = SERVER_STATS[type];
    assert.ok(sv, `the server knows the ${type}`);
    assert.equal(sv.name, DEFS[type].name);
    assert.equal(sv.level, MONSTERS.find((m) => m.id === type).level);
    assert.deepEqual({ hp: sv.hp, dmg: sv.dmg, speed: sv.speed }, MONSTER_STATS[type]);
    assert.equal(sv.aggro, DEFS[type].aggro);
    assert.equal(serverAnimState(type, 'windup'), DEMON_KIND[type].wind);
    assert.equal(serverAnimState(type, 'attack'), DEMON_KIND[type].hit);
    assert.equal(serverAnimState(type, 'chase'), 'chase');
    assert.equal(serverAnimState(type, 'recover'), 'recover');
  }
  const lesser = motionProfile({ type: 'lesserdemon', speed: 3.5 });
  const greater = motionProfile({ type: 'greaterdemon', speed: 3.5 });
  assert.ok(greater.turn < lesser.turn && greater.accel < lesser.accel);
  assert.ok(bodyOf('greaterdemon') > bodyOf('lesserdemon'));
});

test('demons stand in the volcanic tiles and in Gidra\'s burnt places, last in each list so no other monster changes its id, with roam spots', () => {
  const where = {};
  for (const [region, posts] of Object.entries(OVERWORLD_POSTS)) {
    const firstDemon = posts.findIndex(([type]) => BOTH.includes(type));
    if (firstDemon < 0) continue;
    where[region] = posts.filter(([type]) => BOTH.includes(type)).map(([type]) => type);
    assert.ok(posts.slice(firstDemon).every(([type]) => BOTH.includes(type)), `${region}: the demons are the last posts`);
    for (const [type, x, z] of posts.slice(firstDemon)) {
      for (const [other, ox, oz] of posts) if (ox !== x || oz !== z) assert.ok(Math.hypot(ox - x, oz - z) >= 16, `${region}: the ${type} stands clear of the ${other}`);
    }
  }
  assert.deepEqual(Object.keys(where).sort(), ['cas-caldera', 'cas-cinderdeep', 'cinderfall', 'gid-ashcourt', 'gid-nhyxnorth']);
  // Cinderfall is where a level 11 story step sends hunters: no Greater Demon waits for them there.
  assert.ok(where.cinderfall.every((type) => type === 'lesserdemon'));
  const spawned = createMonsters().filter((m) => BOTH.includes(m.type));
  assert.equal(spawned.filter((m) => m.type === 'lesserdemon').length, 9);
  assert.equal(spawned.filter((m) => m.type === 'greaterdemon').length, 4);
  for (const m of spawned) {
    assert.match(m.id, /^wild_[a-z-]+_(lesser|greater)demon_\d+$/);
    assert.ok(m.roam?.length >= 4, `${m.id} has somewhere to walk`);
  }
});

test('the story hunts both demons, at levels that can face them', () => {
  const steps = STORY_QUESTS.flatMap((q) => q.steps.filter((s) => s.kind === 'kill').map((s) => ({ q, s })));
  const lesser = steps.find(({ s }) => s.types?.includes('lesserdemon'));
  const greater = steps.find(({ s }) => s.types?.includes('greaterdemon'));
  assert.ok(lesser && greater);
  assert.ok(lesser.q.level >= 11 && lesser.q.level < 20);
  assert.ok(greater.q.level >= 48);
});

test('demon parts exist with models and the flat merchant price', () => {
  assert.deepEqual(DROPS.lesserdemon.map((x) => x.id), ['demonclaw', 'demonfang']);
  assert.deepEqual(DROPS.greaterdemon.map((x) => x.id), ['demonclaw', 'greaterhorn', 'hellshackle']);
  for (const id of ['demonclaw', 'demonfang', 'greaterhorn', 'hellshackle']) {
    assert.ok(MATERIALS[id], id);
    assert.equal(MATERIALS[id].price, undefined, 'no per-part price: parts sell for the flat 5');
    assert.ok(MATERIAL_ORDER.includes(id), id);
    assert.ok(buildMaterialModel(id), `${id} has a 3D model`);
  }
});

// Their own bodies and ways are in tests/lesser-demon-model.test.js and tests/greater-demon-model.test.js.
/** A demon with a real model and a stubbed game, as World 1 drives it or as this browser does. */
function demon(type, extra = {}) {
  const calls = { tones: 0, slams: 0, dust: 0 };
  const game = {
    audio: { tone: () => calls.tones++, hit: () => {} },
    fx: { burst: () => {}, dust: () => calls.dust++, shockwave: () => calls.slams++ },
    world: { heightAt: () => 3 },
    player: { pos: { x: 0, y: 3, z: 0 } },
    shake: () => {},
    started: true,
  };
  const m = {
    game, type, model: DEFS[type].build(), baseScale: type === 'greaterdemon' ? GREATER_DEMON_SCALE : 1, phase: 0, stun: 0, state: 'idle', t: 0, cd: 0,
    x: 0, y: 3, z: 12, yaw: Math.PI, def: { ...DEFS[type] }, home: { x: 0, z: 12 }, target: null, warn() {}, clearWarn() {}, ...extra,
  };
  return { m, game, calls };
}

test('driven by World 1 the Lesser Demon rakes with alternating hands, the same hand on every screen', () => {
  const s = { serverAuthoritative: true, stateN: 40, state: 'clawwind' };
  const first = clawSide(s);
  assert.ok(first === 1 || first === -1);
  assert.equal(clawSide({ ...s, stateN: 41, state: 'claw' }), first, 'the blow uses the hand that was drawn back');
  assert.equal(clawSide({ ...s, stateN: 44, state: 'clawwind' }), -first);
  assert.equal(clawSide({ ...s, stateN: 48, state: 'clawwind' }), first);
  assert.equal(clawSide({ clawN: 1, state: 'clawwind' }), -clawSide({ clawN: 2, state: 'clawwind' }));
});

test('on their own both demons scream at the sight of a hunter, close in, and strike for their damage', () => {
  for (const type of BOTH) {
    const { m, game } = demon(type);
    const K = DEMON_KIND[type];
    const P = { pos: game.player.pos, dead: false, hits: [], hurt(d) { this.hits.push(d); return true; } };
    const seen = new Set();
    const dt = 1 / 30;
    for (let f = 0; f < 30 * 10; f++) {
      m.t += dt;
      m.cd -= dt;
      const dx = P.pos.x - m.x;
      const dz = P.pos.z - m.z;
      const dist = Math.hypot(dx, dz);
      const [vx, vz] = think(m, dt, { g: game, P, dx, dz, dist, sees: dist < m.def.aggro, toP: Math.atan2(dx, dz) });
      m.x += vx * dt;
      m.z += vz * dt;
      seen.add(m.state);
    }
    for (const s of ['roar', 'chase', K.wind, K.hit, 'recover']) assert.ok(seen.has(s), `${type} ${s}`);
    assert.ok(P.hits.length >= 2, `${type} blows landed: ${P.hits.length}`);
    assert.ok(P.hits.every((d) => d === DEFS[type].dmg));
    assert.ok(Math.hypot(m.x, m.z) < K.reach + 0.6, `${type} closes to reach`);
  }
});
