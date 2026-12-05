import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { remoteFxGame, remoteWeapon } from '../src/net/remoteFx.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function world() {
  const calls = { strikes: 0, shots: [], afflicted: 0, healed: 0 };
  const monster = { x: 1, y: 0, z: 1, hp: 50, dead: false, radius: 0.5, afflict() { calls.afflicted++; } };
  const game = {
    monsters: [monster],
    player: { hp: 20, pos: { x: 0, y: 0, z: 0 } },
    progress: { classId: 'mage', hasSkill: () => true },
    mmo: { healHunter() { calls.healed++; return true; }, sendSkillCast() { calls.healed++; } },
    strikeMonster() { calls.strikes++; },
    spawnProjectile(o) { calls.shots.push(o); },
    shake() { calls.strikes++; },
  };
  const remote = { x: 5, y: 2, z: 7, yaw: Math.PI / 2, look: { cls: 'paladin' }, model: {}, obj: {}, dead: false };
  return { game, remote, monster, calls };
}

test('another hunter\'s effects run against a stand-in game that cannot touch anything', () => {
  const { game, remote, monster, calls } = world();
  const g = remoteFxGame(game, remote);
  assert.equal(remoteFxGame(game, remote), g, 'one stand-in per hunter');
  assert.notEqual(g.player, game.player, 'the caster is the remote hunter, not the local one');
  g.player.sync();
  assert.deepEqual([g.player.pos.x, g.player.pos.y, g.player.pos.z], [5, 2, 7]);
  assert.ok(Math.abs(g.player.facing.x - 1) < 1e-9 && Math.abs(g.player.facing.z) < 1e-9);

  g.strikeMonster(g.monsters[0], 99);
  g.monsters[0].afflict('stun', 5);
  g.monsters[0].poisonT = 0;
  g.shake(1);
  g.player.heal(50);
  g.hud.toast('x');
  g.audio.tone(1, 2);
  assert.equal(calls.strikes, 0);
  assert.equal(calls.afflicted, 0);
  assert.equal(monster.poisonT, undefined, 'writes stay on the stand-in monster');
  assert.equal(g.monsters[0].hp, 50, 'the stand-in still reads the live monster');
  assert.equal(g.mmo, null, 'nothing reaches the server');
  assert.equal(g.progress.classId, 'paladin');
  assert.equal(g.progress.hasSkill('immolate'), false, 'the local hunter\'s talents do not colour another hunter\'s cast');

  g.spawnProjectile({ owner: 'player', kind: 'ember', dmg: 40, homing: 3, splash: 9 });
  assert.equal(calls.shots[0].owner, 'remote');
  assert.equal(calls.shots[0].cosmetic, true);
  assert.equal(calls.shots[0].dmg, 0);
  assert.equal(game.skillState, undefined, 'pets and clouds are kept apart from the local hunter\'s');
});

test('a remote hunter\'s weapon is found by its in-hand model', () => {
  assert.equal(remoteWeapon('budgeblade').kind, 'melee');
  assert.equal(remoteWeapon('budgebow').kind, 'ranged');
  assert.equal(remoteWeapon('some-unknown-staff').kind, 'ranged');
  assert.equal(remoteWeapon('some-unknown-blade').kind, 'melee');
  assert.equal(remoteWeapon(null).kind, 'melee');
});

test('remote shots and skills stay looks-only end to end', () => {
  const cast = read('../src/systems/skillcast.js');
  assert.match(cast, /export function castSkillVisual\(game, id\)/);
  assert.match(cast, /if \(proj\.cosmetic \|\| proj\.owner === 'remote'\) \{[\s\S]{0,320}return;\n  \}/, 'a remote blast never reaches explode()');
  const remote = read('../src/entities/remote.js');
  assert.match(remote, /playRemoteSwingFx\(this\.game, this, b\.attackItem, b\.combo, b\.attackStep\)/);
  assert.match(remote, /tickRemoteFx\(this, dt\)/);
  assert.match(remote, /dropRemoteFx\(this\)/);
  assert.match(read('../src/net/worldView.js'), /if \(playRemoteSkillFx\(this\.game, p, msg\.skill, msg\.n\)\) return;/);
});
