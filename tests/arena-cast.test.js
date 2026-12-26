import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shrineSign } from '../src/world/arenas/shrineStone.js';
import { ARENAS, ARENA_CENTRE as C, arenaBlocked } from '../src/data/arenas.js';
import { ARENA_SKILLS, ARENA_STATES, SHRINE_IDS, SHRINE_POWERS, SHRINE_REACH, arenaSkill, lasts } from '../src/data/arenaSkills.js';
import { SKILLS } from '../src/data/skills.js';
import { arenaView, seekOf } from '../src/systems/arenaCast.js';
import { Coliseum } from '../src/systems/coliseum.js';
import { remoteFxGame } from '../src/net/remoteFx.js';

/** A hunter's own side of skills in the Colosseum: World 1 decides, and every screen shows the same. */

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const row = (id, team) => ({ id, name: id, team, level: 5, hp: 20, max_hp: 20 });
const START = { match_id: 'm1', mode: '2v2', team: 0, arena: 'grand', fighters: [row('me', 0), row('pal', 0), row('foe', 1), row('far', 1)], starts_in: 0, sudden_in: 240000, skills: true };

/** A match without a screen, with what skills read of the game. */
function match() {
  const sent = [];
  const toasts = [];
  const floats = [];
  const p = {
    pos: { x: C.x, y: C.y, z: C.z + 12 }, yaw: 0, state: 'idle', hp: 20, fury: 5, mana: 10, stamina: 10, maxMana: 100, maxStamina: 100, cds: { fireball: 3 }, sprintT: 4,
    get facing() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; },
    setState(s, t) { this.state = s; this.t = t; }, endStealth() { this.stealthEnded = true; },
  };
  const game = {
    player: p, remotes: new Map(), items: [], monsters: [{ wolf: true }], world: { heightAt: () => C.y },
    progress: { classId: 'mage', hasSkill: () => true, talentRank: () => 3, level: () => 1, attrRank: () => 0, gearBonus: {}, data: { skills: { learned: {} } } },
    hud: { toast: (t) => toasts.push(t), floatText: (x, y, text) => floats.push(text) }, screenOf: () => [0, 0],
    spawnProjectile: (o) => { game.shot = o; }, enterPvpArenaFromServer() {}, leavePvpArenaFromServer() {},
  };
  const mmo = { you: { id: 'me' }, pvpMatchId: 'm1', pvpTeam: 0, nearby: new Map(), game, sendPvp: (type, data) => sent.push({ type, ...data }), sendStep() {} };
  game.mmo = mmo;
  const c = mmo.coliseum = new Coliseum(mmo);
  c.onStart(START);
  c.match.begun = true;
  const near = (id, x, z) => mmo.nearby.set(id, { id, zone: 'colosseum:m1', pvp_team: c.fighter(id).team, x: C.x + x, y: C.y, z: C.z + z });
  return { c, s: c.skills, p, game, sent, toasts, floats, near };
}
const state = (id, ...on) => ({ match_id: 'm1', id, on });

test('a match begins with nothing left over, and what was running before comes back after it', () => {
  const m = match();
  assert.deepEqual([m.p.cds, m.p.sprintT, m.p.mana], [{}, 0, 100]);
  assert.ok(m.p.fury > 5);
  m.p.cds.meteor = 9;
  m.s.stash.at -= 1000;
  m.s.end();
  assert.deepEqual(Object.keys(m.p.cds), ['fireball']);
  assert.ok(m.p.cds.fireball > 1.9 && m.p.cds.fireball <= 2, 'a second of it has gone by');
  assert.ok(m.p.sprintT > 2.9 && m.p.sprintT <= 3);
  assert.deepEqual([m.p.fury, m.p.mana], [5, 10]);
});

test('a skill with nobody in reach is not cast, and costs nothing', () => {
  const m = match();
  m.near('foe', 0, -16);
  assert.equal(m.s.cast('fireball'), false);
  assert.match(m.toasts.at(-1), /No opponent/);
  assert.deepEqual([m.sent.length, m.p.mana, m.p.cds.fireball], [0, 100, undefined]);
  m.near('foe', 0, 8);
  m.c.match.skills = false;
  assert.equal(m.s.cast('fireball'), false, 'nor on a World 1 that knows nothing of it');
  assert.match(m.toasts.at(-1), /disabled/);
});

