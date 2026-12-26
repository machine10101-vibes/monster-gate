import { arenaById } from '../data/arenas.js';
import { rankProgress } from '../data/combatPoints.js';
import { className, esc, mmss, num, picture } from './coliseumBits.js';

/** The standings and a hunter's last battles, as the Colosseum board and the character screen show them. */

export const BOARDS = [
  { id: 'all', label: 'Combat Points' },
  { id: '1v1', label: '1v1' },
  { id: '2v2', label: '2v2' },
  { id: '3v3', label: '3v3' },
  { id: 'cup', label: 'Cups' },
  { id: 'gauntlet', label: 'Gauntlet' },
];

/** "just now", "12 minutes ago", "yesterday", "5 days ago" */
export function ago(ms) {
  const m = Math.floor(Math.max(0, ms) / 60000);
  if (m < 2) return 'just now';
  if (m < 60) return `${m} minutes ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

const badge = (points) => { const { letter } = rankProgress(points); return `<span class="col-rank mini r-${letter}">${letter}</span>`; };
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] || '');

/** One board of the standings: its rows best first, and the hunter reading it at the foot when they are further down. */
export function standingsHtml(data, board = 'all') {
  if (!data) return '<p class="col-empty">Reading the standings.</p>';
  if (board === 'gauntlet') return runsHtml(data);
  if (board === 'cup') return cupsHtml(data);
  if (!data.rows.length) return `<div class="col-empty"><b>No one has fought ${board === 'all' ? 'for points' : `a ${board}`} yet</b><p>Win one and your name goes to the top of this list.</p></div>`;
  const row = (r, extra = '') => `<tr class="${r.me ? 'me' : ''}${r.place <= 3 ? ` top p${r.place}` : ''}${extra}"><td class="place">${num(r.place)}</td><th>${badge(r.points)}<div><b>${esc(r.name)}</b><small>${esc(className(r.cls))}${r.online ? ' · <i>online</i>' : ''}</small></div></th><td data-l="Won">${num(r.wins)}</td><td data-l="Lost">${num(r.losses)}</td><td data-l="Points" class="pts">${num(r.points)}</td></tr>`;
  const you = data.you && !data.rows.some((r) => r.me) ? row({ ...data.you, me: true }, ' apart') : '';
  return `<table class="col-ladder"><thead><tr><th class="place">Place</th><th>Hunter</th><th>Won</th><th>Lost</th><th>Points</th></tr></thead><tbody>${data.rows.map((r) => row(r)).join('')}${you}</tbody></table>`;
}

/** This week's runs in the Gauntlet (src/data/gauntlet.js): who came furthest, and of those the quickest. */
function runsHtml(data) {
  if (!data.rows.length) return '<div class="col-empty"><b>Nobody has won a bout this week</b><p>Win one and your name goes to the top of this list.</p></div>';
  const row = (r, extra = '') => `<tr class="${r.me ? 'me' : ''}${r.place <= 3 ? ` top p${r.place}` : ''}${extra}"><td class="place">${num(r.place)}</td><th>${badge(r.points)}<div><b>${esc(r.name)}</b><small>${esc(className(r.cls))}${r.online ? ' · <i>online</i>' : ''}</small></div></th><td><b>${r.won}</b> of 10</td><td class="pts">${mmss(r.ms)}</td></tr>`;
  const you = data.you && !data.rows.some((r) => r.me) ? row({ ...data.you, me: true }, ' apart') : '';
  return `<table class="col-ladder runs"><thead><tr><th class="place">Place</th><th>Hunter</th><th>Beaten</th><th>Time</th></tr></thead><tbody>${data.rows.map((r) => row(r)).join('')}${you}</tbody></table>`;
}

/** Every Cup so far (src/data/cup.js): who has won the most, and of those who came to the most finals. */
function cupsHtml(data) {
  if (!data.rows.length) return '<div class="col-empty"><b>Nobody has won a round of the Cup yet</b><p>It begins twice an hour. Win a round and your name goes to the top of this list.</p></div>';
  const row = (r, extra = '') => `<tr class="${r.me ? 'me' : ''}${r.place <= 3 ? ` top p${r.place}` : ''}${extra}"><td class="place">${num(r.place)}</td><th>${badge(r.points)}<div><b>${esc(r.name)}</b><small>${esc(className(r.cls))}${r.online ? ' · <i>online</i>' : ''}</small></div></th><td>${num(r.rounds)}</td><td>${num(r.finals)}</td><td class="pts">${num(r.won)}</td></tr>`;
  const you = data.you && !data.rows.some((r) => r.me) ? row({ ...data.you, me: true }, ' apart') : '';
  return `<table class="col-ladder cups"><thead><tr><th class="place">Place</th><th>Hunter</th><th>Rounds won</th><th>Finals</th><th>Cups</th></tr></thead><tbody>${data.rows.map((r) => row(r)).join('')}${you}</tbody></table>`;
}

/** The last battles, newest first. */
export function battlesHtml(recent, now) {
  if (!recent?.length) return '<div class="col-empty"><b>You have not fought here yet</b><p>Your last ten battles will be listed here.</p></div>';
  return `<ol class="col-battles">${recent.map((b) => {
    const a = arenaById(b.arena);
    const verdict = b.won ? 'Won' : b.left ? 'Left' : 'Lost';
    const against = b.foes.length ? ` against ${esc(list(b.foes))}` : '';
    const beside = b.mates.length ? `, with ${esc(list(b.mates))}` : '';
    return `<li class="${b.won ? 'win' : 'loss'}"><img src="${picture(a.id)}" alt="" loading="lazy"><b class="verdict">${verdict}</b>
      <div><b>${b.cup ? 'The Cup' : b.friendly ? 'Duel' : esc(b.mode)}${against}</b><small>${esc(a.name)}${beside} · ${mmss(b.ms)}${b.champions ? ' · Champions stood in' : ''}</small></div>
      <div class="sums"><b class="${b.friendly ? '' : b.points >= 0 ? 'up' : 'down'}">${b.cup ? 'No points' : b.friendly ? 'Friendly' : `${b.points >= 0 ? '+' : ''}${b.points} points`}</b><small>${b.kills} ${b.kills === 1 ? 'kill' : 'kills'} · ${num(b.dealt)} damage</small></div>
      <time>${ago(now - b.at)}</time></li>`;
  }).join('')}</ol>`;
}
