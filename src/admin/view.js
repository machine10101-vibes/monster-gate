/**
 * Guild ledger screens. Every value is escaped. Charts are buttons, so a click becomes a filter.
 */

import {
  BANDS,
  CLASS_DEFS,
  GOLD_BUCKETS,
  PATHS,
  WINDOWS,
  ago,
  creatureName,
  realmName,
  formatCount,
} from '../../supabase/functions/_shared/ledger.js';
import { klvLogoSrc } from '../ui/klvLogo.js';
import { foldHtml, pickHtml } from './fold.js';

/** How many table rows a page draws at once; the viewer picks more with the Show drop-down. */
export const LIMITS = [25, 50, 100, 200];
export const DEFAULT_LIMIT = 50;
const limitOf = (ui) => (LIMITS.includes(Number(ui?.limit)) ? Number(ui.limit) : DEFAULT_LIMIT);

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}


function pct(n, max) {
  if (!max) return 0;
  return Math.max(0, Math.min(100, Math.round((n / max) * 100)));
}

function card(label, value, attrs, hint) {
  return `<button type="button" class="card" ${attrs}>
    <span>${esc(label)}</span>
    <b>${esc(formatCount(value))}</b>
    ${hint ? `<small>${esc(hint)}</small>` : ''}
  </button>`;
}

function barList(rows, valueKey, attr, active) {
  if (!rows.length || rows.every((row) => !row[valueKey])) {
    return '<p class="empty">Nothing in these records.</p>';
  }
  const live = attr !== 'data-skill';
  const max = Math.max(...rows.map((row) => row[valueKey]));
  return `<div class="bars">${rows.map((row) => {
    const on = active && active === row.id ? ' on' : '';
    const style = ` style="--p:${pct(row[valueKey], max)}%"`;
    const inner = `<span>${esc(row.name || row.label)}</span><b>${esc(formatCount(row[valueKey]))}</b><i></i>`;
    if (!live) return `<div class="bar"${style}>${inner}</div>`;
    return `<button type="button" class="bar${on}" ${attr}="${esc(row.id)}"${style}>${inner}</button>`;
  }).join('')}</div>`;
}

function sheet(title, kicker, body) {
  return `<section class="sheet mg-frame">
    <header><span>${esc(kicker)}</span><h2>${esc(title)}</h2></header>
    ${body}
  </section>`;
}

/** The time window as one drop-down instead of a row of buttons. */
export function windowsHtml(ui) {
  return `<label class="pick-label"><span>Last update</span>${pickHtml('data-window-pick', WINDOWS.map((item) => [item.id, item.label]), ui.window || 'all', 'Time window')}</label>`;
}

const SORTS = [
  ['updated', 'Last updated'],
  ['name', 'Name'],
  ['class', 'Class'],
  ['level', 'Level'],
  ['gold', 'Gold'],
  ['kills', 'Slain'],
];

/** Show N and, for hunters, Sort by: the table header buttons are hidden on a phone, so this is the way to sort there. */
function listBar(ui, shown, total, noun, { sort = false } = {}) {
  const limit = pickHtml('data-limit-pick', LIMITS.map((n) => [n, String(n)]), limitOf(ui), `${noun} to show`);
  const sorter = sort
    ? `<label class="pick-label"><span>Sort</span>${pickHtml('data-sort-pick', SORTS, ui.sort || 'updated', 'Sort by')}</label>
      <button type="button" class="seg dir" data-sort="${esc(ui.sort || 'updated')}" aria-label="Reverse the order">${ui.dir === 'asc' ? '↑ Low first' : '↓ High first'}</button>`
    : '';
  return `<div class="list-bar">
    <label class="pick-label"><span>Show</span>${limit}</label>
    ${sorter}
    <em>${esc(formatCount(shown))} of ${esc(formatCount(total))} ${esc(noun)}</em>
  </div>`;
}

export function chipsHtml(ui) {
  const chips = [];
  if (ui.tab === 'bestiary' && ui.beastQuery) chips.push(['beast', ui.beastQuery]);
  if (ui.query) chips.push(['query', `“${ui.query}”`]);
  if (ui.classId) {
    const name = ui.classId === 'unsworn' ? 'Unsworn' : (CLASS_DEFS[ui.classId]?.name || ui.classId);
    chips.push(['class', name]);
  }
  if (ui.pathId) {
    const path = PATHS.find((item) => item.id === ui.pathId);
    chips.push(['path', path?.name || ui.pathId]);
  }
  if (ui.creature) chips.push(['creature', creatureName(ui.creature)]);
  if (ui.band) {
    const band = BANDS.find((item) => item.id === ui.band);
    chips.push(['band', `Lv ${band?.label || ui.band}`]);
  }
  if (ui.realm) chips.push(['realm', realmName(ui.realm)]);
  if (ui.bucket) {
    const purse = GOLD_BUCKETS.find((item) => item.id === ui.bucket);
    chips.push(['bucket', `Purse ${purse?.label || ui.bucket}`]);
  }
  if (!chips.length) return '';
  const items = chips.map(([key, label]) => (
    `<button type="button" class="chip" data-clear="${esc(key)}">${esc(label)} <b>×</b></button>`
  )).join('');
  return `${items}<button type="button" class="chip quiet" data-clear="all">Clear</button>`;
}

