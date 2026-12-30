import { RAT_KIT } from '../data/giantRat.js';
import { FEL_BOLT } from '../data/orcWarband.js';
import { GIANT_BUDGE_RAGE, GIANT_BUDGE_SKILLS } from '../data/giantBudge.js';
import { VARKARN_RAGE, VARKARN_SKILLS } from '../data/varkarn.js';
import { MORROW_RAGE, MORROW_SKILLS } from '../data/morrowgaunt.js';
import { BELLWARDEN_RAGE, BELLWARDEN_SKILLS } from '../data/bellwarden.js';
import { VELTHRA_RAGE, VELTHRA_SKILLS } from '../data/velthra.js';
import { SKYREND_RAGE, SKYREND_SKILLS } from '../data/skyrend.js';
import { QUAGMAW_RAGE, QUAGMAW_SKILLS } from '../data/quagmaw.js';
import { GRIMTHRESH_RAGE, GRIMTHRESH_SKILLS } from '../data/grimthresh.js';
import { SOBEKAR_RAGE, SOBEKAR_SKILLS } from '../data/sobekar.js';
import { PIRATE_KING_RAGE, PIRATE_KING_SKILLS } from '../data/pirateKing.js';
import { DARK_PRINCE_RAGE, DARK_PRINCE_SKILLS } from '../data/darkPrince.js';
import { BLACK_ROCK_RAGE, BLACK_ROCK_SKILLS } from '../data/blackRock.js';
import { CYCLOPS_KING_RAGE, CYCLOPS_KING_SKILLS } from '../data/cyclopsKing.js';
import { MAGMA_LORD_RAGE, MAGMA_LORD_SKILLS } from '../data/magmaLord.js';
import { PIT_TYRANT_RAGE, PIT_TYRANT_SKILLS } from '../data/pitTyrant.js';
import { GREAT_SPHINX_RAGE, GREAT_SPHINX_SKILLS } from '../data/greatSphinx.js';
import { GRAND_KITS, GRAND_THROWERS } from '../data/grandBosses.js';
import { HOLY_JUGGERNAUT_SKILLS, SHADOW_KING_SKILLS, THRONE_CASTERS, THRONE_RAGE } from '../data/throneLords.js';
import { GREAT_BOSSES, GREAT_RAGE } from '../data/greatBosses.js';
import { GREAT_CASTERS } from '../data/greatMobs.js';
import { monsterDice } from './monsterDice.js';

/**
 * Where World 1 is in a monster's blow.
 *
 * World 1 hurts the hunter the moment a windup ends (server/world.js), so that is the moment the weapon has to be on
 * its mark. A blow is timed here from there: `s` seconds, below zero while it winds up, 0 as it lands, above zero as
 * it carries through and recovers. The poses (src/entities/attackPoses.js and each family's own), the ribbon behind the
 * weapon and the mark it leaves (src/entities/strikeFx.js) all run on it, so they meet at 0 on every screen.
 */
const KITS = {
  giantbudgedragon: [GIANT_BUDGE_SKILLS, GIANT_BUDGE_RAGE], varkarn: [VARKARN_SKILLS, VARKARN_RAGE], morrowgaunt: [MORROW_SKILLS, MORROW_RAGE],
  bellwarden: [BELLWARDEN_SKILLS, BELLWARDEN_RAGE], velthra: [VELTHRA_SKILLS, VELTHRA_RAGE], skyrend: [SKYREND_SKILLS, SKYREND_RAGE],
  quagmaw: [QUAGMAW_SKILLS, QUAGMAW_RAGE], grimthresh: [GRIMTHRESH_SKILLS, GRIMTHRESH_RAGE], sobekar: [SOBEKAR_SKILLS, SOBEKAR_RAGE],
  pirateking: [PIRATE_KING_SKILLS, PIRATE_KING_RAGE], darkprince: [DARK_PRINCE_SKILLS, DARK_PRINCE_RAGE], blackrockking: [BLACK_ROCK_SKILLS, BLACK_ROCK_RAGE],
  giantrat: [RAT_KIT.skills, RAT_KIT.rage],
  cyclopsking: [CYCLOPS_KING_SKILLS, CYCLOPS_KING_RAGE], magmalord: [MAGMA_LORD_SKILLS, MAGMA_LORD_RAGE], pittyrant: [PIT_TYRANT_SKILLS, PIT_TYRANT_RAGE],
  greatsphinx: [GREAT_SPHINX_SKILLS, GREAT_SPHINX_RAGE], holyjuggernaut: [HOLY_JUGGERNAUT_SKILLS, THRONE_RAGE], shadowking: [SHADOW_KING_SKILLS, THRONE_RAGE],
  ...Object.fromEntries(Object.entries(GREAT_BOSSES).map(([type, b]) => [type, [b.skills, GREAT_RAGE]])),
  ...Object.fromEntries(Object.entries(GRAND_KITS).map(([type, k]) => [type, [k.kit.skills, k.rage]])),
};

/** The names of the attacks of one that has its own. */
export const kitOf = (type) => Object.keys(KITS[type]?.[0] || {});

