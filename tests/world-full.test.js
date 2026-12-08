import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  WORLD_FULL,
  WORLD_FULL_APPROVED_BY,
  WORLD_FULL_DRAFT,
  WORLD_FULL_IDLE_DRAFT,
  WORLD_IDLE_KICK_TITLE,
  WORLD_IDLE_KICK_TITLE_DRAFT,
  idleKickTitle,
} from '../src/content/worldFull.js';
import {
  FULL_BACKOFF_MS,
  WorldHold,
  fullRetryWait,
  holdStateOf,
  worldHoldState,
} from '../src/net/worldHold.js';
import { MmoClient } from '../src/net/mmo.js';
import { STATUS, WorldView, isWorldWireError, worldModeLabel } from '../src/net/worldView.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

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
  const statuses = [];
  return {
    statuses,
    applySnapshot() {},
    applyDelta() {},
    removePlayer() {},
    pushChat() {},
    setStatus(state, info) {
      if (typeof state === 'string') statuses.push({ status: state, ...(info && typeof info === 'object' ? info : {}) });
      else statuses.push(state);
    },
    setOnlineCount() {},
    onLocalMove() {},
    onChatSend() {},
  };
}

test('World 1 queue copy is Brandon-approved final, not a draft', () => {
  assert.equal(WORLD_FULL_DRAFT, false);
  assert.equal(WORLD_FULL_APPROVED_BY, 'Brandon');
  assert.equal(WORLD_FULL.label, 'World 1');
  assert.equal(WORLD_FULL.title, 'The Gate is full');
  assert.equal(WORLD_FULL.body, "You're in line. You'll be let in automatically as soon as a hunter steps out.");
  assert.equal(WORLD_FULL.position, "You're #{position} in line.");
  assert.equal(WORLD_FULL.positionEta, "You're #{position} in line. About {minutes} min to go.");
  assert.equal(WORLD_FULL.leaveQueue, 'Leave queue');
  assert.equal(WORLD_FULL.footnote, 'Keep this tab open to hold your place. Your Gate Pass runs to its expiry date either way. Waiting doesn\'t use extra time.');
  assert.equal(WORLD_FULL.holdFootnote, 'If you get disconnected, we hold your spot for 2 minutes.');
  assert.equal(WORLD_FULL.admit, 'The Gate is open. Entering World 1...');
  assert.equal(WORLD_FULL.idleHere, "I'm here");
  assert.equal(WORLD_FULL.waiting, "You're in line. Updating your place…");
  assert.equal(WORLD_FULL.inLine, 'In line');
  assert.equal(WORLD_FULL.tabAdmit, 'The Gate is open!');
  assert.equal(WORLD_FULL.fallbackStatus, 'Checking for an open spot... (retries automatically)');
  assert.equal(WORLD_FULL.retry, 'Try again');
  assert.equal(worldModeLabel(STATUS.queued), WORLD_FULL.inLine);
  assert.equal(WORLD_FULL.playSolo, 'Play solo for now');
  assert.match(src('../src/content/worldFull.js'), /FINAL/);
});

test('idle warning, idle kick + Rejoin, and the 2-minute hold footnote are Brandon-final', () => {
  assert.equal(WORLD_FULL_IDLE_DRAFT, false);
  assert.equal(WORLD_FULL.idleWarning, "Still there, hunter? You'll be sent back to the Gate in {seconds} seconds unless you move or tap anything.");
  assert.equal(WORLD_FULL.idleKick, 'You were away too long, so we sent you back to the Gate to free up a spot for another hunter. Rejoin any time.');
  assert.equal(WORLD_FULL.idleKickBtn, 'Rejoin');
  assert.equal(WORLD_FULL.holdFootnote, 'If you get disconnected, we hold your spot for 2 minutes.');
  assert.doesNotMatch(src('../src/content/worldFull.js'), /DRAFT — pending Brandon/);
});

test('idle-kick title You stepped away is Brandon-final and shown', () => {
  assert.equal(WORLD_IDLE_KICK_TITLE, 'You stepped away');
  assert.equal(WORLD_IDLE_KICK_TITLE_DRAFT, false);
  assert.equal(idleKickTitle(), 'You stepped away');
});

test('zone_full at join holds the hunt on the full card, not a generic down card', () => {
  const full = worldHoldState({ started: true, status: 'error', code: 'zone_full' });
  assert.equal(full.held, true);
  assert.equal(full.kind, 'full');
  assert.equal(full.card, true);
  assert.equal(full.retry, true);
  assert.equal(full.title, WORLD_FULL.title);
  assert.equal(full.message, WORLD_FULL.body);
  const connecting = worldHoldState({ started: true, status: 'connecting', code: 'zone_full' });
  assert.equal(connecting.kind, 'full');
  const inGame = worldHoldState({ started: true, status: 'online', code: 'zone_full' });
  assert.equal(inGame.held, false, 'already in World 1: a full town is a toast, not this card');
});

