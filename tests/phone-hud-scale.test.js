import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HUD_CLEAR_PAIRS, PHONE_MIN_SCALE, applyHudLayout, fitMenuButtons, hudRects, overlap, phoneHudScale, scaleMenu } from '../src/ui/hudLayout.js';

// Landscape viewports Safari and Chrome give the game (CSS px).
const IPHONES = [
  { name: 'iPhone SE', w: 568, h: 320 },
  { name: 'iPhone 15 Pro', w: 734, h: 343 },
  { name: 'iPhone 15 Pro Max', w: 814, h: 380 },
];

test('Android-size landscape phones, tablets, portrait and desktop keep the HUD at full size', () => {
  assert.equal(phoneHudScale({ w: 863, h: 360, touch: true }), 1); // Pixel 7 in Chrome
  assert.equal(phoneHudScale({ w: 915, h: 412, touch: true }), 1);
  assert.equal(phoneHudScale({ w: 1194, h: 834, touch: true }), 1); // iPad Pro
  assert.equal(phoneHudScale({ w: 393, h: 659, touch: true }), 1); // portrait
  assert.equal(phoneHudScale({ w: 734, h: 343, touch: false }), 1); // small desktop window
});

test('smaller landscape phones (iPhone Safari) get the same HUD scaled down, never below the floor', () => {
  const s15 = phoneHudScale({ w: 734, h: 343, touch: true });
  assert.ok(s15 > 0.84 && s15 < 0.86, `iPhone 15 Pro ${s15}`);
  assert.equal(phoneHudScale({ w: 568, h: 320, touch: true }), PHONE_MIN_SCALE);
  assert.ok(PHONE_MIN_SCALE >= 0.8);
});

test('scaled menu buttons stay tappable and the column shrinks with them', () => {
  for (const vp of IPHONES) {
    const ui = phoneHudScale({ ...vp, touch: true });
    const full = fitMenuButtons(vp.h, { touch: true });
    const m = scaleMenu(full, ui);
    assert.ok(m.size >= 30, `${vp.name} button ${m.size}px`);
    assert.ok(m.colW <= full.colW, vp.name);
    const props = {};
    applyHudLayout({ style: { setProperty: (k, v) => { props[k] = v; } }, dataset: {} }, { ...vp, touch: true, ui });
    assert.equal(props['--menu-btn'], `${m.size}px`, vp.name);
    assert.equal(props['--menu-col-w'], `${m.colW}px`, vp.name);
  }
  assert.deepEqual(scaleMenu(fitMenuButtons(360, { touch: true }), 1), fitMenuButtons(360, { touch: true }));
});

test('at iPhone sizes the scaled HUD pieces do not overlap', () => {
  for (const vp of IPHONES) {
    const rects = hudRects({ ...vp, touch: true, ui: phoneHudScale({ ...vp, touch: true }) });
    for (const [a, b] of HUD_CLEAR_PAIRS) {
      if (!rects[a] || !rects[b]) continue;
      assert.equal(overlap(rects[a], rects[b]), false, `${vp.name}: ${a} x ${b}`);
    }
  }
});

test('the game and the minimap use the phone scale', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const phone = phoneHudScale\(\{ w, h, touch: !!this\.input\?\.touch \}\);/);
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hud, /ui: parseFloat\(document\.documentElement\.style\.getPropertyValue\('--ui'\)\) \|\| 1/);
  const css = readFileSync(new URL('../src/ui/hunterHud.css', import.meta.url), 'utf8');
  assert.match(css, /105px \* min\(var\(--ui, 1\), 1\)/);
});
