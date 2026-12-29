import { blocksShield } from '../entities/weaponCombat.js';
import { GEAR, gearById, isMountGear, isToolGear, setById } from './catalog.js';
import { levelForXp, xpForLevel } from './gathering.js';
import { reqText, unmetReqs } from './gearReq.js';
import { MAX_UPGRADE } from './preciousMetals.js';

/**
 * The hunters for hire at Gilantre's tavern: one of every class. A hunter pays once and they are theirs for good, to take
 * into an instance through the Group Finder in the places other hunters would have. They earn XP there, gain levels, and
 * fight better in the gear they are given.
 *
 * All of it belongs to the character who hired them, and not to the account: World 1 keeps it in that character's own
 * record (state.hires), so another hunter of the same account finds these five as strangers.
 *
 *   hires: { [id]: { xp, at, gear: { [slot]: { id, up, en, rec } } } }
 *
 * `up` and `en` are the silver or gold upgrade and the enchantment a piece came with, and goes back with. `rec` is true
 * for a piece World 1's own record held before it was lent, which returns there when it is given back.
 *
 * Each is described as the Colosseum's champions are (champions.js: arms, kit, crown, look). `own` is what they come in:
 * from each level, a weapon and a set, plain and a little behind. It fills whatever has not been given to them, and can
 * not be taken off them.
 */
const METALS = [[5, 'iron'], [10, 'steel'], [16, 'mithril'], [22, 'adamite'], [28, 'titanium'], [34, 'platinum'], [42, 'rune'], [50, 'dragonite']];
const forged = (first, kind) => [[1, first], ...METALS.map(([level, metal]) => [level, metal + kind])];
const plate = (first) => [[1, first], ...METALS];
const hide = (first, cut) => [[1, first], [6, `cow${cut}`], [12, `boar${cut}`], [20, `wolf${cut}`], [32, `croc${cut}`], [44, `rex${cut}`], [58, `giant${cut}`]];

export const HIRELINGS = [
  {
    id: 'gunnhild', name: 'Gunnhild', title: 'the Door', cls: 'warrior', wears: 'metal',
    arms: ['onesword', 'twosword', 'twoaxe', 'twohammer', 'hammer', 'spear', 'scythe'], shield: true,
    look: { skin: 1, hair: 3, style: 2, tunic: 2, beard: false },
    kit: ['cleave', 'whirlwind', 'shieldslam', 'execute', 'shieldbash', 'leap', 'bulwark'], crown: 'worldsplitter',
    own: { weapon: forged('coppersword', 'sword'), armor: plate('recruitplate'), shield: plate('copper') },
    line: 'Nothing has come through me yet. Stand behind the shield and tell me when it is over.',
  },
  {
    id: 'merewen', name: 'Merewen', title: 'of the Lamp', cls: 'paladin', wears: 'metal',
    arms: ['hammer', 'twohammer', 'onesword', 'twosword'], shield: true,
    look: { skin: 3, hair: 0, style: 1, tunic: 5, beard: false },
    kit: ['smite', 'crusader', 'judgment', 'consecration', 'holynova', 'layhands', 'faithshield'], crown: 'lightbringer',
    own: { weapon: forged('squirehammer', 'onehammer'), armor: [...plate('squiremail').filter(([level]) => level < 22), [22, 'holyset']], shield: plate('copper') },
    line: 'I mend what I can and hit what I cannot. The lamp is for the way out.',
  },
  {
    id: 'ashdown', name: 'Ashdown', title: 'Farsight', cls: 'ranger', wears: 'leather',
    arms: ['longbow', 'shortbow', 'crossbow'], quiver: true,
    look: { skin: 0, hair: 2, style: 0, tunic: 3, beard: true },
    kit: ['aimedshot', 'multishot', 'poisonvolley', 'snipe', 'plaguearrow', 'markedprey', 'disengage'], crown: 'heartseeker',
    own: { weapon: [[1, 'hunterbow'], [10, 'budgebow'], [18, 'yetilongbow'], [28, 'darkbow'], [40, 'rexbow'], [50, 'volcbow']], armor: hide('noviceleather', 'strider') },
    line: 'Point at the one you want gone first. I will see to it before you have finished pointing.',
  },
  {
    id: 'ottoline', name: 'Ottoline', title: 'Candlewright', cls: 'mage', wears: 'cloth',
    arms: ['staff', 'wand'], book: true,
    look: { skin: 2, hair: 4, style: 2, tunic: 1, beard: false },
    kit: ['fireball', 'chainlightning', 'frostbolt', 'icenova', 'meteor', 'spark', 'blizzard'], crown: 'cataclysm',
    own: { weapon: [[1, 'apprenticewand'], [10, 'budgestaff'], [18, 'bonestaff'], [26, 'darkstaff'], [34, 'sobekstaff'], [46, 'volcstaff']], armor: [[1, 'novicecloth'], [6, 'meadowrobes'], [14, 'highlandrobes'], [26, 'frostfleecerobes'], [40, 'stormfleecerobes'], [56, 'moonfleecerobes'], [72, 'starfleecerobes']] },
    line: 'Fire is only a candle with ambition. Pay me, and do not stand in front.',
  },
  {
    id: 'thornby', name: 'Thornby', title: 'Two Pockets', cls: 'rogue', wears: 'leather',
    arms: ['dagger', 'dual', 'onesword'],
    look: { skin: 4, hair: 0, style: 0, tunic: 0, beard: false },
    kit: ['sinisterstrike', 'eviscerate', 'fanofknives', 'ambush', 'gouge', 'cripplingpoison', 'evasion'], crown: 'deathmark',
    own: { weapon: forged('footpaddagger', 'dagger'), armor: hide('footpad', 'prowler') },
    line: 'You will not see me until it falls over. Then you will see me going through its pockets.',
  },
];
const BY_ID = new Map(HIRELINGS.map((h) => [h.id, h]));
export const hirelingById = (id) => BY_ID.get(String(id || '')) || null;

