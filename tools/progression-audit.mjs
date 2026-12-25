#!/usr/bin/env node
/**
 * Skill progression audit: how many hours of efficient play each skill takes to reach each level, worked out from
 * the game's own data (XP awards, action times, success chances, unlock levels) and the shared level curve.
 *
 *   node tools/progression-audit.mjs              hours to milestone levels per skill, and the XP/hour behind them
 *   node tools/progression-audit.mjs --json       the hour curves as JSON
 *   node tools/progression-audit.mjs --calibrate  the XP per resource that would put every skill on the target pace
 *
 * The target pace (docs/progression-tuning.md): an efficient player's XP/hour grows by PACE_GROWTH a level, scaled
 * so that 99 takes TARGET_HOURS_99 hours in every skill. Time per level therefore rises steadily all the way up,
 * and no skill is much faster or slower than another at any point.
 *
 * Every skill is costed with the best method its level allows, gathering its own inputs where it eats another
 * skill's output (a self-sufficient player). The few things no data table holds (walking between nodes, bank
 * trips, how long a kill takes) are the plain constants below: they make a fair comparison between skills, not
 * a promise about wall-clock time.
 */
import { pathToFileURL } from 'node:url';
import { FISH, ROCKS, SMELTS, TREE_LIST, MAX_LEVEL, HEADS_PER_BAR, burnChance, burnXp, chopChance, chopSwingTime, cookTime, fishChance, fishTickTime, lightChance, lightTime, mineChance, mineSwingTime, xpForLevel } from '../src/data/gathering.js';
import { METALS } from '../src/data/metals.js';
import { arrowXp } from '../src/data/fletching.js';
import { ENCHANTS, applyXp, essenceCost } from '../src/data/enchanting.js';
import { disenchantRange, disenchantXp, DISENCHANT_MS } from '../src/data/disenchant.js';
import { SHEEP_LIST, WOOL_PER_CLOTH, shearChance, shearSwingTime, spinXp, weaveXp } from '../src/data/weaving.js';
import { HIDES_PER_LEATHER, HIDE_LIST } from '../src/data/leather.js';
import { DROPS } from '../src/data/catalog.js';
import { ARROWS_PER_STEP, FLETCH_STEP_MS, SPIN_STEP_MS, TAN_STEP_MS, WEAVE_STEP_MS } from '../src/systems/craftWork.js';
import { SMITHING_UNIT_MS } from '../src/ui/smithingQueue.js';
import { NODE_RESPAWN } from '../server/content.js';
import { CARVING_XP, PACE_GROWTH, ROLL_STAMINA, buryXp, killXp, rollXp } from '../src/data/skillXp.js';

export const TARGET_HOURS_99 = 200;
/**
 * A crafting skill fed with bought materials skips the gathering, so it runs faster than the pace (the report
 * prints how much). Set a number here to cap that multiple when calibrating: buying then gains less, and players
 * who gather their own materials fall behind the pace instead. Off: crafting keeps pace with its gathering skill.
 */
export const IN_HAND_CAP = Infinity;

/** Seconds walking to the next node or spot per gathered item. */
export const MOVE_S = 2.5;
/** Bag slots a resource run fills before a bank trip, and the trip in seconds. */
export const BAG_RUN = 40;
export const BANK_TRIP_S = 60;
/** Rocks in a seam: a mined-out rock waits out its respawn while the others are worked. */
export const SEAM_ROCKS = 4;
/** Seconds to find, fight and loot one monster of the hunter's own level. */
export const KILL_S = 30;
/**
 * Seconds per bone for Spirit: bones from quick low-level kills (every monster drops one), then buried. Costed at
 * the fastest source, not on-level kills, so farming weak monsters for bones is never ahead of the pace.
 */
export const BONE_S = 10;
const STAMINA_REGEN = 34;
const STAMINA_DELAY_S = 0.8;
const ROLL_S = 0.42;
const SMITH_S = SMITHING_UNIT_MS / 1000;
const CARVE_S = 1.8;
const FLETCH_S = FLETCH_STEP_MS / 1000;

/** One skein spun and one bolt woven at the Weaving menu (src/ui/weaving.js SPIN_STEP_MS, WEAVE_STEP_MS). */
const SPIN_S = SPIN_STEP_MS / 1000;
const WEAVE_S = WEAVE_STEP_MS / 1000;
/** Sheep in a flock: a shorn one waits out its fleece while the others are worked, like rocks in a seam. */
export const FLOCK_SHEEP = 7;

