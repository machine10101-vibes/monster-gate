/**
 * The Stalker sets: every monster whose parts make armor also gives a rogue's cut of it.
 *
 * A Stalker set is that monster's own armor pared down: the same hide, scale, shell or silk, cut close to the body, with
 * the pauldrons, crests and mantles left off so nothing catches or rattles, under a rogue's half mask, crossed belts and
 * soft soles (drawn by src/entities/armorStalker.js from the set named in `base`). It is leather armor: stitched at the
 * leatherworker's bench from the monster's parts, leather and metal plates, at the Leatherworking level of the piece it
 * is cut down from, and it needs no blueprint. It gives up a little defense for critical chance.
 *
 * Plain data and one builder. src/data/catalog.js calls `stalkerGear` once its own tables are filled, so this file
 * imports nothing from the catalog.
 */

/** The five pieces of every Stalker set: slot, id suffix and name. */
export const STALKER_PIECES = [
  ['helm', 'mask', 'Mask'],
  ['chest', 'vest', 'Vest'],
  ['arms', 'wraps', 'Wraps'],
  ['legs', 'breeches', 'Breeches'],
  ['boots', 'softsoles', 'Softsoles'],
];

/**
 * One row a monster: its id, the key the set's ids are built on, the word the set is named by, the set it is cut down
 * from, what it is made of, and the one mark it keeps. A monster with no leather set of its own names the full set
 * bonus here (`stats`); the others take theirs from their leather set (stalkerStats).
 */
