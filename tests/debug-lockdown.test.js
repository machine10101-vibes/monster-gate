import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import {
  attachDebug,
  debugToolsAllowed,
  parseDebugFlags,
  parsePhotoFlag,
} from '../src/debug/flags.js';
import { freezeSaves, savesFrozen } from '../src/systems/saveio.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const DEV = { DEV: true };
const PREVIEW = { DEV: false, PROD: true, MODE: 'production', VITE_ALLOW_DEBUG: '1' };
const PROD = { DEV: false, PROD: true, MODE: 'production' };

after(() => {
  freezeSaves(false);
});

test('debug tools are allowed in local DEV and preview, never in gh-pages production', () => {
  assert.equal(debugToolsAllowed(DEV), true);
  assert.equal(debugToolsAllowed(PREVIEW), true);
  assert.equal(debugToolsAllowed({ DEV: false, VITE_ALLOW_DEBUG: true }), true);
  assert.equal(debugToolsAllowed(PROD), false);
  assert.equal(debugToolsAllowed({ DEV: false, VITE_ALLOW_DEBUG: '0' }), false);
  assert.equal(debugToolsAllowed({}), false);
  assert.equal(debugToolsAllowed(undefined), false);
  assert.doesNotMatch(src('../.github/workflows/publish-pages.yml'), /VITE_ALLOW_DEBUG/);
  assert.doesNotMatch(src('../vite.config.js'), /VITE_ALLOW_DEBUG/);
});

test('?photo=1 works in production, preview, and local DEV', () => {
  for (const search of ['?photo=1', '?debug=1&photo=1', '?mmo=1&photo=1', '?tp=oakhollow&photo=1']) {
    assert.equal(parsePhotoFlag(search), true, search);
  }
  assert.equal(parsePhotoFlag('?photo=true'), false);
  assert.equal(parsePhotoFlag('?debug=1'), false);
  const main = src('../src/main.js');
  assert.match(main, /debugToolsAllowed\(\)/);
  assert.match(main, /setPhotoMode\(parsePhotoFlag\(location\.search\)\)/);
  assert.match(main, /if \(debugTools\) attachDebug\(game\)/);
});

test('?debug=1 unlocks are ignored in production and never write the save', () => {
  freezeSaves(false);
  const dirty = '?debug=1&unlock=1&tp=oakhollow';
  assert.deepEqual(parseDebugFlags(dirty, PROD), { enabled: false, tp: '', unlock: false, blocked: false });
  assert.equal(parseDebugFlags('?debug=1', PROD).enabled, false);
  const game = {
    progress: { sessionOnly: false, data: { gold: 12 }, grantFound() { this.granted = true; } },
    journal: { state: { quests: {} } },
    started: true,
    player: { pos: { set() { this.moved = true; } } },
    start() { this.started = true; },
  };
  assert.equal(attachDebug(game, dirty, PROD), null);
  assert.equal(savesFrozen(), false);
  assert.equal(game.progress.sessionOnly, false);
  assert.equal(game.debug, undefined);
  assert.equal(game.progress.data.gold, 12);
  assert.equal(game.progress.granted, undefined);
  assert.equal(game.player.pos.moved, undefined);
});

test('?tp= teleport is ignored in production', () => {
  const prod = parseDebugFlags('?debug=1&tp=hellspire', PROD);
  assert.equal(prod.enabled, false);
  assert.equal(prod.tp, '');
  const tpOnly = parseDebugFlags('?tp=oakhollow', PROD);
  assert.equal(tpOnly.tp, '');
  const game = {
    progress: { sessionOnly: false },
    started: true,
    player: { pos: { set() { this.moved = true; }, x: 0, z: 0 } },
    hud: { toast() {} },
  };
  assert.equal(attachDebug(game, '?debug=1&tp=oakhollow', PROD), null);
  assert.equal(game.player.pos.moved, undefined);
});

test('?debug=1, unlock, and tp work in local DEV and preview builds', () => {
  for (const env of [DEV, PREVIEW]) {
    const flags = parseDebugFlags('?debug=1&unlock=1&tp=Hellspire', env);
    assert.equal(flags.enabled, true, JSON.stringify(env));
    assert.equal(flags.unlock, true);
    assert.equal(flags.tp, 'Hellspire');
    freezeSaves(false);
    const game = { progress: { sessionOnly: false } };
    const attached = attachDebug(game, '?debug=1', env);
    assert.ok(attached);
    assert.equal(attached.enabled, true);
    assert.equal(game.debug.enabled, true);
    assert.equal(savesFrozen(), true);
    assert.equal(game.progress.sessionOnly, true);
    freezeSaves(false);
  }
});

test('localStorage debug keys do not unlock production', () => {
  const store = { 'mg-debug': '1', debug: '1', unlock: '1', tp: 'oakhollow' };
  globalThis.localStorage = {
    getItem: (k) => store[k] ?? null,
    setItem() {},
    removeItem() {},
  };
  assert.equal(parseDebugFlags('', PROD).enabled, false);
  assert.equal(parsePhotoFlag(''), false);
});
