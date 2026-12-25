/**
 * Leatherworking: hides and skins become leather, and leather becomes light armor for rangers and rogues.
 *
 *   hunt a beast   ->  its hide     (a monster part: src/data/catalog.js DROPS; the cows of src/data/cows.js come first)
 *   tan the hide   ->  leather      (the Leatherworking menu, Tan)
 *   leather, metal plates (src/data/plates.js)  ->  light armor (the Leatherworking menu, Craft; the Strider and Prowler
 *                      blueprints are learned from the Leatherman Trainer)
 *
 * Seven leathers, each with two blueprints: the Strider set for rangers and the Prowler set for rogues. The light armor
 * made from monster parts is stitched at the same bench and needs no blueprint, only leather and metal plates beside
 * the parts (lightRecipe below; src/data/catalog.js marks those pieces `light`). Everything here is plain data, shared
 * by the game, World 1 and the tests. It imports nothing from the catalog or the goods table, which are built from it.
 */
import { plateFor } from './plates.js';


/** Hides one piece of leather takes. */
export const HIDES_PER_LEATHER = 2;

/**
 * The hides, in level order. `hide` is the monster part (src/data/catalog.js MATERIALS), `level` the Leatherworking
 * level that tans it, `xp` what tanning one leather pays and `req` the Agility its armor asks for. `look` colours the
 * leather and everything made of it: `main` and `lo` the leather, `trim` its edges and straps, `metal` its buckles,
 * `accent` the lining, and `glow` a light in the seams where the beast had one.
 */
export const HIDES = Object.fromEntries([
  {
    id: 'cow', word: 'Cowhide', level: 1, hide: 'cowhide', xp: 25, price: 8, req: 1,
    look: { main: 0x9a6236, lo: 0x6b4022, trim: 0xd8b98a, metal: 0xb9a06a, accent: 0xefe4d0 },
    from: 'Cows', where: 'graze the farm country: Longacre and Eastleas first, then Hayfield and the farms of Hollin Fields and Marrow Downs',
    about: 'Plain brown leather off the farm cows. Every leatherworker starts with it.',
  },
  {
    id: 'boar', word: 'Boarhide', level: 10, hide: 'boarhide', xp: 48, price: 14, req: 6,
    look: { main: 0x6e4a34, lo: 0x452b1e, trim: 0xb98a5a, metal: 0x8e9298, accent: 0xd8cdb8 },
    from: 'Thorn Boars', where: 'root about the meadows round Oakhollow, Harefield, Northleas and Goldmead',
    about: 'Thick, bristly leather. It creaks until it knows you.',
  },
  {
    id: 'wolf', word: 'Wolfhide', level: 22, hide: 'wolfpelt', xp: 134, price: 24, req: 14,
    look: { main: 0x5b5e66, lo: 0x363940, trim: 0xc9c2b4, metal: 0xaeb6c2, accent: 0x7d7a78 },
    from: 'Timberfang Wolves', where: 'hunt the Northern Forest and the Silverrun woods',
    about: 'Grey leather with a little of the winter coat left at the edges.',
  },
  {
    id: 'croc', word: 'Crochide', level: 36, hide: 'crochide', xp: 170, price: 44, req: 26,
    look: { main: 0x5f6e3a, lo: 0x3a4623, trim: 0xc8b070, metal: 0xc79a4a, accent: 0xd9cfa2 },
    from: 'Oasis Crocodiles', where: 'lie in the pool of the Oasis',
    about: 'Olive leather tiled in square scales. Water rolls off it and does not come back.',
  },
  {
    id: 'rex', word: 'Rexhide', level: 50, hide: 'rexhide', xp: 430, price: 76, req: 38,
    look: { main: 0x43613a, lo: 0x283d24, trim: 0xa83c2c, metal: 0xe8dcc0, accent: 0xc9a56a },
    from: 'Tyrant Rexes', where: 'rule the Southmead jungle',
    about: 'Green leather raked with red, as thick as a thumb and somehow still soft.',
  },
  {
    id: 'giant', word: 'Gianthide', level: 68, hide: 'gianthide', xp: 800, price: 130, req: 52,
    look: { main: 0x8a5f44, lo: 0x573626, trim: 0x3f7f86, metal: 0xc87a3a, accent: 0xe3cda6 },
    from: 'The cyclopes', where: 'hold the Titan\'s Fold under Oneye Mesa',
    about: 'Leather cut from one flank, wide enough to sleep a family. It has no seams to find.',
  },
  {
    id: 'hell', word: 'Hellhide', level: 85, hide: 'hellhide', xp: 1440, price: 210, req: 68, glow: true,
    look: { main: 0x5c1a18, lo: 0x330d0e, trim: 0x1b1618, metal: 0x3a3438, accent: 0xff7a2a },
    from: 'The demons', where: 'walk the Hellmaw under Casindora\'s ash country',
    about: 'Dark red leather with embers in its seams. It is warm to wear and never catches.',
  },
].map((h) => [h.id, h]));
export const HIDE_LIST = Object.values(HIDES);