const TAN_S = TAN_STEP_MS / 1000;
/**
 * The beast each hide is hunted from, and the seconds to find, fight and loot one. A cow stands in a herd and never
 * fights back; a boar is quick too; a croc, a giant and a demon take longer than most, and a rex longer still.
 */
const HIDE_KILLS = {
  cow: ['cow', 10], boar: ['boar', 15], wolf: ['timberwolf', KILL_S], croc: ['oasiscroc', 45], rex: ['trex', 75],
  giant: ['cyclopsbrute', 45], hell: ['hellbrute', 45],
};
/** Seconds of hunting per hide: the kill over the hides it leaves, on average. */
export function hideS(h) {
  const [type, kill] = HIDE_KILLS[h.id];
  const d = DROPS[type].find((x) => x.id === h.hide);
  return kill / (d.chance * (d.qty[0] + d.qty[1]) / 2);
}

const withBank = (s) => s + BANK_TRIP_S / BAG_RUN;
const rockOf = (ore) => Object.values(ROCKS).find((r) => r.ore === ore);

/* ------------------------------ seconds per action ------------------------------ */

function mineS(rock, level) {
  const swing = mineSwingTime() / mineChance(rock.base, level) + MOVE_S;
  return withBank(Math.max(swing, (rock.respawn || 12) / SEAM_ROCKS));
}
const shearS = (sheep, level) => withBank(Math.max(shearSwingTime(level) / shearChance(sheep, level) + MOVE_S, sheep.respawn / FLOCK_SHEEP));
const chopS = (tree, level) => withBank(chopSwingTime(level) / chopChance(tree, level) + MOVE_S);
/**
 * A catch: the casts until one bites (a rod also spends a cast and a strike, about a second each), then the spot is
 * taken and the hunter waits on it until it comes back (server/content.js NODE_RESPAWN, 12 s unless listed).
 */
const fishS = (fish, level) => {
  const rod = fish.tool === 'rod' ? 2.1 : 0;
  return withBank(fishTickTime(level) / fishChance(fish, level) + rod + (NODE_RESPAWN[fish.id] ?? 12));
};
const cookedXp = (f, level, xp) => {
  const burn = burnChance(f, level);
  return (1 - burn) * xp + burn * burnXp({ cookXp: xp });
};

/** Mining every ore a bar takes (coal too), each at least at its rock's level. */
function barOreS(smelt, level) {
  let s = 0;
  for (const [ore, n] of smelt.ins) {
    const rock = rockOf(ore);
    if (!rock) return null;
    s += mineS(rock, Math.max(level, rock.level)) * n;
  }
  return s;
}

const rollS = () => ROLL_S + Math.max(0, STAMINA_DELAY_S - ROLL_S) + ROLL_STAMINA / STAMINA_REGEN;

/**
 * Each skill: the methods its level allows, as { key, how, s, xp, unlock } (seconds and XP for one go). `key` names
 * the data entry whose XP the method pays, so --calibrate can say what to change; `xpOf(key, xp)` overrides it.
 */
