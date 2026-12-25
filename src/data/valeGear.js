import { COMPANIES } from './battlefield.js';

/**
 * What the Cinderguard's and the Stormwake's quartermasters sell (src/data/valeGoods.js has who may buy and for what):
 * a suit of each company's plate, its arms, and its standard to wear on the back. Bought with Vale Marks, never
 * forged, and bound to the hunter who earned it.
 *
 * The plate and the standards are the companies' own (src/entities/armorSets.js, src/data/capes.js). The arms are
 * drawn on forms the game has already: the Cinderguard's on Volcanum's fire-forged ones, the Stormwake's on the
 * Grandiose's tide-forged ones, and each strikes and shoots as its form does.
 */
export const VALE_SOURCE = 'vale';
export const VALE_LEVEL = 30;

/** The two suits' colours, for makeMetalArmor (src/entities/armorIron.js). */
export const VALE_PLATE = {
  // Forge-black scale under a crimson surcoat edge, ember studs.
  cinderset: { plate: 0x3a3438, plateLo: 0x231f24, plateHi: 0x5a5158, trim: 0xe2483d, trimDk: 0x8e211b, accent: 0xffb040 },
  // Sea-steel with a storm-blue edge and pale gateglass studs.
  stormset: { plate: 0x8fa3b8, plateLo: 0x5e7186, plateHi: 0xc4d3e0, trim: 0x3f8cff, trimDk: 0x1d4a9e, accent: 0x9af2de },
};
export const VALE_SET_IDS = Object.keys(VALE_PLATE);

/** The two standards, as capes (src/data/capes.js CAPE_LOOK). */
export const VALE_CAPE_LOOK = {
  cinderstandard: { main: 0xc23a30, trim: 0x2a2226, accent: 0xffb040, style: 'ember', glow: true },
  stormstandard: { main: 0x2f6fd8, trim: 0xdfe9f4, accent: 0x9af2de, style: 'wave', glow: true },
};

