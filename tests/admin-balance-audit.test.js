import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MONSTERS } from '../src/data/catalog.js';
import { describeBalance } from '../src/admin/balanceAudit.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the balance audit covers every monster, every drop and every piece of gear', () => {
  const sheet = describeBalance({
    slime: { name: 'Gate Slime', hp: 18, dmg: 2, speed: 2.6, aggro: 9, radius: 0.5, gold: [2, 5] },
  });
  for (const m of MONSTERS) {
    assert.ok(sheet.monsters[m.id], m.id);
    assert.ok(sheet.monsters[m.id].lines.some((line) => line.includes(m.name) || line.length > 0));
    if (m.habitat) assert.ok(sheet.monsters[m.id].lines.some((line) => line.includes(m.habitat.slice(0, 24))), m.id);
  }
  for (const g of GEAR) {
    assert.ok(sheet.gear[g.id], g.id);
    assert.ok(sheet.gear[g.id].lines.length, g.id);
  }
  for (const [type, list] of Object.entries(DROPS)) {
    for (const d of list) assert.ok(sheet.dropNotes[type][d.id], `${type} ${d.id}`);
  }
  for (const [type, list] of Object.entries(GEAR_DROPS)) {
    for (const d of list) assert.ok(GEAR.some((g) => g.id === d.id), `${type} drops unknown gear ${d.id}`);
  }
  const slime = sheet.monsters.slime;
  assert.ok(slime.lines.some((line) => line.includes('18 health')));
  assert.ok(slime.gaps.some((line) => /no unique parts/i.test(line)));
  const orc = sheet.monsters.orcscout;
  assert.ok(orc.lines.some((line) => /40%/.test(line)), 'the one-time orc blade drop is visible');
  const blade = sheet.gear.orcblade;
  assert.ok(blade.lines.some((line) => /not on the editable gear-drop table/.test(line)));
  assert.equal(blade.gaps.some((line) => /not on that creature/.test(line)), false, 'the special orc blade is not a false hole');
  assert.equal(sheet.gaps.some((g) => /starter|legend/.test(g.text)), false, 'class kits and legend swords are sources, not missing monsters');
});

test('a combat creature missing from the catalog is a hole, and a part with no recipe is a hole', () => {
  const sheet = describeBalance({
    nosuch: { name: 'Lost Beast', hp: 9, dmg: 1, speed: 1, aggro: 4, radius: 1, gold: [1, 1] },
  });
  assert.ok(sheet.gaps.some((g) => g.id === 'nosuch' && /hunter catalog/.test(g.text)));
  const unused = Object.keys(MATERIALS).find((id) => {
    const dropped = Object.values(DROPS).some((list) => list.some((d) => d.id === id));
    const used = GEAR.some((g) => id in (g.recipe || {}));
    return dropped && !used;
  });
  if (unused) assert.ok(sheet.gaps.some((g) => g.id === unused && /no recipe uses it/.test(g.text)), unused);
});

test('the balance sheet shows the dossier, the drop quantity, and the gaps list', () => {
  const bal = src('../src/admin/balance.js');
  assert.match(bal, /describeBalance\(defs\)/);
  assert.match(bal, /\['gaps', 'Gaps'\]/);
  assert.match(bal, /dossierHtml\(card\)/);
  assert.match(bal, /Missing only/);
  assert.match(bal, /data-bal="goto"/);
  assert.match(bal, /No parts and no whole-gear drops/);
  assert.match(bal, /for \(const m of cat\.MONSTERS\) group\(m\.id\)/);
  assert.match(bal, /r\.note/);
});
