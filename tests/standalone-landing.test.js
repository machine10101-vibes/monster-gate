import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ANON_KEY } from '../src/systems/progress.js';
import { META_KEY } from '../src/systems/roster.js';
import { COPY, GATE_OPENS_ISO, GATE_OPENS_MS, PLAY_HREF, SIGNIN_HREF } from '../src/site/copy.js';
import { remainingParts } from '../src/site/countdown.js';
import {
  playHrefFromRoot,
  shouldForwardRootToPlay,
} from '../src/site/forward.js';
import { createAccount, isValidEmail, mountSignup } from '../src/site/signup.js';
import { gmailFrom, grantWelcomePass, passLine, sendWelcomeEmail, welcomeHtml, welcomeText, WELCOME_SUBJECT } from '../supabase/functions/_shared/welcomeEmail.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('root is a standalone landing page; the game lives at /play/', () => {
  const landing = src('../index.html');
  const game = src('../play/index.html');
  const vite = src('../vite.config.js');
  const pages = src('../.github/workflows/publish-pages.yml');
  assert.match(vite, /play\/index\.html/);
  assert.match(pages, /play\/index\.html/);
  assert.match(pages, /! grep -q 'id="game"' "\$publish_dir\/index\.html"/);
  assert.doesNotMatch(landing, /id="game"/);
  assert.doesNotMatch(landing, /src\/main\.js/);
  assert.doesNotMatch(landing, /id="btn-account-signin"/);
  assert.match(landing, /src="\/src\/site\/boot\.js"/);
  assert.match(landing, /id="btn-play-hero"[^>]*href="\/play\/"/);
  assert.match(landing, /id="join-signin" href="\/play\/\?signin=1"/);
  assert.doesNotMatch(landing.replace(/<a class="wallet-link" id="join-signin"[^>]*>/, ''), /signin=1/, 'only the Sign in link skips the title card');
  assert.match(landing, />Enter Monster Gate</);
  assert.match(landing, /Monsters are coming through the Gate\./);
  assert.match(landing, /A 3D pixel monster-hunting adventure, played online in your browser\./);
  assert.match(landing, /OPEN BETA · JANUARY 1, 2027/);
  assert.match(game, /id="game"/);
  assert.match(game, /src="\/src\/main\.js"/);
  assert.doesNotMatch(game, /id="btn-account-signin"|id="btn-wallet"/);
  assert.match(game, /id="btn-play"/);
  assert.match(game, /fetch\('\/version\.json\?t='/);
});

test('approved copy, countdown, and Play target', () => {
  assert.equal(COPY.headline, 'Monsters are coming through the Gate.');
  assert.equal(PLAY_HREF, '/play/');
  assert.equal(SIGNIN_HREF, '/play/?signin=1');
  assert.equal(GATE_OPENS_ISO, '2027-01-01T08:00:00.000Z');
  assert.equal(GATE_OPENS_MS, Date.parse('2027-01-01T08:00:00.000Z'));
  const landing = src('../index.html');
  assert.doesNotMatch(landing, /up to 40 hunters at once/);
  assert.match(landing, /<h2>Create your account today<\/h2>/);
  assert.match(landing, /Be ready for launch\. Make your hunter account now and get a free 10-day Gate Pass that switches on when the Gate opens on January 1, 2027\./);
  assert.match(landing, /href="#join">Create your account</);
  assert.doesNotMatch(landing, /waitlist/i);
  assert.match(landing, /© 2026–2027 Monster Gate/);
  assert.match(landing, /href="\/privacy"[^>]*\bhidden\b/);
  assert.match(landing, /href="\/terms"[^>]*\bhidden\b/);
  assert.doesNotMatch(landing, /@gmail\.com|support@|mailto:/i);
  const parts = remainingParts(Date.parse('2026-12-08T08:00:00.000Z'));
  assert.equal(parts.done, false);
  assert.equal(parts.days, 24);
  assert.equal(remainingParts(Date.parse('2027-01-01T08:00:00.000Z')).done, true);
});