export function toolsNote(model, ui = {}) {
  const accounts = ui.tab === 'accounts';
  const shown = accounts ? model.view.accounts : model.players.length;
  const total = accounts ? model.pulse.accounts : model.total;
  return `${formatCount(shown)} of ${formatCount(total)} ${accounts ? 'email accounts' : 'records'}`;
}

function cards(model) {
  const v = model.view;
  return `<div class="cards overview-cards">
    ${card('Accounts', v.accounts, 'data-tab="accounts"', 'Email accounts')}
    ${card('Characters', v.hunters, 'data-tab="hunters"', `${formatCount(v.retired)} retired`)}
    ${card('Gold', v.gold, 'data-tab="coffers"', 'Saved balances')}
    ${card('Slain', v.kills, 'data-tab="bestiary"', 'All creature types')}
  </div>`;
}

function activityChart(activity) {
  const rows = activity || [];
  if (!rows.length) return '<p class="empty">No recent account activity yet.</p>';
  const max = Math.max(1, ...rows.map((day) => day.active));
  const points = rows.map((day, index) => {
    const x = rows.length === 1 ? 400 : 22 + (756 * index) / (rows.length - 1);
    const y = 154 - (day.active / max) * 112;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), day };
  });
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `22,164 ${line} 778,164`;
  const ticks = [0, 1, 2, 3].map((index) => {
    const y = 42 + index * 40;
    return `<line x1="18" y1="${y}" x2="782" y2="${y}" class="chart-grid"/>`;
  }).join('');
  const labels = [points[0], points[Math.floor((points.length - 1) / 2)], points[points.length - 1]]
    .filter((point, index, all) => all.findIndex((item) => item.x === point.x) === index)
    .map((point) => `<span>${esc(point.day.month || '')} ${esc(point.day.label)}</span>`).join('');
  return `<div class="activity-chart">
    <div class="chart-meta"><div><strong>${esc(formatCount(rows.reduce((sum, day) => sum + day.active, 0)))}</strong><small>records updated</small></div><span>14 days · UTC</span></div>
    <svg viewBox="0 0 800 184" role="img" aria-label="Most recent update per record over 14 UTC days" preserveAspectRatio="none">
      <defs><linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e7c56a" stop-opacity=".26"/><stop offset="100%" stop-color="#4aa0ff" stop-opacity=".015"/></linearGradient></defs>
      ${ticks}
      <polygon points="${area}" fill="url(#activity-fill)"/>
      <polyline points="${line}" class="chart-line"/>
      ${points.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="3.2" class="chart-point"><title>${esc(point.day.month)} ${esc(point.day.label)}: ${esc(point.day.active)} updated</title></circle>`).join('')}
    </svg>
    <div class="chart-labels">${labels}</div>
  </div>`;
}

function ledgerTab(model, ui) {
  const view = model.view;
  const latest = model.players.filter(p => p.updatedAt > 0 && p.updatedAt <= model.now)
    .sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  const activity = activityChart(view.activity);
  const rows = latest.length
    ? latest.map((player) => `<button type="button" class="recent${player.id === model.selected?.id ? ' on' : ''}" data-player="${esc(player.id)}">
        <b>${esc(player.name)}</b>
        <span>${esc(player.className)}${player.pathName ? ` · ${esc(player.pathName)}` : ''}</span>
        <em>${esc(ago(player.updatedAt, model.now))}</em>
      </button>`).join('')
    : '<p class="empty">No matching updates.</p>';
  const balanceCard = ui.canPromote
    ? '<button type="button" class="card" data-tab="balance"><span>Balance</span><b>Sheet</b><small>Monsters, gear, drops</small></button>'
    : '';
  const spawnCard = ui.canPromote
    ? '<button type="button" class="card" data-tab="spawns"><span>Spawns</span><b>Map</b><small>Where World 1 monsters stand</small></button>'
    : '';
  const trafficCard = ui.canPromote
    ? '<button type="button" class="card" data-tab="traffic"><span>Traffic</span><b>Visits</b><small>Visitors, new vs returning, sources</small></button>'
    : '';
  const tools = ui.canPromote
    ? foldHtml({ id: 'dash-tools', open: false, title: 'Master tools', kicker: 'Shortcuts', meta: '3 pages', cls: 'fold-cards', body: () => `<div class="cards quick-cards">${trafficCard}${balanceCard}${spawnCard}</div>` })
    : '';
  const sub = ui.canPromote ? ui.subscriptions : null;
  const sales = sub
    ? foldHtml({ id: 'dash-sales', title: 'Subscriptions & sales', kicker: 'All accounts', open: false, meta: `${formatCount(sub.active)} active · ${usd(sub.usdTotal)}`, cls: 'fold-cards', phone: false, body: () => `${subscriptionCards(ui.subscriptions)}` })
    : '';
  const realms = view.realms.filter((row) => row.n);
  return `${cards(model)}
    <div class="update-summary">
      <span>Records updated</span>
      <b>${formatCount(view.active.h24)} <small>24h</small></b>
      <b>${formatCount(view.active.d7)} <small>7d</small></b>
      <b>${formatCount(view.active.d30)} <small>30d</small></b>
    </div>
    ${sales}
    <div class="split">
      ${foldHtml({ id: 'dash-paths', title: 'Classes', kicker: 'Characters', meta: plural(view.classes.filter(row => row.n).length, 'class', 'classes'), open: false, body: () => barList(view.classes, 'n', 'data-class', ui.classId) })}
      ${foldHtml({ id: 'dash-levels', title: 'Levels', open: false, kicker: 'Characters', meta: plural(view.levels.filter((row) => row.n).length, 'band'), body: () => barList(view.levels, 'n', 'data-band', ui.band) })}
    </div>
    ${foldHtml({ id: 'dash-activity', title: 'Last update by day', kicker: 'Once per record', meta: '14 days · UTC', body: activity })}
    <div class="split">
      ${foldHtml({ id: 'dash-realms', title: 'Saved realms', open: false, kicker: 'Last save', meta: plural(realms.length, 'realm'), body: () => barList(realms, 'n', 'data-realm', ui.realm) })}
      ${foldHtml({ id: 'dash-latest', title: 'Recent updates', phone: true, kicker: 'Account records', meta: latest[0] ? `${latest[0].name} · ${ago(latest[0].updatedAt, model.now)}` : 'None yet', body: `<div class="recents">${rows}</div>` })}
    </div>
    ${tools}
    ${staffSheet(model, ui)}`;
}

function staffBadge(player) {
  return player?.role === 'moderator' ? '<span class="badge">Moderator</span>' : '';
}

function staffSheet(model, ui) {
  if (!ui.canPromote) return '';
  const mods = (model.staff || []).filter((row) => row.role === 'moderator');
  const fold = (body) => foldHtml({ id: 'dash-staff', title: 'Moderators', open: false, kicker: 'All staff', meta: plural(mods.length, 'moderator'), body });
  if (!mods.length) {
    return fold('<p class="empty">No moderators yet. Open a hunter and tap Make moderator.</p>');
  }
  const rows = mods.map((row) => {
    const player = model.players.find((item) => item.email === row.email);
    if (player) {
      return `<button type="button" class="recent${player.id === model.selected?.id ? ' on' : ''}" data-player="${esc(player.id)}">
        <b>${esc(player.name)}</b>
        <span>${esc(row.email)}</span>
        <em>Moderator</em>
      </button>`;
    }
    return `<div class="recent"><b>${esc(row.email)}</b><span>Moderator</span></div>`;
  }).join('');
  return fold(`<div class="recents">${rows}</div>`);
}

function sortHead(label, key, ui) {
  const on = ui.sort === key;
  const mark = on ? (ui.dir === 'asc' ? ' ↑' : ' ↓') : '';
  return `<th><button type="button" data-sort="${esc(key)}" aria-sort="${on ? (ui.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${esc(label)}${mark}</button></th>`;
}

