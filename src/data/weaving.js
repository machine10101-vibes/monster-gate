/**
 * Weaving: wool and fur become cloth and cured fur, and those become clothes.
 *
 *   shear a sheep  ->  fleece      (SHEEP: one breed per tier, kept by World 1 like any gathering node)
 *   spin a fleece  ->  wool        (the Weaving menu, Spin)
 *   weave the wool ->  cloth       (the Weaving menu, Weave)
 *   monster pelts + wool -> fur    (the Weaving menu, Weave)
 *   cloth or fur   ->  clothes     (the Weaving menu, Tailor; the pattern is learned from the Weaving Trainer)
 *   cloth + monster parts -> a monster's cloth set (the same tab; no pattern)
 *
 * Six cloths make robes and a cape each for mages; five furs make a cape, a hat and gloves for anyone. Everything
 * here is plain data, shared by the game, World 1 and the tests. It imports nothing from the catalog or the goods
 * table, which are built from it.
 */

/** Goods one step uses and makes. */
export const WOOL_PER_FLEECE = 1;
export const WOOL_PER_CLOTH = 2;
export const PELTS_PER_FUR = 2;
export const WOOL_PER_FUR = 1;

/** Seconds one clip of the shears takes at Weaving 1. */
export const SHEAR_SWING = 2.2;

/**
 * The breeds, in level order. `base` is the chance one clip brings the fleece away at the breed's own level, `respawn`
 * the seconds a shorn sheep takes to grow back. `xp` is what the fleece pays; spinning and weaving it pay in
 * proportion (spinXp, weaveXp). `look` colours the sheep, its fleece, its wool and its cloth.
 */
export const SHEEP = Object.fromEntries([
  {
    id: 'meadow', name: 'Meadow sheep', word: 'Meadow', level: 1, xp: 7, base: 0.62, respawn: 14, price: 2,
    look: { wool: 0xf1ead9, woolLo: 0xd6cbb2, face: 0x3b332d, leg: 0x2e2823, horn: 0, cloth: 0xe7dcc0, clothLo: 0xcbbd9b, trim: 0x6f9f4c },
    where: 'the Eastleas pasture east of Oakhollow, and Longacre',
    wool: 'Soft cream wool off the pasture flocks. Every weaver starts with it.',
  },
  {
    id: 'highland', name: 'Highland sheep', word: 'Highland', level: 15, xp: 11, base: 0.58, respawn: 18, price: 5,
    look: { wool: 0xb98352, woolLo: 0x8f5f38, face: 0xe6d8bd, leg: 0xcdbb98, horn: 0x8b7a5e, cloth: 0xa8683f, clothLo: 0x804a2b, trim: 0x4f7a5c },
    where: 'the Silverrun Reach and Elderwood',
    wool: 'Long russet wool that sheds the rain. It dyes itself in the heather.',
  },
  {
    id: 'frostfleece', name: 'Frostfleece sheep', word: 'Frostfleece', level: 30, xp: 18, base: 0.54, respawn: 22, price: 9,
    look: { wool: 0xdcecfa, woolLo: 0xa9c8e6, face: 0x5a6f8c, leg: 0x47586f, horn: 0x9fd4ff, cloth: 0xcfe4f6, clothLo: 0x9dbfdf, trim: 0x4f8fd0 },
    where: 'the snowfields of Snowfall',
    wool: 'White wool with frost still caught in it. It is warm all the same.',
  },
  {
    id: 'stormfleece', name: 'Stormfleece sheep', word: 'Stormfleece', level: 50, xp: 35, base: 0.5, respawn: 28, price: 16, glow: true,
    look: { wool: 0x66718a, woolLo: 0x454e63, face: 0x23283a, leg: 0x1c2030, horn: 0xffd84a, cloth: 0x4b5670, clothLo: 0x343d53, trim: 0xffd84a },
    where: 'the cliffs of Seawind Leas',
    wool: 'Slate wool that crackles when it is combed. Mind the last spark.',
  },
  {
    id: 'moonfleece', name: 'Moonfleece sheep', word: 'Moonfleece', level: 70, xp: 68, base: 0.46, respawn: 34, price: 28, glow: true,
    look: { wool: 0xd6ccf4, woolLo: 0xa899d6, face: 0x4a3d74, leg: 0x392f5c, horn: 0xe9e2ff, cloth: 0xb9a9e8, clothLo: 0x8d7cc4, trim: 0xf0eaff },
    where: 'the glades of Silverleaf',
    wool: 'Pale violet wool that keeps a little of the moon in it.',
  },
  {
    id: 'starfleece', name: 'Starfleece sheep', word: 'Starfleece', level: 85, xp: 117, base: 0.42, respawn: 40, price: 44, glow: true,
    look: { wool: 0x2f376e, woolLo: 0x1f2550, face: 0xe8d9a0, leg: 0xcdb878, horn: 0xffe08a, cloth: 0x28306a, clothLo: 0x1a2049, trim: 0xffe08a },
    where: 'the heights of Glimmerfrost and Greystone Summit',
    wool: 'Midnight wool set with points of light. No two fleeces show the same sky.',
  },
].map((s) => [s.id, s]));
export const SHEEP_LIST = Object.values(SHEEP);

