import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MmoClient, COMBAT_MOVE_GAP_MS, attachMmo, healthzUrl, isGuestSession, parseMmoClientFlags, resolveServerUrl,
} from '../src/net/mmo.js';
import { PROTOCOL, resolveWorldUrl, encode, parseFrame } from '../src/net/worldProtocol.js';

class FakeSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.listeners = { open: [], message: [], close: [], error: [] };
    queueMicrotask(() => {
      this.readyState = 1;
      this._emit('open');
    });
  }
  addEventListener(type, fn) {
    (this.listeners[type] || (this.listeners[type] = [])).push(fn);
  }
  send(data) {
    this.sent.push(String(data));
  }
  close() {
    this.readyState = 3;
    this._emit('close');
  }
  _emit(type, ev = {}) {
    for (const fn of this.listeners[type] || []) fn(ev);
  }
  push(msg) {
    this._emit('message', { data: typeof msg === 'string' ? msg : JSON.stringify(msg) });
  }
}

function stubView() {
  const snapshots = [];
  const deltas = [];
  const chats = [];
  const statuses = [];
  const moves = [];
  const chatsOut = [];
  return {
    snapshots, deltas, chats, statuses,
    applySnapshot(players, meta) { snapshots.push({ players, meta }); },
    applyDelta(patch) { deltas.push(patch); },
    removePlayer(id) { deltas.push({ remove: [id] }); },
    pushChat(msg) { chats.push(msg); },
    setStatus(state, info) {
      if (typeof state === 'string') statuses.push({ status: state, ...(info && typeof info === 'object' ? info : {}) });
      else statuses.push(state);
    },
    setOnlineCount() {},
    onLocalMove(cb) { this._move = cb; },
    onChatSend(cb) { this._chat = cb; },
    fireMove(pose) { this._move?.(pose); },
    fireChat(msg) { this._chat?.(msg); },
  };
}

function okFetch() {
  return async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
}

test('world URL prefers ?world= and VITE_WORLD_URL alias still works', () => {
  assert.equal(resolveWorldUrl('?mmo=1&world=wss://world.example/ws'), 'wss://world.example/ws');
  assert.equal(resolveServerUrl('?server=ws://localhost:8080'), 'ws://localhost:8080');
  assert.equal(parseMmoClientFlags('?mmo=1').enabled, true);
  assert.equal(parseMmoClientFlags('?mmo=1&mock=1').enabled, false);
  assert.equal(PROTOCOL, 1);
  assert.equal(parseFrame(encode('ping', { t: 1 })).type, 'ping');
});

test('guests stay offline and get a toast; attachMmo is inert without ?mmo=1', () => {
  const toasts = [];
  const game = { wallet: { kind: 'guest' }, hud: { toast: (t) => toasts.push(t) } };
  const view = stubView();
  assert.equal(isGuestSession(game), true);
  assert.equal(attachMmo(game, view, { search: '' }), null);
  assert.equal(attachMmo(game, view, { search: '?mmo=1&world=ws://localhost:8080' }), null);
  assert.ok(view.statuses.some((s) => s === 'offline' || s?.status === 'offline'));
  assert.ok(toasts.some((t) => /sign in/i.test(t)));
});