test('Play solo lifts the hold without turning the account into a guest', () => {
  const view = { status: 'error', authReject: false, errorCode: () => 'zone_full', errorMessage: () => 'full' };
  const game = {
    started: true,
    capacitySolo: false,
    wallet: { kind: 'email', email: 'hunter@example.com' },
    worldView: view,
    mmo: { fatalReason: 'zone_full', closed: true },
  };
  assert.equal(holdStateOf(game, { search: '?mmo=1' }).kind, 'full');
  game.capacitySolo = true;
  const solo = holdStateOf(game, { search: '?mmo=1' });
  assert.equal(solo.held, false);
  assert.equal(game.wallet.kind, 'email');
  assert.match(src('../src/main.js'), /playSoloWhileFull\(\)/);
  assert.match(src('../src/main.js'), /this\.capacitySolo = true/);
  assert.doesNotMatch(src('../src/main.js'), /playSoloWhileFull[\s\S]{0,400}kind: 'guest'/);
});

test('full-queue backoff grows and caps, and Try again uses that table', () => {
  assert.deepEqual(FULL_BACKOFF_MS, [4000, 8000, 15000, 30000, 60000]);
  assert.equal(fullRetryWait(0), 4000);
  assert.equal(fullRetryWait(4), 60000);
  assert.equal(fullRetryWait(99), 60000);
  let t = 0;
  let retried = 0;
  const game = {
    started: true,
    wallet: { kind: 'email' },
    worldView: { status: 'error', errorCode: () => 'zone_full', errorMessage: () => '', requestReconnect() { retried += 1; } },
    mmo: { fatalReason: 'zone_full' },
  };
  const hold = new WorldHold(game, { now: () => t });
  hold.sync();
  assert.equal(retried, 0, 'first frame only arms the wait');
  t += 3999;
  hold.sync();
  assert.equal(retried, 0);
  t += 2;
  hold.sync();
  assert.equal(retried, 1);
  t += 7999;
  hold.sync();
  assert.equal(retried, 1);
  t += 2;
  hold.sync();
  assert.equal(retried, 2);
});

test('join-time zone_full is an error on the view so the card can read it; retry may try again', async () => {
  const toasts = [];
  const view = stubView();
  const game = { hud: { toast: (msg) => toasts.push(msg) }, wallet: { kind: 'email' } };
  const client = new MmoClient(game, view, {
    url: 'ws://world.test',
    WebSocket: FakeSocket,
    token: 'ann-token',
    guest: false,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }),
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({ v: 1, type: 'error', code: 'zone_full', message: 'World 1 is full (100 hunters).' });
  assert.equal(client.you, null);
  assert.equal(client.fatal, true);
  assert.equal(client.fatalReason, 'zone_full');
  const err = view.statuses.find((s) => s.status === 'error' && s.code === 'zone_full');
  assert.ok(err);
  assert.match(err.message, /full/i);
  assert.equal(toasts.length, 0, 'the full card is the UI, not a toast');
  client.retry();
  assert.equal(client.fatal, false);
  assert.equal(client.fatalReason, null);
  client.dispose();
});

test('in-game zone_full stays a live-socket toast and is still a wire error', () => {
  assert.equal(isWorldWireError({ code: 'zone_full', message: 'Gilantre is full.' }), 'zone_full');
  const view = new WorldView({
    player: { pos: { x: 12, z: 12 }, syncObj() {} },
    world: { realm: 'over' },
    hud: { toast() {} },
  }, { spawnRemote: () => ({}), search: '?mmo=1' });
  view.live = true;
  view.setStatus({ status: 'online', online: 1 });
  view.setStatus('error', { code: 'zone_full', message: 'Gilantre is full (40 hunters).' });
  assert.equal(view.status, STATUS.online);
  view.status = STATUS.connecting;
  view.setStatus('error', { code: 'zone_full', message: 'World 1 is full (100 hunters).' });
  assert.equal(view.status, STATUS.error);
  assert.equal(view.errorCode(), 'zone_full');
});

test('the hold card paints Brandon\'s copy and a Play solo control from the content file', () => {
  const holdSrc = src('../src/net/worldHold.js');
  assert.match(holdSrc, /WORLD_FULL\.label/);
  assert.match(holdSrc, /WORLD_FULL\.retry/);
  assert.match(holdSrc, /WORLD_FULL\.fallbackStatus/);
  assert.match(holdSrc, /WORLD_FULL\.footnote/);
  assert.match(holdSrc, /WORLD_FULL\.holdFootnote/);
  assert.match(holdSrc, /WORLD_FULL\.leaveQueue/);
  assert.match(holdSrc, /WORLD_FULL\.playSolo/);
  assert.match(holdSrc, /class="start quiet wh-solo"/);
  assert.match(holdSrc, /class="wh-status"/);
  assert.match(src('../src/style.css'), /#world-hold\[data-kind="full"\]/);
  assert.match(src('../src/style.css'), /#world-hold\[data-kind="queue"\]/);
  assert.match(src('../src/main.js'), /if \(this\.capacitySolo\) return null/);
});
