import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  WORLD_FULL,
  WORLD_FULL_DRAFT,
  WORLD_FULL_IDLE_DRAFT,
  WORLD_IDLE_KICK_TITLE,
  WORLD_IDLE_KICK_TITLE_DRAFT,
  idleKickTitle,
} from '../src/content/worldFull.js';
import {
  FULL_BACKOFF_MS,
  WorldHold,
  holdStateOf,
  worldHoldState,
} from '../src/net/worldHold.js';
import {
  QUEUE_EVENTS,
  admitDocumentTitle,
  applyQueueEvent,
  createQueueTabLock,
  emptyQueueUi,
  idleWarningCopy,
  queueDocumentTitle,
  queuePositionCopy,
  queueStatusCopy,
  sendIdleHere,
  shouldPreferQueueOverFull,
} from '../src/net/worldQueue.js';
import { STATUS, WorldView } from '../src/net/worldView.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('queue copy helpers drop minutes when etaMinutes is null and keep them when set', () => {
  assert.equal(queuePositionCopy(3, 12), "You're #3 in line. About 12 min to go.");
  assert.equal(queuePositionCopy(1, null), "You're #1 in line.");
  assert.equal(queuePositionCopy(2, undefined), "You're #2 in line.");
  assert.equal(queuePositionCopy(4, ''), "You're #4 in line.");
  assert.equal(queuePositionCopy(0, 5), '');
  assert.equal(
    idleWarningCopy(60),
    "Still there, hunter? You'll be sent back to the Gate in 60 seconds unless you move or tap anything.",
  );
  assert.equal(queueDocumentTitle(7), '(#7) Monster Gate');
  assert.equal(admitDocumentTitle(), 'The Gate is open! · Monster Gate');
});

test('queue_status wins over zone_full so the retry card does not flicker', () => {
  assert.equal(shouldPreferQueueOverFull(true, 'zone_full'), true);
  assert.equal(shouldPreferQueueOverFull(true, 'full'), true);
  assert.equal(shouldPreferQueueOverFull(false, 'zone_full'), false);

  const queued = worldHoldState({
    started: true,
    status: 'error',
    code: 'zone_full',
    queueSeen: true,
    queue: { position: 2, etaMinutes: 8 },
  });
  assert.equal(queued.kind, 'queue');
  assert.equal(queued.retry, false);
  assert.equal(queued.title, WORLD_FULL.title);
  assert.equal(queued.message, WORLD_FULL.body);

  const fallback = worldHoldState({ started: true, status: 'error', code: 'zone_full' });
  assert.equal(fallback.kind, 'full');
  assert.equal(fallback.retry, true);

  const live = holdStateOf({
    started: true,
    wallet: { kind: 'email' },
    worldView: { status: 'error', errorCode: () => 'zone_full', errorMessage: () => 'full' },
    mmo: { queue: { position: 5, etaMinutes: null }, fatalReason: 'zone_full' },
  }, { search: '?mmo=1' });
  assert.equal(live.kind, 'queue');
  assert.equal(live.retry, false);
});

