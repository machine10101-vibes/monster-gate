import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ACCOUNT_SESSION_KEY,
  DROP_DEBUG_PARAMS,
  HEALTH_SLOW_MS,
  WORLD_HEALTH_WAKING,
  WORLD_JOIN_KEY,
  WORLD_MODE_KEY,
  WORLD_PICKER_TITLE,
  WORLD_PLAY_HERE,
  WORLD_PLAY_JOINING,
  WORLD_PLAY_ONLINE,
  WORLD_PLAY_READY,
  WORLD_PLAY_SOON,
  campSearch,
  consumeWorldJoin,
  devLocalHuntAllowed,
  enterOnlineWorld,
  fetchWorldHealth,
  hasWorldSessionToken,
  healthzUrl,
  hrefWithSearch,
  isWorldOnline,
  lastWorldMode,
  markWorldJoin,
  maybeResumeOnline,
  mmoClientClosed,
  needsSignInForWorld,
  onWorldPlayClick,
  onlineSearch,
  paintWorldModePill,
  paintWorldPicker,
  paintWorldPlayButton,
  parseWorldHealth,
  rememberWorldMode,
  remountMmoClient,
  signedInWorldContinue,
  shouldAutoOnline,
  shouldForceWorldPick,
  shouldFreshMmoClient,
  shouldMountOnline,
  viteMmoUrl,
  worldEntryRoute,
  worldJoinContinue,
  worldPickerState,
  worldPlayButton,
  worldServerConfigured,
} from '../src/net/worldPlay.js';
import { resolveMmoUrl } from '../vite.config.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function memoryStore(seed = {}) {
  const map = { ...seed };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => { map[k] = String(v); },
    removeItem: (k) => { delete map[k]; },
    data: map,
  };
}

function fakeLoc({ search = '', pathname = '/', hash = '' } = {}) {
  return {
    search,
    pathname,
    hash,
    assigned: '',
    replaced: '',
    history: '',
    assign(href) { this.assigned = href; },
    replace(href) { this.replaced = href; },
    reload() { this.reloaded = true; },
    replaceState(_s, _t, href) {
      this.history = href;
      const q = String(href).includes('?') ? `?${String(href).split('?')[1].split('#')[0]}` : '';
      this.search = q === '?' ? '' : q;
    },
  };
}

function sessionJson(token = 'tok') {
  return JSON.stringify({ kind: 'email', accessToken: token });
}

test('World 1 button is disabled when no server URL is configured', () => {
  const empty = worldPlayButton({ search: '', env: { VITE_MMO_URL: '' } });
  assert.equal(empty.ready, false);
  assert.equal(empty.disabled, true);
  assert.equal(empty.label, WORLD_PLAY_SOON);
  assert.equal(empty.action, 'none');
  assert.equal(worldServerConfigured('', { VITE_MMO_URL: '' }), false);
  assert.equal(worldServerConfigured('', { VITE_MMO_URL: '   ' }), false);
  assert.equal(viteMmoUrl({}), '');
});

test('World 1 button is ready when VITE_MMO_URL or ?server= is set', () => {
  const fromEnv = worldPlayButton({ search: '', env: { VITE_MMO_URL: 'wss://world.example/ws' } });
  assert.equal(fromEnv.ready, true);
  assert.equal(fromEnv.disabled, false);
  assert.equal(fromEnv.label, WORLD_PLAY_READY);
  assert.equal(fromEnv.action, 'online');

  const fromQuery = worldPlayButton({ search: '?server=ws://localhost:8080', env: { VITE_MMO_URL: '' } });
  assert.equal(fromQuery.ready, true);
  assert.equal(fromQuery.disabled, false);
  assert.equal(worldServerConfigured('?server=wss://gate.example', { VITE_MMO_URL: '' }), true);
  assert.equal(worldServerConfigured('?server=', { VITE_MMO_URL: '' }), false);
});

