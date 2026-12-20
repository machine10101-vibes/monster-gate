/**
 * Paladin live beta report (builds ad208dc -> ce4b14c): World 1 join stuck on "Waking World 1", Gate Pass stuck on
 * "Checking subscription", the reload banner, the resource name, held-hunt input and the account flow.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MmoClient, joinRefusalOf } from '../src/net/mmo.js';
import { HOLD_LIVE_IDS, WorldHold, worldHoldState } from '../src/net/worldHold.js';
import { placeReloadBanner, reloadBannerBottom, RELOAD_GAP } from '../src/ui/buildReload.js';
import { GATE_PASS_STATUS_FAILED, gatePassStatusText, withTimeout } from '../src/wallet/settings.js';
import { CLASSES, RESOURCE_NAME } from '../src/data/skills.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

class FakeSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.listeners = {};
    queueMicrotask(() => { this.readyState = 1; this.emit('open'); });
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  send(data) { this.sent.push(String(data)); }
  close() { this.readyState = 3; this.emit('close'); }
  emit(type, ev = {}) { for (const fn of this.listeners[type] || []) fn(ev); }
  push(msg) { this.emit('message', { data: JSON.stringify(msg) }); }
}

function stubView() {
  const statuses = [];
  return {
    statuses,
    setStatus(state, info) { statuses.push({ status: state, ...(info && typeof info === 'object' ? info : {}) }); },
    applySnapshot() {}, applyDelta() {}, removePlayer() {}, pushChat() {}, setOnlineCount() {},
    onLocalMove() {}, onChatSend() {},
  };
}

test('1: a join World 1 refuses keeps its reason on the hold card through the reconnects (not "Waking World 1")', async () => {
  const view = stubView();
  const client = new MmoClient({ character: { name: 'PaladinBeta' }, wallet: { kind: 'account' } }, view, {
    url: 'ws://world.test', WebSocket: FakeSocket, token: 't', guest: false,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }),
    refreshSession: async () => null,
  });
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  client.ws.push({ v: 1, type: 'error', code: 'persist', message: 'Could not load your hunter.' });
  client.ws.close();
  const last = view.statuses.at(-1);
  assert.equal(last.status, 'error');
  assert.equal(last.code, 'persist');
  assert.match(last.message, /Could not load your hunter\. \(persist\) Trying again/);
  assert.ok(client.timer, 'a reconnect is still scheduled');
  // The hold reads it as "not connected" with the reason, never as the server waking up.
  const hold = worldHoldState({ started: true, status: last.status, code: last.code, message: last.message, client: true });
  assert.equal(hold.kind, 'down');
  assert.match(hold.message, /Could not load your hunter/);
  assert.notEqual(hold.title, 'Waking World 1…');
  // The retry that follows does not paint "reconnecting" over it either.
  clearTimeout(client.timer);
  client.connect();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(!view.statuses.slice(view.statuses.indexOf(last) + 1).some((s) => s.status === 'reconnecting'));
  // A welcome clears it.
  client.ws.push({ v: 1, type: 'welcome', protocol: 1, tickHz: 15, resumeToken: 'r', you: { id: 'u_p', name: 'PaladinBeta' } });
  assert.equal(client.joinRefusal, null);
  client.dispose?.();
});

test('1: joinRefusalOf always names the code and says it keeps trying', () => {
  assert.deepEqual(joinRefusalOf({ code: 'protocol', message: 'Say hello.' }), { code: 'protocol', message: 'Say hello. (protocol) Trying again…' });
  assert.match(joinRefusalOf({}).message, /could not let your hunter in\. \(error\)/);
});

test('1: World 1 logs every refused join by stage and code, without account details', () => {
  const src = read('server/world.js');
  assert.match(src, /function logJoinRefusal\(stage, code, err\)/);
  for (const stage of ['sign-in', 'create', 'load', 'hello']) assert.ok(src.includes(`logJoinRefusal('${stage}'`), stage);
  const body = src.slice(src.indexOf('function logJoinRefusal'), src.indexOf('export class World'));
  assert.doesNotMatch(body, /userId|email|token/);
});

test('4: the reload banner stays clickable while the hunt is held', () => {
  assert.ok(HOLD_LIVE_IDS.includes('build-reload'));
  assert.ok(read('play/index.html').includes('<button id="build-reload"'));
});

test('7-9: a held hunt closes a window on Escape and drops every other queued key', () => {
  const closed = [];
  const pressed = new Set(['escape', 'panel:catalog', 'skill5']);
  const game = { started: true, input: { pressed, slotSelect: 2 }, hud: { panelOpen: true, closePanel: () => closed.push(1) } };
  const hold = new WorldHold(game);
  hold.drainInput();
  assert.equal(closed.length, 1);
  assert.equal(pressed.size, 0);
  assert.equal(game.input.slotSelect, -1);
  assert.match(read('src/net/worldHold.js'), /if \(state\.held\) this\.drainInput\(\);/);
});

test('7: a click on the held game nudges the hold card', () => {
  assert.match(read('src/net/worldHold.js'), /wh-nudge/);
  assert.match(read('src/style.css'), /#world-hold \.wh-card\.wh-nudge/);
});

test('5: the reload banner sits above the highest bottom-bar element', () => {
  assert.equal(reloadBannerBottom(720, [650, 626, 0]), 720 - 626 + RELOAD_GAP);
  assert.equal(reloadBannerBottom(720, []), RELOAD_GAP);
  assert.equal(reloadBannerBottom(720, [900, NaN]), RELOAD_GAP, 'off-screen and hidden bars are ignored');
  // On the title and camp (no hotbar, Back and Create Hunter at the bottom) it goes to the top-right corner.
  const classes = new Set();
  const btn = { style: { bottom: '40px' }, classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } };
  placeReloadBanner(btn, null, { innerHeight: 720 }, { hunting: false });
  assert.ok(classes.has('at-camp'));
  assert.equal(btn.style.bottom, '');
  const css = read('src/style.css');
  assert.match(css, /#build-reload\.at-camp \{[^}]*top: calc\(12px \+ var\(--safe-t\)\)/);
  const rule = css.slice(css.indexOf('#build-reload {'), css.indexOf('}', css.indexOf('#build-reload {')));
  assert.doesNotMatch(rule, /bottom: calc\(18px/);
});

test('4: the reload button saves best effort and always reloads', () => {
  const src = read('src/main.js');
  const body = src.slice(src.indexOf('  offerBuildReload(build) {'), src.indexOf('  captureHunter() {'));
  assert.match(body, /try \{ this\.captureHunter\(\); \} catch/);
  assert.match(body, /try \{ this\.progress\?\.save\?\.\(false\); \} catch/);
  assert.match(body, /Reloading…/);
  assert.match(body, /placeReloadBanner\(btn, document, window, \{ hunting: !!this\.started \}\)/);
});

test('6: character creation names each class resource as the HUD does (Paladin: Spirit)', () => {
  assert.equal(RESOURCE_NAME[CLASSES.paladin.resource], 'Spirit');
  assert.match(read('src/ui/charselect.js'), /fact\('Resource', RESOURCE_NAME\[res\]/);
  assert.match(read('play/index.html'), /<span>Spirit<\/span>/);
});

test('3: the Gate Pass check gives up with a retry instead of staying on "Checking subscription…"', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 10), /timeout/);
  assert.equal(await withTimeout(Promise.resolve(5), 50), 5);
  const src = read('src/wallet/settings.js');
  assert.match(src, /GATE_PASS_STATUS_MS = 15000/);
  assert.match(src, /'Check again'/);
  // No purchase offer while the status is unknown.
  assert.match(src, /passAction\.hidden = !membership \|\| !!membership\.active;/);
  assert.match(gatePassStatusText({ active: true, expiresAt: new Date(Date.now() + 9.5 * 86_400_000).toISOString() }), /Active Gate Pass · 10 days/);
  assert.ok(GATE_PASS_STATUS_FAILED.length > 0);
});

test('10: a published build never reloads a signed-in title or camp by itself; account creation says it worked', () => {
  const src = read('src/main.js');
  assert.match(src, /if \(hunting \|\| this\.signedInForBuild\(\)\) \{/);
  assert.match(src, /if \(this\.walletBusy \|\| this\.signedInForBuild\(\)\) return false;/);
  assert.match(src, /Account created\. Signed in as/);
});
