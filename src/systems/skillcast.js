import { enchantMods } from '../data/enchanting.js';
import { staminaPool, strengthMultiplier } from '../data/combatStats.js';
import { healCap, scaleHeal } from '../data/healing.js';
import { animatePet, buildPetModel, petStride } from '../world/petModels.js';
import { sceneClock } from '../world/worldClock.js';
import { attachPetFx, PET_FX } from '../world/petFx.js';
import * as THREE from 'three';
import { ROGUE_MASTERY_WTYPE, SKILLS } from '../data/skills.js';
import { GEAR } from '../data/catalog.js';
import { STEALTH_CALM, SURE_CRIT_MULT, backstabWeapon, isBehind, isHidden, rogueBlow } from './rogue.js';
import { PETS } from '../data/pets.js';
import { SKILLFX, arrowMuzzle, weaponMuzzle, atRelease, fireExplosion, focusPos, lightningArc, spellMuzzle, summonMeteor } from './skillfx.js';
import { skillPose } from '../entities/skillPoses.js';
import { actorEvents, clockEvents } from '../engine/sparkDice.js';
import { diceBox } from '../engine/diceBox.js';
import { callElemental, clearElementals, elementalSkill, elementalStatus, tickElementals } from './elementals.js';

/** What a hunter's skills have standing in the world: pet, elemental, clouds, arcs. */
export { world as skillWorld };
export { atRelease };
function world(game) {
  if (!game.skillState) game.skillState = { wolf: null, clouds: [], arcs: [], petMode: loadPetMode(), petCd: 0 };
  return game.skillState;
}

/* ------------------------------ pet commands ------------------------------ */

/** How far from the hunter an aggressive companion goes looking for a fight. */
export const PET_REACH = 9;
export const PET_MODES = ['aggressive', 'defensive'];
const PET_MODE_KEY = 'mg-pet-mode';
/** The wolf's own skill: a leaping, stunning Pounce. */
export const POUNCE = { name: 'Pounce', cd: 12, power: 12, stun: 0.9, range: 11 };

function loadPetMode() {
  try {
    const m = globalThis.localStorage?.getItem(PET_MODE_KEY);
    return PET_MODES.includes(m) ? m : 'aggressive';
  } catch {
    return 'aggressive';
  }
}

/** The summoned companion's state for the HUD (a Ranger's pet or a Mage's elemental): null when none is out. */
export function petStatus(game) {
  const st = world(game);
  if (!st.wolf) return elementalStatus(game, petMode(game));
  const cd = pounceCd(game);
  const pet = PETS[st.wolf.kind] || PETS.wolf;
  return { mode: st.petMode, life: st.wolf.life, skillCd: Math.max(0, st.petCd), skillMax: cd, skillName: pet.pounce.name, kind: pet.id, petName: pet.name };
}

/** The companion's stance (kept while no pet is out, so the Pet tab can show and change it). */
export function petMode(game) {
  const m = world(game).petMode;
  return PET_MODES.includes(m) ? m : 'aggressive';
}

export function setPetMode(game, mode) {
  if (!PET_MODES.includes(mode)) return false;
  const st = world(game);
  st.petMode = mode;
  if (st.wolf) st.wolf.guard = null;
  if (st.elemental) st.elemental.guard = null;
  try {
    globalThis.localStorage?.setItem(PET_MODE_KEY, mode);
  } catch {
    /* a private window keeps the mode for this session only */
  }
  return true;
}

function pounceCd(game) {
  return POUNCE.cd * (game.progress?.hasSkill?.('packleader') ? 0.6 : 1);
}

/** The ranger's active pet (the wolf until another is tamed at the stable). */
export function petDef(game) {
  return PETS[game?.progress?.activePet] || PETS.wolf;
}

/** The active pet changed at the stable: a pet already out is sent home and the new one answers in its place. */
export function swapActivePet(game) {
  const st = world(game);
  if (!st.wolf || st.wolf.kind === petDef(game).id) return;
  const life = st.wolf.life;
  dropWolf(game);
  summonWolf(game, life);
  SKILLFX.callwolf(game, st.wolf.x, st.wolf.y, st.wolf.z);
}

/**
 * Orders the wolf to Pounce: it leaps on the foe it is fighting, or the one nearest the hunter. A Mage's elemental has
 * three skills instead: n picks one of them.
 */
export function petSkill(game, n = 1) {
  const st = world(game);
  if (st.elemental) return elementalSkill(game, n);
  const w = st.wolf;
  if (!w) {
    game.hud?.toast?.('No companion is out.');
    return false;
  }
  if (st.petCd > 0) {
    game.hud?.toast?.(`${(PETS[w.kind] || PETS.wolf).pounce.name} is not ready.`);
    return false;
  }
  const p = game.player;
  let prey = w.prey && !w.prey.dead && Math.hypot(w.prey.x - p.pos.x, w.prey.z - p.pos.z) <= POUNCE.range ? w.prey : null;
  if (!prey) prey = nearest(game, p.pos.x, p.pos.z, POUNCE.range);
  if (!prey) {
    game.hud?.toast?.('Nothing for your pet to strike.');
    return false;
  }
  w.pounce = { prey, t: 0, x0: w.x, z0: w.z };
  w.prey = prey;
  st.petCd = pounceCd(game);
  game.vfx?.ring?.(w.x, w.y + 0.1, w.z, { color: (PET_FX[w.kind] || PET_FX.wolf).ring, r0: 0.2, r1: 1.4, life: 0.35, thick: 0.12 });
  game.audio?.tone?.(380, 0.14, 'sawtooth', 0.08, 120);
  return true;
}

/** Is this monster one that fights hunters? Chickens and other harmless critters are left alone. */
const hostile = (m) => m && !m.dead && (m.def?.aggro || 0) > 0 && (m.def?.dmg || 0) > 0;

/**
 * Who the wolf should be biting. Aggressive: the hostile monster nearest the hunter within PET_REACH (it keeps a
 * foe it is already fighting while that one stays in reach). Defensive: only a monster that has struck the hunter
 * (the one nearest where the blow came from); it keeps after it until it falls or the hunter leaves it behind.
 */
export function petTarget(game, w) {
  const p = game.player;
  const st = world(game);
  const near = (m, r) => m && !m.dead && Math.hypot(m.x - p.pos.x, m.z - p.pos.z) <= r;
  if (st.petMode === 'defensive') {
    const hit = p.attackedBy;
    if (hit) {
      const by = nearest(game, hit.x, hit.z, 4);
      if (by && near(by, PET_REACH + 4)) w.guard = by;
    }
    if (!near(w.guard, PET_REACH + 4)) w.guard = null;
    return w.guard;
  }
  if (hostile(w.prey) && near(w.prey, PET_REACH + 2)) return w.prey;
  let best = null;
  let bd = PET_REACH;
  for (const m of game.monsters) {
    if (!hostile(m)) continue;
    const d = Math.hypot(m.x - p.pos.x, m.z - p.pos.z);
    if (d <= bd) {
      bd = d;
      best = m;
    }
  }
  return best;
}

export function skillMods(game) {
  const p = game?.player;
  const pr = game?.progress;
  const has = (id) => !!(pr && pr.hasSkill && pr.hasSkill(id));
  const mods = {
    dr: 0,
    hp: 0,
    mana: 0,
    stamina: 0,
    melee: 1,
    ranged: 1,
    spell: 1,
    crit: 0,
    furyGain: 1,
    furyRegen: 0,
    manaCost: 1,
    poison: false,
    poisonBonus: 0,
    poisonTime: 0,
    burn: false,
    burnDps: 3,
    slow: false,
    slowMul: 0.6,
    slowTime: 3,
    chain: 0,
    deadeye: false,
    wolf: 1,
    wolfHeal: 0,
    speed: 1,
    knock: 1,
    blockDr: 0,
    flatRanged: 0,
    pierce: false,
    allPierce: false,
    haste: 0,
    deadeyeTime: 0.7,
    manaRegen: 1,
    healMul: 1,
    volley: 3,
    splashBonus: 0,
    run: 1,
    staminaRegen: 1,
    rollCost: 1,
  };
  if (!p || !pr) return mods;
  mods.melee *= strengthMultiplier(pr.level('strength'));
  mods.stamina += staminaPool(pr.level('stamina'));
  if (has('fortify')) {
    mods.dr += p.shielding ? 0.22 : 0.1;
    mods.hp += 100;
  }
  if (has('bloodlust')) {
    mods.furyGain += 1;
    mods.melee *= 1 + 0.35 * (p.fury / 100);
  }
  if (has('savage')) {
    mods.melee *= 1.2;
    mods.hp += 80;
  }
  if (has('bond')) {
    mods.wolf = 1.4;
    mods.wolfHeal = 1;
  }
  if (has('venom')) mods.poison = true;
  if (has('deadeye')) mods.deadeye = true;
  if (has('kindle')) {
    mods.burn = true;
    mods.mana += 10;
  }
  if (has('hoarfrost')) mods.slow = true;
  if (has('static')) mods.chain = 0.25;
  if (p.warcryT > 0) mods.melee *= 1.3;
  if (p.packT > 0) {
    // Pack Tactics rallies the hunter too, whatever they fight with.
    mods.melee *= 1.4;
    mods.ranged *= 1.4;
  }
  if (has('brace')) mods.hp += 60;
  if (has('thickhide')) mods.hp += 120;
  if (has('rampage')) mods.melee *= 1.1;
  if (has('alpha')) {
    mods.wolf = 1.8;
    mods.wolfHeal = 2;
  }
  if (has('loyalcompanion')) mods.wolfHeal += 2;
  if (has('concentrated')) {
    mods.poisonBonus += 3;
    mods.poisonTime += 2;
  }
  if (has('immolate')) mods.burnDps = 5;
  if (has('deepfreeze')) {
    mods.slowMul = 0.4;
    mods.slowTime = 4.5;
  }
  if (has('overcharge')) mods.chain = Math.max(mods.chain, 0.4);
  if (has('devotion')) {
    mods.spell *= 1.12;
    mods.mana += 8;
    mods.hp += 40;
  }
  if (has('beacon')) mods.spell *= 1.08;
  if (has('zeal')) {
    mods.melee *= 1.16;
    mods.hp += 60;
    if (heldItem(game)?.style === 'twohand') mods.melee *= 1.1;
  }
  if (has('reckoning')) {
    mods.melee *= 1.1;
    mods.knock *= 1.18;
  }
  if (has('aegis')) {
    mods.dr += p.shielding ? 0.16 : 0.07;
    mods.hp += 80;
    mods.blockDr += 0.05;
  }
  if (has('sanctuary')) mods.hp += 60;
  // Tier-six capstones (one of each pair).
  const low = p.maxHp > 0 ? p.hp / p.maxHp : 1;
  if (has('unbreakable')) {
    mods.hp += 150;
    if (low < 0.35) mods.dr += 0.25;
  }
  if (has('berserker') && low < 0.5) {
    mods.melee *= 1.2;
    mods.furyRegen += 4;
  }
  if (has('colossus')) {
    mods.hp += 220;
    mods.dr += 0.06;
  }
  if (has('virulence')) {
    mods.poisonBonus += 2;
    mods.volley = 5;
  }
  if (has('eagleeye')) mods.deadeyeTime = 0.35;
  if (has('piercingshots')) {
    mods.ranged *= 1.12;
    mods.allPierce = true;
  }
  if (has('combustion')) {
    mods.burnDps += 3;
    mods.splashBonus = 1;
  }
  if (has('phoenixheart')) {
    mods.mana += 20;
    mods.spell *= 1.08;
    mods.manaRegen = 1.6;
  }
  if (has('icebarrier')) {
    mods.hp += 120;
    mods.dr += 0.1;
  }
  if (has('conductor')) mods.chain = Math.max(mods.chain, 0.5);
  if (has('radiance')) mods.healMul = 1.2;
  if (has('wrathoflight')) mods.spell *= 1.12;
  if (has('righteousfury')) {
    mods.melee *= 1.12;
    mods.hp += 100;
  }
  if (has('bastion')) {
    mods.hp += 120;
    mods.dr += 0.05;
  }
  const rank = (id) => pr.attrRank(id);
  mods.hp += rank('vitality') * 40;
  mods.melee *= 1 + rank('might') * 0.06;
  mods.dr += rank('guard') * 0.03;
  mods.furyGain *= 1 + rank('wrath') * 0.1;
  mods.furyRegen += rank('wrath') * 0.45;
  mods.stamina += rank('endurance') * 8;
  mods.ranged *= 1 + rank('precision') * 0.06;
  mods.crit += rank('agility') * 0.03;
  mods.poisonBonus += rank('toxin');
  mods.mana += rank('spiritwell') * 6;
  mods.spell *= 1 + rank('arcana') * 0.06;
  mods.manaCost = Math.max(0.55, 1 - rank('focus') * 0.06);
  const pot = rank('potency');
  mods.burnDps += pot;
  mods.slowMul = Math.max(0.25, mods.slowMul - pot * 0.03);
  mods.slowTime += pot * 0.4;
  mods.chain += pot * 0.04;
  mods.mana += rank('faith') * 6;
  mods.spell *= 1 + rank('grace') * 0.06;
  mods.melee *= 1 + rank('valor') * 0.06;
  mods.dr += rank('resolve') * 0.03;
  const gear = pr.gearBonus;
  mods.stamina += gear.stamina;
  mods.spell *= 1 + gear.spell;
  mods.melee *= 1 + (gear.melee || 0);
  mods.ranged *= 1 + gear.ranged;
  mods.crit += gear.crit;
  // Enchantments on the weapon in hand and the armor worn (src/data/enchanting.js).
  const ench = enchantMods(pr.wornEnchants?.all || []);
  mods.melee *= 1 + ench.melee;
  mods.ranged *= 1 + ench.ranged;
  mods.spell *= 1 + ench.spell;
  mods.crit += ench.crit;
  mods.hp += ench.hp;
  mods.mana += ench.mana;
  mods.stamina += ench.stamina;
  mods.dr += ench.dr;
  const style = heldItem(game)?.style;
  const bookActive = pr.bookWorn && (style === 'staff' || style === 'wand');
  const wr = (id) => (style === id || (id === 'tome' && bookActive) ? pr.weaponRank(id) : 0);
  const sword = wr('swordshield');
  const two = wr('twohand');
  const dual = wr('dual');
  const shortbow = wr('shortbow');
  const longbow = wr('longbow');
  const crossbow = wr('crossbow');
  const staff = wr('staff');
  const wand = wr('wand');
  const tome = wr('tome');
  mods.melee *= (1 + sword * 0.08) * (1 + two * 0.1) * (1 + dual * 0.06);
  mods.ranged *= (1 + shortbow * 0.06) * (1 + longbow * 0.1) * (1 + crossbow * 0.08);
  mods.spell *= (1 + staff * 0.08) * (1 + wand * 0.05) * (1 + tome * 0.07);
  mods.knock = 1 + two * 0.12;
  mods.blockDr = sword * 0.04;
  mods.flatRanged = crossbow * 2;
  mods.pierce = crossbow > 0;
  mods.crit += dual * 0.03 + longbow * 0.04 + tome * 0.03;
  mods.mana += staff * 4 + tome * 6;
  if (pr.classId === 'paladin') mods.spell *= 1 + pr.weaponRank('smitearm') * 0.08;
  mods.speed *= Math.max(0.7, 1 - dual * 0.07) * Math.max(0.7, 1 - shortbow * 0.07) * Math.max(0.75, 1 - wand * 0.06);
  mods.haste = wand * 0.05;
  if (wand) mods.manaCost *= Math.max(0.75, 1 - wand * 0.05);
  if (has('eagleeye') && (style === 'shortbow' || style === 'longbow' || style === 'crossbow')) mods.crit += 0.1;
  if (has('surge')) {
    mods.manaCost *= 0.85;
    mods.haste += 0.12;
  }
  if (has('colossus')) mods.knock *= 1.25;
  if (pr.classId === 'rogue') {
    // A Rogue's masteries go by the one-handed weapon in the hand, not by fighting style.
    const held = wtypeOf(rogueWeapon(game));
    const rank = (id) => (ROGUE_MASTERY_WTYPE[id] === held ? pr.weaponRank(id) : 0);
    const daggers = rank('daggers');
    const blades = rank('blades');
    const maces = rank('maces');
    mods.melee *= (1 + daggers * 0.08) * (1 + blades * 0.08) * (1 + maces * 0.09);
    mods.crit += daggers * 0.04;
    mods.speed *= Math.max(0.8, 1 - blades * 0.05);
    mods.knock *= 1 + maces * 0.1;
    if (has('coldblood')) mods.crit += 0.03;
    if (has('quickness')) {
      mods.run *= 1.08;
      mods.speed *= 0.92;
    }
    if (has('adrenaline')) {
      mods.staminaRegen *= 1.3;
      mods.rollCost *= 2 / 3;
    }
    if (has('acrobat')) mods.dr += 0.05;
    if (has('murderousintent')) mods.hp += 60;
    if (has('cheatdeath')) {
      mods.hp += 100;
      if (p.hp < p.maxHp * 0.3) mods.dr += 0.2;
    }
    if (p.flurryT > 0) mods.speed *= 0.8;
  }
  applyTalentMods(mods, pr);
  mods.haste += ench.haste;
  // Capstone buffs while they last.
  if (p.titanT > 0) mods.dr += 0.5;
  if (p.avatarT > 0) {
    mods.melee *= 1.6;
    mods.haste += 0.5;
  }
  if (p.guardianT > 0) mods.dr += 0.6;
  if (p.ascendT > 0) {
    mods.spell *= 1.3;
    mods.healMul *= 1.3;
  }
  if (p.mightT > 0) {
    mods.melee *= 1.2;
    mods.spell *= 1.2;
  }
  mods.dr = Math.min(0.85, mods.dr);
  return mods;
}