test('what World 1 will not have is given back', () => {
  const m = match();
  m.s.paid.set('meteor', [0, 30, 0]);
  m.p.mana = 50;
  m.p.cds.meteor = 10;
  m.s.onRefused({ skill: 'meteor', message: 'Something stands in the way.', ready_in: 0 });
  assert.deepEqual([m.p.mana, m.p.cds.meteor], [80, undefined]);
  assert.match(m.toasts.at(-1), /in the way/);
  m.s.onRefused({ skill: 'meteor', message: 'Something stands in the way.', ready_in: 0 });
  assert.equal(m.p.mana, 80, 'once');
});

test('an opponent lost to sight is not aimed at, named or pointed out, until they stand close by', () => {
  const m = match();
  m.near('foe', 0, 6);
  assert.equal(m.c.foe(13).id, 'foe');
  m.c.onState(state('foe', ['hide', 5000]));
  assert.equal(m.c.foe(13), null);
  assert.equal(m.s.hidden('foe'), true);
  assert.deepEqual(m.s.against(0), []);
  m.near('foe', 0, 10);
  assert.equal(m.s.hidden('foe'), false);
  m.c.onState(state('pal', ['hide', 5000]));
  m.near('pal', 0, -10);
  assert.equal(m.s.hidden('pal'), false, 'a teammate is always seen');
});

test('a stun holds the hunter for as long as World 1 says, and stealth ends when it does', () => {
  const m = match();
  m.p.leapT = 0.4;
  m.c.onState(state('me', ['stun', 900], ['hide', 4000]));
  assert.equal(m.p.state, 'stagger');
  assert.ok(m.p.t > 0.8 && m.p.t <= 0.9);
  assert.equal(m.p.leapT, 0);
  assert.equal(m.s.cast('icenova'), false);
  m.c.onState(state('me'));
  assert.equal(m.p.stealthEnded, true);
});

test('haste is felt in the hunter’s own beat', () => {
  const m = match();
  const { combat } = m.c;
  combat.struck('foe');
  combat.chain.at -= 520;
  assert.equal(combat.ready(), false);
  m.c.onState(state('me', ['rush', 12000, 0]));
  assert.equal(combat.ready(), true);
});

test('a skill cast in the arena sees opponents and nothing else, and can hurt nobody by itself', () => {
  const m = match();
  m.near('foe', 0, 8);
  m.near('far', 3, 8);
  const v = arenaView(m.game, m.s);
  assert.deepEqual(v.monsters.map((f) => f.fighterId), ['foe', 'far']);
  assert.equal(v.progress.hasSkill('fireball'), true);
  assert.equal(v.progress.talentRank('anything'), 0);
  assert.equal(v.progress.hasSkill(Object.values(SKILLS).find((s) => s.kind === 'passive').id), false, 'talents make nothing larger');
  assert.equal(v.strikeMonster(v.monsters[0], 99), undefined);
  m.s.seek = { id: 'foe', skill: 'fireball', fan: false };
  v.spawnProjectile({ skill: 'fireball', dmg: 40, homing: 3 });
  assert.deepEqual([m.game.shot.dmg, m.game.shot.cosmetic, m.game.shot.homing, m.game.shot.seek], [0, true, 0, 'foe']);
  v.petStruck(v.monsters[1], true);
  assert.deepEqual(m.sent.at(-1), { type: 'pvp_pet', target_id: 'far', big: true });
  v.somethingKept = 1;
  assert.equal(m.game.somethingKept, 1, 'what skills keep is kept on the game itself');
});

test('what a skill leaves on its hunter lasts as long as World 1 has it', () => {
  assert.deepEqual(['stealth', 'warcry', 'cripplingpoison', 'guardianoflight', 'layhands', 'fireball', 'thousandcuts'].map((id) => lasts(arenaSkill(id))), [6, 5, 10, 8, 0, 0, Math.max(3, arenaSkill('thousandcuts').dur)]);
});

test('of a fan of shots only the middle one bends to the opponent', () => {
  const fan = { id: 'foe', skill: 'multishot', fan: true };
  assert.equal(seekOf(fan, { skill: 'multishot', mid: true }), 'foe');
  assert.equal(seekOf(fan, { skill: 'multishot', mid: false }), null);
  assert.equal(seekOf(fan, { skill: 'fireball', mid: true }), null);
  assert.equal(seekOf(null, { skill: 'fireball' }), null);
});