export const leatherId = (id) => `${id}_leather`;
export const LEATHER_IDS = HIDE_LIST.map((h) => leatherId(h.id));

/** Every leather, for the goods table (src/data/gathering.js GOODS). */
export function leatherGoods() {
  return Object.fromEntries(HIDE_LIST.map((h) => [leatherId(h.id), {
    id: leatherId(h.id), name: `${h.word} leather`, desc: `${h.about} Craft it into armor at the Leatherworking menu.`, price: h.price, kind: 'leather',
  }]));
}

/** The menu's tanning recipes: what one go uses and makes, in the shape of the weaving recipes (src/data/weaving.js). */
export const TANS = Object.fromEntries(HIDE_LIST.map((h) => [h.id, {
  id: h.id, kind: 'tan', skill: 'leatherworking', name: `${h.word} leather`, get level() { return h.level; }, get xp() { return h.xp; },
  goods: {}, parts: { [h.hide]: HIDES_PER_LEATHER }, out: leatherId(h.id), n: 1,
}]));
export const TAN_LIST = Object.values(TANS);

/* ------------------------------------------------------------------ */
/* Blueprints and armor                                                */
/* ------------------------------------------------------------------ */

/** The two cuts every leather is worked into. */
export const CUTS = {
  strider: { id: 'strider', name: 'Strider', cls: 'ranger', role: 'Ranger', about: 'Cut for a bow: an open shoulder, a high collar and a hood that keeps the sun off the arrow.' },
  prowler: { id: 'prowler', name: 'Prowler', cls: 'rogue', role: 'Rogue', about: 'Cut for close work: laced tight, belted twice, with a cowl and soft soles.' },
};
export const CUT_LIST = Object.values(CUTS);

export const blueprintId = (hide, cut) => `${hide}_${cut}`;
export const leatherSetId = (hide, cut) => `${hide}${cut}`;

/** What the Leatherman Trainer teaches: one blueprint a leather for each cut. It opens at the level of its leather. */
export const BLUEPRINTS = HIDE_LIST.flatMap((h) => CUT_LIST.map((c) => ({
  id: blueprintId(h.id, c.id), hide: h.id, cut: c.id, kind: c.cls, skill: 'leatherworking', name: `${h.word} ${c.name}`, leather: leatherId(h.id),
  get level() { return h.level; },
  desc: `Five pieces in ${h.word.toLowerCase()} leather and ${plateFor(h.level).replace('_', ' ')} for a ${c.cls}. ${c.about}`,
})));
export const blueprintById = (id) => BLUEPRINTS.find((b) => b.id === id) || null;
/** Gold the trainer asks for a blueprint. Each leather has two, so one costs less than a weaver's pattern. */
export const blueprintGold = (b) => 12 + 3 * b.level * b.level;

/** The gear source of everything leatherworked: not a monster and not the smith. */
export const TANNER = 'tanner';
/** Whether a piece of gear is made by leatherworking. */
export const isLeatherGear = (g) => !!g?.pattern && g.monster === TANNER;
/** Whether a piece is light armor made from monster parts: a ranger's or rogue's set, made by leatherworking too. */
export const isLightArmor = (g) => !!g?.light;
/** Everything the leatherworker's bench makes. */
export const isLeatherwork = (g) => isLeatherGear(g) || isLightArmor(g);
/** Leatherworking experience for making a piece: worth a little more than the leather in it. */
export const craftLeatherXp = (unitXp, n) => Math.round(unitXp * n * 1.25);

/**
 * Defense by slot (helm, chest, arms, legs, boots) and the full set bonus of each cut, by hide. No set in the game gives
 * more than +10% ranged damage, and World 1 measures an honest hit by that (server/damageCheck.js), so the better
 * Strider sets add critical chance instead of going past it.
 */
