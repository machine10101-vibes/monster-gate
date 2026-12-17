import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { lootSpec } from '../src/ui/lootFeed.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('each received item maps to a 3D thumbnail spec', () => {
  assert.deepEqual(lootSpec('good', 'iron_arrow'), { kind: 'good', id: 'iron_arrow' });
  assert.deepEqual(lootSpec('material', 'budgescale'), { kind: 'material', id: 'budgescale' });
  assert.equal(lootSpec('good', 'not_a_real_good'), null, 'unknown items show nothing rather than a blank card');
  assert.equal(lootSpec('gear', 'not_a_real_gear'), null);
  assert.equal(lootSpec('gear', 'holyhammer')?.kind, 'weapon', 'a weapon renders as a weapon');
  assert.equal(lootSpec('gear', 'holyhelm')?.kind, 'armor', 'armour renders as armour');
});

test('the panel is wired to every item the hunter receives', () => {
  const main = src('../src/main.js');
  assert.match(main, /import \{ noteLoot \} from '\.\/ui\/lootFeed\.js';/);
  assert.equal((main.match(/noteLoot\(/g) || []).length, 10, 'loot bag, stack, found gear, server gear, server goods/materials, taking from a body (gear, goods/materials), and a World 1 ground stack (good, material, gear)');
  assert.match(main, /if \(added > 0\) noteLoot\(reward\.kind === 'material'/);
});

test('the unboxed feed sits above the chat window, always shows x quantity, and has a stylesheet', () => {
  const lf = src('../src/ui/lootFeed.js');
  assert.match(lf, /document\.getElementById\('world-chat'\)/);
  assert.match(lf, /card\.className = 'loot-card';/);
  assert.doesNotMatch(lf, /loot-card mg-frame/);
  assert.match(lf, /label\.textContent = \`\$\{nameOf\(kind, id\)\} x \$\{n\}\`/);
  assert.match(lf, /el\.style\.bottom = `\$\{Math\.round\(window\.innerHeight - r\.top \+ 8\)\}px`/);
  assert.match(src('../src/style.css'), /#loot-feed \{/);
});

test('the notice line (#toast) is text only and shares the received-item column above the chat', () => {
  const lf = src('../src/ui/lootFeed.js');
  assert.match(lf, /export function mountToast\(\)/);
  assert.match(lf, /document\.getElementById\('toast'\)/);
  const hud = src('../src/ui/hud.js');
  assert.equal((hud.match(/mountToast\(\);/g) || []).length, 2, 'toast() and notice() both move it into the column');
  const css = src('../src/style.css');
  const rule = css.match(/:root #loot-feed #toast \{([^}]*)\}/)?.[1] || '';
  assert.match(rule, /background: none;/);
  assert.match(rule, /border: 0;/);
  assert.match(rule, /border-image: none;/);
  assert.match(rule, /box-shadow: none;/);
});
