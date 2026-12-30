import { ARENAS, TEAM_NAMES, arenaById } from '../data/arenas.js';
import { rankProgress } from '../data/combatPoints.js';
import { normalizePvpLog } from '../data/pvpLog.js';
import { REVEAL_LEAVES_MS } from '../systems/coliseum.js';
import { PVP_LEVEL, PVP_TIERS, pvpTier, pvpTierById, tierRange } from '../data/pvpTiers.js';
import { readPvpPrefs, writePvpPref } from '../systems/pvpPrefs.js';
import { teamUnavailable, className, clock, el, esc, mmss, num, picture, put, text } from './coliseumBits.js';
import { mountBattle } from './coliseumBattle.js';
import { mountNotices } from './coliseumNotices.js';
import { championLook, mountPractice, practiceName } from './coliseumPractice.js';
import { gauntletName, gauntletResult, mountGauntlet } from './coliseumGauntlet.js';
import { championById } from '../data/champions.js';
import { championMark, cupIcon, eyeIcon, powerIcon, stateIcon } from './coliseumIcons.js';
import { SHRINE_POWERS } from '../data/arenaSkills.js';
import { BOARDS, battlesHtml, standingsHtml } from './coliseumRecord.js';
import { paintHunterPortrait } from './hunterPortrait.js';
import { mountVale } from './vale.js';
import { eyesHtml, eyesTitle, kindName, mountStands, mountWatch, youngHtml } from './coliseumWatch.js';
import { advice, mountStory, tipHtml } from './coliseumStory.js';
import { cupAfterMatch, cupLine, cupName, cupResultHtml, mountCup } from './coliseumCup.js';
import { mountDuelAsk } from './coliseumDuel.js';
import { armsLine, keysOf, mountHow } from './coliseumHow.js';
import { fillLine, offerWords, toppedLine } from './coliseumFill.js';
import { lessonsResult } from './coliseumLessons.js';
import { LESSONS, normalizeLessons } from '../data/lessons.js';

export { mmss, put } from './coliseumBits.js';
/** How long the last blow is looked at before the results come up over it. */
const RESULTS_AFTER_MS = 1700;
/** The standings are asked for again this often while they are being read. */
const STANDINGS_EVERY_MS = 30_000;

/** The events a hunter can sign up for. */
export const EVENTS = [
  { mode: '1v1', size: 1, title: 'Solo Duel', line: 'One hunter a side. Nobody is coming to help you.' },
  { mode: '2v2', size: 2, title: 'Pairs', line: 'Two a side. Bring a friend, or come alone and be given a partner.' },
  { mode: '3v3', size: 3, title: 'Trios', line: 'Three a side. Bring a party, or fill a place in one.' },
];

/**
 * What a hunter may do about one event now: { ok, label, note }. World 1 has the last word (server/pvp.js); this is so
 * nobody has to be turned down to find out.
 */
export function signUpState(event, { me, party, queue, connected, dead, level } = {}) {
  if (!connected) return { ok: false, label: 'Sign up', note: 'Connect to World 1 to sign up.' };
  if (level < PVP_LEVEL) return { ok: false, label: `Level ${PVP_LEVEL}`, note: `You are level ${level}.` };
  if (queue) return { ok: false, label: queue.mode === event.mode ? 'Signed up' : 'Sign up', note: queue.mode === event.mode ? 'You are on this list.' : 'You are on another list.' };
  if (dead) return { ok: false, label: 'Sign up', note: 'Get back on your feet first.' };
  const n = party?.members?.length || 0;
  if (event.size === 1) return { ok: true, label: 'Sign up', note: n > 1 ? 'You fight alone, without your party.' : 'You fight alone.' };
  if (n < 2) return { ok: true, label: 'Sign up alone', note: event.size === 2 ? 'You will be given a partner.' : 'You will be given a team.' };
  if (n > event.size) return { ok: false, label: 'Sign up', note: `Your party has ${n}. A team here holds ${event.size}.` };
  const note = teamUnavailable(party.members);
  if (note) return { ok: false, label: 'Sign up', note };
  if (party.leader !== me) return { ok: false, label: 'Sign up', note: 'Your party leader signs the team up.' };
  return { ok: true, label: 'Sign up your party', note: n === event.size ? 'Your party is a full team.' : `Your party of ${n} will be given one more.` };
}

/** What kind of match it is, in a word or two. */
export const matchName = (m) => (m.kind === 'show' ? `${kindName(m)} · ${m.mode}` : m.gauntlet ? gauntletName(m.gauntlet) : m.cup ? cupName(m.cup) : m.lesson ? "Ulfgar's lessons" : m.practice ? practiceName(m.practice) : m.friendly ? (m.even ? 'Duel on even footing' : 'Friendly duel') : m.mode);

/** How a match ended, in one line. */
export function endLine(result) {
  const name = TEAM_NAMES[result.winner];
  if (result.reason === 'lessons') return 'Ulfgar puts up his sword.';
  if (result.reason === 'forfeit') return `${TEAM_NAMES[1 - result.winner]} walked out. ${name} wins.`;
  if (result.reason === 'disconnect') return `${TEAM_NAMES[1 - result.winner]} lost their connection. ${name} wins.`;
  if (result.reason === 'sudden') return `Nobody was left standing. ${name} held out longest.`;
  const up = (result.fighters || []).filter((f) => f.team === result.winner && f.standing);
  const who = up.some((f) => f.champion) ? 'fighters' : 'hunters';
  return up.length === 1 ? `${up[0].name} is the last ${who.slice(0, -1)} standing.` : `${name} still has ${up.length} ${who} standing.`;
}

/** The rows of the results: each team's fighters, best first, the winners' team on top. */
export function resultTeams(result) {
  const worth = (f) => f.kills * 1000 + f.dealt;
  return [result.winner, 1 - result.winner].map((team) => ({
    team, name: TEAM_NAMES[team], won: team === result.winner,
    fighters: (result.fighters || []).filter((f) => f.team === team).sort((a, b) => worth(b) - worth(a)),
  }));
}

/**
 * What "again" means from the results: { ok, label, note }. After a match for points it is the same list once more;
 * after a duel it is the same opponent, once both have asked; after practice, another with the champions.
 */