const WORTH = {
  cow: { def: [0, 1, 0, 1, 0], strider: { stamina: 8, ranged: 0.02 }, prowler: { stamina: 8, crit: 0.02 } },
  boar: { def: [1, 1, 0, 1, 1], strider: { stamina: 14, ranged: 0.03 }, prowler: { stamina: 14, crit: 0.03 } },
  wolf: { def: [1, 2, 1, 2, 1], strider: { stamina: 24, ranged: 0.05, crit: 0.01 }, prowler: { stamina: 24, crit: 0.05 } },
  croc: { def: [2, 4, 2, 3, 2], strider: { stamina: 38, ranged: 0.06, crit: 0.03 }, prowler: { stamina: 38, crit: 0.08 } },
  rex: { def: [3, 7, 3, 5, 3], strider: { stamina: 56, ranged: 0.08, crit: 0.05 }, prowler: { stamina: 56, crit: 0.11 } },
  giant: { def: [5, 9, 5, 7, 5], strider: { stamina: 78, ranged: 0.09, crit: 0.07 }, prowler: { stamina: 78, crit: 0.15 } },
  hell: { def: [6, 10, 6, 8, 6], strider: { stamina: 100, ranged: 0.1, crit: 0.1 }, prowler: { stamina: 100, crit: 0.185 } },
};
const DEF_AT = { helm: 0, chest: 1, arms: 2, legs: 3, boots: 4 };

/**
 * Leatherworking levels above the blueprint's own at which each piece can be made, the leather it takes, and the metal
 * plates. Boots and gloves take none, so a new leatherworker can start with nothing but hides.
 */
const PIECES = [
  ['boots', { strider: ['boots', 'Boots'], prowler: ['treads', 'Treads'] }, 0, 2, 0],
  ['arms', { strider: ['bracers', 'Bracers'], prowler: ['gloves', 'Gloves'] }, 1, 2, 0],
  ['helm', { strider: ['hood', 'Hood'], prowler: ['cowl', 'Cowl'] }, 2, 3, 1],
  ['legs', { strider: ['leggings', 'Leggings'], prowler: ['breeches', 'Breeches'] }, 4, 4, 1],
  ['chest', { strider: ['jerkin', 'Jerkin'], prowler: ['vest', 'Vest'] }, 6, 5, 2],
];

/** Leather a piece of light monster armor takes, by slot, and the plates in place of the bars it would take at the forge. */
const LIGHT_LEATHER = { helm: 1, chest: 3, arms: 1, legs: 2, boots: 1 };
const LIGHT_PLATES = { helm: 2, chest: 3, arms: 1, legs: 2, boots: 1 };
/** Levels a leather sits below the armor it goes into, so a hunter who can make the piece has long since tanned its leather. */
const LIGHT_EASE = 5;
const lightHide = (level) => HIDE_LIST.reduce((top, h) => (h.level <= Math.max(1, level - LIGHT_EASE) && h.level >= top.level ? h : top), HIDE_LIST[0]);

/** What a piece of light monster armor takes beside its parts, by the level it is made at (`setLevel`: its set's lowest). */
export function lightRecipe(g, setLevel) {
  return { [leatherId(lightHide(setLevel).id)]: LIGHT_LEATHER[g.slot] || 1, [plateFor(g.reqSmith)]: LIGHT_PLATES[g.slot] || 1 };
}
/** Leatherworking experience for a piece of light monster armor: the leather in it, plus as much again for the fitting. */
export const lightXp = (g, setLevel) => craftLeatherXp(lightHide(setLevel).xp, (LIGHT_LEATHER[g.slot] || 1) * 2);