/** Percent bonuses a talent rank adds (each multiplies); every other key adds per rank. */
const PCT_MODS = new Set(['melee', 'ranged', 'spell', 'healMul', 'wolf', 'furyGain', 'knock']);

/** Ranked talents carry their bonuses as data (`mods` per rank) instead of a line of code each. */
export function applyTalentMods(mods, pr) {
  const learned = pr?.data?.skills?.learned;
  if (!learned) return mods;
  for (const [id, raw] of Object.entries(learned)) {
    const def = SKILLS[id]?.mods;
    const rank = raw | 0;
    if (!def || rank < 1) continue;
    for (const [key, v] of Object.entries(def)) {
      if (key === 'manaCost') mods.manaCost *= Math.max(0.5, 1 - v * rank);
      else if (PCT_MODS.has(key)) mods[key] = (mods[key] || 1) * (1 + v * rank);
      else mods[key] = (mods[key] || 0) + v * rank;
    }
  }
  return mods;
}

/** Capstones that make particular skills recover faster: a multiplier on that skill's cooldown. */
const CD_CUTS = {
  retaliation: [['shieldbash', 'shieldslam'], 0.7],
  warlord: [['leap', 'earthquake'], 0.75],
  templar: [['crusader', 'divinestorm'], 0.75],
  radiance: [['layhands'], 0.75],
  sealfate: [['ambush', 'eviscerate'], 0.75],
  acrobat: [['sprint', 'shadowstep'], 0.75],
  nightstalker: [['stealth', 'vanish'], 0.7],
};

export function cooldownMul(game, id) {
  let mul = 1;
  for (const [cap, [ids, m]] of Object.entries(CD_CUTS)) if (ids.includes(id) && game.progress?.hasSkill?.(cap)) mul *= m;
  return mul;
}

function heldItem(game) {
  const items = game?.items;
  if (!items || game.sel == null) return null;
  return items[game.sel] || null;
}

/**
 * The Rogue's weapon: the one in the hand, or the one equipped when the hand holds something else (a potion, a
 * tool, an empty slot). A skill cast from another hotbar slot still strikes with the hunter's own weapon.
 */
function rogueWeapon(game) {
  const held = heldItem(game);
  if (wtypeOf(held)) return held;
  return game?.progress?.weaponItem || held;
}

let WTYPES = null;
/** The catalog weapon type of an item in the hand ('dagger', 'onesword', 'hammer'...), or null. */
export function wtypeOf(item) {
  if (!item?.id) return null;
  if (!WTYPES) {
    WTYPES = new Map();
    for (const g of GEAR) if (g.type === 'weapon' && g.wtype) WTYPES.set(g.id, g.wtype);
  }
  return WTYPES.get(item.id) || null;
}

export function scaleDmg(game, amount, kind) {
  const mods = skillMods(game);
  const mul = kind === 'spell' ? mods.spell : kind === 'ranged' ? mods.ranged : mods.melee;
  return Math.max(1, Math.round((amount || 0) * (mul || 1)));
}

export function resourceCost(game, skill) {
  const mods = skillMods(game);
  let cost = skill.resource || 0;
  if (skill.res === 'mana') cost = Math.max(1, Math.round(cost * (mods.manaCost ?? 1)));
  if (skill.res === 'fury' && game.progress.hasSkill('brace') && skill.id === 'shieldbash') cost = Math.max(8, cost - 6);
  if (skill.res === 'fury' && game.progress.hasSkill('rampage') && (skill.id === 'whirlwind' || skill.id === 'execute')) cost = Math.max(10, cost - 6);
  if (game.progress.hasSkill('retaliation') && (skill.id === 'shieldbash' || skill.id === 'shieldslam')) cost = Math.max(8, cost - 6);
  if (game.progress.hasSkill('templar') && (skill.id === 'crusader' || skill.id === 'divinestorm')) cost = Math.max(6, Math.round(cost * 0.75));
  if (skill.id === 'sinisterstrike' && game.progress.hasSkill('opportunist')) cost = Math.max(6, cost - 4);
  return cost;
}

function pay(game, skill) {
  const p = game.player;
  const cost = resourceCost(game, skill);
  if (skill.res === 'fury') p.fury -= cost;
  else if (skill.res === 'mana') p.mana -= cost;
  else if (skill.res === 'stamina') {
    p.spend(cost);
    p.stamDelay = 0.6;
  }
}

function canPay(game, skill) {
  const p = game.player;
  const cost = resourceCost(game, skill);
  if (skill.res === 'fury') return p.fury >= cost;
  if (skill.res === 'mana') return p.mana >= cost;
  if (skill.res === 'stamina') return p.stamina >= cost;
  return true;
}

function poorToast(game, skill) {
  if (skill.res === 'fury') game.hud.toast('Not enough fury.');
  else if (skill.res === 'mana') game.hud.toast('Not enough spirit.');
  else game.hud.toast('Out of breath.');
}

export function castSkill(game, id) {
  if (game?.mmo?.pvpMatchId) {
    game.hud?.toast?.('Skills are disabled in the Colosseum', 1400);
    return false;
  }
  const skill = SKILLS[id];
  const p = game.player;
  if (!skill || skill.kind === 'passive') return false;
  if (!game.progress.hasSkill(id)) return false;
  if (p.dead || p.state === 'roll' || p.state === 'stagger') return false;
  if ((p.cds[id] || 0) > 0) {
    game.hud.toast('Not ready.');
    return false;
  }
  if (!canPay(game, skill)) {
    poorToast(game, skill);
    return false;
  }
  p.castSkillId = id;
  // The cast's number: its effects roll the dice of this hunter and this number, and other screens are told it with
  // the cast, so they roll the very same dice (src/engine/sparkDice.js actorDice).
  p.fxSeq = ((p.fxSeq | 0) + 1) & 0xffff;
  let ok = false;
  try {
    ok = effect(game, skill);
  } finally {
    p.castSkillId = null;
  }
  if (!ok) return false;
  // Broadcast successful casts once; the world server validates the learned skill.
  game?.mmo?.sendSkillCast?.(id, p.fxSeq);
  SKILLFX.castFlourish?.(game, p, id);
  pay(game, skill);
  const haste = skillMods(game).haste || 0;
  p.cds[id] = (skill.cd || 1) * Math.max(0.6, 1 - haste) * cooldownMul(game, id);
  game.hud.floatText(...game.screenOf(p.pos.x, p.pos.y + 2.15, p.pos.z), skill.name, 'gold');
  return true;
}

/**
 * Play a skill's effects for another hunter. `game` is a looks-only stand-in (net/remoteFx.js): nothing it does
 * can hurt, heal or cost, so no readiness, cost or cooldown applies here.
 */
export function castSkillVisual(game, id) {
  const skill = SKILLS[id];
  const p = game?.player;
  if (!skill || skill.kind === 'passive' || !p) return false;
  p.castSkillId = id;
  let ok = false;
  try {
    ok = effect(game, skill);
  } finally {
    p.castSkillId = null;
  }
  if (ok) SKILLFX.castFlourish?.(game, p, id);
  return !!ok;
}

/** Active skill damage grows with spent talent points. (Hunter rank is PvP standing only and adds nothing.) */
export function abilityMul(game) {
  const spent = game.progress?.skillPoints?.().spent || 0;
  return 1 + spent * 0.05;
}

function scaledSkill(game, s) {
  const mul = abilityMul(game);
  const n = (v) => (v ? Math.max(1, Math.round(v * mul)) : v);
  return { ...s, power: n(s.power), dps: n(s.dps) };
}

function effect(game, s) {
  s = scaledSkill(game, s);
  switch (s.id) {
    case 'shieldbash':
      return shieldBash(game, s);
    case 'bulwark':
      return bulwark(game, s);
    case 'whirlwind':
      return whirlwind(game, s);
    case 'execute':
      return execute(game, s);
    case 'leap':
      return leap(game, s);
    case 'warcry':
      return warCry(game, s);
    case 'summonelemental':
      return callElemental(game, s);
    case 'callwolf':
      return callWolf(game, s);
    case 'packtactics':
      return packTactics(game, s);
    case 'poisonvolley':
      return poisonVolley(game, s);
    case 'toxiccloud':
      return toxicCloud(game, s);
    case 'aimedshot':
      return aimedShot(game, s);
    case 'markedprey':
      return markedPrey(game, s);
    case 'fireball':
      return fireball(game, s);
    case 'flamewave':
      return flameWave(game, s);
    case 'frostbolt':
      return frostBolt(game, s);
    case 'icenova':
      return iceNova(game, s);
    case 'spark':
      return spark(game, s);
    case 'chainlightning':
      return chainLightning(game, s);
    case 'ironcitadel':
      return ironCitadel(game, s);
    case 'bloodstorm':
      return bloodstorm(game, s);
    case 'earthquake':
      return earthquake(game, s);
    case 'howl':
      return howl(game, s);
    case 'plaguearrow':
      return plagueArrow(game, s);
    case 'snipe':
      return snipe(game, s);
    case 'meteor':
      return meteor(game, s);
    case 'glacier':
      return glacier(game, s);
    case 'thunderclap':
      return thunderclap(game, s);
    case 'layhands':
      return layHands(game, s);
    case 'smite':
      return smite(game, s);
    case 'consecration':
      return consecration(game, s);
    case 'crusader':
      return crusader(game, s);
    case 'judgment':
      return judgment(game, s);
    case 'divinestorm':
      return divineStorm(game, s);
    case 'faithshield':
      return faithShield(game, s);
    case 'avengershield':
      return avengerShield(game, s);
    case 'divineprotection':
      return divineProtection(game, s);
    case 'shieldslam':
      return shieldSlam(game, s);
    case 'cleave':
      return cleave(game, s);
    case 'hurlaxe':
      return hurlAxe(game, s);
    case 'callofthewild':
      return callOfTheWild(game, s);
    case 'venomburst':
      return venomBurst(game, s);
    case 'rainofarrows':
      return rainOfArrows(game, s);
    case 'inferno':
      return inferno(game, s);
    case 'blizzard':
      return blizzard(game, s);
    case 'stormcall':
      return stormCall(game, s);
    case 'holynova':
      return holyNova(game, s);
    case 'hammerofwrath':
      return hammerOfWrath(game, s);
    case 'retribution':
      return retribution(game, s);
    case 'charge':
      return charge(game, s);
    case 'rallyingcry':
      return rallyingCry(game, s);
    case 'multishot':
      return multiShot(game, s);
    case 'disengage':
      return disengage(game, s);
    case 'blink':
      return blink(game, s);
    case 'arcanemissiles':
      return arcaneMissiles(game, s);
    case 'blessingofmight':
      return blessingOfMight(game, s);
    case 'hammerofjustice':
      return hammerOfJustice(game, s);
    case 'titansguard':
      return titansGuard(game, s);
    case 'avatarofrage':
      return avatarOfRage(game, s);
    case 'worldsplitter':
      return worldsplitter(game, s);
    case 'wildhunt':
      return wildHunt(game, s);
    case 'blightstorm':
      return blightstorm(game, s);
    case 'heartseeker':
      return heartseeker(game, s);
    case 'cataclysm':
      return cataclysm(game, s);
    case 'absolutezero':
      return absoluteZero(game, s);
    case 'tempest':
      return tempest(game, s);
    case 'divineascension':
      return divineAscension(game, s);
    case 'lightbringer':
      return lightbringer(game, s);
    case 'guardianoflight':
      return guardianOfLight(game, s);
    case 'stealth':
      return stealth(game, s);
    case 'sinisterstrike':
      return sinisterStrike(game, s);
    case 'gouge':
      return gouge(game, s);
    case 'ambush':
      return ambush(game, s);
    case 'evasion':
      return evasion(game, s);
    case 'kidneyshot':
      return kidneyShot(game, s);
    case 'shadowstep':
      return shadowstep(game, s);
    case 'fanofknives':
      return fanOfKnives(game, s);
    case 'cripplingpoison':
      return cripplingPoison(game, s);
    case 'sprint':
      return sprint(game, s);
    case 'eviscerate':
      return eviscerate(game, s);
    case 'smokebomb':
      return smokeBomb(game, s);
    case 'bladeflurry':
      return bladeFlurry(game, s);
    case 'vanish':
      return vanish(game, s);
    case 'deathmark':
      return deathMark(game, s);
    case 'thousandcuts':
      return thousandCuts(game, s);
    case 'shadowdance':
      return shadowDance(game, s);
    default:
      return false;
  }
}

function eachMonster(game, fn) {
  let n = 0;
  for (const mon of game.monsters) {
    if (!mon || mon.dead) continue;
    fn(mon);
    n++;
  }
  return n;
}

function coneHit(game, reach, dotMin, dmg, knock, fn, kind = 'melee') {
  const p = game.player;
  const f = p.facing;
  const dealt = scaleDmg(game, dmg, kind);
  let n = 0;
  eachMonster(game, (mon) => {
    const dx = mon.x - p.pos.x;
    const dz = mon.z - p.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > reach + (mon.radius || 0.5)) return;
    const dot = (dx * f.x + dz * f.z) / (dist || 1);
    if (dist > 0.45 && dot < dotMin) return;
    game.strikeMonster(mon, dealt, f.x, f.z, knock, false, kind === 'spell' ? 'spell' : kind === 'ranged' ? 'ranged' : 'melee');
    if (fn) fn(mon);
    n++;
  });
  return n;
}

export function radiusHit(game, x, z, radius, dmg, knock, fn, kind = 'melee') {
  const dealt = dmg > 0 ? scaleDmg(game, dmg, kind) : 0;
  let n = 0;
  eachMonster(game, (mon) => {
    const dx = mon.x - x;
    const dz = mon.z - z;
    const dist = Math.hypot(dx, dz);
    if (dist > radius + (mon.radius || 0.4) * 0.4) return;
    if (dealt > 0) game.strikeMonster(mon, dealt, dx / (dist || 1), dz / (dist || 1), knock, false, kind === 'spell' ? 'spell' : kind === 'ranged' ? 'ranged' : 'melee');
    if (fn) fn(mon);
    n++;
  });
  return n;
}

export function nearest(game, x, z, range, skip) {
  let best = null;
  let bd = range;
  for (const mon of game.monsters) {
    if (!mon || mon.dead || (skip && skip.has(mon))) continue;
    const d = Math.hypot(mon.x - x, mon.z - z);
    if (d <= bd) {
      bd = d;
      best = mon;
    }
  }
  return best;
}

function shieldBash(game, s) {
  const p = game.player;
  const braced = game.progress.hasSkill('brace');
  p.playCast('bash', 0.32);
  const n = coneHit(game, s.reach, s.dot, s.power + (braced ? 4 : 0), s.knock, (mon) => {
    if (!mon.dead) mon.afflict('stun', s.stun + (braced ? 0.4 : 0));
  });
  SKILLFX.shieldbash(game, p, n, s.reach);
  game.audio.tone(n ? 180 : 240, 0.12, 'square', 0.1, n ? -40 : -120);
  if (n) game.shake(0.16);
  return true;
}

function bulwark(game, s) {
  const p = game.player;
  p.bulwarkT = s.dur;
  p.playCast('cast', 0.3);
  SKILLFX.bulwark(game, p, s.dur);
  game.audio.tone(140, 0.2, 'square', 0.1, 30);
  return true;
}

function whirlwind(game, s) {
  const p = game.player;
  p.playCast('spin', 0.4);
  const reach = s.radius + (game.progress.hasSkill('rampage') ? 0.5 : 0);
  const n = radiusHit(game, p.pos.x, p.pos.z, reach, s.power, 5);
  SKILLFX.whirlwind(game, p, reach);
  game.audio.tone(220, 0.16, 'sawtooth', 0.09, -80);
  if (n) game.shake(0.2);
  return true;
}

function execute(game, s) {
  const p = game.player;
  p.playCast('bash', 0.34);
  const f = p.facing;
  let n = 0;
  let anyFinisher = false;
  eachMonster(game, (mon) => {
    const dx = mon.x - p.pos.x;
    const dz = mon.z - p.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > s.reach + (mon.radius || 0.5)) return;
    const dot = (dx * f.x + dz * f.z) / (dist || 1);
    if (dist > 0.45 && dot < s.dot) return;
    const finisher = mon.hp < mon.maxHp * (game.progress.hasSkill('rampage') ? 0.5 : 0.4);
    if (finisher) anyFinisher = true;
    const raw = finisher ? Math.round(s.power * 2.4) : s.power;
    game.strikeMonster(mon, scaleDmg(game, raw, 'melee'), f.x, f.z, 6, finisher);
    n++;
  });
  SKILLFX.execute(game, p, anyFinisher, n);
  game.audio.tone(110, 0.16, 'sawtooth', 0.11, -60);
  if (n) game.shake(0.22);
  return true;
}

function leap(game, s) {
  const p = game.player;
  p.playCast('slam', 0.45);
  p.vy = 8.5;
  p.pos.y += 0.3;
  p.leapT = 0.48;
  p.leapArm = true;
  SKILLFX.leapStart(game, p);
  p.leapDir.copy(p.facing);
  const hide = game.progress.hasSkill('thickhide');
  p.leapPower = s.power + (hide ? 6 : 0);
  p.leapRadius = s.radius + (hide ? 0.5 : 0);
  p.leapStun = 0;
  p.leapFury = 0;
  p.leapBig = false;
  p.leapNoHit = false;
  game.audio.tone(300, 0.12, 'triangle', 0.08, 180);
  return true;
}

