import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode, PROTOCOL, TICK_HZ } from '../protocol.js';
import { createNodes } from '../content.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { armorReduction, mitigatedDamage, monsterHitDamage } from '../../src/data/combatStats.js';
import { characterRecordId } from '../persistence/ids.js';
import { ANN, BEA, collect, hello, once, open, startWorld, waitUntil } from './lib/helpers.js';

/** Mining now misses some strikes, as it does in solo play: swing again until the ore comes. */
async function mineUntilOre(ws, msgs, nodeId, requestId) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const rid = `${requestId}#${attempt}`;
    ws.send(encode('gather', { node_id: nodeId, request_id: rid }));
    await waitUntil(() => msgs.some((m) => m.type === 'gather_result' && m.request_id === rid));
    const res = msgs.find((m) => m.type === 'gather_result' && m.request_id === rid);
    if (res.ok) return rid;
  }
  throw new Error(`no ore from ${nodeId} after 60 swings`);
}

test('healthz reports the world is up', async () => {
  const srv = await startWorld();
  const res = await fetch(`http://127.0.0.1:${srv.port}/healthz`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.protocol, PROTOCOL);
  assert.equal(body.tickHz, TICK_HZ);
  assert.equal(body.aoi, 96);
  assert.equal(body.aoiNear, 32);
  assert.equal(body.farHz, 4);
  assert.equal(body.zoneCap, 150);
  assert.equal(body.queue, 0);
  assert.equal(body.maxPlayers, 40);
  await srv.close();
});

const LIVE_ORIGINS = [
  'https://monstergate.online',
  'http://monstergate.online',
  'https://www.monstergate.online',
  'https://machine10101-vibes.github.io',
];

test('all visible World 1 mine seams have stable authoritative node IDs', () => {
  const mines = createNodes().filter((entry) => entry.kind === 'mine');
  const ids = new Set(mines.map((entry) => entry.id));
  for (const id of [
    'ore_copper_0', 'ore_copper_1', 'ore_copper_2', 'ore_copper_3', 'ore_copper_4', 'ore_iron_5', 'ore_iron_6',
    'ore_iron_40', 'ore_iron_41', 'ore_coal_42', 'ore_coal_43', 'ore_mithril_44', 'ore_mithril_45',
    'ore_adamite_46', 'ore_adamite_47', 'ore_iron_48', 'ore_coal_49', 'ore_mithril_50', 'ore_titanium_80', 'ore_titanium_81', 'ore_titanium_82',
    'ore_platinum_83', 'ore_platinum_84', 'ore_platinum_85',
  ]) assert.ok(ids.has(id), `server node ${id} must exist`);
  assert.deepEqual(mines.find((entry) => entry.id === 'ore_coal_42') && [
    mines.find((entry) => entry.id === 'ore_coal_42').x,
    mines.find((entry) => entry.id === 'ore_coal_42').z,
  ], [-68.6, 509.8]);
  assert.equal(mines.find((entry) => entry.id === 'ore_titanium_80')?.zone, 'Cinderfall');
  assert.equal(mines.find((entry) => entry.id === 'ore_platinum_83')?.zone, 'Glimmerfrost');
});

test('World 1 registers every wood grove and lake, river, ice, and sea fishing spot', () => {
  const nodes = createNodes();
  for (const [prefix, count] of [['tree_birch_', 5], ['tree_oak_', 4], ['tree_maple_', 4],
    ['fish_lake_', 4], ['fish_river_', 6], ['fish_ice_', 2], ['fish_sea_', 10]]) {
    for (let i = 0; i < count; i++) assert.ok(nodes.some((node) => node.id === `${prefix}${i}`), `${prefix}${i}`);
  }
  assert.deepEqual(nodes.find((node) => node.id === 'fish_ice_0')?.catches, ['pike', 'sturgeon']);
});

test('wood and fish gathering stays server-owned for two nearby players', async () => {
  const srv = await startWorld();
  const a = await open(srv.url), b = await open(srv.url);
  const first = [], second = [];
  collect(a, first); collect(b, second);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  const tree = srv.world.byNode.get('tree_birch_0');
  Object.assign(srv.world.players.get(wa.you.id), { x: tree.x, z: tree.z });
  Object.assign(srv.world.players.get(wb.you.id), { x: tree.x, z: tree.z });
  a.send(encode('gather', { node_id: tree.id, request_id: 'wood1' }));
  b.send(encode('gather', { node_id: tree.id, request_id: 'wood2' }));
  await waitUntil(() => first.some((m) => m.type === 'gather_result' && m.request_id === 'wood1'));
  await waitUntil(() => second.some((m) => m.type === 'gather_result' && m.request_id === 'wood2'));
  assert.equal(first.find((m) => m.request_id === 'wood1').ok, true);
  assert.equal(second.find((m) => m.request_id === 'wood2').ok, false);
  assert.equal(tree.ready, false);
  const fish = srv.world.byNode.get('fish_lake_0');
  await srv.persist.saveCharacter(BEA, { journal: { ownedTools: { fishnet: true } } }, { immediate: true });
  Object.assign(srv.world.players.get(wb.you.id), { x: fish.x, z: fish.z });
  b.send(encode('gather', { node_id: fish.id, catch_id: 'shrimp', request_id: 'fish1' }));
  await waitUntil(() => second.some((m) => m.type === 'gather_result' && m.request_id === 'fish1'));
  assert.equal(second.find((m) => m.request_id === 'fish1').reward_id, 'shrimp');
  await srv.world.idle();
  assert.equal((await srv.persist.loadCharacter(ANN)).state.goods.birch_logs, 1);
  assert.equal((await srv.persist.loadCharacter(BEA)).state.goods.shrimp, 1);
  a.close(); b.close(); await srv.close();
});

