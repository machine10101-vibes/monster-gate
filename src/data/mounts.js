/**
 * Mounts: what the riding stable in Gilantre sells. The stable master saddles a bay riding horse for hunters
 * of level 50, and the alpha warhorse (bigger, barded in steel plate, twice the horse's pace) for hunters at
 * the top level there is. A mount is a gear piece (src/data/catalog.js `mountPiece`): it is carried in the bag and
 * worn in the Mount slot of the character page, and the Mount key puts the hunter in the saddle of the one worn.
 *
 * The token warhorses are the alpha's equals in size, level and pace: one each for Dash, Solana, Klever and Cronos,
 * barded in that token's colours with its logo on the boss of the chestplate (src/world/horseCrests.js). They are a
 * limited run: `supply` of each (100) for the whole game, $10 apiece, paid only in the token the horse is named for
 * (`chain`: DASH, SOL, KLV or CRO) and never for gold (`gold: null`). The server counts what is sold and refuses a
 * quote once the run is gone (supabase/migrations/*_token_warhorses.sql).
 *
 * sparks: the colours of the motes a token warhorse's hooves strike at a gallop (every hunter near sees them).
 *
 * gold / usd: what the stable master asks in gold (null: not sold for gold), or in dollars paid in crypto (KLV, CRO,
 * SOL or DASH, the way a character slot is bought: see supabase/functions/membership; `chain`: that token only). The payment product is `mount_<id>`
 * (`mount_horse`, `mount_alpha`, `mount_dash` ...); a paid mount belongs to the account, so every hunter on it
 * owns it.
 *
 * speed: metres a second at a full run in the saddle (a hunter runs 4.7 on foot). A mount keeps its own
 * pace: agility and swiftness enchantments help the hunter on foot only. Both stay under World 1's movement
 * limit (server/protocol.js SPEED_MAX), so the server never takes a rider for a cheat.
 */
import { MAX_LEVEL } from './gathering.js';
import { hunterLevel } from './combatStats.js';
import { gearById, isMountGear } from './catalog.js';

/** The highest hunter level there is: every combat stat at its cap. */
export const HUNTER_LEVEL_MAX = hunterLevel(() => MAX_LEVEL);

/** The level at which the stable master first sells a mount. */
export const RIDING_LEVEL = 50;

/** How many of each token warhorse there are, for the whole game. */
export const TOKEN_SUPPLY = 100;

