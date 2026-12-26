import { CUP_EVERY_MS, CUP_MOST, CUP_SIZES, cupAfter, normalizeCup, roundName, roundsOf } from '../data/cup.js';
import { championById } from '../data/champions.js';
import { coliseumTitle } from '../data/pvpTitles.js';
import { PVP_LEVEL } from '../data/pvpTiers.js';
import { className, clock, esc, mmss, picture, put, text } from './coliseumBits.js';
import { championMark, cupIcon } from './coliseumIcons.js';

/** "Ann", "Ann and Bea", "Ann, Bea and 3 others" */
export function namesLine(names, n = names.length) {
  const shown = names.slice(0, n > 3 ? 2 : 3);
  const rest = n - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} ${rest === 1 ? 'other' : 'others'}`;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0] || '';
}

/** What a match of the Cup is called. */
export const cupName = (c) => `Colosseum Cup · ${c.round}`;
/** "the Semi-final", as it stands in a sentence. */
const the = (round) => `the ${round.toLowerCase()}`;

/** What the page's button would do now: { ok, label, note, what }. World 1 has the last word (server/pvpCup.js). */
export function cupState(cup, { connected, dead, level, offer } = {}) {
  const no = (note, label = 'Enter the Cup') => ({ ok: false, label, note, what: null });
  if (!connected) return no('Connect to World 1 first.');
  if (!cup) return no('');
  if (cup.call && dead) return no('Get back on your feet first.', "I'm here");
  if (cup.call) return { ok: true, label: "I'm here", note: 'The Cup is calling. Answer, or it begins without you.', what: 'ready' };
  if (cup.in) return { ok: true, label: 'Take my name off', note: 'You are in. Go where you like until you are called, half a minute before it begins.', what: 'leave' };
  if (level < PVP_LEVEL) return no(`The Colosseum opens at level ${PVP_LEVEL}. You are level ${level}.`);
  if (cup.on && cup.you !== null && !cup.on.places[cup.you].out && cup.on.rounds.at(-1)[0].w === null) return no('You are still in the Cup that is on.');
  if (cup.signed >= CUP_MOST) return no(`All ${CUP_MOST} places are taken. Try the next one.`);
  if (offer) return no('Answer the match you were offered first.');
  return { ok: true, label: 'Enter the Cup', note: cup.signed ? '' : 'One hunter is enough. Champions take the empty places.', what: 'enter' };
}

/** Where a tie of the bracket stands: whether it is being fought, when it begins, or nothing yet. */
const tieSays = (x, t) => (x.w !== null ? '' : x.match ? 'live' : x.at !== null ? (x.at > t ? `In ${mmss(x.at - t + 999)}` : 'Starting') : '');

/** What stands above the bracket: the Cup being fought, or for a while after its final how it ended. */
export function cupOnHtml(on) {
  const w = on.rounds.at(-1)[0].w;
  if (w === null) return `The Cup that is on<small>${on.hunters === 1 ? 'One hunter' : `${on.hunters} hunters`} against the champions</small>`;
  return `The last Cup<small>${esc(on.places[w]?.name || 'Nobody')} won it</small>`;
}

/** The bracket, round by round from the left. `you` is the hunter's own place in it; `watch` whether they may go and see one now. */
export function bracketHtml(on, { you = null, t = clock(), watch = false } = {}) {
  const side = (x, at, k) => {
    if (at === null || at < 0) return `<span class="open">${at === null ? '' : 'Nobody'}</span>`;
    const p = on.places[at];
    const won = x.w === at;
    return `<span class="${won ? 'won' : x.w !== null ? 'out' : ''}${at === you ? ' me' : ''}" data-side="${k}">${championMark(p)}<b>${esc(p.name)}</b><small>${p.champion ? '' : p.level | 0}</small></span>`;
  };
  return `<div class="col-bracket s${on.size}" style="--rounds:${on.rounds.length}">${on.rounds.map((ties, r) => `<section><h5>${roundName(on.size, r)}</h5><ol>${ties.map((x) => {
    const says = tieSays(x, t);
    const mine = you !== null && (x.a === you || x.b === you);
    return `<li class="${says === 'live' ? 'live' : ''}${mine ? ' mine' : ''}${x.w !== null ? ' over' : ''}"><div>${side(x, x.a, 0)}${side(x, x.b, 1)}</div>${says === 'live' ? (watch && !mine ? `<button type="button" class="col-btn" data-see="${esc(x.match)}">Watch</button>` : '<em>Fighting</em>') : says ? `<em>${says}</em>` : ''}</li>`;
  }).join('')}</ol></section>`).join('')}</div>`;
}

/** Who has a place in the next one, and which are still open: the smallest bracket that holds them. */
export function placesHtml(names) {
  const size = CUP_SIZES.find((n) => n >= names.length) || CUP_SIZES.at(-1);
  return `<ol class="col-places">${Array.from({ length: size }, (_, i) => (names[i] ? `<li class="taken">${esc(names[i])}</li>` : `<li>${championMark({ champion: true })}Open</li>`)).join('')}</ol>`;
}

const cupWinner = (l) => {
  const m = Math.floor(l.ms / 60_000);
  return `${esc(l.name || 'Nobody')}${l.champion ? `, ${esc(championById(l.champion)?.title || 'a champion')},` : ''} won the last Cup ${m < 1 ? 'just now' : m === 1 ? 'a minute ago' : `${m} minutes ago`}.`;
};

/** The board's page of the Cup: when the next begins and who is in it, or the bracket of the one that is on. */
export function mountCup(page, coliseum, press, toStandings) {
  const { mmo } = coliseum;
  page.innerHTML = `
    <div class="col-cup-head"><img src="${picture('grand')}" alt="" draggable="false"><div class="col-cup-sign">${cupIcon()}</div>
      <div class="col-cup-when"><small data-when></small><b data-clock></b></div>
      <p>A knockout for up to ${CUP_MOST} hunters, twice an hour. Levels and gear are set aside: everybody has the same health and hits just as hard. Champions take the empty places, and the final is fought in the Grand Coliseum.</p></div>
    <div class="col-go"><button type="button" class="col-btn big" data-enter></button><small class="col-note" data-say></small><button type="button" class="col-link" data-board>Who has won the most</button></div>
    <div data-on></div>
    <h4 class="col-sub" data-sub></h4>
    <div data-next></div>
    <dl class="col-cup-sums" data-sums></dl>`;
  const q = (sel) => page.querySelector(sel);
  let what = null;
  press(q('[data-enter]'), () => {
    if (what === 'enter') coliseum.enterCup();
    else if (what === 'ready') coliseum.readyCup();
    else if (what === 'leave') coliseum.leaveCup();
  });
  press(q('[data-board]'), toStandings);
  return {
    paint() {
      const t = clock();
      const c = coliseum.cup;
      const left = c ? c.beginsAt - t : cupAfter(Date.now(), CUP_EVERY_MS) - Date.now();
      text(q('[data-when]'), c?.call ? 'It is calling you' : 'The next begins in');
      text(q('[data-clock]'), mmss(Math.max(0, left)));
      page.querySelector('.col-cup-head').classList.toggle('calling', !!c?.call);
      const state = cupState(c, { connected: mmo.ws?.readyState === 1, dead: !!coliseum.game?.player?.dead, level: coliseum.level, offer: coliseum.offer });
      what = state.what;
      const go = q('[data-enter]');
      text(go, state.label);
      go.disabled = !state.ok;
      go.classList.toggle('quiet', state.what === 'leave');
      text(q('[data-say]'), state.note);
      const watch = !!mmo.pvpWatch && !coliseum.match && !coliseum.offer && !coliseum.game?.player?.dead;
      if (put(q('[data-on]'), c?.on ? `<h4 class="col-sub">${cupOnHtml(c.on)}</h4>${bracketHtml(c.on, { you: c.you, t, watch })}` : '')) {
        for (const b of page.querySelectorAll('[data-see]')) press(b, () => coliseum.spectate(b.dataset.see));
      }
      const n = c?.signed || 0;
      put(q('[data-sub]'), `In the next one<small>${n ? `${n} ${n === 1 ? 'hunter' : 'hunters'} so far` : c?.last ? cupWinner(c.last) : 'Nobody has signed up yet'}</small>`);
      put(q('[data-next]'), placesHtml(c?.names || []));
      const rec = normalizeCup(c?.record || mmo.you?.pvp_cup);
      put(q('[data-sums]'), [['Cups won', rec.won], ['Finals', rec.finals], ['Rounds won', rec.rounds], ['Cups fought', rec.played]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''));
    },
  };
}

/** What the page a hunter signs up on says of the next Cup, in one line. */
export function cupLine(cup, t = clock()) {
  if (!cup) return '';
  const when = cup.in ? `You are in the next one, which begins in ${mmss(cup.beginsAt - t)}.` : cup.on ? 'One is being fought now.' : `The next begins in ${mmss(cup.beginsAt - t)}.`;
  return `<b>The Colosseum Cup.</b> ${when}${!cup.in && cup.names.length ? ` ${esc(namesLine(cup.names, cup.signed))} ${cup.signed === 1 ? 'is' : 'are'} in it.` : !cup.in ? ' A knockout in which levels and gear do not count.' : ''}`;
}

/** What the results say of the Cup after one of its matches: { head, line, again: { label, id } | null }. */
export function cupAfterMatch(coliseum, m, r, t = clock()) {
  const c = coliseum.cup;
  const path = coliseum.cupPath();
  const live = (c?.on?.rounds || []).flat().filter((x) => x.match && x.w === null && x.match !== m.id);
  const see = (x, label) => (x && coliseum.mmo.pvpWatch ? { label, id: x.match } : null);
  if (r.won && m.cup.final) return { head: 'The Cup is yours', line: 'Every hunter in the world hears of it.', again: null };
  if (!r.won) return { head: `Your Cup ends in ${the(m.cup.round)}`, line: c?.on && c.on.rounds.at(-1)[0].w === null ? 'It goes on without you.' : 'The next one begins on the hour or at half past.', again: see(live.at(-1), 'Watch the Cup') };
  if (!path || path.out) return { head: `${m.cup.round} won`, line: '', again: null };
  // World 1's word of the bracket comes a moment after the last blow.
  const next = path.won && path.r + 1 < roundsOf(c.on.size) ? { round: roundName(c.on.size, path.r + 1), foe: null, tie: null } : path;
  if (next.foe) {
    const wait = next.tie.at === null ? 0 : Math.max(0, next.tie.at - t);
    return { head: `You are through to ${the(next.round)}`, line: `You meet ${next.foe.name}${next.foe.champion ? ` ${championById(next.foe.champion)?.title || ''}` : `, a ${className(next.foe.cls).toLowerCase()}`} in ${mmss(wait + 999)}. You start in full health.`, again: null };
  }
  const i = c.on.rounds[path.r].indexOf(path.tie);
  const feeder = path.won ? null : [c.on.rounds[path.r - 1]?.[i * 2], c.on.rounds[path.r - 1]?.[i * 2 + 1]].find((x) => x && x.match && x.w === null);
  return { head: `You are through to ${the(next.round)}`, line: 'Your opponent is still being decided. Stay here, or go anywhere: you will be fetched when it begins.', again: see(feeder, 'Watch their match') };
}

/** The same as markup, with any titles a won Cup brought. */
export function cupResultHtml(says, { titles = [], rounds = 3, won = 0, lost = false } = {}) {
  return `<section class="col-run">${cupIcon()}<div><b>${esc(says.head)}</b><span>${esc(says.line)}</span></div><div class="col-track" role="img" aria-label="${won} of ${rounds} rounds won">${Array.from({ length: rounds }, (_, i) => `<i class="${i < won ? 'won' : i === won && lost ? 'lost' : ''}"></i>`).join('')}</div></section>
    ${titles.map((id) => `<p class="col-earned"><span>Title earned: <b>${esc(coliseumTitle(id)?.name || '')}</b></span><button type="button" class="col-btn" data-wear="${esc(id)}">Wear it</button></p>`).join('')}`;
}

/** What is said of the Cup to a hunter out in the world: { title, line }, for a word that one is coming and for its call. */
export const cupSoonLine = (s, t = clock()) => ({ title: `The Colosseum Cup begins in ${mmss(s.beginsAt - t)}`, line: `${s.n > 1 ? `${s.name} and ${s.n - 1} ${s.n === 2 ? 'other are' : 'others are'}` : `${s.name} is`} in it. Levels and gear do not count.` });
/** And while they are in one: when it begins, or whom they wait for. */
export function cupPill(coliseum, t = clock()) {
  const c = coliseum.cup;
  if (!c) return '';
  const path = coliseum.cupPath();
  if (path && !path.out && !path.champion) {
    const on = c.on;
    const r = path.won ? path.r + 1 : path.r;
    const round = roundName(on.size, r);
    if (!path.won && path.tie.match) return '';
    if (path.foe && !path.won) return path.tie.at !== null && path.tie.at > t ? `${round} against ${path.foe.name} in ${mmss(path.tie.at - t + 999)}` : `${round} against ${path.foe.name}: come to the sand`;
    return `${round}: your opponent is being decided`;
  }
  return c.in ? `Colosseum Cup in ${mmss(c.beginsAt - t)}` : '';
}