const ROWS = [
  ['tiger', 'tigerskin', 'Tigerskin', 'tigerleather', 'striped tiger skin', 'The stripes run with the ribs.'],
  ['pirate', 'buccaneer', 'Buccaneer', 'pirateset', 'navy leather with a double row of gold buttons', 'A brown belt with a gold buckle sits under the other two.', { stamina: 18, crit: 0.04 }],
  ['raptor', 'raptorhide', 'Raptorhide', 'raptorleather', 'scaled raptor hide', 'A claw hangs at the collar.'],
  ['cursedpirate', 'deadman', 'Deadman', 'piratecloth', 'black-red coat cloth waxed to leather', 'Bone buttons run down the front.', { stamina: 20, crit: 0.05 }],
  ['budgedragon', 'budgehide', 'Budgehide', 'budgeleather', 'laced green budge hide', 'A row of small scales trims the collar.'],
  ['snowyeti', 'rimehide', 'Rimehide', 'yetileather', 'frost-stiff yeti hide', 'The shaggy collar is cropped short.'],
  ['darksycledragon', 'duskhide', 'Duskhide', 'darkleather', 'indigo dusk hide', 'Violet lacing closes it without a sound.'],
  ['sobekar', 'sickleclaw', 'Sickleclaw', 'sobekarleather', 'banded river hide over an ochre belly panel', 'A sickle claw is the clasp.'],
  ['trex', 'rexhide', 'Rexhide', 'rexleather', 'striped rex hide over a tan belly panel', 'It is laced with sinew and closed with a fang.'],
  ['volcanum', 'ashhide', 'Ashhide', 'volcanumleather', 'cinder hide laced with lava-vein cord', 'The lacing glows a little in the dark.'],
  ['grandiose', 'abyssal', 'Abyssal', 'grandioseleather', 'slick abyssal hide laced with fin cord', 'A fin lies flat down the spine where the scale pauldrons were.'],
  ['varkarn', 'tuskhide', 'Tuskhide', 'varkarnleather', 'dark hide under thin slips of beetle shell edged in gold', 'A ruby facet sits at the throat.'],
  ['morrowgaunt', 'gloamhide', 'Gloamhide', 'morrowgauntleather', 'peat-black hide strapped with burial chain', 'Green fire shows between the ribs of bone laid flat along it.'],
  ['bellwarden', 'scuttlehide', 'Scuttlehide', 'bellwardenleather', 'sea-dark leather under a fine net', 'Small coral plates lie over the ribs.'],
  ['velthra', 'thornling', 'Thornling', 'velthraleather', 'moss-dyed leather strapped with briar', 'A rose is set at the throat.'],
  ['skyrend', 'stormfledge', 'Stormfledge', 'skyrendleather', 'silver-grey dappled hide', 'A few slate feathers lie flat along the shoulders.'],
  ['quagmaw', 'bogling', 'Bogling', 'quagmawleather', 'mud-brown leather with a pale toad-belly panel', 'A lure glows at the clasp.'],
  ['grimthresh', 'crowkeeper', 'Crowkeeper', 'grimthreshleather', 'the farmer\'s coat cut short, patched in rust and faded green', 'It is buttoned in bone under a short collar of crow feathers.'],
  ['cyclopsking', 'herdking', 'Herdking', 'cyclopsset', 'sun-browned giant\'s hide pared thin', 'Two copper-studded straps meet at a boss of knucklebones.', { stamina: 104, crit: 0.2 }],
  ['magmalord', 'cindercrust', 'Cindercrust', 'magmaset', 'thin scales of basalt on black hide', 'Every seam between them glows.', { stamina: 112, crit: 0.21 }],
  ['greatsphinx', 'jackalhide', 'Jackalhide', 'sphinxleather', 'black hide laced close and studded in gold', 'A narrow collar of gold and turquoise is kept.'],
  ['pittyrant', 'ravagerhide', 'Ravagerhide', 'hellleather', 'red demon hide with the brands still in it', 'It is laced up the sides with fine chain.'],
  ['grimmaul', 'kennelhide', 'Kennelhide', 'kennelset', 'shaggy black hide shorn close and belted in red', 'A length of broken chain is stitched flat along the collar.'],
  ['khezzik', 'ambersting', 'Ambersting', 'khezzikset', 'brown plate-backed hide with amber in every seam', 'A bead of clear amber sits over the heart.', { stamina: 120, crit: 0.23 }],
  ['siccara', 'petalshroud', 'Petalshroud', 'siccaraset', 'soft pink leather under ivory plates the size of petals', 'It folds like a closed bud.'],
  ['vesskir', 'hornetstripe', 'Hornetstripe', 'vesskirset', 'black and yellow banded hide drawn in at the waist', 'The stings are left off the shoulders.'],
  ['lumivane', 'gloamdown', 'Gloamdown', 'lumivaneset', 'white down going to violet over thin hide', 'The moon, from new to full, runs down one side.', { stamina: 124, crit: 0.22 }],
  ['vorgrath', 'weepingstone', 'Weepingstone', 'gargoyleset', 'dark hide faced with thin courses of stone', 'The open eye still weeps down the front.', { stamina: 128, crit: 0.22 }],
  ['patchwork', 'patchwork', 'Patchwork', 'patchworkset', 'mismatched hides sewn shut with thick cord', 'A small round window of blue lightning sits over the heart.'],
  ['omm', 'birthsilk', 'Birthsilk', 'ommset', 'bands of cream silk wound crosswise and tight', 'A ring of milk teeth shuts it, the yolk glowing behind.', { stamina: 126, crit: 0.22 }],
  ['skolath', 'hundredfold', 'Hundredfold', 'skolathset', 'red rings of hide lapped round the body', 'A violet seam shows in every joint.', { stamina: 132, crit: 0.23 }],
  ['brassbull', 'bullbrass', 'Bullbrass', 'brassbullset', 'dark hide riveted with thin leaves of brass', 'The little furnace door is kept, shut, over the heart.', { stamina: 132, crit: 0.23 }],
  ['clockworklion', 'ninthlion', 'Ninth Lion', 'ninthlionset', 'tawny hide laced in brass wire', 'The round window at the breastbone is kept, its wheels still going.'],
  ['chandelierwidow', 'candlesilk', 'Candlesilk', 'widowset', 'black silk waxed stiff and webbed in white thread', 'The red hourglass is kept at the breast.', { stamina: 134, crit: 0.23 }],
  ['moonbound', 'moonbound', 'Moonbound', 'moonboundset', 'black leather trimmed in short grey fur', 'A broken silver chain crosses the chest, bound so it cannot ring.'],
  ['belfryfiend', 'belfry', 'Belfry', 'belfryset', 'grey hide the colour of belfry stone', 'A cracked bronze bell hangs at the middle, its clapper bound.', { stamina: 138, crit: 0.23 }],
  ['sunwyrm', 'sunwound', 'Sunwound', 'sunwyrmset', 'thin gold scales over blued leather', 'A small brass sun turns at the breast.', { stamina: 140, crit: 0.23 }],
  ['dapplegrin', 'gallop', 'Gallop', 'gallopset', 'dapple-grey hide painted and varnished over', 'One carved rose is kept, at the collar.', { stamina: 86, crit: 0.15 }],
  ['cranewyrm', 'cranefold', 'Cranefold', 'craneset', 'waxed white paper folded flat against the ribs', 'A red cord closes it, and there is one small crane on the end.'],
  ['ysmera', 'eightlimb', 'Eightlimb', 'ysmeraset2', 'black hide laced in silver', 'A white hourglass is kept at the breast.'],
];

export const stalkerSetId = (key) => `${key}stalker`;

/** The Stalker cuts, by monster. `id` is the set's id and `base` the set it is cut down from. */
export const STALKERS = ROWS.map(([monster, key, word, base, of, mark, stats]) => ({ monster, key, word, base, of, mark, stats: stats || null, id: stalkerSetId(key), name: `${word} Stalker` }));
export const STALKER_SET_IDS = STALKERS.map((s) => s.id);
export const stalkerBySet = (setId) => STALKERS.find((s) => s.id === setId) || null;
/** Whether a piece of gear belongs to a Stalker set. */
export const isStalkerGear = (g) => !!g?.stalker;

