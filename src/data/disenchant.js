import { GEAR } from './catalog.js';
import { ENCHANT_XP_SCALE, ESSENCE_GRADES, essenceGrade } from './enchanting.js';

/**
 * Disenchanting: the Enchanting window breaks a weapon or a piece of armor down into essence (the piece is gone).
 * What it gives depends on the piece's level: its own essence grade, and some of the grade below, each in a random
 * amount. Essence is what enchantments are bound with (essenceCost in src/data/enchanting.js).
 */

/** How long disenchanting one piece takes: the action bar (ms) and the kneeling animation (s), which runs on a
 * little past the bar so the hands are thrown open as the piece breaks (src/systems/disenchantFx.js). */
export const DISENCHANT_MS = 3000;
export const DISENCHANT_POSE_S = 3.6;

const wearReq = (g) => Math.max(g.reqAttack | 0, g.reqLevel | 0, g.reqDefense | 0, g.reqAgility | 0, g.reqSpirit | 0);

/** The highest Smithing level any forgeable piece from each monster needs, for its drops that are not forged. */
const MONSTER_TOP = new Map();
for (const g of GEAR) {
  const s = g.reqSmith | 0;
  if (s > 0 && g.monster) MONSTER_TOP.set(g.monster, Math.max(MONSTER_TOP.get(g.monster) || 0, s));
}

/**
 * A piece's level, 1 to 99, on the same scale as Enchanting: the Smithing level it takes to make it. A piece
 * that is not forged takes the level of its monster's best forged piece, then twice what it asks to wear;
 * starter gear is level 1.
 */
export function gearLevel(g) {
  if (!g || g.starter || g.monster === 'starter') return 1;
  const own = g.reqSmith | 0;
  const lv = own || MONSTER_TOP.get(g.monster) || wearReq(g) * 2 || 1;
  return Math.max(1, Math.min(99, lv));
}

/**
 * What disenchanting a piece of a given level can give: [{ id, name, min, max }], its grade first. Its own grade
 * gives 1 to 2 (1 to 3 in the top half of the band); the grade below, when there is one, 0 to 2 rising to 0 to 4.
 */
export function disenchantRange(level) {
  const g = essenceGrade(level);
  const lv = Math.max(g.from, Math.min(g.to, Math.floor(Number(level) || 1)));
  const out = [{ id: g.id, name: g.name, min: 1, max: 2 + Math.floor((lv - g.from) / 10) }];
  const below = ESSENCE_GRADES[g.grade - 2];
  if (below) out.push({ id: below.id, name: below.name, min: 0, max: 2 + Math.floor((lv - g.from) / 7) });
  return out;
}

/** A random draw from disenchantRange: { [essence id]: n }, only the grades that came out. `rand` gives 0..1. */
export function rollDisenchant(level, rand = Math.random) {
  const out = {};
  for (const r of disenchantRange(level)) {
    const n = r.min + Math.floor(Math.max(0, Math.min(0.999999, Number(rand()) || 0)) * (r.max - r.min + 1));
    if (n > 0) out[r.id] = n;
  }
  return out;
}

/** Enchanting experience for disenchanting one piece. */
export function disenchantXp(level) {
  return Math.max(1, Math.round((4 + Math.max(1, Math.min(99, Number(level) || 1)) * 1.2) * ENCHANT_XP_SCALE));
}

/** "1-3 Lesser Essence and 0-4 Faint Essence". */
export function disenchantText(level) {
  return disenchantRange(level).map((r) => `${r.min}-${r.max} ${r.name}`).join(' and ');
}
