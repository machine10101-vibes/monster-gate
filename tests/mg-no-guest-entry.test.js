/**
 * Monster Gate is online-only (World 1). These tests replace the ones that used to assert a
 * "Play as Guest" button and a "Solo — Offline" world: neither may come back.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ACCOUNT_SESSION_KEY,
  WORLD_JOIN_KEY,
  WORLD_MODE_KEY,
  consumeWorldJoin,
  devLocalHuntAllowed,
  lastWorldMode,
  needsSignInForWorld,
  rememberWorldMode,
  shouldAutoOnline,
  worldEntryRoute,
  worldJoinContinue,
  worldPickerState,
} from '../src/net/worldPlay.js';
import {
  HOLD_CARD_DELAY_MS,
  HOLD_DOWN_TITLE,
  HOLD_JOIN_TITLE,
  HOLD_LEAVE_BTN,
  HOLD_LOST_MSG,
  HOLD_LOST_TITLE,
  HOLD_WAKE_TITLE,
  HOLD_MOUNT_LIMIT_MS,
  HOLD_MOUNT_RETRY_MS,
  HOLD_STUCK_MSG,
  WorldHold,
  hasWorldClient,
  holdStateOf,
  worldHoldState,
} from '../src/net/worldHold.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const html = read('../play/index.html');
const main = read('../src/main.js');
const camp = read('../src/ui/charselect.js');
const hud = read('../src/ui/hud.js');
const view = read('../src/net/worldView.js');
const play = read('../src/net/worldPlay.js');

function store(seed = {}) {
  const data = { ...seed };
  return {
    data,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

test('the page offers no guest or solo entry anywhere', () => {
  for (const id of ['btn-guest', 'pick-solo', 'cs-play-solo', 'world-auth-solo', 'set-world-solo']) {
    assert.doesNotMatch(html, new RegExp(id), `index.html must not carry #${id}`);
  }
  assert.doesNotMatch(html, /Play as Guest|Solo — Offline|Play solo|Play offline|Guests stay solo|Guest or sign in/i);
  // What is left under Play on the title: creating an account (Play itself opens the sign-in form).
  const choices = html.slice(html.indexOf('id="account-choices"'), html.indexOf('id="world-picker"'));
  assert.deepEqual(
    [...choices.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]),
    ['btn-account-create'],
  );
  // One world in each world list.
  const picker = html.slice(html.indexOf('id="world-picker"'), html.indexOf('id="account-panel"'));
  assert.deepEqual([...picker.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]), ['pick-world1']);
  const sign = html.slice(html.indexOf('id="world-auth"'), html.indexOf('id="rotate-overlay"'));
  assert.deepEqual([...sign.matchAll(/id="(world-auth-[a-z]+)"/g)].map((m) => m[1]), ['world-auth-signin', 'world-auth-leave']);
  assert.match(html, /id="wallet-status"[^>]*>Sign in to hunt on World 1/);
});

test('no script reaches a solo hunt: the old entries are gone from the client', () => {
  for (const src of [main, camp, hud, view, play]) {
    assert.doesNotMatch(src, /pickWorldSolo|enterSoloHunt|onWorldAuthSolo|playSolo\(|leaveOnlineWorld|[dD]ropOnlineWithoutSession|offlineSearch|WORLD_PLAY_SOLO|WORLD_GUEST_NOTE|AUTH_SOLO_BTN|playOffline|onAuthSolo/);
    assert.doesNotMatch(src, /btn-guest|pick-solo|cs-play-solo|world-auth-solo|set-world-solo|ww-offline/);
    assert.doesNotMatch(src, /rememberWorldMode\('offline'/);
    assert.doesNotMatch(src, /Play as Guest|Solo — Offline|Play solo|Play offline|stay solo on this device/i);
  }
});

test('production path: playAsGuest refuses, and start / enterWorld refuse a guest session', () => {
  // The dev-server check is the first statement of playAsGuest, before any state is touched.
  const guest = main.slice(main.indexOf('  playAsGuest() {'), main.indexOf('  leaveCharacterSelect() {'));
  assert.match(guest, /^  playAsGuest\(\) \{\s*if \(!devLocalHuntAllowed\(\)\) return false;/);
  assert.ok(guest.indexOf('devLocalHuntAllowed()') < guest.indexOf("kind: 'guest'"));
  assert.equal((main.match(/kind: 'guest', address: 'guest:local'/g) || []).length, 1, 'one place builds a guest session');
  // Nothing in the page calls it: it is reachable from window.__game on the dev server only.
  assert.doesNotMatch(main, /this\.playAsGuest\(|addEventListener\([^)]*playAsGuest/);
  assert.doesNotMatch(camp + hud + view + html, /playAsGuest/);

  const enter = main.slice(main.indexOf('  async enterWorld(char) {'), main.indexOf('  refreshWalletUi() {'));
  assert.match(enter, /if \(this\.wallet\?\.kind === 'guest' && \(!devLocalHuntAllowed\(\) \|\| isWorldOnline\(location\.search\)\)\) return;/);
  assert.match(enter, /ensureMembership\(account, this\)/, 'the Gate Pass check is untouched');
  assert.match(enter, /if \(!this\.requireWorldOne\(\)\) return;/);

  // DEV is true under the vite dev server only. A production build, and anything without a Vite env, is not dev.
  assert.equal(devLocalHuntAllowed({ DEV: false, PROD: true, MODE: 'production' }), false);
  assert.equal(devLocalHuntAllowed({ MODE: 'development' }), false);
  assert.equal(devLocalHuntAllowed(undefined), false);
  assert.equal(devLocalHuntAllowed({ DEV: true }), true);
  assert.equal(worldEntryRoute({ guest: true, dev: false, configured: true, hasToken: true }), 'signin');
  assert.equal(worldEntryRoute({ guest: true, dev: true }), 'local');

  // Debug tools and the mock crowd: vite dev server or VITE_ALLOW_DEBUG preview only.
  assert.match(main, /const debugTools = debugToolsAllowed\(\);\s*if \(debugTools\) attachDebug\(game\);/);
  assert.match(main, /const mockOn = debugTools && q\.get\('mock'\) === '1';/);
  assert.match(main, /const wakeRaw = debugTools \? q\.get\('mockwake'\) : null;/);
});

test("a remembered 'offline' world mode goes online", () => {
  const legacy = store({ [WORLD_MODE_KEY]: 'offline' });
  assert.equal(lastWorldMode(legacy), 'online');
  assert.equal(shouldAutoOnline({ search: '', env: { VITE_MMO_URL: 'wss://x' }, storage: legacy }), true);
  const picker = worldPickerState({ search: '', env: { VITE_MMO_URL: 'wss://x' }, signedIn: true, last: lastWorldMode(legacy) });
  assert.equal(picker.selected, 'online');
  assert.equal(picker.online.selected, true);
  assert.equal(picker.solo, undefined);
  assert.equal(legacy.data[WORLD_MODE_KEY], 'offline', 'old browser data is left untouched');

  // Nothing can write 'offline' again.
  const fresh = store();
  rememberWorldMode('offline', fresh);
  assert.equal(fresh.data[WORLD_MODE_KEY], undefined);
  rememberWorldMode('online', fresh);
  assert.equal(fresh.data[WORLD_MODE_KEY], 'online');

  // A stale "continue into solo after the reload" marker is dropped.
  const stale = store({ [WORLD_JOIN_KEY]: 'offline' });
  const loc = { search: '', pathname: '/', hash: '', replaceState() {} };
  assert.equal(consumeWorldJoin({ search: '', storage: stale, loc }), null);
  assert.equal(worldJoinContinue({ signedIn: true, join: 'offline', hasCharacter: true }), 'none');

  // A URL without mmo=1 is not a solo hunt either: entering the world marks it and joins World 1.
  const gate = main.slice(main.indexOf('  requireWorldOne() {'), main.indexOf('  leaveHeldHunt() {'));
  assert.match(gate, /onlineSearch\(search\)/);
  assert.match(gate, /history\.replaceState/);
  assert.doesNotMatch(gate, /campSearch/);
});

test('signed out goes to sign-in, never into the world', () => {
  const empty = store();
  const signed = store({ [ACCOUNT_SESSION_KEY]: JSON.stringify({ accessToken: 'tok' }) });
  assert.equal(needsSignInForWorld({ stores: empty }), true);
  assert.equal(needsSignInForWorld({ stores: signed }), false);
  for (const configured of [true, false]) {
    assert.equal(worldEntryRoute({ configured, hasToken: false }), 'signin');
  }
  assert.equal(worldEntryRoute({ configured: true, hasToken: true }), 'online');
  assert.equal(worldEntryRoute({ configured: false, hasToken: true }), 'closed');
  assert.equal(worldJoinContinue({ signedIn: false, join: 'online' }), 'signin');

  const gate = main.slice(main.indexOf('  requireWorldOne() {'), main.indexOf('  leaveHeldHunt() {'));
  assert.match(gate, /if \(route === 'signin'\) \{[\s\S]{0,200}this\.openSocialSignIn\(\);\s*return false;/);
  assert.match(gate, /if \(route === 'closed'\) \{[\s\S]{0,160}return false;/);
  // Boot no longer strips ?mmo=1 for a signed-out visitor or remembers an offline mode.
  const boot = main.slice(main.indexOf('async function startGame() {'));
  assert.doesNotMatch(boot, /rememberWorldMode|campSearch|markWorldAuth/);
  // The World 1 sign-in window offers Sign in or Leave hunt, and Leave goes to the title screens.
  assert.match(main, /getElementById\('world-auth-leave'\)\?\.addEventListener\('click', \(\) => this\.onWorldAuthLeave\(\)\)/);
  const leave = main.slice(main.indexOf('  onWorldAuthLeave() {'), main.indexOf('  openSocialSignIn() {'));
  assert.match(leave, /returnToCharacterSelect\(\)/);
  assert.match(leave, /getElementById\('title'\)\?\.classList\.remove\('hidden'\)/);
  assert.doesNotMatch(leave, /enterWorld|start\(/);
});

test('a lost connection holds the hunt: no state steps the game except online', () => {
  const none = worldHoldState({ started: true, status: 'online' });
  assert.equal(none.held, false);
  assert.equal(none.card, false);
  assert.equal(worldHoldState({ started: false, status: 'reconnecting' }).held, false, 'no hunt, nothing to hold');

  // Every state that is not a live socket holds the hunt, including "no view yet".
  for (const status of ['', 'connecting', 'waking', 'reconnecting', 'offline', 'error', 'anything-else']) {
    for (const everOnline of [false, true]) {
      assert.equal(worldHoldState({ started: true, status, everOnline }).held, true, `held while ${status || 'mounting'}`);
    }
  }

  const lost = worldHoldState({ started: true, status: 'reconnecting', everOnline: true });
  assert.deepEqual([lost.kind, lost.card, lost.retry, lost.title, lost.message], ['reconnecting', true, true, HOLD_LOST_TITLE, HOLD_LOST_MSG]);
  assert.match(HOLD_LOST_MSG, /held/);
  assert.match(HOLD_LOST_MSG, /nothing is gained or lost/);
  assert.equal(HOLD_LEAVE_BTN, 'Leave hunt');

  const waking = worldHoldState({ started: true, status: 'reconnecting', everOnline: false });
  assert.equal(waking.title, HOLD_WAKE_TITLE, 'a first join that cannot reach World 1 reads as waking');
  const joining = worldHoldState({ started: true, status: 'connecting' });
  assert.deepEqual([joining.kind, joining.title, joining.retry], ['joining', HOLD_JOIN_TITLE, false]);

  const replaced = worldHoldState({ started: true, status: 'offline', message: 'Logged out: your hunter logged in on another device.' });
  assert.equal(replaced.title, HOLD_DOWN_TITLE);
  assert.match(replaced.message, /^Logged out: your hunter logged in on another device\. /);
  assert.equal(replaced.retry, true);

  // A refused or missing sign-in holds the hunt behind the sign-in window, not behind this card.
  const auth = worldHoldState({ started: true, status: 'error', authReject: true });
  assert.deepEqual([auth.held, auth.kind, auth.card], [true, 'auth', false]);
  assert.equal(worldHoldState({ started: true, status: 'error', code: 'auth' }).kind, 'auth');
  const name = worldHoldState({ started: true, status: 'error', code: 'name_taken' });
  assert.deepEqual([name.held, name.card], [true, false]);

  // Only the dev-server local hunt is exempt, and only while the URL is not a World 1 URL.
  const dev = { started: true, wallet: { kind: 'guest' }, worldView: null };
  assert.equal(holdStateOf(dev, { search: '?debug=1' }).held, false);
  assert.equal(holdStateOf(dev, { search: '?debug=1&mmo=1' }).held, true);
  assert.equal(holdStateOf({ started: true, wallet: { kind: 'email' }, worldView: null }, { search: '' }).held, true);
});

test('WorldHold follows the socket: held from the drop until World 1 answers, then released', () => {
  let t = 0;
  const viewStub = { status: 'connecting', authReject: false, errorCode: () => '', errorMessage: () => '' };
  const game = { started: true, wallet: { kind: 'email' }, worldView: viewStub };
  const hold = new WorldHold(game, { now: () => t });
  let steps = 0;
  const frame = () => { if (!hold.sync()) steps += 1; };

  frame();
  assert.equal(steps, 0, 'the hunt does not step before World 1 welcomes the hunter');
  assert.equal(hold.state.kind, 'joining');
  viewStub.status = 'online';
  frame(); frame();
  assert.equal(steps, 2);
  assert.equal(hold.everOnline, true);

  viewStub.status = 'reconnecting';
  for (let i = 0; i < 600; i += 1) { t += 16; frame(); }
  assert.equal(steps, 2, 'ten seconds without World 1: not one game step');
  assert.equal(hold.state.title, HOLD_LOST_TITLE);
  assert.ok(t > HOLD_CARD_DELAY_MS);

  viewStub.status = 'offline';
  frame();
  assert.equal(steps, 2);
  viewStub.status = 'online';
  frame();
  assert.equal(steps, 3, 'the hold lifts by itself when the socket is back');

  // Leaving the hunt ends the hold; the next hunt starts from a fresh "joining".
  game.started = false;
  viewStub.status = 'reconnecting';
  assert.equal(hold.sync(), false);
  assert.equal(hold.everOnline, false);

  // Leave hunt is the way out of a held hunt.
  let left = 0;
  game.leaveHeldHunt = () => { left += 1; };
  hold.leave();
  assert.equal(left, 1);
});

test('a hunt whose World 1 connection has not started yet reads as joining, never "not connected"', () => {
  // The view starts as "offline" with no detail until a client reports to it. Entering World 1 is
  // not World 1 being down: that state used to put "World 1 is not connected" up on every entry.
  for (const status of ['', 'offline']) {
    const s = worldHoldState({ started: true, status, client: false });
    assert.deepEqual([s.held, s.kind, s.title, s.retry], [true, 'joining', HOLD_JOIN_TITLE, false], `status "${status}"`);
  }
  // With a client, "offline" is the client's own word (it stopped trying) and stays "not connected".
  assert.equal(worldHoldState({ started: true, status: 'offline', client: true }).title, HOLD_DOWN_TITLE);
  // A reason always wins, client or not: signed out, another device, a full town.
  const why = worldHoldState({ started: true, status: 'offline', client: false, message: 'Sign in to hunt online.' });
  assert.equal(why.title, HOLD_DOWN_TITLE);
  assert.match(why.message, /^Sign in to hunt online\. /);
  // If the connection still cannot be started, the card says so and offers Reconnect.
  const stuck = worldHoldState({ started: true, status: 'offline', client: false, stalled: true });
  assert.deepEqual([stuck.kind, stuck.title, stuck.retry], ['down', HOLD_DOWN_TITLE, true]);
  assert.ok(stuck.message.startsWith(HOLD_STUCK_MSG));

  assert.equal(hasWorldClient({ mmo: null, worldView: { transport: null } }), false);
  assert.equal(hasWorldClient({ mmo: {}, worldView: null }), true);
  assert.equal(hasWorldClient({ mmo: null, worldView: { transport: {} } }), true, 'a dev mock feed counts');
  const noClient = { started: true, wallet: { kind: 'email' }, mmo: null, worldView: { status: 'offline', errorCode: () => '', errorMessage: () => '' } };
  assert.equal(holdStateOf(noClient, { search: '?mmo=1' }).kind, 'joining');
  assert.equal(holdStateOf(noClient, { search: '?mmo=1', stalled: true }).kind, 'down');
  // The client's guest refusal now carries its reason, so it never reads as an unexplained "not connected".
  assert.match(read('../src/net/mmo.js'), /setStatus\?\.\(\{ status: 'offline', detail: 'Sign in to hunt online\.' \}\)/);
});

test('a held hunt with no World 1 connection starts one itself, keeps asking, and Reconnect starts it too', async () => {
  let t = 1000;
  let asks = 0;
  let fails = true;
  const view = { status: 'offline', transport: null, authReject: false, errorCode: () => '', errorMessage: () => '' };
  const game = {
    started: true,
    wallet: { kind: 'email' },
    mmo: null,
    worldView: view,
    ensureOnlineClient() {
      asks += 1;
      if (fails) return Promise.reject(new Error('chunk gone'));
      game.mmo = { closed: false };
      view.status = 'connecting';
      return Promise.resolve(view);
    },
  };
  const hold = new WorldHold(game, { now: () => t });
  assert.equal(hold.sync(), true);
  assert.equal(asks, 1, 'the first held frame asks for the connection');
  assert.equal(hold.state.kind, 'joining');
  for (let i = 0; i < 30; i += 1) { t += 16; hold.sync(); }
  assert.equal(asks, 1, 'not once a frame');
  t += HOLD_MOUNT_RETRY_MS;
  hold.sync();
  assert.equal(asks, 2, 'it asks again while there is still no connection');
  await Promise.resolve();

  // Still nothing after the limit: the card says so, with Reconnect, and the hold keeps trying.
  t += HOLD_MOUNT_LIMIT_MS;
  hold.sync();
  assert.equal(hold.state.kind, 'down');
  assert.ok(hold.state.message.startsWith(HOLD_STUCK_MSG));
  assert.equal(hold.state.retry, true);
  const before = asks;
  hold.reconnect();
  assert.equal(asks, before + 1, 'Reconnect now starts the connection when there is none to retry');
  hold.sync();
  assert.equal(hold.state.kind, 'joining', 'and the card goes back to joining while it comes up');

  // Once the connection exists the hold stops asking and follows it.
  fails = false;
  t += HOLD_MOUNT_RETRY_MS;
  hold.sync();
  const settled = asks;
  for (let i = 0; i < 200; i += 1) { t += 16; hold.sync(); }
  assert.equal(asks, settled);
  assert.equal(hold.state.kind, 'joining');
  let retried = 0;
  view.requestReconnect = () => { retried += 1; };
  hold.reconnect();
  assert.equal(retried, 1, 'with a connection, Reconnect retries it as before');
  view.status = 'online';
  assert.equal(hold.sync(), false);
});

test('the game mounts its World 1 connection without a second fetch and without failing silently', () => {
  const mount = main.slice(main.indexOf('  ensureOnlineClient() {'), main.indexOf('  async enterWorldOneHunt(char) {'));
  assert.match(mount, /this\.mountOnlineClient\(\)\.catch\(/, 'a failed mount resolves null instead of rejecting unseen');
  assert.match(mount, /if \(!this\.mmo \|\| this\.mmo\.closed\) attachMmo\(this, view, \{ search \}\);/);
  assert.doesNotMatch(mount, /await import\(/);
});

test('the game loop steps only while WorldHold allows it, and the hold card has a way out', () => {
  assert.match(main, /this\.worldHold = new WorldHold\(this\);/);
  const loop = main.slice(main.indexOf('  loop(now) {'), main.indexOf('  step(dt, rawDt) {'));
  assert.match(loop, /const held = this\.worldHold\.sync\(\);\s*(?:\/\/[^\n]*\s*)?if \(!this\.crossing\?\.sync\(\) && !held\) this\.step\(dt, rawMs \/ 1000\);/);
  assert.equal((loop.match(/this\.step\(/g) || []).length, 1, 'one call site, and it is gated');
  assert.match(loop, /this\.renderer\.render\(this\.scene, this\.camera\);/, 'the world is still drawn behind the card');
  assert.match(main, /leaveHeldHunt\(\) \{\s*if \(!this\.started\) return false;\s*this\.capacitySolo = false;\s*return this\.returnToCharacterSelect\(\);/);
  const holdSrc = read('../src/net/worldHold.js');
  assert.match(holdSrc, /el\.inert = true/);
  for (const id of ['world-hold', 'title', 'world-auth']) assert.match(holdSrc, new RegExp(`HOLD_LIVE_IDS = \\[[^\\]]*'${id}'`));
  assert.doesNotMatch(holdSrc, /HOLD_LIVE_IDS = \[[^\]]*'(hud|panel|dialog)'/);
  assert.match(holdSrc, /class="start quiet wh-leave"/);
  assert.match(holdSrc, /class="start wh-retry"/);
  assert.match(read('../src/style.css'), /#world-hold \{/);
});