function dateLabel(ms) {
  return ms ? new Date(ms).toLocaleString() : '—';
}

function accessFacts(player, now = Date.now()) {
  if (player.kind !== 'account') return '';
  const wallet = player.walletAddress
    ? `Connected · ${esc(player.walletAddress.slice(0, 9))}…${esc(player.walletAddress.slice(-6))}`
    : 'Not connected';
  const paidActive = player.paidExpiresAt > now;
  const trialActive = player.trialPassExpiresAt > now;
  const membershipActive = player.membershipExpiresAt > now;
  return `<section class="sheet mg-frame account-access">
    <header><span>Account access</span><h3>Wallet & Gate Pass</h3></header>
    <dl class="facts">
      <div><dt>Connected wallet</dt><dd>${wallet}</dd></div>
      <div><dt>Paid subscription</dt><dd>${paidActive ? 'Active' : 'Not active'} · ${esc(dateLabel(player.paidExpiresAt))}</dd></div>
      <div><dt>10-day trial pass</dt><dd>${trialActive ? 'Active' : player.trialPassExpiresAt ? 'Expired' : 'Not used'} · ${esc(dateLabel(player.trialPassExpiresAt))}</dd></div>
      <div><dt>Gate Pass access</dt><dd>${membershipActive ? 'Active' : 'Inactive'} · ${esc(dateLabel(player.membershipExpiresAt))}</dd></div>
    </dl>
  </section>`;
}