export function againState(match, { me, party } = {}) {
  const again = match.result?.again;
  // The Gauntlet goes on with the next on the week's card, or begins again from the first.
  const run = match.result?.gauntlet;
  if (run) return run.next ? { ok: true, label: `Fight ${run.next.name}`, note: 'Your run waits half an hour if you leave now.' } : { ok: true, label: 'Start a new run', note: '' };
  // The Cup goes on by itself: what there is to do meanwhile is to see the others fight.
  if (match.cup) return { ok: true, label: '', note: '' };
  if (match.result?.lesson) return { ok: true, label: match.result.lesson.done.length < match.result.lesson.of ? 'Learn the rest' : 'Take them again', note: '' };
  if (match.practice) {
    const friends = [...match.fighters.values()].filter((f) => f.team === match.team && !f.champion && f.id !== me && !f.left);
    if (!again?.ids?.includes(me)) return { ok: true, label: 'Fight again', note: again?.ids?.length ? 'Your party wants to go again.' : '' };
    return { ok: false, label: 'Fight again', note: `Waiting for ${friends.filter((f) => !again.ids.includes(f.id)).map((f) => f.name).join(' and ') || 'your party'}.` };
  }
  if (match.friendly) {
    const foe = [...match.fighters.values()].find((f) => f.team !== match.team);
    const name = foe?.name || 'Your opponent';
    if (again?.gone || foe?.left) return { ok: false, label: 'Rematch', note: `${name} has gone home.` };
    if (again?.ids?.includes(me)) return { ok: false, label: 'Rematch', note: `Waiting for ${name}.` };
    return { ok: true, label: 'Rematch', note: again?.ids?.length ? `${name} wants a rematch.` : '' };
  }
  const state = signUpState(EVENTS.find((e) => e.mode === match.mode) || EVENTS[0], { me, party, connected: true });
  return { ok: state.ok, label: 'Fight again', note: state.ok ? '' : state.note };
}

/** The same for whoever only watched: another of the champions' bouts, or word that they will see it if these fight on. */
export function seenState(match) {
  if (match.kind === 'show') return { ok: true, label: 'Watch another bout', note: '' };
  const again = match.result?.again;
  const names = [...match.fighters.values()].filter((f) => again?.ids?.includes(f.id)).map((f) => f.name);
  return { ok: false, label: '', note: match.kind === 'ranked' || match.cup || again?.gone ? '' : names.length ? `${names.join(' and ')} would fight again.` : 'If they fight again, you will see it.' };
}

/**
 * Everything the Colosseum puts on the screen: the sign-up board, the ready check, the coliseum's name as a match
 * begins, both teams' health through it, and how it went.
 */
