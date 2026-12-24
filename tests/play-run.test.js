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
  LOW_OFFER_KEY, PLAY_RUN_KEY, answerPageAlive, askPageAlive, clearLowOffer, clearPlayRun, markPlayRun, notePlayRunHidden, offerLowerGraphics, pendingLowOffer, playRestartNote, readPlayRun, rememberLowOffer, restartCause,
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

test('Low graphics are offered after a crash at any stage, unless already Low', () => {
  for (const stage of ['boot', 'title', 'entering', 'world']) assert.equal(offerLowerGraphics({ stage }, 'high'), true, stage);
  assert.equal(offerLowerGraphics({ stage: 'world' }, 'medium'), true);
  assert.equal(offerLowerGraphics({ stage: 'world' }, 'low'), false);
  assert.equal(offerLowerGraphics(null, 'high'), false);
});

// Owner, 2026-12-20: the pop-up came up on a desktop PC that had not run out of memory. A tab Chrome unloads
// itself (Memory Saver) or a browser closed with the game in the background also leaves the mark behind.
test('a page the browser unloaded, or that ended in the background, is not called a crash', () => {
  assert.equal(restartCause(null), null);
  assert.equal(restartCause({ stage: 'world' }), 'crash');
  assert.equal(restartCause({ stage: 'world', hidden: false }), 'crash');
  assert.equal(restartCause({ stage: 'world', hidden: true }), 'background');
  assert.equal(restartCause({ stage: 'world' }, { discarded: true }), 'discarded');
  assert.equal(offerLowerGraphics({ stage: 'world', hidden: true }, 'high'), false);
  assert.equal(offerLowerGraphics({ stage: 'title' }, 'high', { discarded: true }), false);
  assert.equal(offerLowerGraphics({ stage: 'entering', hidden: false }, 'high', { discarded: false }), true);
});

// Owner, 2026-12-24: it came up on the PC again. Closing the browser or shutting the PC down with the game on screen
// leaves a visible mark, and the browser brings the tab back with it.
test('a computer is never offered Low graphics: a closed browser looks the same as a crash there', () => {
  for (const stage of ['boot', 'title', 'entering', 'world']) {
    assert.equal(restartCause({ stage, hidden: false }, { computer: true }), 'closed', stage);
    assert.equal(offerLowerGraphics({ stage, hidden: false }, 'high', { computer: true }), false, stage);
    assert.equal(offerLowerGraphics({ stage, hidden: false }, 'high', { computer: false }), true, `${stage} on an iPad`);
  }
  assert.equal(restartCause({ stage: 'world' }, { computer: true, alive: true }), 'duplicate');
  assert.equal(restartCause({ stage: 'world', hidden: true }, { computer: true }), 'background');
  assert.equal(restartCause(null, { computer: true }), null);
});

test('the mark follows the page into and out of the background, and is not brought back after it is left', () => {
  const s = store();
  notePlayRunHidden(s, true, 10);
  assert.equal(readPlayRun(s), null, 'no mark, nothing written');
  markPlayRun(s, 'world', { hidden: false }, 5);
  notePlayRunHidden(s, true, 20);
  assert.deepEqual(readPlayRun(s), { stage: 'world', t: 5, hidden: true, ht: 20 });
  notePlayRunHidden(s, false, 30);
  assert.equal(readPlayRun(s).hidden, false);
  // Leaving the page: pagehide clears the mark, then the browser hides the page.
  clearPlayRun(s);
  notePlayRunHidden(s, true, 40);
  assert.equal(readPlayRun(s), null);
});

// Owner, 2026-12-20: a duplicated tab copies the running tab's sessionStorage, mark included.
test('a duplicated tab asks the page it was copied from, and is not called a crash while that page runs', async () => {
  assert.equal(restartCause({ stage: 'world', pid: 'a' }, { alive: true }), 'duplicate');
  assert.equal(offerLowerGraphics({ stage: 'world', pid: 'a' }, 'high', { alive: true }), false);
  const stop = answerPageAlive('page-a');
  try {
    assert.equal(await askPageAlive('page-a', { wait: 1000 }), true, 'the running page answers');
    assert.equal(await askPageAlive('page-b', { wait: 150 }), false, 'a page that is gone does not');
  } finally {
    stop();
  }
  assert.equal(await askPageAlive('page-a', { wait: 150 }), false, 'a page that stopped answering is gone');
  assert.equal(await askPageAlive('', { wait: 150 }), false);
  assert.equal(await askPageAlive('x', { open: () => null }), false, 'no BroadcastChannel: cannot ask');
  assert.equal(await askPageAlive('x', { open: () => { throw new Error('blocked'); } }), false);
  answerPageAlive('x', () => null)();
  // A busy original answers after the wait: the ask says no, then reports the late answer.
  let reply = null;
  const slow = { postMessage(m) { if (m.ask) setTimeout(() => slow.onmessage({ data: { alive: m.ask } }), 60); }, close() { this.closed = true; } };
  const late = new Promise((r) => { reply = r; });
  assert.equal(await askPageAlive('page-c', { open: () => slow, wait: 20, late: 500, onLate: () => reply('late') }), false);
  assert.equal(slow.closed, undefined, 'still listening after the wait');
  assert.equal(await late, 'late');
  assert.equal(slow.closed, true);
  const quiet = { postMessage() {}, close() { this.closed = true; } };
  assert.equal(await askPageAlive('page-d', { open: () => quiet, wait: 10, late: 30, onLate: () => assert.fail('no answer came') }), false);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(quiet.closed, true, 'stops listening once the late window ends');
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
  let withdraw = () => {};
  const withdrawn = askLowGraphics(doc, { withdraw: new Promise((r) => { withdraw = r; }) });
  withdraw();
  assert.equal(await withdrawn, 'withdrawn', 'a late answer from the original tab takes the pop-up away');
  assert.equal(added[2].removed, true);
  added[2].querySelector('#low-gfx-low').listeners.click();
  assert.equal(await withdrawn, 'withdrawn', 'a tap after that changes nothing');
});

