import { arenaById } from '../data/arenas.js';
import { championById, championSkill } from '../data/champions.js';
import { GAUNTLET_BOUTS, gauntletCard, gauntletNow, gauntletWeek, weekLeft } from '../data/gauntlet.js';
import { coliseumTitle, coliseumTitles } from '../data/pvpTitles.js';
import { PVP_LEVEL } from '../data/pvpTiers.js';
import { className, clock, esc, mmss, picture, put, text } from './coliseumBits.js';
import { CLOTHES, championLook } from './coliseumPractice.js';
import { paintHunterPortrait } from './hunterPortrait.js';

/** "2 days 14 hours", "3 hours", "12 minutes" */
export function spell(ms) {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (m < 60) return many(m, 'minute');
  const h = Math.floor(m / 60);
  if (h < 24) return many(h, 'hour');
  return `${many(Math.floor(h / 24), 'day')}${h % 24 ? ` ${many(h % 24, 'hour')}` : ''}`;
}
/** A run in a few words: "6 of 10 in 4:12". */
export const runLine = (won, ms) => (won ? `${won} of ${GAUNTLET_BOUTS} in ${mmss(ms)}` : 'None yet');

/** What a match in the Gauntlet is called. */
export const gauntletName = (g) => `Gauntlet · bout ${g.n} of ${g.of}`;

/** What pressing the button would do now: { ok, label, note }. World 1 has the last word (server/pvpGauntlet.js). */
export function gauntletState({ run, card }, { queue, offer, match, connected, dead, level } = {}) {
  const next = card[run?.won || 0];
  const label = run ? `Fight bout ${next.n}: ${championById(next.champion).name}` : 'Enter the Gauntlet';
  const no = (note) => ({ ok: false, label, note });
  if (!connected) return no('Connect to World 1 first.');
  if (level < PVP_LEVEL) return no(`The Colosseum opens at level ${PVP_LEVEL}. You are level ${level}.`);
  if (match) return no('Finish the match you are in first.');
  if (offer) return no('Answer the match you were offered first.');
  if (dead) return no('Get back on your feet first.');
  return { ok: true, label, note: queue ? `You keep your place on the ${queue.mode} list.` : '' };
}

/** The bouts beaten so far, as a row of marks. */
export const trackHtml = (won, { at = 0, lost = false } = {}) => `<div class="col-track" role="img" aria-label="${won} of ${GAUNTLET_BOUTS} beaten">${Array.from({ length: GAUNTLET_BOUTS }, (_, i) => `<i class="${i < won ? 'won' : i === at - 1 && lost ? 'lost' : ''}"></i>`).join('')}</div>`;

/** What the results say of the run, in place of the Combat Points a match for points would move. */
export function gauntletResult(g) {
  const n = g.next;
  const head = g.won >= g.of ? 'You have beaten the Gauntlet' : g.over ? (g.won ? `Your run ends at bout ${g.n}` : 'Your run ends at the first bout') : `Bout ${g.n} is yours`;
  const best = g.best && g.won > 1 ? 'Your best run this week.' : g.over && g.record.won > g.won ? `Your best this week is ${runLine(g.record.won, g.record.ms)}.` : '';
  const line = n ? `Next: ${esc(n.name)} ${esc(n.title)} in ${esc(n.arena_name)}. ${{ easy: 'An easy', even: 'An even', hard: 'A hard' }[n.skill] || 'A'} fight, and you start it in full health.` : '';
  return `<section class="col-run"><div><b>${head}</b><span>${g.won} of ${g.of} beaten${g.won ? ` in ${mmss(g.ms)} of fighting` : ''}. ${best}</span></div>${trackHtml(g.won, { at: g.n, lost: g.won < g.n })}${line ? `<p>${line}</p>` : ''}</section>
    ${(g.titles || []).map((id) => `<p class="col-earned"><span>Title earned: <b>${esc(coliseumTitle(id)?.name || '')}</b></span><button type="button" class="col-btn" data-wear="${esc(id)}">Wear it</button></p>`).join('')}`;
}

/**
 * The Gauntlet's page of the board: this week's ten champions in their order, how far this hunter has come, the way in,
 * and the titles to be won in the coliseums.
 */