const CHEST_DESC = {
  cowstrider: 'A brown jerkin laced up the front, a pale hide collar and one shoulder left bare of padding for the draw.',
  cowprowler: 'A close brown vest crossed by two belts, with more pockets on the inside than the outside.',
  boarstrider: 'Dark jerkin with a ridge of boar bristle along the shoulders and a pair of tusks for a clasp.',
  boarprowler: 'Dark vest strapped at the ribs, a tusk hung at each side of the collar. It does not rattle.',
  wolfstrider: 'Grey jerkin under a deep ruff of winter fur, laced in pale sinew.',
  wolfprowler: 'Grey vest with a wolf\'s ruff at the back of the neck and steel studs down the ribs.',
  crocstrider: 'Olive jerkin tiled in square scales, edged in brass, with a row of back scutes over the shoulders.',
  crocprowler: 'Olive vest, scales laid smooth to the front so nothing catches on the way past.',
  rexstrider: 'Green jerkin raked in red with a line of dark scutes down the back and rex teeth for toggles.',
  rexprowler: 'Green vest slashed in red, two long teeth crossed at the breastbone.',
  giantstrider: 'A jerkin from one unbroken piece of giant\'s hide, bound in copper and painted with teal war marks.',
  giantprowler: 'Heavy hide pared thin, copper rings at every strap and a teal hand print over the heart.',
  hellstrider: 'Dark red jerkin with embers in its stitching and a black horn standing at each shoulder.',
  hellprowler: 'Dark red vest, black at the edges, with a slow coal glowing under every strap.',
};
const HELM_DESC = {
  cowstrider: 'A brown hood with a stitched peak that keeps the sun off a long shot.',
  cowprowler: 'A brown cowl with a kerchief to pull up over the nose.',
  boarstrider: 'A dark hood with a crest of stiff bristle and a small tusk at each temple.',
  boarprowler: 'A dark cowl and half mask. The bristles down the back lie flat until you are angry.',
  wolfstrider: 'A grey hood with the wolf\'s ears still up. They do help.',
  wolfprowler: 'A grey cowl with a fur nape and a mask cut like a muzzle.',
  crocstrider: 'An olive hood with a scute ridge over the crown and brass at the brow.',
  crocprowler: 'An olive cowl and a scaled mask that shows only the eyes. Crocodiles manage with less.',
  rexstrider: 'A green hood striped red, with a brow of blunt teeth.',
  rexprowler: 'A green cowl with a toothed half mask. People step aside without knowing why.',
  giantstrider: 'A heavy hood ringed in copper, one great eye painted on the brow.',
  giantprowler: 'A pared-down cowl with a copper-edged mask and an eye painted on the back, to keep them guessing.',
  hellstrider: 'A dark red hood with two short black horns and an ember at the brow.',
  hellprowler: 'A dark red cowl and a black mask. Something glows behind it when you breathe out.',
};
const SMALL_DESC = {
  strider: {
    arms: (w) => `A long ${w} bracer on the bow arm, a short glove on the other for the string.`,
    legs: (w) => `${w.charAt(0).toUpperCase()}${w.slice(1)} leggings with a strapped knee, made to kneel in.`,
    boots: (w) => `Tall ${w} boots, buckled to the shin, for a whole day's walking.`,
  },
  prowler: {
    arms: (w) => `Fitted ${w} gloves, thin at the fingertips and padded at the knuckle.`,
    legs: (w) => `Close ${w} breeches with a sheath stitched to each thigh.`,
    boots: (w) => `Split-toed ${w} treads with soles that say nothing.`,
  },
};

function pieces(h, c) {
  const set = leatherSetId(h.id, c.id);
  const low = h.word.toLowerCase();
  return PIECES.map(([slot, names, up, n, plates]) => {
    const [key, label] = names[c.id];
    return {
      id: `${set}${key}`, type: 'armor', slot, name: `${h.word} ${c.name} ${label}`, monster: TANNER, pattern: blueprintId(h.id, c.id), set,
      def: WORTH[h.id].def[DEF_AT[slot]],
      ...(h.req > 1 ? { reqAgility: h.req } : {}),
      reqSmith: Math.min(99, h.level + up),
      forgeXp: craftLeatherXp(h.xp, n),
      desc: slot === 'chest' ? CHEST_DESC[set] : slot === 'helm' ? HELM_DESC[set] : SMALL_DESC[c.id][slot](low),
      recipe: { [leatherId(h.id)]: n, ...(plates ? { [plateFor(h.level)]: plates } : {}) },
    };
  });
}

/** Every piece made at the Leatherworking menu, in blueprint order. Pushed onto GEAR by src/data/catalog.js. */
export const LEATHER_GEAR = BLUEPRINTS.flatMap((b) => pieces(HIDES[b.hide], CUTS[b.cut]));
export const leatherOf = (blueprint) => LEATHER_GEAR.filter((g) => g.pattern === blueprint);

const pctOf = (n) => Math.round(n * 1000) / 10;
/** The leather sets, for the catalog's SETS table. */
export const LEATHER_SETS = BLUEPRINTS.map((b) => {
  const s = WORTH[b.hide][b.cut];
  const c = CUTS[b.cut];
  const perks = [`+${s.stamina} max stamina`, s.ranged && `+${pctOf(s.ranged)}% ranged damage`, s.crit && `+${pctOf(s.crit)}% critical chance`].filter(Boolean);
  const set = leatherSetId(b.hide, b.cut);
  return {
    id: set, name: `${HIDES[b.hide].word} ${c.name}`, role: c.role, stats: s, hide: b.hide, cut: b.cut,
    bonus: `Full set: ${perks.slice(0, -1).join(', ')} and ${perks.at(-1)}.`,
    blurb: `${CHEST_DESC[set]} Worn with ${HELM_DESC[set].charAt(0).toLowerCase()}${HELM_DESC[set].slice(1)} Tanned and stitched, not forged. A ${c.cls}'s set.`,
  };
});

/** What each Leatherworking level opens, from the tables as they stand (the guild master may have moved them). */
export function leatherUnlocks() {
  return HIDE_LIST.map((h) => [h.level, `${h.word} leather, Strider and Prowler sets`]).sort((a, b) => a[0] - b[0]);
}

/** The best leather a Leatherworking level can tan. */
export function topLeather(level) {
  let top = HIDE_LIST[0];
  for (const h of HIDE_LIST) if (h.level <= level && h.level >= top.level) top = h;
  return top;
}
