import { GUARD, OPENING } from '../data/arenaBlows.js';
import { AFAR, LESSONS, LESSON_MASTER, lessonFor, normalizeLessons } from '../data/lessons.js';
import { championById } from '../data/champions.js';
import { coliseumTitle } from '../data/pvpTitles.js';
import { PVP_LEVEL } from '../data/pvpTiers.js';
import { clock, el, esc, put, text } from './coliseumBits.js';
import { stateIcon } from './coliseumIcons.js';
import { CLOTHES, championLook } from './coliseumPractice.js';
import { paintHunterPortrait } from './hunterPortrait.js';
import { keysOf } from './coliseumHow.js';

const MASTER = championById(LESSON_MASTER);
const ICONS = { threes: 'swift', guard: 'guard', evade: 'haste', perfect: 'ward', opening: 'edge', skills: 'might', shrine: 'mend', bout: 'iron' };
export const lessonIcon = (id) => stateIcon(ICONS[id]);

/** What to do in a lesson, with the hunter's own keys. */
export function lessonLine({ id, afar }, keys) {
  return {
    threes: afar ? `Press ${keys.strike} to shoot him. Only shots from ${AFAR} m or farther count.` : `Press ${keys.strike} again as each blow lands. Every third blow is a finisher.`,
    guard: `Face him and hold ${keys.guard}. Keep it up while he strikes.`,
    evade: `A ring closes over him when his finisher is coming. Press ${keys.evade} just before it lands.`,
    perfect: `Keep your guard down until the ring turns gold, then press ${keys.guard}.`,
    opening: `Evade his finisher or stop it at the last moment, then strike at once. That blow hits ${Math.round(OPENING.more * 100)}% harder.`,
    skills: 'Strike him with the class skills on your bar.',
    shrine: 'A shrine is waking. Follow its marker and stand on it when it opens.',
    bout: 'Now he fights back. Wear him down until he yields.',
  }[id] || '';
}
/** What went wrong, when World 1 could tell. */
export function missLine({ id, miss }, keys) {
  return {
    near: `Too close. Step back to ${AFAR} m or more.`,
    open: `That one got through. Turn to face him and hold ${keys.guard}.`,
    broke: `Your guard broke. It is back in ${Math.round(GUARD.brokenMs / 1000)} seconds. Lower it between blows and it mends.`,
    early: id === 'evade' ? 'Too early. Wait until the ring has nearly closed.' : 'Too early. Wait for the ring to turn gold.',
    late: id === 'opening' ? 'He hit you. Evade or stop his finisher first, then strike.' : id === 'evade' ? 'Too late. Move before the ring has closed.' : 'Too late. Raise it as the ring turns gold.',
    down: 'He had you on your knees. Catch your breath and go again. This time he yields sooner.',
  }[miss] || '';
}

/** What the page's button would do now: { ok, label, note }. World 1 has the last word (server/pvpLessons.js). */
export function lessonState(raw, { queue, offer, match, connected, dead, level } = {}) {
  const { done } = normalizeLessons(raw);
  const next = LESSONS.find((l) => !done.includes(l.id));
  const label = !done.length ? 'Begin the lessons' : next ? 'Go on with the lessons' : 'Take them again';
  const no = (note) => ({ ok: false, label, note });
  if (!connected) return no('Connect to World 1 first.');
  if (level < PVP_LEVEL) return no(`The Colosseum opens at level ${PVP_LEVEL}. You are level ${level}.`);
  if (match) return no('Finish the match you are in first.');
  if (offer) return no('Answer the match you were offered first.');
  if (dead) return no('Get back on your feet first.');
  return { ok: true, label, note: `Nobody falls and no Combat Points are at stake.${queue ? ` You keep your place on the ${queue.mode} list.` : ''}` };
}