export function mountGauntlet(page, coliseum, press, toStandings) {
  const { mmo } = coliseum;
  page.innerHTML = `
    <div class="col-gaunt-head"><p>Ten champions, one after another, alone. Everybody meets the same ten this week, in the same coliseums. You start each bout in full health, and the first one you lose ends the run.</p><dl data-sums></dl></div>
    <ol class="col-card10" data-card></ol>
    <div class="col-go"><button type="button" class="col-btn big" data-enter></button><button type="button" class="col-btn quiet" data-fresh>Start over</button><small class="col-note" data-say></small><button type="button" class="col-link" data-board>This week's standings</button></div>
    <h4 class="col-sub">Titles<small>Worn under your name, where other hunters can read it</small></h4>
    <ul class="col-titles" data-titles></ul>`;
  const q = (sel) => page.querySelector(sel);
  press(q('[data-enter]'), () => coliseum.enterGauntlet());
  press(q('[data-fresh]'), () => coliseum.enterGauntlet(true));
  press(q('[data-board]'), toStandings);
  let faces = '';
  const paint = () => {
    const t = clock();
    const g = coliseum.gauntlet;
    const week = g?.week || gauntletWeek(Date.now());
    const card = gauntletCard(week);
    const rec = gauntletNow(g?.record || mmo.you?.pvp_gauntlet, week);
    const run = g?.run && g.run.until > t ? g.run : null;
    const left = g ? g.endsAt - t : weekLeft(Date.now());
    put(q('[data-sums]'), [['Best this week', runLine(rec.won, rec.ms)], ['Best ever', runLine(rec.top, rec.topMs)], ['New champions in', spell(left)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''));
    const row = (b) => {
      const c = championById(b.champion);
      const state = run && b.n <= run.won ? 'beaten' : b.n === (run?.won || 0) + 1 ? 'next' : '';
      const says = state === 'beaten' ? 'Beaten' : state === 'next' && run ? 'Next' : b.n === rec.won && !run ? 'Your best' : '';
      return `<li class="${state}${b.n === rec.won ? ' best' : ''}" data-bout="${b.n}"><img src="${picture(b.arena)}" alt="" loading="lazy" draggable="false"><i>${b.n}</i><div class="col-face"></div><div><b>${esc(c.name)}</b><span>${esc(className(c.cls))} · ${championSkill(b.skill).name}</span><small>${esc(arenaById(b.arena).name)}</small></div>${says ? `<em>${says}</em>` : ''}</li>`;
    };
    const drawn = put(q('[data-card]'), card.map(row).join(''));
    if (drawn || faces !== week) {
      faces = week;
      for (const b of card) {
        const c = championById(b.champion);
        paintHunterPortrait(page.querySelector(`[data-bout="${b.n}"] .col-face`), c.name, championLook(c), CLOTHES[c.cls], c.cls);
      }
    }
    const state = gauntletState({ run, card }, { queue: coliseum.queue, offer: coliseum.offer, match: coliseum.match, connected: mmo.ws?.readyState === 1, level: coliseum.level, dead: !!coliseum.game?.player?.dead });
    const go = q('[data-enter]');
    text(go, state.label);
    go.disabled = !state.ok;
    const fresh = q('[data-fresh]');
    fresh.hidden = !run;
    fresh.disabled = !state.ok;
    text(q('[data-say]'), `${state.note}${state.note ? ' ' : ''}${run ? `${run.won} beaten in ${mmss(run.ms)}. Your run waits ${spell(run.until - t)} more.` : 'They fight at your level. No Combat Points are won or lost.'}`);
    const pvp = { wins: mmo.you?.pvp_wins, log: mmo.you?.pvp_log, gauntlet: g?.record || mmo.you?.pvp_gauntlet, cup: mmo.you?.pvp_cup };
    const worn = pvp.gauntlet?.title || null;
    if (put(q('[data-titles]'), coliseumTitles(pvp).map((x) => `<li class="${x.open ? 'open' : ''}${worn === x.id ? ' worn' : ''}"><div><b>${esc(x.name)}</b><span>${esc(x.line)}</span>${x.open ? '' : `<i class="col-bar"><em style="width:${((x.so / x.of) * 100).toFixed(0)}%"></em></i>`}</div>${x.open ? `<button type="button" class="col-btn quiet" data-wear="${worn === x.id ? '' : x.id}">${worn === x.id ? 'Take off' : 'Wear'}</button>` : `<small>${x.so} of ${x.of}</small>`}</li>`).join(''))) {
      for (const b of page.querySelectorAll('[data-wear]')) press(b, () => coliseum.wearTitle(b.dataset.wear));
    }
  };
  return { paint };
}
