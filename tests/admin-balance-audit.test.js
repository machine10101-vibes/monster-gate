import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MONSTERS } from '../src/data/catalog.js';
import { describeBalance, gapKind, gearGroup, levelBand, summarizeBalance } from '../src/admin/balanceAudit.js';
import { balanceHome } from '../src/admin/view.js';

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
  const budge = sheet.monsters.budgedragon;
  assert.ok(budge.links.some((link) => link.section === 'drops' && link.id === 'budgedragon'));
  assert.ok(budge.links.some((link) => link.section === 'gear' && link.id === 'budgeblade'));
  assert.ok(sheet.gear.budgeblade.links.some((link) => link.section === 'monsters' && link.id === 'budgedragon'));
  assert.match(sheet.dropNotes.budgedragon.budgescale, /a kill/);
  assert.ok(sheet.dropUses.budgescale.some((use) => use.id === 'budgeblade'));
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
  const tough = describeBalance({
    slime: { hp: 20, dmg: 2, speed: 1, aggro: 1, gold: [1, 2] },
    voidslime: { hp: 22, dmg: 3, speed: 1, aggro: 1, gold: [1, 2] },
    boar: { hp: 400, dmg: 3, speed: 1, aggro: 1, gold: [1, 2] },
    wraith: { hp: 24, dmg: 2, speed: 1, aggro: 1, gold: [1, 2] },
    budgedragon: { hp: 28, dmg: 4, speed: 1, aggro: 1, gold: [1, 2] },
    orcscout: { hp: 30, dmg: 4, speed: 1, aggro: 1, gold: [1, 2] },
  });
  assert.ok(tough.monsters.boar.lines.some((line) => /Health is .*× the median/.test(line)));
  assert.ok(tough.gaps.some((g) => g.id === 'boar' && /median/.test(g.text)), 'a creature far tougher than its neighbors is a gap');
  assert.equal(tough.gaps.some((g) => g.id === 'slime' && /median/.test(g.text)), false);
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
  assert.match(bal, /class="bal-scan"/);
  assert.match(bal, /data-bal="step"/);
  assert.match(bal, /id="bal-sort"/);
  assert.match(bal, /setTimeout\(\(\) => drawSelection\(\), 80\)/);
  assert.match(bal, /data-bal="gear-tab"/);
  assert.match(bal, /Trinkets/);
  assert.match(bal, /data-bal="band"/);
  assert.match(bal, /data-bal="gap-kind"/);
  assert.match(bal, /data-bal="all"/);
  assert.match(bal, /data-bal="hole"/);
  assert.match(bal, /Also in/);
  assert.match(bal, /class="bal-preview"/);
  assert.match(src('../src/admin/main.js'), /summarizeBalance/);
  assert.match(src('../src/admin/main.js'), /mg-ledger-tab/);
  assert.match(src('../src/admin/view.js'), /balanceHome/);
  assert.match(bal, /Gold min is above gold max/);
  assert.match(bal, /bal-focus/);
  assert.match(src('../src/admin/main.js'), /bal-key/);
  assert.match(src('../src/admin/view.js'), /data-balance=/);
  assert.equal(levelBand(1), '1');
  assert.equal(levelBand(10), '1');
  assert.equal(levelBand(11), '11');
  assert.equal(levelBand(40), '11');
  assert.equal(levelBand(41), '41');
  assert.equal(levelBand(120), '41');
  assert.equal(levelBand(121), '121');
  assert.equal(gearGroup(GEAR.find((g) => g.type === 'weapon')), 'weapon');
  assert.equal(gearGroup(GEAR.find((g) => g.slot === 'chest')), 'armor');
  assert.equal(gearGroup(GEAR.find((g) => g.slot === 'ring')), 'trinket');
  assert.equal(gearGroup(GEAR.find((g) => g.slot === 'neck')), 'trinket');
  assert.equal(gearGroup(GEAR.find((g) => g.slot === 'cape')), 'trinket');
  assert.equal(gearGroup(GEAR.find((g) => g.slot === 'shield')), 'armor');
});

test('holes are grouped, and the dashboard lists the ones to open first', () => {
  assert.equal(gapKind('Health is 3× the median of 4 creatures from level 1 to 8.'), 'outlier');
  assert.equal(gapKind('Gate Slime: No unique parts and no whole-gear drops. A kill still leaves bones.'), 'empty');
  assert.equal(gapKind('Lost Beast: Has combat stats, but it is missing from the hunter catalog.'), 'broken');
  const sheet = describeBalance({
    slime: { name: 'Gate Slime', hp: 18, dmg: 2, speed: 1, aggro: 1, gold: [1, 2] },
  });
  const brief = summarizeBalance(sheet);
  assert.equal(brief.total, sheet.gaps.length);
  assert.ok(brief.counts.empty >= 1);
  assert.ok(brief.top.length <= 6);
  assert.ok(brief.top[0].kind === 'outlier' || brief.top[0].kind === 'broken' || brief.top[0].kind === 'empty');
  const html = balanceHome(brief);
  assert.match(html, /Open the balance sheet/);
  assert.match(html, /data-balance=/);
  assert.match(html, /data-bal-section=/);
  assert.match(balanceHome(null), /Reading monsters/);
  assert.match(balanceHome({ error: true }), /could not be read/);
});
