/**
 * The owner's iPad restarted the game page on entering World 1, with no error to catch and nothing in World 1's
 * log. Pinned here: the game page marks what it is doing while it runs, clears the mark when it is left, reports a
 * restart on the next load, and asks in a pop-up, before the world is built, whether to use Low graphics. The
 * question waits on the device until it is answered, so a restart cannot erase it. Only the player's tap lowers
 * the graphics (owner, 2026-12-19: "the switch should always be done manually with a pop-up option").
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  LOW_OFFER_KEY, PLAY_RUN_KEY, clearLowOffer, clearPlayRun, markPlayRun, offerLowerGraphics, pendingLowOffer, playRestartNote, readPlayRun, rememberLowOffer,
} from '../src/systems/playRun.js';
import { askLowGraphics } from '../src/ui/lowGraphicsPrompt.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const store = () => {
  const data = new Map();
  return { data, getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
};

test('a mark is written, read back and cleared', () => {
  const s = store();
  assert.equal(readPlayRun(s), null);
  markPlayRun(s, 'world', { q: 'high', dpr: 2, px: '1668x2388', tex: 210, geo: 900, calls: 340 }, 5000);
  assert.deepEqual(readPlayRun(s), { stage: 'world', t: 5000, q: 'high', dpr: 2, px: '1668x2388', tex: 210, geo: 900, calls: 340 });
  assert.deepEqual(playRestartNote(readPlayRun(s), 12400), { stage: 'world', t: 5000, q: 'high', dpr: 2, px: '1668x2388', tex: 210, geo: 900, calls: 340, secs: 7 });
  clearPlayRun(s);
  assert.equal(s.data.has(PLAY_RUN_KEY), false);
  assert.equal(readPlayRun({ getItem: () => '{bad' }), null);
  assert.equal(readPlayRun({ getItem: () => '{"t":1}' }), null, 'a mark without a stage is not one');
  markPlayRun(null, 'boot');
  clearPlayRun({ removeItem() { throw new Error('private mode'); } });
});

test('Low graphics are offered after a restart at any stage, unless already Low', () => {
  for (const stage of ['boot', 'title', 'entering', 'world']) assert.equal(offerLowerGraphics({ stage }, 'high'), true, stage);
  assert.equal(offerLowerGraphics({ stage: 'world' }, 'medium'), true);
  assert.equal(offerLowerGraphics({ stage: 'world' }, 'low'), false);
  assert.equal(offerLowerGraphics(null, 'high'), false);
});

test('an unanswered offer waits on the device until it is answered', () => {
  const m = store();
  assert.equal(pendingLowOffer(m), null);
  rememberLowOffer(m, { stage: 'entering' }, 42);
  assert.deepEqual(pendingLowOffer(m), { stage: 'entering', t: 42 });
  assert.deepEqual(pendingLowOffer(m), { stage: 'entering', t: 42 }, 'reading does not answer it');
  clearLowOffer(m);
  assert.equal(m.data.has(LOW_OFFER_KEY), false);
  assert.equal(pendingLowOffer({ getItem: () => 'nope' }), null);
});

test('the pop-up asks and answers with the player\'s tap', async () => {
  const el = (tag) => {
    const kids = {};
    return {
      tag, attrs: {}, listeners: {}, removed: false, innerHTML: '',
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      querySelector(sel) { kids[sel] ||= el(sel); return kids[sel]; },
      remove() { this.removed = true; },
    };
  };
  const added = [];
  const doc = { createElement: el, body: { appendChild: (n) => added.push(n) } };
  const asked = askLowGraphics(doc);
  assert.equal(added.length, 1);
  assert.equal(added[0].id, 'low-gfx');
  assert.equal(added[0].attrs.role, 'dialog');
  assert.match(added[0].innerHTML, /Use Low graphics[\s\S]*Keep my graphics/);
  added[0].querySelector('#low-gfx-low').listeners.click();
  assert.equal(await asked, 'low');
  assert.equal(added[0].removed, true);
  const keep = askLowGraphics(doc);
  added[1].querySelector('#low-gfx-keep').listeners.click();
  assert.equal(await keep, 'keep');
  assert.equal(await askLowGraphics(null), 'keep', 'no page: nothing to ask, nothing changes');
});

test('the game marks each stage, reports a restart, and asks before the world is built', () => {
  const main = read('src/main.js');
  assert.match(main, /this\.lastRun = inTourFrame \? null : readPlayRun\(tabStorage\(\)\);/);
  assert.match(main, /markPlayRun\(tabStorage\(\), 'boot'\);\s*window\.addEventListener\('pagehide', \(\) => clearPlayRun\(tabStorage\(\)\)\);/);
  assert.match(main, /if \(this\.lastRun\) sendClientNote\('play-restart', \{ \.\.\.playRestartNote\(this\.lastRun\), build: BUILD_ID \}\);/);
  assert.match(main, /if \(!this\.started\) this\.markRun\('title'\);/);
  assert.match(main, /if \(!this\.requireWorldOne\(\)\) return;\s*this\.markRun\('entering'\);\s*rememberRotationRecovery\(/);
  assert.match(main, /if \(this\.started && performance\.now\(\) - this\.runMarkAt > PLAY_RUN_REFRESH_MS\) this\.markRun\('world'\);/);
  // Before `new Game()`: the world is built at whatever the player picked.
  assert.match(main, /await offerLowGraphicsBeforeLoad\(\);\s*let game;\s*try \{\s*game = new Game\(\);/);
  const ask = main.slice(main.indexOf('async function offerLowGraphicsBeforeLoad() {'), main.indexOf('async function startGame() {'));
  assert.match(ask, /if \(offerLowerGraphics\(run, saved\)\) rememberLowOffer\(memory, run\);/);
  assert.match(ask, /const pick = await askLowGraphics\(document\);\s*clearLowOffer\(memory\);/);
  assert.match(ask, /if \(pick !== 'low'\) return;\s*try \{\s*memory\.setItem\(QUALITY_KEY, 'low'\);\s*memory\.setItem\(QUALITY_CHOICE_KEY, '1'\);/);
  assert.match(ask, /sendClientNote\('low-offer', \{ pick, stage: offer\?\.stage \|\| '', build: BUILD_ID \}\);/);
  // Nothing else lowers the graphics after a restart.
  assert.doesNotMatch(main, /offerLowerGraphicsAfterRestart|crash-note/);
  assert.match(read('src/engine/quality.js'), /void killed;/, 'boot quality still ignores a crash');
  assert.match(read('src/style.css'), /#low-gfx \{\s*position: fixed;\s*inset: 0;\s*z-index: 100001;/);
});
