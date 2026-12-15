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

test('logout after a refused save keeps the device copy and asks for a second press', () => {
  // The final save is always tried; a plain 409 is merged and resent before giving up.
  assert.match(signOut, /for \(let attempt = 0; attempt <= CLOUD_CONFLICT_RETRIES; attempt\+\+\)/);
  assert.match(signOut, /this\.mergeStoredHunt\(outcome\.progress\)/);
  assert.match(signOut, /isAccountProgressRegressed\(outcome\)/);
  // First press explains, second press leaves.
  assert.match(signOut, /confirmed = this\.leaveUnsavedArmed === session;/);
  assert.match(signOut, /Log out anyway/);
  // The refused copy is never deleted on logout.
  assert.doesNotMatch(signOut, /resetRefusedSave\(/);
  assert.match(signOut, /forgetRefusedPrint\(\);/);
});

test('sign-in offers a hunt the account refused, after the account sync', () => {
  const apply = source.slice(source.indexOf('  async applyWallet(session) {'), source.indexOf('\n  async ', source.indexOf('  async applyWallet(session) {') + 10));
  assert.doesNotMatch(apply, /resetRefusedSave\(/);
  const read = apply.indexOf('readRefusedCopy(session)');
  const sync = apply.indexOf('syncHunt(session, this.roster, gate)');
  const offer = apply.indexOf('this.offerRefusedCopy(session, refusedCopy)');
  assert.ok(read >= 0 && sync > read && offer > sync);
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
  const online = signOut.slice(signOut.indexOf('if (online && !skipPose) {'), signOut.indexOf("if (session.kind === 'guest') confirmed = true;"));
  assert.match(online, /if \(reachable\) \{/);
  // Only the reachable branch may throw.
  const unreachable = online.slice(online.lastIndexOf('}'));
  assert.doesNotMatch(unreachable, /throw/);
});

test('a refused logout location never traps the hunter: the next press leaves without it, after the account save', () => {
  // A refusal arms the skip and says so; the button offers to leave.
  assert.match(signOut, /throw new Error\('World 1 location save not confirmed'\)/);
  const arm = signOut.indexOf('this.skipLogoutPoseArmed = session;');
  assert.ok(arm > 0 && arm < signOut.indexOf("throw new Error('World 1 location save not confirmed')"));
  assert.match(signOut, /Press again to log out without it\./);
  assert.match(signOut, /this\.skipLogoutPoseArmed === session\s*\? 'Log out anyway'/);
  // The skip is read once and cleared, and only skips the location step: the account save still runs.
  const read = signOut.indexOf('const skipPose = this.skipLogoutPoseArmed === session;');
  assert.ok(read > signOut.indexOf('this.roster.save();'));
  assert.ok(read < signOut.indexOf('if (online && !skipPose) {'));
  assert.ok(signOut.indexOf('if (online && !skipPose) {') < signOut.indexOf('schedulePush(session, this.roster.data'));
});