export const MOUNTS = {
  horse: {
    id: 'horse',
    name: 'Bay Riding Horse',
    level: RIDING_LEVEL,
    gold: 50000,
    usd: 5,
    speed: 7.5,
    blurb: 'A sound, even-tempered bay in a tooled saddle with a green wool blanket, saddlebags and a bedroll. Half as fast again as a hunter on foot.',
  },
  alpha: {
    id: 'alpha',
    name: 'Alpha Warhorse',
    level: HUNTER_LEVEL_MAX,
    gold: 200000,
    usd: 15,
    speed: 15,
    blurb: 'A black stallion a head taller than any horse in the stable, barded in gold-edged steel over crimson. Twice the pace of the bay.',
  },
  dash: {
    id: 'dash',
    name: 'Dash Alpha Warhorse',
    token: 'DASH',
    sparks: [0x008de4, 0xffffff, 0x5cc2ff],
    logo: 'brand/dash-logo.png',
    level: HUNTER_LEVEL_MAX,
    chain: 'dash',
    supply: TOKEN_SUPPLY,
    gold: null,
    usd: 10,
    speed: 15,
    blurb: 'A dappled grey in Dash-blue plate edged in white, all of it swept back: steel feathers down his neck, wings at his heels, and two more over his quarters that open against the air as he pulls up. The Dash mark is on the boss of his chestplate. The alpha\'s size and pace; one of only a hundred.',
  },
  solana: {
    id: 'solana',
    name: 'Solana Alpha Warhorse',
    token: 'SOL',
    sparks: [0x1ce0a0, 0x5c86dc, 0x8f5cf5],
    logo: 'brand/sol-logo.png',
    level: HUNTER_LEVEL_MAX,
    chain: 'sol',
    supply: TOKEN_SUPPLY,
    gold: null,
    usd: 10,
    speed: 15,
    blurb: 'A jet-black stallion with stars in his coat and the northern lights for a mane and tail, under a crown of seven rays. His plate is black glass, lit from its edges, with the Solana mark alight on the boss at his chest. The alpha\'s size and pace; one of only a hundred.',
  },
  klever: {
    id: 'klever',
    name: 'Klever Alpha Warhorse',
    token: 'KLV',
    sparks: [0xf0468c, 0xc244c8, 0x8f3cee],
    logo: 'brand/klv-logo.png',
    level: HUNTER_LEVEL_MAX,
    chain: 'klv',
    supply: TOKEN_SUPPLY,
    gold: null,
    usd: 10,
    speed: 15,
    blurb: 'A plum-dark stallion, and a hot one, in plate cut like gems from rose at the chest to violet over the quarters. Lit crystals grow down his neck, over his quarters and at his heels, and he kicks. The Klever mark is on the boss of his chestplate. The alpha\'s size and pace; one of only a hundred.',
  },
  cronos: {
    id: 'cronos',
    name: 'Cronos Alpha Warhorse',
    token: 'CRO',
    sparks: [0x1a6cae, 0xf4f7fb, 0x4aa8f0],
    logo: 'brand/cro-logo.png',
    level: HUNTER_LEVEL_MAX,
    chain: 'cro',
    supply: TOKEN_SUPPLY,
    gold: null,
    usd: 10,
    speed: 15,
    blurb: 'A slate roan stallion under a standing crest of silver hair, in navy plate beaten into honeycomb with six-sided shields over his quarters. He was schooled for a court, and bows. The Cronos mark is on the boss of his chestplate. The alpha\'s size and pace; one of only a hundred.',
  },
  battleraptor: {
    id: 'battleraptor', name: 'Battle Raptor', level: RIDING_LEVEL, speed: 15,
    gold: null, usd: null, drop: 'Sobekar · 0.5%',
    blurb: 'A Sickleclaw in river steel, cut in keeled plates like a crocodile\'s back and edged with gold. It runs with its head out before it, and throws its wings wide to stop. Blow the Battle Raptor Whistle from Sobekar in the Primeval Basin and it joins your gear.',
  },
  battlebeetle: {
    id: 'battlebeetle', name: 'Battle Beetle', level: RIDING_LEVEL, speed: 15,
    gold: null, usd: null, drop: 'Varkarn the Unbreakable · 0.5%',
    blurb: 'A Tusk Beetle under a midnight cloth worked with suns, rubies round its shell and a lamp on each horn. You ride on its shield; at a run its wing cases open behind you and it half flies. Blow the Battle Beetle Whistle from Varkarn in Ironhide Hollow and it joins your gear.',
  },
};

/** The stable's order: the bay, the alpha, then the token warhorses. */
export const MOUNT_ORDER = ['horse', 'alpha', 'dash', 'solana', 'klever', 'cronos', 'battleraptor', 'battlebeetle'];

/** The payment product that buys a mount with crypto, e.g. 'mount_horse'. */
export const mountProduct = (id) => `mount_${id}`;
/** The mount a payment product buys ('mount_alpha' -> 'alpha'), or null for any other product. */
export function productMount(product) {
  const id = typeof product === 'string' && product.startsWith('mount_') ? product.slice(6) : '';
  return isMountKind(id) && !MOUNTS[id].drop ? id : null;
}

/** True for a mount sold in a limited run, for one token only (the token warhorses). */
export const isLimitedMount = (id) => isMountKind(id) && !!MOUNTS[id].supply;

/** True for a mount kind the game knows. */
export const isMountKind = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(MOUNTS, id);

/**
 * The hunter's mounts as saved: the kinds they own and the one they ride. `gear: true` marks a save whose mounts
 * are carried as gear already (settleMountGear): there `active` is the mount in the Mount slot, null with the slot
 * empty. An older save does not have the mark, and always rode one of the mounts it owned (the last, by default).
 */
export function normalizeMounts(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const list = Array.isArray(src.owned) ? src.owned : [];
  const owned = MOUNT_ORDER.filter((id) => list.includes(id));
  // The account-paid mounts this hunter has already been given once (progress.claimMounts), so one traded away
  // is not handed back for free.
  const claimed = Array.isArray(src.claimed) ? MOUNT_ORDER.filter((id) => src.claimed.includes(id)) : [];
  if (src.gear === true) return { owned, active: owned.includes(src.active) ? src.active : null, gear: true, ...(claimed.length ? { claimed } : {}) };
  return { owned, active: owned.includes(src.active) ? src.active : owned[owned.length - 1] || null };
}