test("a high-level hunter can fish every kind of hole off Windward Haven's piers, the smallest fish and the biggest", async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const got = [];
  collect(a, got);
  const w = await hello(a, 'ann', { name: 'Ann' });
  const tools = { fishnet: true, fishrod: true, large_net: true, lobster_pot: true, crab_pot: true, large_reel: true, ocean_reel: true };
  await srv.persist.saveCharacter(ANN, { journal: { ownedTools: tools }, xp: { fishing: 5_000_000 } }, { immediate: true });
  const holes = new Map(createNodes().filter((n) => n.id.startsWith('fish_windward_')).map((n) => [n.catches[0], n]));
  assert.ok(holes.size >= 11);
  for (const [fish, hole] of holes) {
    const node = srv.world.byNode.get(hole.id);
    Object.assign(srv.world.players.get(w.you.id), { x: node.x, z: node.z, zone: 'Windward Haven' });
    a.send(encode('gather', { node_id: node.id, catch_id: fish, request_id: fish }));
    await waitUntil(() => got.some((m) => m.request_id === fish));
    assert.equal(got.find((m) => m.request_id === fish).reward_id, fish, JSON.stringify(got.find((m) => m.request_id === fish)));
  }
  a.close(); await srv.close();
});

test('monster attack pose and movement reach nearby players across a tile label', async () => {
  let clock = 10_000;
  const srv = await startWorld({ now: () => clock });
  const a = await open(srv.url), b = await open(srv.url);
  const received = [];
  collect(b, received);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  const monster = srv.world.monsters.find((m) => m.id === 'field_slime_0');
  for (const id of [wa.you.id, wb.you.id]) Object.assign(srv.world.players.get(id), {
    x: monster.x + 2, z: monster.z, zone: 'Brookside',
  });
  a.send(encode('monster_move', { id: monster.id, x: monster.x + 0.3, y: monster.y,
    z: monster.z, yaw: 0.4, state: 'windup' }));
  await waitUntil(() => received.some((m) => m.type === 'monster_state' && m.id === monster.id && m.state === 'windup'));
  assert.equal(monster.controllerId, wa.you.id);
  clock += 1500;
  b.send(encode('monster_move', { id: monster.id, x: monster.x + 0.3, y: monster.y,
    z: monster.z, yaw: 0.5, state: 'attack' }));
  await waitUntil(() => monster.controllerId === wb.you.id);
  assert.equal(monster.state, 'attack');
  a.close(); b.close(); await srv.close();
});

test('one server hit broadcasts the same damage and HP to both nearby players', async () => {
  const monster = { id: 'shared_hit', type: 'slime', x: 74, y: 3.2, z: 72.5,
    zone: 'Oakhollow', hp: 100, maxHp: 100, level: 1, respawn: 30 };
  const srv = await startWorld({ monsters: [monster] });
  const a = await open(srv.url), b = await open(srv.url);
  const first = [], second = [];
  collect(a, first); collect(b, second);
  await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  a.send(encode('attack', { monster_id: monster.id, combo: 0 }));
  await waitUntil(() => first.some((m) => m.type === 'combat_result' && m.monster_id === monster.id));
  await waitUntil(() => second.some((m) => m.type === 'monster_state' && m.id === monster.id && m.hit_id));
  const hit = first.find((m) => m.type === 'combat_result' && m.monster_id === monster.id);
  for (const frames of [first, second]) {
    const state = frames.find((m) => m.type === 'monster_state' && m.id === monster.id && m.hit_id === hit.hit_id);
    assert.equal(state.damage, hit.damage);
    assert.equal(state.hp, hit.hp);
  }
  a.close(); b.close(); await srv.close();
});

test('server drives a monster after its client controller stalls and resolves one attack', async () => {
  let clock = 10_000;
  const monster = { id: 'paused_controller', type: 'boar', x: 72, y: 3.2, z: 72,
    homeX: 72, homeZ: 72, zone: 'Oakhollow', hp: 40, maxHp: 40, level: 2,
    dmg: 4, speed: 3, aggro: 12, respawn: 30, state: 'idle' };
  const srv = await startWorld({ monsters: [monster], now: () => clock });
  const a = await open(srv.url), b = await open(srv.url);
  const frames = []; collect(b, frames);
  const wa = await hello(a, 'ann', { name: 'Ann' });
  const wb = await hello(b, 'bea', { name: 'Bea' });
  Object.assign(srv.world.players.get(wa.you.id), { x: 82, z: 72 });
  const target = srv.world.players.get(wb.you.id);
  Object.assign(target, { x: 78, z: 72, hp: 20 });
  monster.controllerId = wa.you.id;
  monster.lastMoveAt = clock;
  clock += 500;
  srv.world.tickUncontrolledMonsters(clock);
  assert.equal(monster.x, 72, 'an active controller still drives the monster');
  clock += 1300;
  for (let i = 0; i < 35 && target.hp === 20; i++) {
    srv.world.tickUncontrolledMonsters(clock);
    clock += 100;
  }
  assert.equal(monster.controllerId, null);
  assert.ok(monster.x > 72 && monster.x < 78, 'fallback monster chases the nearest hunter');
  // A level-2 boar's 4 grows with its level (monsterHitDamage) to 6; no armor, Defense 1.
  assert.equal(target.hp, 20 - monsterHitDamage(4, 2));
  assert.equal(target.hp, 14);
  await waitUntil(() => frames.some((m) => m.type === 'monster_hit' && m.monster_id === monster.id));
  a.close(); b.close(); await srv.close();
});

