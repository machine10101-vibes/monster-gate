import test from 'node:test';
import assert from 'node:assert/strict';
import { GEAR, WEAPON_ORDER, WEAPON_LABEL, CLASS_STARTER_WEAPON, starterHeld } from '../src/data/catalog.js';
import { METALS, DAGGER_DAMAGE } from '../src/data/metals.js';
import { buildWeaponVoxels, HIP_WEAPONS, WEAPON_SIZE, gripRoll } from '../src/entities/weaponModels.js';
import { MONSTER_DAGGERS } from '../src/entities/daggers.js';
import { weaponFamily, blocksShield } from '../src/entities/weaponCombat.js';
import { GREAT_WEAPONS } from '../src/data/greatGear.js';
import { GRAND_TYPES } from '../src/data/grandBosses.js';

/** Every monster line with a dagger: the dagger's id and the monster whose parts it is made of. */
const LINES = {
  orcdagger: 'orcscout', budgedagger: 'budgedragon', darkdagger: 'darksycledragon', yetidagger: 'snowyeti', volcdagger: 'volcanum',
  varkdagger: 'varkarn', morrowdagger: 'morrowgaunt', belldagger: 'bellwarden', velthdagger: 'velthra', skyrdagger: 'skyrend',
  quagdagger: 'quagmaw', grimdagger: 'grimthresh', sobekdagger: 'sobekar', cycdagger: 'cyclopsking', magmadagger: 'magmalord', sphinxdagger: 'greatsphinx', helldagger: 'pittyrant',
  tidedagger: 'tidecrab', stingdagger: 'midnightsting', wyrmdagger: 'sunwyrm', larderdagger: 'larderthing', granddagger: 'grandiose', tigerdagger: 'tiger', raptordagger: 'raptor',
  piratedagger: 'pirate', curseddagger: 'cursedpirate', sandwormdagger: 'sandworm', scorpiondagger: 'scorpion',
  demondagger: 'demonknight', wardendagger: 'keepwarden', rexdagger: 'trex', holydagger: 'holyknight',
};

/** Daggers a boss drops whole: outside the forged lines, with stats and a model of their own. */
const RARE_DAGGERS = ['sobekarfang', 'vaeldagger', 'gorrimdagger', 'malgrathdagger', 'malzagothdagger', 'ankharetdagger', 'ilvanedagger', 'serethadagger', 'thornedagger', 'marrowdagger', 'lupharrdagger', 'brinebackdagger', 'squibdagger', 'ringmasterdagger', 'paperqueendagger', 'candledagger', 'peachdagger', 'veildagger'];
/** The twenty of Castle Hollowmere and the Loomdeep, forged or dropped whole. Those bosses have no weapon for one hand but this. */
const GREAT_DAGGERS = GREAT_WEAPONS.filter((w) => w.wtype === 'dagger').map((w) => w.id);
const DAGGERS = GEAR.filter((g) => g.wtype === 'dagger' && !g.instance);
const byId = (id) => GEAR.find((g) => g.id === id);
const lineWeapon = (monster, wtype) => GEAR.find((g) => g.monster === monster && g.wtype === wtype && !g.found);

const models = new Map();
function model(kind) {
  if (!models.has(kind)) models.set(kind, buildWeaponVoxels(kind));
  return models.get(kind);
}

/** The filled cells of a model, without their colours. */
function shape(m) {
  const { M } = m;
  const cells = [];
  for (let i = 0; i < M.data.length; i++) if (M.data[i]) cells.push(i);
  return `${M.sx}x${M.sy}x${M.sz}:${cells.join(',')}`;
}

test('the dagger is a weapon type of its own, listed beside the one-handed sword', () => {
  assert.equal(WEAPON_LABEL.dagger, 'Dagger');
  assert.equal(WEAPON_ORDER.indexOf('dagger'), WEAPON_ORDER.indexOf('onesword') + 1);
  assert.equal(new Set(DAGGERS.map((g) => g.id)).size, DAGGERS.length);
  assert.equal(DAGGERS.length, METALS.length + Object.keys(LINES).length + 1 + RARE_DAGGERS.length + GREAT_DAGGERS.length);
  assert.equal(GREAT_DAGGERS.length, 20);
});

