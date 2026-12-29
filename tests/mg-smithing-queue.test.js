import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { smithingDurationMs, startSmithingQueue } from '../src/ui/smithingQueue.js';
import { WorldHold } from '../src/net/worldHold.js';

function fakeElement() {
  return {
    children: [],
    style: {},
    attributes: {},
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    setAttribute(key, value) { this.attributes[key] = value; },
    remove() { this.removed = true; },
  };
}

function fakeContainer() {
  const doc = { createElement: () => fakeElement() };
  return { ownerDocument: doc, children: [], appendChild(node) { this.children.push(node); } };
}

test('smithing duration scales by the number of bar-equivalent units', () => {
  assert.equal(smithingDurationMs(), 1800);
  assert.equal(smithingDurationMs(2), 3600);
  assert.equal(smithingDurationMs(5), 9000);
  assert.equal(smithingDurationMs(0), 1800);
});

test('smithing queue commits exactly one item per completed interval', () => {
  const oldNow = Date.now;
  const oldSetInterval = globalThis.setInterval;
  const oldClearInterval = globalThis.clearInterval;
  let now = 1000;
  let tick;
  let cleared = false;
  Date.now = () => now;
  globalThis.setInterval = (fn) => { tick = fn; return 7; };
  globalThis.clearInterval = (id) => { assert.equal(id, 7); cleared = true; };
  try {
    const container = fakeContainer();
    const button = { disabled: false };
    const made = [];
    let done = 0;
    startSmithingQueue({
      container,
      label: 'Smelting Iron bar',
      count: 2,
      durationMs: 1800,
      buttons: [button],
      processOne: () => { made.push(made.length + 1); return true; },
      onDone: (n) => { done = n; },
    });
    assert.equal(button.disabled, true);
    assert.equal(made.length, 0);
    now += 1799;
    tick();
    assert.equal(made.length, 0);
    now += 1;
    tick();
    assert.deepEqual(made, [1]);
    assert.equal(done, 0);
    now += 1800;
    tick();
    assert.deepEqual(made, [1, 2]);
    assert.equal(done, 2);
    assert.equal(button.disabled, false);
    assert.equal(cleared, true);
  } finally {
    Date.now = oldNow;
    globalThis.setInterval = oldSetInterval;
    globalThis.clearInterval = oldClearInterval;
  }
});

test('smithy bars and forge arrowheads use timed single-item processing', () => {
  const smithy = readFileSync(new URL('../src/ui/smithy.js', import.meta.url), 'utf8');
  const catalog = readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  assert.match(smithy, /startSmithingQueue/);
  // Still one bar per step; the step is told how much of the batch is left (a full bag fits the batch, not one bar).
  assert.match(smithy, /smelt\(rec\.id, false, count - done\)/);
  assert.doesNotMatch(smithy, /smelt\(rec\.id, true\)/);
  assert.match(catalog, /import \{ startSmithingQueue, smithingDurationMs \} from '\.\/smithingQueue\.js'/);
  assert.match(catalog, /queueSmithing\(container, `Forging \$\{metal\.name\.toLowerCase\(\)\} arrowheads`/);
  assert.match(catalog, /pr\.forgeHeads\(metalId, false\)/);
  assert.match(catalog, /Forging \$\{g\.name\}/);
});

test('smithing progress bar is compact and visible', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.smith-progress-track\{height:6px/);
  assert.match(css, /linear-gradient\(90deg,#d87928,#ffd36a\)/);
});


test('arrow shafts carve one log at a time with visible timed progress', () => {
  const smithy = readFileSync(new URL('../src/ui/smithy.js', import.meta.url), 'utf8');
  const bag = readFileSync(new URL('../src/ui/bag.js', import.meta.url), 'utf8');
  assert.match(smithy, /export const CARVING_DURATION_MS = 1800/);
  assert.match(smithy, /durationMs: CARVING_DURATION_MS/);
  assert.match(smithy, /const made = game\.progress\.carveShafts\(id, false\)/);
  assert.doesNotMatch(smithy, /carveShafts\(id, true\)/);
  assert.match(smithy, /XP split between Woodcutting and Fletching/);
  assert.match(bag, /game\.openCarve\(\)/);
});

test('a World 1 hold stops an unfinished bar, clears the pose and keeps finished items', () => {
  const container = fakeContainer();
  const oldNow = Date.now;
  const oldSetInterval = globalThis.setInterval;
  const oldClearInterval = globalThis.clearInterval;
  let now = 100;
  let made = 0;
  let tick;
  let stopped = false;
  Date.now = () => now;
  globalThis.setInterval = (fn) => { tick = fn; return 9; };
  globalThis.clearInterval = (id) => { assert.equal(id, 9); stopped = true; };
  try {
    const game = {
      started: true, wallet: { kind: 'email' }, worldView: { status: 'online' },
      stationJob: true, cancelPoseJob() { this.stationJob = null; },
    };
    const hold = new WorldHold(game);
    assert.equal(hold.sync(), false);
    const cancel = startSmithingQueue({
      container, count: 2, label: 'Smelting', durationMs: 1000,
      processOne: () => ++made,
    });
    now += 1000;
    tick();
    assert.equal(made, 1);
    game.worldView.status = 'reconnecting';
    assert.ok(hold.sync());
    now += 4000;
    tick();
    game.worldView.status = 'online';
    assert.equal(hold.sync(), false);
    tick();
    cancel();
    assert.equal(made, 1);
    assert.equal(game.stationJob, null);
    assert.ok(stopped);
    assert.ok(container.children[0].removed);
  } finally {
    Date.now = oldNow;
    globalThis.setInterval = oldSetInterval;
    globalThis.clearInterval = oldClearInterval;
  }
});
