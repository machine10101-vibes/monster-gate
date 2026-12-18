import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the desktop menu column carries a horseshoe mount button, hidden until a horse is owned', () => {
  const html = src('../play/index.html');
  const col = html.slice(html.indexOf('id="menu-col"'));
  const btn = col.match(/<button[^>]*id="mb-mount"[^>]*>/);
  assert.ok(btn, 'the menu column has #mb-mount');
  assert.match(btn[0], /class="mbtn hidden"/, 'it starts hidden, like the touch button');
  assert.match(btn[0], /data-action="mount"/);
  assert.ok(col.indexOf('id="mb-mount"') < col.indexOf('</div>'), 'it sits inside the menu column');
  assert.match(html, /id="tb-mount"/, 'the touch-screen button stays');
});

test('clicking the desktop button presses the Mount action, the same one the Y key fires', () => {
  const input = src('../src/engine/input.js');
  assert.match(input, /querySelectorAll\('\[data-action="mount"\]'\)[\s\S]{0,200}this\.press\('mount'\)/);
});

test('the HUD shows and lights both horseshoe buttons, and labels the desktop one with the bound key', () => {
  const hud = src('../src/ui/hud.js');
  const fn = hud.slice(hud.indexOf('setMountButton(owned, riding)'), hud.indexOf('setMountButton(owned, riding)') + 800);
  assert.match(fn, /'tb-mount', 'mb-mount'/);
  assert.match(fn, /toggle\('hidden', !owned\)/);
  assert.match(fn, /toggle\('riding', !!riding\)/);
  assert.match(fn, /aria-pressed/);
  assert.match(hud, /#menu-col \.mbtn\[data-action="mount"\]/, 'paintKeyLabels covers the mount button');
  assert.match(hud, /'panel:' \+ btn\.dataset\.panel : 'mount'/);
});

test('a touch screen keeps only its own horseshoe', () => {
  assert.match(src('../src/style.css'), /body\.touch #mb-mount\s*\{\s*display:\s*none;/);
});
