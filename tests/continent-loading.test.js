/** A hunter's game makes only the continent they are on, and the other when they go there. */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FALENSTINE } from '../src/data/falenstine.js';
import { FAR } from '../src/data/farPlaces.data.js';
import { farFolk, withFarPlaces } from '../src/data/farPlaces.js';
import { isQuestPlace, questSpots } from '../src/data/questPlaces.js';
import { NPC_DEFS } from '../src/entities/ambient.js';
import { landMapLabels } from '../src/ui/mapLabels.js';
import { continentAt } from '../src/world/continents.js';
import { Crossing, lastContinent } from '../src/world/crossing.js';
import { FAR_MAPS, farTiles } from '../src/world/farMap.js';
import { TILES, TILE_SIZE, originOf } from '../src/world/tiles.js';

const NOR = { x: 72, z: 72 };
const CAS = { x: FALENSTINE.ox + 100, z: FALENSTINE.oz + 100 };

/** A game with one continent made, whose other one is made when `finish` is called. */
function gameOn(first, at) {
  const log = [];
  const calls = [];
  const world = {
    realm: 'over', den: null, raised: new Set([first]), raisedPart: 0,
    raise: (id) => { calls.push(id); return new Promise((ok, no) => { world.finish = () => { world.raised.add(id); ok(); }; world.break = no; }); },
    heightAt: () => 5,
  };
  const game = {
    started: true, world, log,
    player: { pos: { x: at.x, y: 0, z: at.z }, syncObj: () => log.push('sync') },
    input: { pressed: new Set(['KeyF']) },
    continentRaised: (id) => log.push(`raised ${id}`),
    snapCamera: () => log.push('snap'),
    reportFault: (e) => log.push(`fault ${e.message}`),
  };
  const page = { open: 0, failed: false };
  game.crossing = new Crossing(game, (name) => { page.open += 1; page.name = name; return { set() {}, fail() { page.failed = true; }, remove() { page.open -= 1; } }; });
  return { game, world, calls, page, log };
}
const settle = () => new Promise((ok) => setImmediate(ok));

test('every land and town lies on the side of the sea its continent does', () => {
  for (const t of TILES.filter((t) => t.built)) {
    const o = originOf(t);
    assert.equal(continentAt(o.x), 'noreldin');
    assert.equal(continentAt(o.x + TILE_SIZE), 'noreldin');
  }
  assert.equal(continentAt(FALENSTINE.ox), 'casindora');
});

test('on their own continent a hunter is never held, and nothing of the other is made', () => {
  const { game, calls, page } = gameOn('noreldin', NOR);
  for (let i = 0; i < 5; i++) assert.equal(game.crossing.sync(), false);
  assert.deepEqual(calls, []);
  assert.equal(page.open, 0);
});

test('a hunter found on the other continent is held until its ground is there, then stood on it', async () => {
  const { game, world, calls, page, log } = gameOn('noreldin', CAS);
  assert.equal(game.crossing.sync(), true);
  assert.equal(game.crossing.sync(), true);
  assert.deepEqual(calls, ['casindora'], 'asked for once');
  assert.deepEqual([page.open, page.name], [1, 'Casindora']);
  assert.equal(game.input.pressed.size, 0, 'keys pressed meanwhile are dropped');
  world.finish();
  await settle();
  assert.equal(game.crossing.sync(), false);
  assert.equal(page.open, 0);
  assert.equal(game.player.pos.y, 5);
  assert.deepEqual(log, ['raised casindora', 'sync', 'snap']);
});

test('a portal across waits where it is, and steps through once', async () => {
  const { game, world, page } = gameOn('casindora', CAS);
  let steps = 0;
  assert.equal(game.crossing.go(NOR, () => { steps += 1; }), false);
  assert.equal(game.crossing.sync(), true);
  assert.equal(steps, 0);
  world.finish();
  await settle();
  assert.equal(game.crossing.sync(), false);
  game.crossing.sync();
  assert.deepEqual([steps, page.open], [1, 0]);
  game.crossing.go(NOR, () => { steps += 1; });
  assert.equal(steps, 2, 'with the ground there it is immediate');
});