function accountsTab(model, ui) {
  const all = model.players.filter((player) => player.kind === 'account');
  const rows = all.slice(0, limitOf(ui));
  const body = rows.length ? rows.map((player) => {
    const wallet = player.walletAddress ? 'Connected' : '—';
    const paid = player.paidExpiresAt > model.now ? 'Active' : '—';
    const trial = player.trialPassExpiresAt > model.now ? 'Active' : player.trialPassExpiresAt ? 'Expired' : '—';
    const gate = player.membershipExpiresAt > model.now ? 'Active' : 'Inactive';
    return `<tr class="${player.id === model.selected?.id ? 'on' : ''}" data-player="${esc(player.id)}">
      <td data-label="Account"><b>${esc(player.email || player.name)}</b><small>Joined ${esc(dateLabel(player.createdAt))}</small></td>
      <td data-label="Wallet">${esc(wallet)}</td>
      <td data-label="Paid subscription">${esc(paid)}<small>${esc(dateLabel(player.paidExpiresAt))}</small></td>
      <td data-label="10-day pass">${esc(trial)}<small>${esc(dateLabel(player.trialPassExpiresAt))}</small></td>
      <td data-label="Gate Pass">${esc(gate)}<small>${esc(dateLabel(player.membershipExpiresAt))}</small></td>
    </tr>`;
  }).join('') : '<tr><td colspan="5" class="empty">No matching email accounts.</td></tr>';
  const airdrop = ui.canPromote ? `<section class="airdrop-bar mg-frame">
      <div><b>Airdrop</b><small>Choose accounts and their characters, then send items straight into their bags, even a full one.</small></div>
      <button type="button" class="act primary" data-airdrop>Open airdrop</button>
    </section>` : '';
  return `${airdrop}${listBar(ui, rows.length, all.length, 'accounts')}<div class="table-wrap mg-frame">
    <table class="hunters account-table"><thead><tr>
      <th>Account</th><th>Wallet</th><th>Paid subscription</th><th>10-day pass</th><th>Gate Pass</th>
    </tr></thead><tbody>${body}</tbody></table>
  </div><p class="more">${all.length.toLocaleString()} email accounts${all.length > rows.length ? `, the first ${rows.length.toLocaleString()} shown (pick more with Show)` : ''}. Select a row for full account and hunter details.</p>`;
}

function huntersTab(model, ui) {
  const cap = limitOf(ui);
  const rows = model.players.slice(0, cap);
  const body = rows.length
    ? rows.map((player) => `<tr class="${player.id === model.selected?.id ? 'on' : ''}" data-player="${esc(player.id)}">
        <td data-label="Hunter"><b>${esc(player.name)}</b><small>${esc(player.sub)}</small>${staffBadge(player)}</td>
        <td data-label="Class">${esc(player.className)}${player.pathName ? `<small>${esc(player.pathName)}</small>` : ''}</td>
        <td data-label="Lv">${player.level ? esc(String(player.level)) : '—'}${player.rankLetter ? `<small>${esc(player.rankLetter)}</small>` : ''}</td>
        <td data-label="Gold">${esc(formatCount(player.gold))}</td>
        <td data-label="Slain">${esc(formatCount(player.kills))}</td>
        <td data-label="Updated">${esc(ago(player.updatedAt, model.now))}</td>
      </tr>`).join('')
    : '<tr><td colspan="6" class="empty">No matching records.</td></tr>';
  const more = model.players.length > cap
    ? `<p class="more">Showing the first ${cap}. Pick more with Show, or narrow the search.</p>`
    : '';
  return `${listBar(ui, rows.length, model.players.length, 'hunters', { sort: true })}<div class="table-wrap mg-frame">
    <table class="hunters">
      <thead><tr>
        ${sortHead('Hunter', 'name', ui)}
        ${sortHead('Class', 'class', ui)}
        ${sortHead('Lv', 'level', ui)}
        ${sortHead('Gold', 'gold', ui)}
        ${sortHead('Slain', 'kills', ui)}
        ${sortHead('Updated', 'updated', ui)}
      </tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>${more}`;
}

function coffersTab(model, ui) {
  const view = model.view;
  const rich = [...model.players].sort((a, b) => b.gold - a.gold || a.name.localeCompare(b.name)).slice(0, 8);
  const rows = rich.length
    ? rich.map((player, index) => `<button type="button" class="recent" data-player="${esc(player.id)}">
        <em>${index + 1}</em>
        <b>${esc(player.name)}</b>
        <span>${esc(formatCount(player.gold))}</span>
      </button>`).join('')
    : '<p class="empty">No gold in these records.</p>';
  return `<div class="cards">
      ${card('Saved gold', view.gold, 'data-tab="coffers"', `${formatCount(view.accounts + view.wallets)} holders`)}
      ${card('Mean', view.mean, 'data-tab="coffers"', 'per record')}
      ${card('Median', view.median, 'data-tab="coffers"', 'per record')}
    </div>
    <div class="split">
      ${foldHtml({ id: 'coffers-purses', title: 'Purses', kicker: 'Accounts', meta: plural(view.buckets.filter((row) => row.n).length, 'size'), phone: true, body: () => barList(view.buckets, 'n', 'data-bucket', ui.bucket) })}
      ${foldHtml({ id: 'coffers-rich', title: 'Heaviest purses', kicker: 'Open a hunter', meta: rich[0] ? `${rich[0].name} · ${formatCount(rich[0].gold)}` : 'None yet', body: `<div class="recents">${rows}</div>` })}
    </div>`;
}

function bestiaryTab(model, ui) {
  const q = String(ui.beastQuery || '').trim().toLowerCase();
  const all = model.view.creatures.filter((row) => !q || `${row.name} ${row.id}`.toLowerCase().includes(q));
  if (!model.view.creatures.length) return sheet('Bestiary', 'Slain', '<p class="empty">No creatures have been slain in these records.</p>');
  if (!all.length) return sheet('Bestiary', 'Slain', '<p class="empty">No slain creature matches that search.</p>');
  const rows = all.slice(0, limitOf(ui));
  const max = Math.max(...rows.map((row) => row.kills));
  const list = rows.map((row) => {
    const on = ui.creature === row.id ? ' on' : '';
    const open = ui.canPromote ? `<button type="button" class="chip" data-balance="${esc(row.id)}">Balance</button>` : '';
    return `<div class="beast-row"><button type="button" class="beast${on}" data-creature="${esc(row.id)}" style="--p:${pct(row.kills, max)}%">
      <b>${esc(row.name)}</b>
      <span>${esc(formatCount(row.kills))} slain · ${esc(formatCount(row.hunters))} hunters</span>
      <i></i>
    </button>${open}</div>`;
  }).join('');
  return `${listBar(ui, rows.length, all.length, 'creatures')}${sheet('Bestiary', 'Click a creature to keep only its hunters', `<div class="beasts">${list}</div>`)}`;
}

