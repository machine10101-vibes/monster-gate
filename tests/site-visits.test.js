import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isBot, parseUserAgent, referrerHost, sanitizeVisit, visitPath } from '../supabase/functions/_shared/visits.js';
import { SESSION_IDLE_MS, SESSION_KEY, VISITOR_KEY, trackVisit, visitIds, visitPayload } from '../src/site/visit.js';
import { TRAFFIC_COLORS, dailyChartSvg, trafficHtml } from '../src/admin/traffic.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const WIN_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const ANDROID_TAB = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MAC_EDGE = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Edg/124.0';
const V = '0f8fad5b-d9cb-469f-a165-70867728950e';
const S = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}

test('user agents map to device, browser and system', () => {
  assert.deepEqual(parseUserAgent(IPHONE), { device: 'Phone', browser: 'Safari', os: 'iOS' });
  assert.deepEqual(parseUserAgent(WIN_CHROME), { device: 'Desktop', browser: 'Chrome', os: 'Windows' });
  assert.deepEqual(parseUserAgent(ANDROID_TAB), { device: 'Tablet', browser: 'Chrome', os: 'Android' });
  assert.deepEqual(parseUserAgent(MAC_EDGE), { device: 'Desktop', browser: 'Edge', os: 'macOS' });
});

test('bots and link-preview fetchers are not counted', () => {
  assert.equal(isBot('Twitterbot/1.0'), true);
  assert.equal(isBot('facebookexternalhit/1.1'), true);
  assert.equal(isBot('Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/124.0'), true);
  assert.equal(isBot(''), true);
  assert.equal(isBot(IPHONE), false);
  assert.equal(sanitizeVisit({ visitorId: V, sessionId: S }, 'Googlebot/2.1'), null);
});

test('referrers keep only the outside host; own site and junk count as direct', () => {
  assert.equal(referrerHost('https://www.google.com/search?q=monster'), 'google.com');
  assert.equal(referrerHost('https://t.co/abc'), 't.co');
  assert.equal(referrerHost('https://monstergate.online/play/'), '');
  assert.equal(referrerHost('not a url'), '');
  assert.equal(referrerHost(''), '');
});

test('paths fold to the known pages', () => {
  assert.equal(visitPath('/'), '/');
  assert.equal(visitPath('/index.html'), '/');
  assert.equal(visitPath('/play'), '/play/');
  assert.equal(visitPath('/play/index.html?mmo=1'), '/play/');
  assert.equal(visitPath('/reset-password/'), '/reset-password/');
  assert.equal(visitPath('/wp-admin/'), 'other');
});

test('a beacon becomes a clean row with no IP and no account', () => {
  const row = sanitizeVisit({
    visitorId: V.toUpperCase(), sessionId: S, path: '/play/', referrer: 'https://x.com/post', utmSource: 'Discord<script>',
    lang: 'en-US', screenW: 390.4, newVisitor: true, newSession: true, ip: '1.2.3.4', userId: 'x',
  }, IPHONE);
  assert.deepEqual(row, {
    visitor_id: V, session_id: S, path: '/play/', referrer_host: 'x.com', utm_source: 'discordscript',
    device: 'Phone', browser: 'Safari', os: 'iOS', lang: 'en', screen_w: 390, is_new_visitor: true, new_session: true,
  });
  assert.equal(sanitizeVisit({ visitorId: 'nope', sessionId: S }, IPHONE), null);
  assert.equal(sanitizeVisit(null, IPHONE), null);
  assert.equal(sanitizeVisit([], IPHONE), null);
});

test('first load is a new visitor; reload in the same session is neither new visitor nor new visit', () => {
  const local = memStore(); const session = memStore();
  const a = visitIds({ local, session, now: 1000 });
  assert.equal(a.newVisitor, true);
  assert.equal(a.newSession, true);
  const b = visitIds({ local, session, now: 2000 });
  assert.equal(b.newVisitor, false);
  assert.equal(b.newSession, false);
  assert.equal(b.visitorId, a.visitorId);
  assert.equal(b.sessionId, a.sessionId);
  assert.ok(local.map.has(VISITOR_KEY));
  assert.ok(session.map.has(SESSION_KEY));
});

