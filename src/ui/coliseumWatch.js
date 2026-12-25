import { TEAM_NAMES, arenaById } from '../data/arenas.js';
import { PVP_LEVEL } from '../data/pvpTiers.js';
import { el, esc, mmss, picture, put, text } from './coliseumBits.js';
import { championMark, eyeIcon } from './coliseumIcons.js';

/** What kind of match somebody may watch, in a few words. */
export const kindName = (m) => ({ cup: m.round ? `Colosseum Cup, ${m.round.toLowerCase()}` : 'Colosseum Cup', ranked: 'Ranked match', duel: m.even ? 'Duel on even footing' : 'Friendly duel', gauntlet: m.bout ? `Gauntlet, bout ${m.bout} of ${m.of}` : 'Gauntlet', practice: 'Practice', show: "Champions' bout" })[m.kind] || 'Match';

const listed = (names) => (names.length < 2 ? names[0] || 'A hunter' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** What a hunter out in the world is told when a match begins. */
export function begunLine({ mode, kind, names }) {
  const [a, b] = names;
  return { title: a.length < 2 ? `${listed([...a, ...b])} are fighting` : `${listed(a)} fight ${listed(b)}`, line: kind === 'cup' ? 'A match of the Colosseum Cup.' : kind === 'duel' ? 'A friendly duel in the Colosseum.' : `A ranked ${mode} in the Colosseum.` };
}

/** Whether a hunter may go and watch now: { ok, note }. Watching asks no level of anybody. World 1 has the last word (server/pvpWatch.js). */
export function watchState({ queue, offer, match, connected, dead } = {}) {
  const no = (note) => ({ ok: false, note });
  if (!connected) return no('Connect to World 1 first.');
  if (match) return no('Finish the match you are in first.');
  if (offer) return no('Answer the match you were offered first.');
  if (dead) return no('Get back on your feet first.');
  return { ok: true, note: queue ? `You keep your place on the ${queue.mode} list.` : '' };
}

const side = (team, n) => `<div class="t${n}">${team.map((f) => `<span class="${f.hp ? '' : 'out'}"><b>${championMark(f)}${esc(f.name)}</b><small>${f.level | 0}</small><i><em style="width:${Math.max(0, Math.min(100, f.hp | 0))}%"></em></i></span>`).join('')}</div>`;
const when = (ms) => (ms < 0 ? 'about to begin' : mmss(ms));

/** The board's page of matches that are on, and the champions' own bout for when there are none. */
export function mountWatch(page, coliseum, press) {
  const { mmo } = coliseum;
  page.innerHTML = `<p class="col-lead">See how other hunters fight. Nobody on the sand sees you, and you go back to where you stood. You need no level to watch.</p>
    <ul class="col-lives" data-lives></ul>
    <div class="col-showing"><img src="${picture('grand')}" alt="" draggable="false"><div><b>The champions fight each other</b><span data-show-say></span></div><button type="button" class="col-btn big" data-show>Watch the champions</button></div>
    <small class="col-note" data-say></small>`;
  const q = (sel) => page.querySelector(sel);
  press(q('[data-show]'), () => coliseum.spectate());
  return {
    paint() {
      const state = watchState({ queue: coliseum.queue, offer: coliseum.offer, match: coliseum.match, connected: mmo.ws?.readyState === 1, dead: !!coliseum.game?.player?.dead });
      const rows = coliseum.live.filter((m) => m.kind !== 'show');
      const show = coliseum.live.find((m) => m.kind === 'show');
      const html = rows.map((m) => `<li><img src="${picture(m.arena)}" alt="" draggable="false"><div class="what"><b>${esc(kindName(m))}</b><small>${esc(m.mode)} · ${esc(arenaById(m.arena).name)} · ${when(m.ms)}${m.watchers ? ` · ${eyeIcon()} ${m.watchers}` : ''}</small></div>
        <div class="who">${side(m.teams[0], 0)}<em>v</em>${side(m.teams[1], 1)}</div><button type="button" class="col-btn" data-see="${esc(m.id)}"${state.ok ? '' : ' disabled'}>Watch</button></li>`).join('') || '<li class="none"><span>No hunters are fighting right now.</span></li>';
      if (put(q('[data-lives]'), html)) for (const b of page.querySelectorAll('[data-see]')) press(b, () => coliseum.spectate(b.dataset.see));
      text(q('[data-show-say]'), show ? `On now in ${arenaById(show.arena).name}: ${listed(show.teams[0].map((f) => f.name))} against ${listed(show.teams[1].map((f) => f.name))}.` : "World 1's own champions, at their best, with every skill of their class. A bout begins when you sit down.");
      q('[data-show]').disabled = !state.ok;
      text(q('[data-say]'), state.note);
    },
  };
}

/** What the sign-up page says to a hunter too young to sign up. */
export const youngHtml = `<b>Not level ${PVP_LEVEL} yet?</b> You can watch any match, or the champions fighting each other, at any level.`;

/** In the stands: whom the picture stays with, a cheer for either team, and the way out. */
export function mountStands(root, coliseum, press) {
  const { mmo } = coliseum;
  const bar = el('col-stands', `<div class="col-follow"><button type="button" class="col-btn quiet" data-step="-1" aria-label="The one before">‹</button><span data-of aria-live="polite"></span><button type="button" class="col-btn quiet" data-step="1" aria-label="The next">›</button></div>
    <div class="col-cheers">${[0, 1].map((t) => `<button type="button" class="col-btn quiet t${t}" data-cheer="${t}">Cheer ${TEAM_NAMES[t]}</button>`).join('')}</div>
    <button type="button" class="col-btn quiet" data-home>Leave</button>`);
  root.append(bar);
  for (const b of bar.querySelectorAll('[data-step]')) press(b, () => coliseum.watch(null, Number(b.dataset.step)));
  for (const b of bar.querySelectorAll('[data-cheer]')) press(b, () => { coliseum.cheer(Number(b.dataset.cheer)); paint(true); });
  press(bar.querySelector('[data-home]'), () => mmo.sendPvp('pvp_leave'));
  // The arrow keys go round the fighters too. Nothing else on the keyboard has a use up here.
  const key = (e) => {
    if (!coliseum.spectating || coliseum.match.result || e.target?.closest?.('input, textarea, select') || coliseum.game?.hud?.panelOpen) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); coliseum.watch(null, step); }
  };
  document.addEventListener('keydown', key);
  function paint(on) {
    const m = coliseum.match;
    const show = on && !!m?.watching && !m.result;
    bar.classList.toggle('on', show);
    document.body.classList.toggle('col-watching', !!m?.watching);
    if (!show) return;
    text(bar.querySelector('[data-of]'), m.watch ? coliseum.fighter(m.watch)?.name || '' : 'All of them');
    const ready = coliseum.cheerReady();
    for (const b of bar.querySelectorAll('[data-cheer]')) b.disabled = !ready;
  }
  return { paint, dispose() { document.removeEventListener('keydown', key); document.body.classList.remove('col-watching'); } };
}

/** Watchers at the clock: an eye and how many, for the fighters as for each other. */
export const eyesHtml = (n) => (n > 0 ? `${eyeIcon()}${n}` : '');
export const eyesTitle = (n) => `${n} ${n === 1 ? 'hunter is' : 'hunters are'} watching`;