test('queue_status / queue_admitted / idle_* drive the hold without polling', () => {
  let state = emptyQueueUi();
  state = applyQueueEvent(state, QUEUE_EVENTS.status, { position: 4, etaMinutes: 10 });
  assert.equal(state.queueSeen, true);
  assert.equal(state.position, 4);
  assert.equal(state.etaMinutes, 10);
  state = applyQueueEvent(state, QUEUE_EVENTS.status, { position: 3, etaMinutes: null });
  assert.equal(state.position, 3);
  assert.equal(state.etaMinutes, null);
  state = applyQueueEvent(state, QUEUE_EVENTS.admitted, {});
  assert.equal(state.admitted, true);
  assert.equal(state.position, 0);

  const admitted = worldHoldState({ started: true, status: 'connecting', admitted: true, queueSeen: true });
  assert.equal(admitted.kind, 'admitted');
  assert.equal(admitted.title, WORLD_FULL.admit);
  assert.equal(admitted.retry, false);

  const warn = applyQueueEvent(emptyQueueUi(), QUEUE_EVENTS.idleWarning, { inSeconds: 60 });
  assert.equal(warn.idleSeconds, 60);
  const warnLeft = applyQueueEvent(emptyQueueUi(), QUEUE_EVENTS.idleWarning, { secondsLeft: 45 });
  assert.equal(warnLeft.idleSeconds, 45);
  const viaSec = applyQueueEvent(emptyQueueUi(), QUEUE_EVENTS.status, { position: 2, etaSec: 120 });
  assert.equal(viaSec.etaMinutes, 2);
  assert.equal(queuePositionCopy(viaSec.position, viaSec.etaMinutes), "You're #2 in line. About 2 min to go.");
  const noEta = applyQueueEvent(emptyQueueUi(), QUEUE_EVENTS.status, { position: 6, etaSec: null });
  assert.equal(queuePositionCopy(noEta.position, noEta.etaMinutes), "You're #6 in line.");
  const kick = applyQueueEvent(warn, QUEUE_EVENTS.idleKick, { reason: 'idle' });
  assert.equal(kick.idleKicked, true);
  const kicked = worldHoldState({ started: true, status: 'online', idleKicked: true });
  assert.equal(kicked.kind, 'idlekick');
  assert.equal(kicked.message, WORLD_FULL.idleKick);
  assert.equal(kicked.retry, true);
  assert.equal(WORLD_IDLE_KICK_TITLE_DRAFT, false);
  assert.equal(WORLD_IDLE_KICK_TITLE, 'You stepped away');
  assert.equal(idleKickTitle(), 'You stepped away');
  assert.equal(WORLD_FULL.label, 'World 1');
  assert.equal(WORLD_FULL.inLine, 'In line');
  assert.equal(WORLD_FULL.idleHere, "I'm here");
  assert.equal(WORLD_FULL.waiting, "You're in line. Updating your place…");
  assert.equal(WORLD_FULL.tabAdmit, 'The Gate is open!');
  assert.equal(WORLD_FULL.fallbackStatus, 'Checking for an open spot... (retries automatically)');
  assert.equal(WORLD_FULL.retry, 'Try again');
  assert.equal(kicked.title, WORLD_IDLE_KICK_TITLE);
  assert.notEqual(kicked.title, WORLD_FULL.title);
});

test('Leave queue calls mmo.leaveQueue when the #498 client is present', () => {
  let left = 0;
  let hunts = 0;
  const listeners = new Map();
  const mmo = {
    queue: { position: 2, etaMinutes: 6 },
    on(type, fn) {
      const set = listeners.get(type) || new Set();
      set.add(fn);
      listeners.set(type, set);
      return () => set.delete(fn);
    },
    leaveQueue() { left += 1; return true; },
  };
  const game = {
    started: true,
    wallet: { kind: 'email' },
    worldView: { status: 'queued', errorCode: () => '', errorMessage: () => '', detail: { position: 2, etaMinutes: 6 } },
    mmo,
    leaveHeldHunt() { hunts += 1; return true; },
    playSoloWhileFull() { return true; },
  };
  const hold = new WorldHold(game, { now: () => 0 });
  hold.sync();
  assert.equal(hold.state.kind, 'queue');
  hold.leaveQueue();
  assert.equal(left, 1);
  assert.equal(hunts, 1);
});

test('fallback full backoff still retries when the server has no queue_status', () => {
  assert.deepEqual(FULL_BACKOFF_MS, [4000, 8000, 15000, 30000, 60000]);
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
  assert.equal(hold.state.kind, 'full');
  t += 4001;
  hold.sync();
  assert.equal(retried, 1);
});

