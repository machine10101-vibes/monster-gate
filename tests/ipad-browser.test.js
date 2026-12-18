import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { detectIOS, detectTablet, fullscreenSupported, guardTouchZoom } from '../src/engine/immersive.js';

const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const DESKTOP_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

test('Brave on iPad is a tablet even with a Mac user-agent and Shields hiding touch points', () => {
  const brave = { userAgent: MAC_SAFARI, platform: 'MacIntel', maxTouchPoints: 0, standalone: false };
  assert.equal(detectIOS(brave, {}), true);
  assert.equal(detectTablet(brave, { screen: { width: 1024, height: 1366 } }), true);
  assert.equal(detectTablet({ userAgent: IPAD, maxTouchPoints: 5 }, {}), true);
  assert.equal(detectTablet({ userAgent: MAC_SAFARI, platform: 'MacIntel', maxTouchPoints: 5 }, {}), true);
  // iPhones and desktops are not tablets.
  assert.equal(detectTablet({ userAgent: IPHONE, maxTouchPoints: 5, standalone: false }, {}), false);
  assert.equal(detectTablet({ userAgent: DESKTOP_CHROME, platform: 'MacIntel', maxTouchPoints: 0 }, { screen: { width: 1440, height: 900 } }), false);
});

test('fullscreen is only asked for where the browser supports it', () => {
  const doc = (el, enabled) => ({ fullscreenEnabled: enabled, documentElement: el });
  assert.equal(fullscreenSupported(doc({ requestFullscreen() {} }, true)), true);
  assert.equal(fullscreenSupported(doc({ webkitRequestFullscreen() {} }, undefined)), true);
  assert.equal(fullscreenSupported(doc({}, undefined)), false);
  assert.equal(fullscreenSupported(doc({ requestFullscreen() {} }, false)), false);
});

test('pinch and ctrl-wheel zoom are cancelled; a zoom that slips through triggers a resize', () => {
  const handlers = {};
  const vvHandlers = {};
  const vv = { scale: 1, addEventListener: (t, fn) => { vvHandlers[t] = fn; } };
  const doc = { defaultView: { visualViewport: vv }, addEventListener: (t, fn, opts) => { handlers[t] = { fn, opts }; } };
  let zooms = 0;
  guardTouchZoom(doc, () => zooms++);
  for (const t of ['gesturestart', 'gesturechange', 'touchmove', 'wheel']) assert.equal(handlers[t]?.opts?.passive, false, t);
  const ev = (extra) => ({ cancelable: true, prevented: false, preventDefault() { this.prevented = true; }, ...extra });
  const g = ev();
  handlers.gesturestart.fn(g);
  assert.ok(g.prevented);
  const two = ev({ touches: [{}, {}], target: { closest: () => null } });
  handlers.touchmove.fn(two);
  assert.ok(two.prevented);
  const one = ev({ touches: [{}], target: { closest: () => null } });
  handlers.touchmove.fn(one);
  assert.equal(one.prevented, false, 'one-finger moves (joystick, camera, lists) are untouched');
  const w = ev({ ctrlKey: true });
  handlers.wheel.fn(w);
  assert.ok(w.prevented);
  vvHandlers.resize();
  assert.equal(zooms, 0);
  vv.scale = 1.6;
  vvHandlers.resize();
  assert.equal(zooms, 1);
});

test('the game never asks a big portrait touch screen to rotate, and iOS text fields do not zoom', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(orientation: portrait\) and \(min-width: 700px\)\s*{\s*body\.touch\.hunting #rotate-overlay\s*{\s*display: none;/);
  // :root lifts it above panel rules such as `:root .opt-search { font-size: 14px }`.
  assert.match(css, /:root body\.ios input,\s*:root body\.ios textarea,\s*:root body\.ios select\s*{\s*font-size: max\(16px, 1em\);/);
  assert.doesNotMatch(css, /touch-action: auto/);
});

test('main.js sizes tablets to the layout viewport, skips unchanged sizes and stops asking for fullscreen', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /else if \(tablet \|\| zoomed\) \{/);
  assert.match(src, /if \(key === this\.sizeKey/);
  assert.match(src, /\(explicit \|\| !this\.fsDeclined\) && fullscreenSupported\(\)/);
  assert.match(src, /guardTouchZoom\(document/);
});