/** What one costs, once. */
export const HIRE_PRICE = 500;
/** What they can be handed, in the order it is shown. */
export const HIRE_SLOTS = ['weapon', 'helm', 'chest', 'arms', 'legs', 'boots', 'shield', 'book', 'quiver', 'cape', 'neck', 'ring'];
/** Not every hand holds everything. */
const ONLY = { shield: 'shield', book: 'book', quiver: 'quiver' };
export const slotsOf = (spec) => HIRE_SLOTS.filter((s) => !ONLY[s] || spec[ONLY[s]]);

const MOST_LEVEL = 99;
const MOST_XP = xpForLevel(MOST_LEVEL);
const SLOT_ID = /^[a-z0-9_]{1,48}$/;

/** What a save may hold of them. */
export function normalizeHires(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const spec of HIRELINGS) {
    const h = raw[spec.id];
    if (!h || typeof h !== 'object') continue;
    const gear = {};
    for (const slot of slotsOf(spec)) {
      const g = h.gear?.[slot];
      // An item this build does not know is kept: it belongs to somebody.
      if (!g || typeof g.id !== 'string' || !SLOT_ID.test(g.id)) continue;
      gear[slot] = { id: g.id, ...lentWith(g), ...(g.rec === true ? { rec: true } : {}) };
    }
    out[spec.id] = { xp: Math.max(0, Math.min(MOST_XP, Math.round(Number(h.xp)) || 0)), at: Math.max(0, Math.round(Number(h.at)) || 0), gear };
  }
  return out;
}
/** The upgrade and enchantment a piece is lent with. */
export function lentWith(g) {
  const up = Math.max(0, Math.min(MAX_UPGRADE, Math.floor(Number(g?.up)) || 0));
  return { ...(up ? { up } : {}), ...(typeof g?.en === 'string' && SLOT_ID.test(g.en) ? { en: g.en } : {}) };
}

/* ------------------------------------------------ levels ------------------------------------------------ */

export const hireLevel = (record) => levelForXp(Number(record?.xp) || 0);
/** They come at half the level of whoever hires them, so that they are of some use at once. */
export const startLevel = (hunterLevel) => Math.max(1, Math.floor((Number(hunterLevel) || 1) / 2));
export const newHire = (hunterLevel, now = 0) => ({ xp: xpForLevel(startLevel(hunterLevel)), at: now, gear: {} });
/** While behind the hunter who leads them they learn faster: twice as fast five levels behind, and at most four times. */
export const learning = (level, hunterLevel) => 1 + Math.max(0, Math.min(3, ((Number(hunterLevel) || 1) - level) / 5));
/** Their XP after a kill whose share came to `share`. */
export function hireGains(record, share, hunterLevel) {
  const gain = Math.max(0, Math.round((Number(share) || 0) * learning(hireLevel(record), hunterLevel)));
  return { ...record, xp: Math.min(MOST_XP, (Number(record.xp) || 0) + gain) };
}
/** How far they are into their level: { level, into, need, share }. */
export function hireProgress(record) {
  const level = hireLevel(record);
  if (level >= MOST_LEVEL) return { level, into: 0, need: 0, share: 1 };
  const [from, to] = [xpForLevel(level), xpForLevel(level + 1)];
  const into = Math.max(0, (Number(record?.xp) || 0) - from);
  return { level, into, need: to - from, share: Math.min(1, into / Math.max(1, to - from)) };
}

/* ------------------------------------------------- gear ------------------------------------------------- */

