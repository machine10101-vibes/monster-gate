import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { LOCAL_ONLY_ONLINE, tickServerSpawn, worldCombatLive } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { remoteAttackU } from '../src/entities/remote.js';
import { DAMAGE_TEXT_RANGE } from '../src/entities/monsters.js';
import { ACCOUNT_PROGRESS_REGRESSED, logoutCloudFinished, SAVE_RATE_LIMITED, SAVE_REFUSED_MSG, SAVE_REGRESSED_MSG, cloudRetryDelay } from '../src/wallet/cloud.js';

const monSrc = readFileSync(new URL('../src/entities/monsters.js', import.meta.url), 'utf8');
const mmoSrc = readFileSync(new URL('../src/net/mmo.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const viewSrc = readFileSync(new URL('../src/net/worldView.js', import.meta.url), 'utf8');

test('server-driven monsters count down spawnT so grow-in is not stuck at scale 0', () => {
  assert.ok(Math.abs(tickServerSpawn(0.6, 0.2) - 0.4) < 1e-9);
  assert.equal(tickServerSpawn(0.1, 0.4), 0);
  const start = monSrc.indexOf('if (this.serverAuthoritative)');
  const server = monSrc.slice(start, monSrc.indexOf('if (this.puppet)'));
  assert.match(server, /this\.spawnT = Math\.max\(0, this\.spawnT - dt\)/);
  assert.match(server, /this\.animate\(dt, 99\)/);
  assert.match(monSrc, /const spawnS = easeOutBack\(1 - clamp\(this\.spawnT \/ 0\.6, 0, 1\)\)/);
});

test('World 1 live sessions do not spawn client-only region packs', () => {
  assert.equal(worldCombatLive({ mmo: { ws: { readyState: 1 }, you: { guest: false } } }), true);
  assert.equal(worldCombatLive({ mmo: { ws: { readyState: 3 }, you: { guest: false } } }), false);
  for (const type of ['tiger', 'raptor', 'pirate', 'sandworm', 'timberwolf', 'trex']) {
    assert.ok(LOCAL_ONLY_ONLINE.has(type), type);
  }
  const update = monSrc.slice(monSrc.indexOf('  update(dt) {'), monSrc.indexOf('  fillChickens(dt)'));
  assert.match(update, /worldCombatLive\(this\.game\)/);
  assert.match(update, /cullLocalOnlineMobs/);
  assert.match(mainSrc, /const realmOf = \(zone\) => \(zone === 'rift' \? 'rift' : zone === 'cave' \? 'cave' : 'over'\)/);
  assert.match(mainSrc, /realmOf\(candidate\.zone\) === \(m\.realm \|\| 'over'\)/);
});

test('a server hit plays impact/sparks/flinch once even if monster_state arrives first', () => {
  const fx = monSrc.slice(monSrc.indexOf('playServerHitFx(attackerId) {'), monSrc.indexOf('applyServerAnimState(serverState)'));
  assert.match(fx, /lastServerHitFx/);
  assert.match(fx, /this\.hitT = 0\.34/);
  assert.match(fx, /g\.fx\?\.impact\?/);
  assert.match(fx, /g\.vfx\?\.sparks\?/);
  assert.match(monSrc, /this\.playServerHitFx\(state\.attacker_id\)/);
  assert.match(viewSrc, /monster\.playServerHitFx\?\.\(this\.game\?\.mmo\?\.you\?\.id\)/);
  assert.match(monSrc, /Math\.hypot\(this\.x - hp0\.x, this\.z - hp0\.z\) <= DAMAGE_TEXT_RANGE/);
  assert.equal(DAMAGE_TEXT_RANGE, 45);
});

test('the Darksycle Dragon\'s server attack is a windup, not a recover pose', () => {
  assert.equal(serverAnimState('darksycledragon', 'attack'), 'windup');
});

test('sendMove only (not the rest of mmo.js) carries combat pose and the 84ms gate', () => {
  const fn = mmoSrc.slice(mmoSrc.indexOf('  sendMove(pose)'), mmoSrc.indexOf('  sendChat(msg)'));
  assert.match(fn, /combo: pose\.combo/);
  assert.match(fn, /attack_u: pose\.attack_u/);
  assert.match(fn, /block: !!pose\.block/);
  assert.match(fn, /untrusted client INTENT/);
  assert.match(fn, /COMBAT_MOVE_GAP_MS/);
  assert.match(mmoSrc, /export const COMBAT_MOVE_GAP_MS = 84/);
});

test('remote hunters synthesize an attack clock and play a skill body pose', () => {
  const swing = remoteAttackU(1, 0, 0.2, 0);
  assert.ok(swing.u > 0 && swing.u < 1);
  const remoteSrc = readFileSync(new URL('../src/entities/remote.js', import.meta.url), 'utf8');
  assert.match(remoteSrc, /playSkill\(skill, yaw\)/);
  assert.match(viewSrc, /p\.playSkill\?\.\(msg\.skill, yaw\)/);
  assert.match(viewSrc, /playRemoteSkillFx\(this\.game, p, msg\.skill, msg\.n\)/);
  assert.match(readFileSync(new URL('../src/net/remoteFx.js', import.meta.url), 'utf8'), /owner: 'remote', cosmetic: true, dmg: 0/);
  assert.match(mainSrc, /p\.owner === 'remote' \|\| p\.cosmetic/);
});

test('409 save refusal finishes logout and is not retried', () => {
  assert.equal(logoutCloudFinished({ conflict: true }), true);
  assert.equal(logoutCloudFinished({ protected: true, code: ACCOUNT_PROGRESS_REGRESSED }), true);
  assert.equal(logoutCloudFinished({ rateLimited: true, code: SAVE_RATE_LIMITED }), true);
  assert.equal(logoutCloudFinished({ error: true }), false);
  assert.match(SAVE_REFUSED_MSG, /refused/);
  assert.match(SAVE_REGRESSED_MSG, /lose progress/);
  assert.equal(cloudRetryDelay(1), 2000);
  assert.equal(cloudRetryDelay(5), 30000);
  assert.match(mainSrc, /session\.kind === 'email' && this\.cloudConflict/);
  assert.match(mainSrc, /saveRegressedTold/);
  assert.match(mainSrc, /rememberHunter\([\s\S]*?false\)/);
});

test('account saves are change-driven at 30s, with a forced push on hide and logout', () => {
  assert.match(mainSrc, /const CLOUD_AUTOSAVE_MS = 30000;/);
  assert.match(mainSrc, /const CLOUD_PUSH_MIN_MS = 30000;/);
  assert.match(mainSrc, /const DEVICE_CHECK_MS = 60000;/);
  assert.match(mainSrc, /if \(document\.hidden\) \{[\s\S]{0,180}scheduleAccountSave\(\{ force: true \}\)/);
  assert.match(mainSrc, /addEventListener\('pagehide'[\s\S]{0,180}scheduleAccountSave\(\{ force: true \}\)/);
  const signOut = mainSrc.slice(mainSrc.indexOf('async signOut(repromptKlever)'), mainSrc.indexOf('\n  async ', mainSrc.indexOf('async signOut(repromptKlever)') + 10));
  assert.match(signOut, /schedulePush\(session, this\.roster\.data/);
});
