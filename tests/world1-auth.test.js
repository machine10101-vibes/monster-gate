import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MmoClient } from '../src/net/mmo.js';

const sockets = [];
class FakeSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.listeners = { open: [], message: [], close: [], error: [] };
    sockets.push(this);
    queueMicrotask(() => {
      this.readyState = 1;
      this._emit('open');
    });
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  send(data) { this.sent.push(JSON.parse(String(data))); }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this._emit('close');
  }
  _emit(type, ev = {}) { for (const fn of this.listeners[type] || []) fn(ev); }
  push(msg) { this._emit('message', { data: JSON.stringify(msg) }); }
}

function view() {
  const statuses = [];
  return {
    statuses,
    applySnapshot() {}, applyDelta() {}, removePlayer() {}, pushChat() {}, setOnlineCount() {},
    setStatus(state, info) { statuses.push({ status: state, ...(info || {}) }); },
    onLocalMove() {}, onChatSend() {},
  };
}

const okFetch = () => async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const welcome = { v: 1, type: 'welcome', you: { id: 'u_1', name: 'Ann', guest: false }, protocol: 1 };

function client({ refresh, token = 'old' } = {}) {
  sockets.length = 0;
  const game = { hud: { toast() {} }, wallet: { kind: 'email', accessToken: token } };
  const v = view();
  const c = new MmoClient(game, v, {
    url: 'ws://world.test', WebSocket: FakeSocket, guest: false, fetch: okFetch(), refreshSession: refresh,
  });
  return { c, v, game };
}

test('the sign-in token is refreshed before the World 1 socket opens', async () => {
  const calls = [];
  const { c, game } = client({ refresh: async (opts) => { calls.push(opts); return { accessToken: 'fresh' }; } });
  c.connect();
  await tick();
  assert.deepEqual(calls[0], { force: false });
  assert.equal(game.wallet.accessToken, 'fresh');
  assert.equal(sockets[0].sent.find((m) => m.type === 'hello').token, 'fresh', 'hello carries the refreshed token');
});

test('an expired sign-in is refreshed and retried instead of showing the sign-in window', async () => {
  let n = 0;
  const { c, v } = client({ refresh: async ({ force }) => (force ? { accessToken: `renewed${++n}` } : null) });
  c.connect();
  await tick();
  sockets[0].push({ v: 1, type: 'error', code: 'auth', message: 'That sign-in is not valid.' });
  sockets[0].close();
  await tick(60);
  assert.equal(c.authHold, false, 'no sign-in hold');
  assert.ok(!v.statuses.some((s) => s.status === 'error' && s.code === 'auth'), 'no sign-in window');
  const hello = sockets.at(-1).sent.find((m) => m.type === 'hello');
  assert.equal(hello.token, 'renewed1', 'reconnected with the refreshed token');
});

test('if the refresh fails the hunter is asked to sign in, as before', async () => {
  const { c, v } = client({ refresh: async () => null });
  c.connect();
  await tick();
  sockets[0].push({ v: 1, type: 'error', code: 'auth', message: 'That sign-in is not valid.' });
  await tick(30);
  assert.equal(c.authHold, true);
  assert.ok(v.statuses.some((s) => s.status === 'error' && s.code === 'auth'));
});

test('an action refused as signed out after joining reconnects quietly', async () => {
  const { c, v } = client({ refresh: async () => ({ accessToken: 'old' }) });
  c.connect();
  await tick();
  sockets[0].push(welcome);
  assert.ok(c.you);
  sockets[0].push({ v: 1, type: 'error', code: 'auth', message: 'Sign in to fight online.' });
  assert.equal(c.authHold, false, 'not held for sign-in');
  assert.ok(!v.statuses.some((s) => s.status === 'error' && s.code === 'auth'), 'no sign-in window');
  assert.equal(sockets[0].readyState, 3, 'the stale socket is closed so a fresh one signs in');
});
