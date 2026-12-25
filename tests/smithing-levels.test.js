import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GEAR, MONSTER_SMITH, SMITH_SPREAD, forgeable, gearById, monsterForgeGroups } from '../src/data/catalog.js';
import { METALS } from '../src/data/metals.js';
import { GEAR_FIELDS, GEAR_REQ_FIELDS, sanitizeStatOverrides } from '../supabase/functions/_shared/statBounds.js';
import { applyStatOverrides, clearStatOverrides } from '../src/data/statOverrides.js';
import { Progress } from '../src/systems/progress.js';
import { xpForLevel } from '../src/data/gathering.js';
import { madeAtForge } from '../src/data/bowyer.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function smith(level) {
  const pr = new Progress();
  pr.data.xp = { ...(pr.data.xp || {}), smithing: xpForLevel(level) };
  assert.equal(pr.level('smithing'), level);
  return pr;
}

test('every weapon and piece of armor the forge makes has a Smithing level from 1 to 99', () => {
  const made = GEAR.filter(forgeable);
  assert.ok(made.length > 350, String(made.length));
  for (const g of made) {
    assert.ok(Number.isInteger(g.reqSmith) && g.reqSmith >= 1 && g.reqSmith <= 99, `${g.id}: ${g.reqSmith}`);
  }
  // Every monster's forge gear, every armor slot and weapon kind included.
  for (const { monster, pieces } of monsterForgeGroups()) for (const g of pieces) assert.ok(g.reqSmith >= 1, `${monster.id} ${g.id}`);
});

test('metal gear keeps its metal\'s levels; a monster\'s gear starts at its base and its best pieces need more', () => {
  for (const m of METALS) for (const g of GEAR.filter((x) => x.monster === 'smith' && x.metal === m.id)) assert.ok(g.reqSmith >= m.smith, g.id);
  for (const [monster, base] of Object.entries(MONSTER_SMITH)) {
    const levels = GEAR.filter((g) => g.monster === monster && forgeable(g)).map((g) => g.reqSmith);
    if (!levels.length) continue;
    assert.ok(Math.min(...levels) >= base && Math.max(...levels) <= Math.min(99, base + SMITH_SPREAD), `${monster}: ${Math.min(...levels)}..${Math.max(...levels)}`);
  }
  // Harder monsters need more Smithing: the tiger before the yeti before Varkarn.
  assert.ok(MONSTER_SMITH.tiger < MONSTER_SMITH.snowyeti && MONSTER_SMITH.snowyeti < MONSTER_SMITH.varkarn);
});

test('a hunter sees a forge piece only at its Smithing level, or once they have made it', () => {
  const g = GEAR.find((x) => forgeable(x) && madeAtForge(x) && x.reqSmith === 30);
  assert.ok(g);
  assert.equal(smith(29).smithKnown(g), false);
  assert.equal(smith(30).smithKnown(g), true);
  const made = smith(1);
  made.data.crafted[g.id] = true;
  assert.equal(made.smithKnown(g), true, 'a piece already made always shows');
  // Drops and starter kit are not forged, so Smithing never hides them.
  for (const d of GEAR.filter((x) => x.found).slice(0, 10)) assert.equal(smith(1).smithKnown(d), true, d.id);
  // And forging still checks the level.
  assert.equal(smith(29).craftLock(g), 'smith:30');
});

test('more pieces appear as Smithing rises', () => {
  // Bows are made by fletching and clothes by weaving, so Smithing alone opens every other forgeable piece.
  const atForge = (g) => forgeable(g) && madeAtForge(g);
  const seen = (lvl) => GEAR.filter(atForge).filter((g) => smith(lvl).smithKnown(g)).length;
  const counts = [1, 15, 30, 50, 70, 90, 99].map(seen);
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] > counts[i - 1], counts.join(' '));
  assert.equal(counts[counts.length - 1], GEAR.filter(atForge).length, 'everything at 99');
});

test('the guild master can set any forge piece\'s Smithing level, and clearing it restores the default', () => {
  assert.ok(GEAR_FIELDS.reqSmith);
  assert.equal(GEAR_FIELDS.reqSmith.min, 1);
  assert.equal(GEAR_FIELDS.reqSmith.max, 99);
  // Smithing is a forge level, not a requirement to wear the piece.
  assert.equal(GEAR_REQ_FIELDS.some((f) => f.field === 'reqSmith'), false);
  assert.deepEqual(sanitizeStatOverrides({ gear: { budgesword: { reqSmith: 150 } } }).gear.budgesword, { reqSmith: 99 });
  assert.deepEqual(sanitizeStatOverrides({ gear: { budgesword: { reqSmith: 0 } } }).gear.budgesword, { reqSmith: 1 });

  const g = GEAR.find((x) => forgeable(x) && x.monster === 'budgedragon');
  const built = g.reqSmith;
  try {
    applyStatOverrides({ gear: { [g.id]: { reqSmith: 55 } } });
    assert.equal(gearById(g.id).reqSmith, 55);
    assert.equal(smith(54).smithKnown(g), false);
    assert.equal(smith(55).smithKnown(g), true);
    // A custom default works the same; an override wins over it.
    applyStatOverrides({ defaults: { gear: { [g.id]: { reqSmith: 40 } } } });
    assert.equal(gearById(g.id).reqSmith, 40);
    applyStatOverrides({ gear: { [g.id]: { reqSmith: 12 } }, defaults: { gear: { [g.id]: { reqSmith: 40 } } } });
    assert.equal(gearById(g.id).reqSmith, 12);
    // A drop has no forge level, so none is invented.
    const drop = GEAR.find((x) => x.found);
    applyStatOverrides({ gear: { [drop.id]: { reqSmith: 20 } } });
    assert.equal(gearById(drop.id).reqSmith, drop.reqSmith);
  } finally {
    clearStatOverrides();
  }
  assert.equal(gearById(g.id).reqSmith, built);
});

test('the forge and the catalog hide what Smithing cannot make yet, and the ledger edits the level', () => {
  const forge = src('../src/ui/forge.js');
  assert.match(forge, /pr\.smithKnown\((p\.)?g\)/);
  assert.match(forge, /Next at Smithing/);
  const catalog = src('../src/ui/catalog.js');
  assert.match(catalog, /pr\.smithKnown\(g\)/);
  const ledger = src('../src/admin/balance.js');
  assert.match(ledger, /'reqSmith', fields\.reqSmith/);
  // The ledger names the craft that makes the piece (Smithing, Leatherworking, Weaving) beside its level.
  assert.match(ledger, /CRAFTS\.smithing\)\[0\]\} \$\{smithOf\(c\)\}/);
  assert.match(ledger, /smithing: \['Smithing', 'the forge'\]/);
});
