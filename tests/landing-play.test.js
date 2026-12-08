import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  LANDING_SIGNIN_HREF,
  consumeLandingSignIn,
  isPlayPath,
  playFallbackTarget,
  shouldOpenSignInOnBoot,
} from '../src/landing/playRoute.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('Play is a button that opens sign-in and never links to /play', () => {
  const html = src('../index.html');
  const main = src('../src/main.js');
  assert.match(html, /class="landing-headline">Monsters are coming through the Gate\.</);
  assert.match(html, /class="landing-cap">up to 40 hunters at once</);
  assert.doesNotMatch(html, /40 spots/);
  assert.match(html, /id="btn-play"[^>]*type="button"/);
  assert.doesNotMatch(html, /href=["']\/play["']/);
  assert.match(main, /getElementById\('btn-play'\)\?\.addEventListener\('click', \(\) => this\.openAccount\('signin'\)\)/);
  assert.match(main, /shouldOpenSignInOnBoot\(\)/);
  assert.match(html, /id="landing-legal"[^>]*\bhidden\b/);
  assert.match(html, /href="\/privacy"[^>]*\bhidden\b/);
  assert.match(html, /href="\/terms"[^>]*\bhidden\b/);
});

test('/play is a GitHub Pages path that lands on the existing sign-in query', () => {
  assert.equal(isPlayPath('/play'), true);
  assert.equal(isPlayPath('/play/'), true);
  assert.equal(isPlayPath('/reset-password'), false);
  assert.equal(playFallbackTarget('/play'), LANDING_SIGNIN_HREF);
  assert.equal(playFallbackTarget('/missing'), '/');
  const play = src('../public/play/index.html');
  const notFound = src('../public/404.html');
  const pages = src('../.github/workflows/publish-pages.yml');
  assert.match(play, /location\.replace\('\/\?signin=1'\)/);
  assert.match(play, /url=\/\?signin=1/);
  assert.match(notFound, /path === '\/play' \? '\/\?signin=1' : '\/'/);
  assert.match(pages, /cp -a dist\/\. "\$publish_dir"\//);
  assert.match(src('../vite.config.js'), /publicBase/);
});

test('boot opens sign-in from ?signin=1, #signin, or a leftover /play path', () => {
  assert.equal(shouldOpenSignInOnBoot({ search: '?signin=1', hash: '', pathname: '/' }), true);
  assert.equal(shouldOpenSignInOnBoot({ search: '', hash: '#signin', pathname: '/' }), true);
  assert.equal(shouldOpenSignInOnBoot({ search: '', hash: '', pathname: '/play' }), true);
  assert.equal(shouldOpenSignInOnBoot({ search: '', hash: '', pathname: '/' }), false);
  const replaced = [];
  const url = consumeLandingSignIn(
    { href: 'https://monstergate.online/?signin=1#signin', pathname: '/', search: '?signin=1', hash: '#signin' },
    { replaceState(_s, _t, next) { replaced.push(next); } },
  );
  assert.equal(url, '/');
  assert.deepEqual(replaced, ['/']);
  const fromPlay = consumeLandingSignIn(
    { href: 'https://monstergate.online/play', pathname: '/play', search: '', hash: '' },
    { replaceState(_s, _t, next) { replaced.push(next); } },
  );
  assert.equal(fromPlay, '/');
});