function pathsTab(model, ui) {
  const groups = Object.keys(CLASS_DEFS).map((classId, index) => {
    const paths = model.view.paths.filter((path) => path.classId === classId);
    const cls = CLASS_DEFS[classId];
    const items = () => paths.map((path) => {
      const on = ui.pathId === path.id ? ' on' : '';
      return `<button type="button" class="bar${on}" data-path="${esc(path.id)}" style="--p:${pct(path.n, Math.max(1, ...paths.map((item) => item.n)))}%">
        <span>${esc(path.name)}</span>
        <b>${esc(formatCount(path.n))}${path.n ? ` · ${esc(String(path.depth))}/${esc(String(path.size || 9))}` : ''}</b>
        <i></i>
      </button>`;
    }).join('');
    const hunters = paths.reduce((sum, path) => sum + (path.n || 0), 0);
    return foldHtml({
      id: `paths-${classId}`,
      title: cls.name,
      kicker: `${paths.length} paths`,
      meta: `${formatCount(hunters)} sworn`,
      style: `--ink:${cls.color}`,
      phone: index === 0,
      body: () => `<div class="bars">${items()}</div>`,
    });
  }).join('');
  const skills = foldHtml({
    id: 'paths-trades',
    title: 'Trades',
    kicker: 'Levels gained above 1',
    meta: plural(model.view.skills.length, 'trade'),
    body: () => barList(model.view.skills.map((skill) => ({ ...skill, name: skill.name })), 'gained', 'data-skill', ''),
  });
  return `<div class="split paths">${groups}</div>${skills}`;
}

/** The real Klever (KLV) token logo, as shown on KleverScan. */
export const KLV_LOGO = klvLogoSrc();

/** The real token logos (public/brand): KLV from KleverScan, CRO and SOL from the Cronos and Solana brand kits. */
const BRAND = (() => {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  return `${base.endsWith('/') ? base : `${base}/`}brand/`;
})();
const TOKEN_LOGOS = { KLV: KLV_LOGO, CRO: `${BRAND}cro-logo.png`, SOL: `${BRAND}sol-logo.png`, DASH: `${BRAND}dash-logo.png` };
const tokenImg = (symbol, cls = 'klv-logo xs') => (TOKEN_LOGOS[symbol]
  ? `<img class="${cls}" src="${TOKEN_LOGOS[symbol]}" alt="${esc(symbol)}" width="28" height="28" decoding="async" />`
  : '');
const usd = (n) => `$${(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (iso) => {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) ? new Date(t).toLocaleString() : '—';
};
const plural = (n, one, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;
const shortTx = (tx) => (tx.length > 18 ? `${tx.slice(0, 8)}…${tx.slice(-6)}` : tx);

function tokenCard(c) {
  return `<button type="button" class="card klv-card token-card" data-tab="subscriptions">
    <span>Paid in ${esc(c.symbol)}</span>
    <b>${tokenImg(c.symbol, 'klv-logo sm')}<i>${esc(c.total)}</i> <em>${esc(c.symbol)}</em></b>
    <small>${esc(usd(c.usd))} · ${esc(plural(c.payments, 'purchase'))} · ${esc(c.month)} ${esc(c.symbol)} this month</small>
  </button>`;
}

function moneyCard(label, amount, hint) {
  return `<button type="button" class="card" data-tab="subscriptions">
    <span>${esc(label)}</span>
    <b>${esc(usd(amount))}</b>
    ${hint ? `<small>${esc(hint)}</small>` : ''}
  </button>`;
}

/** Subscription tracker cards: Gate Passes active and ended, all sales in dollars, and each token (KLV, CRO, SOL, DASH). */
export function subscriptionCards(sub) {
  if (!sub) return '';
  const tokens = Object.values(sub.chains || {}).map(tokenCard).join('');
  return `<div class="cards sub-cards">
    ${card('Active subscriptions', sub.active, 'data-tab="subscriptions"', `${formatCount(sub.activePaid)} paid · ${formatCount(sub.activeFree)} free pass`)}
    ${card('Inactive subscriptions', sub.inactive, 'data-tab="subscriptions"', `${formatCount(sub.expiring7d)} active ones end within 7 days`)}
    ${moneyCard('Total sales', sub.usdTotal, `${plural(sub.payments, 'purchase')} · ${plural(sub.payingAccounts, 'Gate Pass buyer')}`)}
    ${moneyCard('Sales this month', sub.usdMonth, `${plural(sub.buysMonth, 'purchase')} in ${sub.month}`)}
    ${tokens}
  </div>`;
}

/** Every real-money purchase, newest first. */
export function purchaseLogHtml(sub) {
  const rows = () => (sub.purchases || []).map((p) => `<tr>
      <td data-label="When"><b>${esc(when(p.at))}</b></td>
      <td data-label="Bought"><b>${esc(p.label)}</b></td>
      <td data-label="Paid"><b>${tokenImg(p.symbol)}${esc(p.amount)} ${esc(p.symbol)}</b><small>${p.usd == null ? '—' : esc(usd(p.usd))}</small></td>
      <td data-label="Account"><b>${esc(p.hunter || '—')}</b><small>${esc(p.email || p.userId || '—')}</small></td>
      <td data-label="Transaction">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer"><code>${esc(shortTx(p.tx))}</code></a>` : '—'}</td>
    </tr>`).join('');
  return foldHtml({
    id: 'sub-log',
    title: 'Purchase log',
    kicker: 'Latest 500 purchases',
    meta: plural((sub.purchases || []).length, 'purchase'),
    cls: 'purchase-sheet',
    body: () => `<div class="table-wrap"><table class="hunters purchase-table"><thead><tr>
      <th>When</th><th>Bought</th><th>Paid</th><th>Account</th><th>Transaction</th>
    </tr></thead><tbody>${rows() || '<tr><td colspan="5" class="empty">No purchases yet.</td></tr>'}</tbody></table></div>
    <p class="empty">Gate Pass terms and character slots paid in KLV, CRO, SOL or DASH, verified on-chain. The dollar price is the one quoted at checkout. Open a transaction to see it on the token's explorer.</p>`,
  });
}

