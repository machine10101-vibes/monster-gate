import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const PLAYER_FACING = [
  '../index.html',
  '../src/main.js',
  '../src/landing/portal.js',
  '../src/landing/boot.js',
  '../src/landing/portal.css',
  '../src/wallet/membership.js',
  '../src/wallet/membership.css',
  '../src/wallet/settings.js',
  '../src/ui/options.js',
  '../src/ui/hud.js',
  '../src/ui/charselect.js',
  '../landing-portal-preview/index.html',
  '../landing-portal-preview/standalone.html',
];

test('no landing or in-app link points at /privacy or /terms', () => {
  const blob = PLAYER_FACING.map(src).join('\n');
  assert.doesNotMatch(blob, /href=["']\/privacy["']/);
  assert.doesNotMatch(blob, /href=["']\/terms["']/);
  assert.doesNotMatch(blob, /monstergate\.online\/(privacy|terms)/);
  assert.doesNotMatch(src('../index.html'), /id="landing-legal"/);
});
