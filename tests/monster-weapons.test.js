import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWeaponVoxels, WEAPON_SIZE } from '../src/entities/weaponModels.js';

const MONSTERS = {
  budge: { onesword: 'budgeblade', twosword: 'budgegreatsword', dual: 'budgedual', hammer: 'budgemaul', spear: 'budgespear', staff: 'budgestaff', wand: 'budgewand', shortbow: 'budgeshortbow', longbow: 'budgebow', crossbow: 'budgecrossbow' },
  dusk: { onesword: 'darksword', twosword: 'darkgreatsword', dual: 'darkdual', hammer: 'darkhammer', spear: 'darkspear', staff: 'darkstaff', wand: 'darkwand', shortbow: 'darkshortbow', longbow: 'darkbow', crossbow: 'darkcrossbow', scythe: 'darkscythe' },
  frost: { onesword: 'yetisword', twosword: 'yetigreatsword', dual: 'yetidual', hammer: 'yetihammer', spear: 'yetispear', staff: 'yetistaff', wand: 'yetiwand', shortbow: 'yetishortbow', longbow: 'yetilongbow', crossbow: 'yeticrossbow', scythe: 'yetiscythe' },
  bell: { onesword: 'bellsword', twosword: 'bellgreatsword', dual: 'belldual', hammer: 'bellhammer', spear: 'bellspear', staff: 'bellstaff', wand: 'bellwand', shortbow: 'bellshortbow', longbow: 'bellbow', crossbow: 'bellcrossbow', scythe: 'bellscythe' },
  vark: { onesword: 'varksword', twosword: 'varkgreatsword', dual: 'varkdual', hammer: 'varkhammer', spear: 'varkspear', staff: 'varkstaff', wand: 'varkwand', shortbow: 'varkshortbow', longbow: 'varkbow', crossbow: 'varkcrossbow', scythe: 'varkscythe' },
  morrow: { onesword: 'morrowsword', twosword: 'morrowgreatsword', dual: 'morrowdual', hammer: 'morrowhammer', spear: 'morrowspear', staff: 'morrowstaff', wand: 'morrowwand', shortbow: 'morrowshortbow', longbow: 'morrowbow', crossbow: 'morrowcrossbow', scythe: 'morrowscythe' },
  velth: { onesword: 'velthsword', twosword: 'velthgreatsword', dual: 'velthdual', hammer: 'velthhammer', spear: 'velthspear', staff: 'velthstaff', wand: 'velthwand', shortbow: 'velthshortbow', longbow: 'velthbow', crossbow: 'velthcrossbow', scythe: 'velthscythe' },
  skyr: { onesword: 'skyrsword', twosword: 'skyrgreatsword', dual: 'skyrdual', hammer: 'skyrhammer', spear: 'skyrspear', staff: 'skyrstaff', wand: 'skyrwand', shortbow: 'skyrshortbow', longbow: 'skyrbow', crossbow: 'skyrcrossbow', scythe: 'skyrscythe' },
  quag: { onesword: 'quagsword', twosword: 'quaggreatsword', dual: 'quagdual', hammer: 'quaghammer', spear: 'quagspear', staff: 'quagstaff', wand: 'quagwand', shortbow: 'quagshortbow', longbow: 'quagbow', crossbow: 'quagcrossbow', scythe: 'quagscythe' },
  grim: { onesword: 'grimsword', twosword: 'grimgreatsword', dual: 'grimdual', hammer: 'grimhammer', spear: 'grimspear', staff: 'grimstaff', wand: 'grimwand', shortbow: 'grimshortbow', longbow: 'grimbow', crossbow: 'grimcrossbow', scythe: 'grimscythe' },

  sobek: { onesword: 'sobeksword', twosword: 'sobekgreatsword', dual: 'sobekdual', hammer: 'sobekhammer', spear: 'sobekspear', staff: 'sobekstaff', wand: 'sobekwand', shortbow: 'sobekshortbow', longbow: 'sobekbow', crossbow: 'sobekcrossbow', scythe: 'sobekscythe' },
  volc: { onesword: 'volcsword', twosword: 'volcgreatsword', dual: 'volcdual', hammer: 'volchammer', spear: 'volcspear', staff: 'volcstaff', wand: 'volcwand', shortbow: 'volcshortbow', longbow: 'volcbow', crossbow: 'volccrossbow', scythe: 'volcscythe' },
};