test('the game marks each stage, reports a restart, and asks before the world is built', () => {
  const main = read('src/main.js');
  assert.match(main, /this\.lastRun = inTourFrame \? null : \(bootRestart \? bootRestart\.run : readPlayRun\(tabStorage\(\)\)\);/);
  assert.match(main, /markPlayRun\(tabStorage\(\), 'boot', \{ hidden: document\.hidden, pid: PAGE_ID \}\);\s*\/\/ Kept on the game[^\n]*\n\s*this\.stopAliveAnswer = answerPageAlive\(PAGE_ID\);\s*window\.addEventListener\('pagehide', \(\) => clearPlayRun\(tabStorage\(\)\)\);/);
  assert.match(main, /const alive = run\?\.pid \? await askPageAlive\(run\.pid, \{\s*late: PAGE_ALIVE_LATE_MS,\s*onLate: \(\) => \{ if \(bootRestart\) bootRestart\.alive = true; lateAnswer\(\); \},\s*\}\) : false;/);
  assert.match(main, /restartCause\(this\.lastRun, \{ discarded: pageWasDiscarded\(\), alive: !!bootRestart\?\.alive, computer: onComputer\(\) \}\)/);
  assert.match(main, /function onComputer\(\) \{\s*return isDesktopGraphics\(\) && !isIOS\(\) && !isTablet\(\);/);
  assert.match(main, /document\.addEventListener\('visibilitychange', \(\) => notePlayRunHidden\(tabStorage\(\), document\.hidden\)\);/);
  assert.match(main, /sendClientNote\('play-restart', \{ \.\.\.playRestartNote\(this\.lastRun\), cause, nav: navigationType\(\), build: BUILD_ID \}\);/);
  assert.match(main, /if \(!this\.started\) this\.markRun\('title'\);/);
  assert.match(main, /if \(!this\.requireWorldOne\(\)\) return;\s*this\.markRun\('entering'\);\s*rememberRotationRecovery\(/);
  assert.match(main, /if \(this\.started && performance\.now\(\) - this\.runMarkAt > PLAY_RUN_REFRESH_MS\) this\.markRun\('world'\);/);
  // Before `new Game()`: the world is built at whatever the player picked.
  assert.match(main, /await offerLowGraphicsBeforeLoad\(\);\s*let game;\s*try \{\s*game = new Game\(\);/);
  const ask = main.slice(main.indexOf('async function offerLowGraphicsBeforeLoad() {'), main.indexOf('async function startGame() {'));
  assert.match(ask, /const \{ run, alive, late \} = await readBootRestart\(\);\s*const computer = onComputer\(\);\s*const how = \{ discarded: pageWasDiscarded\(\), alive, computer \};\s*if \(offerLowerGraphics\(run, saved, how\)\) rememberLowOffer\(memory, run\);/);
  assert.match(ask, /if \(saved === 'low' \|\| computer\) \{ clearLowOffer\(memory\); return; \}\s*const offer/, 'an offer left from an older build is dropped on a computer');
  assert.match(ask, /const pick = await askLowGraphics\(document, \{ withdraw: late \}\);\s*clearLowOffer\(memory\);/);
  assert.match(ask, /if \(pick !== 'low'\) return;\s*try \{\s*memory\.setItem\(QUALITY_KEY, 'low'\);\s*memory\.setItem\(QUALITY_CHOICE_KEY, '1'\);/);
  assert.match(ask, /sendClientNote\('low-offer', \{ pick, stage: offer\?\.stage \|\| '', cause: restartCause\(run, how\), secs: playRestartNote\(run\)\?\.secs \?\? null, nav: navigationType\(\), build: BUILD_ID \}\);/);
  // Nothing else lowers the graphics after a restart.
  assert.doesNotMatch(main, /offerLowerGraphicsAfterRestart|crash-note/);
  assert.match(read('src/engine/quality.js'), /void killed;/, 'boot quality still ignores a crash');
  assert.match(read('src/style.css'), /#low-gfx \{\s*position: fixed;\s*inset: 0;\s*z-index: 100001;/);
});