export function leapImpact(game) {
  const p = game.player;
  // Disengage lands without a blow.
  if (p.leapNoHit) {
    p.leapNoHit = false;
    return;
  }
  const r = p.leapRadius || 2.4;
  const dmg = p.leapPower || 14;
  const stun = p.leapStun || 0;
  const fury = p.leapFury || 0;
  const big = p.leapBig;
  p.leapStun = 0;
  p.leapFury = 0;
  p.leapBig = false;
  SKILLFX.leapImpact(game, p.pos.x, p.pos.y, p.pos.z, r);
  if (big) SKILLFX.earthquake(game, p, r);
  game.shake(big ? 0.5 : 0.32);
  const n = radiusHit(game, p.pos.x, p.pos.z, r, dmg, big ? 10 : 7, stun ? (mon) => {
    if (!mon.dead) mon.afflict('stun', stun);
  } : null);
  if (fury && n) p.fury = Math.min(100, p.fury + fury);
}

function warCry(game, s) {
  const p = game.player;
  if (game.progress.hasSkill('warlord')) s = { ...s, dur: s.dur + 3, radius: s.radius + 2 };
  p.warcryT = s.dur;
  p.playCast('cast', 0.36);
  radiusHit(game, p.pos.x, p.pos.z, s.radius, 0, 0, (mon) => {
    if (!mon.dead) mon.afflict('stun', s.stun);
  });
  SKILLFX.warcry(game, p, s.radius, s.dur);
  game.audio.tone(90, 0.28, 'sawtooth', 0.14, 40);
  game.shake(0.18);
  return true;
}

function callWolf(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  const had = !!world(game).wolf;
  summonWolf(game, game.progress.hasSkill('loyalcompanion') ? 90 : (s.dur || 30) + (game.progress.hasSkill('alpha') ? 12 : 0));
  const w = world(game).wolf;
  if (w && !had) SKILLFX.callwolf(game, w.x, w.y, w.z);
  else if (w) SKILLFX.callwolf(game, w.x, w.y, w.z);
  game.audio.tone(420, 0.16, 'square', 0.08, -60);
  return true;
}

function packTactics(game, s) {
  const p = game.player;
  p.packT = s.dur;
  p.playCast('cast', 0.28);
  const st = world(game);
  if (!st.wolf) game.hud.toast('No companion to rally.');
  else st.wolf.lunge = 0.45;
  SKILLFX.packtactics(game, p, st.wolf, s.dur);
  game.audio.tone(360, 0.12, 'square', 0.08, 40);
  return true;
}

/**
 * The beat between the press and the string hand letting go, the trigger breaking, the hammer leaving the hand or
 * the great blow landing: the release keyed in the skill's animation for what the hunter holds.
 */
function looseAt(p, id) {
  return skillPose(id, p.heldKind)?.release ?? 0.13;
}

/** A fan of `count` arrows off the bow, `gap` radians apart, each along its own line from the arrow rest. */
function looseFan(game, p, count, gap, shot) {
  const mz = arrowMuzzle(p, 0.5, 1.15);
  const base = Math.atan2(mz.dx, mz.dz);
  const half = (count - 1) / 2;
  for (let i = -half; i <= half; i++) {
    const yaw = base + i * gap;
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    game.spawnProjectile({ owner: 'player', kind: 'arrow', x: mz.x, y: mz.y, z: mz.z, vx: dx * shot.speed, vz: dz * shot.speed, dmg: shot.dmg, life: shot.life, r: 0.35, skill: shot.skill });
  }
}

function poisonVolley(game, s) {
  const p = game.player;
  p.playCast('cast', 0.28);
  const count = skillMods(game).volley;
  atRelease(game, p, looseAt(p, 'poisonvolley'), () => {
    looseFan(game, p, count, 0.14, { skill: 'poisonvolley', speed: 18, dmg: s.power, life: 1.2 });
    SKILLFX.poisonvolley(game, p);
    game.audio.tone(700, 0.1, 'triangle', 0.08, -300);
  });
  game.audio.tone(240, 0.08, 'sine', 0.05, 260);
  return true;
}

function toxicCloud(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  const f = p.facing;
  const x = p.pos.x + f.x * 3;
  const z = p.pos.z + f.z * 3;
  const y = game.world.heightAt(x, z);
  const mesh = zoneMesh(game, false, x, y, z, s.radius);
  game.vfx.ring(x, y + 0.1, z, { color: 0x8fe35a, r0: 0.3, r1: s.radius * 1.3, life: 0.45, thick: 0.1, fill: 0.2 });
  game.vfx.glow(x, y + 0.7, z, 0x8fe35a, s.radius * 2.4, 0.5, { grow: 0.5, gain: 0.7 });
  game.vfx.sparks(x, y + 0.3, z, [0xd7ffb0, 0x8fe35a, 0x4aa83a], 16, 3, 0.08, 0.8, -0.5, 1, 0.8);
  const st = world(game);
  st.clouds.push({ x, z, y, r: s.radius, t: s.dur, acc: 0, dps: s.dps, slow: s.slow, mesh });
  if (st.clouds.length > 3) {
    const old = st.clouds.shift();
    dropCloud(game, old);
  }
  game.audio.tone(260, 0.16, 'sine', 0.08, -40);
  return true;
}

function aimedShot(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  // The stillness is spent on the press; the arrow it bought leaves on the release.
  const shot = consumeAim(game, s.power);
  atRelease(game, p, looseAt(p, 'aimedshot'), () => {
    const mz = arrowMuzzle(p, 0.55, 1.2);
    game.spawnProjectile({ owner: 'player', kind: 'arrow', skill: 'aimedshot', x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 28, vz: mz.dz * 28, dmg: shot.dmg, crit: shot.crit, life: 1.6, r: 0.3, pierce: true });
    SKILLFX.aimedshot(game, p);
    game.audio.tone(980, 0.09, 'triangle', 0.1, -400);
  });
  game.audio.tone(220, 0.14, 'sine', 0.05, 320);
  return true;
}

function markedPrey(game, s) {
  const p = game.player;
  const mon = nearest(game, p.pos.x, p.pos.z, s.range);
  if (!mon) {
    game.hud.toast('No prey in sight.');
    return false;
  }
  p.playCast('cast', 0.24);
  mon.afflict('mark', s.dur, game.progress.hasSkill('killshot') ? 0.7 : s.amp);
  SKILLFX.markedprey(game, p, mon);
  game.hud.floatText(...game.screenOf(mon.x, mon.y + 2, mon.z), 'Marked', 'crit');
  game.audio.tone(640, 0.1, 'square', 0.07, 80);
  return true;
}

/** The beat between the press and the thrust or flick that lets a bolt go (the keyed casts land there). */
const RELEASE = 0.09;

function fireball(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  const splash = s.splash + (game.progress.hasSkill('immolate') ? 6 : 0);
  const radius = s.radius + (game.progress.hasSkill('combustion') ? 0.8 : 0);
  atRelease(game, p, RELEASE, () => {
    const mz = spellMuzzle(p, 0.6, 1.2);
    game.spawnProjectile({ owner: 'player', kind: 'ember', skill: 'fireball', spell: true, splash, radius, x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 14, vz: mz.dz * 14, dmg: s.power, life: 1.4, r: 0.45 });
    SKILLFX.fireball(game, p);
  });
  game.audio.tone(240, 0.14, 'sawtooth', 0.09, -80);
  return true;
}

function flameWave(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  const n = coneHit(game, s.reach, s.dot, s.power, 4, (mon) => applyBurn(game, mon, 4), 'spell');
  const f = p.facing;
  SKILLFX.flamewave(game, p, s.reach);
  game.audio.tone(180, 0.18, 'sawtooth', 0.1, -40);
  if (n) game.shake(0.16);
  return true;
}

function frostBolt(game, s) {
  const p = game.player;
  p.playCast('cast', 0.26);
  atRelease(game, p, RELEASE, () => {
    const mz = spellMuzzle(p, 0.6, 1.15);
    game.spawnProjectile({ owner: 'player', kind: 'frost', skill: 'frostbolt', spell: true, x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 16, vz: mz.dz * 16, dmg: s.power, life: 1.3, r: 0.42 });
    SKILLFX.frostbolt(game, p);
  });
  game.audio.tone(520, 0.1, 'triangle', 0.08, 120);
  return true;
}

function iceNova(game, s) {
  const p = game.player;
  p.playCast('cast', 0.32);
  radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 4, (mon) => {
    if (mon.dead) return;
    if (mon.slowT > 0) mon.afflict('stun', game.progress.hasSkill('deepfreeze') ? 1.4 : 1.1);
    else applySlow(game, mon, 3, 0.55);
  }, 'spell');
  SKILLFX.icenova(game, p, s.radius);
  game.audio.tone(680, 0.16, 'triangle', 0.09, -200);
  return true;
}

function spark(game, s) {
  const p = game.player;
  p.playCast('cast', 0.22);
  atRelease(game, p, 0.06, () => {
    const mz = spellMuzzle(p, 0.55, 1.15);
    game.spawnProjectile({ owner: 'player', kind: 'bolt', skill: 'spark', spell: true, x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 26, vz: mz.dz * 26, dmg: s.power, life: 0.7, r: 0.35 });
    SKILLFX.spark(game, p);
  });
  game.audio.tone(880, 0.06, 'square', 0.07, -200);
  return true;
}

function chainLightning(game) {
  const p = game.player;
  // Each jump has its own power, so the talent points that raise a skill's one power (scaledSkill) raise them here.
  const mul = abilityMul(game);
  const powers = (game.progress.hasSkill('conductor') ? [11, 9, 7, 6, 5, 5] : [11, 8, 6, 5]).map((n) => Math.round(n * mul));
  let cur = nearest(game, p.pos.x, p.pos.z, 12);
  if (!cur) {
    game.hud.toast('No target for the storm.');
    return false;
  }
  p.playCast('cast', 0.3);
  const seen = new Set();
  // The first arc leaves the staff head or wand tip.
  let { x, y, z } = focusPos(p);
  const mods = skillMods(game);
  const bonus = game.progress.hasSkill('overcharge') ? 3 : 0;
  for (const dmg of powers) {
    if (!cur || cur.dead) break;
    seen.add(cur);
    lightningArc(game, { x, y, z }, { x: cur.x, y: cur.y + 0.9 + (cur.hover || 0), z: cur.z });
    game.strikeMonster(cur, scaleDmg(game, dmg + bonus, 'spell'), 0.2, 1, 3, false, 'spell');
    if (!cur.dead && mods.burn) applyBurn(game, cur, 4);
    x = cur.x;
    y = cur.y + 1;
    z = cur.z;
    cur = nearest(game, cur.x, cur.z, 5.5, seen);
  }
  game.audio.tone(760, 0.14, 'sawtooth', 0.1, 200);
  game.shake(0.12);
  return true;
}

function ironCitadel(game) {
  const p = game.player;
  p.ironHits = 3;
  p.ironT = 6;
  p.playCast('cast', 0.3);
  SKILLFX.ironcitadel(game, p, 6);
  game.audio.tone(120, 0.18, 'square', 0.1, 20);
  return true;
}

function bloodstorm(game, s) {
  const p = game.player;
  // A full bar of Fury makes it two and a half times as hard.
  const dmg = Math.round(s.power * (1 + p.fury / 64));
  p.playCast('spin', 0.4);
  const n = radiusHit(game, p.pos.x, p.pos.z, 3.4, dmg, 6);
  SKILLFX.bloodstorm(game, p, 3.4);
  game.audio.tone(160, 0.18, 'sawtooth', 0.1, -40);
  if (n) game.shake(0.24);
  return true;
}

function earthquake(game, s) {
  const p = game.player;
  p.playCast('slam', 0.34);
  const n = radiusHit(game, p.pos.x, p.pos.z, 3.6, s.power, 7, (mon) => {
    if (!mon.dead) mon.afflict('stun', 0.6);
  });
  SKILLFX.earthquake(game, p, 3.6);
  game.audio.tone(70, 0.22, 'sawtooth', 0.12, -20);
  if (n) game.shake(0.28);
  return true;
}

function howl(game, s) {
  const p = game.player;
  p.playCast('cast', 0.28);
  radiusHit(game, p.pos.x, p.pos.z, 4.5, s.power, 3);
  p.stamina = Math.min(p.maxStamina, p.stamina + 16);
  const wolf = world(game).wolf;
  if (wolf) wolf.bite = 0;
  SKILLFX.howl(game, p, wolf, 4.5);
  game.audio.tone(280, 0.2, 'sawtooth', 0.1, -30);
  return true;
}

function plagueArrow(game, s) {
  const p = game.player;
  p.playCast('cast', 0.28);
  atRelease(game, p, looseAt(p, 'plaguearrow'), () => {
    const mz = arrowMuzzle(p, 0.55, 1.2);
    game.spawnProjectile({ owner: 'player', kind: 'arrow', skill: 'plaguearrow', x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 22, vz: mz.dz * 22, dmg: s.power, life: 1.4, r: 0.32, pierce: true });
    SKILLFX.plaguearrow(game, p);
    game.audio.tone(540, 0.1, 'triangle', 0.08, -200);
  });
  game.audio.tone(200, 0.12, 'sine', 0.05, 240);
  return true;
}

function snipe(game, s) {
  const p = game.player;
  p.playCast('cast', 0.32);
  const shot = consumeAim(game, s.power);
  atRelease(game, p, looseAt(p, 'snipe'), () => {
    const mz = arrowMuzzle(p, 0.55, 1.25);
    game.spawnProjectile({ owner: 'player', kind: 'arrow', skill: 'snipe', x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 32, vz: mz.dz * 32, dmg: shot.dmg, crit: shot.crit, life: 1.5, r: 0.28, pierce: true });
    SKILLFX.snipe(game, p);
    game.audio.tone(1100, 0.08, 'triangle', 0.1, -500);
  });
  game.audio.tone(200, 0.2, 'sine', 0.05, 360);
  return true;
}

function meteor(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  const f = p.facing;
  const extra = game.progress.hasSkill('immolate') ? 6 : 0;
  const prey = nearest(game, p.pos.x + f.x * 4, p.pos.z + f.z * 4, 11);
  const tx = prey ? prey.x : p.pos.x + f.x * 6.5;
  const tz = prey ? prey.z : p.pos.z + f.z * 6.5;
  SKILLFX.skycall(game, p, 0xff7a1a, 0xfff0b0);
  game.vfx.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xff7a1a, r0: 0.3, r1: 1.8, life: 0.4, thick: 0.12 });
  summonMeteor(game, tx, tz, () => {
    radiusHit(game, tx, tz, 3.1 + (game.progress.hasSkill('combustion') ? 0.9 : 0), s.power + extra, 7, (mon) => applyBurn(game, mon, 4), 'spell');
    game.shake(0.5);
    game.hitstop(0.06);
    game.audio.tone(60, 0.3, 'sawtooth', 0.14, -20);
  });
  game.audio.tone(160, 0.2, 'sawtooth', 0.1, -60);
  return true;
}

function glacier(game, s) {
  const p = game.player;
  p.playCast('cast', 0.32);
  const n = coneHit(game, 4.2, 0.15, s.power, 4, (mon) => applySlow(game, mon, 4, 0.4), 'spell');
  const f = p.facing;
  SKILLFX.glacier(game, p, 4.2);
  game.audio.tone(420, 0.16, 'triangle', 0.09, 80);
  if (n) game.shake(0.14);
  return true;
}

function thunderclap(game, s) {
  const p = game.player;
  p.playCast('cast', 0.28);
  const n = radiusHit(game, p.pos.x, p.pos.z, 3.4, s.power, 5, (mon) => {
    if (!mon.dead) mon.afflict('stun', 0.35);
  }, 'spell');
  SKILLFX.thunderclap(game, p, 3.4);
  game.audio.tone(640, 0.14, 'sawtooth', 0.1, 160);
  if (n) game.shake(0.2);
  return true;
}

/**
 * A holy heal on the caster. `amount` is sized per 100 max health (src/data/healing.js) unless `grow` is false:
 * a heal that is a share of a blow dealt already grows with the hunter's power.
 */
function holyHeal(game, amount, grow = true) {
  const p = game.player;
  const base = grow ? scaleHeal(amount, p.maxHp) : amount;
  const n = Math.round(scaleDmg(game, base, 'spell') * (skillMods(game).healMul || 1));
  const before = p.hp;
  p.heal(n);
  const got = Math.max(0, Math.round(p.hp - before));
  if (got > 0) game.hud.floatText(...game.screenOf(p.pos.x, p.pos.y + 2.2, p.pos.z), '+' + got, 'gold');
  return got;
}

function twoHanding(game) {
  return heldItem(game)?.style === 'twohand';
}

/** A heal on the targeted hunter (when one is in reach), otherwise on the caster. Returns true when it went to the hunter. */
function healTargeted(game, amount) {
  const who = game.targeting?.healTarget();
  if (!who || !game.mmo?.healHunter) return false;
  // Sized for the hunter being healed, and held to what World 1 lets one heal mend.
  const maxHp = who.maxHp || who.remote?.maxHp || 20;
  const n = Math.min(healCap(maxHp), Math.round(scaleDmg(game, scaleHeal(amount, maxHp), 'spell') * (skillMods(game).healMul || 1)));
  if (!game.mmo.healHunter(who.id, n)) return false;
  game.hud.floatText(...game.screenOf(who.x, (who.y || 0) + 2.2, who.z), '+' + Math.round(n), 'gold');
  return true;
}

function layHands(game, s) {
  const p = game.player;
  p.playCast('heal', 0.42);
  const bonus = game.progress.hasSkill('beacon') ? 10 : 0;
  if (!healTargeted(game, s.power + bonus)) holyHeal(game, s.power + bonus);
  SKILLFX.layhands(game, p);
  game.audio.tone(520, 0.18, 'sine', 0.1, 40);
  return true;
}

