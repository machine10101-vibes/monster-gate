import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const bal = readFileSync(new URL('../src/admin/balance.js', import.meta.url), 'utf8');

test('resetting every number in the Balance tab keeps placed spawns, resource nodes, portals, instance levels, 2x XP, skill settings and bound choices', () => {
  assert.match(bal, /const placedOf = \(doc\) => Object\.fromEntries\(\['spawns', 'resources', 'portals', 'instances', 'xpRate', 'skills', 'bound'\]/);
  const resets = bal.match(/draft = \{ [^\n]*monsters: \{\}, gear: \{\}[^\n]*\};/g) || [];
  assert.equal(resets.length, 1, 'reset-all');
  for (const line of resets) assert.match(line, /^draft = \{ \.\.\.placedOf\(draft\), /, line);
  // The buttons count numbers and recipes only, so a placement alone does not enable them.
  assert.match(bal, /const numbersIn = \(doc\) => countStatOverrides\(\{ \.\.\.sanitizeStatOverrides\(doc\), spawns: null, resources: null, portals: null, instances: null, xpRate: null, skills: null, bound: null \}\)/);
  assert.doesNotMatch(bal, /countStatOverrides\(sanitizeStatOverrides\(draft\)\) \?/);
});
