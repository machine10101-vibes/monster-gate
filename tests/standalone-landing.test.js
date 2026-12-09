import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ANON_KEY } from '../src/systems/progress.js';
import { META_KEY } from '../src/systems/roster.js';
import { COPY, GATE_OPENS_ISO, GATE_OPENS_MS, PLAY_HREF } from '../src/site/copy.js';
import { remainingParts } from '../src/site/countdown.js';
import {
  playHrefFromRoot,
  shouldForwardRootToPlay,
} from '../src/site/forward.js';
import { isValidEmail, submitWaitlist } from '../src/site/waitlist.js';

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
  assert.match(landing, /id="hero-gate-link"[^>]*href="\/play\/\?signin=1"/);
  assert.match(landing, />Enter Monster Gate</);
  assert.match(landing, /Monsters are coming through the Gate\./);
  assert.match(landing, /A 3D pixel monster-hunting adventure, played online in your browser\./);
  assert.match(landing, /OPEN BETA · JANUARY 1, 2027/);
  assert.match(game, /id="game"/);
  assert.match(game, /src="\/src\/main\.js"/);
  assert.match(game, /id="btn-account-signin"/);
  assert.match(game, /fetch\('\/version\.json\?t='/);
});

test('approved copy, countdown, and Play target', () => {
  assert.equal(COPY.headline, 'Monsters are coming through the Gate.');
  assert.equal(PLAY_HREF, '/play/?signin=1');
  assert.equal(GATE_OPENS_ISO, '2027-01-01T08:00:00.000Z');
  assert.equal(GATE_OPENS_MS, Date.parse('2027-01-01T08:00:00.000Z'));
  const landing = src('../index.html');
  assert.doesNotMatch(landing, /up to 40 hunters at once/);
  assert.match(landing, /Join the waitlist for open beta news and your 10-day free pass code\./);
  assert.match(landing, /We'll email your 10-day free pass code before the Gate opens\./);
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
  const hero = src('../src/site/hero3d.js');
  const wait = src('../src/site/waitlist.js');
  const landing = src('../index.html');
  assert.doesNotMatch(boot, /from ['"]\.\.\/main\.js['"]|from ['"]\.\.\/net\/mmo\.js['"]/);
  assert.doesNotMatch(boot + hero + wait, /new WebSocket|from ['"].*mmo\.js['"]/);
  assert.doesNotMatch(boot + hero, /attachMmo|ensureOnlineClient/);
  assert.equal(ANON_KEY, 'monster-gate-hunter-v1');
  assert.equal(META_KEY, 'monster-gate-roster-v1');
  assert.doesNotMatch(boot + hero + wait + landing, /monster-gate-hunter-v1|monster-gate-roster-v1/);
  assert.match(wait, /TODO\(waitlist-backend\)/);
});

test('the giant interactive gate opens the real sign-in form', () => {
  const landing = src('../index.html');
  const hero = src('../src/site/hero3d.js');
  const game = src('../src/main.js');
  assert.match(landing, /id="hero-gate-link"/);
  assert.match(landing, /ENTER THE GATE/);
  assert.match(hero, /function makeStoneGate\(\)/);
  assert.match(hero, /ShaderMaterial/);
  assert.match(hero, /portalMaterial\.uniforms\.uTime\.value = t/);
  assert.match(game, /params\.has\('signin'\)/);
  assert.match(game, /this\.openAccount\('signin'\)/);
  assert.match(game, /params\.delete\('signin'\)/);
});

test('waitlist adapter is client-only and validates email', async () => {
  assert.equal(isValidEmail('hunter@example.com'), true);
  assert.equal(isValidEmail('nope'), false);
  assert.equal((await submitWaitlist('nope')).ok, false);
  assert.equal((await submitWaitlist('Hunter@Example.com')).ok, true);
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

test('reduced-motion landing stays on the poster and still exposes Play', () => {
  const boot = src('../src/site/boot.js');
  const landing = src('../index.html');
  assert.match(boot, /shouldUsePoster/);
  assert.match(boot, /prefersReducedMotion/);
  assert.match(landing, /id="hero-stage"/);
  assert.match(landing, /class="hero-stage is-poster"/);
  assert.match(landing, /id="btn-play-hero"[^>]*href="\/play\/\?signin=1"/);
  assert.match(src('../src/site/hero3d.js'), /from 'three'/);
});