function smite(game, s) {
  const p = game.player;
  p.playCast('smite', 0.36);
  const dmg = s.power + (game.progress.hasSkill('wrathoflight') ? 6 : 0);
  // The bolt leaves the weapon's point as it comes level at the foe.
  atRelease(game, p, looseAt(p, 'smite'), () => {
    const mz = weaponMuzzle(p, 0.6, 1.25);
    game.spawnProjectile({ owner: 'player', kind: 'holybolt', skill: 'smite', spell: true, x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 18, vz: mz.dz * 18, dmg, life: 1.15, r: 0.42 });
    SKILLFX.smite(game, p);
    game.audio.tone(680, 0.12, 'square', 0.08, 90);
  });
  game.audio.tone(420, 0.1, 'sine', 0.05, 240);
  return true;
}

function consecration(game, s) {
  const p = game.player;
  p.playCast('heal', 0.4);
  const x = p.pos.x;
  const z = p.pos.z;
  const y = game.world.heightAt(x, z);
  const mesh = zoneMesh(game, true, x, y, z, s.radius);
  const st = world(game);
  const heal = (s.heal || 4) + (game.progress.hasSkill('beacon') ? 2 : 0);
  st.clouds.push({ x, z, y, r: s.radius, t: s.dur, acc: 0, dps: s.dps, heal, holy: true, mesh });
  if (st.clouds.length > 3) {
    const old = st.clouds.shift();
    dropCloud(game, old);
  }
  SKILLFX.consecration(game, p, s.radius);
  game.audio.tone(440, 0.22, 'sine', 0.1, 20);
  return true;
}

function crusader(game, s) {
  const p = game.player;
  p.playCast('cleave', 0.4);
  const heavy = twoHanding(game);
  const reckoning = game.progress.hasSkill('reckoning');
  const power = s.power + (heavy ? 6 : 0) + (reckoning ? 4 : 0);
  // The cleave lands as the weapon crosses the body, not on the press.
  atRelease(game, p, looseAt(p, 'crusader'), () => {
    const n = coneHit(game, s.reach + (heavy ? 0.35 : 0), s.dot, power, s.knock + (reckoning ? 3 : 0), null, 'melee');
    SKILLFX.crusader(game, p, s.reach + (heavy ? 0.35 : 0), heavy);
    game.audio.tone(180, 0.14, 'sawtooth', 0.1, -70);
    if (n) game.shake(heavy ? 0.22 : 0.14);
  });
  return true;
}

function judgment(game, s) {
  const p = game.player;
  p.playCast('smite', 0.38);
  const heavy = twoHanding(game);
  const reckoning = game.progress.hasSkill('reckoning');
  const power = s.power + (heavy ? 8 : 0) + (reckoning ? 4 : 0);
  const reach = s.reach + (heavy ? 0.4 : 0);
  // The blow lands when the leap does.
  atRelease(game, p, looseAt(p, 'judgment'), () => {
    const n = coneHit(game, reach, s.dot, power, s.knock + (heavy ? 3 : 0), null, 'spell');
    SKILLFX.judgment(game, p, reach, heavy);
    game.audio.tone(240, 0.16, 'square', 0.1, -20);
    if (n) game.shake(0.2);
  });
  game.audio.tone(300, 0.14, 'sine', 0.05, 200);
  return true;
}

function divineStorm(game, s) {
  const p = game.player;
  p.playCast('spin', 0.42);
  const reach = s.radius + (twoHanding(game) ? 0.45 : 0);
  const power = s.power + (game.progress.hasSkill('reckoning') ? 3 : 0);
  const n = radiusHit(game, p.pos.x, p.pos.z, reach, power, 5, null, 'melee');
  SKILLFX.divinestorm(game, p, reach);
  game.audio.tone(300, 0.18, 'sawtooth', 0.09, -40);
  if (n) game.shake(0.2);
  return true;
}

function faithShield(game, s) {
  const p = game.player;
  p.playCast('guard', 0.36);
  const ward = game.progress.hasSkill('lightsward');
  const dur = s.dur + (game.progress.hasSkill('sanctuary') ? 1 : 0) + (ward ? 2 : 0);
  p.faithT = Math.max(p.faithT || 0, dur);
  p.faithDr = Math.max(p.faithDr || 0, 0.28);
  holyHeal(game, s.power + (ward ? 6 : 0));
  SKILLFX.faithshield(game, p, dur);
  game.audio.tone(360, 0.16, 'sine', 0.09, 30);
  return true;
}

function avengerShield(game, s) {
  const p = game.player;
  p.playCast('bash', 0.32);
  // The shield leaves the arm at the end of the throw.
  atRelease(game, p, looseAt(p, 'avengershield'), () => {
    const f = p.facing;
    game.spawnProjectile({ owner: 'player', kind: 'holyshield', skill: 'avengershield', spell: true, x: p.pos.x + f.x * 0.7, y: p.pos.y + 1.15, z: p.pos.z + f.z * 0.7, vx: f.x * 16, vz: f.z * 16, dmg: s.power, life: 0.9, r: 0.55 });
    SKILLFX.avengershield(game, p);
    game.audio.tone(220, 0.12, 'square', 0.09, -30);
  });
  return true;
}

function divineProtection(game, s) {
  const p = game.player;
  p.playCast('guard', 0.4);
  const ward = game.progress.hasSkill('lightsward');
  const dur = s.dur + (ward ? 2 : 0);
  p.faithT = Math.max(p.faithT || 0, dur);
  p.faithDr = Math.max(p.faithDr || 0, 0.4);
  p.faithHeal = Math.max(p.faithHeal || 0, s.power + (game.progress.hasSkill('sanctuary') ? 2 : 0) + (ward ? 2 : 0));
  SKILLFX.divineprotection(game, p, dur);
  game.audio.tone(280, 0.22, 'sine', 0.1, 10);
  return true;
}

/* ----------------------------- tier-six skills ----------------------------- */

function shieldSlam(game, s) {
  const p = game.player;
  p.playCast('slam', 0.36);
  const n = radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 7, (mon) => {
    if (!mon.dead) mon.afflict('stun', s.stun);
  });
  p.faithT = Math.max(p.faithT || 0, s.dur);
  p.faithDr = Math.max(p.faithDr || 0, 0.33);
  SKILLFX.earthquake(game, p, s.radius);
  SKILLFX.bulwark(game, p, s.dur);
  game.audio.tone(100, 0.2, 'square', 0.12, -30);
  if (n) game.shake(0.26);
  return true;
}

function cleave(game, s) {
  const p = game.player;
  p.playCast('spin', 0.36);
  const n = coneHit(game, s.reach, s.dot, s.power, 5);
  // Each foe it cuts gives back Fury.
  p.fury = Math.min(100, p.fury + Math.min(20, n * 5));
  SKILLFX.whirlwind(game, p, s.reach, 0xff5a3a, 0xffd0a0);
  game.audio.tone(200, 0.16, 'sawtooth', 0.1, -90);
  if (n) game.shake(0.2);
  return true;
}

function hurlAxe(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  // The axe leaves the hand as the arm comes over, not on the press.
  atRelease(game, p, looseAt(p, 'hurlaxe'), () => {
    const f = p.facing;
    game.spawnProjectile({
      owner: 'player', kind: 'crescent', skill: 'hurlaxe',
      x: p.pos.x + f.x * 0.6, y: p.pos.y + 1.2, z: p.pos.z + f.z * 0.6,
      vx: f.x * 19, vz: f.z * 19, dmg: s.power, life: 1.1, r: 0.55, pierce: true,
    });
    game.audio.tone(260, 0.12, 'sawtooth', 0.09, -120);
  });
  return true;
}

function callOfTheWild(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  const st = world(game);
  const full = game.progress.hasSkill('loyalcompanion') ? 90 : 30 + (game.progress.hasSkill('alpha') ? 12 : 0);
  if (!st.wolf) summonWolf(game, full);
  else st.wolf.life = Math.max(st.wolf.life, full);
  st.wolf.frenzyT = s.dur;
  st.wolf.bite = 0;
  radiusHit(game, p.pos.x, p.pos.z, s.radius, 0, 0, (mon) => applySlow(game, mon, 3, 0.5));
  SKILLFX.callwolf(game, st.wolf.x, st.wolf.y, st.wolf.z);
  SKILLFX.callofthewild(game, p, st.wolf, s.radius);
  game.audio.tone(300, 0.22, 'sawtooth', 0.1, -40);
  return true;
}

function venomBurst(game, s) {
  const p = game.player;
  const hit = [];
  eachMonster(game, (mon) => {
    if (mon.poisonT > 0 && Math.hypot(mon.x - p.pos.x, mon.z - p.pos.z) <= s.range) hit.push(mon);
  });
  if (!hit.length) {
    game.hud.toast('No poisoned foe nearby.');
    return false;
  }
  p.playCast('cast', 0.28);
  for (const mon of hit) {
    // The poison still in it adds to the blow, up to double the base.
    const extra = Math.min(s.power, Math.round((mon.poisonDps || 0) * (mon.poisonT || 0) * 0.5));
    const dx = mon.x - p.pos.x;
    const dz = mon.z - p.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    game.strikeMonster(mon, scaleDmg(game, s.power + extra, 'ranged'), dx / d, dz / d, 3, extra > s.power * 0.6, 'spell');
    // The poison is spent: it stops bubbling on every screen (a stand-in's ghost only forgets its own copy).
    if (mon.endAffliction) mon.endAffliction('poison');
    else mon.poisonT = 0;
  }
  SKILLFX.venomburst(game, p, hit);
  game.audio.tone(320, 0.16, 'sine', 0.1, -120);
  game.shake(0.14);
  return true;
}

/** A timed area on the ground (rain, blizzard): kept with the clouds, ticking in updateSkillWorld. */
function zoneAt(game, s, extra, spot) {
  const p = game.player;
  const f = p.facing;
  const prey = spot ? null : nearest(game, p.pos.x + f.x * 4, p.pos.z + f.z * 4, s.range || 12);
  const x = spot ? spot.x : prey ? prey.x : p.pos.x + f.x * 6;
  const z = spot ? spot.z : prey ? prey.z : p.pos.z + f.z * 6;
  const y = game.world.heightAt(x, z);
  const st = world(game);
  st.clouds.push({ x, z, y, r: s.radius, t: s.dur, acc: 0.3, ...extra });
  if (st.clouds.length > 4) dropCloud(game, st.clouds.shift());
  return { x, y, z };
}

function rainOfArrows(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  // The ground is chosen on the press; the rain begins when the signal shaft leaves the bow.
  const f = p.facing;
  const prey = nearest(game, p.pos.x + f.x * 4, p.pos.z + f.z * 4, s.range || 12);
  const x = prey ? prey.x : p.pos.x + f.x * 6;
  const z = prey ? prey.z : p.pos.z + f.z * 6;
  atRelease(game, p, looseAt(p, 'rainofarrows'), () => {
    const at = zoneAt(game, s, { rain: true, dps: s.power }, { x, z });
    SKILLFX.rainofarrows(game, p, at, s.radius);
    game.audio.tone(820, 0.12, 'triangle', 0.08, -300);
  });
  game.audio.tone(240, 0.12, 'sine', 0.05, 300);
  return true;
}

function inferno(game, s) {
  const p = game.player;
  p.playCast('cast', 0.36);
  const n = radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 6, (mon) => applyBurn(game, mon, 5), 'spell');
  SKILLFX.inferno(game, p, s.radius);
  game.audio.tone(90, 0.28, 'sawtooth', 0.12, -30);
  if (n) game.shake(0.3);
  return true;
}

function blizzard(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  const at = zoneAt(game, s, { frost: true, dps: s.dps });
  SKILLFX.blizzard(game, p, at, s.radius);
  game.audio.tone(600, 0.2, 'triangle', 0.08, -150);
  return true;
}

function stormCall(game, s) {
  const p = game.player;
  const foes = [];
  eachMonster(game, (mon) => {
    const d = Math.hypot(mon.x - p.pos.x, mon.z - p.pos.z);
    if (d <= s.range) foes.push([d, mon]);
  });
  if (!foes.length) {
    game.hud.toast('No target for the storm.');
    return false;
  }
  p.playCast('cast', 0.3);
  SKILLFX.skycall(game, p, 0x6fd8ff);
  foes.sort((a, b) => a[0] - b[0]);
  for (const [, mon] of foes.slice(0, 5)) {
    lightningArc(game, { x: mon.x + 0.6, y: mon.y + 10, z: mon.z - 0.4 }, { x: mon.x, y: mon.y + 0.8 + (mon.hover || 0), z: mon.z }, { width: 0.26 });
    game.strikeMonster(mon, scaleDmg(game, s.power, 'spell'), 0, 0, 2, false, 'spell');
    if (!mon.dead) mon.afflict('stun', 0.35);
  }
  game.audio.tone(700, 0.2, 'sawtooth', 0.11, 220);
  game.shake(0.22);
  return true;
}

function holyNova(game, s) {
  const p = game.player;
  p.playCast('heal', 0.38);
  radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 4, null, 'spell');
  holyHeal(game, s.heal);
  SKILLFX.holynova(game, p, s.radius);
  game.audio.tone(560, 0.2, 'sine', 0.1, 60);
  game.audio.tone(840, 0.16, 'sine', 0.06, 120);
  return true;
}

function hammerOfWrath(game, s) {
  const p = game.player;
  p.playCast('smite', 0.36);
  atRelease(game, p, looseAt(p, 'hammerofwrath'), () => {
    const mz = weaponMuzzle(p, 0.6, 1.3);
    game.spawnProjectile({ owner: 'player', kind: 'holybolt', skill: 'hammerofwrath', spell: true, x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 20, vz: mz.dz * 20, dmg: s.power, life: 1.1, r: 0.5 });
    SKILLFX.hammerthrow(game, p, true);
    game.audio.tone(200, 0.16, 'square', 0.1, -40);
    game.audio.tone(90, 0.18, 'sine', 0.09, -20);
  });
  // The wind-up: a rising hum as the arm goes back.
  game.audio.tone(180, 0.2, 'sine', 0.05, 260);
  return true;
}

function retribution(game, s) {
  const p = game.player;
  p.playCast('guard', 0.36);
  p.retribT = s.dur;
  p.retribPower = s.power;
  SKILLFX.retribution(game, p, s.dur);
  game.audio.tone(330, 0.2, 'sine', 0.09, 20);
  game.audio.tone(220, 0.24, 'sawtooth', 0.05, 60);
  return true;
}

/* --------------------- trainer skills added with the class trainers --------------------- */

/** A low, fast leap that stops on the first foe in the way: Leap's flight with Charge's stun and Fury. */
function charge(game, s) {
  const p = game.player;
  p.playCast('slam', 0.36);
  p.vy = 4.5;
  p.pos.y += 0.15;
  p.leapT = 0.38;
  p.leapArm = true;
  p.leapDir.copy(p.facing);
  p.leapPower = s.power;
  p.leapRadius = s.radius;
  p.leapStun = s.stun;
  p.leapFury = 20;
  SKILLFX.leapStart(game, p);
  game.audio.tone(240, 0.14, 'sawtooth', 0.09, 160);
  return true;
}

function rallyingCry(game, s) {
  const p = game.player;
  p.playCast('cast', 0.36);
  const before = p.hp;
  p.heal(Math.round(p.maxHp * (s.power || 25) / 100));
  const got = Math.round(p.hp - before);
  if (got > 0) game.hud.floatText(...game.screenOf(p.pos.x, p.pos.y + 2.2, p.pos.z), '+' + got, 'heal');
  p.fury = 100;
  SKILLFX.warcry(game, p, 3, 1.5);
  game.vfx.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0x9aff8a, r0: 0.3, r1: 3.2, life: 0.5, thick: 0.12, fill: 0.15 });
  game.audio.tone(130, 0.3, 'sawtooth', 0.13, 60);
  return true;
}

function multiShot(game, s) {
  const p = game.player;
  p.playCast('cast', 0.28);
  atRelease(game, p, looseAt(p, 'multishot'), () => {
    looseFan(game, p, 5, 0.2, { skill: 'multishot', speed: 22, dmg: s.power, life: 1.1 });
    SKILLFX.multishot(game, p);
    game.audio.tone(760, 0.1, 'triangle', 0.08, -260);
    game.audio.tone(540, 0.12, 'triangle', 0.06, -200);
  });
  game.audio.tone(240, 0.1, 'sine', 0.05, 280);
  return true;
}

/** A backward spring: Leap's flight turned around, with no landing blow. Foes left behind are slowed. */
function disengage(game, s) {
  const p = game.player;
  radiusHit(game, p.pos.x, p.pos.z, s.radius, 0, 0, (mon) => applySlow(game, mon, 3, 0.45));
  SKILLFX.disengage(game, p, s.radius);
  p.playCast('cast', 0.3);
  p.vy = 6;
  p.pos.y += 0.2;
  p.leapT = 0.36;
  p.leapArm = true;
  p.leapDir.set(-p.facing.x, 0, -p.facing.z);
  p.leapNoHit = true;
  game.audio.tone(520, 0.12, 'triangle', 0.08, 200);
  return true;
}