test('World 1 button reads location.search so On World 1 is correct (MG-MMO-2)', () => {
  const env = { VITE_MMO_URL: 'wss://world.example/ws' };
  const here = worldPlayButton({ loc: { search: '?mmo=1' }, env });
  assert.equal(here.ready, true);
  assert.equal(here.disabled, false);
  assert.equal(here.label, WORLD_PLAY_HERE);
  assert.equal(here.action, 'online');

  const btn = { textContent: '', disabled: false, title: '', dataset: {}, setAttribute() {} };
  paintWorldPlayButton(btn, { loc: { search: '?mmo=1' }, env, short: true });
  assert.equal(btn.textContent, WORLD_PLAY_HERE);
  assert.equal(btn.disabled, false);

  const off = paintWorldPlayButton(
    { textContent: '', disabled: false, title: '', dataset: {}, setAttribute() {} },
    { loc: { search: '' }, env, short: true },
  );
  assert.equal(off.label, WORLD_PLAY_READY);
});

test('onlineSearch sets mmo=1, keeps other params, drops mock/debug flags', () => {
  assert.equal(isWorldOnline(''), false);
  assert.equal(isWorldOnline('?mmo=1'), true);
  assert.equal(isWorldOnline('?mmo=true'), false);

  const q = new URLSearchParams(onlineSearch('').slice(1));
  assert.equal(q.get('mmo'), '1');
  assert.equal([...q.keys()].length, 1);

  const kept = new URLSearchParams(onlineSearch('?ref=oak&from=title').slice(1));
  assert.equal(kept.get('mmo'), '1');
  assert.equal(kept.get('ref'), 'oak');
  assert.equal(kept.get('from'), 'title');

  const dirty = '?mmo=1&server=wss://x&debug=1&unlock=1&tp=oak&spawn=1&mock=1&mockwake=1&mockerr=name_taken&mocksocial=1&mockwallet=1&autoatk=1&tank=1';
  const cleaned = new URLSearchParams(onlineSearch(dirty).slice(1));
  assert.equal(cleaned.get('mmo'), '1');
  assert.equal(cleaned.get('server'), 'wss://x');
  for (const key of DROP_DEBUG_PARAMS) assert.equal(cleaned.get(key), null);

  const joined = new URLSearchParams(onlineSearch('?ref=oak', { join: true }).slice(1));
  assert.equal(joined.get('mmo'), '1');
  assert.equal(joined.get('join'), '1');
  assert.equal(joined.get('ref'), 'oak');

  // The hunter camp between hunts carries no mmo flag; entering the world puts it back.
  const off = new URLSearchParams((campSearch('?mmo=1&server=wss://x&debug=1&join=1') || '').replace(/^\?/, ''));
  assert.equal(off.get('mmo'), null);
  assert.equal(off.get('server'), 'wss://x');
  assert.equal(off.get('debug'), null);
  assert.equal(off.get('join'), null);
  assert.equal(campSearch('?mmo=1&debug=1'), '');
  assert.equal(hrefWithSearch('?mmo=1', { pathname: '/play', hash: '#hud' }), '/play?mmo=1#hud');
});

test('the only world mode is online: a remembered offline choice reads as online and is never written', () => {
  const store = memoryStore();
  assert.equal(lastWorldMode(store), null);
  assert.equal(shouldAutoOnline({ search: '', env: { VITE_MMO_URL: 'wss://x' }, storage: store }), false);

  rememberWorldMode('online', store);
  assert.equal(store.data[WORLD_MODE_KEY], 'online');
  assert.equal(shouldAutoOnline({ search: '', env: { VITE_MMO_URL: 'wss://x' }, storage: store }), true);
  assert.equal(shouldAutoOnline({ search: '?mmo=1', env: { VITE_MMO_URL: 'wss://x' }, storage: store }), false);
  assert.equal(shouldAutoOnline({ search: '', env: { VITE_MMO_URL: '' }, storage: store }), false);

  // 'offline' can no longer be stored: the request is ignored and the mode stays online.
  rememberWorldMode('offline', store);
  assert.equal(store.data[WORLD_MODE_KEY], 'online');
  assert.equal(shouldAutoOnline({ search: '', env: { VITE_MMO_URL: 'wss://x' }, storage: store }), true);

  // A device that chose "Solo — Offline" on an older build goes online, and its key is left as it was.
  const legacy = memoryStore({ [WORLD_MODE_KEY]: 'offline' });
  assert.equal(lastWorldMode(legacy), 'online');
  assert.equal(shouldAutoOnline({ search: '', env: { VITE_MMO_URL: 'wss://x' }, storage: legacy }), true);
  assert.equal(legacy.data[WORLD_MODE_KEY], 'offline', 'old browser data is not rewritten');
  const fresh = memoryStore();
  rememberWorldMode('offline', fresh);
  assert.equal(fresh.data[WORLD_MODE_KEY], undefined);
});

