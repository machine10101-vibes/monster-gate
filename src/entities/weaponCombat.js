/** Weapon handling profiles shared by player animation, grip posing and audio. */
import { RELIC_GEAR } from '../data/instanceRelics.js';
import { comboStyle } from './attackCombos.js';
import { METALS } from '../data/metals.js';
import { LEGEND_SWORD_IDS } from '../data/legendSwords.js';
import { GREAT_GREATSWORDS } from '../data/greatGear.js';

const has = (value, pattern) => pattern.test(String(value || '').toLowerCase());
const ONE_HANDED_HAMMERS = new Set([
  ...RELIC_GEAR.filter(g => g.wtype === 'hammer').map(g => g.id),
  'squirehammer',
  'budgemaul', 'darkhammer', 'yetihammer', 'volchammer', 'grandhammer', 'varkhammer', 'morrowhammer', 'bellhammer', 'velthhammer', 'skyrhammer', 'grimhammer', 'sobekhammer', 'cychammer', 'magmahammer', 'varkarnhammer', 'quaghammer', 'rexhammer', 'holyhammer',
  'tigerhammer', 'raptorhammer', 'piratehammer', 'cursedhammer',
  'sandwormhammer', 'scorpionhammer', 'orcwarhammer', 'demonhammer', 'wardenhammer',
  'gorrimhammer', 'blackrockhammer', 'hellhammer', 'sphinxhammer',
  'oramundhammer', 'orsolenhammer', 'vanehammer', 'tidehammer', 'stinghammer', 'wyrmhammer', 'larderhammer', 'sigrunnhammer', 'bangbottlehammer', 'paperqueenhammer', 'geodehammer', 'thresholdhammer', 'cantorhammer',
  ...METALS.map((metal) => `${metal.id}onehammer`),
]);

/** Greatswords named for themselves or for their boss, so their kind cannot be read from the name. */
const NAMED_GREATSWORDS = new Set([...LEGEND_SWORD_IDS, ...GREAT_GREATSWORDS, 'cisternkey', 'sextonspade']);

export function weaponFamily(item = {}, heldKind = item.held || '') {
  const held = String(heldKind || item.held || item.id || '').toLowerCase();
  if (NAMED_GREATSWORDS.has(held)) return 'heavy';
  const style = String(item.style || '').toLowerCase();
  if (has(held, /crossbow|gun/) || style === 'crossbow') return 'crossbow';
  if (has(held, /bow/) || style.includes('bow')) return 'bow';
  if (style === 'staff' || has(held, /staff/)) return 'staff';
  // A book, but not the trophies of the storybook.
  if (has(held, /wand|tome|(^|[^y])book/)) return 'magic';
  if (has(held, /scythe/)) return 'scythe';
  if (has(held, /spear|pike|lance|glaive/)) return 'spear';
  if (/dual|claws/.test(held) || style === 'dual') return 'dual';
  if (style === 'twohand' || held === 'volcanumwing' || held === 'bellwardenclaw') return 'heavy';
  // A pickaxe is a one-handed tool (its gear is sword-and-shield); "axe" in its name must not make it a two-handed axe.
  if (has(held, /pick/)) return 'hammer';
  if (has(held, /hammer|maul/) && (style === 'swordshield' || ONE_HANDED_HAMMERS.has(held))) return 'hammer';
  if (has(held, /hammer|maul|greatsword|cleaver|axe/) || style === 'twohand') return 'heavy';
  if (style === 'swordshield' || has(held, /sword|blade|dagger|cutlass|saber/)) return 'sword';
  if (item.kind === 'ranged') return 'magic';
  return item.kind === 'throw' ? 'throw' : 'tool';
}

/**
 * A two-handed axe or hammer (not a pickaxe or a one-handed hammer): 'axe', 'hammer' or null. Both are carried
 * in one hand by the middle of the haft (hunterArms.js carryAxe) and worked with two.
 */
export function haftCarry(heldKind) {
  if (/pick/.test(heldKind || '') || weaponFamily({ kind: 'melee' }, heldKind) !== 'heavy') return null;
  const style = comboStyle({}, heldKind);
  return style === 'axe' || style === 'hammer' ? style : null;
}

/**
 * A shield needs a free off hand. Anything held in two hands (greatswords, axes, hammers, spears,
 * scythes, staves, bows, crossbows) or in both (dual blades, claws) rules one out; a one-handed
 * weapon, a wand, a tool or an empty hand leaves it free.
 */
export function blocksShield(item) {
  if (!item || item.kind === 'none') return false;
  // The item's declared style is authoritative: sword-and-shield gear is one-handed whatever its name.
  if (item.style === 'swordshield') return false;
  const family = weaponFamily(item, item.held || item.id || '');
  return family === 'dual' || isTwoHandedFamily(family);
}

export function isTwoHandedFamily(family) {
  return ['heavy', 'spear', 'scythe', 'bow', 'crossbow', 'staff'].includes(family);
}

/**
 * Whether a melee swing from `pos` facing `f` (unit), with `reach` and the weapon's arc (`around`: a full circle),
 * lands on monster `m`. The local hunter's contact frame (Player.doAttackHit) and another hunter's figure
 * (src/net/remoteFx.js, for the hit sound) use the same test.
 */
export function swingReaches(m, pos, f, it, reach, around = false) {
  if (!m || m.dead || (m.hover || 0) > 2.5) return false;
  const dx = m.x - pos.x;
  const dz = m.z - pos.z;
  const d = Math.hypot(dx, dz);
  if (d > reach + m.radius) return false;
  const dot = (dx * f.x + dz * f.z) / (d || 1);
  return !(!around && dot < Math.cos(it.arc / 2) && d > m.radius + 0.4);
}