export function mountColiseum(coliseum) {
  const host = document.getElementById('app') || document.body;
  const mmo = coliseum.mmo;
  const root = el('col-root');
  root.id = 'coliseum-ui';
  host.append(root);
  const press = (node, fn) => node.addEventListener('click', (e) => { e.stopPropagation(); coliseum.game?.audio?.select?.(); fn(e); });

  /* ------------------------------------------------ the board ------------------------------------------------ */

  const board = el('col-board', `
    <div class="col-shade" data-close></div>
    <div class="col-card" data-panel role="dialog" aria-label="Gilantre Colosseum">
      <button type="button" class="col-x" data-close aria-label="Close">✕</button>
      <header class="col-head">
        <div><small>Hunter against hunter</small><h2>Gilantre Colosseum</h2></div>
        <div class="col-points" data-points></div>
      </header>
      <nav class="col-tabs" role="tablist" data-tabs>${[['fight', 'Sign up'], ['cup', 'Cup'], ['gauntlet', 'Gauntlet'], ['practice', 'Practice'], ['watch', 'Watch'], ['vale', 'Glassfall Vale'], ['standings', 'Standings'], ['battles', 'My battles'], ['how', 'How to fight']].map(([id, label]) => `<button type="button" role="tab" data-tab="${id}">${label}</button>`).join('')}</nav>
      <div class="col-page" data-page="cup"><div class="col-scroll" data-cup-page></div></div>
      <div class="col-page" data-page="gauntlet"><div class="col-scroll" data-gauntlet></div></div>
      <div class="col-page" data-page="practice" data-practice></div>
      <div class="col-page" data-page="watch"><div class="col-scroll" data-watch-page></div></div>
      <div class="col-page vale-page" data-page="vale" data-vale></div>
      <div class="col-page" data-page="standings"><div class="col-chips" role="group" aria-label="Which standings">${BOARDS.map((b) => `<button type="button" data-ladder="${b.id}">${b.label}</button>`).join('')}</div><div class="col-scroll" data-standings></div></div>
      <div class="col-page" data-page="battles"><div class="col-scroll" data-battles></div></div>
      <div class="col-page" data-page="how"><div class="col-scroll" data-how></div></div>
      <div class="col-tiers" data-page="fight"><p data-tier></p><div>${PVP_TIERS.map((t) => `<i data-tier-id="${t.id}">${tierRange(t)}</i>`).join('')}</div></div>
      <div class="col-status" data-status aria-live="polite"></div>
      <button type="button" class="col-lone" data-page="fight" data-new>${stateIcon('guard')}<span></span><em>Lessons</em></button>
      <div class="col-events" data-page="fight">${EVENTS.map((e) => `
        <article class="col-event" data-event="${e.mode}">
          <div class="col-pips" aria-hidden="true"><span class="t0">${'<i></i>'.repeat(e.size)}</span><b>vs</b><span class="t1">${'<i></i>'.repeat(e.size)}</span></div>
          <h3>${e.mode}<em>${e.title}</em></h3>
          <p>${e.line}</p>
          <div class="col-live" data-live></div>
          <button type="button" class="col-btn" data-queue="${e.mode}">Sign up</button>
          <small class="col-note" data-note></small>
        </article>`).join('')}
      </div>
      <button type="button" class="col-lone" data-page="fight" data-cup-line>${cupIcon()}<span></span><em>The Cup</em></button>
      <button type="button" class="col-lone" data-page="fight" data-lone>${championMark({ champion: true })}<span></span><em></em></button>
      <button type="button" class="col-lone" data-page="fight" data-young>${eyeIcon()}<span>${youngHtml}</span><em>Watch</em></button>
      <div class="col-grounds" data-page="fight"><small>The ground is drawn at random when the match is made</small>
        <div>${ARENAS.map((a) => `<figure title="${esc(a.line)}"><img src="${picture(a.id)}" alt="" loading="lazy" draggable="false"><figcaption>${esc(a.name)}</figcaption></figure>`).join('')}</div>
      </div>
      <div class="col-hears" data-page="fight" data-hears>
        <label><input type="checkbox" data-pref="calls"> Tell me who is waiting or fighting</label>
        <label><input type="checkbox" data-pref="duels"> Let hunters challenge me to a duel</label>
        <label data-filled><input type="checkbox" data-pref="fill"> Let champions take empty places in my matches</label>
        <label data-watched><input type="checkbox" data-pref="watched"> Let hunters watch my matches</label>
      </div>
      <footer class="col-rules" data-page="fight"><span>The last team standing wins Combat Points, which set your Hunter rank.</span><span>Class skills work on the sand; potions and talents do not. First to a waking shrine takes its power.</span><button type="button" class="col-link" data-how-line>How to fight</button><button type="button" class="col-link" data-manage-team>Manage your party</button></footer>
    </div>`, 'section');
  board.id = 'gilantre-pvp-board';
  board.style.display = 'none';
  root.append(board);
  const q = (sel) => board.querySelector(sel);
  for (const b of board.querySelectorAll('[data-close]')) press(b, () => mmo.hidePvpPanel());
  for (const b of board.querySelectorAll('[data-queue]')) press(b, () => mmo.queuePvp(b.dataset.queue));
  press(q('[data-manage-team]'), () => {
    mmo.hidePvpPanel();
    const g = coliseum.game;
    if (g) g.socialTeamTab = true;
    g?.hud?.openPanel?.('friends', g);
  });
  let tab = 'fight';
  let ladder = 'all';
  let askedLadder = 0;
  const show = (id) => {
    tab = id;
    askedLadder = 0;
    paint();
  };
  for (const b of board.querySelectorAll('[data-tab]')) press(b, () => show(b.dataset.tab));
  press(q('[data-lone]'), () => show(mmo.pvpGauntlet ? 'gauntlet' : 'practice'));
  const practice = mountPractice(q('[data-practice]'), coliseum, press);
  const gauntlet = mountGauntlet(q('[data-gauntlet]'), coliseum, press, () => { ladder = 'gauntlet'; show('standings'); });
  const cup = mountCup(q('[data-cup-page]'), coliseum, press, () => { ladder = 'cup'; show('standings'); });
  press(q('[data-cup-line]'), () => show('cup'));
  const how = mountHow(q('[data-how]'), coliseum, press);
  press(q('[data-new]'), () => show('how'));
  press(q('[data-how-line]'), () => show('how'));
  press(q('[data-young]'), () => show('watch'));
  const seeing = mountWatch(q('[data-watch-page]'), coliseum, press);
  // Glassfall Vale, the battlefield: its muster on this board, and its own tally, map and results in a battle.
  const vale = mountVale(root, coliseum, press, q('[data-vale]'));
  for (const b of board.querySelectorAll('[data-ladder]')) press(b, () => { ladder = b.dataset.ladder; show('standings'); });
  for (const b of board.querySelectorAll('[data-pref]')) {
    b.addEventListener('click', (e) => e.stopPropagation());
    b.addEventListener('change', () => mmo.sendPvpPrefs(writePvpPref(b.dataset.pref, b.checked)));
  }
  let asked = 0;
  const paintBoard = () => {
    if (board.style.display === 'none') return;
    const t = clock();
    // A World 1 from before duels and standings has neither to show.
    const more = !!mmo.pvpDuels;
    const champions = !!mmo.pvpPractice;
    // Nor does one from before the vale have a muster.
    const field = !!mmo.you?.pvp_field;
    const runs = !!mmo.pvpGauntlet;
    const looks = !!mmo.pvpWatch;
    const level = coliseum.level;
    const cups = !!mmo.pvpCup;
    const craft = !!mmo.pvpCraft;
    // Whoever has not fought here, and has not been taught yet, is shown the way to that first.
    const taught = normalizeLessons(mmo.you?.pvp_lessons).done.length;
    const fresh = !!mmo.pvpLessons && level >= PVP_LEVEL && taught < LESSONS.length && !normalizePvpLog(mmo.you?.pvp_log).recent.length;
    if ((!runs && ladder === 'gauntlet') || (!cups && ladder === 'cup')) ladder = 'all';
    if (!more || (tab === 'cup' && !cups) || (tab === 'gauntlet' && !runs) || (tab === 'practice' && !champions) || (tab === 'watch' && !looks) || (tab === 'vale' && !field) || (tab === 'how' && !craft)) tab = 'fight';
    q('[data-tabs]').hidden = !more;
    for (const b of board.querySelectorAll('[data-tab]')) { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', String(b.dataset.tab === tab)); b.hidden = (b.dataset.tab === 'cup' && !cups) || (b.dataset.tab === 'practice' && !champions) || (b.dataset.tab === 'gauntlet' && !runs) || (b.dataset.tab === 'watch' && !looks) || (b.dataset.tab === 'vale' && !field) || (b.dataset.tab === 'how' && !craft); }
    for (const p of board.querySelectorAll('[data-page]')) p.hidden = p.dataset.page !== tab || (!more && p.hasAttribute('data-hears')) || ((!champions || !!coliseum.queue || level < PVP_LEVEL || fresh) && p.hasAttribute('data-lone')) || ((!fresh || !!coliseum.queue) && p.hasAttribute('data-new')) || (!(looks && level < PVP_LEVEL) && p.hasAttribute('data-young')) || (!(cups && level >= PVP_LEVEL && !!coliseum.cup) && p.hasAttribute('data-cup-line'));
    q('[data-watched]').hidden = !looks;
    q('[data-filled]').hidden = !mmo.pvpFill;
    put(q('[data-new] span'), `<b>New to the sand?</b> Ulfgar teaches you to strike, guard and evade in about five minutes.${taught ? ` You have learned ${taught} of ${LESSONS.length}.` : ''}`);
    q('[data-how-line]').hidden = !craft;
    put(q('[data-lone] span'), `<b>${mmo.pvpFill ? 'Alone against ten.' : 'Nobody about?'}</b> ${runs ? 'Run the Gauntlet: ten champions in a row, the same ten for every hunter this week.' : "The Colosseum's champions will fight you now, at your own level."}`);
    text(q('[data-lone] em'), runs ? 'Gauntlet' : 'Practice');
    if (cups) put(q('[data-cup-line] span'), cupLine(coliseum.cup));
    if (tab === 'cup') cup.paint();
    if (tab === 'practice') practice.paint();
    if (tab === 'gauntlet') gauntlet.paint();
    if (tab === 'watch') seeing.paint();
    if (tab === 'vale') vale.paintPage();
    if (tab === 'how') how.paint();
    if (tab === 'standings') {
      if (t - askedLadder > STANDINGS_EVERY_MS) {
        askedLadder = t;
        mmo.sendPvp('pvp_standings', { board: ladder });
      }
      for (const b of board.querySelectorAll('[data-ladder]')) { b.classList.toggle('on', b.dataset.ladder === ladder); b.hidden = (b.dataset.ladder === 'gauntlet' && !runs) || (b.dataset.ladder === 'cup' && !cups); }
      put(q('[data-standings]'), standingsHtml(coliseum.standings[ladder], ladder));
    } else if (tab === 'battles') put(q('[data-battles]'), battlesHtml(normalizePvpLog(mmo.you?.pvp_log).recent, Date.now()));
    if (t - asked > 3000) {
      asked = t;
      mmo.sendPvp('pvp_status');
    }
    const points = Number(mmo.you?.pvp_rating) || 1000;
    const rank = rankProgress(points);
    put(q('[data-points]'), `<span class="col-rank r-${rank.letter}">${rank.letter}</span><div><b>${num(points)}</b> Combat Points<i class="col-bar"><em style="width:${(rank.into * 100).toFixed(1)}%"></em></i><small>${rank.next ? `${num(rank.left)} to rank ${rank.next}` : 'The highest rank'} · ${mmo.you?.pvp_wins | 0} won, ${mmo.you?.pvp_losses | 0} lost</small></div>`);
    const connected = mmo.ws?.readyState === 1;
    const queue = coliseum.queue;
    // On a list, the tier they signed up in; it stays theirs there if they gain a level meanwhile.
    const tier = pvpTierById(queue?.tier) || pvpTier(level);
    put(q('[data-tier]'), tier ? `You fight hunters of <b>levels ${tierRange(tier)}</b>. A party signs up in one tier.${mmo.pvpFill && readPvpPrefs().fill ? ' If too few sign up, champions take the empty places.' : ''}` : `<b>The Colosseum opens at level ${PVP_LEVEL}.</b> ${level ? `You are level ${level}.` : ''}`);
    for (const i of board.querySelectorAll('[data-tier-id]')) i.classList.toggle('on', Number(i.dataset.tierId) === tier?.id);
    for (const e of EVENTS) {
      const card = q(`[data-event="${e.mode}"]`);
      const state = signUpState(e, { me: mmo.you?.id, party: mmo.party, queue, connected, level, dead: !!coliseum.game?.player?.dead });
      const waiting = coliseum.traffic?.waiting?.[e.mode] || 0;
      const fighting = coliseum.traffic?.fighting?.[e.mode] || 0;
      put(card.querySelector('[data-live]'), `<span${waiting ? ' class="on"' : ''}>${waiting} waiting</span><span${fighting ? ' class="hot"' : ''}>${fighting} ${fighting === 1 ? 'match' : 'matches'} on</span>`);
      const btn = card.querySelector('[data-queue]');
      text(btn, state.label);
      btn.disabled = !state.ok || !!coliseum.offer;
      text(card.querySelector('[data-note]'), state.note);
      card.classList.toggle('on', queue?.mode === e.mode);
    }
    const status = q('[data-status]');
    status.classList.toggle('waiting', !!queue);
    if (queue) {
      if (put(status, `<i class="col-spin"></i><div><b>On the ${esc(queue.mode)} list${tier ? `, levels ${tierRange(tier)}` : ''}</b><span data-wait></span></div><button type="button" class="col-btn" data-meanwhile></button><button type="button" class="col-btn quiet" data-cancel>Leave the list</button>`)) {
        press(status.querySelector('[data-cancel]'), () => mmo.sendPvp('pvp_cancel'));
        press(status.querySelector('[data-meanwhile]'), () => show(status.querySelector('[data-meanwhile]').dataset.to));
      }
      // Whoever is new here is better served by a lesson meanwhile than by a fight.
      const meanwhile = status.querySelector('[data-meanwhile]');
      meanwhile.dataset.to = fresh ? 'how' : 'practice';
      text(meanwhile, fresh ? 'Learn while you wait' : 'Practice while you wait');
      meanwhile.hidden = !champions || tab === meanwhile.dataset.to;
      text(status.querySelector('[data-wait]'), `${queue.note ? `${queue.note} ` : ''}${Math.min(queue.waiting || queue.size, queue.needed)} of ${queue.needed} hunters · ${mmss(t - queue.since)}${mmo.pvpFill ? `. ${fillLine(queue, { practising: !!coliseum.match }, t)}` : ''}`);
    } else put(status, coliseum.notice ? `<div><span>${esc(coliseum.notice)}</span></div>` : '');
  };

  const notices = mountNotices(root, coliseum, press, () => board.style.display !== 'none');
  const duelAsk = mountDuelAsk(root, coliseum, press);

  /* ------------------------------------------------ the ready check ------------------------------------------------ */

  const offer = el('col-offer', `<div class="col-card small" role="alertdialog" aria-label="Match found">
      <small>Your opponents are here</small><h2 data-title></h2><p class="with" data-with></p><div class="col-ready" data-ready></div>
      <i class="col-fuse"><em></em></i><p data-say aria-live="polite"></p>
      <div class="col-row"><button type="button" class="col-btn big" data-match-accept>Enter the arena</button><button type="button" class="col-btn quiet" data-match-wait>Wait for hunters</button><button type="button" class="col-btn quiet" data-match-decline>Not now</button></div></div>`);
  root.append(offer);
  press(offer.querySelector('[data-match-accept]'), () => {
    if (coliseum.game?.voyage) { coliseum.game.hud?.toast?.('Finish your crossing first', 1800); return; }
    if (mmo.confirmPvp(true) && coliseum.offer) coliseum.offer.answered = true;
    paint();
  });
  press(offer.querySelector('[data-match-decline]'), () => mmo.confirmPvp(false));
  press(offer.querySelector('[data-match-wait]'), () => mmo.confirmPvp(false, true));
  const paintOffer = () => {
    const o = coliseum.offer;
    offer.classList.toggle('on', !!o);
    if (!o) return;
    const practising = !!coliseum.match?.practice;
    const words = offerWords(o);
    text(offer.querySelector('small'), words.head);
    text(offer.querySelector('[data-with]'), words.line);
    offer.querySelector('[data-with]').hidden = !words.line;
    offer.querySelector('[data-match-wait]').hidden = !o.champions || o.answered;
    text(offer.querySelector('[data-title]'), o.practice ? `${o.mode} practice` : `${o.mode} match`);
    offer.classList.toggle('aside', practising);
    put(offer.querySelector('[data-ready]'), Array.from({ length: o.required }, (_, i) => `<i class="${i < o.accepted ? 'yes' : ''}"></i>`).join(''));
    const left = Math.max(0, o.until - clock());
    offer.querySelector('.col-fuse em').style.transform = `scaleX(${(left / o.span).toFixed(3)})`;
    text(offer.querySelector('[data-say]'), o.answered ? `${o.accepted} of ${o.required} ready. Waiting for the others.` : `${coliseum.match?.gauntlet ? 'Your run in the Gauntlet waits for you. ' : practising ? 'Going in ends your practice. ' : ''}${Math.ceil(left / 1000)} seconds to answer.`);
    offer.querySelector('[data-match-accept]').disabled = o.answered;
  };

  /* ------------------------------------------------ the coliseum is drawn ------------------------------------------------ */

  const reveal = el('col-reveal');
  const count = el('col-count');
  root.append(reveal, count);
  let shown = '';
  const portrait = (box, f) => {
    const me = f.id === coliseum.me;
    const g = coliseum.game;
    const other = me ? null : g?.remotes?.get?.(`wv:${f.id}`);
    // A champion's face is known before their figure is on the sand.
    const spec = championById(f.champion);
    paintHunterPortrait(box, f.name || 'Hunter', me ? g?.player?.lookOpts : other?.look || (spec && championLook(spec)), me ? g?.player?.armorWorn : other?.portraitArmor, f.cls || undefined);
  };
  const paintReveal = () => {
    const m = coliseum.match;
    const t = clock();
    const on = !!m && t < m.startsAt - REVEAL_LEAVES_MS;
    if (on && shown !== m.id) {
      shown = m.id;
      if (m.field) reveal.innerHTML = vale.revealHtml(m);
      const side = (team) => m.field ? '' : [...m.fighters.values()].filter((f) => f.team === team).map((f) => `<div class="col-foe${f.id === coliseum.me ? ' me' : ''}" data-id="${esc(f.id)}"><div class="col-face"></div><b>${esc(f.name)}</b><small>Level ${f.level | 0} ${esc(className(f.cls))}</small><small class="pts">${f.champion ? `${championMark(f)}${esc(f.title)}` : `${num(f.rating)} points`}</small></div>`).join('');
      // The five pictures run past and stop on the one World 1 drew: the last in the strip.
      const from = Math.max(0, ARENAS.findIndex((a) => a.id === m.arena));
      // The Gauntlet's ground is on the week's card, and the Cup's final has its own: there is nothing to draw.
      const known = !!m.gauntlet || !!m.cup?.final;
      const strip = Array.from({ length: 11 }, (_, i) => ARENAS[(from + (known ? 0 : i)) % ARENAS.length]);
      if (!m.field) reveal.innerHTML = `<div class="col-reel"><div class="col-strip">${strip.map((a) => `<img src="${picture(a.id)}" alt="">`).join('')}</div></div>
        <div class="col-title"><small>${esc(matchName(m))}${known ? '' : ' · the ground is drawn'}</small><h1>${esc(m.name)}</h1><p>${esc(arenaById(m.arena).line)}</p>${m.even ? `<p class="col-even"><b>Even footing.</b> Everybody has the same health and hits just as hard${m.cap ? `, with skills up to level ${m.cap}` : ''}.</p>` : ''}${m.craft && !m.watching ? armsLine(coliseum.combat.way()) : ''}</div>
        <div class="col-versus"><div class="col-side t0"><h4>${TEAM_NAMES[0]}</h4><div>${side(0)}</div></div><b class="col-vs">VS</b><div class="col-side t1"><h4>${TEAM_NAMES[1]}</h4><div>${side(1)}</div></div></div>`;
      if (!m.field) for (const f of m.fighters.values()) portrait(reveal.querySelector(`[data-id="${CSS.escape(f.id)}"] .col-face`), f);
      reveal.classList.remove('gone');
      reveal.classList.add('on');
    }
    if (!on && reveal.classList.contains('on')) {
      reveal.classList.remove('on');
      reveal.classList.add('gone');
      setTimeout(() => { if (!reveal.classList.contains('on')) { reveal.innerHTML = ''; reveal.classList.remove('gone'); } }, 700);
    }
    if (!m) shown = '';
    // Three, two, one, fight.
    let say = '';
    if (m && !m.result) {
      const left = m.startsAt - t;
      if (left > 0 && left <= 3000) say = String(Math.ceil(left / 1000));
      else if (left <= 0 && left > -1100) say = 'Fight!';
      else if (m.sudden && t - m.suddenAt < 2600) say = 'Sudden death';
    }
    if (count.dataset.say !== say) {
      count.dataset.say = say;
      count.innerHTML = say ? `<b class="${say === 'Fight!' ? 'go' : say.length > 1 ? 'sudden' : ''}">${say}</b>` : '';
    }
  };

  /* ------------------------------------------------ the battle ------------------------------------------------ */

  const hud = el('col-hud', `<div class="col-team t0"></div>
      <div class="col-clock"><b data-clock></b><small><span data-under></span><span data-ground></span></small><em class="col-eyes" data-eyes></em><button type="button" class="col-flag" data-leave>Leave</button></div>
      <div class="col-team t1"></div>`);
  const feed = el('col-feed');
  const battle = mountBattle(root, coliseum, press);
  const foot = el('col-foot', '<button type="button" class="col-btn quiet" data-watch="-1" aria-label="Watch the one before">‹</button><span data-say></span><button type="button" class="col-btn quiet" data-watch="1" aria-label="Watch the next">›</button><button type="button" class="col-btn quiet" data-results>Results</button><button type="button" class="col-btn quiet" data-leave>Leave the arena</button>');
  root.append(hud, feed, foot);
  const stands = mountStands(root, coliseum, press);
  let sure = 0;
  press(foot.querySelector('[data-results]'), () => coliseum.hideResults(false));
  for (const b of foot.querySelectorAll('[data-watch]')) press(b, () => coliseum.watch(null, Number(b.dataset.watch)));
  // An opponent's bar picks them to be struck; a teammate's, once you have fallen, is whom you watch.
  press(hud, (e) => {
    const id = e.target.closest?.('.col-bar-row')?.dataset.id;
    if (id && !coliseum.pick(id)) coliseum.watch(id);
  });
  const leave = () => {
    const m = coliseum.match;
    const me = coliseum.fighter(coliseum.me);
    // Walking out on a match that is still open is a loss: ask once.
    if (m && !m.result && !m.watching && !me?.out && clock() > sure) {
      sure = clock() + 4000;
      paint();
      return;
    }
    sure = 0;
    mmo.sendPvp('pvp_leave');
  };
  press(foot.querySelector('[data-leave]'), leave);
  press(hud.querySelector('[data-leave]'), leave);
  let hudFor = '';
  const paintHud = () => {
    const m = coliseum.match;
    const t = clock();
    const on = !!m && t > m.startsAt - REVEAL_LEAVES_MS && (!m.result || coliseum.resultsHidden || t - m.result.at <= RESULTS_AFTER_MS);
    root.classList.toggle('fighting', on);
    battle.paint(on);
    stands.paint(on);
    vale.paintHud(on);
    if (!m) { hudFor = ''; return; }
    if (hudFor !== m.id) {
      hudFor = m.id;
      // Twenty fighters are too many bars: the vale shows the tally and the works instead (src/ui/vale.js).
      for (const team of m.field ? [] : [0, 1]) {
        const box = hud.querySelector(`.col-team.t${team}`);
        box.classList.toggle('mine', team === m.team);
        box.innerHTML = [...m.fighters.values()].filter((f) => f.team === team).map((f) => `<div class="col-bar-row${f.id === coliseum.me ? ' me' : ''}" data-id="${esc(f.id)}"><div class="col-face"></div><div class="col-life"><span><b>${championMark(f)}${esc(f.name)}</b><small data-hp></small></span><i><u></u><em></em></i>${m.craft ? '<q title="Guard"><em></em></q>' : ''}${f.id === coliseum.me ? '<s title="Evade"><em></em></s>' : ''}</div><div class="col-on" data-on></div></div>`).join('');
      }
      if (m.field) for (const box of hud.querySelectorAll('.col-team')) box.innerHTML = '';
      else for (const f of m.fighters.values()) portrait(hud.querySelector(`[data-id="${CSS.escape(f.id)}"] .col-face`), f);
    }
    if (!on) return;
    hud.classList.toggle('fallen', !!coliseum.fighter(coliseum.me)?.out);
    const picked = coliseum.picked;
    const watched = coliseum.watching();
    for (const f of m.field ? [] : m.fighters.values()) {
      const row = hud.querySelector(`[data-id="${CSS.escape(f.id)}"]`);
      row.classList.toggle('picked', f.id === picked || !!watched && watched.id === `wv:${f.id}`);
      row.classList.toggle('aimed', f.id === coliseum.aim?.id && coliseum.aim.near);
      if (f.id === coliseum.me) {
        const share = coliseum.evadeShare();
        row.querySelector('s em').style.transform = `scaleX(${share.toFixed(2)})`;
        row.querySelector('s').classList.toggle('full', share === 1);
      }
      const held = m.craft && row.querySelector('q');
      if (held) {
        const guard = coliseum.combat.guard(f.id);
        held.firstChild.style.transform = `scaleX(${(guard.broken ? 1 - guard.broken / guard.span : guard.meter / 100).toFixed(2)})`;
        held.classList.toggle('up', guard.up);
        held.classList.toggle('broken', guard.broken > 0);
      }
      const k = Math.max(0, Math.min(1, f.hp / (f.maxHp || 1)));
      row.classList.toggle('out', !!f.out);
      row.classList.toggle('low', !f.out && k < 0.3);
      const w = `scaleX(${(f.out ? 0 : k).toFixed(3)})`;
      row.querySelector('em').style.transform = w;
      row.querySelector('u').style.transform = w;
      // What they are under, but not where somebody lost to sight has gone.
      put(row.querySelector('[data-on]'), f.out ? '' : coliseum.skills.under(f.id).slice(0, 5).map((s) => stateIcon(s.kind)).join(''));
      row.classList.toggle('unseen', coliseum.skills.hidden(f.id));
      const gone = !f.out && f.awayUntil > t ? Math.ceil((f.awayUntil - t) / 1000) : 0;
      row.classList.toggle('away', !!gone);
      text(row.querySelector('[data-hp]'), f.left ? 'Left' : f.out ? 'Fallen' : gone ? `Away ${gone}` : Math.ceil(f.hp));
    }
    const toSudden = m.suddenAt - Math.max(t, m.startsAt);
    text(hud.querySelector('[data-clock]'), m.lesson ? 'Lessons' : m.sudden ? 'Sudden death' : mmss(Math.ceil(toSudden / 1000) * 1000));
    hud.querySelector('.col-clock').classList.toggle('hot', m.sudden || toSudden < 30000);
    text(hud.querySelector('[data-under]'), m.cup ? m.cup.round : m.gauntlet ? `Bout ${m.gauntlet.n} of ${m.gauntlet.of}` : `${coliseum.standing(0)} v ${coliseum.standing(1)}`);
    text(hud.querySelector('[data-ground]'), ` · ${m.name}`);
    const eyes = hud.querySelector('[data-eyes]');
    if (put(eyes, eyesHtml(m.watchers))) eyes.title = m.watchers ? eyesTitle(m.watchers) : '';
    put(feed, m.feed.filter((r) => t - r.at < 6500).map((r) => (r.kind === 'kill'
      ? `<p>${r.by ? `<b class="t${r.by.team}">${esc(r.by.name)}</b><i class="${r.ranged ? 'shot' : 'cut'}"></i>` : '<b>The sand</b><i class="cut"></i>'}<b class="t${r.who.team}">${esc(r.who.name)}</b>${r.how ? `<small>${esc(r.how)}</small>` : ''}</p>`
      : r.kind === 'cheer' ? `<p class="cheer">${esc(r.who.name)} cheers for <b class="t${r.who.team}">${TEAM_NAMES[r.who.team]}</b></p>`
      : r.kind === 'shrine' ? `<p>${powerIcon(r.power)}<b class="t${r.who.team}">${esc(r.who.name)}</b> took the ${esc(SHRINE_POWERS[r.power].name)}</p>`
      : `<p><b class="t${r.who.team}">${esc(r.who.name)}</b> ${r.kind === 'away' ? 'lost their connection' : r.kind === 'back' ? 'is back' : 'left the arena'}</p>`)).join(''));
    const me = coliseum.fighter(coliseum.me);
    for (const b of foot.querySelectorAll('[data-watch]')) b.hidden = !watched || coliseum.mates().length < 2;
    text(foot.querySelector('[data-say]'), m.result || m.field || m.watching ? '' : me?.out ? (watched ? `You have fallen. Watching ${watched.name}.` : 'You have fallen. Your team fights on.') : t < sure ? (m.cup ? 'Leaving now puts you out of the Cup.' : m.gauntlet ? 'Leaving now ends your run.' : m.lesson ? 'What you have learned is kept.' : m.practice ? 'Leaving now ends your practice.' : m.friendly ? 'Leaving now ends the duel.' : 'Leaving now counts as a loss.') : '');
    foot.classList.toggle('loud', m.result ? coliseum.resultsHidden : !m.field && (!!me?.out || t < sure));
    foot.querySelector('[data-results]').hidden = !m.result;
    text(foot.querySelector('[data-leave]'), !m.result && !me?.out && t < sure ? 'Leave anyway' : 'Leave the arena');
  };

  /* ------------------------------------------------ how it went ------------------------------------------------ */

  const results = el('col-results');
  root.append(results);
  let resultFor = '';
  /** The match of the Cup there is to watch from the results, if any. */
  let cupNext = null;
  const wearable = () => { for (const b of results.querySelectorAll('[data-wear]')) press(b, () => { if (coliseum.wearTitle(b.dataset.wear)) { b.disabled = true; text(b, 'Worn'); } }); };
  /** What comes next in the Cup is settled while the results are being read. */
  const paintCupSays = (m, r) => {
    const says = cupAfterMatch(coliseum, m, r);
    cupNext = says.again;
    if (put(results.querySelector('[data-cup-says]'), cupResultHtml(says, { titles: r.titles, rounds: m.cup.of, won: m.cup.n - (r.won ? 0 : 1), lost: !r.won }))) wearable();
  };
  const paintResults = () => {
    const m = coliseum.match;
    const r = m?.result;
    // The last blow is seen before the results come up over it.
    const on = !!r && !coliseum.resultsHidden && clock() - r.at > RESULTS_AFTER_MS;
    results.classList.toggle('on', on);
    if (!r) { resultFor = ''; if (results.innerHTML) results.innerHTML = ''; return; }
    if (on && m.field && resultFor !== `${m.id}:${m.field.reward ? 1 : 0}`) {
      // What the day paid comes a moment after how it ended: the card is written again when it does.
      resultFor = `${m.id}:${m.field.reward ? 1 : 0}`;
      results.innerHTML = vale.resultsHtml(m);
      press(results.querySelector('[data-leave]'), () => mmo.sendPvp('pvp_leave'));
      press(results.querySelector('[data-again]'), () => mmo.sendPvp('pvp_again'));
      press(results.querySelector('[data-look]'), () => coliseum.hideResults(true));
    }
    if (on && m.field) {
      text(results.querySelector('[data-leave]'), `Leave the vale (${Math.max(0, Math.ceil((r.exitAt - clock()) / 1000))})`);
      return;
    }
    if (on && resultFor !== m.id) {
      resultFor = m.id;
      const mine = r.mine;
      const before = rankProgress(mine?.points_before);
      const after = rankProgress(mine?.points);
      const gain = (mine?.points || 0) - (mine?.points_before || 0);
      const rose = after.letter !== before.letter;
      const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');
      const cell = (label, value) => `<td data-l="${label}">${value}</td>`;
      const change = (f) => { const d = f.points - f.points_before; return `<em class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${d}</em>`; };
      const team = (T) => `<tbody class="t${T.team}"><tr class="col-team-row"><th colspan="${(m.friendly ? 11 : 12) + (m.craft ? 1 : 0)}"><b>${T.name}</b><span>${T.won ? 'Last standing' : 'Defeated'}</span></th></tr>${T.fighters.map((f) => `
        <tr class="${f.id === coliseum.me ? 'me' : ''}${f.standing ? '' : ' fell'}"><th data-id="${esc(f.id)}"><div class="col-face"></div><div><b>${championMark(f)}${esc(f.name)}</b><small>Level ${f.level | 0} ${esc(className(f.cls))}${f.left ? ' · left early' : ''}</small></div>${f.mvp ? '<i class="col-mvp">MVP</i>' : ''}</th>
        ${cell('Kills', f.kills)}${cell('Assists', f.assists)}${cell('Damage', num(f.dealt))}${cell('Taken', num(f.taken))}${cell('Hits', `${f.hits}/${f.strikes} <small>${pct(f.hits, f.strikes)}</small>`)}${cell('Skills', f.casts | 0)}${cell('Healed', num(f.healed || 0))}${cell('Shrines', f.shrines | 0)}${cell('Evades', f.evades)}${m.craft ? cell('Guards', `${(f.guards | 0) + (f.perfects | 0)}${f.perfects ? ` <small>${f.perfects} perfect</small>` : ''}`) : ''}${cell('Survived', f.standing ? 'Standing' : mmss(f.survived_ms))}${m.friendly ? '' : cell('Points', f.champion ? '–' : change(f))}</tr>`).join('')}</tbody>`;
      results.innerHTML = `<div class="col-shade"></div><div class="col-card wide ${r.won || m.watching ? 'won' : 'lost'}${r.fighters.length > 4 ? ' full' : ''}" role="dialog" aria-label="Battle results">
        <header class="col-verdict"><img src="${picture(m.arena)}" alt=""><div><small>${esc(matchName(m))} · ${esc(m.name)} · ${mmss(r.duration_ms)}</small><h1${m.watching ? ` class="t${r.winner}"` : ''}>${m.watching ? `${TEAM_NAMES[r.winner]} wins` : r.gauntlet?.won >= r.gauntlet?.of ? 'Gauntlet beaten' : m.cup?.final && r.won ? 'The Cup is won' : r.lesson ? (r.lesson.done.length >= r.lesson.of ? 'Lessons learned' : 'Lessons over') : r.won ? 'Victory' : 'Defeat'}</h1><p>${esc(endLine(r))}</p></div></header>
        ${m.watching ? '' : m.cup ? '<div data-cup-says></div>' : r.gauntlet ? gauntletResult(r.gauntlet) : r.lesson ? lessonsResult(r.lesson) : m.friendly ? `<p class="col-fun">${m.practice ? 'Practice against the Colosseum\'s champions. No Combat Points won or lost.' : m.even ? 'A duel on even footing: levels and gear were set aside. Nobody won or lost Combat Points.' : 'A duel for its own sake. Nobody won or lost Combat Points.'}</p>` : mine ? `<section class="col-award${rose ? (gain >= 0 ? ' rose' : ' dropped') : ''}"><span class="col-rank r-${after.letter}">${after.letter}</span><div><b class="col-gain ${gain >= 0 ? 'up' : 'down'}">${gain >= 0 ? '+' : ''}${gain} Combat Points</b><i class="col-bar"><em style="width:${((rose ? (gain >= 0 ? 0 : 1) : before.into) * 100).toFixed(1)}%"></em></i><small>${rose ? `${gain >= 0 ? 'You rose to' : 'You fell to'} rank ${after.letter}. ` : ''}${num(mine.points)} points${after.next ? `, ${num(after.left)} to rank ${after.next}` : ', the highest rank'}${toppedLine(r, m.team)}</small></div></section>` : ''}
        <div class="col-table"><table><thead><tr><th>Hunter</th><th>Kills</th><th>Assists</th><th>Damage</th><th>Taken</th><th>Hits</th><th>Skills</th><th>Healed</th><th>Shrines</th><th>Evades</th>${m.craft ? '<th>Guards</th>' : ''}<th>Survived</th>${m.friendly ? '' : '<th>Points</th>'}</tr></thead>${resultTeams(r).map(team).join('')}</table></div>
        <footer class="col-row"><span class="col-again" data-again-note></span><button type="button" class="col-btn quiet big" data-look>Look round the arena</button><button type="button" class="col-btn quiet big" data-again></button><button type="button" class="col-btn big" data-leave>Leave Arena</button></footer></div>`;
      results.querySelector('.col-table').hidden = !!r.lesson;
      const story = r.lesson ? null : mountStory(r, { me: m.watching ? null : coliseum.me, press });
      if (story && !m.watching) {
        const tip = advice(r, coliseum.me, keysOf(coliseum.game));
        results.querySelector('.col-table').insertAdjacentHTML('afterbegin', tipHtml(tip));
      }
      if (story) results.querySelector('.col-table').append(story);
      for (const f of r.fighters) portrait(results.querySelector(`[data-id="${CSS.escape(f.id)}"] .col-face`), f);
      press(results.querySelector('[data-leave]'), () => mmo.sendPvp('pvp_leave'));
      press(results.querySelector('[data-again]'), () => (m.watching ? coliseum.spectate() : m.cup ? cupNext && coliseum.spectate(cupNext.id) : mmo.sendPvp('pvp_again')));
      press(results.querySelector('[data-look]'), () => coliseum.hideResults(true));
      wearable();
      setTimeout(() => { const bar = results.querySelector('.col-award .col-bar em'); if (bar) bar.style.width = `${(after.into * 100).toFixed(1)}%`; }, 500);
      // In the Gauntlet the next bout is what a hunter is there for.
      results.querySelector('[data-leave]').classList.toggle('quiet', !!r.gauntlet);
      results.querySelector(r.gauntlet ? '[data-again]' : '[data-leave]').focus?.({ preventScroll: true });
    }
    if (on) {
      if (m.cup && !m.watching) paintCupSays(m, r);
      const again = m.watching ? seenState(m) : m.cup ? { ok: true, label: cupNext?.label || '', note: '' } : againState(m, { me: coliseum.me, party: mmo.party });
      const btn = results.querySelector('[data-again]');
      text(btn, again.label);
      btn.hidden = !mmo.pvpDuels || !again.label;
      btn.disabled = !again.ok;
      btn.classList.toggle('called', m.friendly && again.ok && !!again.note);
      btn.classList.toggle('quiet', !!m.cup || !m.practice || (m.watching && m.kind !== 'show'));
      text(results.querySelector('[data-again-note]'), mmo.pvpDuels ? again.note : '');
    }
    if (on) text(results.querySelector('[data-leave]'), `${m.watching ? 'Leave' : 'Leave Arena'} (${Math.max(0, Math.ceil((r.exitAt - clock()) / 1000))})`);
  };

  /* ------------------------------------------------ ------------------------------------------------ */

  const paint = () => {
    paintBoard();
    notices.paint();
    duelAsk.paint();
    paintOffer();
    paintReveal();
    paintHud();
    paintResults();
  };
  // Clocks run down between World 1's messages.
  const timer = setInterval(() => { coliseum.lapse(); if (coliseum.match || coliseum.queue || coliseum.offer || notices.busy || board.style.display !== 'none') paint(); }, 100);
  return {
    board: {
      root: board, q,
      open(id = 'fight') {
        const prefs = readPvpPrefs();
        for (const b of board.querySelectorAll('[data-pref]')) b.checked = prefs[b.dataset.pref];
        tab = id === 'vale' || ['muster', 'record', 'stores'].includes(id) ? 'vale' : id;
        if (tab === 'vale') vale.open(id === 'vale' ? 'muster' : id);
        askedLadder = 0;
      },
    },
    paint,
    frame() { battle.frame(); vale.frame(); },
    dispose() {
      clearInterval(timer);
      stands.dispose();
      root.remove();
    },
  };
}