/** The plain blow and the plain shot World 1 runs for everything without attacks of its own (server/world.js). */
export const PLAIN = { wind: 0.55, strike: 0.35, rest: 0.55 };
const SHOT = { wind: FEL_BOLT.windMs / 1000, strike: FEL_BOLT.releaseMs / 1000, rest: FEL_BOLT.restMs / 1000 };
/** Those who stand off and shoot or throw: the same list the server keeps. */
export const THROWERS = new Set(['orcwarlock', 'gunner', 'darkelfhexer', 'darkdwarfbolt', 'darkelfmage', 'darkdwarfcannoneer', 'darkdwarfhunter', 'cyclopshurler', 'stoneseer', 'embercaster', 'flamecaller', 'hellcaller', 'embalmer', 'sunvizier', ...THRONE_CASTERS, ...GREAT_CASTERS, ...GRAND_THROWERS]);

/** The blow a World 1 state belongs to: { name, phase: 'wind' | 'strike', wind, strike, rest }, or null. */
export function blowIn(type, state, enraged = false) {
  if (state === 'windup' || state === 'attack') return { name: 'attack', phase: state === 'attack' ? 'strike' : 'wind', ...(THROWERS.has(type) ? SHOT : PLAIN) };
  const kit = KITS[type];
  if (!kit) return null;
  const wind = state.endsWith('wind') && kit[0][state.slice(0, -4)] ? state.slice(0, -4) : null;
  const s = kit[0][wind || state];
  return s ? { name: wind || state, phase: wind ? 'wind' : 'strike', wind: s.wind / (enraged ? kit[1] : 1), strike: s.strike, rest: 0.8, lunge: s.lunge || 0 } : null;
}

/** World 1 says the monster is now in `state`, and has been for `age` seconds. */
export function noteBlow(m, state, age = 0) {
  if (state === m.blowState) return;
  m.blowState = state;
  const now = blowIn(m.type, state, m.enraged || m.hp < m.maxHp / 2);
  const was = m.blow;
  if (now) {
    const same = was && was.name === now.name && now.phase === 'strike' && was.phase === 'wind';
    // Every blow has a number of its own, the same on every screen: the server's count as it began to wind up.
    const n = same ? was.n : (Number(m.stateN) || 0) - (now.phase === 'strike' ? 1 : 0);
    m.blow = { ...now, n, t: age, landed: same ? was.landed : false, glint: same ? was.glint : now.phase === 'strike' };
  } else if (was && state === 'recover' && was.phase === 'strike') Object.assign(was, { phase: 'rest', t: age });
  else m.blow = null;
}

/** Not told by World 1 (the landing tour runs its own attacks): the same blow, read off the state the monster is in. */
export function noteLocalBlow(m) {
  const st = m.state;
  if (st === m.localState) return;
  m.localState = st;
  m.blowState = null;
  if (/wind/i.test(st)) {
    m.localN = (m.localN || 0) + 1;
    m.blow = { name: 'local', phase: 'wind', ...PLAIN, n: m.localN, t: 0, landed: false, glint: false };
  } else if (m.blow?.phase === 'wind' && !/^(idle|chase|wander|recover|stagger|circle|swim)$/.test(st)) Object.assign(m.blow, { phase: 'strike', t: 0 });
  else if (m.blow?.phase === 'strike' && st === 'recover') Object.assign(m.blow, { phase: 'rest', t: 0 });
  else m.blow = null;
}

/** The blow World 1 told this screen of, with its own clock; null for one the landing tour runs. */
export const worldBlow = (m) => (m.blow && m.blow.name !== 'local' ? m.blow : null);

/** Seconds from the moment the blow lands, or null when there is none. */
export function blowTime(m) {
  const b = m.blow;
  if (!b) return null;
  return b.phase === 'wind' ? Math.min(-1e-4, b.t - b.wind) : b.phase === 'strike' ? b.t : b.strike + b.t;
}

/** Which of `n` ways it strikes this time; the first is its commonest. The same on every screen. */
export function strokeOf(m, n) {
  if (!(n > 1) || !m.blow || !(m.blow.n > 0)) return 0;
  const r = monsterDice(m, 'stroke', m.blow.n)();
  return r < 0.46 ? 0 : 1 + Math.min(n - 2, Math.floor(((r - 0.46) / 0.54) * (n - 1)));
}

export const smooth = (u) => u * u * (3 - 2 * u);
const EASE = { in: (u) => u * u, out: (u) => 1 - (1 - u) * (1 - u), io: smooth, lin: (u) => u, snap: (u) => 1 - Math.pow(1 - u, 3), drop: (u) => u * u * u };

/**
 * Where a run of keys is at `s`: [from, to, k], with k already eased. A key is [when, pose, ease]; `when` is seconds
 * from the moment the blow lands, and what comes before it stretches with the windup (written for one of `wrote`).
 */
export function keysAt(keys, s, wind = PLAIN.wind, wrote = PLAIN.wind) {
  const at = (k) => (k[0] < 0 ? (k[0] * wind) / wrote : k[0]);
  let i = 0;
  while (i < keys.length - 1 && s >= at(keys[i + 1])) i++;
  if (s <= at(keys[0]) || i === keys.length - 1) return [keys[i][1], keys[i][1], 0];
  const a = at(keys[i]);
  const b = at(keys[i + 1]);
  return [keys[i][1], keys[i + 1][1], EASE[keys[i + 1][2] || 'io'](Math.min(1, Math.max(0, (s - a) / Math.max(1e-4, b - a))))];
}
