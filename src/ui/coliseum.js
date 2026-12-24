import { ARENAS, TEAM_NAMES, arenaById } from '../data/arenas.js';
import { rankProgress } from '../data/combatPoints.js';
import { REVEAL_LEAVES_MS } from '../systems/coliseum.js';
import { paintHunterPortrait } from './hunterPortrait.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());
const num = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
/** How long the last blow is looked at before the results come up over it. */
const RESULTS_AFTER_MS = 1700;
/** 0:07, 1:32 */
export const mmss = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const picture = (id) => `${(import.meta.env && import.meta.env.BASE_URL) || '/'}coliseums/${id}.jpg`;
const CLASS_NAMES = { warrior: 'Warrior', mage: 'Mage', paladin: 'Paladin', ranger: 'Ranger', rogue: 'Rogue' };
const className = (cls) => CLASS_NAMES[cls] || 'Hunter';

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
export function signUpState(event, { me, party, queue, connected, dead } = {}) {
  if (!connected) return { ok: false, label: 'Sign up', note: 'Connect to World 1 to sign up.' };
  if (queue) return { ok: false, label: queue.mode === event.mode ? 'Signed up' : 'Sign up', note: queue.mode === event.mode ? 'You are on this list.' : 'You are on another list.' };
  if (dead) return { ok: false, label: 'Sign up', note: 'Get back on your feet first.' };
  const n = party?.members?.length || 0;
  if (event.size === 1) return { ok: true, label: 'Sign up', note: n > 1 ? 'You fight alone, without your party.' : 'You fight alone.' };
  if (n < 2) return { ok: true, label: 'Sign up alone', note: event.size === 2 ? 'You will be given a partner.' : 'You will be given a team.' };
  if (n > event.size) return { ok: false, label: 'Sign up', note: `Your party has ${n}. A team here holds ${event.size}.` };
  if (party.leader !== me) return { ok: false, label: 'Sign up', note: 'Your party leader signs the team up.' };
  return { ok: true, label: 'Sign up your party', note: n === event.size ? 'Your party is a full team.' : `Your party of ${n} will be given one more.` };
}

/** How a match ended, in one line. */
export function endLine(result) {
  const name = TEAM_NAMES[result.winner];
  if (result.reason === 'forfeit') return `${TEAM_NAMES[1 - result.winner]} walked out. ${name} wins.`;
  if (result.reason === 'disconnect') return `${TEAM_NAMES[1 - result.winner]} lost their connection. ${name} wins.`;
  if (result.reason === 'sudden') return `Nobody was left standing. ${name} held out longest.`;
  const up = (result.fighters || []).filter((f) => f.team === result.winner && f.standing);
  return up.length === 1 ? `${up[0].name} is the last hunter standing.` : `${name} still has ${up.length} hunters standing.`;
}

/** The rows of the results: each team's fighters, best first, the winners' team on top. */
export function resultTeams(result) {
  const worth = (f) => f.kills * 1000 + f.dealt;
  return [result.winner, 1 - result.winner].map((team) => ({
    team, name: TEAM_NAMES[team], won: team === result.winner,
    fighters: (result.fighters || []).filter((f) => f.team === team).sort((a, b) => worth(b) - worth(a)),
  }));
}

