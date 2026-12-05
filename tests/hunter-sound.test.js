import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Audio8, heardAgo, voiceOf } from '../src/engine/audio.js';
import { Player } from '../src/entities/player.js';
import { Monster } from '../src/entities/monsters.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { Gathering } from '../src/systems/gather.js';
import { STRIKE_AT, gatherSound } from '../src/systems/gatherFx.js';
import { playRemoteFlourish, playRemoteSkillFx, remoteWeapon } from '../src/net/remoteFx.js';
import { HEAR_FULL, HEAR_NONE, blowHeard, gainAt, hearGain } from '../src/net/hunterSound.js';
import { castSkillVisual } from '../src/systems/skillcast.js';

const DT = 1 / 60;

/** An Audio8 whose notes are written down instead of played: [kind, ...the arguments of tone or noise]. */
function synth() {
  const notes = [];
  const a = new Audio8();
  a.tone = (...x) => notes.push(['tone', ...x]);
  a.noise = (...x) => notes.push(['noise', ...x]);
  return { a, notes };
}

/** The notes of `play(audio)` on a plain synth, with every volume times k: what a voice at that loudness plays. */
function expected(play, k = 1) {
  const s = synth();
  play(s.a);
  return scale(s.notes, k);
}
const VOL = { tone: 4, noise: 2 };
const scale = (notes, k) => notes.map((n) => n.map((v, i) => (i === VOL[n[0]] ? v * k : v)));
const close = (a, b, msg) => {
  assert.equal(a.length, b.length, `${msg}: ${a.length} notes, expected ${b.length}`);
  a.forEach((n, i) => n.forEach((v, j) => {
    if (typeof v === 'number') assert.ok(Math.abs(v - b[i][j]) < 1e-9, `${msg}: note ${i} arg ${j} ${v} != ${b[i][j]}`);
    else assert.equal(v, b[i][j], `${msg}: note ${i} arg ${j}`);
  }));
};

/** Effects that accept every call. */
const anyFx = () => new Proxy({ density: 1 }, {
  get(t, key) {
    if (key in t) return t[key];
    if (key === 'n') return (x) => x;
    if (typeof key !== 'string') return undefined;
    return () => ({ dead: false, t: 0 });
  },
});

/** This screen: its hunter listens at (0, 0, 0); another hunter, Bea, stands `dist` units away. */
function world(dist, extra = {}) {
  const s = synth();
  const game = {
    scene: new THREE.Scene(),
    monsters: [],
    time: 0,
    audio: s.a,
    vfx: anyFx(),
    fx: anyFx(),
    world: { heightAt: () => 0, rockNodes: [], treeNodes: [], fishSpots: [], ...extra.world },
    player: { pos: new THREE.Vector3(0, 0, 0), facing: new THREE.Vector3(0, 0, 1) },
    projectiles: [],
    spawnProjectile(o) { this.projectiles.push(o); },
    screenOf: () => [0, 0, true],
    mmo: { you: { id: 'ann' } },
    remotes: new Map(),
    ...extra.game,
  };
  const remote = new RemoteHunter(game, 'wv:bea', 'Bea');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {} });
  remote.present({ x: dist, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' } });
  remote.update(DT);
  game.remotes.set('wv:bea', remote);
  s.notes.length = 0;
  return { game, remote, notes: s.notes };
}

const idle = (remote, extra = {}) => remote.present({ x: remote.x, y: 0, z: remote.z, yaw: remote.yaw, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: remote.body.wantHeld, ...extra } });

test('sound fades with distance from this hunter: full up close, nothing beyond the cutoff, never louder', () => {
  assert.equal(hearGain(0), 1);
  assert.equal(hearGain(HEAR_FULL), 1);
  assert.ok(hearGain(10) < 1 && hearGain(10) > hearGain(20) && hearGain(20) > 0);
  assert.equal(hearGain(HEAR_NONE), 0);
  assert.equal(hearGain(45), 0);
  assert.equal(HEAR_NONE, 30);
  assert.equal(gainAt({ started: false, player: { pos: { x: 0, z: 0 } } }, 0, 0), 0, 'nothing before the hunt starts');
  assert.equal(gainAt({ player: { pos: { x: 0, z: 0 } } }, 2, 0), 1);
});

test('a voice plays the very same notes at a lower volume, its own footstep clock, and nothing when out of range', () => {
  const s = synth();
  let k = 0.5;
  const v = voiceOf(s.a, () => k);
  v.swing('heavy');
  close(s.notes, expected((a) => a.swing('heavy'), 0.5), 'heavy swing at half volume');
  s.notes.length = 0;
  k = 3;
  v.hit('spear');
  close(s.notes, expected((a) => a.hit('spear'), 1), 'never louder than the hunter\'s own');
  s.notes.length = 0;
  k = 0;
  v.swing();
  v.tone(400, 0.1, 'sine', 0.2);
  v.potion();
  assert.equal(s.notes.length, 0, 'silent when out of range');
  assert.ok(heardAgo(v, 'potion') < 100, 'but it still knows the sound was made');
  // Another hunter's step does not swallow this hunter's own (Audio8.step throttles by name).
  k = 1;
  v.step();
  s.a.step();
  assert.equal(s.notes.length, 2, 'both steps are heard');
  // A plain stub (tests elsewhere) still works.
  const calls = [];
  voiceOf({ coin: () => calls.push('coin') }, () => 1).coin();
  voiceOf({}, () => 1).swing();
  assert.deepEqual(calls, ['coin']);
});