test('MmoClient maps server frames onto worldView and sends move/chat', async () => {
  const view = stubView();
  const game = { character: { name: 'Ann' }, wallet: { kind: 'account' } };
  const client = new MmoClient(game, view, {
    url: 'ws://world.test',
    WebSocket: FakeSocket,
    token: 'ann-token',
    guest: false,
    fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(client.ws.readyState, 1);
  const hello = parseFrame(client.ws.sent[0]);
  assert.equal(hello.type, 'hello');
  assert.equal(hello.token, 'ann-token');
  assert.equal(hello.name, 'Ann');
  assert.deepEqual(hello.caps, ['queue', 'idle']);

  client.ws.push({
    v: 1, type: 'welcome', protocol: 1, tickHz: 15,
    resumeToken: 'resume-1', you: { id: 'u_ann', name: 'Ann', guest: false },
  });
  assert.equal(client.resumeToken, 'resume-1');
  assert.ok(view.statuses.some((s) => s.status === 'online'));

  client.ws.push({
    v: 1, type: 'snapshot',
    players: [{ id: 'u_bea', name: 'Bea', x: 70, y: 3, z: 74, yaw: 0, move: 0, anim: 0, zone: 'Oakhollow', hp: 20 }],
    entities: { monsters: [], nodes: [{ id: 'ore_copper_0', ready: true }] },
    online: 2, zone: 'Oakhollow',
  });
  assert.equal(view.snapshots[0].players[0].name, 'Bea');
  assert.equal(client.entities.nodes[0].id, 'ore_copper_0');

  client.ws.push({ v: 1, type: 'delta', upsert: [{ id: 'u_bea', x: 71 }], remove: [], online: 2 });
  assert.equal(view.deltas[0].upsert[0].x, 71);

  client.ws.push({ v: 1, type: 'chat', channel: 'world', text: 'Forge is hot.', from: { id: 'u_bea', name: 'Bea' } });
  assert.equal(view.chats[0].text, 'Forge is hot.');

  view.fireMove({ x: 74, y: 3.2, z: 73, yaw: 0.4, anim: 0, move: 0.8, held: 'blade', zone: 'Oakhollow' });
  const move = parseFrame(client.ws.sent.at(-1));
  assert.equal(move.type, 'move');
  assert.equal(move.x, 74);

  view.fireChat({ channel: 'zone', text: 'At the well.' });
  const chat = parseFrame(client.ws.sent.at(-1));
  assert.equal(chat.type, 'chat');
  assert.equal(chat.channel, 'zone');

  client.dispose();
  assert.ok(view.statuses.some((s) => s === 'offline' || s?.status === 'offline'));
});

test('MmoClient emits join-queue and idle-kick events for the UI and can leave the queue', async () => {
  const view = stubView();
  const game = { character: { name: 'Ann' }, wallet: { kind: 'account' } };
  const client = new MmoClient(game, view, {
    url: 'ws://world.test', WebSocket: FakeSocket, token: 'ann-token', guest: false, fetch: okFetch(),
  });
  const events = [];
  client.on('queue_status', (payload) => events.push(['queue_status', payload]));
  client.on('queue_admitted', () => events.push(['queue_admitted']));
  client.on('idle_warning', (payload) => events.push(['idle_warning', payload]));
  client.on('idle_kick', (payload) => events.push(['idle_kick', payload]));
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({ v: 1, type: 'queue_status', position: 2, etaMinutes: 8 });
  assert.deepEqual(client.queue, { position: 2, etaMinutes: 8 });
  assert.ok(view.statuses.some((s) => s.status === 'queued' && s.position === 2));
  assert.equal(client.leaveQueue(), true);
  assert.equal(parseFrame(client.ws.sent.at(-1)).type, 'queue_leave');
  client.ws.push({ v: 1, type: 'queue_admitted' });
  client.ws.push({ v: 1, type: 'idle_warning', inSeconds: 60 });
  client.ws.push({ v: 1, type: 'idle_kick', reason: 'idle' });
  assert.equal(events[0][0], 'queue_status');
  assert.equal(events[1][0], 'queue_admitted');
  assert.equal(events[2][0], 'idle_warning');
  assert.equal(events[3][0], 'idle_kick');
  client.dispose();
});

test('sendMove includes combo, attack_u, and block so nearby hunters can play the swing', async () => {
  const view = stubView();
  const client = new MmoClient({ character: { name: 'Ann' }, wallet: { kind: 'account' } }, view, {
    url: 'ws://world.test', WebSocket: FakeSocket, token: 'ann-token', guest: false, fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({
    v: 1, type: 'welcome', protocol: 1, tickHz: 15,
    resumeToken: 'r1', you: { id: 'u_ann', name: 'Ann', guest: false },
  });
  const sent = client.sendMove({
    x: 72, y: 3.2, z: 72.5, yaw: 0.2, anim: 1, move: 0, combo: 2, attack_u: 0.55, block: true,
    held: 'blade', zone: 'Oakhollow', hp: 20, max_hp: 20,
  });
  assert.equal(sent, true);
  const move = parseFrame(client.ws.sent.at(-1));
  assert.equal(move.type, 'move');
  assert.equal(move.combo, 2);
  assert.equal(move.attack_u, 0.55);
  assert.equal(move.block, true);
  client.dispose();
});

test('a burst of attack poses stays at or under 12 moves per second', async () => {
  const view = stubView();
  const client = new MmoClient({ character: { name: 'Ann' }, wallet: { kind: 'account' } }, view, {
    url: 'ws://world.test', WebSocket: FakeSocket, token: 'ann-token', guest: false, fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({
    v: 1, type: 'welcome', protocol: 1, tickHz: 15,
    resumeToken: 'r1', you: { id: 'u_ann', name: 'Ann', guest: false },
  });
  const before = client.ws.sent.length;
  let t = 0;
  client.now = () => t;
  const pose = { x: 72, y: 3.2, z: 72.5, yaw: 0, anim: 1, move: 0, combo: 0, attack_u: 0.2, block: false };
  for (let i = 0; i < 100; i++) {
    t = i * 10;
    client.sendMove({ ...pose, attack_u: i / 100 });
  }
  const moves = client.ws.sent.slice(before).map((raw) => parseFrame(raw)).filter((m) => m.type === 'move');
  assert.ok(moves.length <= 12, `burst sent ${moves.length} moves in 1s (gap ${COMBAT_MOVE_GAP_MS}ms)`);
  assert.ok(moves.length >= 11, `gap must still allow ~12/s, got ${moves.length}`);
  // A step (Shadowstep, Death Mark) is told at once, however lately a walk pose went out.
  const n = client.ws.sent.length;
  client.view.emitMove = () => client.sendMove({ ...pose, x: 80 });
  assert.equal(client.sendMove(pose), false, 'a walk pose waits its turn');
  client.sendStep();
  assert.equal(client.ws.sent.length, n + 1);
  assert.equal(parseFrame(client.ws.sent.at(-1)).x, 80);
  client.dispose();
});

test('online overworld monsters become server authoritative and share damage state', () => {
  const applied = [];
  const monster = { type: 'boar', realm: 'over', x: 10, z: 10, dead: false, hp: 80, applyServerState(state) { applied.push(state); this.hp = state.hp; this.dead = state.alive === false || state.hp <= 0; } };
  const game = { monsters: [monster], world: { realm: 'over' }, spawner: { spawn() { return null; } } };
  const client = new MmoClient(game, stubView(), { WebSocket: FakeSocket, url: 'ws://world.test', guest: false });
  client.you = { guest: false };
  client.entities.monsters = [{ id: 'm1', type: 'boar', zone: 'over', x: 10, y: 3, z: 10, hp: 80, alive: true }];
  client.syncAuthoritativeMonsters();
  assert.equal(monster.serverId, 'm1');
  assert.equal(monster.serverAuthoritative, true);
  client.onFrame(encode('monster_state', { id: 'm1', hp: 55, alive: true }));
  assert.equal(monster.hp, 55);
  assert.equal(applied.at(-1).hp, 55);
  client.onFrame(encode('monster_state', { id: 'm1', hp: 0, alive: false }));
  assert.equal(monster.hp, 0);
  assert.equal(monster.dead, true);
});

test('a valid account token wins over a stale guest wallet marker', () => {
  const game = { wallet: { kind: 'guest', accessToken: 'signed-in-account-token' } };
  assert.equal(isGuestSession(game), false);

  const view = stubView();
  const client = attachMmo(game, view, {
    search: '?mmo=1&world=ws://world.test',
    WebSocket: FakeSocket,
    fetch: okFetch(),
  });
  assert.ok(client instanceof MmoClient);
  client.dispose();
});

test('auth errors stop reconnect and go offline', async () => {
  const toasts = [];
  const view = stubView();
  const game = { hud: { toast: (t) => toasts.push(t) }, wallet: { kind: 'account' } };
  const client = new MmoClient(game, view, {
    url: 'ws://world.test',
    WebSocket: FakeSocket,
    token: 'bad',
    guest: false,
    fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({ v: 1, type: 'error', code: 'auth', message: 'Sign in to hunt online. Guests stay solo.' });
  assert.equal(client.authHold, true);
  assert.equal(client.fatal, false);
  assert.equal(client.closed, false);
  assert.ok(toasts.some((t) => /sign in/i.test(t)));
});

test('MG-MMO-4: setToken after auth rejection reconnects without a reload', async () => {
  const sockets = [];
  class TrackingSocket extends FakeSocket {
    constructor(url) {
      super(url);
      sockets.push(this);
    }
  }
  const view = stubView();
  const client = new MmoClient({ hud: { toast() {} }, wallet: { kind: 'account' } }, view, {
    url: 'ws://world.test',
    WebSocket: TrackingSocket,
    token: 'stale',
    guest: false,
    fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 30));
  sockets[0].push({ v: 1, type: 'error', code: 'auth', message: 'Sign in to hunt online. Guests stay solo.' });
  assert.equal(client.authHold, true);
  client.retry();
  assert.equal(client.authHold, true);
  assert.equal(sockets.length, 1);

  client.setToken('fresh-token');
  assert.equal(client.fatal, false);
  assert.equal(client.closed, false);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sockets.length, 2);
  assert.equal(client.ws, sockets[1]);
  const hello = parseFrame(client.ws.sent[0]);
  assert.equal(hello.type, 'hello');
  assert.equal(hello.token, 'fresh-token');
  client.dispose();
});

test('MG-MMO-4: resetAuth and retry work once a new token is present', async () => {
  const sockets = [];
  class TrackingSocket extends FakeSocket {
    constructor(url) {
      super(url);
      sockets.push(this);
    }
  }
  const view = stubView();
  const client = new MmoClient({ hud: { toast() {} }, wallet: { kind: 'account' } }, view, {
    url: 'ws://world.test',
    WebSocket: TrackingSocket,
    token: 'bad',
    guest: false,
    fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 30));
  sockets[0].push({ v: 1, type: 'error', code: 'auth', message: 'Sign in to hunt online. Guests stay solo.' });
  assert.equal(client.authHold, true);
  client.resetAuth();
  assert.equal(client.authHold, false);
  client.setToken('after-reset');
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sockets.length, 2);
  assert.equal(parseFrame(sockets[1].sent[0]).token, 'after-reset');

  sockets[1].push({ v: 1, type: 'error', code: 'auth', message: 'That sign-in is not valid.' });
  assert.equal(client.authHold, true);
  client.opts = { ...client.opts, token: 'brand-new' };
  client.retry();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(client.authHold, false);
  assert.equal(sockets.length, 3);
  assert.equal(parseFrame(sockets[2].sent[0]).token, 'brand-new');
  client.dispose();
});

test('social actions resolve only after a matching server acknowledgement', async () => {
  const view=stubView();
  const client=new MmoClient({character:{name:'Ann'},wallet:{kind:'account'}},view,{
    url:'ws://world.test',WebSocket:FakeSocket,token:'ann',guest:false,fetch:okFetch(),
  });
  client.connect();
  await new Promise(r=>setTimeout(r,20));
  const pending=client.friendRequest('Bea');
  const sent=parseFrame(client.ws.sent.at(-1));
  assert.equal(sent.type,'friend_request');
  assert.ok(sent.request_id);
  client.ws.push({v:1,type:'social_result',request_id:'not-this-request',ok:true});
  let settled=false;pending.then(()=>{settled=true;});
  await new Promise(r=>setTimeout(r,0));
  assert.equal(settled,false);
  client.ws.push({v:1,type:'social_result',request_id:sent.request_id,ok:true,pending:true});
  assert.deepEqual(await pending,{ok:true,pending:true,code:'',message:''});
  client.dispose();
});

test('healthzUrl uses the https form of a wss world URL', () => {
  assert.equal(healthzUrl('wss://world.example/'), 'https://world.example/healthz');
  assert.equal(healthzUrl('ws://localhost:8080/ws'), 'http://localhost:8080/healthz');
});

test('a live /healthz skips waking and goes connecting then online', async () => {
  const view = stubView();
  const client = new MmoClient({ character: { name: 'Ann' }, wallet: { kind: 'account' } }, view, {
    url: 'wss://world.example',
    WebSocket: FakeSocket,
    token: 'ann-token',
    guest: false,
    fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(view.statuses.some((s) => s.status === 'waking'), false);
  assert.ok(view.statuses.some((s) => s.status === 'connecting'));
  client.ws.push({ v: 1, type: 'welcome', protocol: 1, tickHz: 15, you: { id: 'u_ann', name: 'Ann' }, online: 1 });
  assert.ok(view.statuses.some((s) => s.status === 'online'));
  client.dispose();
});

test('a sleeping /healthz still opens the socket without a login queue', async () => {
  let calls = 0;
  const fetch = async () => {
    calls += 1;
    return { ok: false, status: 502, json: async () => ({ ok: false }) };
  };
  const view = stubView();
  const client = new MmoClient({ character: { name: 'Ann' } }, view, {
    url: 'wss://world.example',
    WebSocket: FakeSocket,
    token: 'ann',
    guest: false,
    fetch,
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(calls, 0);
  assert.equal(view.statuses.some((s) => s.status === 'waking'), false);
  assert.ok(view.statuses.some((s) => s.status === 'connecting'));
  assert.ok(client.ws);
  client.dispose();
});

test('retry opens the socket again without a wake countdown', async () => {
  let retryCb = null;
  const view = stubView();
  view.onRetry = (cb) => { retryCb = cb; };
  const client = new MmoClient({ character: { name: 'Ann' } }, view, {
    url: 'wss://world.example',
    WebSocket: FakeSocket,
    token: 'ann',
    guest: false,
    fetch: async () => ({ ok: false, status: 503, json: async () => ({ ok: false }) }),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(typeof retryCb, 'function');
  assert.equal(view.statuses.some((s) => s.status === 'waking'), false);
  const first = client.ws;
  retryCb();
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(client.ws);
  assert.notEqual(client.ws, first);
  assert.ok(view.statuses.some((s) => s.status === 'connecting'));
  client.dispose();
});

test('a view that throws on waking does not crash the client', async () => {
  const view = stubView();
  const inner = view.setStatus.bind(view);
  view.setStatus = (state, info) => {
    if (state === 'waking') throw new Error('unknown status');
    return inner(state, info);
  };
  let calls = 0;
  const fetch = async () => {
    calls += 1;
    if (calls < 2) return { ok: false, status: 502, json: async () => ({ ok: false }) };
    return { ok: true, json: async () => ({ ok: true }) };
  };
  const client = new MmoClient({ character: { name: 'Ann' } }, view, {
    url: 'wss://world.example',
    WebSocket: FakeSocket,
    token: 'ann',
    guest: false,
    fetch,
    wake: { pollMs: 15, tickMs: 15, probeMs: 15, etaSec: 30, giveUpSec: 60 },
  });
  client.connect();
  await new Promise((r) => {
    const t = Date.now();
    const tick = () => {
      if (view.statuses.some((s) => s.status === 'connecting') || client.ws) return r();
      if (Date.now() - t > 2000) return r();
      setTimeout(tick, 10);
    };
    tick();
  });
  assert.ok(client.ws || view.statuses.some((s) => s.status === 'connecting'));
  client.dispose();
});

async function connectClient(token = 'bea') {
  const toasts = [];
  const view = stubView();
  const game = { hud: { toast: (t) => toasts.push(t) }, wallet: { kind: 'account' } };
  const client = new MmoClient(game, view, {
    url: 'ws://world.test',
    WebSocket: FakeSocket,
    token,
    guest: false,
    fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  return { client, view, toasts };
}

test('name_taken is a fatal distinct error on the view', async () => {
  const { client, view, toasts } = await connectClient();
  client.ws.push({ v: 1, type: 'error', code: 'name_taken', message: 'That hunter name is already taken.' });
  assert.equal(client.fatal, true);
  assert.equal(client.closed, true);
  const err = view.statuses.find((s) => s.status === 'error' && s.code === 'name_taken');
  assert.ok(err);
  assert.match(err.message, /already taken/i);
  assert.ok(toasts.some((t) => /already taken/i.test(t)));
});

test('slot_limit is a fatal distinct error on the view', async () => {
  const { client, view, toasts } = await connectClient();
  client.ws.push({
    v: 1,
    type: 'error',
    code: 'slot_limit',
    message: 'This account already holds as many hunters as it can.',
  });
  assert.equal(client.fatal, true);
  assert.equal(client.fatalReason, 'slot_limit');
  assert.equal(client.closed, true);
  const err = view.statuses.find((s) => s.status === 'error' && s.code === 'slot_limit');
  assert.ok(err);
  assert.match(err.message, /slot/i);
  assert.ok(toasts.length);
});

test('name_invalid is a fatal distinct error on the view', async () => {
  const { client, view, toasts } = await connectClient();
  client.ws.push({
    v: 1,
    type: 'error',
    code: 'name_invalid',
    message: 'That hunter name is not allowed.',
  });
  assert.equal(client.fatal, true);
  assert.equal(client.fatalReason, 'name_invalid');
  assert.equal(client.closed, true);
  const err = view.statuses.find((s) => s.status === 'error' && s.code === 'name_invalid');
  assert.ok(err);
  assert.match(err.message, /2 to 14|not allowed/i);
  assert.ok(toasts.length);
});


test('Colosseum ranged attacks can select an opponent at bow range', () => {
  const game = { player: { pos: { x: 0, z: 0 } } };
  const client = new MmoClient(game, stubView(), { url: 'ws://world.test', WebSocket: FakeSocket, guest: false });
  client.pvpMatchId = 'match-1';
  client.pvpTeam = 0;
  client.nearby.set('enemy', { id: 'enemy', zone: 'colosseum:match-1', pvp_team: 1, pvp_dead: false, x: 10, z: 0 });
  const sent = [];
  client.ws = { readyState: 1, send: (raw) => sent.push(parseFrame(raw)) };
  assert.equal(client.pvpAttackNearest(13), true);
  assert.equal(sent[0].type, 'pvp_attack');
  assert.equal(sent[0].target_id, 'enemy');
});


test('a live hunter stays online when an attack is rejected', async () => {
  const toasts = [];
  const view = stubView();
  const game = { hud: { toast: (t) => toasts.push(t) }, wallet: { kind: 'account' }, character: { name: 'Ann' } };
  const client = new MmoClient(game, view, {
    url: 'ws://world.test',
    WebSocket: FakeSocket,
    token: 'ann-token',
    guest: false,
    fetch: okFetch(),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({
    v: 1, type: 'welcome', protocol: 1, you: { id: 'u_ann', name: 'Ann', guest: false }, online: 1,
  });
  client.ws.push({ v: 1, type: 'error', code: 'combat', message: 'Attack is not ready.' });
  client.ws.push({ v: 1, type: 'error', code: 'zone_full', message: 'Gilantre is full (40 hunters).' });
  assert.ok(view.statuses.some((s) => s.status === 'online'));
  assert.equal(view.statuses.some((s) => s.status === 'error'), false);
  assert.ok(toasts.some((t) => /not ready/i.test(t)));
  assert.ok(toasts.some((t) => /full/i.test(t)));
  client.dispose();
});

test('overworld monsters use shared World 1 state and damage', () => {
  const slime = {
    type: 'slime', realm: 'over', dead: false, x: 60, z: 40, hp: 30,
    serverAuthoritative: true, serverId: 'field_slime_0',
    applyServerState(state) { this.applied = state; this.hp = state.hp; this.serverAuthoritative = true; },
  };
  const game = {
    monsters: [slime],
    world: { realm: 'over' },
    spawner: { spawn() { throw new Error('overworld copies must stay local'); } },
  };
  const client = new MmoClient(game, stubView(), { url: 'ws://world.test', WebSocket: FakeSocket, guest: false });
  client.you = { guest: false, id: 'you' };
  client.entities = {
    monsters: [{ id: 'field_slime_0', type: 'slime', x: 60, z: 40, hp: 8, alive: true, zone: 'Oakhollow' }],
    nodes: [],
  };
  client.syncAuthoritativeMonsters();
  assert.equal(slime.serverAuthoritative, true);
  assert.equal(slime.serverId, 'field_slime_0');
  assert.equal(slime.applied.hp, 8);
  assert.equal(slime.hp, 8);
  client.onFrame(JSON.stringify({ v: 1, type: 'monster_state', id: 'field_slime_0', hp: 8, alive: true }));
  assert.equal(slime.hp, 8);
  assert.equal(slime.serverAuthoritative, true);
});

test('rift monsters stay on the server while the tear is open', () => {
  const slime = {
    type: 'slime', realm: 'rift', dead: false, x: 1610, z: 810, hp: 40,
    applyServerState(state) { this.hp = state.hp; this.serverAuthoritative = true; },
  };
  const game = { monsters: [slime], world: { realm: 'rift' }, spawner: { spawn() { return null; } } };
  const client = new MmoClient(game, stubView(), { url: 'ws://world.test', WebSocket: FakeSocket, guest: false });
  client.you = { guest: false, id: 'you' };
  client.entities = {
    monsters: [{ id: 'rift_1', type: 'slime', zone: 'rift', x: 1610, z: 810, hp: 22, alive: true }],
    nodes: [],
  };
  client.syncAuthoritativeMonsters();
  assert.equal(slime.serverId, 'rift_1');
  assert.equal(slime.serverAuthoritative, true);
  assert.equal(slime.hp, 22);
});

test('the Colosseum menu is not pinned to the HUD', () => {
  const root = { style: { display: 'none' }, querySelectorAll: () => [] };
  const panel = { style: { display: 'none' } };
  const bits = () => ({ style: {}, textContent: '', disabled: false, dataset: { queue: '1v1' } });
  const client = new MmoClient({ player: { pos: { x: 0, z: 0 } } }, stubView(), {
    url: 'ws://world.test', WebSocket: FakeSocket, guest: false,
  });
  client.pvpBoard = {
    root,
    q(sel) {
      if (sel === '[data-open]') throw new Error('HUD button should be gone');
      if (sel === '[data-panel]') return panel;
      return bits();
    },
  };
  client.you = { guest: false, id: 'you', pvp_rating: 1000, pvp_wins: 0, pvp_losses: 0 };
  client.updatePvpBoard();
  assert.equal(root.style.display, 'none');
  assert.equal(panel.style.display, 'none');
  client.showPvpPanel();
  assert.equal(root.style.display, 'block');
  assert.equal(panel.style.display, 'block');
  client.hidePvpPanel();
  assert.equal(root.style.display, 'none');
  client.onFrame(JSON.stringify({ v: 1, type: 'pvp_match_found', proposal_id: 'proposal-9', mode: '1v1' }));
  assert.equal(root.style.display, 'none', 'the ready check is a card of its own: it does not bring the whole board up over the game');
  assert.equal(client.coliseum.offer.id, 'proposal-9');
});

test('Colosseum match offers require an explicit confirmation frame', () => {
  const client = new MmoClient({ player: { pos: { x: 0, z: 0 } } }, stubView(), { url: 'ws://world.test', WebSocket: FakeSocket, guest: false });
  const sent = [];
  client.ws = { readyState: 1, send: (raw) => sent.push(parseFrame(raw)) };
  client.onFrame(JSON.stringify({ v: 1, type: 'pvp_match_found', proposal_id: 'proposal-1', mode: '1v1' }));
  assert.equal(client.pvpProposalId, 'proposal-1');
  assert.equal(client.confirmPvp(true), true);
  assert.equal(sent[0].type, 'pvp_confirm');
  assert.equal(sent[0].proposal_id, 'proposal-1');
  assert.equal(sent[0].accept, true);
  client.onFrame(JSON.stringify({ v: 1, type: 'pvp_queue', mode: '1v1', status: 'cancelled' }));
  assert.equal(client.pvpProposalId, null);
});

test('authoritative lethal hit calls the real death lifecycle exactly once; nonlethal hp is not damaged twice', async () => {
  const { Player } = await import('../src/entities/player.js');
  let deaths = 0, slowmos = 0;
  const game = { screenOf: () => [0, 0], hud: { floatText() {} }, refreshHud() {},
    slowmo() { slowmos++; }, onPlayerDeath() { deaths++; } };
  const player = Object.assign(Object.create(Player.prototype), { game, hp: 20, dead: false,
    pos: { x: 0, y: 0, z: 0 }, setState(state, dur) { this.state = state; this.stateDur = dur; } });
  game.player = player;
  const client = new MmoClient(game, stubView(), { url: 'ws://world.test', WebSocket: FakeSocket, token: 'ann-token', guest: false, fetch: okFetch() });
  client.connect();
  await new Promise((resolve) => setTimeout(resolve, 20));
  client.ws.push({ v: 1, type: 'monster_hit', hp: 7, damage: 13 });
  assert.equal(player.hp, 7);
  assert.equal(deaths, 0);
  client.ws.push({ v: 1, type: 'monster_hit', hp: 0, damage: 7 });
  client.ws.push({ v: 1, type: 'monster_hit', hp: 0, damage: 7 });
  player.die();
  assert.equal(player.dead, true);
  assert.equal(player.state, 'dead');
  assert.equal(player.stateDur, 9);
  assert.equal(deaths, 1);
  assert.equal(slowmos, 1);
  client.dispose();
});

test('the open Exchange observes World 1 auth, disconnection and reconnect on the active client', async (t) => {
  const changes = [];
  const game = { exchangeConnectionChanged() { changes.push(this.mmo.marketReady); } };
  const old = new MmoClient(game, null, { WebSocket: FakeSocket, url: 'ws://local', token: 'test' });
  const client = new MmoClient(game, null, { WebSocket: FakeSocket, url: 'ws://local', token: 'test' });
  game.mmo = client;
  t.after(() => { client.dispose(); old.dispose(); });
  client.openSocket();
  await Promise.resolve();
  assert.deepEqual(changes, [false], 'the socket opening is not world sign-in');
  old.setStatus('online');
  assert.deepEqual(changes, [false], 'a retired client does not repaint the panel');
  client.ws.push({ v: PROTOCOL, type: 'welcome', you: { id: 'a', guest: false } });
  assert.equal(changes.at(-1), true);
  client.ws.close();
  assert.equal(changes.at(-1), false);
  clearTimeout(client.timer);
  client.openSocket();
  await Promise.resolve();
  client.ws.push({ v: PROTOCOL, type: 'welcome', you: { id: 'a', guest: false } });
  assert.equal(changes.at(-1), true);
  client.ws.push({ v: PROTOCOL, type: 'error', code: 'replaced' });
  assert.equal(changes.at(-1), false, 'a retired session was not mistaken for an authenticated one');
});

test('gold earned and spent is mirrored to World 1, kept while out of reach, and read into the join snapshot', async () => {
  const view = stubView();
  const client = new MmoClient({ character: { name: 'Ann' }, wallet: { kind: 'account' } }, view, {
    url: 'ws://world.test', WebSocket: FakeSocket, token: 'ann-token', guest: false, fetch: okFetch(),
  });
  // Before World 1 has welcomed the hunter: nothing is sent, nothing is lost.
  client.reportEarn(120);
  client.reportSpend('gold', 'gold', 20);
  assert.equal(client.unsentGold(), 100);
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.flushSpend();
  assert.equal(client.ws.sent.filter((f) => /inv_(earn|spend)/.test(f)).length, 0, 'not sent before the welcome');
  client.ws.push({ v: 1, type: 'welcome', protocol: 1, tickHz: 15, resumeToken: 'r1', you: { id: 'u_ann', name: 'Ann', guest: false } });
  client.ws.push({ v: 1, type: 'reward_snapshot', join: true, gold: 500, xp: {}, goods: {}, materials: {}, crafted: {} });
  assert.equal(client.rewardSnapshot.pendingGold, 100, 'the snapshot is read with what is still to be sent');
  client.flushSpend();
  const frames = client.ws.sent.map((f) => parseFrame(f)).filter((m) => m.type === 'inv_earn' || m.type === 'inv_spend');
  assert.deepEqual(frames.map((m) => [m.type, m.gold]), [['inv_spend', 20], ['inv_earn', 120]]);
  assert.equal(client.unsentGold(), 0);
  client.reportEarn(0);
  client.reportEarn(-5);
  assert.equal(client.unsentGold(), 0, 'nothing or less than nothing is never reported');
  client.dispose();
});

test('ore and coal used while World 1 is out of reach are read into the join snapshot', async () => {
  const view = stubView();
  const client = new MmoClient({ character: { name: 'Ann' }, wallet: { kind: 'account' } }, view, {
    url: 'ws://world.test', WebSocket: FakeSocket, token: 'ann-token', guest: false, fetch: okFetch(),
  });
  client.reportSpend('good', 'iron_ore', 26);
  client.reportSpend('good', 'coal', 31);
  client.reportSpend('material', 'budgescale', 2);
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({ v: 1, type: 'welcome', protocol: 1, tickHz: 15, resumeToken: 'r1', you: { id: 'u_ann', name: 'Ann', guest: false } });
  client.ws.push({ v: 1, type: 'reward_snapshot', join: true, gold: 0, xp: {}, goods: { iron_ore: 38, coal: 44 }, materials: {}, crafted: {} });
  assert.deepEqual(client.rewardSnapshot.pendingSpend, { goods: { iron_ore: 26, coal: 31 }, materials: { budgescale: 2 } });
  client.flushSpend();
  const spend = client.ws.sent.map((f) => parseFrame(f)).find((m) => m.type === 'inv_spend');
  assert.deepEqual(spend.goods, { iron_ore: 26, coal: 31 }, 'the waiting spend is still sent after the snapshot');
  client.dispose();
});

test('a heal on the hunter who is targeted goes to them, by the id World 1 knows', () => {
  const sent = [];
  const mmo = { ws: { readyState: 1, send: (s) => sent.push(parseFrame(s)) }, you: { guest: false } };
  assert.equal(MmoClient.prototype.healHunter.call(mmo, 'wv:bea-1', 21.6), true, 'their figure on this screen');
  assert.equal(MmoClient.prototype.healHunter.call(mmo, 'c_ulfgar_1', 30), true);
  assert.deepEqual(sent.map((m) => [m.type, m.target_id, m.amount]), [['heal_target', 'bea-1', 22], ['heal_target', 'c_ulfgar_1', 30]]);
  assert.equal(MmoClient.prototype.healHunter.call(mmo, null, 30), false);
});
