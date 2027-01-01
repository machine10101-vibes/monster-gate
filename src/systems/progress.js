import { emptySkillSlots, SKILL_SLOTS } from '../data/skillSlots.js';
import { CARVING_XP } from '../data/skillXp.js';
import { ARMOR_SLOTS, CORE_SLOTS, GEAR, MATERIALS, SETS, corePieces, dropsOf, gearById, isMountGear, isToolGear } from '../data/catalog.js';
import { CLASSES, SKILLS, TIER_POINTS, attrDef, weaponDef } from '../data/skills.js';
import { blankSkills, holdsSkill, normalizeSkillState, pathPoints, skillPointsEarned, talentSpent, tierOpen } from '../data/talents.js';
import { PETS, normalizePets } from '../data/pets.js';
import { MOUNTS, MOUNT_ORDER, mountBlock, normalizeMounts, isMountKind, mountGearId, mountOfGear, ownedMounts, settleMountGear } from '../data/mounts.js';
import { bowXp, craftSkillOf, isFletchedBow } from '../data/bowyer.js';
import { SPINS, WEAVER, WEAVES, isLoomwork } from '../data/weaving.js';
import { TANNER, TANS, isLeatherwork } from '../data/leather.js';
import { PLATES_PER_BAR, plateIdFor } from '../data/plates.js';
import { isPatternGear, learnCost, learnSkill, learnable, normalizePatterns } from '../data/patterns.js';
import { arrowIdFor, arrowLevel, arrowXp, headIdFor } from '../data/fletching.js';
import { ARROW_TYPES, GOODS, HEADS_PER_BAR, LEVEL_SKILLS, MAX_LEVEL, QUIVER_MAX, SHAFTS_PER_LOG, SHAFT_FROM_LOG, SHAFT_IDS, SKILL_ORDER, SMELTS, levelForXp, xpForLevel } from '../data/gathering.js';
import { XP_CEILING } from '../../supabase/functions/_shared/statBounds.js';
import { METALS, aliasGearId, aliasGoodId } from '../data/metals.js';
import { MAX_UPGRADE, UPGRADES, critFromUpgrade, evadeFromUpgrades, normalizeUpgrades, upgradeLevel, upgradeable } from '../data/preciousMetals.js';
import { DEFAULT_TOME_TOWN, isPortalId, portalById, tomeTownById } from '../data/portals.js';
import { ENCHANT_BY_ID, applyXp, enchantById, essenceCost, fitsGear, learnGold } from '../data/enchanting.js';
import { disenchantXp, gearLevel, rollDisenchant } from '../data/disenchant.js';
import { readJson, savesFrozen } from './saveio.js';
import { huntSavePayload, stripDebugGrantedInPlace } from '../debug/transient.js';
import { TRAINABLE, armorDefense, armorReduction, hunterLevel, normalizeFocus, spiritMana, staminaHp } from '../data/combatStats.js';
import { unmetReqs } from '../data/gearReq.js';
import { boostedXp } from '../data/statOverrides.js';
import { blocksShield } from '../entities/weaponCombat.js';
import {
  BAG_SLOTS,
  INVENTORY_FULL,
  bagSlotsFrom,
  roomForCount,
  stackSlots,
  stackMaxOf,
  storageStackSlots,
  STORAGE_MAX_STACK,
  storageStackMax,
} from './stacks.js';

export const ANON_KEY = 'monster-gate-hunter-v1';
/** The word a craft's level lock starts with, `weave:12` (craftLock, textileLock). */
const LOCK_WORD = { fletching: 'fletch', weaving: 'weave', leatherworking: 'leather', smithing: 'smith' };
/** Each carved log awards this much XP to both Woodcutting and Fletching (src/data/skillXp.js). */
export const CARVING_XP_PER_SKILL = CARVING_XP;

/** The storage box: up to ten tabs of 40 slots each. A tab is a page; the slot array runs tab after tab. */
export const STORAGE_TABS = 10;
export const STORAGE_PAGE_SLOTS = 100;
/** Max health each Stamina level adds by default (the guild master can change it: combatStats.js SKILL_RATES). */
export const STAMINA_HP_PER_LEVEL = 10;
export const STORAGE_SLOTS = STORAGE_TABS * STORAGE_PAGE_SLOTS;
export const STORAGE_TAB_NAME_MAX = 14;
/** Older saves held three pages (120 slots) or, before that, 30. Their slots keep their places. */
/** A purse figure: a whole number of coins, never below zero and with no ceiling short of what a number can hold. */
export function goldAmount(n) {
  const v = Math.floor(Number(n) || 0);
  return v > 0 ? Math.min(Number.MAX_SAFE_INTEGER, v) : 0;
}

const LEGACY_STORAGE_LENGTHS = new Set([30, 120]);
const FORTY_SLOT_TABS = 10;
export { BAG_SLOTS, MAX_STACK } from './stacks.js';
const POTION_IDS = new Set(['potion', 'manapotion']);

export function saveKey(address) {
  return address ? `${ANON_KEY}:${address}` : ANON_KEY;
}

function readRaw(key, into) {
  const got = readJson(key);
  if (got.corrupt && into) into.saveWarning = key;
  return got.data;
}

/** Class pick grants 2 points, then 1 per Hunter level past 1 (src/data/talents.js). Kills do not grant points. */
export { skillPointsEarned };

const blank = () => ({
  seen: {},
  kills: {},
  materials: {},
  crafted: {},
  armor: {},
  weapon: null,
  gold: 0,
  stock: {},
  xp: {},
  goods: {},
  storage: emptyStorage(),
  storageTabs: [{ name: '' }],
  portals: [],
  // The town the Teleportation Tome carries this hunter to (TOME_TOWNS); a guild master changes it.
  tomeTown: DEFAULT_TOME_TOWN,
  ammo: null,
  quiverLoad: { id: null, n: 0 },
  enchants: {},
  enchantsKnown: {},
  // Weaving patterns learned from the trainer: pattern id -> true.
  patternsKnown: {},
  upgrades: {},
});

/** Discoveries, harvested parts, crafted gear and what is worn. Persisted for one Klever address. */
export class Progress {
  constructor() {
    this.address = null;
    this.revision = 0;
    this.onCloud = null;
    this.saveWarning = null;
    this.sessionOnly = false;
    this.loadRaw(readRaw(ANON_KEY, this));
  }

  /**
   * Bind the hunt to a wallet address.
   * Returns `loaded` when this browser already has that wallet's hunt,
   * `claimed` when the older unsigned hunt was moved onto the wallet,
   * or `new` when the wallet is starting fresh here.
   */
  useAddress(address) {
    this.address = address;
    const own = readRaw(saveKey(address), this);
    if (own) {
      this.loadRaw(own);
      return 'loaded';
    }
    const anon = readRaw(ANON_KEY, this);
    this.loadRaw(anon);
    // Do not stamp savedAt here. The guild record may already hold a newer hunt.
    this.save(false);
    try {
      if (anon && localStorage.getItem(saveKey(address))) localStorage.removeItem(ANON_KEY);
    } catch {
      /* keep the old hunt if storage cannot be updated */
    }
    return anon ? 'claimed' : 'new';
  }

  /** Bind to one character's own hunt. Nothing is claimed from older saves. */
  useCharacter(key) {
    this.address = key;
    this.loadRaw(readRaw(saveKey(key), this));
    this.save(false);
  }

  loadRaw(raw) {
    this.data = { ...blank(), ...(raw || {}) };
    this.data.skills = normalizeSkillState(this.data.skills);
    this.data.pets = normalizePets(this.data.pets);
    this.data.mounts = normalizeMounts(this.data.mounts);
    this.data.xp = normalizeXp(this.data.xp);
    this.data.goods = normalizeGoods(this.data.goods);
    this.data.materials = normalizeMaterials(this.data.materials);
    migrateGearIds(this.data);
    if (!this.data.crafted || typeof this.data.crafted !== 'object') this.data.crafted = {};
    this.data.crafted.knife = true;
    // Mounts are gear: an older save's stable becomes pieces, the one it rode in the Mount slot.
    settleMountGear(this.data);
    this.data.hunter = normalizeHunter(this.data.hunter);
    this.data.storage = normalizeStorage(this.data.storage);
    this.data.storageTabs = normalizeStorageTabs(this.data.storageTabs, this.data.storage);
    this.data.portals = normalizePortals(this.data.portals);
    this.data.tomeTown = tomeTownById(this.data.tomeTown) ? this.data.tomeTown : DEFAULT_TOME_TOWN;
    this.data.ammo = normalizeAmmo(this.data.ammo);
    this.data.quiverLoad = normalizeLoad(this.data.quiverLoad);
    this.data.enchantsKnown = normalizeEnchantsKnown(this.data.enchantsKnown);
    this.data.patternsKnown = normalizePatterns(this.data.patternsKnown);
    this.data.enchants = normalizeEnchants(this.data.enchants);
    this.data.upgrades = normalizeUpgrades(this.data.upgrades);
    releaseStoredGear(this.data);
    stripDebugGrantedInPlace(this.data);
  }

  save(echo = true) {
    if (this.sessionOnly || savesFrozen()) return;
    if (echo) this.data.savedAt = Date.now();
    const payload = huntSavePayload(this.data);
    if (echo) payload.savedAt = this.data.savedAt;
    try {
      localStorage.setItem(saveKey(this.address), JSON.stringify(payload));
    } catch {
      /* storage unavailable */
    }
    if (echo && this.address && typeof this.onCloud === 'function') {
      try {
        this.onCloud(payload);
      } catch {
        /* the local hunt is already written */
      }
    }
  }

  rememberHunter(hunter, echo = true) {
    const next = normalizeHunter(hunter);
    if (!next) return;
    this.data.hunter = next;
    this.save(echo);
  }

  get gold() {
    return goldAmount(this.data.gold);
  }

  knownPortals() {
    return this.data.portals || [];
  }

  knowsPortal(id) {
    return this.knownPortals().includes(id);
  }

  /** The town this hunter's Teleportation Tome carries them to (a TOME_TOWNS entry). */
  tomeTown() {
    return tomeTownById(this.data.tomeTown) || tomeTownById(DEFAULT_TOME_TOWN);
  }

  /** Bind the tome to a town (its guild master asks). Returns false for an unknown town or the one already bound. */
  bindTome(id) {
    if (!tomeTownById(id) || this.tomeTown().id === id) return false;
    this.data.tomeTown = id;
    this.save();
    return true;
  }

  /** Write a discovered portal into the tome. Returns false when it was already there. */
  rememberPortal(id) {
    if (!portalById(id) || this.knowsPortal(id)) return false;
    this.data.portals = this.knownPortals().concat(id);
    this.save();
    this.act('portal', 1, id);
    return true;
  }

