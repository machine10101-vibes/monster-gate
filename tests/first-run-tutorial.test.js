import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { FIRST_RUN_KEY, FirstRun, MOVE_DISTANCE, firstRunDone, firstRunSteps } from '../src/ui/firstRun.js';

const store = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};

function fakeGame() {
  const toasts = [];
  return {
    player: { pos: { x: 0, z: 0 } },
    hud: { panelOpen: false, panelId: null, toast: (msg) => toasts.push(msg) },
    talkNpc: null,
    input: { touch: false, binds: { keysFor: (id) => ({ attack: ['KeyJ'], evade: ['Space'], 'panel:bag': ['KeyB'], talk: ['KeyF'] })[id] || ['KeyW'] } },
    toasts,
  };
}

const settle = (run) => { run.update(0); run.update(1); };

test('the tutorial walks through move, attack, evade, bag and talk on real actions', () => {
  const s = store();
  const g = fakeGame();
  const run = new FirstRun(g, { doc: null, storage: s });
  assert.equal(run.start(), true);
  assert.deepEqual(run.steps.map((x) => x.id), ['move', 'attack', 'evade', 'bag', 'talk']);

  run.update(0);
  assert.equal(run.index, 0, 'standing still does not finish the move step');
  g.player.pos.x = MOVE_DISTANCE + 0.5;
  settle(run);
  assert.equal(run.index, 1);

  run.note('evade');
  settle(run);
  assert.equal(run.index, 1, 'a roll does not count as an attack');
  run.note('attack');
  settle(run);
  assert.equal(run.index, 2);
  settle(run);
  assert.equal(run.index, 3, 'the evade noted earlier still counts once its step comes up');

  g.hud.panelOpen = true;
  g.hud.panelId = 'bag';
  settle(run);
  assert.equal(run.index, 4);
  g.hud.panelOpen = false;

  g.talkNpc = { x: 1, z: 1 };
  settle(run);
  assert.equal(run.active, false);
  assert.equal(s.getItem(FIRST_RUN_KEY), 'done');
  assert.equal(g.toasts.length, 1);
});

test('skip ends the tutorial for good and it never shows again on this device', () => {
  const s = store();
  const run = new FirstRun(fakeGame(), { doc: null, storage: s });
  run.start();
  run.skip();
  assert.equal(run.active, false);
  assert.equal(firstRunDone(s), true);
  assert.equal(new FirstRun(fakeGame(), { doc: null, storage: s }).start(), false);
});

test('step text follows the hunter’s own key bindings and touch controls', () => {
  const g = fakeGame();
  g.input.binds.keysFor = (id) => (id === 'attack' ? ['KeyK'] : ['KeyW']);
  assert.match(firstRunSteps(g, false)[1].text, /Press K/);
  assert.match(firstRunSteps(g, true)[1].text, /Tap/);
});

test('a returning hunter never gets the tutorial; a new one does', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const at = src.indexOf("this.hud.banner('Welcome back'");
  const tut = src.indexOf('this.firstRun.start()');
  assert.ok(at > 0 && tut > at, 'tutorial starts in the new-hunter branch after the returning check');
  assert.ok(src.includes("this.firstRun?.note('attack')") && src.includes("this.firstRun?.note('evade')"));
});
