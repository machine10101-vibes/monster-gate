import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

// The World Map broke (ReferenceError: landMapLabels is not defined) when the labels moved to
// mapLabels.js: `export { x } from` re-exports without making `x` usable inside hud.js.
test('hud.js imports landMapLabels for its own World Map, not only re-exports it', () => {
  const src = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(src, /import\s*\{[^}]*\blandMapLabels\b[^}]*\}\s*from\s*'\.\/mapLabels\.js'/);
  assert.ok(src.includes('landMapLabels(game.world)'));
});
