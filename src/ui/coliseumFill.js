import { STAND_IN_TOP } from '../data/standIns.js';
import { rankLetter } from '../data/pvpRank.js';
import { clock, mmss } from './coliseumBits.js';

/** What is said of champions who take the places nobody signed up for (src/data/standIns.js). */

/** To a hunter on a list: when they step in, or that they will not. */
export function fillLine(queue, { practising = false } = {}, t = clock()) {
  if (queue.fillAt === null || queue.fillAt === undefined) return 'Waiting for hunters only.';
  if (practising) return 'Champions will not call you away. Hunters will.';
  const who = queue.needed <= 2 ? 'A champion fights you' : 'Champions take the empty places';
  return queue.fillAt - t > 0 ? `${who} in ${mmss(queue.fillAt - t + 999)}.` : `${who} now.`;
}
/** The same in a word, for the pill a hunter sees out in the world. */
export const fillPill = (queue, { practising = false } = {}, t = clock()) => (Number.isFinite(queue.fillAt) && !practising && queue.fillAt > t ? ` · ${queue.needed <= 2 ? 'a champion' : 'champions'} in ${mmss(queue.fillAt - t + 999)}` : '');

/** The head of an offer, and who takes the empty places in it. */
export function offerWords(o) {
  if (o.practice) return { head: 'Your party is going in for practice', line: '' };
  if (!o.champions) return { head: 'Your opponents are here', line: '' };
  const one = o.champions === 1;
  const alone = o.required === 1;
  return {
    head: alone ? 'Nobody else has signed up' : 'Your match is ready',
    line: `${one ? 'A champion takes' : `${o.champions} champions take`} the empty ${one ? 'place' : 'places'}. You fight for Combat Points.`,
  };
}

/** Whether everybody on the other side was a champion. */
export const againstChampions = (result, team) => {
  const foes = (result.fighters || []).filter((f) => f.team !== team);
  return foes.length > 0 && foes.every((f) => f.champion);
};
/** For the results of a hunter whom champions can bring no further. */
export function toppedLine(result, team) {
  const mine = result.mine;
  if (!mine || !againstChampions(result, team) || mine.points < STAND_IN_TOP) return '';
  return `. Champions bring nobody past rank ${rankLetter(STAND_IN_TOP)}: beat hunters to climb on`;
}
