// One-off flourishes a hunter's own screen draws in the world, told to every other screen nearby so they draw the
// same: an enchantment or rare-drop proc on a struck foe, an armor guard answering a blow, Regeneration's mending,
// a Phoenix rebirth, a piece breaking into essence when disenchanted, the burst of a blow taken or blocked, the bare-handed bolt and fury, the status a hit leaves
// on a shared monster (burning, poisoned, slowed, marked, stunned), a spell's lightning jumping to the next foe, and
// a Rogue's backstab landing or their Blade Flurry carrying a cut into a second foe.
//
// The sender calls the same effect code it draws with and tells the world (mmo.sendHunterFx). The world server
// checks the message with cleanHunterFx (shared by both sides), limits how often, and passes it on to hunters
// nearby. Each receiving screen replays the very same effect code on its stand-in game (src/net/remoteFx.js).
// Looks only: nothing in here changes health, damage, loot or progress anywhere.
import { ENCHANTS, ENCHANT_BY_ID } from '../data/enchanting.js';
import { RARE_PROCS } from '../data/rareProcs.js';
import { SKILLS } from '../data/skills.js';

export const FX_KINDS = ['ench', 'rare', 'guard', 'regen', 'phoenix', 'hurt', 'bolt', 'fury', 'afflict', 'arc', 'disen', 'stab', 'flurry'];
const KIND_SET = new Set(FX_KINDS);
const PROC_TYPES = new Set(ENCHANTS.map((e) => e.proc?.type).filter(Boolean));
const GUARD_TYPES = new Set(ENCHANTS.map((e) => e.guard?.type).filter(Boolean));
export const AFFLICTIONS = ['poison', 'burn', 'slow', 'mark', 'stun'];
const AFFLICT_SET = new Set(AFFLICTIONS);
const MONSTER_ID = /^[A-Za-z0-9:_-]{1,48}$/;

const num = (v, lo, hi, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const r2 = (v) => Math.round(v * 100) / 100;

function point(raw) {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  const p = raw.map((v) => Number(v));
  if (!p.every(Number.isFinite)) return null;
  return [num(p[0], -4000, 4000), num(p[1], -200, 400), num(p[2], -4000, 4000)].map(r2);
}

/** A flourish, checked: unknown kinds and ids dropped, numbers clamped. Returns null when there is nothing to show. */
export function cleanHunterFx(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !KIND_SET.has(raw.k)) return null;
  const k = raw.k;
  const out = { k };
  const m = typeof raw.m === 'string' && MONSTER_ID.test(raw.m) ? raw.m : null;
  const p = point(raw.p);
  if (k === 'ench') {
    if (!PROC_TYPES.has(raw.a) || !p) return null;
    Object.assign(out, { a: raw.a, p }, m ? { m } : {});
  } else if (k === 'rare') {
    if (typeof raw.a !== 'string' || !Object.prototype.hasOwnProperty.call(RARE_PROCS, raw.a) || !p) return null;
    Object.assign(out, { a: raw.a, p }, m ? { m } : {});
  } else if (k === 'guard') {
    const e = ENCHANT_BY_ID[raw.e];
    if (!GUARD_TYPES.has(raw.a) || !e || e.guard?.type !== raw.a || !p) return null;
    Object.assign(out, { a: raw.a, e: e.id, p });
  } else if (k === 'hurt') {
    if (!p) return null;
    Object.assign(out, { p }, raw.b ? { b: 1 } : {});
  } else if (k === 'bolt') {
    if (raw.w != null) out.w = r2(num(raw.w, -Math.PI * 8, Math.PI * 8));
  } else if (k === 'fury') {
    if (Number.isInteger(raw.n) && raw.n >= 0 && raw.n <= 65535) out.n = raw.n;
  } else if (k === 'arc') {
    // A spell's lightning jumping from one foe to the next (Chain Lightning talent): from p to q.
    const q = point(raw.q);
    if (!p || !q || Math.hypot(p[0] - q[0], p[2] - q[2]) > 12) return null;
    Object.assign(out, { p, q });
  } else if (k === 'stab') {
    // A Rogue's backstab landing on the foe at p (SKILLFX.stab).
    if (!p) return null;
    Object.assign(out, { p }, m ? { m } : {});
  } else if (k === 'flurry') {
    // Blade Flurry: the cut carried from the foe at p into the one at q (SKILLFX.flurryCut).
    const q = point(raw.q);
    if (!p || !q || Math.hypot(p[0] - q[0], p[2] - q[2]) > 8) return null;
    Object.assign(out, { p, q });
  } else if (k === 'disen') {
    // A piece breaking into essence in the hunter's hands (src/systems/disenchantFx.js): its essence grade, 1 to 5.
    if (!Number.isInteger(raw.a) || raw.a < 1 || raw.a > 5) return null;
    out.a = raw.a;
  } else if (k === 'afflict') {
    if (!AFFLICT_SET.has(raw.a) || !m) return null;
    // Its strength goes as `s`: a field named `v` would overwrite the protocol version every message carries.
    Object.assign(out, { a: raw.a, m, t: r2(num(raw.t, 0, 30)), s: r2(num(raw.s, 0, 5)) });
    // t 0: the status ended early on the hunter's screen (Venom Burst spends the poison), so it ends everywhere.
    if (!(out.t >= 0)) return null;
  }
  return out;
}

/**
 * The enchantments a hunter wears, as ids ({ w: weapon id or null, a: armor ids in slot order }), checked against
 * the enchantment list: every screen draws the same aura from them (src/systems/enchantFx.js).
 */
export function cleanWornEnchants(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const w = ENCHANT_BY_ID[raw.w]?.target === 'weapon' ? raw.w : null;
  const a = Array.isArray(raw.a) ? raw.a.filter((id) => ENCHANT_BY_ID[id]?.target === 'armor').slice(0, 9) : [];
  return w || a.length ? { w, a } : null;
}

/** The definitions tickEnchantAura reads ({ weapon, armor }), from the ids. */
export function wornEnchantDefs(ench) {
  const clean = cleanWornEnchants(ench);
  if (!clean) return null;
  return { weapon: clean.w ? ENCHANT_BY_ID[clean.w] : null, armor: clean.a.map((id) => ENCHANT_BY_ID[id]) };
}

/** The ids of what a hunter wears, from its own worn enchantments (progress.wornEnchants). */
export function wornEnchantIds(worn) {
  if (!worn) return null;
  return cleanWornEnchants({ w: worn.weapon?.id || null, a: (worn.armor || []).map((e) => e?.id).filter(Boolean) });
}

/**
 * The skills and talents a hunter holds, as ids, so another screen plays their casts with the same reach, length
 * and extras (warlord's wider war cry, thick hide's bigger landing). Checked against the skill list; looks only.
 */
export function cleanTalents(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const id of raw) {
    if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(SKILLS, id) && !out.includes(id)) out.push(id);
    if (out.length >= 80) break;
  }
  return out;
}

/** Where a flourish happens, for the world's check that it is near the hunter who told it (null: on the hunter). */
export function hunterFxPoint(fx) {
  if (!fx?.p || fx.k === 'hurt' || fx.k === 'guard') return null;
  return { x: fx.p[0], z: fx.p[2] };
}