const models = new Map();
function model(kind) {
  if (!models.has(kind)) models.set(kind, buildWeaponVoxels(kind));
  return models.get(kind);
}

/** A cheap shape signature: occupancy of the voxel grid, ignoring colour. */
function signature(m) {
  const { M } = m;
  let filled = 0;
  for (let i = 0; i < M.data.length; i++) if (M.data[i]) filled++;
  return `${M.sx}x${M.sy}x${M.sz}:${filled}`;
}

test('every monster weapon is sculpted, not a recoloured shared shape', () => {
  const types = new Set(Object.values(MONSTERS).flatMap((m) => Object.keys(m)));
  for (const type of types) {
    const kinds = Object.values(MONSTERS).map((m) => m[type]).filter(Boolean);
    const sigs = kinds.map((k) => signature(model(k)));
    assert.equal(new Set(sigs).size, kinds.length, `${type}: ${kinds.join(', ')} share a silhouette`);
  }
});

test('monster weapons stay inside the size envelope the animations expect', () => {
  const limit = { onesword: 1.6, twosword: 2.0, dual: 1.05, hammer: 1.7, spear: 2.45, staff: 2.1, wand: 1.15, crossbow: 1.2, scythe: 1.7 };
  for (const set of Object.values(MONSTERS)) {
    for (const [type, kind] of Object.entries(set)) {
      const { M, oz, size = WEAPON_SIZE } = model(kind);
      if (type === 'shortbow' || type === 'longbow') {
        const half = (M.sy * size) / 2;
        assert.ok(half > 0.4 && half < 0.9, `${kind} bow span ${half.toFixed(2)}`);
        continue;
      }
      const top = (M.sz - oz) * size;
      assert.ok(top < limit[type], `${kind} reaches ${top.toFixed(2)}m`);
      assert.ok(oz * size < 0.65, `${kind} butt ${(oz * size).toFixed(2)}m`);
    }
  }
});

test('monster bows carry a drawable string', () => {
  for (const set of Object.values(MONSTERS)) {
    for (const kind of [set.shortbow, set.longbow]) {
      const s = model(kind).bowString;
      assert.ok(s, `${kind} has a string`);
      assert.ok(s.top[1] > 0.3 && s.bottom[1] < -0.3, `${kind} string spans the limbs`);
      assert.ok(s.top[2] < 0, `${kind} string sits behind the riser`);
    }
  }
});


/** One-handed hammers a boss drops whole. */
const RARE_HAMMERS = ['varkarnhammer', 'gorrimhammer', 'blackrockhammer', 'oramundhammer', 'orsolenhammer', 'vanehammer', 'sigrunnhammer', 'bangbottlehammer', 'paperqueenhammer', 'geodehammer', 'thresholdhammer', 'cantorhammer'];

test('all single-handed hammer catalog entries build valid voxel models', async () => {
  const { GEAR } = await import('../src/data/catalog.js');
  for (const g of GEAR.filter(g => g.wtype === 'hammer')) {
    const v = buildWeaponVoxels(g.held);
    assert.ok(v?.M?.data?.some(Boolean), g.id);
    assert.ok(v.size > 0, g.id);
    assert.equal(g.item.style, 'swordshield', g.id);
    // Varkarn's Fortressbreaker is a rare drop: it is never forged and has no two-handed copy. Nor are the hammers
    // of the Slagmaster and the Dark Dwarf King (src/data/courtDelveGear.js), or the people's in the Starfall Orrery and
    // Castle Sangrave (src/data/grandGear.js).
    if (!g.starter && !g.instance && !RARE_HAMMERS.includes(g.id)) assert.ok(Object.keys(g.recipe).length > 0 && !g.found, g.id);
  }
});


test('monster hammer families coexist with separate recipes and models', async () => {
  const { GEAR } = await import('../src/data/catalog.js');
  for (const g of GEAR.filter(g => g.wtype === 'hammer' && !g.starter && !g.found && g.monster !== 'smith')) {
    const heavy = GEAR.find(x => x.id === `${g.id}_twohand`);
    assert.ok(heavy, g.id);
    assert.equal(heavy.item.style, 'twohand');
    assert.equal(g.item.style, 'swordshield');
    assert.ok(Object.keys(heavy.recipe).length);
    assert.ok(buildWeaponVoxels(heavy.held)?.M?.data?.some(Boolean), heavy.id);
  }
});


