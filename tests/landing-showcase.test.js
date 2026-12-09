import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, sceneIndex, shouldShowShowcase, wrapIndex } from '../src/landing/showcaseScenes.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('play/index.html');
const main = read('src/main.js');
const tour = read('src/landing/showcase.js');
const css = read('src/landing/showcase.css');

test('the tour announces the beta and ends on it', () => {
  assert.match(html, /class="sc-seal"[^>]*>.*Beta coming soon/);
  assert.equal(SCENES.at(-1).id, 'beta');
  assert.match(SCENES.at(-1).title, /Beta is coming soon/);
  assert.ok(SCENES.length >= 6);
  assert.equal(new Set(SCENES.map((s) => s.id)).size, SCENES.length);
  for (const s of SCENES) {
    assert.ok(s.title && s.text && s.action && s.rail, s.id);
    for (const k of ['x', 'z', 'yaw', 'pitch', 'dist']) assert.ok(Number.isFinite(s.cam[k]), `${s.id} cam.${k}`);
    assert.ok(s.hour >= 0 && s.hour < 24);
  }
});

test('the tour is the landing hero, framed from /; the game page goes straight to login', () => {
  assert.ok(html.indexOf('id="showcase"') > html.indexOf('id="title"'));
  assert.ok(html.indexOf('id="showcase"') < html.indexOf('id="charselect"'));
  assert.match(html, /id="sc-enter"[^>]*type="button">Enter the Gate</);
  assert.match(html, /id="btn-play" class="start" type="button">Play</);
  assert.match(css, /body\.mg-showcase #title \{ display: none !important; \}/);
  assert.match(tour, /window\.top\.location\.assign\('\/play\/\?signin=1'\)/);
  assert.match(main, /Showcase\.wanted\(\) && this\.world\?\.realm === 'over' && this\.showcase\.open\(\)\)\) document\.getElementById\('title'\)\.classList\.remove\('hidden'\)/);
  assert.match(main, /if \(!Showcase\.embedded\(\)\) clearSession\(\)/);
});

test('the landing frames the tour lazily and never loads the game itself', () => {
  const site = read('src/site/tour.js');
  const boot = read('src/site/boot.js');
  assert.match(site, /TOUR_SRC = '\/play\/\?embed=tour'/);
  assert.doesNotMatch(site + boot, /from '\.\.\/main\.js'|new WebSocket|landing\/showcase/);
  assert.match(boot, /canShowTour\(\{ reducedMotion: reduced, lowEnd/);
  assert.match(read('src/site/site.css'), /\.hero\.has-tour \.hero-gate-link/);
});

test('a hunt or the character screen closes the tour', () => {
  assert.match(main, /this\.showcase\?\.active && \(this\.started \|\| this\.charSelect\?\.active \|\| this\.world\?\.realm !== 'over'\)\) this\.showcase\.close\(false\)/);
  const at = main.indexOf('this.showcase.frame(dt)');
  assert.ok(at > 0 && at < main.indexOf('this.titleFlyover(dt);'));
});

test('the tour stages puppets only: nothing it shows can fight, earn or reach the server', () => {
  assert.match(tour, /m\.puppet = true/);
  assert.doesNotMatch(tour, /\.takeHit\(|\.die\(|\.send\(|fetch\(|WebSocket|localStorage/);
});

test('only the landing frame (or ?tour=1 / ?scene=N) opens the tour', () => {
  assert.equal(shouldShowShowcase({}), false);
  assert.equal(shouldShowShowcase({ search: '?signin=1' }), false);
  assert.equal(shouldShowShowcase({ embedded: true }), true);
  assert.equal(shouldShowShowcase({ search: '?tour=1' }), true);
  assert.equal(shouldShowShowcase({ search: '?scene=3' }), true);
  assert.equal(shouldShowShowcase({ search: '?tour=0&scene=3' }), false);
});

test('slow, data-saving and reduced-motion visitors keep the poster', async () => {
  const { canShowTour } = await import('../src/site/tour.js');
  assert.equal(canShowTour({ navigator: {} }), true);
  assert.equal(canShowTour({ reducedMotion: true, navigator: {} }), false);
  assert.equal(canShowTour({ lowEnd: true, navigator: {} }), false);
  assert.equal(canShowTour({ navigator: { connection: { saveData: true } } }), false);
  assert.equal(canShowTour({ navigator: { connection: { effectiveType: 'slow-2g' } } }), false);
});

test('scene jumps and wrapping', () => {
  assert.equal(sceneIndex('1'), 0);
  assert.equal(sceneIndex('beta'), SCENES.length - 1);
  assert.equal(sceneIndex('99'), null);
  assert.equal(sceneIndex(null), null);
  assert.equal(wrapIndex(-1, 7), 6);
  assert.equal(wrapIndex(7, 7), 0);
});
