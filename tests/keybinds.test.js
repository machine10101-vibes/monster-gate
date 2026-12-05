import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  BIND_ACTIONS, KEYBINDS_STORAGE_KEY, KeyMap, assignKey, cloneBindings, defaultBindings, keyLabel, readBindings, unbindKey, writeBindings,
} from '../src/engine/keybinds.js';
import { AUDIO_STORAGE_KEY, readAudioSettings, writeAudioSettings } from '../src/engine/audio.js';

const src = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

function memoryStore(init = {}) {
  const data = new Map(Object.entries(init));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}

test('default keys keep the classic layout and no key does two things', () => {
  const map = new KeyMap();
  assert.equal(map.actionFor('KeyW'), 'moveForward');
  assert.equal(map.actionFor('ArrowUp'), 'moveForward');
  assert.equal(map.actionFor('Space'), 'evade');
  assert.equal(map.actionFor('KeyJ'), 'attack');
  assert.equal(map.actionFor('Digit1'), 'slot1');
  assert.equal(map.actionFor('Digit0'), 'slot10');
  assert.equal(map.actionFor('KeyT'), 'panel:settings');
  assert.equal(map.actionFor('Escape'), null);
  const seen = new Map();
  for (const a of BIND_ACTIONS) {
    for (const code of a.keys) {
      if (!code) continue;
      assert.ok(!seen.has(code), `${code} is bound to both ${seen.get(code)} and ${a.id}`);
      seen.set(code, a.id);
    }
  }
});

test('assigning a key takes it from the command that had it', () => {
  const binds = defaultBindings();
  const displaced = assignKey(binds, 'attack', 1, 'KeyW');
  assert.deepEqual(displaced, [{ id: 'moveForward', slot: 0 }]);
  assert.deepEqual(binds.moveForward, [null, 'ArrowUp']);
  assert.deepEqual(binds.attack, ['KeyJ', 'KeyW']);
  assert.throws(() => assignKey(binds, 'attack', 0, 'Escape'), /cannot be bound/);
  assert.throws(() => assignKey(binds, 'attack', 0, 'Tab'), /cannot be bound/);
  assert.throws(() => assignKey(binds, 'nope', 0, 'KeyO'), /Unknown command/);
  unbindKey(binds, 'attack', 1);
  assert.deepEqual(binds.attack, ['KeyJ', null]);
});

test('only changes from the defaults are saved, and saved keys win on load', () => {
  const store = memoryStore();
  const binds = defaultBindings();
  writeBindings(binds, store);
  assert.equal(store.getItem(KEYBINDS_STORAGE_KEY), null);
  assignKey(binds, 'moveForward', 1, 'KeyO');
  writeBindings(binds, store);
  assert.deepEqual(JSON.parse(store.getItem(KEYBINDS_STORAGE_KEY)), { moveForward: ['KeyW', 'KeyO'] });
  const loaded = readBindings(store);
  assert.deepEqual(loaded.moveForward, ['KeyW', 'KeyO']);
  assert.deepEqual(loaded.attack, ['KeyJ', 'Enter']);
  // A saved key that collides with another command's default takes it over.
  const clash = readBindings(memoryStore({ [KEYBINDS_STORAGE_KEY]: JSON.stringify({ evade: ['KeyJ', null] }) }));
  assert.deepEqual(clash.evade, ['KeyJ', null]);
  assert.deepEqual(clash.attack, [null, 'Enter']);
  // Junk and reserved keys are dropped.
  const junk = readBindings(memoryStore({ [KEYBINDS_STORAGE_KEY]: JSON.stringify({ attack: ['Escape', '<b>'], bogus: ['KeyQ'] }) }));
  assert.deepEqual(junk.attack, [null, null]);
  assert.equal(junk.bogus, undefined);
  assert.deepEqual(readBindings(memoryStore({ [KEYBINDS_STORAGE_KEY]: '{oops' })), defaultBindings());
});

test('held commands read any of their keys and labels are short', () => {
  const binds = cloneBindings(defaultBindings());
  const map = new KeyMap(binds);
  assert.equal(map.held(new Set(['ArrowLeft']), 'moveLeft'), true);
  assert.equal(map.held(new Set(['KeyD']), 'moveLeft'), false);
  assert.equal(map.held(new Set(['ShiftRight']), 'shield'), true);
  assert.deepEqual(map.keysFor('evade'), ['Space']);
  assert.equal(keyLabel('KeyW'), 'W');
  assert.equal(keyLabel('Digit1'), '1');
  assert.equal(keyLabel('ShiftLeft'), 'Shift');
  assert.equal(keyLabel('ArrowUp'), 'Up');
  assert.equal(keyLabel('Numpad5'), 'Num 5');
  assert.equal(keyLabel(null), '');
});

test('input reads keys through the binding map, with Escape fixed', () => {
  const input = src('src/engine/input.js');
  assert.match(input, /new KeyMap\(readBindings\(\)\)/);
  assert.match(input, /if \(e\.code === 'Escape'\) \{\s*this\.press\('escape'\);\s*return;/);
  assert.match(input, /setBindings\(binds\)/);
});

test('sound on/off and master volume are kept between visits', () => {
  assert.deepEqual(readAudioSettings(memoryStore()), { enabled: true, volume: 1 });
  const store = memoryStore();
  writeAudioSettings({ enabled: false, volume: 0.4 }, store);
  assert.deepEqual(JSON.parse(store.getItem(AUDIO_STORAGE_KEY)), { enabled: false, volume: 0.4 });
  assert.deepEqual(readAudioSettings(store), { enabled: false, volume: 0.4 });
  assert.equal(readAudioSettings(memoryStore({ [AUDIO_STORAGE_KEY]: '{"volume":7}' })).volume, 1);
  assert.equal(readAudioSettings(memoryStore({ [AUDIO_STORAGE_KEY]: 'nope' })).enabled, true);
});

test('the settings button opens the Game Menu, and Options holds settings and the wallet', () => {
  const hud = src('src/ui/hud.js');
  const options = src('src/ui/options.js');
  assert.match(hud, /name === 'settings'\) \{[^}]*?title\.textContent = 'Game Menu';/);
  assert.match(hud, /name === 'options'\) \{\s*title\.textContent = 'Options';/);
  assert.match(options, /button\('Options', \{ id: 'gm-options'/);
  assert.match(options, /button\('Return to Game', \{ id: 'gm-return'/);
  assert.match(options, /mountWalletSettings\(page, game\)/);
  for (const id of ['audio', 'graphics', 'controls', 'interface', 'world', 'keybindings', 'profile', 'wallet', 'session']) {
    assert.match(options, new RegExp(`id: '${id}'`));
  }
  assert.match(src('src/main.js'), /hud\.panelId === 'options'\) hud\.openPanel\('settings', this\)/);
});
