/**
 * Traffic tab: page views, visits, unique visitors, new vs returning, where visitors come
 * from and what they use. Data comes from the track beacon (site_visits) through the admin
 * function's `analytics` op. Draws itself, refreshes every minute while open.
 */
import { loadAnalytics } from './api.js';
import { esc } from './view.js';
import { bindFolds, foldHtml, isNarrow, pickHtml } from './fold.js';

export const TRAFFIC_WINDOWS = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

/** Validated on the #0e0d0f surface (dark mode, CVD-safe pair). */
export const TRAFFIC_COLORS = { returning: '#338ced', fresh: '#e76624' };

const REFRESH_MS = 60000;

const num = (n) => (Number(n) || 0).toLocaleString('en-US');
const pctOf = (part, whole) => (Number.isFinite(part) && whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–');

const TOP_LISTS = [
  ['pages', 'Top pages', 'Where visitors land and browse'],
  ['referrers', 'Referrers', 'Where visits start (Direct = typed or bookmarked)'],
  ['campaigns', 'Campaigns', 'utm_source or ref tags on visit links'],
  ['devices', 'Devices', ''],
  ['browsers', 'Browsers', ''],
  ['systems', 'Systems', ''],
  ['languages', 'Languages', ''],
];

const PAGE_NAMES = { '/': 'Landing page', '/play/': 'Game (/play/)', '/reset-password/': 'Password reset', '/admin.html': 'Admin', other: 'Other' };

function dayLabel(day, short = false) {
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(day);
  return d.toLocaleDateString('en-US', short ? { month: 'short', day: 'numeric', timeZone: 'UTC' } : { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function ago(at, now = Date.now()) {
  const t = typeof at === 'number' ? at : Date.parse(at);
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

function tile(label, value, hint) {
  return `<div class="card traffic-tile"><span>${esc(label)}</span><b>${esc(value)}</b>${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;
}

/** Stacked bars: returning visitors at the base, new visitors on top, one bar per UTC day. */
export function dailyChartSvg(daily, { width = 720, height = 220 } = {}) {
  const rows = Array.isArray(daily) ? daily : [];
  if (!rows.length) return '<p class="empty">No days in this window.</p>';
  const padL = 34; const padR = 8; const padT = 10; const padB = 24;
  const plotW = width - padL - padR; const plotH = height - padT - padB;
  const max = Math.max(1, ...rows.map((r) => (r.newVisitors || 0) + (r.returningVisitors || 0)));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const nice = [1, 2, 5, 10].map((m) => m * step).find((s) => max / s <= 5) || step * 10;
  const top = Math.ceil(max / nice) * nice;
  const y = (v) => padT + plotH - (v / top) * plotH;
  const slot = plotW / rows.length;
  const barW = Math.max(2, Math.min(28, slot - 2));
  const grid = [];
  for (let v = 0; v <= top; v += nice) {
    grid.push(`<line x1="${padL}" x2="${width - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="tr-grid"/>`
      + `<text x="${padL - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" class="tr-axis">${num(v)}</text>`);
  }
  const every = Math.max(1, Math.ceil(rows.length / 8));
  const bars = rows.map((r, i) => {
    const x = padL + i * slot + (slot - barW) / 2;
    const ret = r.returningVisitors || 0; const fresh = r.newVisitors || 0;
    const hRet = (ret / top) * plotH; const hNew = (fresh / top) * plotH;
    const base = padT + plotH;
    const gap = ret && fresh ? 2 : 0;
    const tip = `${dayLabel(r.day)}|${fresh}|${ret}|${r.visits || 0}|${r.views || 0}`;
    const rx = Math.min(4, barW / 2);
    const retRect = ret ? `<rect x="${x.toFixed(1)}" y="${(base - hRet).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hRet).toFixed(1)}" rx="${fresh ? 0 : rx}" fill="${TRAFFIC_COLORS.returning}"/>` : '';
    const newRect = fresh ? `<rect x="${x.toFixed(1)}" y="${(base - hRet - gap - hNew).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, hNew).toFixed(1)}" rx="${rx}" fill="${TRAFFIC_COLORS.fresh}"/>` : '';
    const label = i % every === 0 || (i === rows.length - 1 && i % every >= Math.ceil(every / 2) + 1)
      ? `<text x="${(x + barW / 2).toFixed(1)}" y="${height - 6}" text-anchor="middle" class="tr-axis">${esc(dayLabel(r.day, true))}</text>` : '';
    return `<g>${retRect}${newRect}<rect class="tr-hit" data-tip="${esc(tip)}" x="${(padL + i * slot).toFixed(1)}" y="${padT}" width="${slot.toFixed(1)}" height="${plotH}" fill="transparent"/>${label}</g>`;
  }).join('');
  return `<svg class="tr-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Visitors per day, new and returning">${grid.join('')}${bars}</svg>`;
}

function dailyTable(daily) {
  const rows = [...(daily || [])].reverse();
  return `<div class="table-wrap"><table class="traffic-table"><thead><tr><th>Day (UTC)</th><th>New</th><th>Returning</th><th>Visits</th><th>Page views</th></tr></thead><tbody>${
    rows.map((r) => `<tr><td>${esc(dayLabel(r.day))}</td><td>${num(r.newVisitors)}</td><td>${num(r.returningVisitors)}</td><td>${num(r.visits)}</td><td>${num(r.views)}</td></tr>`).join('')
  }</tbody></table></div>`;
}

function topList(key, rows) {
  if (!rows?.length) return '<p class="empty">Nothing yet.</p>';
  const max = Math.max(1, ...rows.map((r) => r.visitors || 0));
  return `<div class="bars">${rows.map((r) => {
    const label = key === 'pages' ? (PAGE_NAMES[r.label] || r.label) : r.label;
    const p = Math.round(((r.visitors || 0) / max) * 100);
    return `<div class="bar" style="--p:${p}%" title="${esc(`${num(r.visitors)} visitors · ${num(r.views)} ${key === 'referrers' || key === 'campaigns' ? 'visits' : 'page views'}`)}"><span>${esc(label)}</span><b>${num(r.visitors)}</b><i></i></div>`;
  }).join('')}</div>`;
}

function recentTable(recent, now) {
  if (!recent?.length) return '<p class="empty">No visits recorded yet.</p>';
  return `<div class="table-wrap"><table class="traffic-table recent-table"><thead><tr><th>When</th><th>Visitor</th><th>Page</th><th>From</th><th>Device</th></tr></thead><tbody>${
    recent.map((r) => {
      const kind = r.newVisitor ? '<em class="tr-tag new">New</em>' : (r.newSession ? '<em class="tr-tag back">Return visit</em>' : '');
      return `<tr><td data-label="When">${esc(ago(r.seen, now))}<small>${esc(new Date(r.seen).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</small></td>`
        + `<td data-label="Visitor"><code>${esc(r.visitor)}</code> ${kind}</td>`
        + `<td data-label="Page">${esc(PAGE_NAMES[r.path] || r.path)}</td>`
        + `<td data-label="From">${esc(r.referrer || (r.newSession ? 'Direct' : '–'))}</td>`
        + `<td data-label="Device">${esc(r.device)}<small>${esc(`${r.browser} · ${r.os}${r.lang ? ` · ${r.lang}` : ''}`)}</small></td></tr>`;
    }).join('')
  }</tbody></table></div>`;
}

/** The whole tab for one analytics result. */
export function trafficHtml(data, ui = {}) {
  const days = ui.days || 30;
  const seg = `<label class="pick-label"><span>Window</span>${pickHtml('data-tr-days', TRAFFIC_WINDOWS.map((w) => [w.days, w.label]), days, 'Traffic window')}</label>`;
  const head = `<div class="traffic-top">${seg}<span class="note">${
    ui.error ? esc(ui.error) : data ? `Updated ${esc(ago(data.generatedAt, ui.now))} · days are UTC · bots are not counted` : 'Loading traffic…'
  }</span></div>`;
  if (!data) return head;
  const t = data.totals || {};
  const tiles = `<div class="cards traffic-tiles">
    ${tile('Unique visitors', num(t.visitors), `${num(t.allTimeVisitors)} all time`)}
    ${tile('New visitors', num(t.newVisitors), `${pctOf(t.newVisitors, t.visitors)} of visitors`)}
    ${tile('Returning visitors', num(t.returningVisitors), `${pctOf(t.returningVisitors, t.visitors)} of visitors`)}
    ${tile('Visits', num(t.visits), `${num(t.revisits)} return visits`)}
    ${tile('Page views', num(t.pageViews), t.visits ? `${(t.pageViews / t.visits).toFixed(1)} per visit` : '')}
    ${tile('Bounce rate', pctOf(t.bouncedVisits, t.visits), 'Visits with one page view')}
    ${tile('Active now', num(t.activeNow), 'Visitors in the last 5 minutes')}
  </div>`;
  const legend = `<div class="tr-legend"><span><i style="background:${TRAFFIC_COLORS.fresh}"></i>New visitors</span><span><i style="background:${TRAFFIC_COLORS.returning}"></i>Returning visitors</span>
    <button type="button" class="seg${ui.table ? ' on' : ''}" data-tr-table>${ui.table ? 'Show chart' : 'Show table'}</button></div>`;
  const chart = foldHtml({
    id: 'tr-chart',
    title: 'Visitors',
    kicker: 'Per day',
    meta: `${num((data.daily || []).length)} days`,
    cls: 'traffic-chart',
    phone: true,
    // A phone gets a narrower drawing, so the bars and day labels are not shrunk to a sliver.
    body: () => `${legend}<div class="tr-plot">${ui.table ? dailyTable(data.daily) : dailyChartSvg(data.daily, ui.narrow ? { width: 380, height: 240 } : undefined)}<div class="tr-tip" hidden></div></div>`,
  });
  const lists = `<div class="traffic-lists">${TOP_LISTS.map(([key, title, hint]) => {
    const rows = data.top?.[key] || [];
    const lead = rows[0] ? `${key === 'pages' ? (PAGE_NAMES[rows[0].label] || rows[0].label) : rows[0].label} · ${num(rows[0].visitors)}` : 'Nothing yet';
    return foldHtml({ id: `tr-${key}`, title, kicker: hint || 'Visitors', meta: lead, body: () => topList(key, rows) });
  }).join('')}</div>`;
  const recent = foldHtml({
    id: 'tr-recent',
    title: 'Recent visits',
    kicker: 'Latest 50 page loads',
    meta: `${num((data.recent || []).length)} loads`,
    body: () => recentTable(data.recent, ui.now),
  });
  return `${head}${tiles}${chart}${lists}${recent}`;
}

function showTip(root, target, clientX, clientY) {
  const tip = root.querySelector('.tr-tip');
  const plot = root.querySelector('.tr-plot');
  if (!tip || !plot) return;
  if (!target) { tip.hidden = true; return; }
  const [day, fresh, ret, visits, views] = String(target.dataset.tip).split('|');
  tip.innerHTML = `<b>${esc(day)}</b>
    <span><i style="background:${TRAFFIC_COLORS.fresh}"></i>New <em>${num(fresh)}</em></span>
    <span><i style="background:${TRAFFIC_COLORS.returning}"></i>Returning <em>${num(ret)}</em></span>
    <span>Visits <em>${num(visits)}</em></span><span>Page views <em>${num(views)}</em></span>`;
  tip.hidden = false;
  const box = plot.getBoundingClientRect();
  const x = Math.min(box.width - tip.offsetWidth - 4, Math.max(4, clientX - box.left + 12));
  const yy = Math.max(4, clientY - box.top - tip.offsetHeight - 8);
  tip.style.left = `${x}px`;
  tip.style.top = `${yy}px`;
}

export function mountTraffic(stage, session, deps = {}) {
  const load = deps.load || loadAnalytics;
  const ui = { days: 30, table: false, error: '', now: Date.now() };
  let data = null;
  let request = 0;
  const root = document.createElement('div');
  root.className = 'traffic-root';
  root.dataset.ownFolds = '';
  stage.innerHTML = '';
  stage.appendChild(root);
  const draw = () => { ui.now = Date.now(); ui.narrow = isNarrow(); root.innerHTML = trafficHtml(data, ui); };
  const fetchNow = async () => {
    if (!root.isConnected) return;
    const ticket = ++request;
    try {
      const next = await load(session, ui.days);
      if (ticket !== request || !root.isConnected) return;
      data = next;
      ui.error = '';
    } catch (err) {
      if (ticket !== request || !root.isConnected) return;
      ui.error = (data ? 'Previous snapshot · ' : '') + (err?.message || 'Traffic could not be loaded.');
    }
    draw();
  };
  root.addEventListener('traffic-refresh', fetchNow);
  root.addEventListener('change', (event) => {
    const pick = event.target.closest?.('select[data-tr-days]');
    if (!pick) return;
    const days = Number(pick.value);
    ui.error = '';
    ui.days = TRAFFIC_WINDOWS.some((w) => w.days === days) ? days : 30;
    data = null;
    draw();
    void fetchNow();
  });
  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-tr-table]')) { ui.table = !ui.table; draw(); }
  });
  // A closed section is not drawn; opening one draws the tab again.
  bindFolds(root, () => draw());
  const onMove = (event) => showTip(root, event.target.closest?.('.tr-hit'), event.clientX, event.clientY);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerdown', onMove);
  root.addEventListener('pointerleave', () => showTip(root, null));
  const timer = setInterval(() => {
    if (!root.isConnected) { clearInterval(timer); return; }
    if (!deps.paused?.() && document.visibilityState === 'visible') void fetchNow();
  }, REFRESH_MS);
  draw();
  void fetchNow();
  return root;
}