/** Every skill of theirs stands at their level, so a piece that asks for Strength 40 asks for level 40. */
export const missing = (gear, level) => unmetReqs(gear, () => level);
const WEARS = { metal: 'metal armor', leather: 'leather', cloth: 'cloth' };
const FITS = { onesword: 'swords', twosword: 'greatswords', twoaxe: 'greataxes', twohammer: 'great hammers', hammer: 'hammers', spear: 'spears', scythe: 'scythes', longbow: 'longbows', shortbow: 'shortbows', crossbow: 'crossbows', staff: 'staves', wand: 'wands', dagger: 'daggers', dual: 'paired blades' };
/** Which slot a piece goes in, or null for what is not worn. */
export const slotFor = (gear) => (gear?.type === 'weapon' && gear.item && !isToolGear(gear) ? 'weapon' : gear?.type === 'armor' && !isMountGear(gear) ? gear.slot : null);

/** Why they will not take a piece, or null when they will. */
export function hireRefuses(spec, gear, level) {
  const slot = slotFor(gear);
  if (!slot || !slotsOf(spec).includes(slot)) return `${spec.name} has no use for that.`;
  if (slot === 'weapon' && !spec.arms.includes(gear.wtype)) return `${spec.name} fights with ${spec.arms.map((a) => FITS[a]).join(', ')}.`;
  const tier = setById(gear.set)?.tier;
  if (tier && ['helm', 'chest', 'arms', 'legs', 'boots'].includes(slot) && tier !== spec.wears) return `${spec.name} wears ${WEARS[spec.wears]}.`;
  const short = missing(gear, level);
  return short.length ? `${spec.name} is level ${level}. That asks for ${reqText(gear, short)}.` : null;
}

const upTo = (ladder, level) => ladder.reduce((best, [from, id]) => (level >= from ? id : best), ladder[0][1]);
const PIECES = new Map();
const pieceOf = (set, slot) => {
  if (!PIECES.size) for (const g of GEAR) if (g.type === 'armor' && g.set) PIECES.set(`${g.set}:${g.slot}`, g.id);
  return PIECES.get(`${set}:${slot}`) || null;
};
/** What they come in at a level: { weapon, armor }. */
export function ownGear(spec, level) {
  const set = upTo(spec.own.armor, level);
  const armor = {};
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots']) { const id = pieceOf(set, slot); if (id) armor[slot] = id; }
  if (spec.own.shield) armor.shield = pieceOf(upTo(spec.own.shield, level), 'shield');
  if (spec.quiver) armor.quiver = 'quiver';
  return { weapon: upTo(spec.own.weapon, level), armor };
}
/** What they fight in: what they were given, and their own things where they were given nothing. { weapon, armor, upgrades, lent } */
export function hireWorn(spec, record) {
  const level = hireLevel(record);
  const own = ownGear(spec, level);
  const out = { weapon: own.weapon, armor: { ...own.armor }, upgrades: {}, lent: {} };
  for (const [slot, g] of Object.entries(record?.gear || {})) {
    const piece = gearById(g.id);
    // What asks for more than they have (the guild master may have raised it since) stays in their pack.
    if (!piece || missing(piece, level).length) continue;
    if (slot === 'weapon') out.weapon = g.id; else out.armor[slot] = g.id;
    out.lent[slot] = g.id;
    if (g.up) out.upgrades[g.id] = g.up;
  }
  if (blocksShield(gearById(out.weapon)?.item)) delete out.armor.shield;
  return out;
}
/** ...and how that looks: { held, armor } with each piece by the set it is of, as a hunter's own report has it. */
export function hireLooks(spec, record) {
  const { weapon, armor } = hireWorn(spec, record);
  const sets = {};
  for (const [slot, id] of Object.entries(armor)) {
    if (slot === 'ring') continue;
    sets[slot] = ['neck', 'cape', 'quiver'].includes(slot) ? id : gearById(id)?.set;
  }
  return { held: gearById(weapon)?.item?.held || 'blade', armor: sets };
}

/* ------------------------------------------------ the tavern ------------------------------------------------ */

/**
 * The tavern in Gilantre, inside the west gate on the north side of the road, its door to the south. `reach` is how near
 * its middle World 1 hires them out.
 */
export const TAVERN = { x: 414.1, z: 134.4, rot: 0, name: 'The Fourth Chair', keeper: 'Peg Marrable', reach: 11 };
/** Where they stand along the back wall, from its middle, in metres (+z is to the door). */
export const HIRE_SPOTS = { gunnhild: { x: -0.75, z: -2.35 }, merewen: { x: 0.65, z: -2.35 }, ashdown: { x: 2.05, z: -2.35 }, ottoline: { x: 3.45, z: -2.35 }, thornby: { x: 4.8, z: -2.1 } };