export const SKILLS = {
  mining: (L, xpOf) => Object.values(ROCKS).filter((r) => !r.precious && r.level <= L)
    .map((r) => ({ key: r.id, how: r.name, s: mineS(r, L), xp: xpOf(r.id, r.xp), unlock: r.level })),
  woodcutting: (L, xpOf) => TREE_LIST.filter((t) => t.level <= L)
    .map((t) => ({ key: t.id, how: t.name, s: chopS(t, L), xp: xpOf(t.id, t.xp), unlock: t.level })),
  // A spot mixes its fish by odds; each fish is costed as its own catch.
  fishing: (L, xpOf) => Object.values(FISH).filter((f) => f.level <= L)
    .map((f) => ({ key: f.id, how: f.name, s: fishS(f, L), xp: xpOf(f.id, f.xp), unlock: f.level })),
  cooking: (L, xpOf) => Object.values(FISH).filter((f) => f.level <= L && f.cookXp)
    .map((f) => ({ key: f.id, how: f.name, s: fishS(f, L) + cookTime(L), active: cookTime(L), xp: cookedXp(f, L, xpOf(f.id, f.cookXp)), unlock: f.level })),
  firemaking: (L, xpOf) => TREE_LIST.filter((t) => t.fireLevel <= L)
    .map((t) => {
      const light = lightTime(L) / lightChance(t, L) + 1;
      return { key: t.id, how: t.name, s: chopS(t, L) + light, active: light, xp: xpOf(t.id, t.fireXp), unlock: t.fireLevel };
    }),
  // Smelt a bar, then forge it into gear: forging pays 0.8 of the bar's XP for one more smithing step.
  smithing: (L, xpOf) => METALS.filter((m) => SMELTS[m.id]?.level <= L).map((m) => {
    const ore = barOreS(SMELTS[m.id], L);
    return ore && { key: m.id, how: `${m.name} bars, forged`, s: ore + 2 * SMITH_S, active: 2 * SMITH_S, xp: xpOf(m.id, m.barXp) * 1.8, unlock: SMELTS[m.id].level };
  }).filter(Boolean),
  // One bar and one log make a bundle: carve the log into shafts, cut the bar into heads, fletch them.
  fletching: (L, xpOf) => METALS.filter((m) => SMELTS[m.id] && m.smith <= L).map((m) => {
    const ore = barOreS(SMELTS[m.id], Math.max(L, SMELTS[m.id].level));
    const active = SMITH_S + CARVE_S + FLETCH_S * (HEADS_PER_BAR / ARROWS_PER_STEP);
    const s = ore + SMITH_S + chopS(TREE_LIST[0], L) + active;
    return ore && { key: m.id, how: `${m.name} arrows`, s, active, xp: CARVING_XP + HEADS_PER_BAR * xpOf(m.id, arrowXp(m)), unlock: m.smith };
  }).filter(Boolean),
  // Shear the fleeces a bolt takes, spin them and weave the bolt: the whole chain pays Weaving. Furs and tailoring are
  // extra on top (their pelts are hunted), so the cloth is what the pace is set by.
  weaving: (L, xpOf) => SHEEP_LIST.filter((s) => s.level <= L).map((s) => {
    const active = WOOL_PER_CLOTH * SPIN_S + WEAVE_S;
    const xp = xpOf(s.id, s.xp);
    const of = { ...s, xp };
    return { key: s.id, how: `${s.word} cloth`, s: WOOL_PER_CLOTH * shearS(s, L) + active, active, xp: WOOL_PER_CLOTH * (xp + spinXp(of)) + weaveXp(of), unlock: s.level };
  }),
  // Hunt the hides a piece of leather takes and tan them. Crafting the leather into armor is extra on top.
  leatherworking: (L, xpOf) => HIDE_LIST.filter((h) => h.level <= L).map((h) => (
    { key: h.id, how: `${h.word} leather`, s: withBank(HIDES_PER_LEATHER * hideS(h)) + TAN_S, active: TAN_S, xp: xpOf(h.id, h.xp), unlock: h.level })),
  // Forge gear of the enchantment's level, disenchant it for essence, bind the best enchantment learned.
  enchanting: (L) => {
    const e = ENCHANTS.filter((x) => x.level <= L).sort((a, b) => b.level - a.level)[0];
    if (!e) return [];
    const range = disenchantRange(e.level);
    let pieces = 0;
    for (const c of essenceCost(e)) {
      const r = range.find((x) => x.id === c.id);
      pieces = Math.max(pieces, c.n / (r ? (r.min + r.max) / 2 : 1));
    }
    const s = pieces * (DISENCHANT_MS / 1000 + SMITH_S * 3) + SMITH_S;
    return [{ key: e.id, how: e.name, s, xp: applyXp(e) + pieces * disenchantXp(e.level), unlock: e.level }];
  },
  // One stat trained at a time against monsters of its own level.
  attack: (L) => [{ key: 'kill', how: `level ${L} monsters`, s: KILL_S, xp: killXp(L), unlock: 1 }],
  strength: (L) => SKILLS.attack(L),
  defense: (L) => SKILLS.attack(L),
  spirit: (L) => [{ key: 'bones', how: 'bury bones', s: BONE_S, xp: buryXp(L), unlock: 1 }],
  // Rolling as often as stamina allows.
  agility: (L) => [{ key: 'roll', how: 'roll', s: rollS(), xp: rollXp(L).agility, unlock: 1 }],
  stamina: (L) => [{ key: 'roll', how: 'roll', s: rollS(), xp: rollXp(L).stamina, unlock: 1 }],
};

const keep = (_, xp) => xp;

/** The best method at a level, with its XP/hour as `rate`. */
export function bestAt(skill, L, xpOf = keep) {
  let top = null;
  for (const a of SKILLS[skill](L, xpOf)) {
    const rate = (a.xp / a.s) * 3600;
    if (!top || rate > top.rate) top = { ...a, rate };
  }
  return top;
}