export const fleeceId = (breed) => `${breed}_fleece`;
export const woolId = (breed) => `${breed}_wool`;
export const clothId = (breed) => `${breed}_cloth`;
export const FLEECE_IDS = SHEEP_LIST.map((s) => fleeceId(s.id));
export const WOOL_IDS = SHEEP_LIST.map((s) => woolId(s.id));
export const CLOTH_IDS = SHEEP_LIST.map((s) => clothId(s.id));

const half = (n) => Math.round(n * 2) / 2;
/** Weaving experience for spinning one fleece, and for weaving one bolt of cloth. */
export const spinXp = (sheep) => half((sheep?.xp || 0) * 0.5);
export const weaveXp = (sheep) => half((sheep?.xp || 0) * 1.5);

/** What a hunter without shears is told, by their own screen and by World 1. */
export const NEED_SHEARS = 'You need shears before you can shear that. Wilhelmina Weftwood, the Weaving Trainer in Oakhollow, has a pair for you.';

/** Chance that one clip of the shears brings the fleece away. */
export function shearChance(sheep, level) {
  const t = Math.min(1, Math.max(0, level - sheep.level) / 45);
  return Math.min(0.95, sheep.base + (0.92 - sheep.base) * t);
}

/** Seconds one clip takes: a practised hand is quicker. */
export function shearSwingTime(level) {
  return Math.max(1.25, SHEAR_SWING - (level - 1) * 0.012);
}

/**
 * The furs. `pelt` is the monster part (src/data/catalog.js MATERIALS) and `wool` the thread it is backed with.
 */
export const FURS = Object.fromEntries([
  { id: 'tiger', word: 'Tiger', level: 10, pelt: 'tigerskin', wool: 'meadow', xp: 85, price: 14, look: { main: 0xd9782a, lo: 0x2a1a12, tip: 0xf6e6cc, lining: 0x8a4a1e } },
  { id: 'wolf', word: 'Wolf', level: 20, pelt: 'wolfpelt', wool: 'highland', xp: 125, price: 22, look: { main: 0x7d7a78, lo: 0x4e4b4c, tip: 0xd8d3ca, lining: 0x5a3f2c } },
  { id: 'bear', word: 'Bear', level: 28, pelt: 'bearpelt', wool: 'highland', xp: 165, price: 30, look: { main: 0x6a4327, lo: 0x412716, tip: 0xa8754a, lining: 0x7a2f24 } },
  { id: 'rime', word: 'Rime', level: 38, pelt: 'rimefur', wool: 'frostfleece', xp: 230, price: 42, look: { main: 0xe6f1fb, lo: 0xa8c6e4, tip: 0xffffff, lining: 0x3f6ea8 } },
  { id: 'colossus', word: 'Colossus', level: 80, pelt: 'colossusfur', wool: 'moonfleece', xp: 1000, price: 160, look: { main: 0x7a3a26, lo: 0x451c14, tip: 0xd9a35a, lining: 0xb8923a } },
].map((f) => [f.id, f]));
export const FUR_LIST = Object.values(FURS);
export const furId = (id) => `${id}_fur`;
export const FUR_IDS = FUR_LIST.map((f) => furId(f.id));