const SUITS = [
  {
    company: 0, set: 'cinderset', pre: 'cinder',
    pieces: [
      ['helm', 'helm', 'Cinderguard Helm', 3, 'A forge-black barbute with a crimson crest and a slit of a visor. The brow is stamped with the kiln mark.'],
      ['chest', 'chest', 'Cinderguard Hauberk', 8, 'Black scale over a crimson gambeson, belted in ember-studded leather. It smells of charcoal however often it is scoured.', { hp: 40 }],
      ['arms', 'gloves', 'Cinderguard Gauntlets', 3, 'Blackened gauntlets with crimson cuffs, the knuckles capped in ember brass.'],
      ['legs', 'legs', 'Cinderguard Greaves', 5, 'Black scale greaves edged in crimson, with a brass kiln mark on each knee.'],
      ['boots', 'boots', 'Cinderguard Sabatons', 3, 'Heavy black sabatons with crimson straps. The soles are nailed for standing on slag.'],
    ],
    arms: [
      ['blade', 'onesword', 'volcsword', 'Kilnbrand', 40, 'The Cinderguard\'s sword of rank: black glass from the Kilns with gateglass burnt into the edge until it glows like a banked fire.', 'Sword and shield. A banked fire with an edge.'],
      ['bow', 'longbow', 'volcbow', 'Emberhold Longbow', 36, 'A longbow of fire-hardened horn from the Emberhold butts. Its arrows leave the string already alight.', 'A longbow. The arrows leave it burning.'],
      ['staff', 'staff', 'volcstaff', 'Slagcaller\'s Staff', 29, 'A kiln-master\'s rod crowned with a clinker of gateglass that never cooled. It throws what the Kilns throw away.', 'A war staff. It throws molten slag.'],
    ],
    cape: ['Standard of the Cinderguard', { hp: 80, stamina: 12, melee: 0.03 }, 'The Cinderguard\'s crimson standard cut down to be worn: the black kiln mark between the shoulders, the hem singed and still glowing. Only those the company calls kin carry it.'],
  },
  {
    company: 1, set: 'stormset', pre: 'storm',
    pieces: [
      ['helm', 'helm', 'Stormwake Helm', 3, 'A sea-steel sallet with a storm-blue plume and a wave cut into the brow.'],
      ['chest', 'chest', 'Stormwake Cuirass', 8, 'Bright sea-steel scale over a blue arming coat, clasped with a stud of pale gateglass. Salt never dulls it.', { hp: 40 }],
      ['arms', 'gloves', 'Stormwake Gauntlets', 3, 'Sea-steel gauntlets with blue cuffs and a rope-work edge.'],
      ['legs', 'legs', 'Stormwake Greaves', 5, 'Scale greaves edged in storm blue, a wave engraved on each knee.'],
      ['boots', 'boots', 'Stormwake Sabatons', 3, 'Sea-steel sabatons with blue straps and a deck-hand\'s ridged sole.'],
    ],
    arms: [
      ['blade', 'onesword', 'grandsword', 'Wakecutter', 40, 'The Stormwake\'s sword of rank: a blade ground from a reef-hunter\'s lance, a seam of gateglass set along it like the edge of a wave.', 'Sword and shield. It parts the fight like a bow wave.'],
      ['bow', 'longbow', 'grandbow', 'Wakehold Longbow', 36, 'A longbow of whale rib and tarred cord from the Wakehold butts. What it looses hits like a breaking sea.', 'A longbow. It looses the weight of a wave.'],
      ['staff', 'staff', 'grandstaff', 'Tidecaller\'s Staff', 29, 'A salter\'s sounding-rod crowned with gateglass the colour of deep water. It throws the brine it was made to measure.', 'A war staff. It throws spheres of brine.'],
    ],
    cape: ['Standard of the Stormwake', { hp: 60, mana: 20, stamina: 12, spell: 0.03 }, 'The Stormwake\'s blue standard cut down to be worn: the white wave between the shoulders, the hem rolling like water. Only those the company calls kin carry it.'],
  },
];

const STYLE = { onesword: 'Sword & Shield', longbow: 'Longbow', staff: 'Staff' };

/**
 * The gear itself, for the catalogue (src/data/catalog.js). `byId` finds the piece whose form a weapon borrows, so the
 * catalogue calls this once those are in.
 */
export function valeGear(byId) {
  const out = [];
  const base = (company) => ({ monster: VALE_SOURCE, vale: company, found: true, bound: true, recipe: {} });
  for (const suit of SUITS) {
    for (const [slot, tail, name, def, desc, bonus] of suit.pieces) {
      out.push({ id: `${suit.pre}${tail}`, type: 'armor', slot, name, ...base(suit.company), set: suit.set, def, reqLevel: VALE_LEVEL, desc, ...(bonus ? { bonus } : {}) });
    }
    for (const [tail, wtype, form, name, dmg, desc, blurb] of suit.arms) {
      const like = byId(form);
      if (!like) continue;
      const id = `${suit.pre}${tail}`;
      const item = { ...like.item, id, name, dmg, blurb, desc: blurb };
      out.push({
        id, type: 'weapon', wtype, name, ...base(suit.company), held: like.held, reqLevel: VALE_LEVEL, desc, item,
        stats: [['Damage', dmg], ...(like.stats || []).filter(([k]) => k === 'Reach' || k === 'Shot'), ['Style', STYLE[wtype]], ['Requires', `Strength ${VALE_LEVEL}`]],
      });
    }
    const [name, bonus, desc] = suit.cape;
    out.push({ id: `${suit.pre}standard`, type: 'armor', slot: 'cape', name, ...base(suit.company), def: 3, reqDefense: VALE_LEVEL, bonus, desc });
  }
  return out;
}

/** Who sells a piece, for the catalogue's "From …" line. */
export const valeSeller = (gear) => (gear?.vale == null ? null : `${COMPANIES[gear.vale].name}'s quartermaster`);