/** The lessons on the board's page about fighting: what there is to learn, what is learned, and the way in. */
export function mountLessons(page, coliseum, press) {
  const { mmo } = coliseum;
  page.innerHTML = `<div class="col-master"><div class="col-face"></div><div><h4>${esc(MASTER.name)} ${esc(MASTER.title)} teaches you on the sand</h4><p data-say></p></div><button type="button" class="col-btn big" data-go></button></div>
    <ol class="col-lessons" data-list></ol>`;
  const q = (sel) => page.querySelector(sel);
  const begin = (id = null) => {
    if (coliseum.game?.voyage) { coliseum.game.hud?.toast?.('Finish your crossing first', 1800); return; }
    mmo.sendPvp('pvp_lesson', { do: 'start', ...(id ? { id } : {}) });
  };
  press(q('[data-go]'), () => begin());
  let face = false;
  return {
    paint() {
      if (!face) { face = true; paintHunterPortrait(q('.col-face'), MASTER.name, championLook(MASTER), CLOTHES[MASTER.cls], MASTER.cls); }
      const { done } = normalizeLessons(mmo.you?.pvp_lessons);
      const state = lessonState(mmo.you?.pvp_lessons, { queue: coliseum.queue, offer: coliseum.offer, match: coliseum.match, connected: mmo.ws?.readyState === 1, level: coliseum.level, dead: !!coliseum.game?.player?.dead });
      text(q('[data-go]'), state.label);
      q('[data-go]').disabled = !state.ok;
      text(q('[data-say]'), `${done.length ? `You have learned ${done.length} of ${LESSONS.length}. ` : 'Eight short lessons, about five minutes. '}${state.note}`);
      const afar = coliseum.combat.way()?.hits ? false : !!coliseum.combat.way();
      if (put(q('[data-list]'), LESSONS.map((l, i) => `<li class="${done.includes(l.id) ? 'done' : ''}"><button type="button" data-lesson="${l.id}"${state.ok ? '' : ' disabled'}>${lessonIcon(l.id)}<b>${i + 1}. ${esc(lessonFor(l.id, afar).name)}</b><small>${done.includes(l.id) ? 'Learned' : 'To learn'}</small></button></li>`).join(''))) {
        for (const b of page.querySelectorAll('[data-lesson]')) press(b, () => begin(b.dataset.lesson));
      }
    },
  };
}

/** What stands under the clock in a lesson: which it is, what to do, how often it has come off, and what went wrong. */
export function mountCoach(root, coliseum, press) {
  const { mmo } = coliseum;
  const card = el('col-coach', `<div class="top">${stateIcon('guard')}<b data-name></b><span class="pips" data-pips></span></div><p data-line></p>
    <div class="foot"><small data-of></small><button type="button" class="col-link" data-skip>Skip</button></div>`);
  card.setAttribute('aria-live', 'polite');
  root.append(card);
  const q = (sel) => card.querySelector(sel);
  press(q('[data-skip]'), () => mmo.sendPvp('pvp_lesson', { do: 'next' }));
  let at = '';
  return {
    paint(on) {
      const m = coliseum.match;
      const l = m?.lesson;
      const show = on && !!l && !m.result && !m.watching;
      card.classList.toggle('on', show);
      if (!show) return;
      const keys = keysOf(coliseum.game);
      const plain = lessonFor(l.id, l.afar);
      const learned = l.state === 'done';
      const missed = !learned && l.miss && clock() - l.missAt < 4200;
      if (card.dataset.id !== l.id) { card.dataset.id = l.id; card.querySelector('.top .col-ic').outerHTML = lessonIcon(l.id); }
      text(q('[data-name]'), learned ? `${plain.name}: learned` : plain.name);
      put(q('[data-pips]'), Array.from({ length: l.goal }, (_, i) => `<i class="${i < l.so ? 'on' : ''}"></i>`).join(''));
      card.classList.toggle('learned', learned);
      card.classList.toggle('missed', !!missed);
      text(q('[data-line]'), learned ? (l.n < l.of ? 'Well done. On to the next.' : 'Well done. That was the last of them.') : missed ? missLine(l, keys) : lessonLine(l, keys));
      text(q('[data-of]'), `Lesson ${l.n} of ${l.of}`);
      text(q('[data-skip]'), l.n < l.of ? 'Skip this one' : 'Finish');
      q('[data-skip]').disabled = learned;
      // How far down it reaches, for what stands under it.
      const foot = `${Math.round(card.getBoundingClientRect().bottom)}px`;
      if (foot !== at) root.style.setProperty('--coach', at = foot);
    },
  };
}

/** What the results say of the lessons just taken. */
export function lessonsResult({ learned = [], done = [], of = LESSONS.length, titles = [] }) {
  return `<section class="col-run"><div><b>${done.length >= of ? 'You know all he can teach you' : `You have learned ${done.length} of ${of}`}</b><span>${done.length >= of ? 'Sign up and try it on somebody who hits back.' : learned.length ? 'What you learned is kept. Take up the rest whenever you like.' : 'Take them up again whenever you like.'}</span></div></section>
    <ol class="col-lessons still">${LESSONS.map((l, i) => `<li class="${done.includes(l.id) ? 'done' : ''}"><div>${lessonIcon(l.id)}<b>${i + 1}. ${esc(l.name)}</b><small>${learned.includes(l.id) ? 'Learned just now' : done.includes(l.id) ? 'Learned' : 'To learn'}</small></div></li>`).join('')}</ol>
    ${titles.map((id) => `<p class="col-earned"><span>Title earned: <b>${esc(coliseumTitle(id)?.name || '')}</b></span><button type="button" class="col-btn" data-wear="${esc(id)}">Wear it</button></p>`).join('')}`;
}