/** Every account with a Gate Pass (active or ended) or a purchase. */
export function subscribersHtml(sub) {
  const status = (r) => (r.status === 'active' ? `Active · ${plural(r.daysLeft, 'day')} left` : r.status === 'ended' ? 'Ended' : 'No Gate Pass');
  const list = sub.subscribers || [];
  const rows = () => list.map((r) => `<tr>
      <td data-label="Account"><b>${esc(r.hunter || '—')}</b><small>${esc(r.email || r.userId)}</small></td>
      <td data-label="Gate Pass"><b>${esc(status(r))}</b><small>${r.expiresAt ? `${r.status === 'active' ? 'Ends' : 'Ended'} ${esc(when(r.expiresAt))}` : ''}</small></td>
      <td data-label="Kind"><b>${esc(r.kind === 'paid' ? 'Paid' : r.kind === 'free' ? 'Free pass' : '—')}</b></td>
      <td data-label="Spent"><b>${esc(usd(r.usd))}</b><small>${esc(formatCount(r.gatepassBuys))} Gate Pass · ${esc(plural(r.slotBuys, 'slot'))}${r.mountBuys ? ` · ${esc(plural(r.mountBuys, 'mount'))}` : ''}${r.tokens.length ? ` · ${esc(r.tokens.join(', '))}` : ''}</small></td>
      <td data-label="Last purchase">${r.lastBuy ? `<b>${esc(r.lastBuy.label)}</b><small>${esc(when(r.lastBuy.at))} · ${esc(r.lastBuy.symbol)}</small>` : '—'}</td>
    </tr>`).join('');
  return foldHtml({
    id: 'sub-subs',
    title: 'Subscribers',
    kicker: 'Gate Pass',
    meta: `${formatCount(list.filter((r) => r.status === 'active').length)} active · ${formatCount(list.length)} listed`,
    cls: 'subscriber-sheet',
    body: () => `<div class="table-wrap"><table class="hunters subscriber-table"><thead><tr>
      <th>Account</th><th>Gate Pass</th><th>Kind</th><th>Spent</th><th>Last purchase</th>
    </tr></thead><tbody>${rows() || '<tr><td colspan="5" class="empty">No subscribers yet.</td></tr>'}</tbody></table></div>`,
  });
}

