import assert from 'node:assert/strict';
import { test } from 'node:test';
import { showCeilingVolley, updateCeilingSpikes } from '../src/world/volcanoSpikes.js';
import { CEILING_SPIKES as C, cleanVolley, packVolley, rollVolley } from '../src/data/ceilingSpikes.js';
import { MmoClient, knockFrom } from '../src/net/mmo.js';
import { VOLCANO_DEN as V } from '../src/data/volcanoDen.js';

/** One hunter's screen in Volcanum's chamber: just enough of a game for the spikes to draw on. */
function screen(name) {
  const calls = { telegraph: [], burst: [], shockwave: [], ring: [], hurt: 0, toast: [] };
  let slot = 0;
  const den = {
    kind: 'volcano',
    group: { add() {} },
    heightAt: () => V.floor,
    contains: (x, z) => x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d,
    walkable: () => true,
  };
  const volcanum = { serverId: 'volcanum_0', type: 'volcanum', x: V.nest.x, y: V.floor, z: V.nest.z, hp: 900, maxHp: 1000, dead: false };
  const game = {
    name,
    calls,
    started: true,
    world: { realm: 'cave', den, dens: [den] },
    monsters: [volcanum],
    player: { pos: { x: 1022, y: V.floor, z: 838 }, dead: false, hurt() { calls.hurt++; return true; } },
    fx: {
      telegraph(x, y, z, yaw, shape, r) { calls.telegraph.push([x, z, r]); return ++slot; },
      cancelTelegraph() {},
      burst(x, y, z) { calls.burst.push([x, z]); },
      shockwave(x, y, z) { calls.shockwave.push([x, z]); },
      ring(x, y, z) { calls.ring.push([x, z]); },
      emit() {},
    },
    hud: { toast(t) { calls.toast.push(t); } },
    audio: { tone() {}, noise() {} },
    shake() {},
  };
  return game;
}

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function volley(at = 1_765_000_000_000) {
  const boss = { x: V.nest.x, z: V.nest.z, hp: 900, maxHp: 1000 };
  const spikes = rollVolley('volcano', boss, [{ x: 1022, z: 838, lead: { x: 0, z: 0 } }, { x: 1042, z: 838, lead: { x: 0, z: 0 } }], seeded(11));
  return { v: 1, type: 'ceiling_spikes', id: 'volcanum_0', den: 'volcano', at, s: packVolley(spikes) };
}

const falling = (g) => g.world.den.spikes.falling.map((sp) => ({
  x: sp.x, z: sp.z, t: Math.round(sp.t * 1000), rot: sp.mesh.rotation.y, scale: sp.mesh.scale.x,
}));

test('two screens told the same volley draw the same spikes in the same places at the same moment', () => {
  const msg = volley();
  const ann = screen('ann');
  const bea = screen('bea');
  assert.equal(showCeilingVolley(ann, msg, msg.at + 80), true);
  assert.equal(showCeilingVolley(bea, msg, msg.at + 80), true);
  assert.ok(falling(ann).length >= 4);
  assert.deepEqual(falling(ann), falling(bea), 'same spots, same turn, same size, same timing');
  for (let k = 0; k < 40; k++) {
    updateCeilingSpikes(ann, 0.05);
    updateCeilingSpikes(bea, 0.05);
  }
  assert.deepEqual(ann.calls.telegraph, bea.calls.telegraph, 'the same warning circles');
  assert.deepEqual(ann.calls.shockwave, bea.calls.shockwave, 'the same impacts');
  assert.equal(ann.calls.shockwave.length, msg.s.length, 'every spike landed');
  assert.deepEqual(ann.calls.telegraph.map(([x, z]) => [x, z]), msg.s.map(([x, z]) => [x, z]));
  assert.equal(ann.calls.ring.length, 1, 'Volcanum roars once for the volley');
  assert.equal(ann.calls.hurt + bea.calls.hurt, 0, 'no screen hurts its hunter: World 1 judges the hits');
  assert.equal(ann.calls.toast.length, 1);
});

