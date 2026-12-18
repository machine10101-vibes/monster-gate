import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allowedReturn } from '../src/systems/savebridge.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const main = read('src/main.js');
const bridgePage = read('tools/mg-save-bridge/index.html');

// Klever's in-app browser (and any fresh visitor on monstergate.online): the landing's tour frame ran the one-time
// hop to the github.io save bridge, which came back to a plain /play/ without ?embed=tour. The frame turned into
// the full game, never posted mg-tour-ready, and the landing's Gate loader never finished.

test('the save bridge always returns to the plain game page, so it can never bring the tour frame back', () => {
  assert.equal(allowedReturn('https://monstergate.online/play/?embed=tour'), 'https://monstergate.online/play/');
  assert.match(bridgePage, /location\.replace\(dest \+ '#mgimport=' \+ payload\)/);
  assert.doesNotMatch(bridgePage, /embed=tour/);
});

test('the landing\'s tour frame never hops to the save bridge; the game\'s own page still does', async () => {
  const src = /function bootSaveBridge\(inFrame, run = runLegacySaveBridge\) \{[\s\S]*?\n\}/.exec(main)?.[0];
  assert.ok(src, 'bootSaveBridge is in src/main.js');
  // eslint-disable-next-line no-new-func
  const bootSaveBridge = new Function('runLegacySaveBridge', `${src}\nreturn bootSaveBridge;`)(() => {
    throw new Error('the default bridge must not run here');
  });
  let hops = 0;
  const run = async () => { hops += 1; return 'away'; };
  assert.equal(await bootSaveBridge(true, run), 'go');
  assert.equal(hops, 0, 'the tour frame stays on /play/?embed=tour');
  assert.equal(await bootSaveBridge(false, run), 'away');
  assert.equal(hops, 1, 'the game page still offers the old-site restore');
  // Boot goes through the guard with the frame flag; nothing else calls the hop at load.
  assert.match(main, /bootSaveBridge\(inTourFrame\)\.then\(\(result\) => \{\s*if \(result === 'away'\) return;\s*startGame\(\);/);
  assert.equal(main.match(/runLegacySaveBridge/g)?.length, 2, 'imported once and used only by bootSaveBridge');
});