/** Every weaving good, for the goods table (src/data/gathering.js GOODS). */
export function weavingGoods() {
  const out = {};
  const add = (id, name, desc, price) => { out[id] = { id, name, desc, price, kind: 'textile' }; };
  for (const s of SHEEP_LIST) add(fleeceId(s.id), `${s.word} fleece`, `Shorn from a ${s.name.toLowerCase()}. Spin it into wool at the Weaving menu.`, s.price);
  for (const s of SHEEP_LIST) add(woolId(s.id), `${s.word} wool`, `${s.wool} ${WOOL_PER_CLOTH === 2 ? 'Two skeins' : WOOL_PER_CLOTH} weave one bolt of cloth.`, Math.round(s.price * 1.5));
  for (const s of SHEEP_LIST) add(clothId(s.id), `${s.word} cloth`, `A bolt woven from ${s.word.toLowerCase()} wool. Tailor it into robes, hats, gloves and capes.`, s.price * 4);
  for (const f of FUR_LIST) add(furId(f.id), `${f.word} fur`, `${f.word} pelts cured soft and backed with wool. Tailor it into a cape, a hat or gloves.`, f.price);
  return out;
}

/** The menu's recipes: what one go uses and makes. `parts` are monster parts, `goods` are goods. */
export const SPINS = Object.fromEntries(SHEEP_LIST.map((s) => [s.id, {
  id: s.id, kind: 'spin', name: `${s.word} wool`, get level() { return s.level; }, get xp() { return spinXp(s); },
  goods: { [fleeceId(s.id)]: 1 }, parts: {}, out: woolId(s.id), n: WOOL_PER_FLEECE,
}]));
export const WEAVES = {
  ...Object.fromEntries(SHEEP_LIST.map((s) => [s.id, {
    id: s.id, kind: 'cloth', name: `${s.word} cloth`, get level() { return s.level; }, get xp() { return weaveXp(s); },
    goods: { [woolId(s.id)]: WOOL_PER_CLOTH }, parts: {}, out: clothId(s.id), n: 1,
  }])),
  ...Object.fromEntries(FUR_LIST.map((f) => [f.id, {
    id: f.id, kind: 'fur', name: `${f.word} fur`, get level() { return f.level; }, get xp() { return f.xp; },
    goods: { [woolId(f.wool)]: WOOL_PER_FUR }, parts: { [f.pelt]: PELTS_PER_FUR }, out: furId(f.id), n: 1,
  }])),
};
export const WEAVE_LIST = Object.values(WEAVES).sort((a, b) => a.level - b.level);

/* ------------------------------------------------------------------ */
/* Patterns and clothes                                                */
/* ------------------------------------------------------------------ */

/**
 * What the Weaving Trainer teaches: one pattern a cloth (a robe set and its cape) and one a fur (cape, hat, gloves).
 * A pattern opens at the level of its cloth or fur.
 */
export const PATTERNS = [
  ...SHEEP_LIST.map((s) => ({ id: s.id, kind: 'cloth', name: `${s.word} robes`, cloth: clothId(s.id), get level() { return s.level; }, desc: `Hat, robe, gloves, trousers, slippers and a cape in ${s.word.toLowerCase()} cloth.` })),
  ...FUR_LIST.map((f) => ({ id: f.id, kind: 'fur', name: `${f.word} furs`, cloth: furId(f.id), get level() { return f.level; }, desc: `Cape, hat and gloves in ${f.word.toLowerCase()} fur.` })),
].sort((a, b) => a.level - b.level);
export const patternById = (id) => PATTERNS.find((p) => p.id === id) || null;
/** Gold the trainer asks for a pattern: the same curve as the Enchanting Trainer's lessons. */
export const patternGold = (p) => 15 + 4 * p.level * p.level;