export function subscriptionsHtml(ui) {
  const sub = ui.subscriptions;
  if (!sub) {
    return `<section class="sheet mg-frame"><header><span>Gate Pass</span><h2>Subscriptions</h2></header><p class="empty">${esc(ui.subscriptionsError || 'Loading the subscription record…')}</p></section>`;
  }
  const months = sub.usdMonths || [];
  const max = Math.max(1, ...months.map((m) => m.usd || 0));
  const bars = months.map((m) => {
    const w = Math.round(((m.usd || 0) / max) * 100);
    const tokens = Object.entries(m.chains || {}).map(([sym, n]) => `${formatCount(n)} ${sym}`).join(' · ');
    return `<div class="bar" style="--p:${w}%"><span>${esc(m.key)}</span><b>${esc(usd(m.usd))} · ${esc(plural(m.buys, 'buy'))}${tokens ? ` (${esc(tokens)})` : ''}</b><i></i></div>`;
  }).join('');
  const products = (sub.products || []).map((p) => `<div><dt>${esc(p.label)}</dt><dd>${esc(formatCount(p.buys))} sold · ${esc(usd(p.usd))} · ${esc(formatCount(p.month))} this month</dd></div>`).join('');
  const summary = () => `<dl class="facts">
        <div><dt>Active</dt><dd>${esc(formatCount(sub.active))} (${esc(formatCount(sub.activePaid))} paid, ${esc(formatCount(sub.activeFree))} on a free pass)</dd></div>
        <div><dt>Inactive</dt><dd>${esc(formatCount(sub.inactive))} expired</dd></div>
        <div><dt>Ending within 7 days</dt><dd>${esc(formatCount(sub.expiring7d))}</dd></div>
        <div><dt>All sales</dt><dd>${esc(usd(sub.usdTotal))} from ${esc(plural(sub.payments, 'purchase'))} (${esc(usd(sub.usdGatePass))} Gate Pass, ${esc(usd(sub.usdSlots))} character slots, ${esc(usd(sub.usdMounts || 0))} mounts)</dd></div>
        <div><dt>Sales in ${esc(sub.month)}</dt><dd>${esc(usd(sub.usdMonth))} from ${esc(plural(sub.buysMonth, 'purchase'))}</dd></div>
      </dl>
      <h3>Sales by month (all tokens, USD)</h3>
      <div class="bars">${bars}</div>
      ${tokenTotalsHtml(sub)}
      ${products ? `<h3>Sold by product</h3><dl class="facts">${products}</dl>` : ''}
      <p class="empty">Months are UTC calendar months. Active means the Gate Pass has not run out yet. Amounts come from the verified on-chain payments recorded in the account system.</p>`;
  return `${subscriptionCards(sub)}
    ${foldHtml({ id: 'sub-summary', title: 'Subscriptions', kicker: 'Gate Pass', meta: `${formatCount(sub.active)} active · ${usd(sub.usdMonth)} in ${sub.month}`, cls: 'sub-sheet', phone: true, body: summary })}
    ${purchaseLogHtml(sub)}
    ${subscribersHtml(sub)}
    ${referralPayoutsHtml(sub.referralPayouts)}`;
}

/** Totals for every payment token (KLV, CRO, SOL, DASH). */
function tokenTotalsHtml(sub) {
  if (!sub.chains) return '';
  const rows = Object.values(sub.chains).map((c) => `<div><dt>${tokenImg(c.symbol)}${esc(c.symbol)}</dt><dd>${esc(c.total)} ${esc(c.symbol)} total (${esc(usd(c.usd))}) · ${esc(c.month)} this month (${esc(usd(c.usdMonth))}) · ${esc(plural(c.payments, 'payment'))}</dd></div>`).join('');
  const slots = sub.slots ? `<div><dt>Character slots</dt><dd>${esc(formatCount(sub.slots.sales))} sold · Current price $5 · ${esc(formatCount(sub.slots.month))} this month · ${esc(formatCount(sub.slots.accounts))} accounts</dd></div>` : '';
  const mounts = sub.mounts ? `<div><dt>Mounts</dt><dd>${esc(formatCount(sub.mounts.sales))} sold · ${esc(formatCount(sub.mounts.month))} this month · ${esc(formatCount(sub.mounts.accounts))} accounts</dd></div>` : '';
  return `<h3>Paid by token</h3><dl class="facts">${rows}${slots}${mounts}</dl>`;
}

/** 5% referral rewards owed, one line per referrer and token, with a field for the payout transaction id. */
export function referralPayoutsHtml(owed) {
  if (!Array.isArray(owed)) return '<p class="empty">Referral balances unavailable.</p>';
  const rows = owed.map((g, i) => `<div class="recent payout-row">
      <b>${esc(g.referrer)} · ${esc(g.amount)} ${esc(g.symbol)}</b>
      <span>$${esc(Number(g.usd).toFixed(2))} · ${esc(formatCount(g.rewards))} referral payments · to <code>${esc(g.address || 'no wallet')}</code></span>
      <input type="text" data-payout-tx="${i}" data-reward-key="${esc(JSON.stringify([g.address, g.symbol, g.amount, g.rewardIds]))}" placeholder="${esc(g.symbol)} payout transaction id" autocomplete="off" spellcheck="false" />
      <button type="button" class="act" data-payout-index="${i}">Mark paid</button>
    </div>`).join('');
  return foldHtml({
    id: 'sub-payouts',
    title: 'Referral payouts owed',
    kicker: 'Referrals',
    meta: owed.length ? `${formatCount(owed.length)} to pay` : 'Nothing owed',
    cls: 'payout-sheet',
    body: `<p class="empty">Send each line to the wallet shown (the referrer's current payout wallet for that token), then paste the transaction id and mark it paid. Players see it as received.</p>
    <div class="recents">${rows || '<p class="empty">Nothing owed right now.</p>'}</div>`,
  });
}