test('every metal has exactly one dagger, forged of fewer bars than its sword', () => {
  for (const m of METALS) {
    const made = DAGGERS.filter((g) => g.id.startsWith(m.id) && g.monster === 'smith');
    assert.equal(made.length, 1, `${m.id} daggers: ${made.map((g) => g.id).join(', ')}`);
    const dagger = made[0];
    const sword = byId(`${m.id}sword`);
    assert.equal(dagger.id, `${m.id}dagger`);
    assert.equal(dagger.name, `${m.name} Dagger`);
    assert.equal(dagger.item.dmg, Math.round(sword.item.dmg * DAGGER_DAMAGE));
    assert.ok(dagger.recipe[m.barId] >= 1 && dagger.recipe[m.barId] < sword.recipe[m.barId], `${dagger.id} bars`);
    assert.equal(dagger.reqSmith, sword.reqSmith, `${dagger.id} Smithing`);
    assert.equal(dagger.reqLevel, sword.reqLevel, `${dagger.id} level`);
  }
});

test('every monster line has exactly one dagger, obtained the way its one-handed hammer is', () => {
  assert.deepEqual([...MONSTER_DAGGERS].sort(), Object.keys(LINES).sort());
  for (const [id, monster] of Object.entries(LINES)) {
    const made = DAGGERS.filter((g) => g.monster === monster && !RARE_DAGGERS.includes(g.id));
    assert.equal(made.length, 1, `${monster} daggers: ${made.map((g) => g.id).join(', ')}`);
    const dagger = made[0];
    const hammer = lineWeapon(monster, 'hammer');
    assert.equal(dagger.id, id);
    assert.ok(hammer, `${monster} has a one-handed hammer`);
    assert.equal(dagger.reqSmith, hammer.reqSmith, `${id} Smithing`);
    assert.equal(dagger.reqLevel, hammer.reqLevel, `${id} level`);
    assert.equal(!!dagger.found, !!hammer.found, `${id} is made, as ${hammer.id} is`);
    const cost = (g) => Object.values(g.recipe).reduce((a, b) => a + b, 0);
    assert.ok(cost(dagger) > 0 && cost(dagger) <= cost(hammer), `${id} costs ${cost(dagger)}, ${hammer.id} ${cost(hammer)}`);
    assert.ok(dagger.name && dagger.name.length > 3, `${id} is named`);
    assert.ok(dagger.desc && dagger.desc.length > 20, `${id} is described`);
  }
  assert.equal(new Set(DAGGERS.map((g) => g.name)).size, DAGGERS.length, 'no two daggers share a name');
});

test('every dagger is one-handed, quick, and lighter than its line\'s sword', () => {
  for (const dagger of DAGGERS) {
    const { item } = dagger;
    assert.equal(item.kind, 'melee', dagger.id);
    assert.equal(item.style, 'swordshield', dagger.id);
    assert.deepEqual([item.reach, item.arc, item.dur, item.hit, item.stam, item.knock], [2.0, 1.6, 0.3, 0.11, 5, 2], dagger.id);
    assert.deepEqual(dagger.stats.find(([k]) => k === 'Style'), ['Style', 'One-Handed'], dagger.id);
    const sword = GREAT_DAGGERS.includes(dagger.id) ? byId(dagger.id.replace(/dagger$/, 'sword')) : dagger.monster === 'smith' ? byId(dagger.id.replace(/dagger$/, 'sword')) : lineWeapon(dagger.monster, 'onesword');
    // Lines with no one-handed sword are measured against their one-handed hammer; a captain's stiletto, whose
    // owner has nothing forged, against the sabre the same captain drops, and Malgrath's, who drops nothing else,
    // against the captain's sabre too. Of the grand instances' bosses, those who carry a dagger carry no sword or
    // hammer with it: theirs are measured against Ser Aldric's. A boss of the two great instances against the
    // two-handed sword of the same boss.
    const heavier = sword || GEAR.find((g) => g.monster === dagger.monster && g.wtype === 'hammer') || GEAR.find((g) => g.monster === dagger.monster && g.wtype === 'onesword') || (dagger.id === 'malgrathdagger' && byId('vaelsaber')) || (GRAND_TYPES.includes(dagger.monster) && byId('vanehammer'));
    assert.ok(heavier, `${dagger.id} has a sword or hammer to compare with`);
    assert.ok(item.dmg < heavier.item.dmg, `${dagger.id} ${item.dmg} against ${heavier.id} ${heavier.item.dmg}`);
    assert.ok(item.reach < heavier.item.reach && item.dur < heavier.item.dur, `${dagger.id} is shorter and quicker than ${heavier.id}`);
  }
});

