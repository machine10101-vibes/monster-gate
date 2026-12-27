import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GATE_MS, gateUp, onceInside, showEntering } from '../src/ui/entering.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function fakePage() {
  const page = { classes: new Set(), parts: {}, imgs: Array.from({ length: 3 }, () => ({})), setAttribute() {} };
  page.classList = { add: (c) => page.classes.add(c) };
  page.querySelector = (q) => (page.parts[q] ||= { style: {} });
  page.querySelectorAll = () => page.imgs;
  page.remove = () => { page.removed = true; };
  return page;
}

test('the Gate stands long enough to be seen, says what there is to say once it is open, and goes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = fakePage();
  const shown = [];
  globalThis.document = { createElement: () => page, body: { append: (p) => shown.push(p) } };
  globalThis.Image = class { decode() { return Promise.resolve(); } };
  t.after(() => { delete globalThis.document; delete globalThis.Image; });
  const said = [];
  onceInside(() => said.push('at once'));
  const open = showEntering('The <b>Nest</b>');
  assert.deepEqual([shown, gateUp(), page.parts.small.textContent], [[page], true, 'The <b>Nest</b>']);
  assert.deepEqual(page.imgs.map((i) => i.src), ['/site/gate-loading.webp', '/site/gate-rift-1.webp', '/site/gate-rift-2.webp']);
  onceInside(() => said.push('inside'));
  open();
  open();
  assert.deepEqual([gateUp(), said], [true, ['at once']], 'however fast the instance is there');
  t.mock.timers.tick(GATE_MS + 1);
  assert.deepEqual([gateUp(), said, page.classes.has('open')], [false, ['at once', 'inside'], true]);
  t.mock.timers.tick(1000);
  assert.equal(page.removed, true);
});

test('it is the landing page\'s Gate: the same pictures, light and bar', () => {
  const site = src('../src/site/site.css');
  const game = src('../src/style.css');
  const rule = (css, name) => css.slice(css.indexOf(`\n${name} {`)).match(/\{([^}]*)\}/)[1];
  const still = (css, name) => rule(css, name).split(';').map((l) => l.trim()).filter((l) => l && !/^(animation|opacity|position: absolute)/.test(l)).sort();
  for (const [a, b] of [['art', 'art'], ['stone', 'stone'], ['light', 'light'], ['shade', 'shade'], ['rift', 'rift'], ['swirl', 'swirl'], ['swirl.back', 'swirl.back']]) {
    assert.deepEqual(still(game, `.gl-${b}`), still(site, `.hero-loadgate-${a}`), a);
  }
});
