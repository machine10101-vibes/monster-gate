import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARTER_FISH_SPOTS, FISHING_CHARTER as C } from '../src/data/fishingCharter.js';
import { TACKLE, TACKLE_SHOP, tacklePrice, toolForFish } from '../src/data/fishingTackle.js';
import { FISH, QUEST_TOOLS, TOOLS } from '../src/data/gathering.js';
import { NPC_TALK_RANGE } from '../src/entities/ambient.js';
import { Gathering } from '../src/systems/gather.js';
import { buyTackle } from '../src/ui/tackleShop.js';
import { TACKLE_STALL, buildTackleStall } from '../src/world/windwardModels.js';

test('the fishing supplies stall sells the tool for every fish in the game', () => {
  const sold = new Set(TACKLE.map((w) => w.id));
  for (const fish of Object.values(FISH)) assert.ok(sold.has(toolForFish(fish)), `${fish.name} (Fishing ${fish.level}) needs ${toolForFish(fish)}`);
  // And nothing it cannot hand over: each is a tool the journal keeps and the Tools tab names.
  for (const w of TACKLE) {
    assert.ok(QUEST_TOOLS.includes(w.id), w.id);
    assert.ok(TOOLS.some((t) => t.id === w.id), w.id);
    assert.ok(Number.isSafeInteger(w.price) && w.price > 0, w.id);
    assert.ok(w.fish.length, `${w.id} lands something`);
    assert.equal(tacklePrice(w.id), w.price);
  }
  assert.equal(TACKLE.reduce((n, w) => n + w.fish.length, 0), Object.keys(FISH).length);
  assert.equal(TACKLE[0].level, 1, 'the first shrimp first');
  for (const bad of ['shears', 'constructor', '', undefined]) assert.equal(tacklePrice(bad), null);
});

/** Gathering with only the charter's holes and a hunter at a spot on deck. */
function onDeck(x, z) {
  const holes = CHARTER_FISH_SPOTS.map((s) => ({ ...s, ready: true, y: 0.3, standY: C.deckY }));
  const world = { fishSpots: holes, onDock: () => false };
  world.den = world.fishingCharter = {};
  const g = Object.create(Gathering.prototype);
  Object.assign(g, { game: { world, player: { pos: { x, y: C.deckY, z } } }, fires: [], picked: null, near: null, session: null });
  return g;
}

test("aboard the charter F reaches Captain Mera, though every spot beside her is in reach of a fishing hole", () => {
  const M = C.returnCaptain;
  let near = 0;
  for (let a = 0; a < 24; a++) {
    const x = M.x + Math.sin((a / 24) * Math.PI * 2) * 1.2;
    const z = M.z + Math.cos((a / 24) * Math.PI * 2) * 1.2;
    const g = onDeck(x, z);
    assert.ok(g.findTarget(), 'a hole is in reach here');
    assert.ok(g.yieldsTo(1.2), `F talks at ${x.toFixed(1)},${z.toFixed(1)}`);
    near++;
  }
  assert.equal(near, 24);
  // The holes keep F where their anglers stand, even the one three metres from her.
  for (const s of CHARTER_FISH_SPOTS) {
    const d = Math.hypot(s.standX - M.x, s.standZ - M.z);
    if (d < NPC_TALK_RANGE) assert.equal(onDeck(s.standX, s.standZ).yieldsTo(d), false, s.title);
  }
  // A hole the hunter clicked, and fishing under way, keep F as well.
  const g = onDeck(M.x, M.z + 1.2);
  g.picked = { kind: g.findTarget().kind, node: g.findTarget().node };
  assert.equal(g.yieldsTo(1.2), false);
  g.picked = null;
  g.session = {};
  assert.equal(g.yieldsTo(1.2), false);
});

function buyer(gold, reply) {
  const owned = new Set();
  const said = [];
  const sent = [];
  const game = {
    gold,
    player: {},
    journal: { hasTool: (id) => owned.has(id), grantTool: (id) => owned.add(id), persist: () => { game.saved = [...owned]; } },
    hud: { toast: (t) => said.push(t) },
    audio: { coin() {} },
    progress: { act() {} },
    addGold(n) { this.gold += n; },
    worldGold(n) { this.gold += n; },
    mmo: { marketReady: true, flushSpend: () => sent.push('flush'), send: async (type, body) => { sent.push([type, body]); return reply; } },
  };
  return { game, owned, said, sent };
}

test('a tool is handed over only once World 1 has sold it', async () => {
  const before = globalThis.location;
  globalThis.location = { search: '?mmo=1' };
  try {
    const ok = buyer(500, { ok: true, paid: 400 });
    assert.equal(await buyTackle(ok.game, 'lobster_pot'), true);
    assert.deepEqual(ok.sent, ['flush', ['tackle_buy', { tool: 'lobster_pot' }]]);
    assert.ok(ok.owned.has('lobster_pot'));
    assert.deepEqual(ok.game.saved, ['lobster_pot'], 'saved to the account with the tool in it');
    assert.equal(ok.game.gold, 100);
    assert.equal(await buyTackle(ok.game, 'lobster_pot'), false, 'never twice');
    const no = buyer(500, { ok: false, message: 'You need more World 1 gold for that.' });
    assert.equal(await buyTackle(no.game, 'lobster_pot'), false);
    assert.equal(no.game.gold, 500);
    assert.equal(no.owned.size, 0);
    assert.match(no.said.at(-1), /World 1 gold/);
    const poor = buyer(10, { ok: true, paid: 400 });
    assert.equal(await buyTackle(poor.game, 'lobster_pot'), false);
    assert.equal(poor.sent.length, 0);
    const lost = buyer(500, { ok: true, paid: 0 });
    assert.equal(await buyTackle(lost.game, 'lobster_pot'), true, 'one World 1 already sold is handed over free');
    assert.equal(lost.game.gold, 500);
  } finally {
    if (before === undefined) delete globalThis.location;
    else globalThis.location = before;
  }
});

test('the stall is built inside its footing', () => {
  const parts = buildTackleStall(8);
  assert.ok(parts.length && parts.every((p) => p.geo.attributes.position.count > 0));
  for (const p of parts) {
    p.geo.computeBoundingBox();
    const b = p.geo.boundingBox;
    assert.ok(b.min.x >= -TACKLE_STALL.hw - 0.2 && b.max.x <= TACKLE_STALL.hw + 0.2, `${b.min.x}..${b.max.x}`);
    assert.ok(b.min.z >= -TACKLE_STALL.hd - 0.15 && b.max.z <= TACKLE_STALL.hd + 0.15, `${b.min.z}..${b.max.z}`);
  }
  assert.ok(TACKLE_SHOP.reach >= NPC_TALK_RANGE, 'World 1 sells wherever the window can be opened');
});