test('coming back after 30 idle minutes is a return visit by the same visitor', () => {
  const local = memStore(); const session = memStore();
  const a = visitIds({ local, session, now: 0 });
  const b = visitIds({ local, session, now: SESSION_IDLE_MS + 1 });
  assert.equal(b.newVisitor, false);
  assert.equal(b.newSession, true);
  assert.equal(b.visitorId, a.visitorId);
  assert.notEqual(b.sessionId, a.sessionId);
  const fresh = visitIds({ local, session: memStore(), now: 5 });
  assert.equal(fresh.newSession, true, 'a new tab or browser restart starts a new visit');
});

test('storage that throws (private mode) still gives ids', () => {
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const ids = visitIds({ local: bad, session: bad, now: 1 });
  assert.match(ids.visitorId, /^[0-9a-f-]{36}$/);
  assert.equal(ids.newVisitor, true);
});

test('payload carries path, referrer, utm tag, language and screen width', () => {
  const body = visitPayload({ visitorId: V, sessionId: S, newVisitor: true, newSession: true }, {
    location: { pathname: '/', search: '?utm_source=tiktok' },
    document: { referrer: 'https://tiktok.com/' },
    navigator: { language: 'es-MX' },
    screen: { width: 412 },
  });
  assert.equal(body.path, '/');
  assert.equal(body.utmSource, 'tiktok');
  assert.equal(body.referrer, 'https://tiktok.com/');
  assert.equal(body.lang, 'es-MX');
  assert.equal(body.screenW, 412);
});

test('trackVisit posts once to the track function with the publishable key', async () => {
  const calls = [];
  const deps = {
    force: true,
    localStorage: memStore(), sessionStorage: memStore(),
    location: { pathname: '/play/', search: '' }, document: { referrer: '' }, navigator: { language: 'en' }, screen: { width: 1280 },
    loadConfig: async () => ({ url: 'https://x.supabase.co', key: 'pub' }),
    fetch: async (url, init) => { calls.push([url, init]); return { ok: true }; },
  };
  const body = await trackVisit(deps);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'https://x.supabase.co/functions/v1/track');
  assert.equal(calls[0][1].keepalive, true);
  assert.equal(calls[0][1].headers.apikey, 'pub');
  assert.equal(JSON.parse(calls[0][1].body).path, '/play/');
  assert.equal(body.newVisitor, true);
  const off = await trackVisit({ ...deps, loadConfig: async () => ({}) });
  assert.equal(off, null, 'no Supabase config: nothing is sent');
  const broken = await trackVisit({ ...deps, fetch: () => { throw new Error('offline'); } });
  assert.equal(broken, null, 'a failed send never throws');
});

const SAMPLE = {
  days: 7, generatedAt: new Date().toISOString(),
  totals: { pageViews: 40, visits: 20, visitors: 12, newVisitors: 8, returningVisitors: 4, revisits: 6, bouncedVisits: 9, activeNow: 2, allTimeVisitors: 30 },
  daily: [
    { day: '2026-12-08', views: 10, visits: 6, newVisitors: 3, returningVisitors: 2 },
    { day: '2026-12-09', views: 30, visits: 14, newVisitors: 5, returningVisitors: 0 },
  ],
  top: {
    pages: [{ label: '/', views: 25, visitors: 10 }, { label: '/play/', views: 15, visitors: 6 }],
    referrers: [{ label: 'Direct', views: 12, visitors: 8 }, { label: 'x.com', views: 8, visitors: 4 }],
    devices: [{ label: 'Phone', views: 30, visitors: 9 }],
  },
  recent: [{ seen: new Date().toISOString(), path: '/play/', referrer: '<b>x</b>', device: 'Phone', browser: 'Safari', os: 'iOS', lang: 'en', newVisitor: true, newSession: true, visitor: '0f8fad5b' }],
};