test('somebody else’s skill is played on the opponents World 1 names, and in the open world as before', () => {
  const m = match();
  m.near('pal', 2, 12);
  m.near('foe', 0, 8);
  const remote = { id: 'wv:pal', x: 0, y: 0, z: 0, talents: new Set(['wideblast']) };
  m.game.remotes.set('wv:pal', remote);
  const v = remoteFxGame(m.game, remote);
  assert.deepEqual(v.monsters.map((f) => f.fighterId), ['foe'], 'those against them');
  const seen = [];
  m.game.worldView = { playRemoteSkill: (msg) => seen.push([msg.skill, msg.n, remoteFxGame(m.game, remote).monsters.map((f) => f.fighterId), remote.arenaSeek?.id]) };
  m.c.onCast({ match_id: 'm1', id: 'pal', skill: 'fireball', yaw: 1, n: 4, targets: ['foe'], x: 0, y: 0, z: 0 });
  assert.deepEqual(seen, [['fireball', 4, ['foe'], 'foe']]);
  assert.equal(remote.arenaPrey, null);
  m.game.mmo.pvpMatchId = null;
  assert.equal(remoteFxGame(m.game, { ...remote, id: 'wv:x' }).monsters.length, 1, 'monsters again');
});

test('a shrine is shown for as long as World 1 has it awake', () => {
  const m = match();
  const told = [];
  m.game.world.colosseum = { arena: { x: C.x, z: C.z }, roar() {}, shrine: (...a) => told.push(a) };
  m.c.onShrine({ match_id: 'm1', at: 1, power: 'haste', state: 'wake', in_ms: 5000 });
  assert.deepEqual(told.at(-1), [1, 'haste', 'wake', 5]);
  const at = m.c.shrineAt();
  assert.equal(at.x, C.x + m.c.match.plan.shrines[1].x);
  assert.equal(at.state, 'wake');
  m.c.onShrine({ match_id: 'm1', at: 1, power: 'haste', state: 'lit', in_ms: 22000 });
  assert.equal(m.c.shrineAt().state, 'lit');
  m.c.onShrine({ match_id: 'm1', at: 1, power: 'haste', state: 'taken', in_ms: 0, by: 'foe' });
  assert.equal(m.c.shrineAt(), null);
  const [note] = m.c.match.feed;
  assert.deepEqual([note.kind, note.who.name, note.power], ['shrine', 'foe', 'haste']);
  m.c.onShrine({ match_id: 'another', at: 0, power: 'might', state: 'lit', in_ms: 1 });
  assert.equal(m.c.shrineAt(), null);
});

test('mending and a skill’s own name reach the battle line', () => {
  const m = match();
  m.near('foe', 0, 8);
  m.c.fighter('me').hp = 6;
  m.c.onMend({ match_id: 'm1', by: 'pal', target: 'me', amount: 5, hp: 11, max_hp: 20 });
  assert.equal(m.c.fighter('me').hp, 11);
  assert.ok(m.floats.includes('+5'));
  m.c.onHit({ match_id: 'm1', attacker: 'me', target: 'foe', damage: 20, hp: 0, max_hp: 20, defeated: true, skill: 'fireball' });
  assert.equal(m.c.match.feed.at(-1).how, 'Fireball');
});

test('every shrine lies on open ground a hunter can stand on, and every state and power has its sign', () => {
  for (const a of ARENAS) {
    assert.equal(a.shrines.length, 2);
    for (const s of a.shrines) for (let k = 0; k < 8; k++) assert.equal(arenaBlocked(a, C.x + s.x + Math.cos(k) * SHRINE_REACH, C.z + s.z + Math.sin(k) * SHRINE_REACH, 0.4), false, a.id);
  }
  const icons = src('ui/coliseumIcons.js');
  for (const k of [...Object.keys(ARENA_STATES)]) assert.match(icons, new RegExp(`\\b${k}: \\[`), k);
  for (const k of SHRINE_IDS) { assert.ok(shrineSign(k, SHRINE_POWERS[k].color).some((p) => p.kind === 'glow'), k); assert.ok(SHRINE_POWERS[k].line); }
});

test('skills are shown in the arena, and the board says so', () => {
  assert.doesNotMatch(src('ui/coliseum.js'), /No skills/);
  assert.doesNotMatch(src('ui/coliseum.css'), /in-coliseum[^{]*#cast-buttons[^{]*\{ display: none/);
  for (const id of Object.keys(ARENA_SKILLS)) assert.equal(arenaSkill(id).name, SKILLS[id].name);
});
