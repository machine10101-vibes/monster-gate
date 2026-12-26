/**
 * Ulfgar's lessons: how a fight in the coliseums goes (src/data/arenaBlows.js), learned on the sand, one thing at a time.
 * World 1 sets him to it, counts what the hunter does and keeps what they have learned (server/pvpLessons.js); every
 * screen reads the same list for what to say (src/ui/coliseumLessons.js). Nobody falls in a lesson, and no Combat
 * Points are won or lost.
 *
 *   goal    how many times it has to come off
 *   drill   what Ulfgar does meanwhile: 'stand' (nothing), 'blows' (one blow after another), 'finishers' (nothing but
 *           finishers, with time to breathe between them) or 'bout' (he fights, at his easiest)
 *   afar    the same lesson for a bow, a staff or a wand, which have no finisher
 */
export const LESSONS = [
  { id: 'threes', name: 'Strike in threes', goal: 3, drill: 'stand', afar: { name: 'Strike from afar', goal: 5 } },
  { id: 'guard', name: 'Hold your guard', goal: 4, drill: 'blows' },
  { id: 'evade', name: 'Evade a finisher', goal: 2, drill: 'finishers' },
  { id: 'perfect', name: 'Guard at the last moment', goal: 2, drill: 'finishers' },
  { id: 'opening', name: 'Use the opening', goal: 2, drill: 'finishers' },
  { id: 'skills', name: 'Class skills', goal: 3, drill: 'stand' },
  { id: 'shrine', name: 'Take a shrine', goal: 1, drill: 'stand' },
  { id: 'bout', name: 'Put it together', goal: 1, drill: 'bout' },
];
export const LESSON_IDS = LESSONS.map((l) => l.id);
/** Who gives them, and where. */
export const LESSON_MASTER = 'ulfgar';
export const LESSON_ARENA = 'grand';
/** From how far off a shot counts in the first lesson, metres. */
export const AFAR = 6;
/** In the bout he yields once he is worn down to this share of his health, and sooner each time he had the hunter down, so that everybody gets through it. */
export const yieldsAt = (downs = 0) => Math.min(0.8, 0.4 + 0.15 * downs);

/** A lesson as it is given to a hunter who strikes from close by or from afar: { id, name, goal, drill }, or null. */
export function lessonFor(id, ranged = false) {
  const l = LESSONS.find((x) => x.id === id);
  if (!l) return null;
  const { afar, ...plain } = l;
  return ranged && afar ? { ...plain, ...afar, afar: true } : plain;
}

/** What a hunter has learned, as it is saved (state.pvp.lessons): { done: [ids], each once, in the order they are taught }. */
export function normalizeLessons(raw) {
  const done = Array.isArray(raw?.done) ? raw.done : [];
  return { done: LESSON_IDS.filter((id) => done.includes(id)) };
}
export const learned = (raw, id) => { const { done } = normalizeLessons(raw); return { done: LESSON_IDS.filter((x) => x === id || done.includes(x)) }; };

/**
 * The lessons to go through from here: the one asked for and then whatever is still to learn after and before it; with
 * none asked for, whatever is still to learn; with nothing left, all of them again. `without` are left out.
 */
export function lessonPlan(raw, from = null, without = []) {
  const { done } = normalizeLessons(raw);
  const all = LESSON_IDS.filter((id) => !without.includes(id));
  const open = all.filter((id) => !done.includes(id));
  if (from && all.includes(from)) {
    const at = all.indexOf(from);
    const rest = [...all.slice(at + 1), ...all.slice(0, at)].filter((id) => open.includes(id));
    return [from, ...rest];
  }
  return open.length ? open : all;
}