  /**
   * The purse has no ceiling: a hunter keeps every coin they earn. A rise is told to World 1 (onEarn) and a
   * fall (onSpend), so the World 1 record keeps the same figure as this one.
   */
  setGold(n) {
    const next = goldAmount(n);
    const prev = this.gold;
    if (next < prev) this.onSpend?.('gold', 'gold', prev - next);
    else if (next > prev) this.onEarn?.(next - prev);
    this.data.gold = next;
    this.save();
  }

  hasStock(id) {
    return !!this.data.stock && Object.prototype.hasOwnProperty.call(this.data.stock, id);
  }

  stock(id) {
    return this.data.stock[id] | 0;
  }

  setStock(id, n) {
    if (!this.data.stock) this.data.stock = {};
    this.data.stock[id] = Math.max(0, n | 0);
    this.save();
  }

  seen(id) {
    return !!this.data.seen[id];
  }

  discover(id) {
    if (this.data.seen[id]) return false;
    this.data.seen[id] = true;
    this.save();
    return true;
  }

  kills(id) {
    return this.data.kills[id] || 0;
  }

  count(mat) {
    return this.data.materials[mat] || 0;
  }

  /** Counts a kill and marks the monster seen in the catalog. */
  recordKill(type) {
    this.data.kills[type] = this.kills(type) + 1;
    this.data.seen[type] = true;
    this.save();
  }

  /** Rolls a monster's parts and bones into a list for its body: [{ kind: 'good'|'material', id, amount }]. */
  rollDrops(type) {
    const out = [];
    for (const d of dropsOf(type)) {
      if (Math.random() >= d.chance) continue;
      const n = d.qty[0] + Math.floor(Math.random() * (d.qty[1] - d.qty[0] + 1));
      out.push({ kind: GOODS[d.id] ? 'good' : 'material', id: d.id, amount: n });
    }
    return out;
  }

  /** Records a kill and rolls the monster's parts. Returns {got, leftover}. */
  harvest(type) {
    this.data.kills[type] = this.kills(type) + 1;
    this.data.seen[type] = true;
    const got = [];
    const leftover = [];
    for (const d of dropsOf(type)) {
      if (Math.random() >= d.chance) continue;
      const n = d.qty[0] + Math.floor(Math.random() * (d.qty[1] - d.qty[0] + 1));
      const added = GOODS[d.id] ? this.addGood(d.id, n, false) : this.addPart(d.id, n, false);
      if (added) got.push({ id: d.id, n: added });
      if (added < n) leftover.push({ id: d.id, n: n - added, k: GOODS[d.id] ? 'good' : 'part' });
    }
    this.save();
    return { got, leftover };
  }

  /**
   * Whether the hunter's Smithing is high enough to see a piece the forge makes. Anything already made, and
   * anything not made at the forge (drops, starter kit), always shows.
   */
  smithKnown(gear) {
    if (!gear || gear.found || !Object.keys(gear.recipe || {}).length) return true;
    if (this.crafted(gear.id)) return true;
    return this.level(craftSkillOf(gear)) >= (gear.reqSmith | 0);
  }

  gearSeen(gear) {
    if (gear.monster === 'smith' || gear.monster === WEAVER || gear.monster === TANNER || gear.starter || gear.vale != null) return true;
    // A legendary sword is forged of several bosses: its recipe shows once the hunter has met them all.
    if (gear.bosses) return gear.bosses.every((id) => this.seen(id));
    return this.seen(gear.monster);
  }

  crafted(id) {
    return !!this.data.crafted[id];
  }

  recipeReady(gear) {
    if (!gear || gear.found || this.crafted(gear.id)) return false;
    return Object.entries(gear.recipe).every(([m, n]) => this.stockOf(m) >= n);
  }

  wouldFitCraft(gear) {
    const spendGoods = {};
    const spendParts = {};
    for (const [m, n] of Object.entries(gear.recipe || {})) {
      if (GOODS[m]) spendGoods[m] = -(n | 0);
      else spendParts[m] = -(n | 0);
    }
    return this.wouldFit({ goods: spendGoods, materials: spendParts, gear: 1 });
  }

  canCraft(gear) {
    if ((gear.reqSmith | 0) > this.level(craftSkillOf(gear))) return false;
    if (isPatternGear(gear) && !this.knowsPattern(gear.pattern)) return false;
    return this.recipeReady(gear) && this.wouldFitCraft(gear);
  }

  craftLock(gear) {
    if (!gear || gear.found) return 'found';
    if (this.crafted(gear.id)) return 'crafted';
    const need = gear.reqSmith | 0;
    // Bows, clothes and leather have crafts of their own: their levels read 'fletch:N', 'weave:N' and 'leather:N'.
    if (need && this.level(craftSkillOf(gear)) < need) return `${LOCK_WORD[craftSkillOf(gear)] || 'smith'}:${need}`;
    if (isPatternGear(gear) && !this.knowsPattern(gear.pattern)) return 'pattern';
    if (!this.recipeReady(gear)) return 'parts';
    if (!this.wouldFitCraft(gear)) return 'full';
    return '';
  }

  /** Monster parts and smelted goods share a recipe. */
  stockOf(id) {
    return GOODS[id] ? this.good(id) : this.count(id);
  }

  /** A dropped weapon joins the bag. The first one is equipped when the hunter has none. */
  grantFound(id) {
    const g = gearById(id);
    if (!g || this.crafted(id)) return false;
    // A pickaxe or hatchet goes to the Tools tab, which takes no bag slot, so a full bag never turns one away.
    if (!isToolGear(g) && !this.fitsBag(this.bagSlotsUsed() + 1)) return false;
    this.data.crafted[id] = true;
    if (this.meetsReq(g)) {
      // A pickaxe or hatchet is a gathering tool first: it is carried, never put in hand as the hunter's weapon by itself.
      if (g.type === 'weapon' && !this.data.weapon && g.wtype !== 'pickaxe' && g.wtype !== 'hatchet') this.data.weapon = id;
      if (g.type === 'armor' && !this.data.armor[g.slot] && !(g.slot === 'shield' && this.weaponBlocksShield())) this.data.armor[g.slot] = id;
      this.enforceShieldRule();
    }
    if (g.slot === 'mount') this.noteMounts();
    this.save();
    return true;
  }

  craft(id) {
    const g = gearById(id);
    if (!g || !this.canCraft(g)) return false;
    // Send each cost to World 1, but save only the completed recipe, never a partially spent bag.
    for (const [m, n] of Object.entries(g.recipe)) {
      const bag = GOODS[m] ? this.data.goods : this.data.materials;
      this.onSpend?.(GOODS[m] ? 'good' : 'material', m, n);
      bag[m] -= n;
      if (!bag[m]) delete bag[m];
    }
    this.data.crafted[id] = true;
    // A two-handed weapon can fit in the bag even when the old weapon and shield together cannot.
    if (this.meetsReq(g) && this.wearFits(id)) {
      if (g.type === 'armor') {
        if (!(g.slot === 'shield' && this.weaponBlocksShield())) this.data.armor[g.slot] = id;
      } else if (g.type === 'weapon') this.data.weapon = id;
      this.enforceShieldRule();
    }
    const madeXp = isFletchedBow(g) ? bowXp(g) : g.forgeXp;
    if (madeXp > 0) this.addXp(craftSkillOf(g), madeXp);
    this.save();
    this.act(isFletchedBow(g) ? 'bow' : isLoomwork(g) ? 'tailor' : isLeatherwork(g) ? 'leather' : 'forge', 1, id);
    if (g.slot === 'quiver') {
      if (!this.data.ammo && this.good('iron_arrow') > 0) this.data.ammo = 'iron_arrow';
      this.refillQuiver();
    }
    return true;
  }

  worn(id) {
    const g = gearById(id);
    if (!g) return false;
    return g.type === 'armor' ? this.data.armor[g.slot] === id : this.data.weapon === id;
  }

  /** True when the hunter meets every level requirement on the gear (Attack, Strength, Defense, Agility, Spirit). */
  meetsReq(gear) {
    return unmetReqs(gear, (stat) => this.level(stat)).length === 0;
  }

  /**
   * Take off any worn piece whose level requirements the hunter no longer meets: the guild master can raise them
   * from the admin Balance tab (src/data/statOverrides.js). The piece stays in the hunter's gear; only what is worn
   * changes. Returns the pieces taken off.
   */
  takeOffUnmet() {
    const off = [];
    const w = gearById(this.data.weapon);
    if (w && !this.meetsReq(w)) {
      this.data.weapon = null;
      off.push(w);
    }
    for (const [slot, id] of Object.entries(this.data.armor || {})) {
      const g = id ? gearById(id) : null;
      if (!g || this.meetsReq(g)) continue;
      this.data.armor[slot] = null;
      if (slot === 'quiver') this.dumpQuiver();
      off.push(g);
    }
    if (off.length) this.save();
    return off;
  }

  /** True when the weapon in hand (or any weapon item) takes both hands, so no shield can be carried. */
  weaponBlocksShield(item = this.weaponItem) {
    return blocksShield(item);
  }

  /** Drop the shield if a two-handed weapon is worn. Returns true when one was put away. */
  enforceShieldRule() {
    if (!this.data.armor?.shield || !this.weaponBlocksShield()) return false;
    this.data.armor.shield = null;
    this.save();
    return true;
  }

  /**
   * Wear a piece or take it off. Returns false when nothing changed. `force` skips the bag-room check, for a
   * piece that leaves the bag anyway (tossed, or put in the storage crate).
   */
  toggleWear(id, { force = false, restoring = false } = {}) {
    const g = gearById(id);
    if (!g || !this.crafted(id) || this.storedGear(id)) return false;
    const off = this.worn(id);
    if (!off && !this.meetsReq(g)) return false;
    // Taking a piece off (or swapping one out) puts it back in the bag, which needs a free slot.
    if (!force && !this.wearFits(id)) return false;
    // A shield cannot be worn with a two-handed weapon; a two-handed weapon puts the shield away.
    if (!off && g.type === 'armor' && g.slot === 'shield' && this.weaponBlocksShield()) return false;
    if (g.type === 'armor') this.data.armor[g.slot] = off ? null : id;
    else this.data.weapon = off ? null : id;
    if (!off && g.type === 'weapon') this.enforceShieldRule();
    if (g.slot === 'mount') this.noteMounts();
    this.save();
    if (!off && !restoring) this.act('equip', 1, g.type);
    if (g.slot === 'quiver') {
      if (off) this.dumpQuiver();
      else {
        if (!this.data.ammo && this.good('iron_arrow') > 0) this.data.ammo = 'iron_arrow';
        this.refillQuiver();
      }
    }
    return true;
  }