test('root auth and debug deep links forward to /play/ with query and hash', () => {
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '', hash: '' }), false);
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '?ref=ABCD2345', hash: '' }), false);
  assert.equal(shouldForwardRootToPlay({ pathname: '/reset-password', search: '', hash: '#access_token=x' }), false);
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '', hash: '#access_token=abc&type=recovery' }), true);
  assert.equal(
    playHrefFromRoot({ search: '', hash: '#access_token=abc&type=recovery' }),
    '/play/#access_token=abc&type=recovery',
  );
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '?code=pkce', hash: '' }), true);
  assert.equal(playHrefFromRoot({ search: '?world=1', hash: '' }), '/play/?world=1');
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '?debug=1', hash: '' }), true);
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '?photo=1', hash: '' }), true);
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '?mmo=1&mockwake=1', hash: '' }), true);
  assert.equal(shouldForwardRootToPlay({ pathname: '/', search: '', hash: '#mgimport=none' }), true);
  const landing = src('../index.html');
  assert.match(landing, /location\.replace\('\/play\/' \+ search \+ hash\)/);
  assert.match(src('../src/wallet/passwordReset.js'), /https:\/\/monstergate\.online\/reset-password/);
  assert.match(src('../src/admin/gate.js'), /basePath\(\)\}play\//);
});

