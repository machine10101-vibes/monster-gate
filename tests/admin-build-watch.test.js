import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { buildAction, buildUrl } from '../src/admin/buildWatch.js';

test('an open dashboard moves to a newer published build without throwing away a sign-in', () => {
  const base = { remote: 'b2', local: 'b1' };
  assert.equal(buildAction({ ...base }), 'reload', 'sign-in screen: load the new build');
  assert.equal(buildAction({ ...base, typing: true }), 'wait', 'never while someone is typing');
  assert.equal(buildAction({ ...base, signedIn: true }), 'offer', 'signed in: a reload would sign out, so offer it');
  assert.equal(buildAction({ ...base, askedFor: 'b2' }), 'wait', 'a cached old page for the asked build does not loop');
  assert.equal(buildAction({ ...base, askedFor: 'b1' }), 'reload', 'a newer build than the one asked for still loads');
  assert.equal(buildAction({ remote: 'b1', local: 'b1' }), 'none');
  assert.equal(buildAction({ remote: '', local: 'b1' }), 'none');
  assert.equal(buildAction({ remote: 'b2', local: 'dev' }), 'none', 'local dev never reloads');
});

test('the reload asks for the build by name and keeps the rest of the address', () => {
  const u = new URL(buildUrl('https://monstergate.online/admin.html?tab=content', 'abc1234'));
  assert.equal(u.searchParams.get('mgb'), 'abc1234');
  assert.equal(u.searchParams.get('tab'), 'content');
});

test('the dashboard starts the build watch', () => {
  const src = readFileSync(new URL('../src/admin/main.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ watchBuild \} from '\.\/buildWatch\.js'/);
  assert.match(src, /watchBuild\(\(\) => !!session\)/);
});
