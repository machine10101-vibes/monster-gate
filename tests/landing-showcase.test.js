import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, sceneIndex, shouldShowShowcase, wrapIndex } from '../src/landing/showcaseScenes.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('index.html');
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

test('the tour is the first page and leads to the login card, which is unchanged', () => {
  assert.ok(html.indexOf('id="showcase"') > html.indexOf('id="title"'));
  assert.ok(html.indexOf('id="showcase"') < html.indexOf('id="charselect"'));
  assert.match(html, /id="sc-enter"[^>]*type="button">Enter the Gate</);
  assert.match(html, /id="btn-play" class="start" type="button">Play</);
  assert.match(css, /body\.mg-showcase #title \{ display: none !important; \}/);
  assert.match(tour, /enterLogin\(\) \{\s*this\.close\(true\);[\s\S]*?title\.classList\.remove\('hidden'\)/);
  assert.match(main, /Showcase\.wanted\(\) && this\.world\?\.realm === 'over' && this\.showcase\.open\(\)\)\) document\.getElementById\('title'\)\.classList\.remove\('hidden'\)/);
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

test('sign-in links skip the tour, and so does a visitor who already entered', () => {
  assert.equal(shouldShowShowcase({}), true);
  assert.equal(shouldShowShowcase({ seen: true }), false);
  assert.equal(shouldShowShowcase({ hash: '#login' }), false);
  assert.equal(shouldShowShowcase({ search: '?reset=ok' }), false);
  assert.equal(shouldShowShowcase({ search: '?handoff=abc' }), false);
  assert.equal(shouldShowShowcase({ hash: '#access_token=x&type=recovery' }), false);
  assert.equal(shouldShowShowcase({ search: '?tour=0' }), false);
  assert.equal(shouldShowShowcase({ search: '?tour=1', seen: true }), true);
  assert.equal(shouldShowShowcase({ search: '?utm_source=x' }), true);
});

test('scene jumps and wrapping', () => {
  assert.equal(sceneIndex('1'), 0);
  assert.equal(sceneIndex('beta'), SCENES.length - 1);
  assert.equal(sceneIndex('99'), null);
  assert.equal(sceneIndex(null), null);
  assert.equal(wrapIndex(-1, 7), 6);
  assert.equal(wrapIndex(7, 7), 0);
});