/** The gear source of everything tailored: not a monster and not the smith. */
export const WEAVER = 'weaver';
/** Whether a piece of gear is made by weaving. */
export const isWovenGear = (g) => !!g?.pattern && g.monster === WEAVER;
/** Weaving experience for tailoring a piece: worth a little more than the cloth in it. */
export const tailorXp = (unitXp, n) => Math.round(unitXp * n * 1.25);

/**
 * The cloth sets made from monster parts, worn by mages, are sewn at the loom too and need no pattern: beside their
 * parts they take cloth where a forged piece takes bars (src/data/catalog.js marks those pieces `tailored`).
 */
export const isMonsterCloth = (g) => !!g?.tailored;
/** Everything the Weaving menu's Tailor tab makes. */
export const isLoomwork = (g) => isWovenGear(g) || isMonsterCloth(g);
/** Bolts of cloth a piece of a monster's cloth set takes, by slot. */
const ROBE_CLOTH = { helm: 1, chest: 3, arms: 1, legs: 2, boots: 1, book: 1 };
/** Levels a cloth sits below the robes it goes into, so a hunter who can sew the piece has long since woven its cloth. */
const ROBE_EASE = 5;
const robeSheep = (level) => SHEEP_LIST.reduce((top, s) => (s.level <= Math.max(1, level - ROBE_EASE) && s.level >= top.level ? s : top), SHEEP_LIST[0]);
/** What a piece of a monster's cloth set takes beside its parts, by the level it is made at (`setLevel`: its set's lowest). */
export const robeRecipe = (g, setLevel) => ({ [clothId(robeSheep(setLevel).id)]: ROBE_CLOTH[g.slot] || 1 });
/** Weaving experience for such a piece: the cloth in it, plus as much again for the fitting. */
export const robeXp = (g, setLevel) => tailorXp(weaveXp(robeSheep(setLevel)), (ROBE_CLOTH[g.slot] || 1) * 2);

export const wovenSetId = (breed) => `${breed}robes`;
export const furSetId = (fur) => `${fur}furs`;

/** Bonuses of the robe sets, by breed. `reqSpirit` is the Spirit level the pieces ask for. */
const ROBES = {
  meadow: { req: 1, def: [0, 1, 0, 1, 0], set: { mana: 10, spell: 0.03 }, cape: [0, { mana: 5 }] },
  highland: { req: 10, def: [1, 2, 0, 1, 0], set: { mana: 18, spell: 0.05 }, cape: [1, { mana: 8, spell: 0.01 }] },
  frostfleece: { req: 20, def: [1, 3, 1, 2, 1], set: { mana: 32, spell: 0.09 }, cape: [1, { mana: 12, spell: 0.02 }] },
  stormfleece: { req: 35, def: [2, 5, 1, 3, 1], set: { mana: 56, spell: 0.15 }, cape: [2, { mana: 18, spell: 0.035 }] },
  moonfleece: { req: 50, def: [3, 7, 2, 4, 2], set: { mana: 84, spell: 0.21 }, cape: [3, { mana: 26, spell: 0.055 }] },
  starfleece: { req: 65, def: [5, 9, 4, 6, 4], set: { mana: 112, spell: 0.28 }, cape: [4, { mana: 36, spell: 0.08 }] },
};

const HAT_DESC = {
  meadow: 'A wide-brimmed felt hat with a green band and a point that will not stay up.',
  highland: 'A tall russet hat, its brim turned up on one side and a sprig of heather in the band.',
  frostfleece: 'A pale pointed hat rimed at the brim, with a snowflake pinned to the band.',
  stormfleece: 'A slate hat with a crooked point. A thread of lightning runs round the band.',
  moonfleece: 'A violet hat, its long point curling like a crescent, a moon on the band.',
  starfleece: 'A midnight hat pricked with stars. They are in the right places for tonight.',
};
const ROBE_DESC = {
  meadow: 'A plain robe of cream wool, belted and trimmed in meadow green. The first a mage weaves.',
  highland: 'A heavy russet robe with a green sash. It turns wind and most opinions.',
  frostfleece: 'A white robe with a deep blue yoke. The hem leaves frost where it brushes.',
  stormfleece: 'A slate robe seamed in yellow. The hairs on your arm stand up inside it.',
  moonfleece: 'A violet robe trimmed in silver light. It is brightest when the moon is full.',
  starfleece: 'A robe cut from the night, edged in gold, with constellations that turn as you walk.',
};