/* ------------------------------ mounts as gear ------------------------------ */

/** The gear piece a mount is carried as ('horse' -> 'horsemount'); src/data/catalog.js lists them. */
export const mountGearId = (kind) => `${kind}mount`;

/** The mount a gear piece is (by id or by the piece itself), or null for any other gear. */
export function mountOfGear(gear) {
  const g = typeof gear === 'string' ? gearById(gear) : gear;
  return isMountGear(g) && isMountKind(g.mount) ? g.mount : null;
}

/** A hunter's running pace on foot (Player.update), to set a mount's pace beside. */
export const FOOT_PACE = 4.7;

/** What a mount piece's card says about it: [['Pace', '7.5 m/s · 1.6× on foot'], ['Ride at', 'Level 50']]. */
export function mountFacts(kind) {
  const m = MOUNTS[kind];
  if (!m) return [];
  const times = (m.speed / FOOT_PACE).toFixed(1).replace(/\.0$/, '');
  return [['Pace', `${m.speed} m/s · ${times}× on foot`], ['Ride at', `Level ${m.level}`]];
}

/** The mount kinds a hunter owns: the ones whose piece is in their gear. */
export const ownedMounts = (crafted) => MOUNT_ORDER.filter((id) => !!crafted?.[mountGearId(id)]);

/**
 * Brings a saved hunt's mounts in line with its gear, in place. A mount is a gear piece: owning it is having the
 * piece (`crafted`), and riding it is wearing it in the Mount slot (`armor.mount`). `mounts` is kept beside them as
 * a plain record of the same thing.
 *
 * A save from before mounts were gear (no `mounts.gear`) is brought over once: every mount it owns becomes a piece,
 * and the one it rode goes into the Mount slot, so the hunter mounts the same animal as before.
 */
export function settleMountGear(data) {
  if (!data || typeof data !== 'object') return data;
  const was = normalizeMounts(data.mounts);
  if (!data.crafted || typeof data.crafted !== 'object') data.crafted = {};
  if (!data.armor || typeof data.armor !== 'object') data.armor = {};
  if (!was.gear) {
    for (const id of was.owned) data.crafted[mountGearId(id)] = true;
    if (was.active && !mountOfGear(data.armor.mount)) data.armor.mount = mountGearId(was.active);
  }
  // Only a mount the hunter has can be in the slot.
  if (data.armor.mount && !(mountOfGear(data.armor.mount) && data.crafted[data.armor.mount])) delete data.armor.mount;
  data.mounts = normalizeMounts({ owned: ownedMounts(data.crafted), active: mountOfGear(data.armor.mount), gear: true, claimed: was.claimed });
  return data;
}

/**
 * Why a hunter of this level, purse and stable cannot buy the mount, or null when they can. `crypto`: the sale is
 * paid in dollars through the pay window, so the purse does not matter (the level and what they own still do).
 * `left`: how many of a limited mount the server says are still for sale (undefined while it is not known; the
 * server refuses a sold-out quote whatever the page says).
 */
export function mountBlock(id, { level = 1, gold = 0, owned = [], crypto = false, left } = {}) {
  if (!isMountKind(id)) return 'No such mount.';
  const m = MOUNTS[id];
  if (owned.includes(id)) return 'Already yours.';
  if (m.drop) return m.drop;
  if (m.supply && left === 0) return 'Sold out.';
  if ((level || 1) < m.level) return `Requires level ${m.level}.`;
  if (!crypto && m.gold == null) return `Sold only for ${m.token}.`;
  if (!crypto && (gold || 0) < m.gold) return `Costs ${m.gold.toLocaleString('en-US')} gold.`;
  return null;
}

/** A mount can only be ridden by a hunter of its level, whichever way it came to the account. */
export function rideLevelBlock(id, level = 1) {
  const m = MOUNTS[id];
  return m && (level || 1) < m.level ? `You need level ${m.level} to ride the ${m.name}.` : '';
}