/** Step up to 6 units forward, stopping short of anything the hunter could not walk through. */
function blink(game, s) {
  const p = game.player;
  const x0 = p.pos.x;
  const z0 = p.pos.z;
  const y0 = p.pos.y;
  radiusHit(game, x0, z0, 2.6, 0, 0, (mon) => applySlow(game, mon, 3, 0.5));
  const fx = p.facing.x;
  const fz = p.facing.z;
  for (let i = 0; i < 24; i++) {
    const bx = p.pos.x;
    const bz = p.pos.z;
    p.moveBy(fx * 0.25, fz * 0.25);
    if (Math.hypot(p.pos.x - bx, p.pos.z - bz) < 0.05) break;
  }
  p.pos.y = Math.max(p.pos.y, game.world.heightAt(p.pos.x, p.pos.z));
  p.invuln = Math.max(p.invuln || 0, 0.3);
  p.playCast('cast', 0.2);
  SKILLFX.blink(game, p, x0, y0, z0);
  game.audio.tone(900, 0.1, 'sine', 0.08, 400);
  return true;
}

function arcaneMissiles(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  // Three jabs of the focus, one missile off each; they fan out and bend back onto the foe ahead.
  [-0.16, 0.16, 0].forEach((off, i) => {
    atRelease(game, p, 0.07 + i * 0.11, () => {
      const mz = spellMuzzle(p, 0.55, 1.15);
      const a = Math.atan2(mz.dx, mz.dz) + off;
      const sp = 19 + i * 1.5;
      game.spawnProjectile({
        owner: 'player', kind: 'bolt', skill: 'arcanemissiles', spell: true,
        x: mz.x, y: mz.y, z: mz.z, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, dmg: s.power, life: 0.95, r: 0.35, homing: 2.4,
      });
      SKILLFX.arcanemissile(game, p, i);
      game.audio.tone(980 + i * 140, 0.07, 'square', 0.06, -300);
    });
  });
  return true;
}

function blessingOfMight(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  p.mightT = s.dur;
  SKILLFX.blessingofmight(game, p);
  game.audio.tone(440, 0.2, 'sine', 0.09, 60);
  game.audio.tone(220, 0.3, 'sine', 0.07, 110);
  return true;
}

function hammerOfJustice(game, s) {
  const p = game.player;
  p.playCast('smite', 0.3);
  atRelease(game, p, looseAt(p, 'hammerofjustice'), () => {
    const mz = weaponMuzzle(p, 0.6, 1.3);
    game.spawnProjectile({ owner: 'player', kind: 'holybolt', skill: 'hammerofjustice', spell: true, stun: s.stun, x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 18, vz: mz.dz * 18, dmg: s.power, life: 1, r: 0.45 });
    SKILLFX.hammerthrow(game, p, false);
    game.audio.tone(260, 0.14, 'square', 0.09, -40);
  });
  return true;
}

/* ------------------------- capstones: the last skill of each path ------------------------- */

function titansGuard(game, s) {
  const p = game.player;
  p.playCast('slam', 0.4);
  const n = radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 8, (mon) => {
    if (!mon.dead) mon.afflict('stun', s.stun);
  });
  p.titanT = s.dur;
  SKILLFX.earthquake(game, p, s.radius);
  SKILLFX.ironcitadel(game, p, s.dur);
  game.audio.tone(80, 0.3, 'square', 0.13, -20);
  if (n) game.shake(0.3);
  return true;
}

function avatarOfRage(game, s) {
  const p = game.player;
  p.playCast('cast', 0.4);
  p.avatarT = s.dur;
  p.fury = 100;
  SKILLFX.bloodstorm(game, p, 2.6);
  game.vfx.glow(p.pos.x, p.pos.y + 1.2, p.pos.z, 0xff3a1a, 3.4, 0.6, { grow: 0.6 });
  game.audio.tone(70, 0.36, 'sawtooth', 0.14, 50);
  game.shake(0.24);
  return true;
}

function worldsplitter(game, s) {
  const p = game.player;
  p.playCast('slam', 0.5);
  p.vy = 11;
  p.pos.y += 0.3;
  p.leapT = 0.55;
  p.leapArm = true;
  p.leapDir.copy(p.facing);
  p.leapPower = s.power;
  p.leapRadius = s.radius;
  p.leapStun = s.stun;
  p.leapBig = true;
  SKILLFX.leapStart(game, p);
  game.audio.tone(200, 0.18, 'sawtooth', 0.1, 220);
  return true;
}

function wildHunt(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  const st = world(game);
  // Loyal Companion keeps every summoned pet out for 90 s, the Wild Hunt's pack included.
  const full = game.progress.hasSkill('loyalcompanion') ? 90 : 60;
  if (!st.wolf) summonWolf(game, full);
  else st.wolf.life = Math.max(st.wolf.life, full);
  st.wolf.frenzyT = s.dur;
  st.wolf.huntT = s.dur;
  st.wolf.bite = 0;
  const n = radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 4, (mon) => applySlow(game, mon, 3, 0.5), 'ranged');
  SKILLFX.callwolf(game, st.wolf.x, st.wolf.y, st.wolf.z);
  SKILLFX.howl(game, p, st.wolf, s.radius);
  SKILLFX.wildhunt(game, p, st.wolf, s.radius);
  game.audio.tone(240, 0.3, 'sawtooth', 0.12, -40);
  if (n) game.shake(0.16);
  return true;
}

function blightstorm(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  const at = zoneAt(game, s, { dps: s.dps, slow: s.slow, blight: true });
  SKILLFX.blightstorm(game, p, at, s.radius);
  radiusHit(game, at.x, at.z, s.radius, 0, 0, (mon) => applyPoison(game, mon, s.dur, s.dps));
  game.audio.tone(200, 0.24, 'sine', 0.1, -40);
  game.audio.tone(70, 0.4, 'sawtooth', 0.07, -20);
  return true;
}

/** Heartseeker always crits: the multiplier goes on here, since a shot that arrives as a crit is not rolled again. */
export const HEARTSEEKER_CRIT = 1.8;

function heartseeker(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  atRelease(game, p, looseAt(p, 'heartseeker'), () => {
    const mz = arrowMuzzle(p, 0.55, 1.25);
    game.spawnProjectile({ owner: 'player', kind: 'arrow', skill: 'heartseeker', x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * 36, vz: mz.dz * 36, dmg: Math.round(s.power * HEARTSEEKER_CRIT), crit: true, life: 1.6, r: 0.32, pierce: true });
    SKILLFX.heartseeker(game, p);
    game.audio.tone(1200, 0.1, 'triangle', 0.11, -600);
    game.audio.tone(90, 0.2, 'sine', 0.1, -30);
    game.shake(0.12);
  });
  // The long draw: a rising creak under the hand.
  game.audio.tone(160, 0.3, 'sine', 0.06, 380);
  return true;
}

function cataclysm(game, s) {
  const p = game.player;
  p.playCast('cast', 0.4);
  const foes = [];
  eachMonster(game, (mon) => {
    const d = Math.hypot(mon.x - p.pos.x, mon.z - p.pos.z);
    if (d <= s.range) foes.push([d, mon]);
  });
  foes.sort((a, b) => a[0] - b[0]);
  const f = p.facing;
  for (let i = 0; i < 5; i++) {
    const prey = foes[i]?.[1];
    const ang = Math.atan2(f.x, f.z) + (i - 2) * 0.5;
    const tx = prey ? prey.x : p.pos.x + Math.sin(ang) * (5 + (i % 2) * 2);
    const tz = prey ? prey.z : p.pos.z + Math.cos(ang) * (5 + (i % 2) * 2);
    setTimeout(() => {
      if (!game.player || game.player.dead) return;
      summonMeteor(game, tx, tz, () => {
        radiusHit(game, tx, tz, s.radius, s.power, 6, (mon) => applyBurn(game, mon, 5), 'spell');
        game.shake(0.3);
        game.audio.tone(60, 0.26, 'sawtooth', 0.12, -20);
      });
    }, i * 160);
  }
  SKILLFX.skycall(game, p, 0xff7a1a, 0xfff0b0);
  game.vfx.glow(p.pos.x, p.pos.y + 2.4, p.pos.z, 0xff7a1a, 4, 0.5, { grow: 0.7 });
  game.audio.tone(140, 0.3, 'sawtooth', 0.12, -60);
  return true;
}

function absoluteZero(game, s) {
  const p = game.player;
  p.playCast('cast', 0.4);
  const n = radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 3, (mon) => {
    if (mon.dead) return;
    applySlow(game, mon, s.dur + 3, 0.4);
    mon.afflict('stun', s.dur);
  }, 'spell');
  SKILLFX.absolutezero(game, p, s.radius);
  game.audio.tone(820, 0.3, 'triangle', 0.1, -400);
  if (n) game.shake(0.22);
  return true;
}

function tempest(game, s) {
  const p = game.player;
  const foes = [];
  eachMonster(game, (mon) => {
    const d = Math.hypot(mon.x - p.pos.x, mon.z - p.pos.z);
    if (d <= s.range) foes.push([d, mon]);
  });
  if (!foes.length) {
    game.hud.toast('No target for the storm.');
    return false;
  }
  p.playCast('cast', 0.36);
  SKILLFX.skycall(game, p, 0x6fd8ff);
  SKILLFX.thunderclap(game, p, 2.2);
  foes.sort((a, b) => a[0] - b[0]);
  const struck = foes.slice(0, 8).map(([, m]) => m);
  for (const mon of struck) {
    lightningArc(game, { x: mon.x + 0.6, y: mon.y + 11, z: mon.z - 0.4 }, { x: mon.x, y: mon.y + 0.8 + (mon.hover || 0), z: mon.z }, { width: 0.3 });
    game.strikeMonster(mon, scaleDmg(game, s.power, 'spell'), 0, 0, 2, false, 'spell');
    if (!mon.dead) mon.afflict('stun', 0.5);
  }
  // Then the storm leaps once more between the foes it struck.
  const half = scaleDmg(game, Math.round(s.power * 0.5), 'spell');
  for (let i = 0; i < struck.length; i++) {
    const a = struck[i];
    const b = struck[(i + 1) % struck.length];
    if (!b || b === a || b.dead) continue;
    lightningArc(game, { x: a.x, y: a.y + 1, z: a.z }, { x: b.x, y: b.y + 1, z: b.z });
    game.strikeMonster(b, half, 0.2, 1, 1, false, 'spell');
  }
  game.audio.tone(720, 0.26, 'sawtooth', 0.12, 260);
  game.shake(0.28);
  return true;
}

function divineAscension(game, s) {
  const p = game.player;
  p.playCast('heal', 0.42);
  const before = p.hp;
  p.heal(Math.round(p.maxHp * (s.heal || 50) / 100));
  const got = Math.round(p.hp - before);
  if (got > 0) game.hud.floatText(...game.screenOf(p.pos.x, p.pos.y + 2.2, p.pos.z), '+' + got, 'gold');
  radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 5, null, 'spell');
  p.ascendT = s.dur;
  SKILLFX.divineascension(game, p, s.radius);
  game.audio.tone(620, 0.3, 'sine', 0.11, 80);
  return true;
}

function lightbringer(game, s) {
  const p = game.player;
  p.playCast('smite', 0.42);
  // The verdict falls at the end of the rising turn.
  atRelease(game, p, looseAt(p, 'lightbringer'), () => {
    const f = p.facing;
    let n = 0;
    eachMonster(game, (mon) => {
      const dx = mon.x - p.pos.x;
      const dz = mon.z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > s.reach + (mon.radius || 0.5)) return;
      const dot = (dx * f.x + dz * f.z) / (dist || 1);
      if (dist > 0.45 && dot < s.dot) return;
      const low = mon.hp < mon.maxHp * 0.35;
      game.strikeMonster(mon, scaleDmg(game, low ? s.power * 2 : s.power, 'spell'), f.x, f.z, s.knock, low, 'spell');
      n++;
    });
    SKILLFX.lightbringer(game, p, s.reach);
    game.audio.tone(200, 0.24, 'square', 0.12, -30);
    game.audio.tone(70, 0.3, 'sine', 0.1, -10);
    game.shake(n ? 0.3 : 0.12);
  });
  game.audio.tone(260, 0.28, 'sine', 0.06, 320);
  return true;
}

function guardianOfLight(game, s) {
  const p = game.player;
  p.playCast('guard', 0.42);
  p.guardianT = s.dur;
  p.guardianPower = s.power;
  SKILLFX.guardianoflight(game, p, s.dur);
  game.audio.tone(300, 0.3, 'sine', 0.1, 30);
  return true;
}

/* ------------------------------ rogue ------------------------------ */

const behindOf = (p, mon) => isBehind(mon.x, mon.z, mon.yaw, p.pos.x, p.pos.z);
const r2 = (v) => Math.round(v * 100) / 100;

/**
 * A Rogue's melee blow on one foe (Game.strikeMonster asks for every melee hit): doubled into its back, out of
 * hiding, or onto the hunter's Death Mark, with the class's passives on top (src/systems/rogue.js). A blow from
 * hiding gives the hunter away once this frame's blows have landed. Returns the damage and whether it is a critical.
 */
export function rogueStrike(game, m, dmg, crit) {
  const p = game.player;
  const pr = game.progress;
  if (!p || pr?.classId !== 'rogue' || !backstabWeapon(wtypeOf(rogueWeapon(game)))) return { dmg, crit };
  const hidden = isHidden(p);
  const blow = rogueBlow({
    behind: behindOf(p, m),
    hidden,
    opening: p.stealthT > 0 && !p.openerUsed,
    marked: !!p.deathMark && p.deathMark.mon === m,
    has: (id) => pr.hasSkill(id),
    foe: { stunned: m.stun > 0, slowed: m.slowT > 0, low: m.hp < m.maxHp * 0.35 },
  });
  let out = (Number(dmg) || 1) * blow.mult;
  if (hidden && p.sureCrit && !crit) {
    out *= SURE_CRIT_MULT;
    crit = true;
  }
  if (blow.opener) p.stamina = Math.min(p.maxStamina, p.stamina + 10);
  if (p.stealthT > 0) {
    // The first blow of this stealth is spent, and the hunter is seen once this frame's blows have landed.
    p.openerUsed = true;
    p.stealthBreak = true;
  }
  if (blow.backstab) {
    const y = m.y + (m.hover || 0) + 1;
    SKILLFX.stab(game, p, m);
    game.mmo?.sendHunterFx?.({ k: 'stab', ...(m.serverId ? { m: String(m.serverId) } : {}), p: [r2(m.x), r2(y), r2(m.z)] });
    game.hud?.floatText?.(...game.screenOf(m.x, y + 1.1, m.z), 'Backstab', 'crit');
  }
  return { dmg: Math.max(1, Math.round(out)), crit };
}

/** Out of sight for `dur` seconds: nothing sees the hunter, and the next blow comes from hiding. */
function hide(p, dur) {
  p.stealthT = Math.max(p.stealthT || 0, dur);
  p.stealthBreak = false;
  p.openerUsed = false;
  p.revealT = 0;
}

/** One blow of a blade skill at each foe in front: `shape(mon)` gives that foe's { power, crit }. */
function bladeHit(game, s, shape, after) {
  const p = game.player;
  const f = p.facing;
  let n = 0;
  eachMonster(game, (mon) => {
    const dx = mon.x - p.pos.x;
    const dz = mon.z - p.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > s.reach + (mon.radius || 0.5)) return;
    const dot = (dx * f.x + dz * f.z) / (dist || 1);
    if (dist > 0.45 && dot < s.dot) return;
    const { power, crit = false } = shape(mon);
    game.strikeMonster(mon, scaleDmg(game, power, 'melee'), f.x, f.z, s.knock ?? 3, crit, 'melee');
    if (after) after(mon);
    n++;
  });
  return n;
}

function stealth(game, s) {
  const p = game.player;
  // A foe's blow still ringing: there is no slipping away under its nose. Gouge, Kidney Shot or Vanish first.
  if (p.attackedBy && p.attackedBy.t > 6 - STEALTH_CALM) {
    game.hud.toast('Too close to a blow. Break away first.');
    return false;
  }
  p.playCast('cast', 0.22);
  hide(p, s.dur + (game.progress.hasSkill('shadowcloak') ? 3 : 0));
  SKILLFX.stealth(game, p);
  game.audio.tone(300, 0.18, 'sine', 0.06, -180);
  return true;
}

function sinisterStrike(game, s) {
  const p = game.player;
  p.playCast('bash', 0.26);
  const n = bladeHit(game, s, () => ({ power: s.power }));
  SKILLFX.sinisterstrike(game, p, n, s.reach);
  game.audio.tone(n ? 520 : 420, 0.08, 'triangle', 0.09, -260);
  if (n) game.shake(0.1);
  return true;
}

function gouge(game, s) {
  const p = game.player;
  p.playCast('bash', 0.28);
  const n = bladeHit(game, s, () => ({ power: s.power }), (mon) => {
    if (!mon.dead) mon.afflict('stun', s.stun);
  });
  SKILLFX.gouge(game, p, n, s.reach);
  game.audio.tone(n ? 240 : 300, 0.1, 'square', 0.08, -90);
  if (n) game.shake(0.12);
  return true;
}

function ambush(game, s) {
  const p = game.player;
  p.playCast('bash', 0.34);
  const base = s.power + (game.progress.hasSkill('sealfate') ? 6 : 0);
  const hidden = isHidden(p);
  let prime = false;
  const n = bladeHit(game, s, (mon) => {
    const on = hidden || behindOf(p, mon);
    prime ||= on;
    return { power: on ? Math.round(base * 1.5) : base, crit: on };
  });
  SKILLFX.ambush(game, p, prime, n);
  game.audio.tone(150, 0.14, 'sawtooth', 0.1, -70);
  if (n) game.shake(prime ? 0.24 : 0.14);
  return true;
}

function evasion(game, s) {
  const p = game.player;
  p.playCast('cast', 0.24);
  p.evasionT = s.dur;
  SKILLFX.evasion(game, p, s.dur);
  game.audio.tone(700, 0.1, 'triangle', 0.07, 260);
  return true;
}