  /** Undo a refused transfer without replacing a newer loadout or advancing an equip objective. */
  restoreWorn(id) {
    const g = gearById(id);
    if (!g || (g.type === 'armor' ? this.data.armor[g.slot] : this.data.weapon)) return false;
    if (g.type === 'weapon' && this.data.armor.shield && blocksShield(g.item)) return false;
    return this.toggleWear(id, { restoring: true });
  }

  /**
   * Unequip a crafted piece and take it out of the bag so it can be tossed.
   * The carving knife is a starting tool and cannot leave the hunt.
   */
  releaseCrafted(id, { transfer = false } = {}) {
    if (!id || id === 'knife' || !this.crafted(id) || this.storedGear(id)) return false;
    const g = gearById(id);
    // A mount is never sold, dropped or broken down. It leaves only in a trade or an Exchange listing World 1
    // allowed (`transfer`: World 1 checked that it is tradeable, src/data/market.js).
    if (!g || (isMountGear(g) && !transfer)) return false;
    if (!transfer && !this.canUnloadGear(id)) return false;
    if (this.worn(id)) this.toggleWear(id, { force: true });
    this.onSpend?.('gear', id, 1);
    delete this.data.crafted[id];
    // The enchantment was bound to that piece and leaves with it.
    if (this.data.enchants) delete this.data.enchants[id];
    // So is a silver or gold upgrade.
    if (this.data.upgrades) delete this.data.upgrades[id];
    if (isMountGear(g)) this.noteMounts();
    this.save();
    return true;
  }

  /** {helm:'budgeset',...} describing which pieces are on the hero and which set styles them. */
  armorLook() {
    const look = {};
    for (const s of ARMOR_SLOTS) {
      // A ring is too small to see; a mount is not on the hunter's body (it shows when they ride it).
      if (s === 'ring' || s === 'mount') continue;
      const g = gearById(this.data.armor[s]);
      // A necklace, a cape or a quiver is its own piece, not part of a set: the look names the piece.
      if (g) look[s] = s === 'neck' || s === 'cape' || s === 'quiver' ? g.id : g.set;
    }
    return look;
  }

  get defense() {
    return armorDefense(this.data.armor, this.weaponItem);
  }

  get reduction() {
    return armorReduction(this.data.armor, this.weaponItem);
  }

  setComplete(setId) {
    return corePieces(setId).every((g) => this.worn(g.id));
  }

  get activeSets() {
    // The skills ask for this several times a frame. Only a set with a piece on the hunter can be complete, so only
    // those are looked through for the rest of their pieces.
    const worn = new Set(CORE_SLOTS.map((slot) => this.data.armor[slot] && gearById(this.data.armor[slot])?.set));
    return SETS.filter((s) => worn.has(s.id) && this.setComplete(s.id));
  }

  /** Worn pieces that carry a stat of their own (spell books). */
  get wornPieces() {
    return ARMOR_SLOTS.map((s) => gearById(this.data.armor[s])).filter(Boolean);
  }

  get bookWorn() {
    return !!gearById(this.data.armor.book);
  }

  /** Summed stat bonuses from complete sets and from individual worn pieces. */
  get gearBonus() {
    const b = { hp: 0, mana: 0, stamina: 0, melee: 0, spell: 0, ranged: 0, crit: 0 };
    for (const s of this.activeSets) for (const k of Object.keys(b)) b[k] += s[k] || 0;
    // Worn pieces and the weapon in hand both count, so a bonus set on a weapon in the balance tool applies.
    const pieces = [...this.wornPieces, gearById(this.data.weapon)].filter(Boolean);
    for (const g of pieces) if (g.bonus) for (const k of Object.keys(g.bonus)) b[k] = (b[k] || 0) + (Number(g.bonus[k]) || 0);
    // Silver and gold upgrades: +0.5% crit for each step on the weapon in hand, +1% evade for each step on the armor worn.
    b.crit += critFromUpgrade(this.data.weapon, this.data.upgrades);
    b.evade = evadeFromUpgrades(Object.values(this.data.armor || {}), this.data.upgrades, gearById);
    return b;
  }

  /* ------------------------------ upgrades ------------------------------- */

  /** A piece's silver or gold upgrade, 0..3. */
  upgradeOf(gearId) {
    return upgradeLevel(this.data.upgrades?.[gearId]);
  }

  /** What the next upgrade of a piece costs and needs, or null when it is at +3 or cannot be upgraded. */
  nextUpgrade(gearId) {
    if (!upgradeable(gearById(gearId))) return null;
    const now = this.upgradeOf(gearId);
    return now >= MAX_UPGRADE ? null : UPGRADES[now + 1];
  }

  /** Why a piece cannot be upgraded now, or '' when it can. */
  upgradeBlock(gearId) {
    const g = gearById(gearId);
    if (!g || !this.crafted(gearId) || this.storedGear(gearId)) return 'Choose gear from your bag.';
    if (!upgradeable(g)) return 'Only weapons and armor take an upgrade.';
    const step = this.nextUpgrade(gearId);
    if (!step) return `Already at +${MAX_UPGRADE}.`;
    if (this.level('smithing') < step.smith) return `Needs Smithing ${step.smith}.`;
    const name = GOODS[step.bar]?.name?.toLowerCase() || step.bar;
    if (this.good(step.bar) < step.bars) return `Needs ${step.bars} ${name}${step.bars > 1 ? 's' : ''} (you have ${this.good(step.bar)}).`;
    return '';
  }

  /**
   * Upgrade a piece one step: +1 and +2 spend silver bars, +3 a gold bar. Returns { upgrade, level } (the new
   * Smithing level on a level up, else 0) or null.
   */
  upgradeGear(gearId) {
    if (this.upgradeBlock(gearId)) return null;
    const step = this.nextUpgrade(gearId);
    this.onSpend?.('good', step.bar, step.bars);
    this.data.goods[step.bar] = this.good(step.bar) - step.bars;
    if (!this.data.goods[step.bar]) delete this.data.goods[step.bar];
    this.data.upgrades = { ...this.data.upgrades, [gearId]: step.level };
    const level = this.addXp('smithing', step.xp);
    this.save();
    this.act('upgrade', 1, gearId);
    return { upgrade: step.level, level };
  }

  /** Health from gear, plus 10 (by default) for every Stamina level above 1. */
  get bonusHp() {
    return this.gearBonus.hp + staminaHp(this.level('stamina'));
  }

  /** Gear spirit plus one point (by default) for every Spirit level above 1. */
  get bonusMana() {
    return this.gearBonus.mana + spiritMana(this.level('spirit'));
  }

  get weaponItem() {
    const g = gearById(this.data.weapon);
    return g ? g.item : null;
  }

  ownedCount() {
    return GEAR.filter((g) => this.crafted(g.id)).length;
  }

  totalKills() {
    let n = 0;
    for (const v of Object.values(this.data.kills || {})) n += v | 0;
    return n;
  }

  get classId() {
    return this.data.skills?.classId || null;
  }

  get className() {
    return CLASSES[this.classId]?.name || '';
  }

  skillPoints() {
    const earned = skillPointsEarned(this.classId, this.hunterLevel);
    const spent = talentSpent(this.data.skills, this.classId);
    return { earned, spent, left: Math.max(0, earned - spent) };
  }

  /** Points spent in one talent path. */
  pathPoints(pathId) {
    return pathPoints(this.data.skills, pathId);
  }

  attrRank(id) {
    return (this.data.skills?.attrs && this.data.skills.attrs[id]) || 0;
  }

  raiseAttr(id) {
    const def = attrDef(this.classId, id);
    if (!def) return false;
    const rank = this.attrRank(id);
    if (rank >= def.max) return false;
    if (this.skillPoints().left < 1) return false;
    if (!this.data.skills.attrs) this.data.skills.attrs = {};
    this.data.skills.attrs[id] = rank + 1;
    this.save();
    return true;
  }

  weaponRank(id) {
    return (this.data.skills?.weapons && this.data.skills.weapons[id]) || 0;
  }

  raiseWeapon(id) {
    const def = weaponDef(this.classId, id);
    if (!def) return false;
    const rank = this.weaponRank(id);
    if (rank >= def.max) return false;
    if (this.skillPoints().left < 1) return false;
    if (!this.data.skills.weapons) this.data.skills.weapons = {};
    this.data.skills.weapons[id] = rank + 1;
    this.save();
    return true;
  }

  hasSkill(id) {
    return holdsSkill(this.data.skills, id);
  }

  /** Ranks taken in a talent (0 when none). */
  talentRank(id) {
    return this.data.skills?.learned?.[id] | 0;
  }

  /** Taught by a class trainer. */
  isTrained(id) {
    return !!this.data.skills?.trained?.[id];
  }

  equipped() {
    return (this.data.skills?.equipped || emptySkillSlots()).slice();
  }

  setClass(id) {
    if (!CLASSES[id] || this.classId === id) return false;
    this.data.skills = blankSkills(id);
    this.save();
    return true;
  }

  /** Why a talent cannot take another rank right now, or null when it can. */
  talentBlock(id) {
    const sk = SKILLS[id];
    const s = this.data.skills;
    if (!sk || sk.source === 'trainer' || sk.classId !== s.classId) return 'Not a talent of your class.';
    if (this.talentRank(id) >= (sk.max || 1)) return 'Fully learned.';
    if (!tierOpen(s, id)) return `Spend ${TIER_POINTS[sk.tier]} points in ${sk.pathName} to open this.`;
    if (this.skillPoints().left < (sk.cost || 1)) return 'No talent points left.';
    return null;
  }

  /** Spend a talent point on a talent or capstone. */
  learn(id) {
    if (this.talentBlock(id)) return false;
    const s = this.data.skills;
    s.learned[id] = this.talentRank(id) + 1;
    this.save();
    this.act('talent', 1, id);
    return true;
  }

  /** Why a class trainer cannot teach this skill yet, or null when they can. */
  trainBlock(id) {
    const sk = SKILLS[id];
    if (!sk || sk.source !== 'trainer') return 'Not a trainer skill.';
    if (sk.classId !== this.classId) return `Only a ${CLASSES[sk.classId]?.name || 'class'} can learn this.`;
    if (this.isTrained(id)) return 'Already learned.';
    if ((this.hunterLevel || 1) < sk.level) return `Requires level ${sk.level}.`;
    if (this.gold < sk.gold) return `Costs ${sk.gold} gold.`;
    return null;
  }

  /** A class trainer teaches a skill: costs gold. Returns true when learned. */
  train(id) {
    if (this.trainBlock(id)) return false;
    const sk = SKILLS[id];
    this.data.gold = this.gold - sk.gold;
    this.onSpend?.('gold', 'gold', sk.gold);
    this.data.skills.trained[id] = true;
    this.save();
    this.act('train', 1, id);
    return true;
  }