test('healthz CORS and websocket origins allow the live game sites', async () => {
  const srv = await startWorld({ allowedOrigins: LIVE_ORIGINS });
  const url = `http://127.0.0.1:${srv.port}/healthz`;
  for (const origin of LIVE_ORIGINS) {
    const ok = await fetch(url, { headers: { origin } });
    assert.equal(ok.status, 200, origin);
    assert.equal(ok.headers.get('access-control-allow-origin'), origin);
  }
  const pre = await fetch(url, { method: 'OPTIONS', headers: { origin: 'https://monstergate.online' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://monstergate.online');
  const blocked = await fetch(url, { headers: { origin: 'https://evil.example' } });
  assert.equal(blocked.status, 403);
  const allowedWs = await open(srv.url, { origin: 'https://monstergate.online' });
  allowedWs.close();
  await assert.rejects(() => open(srv.url, { origin: 'https://evil.example' }));
  await srv.close();
});

test('hello without a token is a polite auth reject', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const closed = new Promise((resolve) => ws.once('close', resolve));
  ws.send(encode('hello', { name: 'Guest' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'auth'));
  assert.match(msgs.find((m) => m.code === 'auth').message, /sign in/i);
  await closed;
  await srv.close();
});

test('mocked auth: two clients see each other\'s poses and chat', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const b = await open(srv.url);
  const aMsgs = [];
  const bMsgs = [];
  collect(a, aMsgs);
  collect(b, bMsgs);

  const welcomeA = await hello(a, 'ann', { name: 'Ann' });
  assert.equal(welcomeA.protocol, PROTOCOL);
  assert.equal(welcomeA.tickHz, TICK_HZ);
  assert.equal(welcomeA.you.name, 'Ann');
  assert.equal(welcomeA.you.guest, false);
  assert.ok(welcomeA.resumeToken);

  await hello(b, 'bea', { name: 'Bea' });

  await waitUntil(() => bMsgs.some((m) => m.type === 'snapshot' && m.players.some((p) => p.name === 'Ann')));
  await waitUntil(() => aMsgs.some((m) => (
    (m.type === 'delta' && m.upsert?.some((p) => p.name === 'Bea'))
    || (m.type === 'snapshot' && m.players?.some((p) => p.name === 'Bea'))
  )));

  const snap = bMsgs.find((m) => m.type === 'snapshot');
  assert.ok(snap.entities?.nodes?.length > 0, 'Oakhollow snapshot includes gathering nodes');

  a.send(encode('move', { x: 74, y: 3.2, z: 73, yaw: 0.4, move: 0.8, anim: 0, zone: 'Oakhollow' }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'delta' && m.upsert?.some((p) => (p.name === 'Ann' || p.id === welcomeA.you.id) && p.x >= 73)));

  a.send(encode('move', { x: 74, y: 3.2, z: 73, yaw: 0.4, move: 0, anim: 1,
    combo: 2, attack_u: 0.55, zone: 'Oakhollow' }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'delta' && m.upsert?.some((p) => p.id === welcomeA.you.id && p.anim === 1 && p.combo === 2)));
  assert.equal(bMsgs.find((m) => m.type === 'delta' && m.upsert?.some((p) => p.id === welcomeA.you.id && p.combo === 2))
    .upsert.find((p) => p.id === welcomeA.you.id).attack_u, 0.55);

  a.send(encode('chat', { channel: 'world', text: 'Forge is hot.' }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'chat' && m.text === 'Forge is hot.' && m.from.name === 'Ann'));

  a.send(encode('chat', { channel: 'zone', text: 'At the well.' }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'chat' && m.text === 'At the well.'));

  a.close();
  b.close();
  await srv.close();
});

test('speed-check rejects teleports and rate-limits chat', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  await hello(ws, 'cal', { name: 'Cal' });

  for (let i = 0; i < 8; i++) ws.send(encode('chat', { channel: 'world', text: `spam ${i}` }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'rate'));

  ws.send(encode('move', { x: 400, y: 3, z: 400, zone: 'Oakhollow' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'teleport'));

  ws.close();
  await srv.close();
});

test('disconnect saves the hunter through openPersistence()', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  await hello(ws, 'ann', { name: 'Ann' });
  ws.send(encode('move', { x: 75, y: 3.2, z: 74, yaw: 1, move: 1, anim: 0, zone: 'Oakhollow' }));
  await new Promise((r) => setTimeout(r, 40));
  ws.close();
  await waitUntil(async () => {
    await srv.world.idle();
    const row = await srv.persist.loadCharacter(ANN);
    return row?.state?.hunter?.x >= 74;
  }, 3000);
  const row = await srv.persist.loadCharacter(ANN);
  assert.equal(row.name, 'Ann');
  assert.ok(row.state.hunter.x >= 74);
  assert.equal(row.state.hunter.realm, 'over');

  const again = await open(srv.url);
  const restored = await hello(again, 'ann', { name: 'Ann' });
  assert.ok(restored.pose.x >= 74, 'the next login receives the persisted x position');
  assert.ok(restored.pose.z >= 73, 'the next login receives the persisted z position');
  assert.equal(restored.pose.yaw, 1);
  again.close();
  await srv.close();
});

test('online gathering grants an authoritative item and skill XP before depleting the node', async () => {
  const node = { id: 'ore_test_copper', kind: 'mine', type: 'copper', x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 };
  const srv = await startWorld({ nodes: [node] });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  await hello(ws, 'ann', { name: 'Ann' });

  // Same-frame duplicate requests are serialized by the server-owned node lock.
  // A strike can miss now: swing until the ore comes. A second swing at the depleted rock must not give more.
  await mineUntilOre(ws, msgs, node.id, 'online_ore');
  ws.send(encode('gather', { id: node.id }));
  await waitUntil(() => msgs.some((m) => m.type === 'reward_update' && m.kind === 'good' && m.id === 'copper_ore'));
  await waitUntil(() => msgs.some((m) => m.type === 'reward_update' && m.kind === 'xp' && m.id === 'mining'));
  await srv.world.idle();

  const row = await srv.persist.loadCharacter(ANN);
  assert.equal(row.state.goods.copper_ore, 1);
  assert.equal(row.state.xp.mining, 11);
  assert.equal(srv.world.byNode.get(node.id).ready, false);

  ws.send(encode('gather', { id: node.id }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'gather'));
  assert.equal(row.state.goods.copper_ore, 1);
  ws.close();
  await srv.close();
});

test('the mining level check uses the hunter\'s account save, not only XP mined online', async () => {
  // The reported bug: Mining 15 on the hunter's screen and in their account save, but the World 1 record
  // (which only counts ore mined online) still said level 1, so iron was refused.
  const iron = { id: 'ore_test_iron', kind: 'mine', type: 'iron', x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 };
  const srv = await startWorld({ nodes: [iron] });
  let rosterXp = xpForLevel(14);
  srv.persist.adapter.loadRoster = async () => ({ chars: [
    { name: 'Someone Else', hunt: { xp: { mining: xpForLevel(99) } } },
    { name: 'Ann', hunt: { xp: { mining: rosterXp } } },
  ] });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  await hello(ws, 'ann', { name: 'Ann' });

  // Level 14 in the account save: still refused, and the message names the level the server saw.
  ws.send(encode('gather', { node_id: iron.id, request_id: 'iron14' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'gather'));
  assert.match(msgs.find((m) => m.type === 'error' && m.code === 'gather').message, /Requires mining level 15 \(your saved level is 14\)/);
  assert.equal(srv.world.byNode.get(iron.id).ready, true, 'the rock is not used up by a refused try');

  // The account save reaches 15 (the client's forced save): the next try mines the iron.
  rosterXp = xpForLevel(15);
  await mineUntilOre(ws, msgs, iron.id, 'iron15');
  assert.ok(msgs.some((m) => m.type === 'reward_update' && m.kind === 'good' && m.id === 'iron_ore'));
  await srv.world.idle();
  const row = await srv.persist.loadCharacter(ANN);
  assert.equal(row.state.goods.iron_ore, 1);
  ws.close();
  await srv.close();
});

test('gathering adds to what is saved: three ores are three ores and three times the XP', async () => {
  const nodes = [0, 1, 2].map((i) => ({ id: `ore_add_${i}`, kind: 'mine', type: 'copper', x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 }));
  const srv = await startWorld({ nodes });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  await hello(ws, 'ann', { name: 'Ann' });
  for (const [i, node] of nodes.entries()) {
    await mineUntilOre(ws, msgs, node.id, `add${i}`);
  }
  const row = await srv.persist.loadCharacter(ANN);
  assert.equal(row.state.goods.copper_ore, 3);
  assert.equal(row.state.xp.mining, 33);
  ws.close();
  await srv.close();
});

test('every character of an account has its own World 1 record', async () => {
  const mk = (id) => ({ id, kind: 'mine', type: 'copper', x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 });
  const nodes = [mk('ore_char_a'), mk('ore_char_b'), mk('ore_char_c')];
  const srv = await startWorld({ nodes });

  // The account's first character plays and mines two ores.
  let ws = await open(srv.url);
  let msgs = [];
  collect(ws, msgs);
  await hello(ws, 'ann', { name: 'Ann' });
  for (const id of ['ore_char_a', 'ore_char_b']) {
    await mineUntilOre(ws, msgs, id, id);
  }
  ws.close();
  await waitUntil(() => !srv.world.byUser.has(ANN));

  // A second character on the same account starts clean, not with the first character's ore and XP.
  ws = await open(srv.url);
  msgs = [];
  collect(ws, msgs);
  await hello(ws, 'ann', { name: 'Bea' });
  await waitUntil(() => msgs.some((m) => m.type === 'reward_snapshot'));
  const snap = msgs.find((m) => m.type === 'reward_snapshot');
  assert.deepEqual(snap.xp || {}, {}, 'no mining XP carried over');
  assert.deepEqual(snap.goods || {}, {}, 'no ore carried over');
  await mineUntilOre(ws, msgs, 'ore_char_c', 'bea1');
  ws.close();
  await srv.world.idle();

  const first = await srv.persist.loadCharacter(ANN);
  assert.equal(first.name, 'Ann');
  assert.equal(first.state.goods.copper_ore, 2);
  assert.equal(first.state.xp.mining, 22);
  const second = await srv.persist.loadCharacter(characterRecordId(ANN, 'Bea', 'Ann'));
  assert.equal(second.name, 'Bea');
  assert.equal(second.state.goods.copper_ore, 1);
  assert.equal(second.state.xp.mining, 11);
  await srv.close();
});

test('World 1 accepts client node_id for the live Greyrock ore IDs', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(welcome.you.id);
  const node = srv.world.byNode.get('ore_copper_0');
  assert.ok(node, 'the client-visible copper node is registered');
  Object.assign(hunter, { x: node.x, z: node.z, zone: node.zone });
  await mineUntilOre(ws, msgs, node.id, 'live_ore_test');
  assert.ok(msgs.some((m) => m.type === 'reward_update' && m.kind === 'good' && m.id === 'copper_ore'));
  ws.close();
  await srv.close();
});

test('World 1 attack damage uses the equipped weapon catalog value', async (t) => {
  let clock = 10_000;
  const monster = {
    id: 'weapon-damage-test', type: 'slime', x: 76, y: 1, z: 72.5, zone: 'Brookside',
    hp: 100, maxHp: 100, dead: false, level: 1, respawn: 30, drops: [],
  };
  let roll = 0;
  const srv = await startWorld({ monsters: [monster], now: () => clock, combatRandom: () => (++roll % 2 ? 0.5 : 0.4) });
  t.after(() => srv.close());
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(welcome.you.id);
  hunter.weapon = 'holyhammer';
  ws.send(encode('attack', { monster_id: monster.id }));
  await waitUntil(() => msgs.some((m) => m.type === 'combat_result' && m.monster_id === monster.id));
  const hit = msgs.find((m) => m.type === 'combat_result' && m.monster_id === monster.id);
  assert.equal(hit.damage, 36);
  assert.equal(hit.hp, 64);
  clock += 1000; // Heavy hammer contact/recovery exceeds the old fixed 450ms gate.
  ws.send(encode('attack', { monster_id: monster.id, combo: 2 }));
  await waitUntil(() => msgs.filter((m) => m.type === 'combat_result' && m.monster_id === monster.id).length === 2);
  const finisher = msgs.filter((m) => m.type === 'combat_result' && m.monster_id === monster.id)[1];
  assert.equal(finisher.damage, 54);
  assert.equal(finisher.hp, 10);
  ws.close();
  await srv.close();
});

test('reconnect with resumeToken restores the same hunter id', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  const id = welcome.you.id;
  const token = welcome.resumeToken;
  a.send(encode('move', { x: 78, y: 3.2, z: 70, yaw: 0.2, zone: 'Oakhollow' }));
  await new Promise((r) => setTimeout(r, 40));
  a.close();
  await new Promise((r) => setTimeout(r, 30));

  const b = await open(srv.url);
  const again = await hello(b, 'ann', { name: 'Ann', resume: token });
  assert.equal(again.you.id, id);
  assert.equal(again.resumed, true);
  assert.ok(again.pose.x >= 73, 'resume uses the last accepted position, not the login position');
  assert.ok(again.pose.z < 72.5);
  assert.equal(again.pose.yaw, 0.2);
  b.close();
  await srv.close();
});

