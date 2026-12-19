/**
 * The owner's iPad restarted the game page on entering World 1, with no error to catch and nothing in World 1's
 * log. Pinned here: the game page marks what it is doing while it runs, clears the mark when it is left, reports a
 * restart on the next load, and offers Low graphics after a restart in or on the way into the world. It never
 * lowers the graphics by itself: the player's preset is kept unless the player picks another.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  PLAY_RUN_KEY, clearPlayRun, markPlayRun, offerLowerGraphics, playRestartNote, readPlayRun,
} from '../src/systems/playRun.js';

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

test('Low graphics are offered after a restart in or on the way into the world, unless already Low', () => {
  assert.equal(offerLowerGraphics({ stage: 'entering' }, 'high'), true);
  assert.equal(offerLowerGraphics({ stage: 'world' }, 'medium'), true);
  assert.equal(offerLowerGraphics({ stage: 'world' }, 'low'), false);
  assert.equal(offerLowerGraphics({ stage: 'title' }, 'high'), false, 'a tab put away on the title screen is not a reason');
  assert.equal(offerLowerGraphics({ stage: 'boot' }, 'high'), false);
  assert.equal(offerLowerGraphics(null, 'high'), false);
});

test('the game marks each stage, reports a restart once and offers Low on the title screen', () => {
  const main = read('src/main.js');
  assert.match(main, /this\.lastRun = inTourFrame \? null : readPlayRun\(tabStorage\(\)\);/);
  assert.match(main, /markPlayRun\(tabStorage\(\), 'boot'\);\s*window\.addEventListener\('pagehide', \(\) => clearPlayRun\(tabStorage\(\)\)\);/);
  assert.match(main, /if \(this\.lastRun\) sendClientNote\('play-restart', \{ \.\.\.playRestartNote\(this\.lastRun\), build: BUILD_ID \}\);/);
  assert.match(main, /if \(!this\.started\) this\.markRun\('title'\);/);
  assert.match(main, /if \(!this\.requireWorldOne\(\)\) return;\s*this\.markRun\('entering'\);\s*rememberRotationRecovery\(/);
  assert.match(main, /if \(this\.started && performance\.now\(\) - this\.runMarkAt > PLAY_RUN_REFRESH_MS\) this\.markRun\('world'\);/);
  assert.match(main, /this\.watchPublishedBuild\(\);\s*this\.offerLowerGraphicsAfterRestart\(\);/);
  // Only the player's tap lowers the graphics.
  const offer = main.slice(main.indexOf('offerLowerGraphicsAfterRestart() {'), main.indexOf('showStaleBuildNotice() {'));
  assert.match(offer, /btn\.onclick = \(\) => \{\s*this\.setQuality\('low'\);/);
  assert.equal((offer.match(/setQuality\(/g) || []).length, 1);
  const html = read('play/index.html');
  assert.match(html, /<div id="crash-note" class="hidden" role="status">[\s\S]*<button id="crash-low" class="start" type="button">Use Low graphics<\/button>\s*<button id="crash-keep" type="button">Keep my graphics<\/button>/);
  assert.match(read('src/style.css'), /#crash-note\.hidden \{\s*display: none;/);
});