  equip(slot, id) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SKILL_SLOTS.length) return false;
    const s = this.data.skills;
    if (id == null) {
      s.equipped[slot] = null;
      this.save();
      return true;
    }
    const sk = SKILLS[id];
    if (!sk || !this.hasSkill(id) || sk.kind === 'passive') return false;
    for (let i = 0; i < SKILL_SLOTS.length; i++) if (s.equipped[i] === id) s.equipped[i] = null;
    s.equipped[slot] = id;
    this.save();
    return true;
  }

  /* -------------------------------- pets -------------------------------- */
  get pets() {
    return this.data.pets || normalizePets(null);
  }

  ownsPet(id) {
    return this.classId === 'ranger' && this.pets.owned.includes(id);
  }

  /** Why the stable master cannot tame this pet yet, or null when they can. */
  tameBlock(id) {
    const pet = PETS[id];
    if (!pet) return 'No such pet.';
    if (this.classId !== 'ranger') return 'Only Rangers keep pets.';
    if (this.ownsPet(id)) return 'Already yours.';
    if ((this.hunterLevel || 1) < pet.level) return `Requires level ${pet.level}.`;
    if (this.gold < pet.gold) return `Costs ${pet.gold} gold.`;
    return null;
  }

  tamePet(id) {
    if (this.tameBlock(id)) return false;
    this.data.gold = this.gold - PETS[id].gold;
    this.onSpend?.('gold', 'gold', PETS[id].gold);
    this.data.pets = normalizePets({ owned: [...this.pets.owned, id], active: id });
    this.save();
    this.act('tame', 1, id);
    return true;
  }

  setActivePet(id) {
    if (!this.ownsPet(id)) return false;
    this.data.pets = normalizePets({ ...this.pets, active: id });
    this.save();
    return true;
  }

  get activePet() {
    return this.classId === 'ranger' ? this.pets.active : null;
  }

  /* ------------------------------- mounts ------------------------------- */
  /**
   * A mount is a gear piece (src/data/catalog.js): owning one is having its piece, and the one worn in the Mount
   * slot is the one the Mount key calls. `data.mounts` is a plain record of the same thing, kept in step.
   */
  /** The mounts this hunter has, and the one in the Mount slot (null with the slot empty). */
  get mounts() {
    return { owned: ownedMounts(this.data.crafted), active: this.activeMount };
  }

  ownsMount(id) {
    return isMountKind(id) && this.crafted(mountGearId(id));
  }

  /** Keep the saved record of the mounts in step with the gear. */
  noteMounts() {
    const claimed = normalizeMounts(this.data.mounts).claimed;
    this.data.mounts = { ...this.mounts, gear: true, ...(claimed ? { claimed } : {}) };
  }

  /** The mount in the Mount slot (the one the Mount key calls), or null with the slot empty. */
  get activeMount() {
    return mountOfGear(this.data.armor?.mount);
  }

  /** True when a new mount piece has somewhere to go: the empty Mount slot, or a free bag slot. */
  mountRoom(goods = {}) {
    return !this.data.armor?.mount || this.wouldFit({ goods, gear: 1 });
  }

  /**
   * Put a mount's piece in the hunter's gear: into the Mount slot when that is empty (or when `equip` asks for this
   * one, the mount ridden until now going back to the bag), otherwise into the bag. False when they have it already.
   */
  grantMount(id, { equip = false } = {}) {
    if (!isMountKind(id) || this.ownsMount(id)) return false;
    const piece = mountGearId(id);
    this.data.crafted[piece] = true;
    if (!this.data.armor) this.data.armor = {};
    if (equip || !this.data.armor.mount) this.data.armor.mount = piece;
    this.noteMounts();
    return true;
  }

  /**
   * Why the riding stable cannot sell this mount yet, or null when it can. `crypto`: paid in dollars, not gold.
   * `left`: how many of a limited mount are still for sale, when the server has said.
   */
  buyMountBlock(id, { crypto = false, left } = {}) {
    const why = mountBlock(id, { level: this.hunterLevel || 1, gold: this.gold, owned: this.mounts.owned, crypto, left });
    if (why || crypto) return why;
    return this.mountRoom() ? null : `${INVENTORY_FULL}: your Mount slot is taken, so make room in the bag.`;
  }

  /**
   * Mounts the account paid for in crypto belong to every hunter on it. Adds the pieces this hunter does not have
   * (no gold, no level check and no bag-room check: the payment is on the server's record) and, when `activate` is
   * one of them, puts that one in the Mount slot. True when anything was added.
   */
  claimMounts(ids, activate = null) {
    // Each account-paid mount is handed to a hunter once: one they traded away is not given back. The mount just
    // bought (`activate`, from the pay window) is handed over whatever the record says.
    const claimed = new Set(normalizeMounts(this.data.mounts).claimed || []);
    const fresh = (Array.isArray(ids) ? ids : []).filter((id, i, all) => isMountKind(id) && (id === activate || !claimed.has(id)) && all.indexOf(id) === i);
    const added = fresh.filter((id) => !this.ownsMount(id));
    const unmarked = fresh.filter((id) => !claimed.has(id));
    if (unmarked.length) {
      this.data.mounts = { ...normalizeMounts(this.data.mounts), gear: true, claimed: MOUNT_ORDER.filter((id) => claimed.has(id) || unmarked.includes(id)) };
    }
    if (!added.length) {
      if (unmarked.length) this.save();
      return false;
    }
    // With the slot empty and no choice made, the best one this hunter's level lets them ride goes into it.
    const rideable = [...MOUNT_ORDER].reverse().find((id) => added.includes(id) && (this.hunterLevel || 1) >= MOUNTS[id].level);
    const first = added.includes(activate) ? activate : !this.data.armor?.mount ? rideable || null : null;
    if (first) this.grantMount(first, { equip: true });
    for (const id of added) this.grantMount(id);
    this.save();
    return true;
  }

  /** Why a mount whistle cannot be blown, or '' when it can. */
  unlockMountBlock(id) {
    const mount = GOODS[id]?.mount;
    if (!isMountKind(mount) || !MOUNTS[mount].drop || !this.good(id)) return 'That is not a mount whistle.';
    if (this.ownsMount(mount)) return `You have the ${MOUNTS[mount].name} already.`;
    return this.mountRoom({ [id]: -1 }) ? '' : `${INVENTORY_FULL}: your Mount slot is taken, so make room in the bag.`;
  }

  /**
   * Blow a mount whistle: it is spent, and the mount it calls joins the hunter's gear (the Mount slot when that is
   * empty, else the bag). A second whistle for a mount they have stays in the bag.
   */
  unlockMount(id) {
    if (this.unlockMountBlock(id)) return false;
    const mount = GOODS[id].mount;
    this.onSpend?.('good', id, 1);
    if (!--this.data.goods[id]) delete this.data.goods[id];
    this.grantMount(mount);
    this.save();
    return true;
  }

  /** Buy a mount for gold: its piece goes into the Mount slot when that is empty, else into the bag. */
  buyMount(id) {
    if (this.buyMountBlock(id)) return false;
    this.data.gold = this.gold - MOUNTS[id].gold;
    this.onSpend?.('gold', 'gold', MOUNTS[id].gold);
    this.grantMount(id);
    this.save();
    this.act('mount', 1, id);
    return true;
  }

  /** Put a mount the hunter carries into the Mount slot. False when it is there already, stored away or not theirs. */
  setActiveMount(id) {
    const piece = mountGearId(id);
    if (!this.ownsMount(id) || this.worn(piece) || this.storedGear(piece)) return false;
    return this.toggleWear(piece);
  }

  /* ----------------------- weaving and leatherworking ----------------------- */
  knowsPattern(id) {
    return !!this.data.patternsKnown?.[id];
  }

  /** Why the trainer will not teach a weaving pattern or a leatherworking blueprint yet, or '' when they can. */
  learnPatternBlock(id) {
    const p = learnable(id);
    if (!p) return 'No such pattern.';
    if (this.knowsPattern(id)) return 'Already learned.';
    const skill = learnSkill(p);
    if (this.level(skill) < p.level) return `Needs ${LEVEL_SKILLS[skill].name} ${p.level}.`;
    if (this.gold < learnCost(p)) return `Needs ${learnCost(p)} gold.`;
    return '';
  }

  learnPattern(id) {
    if (this.learnPatternBlock(id)) return false;
    const cost = learnCost(learnable(id));
    this.data.gold = this.gold - cost;
    this.onSpend?.('gold', 'gold', cost);
    this.data.patternsKnown = { ...this.data.patternsKnown, [id]: true };
    this.save();
    this.act('learn-pattern', 1, id);
    return true;
  }

  /** The bag change `n` goes of a spin, weave or tan recipe would make: { goods, materials }. */
  textileCost(rec, n) {
    const goods = {};
    const materials = {};
    for (const [id, need] of Object.entries(rec.goods)) goods[id] = -need * n;
    for (const [id, need] of Object.entries(rec.parts)) materials[id] = -need * n;
    goods[rec.out] = (goods[rec.out] || 0) + rec.n * n;
    return { goods, materials };
  }

  /** How many goes of a spin, weave or tan recipe the bag's materials cover. */
  textileHave(rec) {
    let n = Infinity;
    for (const [id, need] of Object.entries(rec.goods)) n = Math.min(n, Math.floor(this.good(id) / need));
    for (const [id, need] of Object.entries(rec.parts)) n = Math.min(n, Math.floor(this.count(id) / need));
    return Number.isFinite(n) ? n : 0;
  }

  /** The most goes that can run now, by level, materials and bag room. */
  textileCan(rec) {
    if (!rec || this.level(learnSkill(rec)) < rec.level) return 0;
    for (let n = this.textileHave(rec); n >= 1; n--) if (this.wouldFit(this.textileCost(rec, n))) return n;
    return 0;
  }

  /** Why a spin, weave or tan recipe cannot run: 'unknown', 'weave:N' or 'leather:N', 'parts', 'bag' or ''. */
  textileLock(rec) {
    if (!rec) return 'unknown';
    if (this.level(learnSkill(rec)) < rec.level) return `${LOCK_WORD[learnSkill(rec)]}:${rec.level}`;
    if (this.textileHave(rec) < 1) return 'parts';
    return this.textileCan(rec) < 1 ? 'bag' : '';
  }

  /**
   * Run a recipe up to `all` times (true: as many as the bag allows, false: once). `batch` is how many goes a running
   * batch still has to make, this one included: a step goes ahead when the whole rest of it fits, as smelt() does.
   */
  runTextile(rec, all, batch, act) {
    if (!rec || this.level(learnSkill(rec)) < rec.level) return 0;
    const have = this.textileHave(rec);
    const fits = (k) => have >= k && this.wouldFit(this.textileCost(rec, k));
    let n;
    if (all === true) n = this.textileCan(rec);
    else {
      const want = Math.max(1, Math.floor(Number(all) || 1));
      if (batch > want) n = fits(batch) ? want : 0;
      else for (n = Math.min(have, want); n > 0 && !fits(n);) n--;
    }
    if (n < 1) return 0;
    for (const [id, need] of Object.entries(rec.goods)) this.takeGood(id, need * n, false);
    for (const [id, need] of Object.entries(rec.parts)) this.takePart(id, need * n, false);
    // Room was checked above for the whole go: it is added straight, as smelt() does its bars.
    this.data.goods[rec.out] = this.good(rec.out) + rec.n * n;
    if (rec.xp > 0) this.addXp(learnSkill(rec), rec.xp * n);
    else this.save();
    this.act(act, rec.n * n, rec.id);
    return n * rec.n;
  }

  /** Spin fleece into wool. Returns how many skeins were made. */
  spinWool(breed, all = false, batch = 0) {
    return this.runTextile(SPINS[breed], all, batch, 'spin');
  }

  /** Weave wool into cloth, or pelts and wool into fur. Returns how many bolts were made. */
  weaveCloth(id, all = false, batch = 0) {
    return this.runTextile(WEAVES[id], all, batch, WEAVES[id]?.kind === 'fur' ? 'cure' : 'weave');
  }

  /** Tan hides into leather. Returns how many pieces of leather were made. */
  tanHide(id, all = false, batch = 0) {
    return this.runTextile(TANS[id], all, batch, 'tan');
  }

  /* ------------------------------- enchanting ------------------------------- */
  knowsEnchant(id) {
    return !!this.data.enchantsKnown?.[id];
  }

  /** Why the Enchanting Trainer will not teach an enchantment yet, or '' when it can. */
  learnEnchantBlock(id) {
    const e = enchantById(id);
    if (!e) return 'No such enchantment.';
    if (this.knowsEnchant(id)) return 'Already learned.';
    if (this.level('enchanting') < e.level) return `Needs Enchanting ${e.level}.`;
    if (this.gold < learnGold(e)) return `Needs ${learnGold(e)} gold.`;
    return '';
  }

  learnEnchant(id) {
    if (this.learnEnchantBlock(id)) return false;
    const e = enchantById(id);
    this.data.gold = this.gold - learnGold(e);
    this.onSpend?.('gold', 'gold', learnGold(e));
    this.data.enchantsKnown = { ...this.data.enchantsKnown, [id]: true };
    this.save();
    this.act('learn-enchant', 1, id);
    return true;
  }

  /** The enchantment bound to a gear piece, or null. */
  enchantOf(gearId) {
    return enchantById(this.data.enchants?.[gearId]);
  }

  /** Gear the hunter can enchant: everything owned and not in the storage box. */
  enchantableGear() {
    return GEAR.filter((g) => this.crafted(g.id) && !this.storedGear(g.id) && !isMountGear(g));
  }

  /** Why an enchantment cannot be bound to a piece, or '' when it can. */
  enchantBlock(gearId, id) {
    const g = gearById(gearId);
    const e = enchantById(id);
    if (!g || !this.crafted(gearId) || this.storedGear(gearId)) return 'Choose gear from your bag.';
    if (!e) return 'Choose an enchantment.';
    if (!this.knowsEnchant(id)) return 'Learn it from the Enchanting Trainer first.';
    if (!fitsGear(e, g)) return e.target === 'weapon' ? 'That enchantment is for weapons.' : 'That enchantment is for armor.';
    if (this.level('enchanting') < e.level) return `Needs Enchanting ${e.level}.`;
    for (const c of essenceCost(e)) if (this.good(c.id) < c.n) return `Needs ${c.n} ${c.name} (you have ${this.good(c.id)}).`;
    return '';
  }

  /** Bind an enchantment to a piece. Returns { level } (the new Enchanting level on a level up, else 0) or null. */
  enchantGear(gearId, id) {
    if (this.enchantBlock(gearId, id)) return null;
    const e = enchantById(id);
    for (const c of essenceCost(e)) {
      this.onSpend?.('good', c.id, c.n);
      this.data.goods[c.id] = this.good(c.id) - c.n;
      if (!this.data.goods[c.id]) delete this.data.goods[c.id];
    }
    this.data.enchants = { ...this.data.enchants, [gearId]: id };
    const level = this.addXp('enchanting', applyXp(e));
    this.save();
    this.act('enchant', 1, id);
    return { level };
  }

  /** Why a piece cannot be disenchanted, or '' when it can. */
  disenchantBlock(gearId) {
    const g = gearById(gearId);
    if (!g || !this.crafted(gearId) || this.storedGear(gearId)) return 'Choose gear from your bag.';
    if (gearId === 'knife' || gearId.startsWith('__') || isMountGear(g)) return 'That cannot be disenchanted.';
    const granted = this.data.debugGranted;
    if (granted?.items?.includes(gearId) || granted?.weapon === gearId) return 'That cannot be disenchanted.';
    if (this.worn(gearId)) return 'Take it off first.';
    return '';
  }

  /**
   * Break a piece down into essence: the piece (and any enchantment on it) is gone, and a random amount of essence
   * of its grade, and maybe of the grade below, goes into the bag. Returns { gained, xp, level } or null.
   * `rand` (0..1) is for tests.
   */
  disenchant(gearId, rand = Math.random) {
    if (this.disenchantBlock(gearId)) return null;
    const lv = gearLevel(gearById(gearId));
    const gained = rollDisenchant(lv, rand);
    if (!this.releaseCrafted(gearId)) return null;
    // Essence stacks past a full bag rather than being lost: the piece it came from has just left the bag.
    for (const [id, n] of Object.entries(gained)) this.data.goods[id] = this.good(id) + n;
    const xp = disenchantXp(lv);
    const level = this.addXp('enchanting', xp);
    this.save();
    this.act('disenchant', 1, gearId);
    return { gained, xp, level };
  }

  /** Enchantments on the weapon in hand and on the armor worn. */
  get wornEnchants() {
    const weapon = this.enchantOf(this.data.weapon);
    const armor = ARMOR_SLOTS.map((s) => this.enchantOf(this.data.armor?.[s])).filter(Boolean);
    return { weapon, armor, all: weapon ? [weapon, ...armor] : armor };
  }

  /** Tell the journal the hunter did something a quest step can ask for (see src/data/questActs.js). */
  act(name, n = 1, detail = null) {
    try { this.onAct?.(name, n, detail); } catch { /* a quest hook must never break play */ }
  }

  /* ----------------------------- skill levels ----------------------------- */
  xp(id) {
    return this.data.xp[id] || 0;
  }

  level(id) {
    return levelForXp(this.xp(id), id);
  }

  /**
   * Adds XP and returns the new level when the skill levelled up, otherwise 0. The guild master's XP multiplier
   * (double XP, src/data/statOverrides.js) applies here, to everything the game itself awards. `raw` is for XP World 1
   * already multiplied and saved (applyServerReward), so it is not multiplied twice.
   */
  addXp(id, amount, { raw = false } = {}) {
    if (!LEVEL_SKILLS[id] || !(amount > 0)) return 0;
    if (!raw) amount = boostedXp(amount);
    const before = this.level(id);
    // Up to the top of this skill's table, or what the hunter already holds if the guild master has since lowered it.
    const total = Math.min(Math.max(xpForLevel(MAX_LEVEL, id), this.xp(id)), this.xp(id) + amount);
    this.data.xp[id] = Math.round(total * 10) / 10;
    this.save();
    const after = this.level(id);
    // Stamina raises max health, so the hunter's vitals follow its level at once.
    if (after > before) this.onLevel?.(id, after);
    return after > before ? after : 0;
  }

  get totalLevel() {
    return SKILL_ORDER.reduce((n, id) => n + this.level(id), 0);
  }

  /** Which of Strength, Attack and Defense attacking monsters trains (all three when unset). */
  get trainFocus() {
    return normalizeFocus(this.data.trainFocus);
  }

  /** Turns a trainable stat on or off for attack XP; the last one selected cannot be turned off. */
  toggleTrainFocus(id) {
    const cur = this.trainFocus;
    if (!TRAINABLE.includes(id)) return false;
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (!next.length) return false;
    this.data.trainFocus = normalizeFocus(next);
    this.save();
    return true;
  }

  /** Overall hunter level: one level for every five levels across the combat stats. */
  get hunterLevel() {
    return hunterLevel((id) => this.level(id));
  }

  get totalXp() {
    return SKILL_ORDER.reduce((n, id) => n + this.xp(id), 0);
  }

  /* ---------------------------- gathered goods ---------------------------- */
  good(id) {
    return this.data.goods[id] | 0;
  }

  /** Ids of the gear on the hunter: the weapon and each armor piece. They take no bag slot. */
  wornIds(weapon = this.data.weapon, armor = this.data.armor) {
    return [weapon, ...Object.values(armor || {})].filter((id) => typeof id === 'string' && id);
  }

  bagSlotsUsed(worn = this.wornIds()) {
    const stored = this.data.storage.filter((s) => s && s.k === 'gear').map((s) => s.id);
    return bagSlotsFrom({
      goods: this.data.goods,
      materials: this.data.materials,
      crafted: this.data.crafted,
      storedGear: stored,
      worn,
    });
  }

  /**
   * Whether wearing or taking off `id` leaves the bag within its slots. A piece taken off, or one swapped out
   * (and a shield put away for a two-handed weapon), goes back into the bag and needs a free slot there.
   */
  wearFits(id) {
    const g = gearById(id);
    if (!g) return false;
    const off = this.worn(id);
    let weapon = this.data.weapon;
    const armor = { ...(this.data.armor || {}) };
    if (g.type === 'armor') armor[g.slot] = off ? null : id;
    else weapon = off ? null : id;
    if (!off && g.type === 'weapon' && armor.shield && blocksShield(g.item)) armor.shield = null;
    const next = this.bagSlotsUsed(this.wornIds(weapon, armor));
    return this.fitsBag(next + (off && g.slot === 'quiver' ? this.unloadSlots() : 0));
  }

  fitsBag(nextUsed) {
    const used = this.bagSlotsUsed();
    if (nextUsed <= used) return true;
    return nextUsed <= BAG_SLOTS;
  }

  roomFor(kind, id) {
    const current = kind === 'good' ? this.good(id) : this.count(id);
    const used = this.bagSlotsUsed();
    const remaining = Math.max(0, BAG_SLOTS - used);
    return roomForCount(current, remaining, kind === 'good' ? stackMaxOf(id) : undefined) + (kind === 'good' ? this.quiverRoom(id) : 0);
  }

  /** How many more of an arrow the worn quiver takes by itself, past what the bag holds: 0 for any it is not loaded with. */
  quiverRoom(id) {
    if (!this.data.armor?.quiver || !ARROW_TYPES.includes(id)) return 0;
    if (this.data.ammo && this.data.ammo !== id) return 0;
    const load = this.data.quiverLoad;
    if (load?.n > 0 && load.id !== id) return 0;
    return Math.max(0, QUIVER_MAX - (load?.n | 0));
  }

  /** Arrows of one kind the hunter carries, in the bag and in the quiver. */
  arrowsCarried(id) {
    const load = this.data.quiverLoad;
    return this.good(id) + (load?.id === id ? load.n | 0 : 0);
  }

  /**
   * The most of a craft, up to `cap`, that leaves a bag that fits: `goodsFor(n)` is what n of them add and take.
   * A full bag may refuse one yet take ten, because the parts used up free their slots.
   */
  mostThatFit(cap, goodsFor) {
    for (let n = cap; n >= 1; n--) if (this.wouldFit({ goods: goodsFor(n) })) return n;
    return 0;
  }

  /**
   * Puts what a craft made in the bag, all of it. Its room was checked before the parts were taken (mostThatFit);
   * addGood would check again and lose what a bag past its slots cannot take, with the parts already gone.
   */
  bagMade(id, n) {
    this.data.goods[id] = this.good(id) + n;
    if (this.data.armor?.quiver && ARROW_TYPES.includes(id) && !this.data.ammo) this.data.ammo = id;
    this.save();
    if (id === this.data.ammo) this.refillQuiver();
  }

  /**
   * How much of each body item the bag can take, by the item's index: { [i]: amount }.
   * Items are counted in order against the same free slots, so "take all" never promises
   * the last slot twice. World 1 takes no more than this and leaves the rest on the body.
   */
  roomForBody(items = []) {
    let free = Math.max(0, BAG_SLOTS - this.bagSlotsUsed());
    const totals = new Map();
    let quiverId = null;
    let quivered = 0;
    const room = {};
    for (const it of items) {
      const i = Number(it?.i);
      if (!Number.isInteger(i)) continue;
      const amount = Math.max(0, Math.floor(Number(it.amount) || 0));
      const id = String(it.id || '');
      if (it.kind === 'gold' || it.kind === 'xp') { room[i] = amount; continue; }
      if (it.kind === 'gear') {
        const g = gearById(id);
        // Already carried: the server's grant is a no-op, so the body may let it go.
        if (!g || this.crafted(id) || isToolGear(g) || totals.has('gear:' + id)) room[i] = 1;
        else if (free > 0) { free--; totals.set('gear:' + id, 1); room[i] = 1; }
        else room[i] = 0;
        continue;
      }
      const good = it.kind === 'good';
      if (good && GOODS[id]?.session) { room[i] = amount; continue; }
      if (good ? !GOODS[id] : !MATERIALS[id]) { room[i] = 0; continue; }
      const key = (good ? 'good:' : 'part:') + id;
      const max = good ? stackMaxOf(id) : undefined;
      const current = totals.has(key) ? totals.get(key) : (good ? this.good(id) : this.count(id));
      // Arrows the quiver takes use no bag room. It holds one kind, so only the first kind here can go in it.
      const loaded = good && (!quiverId || quiverId === id) ? Math.min(amount, this.quiverRoom(id) - quivered) : 0;
      if (loaded) {
        quiverId = id;
        quivered += loaded;
      }
      const fit = Math.min(amount - loaded, roomForCount(current, free, max));
      free -= stackSlots(current + fit, max) - stackSlots(current, max);
      totals.set(key, current + fit);
      room[i] = loaded + fit;
    }
    return room;
  }

  wouldFit({ goods = {}, materials = {}, gear = 0 } = {}) {
    const nextGoods = { ...this.data.goods };
    const nextMats = { ...this.data.materials };
    for (const [id, d] of Object.entries(goods)) {
      const n = (nextGoods[id] | 0) + (d | 0);
      if (n < 0) return false;
      if (n) nextGoods[id] = n;
      else delete nextGoods[id];
    }
    for (const [id, d] of Object.entries(materials)) {
      const n = (nextMats[id] | 0) + (d | 0);
      if (n < 0) return false;
      if (n) nextMats[id] = n;
      else delete nextMats[id];
    }
    const stored = this.data.storage.filter((s) => s && s.k === 'gear').map((s) => s.id);
    const after = bagSlotsFrom({
      goods: nextGoods,
      materials: nextMats,
      crafted: this.data.crafted,
      storedGear: stored,
      worn: this.wornIds(),
    }) + (gear | 0);
    return this.fitsBag(after);
  }

  addGood(id, n = 1, echo = true) {
    n = n | 0;
    if (!GOODS[id] || n < 1) return 0;
    const add = GOODS[id].session ? n : Math.min(n, this.roomFor('good', id));
    if (add < 1) return 0;
    this.data.goods[id] = this.good(id) + add;
    if (echo) this.save();
    if (!this._filling && this.data.armor?.quiver && ARROW_TYPES.includes(id) && (id === this.data.ammo || !this.data.ammo)) {
      if (!this.data.ammo) this.data.ammo = id;
      this.refillQuiver();
    }
    return add;
  }

  addPart(id, n = 1, echo = true) {
    n = n | 0;
    if (!MATERIALS[id] || n < 1) return 0;
    const add = Math.min(n, this.roomFor('part', id));
    if (add < 1) return 0;
    this.data.materials[id] = this.count(id) + add;
    if (echo) this.save();
    return add;
  }

  // Preflighted crafts defer the save until the output is in the bag. Still report every spend.
  takeGood(id, n = 1, save = true) {
    if (!GOODS[id] || !Number.isSafeInteger(n) || n < 1 || this.good(id) < n) return false;
    this.onSpend?.('good', id, n);
    this.data.goods[id] = this.good(id) - n;
    if (!this.data.goods[id]) delete this.data.goods[id];
    if (save) this.save();
    return true;
  }

  takePart(id, n = 1, save = true) {
    if (!MATERIALS[id] || !Number.isSafeInteger(n) || n < 1 || this.count(id) < n) return false;
    this.onSpend?.('material', id, n);
    this.data.materials[id] = this.count(id) - n;
    if (!this.data.materials[id]) delete this.data.materials[id];
    if (save) this.save();
    return true;
  }

  /** How many times a smelt recipe can run with the current bag. */
  /** How many of a smelt the bag's ore and coal cover, before the Smithing level and bag room are counted. */
  smeltHave(id) {
    const rec = SMELTS[id];
    if (!rec) return 0;
    return rec.ins.reduce((n, [good, need]) => Math.min(n, Math.floor(this.good(good) / need)), 999);
  }

  /** True when smelting n of a recipe leaves a bag that fits (the ore it uses up frees its slots too). */
  smeltFits(id, n) {
    const rec = SMELTS[id];
    if (!rec || n < 1) return false;
    const goods = {};
    for (const [good, need] of rec.ins) goods[good] = -need * n;
    goods[rec.out] = (goods[rec.out] || 0) + rec.n * n;
    return this.wouldFit({ goods });
  }

  /**
   * The most of a smelt that can run now. Bars can need a new slot before the ore they come from empties
   * its own, so a full bag may refuse one bar yet take a larger batch: every count is tried, not only the
   * smallest.
   */
  smeltCan(id) {
    const rec = SMELTS[id];
    if (!rec) return 0;
    if ((rec.level | 0) > this.level('smithing')) return 0;
    const have = this.smeltHave(id);
    for (let n = have; n >= 1; n--) if (this.smeltFits(id, n)) return n;
    return 0;
  }

  smeltLocked(id) {
    const rec = SMELTS[id];
    if (!rec) return 'unknown';
    if ((rec.level | 0) > this.level('smithing')) return `smith:${rec.level}`;
    if (this.smeltHave(id) < 1) return 'parts';
    if (this.smeltCan(id) < 1) return 'bag';
    return '';
  }

  /**
   * Run a named smelt. Pass `all` to drain the bag. `batch` is how many bars a running batch still has to make,
   * this one included: the step goes ahead when the whole rest of the batch fits, even if one bar alone would not.
   */
  smelt(id, all = false, batch = 0) {
    const rec = SMELTS[id];
    if (!rec || (rec.level | 0) > this.level('smithing')) return 0;
    let n = 0;
    if (all) n = this.smeltCan(id);
    else if (batch > 1) n = this.smeltHave(id) >= batch && this.smeltFits(id, batch) ? 1 : 0;
    else n = this.smeltHave(id) >= 1 && this.smeltFits(id, 1) ? 1 : 0;
    if (n < 1) return 0;
    for (const [good, need] of rec.ins) this.takeGood(good, need * n, false);
    // Room was checked above for the whole batch: the bars go in even while the ore still holds its slot
    // (addGood would cap them to free room and lose the ore already used).
    this.data.goods[rec.out] = this.good(rec.out) + rec.n * n;
    if (rec.xp > 0) this.addXp('smithing', rec.xp * n);
    else this.save();
    this.act('smelt', n * rec.n, id);
    return n * rec.n;
  }

  /** Starter copper smelt. Pass `all` to run the whole stack. */
  smeltBars(all = false) {
    return this.smelt('copper', all);
  }

  /** One bar of a metal becomes fifteen arrowheads of that metal. Needs that metal's Smithing level. */
  forgeHeads(metalId = 'iron', all = false) {
    const metal = METALS.find((m) => m.id === metalId);
    if (!metal || this.level('smithing') < metal.smith) return 0;
    const bar = metal.barId;
    const head = headIdFor(metalId);
    const cap = all ? this.good(bar) : Math.min(1, this.good(bar));
    const n = this.mostThatFit(cap, (k) => ({ [bar]: -k, [head]: HEADS_PER_BAR * k }));
    if (n < 1) return 0;
    this.takeGood(bar, n, false);
    this.bagMade(head, n * HEADS_PER_BAR);
    this.act('arrowheads', n * HEADS_PER_BAR, metalId);
    return n * HEADS_PER_BAR;
  }

  /** Hammer a metal's bars into plates for light armor. Needs that metal's Smithing level. Returns how many were made. */
  forgePlates(metalId, all = false) {
    const metal = METALS.find((m) => m.id === metalId);
    if (!metal || this.level('smithing') < metal.smith) return 0;
    const bar = metal.barId;
    const plate = plateIdFor(metalId);
    const cap = all ? this.good(bar) : Math.min(1, this.good(bar));
    const n = this.mostThatFit(cap, (k) => ({ [bar]: -k, [plate]: PLATES_PER_BAR * k }));
    if (n < 1) return 0;
    this.takeGood(bar, n, false);
    this.bagMade(plate, n * PLATES_PER_BAR);
    this.act('plates', n * PLATES_PER_BAR, metalId);
    return n * PLATES_PER_BAR;
  }

  /** A starting tool the hunter has earned (the Hunter's Kit quests): knife, fishrod or tinderbox. */
  hasKit(id) {
    return this.data.journal?.ownedTools?.[id] === true;
  }

  craftKnife() {
    if (this.crafted('knife') || this.good('iron_bar') < 1) return false;
    if (!this.wouldFit({ goods: { iron_bar: -1 } })) return false;
    this.takeGood('iron_bar', 1, false);
    this.data.crafted.knife = true;
    this.save();
    return true;
  }

  /** One log becomes fifteen shafts of that wood. The carving knife comes from Dalla's kit quest. */
  carveShafts(logId, all = false) {
    const shaftId = SHAFT_FROM_LOG[logId];
    if (!this.hasKit('knife') || !shaftId) return 0;
    const cap = all ? this.good(logId) : Math.min(1, this.good(logId));
    const n = this.mostThatFit(cap, (k) => ({ [logId]: -k, [shaftId]: SHAFTS_PER_LOG * k }));
    if (n < 1) return 0;
    this.takeGood(logId, n, false);
    this.bagMade(shaftId, n * SHAFTS_PER_LOG);
    // Carving trains both parts of the work evenly: preparing timber and shaping ammunition. It is a small
    // award: the shafts are worth their XP when they are fletched into arrows.
    this.addXp('woodcutting', n * CARVING_XP_PER_SKILL);
    this.addXp('fletching', n * CARVING_XP_PER_SKILL);
    this.act('carve', n * SHAFTS_PER_LOG, logId);
    return n * SHAFTS_PER_LOG;
  }

  /**
   * One matching arrowhead, one shaft and one feather become one arrow. `all`: true for as many as the bag allows, a
   * number for up to that many, false for one. The quiver tops itself up.
   */
  fletchArrows(metalId, shaftId, all = false) {
    const metal = METALS.find((m) => m.id === metalId);
    if (!metal || !SHAFT_IDS.includes(shaftId) || this.level('fletching') < arrowLevel(metal)) return 0;
    const head = headIdFor(metalId);
    const arrow = arrowIdFor(metalId);
    const cap = Math.min(this.good(head), this.good(shaftId), this.good('feather'));
    const want = all === true ? cap : Math.min(Math.max(1, Math.floor(Number(all) || 1)), cap);
    // The quiver takes what it has room for; only the rest needs the bag.
    const loaded = this.quiverRoom(arrow);
    const n = this.mostThatFit(want, (k) => ({ [head]: -k, [shaftId]: -k, feather: -k, [arrow]: Math.max(0, k - loaded) }));
    if (n < 1) return 0;
    this.takeGood(head, n, false);
    this.takeGood(shaftId, n, false);
    this.takeGood('feather', n, false);
    this.bagMade(arrow, n);
    this.addXp('fletching', n * arrowXp(metal));
    this.act('fletch', n, metalId);
    return n;
  }

  /** Put the chosen arrow into the quiver, up to 99, pulling from the bag. */
  refillQuiver() {
    if (this._filling || !this.data.armor?.quiver) return;
    this._filling = true;
    try {
      const type = this.data.ammo;
      if (!type || !ARROW_TYPES.includes(type)) return;
      const load = this.data.quiverLoad;
      const before = load.n;
      const ammoBefore = this.data.ammo;
      if (load.id && load.id !== type && load.n > 0) {
        this.data.goods[load.id] = this.good(load.id) + load.n;
        load.n = 0;
      }
      load.id = type;
      this.data.ammo = type;
      const room = QUIVER_MAX - load.n;
      const take = Math.min(room, this.good(type));
      if (take > 0) {
        this.data.goods[type] = this.good(type) - take;
        load.n += take;
        // They left the bag: World 1's record of the bag must drop them too, or the next sign-in hands them out again.
        this.onSpend?.('good', type, take);
      }
      if (load.n !== before || ammoBefore !== type) this.save();
    } finally {
      this._filling = false;
    }
  }

  /** Empty the quiver back into the bag. The chosen arrow type stays selected. */
  dumpQuiver() {
    this._filling = true;
    const load = this.data.quiverLoad;
    if (load?.id && load.n > 0) this.data.goods[load.id] = this.good(load.id) + load.n;
    this.data.quiverLoad = { id: null, n: 0 };
    this._filling = false;
    this.save();
  }

  /** The quiver itself goes elsewhere, but the arrows stay with the hunter. */
  canUnloadGear(id, returning = 0) {
    return this.data.armor?.quiver !== id || !id || this.fitsBag(this.bagSlotsUsed() + this.unloadSlots() + returning);
  }

  /** Extra bag slots needed when the arrows in the quiver return to their stack. */
  unloadSlots() {
    const load = this.data.quiverLoad;
    if (!load?.id || !load.n) return 0;
    const have = this.good(load.id);
    const max = stackMaxOf(load.id);
    return stackSlots(have + load.n, max) - stackSlots(have, max);
  }

  /** Choose which arrow the quiver draws. The same choice again clears it. */
  setAmmo(id) {
    if (!ARROW_TYPES.includes(id)) return false;
    const clear = this.data.ammo === id;
    const load = this.data.quiverLoad;
    if (load?.n && (clear || load.id !== id)) {
      // Switching may free a slot at the same time as returning the old arrows.
      const goods = { [load.id]: load.n };
      if (!clear && this.data.armor.quiver) goods[id] = -Math.min(QUIVER_MAX, this.good(id));
      if (!this.wouldFit({ goods })) return false;
    }
    this.data.ammo = clear ? null : id;
    if (clear) this.dumpQuiver();
    else {
      this.refillQuiver();
      this.save();
    }
    return true;
  }

  hasArrow() {
    if (!this.data.armor?.quiver) return false;
    this.refillQuiver();
    return (this.data.quiverLoad.n | 0) > 0;
  }

  /** Spend one loaded arrow, then top the quiver back up from the bag. Returns the arrow's id, or false. */
  drawArrow() {
    if (!this.hasArrow()) return false;
    const id = this.data.quiverLoad.id;
    this.data.quiverLoad.n -= 1;
    this.save();
    this.refillQuiver();
    return id;
  }

  totalGoods() {
    return Object.values(this.data.goods).reduce((a, b) => a + (b | 0), 0);
  }

  /* ------------------------------ storage crate ------------------------------ */
  storedGear(id) {
    return this.data.storage.some((s) => s && s.k === 'gear' && s.id === id);
  }

  storageUsed() {
    return this.data.storage.reduce((n, s) => n + storageStackSlots(s), 0);
  }

  /** How many tabs the hunter has opened (1 to 10). */
  storageTabCount() {
    return Math.max(1, Math.min(STORAGE_TABS, (this.data.storageTabs || []).length));
  }

  /** The slots a transfer may use: one tab, or every open tab (page null). Returns [start, end). */
  storageRange(page = null) {
    const count = this.storageTabCount();
    if (page == null) return [0, count * STORAGE_PAGE_SLOTS];
    const tab = Math.max(0, Math.min(count - 1, page | 0));
    return [tab * STORAGE_PAGE_SLOTS, (tab + 1) * STORAGE_PAGE_SLOTS];
  }

  storageTabName(i) {
    const name = (this.data.storageTabs?.[i]?.name || '').trim();
    return name || `Tab ${i + 1}`;
  }

  /** Open a new tab. Returns its index, or -1 at the limit of ten. */
  addStorageTab(name = '') {
    if (this.storageTabCount() >= STORAGE_TABS) return -1;
    this.data.storageTabs.push({ name: cleanTabName(name) });
    this.save();
    return this.data.storageTabs.length - 1;
  }

  renameStorageTab(i, name) {
    const tab = this.data.storageTabs?.[i];
    if (!tab) return false;
    tab.name = cleanTabName(name);
    this.save();
    return true;
  }

  /** True when no stack sits in tab `i`. */
  storageTabEmpty(i) {
    const [a, b] = this.storageRange(i);
    return this.data.storage.slice(a, b).every((s) => !s);
  }

  /** Close an empty tab; later tabs slide down one place. The last tab cannot be closed. */
  removeStorageTab(i) {
    const count = this.storageTabCount();
    if (count <= 1 || i < 0 || i >= count || !this.storageTabEmpty(i)) return false;
    const P = STORAGE_PAGE_SLOTS;
    this.data.storage.splice(i * P, P);
    while (this.data.storage.length < STORAGE_SLOTS) this.data.storage.push(null);
    this.data.storageTabs.splice(i, 1);
    this.save();
    return true;
  }

  /** The stack that shows as the tab's picture: its first one. */
  storageTabFirst(i) {
    const [a, b] = this.storageRange(i);
    return this.data.storage.slice(a, b).find(Boolean) || null;
  }

  canFitStorage(k, id, n = 1, page = null) {
    n = n | 0;
    if (n < 1) return false;
    const [start, end] = this.storageRange(page);
    const slots = this.data.storage.slice(start, end);
    if (k === 'gear') {
      // Tools stay in the Tools tab; the storage box does not take them.
      if (this.storedGear(id) || isToolGear(gearById(id))) return false;
      return slots.some((s) => !s);
    }
    let remaining = n;
    for (const s of slots) {
      if (!s || s.k !== k || s.id !== id) continue;
      remaining -= Math.max(0, storageStackMax(k, id) - (s.n | 0));
      if (remaining <= 0) return true;
    }
    const empty = slots.filter((s) => !s).length;
    return Math.ceil(remaining / storageStackMax(k, id)) <= empty;
  }

  /** Merge within the selected tab (or, with no tab, any open one), or take its first empty slot. Gear always uses its own slot. */
  putStorage(k, id, n, page = null) {
    n = n | 0;
    if (n < 1 || !this.canFitStorage(k, id, n, page)) return false;
    this.fillStorage(k, id, n, page);
    this.save();
    this.act('store', 1, k);
    return true;
  }

  /** Fill pre-checked slots. A transfer between tabs is one save and is not a new deposit. */
  fillStorage(k, id, n, page) {
    const [start, end] = this.storageRange(page);
    const slots = this.data.storage.slice(start, end);
    if (k === 'gear') {
      const at = slots.findIndex((s) => !s);
      this.data.storage[start + at] = { k, id, n: 1 };
    } else {
      let remaining = n;
      for (const s of slots) {
        if (!s || s.k !== k || s.id !== id || s.n >= storageStackMax(k, id)) continue;
        const add = Math.min(remaining, storageStackMax(k, id) - s.n);
        s.n += add;
        remaining -= add;
        if (!remaining) break;
      }
      while (remaining > 0) {
        const at = slots.findIndex((s) => !s);
        const add = Math.min(remaining, storageStackMax(k, id));
        this.data.storage[start + at] = { k, id, n: add };
        slots[at] = this.data.storage[start + at];
        remaining -= add;
      }
    }
  }

  /** Drag a stack onto another slot of the open tabs: an empty slot takes it, the same item merges, anything else swaps. */
  arrangeStorage(from, to) {
    const [lo, hi] = this.storageRange(null);
    from |= 0;
    to |= 0;
    if (from === to || from < lo || from >= hi || to < lo || to >= hi) return false;
    const a = this.data.storage[from];
    if (!a) return false;
    const b = this.data.storage[to];
    if (!b) {
      this.data.storage[to] = a;
      this.data.storage[from] = null;
    } else if (a.k === b.k && a.id === b.id && a.k !== 'gear') {
      const add = Math.min(a.n, storageStackMax(a.k, a.id) - b.n);
      if (add < 1) return false;
      b.n += add;
      a.n -= add;
      if (a.n <= 0) this.data.storage[from] = null;
    } else {
      this.data.storage[from] = b;
      this.data.storage[to] = a;
    }
    this.save();
    return true;
  }

  /** Move up to `n` of the stack at `index` into another tab (all of it when n is omitted). Returns the amount moved. */
  moveStorage(index, toTab, n = null) {
    const s = this.data.storage[index];
    if (!s) return 0;
    const from = Math.floor(index / STORAGE_PAGE_SLOTS);
    if (!Number.isInteger(toTab) || toTab < 0 || toTab >= this.storageTabCount() || from === toTab) return 0;
    const want = n == null ? s.n : Math.min(s.n, n | 0);
    if (want < 1) return 0;
    // This gear already belongs to the crate. Move its slot instead of testing for another copy.
    if (s.k === 'gear') {
      const [start, end] = this.storageRange(toTab);
      const free = this.data.storage.slice(start, end).findIndex((item) => !item);
      return free >= 0 && this.arrangeStorage(index, start + free) ? 1 : 0;
    }
    if (!this.canFitStorage(s.k, s.id, want, toTab)) return 0;
    this.fillStorage(s.k, s.id, want, toTab);
    s.n -= want;
    if (!s.n) this.data.storage[index] = null;
    this.save();
    return want;
  }

  pullStorage(index, n) {
    const s = this.data.storage[index];
    if (!s) return null;
    const take = n == null ? s.n : Math.min(s.n, n | 0);
    if (take < 1) return null;
    const out = { k: s.k, id: s.id, n: take };
    s.n -= take;
    if (s.n <= 0) this.data.storage[index] = null;
    this.save();
    return out;
  }

  /** Take back every talent point (talents, attributes, weapon masteries). Trainer skills stay learned. */
  clearLearned() {
    if (!this.classId) return false;
    const s = this.data.skills;
    s.learned = {};
    s.attrs = {};
    s.weapons = {};
    s.equipped = s.equipped.map((id) => (id && s.trained[id] ? id : null));
    this.save();
    return true;
  }
}