test('a long lived hunter resumes at the latest pose after the original token expires', async () => {
  let time = 1_000_000;
  const srv = await startWorld({ now: () => time });
  const a = await open(srv.url);
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  time += 120_000;
  a.send(encode('move', { x: 74, y: 3.2, z: 72, yaw: 1.1, zone: 'Oakhollow' }));
  await waitUntil(() => srv.world.byUser.get(ANN)?.x >= 74);
  a.close();
  await waitUntil(() => !srv.world.byUser.has(ANN));
  const b = await open(srv.url);
  const resumed = await hello(b, 'ann', { name: 'Ann', resume: welcome.resumeToken });
  assert.equal(resumed.resumed, true);
  assert.ok(resumed.pose.x >= 74);
  assert.equal(resumed.pose.yaw, 1.1);
  b.close();
  await srv.close();
});

test('a replacement socket loads the previous socket position without a resume token', async () => {
  const srv = await startWorld();
  const first = await open(srv.url);
  await hello(first, 'ann', { name: 'Ann' });
  first.send(encode('move', { x: 74, y: 3.2, z: 72, yaw: 0.7, zone: 'Oakhollow' }));
  await waitUntil(() => srv.world.byUser.get(ANN)?.x >= 74);

  const second = await open(srv.url);
  const joined = await hello(second, 'ann', { name: 'Ann' });
  assert.ok(joined.pose.x >= 74);
  assert.equal(joined.pose.yaw, 0.7);
  second.close();
  first.close();
  await srv.close();
});

