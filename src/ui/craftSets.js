import { SETS, monsterById, setById } from '../data/catalog.js';
import { blueprintById } from '../data/leather.js';
import { patternById } from '../data/weaving.js';

/** The order a set's pieces are shown in. */
const SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots', 'cape', 'book', 'shield'];
const place = (g) => (SLOTS.indexOf(g.slot) + 1) || SLOTS.length + 1;
const setOrder = new Map(SETS.map((s, i) => [s.id, i]));

/** What a piece is listed under: its set, the pattern it is cut from, or the capes made of a monster's hide. */
function headOf(g) {
  const set = g.set && setById(g.set);
  if (set) return { key: set.id, title: set.name, from: monsterById(set.monster)?.name || '' };
  const p = patternById(g.pattern) || blueprintById(g.pattern);
  return p ? { key: p.id, title: p.name, from: '' } : { key: 'hidecapes', title: 'Capes of monster hide', from: '' };
}

/**
 * The pieces of a craft menu, set by set, so that a monster's whole set stands together with its level over it.
 * `cls` is each piece's state as the menu draws it: 'ready', 'locked', 'done', 'worn' or '' (short of something).
 * Sets with a piece that can be made now come first, then the ones within the hunter's level, the highest first, then
 * the ones still to come, the lowest first, and at last the sets that are all made.
 */
export function bySet(list, cls) {
  const groups = new Map();
  for (const g of list) {
    const head = headOf(g);
    if (!groups.has(head.key)) groups.set(head.key, { ...head, pieces: [] });
    groups.get(head.key).pieces.push(g);
  }
  return [...groups.values()].map((s) => {
    const levels = s.pieces.map((g) => g.reqSmith || 1);
    const states = s.pieces.map(cls);
    const made = states.filter((c) => c === 'done' || c === 'worn').length;
    const rank = states.includes('ready') ? 0 : made === states.length ? 3 : states.includes('') ? 1 : 2;
    s.pieces.sort((a, b) => place(a) - place(b) || a.reqSmith - b.reqSmith);
    return { ...s, lo: Math.min(...levels), hi: Math.max(...levels), made, rank };
  }).sort((a, b) => a.rank - b.rank || (a.rank === 2 ? a.lo - b.lo : b.hi - a.hi) || (setOrder.get(a.key) ?? 0) - (setOrder.get(b.key) ?? 0));
}

/** Whole sets, up to about `limit` pieces, and how many pieces are left for "Show more". */
export function firstSets(groups, limit) {
  let n = 0;
  const shown = groups.filter((s) => (n < limit ? ((n += s.pieces.length), true) : false));
  return { shown, left: groups.reduce((m, s) => m + s.pieces.length, 0) - n };
}

/** The line under a set's name: "Tiger · Leatherworking 10 to 15 · 2 of 5 made". */
export const setLine = (s, skill) => [s.from, `${skill} ${s.lo === s.hi ? s.lo : `${s.lo} to ${s.hi}`}`, s.made ? `${s.made} of ${s.pieces.length} made` : ''].filter(Boolean).join(' · ');