/** Weaving levels above the pattern's own at which each piece can be made, and the cloth it takes. */
const ROBE_CUT = [
  ['boots', 'slippers', 'Slippers', 0, 2],
  ['arms', 'gloves', 'Gloves', 1, 2],
  ['helm', 'hat', 'Hat', 2, 3],
  ['legs', 'trousers', 'Trousers', 4, 4],
  ['chest', 'robe', 'Robe', 6, 5],
  ['cape', 'cloak', 'Cloak', 8, 4],
];
const DEF_AT = { helm: 0, chest: 1, arms: 2, legs: 3, boots: 4 };

function robePieces(s) {
  const r = ROBES[s.id];
  const word = s.word;
  const low = word.toLowerCase();
  return ROBE_CUT.map(([slot, key, label, up, n]) => ({
    id: `${s.id}${key}`, type: 'armor', slot, name: `${word} ${label}`, monster: WEAVER, pattern: s.id,
    ...(slot === 'cape' ? { def: r.cape[0], bonus: r.cape[1] } : { set: wovenSetId(s.id), def: r.def[DEF_AT[slot]] }),
    ...(r.req > 1 ? { reqSpirit: r.req } : {}),
    reqSmith: Math.min(99, s.level + up),
    forgeXp: tailorXp(weaveXp(s), n),
    desc: slot === 'helm' ? HAT_DESC[s.id]
      : slot === 'chest' ? ROBE_DESC[s.id]
        : slot === 'arms' ? `Fitted gloves of ${low} cloth under wide cuffs, thin enough to feel a spell through.`
          : slot === 'legs' ? `Loose trousers of ${low} cloth, tied at the knee.`
            : slot === 'boots' ? `Soft ${low} slippers with turned-up toes.`
              : `A long cloak of ${low} cloth, hooded at the collar and clasped at the throat.`,
    recipe: { [clothId(s.id)]: n },
  }));
}

/** Fur clothes suit any class: health, stamina and a little of what the beast was good at. */
const FUR_CUT = {
  tiger: { req: 5, cape: [1, { hp: 20, stamina: 8 }], hat: [1, { stamina: 5 }], gloves: [0, { melee: 0.01 }] },
  wolf: { req: 12, cape: [1, { hp: 30, stamina: 10 }], hat: [1, { hp: 10, stamina: 5 }], gloves: [1, { ranged: 0.02 }] },
  bear: { req: 18, cape: [2, { hp: 60, stamina: 6 }], hat: [2, { hp: 20 }], gloves: [1, { melee: 0.02 }] },
  rime: { req: 30, cape: [3, { hp: 80, stamina: 14 }], hat: [2, { hp: 40, stamina: 6 }], gloves: [2, { crit: 0.02 }] },
  colossus: { req: 60, cape: [5, { hp: 150, stamina: 20, melee: 0.07 }], hat: [5, { hp: 70, stamina: 10 }], gloves: [4, { melee: 0.05 }] },
};
const FUR_DESC = {
  tiger: ['A striped cape with the pale belly fur left on the collar.', 'A round striped hat with the ears left up.', 'Striped mitts with pale cuffs. The pads are still on the palms.'],
  wolf: ['A grey cape with a deep ruff. It smells of rain and long roads.', 'A grey hat with ear flaps, tied up or down.', 'Grey gloves cut short at the fingers, for a bowstring.'],
  bear: ['A brown cape as heavy as a sleeping cub, lined in red.', 'A tall brown hat, thick enough to nap on.', 'Broad brown mitts. Everything you hit in them feels it.'],
  rime: ['A white cape rimed blue at the hem. Snow slides off it and apologises.', 'A white hat with long flaps, frosted at the brim.', 'White gloves lined in blue. Your hands stay steady in any cold.'],
  colossus: ['Mammoth fur, dark as old iron and banded in gold thread. It is a wall you wear.', 'A great shaggy hat with a gold band. Doorways are a consideration.', 'Shaggy gauntlets cuffed in gold thread. They close slowly and stay closed.'],
};