function normalizeHunter(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const x = Number(raw.x);
  const z = Number(raw.z);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const quest = raw.quest && typeof raw.quest === 'object' ? raw.quest : {};
  const text = String(quest.text || '').slice(0, 80);
  return {
    x,
    z,
    yaw: Number.isFinite(Number(raw.yaw)) ? Number(raw.yaw) : 0,
    hp: Math.max(0, raw.hp | 0),
    mana: Math.max(0, raw.mana | 0),
    stamina: Math.max(0, raw.stamina | 0),
    rank: Math.max(0, Math.min(6, raw.rank | 0)),
    quest: text ? { text, n: Math.max(0, quest.n | 0), total: Math.max(1, quest.total | 0 || 5) } : null,
    realm: raw.realm === 'cave' ? 'cave' : 'over',
  };
}

function normalizeXp(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    for (const id of SKILL_ORDER) {
      const n = Number(raw[id]);
      // The hard ceiling, not this skill's table: a save may load before the guild master's tables arrive.
      if (n > 0 && isFinite(n)) out[id] = Math.min(XP_CEILING, n);
    }
  }
  return out;
}

function normalizeEnchantsKnown(raw) {
  const out = {};
  if (raw && typeof raw === 'object') for (const id of Object.keys(raw)) if (raw[id] && ENCHANT_BY_ID[id]) out[id] = true;
  return out;
}