test('traffic tab shows totals, legend, chart, lists and recent visits', () => {
  const html = trafficHtml(SAMPLE, { days: 7 });
  for (const text of ['Unique visitors', 'New visitors', 'Returning visitors', 'Visits', 'Page views', 'Bounce rate', 'Active now',
    'Top pages', 'Referrers', 'Devices', 'Recent visits', 'Landing page', 'Game (/play/)', 'Show table']) {
    assert.ok(html.includes(text), text);
  }
  assert.ok(html.includes('45%'), 'bounce rate 9 of 20');
  assert.ok(html.includes(TRAFFIC_COLORS.fresh) && html.includes(TRAFFIC_COLORS.returning));
  assert.match(html, /<select class="pick" data-tr-days[^>]*>[\s\S]*?<option value="7" selected>7 days<\/option>/, 'the window is a drop-down on 7 days');
  assert.match(html, /<details data-fold="tr-recent"[^>]* open>/, 'sections are drop-downs, open by default on a wide screen');
  assert.ok(!html.includes('<b>x</b>'), 'referrers are escaped');
  const table = trafficHtml(SAMPLE, { days: 7, table: true });
  assert.ok(table.includes('Day (UTC)') && table.includes('Show chart'));
  assert.ok(trafficHtml(null, {}).includes('Loading traffic'));
});

test('daily chart stacks returning under new with a 2px gap and one hover target per day', () => {
  const svg = dailyChartSvg(SAMPLE.daily);
  assert.equal((svg.match(/class="tr-hit"/g) || []).length, 2);
  assert.equal((svg.match(new RegExp(TRAFFIC_COLORS.returning, 'g')) || []).length, 1, 'no bar for a zero-returning day');
  assert.equal((svg.match(new RegExp(TRAFFIC_COLORS.fresh, 'g')) || []).length, 2);
  assert.ok(svg.includes('data-tip="Tue, Dec 8|3|2|6|10"'));
  assert.ok(dailyChartSvg([]).includes('No days'));
});

test('wiring: beacon on landing, game (not the tour frame) and reset page; admin op, function, migration', () => {
  assert.match(src('../src/site/boot.js'), /trackVisit\(/);
  assert.match(src('../src/main.js'), /if \(!Showcase\.embedded\(\)\) void trackVisit\(\)/);
  assert.match(src('../src/wallet/resetPasswordPage.js'), /void trackVisit\(\)/);
  const traffic = src('../supabase/functions/traffic/index.ts');
  assert.match(traffic, /body\.op !== "analytics"/);
  assert.match(traffic, /rpc\("site_analytics"/);
  assert.match(traffic, /user\.role !== "master"/);
  assert.match(src('../src/admin/api.js'), /op: 'analytics', days \}, 'traffic'\)/);
  assert.match(src('../supabase/config.toml'), /\[functions\.traffic\]\nenabled = true\n#[^\n]*\nverify_jwt = false/);
  assert.match(src('../supabase/config.toml'), /\[functions\.track\]\nenabled = true\n#[^\n]*\nverify_jwt = false/);
  const sql = src('../supabase/migrations/20261209160000_site_visits.sql');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on function public\.site_analytics\(int\) from public, anon, authenticated/);
  assert.doesNotMatch(sql, /\b(ip|ip_address|user_agent)\s+(inet|text)/i);
  const main = src('../src/admin/main.js');
  assert.match(main, /'traffic'\]/);
  assert.match(src('../admin.html'), /data-tab="traffic"/);
});

test('admin api: only the Traffic call goes to the traffic function', () => {
  const api = src('../src/admin/api.js');
  assert.equal((api.match(/functions\/v1\/admin`/g) || []).length, 1, 'postAdmin still calls admin');
  assert.match(api, /async function postAdminData\(session, body, fn = 'admin'\)/);
});