function el(cls, html = '', tag = 'div') {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (html) d.innerHTML = html;
  return d;
}
/** Set markup only when it changed, so a hover or an animation is not cut short ten times a second. */
function put(node, html) {
  if (node.dataset.h === html) return false;
  node.dataset.h = html;
  node.innerHTML = html;
  return true;
}
const text = (node, value) => { if (node.textContent !== String(value)) node.textContent = value; };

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
      <div class="col-events">${EVENTS.map((e) => `
        <article class="col-event" data-event="${e.mode}">
          <div class="col-pips" aria-hidden="true"><span class="t0">${'<i></i>'.repeat(e.size)}</span><b>vs</b><span class="t1">${'<i></i>'.repeat(e.size)}</span></div>
          <h3>${e.mode}<em>${e.title}</em></h3>
          <p>${e.line}</p>
          <div class="col-live" data-live></div>
          <button type="button" class="col-btn" data-queue="${e.mode}">Sign up</button>
          <small class="col-note" data-note></small>
        </article>`).join('')}
      </div>
      <div class="col-status" data-status aria-live="polite"></div>
      <div class="col-grounds"><small>The ground is drawn at random when the match is made</small>
        <div>${ARENAS.map((a) => `<figure title="${esc(a.line)}"><img src="${picture(a.id)}" alt="" loading="lazy" draggable="false"><figcaption>${esc(a.name)}</figcaption></figure>`).join('')}</div>
      </div>
      <footer class="col-rules"><span>The last team with a hunter standing wins Combat Points, and Combat Points set your Hunter rank.</span><span>No skills or potions on the sand.</span><button type="button" class="col-link" data-manage-team>Manage your party</button></footer>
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
  let asked = 0;
  const paintBoard = () => {
    if (board.style.display === 'none') return;
    const t = clock();
    if (t - asked > 3000) {
      asked = t;
      mmo.sendPvp('pvp_status');
    }
    const points = Number(mmo.you?.pvp_rating) || 1000;
    const rank = rankProgress(points);
    put(q('[data-points]'), `<span class="col-rank r-${rank.letter}">${rank.letter}</span><div><b>${num(points)}</b> Combat Points<i class="col-bar"><em style="width:${(rank.into * 100).toFixed(1)}%"></em></i><small>${rank.next ? `${num(rank.left)} to rank ${rank.next}` : 'The highest rank'} · ${mmo.you?.pvp_wins | 0} won, ${mmo.you?.pvp_losses | 0} lost</small></div>`);
    const connected = mmo.ws?.readyState === 1;
    const queue = coliseum.queue;
    for (const e of EVENTS) {
      const card = q(`[data-event="${e.mode}"]`);
      const state = signUpState(e, { me: mmo.you?.id, party: mmo.party, queue, connected, dead: !!coliseum.game?.player?.dead });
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
      if (put(status, `<i class="col-spin"></i><div><b>On the ${esc(queue.mode)} list</b><span data-wait></span></div><button type="button" class="col-btn quiet" data-cancel>Leave the list</button>`)) press(status.querySelector('[data-cancel]'), () => mmo.sendPvp('pvp_cancel'));
      text(status.querySelector('[data-wait]'), `${queue.note ? `${queue.note} ` : ''}${Math.min(queue.waiting || queue.size, queue.needed)} of ${queue.needed} hunters · ${mmss(t - queue.since)}`);
    } else put(status, coliseum.notice ? `<div><span>${esc(coliseum.notice)}</span></div>` : '');
  };

  /* ------------------------------------------------ on the list, away from the board ------------------------------------------------ */

  const pill = el('col-pill', '<i class="col-spin"></i><span data-text></span><button type="button" aria-label="Leave the list">✕</button>');
  root.append(pill);
  press(pill.querySelector('button'), () => mmo.sendPvp('pvp_cancel'));
  const paintPill = () => {
    const queue = coliseum.queue;
    const on = !!queue && board.style.display === 'none' && !coliseum.offer;
    pill.classList.toggle('on', on);
    if (on) text(pill.querySelector('[data-text]'), `Colosseum ${queue.mode} · ${Math.min(queue.waiting || queue.size, queue.needed)} of ${queue.needed} · ${mmss(clock() - queue.since)}`);
  };

  /* ------------------------------------------------ the ready check ------------------------------------------------ */

  const offer = el('col-offer', `<div class="col-card small" role="alertdialog" aria-label="Match found">
      <small>Your opponents are here</small><h2 data-title></h2><div class="col-ready" data-ready></div>
      <i class="col-fuse"><em></em></i><p data-say aria-live="polite"></p>
      <div class="col-row"><button type="button" class="col-btn big" data-match-accept>Enter the arena</button><button type="button" class="col-btn quiet" data-match-decline>Not now</button></div></div>`);
  root.append(offer);
  press(offer.querySelector('[data-match-accept]'), () => {
    if (coliseum.game?.voyage) { coliseum.game.hud?.toast?.('Finish your crossing first', 1800); return; }
    if (mmo.confirmPvp(true) && coliseum.offer) coliseum.offer.answered = true;
    paint();
  });
  press(offer.querySelector('[data-match-decline]'), () => mmo.confirmPvp(false));
  const paintOffer = () => {
    const o = coliseum.offer;
    offer.classList.toggle('on', !!o);
    if (!o) return;
    text(offer.querySelector('[data-title]'), `${o.mode} match`);
    put(offer.querySelector('[data-ready]'), Array.from({ length: o.required }, (_, i) => `<i class="${i < o.accepted ? 'yes' : ''}"></i>`).join(''));
    const left = Math.max(0, o.until - clock());
    offer.querySelector('.col-fuse em').style.transform = `scaleX(${(left / o.span).toFixed(3)})`;
    text(offer.querySelector('[data-say]'), o.answered ? `${o.accepted} of ${o.required} ready. Waiting for the others.` : `${Math.ceil(left / 1000)} seconds to answer.`);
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
    paintHunterPortrait(box, f.name || 'Hunter', me ? g?.player?.lookOpts : other?.look, me ? g?.player?.armorWorn : other?.portraitArmor, f.cls || undefined);
  };
  const paintReveal = () => {
    const m = coliseum.match;
    const t = clock();
    const on = !!m && t < m.startsAt - REVEAL_LEAVES_MS;
    if (on && shown !== m.id) {
      shown = m.id;
      const side = (team) => [...m.fighters.values()].filter((f) => f.team === team).map((f) => `<div class="col-foe${f.id === coliseum.me ? ' me' : ''}" data-id="${esc(f.id)}"><div class="col-face"></div><b>${esc(f.name)}</b><small>Level ${f.level | 0} ${esc(className(f.cls))}</small><small class="pts">${num(f.rating)} points</small></div>`).join('');
      // The five pictures run past and stop on the one World 1 drew: the last in the strip.
      const from = Math.max(0, ARENAS.findIndex((a) => a.id === m.arena));
      const strip = Array.from({ length: 11 }, (_, i) => ARENAS[(from + i) % ARENAS.length]);
      reveal.innerHTML = `<div class="col-reel"><div class="col-strip">${strip.map((a) => `<img src="${picture(a.id)}" alt="">`).join('')}</div></div>
        <div class="col-title"><small>${esc(m.mode)} · the ground is drawn</small><h1>${esc(m.name)}</h1><p>${esc(arenaById(m.arena).line)}</p></div>
        <div class="col-versus"><div class="col-side t0"><h4>${TEAM_NAMES[0]}</h4><div>${side(0)}</div></div><b class="col-vs">VS</b><div class="col-side t1"><h4>${TEAM_NAMES[1]}</h4><div>${side(1)}</div></div></div>`;
      for (const f of m.fighters.values()) portrait(reveal.querySelector(`[data-id="${CSS.escape(f.id)}"] .col-face`), f);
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
      <div class="col-clock"><b data-clock></b><small><span data-under></span><span data-ground></span></small><button type="button" class="col-flag" data-leave>Leave</button></div>
      <div class="col-team t1"></div>`);
  const feed = el('col-feed');
  const foot = el('col-foot', '<span data-say></span><button type="button" class="col-btn quiet" data-results>Results</button><button type="button" class="col-btn quiet" data-leave>Leave the arena</button>');
  root.append(hud, feed, foot);
  let sure = 0;
  press(foot.querySelector('[data-results]'), () => coliseum.hideResults(false));
  const leave = () => {
    const m = coliseum.match;
    const me = coliseum.fighter(coliseum.me);
    // Walking out on a match that is still open is a loss: ask once.
    if (m && !m.result && !me?.out && clock() > sure) {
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
    if (!m) { hudFor = ''; return; }
    if (hudFor !== m.id) {
      hudFor = m.id;
      for (const team of [0, 1]) {
        const box = hud.querySelector(`.col-team.t${team}`);
        box.innerHTML = [...m.fighters.values()].filter((f) => f.team === team).map((f) => `<div class="col-bar-row${f.id === coliseum.me ? ' me' : ''}" data-id="${esc(f.id)}"><div class="col-face"></div><div class="col-life"><span><b>${esc(f.name)}</b><small data-hp></small></span><i><u></u><em></em></i></div></div>`).join('');
      }
      for (const f of m.fighters.values()) portrait(hud.querySelector(`[data-id="${CSS.escape(f.id)}"] .col-face`), f);
      feed.dataset.h = '';
    }
    if (!on) return;
    for (const f of m.fighters.values()) {
      const row = hud.querySelector(`[data-id="${CSS.escape(f.id)}"]`);
      const k = Math.max(0, Math.min(1, f.hp / (f.maxHp || 1)));
      row.classList.toggle('out', !!f.out);
      row.classList.toggle('low', !f.out && k < 0.3);
      const w = `scaleX(${(f.out ? 0 : k).toFixed(3)})`;
      row.querySelector('em').style.transform = w;
      row.querySelector('u').style.transform = w;
      text(row.querySelector('[data-hp]'), f.left ? 'Left' : f.out ? 'Fallen' : Math.ceil(f.hp));
    }
    const toSudden = m.suddenAt - Math.max(t, m.startsAt);
    text(hud.querySelector('[data-clock]'), m.sudden ? 'Sudden death' : mmss(Math.ceil(toSudden / 1000) * 1000));
    hud.querySelector('.col-clock').classList.toggle('hot', m.sudden || toSudden < 30000);
    text(hud.querySelector('[data-under]'), `${coliseum.standing(0)} v ${coliseum.standing(1)}`);
    text(hud.querySelector('[data-ground]'), ` · ${m.name}`);
    put(feed, m.feed.filter((r) => t - r.at < 6500).map((r) => (r.kind === 'kill'
      ? `<p>${r.by ? `<b class="t${r.by.team}">${esc(r.by.name)}</b><i class="${r.ranged ? 'shot' : 'cut'}"></i>` : '<b>The sand</b><i class="cut"></i>'}<b class="t${r.who.team}">${esc(r.who.name)}</b></p>`
      : `<p><b class="t${r.who.team}">${esc(r.who.name)}</b> left the arena</p>`)).join(''));
    const me = coliseum.fighter(coliseum.me);
    const watched = coliseum.watching();
    text(foot.querySelector('[data-say]'), m.result ? '' : me?.out ? (watched ? `You have fallen. Watching ${watched.name}.` : 'You have fallen. Your team fights on.') : t < sure ? 'Leaving now counts as a loss.' : '');
    foot.classList.toggle('loud', m.result ? coliseum.resultsHidden : !!me?.out || t < sure);
    foot.querySelector('[data-results]').hidden = !m.result;
    text(foot.querySelector('[data-leave]'), !m.result && !me?.out && t < sure ? 'Leave anyway' : 'Leave the arena');
  };

  /* ------------------------------------------------ how it went ------------------------------------------------ */

  const results = el('col-results');
  root.append(results);
  let resultFor = '';
  const paintResults = () => {
    const m = coliseum.match;
    const r = m?.result;
    // The last blow is seen before the results come up over it.
    const on = !!r && !coliseum.resultsHidden && clock() - r.at > RESULTS_AFTER_MS;
    results.classList.toggle('on', on);
    if (!r) { resultFor = ''; if (results.innerHTML) results.innerHTML = ''; return; }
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
      const team = (T) => `<tbody class="t${T.team}"><tr class="col-team-row"><th colspan="9"><b>${T.name}</b><span>${T.won ? 'Last standing' : 'Defeated'}</span></th></tr>${T.fighters.map((f) => `
        <tr class="${f.id === coliseum.me ? 'me' : ''}${f.standing ? '' : ' fell'}"><th data-id="${esc(f.id)}"><div class="col-face"></div><div><b>${esc(f.name)}</b><small>Level ${f.level | 0} ${esc(className(f.cls))}${f.left ? ' · left early' : ''}</small></div>${f.mvp ? '<i class="col-mvp">MVP</i>' : ''}</th>
        ${cell('Kills', f.kills)}${cell('Assists', f.assists)}${cell('Damage', num(f.dealt))}${cell('Taken', num(f.taken))}${cell('Hits', `${f.hits}/${f.strikes} <small>${pct(f.hits, f.strikes)}</small>`)}${cell('Evades', f.evades)}${cell('Survived', f.standing ? 'Standing' : mmss(f.survived_ms))}${cell('Points', change(f))}</tr>`).join('')}</tbody>`;
      results.innerHTML = `<div class="col-shade"></div><div class="col-card wide ${r.won ? 'won' : 'lost'}${r.fighters.length > 4 ? ' full' : ''}" role="dialog" aria-label="Battle results">
        <header class="col-verdict"><img src="${picture(m.arena)}" alt=""><div><small>${esc(m.mode)} · ${esc(m.name)} · ${mmss(r.duration_ms)}</small><h1>${r.won ? 'Victory' : 'Defeat'}</h1><p>${esc(endLine(r))}</p></div></header>
        ${mine ? `<section class="col-award${rose ? (gain >= 0 ? ' rose' : ' dropped') : ''}"><span class="col-rank r-${after.letter}">${after.letter}</span><div><b class="col-gain ${gain >= 0 ? 'up' : 'down'}">${gain >= 0 ? '+' : ''}${gain} Combat Points</b><i class="col-bar"><em style="width:${((rose ? (gain >= 0 ? 0 : 1) : before.into) * 100).toFixed(1)}%"></em></i><small>${rose ? `${gain >= 0 ? 'You rose to' : 'You fell to'} rank ${after.letter}. ` : ''}${num(mine.points)} points${after.next ? `, ${num(after.left)} to rank ${after.next}` : ', the highest rank'}</small></div></section>` : ''}
        <div class="col-table"><table><thead><tr><th>Hunter</th><th>Kills</th><th>Assists</th><th>Damage</th><th>Taken</th><th>Hits</th><th>Evades</th><th>Survived</th><th>Points</th></tr></thead>${resultTeams(r).map(team).join('')}</table></div>
        <footer class="col-row"><button type="button" class="col-btn quiet" data-look>Look round the arena</button><button type="button" class="col-btn big" data-leave>Leave Arena</button></footer></div>`;
      for (const f of r.fighters) portrait(results.querySelector(`[data-id="${CSS.escape(f.id)}"] .col-face`), f);
      press(results.querySelector('[data-leave]'), () => mmo.sendPvp('pvp_leave'));
      press(results.querySelector('[data-look]'), () => coliseum.hideResults(true));
      setTimeout(() => { const bar = results.querySelector('.col-award .col-bar em'); if (bar) bar.style.width = `${(after.into * 100).toFixed(1)}%`; }, 500);
      results.querySelector('[data-leave]').focus?.({ preventScroll: true });
    }
    if (on) text(results.querySelector('[data-leave]'), `Leave Arena (${Math.max(0, Math.ceil((r.exitAt - clock()) / 1000))})`);
  };

  /* ------------------------------------------------ ------------------------------------------------ */

  const paint = () => {
    paintBoard();
    paintPill();
    paintOffer();
    paintReveal();
    paintHud();
    paintResults();
  };
  // Clocks run down between World 1's messages.
  const timer = setInterval(() => { if (coliseum.match || coliseum.queue || coliseum.offer || board.style.display !== 'none') paint(); }, 100);
  return {
    board: { root: board, q },
    paint,
    dispose() {
      clearInterval(timer);
      root.remove();
    },
  };
}