const DEF_SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
/** What a monster's leather would turn, worked out from its plate or its robes where it has no leather set of its own. */
function leatherDef(tier, defs) {
  const top = defs[1] >= 10;
  if (tier === 'metal') return defs.map((d) => (d > 0 ? Math.max(1, Math.floor(d * (defs[1] >= 15 ? 0.75 : 0.65))) : 0));
  if (tier === 'cloth') return defs.map((d, i) => d + (top ? [2, 1, 3, 2, 2] : [0, 0, 1, 1, 1])[i]);
  return defs;
}
/** A Stalker set's defense by slot: its monster's leather with a point off the two big pieces, where there is one to spare. */
export function stalkerDef(tier, defs) {
  const d = leatherDef(tier, defs);
  return d.map((v, i) => (i === 1 && v >= 4) || (i === 3 && v >= 5) ? v - 1 : v);
}
const round3 = (n) => Math.round(n * 1000) / 1000;
/**
 * A Stalker set's full set bonus, from its monster's leather set: the same stamina and health, and critical chance in
 * place of ranged damage, two points over the leather's own.
 */
export function stalkerStats(leather) {
  const crit = leather.crit ? leather.crit + 0.02 : Math.max(0.02, (leather.ranged || 0) - 0.01);
  return { ...(leather.hp ? { hp: leather.hp } : {}), stamina: leather.stamina || 0, crit: round3(crit) };
}
const pct = (n) => Math.round(n * 1000) / 10;
const bonusLine = (s) => {
  const perks = [s.hp && `+${s.hp} max health`, `+${s.stamina} max stamina`, `+${pct(s.crit)}% critical chance`].filter(Boolean);
  return `Full set: ${perks.slice(0, -1).join(', ')} and ${perks.at(-1)}.`;
};
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const DESC = {
  helm: (s) => `A close cowl of ${s.of}, with a half mask drawn up over the nose.`,
  chest: (s) => `${cap(s.of)}, cut close to the ribs and crossed by two belts. ${s.mark}`,
  arms: (s) => `Thin gloves and forearm wraps of ${s.of}, with a knife sheathed along the wrist.`,
  legs: (s) => `Close breeches of ${s.of}, with a sheath strapped to the thigh.`,
  boots: (s) => `Wrapped, split-toed treads of ${s.of}. They say nothing.`,
};

/** Parts a Stalker piece takes: three quarters of what the piece it is cut down from takes, rounded up. */
const pared = (recipe) => Object.fromEntries(Object.entries(recipe).filter(([id]) => !/_(bar|plate|leather|cloth)$/.test(id)).map(([id, n]) => [id, Math.max(1, Math.ceil(n * 0.75))]));
const REQ_FIELDS = ['reqLevel', 'reqDefense', 'reqAgility', 'reqSpirit'];

/**
 * The Stalker sets and their pieces, built from the catalog's own tables: `gear` and `sets` as they stand once every
 * forged piece has its level. Returns { sets, gear }; the pieces carry their monster's parts only, and the catalog adds
 * the leather and plates as it does for every leather set.
 */
/** What a Stalker set's page says of it; `baseName` is the name of the set it is cut down from. */
export const stalkerBlurb = (s, baseName) => `The ${baseName} pared down for a rogue: ${s.of}, cut close, under a half mask, two crossed belts and soft soles. ${s.mark} Stitched at the leatherworker's bench. The rogue set.`;

export function stalkerGear(gear, sets) {
  const out = { sets: [], gear: [] };
  for (const s of STALKERS) {
    const base = sets.find((x) => x.id === s.base);
    const from = Object.fromEntries(DEF_SLOTS.map((slot) => [slot, gear.find((g) => g.set === s.base && g.slot === slot)]));
    if (!base || DEF_SLOTS.some((slot) => !from[slot])) throw new Error(`Stalker set ${s.id}: ${s.base} is not a full set`);
    const def = stalkerDef(base.tier, DEF_SLOTS.map((slot) => from[slot].def));
    const stats = s.stats || stalkerStats(base);
    out.sets.push({
      id: s.id, name: s.name, monster: s.monster, tier: 'leather', role: 'Rogue', stats, bonus: bonusLine(stats),
      blurb: stalkerBlurb(s, base.name),
    });
    for (const [slot, suffix, label] of STALKER_PIECES) {
      const b = from[slot];
      out.gear.push({
        id: `${s.id}${suffix}`, type: 'armor', slot, name: `${s.name} ${label}`, monster: s.monster, set: s.id, stalker: true,
        def: def[DEF_SLOTS.indexOf(slot)],
        ...Object.fromEntries(REQ_FIELDS.filter((k) => b[k]).map((k) => [k, b[k]])),
        reqSmith: b.reqSmith,
        desc: DESC[slot](s),
        recipe: pared(b.recipe),
      });
    }
  }
  return out;
}