test('a screen that hears the volley late catches up on the world clock instead of dropping it later', () => {
  const msg = volley();
  const early = screen('early');
  const late = screen('late');
  showCeilingVolley(early, msg, msg.at);
  showCeilingVolley(late, msg, msg.at + 500);
  const a = falling(early);
  const b = falling(late);
  assert.deepEqual(b.map((s) => s.t), a.map((s) => s.t + 500), 'half a second further on, spike by spike');
  // So both shatter at the same world moment.
  let ta = 0;
  let tb = 0;
  while (early.calls.shockwave.length === 0) { updateCeilingSpikes(early, 0.02); ta += 20; }
  while (late.calls.shockwave.length === 0) { updateCeilingSpikes(late, 0.02); tb += 20; }
  assert.ok(Math.abs(ta - (tb + 500)) <= 40, `${ta} vs ${tb + 500}`);
  // A volley heard after it is all over draws nothing.
  const stale = screen('stale');
  showCeilingVolley(stale, msg, msg.at + 60_000);
  assert.equal(falling(stale).length, 0);
});

test('a screen outside the den draws nothing, and leaving the den clears the spikes', () => {
  const msg = volley();
  const g = screen('away');
  g.world.realm = 'world';
  assert.equal(showCeilingVolley(g, msg, msg.at), false);
  const h = screen('leaves');
  showCeilingVolley(h, msg, msg.at);
  assert.ok(falling(h).length);
  h.world.realm = 'world';
  updateCeilingSpikes(h, 0.05);
  assert.equal(falling(h).length, 0);
  // With no volley told, a hunter beside the lord sees no spikes at all: nothing is rolled here.
  const quiet = screen('quiet');
  for (let k = 0; k < 400; k++) updateCeilingSpikes(quiet, 0.05);
  assert.equal(quiet.calls.telegraph.length, 0);
});

test('a volley off the wire is checked before it is drawn', () => {
  const ok = volley();
  assert.ok(cleanVolley(ok));
  assert.equal(cleanVolley({ ...ok, den: 'moon' }), null, 'unknown den');
  assert.equal(cleanVolley({ ...ok, at: 'soon' }), null);
  assert.equal(cleanVolley({ ...ok, s: [] }), null);
  assert.equal(cleanVolley({ ...ok, s: Array(C.maxCount + 1).fill(ok.s[0]) }), null, 'too many');
  assert.equal(cleanVolley({ ...ok, s: [[0, 0, 0, 0, 1]] }), null, 'outside the den');
  assert.equal(cleanVolley({ ...ok, s: [[ok.s[0][0], ok.s[0][1], 9, 0, 1]] }), null, 'absurd delay');
  assert.equal(cleanVolley({ ...ok, s: [[ok.s[0][0], ok.s[0][1], 0, 0]] }), null, 'short row');
});

class FakeSocket {
  constructor() {
    this.readyState = 1;
    this.sent = [];
  }
  addEventListener() {}
  send(d) { this.sent.push(String(d)); }
  close() {}
}

test('World 1 messages reach the spikes: a volley is drawn, and a spike\'s blow knocks the hunter back from it', async () => {
  const { Player } = await import('../src/entities/player.js');
  const g = screen('mmo');
  const knock = { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } };
  const bursts = [];
  const player = Object.assign(Object.create(Player.prototype), {
    game: g, hp: 100, dead: false, pos: { x: 1022, y: V.floor, z: 838 }, yaw: 0, knock,
    hurtFx(x, z) { bursts.push([x, z]); },
  });
  Object.assign(g, { player, screenOf: () => [0, 0], refreshHud() {} });
  g.hud.floatText = () => {};
  const client = new MmoClient(g, null, { WebSocket: FakeSocket, url: 'ws://local', token: 'test' });
  const msg = volley(Date.now());
  client.onFrame(JSON.stringify(msg));
  assert.equal(g.world.den.spikes.falling.length, msg.s.length, 'the volley is drawn');
  client.onFrame(JSON.stringify({ v: 1, type: 'monster_hit', monster_id: 'volcanum_0', damage: 7, hp: 93, kx: 1021, kz: 838, kn: C.knock }));
  assert.equal(player.hp, 93);
  assert.deepEqual(bursts.at(-1), [1021, 838], 'the burst comes from the spike');
  assert.ok(Math.abs(knock.x - C.knock) < 1e-9 && knock.z === 0, 'pushed straight away from the spike');
  // An ordinary bite has no knock-back of its own on World 1.
  knock.set(0, 0, 0);
  client.onFrame(JSON.stringify({ v: 1, type: 'monster_hit', monster_id: 'volcanum_0', damage: 5, hp: 88 }));
  assert.deepEqual([knock.x, knock.z], [0, 0]);
  assert.equal(knockFrom({ kx: 1, kz: 2, kn: 99 }).knock, 20, 'bounded');
  assert.equal(knockFrom({ kx: 1, kz: 'x', kn: 5 }), null);
  client.dispose?.();
});