function kidneyShot(game, s) {
  const p = game.player;
  p.playCast('bash', 0.3);
  const n = bladeHit(game, s, () => ({ power: s.power }), (mon) => {
    if (!mon.dead) mon.afflict('stun', s.stun);
  });
  SKILLFX.gouge(game, p, n, s.reach, true);
  game.audio.tone(n ? 130 : 200, 0.14, 'square', 0.1, -50);
  if (n) game.shake(0.18);
  return true;
}

/** Where a hunter stepping behind `mon` comes out: a stride off its back. */
function backOf(mon) {
  const off = (mon.radius || 0.5) + 1.05;
  return { x: mon.x - Math.sin(mon.yaw || 0) * off, z: mon.z - Math.cos(mon.yaw || 0) * off };
}

/**
 * Walk the hunter toward a spot as their own feet could: up slopes a step at a time, never through a wall or up a
 * cliff. Returns how far short of it they stopped.
 */
function walkTo(game, x, z) {
  const p = game.player;
  for (let i = 0; i < 80; i++) {
    const dx = x - p.pos.x;
    const dz = z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) break;
    const bx = p.pos.x;
    const bz = p.pos.z;
    const step = Math.min(0.25, d);
    p.moveBy((dx / d) * step, (dz / d) * step);
    p.pos.y = game.world.heightAt(p.pos.x, p.pos.z);
    if (Math.hypot(p.pos.x - bx, p.pos.z - bz) < 0.04) break;
  }
  return Math.hypot(x - p.pos.x, z - p.pos.z);
}

/** How far to the side a step swings to get round a tree or a rock in its way, the shortest first. */
const STEP_ROUND = [1, -1, 2, -2, 3.2, -3.2];

/**
 * Step to the back of `mon` and turn to face it: straight there, or round whatever stands between (a tree, a rock),
 * but never where the hunter could not have walked. Returns where the step began and where it came out, or null,
 * with the hunter left where they stood, when nothing brings them within a blade's reach of it (a foe up a cliff).
 * On another hunter's stand-in the figure is moved by its own poses, so only the two places are worked out.
 */
function stepBehind(game, mon) {
  const p = game.player;
  const from = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
  const to = backOf(mon);
  if (p.remote) return { from, to: { x: to.x, y: game.world.heightAt(to.x, to.z), z: to.z } };
  const here = () => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z });
  const stand = (at) => {
    p.pos.x = at.x;
    p.pos.y = at.y;
    p.pos.z = at.z;
  };
  let left = walkTo(game, to.x, to.z);
  let best = here();
  if (left > 0.5) {
    const stuck = best;
    const d = Math.hypot(to.x - stuck.x, to.z - stuck.z);
    const sx = (to.z - stuck.z) / d;
    const sz = -(to.x - stuck.x) / d;
    for (const side of STEP_ROUND) {
      stand(stuck);
      walkTo(game, stuck.x + sx * side, stuck.z + sz * side);
      const rest = walkTo(game, to.x, to.z);
      if (rest < left - 0.05) {
        left = rest;
        best = here();
      }
      if (left <= 0.5) break;
    }
  }
  const reach = (mon.radius || 0.5) + 2.1;
  if (Math.hypot(best.x - mon.x, best.z - mon.z) > reach || Math.abs(best.y - game.world.heightAt(mon.x, mon.z)) > 1.6) {
    stand(from);
    game.hud.toast('No way to reach it.');
    return null;
  }
  stand(best);
  p.yaw = Math.atan2(mon.x - p.pos.x, mon.z - p.pos.z);
  p.invuln = Math.max(p.invuln || 0, 0.3);
  // World 1 measures the blow that follows from where the hunter stands now, so it is told at once.
  game.mmo?.sendStep?.();
  return { from, to: here() };
}

function shadowstep(game, s) {
  const p = game.player;
  const mon = nearest(game, p.pos.x, p.pos.z, s.range);
  if (!mon) {
    game.hud.toast('No foe near enough.');
    return false;
  }
  const step = stepBehind(game, mon);
  if (!step) return false;
  const { from, to } = step;
  p.playCast('cast', 0.2);
  SKILLFX.shadowstep(game, p, from, to);
  game.audio.tone(240, 0.12, 'sine', 0.08, 420);
  return true;
}

function fanOfKnives(game, s) {
  const p = game.player;
  p.playCast('spin', 0.34);
  const n = radiusHit(game, p.pos.x, p.pos.z, s.radius, s.power, 2);
  SKILLFX.fanofknives(game, p, s.radius);
  game.audio.tone(880, 0.1, 'triangle', 0.08, -500);
  if (n) game.shake(0.14);
  return true;
}

function cripplingPoison(game, s) {
  const p = game.player;
  p.playCast('cast', 0.3);
  p.cripT = s.dur;
  p.cripDps = s.dps;
  p.cripSlow = s.slow;
  SKILLFX.cripplingpoison(game, p, s.dur);
  game.audio.tone(280, 0.16, 'sine', 0.07, -60);
  return true;
}

function sprint(game, s) {
  const p = game.player;
  p.playCast('cast', 0.2);
  p.sprintT = s.dur + (game.progress.hasSkill('acrobat') ? 3 : 0);
  SKILLFX.sprint(game, p, p.sprintT);
  game.audio.tone(460, 0.12, 'triangle', 0.08, 300);
  return true;
}

function eviscerate(game, s) {
  const p = game.player;
  p.playCast('bash', 0.36);
  const base = s.power + (game.progress.hasSkill('sealfate') ? 6 : 0);
  let prime = false;
  const n = bladeHit(game, s, (mon) => {
    const on = mon.stun > 0 || mon.hp < mon.maxHp * 0.35;
    prime ||= on;
    return { power: on ? Math.round(base * 1.8) : base, crit: on };
  });
  SKILLFX.eviscerate(game, p, prime, n);
  game.audio.tone(120, 0.16, 'sawtooth', 0.11, -60);
  if (n) game.shake(prime ? 0.26 : 0.16);
  return true;
}

function smokeBomb(game, s) {
  const p = game.player;
  p.playCast('slam', 0.3);
  const x = p.pos.x;
  const z = p.pos.z;
  const y = game.world.heightAt(x, z);
  const st = world(game);
  st.clouds.push({ x, z, y, r: s.radius, t: s.dur, acc: 0.45, smoke: true, slow: s.slow });
  if (st.clouds.length > 3) dropCloud(game, st.clouds.shift());
  p.revealT = 0;
  SKILLFX.smokebomb(game, p, s.radius);
  game.audio.tone(90, 0.22, 'sawtooth', 0.09, -30);
  return true;
}

function bladeFlurry(game, s) {
  const p = game.player;
  p.playCast('cast', 0.28);
  p.flurryT = s.dur;
  SKILLFX.bladeflurry(game, p, s.dur);
  game.audio.tone(620, 0.12, 'square', 0.07, 200);
  return true;
}

function vanish(game, s) {
  const p = game.player;
  p.playCast('cast', 0.2);
  hide(p, s.dur);
  p.sureCrit = true;
  p.attackedBy = null;
  SKILLFX.vanish(game, p);
  game.audio.tone(200, 0.2, 'sine', 0.08, -150);
  return true;
}

function deathMark(game, s) {
  const p = game.player;
  const mon = nearest(game, p.pos.x, p.pos.z, s.range);
  if (!mon) {
    game.hud.toast('No foe near enough.');
    return false;
  }
  const step = stepBehind(game, mon);
  if (!step) return false;
  const { from, to } = step;
  p.playCast('bash', 0.34);
  // The mark is on before the blade lands: this blow is already a backstab, and the foe takes more from now on.
  p.deathMark = { mon, t: s.dur };
  mon.afflict('mark', s.dur, s.amp);
  const dx = mon.x - to.x;
  const dz = mon.z - to.z;
  const d = Math.hypot(dx, dz) || 1;
  game.strikeMonster(mon, scaleDmg(game, s.power, 'melee'), dx / d, dz / d, 4, true, 'melee');
  SKILLFX.deathmark(game, p, mon, from, to);
  game.hud.floatText(...game.screenOf(mon.x, mon.y + 2.2, mon.z), 'Marked for death', 'crit');
  game.audio.tone(96, 0.3, 'sawtooth', 0.12, -40);
  game.shake(0.26);
  return true;
}

function thousandCuts(game, s) {
  const p = game.player;
  p.playCast('spin', 0.4);
  p.blurT = s.dur;
  world(game).cuts = { t: s.dur, acc: 0.3, power: s.power, radius: s.radius };
  SKILLFX.thousandcuts(game, p, s.radius, s.dur);
  game.audio.tone(760, 0.2, 'triangle', 0.09, 300);
  return true;
}

function shadowDance(game, s) {
  const p = game.player;
  p.playCast('cast', 0.34);
  p.danceT = s.dur;
  p.revealT = 0;
  SKILLFX.shadowdance(game, p, s.dur);
  game.audio.tone(150, 0.3, 'sine', 0.1, 120);
  return true;
}

/** A Thousand Cuts while it lasts: a cut at everything near, a little over three times a second. */
function tickCuts(game, st, dt) {
  const c = st.cuts;
  const p = game.player;
  c.t -= dt;
  c.acc += dt;
  if (c.t <= 0 || p.dead) {
    st.cuts = null;
    return;
  }
  if (c.acc >= 0.3) {
    c.acc = 0;
    const n = radiusHit(game, p.pos.x, p.pos.z, c.radius, c.power, 1);
    SKILLFX.thousandcutsTick(game, p, c.radius);
    if (n) game.audio.tone(900, 0.05, 'triangle', 0.05, -300);
  }
}

/** A Smoke Bomb's smoke, as World 1's clock rolls it: the same billows on every screen. */
function smokeFx(game, c) {
  const v = game.vfx;
  D.each(zoneEvents(c, 'smoke', 16, v.density), () => {
    const a = D.roll() * Math.PI * 2;
    const d = Math.sqrt(D.roll()) * c.r;
    v.plume(c.x + Math.cos(a) * d, c.y + 0.15, c.z + Math.sin(a) * d, { color: [0x2a2630, 0x3a3444, 0x4c4658], count: 1, spread: 0.3, out: 0.3, up: 0.5, size: 0.9, grow: 1.6, life: 1.5, alpha: 0.6, lift: 0.25, drag: 1.4, curl: 0.5 });
  });
  if (zoneEvents(c, 'ring', 2).length) v.ring(c.x, c.y + 0.08, c.z, { color: 0x6a5a8c, r0: c.r * 0.92, r1: c.r, life: 0.5, thick: 0.07 });
}

export function applyPoison(game, mon, time, dps) {
  if (!mon || mon.dead) return;
  const mods = skillMods(game);
  const lasts = time + (mods.poisonTime || 0);
  mon.afflict('poison', lasts, dps + (mods.poisonBonus || 0));
  // Paralytic Toxin's slow lasts as long as the poison, Concentrated Venom's extra seconds included.
  if (game.progress.hasSkill('paralytic')) mon.afflict('slow', lasts, 0.5);
}

export function applyBurn(game, mon, time) {
  if (!mon || mon.dead) return;
  mon.afflict('burn', time, skillMods(game).burnDps || 3);
}

export function applySlow(game, mon, time, mul) {
  if (!mon || mon.dead) return;
  const mods = skillMods(game);
  mon.afflict('slow', Math.max(time, mods.slowTime || time), Math.min(mul, mods.slowMul ?? mul));
}

function consumeAim(game, base) {
  const p = game.player;
  const mods = skillMods(game);
  if (mods.deadeye && p.stillT > mods.deadeyeTime) {
    p.stillT = 0;
    game.hud.floatText(...game.screenOf(p.pos.x, p.pos.y + 2.3, p.pos.z), 'Aimed', 'crit');
    return { dmg: Math.round(base * 1.8), crit: true };
  }
  return { dmg: base, crit: false };
}

export function skillOnHit(game, proj, mon) {
  if (!mon || mon.dead) return;
  const id = proj.skill;
  if (id === 'poisonvolley') applyPoison(game, mon, 4, 4);
  if (id === 'plaguearrow') applyPoison(game, mon, 6, 8);
  if (id === 'fireball' || id === 'meteor') applyBurn(game, mon, 4);
  if (id === 'frostbolt') applySlow(game, mon, 3.5, 0.55);
  if (id === 'snipe') mon.afflict('mark', 6, game.progress.hasSkill('killshot') ? 0.7 : 0.4);
  if (id === 'smite') {
    const share = game.progress.hasSkill('beacon') ? 0.45 : 0.22;
    holyHeal(game, Math.max(2, Math.round((proj.dmg || 8) * share)), false);
  }
  if (id === 'hammerofwrath' && !mon.dead && mon.hp < mon.maxHp * 0.35) {
    game.strikeMonster(mon, scaleDmg(game, Math.round((proj.dmg || 18) * 1.2), 'spell'), 0, 0, 4, true, 'spell');
    game.hud.floatText(...game.screenOf(mon.x, mon.y + 2, mon.z), 'Wrath!', 'crit');
  }
  if (id === 'hammerofjustice' && !mon.dead) mon.afflict('stun', proj.stun || 2);
  if (id === 'heartseeker' && !mon.dead) mon.afflict('mark', 6, game.progress.hasSkill('killshot') ? 0.7 : 0.5);
  if (id === 'avengershield' && !mon.dead) mon.afflict('stun', game.progress.hasSkill('sanctuary') ? 1.7 : 1.15);
  const mods = skillMods(game);
  if (proj.spell && mods.burn) applyBurn(game, mon, 4);
  if (proj.spell && mods.slow) applySlow(game, mon, 3, 0.6);
  if (!proj.spell && mods.poison && (proj.kind === 'arrow' || proj.kind === 'stone' || proj.kind === 'crescent' || proj.kind === 'gloom')) {
    applyPoison(game, mon, 4, 4);
  }
  if (proj.spell && mods.chain && !proj.chained && Math.random() < mods.chain) {
    proj.chained = true;
    const bonus = game.progress.hasSkill('overcharge') ? 3 : 0;
    jumpLightning(game, mon, scaleDmg(game, Math.max(1, Math.round((proj.dmg || 6) * 0.5)) + bonus, 'spell'));
  }
  if (proj.splash && !proj.splashed) {
    proj.splashed = true;
    explode(game, proj);
  }
}

export function noteProjectileEnd(game, proj) {
  if (proj.cosmetic || proj.owner === 'remote') {
    // Another hunter's shot: show the blast, hurt nothing.
    if (proj.splash && !proj.splashed) {
      proj.splashed = true;
      const m = proj.mesh.position;
      fireExplosion(game, m.x, m.y, m.z, proj.radius || 2.2);
    }
    return;
  }
  if (proj.splash && !proj.splashed) {
    proj.splashed = true;
    explode(game, proj);
  }
}

function explode(game, proj) {
  const m = proj.mesh.position;
  const r = proj.radius || 2.2;
  fireExplosion(game, m.x, m.y, m.z, r);
  game.shake(0.14);
  eachMonster(game, (mon) => {
    if (proj.hit && proj.hit.has(mon)) return;
    const dx = mon.x - m.x;
    const dz = mon.z - m.z;
    const dist = Math.hypot(dx, dz);
    if (dist > r + (mon.radius || 0.4) * 0.3) return;
    game.strikeMonster(mon, scaleDmg(game, proj.splash || 8, 'spell'), dx / (dist || 1), dz / (dist || 1), 5, false, 'spell');
    if (!mon.dead && (proj.skill === 'fireball' || proj.skill === 'meteor')) applyBurn(game, mon, 4);
  });
}

function jumpLightning(game, from, dmg) {
  const next = nearest(game, from.x, from.z, 5, new Set([from]));
  if (!next) return;
  const a = { x: from.x, y: from.y + 1, z: from.z };
  const b = { x: next.x, y: next.y + 1, z: next.z };
  lightningArc(game, a, b);
  // Every screen nearby draws the same jump (src/net/hunterFx.js 'arc').
  const r2 = (v) => Math.round(v * 100) / 100;
  game.mmo?.sendHunterFx?.({ k: 'arc', p: [r2(a.x), r2(a.y), r2(a.z)], q: [r2(b.x), r2(b.y), r2(b.z)] });
  game.strikeMonster(next, dmg, 0.2, 1, 2, false, 'spell');
  const mods = skillMods(game);
  if (!next.dead && mods.burn) applyBurn(game, next, 4);
}

function summonWolf(game, dur, kind = petDef(game).id) {
  const st = world(game);
  if (st.wolf) {
    st.wolf.life = dur;
    return;
  }
  // Every pet wears the stable's detailed model; the old simple wolf stays as a fallback.
  let model = null;
  try {
    model = buildPetModel(kind, { scale: 1.12 });
  } catch {
    model = null;
  }
  const mesh = model ? model.root : buildWolf();
  game.scene.add(mesh);
  const p = game.player;
  st.wolf = {
    kind,
    model,
    mesh,
    x: p.pos.x + 1.2,
    z: p.pos.z,
    y: p.pos.y,
    yaw: p.yaw,
    bite: 0.35,
    life: dur,
    lunge: 0,
    legs: mesh.userData.legs,
    parts: mesh.userData,
    vx: 0,
    vz: 0,
    gait: 0,
    vyaw: p.yaw,
    pitch: 0,
    ay: 0,
  };
  // Another hunter's pet (a looks-only stand-in game, src/net/remoteFx.js) never runs its own AI: it waits, unseen,
  // for its owner's pose (posePet), so it is only ever drawn where its owner's screen draws it.
  if (p.remote) {
    st.wolf.puppet = true;
    mesh.visible = false;
  }
}