test("another hunter's swing makes the same whoosh as the hunter's own, by distance, once", () => {
  // The hunter's own swing (Player.beginAttack).
  const own = synth();
  const ownGame = { scene: new THREE.Scene(), monsters: [], audio: own.a, fx: anyFx(), gather: { train() {} }, progress: { hasSkill: () => false } };
  const hunter = new Player(ownGame);
  const item = remoteWeapon('greatsword');
  hunter.beginAttack(item, 0, false);
  assert.ok(own.notes.length > 0, 'the hunter hears their own swing');
  for (const dist of [2, 8, 20]) {
    const { remote, notes } = world(dist);
    remote.playSwing(0, 0.5, 'greatsword');
    close(notes.slice(0, own.notes.length), scale(own.notes, hearGain(dist)), `swing at ${dist}`);
    assert.ok(heardAgo(remote.voice, 'swing') < 100);
  }
  // Out of range: nothing.
  const far = world(31);
  far.remote.playSwing(0, 0.5, 'greatsword');
  for (let i = 0; i < 40; i++) far.remote.update(DT);
  assert.equal(far.notes.length, 0, 'a swing beyond the cutoff is silent');
  // The first swing may come from the pose stream a moment before the world tells it: heard once.
  const { remote, notes } = world(2);
  remote.present({ x: 2, y: 0, z: 0, yaw: 0, move: 0, anim: 1, hp: 20, act: { s: 'attack', t: 0, d: 0.4, c: 0, hk: 'blade' } });
  remote.update(DT);
  const once = notes.length;
  assert.ok(once > 0);
  remote.playSwing(0, 0.4, 'blade');
  assert.equal(notes.length, once, 'the told swing does not whoosh a second time');
});

test("another hunter's blow on a monster rings once on this screen, not again when the server tells of it", () => {
  const mon = new Monster({ scene: new THREE.Scene(), world: { heightAt: () => 0 } }, 'slime', 0, 1.6);
  const { game, remote, notes } = world(0, { game: {} });
  mon.game = game;
  mon.serverId = 'field_slime_1';
  game.monsters.push(mon);
  remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' } });
  remote.playSwing(0, 0.4, 'blade');
  for (let i = 0; i < 30; i++) {
    idle(remote);
    remote.update(DT);
  }
  const item = remoteWeapon('blade');
  const want = expected((a) => {
    a.swing('sword');
    a.hit('sword');
  });
  close(notes, want, 'the swing, then the contact the hunter\'s own screen plays (Player.doAttackHit)');
  assert.ok(item.kind === 'melee');
  assert.equal(blowHeard(game, 'bea'), true);
  notes.length = 0;
  mon.lastServerHitId = 7;
  mon.playServerHitFx('bea');
  assert.equal(notes.length, 0, 'the server\'s word of the same blow is not heard twice');
  // A blow nobody's contact frame played (a skill, a pet, another monster): heard once, from the monster.
  mon.lastServerHitId = 8;
  mon.playServerHitFx(undefined);
  close(notes, expected((a) => a.hit(), hearGain(1.6)), 'an unclaimed blow, from where the monster stands');
  notes.length = 0;
  mon.lastServerHitId = 8;
  mon.playServerHitFx(undefined);
  assert.equal(notes.length, 0, 'once per hit id');
  // The hunter's own blow: their contact frame played it, so the combat result plays no second hit.
  game.audio.hit('sword');
  notes.length = 0;
  mon.lastServerHitId = 9;
  mon.playServerHitFx('ann');
  assert.equal(notes.length, 0);
  // A monster far off is heard faintly or not at all.
  mon.x = 40;
  mon.lastServerHitId = 10;
  mon.playServerHitFx(undefined);
  assert.equal(notes.length, 0, 'beyond the cutoff');
});

