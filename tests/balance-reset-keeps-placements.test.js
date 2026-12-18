import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const bal = readFileSync(new URL('../src/admin/balance.js', import.meta.url), 'utf8');

test('resetting or restoring every number in the Balance tab keeps placed spawns, resource nodes, portals, 2x XP and skill settings', () => {
  assert.match(bal, /const placedOf = \(doc\) => Object\.fromEntries\(\['spawns', 'resources', 'portals', 'xpRate', 'skills'\]/);
  const resets = bal.match(/draft = \{ [^\n]*monsters: \{\}, gear: \{\}[^\n]*\};/g) || [];
  assert.equal(resets.length, 2, 'reset-all and restore-all');
  for (const line of resets) assert.match(line, /^draft = \{ \.\.\.placedOf\(draft\), /, line);
  // The buttons count numbers and recipes only, so a placement alone does not enable them.
  assert.match(bal, /const numbersIn = \(doc\) => countStatOverrides\(\{ \.\.\.sanitizeStatOverrides\(doc\), spawns: null, resources: null, portals: null, xpRate: null, skills: null \}\)/);
  assert.doesNotMatch(bal, /countStatOverrides\(sanitizeStatOverrides\(draft\)\) \?/);
});