export function passCodesHtml(ui) {
  const rows = () => (ui.passCodes || []).map((pass) => {
    const status = pass.redeemed_at
      ? `Redeemed ${new Date(pass.redeemed_at).toLocaleString()}`
      : 'Ready to redeem';
    return `<div class="recent pass-code-row">
      <b>••••-${esc(pass.code_hint)}</b>
      <span>Issued ${esc(new Date(pass.created_at).toLocaleString())}</span>
      <em>${esc(status)}</em>
    </div>`;
  }).join('');
  const issued = ui.newPassCode
    ? `<div class="issued-pass"><span>New code — copy it now. It is only shown once.</span><code>${esc(ui.newPassCode)}</code><button type="button" class="act" data-copy="${esc(ui.newPassCode)}">Copy free pass code</button></div>`
    : '';
  const codes = ui.passCodes || [];
  const ready = codes.filter((pass) => !pass.redeemed_at).length;
  return `<section class="sheet mg-frame pass-admin">
    <header><span>Guild master tools</span><h2>10-day free passes</h2></header>
    <p class="empty">Issue a single-use code. Each code adds 10 days to the player's Gate Pass and can be redeemed by one game account.</p>
    <button type="button" class="act" data-issue-passcode ${ui.passCodeBusy ? 'disabled' : ''}>${ui.passCodeBusy ? 'Creating code…' : 'Issue 10-day free pass code'}</button>
    ${issued}
  </section>
  ${ui.passCodesError ? '<p class="empty">Code history unavailable. Refresh to retry.</p>' : foldHtml({ id: 'passes-codes', title: 'Issued codes', kicker: 'Latest 100', meta: `${formatCount(ready)} ready · ${formatCount(codes.length - ready)} redeemed`, open: true, phone: true, body: () => `<div class="recents">${rows() || '<p class="empty">No free pass codes have been issued yet.</p>'}</div>` })}`;
}

export function stageHtml(model, ui) {
  if (!model) return '<p class="empty">Opening the guild record…</p>';
  if (ui.tab === 'accounts') return accountsTab(model, ui);
  if (ui.tab === 'hunters') return huntersTab(model, ui);
  if (ui.tab === 'coffers') return coffersTab(model, ui);
  if (ui.tab === 'bestiary') return bestiaryTab(model, ui);
  if (ui.tab === 'paths') return pathsTab(model, ui);
  if (ui.tab === 'passes') return passCodesHtml(ui);
  if (ui.tab === 'subscriptions') return subscriptionsHtml(ui);
  return ledgerTab(model, ui);
}

export function drawerHtml(model, ui) {
  const player = model?.selected;
  if (!player) return '';
  const roster = player.roster;
  const index = Math.max(0, Math.min(roster.length - 1, ui.char | 0));
  const character = roster[index];
  const tabs = roster.map((item, i) => (
    `<button type="button" class="char-tab${i === index ? ' on' : ''}" data-char="${i}">${esc(item.name)}</button>`
  )).join('');
  const body = character ? characterBody(character) : '<p class="empty">This account has not made a hunter.</p>';
  const retired = player.retired.length
    ? `<p class="retired">${player.retired.length} retired: ${esc(player.retired.map((item) => item.name).join(', '))}</p>`
    : '';
  const staffAction = ui.canPromote && player.kind === 'account' && player.email
    ? player.role === 'moderator'
      ? `<button type="button" class="act warn" data-demote="${esc(player.id)}">Remove moderator</button>`
      : `<button type="button" class="act" data-promote="${esc(player.id)}">Make moderator</button>`
    : '';
  return `<aside class="drawer mg-frame" aria-label="Hunter">
    <header>
      <div>
        <b>${esc(player.name)}</b>
        <small>${esc(player.sub)}</small>
        ${staffBadge(player)}
      </div>
      <button type="button" class="icon" data-clear="player" aria-label="Close">×</button>
    </header>
    ${player.email ? `<button type="button" class="copy" data-copy="${esc(player.email)}">Copy email</button>` : ''}
    ${ui.canPromote && player.kind === 'account' ? `<button type="button" class="act primary" data-inspect="${esc(player.id)}">Open save: view and edit</button>` : ''}
    ${staffAction}
    ${accessFacts(player, model.now)}
    ${tabs ? `<div class="char-tabs">${tabs}</div>` : ''}
    ${body}
    ${retired}
  </aside>`;
}

function characterBody(character) {
  const skills = character.skills.map((skill) => (
    `<div class="skill" title="${esc(skill.name)} ${skill.level}"><span>${esc(skill.name)}</span><b>${skill.level}</b><i style="--p:${pct(skill.level, 99)}%"></i></div>`
  )).join('');
  const slain = character.slain.map((row) => (
    `<li><span>${esc(row.name)}</span><b>${esc(formatCount(row.n))}</b></li>`
  )).join('');
  const path = character.pathName ? `${character.pathName} ${character.pathDepth}/${PATHS.find(p => p.id === character.pathId)?.skills.length}` : 'No path yet';
  return `<dl class="facts">
      <div><dt>Path</dt><dd>${esc(character.className)} · ${esc(path)}</dd></div>
      <div><dt>Level</dt><dd>${character.level} · rank ${esc(character.rankLetter)}</dd></div>
      <div><dt>Gold</dt><dd>${esc(formatCount(character.gold))}</dd></div>
      <div><dt>Slain</dt><dd>${esc(formatCount(character.kills))}</dd></div>
      <div><dt>Realm</dt><dd>${esc(realmName(character.realm))}</dd></div>
      ${character.quest ? `<div><dt>Quest</dt><dd>${esc(character.quest)}</dd></div>` : ''}
    </dl>
    <h3>Skills</h3>
    <div class="skills">${skills}</div>
    <h3>Slain</h3>
    ${slain ? `<ul class="slain">${slain}</ul>` : '<p class="empty">Nothing slain.</p>'}`;
}

export function leadIndex(player) {
  if (!player?.roster?.length) return 0;
  let best = 0;
  player.roster.forEach((character, index) => {
    const lead = player.roster[best];
    if (character.level > lead.level || (character.level === lead.level && character.kills > lead.kills)) best = index;
  });
  return best;
}