test('periodic save commits movement while the hunter remains connected', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  await hello(ws, 'ann', { name: 'Ann' });
  ws.send(encode('move', { x: 74, y: 3.2, z: 72, yaw: 0.5, zone: 'Oakhollow' }));
  await waitUntil(() => srv.world.byUser.get(ANN)?.x >= 74);
  await srv.world.saveAll();
  assert.equal(srv.world.pendingSaves.size, 0, 'queued moves do not retain one promise per frame');
  const row = await srv.persist.loadCharacter(ANN);
  assert.ok(row.state.hunter.x >= 74);
  assert.equal(row.state.hunter.yaw, 0.5);
  ws.close();
  await srv.close();
});

test('AOI of 96 units is applied to snapshots and pose deltas', async () => {
  const { openPersistence } = await import('../store.js');
  const persist = await openPersistence({ memory: true });
  await persist.createCharacter(ANN, 'Ann', { state: { hunter: { x: 72, y: 3.2, z: 72, realm: 'over' } } });
  await persist.saveCharacter(ANN, { hunter: { x: 72, y: 3.2, z: 72, realm: 'over' } }, { immediate: true });
  await persist.createCharacter(BEA, 'Bea', { state: { hunter: { x: 300, y: 3.2, z: 72, realm: 'over' } } });
  await persist.saveCharacter(BEA, { hunter: { x: 300, y: 3.2, z: 72, realm: 'over' } }, { immediate: true });
  const srv = await startWorld({ persist });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const bMsgs = [];
  collect(b, bMsgs);
  await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  await waitUntil(() => bMsgs.some((m) => m.type === 'snapshot'));
  const snap = bMsgs.find((m) => m.type === 'snapshot');
  assert.equal((snap.players || []).some((p) => p.name === 'Ann' || p.id?.includes(ANN)), false);
  a.send(encode('move', { x: 74, y: 3.2, z: 73, yaw: 0, move: 0.5, anim: 0, zone: 'Oakhollow' }));
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(bMsgs.some((m) => m.type === 'delta' && m.upsert?.some((p) => p.name === 'Ann' || p.x === 74)), false);
  a.close();
  b.close();
  await srv.close();
});