test('a live queue does not use the zone_full retry timer', () => {
  let t = 0;
  let retried = 0;
  const game = {
    started: true,
    wallet: { kind: 'email' },
    worldView: { status: 'queued', errorCode: () => 'zone_full', errorMessage: () => '', requestReconnect() { retried += 1; } },
    mmo: { queue: { position: 1, etaMinutes: 3 }, fatalReason: 'zone_full' },
  };
  const hold = new WorldHold(game, { now: () => t });
  hold.sync();
  assert.equal(hold.state.kind, 'queue');
  t += 60_000;
  hold.sync();
  assert.equal(retried, 0, 'server pushes queue_status; the client must not poll');
});

test('I\'m here sends type active on the open socket and clears the idle banner', () => {
  const sent = [];
  const moves = [];
  const mmo = {
    ws: { readyState: 1, send(data) { sent.push(JSON.parse(data)); } },
    sendMove(pose) { moves.push(pose); return true; },
  };
  assert.equal(sendIdleHere(mmo, { pose: { x: 1, z: 2, move: 1 } }), true);
  assert.equal(sent[0].type, 'active');
  assert.equal(sent[0].v, 1);
  assert.equal(moves[0].move, 1);

  const hold = new WorldHold({
    started: true,
    player: { pos: { x: 10, y: 3, z: 12 }, yaw: 0 },
    mmo,
    wallet: { kind: 'email' },
    worldView: { status: 'online', errorCode: () => '', errorMessage: () => '' },
  }, { now: () => 1 });
  hold.queueUi.idleSeconds = 60;
  hold.sayHere();
  assert.equal(hold.queueUi.idleSeconds, 0);
  assert.ok(sent.some((m) => m.type === 'active'));
  assert.match(src('../src/net/worldHold.js'), /wh-here/);
  assert.equal(WORLD_FULL.idleHere, "I'm here");
});

test('queue_admitted plays a sound and sets the tab-title cue', () => {
  let opened = 0;
  const game = {
    started: true,
    wallet: { kind: 'email' },
    worldView: { status: 'queued', errorCode: () => '', errorMessage: () => '' },
    mmo: { queue: { position: 1, etaMinutes: 1 } },
    audio: { unlock() {}, gateOpen() { opened += 1; } },
  };
  const hold = new WorldHold(game, { now: () => 1 });
  hold.handleWorldMessage(QUEUE_EVENTS.admitted, {});
  assert.equal(hold.queueUi.admitted, true);
  assert.equal(opened, 1);
  hold.handleWorldMessage(QUEUE_EVENTS.admitted, {});
  assert.equal(opened, 1, 'admit cue fires once');
});

test('another tab claim yields with Brandon\'s other-tab copy', () => {
  const inbox = [];
  const fake = {
    postMessage(msg) { inbox.push(msg); },
    addEventListener() {},
  };
  const lock = createQueueTabLock({ channel: fake, id: 'tab-b', now: () => 50 });
  lock.claim();
  lock._onMessage({ data: { type: 'owner', tabId: 'tab-a', at: 10 } });
  assert.equal(lock.otherTab(), true);
  assert.equal(lock.isOwner(), false);
  const other = worldHoldState({
    started: true,
    status: 'queued',
    queueSeen: true,
    otherTab: true,
    queue: { position: 1, etaMinutes: null },
  });
  assert.equal(other.message, WORLD_FULL.otherTab);
  assert.equal(
    queueStatusCopy({ otherTab: true, position: 1, etaMinutes: null }),
    '',
    'other-tab copy is the body only, not the status line',
  );
  assert.equal(
    queueStatusCopy({ otherTab: false, position: 2, etaMinutes: 8 }),
    "You're #2 in line. About 8 min to go.",
  );
  const holdSrc = src('../src/net/worldHold.js');
  assert.doesNotMatch(holdSrc, />Still there\?</);
  assert.match(holdSrc, /idleWarningCopy/);
  assert.match(holdSrc, /queueStatusCopy/);
});

test('pass_expired is an auth hold so the Gate Pass window can open, not the queue', () => {
  const expired = worldHoldState({ started: true, status: 'error', code: 'pass_expired' });
  assert.equal(expired.kind, 'auth');
  assert.equal(expired.card, false);
  assert.match(src('../src/main.js'), /pass_expired/);
  assert.match(src('../src/main.js'), /ensureMembership/);
});

