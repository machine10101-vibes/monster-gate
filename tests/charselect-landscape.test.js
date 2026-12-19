import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the hunter camp has its own fullscreen button, wired to the same toggle as the HUD one', () => {
  const html = read('play/index.html');
  const camp = html.slice(html.indexOf('<div id="charselect"'), html.indexOf('<form id="cs-form"'));
  assert.match(camp, /<button id="cs-fs" class="mini cs-fs" type="button" aria-label="Fullscreen"/);
  const main = read('src/main.js');
  assert.match(main, /getElementById\('cs-fs'\)\?\.addEventListener\('click', \(\) => this\.toggleFullscreen\(\)\)/);
  // A tap on the button is the request itself: the tap-anywhere handler leaves it alone.
  assert.match(main, /#btn-fs, #cs-fs, #title/);
  assert.match(read('src/ui/hud.js'), /\$\('cs-fs'\)/);
  // The HUD button stays hidden while selecting; the camp button is what shows there.
  assert.match(read('src/style.css'), /body\.selecting #btn-fs,/);
  assert.match(read('src/ui/charselect.css'), /#charselect \.cs-fs \{/);
});

test('before the hunt starts, the camp stage still follows rotation and the phone toolbar', () => {
  const main = read('src/main.js');
  const sync = main.slice(main.indexOf('  syncImmersive() {'), main.indexOf('  enterImmersive('));
  assert.match(sync, /if \(!this\.started\) \{[\s\S]*?if \(this\.charSelect\?\.active\) this\.scheduleResize\(\);[\s\S]*?return;/);
  assert.match(main, /if \(this\.walletBusy \|\| !\(this\.started \|\| this\.charSelect\?\.active\)\) return;/);
  assert.match(read('src/ui/charselect.js'), /g\.scheduleResize\?\.\(\);/);
});

test('landscape frames the lineup left of the character list, so it covers no hunter or name', () => {
  const cs = read('src/ui/charselect.js');
  assert.match(cs, /this\.stage\.listLeft = this\.measureListLeft\(\);/);
  const camp = read('src/world/camp.js');
  assert.match(camp, /const usable = asp > 1\.15 \? Math\.min\(0\.74, listFrac\) : 1;/);
  assert.match(camp, /lx = focus \+ \(asp > 1\.15 \? \(0\.51 - usable \/ 2\) \* visible : 0\);/);
});