test("another hunter's chop sounds as the hunter's own stroke does, by distance, once per stroke", () => {
  // The hunter's own stroke (Gathering.chopStrike).
  const own = synth();
  const tree = { type: 'oak', x: 0, y: 0, z: 1.05, ready: true, full: { rotation: { z: 0 } } };
  const ownGame = {
    audio: own.a, fx: anyFx(), vfx: anyFx(), shake() {}, hud: anyFx(),
    player: { pos: new THREE.Vector3(), facing: new THREE.Vector3(0, 0, 1) },
    mmo: { marketReady: true, gatherNode: () => false, entities: { nodes: [] } },
  };
  new Gathering(ownGame).chopStrike({ tree: { id: 'oak', name: 'Oak' }, node: tree }, 1);
  close(own.notes, expected((a) => gatherSound(a, 'chop')), 'the hunter\'s own chop');
  for (const dist of [4, 15]) {
    const node = { type: 'oak', x: dist, y: 0, z: 1.05, full: { rotation: { z: 0 } } };
    const { remote, notes } = world(dist, { world: { treeNodes: [node] } });
    for (const u of [0.1, STRIKE_AT - 0.05, STRIKE_AT + 0.05, 0.9]) {
      remote.present({ x: dist, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'gather', t: 1, d: 0, c: 0, hk: 'axe', g: ['chop', u, 0], gr: 1 } });
      remote.update(DT);
    }
    close(notes, scale(own.notes, hearGain(dist)), `one chop at ${dist}`);
  }
  const node = { type: 'oak', x: 35, y: 0, z: 1.05, full: { rotation: { z: 0 } } };
  const far = world(35, { world: { treeNodes: [node] } });
  for (const u of [0.1, STRIKE_AT - 0.05, STRIKE_AT + 0.05]) {
    far.remote.present({ x: 35, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: { s: 'gather', t: 1, d: 0, c: 0, hk: 'axe', g: ['chop', u, 0], gr: 1 } });
    far.remote.update(DT);
  }
  assert.equal(far.notes.length, 0, 'out of earshot');
});

test("another hunter's skill cast sounds as the caster's own, by distance", () => {
  const { game, remote, notes } = world(6);
  assert.equal(playRemoteSkillFx(game, remote, 'warcry'), true);
  // The caster's own screen runs the same effect on its own game (castSkill -> castSkillVisual).
  const own = synth();
  const ownGame = Object.create(remote.fxGame, { audio: { value: own.a } });
  castSkillVisual(ownGame, 'warcry');
  assert.ok(own.notes.length > 0);
  close(notes, scale(own.notes, hearGain(6)), 'war cry at 6');
});

test("another hunter's roll, drink, blow taken, blocked, bolt and fury are heard, each once", () => {
  const { game, remote, notes } = world(5);
  const k = hearGain(5);
  for (let i = 0; i < 40; i++) remote.update(DT);
  notes.length = 0;
  remote.present({ x: 5, y: 0, z: 0, yaw: 0, move: 0, anim: 2, hp: 20, act: { s: 'roll', t: 0, d: 0.42, c: 0, hk: 'blade' } });
  remote.update(DT);
  remote.update(DT);
  close(notes, expected((a) => a.evade(), k), 'the roll');
  notes.length = 0;
  for (let i = 0; i < 30; i++) {
    remote.present({ x: 5, y: 0, z: 0, yaw: 0, move: 0, anim: 5, hp: 20, act: { s: 'use', t: i * DT, d: 0.6, c: 0, hk: 'potion', sip: 1, uf: [1, 0] } });
    remote.update(DT);
  }
  idle(remote);
  remote.update(DT);
  close(notes, expected((a) => a.potion(), k), 'one gulp');
  notes.length = 0;
  playRemoteFlourish(game, remote, { k: 'hurt', p: [6, 0, 0] });
  close(notes, expected((a) => a.hurt(), k), 'a blow taken');
  notes.length = 0;
  playRemoteFlourish(game, remote, { k: 'hurt', p: [6, 0, 0], b: 1 });
  close(notes, expected((a) => a.block(), k), 'a blow on the shield');
  notes.length = 0;
  playRemoteFlourish(game, remote, { k: 'fury' });
  close(notes, expected((a) => a.fury(), k), 'fury');
  notes.length = 0;
  playRemoteFlourish(game, remote, { k: 'bolt', w: 0 });
  close(notes, expected((a) => a.bolt(), k), 'the bare-handed bolt');
});

test("another hunter's footsteps play by distance and leave this hunter's own alone", () => {
  const { game, remote, notes } = world(4, { world: { heightAt: () => 2 } });
  let steps = 0;
  for (let i = 0; i < 120; i++) {
    const x = 4 + i * 0.07;
    remote.present({ x, y: 2, z: 0, yaw: Math.PI / 2, move: 1, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' } });
    remote.update(DT);
  }
  steps = notes.filter((n) => n[0] === 'noise').length;
  // Audio8.step throttles on the wall clock (210 ms), and this walk runs faster than real time: one step.
  assert.ok(steps >= 1, `the walk is heard (${steps} steps)`);
  assert.ok(notes[0][2] < 0.05 && notes[0][2] > 0, 'quieter than one\'s own step at this distance');
  assert.ok(notes.every((n) => n[2] <= 0.05 + 1e-9), 'never louder than a step of one\'s own');
  notes.length = 0;
  game.audio.step();
  assert.equal(notes.length, 1, 'this hunter\'s own step right after is not throttled away');
});

test('a monster\'s fall is heard by distance', () => {
  const { game, notes } = world(50);
  const mon = new Monster({ scene: new THREE.Scene(), world: { heightAt: () => 0 } }, 'slime', 10, 0);
  mon.game = Object.assign(game, { onMonsterKilled() {}, hud: anyFx() });
  mon.die();
  close(notes, expected((a) => a.pop(), hearGain(10)), 'the pop at 10');
});