test('later pose deltas omit unchanged fields', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const b = await open(srv.url);
  const bMsgs = [];
  collect(b, bMsgs);
  const welcomeA = await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  await waitUntil(() => bMsgs.some((m) => m.type === 'snapshot'));
  a.send(encode('move', { x: 74, y: 3.2, z: 73, yaw: 0.4, move: 0.8, anim: 0, zone: 'Oakhollow' }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'delta' && m.upsert?.some((p) => p.id === welcomeA.you.id && p.x >= 73)));
  const patch = bMsgs.filter((m) => m.type === 'delta').flatMap((m) => m.upsert || []).find((p) => p.id === welcomeA.you.id && p.x >= 73);
  assert.equal('armor' in patch, false);
  assert.equal('look' in patch, false);
  assert.equal('held' in patch, false);
  assert.ok('x' in patch);
  a.close();
  b.close();
  await srv.close();
});

test('ZONE_CAP rejects a new hunter with zone_full', async () => {
  const srv = await startWorld({ zoneCap: 1 });
  const a = await open(srv.url);
  await hello(a, 'ann', { name: 'Ann' });
  const b = await open(srv.url);
  const bMsgs = [];
  collect(b, bMsgs);
  const closed = new Promise((resolve) => b.once('close', resolve));
  b.send(encode('hello', { token: 'bea', name: 'Bea' }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'error' && m.code === 'zone_full'));
  assert.match(bMsgs.find((m) => m.code === 'zone_full').message, /full/i);
  await closed;
  a.close();
  await srv.close();
});

test('server broadcasts saved armor and weapon, not client-sent gear', async () => {
  const { openPersistence } = await import('../store.js');
  const persist = await openPersistence({ memory: true });
  await persist.createCharacter(ANN, 'Ann', {
    look: { skin: 2, hair: 1, style: 0, tunic: 1, beard: false },
    state: {
      look: { skin: 2, hair: 1, style: 0, tunic: 1, beard: false },
      armor: { helm: 'budgehelm', chest: 'budgechest' },
      weapon: 'budgeblade',
      crafted: { knife: true, budgeblade: true, budgehelm: true, budgechest: true },
      hunter: { x: 72, y: 3.2, z: 72, realm: 'over' },
    },
  });
  const srv = await startWorld({ persist });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const bMsgs = [];
  collect(b, bMsgs);
  a.send(encode('hello', {
    token: 'ann',
    name: 'Ann',
    look: { skin: 0, hair: 0, style: 0, tunic: 0, beard: true },
    armor: { helm: 'ironhelm' },
    held: 'demonsword',
  }));
  await once(a, 'welcome');
  await hello(b, 'bea', { name: 'Bea' });
  await waitUntil(() => bMsgs.some((m) => m.type === 'snapshot' && (m.players || []).some((p) => p.name === 'Ann' || p.held || p.armor)));
  const snap = bMsgs.find((m) => m.type === 'snapshot');
  const ann = (snap.players || []).find((p) => p.name === 'Ann' || p.held === 'budgeblade' || p.armor?.helm === 'budgehelm');
  assert.ok(ann, 'Ann should be in Bea snapshot');
  assert.equal(ann.held, 'budgeblade');
  assert.equal(ann.armor?.helm, 'budgehelm');
  assert.equal(ann.armor?.chest, 'budgechest');
  assert.equal(ann.look?.skin, 2);
  assert.notEqual(ann.held, 'demonsword');
  a.send(encode('move', {
    x: 74, y: 3.2, z: 73, yaw: 0.4, move: 0.8, anim: 0, zone: 'Oakhollow',
    held: 'demonsword', armor: { helm: 'ironhelm' }, look: { skin: 0, hair: 0, style: 0, tunic: 0, beard: true },
  }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'delta' && m.upsert?.some((p) => p.id === ann.id && p.x >= 73)));
  const patches = bMsgs.filter((m) => m.type === 'delta').flatMap((m) => m.upsert || []).filter((p) => p.id === ann.id);
  assert.equal(patches.some((p) => p.held === 'demonsword' || p.armor?.helm === 'ironhelm' || p.look?.skin === 0), false);
  a.close();
  b.close();
  await srv.close();
});

test('debug and unlock flags are rejected', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const msgs = [];
  collect(a, msgs);
  const closed = new Promise((resolve) => a.once('close', resolve));
  a.send(encode('hello', { token: 'ann', name: 'Ann', debug: 1 }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'debug'));
  await closed;

  const b = await open(srv.url);
  const bMsgs = [];
  collect(b, bMsgs);
  await hello(b, 'bea', { name: 'Bea' });
  b.send(encode('move', { x: 74, y: 3.2, z: 73, yaw: 0, move: 0.5, anim: 0, zone: 'Oakhollow', unlock: 1 }));
  await waitUntil(() => bMsgs.some((m) => m.type === 'error' && m.code === 'debug'));
  b.close();
  await srv.close();
});