test('every dagger has a model of its own, about half a sword long', () => {
  const metres = (m, voxels) => voxels * (m.size ?? WEAPON_SIZE);
  const swordTop = metres(model('ironsword'), model('ironsword').M.sz - model('ironsword').oz);
  for (const dagger of DAGGERS) {
    const m = model(dagger.held);
    assert.ok(m && m.M, `${dagger.id} has a model (${dagger.held})`);
    let filled = 0;
    for (let i = 0; i < m.M.data.length; i++) if (m.M.data[i]) filled++;
    assert.ok(filled > 400, `${dagger.id} is sculpted (${filled} voxels)`);
    const top = metres(m, m.M.sz - m.oz);
    assert.ok(top > swordTop * 0.38 && top < swordTop * 0.66, `${dagger.id} reaches ${top.toFixed(2)}m, a sword ${swordTop.toFixed(2)}m`);
    assert.ok(metres(m, m.oz) < 0.3, `${dagger.id} butt ${metres(m, m.oz).toFixed(2)}m`);
    assert.equal(dagger.item.icon, dagger.held, `${dagger.id} takes its icon from its model`);
  }
});

test('every metal and part-crafted dagger is connected to the hand, including its smallest details', () => {
  const parts = MONSTER_DAGGERS.filter(id => Object.keys(byId(id).recipe).some(key => !key.endsWith('_bar')));
  for (const id of [...METALS.map(m => m.id + 'dagger'), ...parts]) {
    const { M, ox, oy, oz } = model(id);
    const grip = M.idx(ox, oy, oz);
    assert.ok(M.data[grip], id + ' grip');
    // The weapon kit leaves a one-cell empty border around each model.
    const layer = M.sx * M.sy;
    const offsets = [-1, 1, -M.sx, M.sx, -layer, layer];
    const connected = new Set([grip]);
    for (const cell of connected) {
      for (const step of offsets) if (M.data[cell + step]) connected.add(cell + step);
    }
    assert.equal(connected.size, M.data.filter(Boolean).length, id + ' has detached voxels');
  }
});

test('metal and monster daggers have distinct silhouettes', () => {
  const ids = [...METALS.map(m => m.id + 'dagger'), ...Object.keys(LINES)];
  const shapes = new Map();
  for (const id of ids) {
    const s = shape(model(byId(id).held));
    assert.ok(!shapes.has(s), `${id} is the same shape as ${shapes.get(s)}`);
    shapes.set(s, id);
  }
  // Compare occupied cells relative to the grip, ignoring palette differences.
  const cellsOf = (id) => {
    const m = model(byId(id).held);
    const set = new Set();
    const { M } = m;
    for (let z = 0; z < M.sz; z++) for (let y = 0; y < M.sy; y++) for (let x = 0; x < M.sx; x++) if (M.has(x, y, z)) set.add(`${x - m.ox},${y - m.oy},${z - m.oz}`);
    return set;
  };
  const cells = new Map(ids.map((id) => [id, cellsOf(id)]));
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const a = cells.get(ids[i]);
      const b = cells.get(ids[j]);
      let both = 0;
      for (const k of a) if (b.has(k)) both++;
      const overlap = both / (a.size + b.size - both);
      assert.ok(overlap < 0.8, `${ids[i]} and ${ids[j]} share ${(overlap * 100).toFixed(0)}% of their cells`);
    }
});

test('the Rogue starts with a dagger of their own', () => {
  assert.equal(CLASS_STARTER_WEAPON.rogue, 'footpaddagger');
  const starter = byId('footpaddagger');
  assert.ok(starter && starter.wtype === 'dagger' && starter.found && starter.starter, 'a starter dagger, issued and not forged');
  assert.equal(starterHeld('rogue'), starter.held);
  assert.ok(model(starterHeld('rogue')), 'the starter dagger has a model');
  assert.ok(starter.item.dmg < byId('copperdagger').item.dmg, 'weaker than the first forged dagger');
});

test('a dagger fights as a one-handed blade and leaves the off hand free', () => {
  for (const dagger of DAGGERS) {
    assert.equal(weaponFamily(dagger.item, dagger.held), 'sword', dagger.id);
    assert.equal(weaponFamily({ kind: 'melee' }, dagger.held), 'sword', `${dagger.id} by its held name alone`);
    assert.equal(blocksShield(dagger.item), false, dagger.id);
    assert.ok(HIP_WEAPONS.has(dagger.held), `${dagger.id} hangs at the hip`);
    assert.equal(gripRoll(dagger.held), gripRoll('ironsword'), `${dagger.id} is held on its edge`);
  }
});