test('forge groups hammer variants with their source monster rather than weapon type', async () => {
  const { readFileSync } = await import('node:fs');
  const { GEAR, weapons } = await import('../src/data/catalog.js');
  const ui = readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /Monster (single|two)-handed hammers/);
  assert.match(ui, /const list = weapons\(m\.id\);/);
  for (const g of GEAR.filter(g => g.wtype === 'hammer' && !g.starter && !g.found && g.monster !== 'smith')) {
    const group = weapons(g.monster);
    assert.ok(group.some(x => x.id === g.id), g.id);
    assert.ok(group.some(x => x.id === `${g.id}_twohand`), g.id);
  }
});

// Ignore palette, model scale and preview zoom: compare filled pixels when
// the head and grip are viewed broadside, fitted to the same square.
function hammerOutline({ M }) {
  const pixels = new Set();
  const span = Math.max(M.sx - 2, M.sz - 2);
  for (let v = 0; v < 48; v++) {
    const z = Math.floor(M.sz / 2 + ((v + 0.5) / 48 - 0.5) * span);
    for (let u = 0; u < 48; u++) {
      const x = Math.floor(M.sx / 2 + ((u + 0.5) / 48 - 0.5) * span);
      for (let y = 0; y < M.sy; y++) {
        if (M.has(x, y, z)) {
          pixels.add(48 * v + u);
          break;
        }
      }
    }
  }
  return pixels;
}

function assertDifferentHammers(a, b, label) {
  let shared = 0;
  for (const pixel of a) if (b.has(pixel)) shared++;
  assert.ok(shared / (a.size + b.size - shared) < 0.9, label);
}

test('forge and equipped hammer IDs resolve to distinct one- and two-hand silhouettes', async () => {
  const { GEAR } = await import('../src/data/catalog.js');
  const singles = GEAR.filter(g => g.wtype === 'hammer' && !g.starter && !g.instance);
  const monsters = new Map();
  const metals = [];
  const metalPalettes = new Set();
  for (const single of singles) {
    const heavy = GEAR.find(g => g.wtype === 'twohammer' && g.monster === single.monster && g.metal === single.metal);
    // Some drop a one-handed hammer and no maul: it is only compared with the other monsters' hammers.
    if (!heavy && RARE_HAMMERS.includes(single.id)) {
      const outline = hammerOutline(model(single.held));
      for (const [id, other] of monsters) assertDifferentHammers(outline, other, single.id + ' and ' + id);
      monsters.set(single.id, outline);
      continue;
    }
    assert.ok(heavy, single.id);
    assert.equal(single.held, single.item.held);
    assert.equal(heavy.held, heavy.item.held);
    const singleModel = model(single.held);
    const outline = hammerOutline(singleModel);
    assertDifferentHammers(outline, hammerOutline(model(heavy.held)), single.id);
    if (single.metal) {
      // Each metal is a hammer of its own, not one shape in nine colours, and all are gripped and reach alike.
      const box = singleModel.M.data.map(Boolean).join('');
      const reach = (singleModel.M.sz - singleModel.oz) * singleModel.size;
      for (const other of metals) {
        assert.notEqual(box, other.box, `${single.id} and ${other.id} share a shape`);
        assert.ok(Math.abs(reach - other.reach) < 0.2, `${single.id} reaches ${reach.toFixed(2)} m, ${other.id} ${other.reach.toFixed(2)} m`);
      }
      metals.push({ id: single.id, box, reach });
      const palette = [...new Set(singleModel.M.data)].sort((a,b) => a-b).join(',');
      assert.ok(!metalPalettes.has(palette), single.id);
      metalPalettes.add(palette);
    } else {
      for (const [id, other] of monsters) assertDifferentHammers(outline, other, single.id + ' and ' + id);
      monsters.set(single.id, outline);
    }
  }
  assert.ok(monsters.size >= 15 && metalPalettes.size >= 7);
});
