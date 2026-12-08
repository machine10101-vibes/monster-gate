import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  OPEN_BETA_AT,
  PRELAUNCH_GATE,
  previewKindFromSearch,
  shouldShowLanding,
} from '../src/prelaunch.js';
import { remainingParts } from '../src/landing/countdown.js';
import { LANDING } from '../src/landing/content.js';
import { isValidWaitlistEmail, submitWaitlistEmail } from '../src/landing/waitlist.js';
import { pickHeroQuality } from '../src/landing/quality.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('PRELAUNCH_GATE is on and can be flipped in one file', () => {
  assert.equal(PRELAUNCH_GATE, true);
  assert.match(src('../src/prelaunch.js'), /export const PRELAUNCH_GATE = true/);
});

test('landing is skipped when the flag is off or ?play=1 is set', () => {
  assert.equal(shouldShowLanding({ flag: true, search: '', storage: { getItem: () => null } }), true);
  assert.equal(shouldShowLanding({ flag: false, search: '', storage: { getItem: () => null } }), false);
  assert.equal(shouldShowLanding({ flag: true, search: '?play=1', storage: { getItem: () => null } }), false);
  assert.equal(shouldShowLanding({
    flag: true,
    search: '',
    storage: { getItem: (k) => (k === 'mg-enter-game' ? '1' : null) },
  }), false);
});

test('open beta countdown targets 1 Jan 2027 00:00 Pacific Time', () => {
  assert.equal(OPEN_BETA_AT, Date.parse('2027-01-01T00:00:00-08:00'));
  const parts = remainingParts(Date.parse('2026-12-31T15:00:00-08:00'));
  assert.equal(parts.done, false);
  assert.equal(parts.hours, 9);
  assert.equal(remainingParts(Date.parse('2027-01-01T00:00:00-08:00')).done, true);
});

test('all landing copy lives in one content file', () => {
  assert.ok(LANDING.hero.play);
  assert.ok(LANDING.world.cards.length >= 3);
  assert.ok(LANDING.combat.cards.length >= 3);
  assert.ok(LANDING.waitlist.submit);
  assert.ok(LANDING.gallery.items.length >= 3);
  assert.ok(LANDING.trailer.pending);
  assert.match(src('../src/landing/page.js'), /from '\.\/content\.js'/);
  assert.doesNotMatch(src('../src/landing/page.js'), /The Gate is waking/);
});

test('waitlist submit is client-only until MG Developer #2 stores it', () => {
  assert.equal(isValidWaitlistEmail('hunter@realm.example'), true);
  assert.equal(isValidWaitlistEmail('nope'), false);
  const store = new Map();
  return submitWaitlistEmail('Hunter@Realm.Example', {
    storage: { setItem: (k, v) => store.set(k, v) },
  }).then((result) => {
    assert.equal(result.ok, true);
    assert.equal(result.queued, true);
    assert.equal(store.get('mg-waitlist-email'), 'hunter@realm.example');
    assert.match(src('../src/landing/waitlist.js'), /TODO\(MG Developer #2\)/);
  });
});

test('index.html lazy-loads the game through boot.js, not main.js', () => {
  const html = src('../index.html');
  const boot = src('../src/boot.js');
  assert.match(html, /src="\/src\/boot\.js"/);
  assert.doesNotMatch(html, /src="\/src\/main\.js"/);
  assert.match(boot, /shouldShowLanding\(\)/);
  assert.match(boot, /import\('\.\/landing\/boot\.js'\)/);
  assert.match(boot, /import\('\.\/main\.js'\)/);
  assert.doesNotMatch(src('../src/landing/boot.js'), /from '\.\.\/main\.js'/);
  assert.doesNotMatch(src('../src/landing/page.js'), /from '\.\.\/main\.js'/);
});

test('hero quality falls back to a static poster for reduced motion and low-end devices', () => {
  assert.equal(pickHeroQuality({ reduced: true }).mode, 'static');
  assert.equal(pickHeroQuality({ saveData: true, reduced: false }).mode, 'lite');
  assert.equal(pickHeroQuality({ cores: 2, reduced: false }).bloom, false);
  assert.equal(pickHeroQuality({ innerWidth: 1280, cores: 8, reduced: false, coarse: false }).mode, 'full');
});

test('Play and Extend CTAs keep expired accounts on the Gate Pass path', () => {
  const page = src('../src/landing/page.js');
  assert.match(page, /enterGame\('play'\)/);
  assert.match(page, /enterGame\('extend'\)/);
  assert.match(src('../src/prelaunch.js'), /GATE_INTENT_KEY/);
  assert.equal(previewKindFromSearch('?mg-preview=gate-expired'), 'gate-expired');
});

test('landing is the site root and does not add a Pages SPA 404 fallback', () => {
  // PR #486 (password reset) serves extra routes as folder/index.html Vite inputs
  // (reset-password/index.html). Landing stays at /. Do not add 404.html or
  // duplicate that fallback — privacy/terms/support-admin will use the same
  // folder pattern in their own PRs.
  const vite = src('../vite.config.js');
  assert.match(src('../index.html'), /src="\/src\/boot\.js"/);
  assert.doesNotMatch(vite, /404\.html/);
  assert.equal(existsSync(new URL('../404.html', import.meta.url)), false);
  assert.doesNotMatch(vite, /reset-password\/index\.html/);
  assert.doesNotMatch(vite, /privacy\/index\.html/);
  assert.doesNotMatch(vite, /terms\/index\.html/);
  assert.doesNotMatch(vite, /support-admin\/index\.html/);
});