function furPieces(f) {
  const c = FUR_CUT[f.id];
  const [capeDesc, hatDesc, gloveDesc] = FUR_DESC[f.id];
  const piece = (slot, key, label, [def, bonus], up, n, desc) => ({
    id: `${f.id}fur${key}`, type: 'armor', slot, name: `${f.word}-Fur ${label}`, monster: WEAVER, pattern: f.id,
    ...(slot === 'cape' ? {} : { set: furSetId(f.id) }),
    def, bonus, reqDefense: c.req, reqSmith: Math.min(99, f.level + up), forgeXp: tailorXp(f.xp, n), desc,
    recipe: { [furId(f.id)]: n },
  });
  return [
    piece('arms', 'gloves', 'Gloves', c.gloves, 0, 1, gloveDesc),
    piece('helm', 'hat', 'Hat', c.hat, 2, 2, hatDesc),
    piece('cape', 'cape', 'Cape', c.cape, 4, 4, capeDesc),
  ];
}

/** Every piece tailored at the Weaving menu, in pattern order. Pushed onto GEAR by src/data/catalog.js. */
export const WOVEN_GEAR = PATTERNS.flatMap((p) => (p.kind === 'cloth' ? robePieces(SHEEP[p.id]) : furPieces(FURS[p.id])));
export const wovenOf = (patternId) => WOVEN_GEAR.filter((g) => g.pattern === patternId);

const pctOf = (n) => Math.round(n * 100);
/** The robe sets, for the catalog's SETS table. */
export const WOVEN_SETS = SHEEP_LIST.map((s) => {
  const b = ROBES[s.id].set;
  return { id: wovenSetId(s.id), name: `${s.word} Robes`, stats: b, bonus: `Full set: +${b.mana} max mana and +${pctOf(b.spell)}% spell damage.`, blurb: `${ROBE_DESC[s.id]} Worn with ${HAT_DESC[s.id].charAt(0).toLowerCase()}${HAT_DESC[s.id].slice(1)} Woven, not forged. The mage set of the ${s.name.toLowerCase()}.` };
});

/** How woven capes are drawn (src/entities/capes.js), beside the hide capes of src/data/capes.js. */
export const WOVEN_CAPE_LOOK = {
  ...Object.fromEntries(SHEEP_LIST.map((s) => [`${s.id}cloak`, { main: s.look.cloth, trim: s.look.trim, accent: s.look.horn || s.look.wool, style: 'cloth', glow: !!s.glow, weave: s.id }])),
  ...Object.fromEntries(FUR_LIST.map((f) => [`${f.id}furcape`, { main: f.look.main, trim: f.look.tip, accent: f.look.lining, style: 'fur', ...(f.id === 'tiger' ? { stripe: f.look.lo } : {}) }])),
};

/** What each Weaving level opens, from the tables as they stand (the guild master may have moved them). */
export function weavingUnlocks() {
  const rows = [
    ...SHEEP_LIST.map((s) => [s.level, `${s.name}, ${s.word.toLowerCase()} cloth and robes`]),
    ...FUR_LIST.map((f) => [f.level, `${f.word} fur, cape, hat and gloves`]),
  ];
  return rows.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
}

/** The best cloth a Weaving level can make. */
export function topCloth(level) {
  let top = SHEEP_LIST[0];
  for (const s of SHEEP_LIST) if (s.level <= level && s.level >= top.level) top = s;
  return top;
}