test('a taken hunter name is rejected with name_taken', async () => {
  const { openPersistence } = await import('../store.js');
  const persist = await openPersistence({ memory: true });
  await persist.createCharacter(ANN, 'Ann');
  const srv = await startWorld({ persist });
  const b = await open(srv.url);
  const msgs = [];
  collect(b, msgs);
  const closed = new Promise((resolve) => b.once('close', resolve));
  b.send(encode('hello', { token: 'bea', name: 'Ann' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'name_taken'));
  const err = msgs.find((m) => m.code === 'name_taken');
  assert.equal(err.type, 'error');
  assert.match(err.message, /already taken/i);
  await closed;
  await srv.close();
});

test('a full account is rejected with slot_limit', async () => {
  const { openPersistence } = await import('../store.js');
  const persist = await openPersistence({ memory: true });
  await persist.createCharacter(ANN, 'Ann');
  persist.adapter.slotLimit = 1;
  const srv = await startWorld({ persist });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const closed = new Promise((resolve) => ws.once('close', resolve));
  ws.send(encode('hello', { token: 'ann', name: 'Bea' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'slot_limit'));
  const err = msgs.find((m) => m.code === 'slot_limit');
  assert.equal(err.type, 'error');
  assert.match(err.message, /as many hunters as it can/i);
  await closed;
  await srv.close();
});

test('a reserved hunter name is rejected with name_invalid', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const closed = new Promise((resolve) => ws.once('close', resolve));
  ws.send(encode('hello', { token: 'ann', name: 'admin' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'name_invalid'));
  const err = msgs.find((m) => m.code === 'name_invalid');
  assert.equal(err.type, 'error');
  assert.match(err.message, /reserved|not allowed/i);
  await closed;
  await srv.close();
});

test('resume with a reserved name keeps the stored hunter name', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  a.close();
  await waitUntil(() => !srv.world.byUser.has(ANN));
  const b = await open(srv.url);
  const msgs = [];
  collect(b, msgs);
  b.send(encode('hello', { token: 'ann', name: 'Admin', resume: welcome.resumeToken }));
  await waitUntil(() => msgs.some((m) => m.type === 'welcome'));
  const resumed = msgs.find((m) => m.type === 'welcome');
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.you.name, 'Ann');
  assert.equal(srv.world.byUser.get(ANN).name, 'Ann');
  assert.ok(!msgs.some((m) => m.type === 'error'));
  b.close();
  await srv.close();
});

test('resume with another player\'s taken name keeps the stored hunter name', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  const bea = await open(srv.url);
  await hello(bea, 'bea', { name: 'Bea' });
  a.close();
  await waitUntil(() => !srv.world.byUser.has(ANN));
  const b = await open(srv.url);
  const msgs = [];
  collect(b, msgs);
  b.send(encode('hello', { token: 'ann', name: 'Bea', resume: welcome.resumeToken }));
  await waitUntil(() => msgs.some((m) => m.type === 'welcome'));
  const resumed = msgs.find((m) => m.type === 'welcome');
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.you.name, 'Ann');
  assert.equal(srv.world.byUser.get(ANN).name, 'Ann');
  assert.equal(srv.world.byUser.get(BEA).name, 'Bea');
  assert.ok(!msgs.some((m) => m.type === 'error' && m.code === 'name_taken'));
  b.close();
  bea.close();
  await srv.close();
});

test('resume keeps the stored hunter name, not hello.name', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  a.close();
  await waitUntil(() => !srv.world.byUser.has(ANN));
  const b = await open(srv.url);
  const resumed = await hello(b, 'ann', { name: 'Zed', resume: welcome.resumeToken });
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.you.name, 'Ann');
  assert.equal(srv.world.byUser.get(ANN).name, 'Ann');
  const listed = await srv.persist.listCharacters(ANN);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, 'Ann');
  b.close();
  await srv.close();
});

test('create errors still close the socket when a resume token is present', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  a.close();
  await waitUntil(() => !srv.world.byUser.has(ANN));
  srv.persist.listCharacters = async () => {
    const err = new Error('That hunter name is already taken.');
    err.code = 'name_taken';
    throw err;
  };
  const b = await open(srv.url);
  const msgs = [];
  collect(b, msgs);
  const closed = new Promise((resolve) => b.once('close', resolve));
  b.send(encode('hello', { token: 'ann', name: 'Ann', resume: welcome.resumeToken }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'name_taken'));
  const err = msgs.find((m) => m.code === 'name_taken');
  assert.equal(err.type, 'error');
  await closed;
  b.close();
  await srv.close();
});

test('save never writes a client-chosen hunter name from the session', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  await hello(ws, 'ann', { name: 'Ann' });
  const session = srv.world.byUser.get(ANN);
  session.name = 'Admin';
  await srv.world.saveAll();
  const row = await srv.persist.loadCharacter(ANN);
  assert.equal(row.name, 'Ann');
  ws.close();
  await srv.close();
});

test('pre-auth messages are rate-limited and then close with 1008', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  const closed = new Promise((resolve) => ws.once('close', (code) => resolve(code)));
  for (let i = 0; i < 20; i++) ws.send(encode('ping', { t: i }));
  const code = await closed;
  assert.equal(code, 1008);
  assert.ok(msgs.some((m) => m.type === 'error' && m.code === 'rate'));
  assert.ok(msgs.some((m) => m.type === 'error' && m.code === 'protocol'));
  await srv.close();
});

test('oversized frames close with 1009', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const closed = new Promise((resolve) => ws.once('close', (code) => resolve(code)));
  ws.send('x'.repeat(9000));
  const code = await closed;
  assert.equal(code, 1009);
  await srv.close();
});

test('a single hello still authenticates after pre-auth caps', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  assert.equal(welcome.you.name, 'Ann');
  ws.close();
  await srv.close();
});

