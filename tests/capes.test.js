import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARMOR_SLOTS, SLOT_LABEL, gearById, monsterForgeGroups } from '../src/data/catalog.js';
import { CAPE_GEAR, CAPE_LOOK } from '../src/data/capes.js';
import { buildCapeModel } from '../src/entities/weaponModels.js';
import { Progress } from '../src/systems/progress.js';
import { cleanArmor } from '../server/protocol.js';
import { gearAppearance } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('capes are a slot of their own, forged from monster hides', () => {
  assert.ok(ARMOR_SLOTS.includes('cape'));
  assert.equal(SLOT_LABEL.cape, 'Cape');
  assert.ok(CAPE_GEAR.length >= 6);
  const forged = new Set(monsterForgeGroups().flatMap((g) => g.pieces.map((p) => p.id)));
  for (const c of CAPE_GEAR) {
    const g = gearById(c.id);
    assert.equal(g.slot, 'cape');
    assert.ok(CAPE_LOOK[c.id], `${c.id} has a look`);
    assert.ok(forged.has(c.id), `${c.id} is forged at the monster forge`);
    const model = buildCapeModel(c.id);
    assert.ok(model && model.M, `${c.id} has a model`);
  }
});

test('a worn cape counts for defense and bonus, shows on the hunter and online', () => {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, crafted: { yeticape: true }, armor: {} });
  const before = p.bonusHp;
  p.data.armor.cape = 'yeticape';
  assert.equal(p.bonusHp - before, 100);
  assert.equal(p.armorLook().cape, 'yeticape', 'the look names the cape itself');
  assert.deepEqual(cleanArmor({ cape: 'yeticape' }), { cape: 'yeticape' });
  assert.equal(gearAppearance({ armor: { cape: 'yeticape' } }).armor.cape, 'yeticape');
  assert.match(src('../src/ui/gear.js'), /const LEFT = \['helm', 'neck', 'cape', 'chest', 'arms'\];/);
  assert.match(src('../src/entities/humanoid.js'), /buildCapeModel\(c\.armor\.cape\)/);
});
