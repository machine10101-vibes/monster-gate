import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { aimCursorCss, CURSOR_KINDS, cursorCss, cursorSpecForHeld, equippedHeldKind, pointerCut } from '../src/ui/weaponCursor.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (rel) => readFileSync(join(root, rel), 'utf8');

test('cursor resolves the exact forged weapon model rather than its weapon family', () => {
  assert.deepEqual(cursorSpecForHeld('budgeblade'), { kind: 'weapon', id: 'budgeblade' });
  assert.deepEqual(cursorSpecForHeld('darkscythe'), { kind: 'weapon', id: 'darkscythe' });
  assert.deepEqual(cursorSpecForHeld('yetigreatsword'), { kind: 'weapon', id: 'yetigreatsword' });
});

test('base held items and empty hands have safe cursor render specs', () => {
  assert.deepEqual(cursorSpecForHeld('blade'), { kind: 'held', id: 'blade' });
  assert.deepEqual(cursorSpecForHeld('bow'), { kind: 'held', id: 'bow' });
  assert.equal(cursorSpecForHeld(null), null);
  assert.equal(equippedHeldKind({ progress: { weaponItem: { held: 'budgeblade' } } }), 'budgeblade');
});

test('weapon cursor uses a cached rendered model image with the SVG family cursor as fallback', () => {
  const cursor = src('src/ui/weaponCursor.js');
  const catalog = src('src/ui/catalog.js');
  assert.match(cursor, /renderThumbNow\(spec, px\)/);
  assert.match(cursor, /toDataURL\('image\/png'\)/);
  assert.match(cursor, /cursorImageForHeld\(held, 64\)/);
  assert.ok(cursor.includes('canvas.style.cursor = image'));
  assert.match(catalog, /thumbNow\(spec, px = 64\)/);
  assert.match(catalog, /export function renderThumbNow/);
});

test('every pointer picture is asked for where the site publishes it, on the page the game runs on', () => {
  const before = globalThis.document;
  const missing = [];
  // The game's page has been at /play/ since the front page took the top of the site; public/ is published at the top.
  for (const page of ['https://monstergate.online/play/', 'https://monstergate.online/play/?ref=abc', 'https://monstergate.online/']) {
    globalThis.document = { baseURI: page };
    try {
      for (const dpr of [1, 2]) {
        const all = CURSOR_KINDS.flatMap((kind) => [cursorCss(kind, 'base', dpr), cursorCss(kind, 'dusk', dpr), aimCursorCss(kind, dpr)]).filter(Boolean);
        assert.equal(all.length, CURSOR_KINDS.length * 2 + 3);
        for (const css of all) {
          const url = new URL(css.match(/^url\("([^"]+)"\)/)[1]);
          assert.equal(url.origin, 'https://monstergate.online');
          if (!existsSync(join(root, 'public', url.pathname))) missing.push(url.href);
        }
      }
    } finally {
      globalThis.document = before;
    }
  }
  assert.deepEqual(missing, []);
});

test('a drawn weapon clicks at its tip, not beside it', () => {
  // A blade in a 12 by 12 picture, hilt low on the left and tip high on the right, as the item pictures stand.
  const size = 12;
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < 6; i++) rgba[((8 - i) * size + 3 + i) * 4 + 3] = 255;
  const cut = pointerCut(rgba, size, size);
  assert.deepEqual(cut, { left: 3, top: 3, width: 6, height: 6, x: 0, y: 0 });
  // A faint edge past the tip stays in the picture, and the click stays on the blade.
  rgba[(2 * size + 9) * 4 + 3] = 40;
  assert.deepEqual(pointerCut(rgba, size, size), { left: 3, top: 2, width: 7, height: 7, x: 1, y: 1 });
  assert.equal(pointerCut(new Uint8ClampedArray(size * size * 4), size, size), null);
});