/** Hours from level 1 to each level: index L holds the hours to reach L. */
export function hoursCurve(skill, xpOf = keep) {
  const out = [0, 0];
  let h = 0;
  for (let L = 1; L < MAX_LEVEL; L++) {
    const r = bestAt(skill, L, xpOf)?.rate || 0;
    h += r > 0 ? (xpForLevel(L + 1) - xpForLevel(L)) / r : Infinity;
    out.push(h);
  }
  return out;
}

/** The reference XP/hour at a level: growing PACE_GROWTH a level, with 99 at TARGET_HOURS_99. */
export function paceAt(L) {
  let h = 0;
  for (let l = 1; l < MAX_LEVEL; l++) h += (xpForLevel(l + 1) - xpForLevel(l)) / Math.pow(PACE_GROWTH, l - 1);
  return (h / TARGET_HOURS_99) * Math.pow(PACE_GROWTH, L - 1);
}

/** The target: hours to reach each level on the reference pace. */
export function targetCurve() {
  const out = [0, 0];
  let h = 0;
  for (let L = 1; L < MAX_LEVEL; L++) {
    h += (xpForLevel(L + 1) - xpForLevel(L)) / paceAt(L);
    out.push(h);
  }
  return out;
}

/**
 * XP per resource that puts a skill on the target pace: each resource pays the reference rate at its unlock
 * level, then the whole skill is scaled so that 99 lands on TARGET_HOURS_99.
 */
export function calibrate(skill) {
  const out = {};
  for (let L = 1; L <= MAX_LEVEL; L++) {
    for (const a of SKILLS[skill](L, keep)) {
      if (out[a.key] || a.unlock > L) continue;
      out[a.key] = { from: a.xp, unlock: a.unlock, scale: paceAt(L) / ((a.xp / a.s) * 3600), active: a.active, L };
    }
  }
  const xpOf = (k, xp) => (out[k] ? xp * out[k].scale : xp);
  const k = hoursCurve(skill, xpOf)[99] / TARGET_HOURS_99;
  for (const v of Object.values(out)) {
    v.scale *= k;
    if (v.active) v.scale = Math.min(v.scale, (IN_HAND_CAP * paceAt(v.L) * v.active) / 3600 / v.from);
  }
  return out;
}

export function audit() {
  return Object.fromEntries(Object.keys(SKILLS).map((id) => [id, hoursCurve(id)]));
}

export const MARKS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 99];
const fmt = (h) => (h < 10 ? h.toFixed(1) : String(Math.round(h)));

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  if (args.includes('--json')) {
    console.log(JSON.stringify(audit(), null, 1));
  } else if (args.includes('--calibrate')) {
    const only = args.filter((a) => !a.startsWith('--'));
    for (const id of only.length ? only : Object.keys(SKILLS)) {
      console.log(`\n${id}`);
      for (const [k, v] of Object.entries(calibrate(id))) console.log(`  ${k.padEnd(14)} lvl ${String(v.unlock).padStart(2)}  ${+v.from.toFixed(2)} x${v.scale.toFixed(3)} = ${(v.from * v.scale).toFixed(1)}`);
    }
  } else {
    const t = targetCurve();
    console.log('Hours of efficient play to reach a level\n');
    console.log('skill'.padEnd(12) + MARKS.map((m) => String(m).padStart(7)).join(''));
    console.log('TARGET'.padEnd(12) + MARKS.map((m) => fmt(t[m]).padStart(7)).join(''));
    for (const [id, h] of Object.entries(audit())) console.log(id.padEnd(12) + MARKS.map((m) => fmt(h[m]).padStart(7)).join(''));
    console.log('\nCrafting with materials in hand (bought, not gathered), as a multiple of the pace\n');
    for (const id of Object.keys(SKILLS)) {
      const r = [10, 30, 60, 90].map((L) => { const a = bestAt(id, L); return a?.active ? `${L}: x${((a.xp / a.active) * 3600 / paceAt(L)).toFixed(1)}` : ''; });
      if (r.some(Boolean)) console.log(id.padEnd(12) + r.map((x) => x.padEnd(10)).join(''));
    }
    console.log('\nXP/hour at a level, and the method\n');
    for (const id of Object.keys(SKILLS)) {
      console.log(id.padEnd(12) + [1, 30, 60, 90].map((L) => { const r = bestAt(id, L); return `${L}: ${(r.rate / 1000).toFixed(1)}k ${r.how}`.padEnd(30); }).join(''));
    }
  }
}