test('view ignores zone_full once it is already queued (no flicker)', () => {
  const view = new WorldView({
    player: { pos: { x: 12, z: 12 }, syncObj() {} },
    world: { realm: 'over' },
    hud: { toast() {} },
    worldHold: { queueUi: { queueSeen: true, position: 2 } },
  }, { spawnRemote: () => ({}), search: '?mmo=1' });
  view.setStatus('queued', { position: 2, etaMinutes: 9 });
  assert.equal(view.status, STATUS.queued);
  view.setStatus('error', { code: 'zone_full', message: 'World 1 is full (40 hunters).' });
  assert.equal(view.status, STATUS.queued, 'transitional zone_full must not replace the queue screen');
  view.setStatus('error', { code: 'full', message: 'The Gate is full' });
  assert.equal(view.status, STATUS.queued, 'transitional full must not replace the queue screen');
});

test('idle-kick screen drops the queue footnote and does not reuse The Gate is full', () => {
  const holdSrc = src('../src/net/worldHold.js');
  assert.match(holdSrc, /idleKickTitle\(\)/);
  assert.match(holdSrc, /this\.ui\.foot\.hidden = !lined \|\| admitted \|\| idleKick/);
  assert.match(holdSrc, /this\.ui\.hold\.hidden = !lined \|\| admitted \|\| idleKick/);
  assert.match(holdSrc, /this\.ui\.leave\.hidden = admitted \|\| idleKick/);
  assert.doesNotMatch(holdSrc, /else if \(idleKick\) \{/);
  assert.doesNotMatch(holdSrc, /kind: 'idlekick'[\s\S]{0,120}WORLD_FULL\.title/);
});

test('upright phones skip Rotate your device while the queue or idle UI is up', () => {
  const css = src('../src/style.css');
  assert.match(css, /body\.touch\.hunting\.world-held #rotate-overlay/);
  assert.match(css, /:has\(#world-hold\) #rotate-overlay/);
  assert.match(css, /:has\(#world-idle-warn\) #rotate-overlay/);
  assert.match(css, /#world-hold \{[\s\S]{0,80}z-index: 55/);
  assert.match(css, /#world-idle-warn \{[\s\S]{0,80}z-index: 56/);
  assert.match(css, /@media \(orientation: portrait\) and \(max-width: 430px\)/);
  assert.match(css, /360x640/);
  assert.match(css, /390x844/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*#world-hold \.wh-spin \{ animation: none; \}/);
});

test('queue dialog takes focus on open; idle overlay has no Still there\? heading', () => {
  const holdSrc = src('../src/net/worldHold.js');
  assert.match(holdSrc, /focusHoldCard/);
  assert.match(holdSrc, /tabindex/);
  assert.match(holdSrc, /preventScroll: true/);
  assert.doesNotMatch(holdSrc, />Still there\?</);
  assert.match(holdSrc, /queueStatusCopy/);
});

test('this PR is client UI only: it listens for #498 events instead of inventing a protocol', () => {
  assert.equal(WORLD_FULL_DRAFT, false);
  assert.equal(WORLD_FULL_IDLE_DRAFT, false);
  assert.equal(WORLD_IDLE_KICK_TITLE_DRAFT, false);
  assert.match(src('../src/net/worldQueue.js'), /PR #498/);
  assert.match(src('../src/net/worldQueue.js'), /queue_status/);
  assert.match(src('../src/net/worldHold.js'), /mmo\?\.leaveQueue/);
  assert.match(src('../src/net/worldHold.js'), /QUEUE_EVENTS/);
  assert.match(src('../src/engine/audio.js'), /gateOpen\(\)/);
  assert.match(src('../src/main.js'), /onWorldMessage\(/);
  assert.doesNotMatch(src('../src/net/worldHold.js'), /from '\.\/mmo\.js'/);
});