test('an instance asks for no continent, save the two that are part of a shore', () => {
  const { game, world } = gameOn('noreldin', CAS);
  world.realm = 'cave';
  world.den = {};
  world.falenstineKeep = {};
  world.fishingCharter = {};
  assert.equal(game.crossing.needed(), null);
  world.den = world.falenstineKeep;
  assert.equal(game.crossing.needed(), 'casindora');
  world.den = world.fishingCharter;
  assert.equal(game.crossing.needed(), 'noreldin');
  world.realm = 'colosseum';
  assert.equal(game.crossing.needed(), null);
});

test('a continent that cannot be made says so and keeps the hunter held', async () => {
  const { game, world, page, log } = gameOn('noreldin', CAS);
  game.crossing.sync();
  world.break(new Error('lost'));
  await settle();
  assert.equal(page.failed, true);
  assert.equal(game.crossing.sync(), true);
  assert.deepEqual(log, ['fault lost']);
});

test('the page makes first the continent this device was last on', () => {
  assert.equal(lastContinent({ getItem: () => 'casindora' }), 'casindora');
  assert.equal(lastContinent({ getItem: () => 'gidra' }), 'gidra');
  assert.equal(lastContinent({ getItem: () => null }), 'noreldin');
  assert.equal(lastContinent({ getItem: () => 'elsewhere' }), 'noreldin');
  assert.equal(lastContinent({ getItem() { throw new Error('blocked'); } }), 'noreldin');
});

test('the map has a picture of each continent, and every one of its lands is on it', () => {
  for (const [id, far] of Object.entries(FAR_MAPS)) {
    assert.ok(existsSync(fileURLToPath(far.url)), far.url);
    const tiles = farTiles(id);
    assert.equal(tiles.length, { noreldin: TILES.filter((t) => t.built).length, casindora: 16, gidra: 160 }[id]);
    for (const [tile, x, z] of tiles) {
      assert.ok(x >= far.x && z >= far.z && x + TILE_SIZE <= far.x + far.w && z + TILE_SIZE <= far.z + far.h, `${tile} is cut off`);
    }
  }
});

test('quests still point at people and places on the continent that is not made (node scripts/far-map.mjs)', () => {
  const folk = new Set(Object.values(FAR).flatMap((f) => f.folk.map((p) => p.id)));
  assert.deepEqual(NPC_DEFS.filter((d) => !folk.has(d.id)).map((d) => d.id), []);
  const world = { raised: new Set(['casindora']), lands: [] };
  const there = questSpots(world);
  for (const id of ['smithy', 'forge', 'hellspire', 'dawnspire', 'warfield', 'coliseum', 'westwood', 'markoak', 'reed']) {
    assert.ok(Number.isFinite(there[id]?.x) && Number.isFinite(there[id]?.z), id);
    assert.ok(isQuestPlace(id));
  }
  assert.ok(farFolk(world).some((p) => p.id === 'smith'));
  assert.equal(farFolk({ raised: new Set(['noreldin', 'casindora', 'gidra']) }).length, 0);
  assert.ok(farFolk({ raised: new Set(['noreldin']) }).every((p) => continentAt(p.x) === 'casindora'));
});

test('the map names the same places whichever continent is made', () => {
  const names = (w) => landMapLabels(w).map((l) => l.name).sort();
  const far = { raised: new Set(['casindora']), lands: [], falenstine: {} };
  const near = { ...withFarPlaces(far), ...FAR.noreldin.world, raised: new Set(['noreldin']) };
  assert.deepEqual(names(far), names(near));
  assert.ok(names(far).includes('Falenstine') && names(far).includes('Gilantre') && names(far).includes('Hellspire'));
});
