import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Source-level guard: the UI module depends on browser/Three.js globals, so
// importing it into Node would not exercise the actual sign-out flow.
const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const start = source.indexOf('  async signOut(repromptKlever) {');
const end = source.indexOf('\n  async ', start + 10);
const signOut = source.slice(start, end === -1 ? undefined : end);

test('logout drains previous cloud save before capturing final snapshot', () => {
  assert.ok(start >= 0, 'signOut exists');
  const drain = signOut.indexOf('await Promise.race([\n            Promise.resolve(flushCloud())');
  const capture = signOut.indexOf('this.captureHunter();');
  const push = signOut.indexOf('schedulePush(session, this.roster.data');
  assert.ok(drain >= 0 && capture > drain && push > capture);
});

test('logout retains session when final cloud confirmation fails', () => {
  assert.match(signOut, /if \(!confirmed \|\| this\.wallet !== session\)/);
  assert.match(signOut, /Retry save & log out/);
  assert.ok(signOut.indexOf('if (!confirmed || this.wallet !== session)') < signOut.indexOf('clearAccount();'));
});

test('logout finishes when the guild already refused the save (409), keeping the hunt locally', () => {
  assert.match(signOut, /session\.kind === 'email' && this\.cloudConflict/);
  assert.match(signOut, /session\.kind === 'email' && this\.saveRegressedTold/);
  assert.match(signOut, /confirmed = true;/);
});

test('World 1 logout confirms the location while World 1 is reachable', () => {
  const checkpoint = signOut.indexOf('await this.mmo?.saveLogoutPosition?.()');
  assert.ok(checkpoint > signOut.indexOf('this.roster.save();'));
  assert.ok(checkpoint < signOut.indexOf('schedulePush(session, this.roster.data'));
  assert.ok(signOut.indexOf('waitForWorld') < checkpoint, 'waits briefly for World 1 before confirming');
  assert.match(signOut, /if \(!result\?\.ok && result\?\.code !== 'offline' && this\.mmo\?\.marketReady\) \{[\s\S]*?throw new Error\('World 1 location save not confirmed'\)/);
});

test('a lost World 1 link never blocks logout (World 1 keeps the last place it saw on disconnect)', () => {
  assert.doesNotMatch(signOut, /Wait for it to reconnect, then retry logout/);
  const online = signOut.slice(signOut.indexOf('if (online) {'), signOut.indexOf("if (session.kind === 'guest') confirmed = true;"));
  assert.match(online, /if \(reachable\) \{/);
  // Only the reachable branch may throw.
  const unreachable = online.slice(online.lastIndexOf('}'));
  assert.doesNotMatch(unreachable, /throw/);
});
