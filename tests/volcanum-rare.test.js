import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GEAR, GEAR_DROPS, ARMOR_SLOTS, SLOT_LABEL, gearById } from '../src/data/catalog.js';
import { buildWeaponVoxels, buildNecklaceModel } from '../src/entities/weaponModels.js';
import { gearReqs } from '../src/data/gearReq.js';
import { Progress } from '../src/systems/progress.js';
import { xpForLevel } from '../src/data/gathering.js';
import { rosterAppearance } from '../server/content.js';
import { cleanArmor } from '../server/protocol.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('Volcanum drops two rare pieces, one kill in a hundred each, and neither can be forged', () => {
  assert.deepEqual(GEAR_DROPS.volcanum, [{ id: 'volcanumwing', chance: 0.01 }, { id: 'volcanumheart', chance: 0.01 }]);
  for (const id of ['volcanumwing', 'volcanumheart']) {
    const g = gearById(id);
    assert.ok(g, id);
    assert.equal(g.monster, 'volcanum');
    assert.equal(g.found, true, `${id} is found, not forged`);
    assert.deepEqual(g.recipe, {}, `${id} has no recipe`);
  }
  const wing = gearById('volcanumwing');
  assert.equal(wing.type, 'weapon');
  assert.equal(wing.wtype, 'twoaxe');
  assert.equal(wing.item.style, 'twohand');
  assert.ok(wing.item.dmg > gearById('yetikingaxe').item.dmg, 'stronger than the Yeti King axe');
  const heart = gearById('volcanumheart');
  assert.equal(heart.type, 'armor');
  assert.equal(heart.slot, 'neck');
  assert.ok(heart.bonus.hp > 0 && heart.bonus.mana > 0);
  assert.ok(gearReqs(wing).length >= 2 && gearReqs(heart).length >= 2, 'both ask for more than Strength');
});

test('both are custom sculptures: a winged double axe and a heart necklace that can be worn', () => {
  const axe = buildWeaponVoxels('volcanumwing');
  assert.ok(axe?.M?.data?.some(Boolean));
  // Wide wings: the head is far wider than a plain axe, and parts of it glow (molten edges, veins, eyes).
  assert.ok(axe.M.sx > 120, `wings span ${axe.M.sx} voxels`);
  // Glow is bit 25 of each voxel (src/engine/voxel.js).
  const glow = (m) => { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] & (1 << 25)) n++; return n; };
  assert.ok(glow(axe.M) > 500, 'molten edges and lava veins glow');
  for (const worn of [false, true]) {
    const n = buildNecklaceModel('volcanumheart', worn);
    assert.ok(n?.M?.data?.some(Boolean), `necklace (${worn ? 'worn' : 'flat'})`);
    assert.ok(glow(n.M) > 100, 'the heart glows');
  }
  const mod = src('../src/entities/weaponsVolcanum.js');
  for (const part of ['dragon skull', 'membrane', 'claw', 'molten', 'talons', 'chain', 'ember beads']) assert.ok(mod.toLowerCase().includes(part), part);
  assert.match(src('../src/entities/humanoid.js'), /buildNecklaceModel\(c\.armor\.neck, true\)/, 'the hunter wears it');
  assert.match(src('../src/ui/catalog.js'), /slot === 'neck'[\s\S]{0,200}buildNecklaceModel\(spec\.id, false\)/, 'the catalog shows it laid out');
});

test('a Necklace slot: worn for its bonus and defense, shown on the hunter online too', () => {
  assert.ok(ARMOR_SLOTS.includes('neck'));
  assert.equal(SLOT_LABEL.neck, 'Necklace');
  const p = new Progress();
  p.loadRaw({ crafted: { volcanumheart: true }, xp: { defense: xpForLevel(45), spirit: xpForLevel(30) } });
  const before = { def: p.defense, hp: p.bonusHp };
  p.toggleWear('volcanumheart');
  assert.equal(p.worn('volcanumheart'), true);
  assert.equal(p.defense, before.def + 3);
  assert.equal(p.bonusHp, before.hp + 60);
  assert.equal(p.armorLook().neck, 'volcanumheart', 'the look names the necklace itself');
  // Too low a level: it cannot be put on.
  const q = new Progress();
  q.loadRaw({ crafted: { volcanumheart: true } });
  q.toggleWear('volcanumheart');
  assert.equal(q.worn('volcanumheart'), false);
  // World 1 passes it on to other hunters.
  assert.deepEqual(cleanArmor({ neck: 'volcanumheart' }), { neck: 'volcanumheart' });
  const look = rosterAppearance({ chars: [{ name: 'Ann', hunt: { armor: { neck: 'volcanumheart' } } }] }, 'Ann');
  assert.equal(look.armor.neck, 'volcanumheart');
  assert.match(src('../src/ui/gear.js'), /const LEFT = \['helm', 'neck', 'cape', 'chest', 'arms'\];/);
});

test('the World 1 migration only adds the two drops to the gear rewards', () => {
  const before = src('../supabase/migrations/20261201133921_world_reward_yeti_king_axe.sql');
  const after = src('../supabase/migrations/20261202063525_world_reward_volcanum_drops.sql');
  const fn = (s) => s.slice(s.indexOf('create or replace function public.grant_world_reward('));
  assert.equal(fn(after), fn(before).replace("'yetikingaxe'\n", "'yetikingaxe','volcanumwing','volcanumheart'\n"));
  assert.ok(GEAR.filter((g) => g.monster === 'volcanum' && g.found).length === 7);
});


test('Volcanum Wing stays in one piece, including the talons and fangs', () => {
  const { M, ox, oy, oz } = buildWeaponVoxels('volcanumwing');
  // The weapon kit pads the grid with empty cells on all six sides.
  const reach = new Set([M.idx(ox, oy, oz)]);
  const layer = M.sx * M.sy;
  for (const cell of reach) {
    for (const step of [-1, 1, -M.sx, M.sx, -layer, layer]) {
      if (M.data[cell + step]) reach.add(cell + step);
    }
  }
  assert.ok(M.data[M.idx(ox, oy, oz)], 'grip meets hand pivot');
  assert.equal(reach.size, M.data.filter(Boolean).length, 'no floating pieces');
});
