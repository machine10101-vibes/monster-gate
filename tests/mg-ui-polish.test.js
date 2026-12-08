import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('MG-UI-80 reset-password card fits 360 and 390 with border-box', () => {
  const css = src('../src/wallet/resetPassword.css');
  assert.match(css, /html\.reset-page \*[\s\S]*box-sizing:\s*border-box/);
  assert.match(css, /\.reset-card \{[\s\S]*max-width:\s*100%/);
  assert.match(css, /\.reset-card \{[\s\S]*min-width:\s*0/);
  assert.match(css, /@media \(max-width: 430px\)/);
  assert.match(css, /\.reset-gate \{[\s\S]*overflow-y:\s*auto/);
  assert.match(css, /\.reset-card \.account-input \{[\s\S]*max-width:\s*100%/);
});

test('MG-UI-79 title overlay hides NPC nameplates', () => {
  const style = src('../src/style.css');
  const theme = src('../src/ui/theme.css');
  assert.match(style, /html:has\(#title:not\(\.hidden\)\) #nameplates/);
  assert.match(theme, /html:has\(#title:not\(\.hidden\)\) #nameplates/);
  assert.match(theme, /#app:has\(#title:not\(\.hidden\)\) #nameplates/);
});

test('MG-UI-82 sign-in Back tap target is at least 44x44', () => {
  const style = src('../src/style.css');
  const html = src('../index.html');
  assert.match(html, /id="account-cancel"[^>]*type="button"/);
  assert.match(style, /#account-cancel \{[\s\S]*min-width:\s*44px/);
  assert.match(style, /#account-cancel \{[\s\S]*min-height:\s*44px/);
});

test('MG-UI-83 tagline keeps its words and does not leave adventure alone', () => {
  const html = src('../index.html');
  const style = src('../src/style.css');
  assert.match(html, /A 3D pixel monster hunting(?:&nbsp;|\u00a0)adventure/);
  assert.doesNotMatch(html, /A 3D pixel monster hunting adventure</);
  assert.match(style, /\.title-inner small \{[\s\S]*text-wrap:\s*balance/);
});

test('MG-UI-77 desktop controls hint matches hotbar keys 1-0', () => {
  const html = src('../index.html');
  const hud = src('../src/ui/hud.js');
  const binds = src('../src/engine/keybinds.js');
  assert.match(html, /<kbd>1-0<\/kbd> Items/);
  assert.doesNotMatch(html, /<kbd>1-8<\/kbd> Items/);
  assert.match(hud, /i === 9 \? '0' : String\(i \+ 1\)/);
  assert.match(binds, /Array\.from\(\{ length: 10 \}/);
});