/**
 * The pet as this screen draws it, for other screens: [kind, x, y, z, yaw, speed, attack, pouncing, bites, pounces,
 * stride] (stride: where its legs are in their cycle, radians).
 */
export function sharePet(game) {
  const w = game?.skillState?.wolf;
  if (!w || w.puppet || !Number.isFinite(w.x)) return null;
  return [w.kind, w.x, w.y, w.z, w.yaw, w.spd || 0, w.atk || 0, w.pounce ? 1 : 0, w.bites || 0, w.pounces || 0, w.legPh || 0];
}

/** The monster a pet's bite or pounce landed on, as another screen finds it: the nearest one just ahead of the pet. */
function preyAhead(game, w, reach) {
  const fx = Math.sin(w.yaw);
  const fz = Math.cos(w.yaw);
  let best = null;
  let bd = Infinity;
  for (const m of game.monsters || []) {
    if (!m || m.dead) continue;
    const d = Math.hypot(m.x - w.x, m.z - w.z);
    if (d > reach + (m.radius || 0.4) + 0.6 || ((m.x - w.x) * fx + (m.z - w.z) * fz) < -0.2) continue;
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return best || { x: w.x + fx * reach, y: w.y, z: w.z + fz * reach };
}

/** A pet's bite landing. */
function biteFx(game, prey) {
  game.fx.burst(prey.x, prey.y + 0.6, prey.z, [0xfff2c0, 0xc9967a], 4, 2, 0.06, 0.25);
}

/** A pounce coming down on its prey. */
function pounceFx(game, w, prey) {
  const color = PET_FX[w.kind].ring;
  game.vfx.ring(prey.x, prey.y + 0.1, prey.z, { color, r0: 0.3, r1: 1.8, life: 0.35, thick: 0.14 });
  game.fx.burst(prey.x, prey.y + 0.8, prey.z, [color, 0xfff2c0, 0xffffff], 12, 3.5, 0.08, 0.4);
}

/**
 * Another hunter's pet, drawn from its owner's pose (sharePet, carried by their act): the same model and the same
 * animation code, put exactly where the owner's screen has it, biting and pouncing when it does. Null sends it home.
 */
export function posePet(game, pose, dt) {
  const st = world(game);
  let w = st.wolf;
  if (!pose || !PETS[pose[0]]) {
    // A pet just called by a cast waits a moment for the first pose before it is sent home.
    if (w && (w.posed || (w.wait = (w.wait || 0) + dt) > 0.8)) dropWolf(game);
    return;
  }
  const [kind, x, y, z, yaw, spd, atk, pouncing, bites, pounces, stride] = pose;
  if (w && w.kind !== kind) {
    const swapped = w.posed;
    dropWolf(game);
    w = null;
    if (swapped) SKILLFX.callwolf(game, x, y, z);
  }
  if (!w) {
    summonWolf(game, 1e9, kind);
    w = st.wolf;
    if (!w) return;
  }
  w.puppet = true;
  w.life = 1e9;
  if (!w.posed) {
    w.posed = true;
    w.bites = bites;
    w.pounces = pounces;
    w.mesh.visible = true;
  }
  w.x = x;
  w.y = y;
  w.z = z;
  w.yaw = yaw;
  w.pounce = pouncing ? w.pounce || { t: 0 } : null;
  // A short bite can fit between two snapshots. Use the event counter to
  // recover its recoil once, without replaying damage or changing the wire pose.
  if (bites !== w.bites || pounces !== w.pounces) w.recoil = 1;
  if (bites !== w.bites) {
    w.bites = bites;
    biteFx(game, preyAhead(game, w, 1.45));
  }
  if (pounces !== w.pounces) {
    w.pounces = pounces;
    w.landing = 1;
    pounceFx(game, w, preyAhead(game, w, 1.3));
  }
  if (w.pounce) pounceTrail(game, w);
  w.atk = atk;
  // Its legs where its owner's screen has them (an older owner's screen does not tell: its own stride then).
  if (Number.isFinite(stride)) w.legPh = stride;
  else w.legPh = petStride(w.legPh, w.model?.kind || kind, Math.min(1.6, spd / 6), dt);
  // The simple wolf's jaw reads the bite clock: put it where the attack pose is.
  w.bite = atk > 0.05 ? 0.22 * (1 - atk) : 1;
  animateWolf(game, w, spd, dt);
}

function buildWolf() {
  const g = new THREE.Group();
  const fur = new THREE.MeshToonMaterial({ color: 0x8d929c });
  const light = new THREE.MeshToonMaterial({ color: 0xc4c8d0 });
  const dark = new THREE.MeshToonMaterial({ color: 0x2e323a });
  const cloth = new THREE.MeshToonMaterial({ color: 0x2f7f5a });
  const eye = new THREE.MeshBasicMaterial({ color: 0xffd25a });
  const bodyG = new THREE.Group();
  bodyG.position.y = 0.5;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.84), fur);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.34), fur);
  chest.position.set(0, 0.02, 0.26);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.6), light);
  belly.position.set(0, -0.15, 0.0);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.16), cloth);
  band.position.set(0, 0.02, 0.1);
  bodyG.add(body, chest, belly, band);

  const headG = new THREE.Group();
  headG.position.set(0, 0.1, 0.46);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), fur);
  head.position.set(0, 0.05, 0.1);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.22), light);
  snout.position.set(0, -0.01, 0.34);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), dark);
  nose.position.set(0, 0.02, 0.46);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.06, 0.28);
  const jawM = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.2), dark);
  jawM.position.z = 0.1;
  jaw.add(jawM);
  const earGeo = new THREE.BoxGeometry(0.08, 0.17, 0.07);
  const earL = new THREE.Mesh(earGeo, dark);
  earL.position.set(0.1, 0.22, 0.04);
  const earR = new THREE.Mesh(earGeo, dark);
  earR.position.set(-0.1, 0.22, 0.04);
  const eyeGeo = new THREE.BoxGeometry(0.05, 0.04, 0.03);
  const eyeL = new THREE.Mesh(eyeGeo, eye);
  eyeL.position.set(0.09, 0.1, 0.26);
  const eyeR = new THREE.Mesh(eyeGeo, eye);
  eyeR.position.set(-0.09, 0.1, 0.26);
  headG.add(head, snout, nose, jaw, earL, earR, eyeL, eyeR);
  bodyG.add(headG);

  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.42);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.22), dark);
  t1.position.z = -0.1;
  const t2G = new THREE.Group();
  t2G.position.z = -0.2;
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.2), light);
  t2.position.z = -0.1;
  t2G.add(t2);
  tail.add(t1, t2G);
  tail.rotation.x = -0.5;
  bodyG.add(tail);
  g.add(bodyG);

  const legGeo = new THREE.BoxGeometry(0.1, 0.17, 0.1);
  const lowGeo = new THREE.BoxGeometry(0.085, 0.17, 0.085);
  const legs = [];
  for (const [x, z] of [
    [0.12, 0.28],
    [-0.12, 0.28],
    [0.12, -0.28],
    [-0.12, -0.28],
  ]) {
    const hipG = new THREE.Group();
    hipG.position.set(x, 0.34, z);
    const up = new THREE.Mesh(legGeo, fur);
    up.position.y = -0.085;
    const kneeG = new THREE.Group();
    kneeG.position.y = -0.17;
    const low = new THREE.Mesh(lowGeo, dark);
    low.position.y = -0.085;
    kneeG.add(low);
    hipG.add(up, kneeG);
    g.add(hipG);
    legs.push({ hip: hipG, knee: kneeG });
  }
  g.userData = { legs, bodyG, headG, jaw, tail, tail2: t2G, earL, earR };
  return g;
}

function dropWolf(game) {
  const st = world(game);
  const w = st.wolf;
  if (!w) return;
  st.wolf = null;
  game.scene.remove(w.mesh);
  w.fx?.dispose();
  // Pet models share cached geometry and one material per kind: nothing to dispose.
  if (w.model) return;
  const geos = new Set();
  const mats = new Set();
  w.mesh.traverse((o) => {
    if (!o.isMesh) return;
    geos.add(o.geometry);
    mats.add(o.material);
  });
  geos.forEach((geo) => geo.dispose());
  mats.forEach((mat) => mat.dispose());
}

function dropCloud(game, c) {
  if (!c || !c.mesh) return;
  game.scene.remove(c.mesh);
  c.mesh.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  c.mesh = null;
}

/**
 * The glowing ground of a lasting zone: the toxic cloud's green pool or Consecration's holy light, a soft disc with
 * a brighter rim, laid on the ground at (x, y, z).
 */
function zoneMesh(game, holy, x, y, z, r) {
  const ground = (geo, color, opacity, offset, lift) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = lift;
    return m;
  };
  const mesh = new THREE.Group();
  mesh.add(
    holy ? ground(new THREE.CircleGeometry(r, 22), 0xffe08a, 0.22, -2, 0.06) : ground(new THREE.CircleGeometry(r, 18), 0x4aa83a, 0.2, -2, 0.06),
    holy ? ground(new THREE.RingGeometry(r * 0.86, r, 28), 0xfff6c4, 0.7, -3, 0.08) : ground(new THREE.RingGeometry(r * 0.9, r, 24), 0x9aff6a, 0.55, -3, 0.07),
  );
  mesh.position.set(x, y, z);
  game.scene.add(mesh);
  return mesh;
}

/* ---------------------------- zones on other screens ---------------------------- */

/** A lasting ground zone by one letter (src/net/hunterAct.js ZONE_LETTERS): toxic cloud, Consecration, Rain of Arrows, Blizzard, Blightstorm, Smoke Bomb. */
export const zoneKind = (c) => (c.holy ? 'h' : c.smoke ? 's' : c.rain ? 'r' : c.frost ? 'f' : c.blight ? 'b' : 't');

/**
 * The ground zones this hunter has down, told with each pose so every screen keeps them, a hunter who only comes
 * into view after the cast included: [kind, x, z, seconds left, radius].
 */
export function shareZones(game) {
  const out = (game?.skillState?.clouds || []).filter((c) => c.t > 0).slice(-4).map((c) => [zoneKind(c), c.x, c.z, c.t, c.r]);
  return out.length ? out : null;
}

/**
 * Another hunter's ground zones, as their act tells them, on their stand-in game (src/net/remoteFx.js). A zone this
 * screen made from the cast is moved onto their spot and runs out with theirs; one it never saw (it came into view
 * after the cast) is laid down there with the time it has left. `add` is false just after a cast, while that cast's
 * own zone may still be on its way. Looks only: the stand-in hurts and heals nothing.
 */
export function keepZones(game, told, add = true) {
  if (!Array.isArray(told) || !told.length) return;
  const st = world(game);
  const used = new Set();
  for (const [k, x, z, t, r] of told) {
    let best = null;
    let bd = 4;
    for (const c of st.clouds) {
      if (used.has(c) || zoneKind(c) !== k) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (best) {
      used.add(best);
      if (bd > 0.05) {
        best.x = x;
        best.z = z;
        best.y = game.world.heightAt(x, z);
        best.mesh?.position.set(x, best.y, z);
      }
      // Runs down on its own between poses; set again only when it has drifted.
      if (Math.abs(best.t - t) > 0.5) best.t = t;
      continue;
    }
    // Nothing worth starting for the last moment of a zone.
    if (!add || t < 0.4) continue;
    const y = game.world.heightAt(x, z);
    const c = { x, z, y, r, t, acc: 0 };
    if (k === 'h' || k === 't') {
      c.holy = k === 'h';
      c.mesh = zoneMesh(game, c.holy, x, y, z, r);
    } else if (k === 'r') c.rain = true;
    else if (k === 'f') c.frost = true;
    else if (k === 'b') c.blight = true;
    else c.smoke = true;
    st.clouds.push(c);
    used.add(c);
    if (st.clouds.length > 4) dropCloud(game, st.clouds.shift());
  }
}

export function clearSkillWorld(game) {
  const st = world(game);
  dropWolf(game);
  clearElementals(game);
  for (const c of st.clouds) dropCloud(game, c);
  st.clouds.length = 0;
  st.cuts = null;
  for (const a of st.arcs) {
    game.scene.remove(a.line);
    a.line.geometry.dispose();
    a.line.material.dispose();
  }
  st.arcs.length = 0;
}

export function updateSkillWorld(game, dt) {
  const p = game.player;
  if (!p) return;
  if (p.leapLand) {
    p.leapLand = false;
    leapImpact(game);
  }
  const st = world(game);
  for (const key of ['titanT', 'avatarT', 'guardianT', 'ascendT', 'mightT']) if (p[key] > 0) p[key] = Math.max(0, p[key] - dt);
  if (p.avatarT > 0 && game.vfx) {
    D.each(actorEvents(p, (st.avatarEv = st.avatarEv || {}), 14, 'avatar'), () => game.vfx.spark(p.pos.x, p.pos.y + 1, p.pos.z, R2(-0.6, 0.6), R2(0.8, 1.8), R2(-0.6, 0.6), 0xff4a2a, 0.06, 0.5, -0.4, 0.3));
  }
  if ((p.guardianT > 0 || p.titanT > 0) && game.vfx) game.vfx.glowNow(p.pos.x, p.pos.y + 1, p.pos.z, p.titanT > 0 ? 0x9ec8ff : 0xffe9a0, 2.2, 0.35);
  if (p.ascendT > 0 && game.vfx) game.vfx.glowNow(p.pos.x, p.pos.y + 1.6, p.pos.z, 0xfff2c0, 2.6, 0.45);
  if (st.cuts) tickCuts(game, st, dt);
  st.petCd = Math.max(0, (st.petCd || 0) - dt);
  if (st.wolf && !st.wolf.puppet) tickWolf(game, st.wolf, dt);
  tickElementals(game, dt);
  for (let i = st.clouds.length - 1; i >= 0; i--) {
    const c = st.clouds[i];
    c.t -= dt;
    c.acc += dt;
    if (c.mesh) cloudFx(game, c, dt);
    else if (c.smoke) {
      smokeFx(game, c);
      // The hunter who threw it is hidden while they stand in the smoke; a blow struck shows them for a moment.
      // (Another hunter's stand-in is hidden by the timers their own screen tells.)
      // A blow struck this frame is still to be counted (Player.update), so it is not hidden away again here.
      if (!p.remote && !p.dead && !p.stealthBreak && !(p.revealT > 0) && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) <= c.r) {
        if (!(p.stealthT > 0)) p.openerUsed = false;
        p.stealthT = Math.max(p.stealthT || 0, 0.25);
      }
    } else if (c.rain || c.frost || c.blight) zoneFx(game, c, dt);
    if (c.acc >= 0.45) {
      c.acc = 0;
      if (c.rain) {
        radiusHit(game, c.x, c.z, c.r, c.dps, 1, null, 'ranged');
      } else if (c.frost) {
        radiusHit(game, c.x, c.z, c.r, c.dps, 1, (mon) => applySlow(game, mon, 1.5, 0.45), 'spell');
      } else if (c.holy) {
        radiusHit(game, c.x, c.z, c.r, c.dps, 2, null, 'spell');
        const hunter = game.player;
        if (hunter && !hunter.dead && Math.hypot(hunter.pos.x - c.x, hunter.pos.z - c.z) <= c.r + 0.35) holyHeal(game, c.heal || 0);
      } else if (c.smoke) {
        eachMonster(game, (mon) => {
          if (Math.hypot(mon.x - c.x, mon.z - c.z) <= c.r + 0.2) mon.afflict('slow', 0.9, c.slow);
        });
      } else {
        eachMonster(game, (mon) => {
          if (Math.hypot(mon.x - c.x, mon.z - c.z) <= c.r + 0.2) {
            applyPoison(game, mon, 1.3, c.dps);
            mon.afflict('slow', 0.9, c.slow);
          }
        });
      }
    }
    if (c.t <= 0) {
      dropCloud(game, c);
      st.clouds.splice(i, 1);
    }
  }
  for (let i = st.arcs.length - 1; i >= 0; i--) {
    const a = st.arcs[i];
    a.t -= dt;
    a.line.material.opacity = Math.max(0, a.t / 0.18);
    if (a.t <= 0) {
      game.scene.remove(a.line);
      a.line.geometry.dispose();
      a.line.material.dispose();
      st.arcs.splice(i, 1);
    }
  }
}