test('selected saved roster determines remote weapon model and armor', async () => {
  const { rosterAppearance } = await import('../content.js');
  const { gearById, CLASS_STARTER_ARMOR } = await import('../../src/data/catalog.js');
  const armor = Object.fromEntries(CLASS_STARTER_ARMOR.paladin.map(id => [gearById(id).slot, id]));
  const roster = { chars: [{ name: 'Other', hunt: { weapon: null } }, { name: 'Enforcer', look: { skin: 2, hair: 1 }, hunt: { weapon: 'squirehammer', armor } }] };
  const visual = rosterAppearance(roster, 'Enforcer');
  assert.equal(visual.held, 'irononehammer');
  assert.equal(visual.look.skin, 2);
  for (const [slot, id] of Object.entries(armor)) if (slot !== 'quiver') assert.equal(visual.armor[slot], gearById(id).set);
  assert.equal(rosterAppearance(roster, 'Missing'), null);
});

test('World 1 starter buffered swings and cleaves use server rolls, broadcast crits and reject repeats', async (t) => {
  let clock = 10_000;
  const rolls = [0.5, 0, 0.5, 0.99, 0, 0.4, 0.5, 0.4];
  const monsters = ['cadence-a', 'cadence-b'].map((id) => ({ id, type: 'slime', x: 73, y: 1, z: 73,
    zone: 'Oakhollow', hp: 100, maxHp: 100, dead: false, level: 1, respawn: 30, drops: [] }));
  const srv = await startWorld({ monsters, now: () => clock, combatRandom: () => rolls.shift() ?? 0.5 });
  t.after(() => srv.close());
  const ws = await open(srv.url), observer = await open(srv.url);
  t.after(() => { ws.close(); observer.close(); });
  const frames = [], seen = [];
  collect(ws, frames); collect(observer, seen);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  await hello(observer, 'bea', { name: 'Bea' });
  const hit = (id, combo, attackId) => ws.send(encode('attack', { monster_id: id, combo, attack_id: attackId }));
  hit('cadence-a', 0, 1); hit('cadence-b', 0, 1);
  await waitUntil(() => frames.filter((frame) => frame.type === 'combat_result').length === 2);
  const first = frames.filter((frame) => frame.type === 'combat_result');
  assert.deepEqual(first.map((frame) => frame.damage), [8, 10]);
  hit('cadence-a', 0, 1);
  await waitUntil(() => frames.some((frame) => /already resolved/.test(frame.message || '')));
  clock += 320; // Hunter Blade buffered contact interval is below the old 450 ms limit.
  hit('cadence-a', 1, 2);
  await waitUntil(() => frames.filter((frame) => frame.type === 'combat_result').length === 3);
  assert.equal(frames.filter((frame) => frame.type === 'combat_result')[2].crit, true);
  await waitUntil(() => seen.some((frame) => frame.type === 'monster_state' && frame.crit === true));
  const hunter = srv.world.players.get(welcome.you.id);
  // The existing town landing and HP synchronization accept the post-faint return.
  hunter.x = 150; hunter.z = 150; hunter.hp = 0; hunter.lastMonsterHitAt = clock;
  for (const monster of monsters) { monster.x = 150; monster.z = 150; }
  clock += 2800;
  ws.send(encode('move', { x: 72, y: 2, z: 73, hp: 20, anim: 0, zone: 'Oakhollow' }));
  await waitUntil(() => hunter.x === 72 && hunter.z === 73 && hunter.hp === 20);
});

test('World 1 normal and boss strikes use the exact armor from the selected hunter', async (t) => {
  const monster = { id: 'armor_test', type: 'boar', x: 72, y: 3.2, z: 72,
    homeX: 72, homeZ: 72, zone: 'Oakhollow', hp: 300, maxHp: 300, level: 2,
    dmg: 100, speed: 3, aggro: 12, respawn: 30, state: 'idle' };
  const srv = await startWorld({ monsters: [monster], tickMs: 60_000 });
  const a = await open(srv.url);
  t.after(async () => { a.terminate(); await srv.close(); });
  let armor = { chest: 'darkchest' };
  srv.persist.adapter.loadRoster = async () => ({ chars: [
    { name: 'Ann', hunt: { weapon: 'demonsword', armor, xp: { defense: xpForLevel(50) } } },
    { name: 'Alt', hunt: { armor: { chest: 'budgechest' } } },
  ] });
  const welcome = await hello(a, 'ann', { name: 'Ann' });
  const p = srv.world.players.get(welcome.you.id);
  Object.assign(p, { hp: 1000, x: 73, z: 72, zone: 'Oakhollow' });
  // The boar's 100 grows with its level (monsterHitDamage) before armor and Defense, as on every screen.
  const blow = monsterHitDamage(100, 2);
  const armored = mitigatedDamage(blow, 50, armorReduction({ chest: 'darkchest' }));
  let hit = once(a, 'monster_hit');
  Object.assign(monster, { state: 'windup', attackAt: 1, controllerId: null });
  srv.world.tickUncontrolledMonsters(Date.now());
  assert.equal((await hit).damage, armored, 'ordinary server strike matches the solo calculation');
  assert.equal(p.hp, 1000 - armored);
  hit = once(a, 'monster_hit');
  srv.world.hurtByMonster(monster, p, 100, Date.now());
  assert.equal((await hit).damage, armored, 'special attacks use the same mitigation');
  armor = {};
  await srv.world.refreshAppearance(p);
  hit = once(a, 'monster_hit');
  srv.world.hurtByMonster(monster, p, 100, Date.now());
  assert.equal((await hit).damage, mitigatedDamage(blow, 50, 0), 'unequipped armor no longer protects');
});