test('landing never loads the game bundle, sockets, or hunt saves', () => {
  const boot = src('../src/site/boot.js');
  const hero = src('../src/site/tour.js');
  const wait = src('../src/site/signup.js');
  const landing = src('../index.html');
  assert.doesNotMatch(boot, /from ['"]\.\.\/main\.js['"]|from ['"]\.\.\/net\/mmo\.js['"]/);
  assert.doesNotMatch(boot + hero + wait, /new WebSocket|from ['"].*mmo\.js['"]/);
  assert.doesNotMatch(boot + hero, /attachMmo|ensureOnlineClient/);
  assert.equal(ANON_KEY, 'monster-gate-hunter-v1');
  assert.equal(META_KEY, 'monster-gate-roster-v1');
  assert.doesNotMatch(boot + hero + wait + landing, /monster-gate-hunter-v1|monster-gate-roster-v1/);
  assert.match(wait, /\/functions\/v1\/signup/);
});

test('the tour\'s Enter button opens the real sign-in form', () => {
  const landing = src('../index.html');
  const game = src('../src/main.js');
  assert.doesNotMatch(landing, /id="hero-gate-link"|hero-poster|id="hero-canvas"/);
  assert.equal(existsSync(new URL('../src/site/hero3d.js', import.meta.url)), false);
  assert.match(game, /params\.has\('signin'\)/);
  assert.match(game, /this\.openAccount\('signin'\)/);
  assert.match(game, /params\.delete\('signin'\)/);
});

test('landing account form creates a real account through the signup function', async () => {
  assert.equal(isValidEmail('hunter@example.com'), true);
  assert.equal(isValidEmail('nope'), false);
  const calls = [];
  const config = async () => ({ url: 'https://proj.supabase.co', key: 'sb_publishable_x' });
  const reply = (status) => async (url, init) => { calls.push({ url, init }); return { ok: status === 200, status }; };
  assert.deepEqual(await createAccount('nope', 'longenough', { config, fetchFn: reply(200) }), { ok: false, error: 'invalid-email' });
  assert.deepEqual(await createAccount('a@b.co', 'short', { config, fetchFn: reply(200) }), { ok: false, error: 'short-password' });
  assert.equal(calls.length, 0);
  assert.deepEqual(await createAccount(' Hunter@Example.com ', 'longenough', { config, fetchFn: reply(200) }), { ok: true, email: 'hunter@example.com' });
  assert.equal(calls[0].url, 'https://proj.supabase.co/functions/v1/signup');
  assert.deepEqual(JSON.parse(calls[0].init.body), { email: 'hunter@example.com', password: 'longenough' });
  assert.equal((await createAccount('a@b.co', 'longenough', { config, fetchFn: reply(409) })).error, 'exists');
  assert.equal((await createAccount('a@b.co', 'longenough', { config, fetchFn: reply(503) })).error, 'unavailable');
  assert.equal((await createAccount('a@b.co', 'longenough', { config, fetchFn: async () => { throw new Error('offline'); } })).error, 'unavailable');
  assert.equal((await createAccount('a@b.co', 'longenough', { config: async () => ({ url: '', key: '' }), fetchFn: reply(200) })).error, 'unavailable');
});

test('landing account form shows success and the way in', async () => {
  const el = (extra = {}) => ({ hidden: false, textContent: '', dataset: {}, value: '', disabled: false, ...extra });
  let onSubmit;
  const button = el();
  const link = el({ href: '' });
  const form = el({ addEventListener: (_, fn) => { onSubmit = fn; }, querySelector: () => button, reset() { this.reset_ = true; } });
  const done = el({ hidden: true, querySelector: () => link });
  const signin = el({ href: '' });
  const nodes = { 'join-form': form, 'join-email': el({ value: 'a@b.co' }), 'join-password': el({ value: 'longenough' }), 'join-msg': el(), 'join-done': done, 'join-ok': el(), 'join-signin': signin };
  const root = { getElementById: (id) => nodes[id] };
  let answer = { ok: false, error: 'exists' };
  mountSignup(root, { submit: async () => answer });
  assert.equal(link.href, '/play/');
  await onSubmit({ preventDefault() {} });
  assert.equal(nodes['join-msg'].dataset.state, 'error');
  assert.match(nodes['join-msg'].textContent, /already has an account/);
  assert.equal(done.hidden, true);
  assert.equal(signin.href, '/play/?signin=1');
  assert.match(nodes['join-ok'].textContent, /Your account is ready/);
  answer = { ok: true };
  await onSubmit({ preventDefault() {} });
  assert.equal(form.hidden, true);
  assert.equal(signin.hidden, true);
  assert.equal(done.hidden, false);
  assert.equal(button.disabled, false);
});

test('new accounts get a welcome email once a Resend key is set', async () => {
  const fn = src('../supabase/functions/signup/index.ts');
  assert.match(fn, /sendWelcomeEmail\(email, \{\s*apiKey: Deno\.env\.get\("RESEND_API_KEY"\)/);
  assert.ok(fn.indexOf('sendWelcomeEmail(') > fn.indexOf('if (res.ok) {'), 'only after the account exists');
  let sent = null;
  const fetchFn = async (url, init) => { sent = { url, body: JSON.parse(init.body), auth: init.headers.authorization }; return { ok: true }; };
  assert.equal(await sendWelcomeEmail('a@b.co', { apiKey: '', fetchFn }), 'skipped');
  assert.equal(sent, null);
  assert.equal(await sendWelcomeEmail('a@b.co', { apiKey: 're_test', fetchFn }), 'sent');
  assert.equal(sent.url, 'https://api.resend.com/emails');
  assert.deepEqual(sent.body.to, ['a@b.co']);
  assert.equal(sent.body.subject, WELCOME_SUBJECT);
  assert.equal(sent.auth, 'Bearer re_test');
  assert.match(welcomeText(), /January 1, 2027/);
  assert.match(welcomeHtml(), /https:\/\/monstergate\.online/);
  assert.equal(await sendWelcomeEmail('a@b.co', { apiKey: 'k', fetchFn: async () => ({ ok: false }) }), 'failed');
  assert.equal(await sendWelcomeEmail('a@b.co', { apiKey: 'k', fetchFn: async () => { throw new Error('down'); } }), 'failed');
});

test('the welcome email with its January 1 Gate Pass goes out from the owner Gmail when its app password is set', async () => {
  const fn = src('../supabase/functions/signup/index.ts');
  assert.match(fn, /Deno\.env\.get\("GMAIL_USER"\)/);
  assert.match(fn, /Deno\.env\.get\("GMAIL_APP_PASSWORD"\)/);
  assert.match(fn, /host: "smtp\.gmail\.com",\s*port: 465,\s*secure: true/);
  assert.match(fn, /mailer: gmail/);
  assert.match(src('../supabase/functions/signup/deno.json'), /"nodemailer": "npm:nodemailer@/);
  const pass = { ok: true, active: false, starts_at: '2027-01-01T08:00:00+00:00', expires_at: null };
  let mail = null;
  let fetched = false;
  const fetchFn = async () => { fetched = true; return { ok: true }; };
  const mailer = async (m) => { mail = m; };
  const from = gmailFrom(' owner@example.com ');
  assert.equal(from, 'Monster Gate <owner@example.com>');
  assert.equal(await sendWelcomeEmail('new@hunter.gg', { apiKey: 're_key', from, pass, mailer, fetchFn }), 'sent');
  assert.equal(fetched, false, 'Gmail wins over Resend');
  assert.equal(mail.to, 'new@hunter.gg');
  assert.equal(mail.from, from);
  assert.equal(mail.subject, WELCOME_SUBJECT);
  for (const body of [mail.text, mail.html]) {
    assert.match(body, /free 10-day Gate Pass/);
    assert.match(body, /January 1, 2027 at 12:00 AM Pacific/);
  }
  assert.equal(await sendWelcomeEmail('new@hunter.gg', { pass, mailer: async () => { throw new Error('535 auth'); } }), 'failed');
  assert.equal(await sendWelcomeEmail('', { mailer }), 'skipped');
});

test('save keys are unchanged across / and /play/ on the same origin', () => {
  const store = new Map();
  store.set(ANON_KEY, '{"gold":9}');
  store.set(META_KEY, '{"v":1}');
  const atPlay = store.get(ANON_KEY);
  assert.equal(atPlay, '{"gold":9}');
  assert.match(src('../src/systems/progress.js'), /export const ANON_KEY = 'monster-gate-hunter-v1'/);
  assert.doesNotMatch(src('../src/site/boot.js'), /localStorage\.setItem\(['"]monster-gate-/);
});

test('PWA start_url is the game at /play/', () => {
  const manifest = src('../public/manifest.webmanifest');
  assert.match(manifest, /"start_url": "\/play\/"/);
  assert.match(manifest, /"scope": "\/"/);
});

test('every visitor gets the tour: no poster landing, Play still exposed', () => {
  const boot = src('../src/site/boot.js');
  const landing = src('../index.html');
  assert.doesNotMatch(boot, /shouldUsePoster|prefersReducedMotion|isLowEndDevice|hero3d|clearPending/);
  assert.match(landing, /<html lang="en" class="tour-pending">/);
  assert.match(landing, /class="hero-stage" id="hero-stage"/);
  assert.match(landing, /id="btn-play-hero"[^>]*href="\/play\/"/);
});


test('landing account form wears the game\'s sign-in panel', () => {
  const landing = src('../index.html');
  const css = src('../src/site/gameui.css');
  const glass = src('../src/ui/glass.css');
  assert.match(landing, /class="join-card mg-frame"/);
  assert.match(landing, /<label class="wg-label" for="join-email">Email<\/label>/);
  assert.match(landing, /id="join-email" class="account-input"/);
  assert.match(landing, /id="join-password" class="account-input"/);
  assert.match(landing, /<button class="start" type="submit">Create account<\/button>/);
  assert.match(src('../src/site/boot.js'), /import '\.\/gameui\.css';/);
  // Same artwork as the game's current skin.
  for (const [ours, theirs] of [['jg-frame', 'rs-frame'], ['jg-plate', 'rs-plate'], ['jg-rune', 'rs-plate-rune'], ['jg-socket', 'rs-socket']]) {
    const a = css.match(new RegExp(`--${ours}: (url\\("[^"]+"\\));`))[1];
    const b = glass.match(new RegExp(`--${theirs}: (url\\("[^"]+"\\));`))[1];
    assert.equal(a, b, ours);
  }
  assert.doesNotMatch(css, /^(html|body)\b/m);
});

test('every new account gets a free 10-day Gate Pass that switches on at launch', async () => {
  const sql = src('../supabase/migrations/20261209041428_welcome_passes.sql');
  assert.match(sql, /timestamptz '2027-01-01 08:00:00\+00'/);
  assert.match(sql, /v_starts timestamptz := greatest\(now\(\), public\.welcome_pass_launch\(\)\)/);
  assert.match(sql, /expires_at = greatest\(public\.memberships\.expires_at, now\(\)\) \+ interval '10 days'/);
  assert.match(sql, /on conflict \(user_id\) do nothing/);
  assert.match(sql, /revoke all on function public\.grant_welcome_pass\(uuid\) from public, anon, authenticated;/);
  assert.match(sql, /revoke all on public\.welcome_passes from anon, authenticated;/);
  assert.match(sql, /'activate-welcome-passes',\s*'\*\/10 \* \* \* \*'/);
  const fn = src('../supabase/functions/signup/index.ts');
  assert.ok(fn.indexOf('grantWelcomePass(user.id') > fn.indexOf('if (res.ok) {'));
  assert.ok(fn.indexOf('grantWelcomePass(user.id') < fn.indexOf('sendWelcomeEmail(email'));

  let call = null;
  const fetchFn = async (url, init) => { call = { url, body: JSON.parse(init.body), auth: init.headers.authorization }; return { ok: true, json: async () => ({ ok: true, active: false, starts_at: '2027-01-01T08:00:00+00:00', expires_at: null }) }; };
  const pass = await grantWelcomePass('u-1', { url: 'https://p.supabase.co', serviceKey: 'svc', fetchFn });
  assert.equal(call.url, 'https://p.supabase.co/rest/v1/rpc/grant_welcome_pass');
  assert.deepEqual(call.body, { p_user_id: 'u-1' });
  assert.equal(pass.active, false);
  assert.equal(await grantWelcomePass('', { url: 'x', serviceKey: 'y', fetchFn }), null);
  assert.equal(await grantWelcomePass('u', { url: 'x', serviceKey: 'y', fetchFn: async () => ({ ok: false }) }), null);
  assert.equal(await grantWelcomePass('u', { url: 'x', serviceKey: 'y', fetchFn: async () => { throw new Error('down'); } }), null);

  assert.match(passLine(pass), /switches on by itself when the Gate opens on January 1, 2027/);
  assert.match(passLine({ ok: true, active: true, expires_at: '2027-02-10T20:00:00Z' }), /active now, until February 10, 2027/);
  assert.equal(passLine(null), '');
  assert.match(welcomeText(pass), /free 10-day Gate Pass/);
  assert.doesNotMatch(welcomeText(null), /Gate Pass/);
  assert.match(welcomeHtml(pass), /FREE 10-DAY GATE PASS/);
  assert.match(WELCOME_SUBJECT, /10-day Gate Pass/);
  let sent = null;
  await sendWelcomeEmail('a@b.co', { apiKey: 'k', pass, fetchFn: async (u, init) => { sent = JSON.parse(init.body); return { ok: true }; } });
  assert.match(sent.text, /free 10-day Gate Pass is already on your account/);
});

test('the landing has no blank shots or placeholder notes: every figure shows a real picture from the game', () => {
  const landing = src('../index.html');
  assert.doesNotMatch(landing, /class="shot placeholder"|Reshoot|coming on the launch build|Trailer placeholder/);
  for (const m of landing.matchAll(/<figure class="shot">([\s\S]*?)<\/figure>/g)) {
    const img = m[1].match(/<img src="\.\/site\/([\w-]+\.jpg)"/);
    assert.ok(img, 'every shot holds an image');
    assert.ok(existsSync(new URL(`../public/site/${img[1]}`, import.meta.url)), `public/site/${img[1]} exists`);
  }
  for (const f of ['gather.jpg', 'colosseum.jpg', 'classes.jpg', 'boss.jpg']) assert.match(landing, new RegExp(`\\./site/${f.replace('.', '\\.')}`));
  // The trailer slot plays the game's teaser clip.
  assert.match(landing, /<video controls playsinline preload="none" poster="\.\/brand\/loading-poster\.jpg"[\s\S]*?<source src="\.\/brand\/loading\.mp4" type="video\/mp4" \/>/);
  assert.ok(existsSync(new URL('../public/brand/loading.mp4', import.meta.url)));
  // Five classes, as in the game and the tour.
  assert.match(landing, /<h2>Warrior, Ranger, Mage, Paladin or Rogue<\/h2>/);
  assert.equal(COPY.combat.heading, 'Warrior, Ranger, Mage, Paladin or Rogue');
  assert.equal(COPY.crafting.mediaNote, undefined);
  assert.equal(COPY.multiplayer.mediaNote, undefined);
  assert.equal(COPY.crafting.media.src, './site/gather.jpg');
  assert.equal(COPY.multiplayer.media.src, './site/colosseum.jpg');
});