function tickWolf(game, w, dt) {
  const p = game.player;
  w.life -= dt;
  w.lunge = Math.max(0, w.lunge - dt);
  w.frenzyT = Math.max(0, (w.frenzyT || 0) - dt);
  w.huntT = Math.max(0, (w.huntT || 0) - dt);
  if (w.life <= 0 || p.dead) {
    dropWolf(game);
    return;
  }
  if (w.pounce && tickPounce(game, w, dt)) return;
  const prey = petTarget(game, w);
  w.prey = prey;
  const yaw = p.yaw;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const rx = fz;
  const rz = -fx;
  let tx = p.pos.x + rx * 1.05 - fx * 0.9;
  let tz = p.pos.z + rz * 1.05 - fz * 0.9;
  const pet = PETS[w.kind] || PETS.wolf;
  let speed = 7.5 * Math.max(1, pet.speed);
  if (prey) {
    tx = prey.x;
    tz = prey.z;
    speed = (w.lunge > 0 || p.packT > 0 ? 12 : 9) * pet.speed;
  }
  const dx = tx - w.x;
  const dz = tz - w.z;
  const dist = Math.hypot(dx, dz) || 0;
  // Brake at muzzle range instead of chasing the centre of the monster.
  const room = Math.max(0, dist - (prey ? 0.68 + (prey.radius || 0.4) : 0.22));
  const want = Math.min(speed, room * 6);
  const tvx = dist > 0.01 ? (dx / dist) * want : 0;
  const tvz = dist > 0.01 ? (dz / dist) * want : 0;
  const drive = w.kind === 'boar' ? 7 : w.kind === 'cheetah' ? 13 : 10;
  const ak = 1 - Math.exp(-(want > Math.hypot(w.vx, w.vz) ? drive : 15) * dt);
  const ovx = w.vx;
  const ovz = w.vz;
  w.vx += (tvx - w.vx) * ak;
  w.vz += (tvz - w.vz) * ak;
  const travel = Math.hypot(w.vx, w.vz) * dt;
  if (travel > room) {
    w.vx *= room / travel;
    w.vz *= room / travel;
  }
  w.x += w.vx * dt;
  w.z += w.vz * dt;
  const spd = Math.hypot(w.vx, w.vz);
  if (spd > 0.4 || prey) {
    const ty = prey ? Math.atan2(dx, dz) : Math.atan2(w.vx, w.vz);
    const dy = Math.atan2(Math.sin(ty - w.yaw), Math.cos(ty - w.yaw));
    const facing = w.yaw + dy * (1 - Math.exp(-(prey ? 16 : 11) * dt));
    w.yaw = Math.atan2(Math.sin(facing), Math.cos(facing));
  }
  const gy = game.world.heightAt(w.x, w.z);
  w.y += (gy - w.y) * Math.min(1, dt * 18);
  const acc = dt > 1e-4 ? (Math.hypot(w.vx, w.vz) - Math.hypot(ovx, ovz)) / dt : 0;
  w.ay += (acc - w.ay) * Math.min(1, dt * 8);
  w.bite -= dt;
  w.atk = Math.max(0, (w.atk || 0) - dt / (w.kind === 'cheetah' ? 0.16 : 0.22));
  const inReach = prey && Math.hypot(prey.x - w.x, prey.z - w.z) < 1.45 + (prey.radius || 0.4);
  // Open the jaw just before contact only if there's actually a target.
  if (inReach && w.bite > 0 && w.bite < 0.09) w.atk = Math.max(w.atk, 0.55 * (1 - w.bite / 0.09));
  if (inReach && w.bite <= 0) {
    const mods = skillMods(game);
    const dmg = Math.max(1, Math.round(4 * pet.bite * mods.wolf * (p.packT > 0 ? 1.4 : 1)));
    const hx = prey.x - w.x;
    const hz = prey.z - w.z;
    const hd = Math.hypot(hx, hz) || 1;
    game.strikeMonster(prey, dmg, hx / hd, hz / hd, 2, false, 'spell');
    w.bites = (w.bites || 0) + 1;
    w.atk = 1;
    biteFx(game, prey);
    if (mods.wolfHeal > 0 && !p.dead) {
      const before = p.hp;
      p.heal(scaleHeal(mods.wolfHeal, p.maxHp));
      if (p.hp > before) game.hud.floatText(...game.screenOf(p.pos.x, p.pos.y + 1.8, p.pos.z), '+' + Math.round(p.hp - before), 'heal');
    }
    if (w.huntT > 0 && !p.dead) {
      const before = p.hp;
      p.heal(Math.max(2, Math.round(dmg * 0.5)));
      if (p.hp > before) game.hud.floatText(...game.screenOf(p.pos.x, p.pos.y + 1.8, p.pos.z), '+' + Math.round(p.hp - before), 'heal');
      w.life = Math.max(w.life, 3);
    }
    w.bite = (p.packT > 0 ? 0.35 : 0.7) * pet.biteGap * (w.frenzyT > 0 ? 0.5 : 1);
  }
  animateWolf(game, w, spd, dt);
}

/** Spend this tick on the pet's special, including the impact frame. */
function tickPounce(game, w, dt) {
  const po = w.pounce;
  const prey = po.prey;
  if (!prey || prey.dead) {
    w.atk = 0;
    w.pounce = null;
    return false;
  }
  po.t += dt;
  const dur = 0.42;
  const u = Math.min(1, po.t / dur);
  const hx = prey.x - po.x0;
  const hz = prey.z - po.z0;
  const distance = Math.hypot(hx, hz);
  const travel = Math.max(0, distance - 0.9 - (prey.radius || 0.4));
  const boar = w.kind === 'boar';
  const cat = w.kind === 'cheetah';
  const ease = boar ? u * u : u * u * (3 - 2 * u);
  const fraction = distance ? ease * travel / distance : 0;
  w.x = po.x0 + hx * fraction;
  w.z = po.z0 + hz * fraction;
  const arc = Math.sin(u * Math.PI) * Math.min(1, travel / 2.5);
  w.y = game.world.heightAt(w.x, w.z) + arc * (boar ? 0 : cat ? 0.55 : 1.5);
  if (distance > 0.001) w.yaw = Math.atan2(hx, hz);
  w.vx = 0;
  w.vz = 0;
  if (u < 1) {
    w.atk = (boar ? 0.12 : 0.45) * u;
    animateWolf(game, w, Math.min(10, (travel / dur) * (boar ? 2 * u : 6 * u * (1 - u))), dt);
    pounceTrail(game, w);
    return true;
  }
  const mods = skillMods(game);
  const lead = game.progress?.hasSkill?.('packleader') ? 1.6 : 1;
  const pet = PETS[w.kind] || PETS.wolf;
  const dmg = Math.max(1, Math.round(POUNCE.power * pet.pounce.power * abilityMul(game) * mods.wolf * lead));
  const dx = prey.x - w.x;
  const dz = prey.z - w.z;
  const d = Math.hypot(dx, dz) || 1;
  game.strikeMonster(prey, dmg, dx / d, dz / d, 5, true, 'spell');
  if (!prey.dead) prey.afflict('stun', pet.pounce.stun);
  w.pounces = (w.pounces || 0) + 1;
  pounceFx(game, w, prey);
  game.shake(0.12);
  w.pounce = null;
  w.bite = 0.5;
  w.atk = 1;
  w.landing = 1;
  animateWolf(game, w, 0, dt);
  return true;
}

/** The dust a pouncing pet kicks up, on World 1's clock with its owner's dice. */
function pounceTrail(game, w) {
  const height = w.kind === 'boar' ? 0.12 : 0.45;
  D.each(actorEvents(game.player, (w.pounceEv = w.pounceEv || {}), 30, 'pounce'), () =>
    game.fx.burst(w.x, w.y + height, w.z, [PET_FX[w.kind].ring, 0xfff2c0], 1, 1.5, 0.05, 0.25));
}

/** A zone or cloud's own emitters, keyed by where it lies, so every screen draws the same drops, motes and smoke. */
const zoneKey = (c, what) => `zone:${Math.round(c.x * 2)}:${Math.round(c.z * 2)}:${what}`;
const zoneEvents = (c, what, rate, density = 1) => clockEvents(((c.fxEv = c.fxEv || {})[what] = c.fxEv[what] || {}), rate, zoneKey(c, what), density);

/** Falling arrows or snow over a zone. */
function zoneFx(game, c, dt) {
  const v = game.vfx;
  D.each(zoneEvents(c, 'fall', (c.rain ? 30 : 40) + 30, v.density), () => {
    const a = D.roll() * Math.PI * 2;
    const d = Math.sqrt(D.roll()) * c.r;
    const x = c.x + Math.cos(a) * d;
    const z = c.z + Math.sin(a) * d;
    if (c.rain) v.streak({ x: x + 0.4, y: c.y + 6, z }, { x, y: c.y + 0.2, z }, { color: 0xfff2c0, width: 0.05, life: 0.16 });
    else if (c.blight) v.glow(x, c.y + 0.4 + D.roll() * 1.2, z, D.roll() < 0.7 ? 0x6dce4a : 0x9a5ae0, 1.8, 1.1, { vy: 0.6, grow: 0.8, gain: 0.5 });
    else v.spark(x, c.y + 4 + D.roll() * 2, z, 0.6, -3, 0.2, D.roll() < 0.5 ? 0xffffff : 0xbfeaff, 0.08, 1.4, 0, 0.2);
  });
  if (zoneEvents(c, 'ring', 3).length) v.ring(c.x, c.y + 0.08, c.z, { color: c.rain ? 0xfff2c0 : c.blight ? 0x8fe35a : 0xbfeaff, r0: c.r * 0.9, r1: c.r, life: 0.4, thick: 0.08 });
}

function cloudFx(game, c, dt) {
  const v = game.vfx;
  const pulse = 0.5 + Math.sin(c.t * 5) * 0.5;
  c.mesh.children[0].material.opacity = 0.14 + pulse * 0.1;
  c.mesh.children[1].material.opacity = 0.35 + pulse * 0.25;
  const holy = !!c.holy;
  D.each(zoneEvents(c, 'glow', 9, v.density), () => {
    const a = D.roll() * Math.PI * 2;
    const d = Math.sqrt(D.roll()) * c.r * 0.9;
    const col = holy ? (D.roll() < 0.6 ? 0xffe08a : 0xfff6c4) : (D.roll() < 0.7 ? 0x6dce4a : 0x9a5ae0);
    v.glow(c.x + Math.cos(a) * d, c.y + 0.3 + D.roll() * 0.4, c.z + Math.sin(a) * d, col, 1.5 + D.roll(), 1.0, { vy: holy ? 0.9 : 0.5, vx: Math.cos(c.t) * 0.3, grow: 0.8, gain: 0.55 });
  });
  D.each(zoneEvents(c, 'spark', 14, v.density), () => {
    const a = D.roll() * Math.PI * 2;
    const d = Math.sqrt(D.roll()) * c.r;
    const spark = holy ? (D.roll() < 0.5 ? 0xfff6c4 : 0xffe08a) : (D.roll() < 0.5 ? 0xb8ff7a : 0xd7ffb0);
    v.spark(c.x + Math.cos(a) * d, c.y + 0.1, c.z + Math.sin(a) * d, 0, 0.9 + D.roll() * 0.9, 0, spark, 0.07, 1.1, -0.2, 0.3);
  });
  D.each(zoneEvents(c, 'smoke', 5), () => {
    const a = D.roll() * Math.PI * 2;
    const d = Math.sqrt(D.roll()) * c.r;
    game.fx.emit(c.x + Math.cos(a) * d, c.y + 0.2, c.z + Math.sin(a) * d, 0, 0.7, 0, holy ? 0xfff2c0 : 0x2f5a2a, 0.22, 1.1, -0.3);
  });
}

function animateWolf(game, w, spd, dt) {
  w.spd = spd;
  if (w.model) return animatePetModel(game, w, spd, dt);
  const P = w.parts;
  const run = Math.min(1, spd / 7);
  const gallop = spd > 8.5;
  w.gait += dt * (spd > 0.4 ? 3 + spd * 1.45 : 0);
  const c = w.gait;
  const idle = spd < 0.4;
  const prevStep = w.stepIdx || 0;
  const step = Math.floor(c / Math.PI);
  w.stepIdx = step;
  if (step !== prevStep && spd > 3) {
    game.fx.dust(w.x, w.y, w.z, 1, 0.8);
    if (spd > 8) game.vfx.sparks(w.x, w.y + 0.05, w.z, [0xd9c9a0], 1, 1, 0.05, 0.3, 4);
  }
  w.legs.forEach((leg, i) => {
    const front = i < 2;
    const side = i % 2;
    const ph = gallop ? (front ? 0 : 1.1) + side * 0.35 : (i === 0 || i === 3 ? 0 : Math.PI);
    const s = Math.sin(c + ph);
    const cs = Math.cos(c + ph);
    const amp = (gallop ? 0.95 : 0.6) * run;
    const swing = Math.max(0, -cs);
    const hipT = idle ? 0 : s * amp;
    const kneeT = idle ? 0.08 : (front ? -1 : 1) * 0 + (0.15 + swing * (front ? 0.9 : 1.2)) * run;
    leg.hip.rotation.x += (hipT - leg.hip.rotation.x) * Math.min(1, dt * 24);
    leg.knee.rotation.x += ((front ? -kneeT * 0.8 : kneeT) - leg.knee.rotation.x) * Math.min(1, dt * 24);
  });
  const bodyBob = Math.abs(Math.sin(c)) * (gallop ? 0.1 : 0.04) * run;
  P.bodyG.position.y = 0.5 + bodyBob - (w.bite > 0 && w.bite < 0.25 ? 0.03 : 0);
  const pitchT = clamp(-w.ay * 0.012, -0.18, 0.18) + (gallop ? Math.sin(c) * 0.08 : Math.sin(c * 2) * 0.02 * run);
  w.pitch += (pitchT - w.pitch) * Math.min(1, dt * 12);
  P.bodyG.rotation.x = w.pitch;
  P.bodyG.rotation.z = Math.sin(c) * 0.04 * run;
  P.headG.rotation.x = -w.pitch * 0.6 + Math.sin(c * 2) * 0.05 * run + (idle ? Math.sin(game.time * 1.4) * 0.04 : 0) + (w.bite > 0 && w.bite < 0.22 ? 0.35 : 0);
  P.headG.rotation.y = Math.sin(game.time * 0.9 + w.x) * 0.15 * (idle ? 1 : 0.2);
  P.jaw.rotation.x = w.bite > 0 && w.bite < 0.22 ? 0.7 * (1 - w.bite / 0.22) : 0.05 + (run > 0.6 ? 0.15 : 0);
  const sprint = w.lunge > 0 || game.player.packT > 0;
  P.tail.rotation.x += ((idle ? -0.15 : sprint ? 0.1 : -0.55 + run * 0.25) - P.tail.rotation.x) * Math.min(1, dt * 8);
  P.tail.rotation.y = Math.sin(game.time * (idle ? 5 : 9)) * (idle ? 0.35 : 0.18);
  P.tail2.rotation.y = Math.sin(game.time * (idle ? 5 : 9) - 0.9) * 0.3;
  P.earL.rotation.z = -0.1 + Math.sin(game.time * 3 + 1) * 0.05 - run * 0.3;
  P.earR.rotation.z = 0.1 + Math.sin(game.time * 3.4) * 0.05 + run * 0.3;
  w.mesh.position.set(w.x, w.y, w.z);
  w.mesh.rotation.y = w.yaw;
  if (game.player.packT > 0 && game.vfx) {
    game.vfx.glowNow(w.x, w.y + 0.6, w.z, 0xffa850, 1.5, 0.45);
    packSparks(game, w);
  }
}

/** The detailed pet models: their own trot cycle, a lunge when they bite, and the same dust and pack glow. */
function animatePetModel(game, w, spd, dt) {
  // Use the shortest turn across the yaw wrap, with a little follow-through.
  const delta = w.yaw - (w.lastYaw ?? w.yaw);
  w.lastYaw = w.yaw;
  const turn = clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) / Math.max(0.001, dt * 5), -1, 1);
  w.turn = (w.turn || 0) + (turn - (w.turn || 0)) * (1 - Math.exp(-12 * dt));
  // animatePet takes a normalised pace: 1 is a brisk trot, 1.6 a flat-out run.
  // The stride is run here on the owner's screen and told to the others (sharePet / posePet); breathing, the look
  // about and the ears go by World 1's clock. So every screen steps, breathes and flicks the ears together.
  const pace = Math.min(1.6, spd / 6);
  if (!w.puppet) w.legPh = petStride(w.legPh, w.model.kind, pace, dt);
  const step = Math.floor((w.legPh || 0) / Math.PI);
  if (step !== (w.stepIdx || 0) && spd > 3 && (!w.pounce || w.kind === 'boar')) game.fx.dust(w.x, w.y, w.z, 1, 0.8);
  w.stepIdx = step;
  // Ease paws out of the stride as the pet leaves the ground. A point-blank
  // special has no flight, so keep its feet under it through the wind-up.
  const lift = w.pounce && w.kind !== 'boar' ? w.y - (game.world?.heightAt?.(w.x, w.z) ?? w.y) : 0;
  const attack = Math.max(w.atk || 0, w.recoil || 0);
  animatePet(w.model, sceneClock(), {
    speed: pace, attack, phase: w.legPh || 0, lift,
    pouncing: !!w.pounce, turn: w.turn, landing: w.landing || 0,
  });
  w.recoil = Math.max(0, (w.recoil || 0) - dt / 0.12);
  w.landing = Math.max(0, (w.landing || 0) - dt / 0.16);
  w.mesh.position.set(w.x, w.y, w.z);
  w.mesh.rotation.y = w.yaw;
  if (game.player.packT > 0 && game.vfx) {
    game.vfx.glowNow(w.x, w.y + 0.6, w.z, 0xffa850, 1.5, 0.45);
    packSparks(game, w);
  }
  // Contact shadow, companion ring, eyeshine and paw prints (petFx.js): looks only, from the same shared pose.
  try {
    w.fx ||= attachPetFx(game, w);
    w.fx.update(game, w, dt);
  } catch (err) {
    if (!w.fxWarned) console.warn('[pet fx]', err);
    w.fxWarned = true;
    try {
      w.fx?.dispose();
    } catch {
      /* already half gone */
    }
    w.fx = { update() {}, dispose() {} };
  }
}

/** The pack glow's sparks off a pet, on World 1's clock with its owner's dice. */
function packSparks(game, w) {
  D.each(actorEvents(game.player, (w.packEv = w.packEv || {}), 20, 'packpet'), () => game.vfx.spark(w.x, w.y + 0.5, w.z, R2(-0.5, 0.5), R2(0.8, 1.8), R2(-0.5, 0.5), 0xffa850, 0.05, 0.5, -0.5, 0.3));
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The dice of this module's effects: always a steady emitter's own event (D.each), never the screen's Math.random.
const D = diceBox('skillcast');
const R2 = D.R;