/** gear id -> enchantment id, kept only for real gear and a fitting enchantment. */
function normalizeEnchants(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    for (const [gid, eid] of Object.entries(raw)) {
      const g = gearById(aliasGearId(gid));
      if (g && fitsGear(ENCHANT_BY_ID[eid], g)) out[g.id] = eid;
    }
  }
  return out;
}

function normalizePortals(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const id of raw) {
    if (isPortalId(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

function emptyStorage() {
  return Array.from({ length: STORAGE_SLOTS }, () => null);
}

function storageEntry(item) {
  if (!item || typeof item !== 'object') return null;
  const k = item.k;
  const rawId = typeof item.id === 'string' ? item.id : '';
  const id = k === 'good' ? aliasGoodId(rawId) : k === 'gear' ? aliasGearId(rawId) : rawId;
  let n = item.n | 0;
  if (!id || n < 1) return null;
  n = Math.min(n, 99999);
  if (k === 'good' && GOODS[id]) return { k, id, n };
  if (k === 'part' && MATERIALS[id]) return { k, id, n };
  if (k === 'potion' && POTION_IDS.has(id)) return { k, id, n };
  if (k === 'gear' && gearById(id)) return { k, id, n: 1 };
  return null;
}

function cleanTabName(name) {
  return String(name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, STORAGE_TAB_NAME_MAX);
}

/** Tab names and how many tabs are open: at least one, at most ten, and always enough to hold every stored stack. */
function normalizeStorageTabs(raw, storage) {
  const tabs = Array.isArray(raw) ? raw.slice(0, STORAGE_TABS).map((t) => ({ name: cleanTabName(t?.name) })) : [];
  let used = 0;
  storage.forEach((s, i) => {
    if (s) used = Math.max(used, Math.floor(i / STORAGE_PAGE_SLOTS) + 1);
  });
  while (tabs.length < Math.max(1, used)) tabs.push({ name: '' });
  return tabs;
}

function normalizeStorage(raw) {
  const slots = emptyStorage();
  if (!Array.isArray(raw)) return slots;
  // Saves from when a tab held 40 slots (400 in all) keep each item on its own tab, at the same place in it.
  const forty = raw.length === FORTY_SLOT_TABS * 40;
  const positioned = forty || LEGACY_STORAGE_LENGTHS.has(raw.length) || raw.length === STORAGE_SLOTS;
  for (let j = 0; j < raw.length; j++) {
    const i = forty ? Math.floor(j / 40) * STORAGE_PAGE_SLOTS + (j % 40) : j;
    const entry = storageEntry(raw[j]);
    if (!entry) continue;
    if (entry.k === 'gear') {
      if (slots.some((s) => s && s.k === 'gear' && s.id === entry.id)) continue;
      const at = positioned ? i : slots.findIndex((s) => !s);
      if (at < 0 || at >= STORAGE_SLOTS) continue;
      slots[at] = entry;
      continue;
    }
    let remaining = entry.n;
    let first = true;
    while (remaining > 0) {
      let at = first && positioned && i < STORAGE_SLOTS && !slots[i]
        ? i
        : slots.findIndex((s) => !s);
      if (at < 0) break;
      const n = Math.min(remaining, storageStackMax(entry.k, entry.id));
      slots[at] = { k: entry.k, id: entry.id, n };
      remaining -= n;
      first = false;
    }
  }
  joinRaisedStacks(slots);
  return slots;
}

/**
 * Items whose vault stack was raised past the usual 99 (feathers, arrowheads, shafts) may sit in piles of 99 from
 * before: on each tab they join into the first pile, up to the new limit. Everything else stays where it was put.
 */
function joinRaisedStacks(slots) {
  const open = new Map();
  slots.forEach((s, i) => {
    if (!s || s.k === 'gear') return;
    const max = storageStackMax(s.k, s.id);
    if (max <= STORAGE_MAX_STACK) return;
    const key = `${Math.floor(i / STORAGE_PAGE_SLOTS)}:${s.k}:${s.id}`;
    const into = open.get(key);
    if (into) {
      const add = Math.min(s.n, max - into.n);
      into.n += add;
      s.n -= add;
      if (s.n < 1) {
        slots[i] = null;
        return;
      }
    }
    open.set(key, s);
  });
}

function releaseStoredGear(data) {
  if (!data.armor) data.armor = {};
  for (const s of data.storage) {
    if (!s || s.k !== 'gear' || !data.crafted?.[s.id]) {
      if (s && s.k === 'gear' && !data.crafted?.[s.id]) {
        const at = data.storage.indexOf(s);
        if (at >= 0) data.storage[at] = null;
      }
      continue;
    }
    const g = gearById(s.id);
    if (!g) continue;
    if (g.type === 'weapon' && data.weapon === s.id) data.weapon = null;
    if (g.type === 'armor' && data.armor[g.slot] === s.id) data.armor[g.slot] = null;
  }
}

function normalizeAmmo(id) {
  return ARROW_TYPES.includes(id) ? id : null;
}

function normalizeLoad(raw) {
  const q = raw && typeof raw === 'object' ? raw : {};
  const id = ARROW_TYPES.includes(q.id) ? q.id : null;
  const n = Math.max(0, Math.min(QUIVER_MAX, q.n | 0));
  return { id, n: id ? n : 0 };
}

function normalizeMaterials(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    for (const id of Object.keys(MATERIALS)) {
      const n = raw[id] | 0;
      if (n > 0) out[id] = n;
    }
  }
  return out;
}

function normalizeGoods(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    const src = { ...raw };
    const oldShafts = src.arrow_shaft | 0;
    if (oldShafts > 0) src.birch_shaft = (src.birch_shaft | 0) + oldShafts;
    for (const [rawId, n] of Object.entries(src)) {
      const id = aliasGoodId(rawId);
      const got = n | 0;
      if (got > 0 && GOODS[id]) out[id] = (out[id] | 0) + got;
    }
  }
  return out;
}

function migrateGearIds(data) {
  if (data.crafted && typeof data.crafted === 'object') {
    const next = { ...data.crafted };
    for (const id of Object.keys(data.crafted)) {
      const live = aliasGearId(id);
      if (live !== id) {
        if (data.crafted[id]) next[live] = true;
        delete next[id];
      }
    }
    data.crafted = next;
  }
  if (data.armor && typeof data.armor === 'object') {
    for (const slot of Object.keys(data.armor)) {
      const id = data.armor[slot];
      if (typeof id === 'string') data.armor[slot] = aliasGearId(id);
    }
  }
  if (typeof data.weapon === 'string') data.weapon = aliasGearId(data.weapon);
}