test('entering World 1 rewrites the URL without touching saves; there is no leave-to-offline', async () => {
  const env = { VITE_MMO_URL: 'wss://world.example/ws' };
  const store = memoryStore();
  const loc = fakeLoc({ search: '?debug=1&ref=oak', pathname: '/', hash: '#t' });
  assert.equal(enterOnlineWorld({ search: loc.search, env, storage: store, session: store, loc }), true);
  assert.equal(store.data[WORLD_MODE_KEY], 'online');
  assert.equal(store.data[WORLD_JOIN_KEY], 'online');
  assert.match(loc.assigned, /ref=oak/);
  assert.match(loc.assigned, /mmo=1/);
  assert.match(loc.assigned, /join=1/);
  assert.match(loc.assigned, /#t$/);
  assert.equal(new URLSearchParams(loc.assigned.replace(/.*\?/, '').replace(/#.*$/, '')).get('debug'), null);

  const blocked = fakeLoc({ search: '' });
  assert.equal(enterOnlineWorld({ search: '', env: { VITE_MMO_URL: '' }, storage: store, loc: blocked }), false);
  assert.equal(blocked.assigned, '');

  const already = fakeLoc({ search: '?mmo=1', pathname: '/' });
  assert.equal(enterOnlineWorld({ search: already.search, env, storage: store, session: store, loc: already }), true);
  assert.match(already.assigned, /mmo=1/);
  assert.match(already.assigned, /join=1/);
  const same = fakeLoc({ search: '?mmo=1&join=1', pathname: '/' });
  assert.equal(enterOnlineWorld({ search: same.search, env, storage: store, session: store, loc: same }), true);
  assert.equal(same.reloaded, true);

  const play = await import('../src/net/worldPlay.js');
  for (const gone of ['leaveOnlineWorld', 'offlineSearch', 'dropOnlineWithoutSession', 'shouldDropOnlineWithoutSession', 'WORLD_PLAY_SOLO', 'WORLD_GUEST_NOTE']) {
    assert.equal(play[gone], undefined, `${gone} belonged to solo play and is gone`);
  }
  assert.equal(store.data[WORLD_MODE_KEY], 'online');
  assert.equal(store.data[WORLD_JOIN_KEY], 'online');
  markWorldJoin('offline', store);
  assert.equal(store.data[WORLD_JOIN_KEY], 'online', 'the join marker only ever means World 1');

  const resumeLoc = fakeLoc({ search: '?from=title', pathname: '/' });
  rememberWorldMode('online', store);
  assert.equal(maybeResumeOnline({ search: resumeLoc.search, env, storage: store, loc: resumeLoc }), true);
  assert.match(resumeLoc.replaced, /mmo=1/);
  assert.match(resumeLoc.replaced, /from=title/);
});

test('signed in vs signed out: picker only after sign-in; signed out is sent to sign-in, never solo', () => {
  const empty = memoryStore();
  const signed = memoryStore({ [ACCOUNT_SESSION_KEY]: sessionJson() });
  assert.equal(hasWorldSessionToken(empty), false);
  assert.equal(hasWorldSessionToken(signed), true);

  assert.equal(shouldMountOnline({ search: '?mmo=1', stores: empty }), false);
  assert.equal(shouldMountOnline({ search: '?mmo=1', stores: signed }), true);
  assert.equal(shouldMountOnline({ search: '', stores: signed }), false);
  assert.equal(shouldMountOnline({ search: '?mmo=1&mock=1', stores: signed }), false);
  assert.equal(shouldMountOnline({ search: '?mmo=1', token: '' }), false);
  assert.equal(shouldMountOnline({ search: '?mmo=1', token: 'tok' }), true);

  assert.equal(needsSignInForWorld({ stores: empty }), true);
  assert.equal(needsSignInForWorld({ stores: signed }), false);
  assert.equal(needsSignInForWorld({ token: '' }), true);
  assert.equal(needsSignInForWorld({ token: 'tok' }), false);

  // Every way into the world: World 1, sign-in, or a closed build. Never a solo hunt.
  const open = { configured: true, hasToken: true };
  assert.equal(worldEntryRoute(open), 'online');
  assert.equal(worldEntryRoute({ configured: true, hasToken: false }), 'signin');
  assert.equal(worldEntryRoute({ configured: false, hasToken: false }), 'signin');
  assert.equal(worldEntryRoute({ configured: false, hasToken: true }), 'closed');
  assert.equal(worldEntryRoute({ ...open, guest: true }), 'signin', 'a guest session cannot enter in production');
  assert.equal(worldEntryRoute({ ...open, guest: true, dev: false }), 'signin');
  assert.equal(worldEntryRoute({ guest: true, dev: true }), 'local', 'vite dev server only');
  for (const guest of [false, true]) for (const configured of [false, true]) for (const hasToken of [false, true]) {
    assert.notEqual(worldEntryRoute({ guest, dev: false, configured, hasToken }), 'local');
  }

  // The developer-only local hunt exists under the vite dev server and nowhere else.
  assert.equal(devLocalHuntAllowed({ DEV: true }), true);
  assert.equal(devLocalHuntAllowed({ DEV: false, PROD: true }), false);
  assert.equal(devLocalHuntAllowed({}), false);
  assert.equal(devLocalHuntAllowed({ DEV: 'true' }), false);
  assert.equal(devLocalHuntAllowed(), false, 'no Vite env (node, or anything that is not the dev server) is not dev');

  const guestPicker = worldPickerState({ search: '', env: { VITE_MMO_URL: 'wss://x' }, signedIn: false });
  assert.equal(guestPicker.show, false);
  const signedPicker = worldPickerState({
    search: '',
    env: { VITE_MMO_URL: 'wss://x' },
    signedIn: true,
    last: 'offline',
  });
  assert.equal(signedPicker.show, true);
  assert.equal(signedPicker.solo, undefined, 'the picker has no solo choice');
  assert.equal(signedPicker.selected, 'online');
  assert.equal(signedPicker.online.selected, true, 'a remembered offline pick still selects World 1');
  const forced = worldPickerState({ search: '', env: { VITE_MMO_URL: 'wss://x' }, force: true });
  assert.equal(forced.show, true);
});

test('auto-continue after reload: join marker + signed-in enters, signed-out gets sign-in', () => {
  const store = memoryStore();
  markWorldJoin('online', store);
  const loc = fakeLoc({ search: '?mmo=1&join=1', pathname: '/' });
  assert.equal(consumeWorldJoin({ search: loc.search, storage: store, loc }), 'online');
  assert.equal(store.data[WORLD_JOIN_KEY], undefined);
  assert.equal(new URLSearchParams(loc.search.replace(/^\?/, '')).get('join'), null);

  assert.equal(worldJoinContinue({ signedIn: true, join: 'online', hasCharacter: true }), 'enter');
  assert.equal(worldJoinContinue({ signedIn: true, join: 'online', hasCharacter: false }), 'select');
  assert.equal(worldJoinContinue({ signedIn: false, join: 'online', hasCharacter: false }), 'signin');
  // A stale 'offline' marker left by an older build is dropped: it cannot continue into a solo hunt.
  assert.equal(worldJoinContinue({ signedIn: true, join: 'offline', hasCharacter: true }), 'none');
  assert.equal(worldJoinContinue({ signedIn: false, join: 'offline' }), 'none');
  const stale = memoryStore({ [WORLD_JOIN_KEY]: 'offline' });
  assert.equal(consumeWorldJoin({ search: '', storage: stale, loc: fakeLoc({ search: '' }) }), null);
  assert.equal(stale.data[WORLD_JOIN_KEY], undefined);
  assert.equal(worldJoinContinue({ signedIn: true, join: null, hasCharacter: true }), 'none');
});

test('picker states: coming soon, health, joining, last pick, test hook', () => {
  const soon = worldPickerState({ search: '', env: { VITE_MMO_URL: '' }, signedIn: true });
  assert.equal(soon.online.label, WORLD_PLAY_SOON);
  assert.equal(soon.online.disabled, true);
  assert.equal(soon.online.action, 'none');
  assert.equal(soon.title, WORLD_PICKER_TITLE);

  const live = worldPickerState({
    search: '',
    env: { VITE_MMO_URL: 'wss://world.example/ws' },
    signedIn: true,
    last: 'online',
    health: { label: 'Online · 3', live: true, players: 3 },
  });
  assert.equal(live.online.label, WORLD_PLAY_ONLINE);
  assert.equal(live.online.status, 'Online · 3');
  assert.equal(live.online.selected, true);
  assert.equal(live.solo, undefined);
  assert.equal(live.online.disabled, false);

  const joining = worldPickerState({
    search: '?mmo=1',
    env: { VITE_MMO_URL: 'wss://x' },
    signedIn: true,
    joining: true,
  });
  assert.equal(joining.online.label, WORLD_PLAY_JOINING);
  assert.equal(joining.online.disabled, true);

  const root = {
    hidden: true,
    classList: { toggle() {} },
    nodes: {
      '.world-picker-title': { textContent: '' },
      '#pick-world1': { disabled: false, classList: { toggle() {} }, setAttribute() {}, querySelector: () => ({ textContent: '' }) },
      '#pick-world1-status': { textContent: '' },
    },
    querySelector(sel) { return this.nodes[sel]; },
  };
  paintWorldPicker(root, live);
  assert.equal(root.hidden, false);
  assert.equal(root.nodes['#pick-world1-status'].textContent, 'Online · 3');

  assert.equal(shouldForceWorldPick({ search: '?picker=1' }), true);
  assert.equal(shouldForceWorldPick({ search: '?worldpick=1' }), true);
  assert.equal(shouldForceWorldPick({ search: '' }), false);
  assert.equal(shouldForceWorldPick({ search: '', win: { __mgForceWorldPick: true } }), true);
});

test('healthz URL and parse: Online + count, or Waking when slow; fetch never throws', async () => {
  assert.equal(healthzUrl('wss://monster-gate-world-1.onrender.com'), 'https://monster-gate-world-1.onrender.com/healthz');
  assert.equal(healthzUrl('ws://localhost:8080'), 'http://localhost:8080/healthz');
  assert.equal(healthzUrl(''), '');

  assert.deepEqual(parseWorldHealth({ ok: true, json: { ok: true, players: 4 }, elapsedMs: 40 }), {
    live: true, label: 'Online · 4', players: 4,
  });
  assert.equal(parseWorldHealth({ ok: true, json: { ok: true, players: 0 }, elapsedMs: HEALTH_SLOW_MS + 1 }).label, WORLD_HEALTH_WAKING);
  assert.equal(parseWorldHealth({ ok: false, json: {}, elapsedMs: 10 }).label, WORLD_HEALTH_WAKING);

  const health = await fetchWorldHealth('https://example.test/healthz', {
    fetchFn: async () => ({ ok: true, json: async () => ({ ok: true, players: 2 }) }),
  });
  assert.equal(health.label, 'Online · 2');
  assert.equal(health.live, true);

  const woke = await fetchWorldHealth('https://example.test/healthz', {
    fetchFn: async () => { throw new Error('offline'); },
  });
  assert.equal(woke.label, WORLD_HEALTH_WAKING);
  assert.equal(woke.live, false);
});

test('paintWorldPlayButton and the Online/Offline pill follow the same state', () => {
  const btn = { textContent: '', disabled: false, title: '', dataset: {}, setAttribute() {} };
  const soon = paintWorldPlayButton(btn, { search: '', env: { VITE_MMO_URL: '' } });
  assert.equal(soon.label, WORLD_PLAY_SOON);
  assert.equal(btn.disabled, true);
  assert.equal(btn.textContent, WORLD_PLAY_SOON);

  const pill = { hidden: true, dataset: {}, textContent: '' };
  paintWorldModePill(pill, { search: '' });
  assert.equal(pill.hidden, false);
  assert.equal(pill.dataset.mode, 'offline');
  assert.equal(pill.textContent, '');
  paintWorldModePill(pill, { search: '?mmo=1' });
  assert.equal(pill.dataset.mode, 'offline', 'an online URL is not a connected socket');
  assert.equal(pill.textContent, '');

  const live = { hidden: false, dataset: { mode: 'online', connectionState: 'online' }, textContent: 'Online' };
  paintWorldModePill(live, { search: '' });
  assert.equal(live.textContent, 'Online', 'a live socket owns the pill');
  assert.equal(live.dataset.mode, 'online');
});

test('character camp offers World 1 and nothing else', () => {
  const html = src('../play/index.html');
  const camp = src('../src/ui/charselect.js');
  const main = src('../src/main.js');
  assert.match(html, /id="cs-choose-world"[^>]*>Choose world/);
  assert.doesNotMatch(html, /cs-play-solo|Solo — Offline/);
  assert.doesNotMatch(html, /id="cs-enter"/);
  assert.match(html, /id="cs-worlds"/);
  assert.match(html, /id="cs-world-1"[\s\S]*World 1/);
  assert.match(camp, /chooseWorld\(\)/);
  assert.doesNotMatch(camp, /playSolo|enterSoloHunt|cs-play-solo/);
  assert.match(camp, /pickWorld1\(\)/);
  assert.match(main, /enterWorldOneHunt/);
  assert.doesNotMatch(main, /enterSoloHunt/);
  assert.match(main, /ensureOnlineClient/);
  // Every character entry passes the online-only gate, whichever button led to it.
  const enter = main.slice(main.indexOf('  async enterWorld(char) {'), main.indexOf('  refreshWalletUi() {'));
  assert.match(enter, /if \(!this\.requireWorldOne\(\)\) return;/);
  const start = main.slice(main.indexOf('  async start() {'), main.indexOf('  cloudStatusText() {'));
  assert.match(start, /if \(!this\.requireWorldOne\(\)\) return;[\s\S]*this\.started = true;/);
  assert.match(start, /if \(!this\.localHunt\(\)\) void this\.ensureOnlineClient\(\);/);
});

test('signing in from World 1 stays on World 1', () => {
  assert.equal(signedInWorldContinue({ join: 'online', search: '', hasToken: true }), 'enter-online');
  assert.equal(signedInWorldContinue({ join: 'online', search: '?mmo=1', hasToken: true }), 'select');
  assert.equal(signedInWorldContinue({ join: 'offline', search: '', hasToken: true }), 'select');
  assert.equal(signedInWorldContinue({ join: null, search: '', hasToken: true }), 'select');
  assert.equal(signedInWorldContinue({ join: 'online', search: '', hasToken: false }), 'select');
  const session = memoryStore();
  const storage = memoryStore();
  assert.equal(onWorldPlayClick({
    stores: [session],
    storage,
    session,
    onNeedSignIn() {},
  }), false);
  assert.equal(session.getItem(WORLD_JOIN_KEY), 'online');
  assert.equal(storage.getItem(WORLD_MODE_KEY), 'online');
});

test('title, menu, HUD pill, Vite MG_WORLD_URL, picker, and Switch world stay wired', () => {
  const html = src('../play/index.html');
  const main = src('../src/main.js');
  const hud = (src('../src/ui/hud.js') + src('../src/ui/options.js'));
  const view = src('../src/net/worldView.js');
  const vite = src('../vite.config.js');
  const readme = src('../README.md');
  assert.doesNotMatch(html, /btn-guest|Play as Guest/i);
  assert.doesNotMatch(html, /id="btn-world1"/);
  assert.doesNotMatch(html, /Play Online — World 1/);
  assert.doesNotMatch(html, /id="world-guest-note"/);
  assert.match(html, /id="world-picker"/);
  assert.match(html, /Choose a world/);
  assert.match(html, /id="pick-world1"/);
  assert.doesNotMatch(html, /pick-solo/);
  assert.match(html, /id="world-auth"/);
  assert.match(html, /id="world-auth-signin"[^>]*>Sign in/);
  assert.doesNotMatch(html, /world-auth-solo|Play solo/);
  assert.match(html, /id="world-auth-leave"[^>]*>Leave hunt/);
  assert.match(html, /id="world-mode-pill"[^>]*data-mode="offline"[^>]*><\/div>/);
  assert.match(main, /shouldMountOnline/);
  assert.doesNotMatch(main, /[dD]ropOnlineWithoutSession|leaveOnlineWorld|offlineSearch|rememberWorldMode\('offline'\)/);
  assert.match(main, /showWorldPicker/);
  assert.match(main, /__mgShowWorldPicker/);
  assert.match(main, /continueAfterAccount/);
  assert.doesNotMatch(main, /pendingWorldAuth/);
  assert.doesNotMatch(main, /if \(consumeWorldAuth\(\)\) this\.showWorldAuth/);
  assert.match(main, /next === 'signin'[\s\S]{0,80}openSocialSignIn/);
  assert.match(main, /pickWorldOnline[\s\S]*openSocialSignIn/);
  assert.doesNotMatch(hud, /showWorldAuth/);
  assert.match(hud, /openSocialSignIn/);
  const apply = main.indexOf('async applyWallet');
  const fresh = main.indexOf('shouldFreshMmoClient', apply);
  assert.ok(apply > 0 && fresh > apply);
  assert.doesNotMatch(
    main.slice(apply, fresh),
    /if \(this\.cloudState === 'error'\) return;/,
    'a guild-record miss must not trap the hunter on the title after sign-in',
  );
  const signedInContinuation = main.match(/  continueSignedInHunt\(\) \{([\s\S]*?)\n  \}/)?.[1] || '';
  assert.match(signedInContinuation, /openCharacterSelect/);
  assert.doesNotMatch(signedInContinuation, /roster\.last|enterWorld/);
  assert.match(main, /this\.roster = new Roster\(session\.address/);
  assert.doesNotMatch(main, /pickWorldSolo|onWorldAuthSolo|pick-solo|btn-guest/);
  assert.match(main, /onWorldAuthLeave\(\) \{[\s\S]{0,160}returnToCharacterSelect\(\)/);
  assert.match(main, /pickWorldOnline[\s\S]*enterOnlineWorld/);
  assert.match(main, /remountOnlineClient/);
  assert.match(main, /shouldFreshMmoClient/);
  assert.match(main, /if \(this\.started && isWorldOnline\(search\)\) return/);
  assert.doesNotMatch(main, /playAsGuest\(\)[\s\S]{0,80}showWorldPicker/);
  assert.doesNotMatch(hud, /Switch world|set-world-solo|leaveOnlineWorld/);
  assert.match(hud, /set-world1/);
  assert.match(hud, /search: liveSearch/);
  assert.doesNotMatch(view, /leaveOnlineWorld|playOffline|Play offline|Play solo/);
  assert.match(view, /leaveHunt\(\)/);
  assert.match(view, /isAuthReject/);
  assert.match(view, /latchAuthReject/);
  assert.match(view, /dispose/);
  assert.match(vite, /MG_WORLD_URL/);
  assert.match(vite, /resolveMmoUrl/);
  assert.match(vite, /VITE_WORLD_URL/);
  assert.match(readme, /MG_WORLD_URL/);
  assert.match(readme, /Choose a world/);
});

test('rejected mmo client is disposed and a new one connects after sign-in (MG-MMO-4)', () => {
  let n = 0;
  function makeClient() {
    n += 1;
    const client = {
      id: n,
      closed: false,
      connected: false,
      dispose() { this.closed = true; },
      connect() {
        if (this.closed) return false;
        this.connected = true;
        return true;
      },
    };
    client.connect();
    return client;
  }

  const rejected = makeClient();
  rejected.dispose();
  assert.equal(rejected.closed, true);
  assert.equal(rejected.connect(), false);
  assert.equal(mmoClientClosed(rejected), true);
  assert.equal(mmoClientClosed(null), false);
  assert.equal(shouldFreshMmoClient({
    search: '?mmo=1',
    signedIn: true,
    mmo: null,
  }), false);
  assert.equal(shouldFreshMmoClient({
    search: '?mmo=1',
    signedIn: true,
    authReject: true,
    mmo: rejected,
  }), true);
  assert.equal(shouldFreshMmoClient({
    search: '?mmo=1',
    signedIn: false,
    authReject: true,
    mmo: rejected,
  }), false);

  const game = { mmo: rejected };
  const view = {
    authReject: true,
    clearAuthLatch() { this.authReject = false; },
  };
  const next = remountMmoClient({
    game,
    view,
    mmo: rejected,
    attach: (g) => {
      const fresh = makeClient();
      g.mmo = fresh;
      return fresh;
    },
  });
  assert.notEqual(next, rejected);
  assert.equal(next.id, 2);
  assert.equal(next.closed, false);
  assert.equal(next.connected, true);
  assert.equal(game.mmo, next);
  assert.equal(view.authReject, false);
  assert.equal(rejected.closed, true);
  assert.equal(shouldFreshMmoClient({
    search: '?mmo=1',
    signedIn: true,
    authReject: false,
    mmo: next,
  }), false);
  assert.equal(shouldFreshMmoClient({
    search: '?mmo=1',
    signedIn: true,
    authReject: false,
    mmo: rejected,
  }), true);

  const env = { VITE_MMO_URL: 'wss://world.example/ws' };
  const loc = fakeLoc({ search: '?mmo=1', pathname: '/' });
  assert.equal(enterOnlineWorld({ search: loc.search, env, storage: memoryStore(), session: memoryStore(), loc }), true);
  assert.match(loc.assigned, /mmo=1/);
  assert.match(loc.assigned, /join=1/);

  const main = src('../src/main.js');
  assert.match(main, /remountMmoClient/);
  assert.match(main, /attachMmo/);
  assert.doesNotMatch(src('../src/net/worldPlay.js'), /from ['\"]\.\/mmo\.js['\"]/);
  assert.doesNotMatch(src('../src/net/mmo.js'), /shouldFreshMmoClient/);
});

test('resolveMmoUrl prefers MG_WORLD_URL and stays empty for Pages', () => {
  assert.equal(resolveMmoUrl({}), '');
  assert.equal(resolveMmoUrl({ VITE_MMO_URL: '' }), '');
  assert.equal(resolveMmoUrl({ MG_WORLD_URL: '  ', VITE_MMO_URL: '' }), '');
  assert.equal(resolveMmoUrl({ MG_WORLD_URL: 'wss://world.example/ws' }), 'wss://world.example/ws');
  assert.equal(resolveMmoUrl({ MG_WORLD_URL: 'wss://from-mg', VITE_MMO_URL: 'wss://from-vite' }), 'wss://from-mg');
  assert.equal(resolveMmoUrl({ VITE_MMO_URL: 'wss://from-vite' }), 'wss://from-vite');
});

test('character activation opens the world menu, which lists World 1 only', () => {
  const camp = src('../src/ui/charselect.js');
  const html = src('../play/index.html');
  assert.match(camp, /enter\(\) \{\s*this\.chooseWorld\(\);/);
  assert.match(html, /id="cs-worlds"[\s\S]*id="cs-world-1"/);
  const menu = html.slice(html.indexOf('id="cs-worlds"'), html.indexOf('id="cs-toggle"'));
  assert.deepEqual([...menu.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]), ['cs-world-1', 'cs-worlds-back']);
});
