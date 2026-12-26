import { GUARD, OPENING, WEAPON_WAYS } from '../data/arenaBlows.js';
import { esc, put } from './coliseumBits.js';
import { stateIcon } from './coliseumIcons.js';
import { keyFor } from './firstRun.js';
import { mountLessons } from './coliseumLessons.js';

const pct = (n) => `${Math.round(n * 100)}%`;
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** What a hunter presses to strike, evade and guard: the keys they have bound, or the buttons on a touch screen. */
export const keysOf = (game) => (game?.input?.touch
  ? { strike: 'the sword button', evade: 'the evade button', guard: 'the shield button' }
  : { strike: `the left mouse button or ${keyFor(game, 'attack', 'J')}`, evade: keyFor(game, 'evade', 'Space'), guard: keyFor(game, 'shield', 'Shift') });

/** The rules of a fight, plainly, with the keys that go with them: [{ icon, title, line }]. */
export function howRules(keys) {
  return [
    { icon: 'swift', title: 'Strike in threes', line: `Press ${keys.strike} again as each blow lands. The third is your finisher: slower to come, much harder, and it never misses. Wait too long and you start again from the first.` },
    { icon: 'guard', title: 'Hold your guard', line: `Hold ${keys.guard} and most of any blow from in front is stopped. Each one wears your guard down. Worn right through it breaks, and you stagger and have none for ${seconds(GUARD.brokenMs)}.` },
    { icon: 'ward', title: 'Guard at the last moment', line: `Raise it just before a blow lands and nothing gets through. Whoever struck you from close by is left staggering.` },
    { icon: 'haste', title: 'Watch for the finisher', line: `A closing ring over an opponent means their finisher is coming at you. Guard as it turns gold, press ${keys.evade} to roll away, or step out of reach.` },
    { icon: 'edge', title: 'Use the opening', line: `Evade a blow, or stop one at the last moment, and your next blow within ${seconds(OPENING.s * 1000)} hits ${pct(OPENING.more)} harder.` },
    { icon: 'burn', title: 'Get past a guard', line: 'Finishers wear a guard hardest, a hammer\'s most of all. Strike from the side or behind, or use skills that burn on the ground or fall from above: no guard stops those.' },
  ];
}

const beat = (w) => (w.hits ? w.gaps[0] : w.gap);
const weight = (w) => (w.hits ? w.hits[0] : w.share);
const all = Object.values(WEAPON_WAYS);
const span = (read) => { const n = all.map(read); return [Math.min(...n), Math.max(...n)]; };
/** How far along its kind a weapon is, for a bar: never quite empty. */
const along = (n, [lo, hi]) => 0.16 + 0.84 * ((n - lo) / (hi - lo || 1));
const BARS = [
  ['Blow', (w) => along(weight(w), span(weight))],
  ['Speed', (w) => 1.16 - along(beat(w), span(beat))],
  ['Reach', (w) => along(w.reach, span((x) => x.reach)), (w) => `${w.reach} m`],
  ['Guard', (w) => along(w.guard, span((x) => x.guard))],
];
const bars = (w) => BARS.map(([label, read, say]) => `<span class="col-stat"><b>${label}${say ? ` <small>${say(w)}</small>` : ''}</b><i><em style="width:${(Math.max(0.1, read(w)) * 100).toFixed(0)}%"></em></i></span>`).join('');

/** One line on the weapon in hand, for the moment before the gates open. */
export const armsLine = (w) => (w ? `<p class="col-arms-line"><b>${esc(w.name)}.</b> ${esc(w.finisher)}.</p>` : '');

export function howHtml({ way, keys }) {
  const row = (w) => `<li${w === way ? ' class="on"' : ''}><h5>${esc(w.name)}</h5><div>${bars(w)}</div><p>${esc(w.finisher)}.</p></li>`;
  const others = (list) => list.map(row).join('');
  return `<ol class="col-how">${howRules(keys).map((r) => `<li>${stateIcon(r.icon)}<div><b>${r.title}</b><p>${esc(r.line)}</p></div></li>`).join('')}</ol>
    ${way ? `<section class="col-mine"><small>In your hand</small><h4>${esc(way.name)}</h4><div>${bars(way)}</div><p>${esc(way.finisher)}.${way.hits ? '' : ` It strikes in single shots and has no finisher.${/bow/i.test(way.name) ? ' The Colosseum gives you the arrows: a match costs you none of your own.' : ''}`}</p></section>` : ''}
    <h4 class="col-sub">Blades and hammers</h4><ul class="col-ways">${others(all.filter((w) => w.hits))}</ul>
    <h4 class="col-sub">Bows and staves</h4><ul class="col-ways">${others(all.filter((w) => !w.hits))}</ul>`;
}

/** The board's page on how a fight goes: the lessons first, then the rules, with the weapon the hunter holds before the others. */
export function mountHow(page, coliseum, press) {
  page.innerHTML = '<section class="col-school"></section><div></div>';
  const [school, rules] = page.children;
  const lessons = mountLessons(school, coliseum, press);
  return {
    paint() {
      school.hidden = !coliseum.mmo.pvpLessons;
      if (!school.hidden) lessons.paint();
      put(rules, howHtml({ way: coliseum.combat.way(), keys: keysOf(coliseum.game) }));
    },
  };
}
