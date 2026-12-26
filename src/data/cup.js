/**
 * The Colosseum Cup: a knockout of one against one, twice an hour, for every hunter the Colosseum lets in. It is fought
 * on even footing (src/data/evenFooting.js), so a hunter of level 20 and one of level 90 stand in it together, and the
 * Colosseum's champions take the places nobody has signed up for, so it is held for one hunter as for sixteen. World 1
 * runs it (server/pvpCup.js); it moves no Combat Points.
 */

/** On the hour and at half past, by the same clock everywhere. */
export const CUP_EVERY_MS = 30 * 60_000;
/** Whoever has signed up is called this long before it begins, and must say that they are there. */
export const CUP_CALL_MS = 30_000;
/** Hunters who are free are told that somebody has signed up, this long before. */
export const CUP_TELL_MS = 3 * 60_000;
/** Between a hunter's last blow in one round and the next, at the least. */
export const CUP_REST_MS = 15_000;
/** A hunter who is not there when their round is due has this much longer. */
export const CUP_WAIT_MS = 25_000;
export const CUP_SIZES = [8, 16];
export const CUP_MOST = CUP_SIZES.at(-1);

/** The next Cup after a moment. */
export const cupAfter = (ms, every = CUP_EVERY_MS) => (Math.floor(ms / every) + 1) * every;

/** What a champion met there fights like, by how many rounds are left after it: the final last of all. */
const FOES = [
  { skill: 'hard', health: 0.8 },
  { skill: 'even', health: 0.9 },
  { skill: 'easy', health: 1 },
  { skill: 'easy', health: 0.85 },
];
export const roundsOf = (size) => Math.log2(size);
export const cupFoe = (size, round) => FOES[Math.min(FOES.length - 1, roundsOf(size) - 1 - round)];
const NAMES = ['Final', 'Semi-final', 'Quarter-final', 'First round'];
export const roundName = (size, round) => NAMES[Math.min(NAMES.length - 1, roundsOf(size) - 1 - round)];

/** The places of a bracket in the order they are given out: the first two at the two ends of it, the next two between them, and so on. */
export function placeOrder(size) {
  const bits = roundsOf(size);
  return Array.from({ length: size }, (_, i) => {
    let at = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) at |= 1 << (bits - 1 - b);
    return at;
  });
}
export const cupSize = (hunters) => CUP_SIZES.find((n) => hunters <= n) || CUP_MOST;

/**
 * An empty bracket for so many places: its rounds, each a list of ties { a, b, w }: the two places that meet, and the
 * one that won. `undefined` is not known yet, and null nobody at all.
 */
export const emptyRounds = (size) => Array.from({ length: roundsOf(size) }, (_, r) => Array.from({ length: size >> (r + 1) }, (_, i) => (r ? { a: undefined, b: undefined, w: undefined } : { a: i * 2, b: i * 2 + 1, w: undefined })));

/** Put a winner into a bracket, and into their next tie. Returns that tie, or null after the final. */
export function advance(rounds, r, i, w) {
  rounds[r][i].w = w;
  const next = rounds[r + 1]?.[i >> 1];
  if (!next) return null;
  next[i % 2 ? 'b' : 'a'] = w;
  return next;
}

/** What is kept of a hunter's Cups (state.pvp.cup): how many they fought in, rounds won there, finals reached and Cups won. */
export function normalizeCup(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const n = (v) => Math.min(99_999, Math.max(0, Math.floor(Number(v) || 0)));
  const played = n(src.played);
  const finals = Math.min(played, n(src.finals));
  return { played, rounds: n(src.rounds), finals, won: Math.min(finals, n(src.won)) };
}
