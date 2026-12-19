// Another hunter's lasting ground zones (Toxic Cloud, Consecration, Rain of Arrows, Blizzard, Blightstorm, Smoke
// Bomb) on this screen: kept where theirs lie, for as long as theirs last, also for a hunter who only came into view
// after the cast.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { ZONE_LETTERS, captureAct, cleanAct } from '../src/net/hunterAct.js';
import { playRemoteFlourish, playRemoteSkillFx, tickRemoteFx } from '../src/net/remoteFx.js';
import { SKILLS } from '../src/data/skills.js';
import { keepZones, shareZones, zoneKind } from '../src/systems/skillcast.js';
import { ENDED_LINGER, Monster } from '../src/entities/monsters.js';

const DT = 1 / 60;

function recorder() {
  const calls = [];
  // What is handed to vfx.add (a skill's own timer, such as the bow's release) runs as the real effects would run it.
  const added = [];
  const make = (name) => new Proxy({ density: 1 }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'n') return (x) => x;
      if (typeof key !== 'string') return undefined;
      return (...args) => {
        calls.push([name, key, args]);
        if (key === 'add' && typeof args[0]?.update === 'function') added.push(Object.assign(args[0], { t: 0 }));
        return key === 'add' ? args[0] || { dead: false } : { dead: false, t: 0 };
      };
    },
  });
  const step = (dt) => {
    for (let i = added.length - 1; i >= 0; i--) {
      const e = added[i];
      e.t += dt;
      let keep = false;
      // A drawn effect may want more of a real handle than this stand-in gives; only the timers matter here.
      try { keep = e.update(dt, e) !== false; } catch { keep = false; }
      if (!keep) added.splice(i, 1);
    }
  };
  return { calls, step, vfx: make('vfx'), fx: make('fx') };
}

function setup(cls) {
  const rec = recorder();
  const foe = { x: 14, y: 0, z: 10, hover: 0, radius: 0.5, hp: 30, maxHp: 40, dead: false, afflict() {} };
  const game = {
    scene: new THREE.Scene(),
    monsters: [foe],
    time: 0,
    vfx: rec.vfx,
    fx: rec.fx,
    world: { heightAt: () => 0 },
    projectiles: [],
    spawnProjectile(o) { this.projectiles.push(o); },
    screenOf: () => [0, 0, true],
  };
  const remote = new RemoteHunter(game, 'wv:bea', 'Bea');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {}, look: { skin: 1, hair: 1, style: 0, tunic: 0, cls } });
  remote.present({ x: 10, y: 0, z: 10, yaw: Math.PI / 2, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' } });
  remote.update(DT);
  return { game, remote, rec };
}

/** One frame on this screen: the effects' own timers, the world clock and the hunter's lasting effects. */
function frame(t, remote, rec, n = 1) {
  for (let i = 0; i < n; i++) {
    t.mock.timers.tick(16);
    rec.step(DT);
    tickRemoteFx(remote, DT);
  }
}

const idle = (extra = {}) => ({ s: 'idle', t: 0, d: 0, c: 0, hk: 'blade', ...extra });
const clouds = (remote) => remote.fxGame?.skillState?.clouds || [];

test('the act carries the ground zones a hunter has down, checked', () => {
  const p = { state: 'idle', stateT: 0, stateDur: 0, combo: 0, heldKind: 'bow' };
  const a = captureAct(p, { zones: [['r', 12.345, -3.21, 2.38, 3], ['h', 1, 2, 5.96, 3.4]] });
  assert.deepEqual(a.zn, [['r', 12.35, -3.21, 2.4, 3], ['h', 1, 2, 6, 3.4]]);
  assert.equal(captureAct(p, {}).zn, undefined, 'nothing sent when no zone is down');
  const c = cleanAct({ ...a, zn: [...a.zn, ['x', 0, 0, 3, 3], ['t', 0, 0, 999, 99], 'junk', ['s', 1, 1, 2]] });
  assert.deepEqual(c.zn, [['r', 12.35, -3.21, 2.4, 3], ['h', 1, 2, 6, 3.4], ['t', 0, 0, 20, 10]], 'unknown kinds and bad entries dropped, numbers clamped');
  assert.equal(cleanAct({ ...a, zn: Array.from({ length: 9 }, () => ['f', 0, 0, 1, 2]) }).zn.length, 4, 'four at most');
});

test('every zone a skill lays down is shared by a letter both sides know', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  const kinds = { toxiccloud: 't', consecration: 'h', rainofarrows: 'r', blizzard: 'f', blightstorm: 'b', smokebomb: 's' };
  for (const [id, k] of Object.entries(kinds)) {
    const s = SKILLS[id];
    const { remote, rec } = setup(s.classId);
    remote.talents = new Set([id]);
    assert.ok(playRemoteSkillFx(remote.game, remote, id), `${id} plays`);
    // Rain of Arrows lands when the signal shaft leaves the bow.
    for (let i = 0; i < 60 && !clouds(remote).length; i++) frame(t, remote, rec);
    const c = clouds(remote).at(-1);
    assert.ok(c, `${id} leaves a zone on the ground`);
    assert.equal(zoneKind(c), k, `${id} is told as '${k}'`);
    assert.ok(ZONE_LETTERS.includes(zoneKind(c)));
    const told = shareZones(remote.fxGame);
    assert.equal(told.at(-1)[0], k);
    assert.ok(told.at(-1)[3] > 0 && told.at(-1)[4] === s.radius, `${id} tells its time left and its size`);
  }
});

test('a zone cast before this hunter came into view is laid down where theirs lies, and runs out with theirs', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  for (const k of ZONE_LETTERS) {
    const { remote, game, rec } = setup('ranger');
    const before = game.scene.children.length;
    remote.act = idle({ zn: [[k, 16, 12, 3, 3.4]] });
    tickRemoteFx(remote, DT);
    const c = clouds(remote);
    assert.equal(c.length, 1, `'${k}': one zone`);
    assert.deepEqual([c[0].x, c[0].z, c[0].r, zoneKind(c[0])], [16, 12, 3.4, k]);
    assert.ok(Math.abs(c[0].t - 3) < 0.05, 'with the time theirs has left');
    if (k === 't' || k === 'h') assert.equal(game.scene.children.length, before + 1, 'its glowing ground is on the scene');
    rec.calls.length = 0;
    frame(t, remote, rec, 60);
    assert.ok(rec.calls.some(([, key]) => ['glow', 'spark', 'streak', 'plume', 'ring', 'emit'].includes(key)), `'${k}' keeps drawing`);
    // The same zone told again and again is not laid down twice.
    assert.equal(clouds(remote).length, 1);
    // Their zone has run out: so has this one, and its ground is taken away.
    remote.act = idle();
    frame(t, remote, rec, 160);
    assert.equal(clouds(remote).length, 0, `'${k}' gone`);
    assert.equal(game.scene.children.length, before, 'nothing left on the scene');
  }
});

test('a zone this screen made from the cast moves onto theirs instead of being laid down twice', () => {
  const { remote } = setup('mage');
  assert.ok(playRemoteSkillFx(remote.game, remote, 'blizzard'));
  assert.equal(clouds(remote).length, 1);
  const made = clouds(remote)[0];
  // While the cast's own zone may still be on its way, nothing new is laid down.
  remote.act = idle({ zn: [['f', made.x + 30, made.z, 4.8, 3.4]] });
  tickRemoteFx(remote, DT);
  assert.equal(clouds(remote).length, 1, 'no second zone just after the cast');
  // Their screen put it 1.5 m off (their foe stood elsewhere): this one moves there.
  remote.clock += 2;
  remote.act = idle({ zn: [['f', made.x + 1.5, made.z - 0.5, 3, 3.4]] });
  const want = [made.x + 1.5, made.z - 0.5];
  tickRemoteFx(remote, DT);
  assert.equal(clouds(remote).length, 1, 'still one blizzard');
  assert.deepEqual([clouds(remote)[0].x, clouds(remote)[0].z], want);
  assert.ok(Math.abs(clouds(remote)[0].t - 3) < 0.05, 'running out with theirs');
});

test('the stand-in\'s zones hurt and heal nothing', () => {
  const { remote, game } = setup('paladin');
  const foe = game.monsters[0];
  let struck = 0;
  foe.afflict = () => { struck += 1; };
  const healed = [];
  game.player = { heal: (n) => healed.push(n) };
  remote.act = idle({ zn: [['h', 14, 10, 4, 3.4], ['t', 14, 10, 4, 2.2], ['f', 14, 10, 4, 3.4], ['s', 14, 10, 4, 3.6]] });
  for (let i = 0; i < 120; i++) tickRemoteFx(remote, DT);
  assert.equal(struck, 0, 'no poison, slow or chill on the real monster');
  assert.equal(foe.hp, 30);
  assert.deepEqual(healed, []);
  assert.equal(keepZones(remote.fxGame, null), undefined);
});

test('a status spent early on the hunter\'s screen (Venom Burst) ends on every screen at once', async () => {
  const { cleanHunterFx } = await import('../src/net/hunterFx.js');
  assert.deepEqual(cleanHunterFx({ k: 'afflict', a: 'poison', m: 'b1', t: 0, s: 0 }), { k: 'afflict', a: 'poison', m: 'b1', t: 0, s: 0 }, 'an end is a status with no time left');
  assert.equal(cleanHunterFx({ k: 'afflict', a: 'poison', m: 'b1', t: -2 }).t, 0);
  // The hunter's own screen: the boar's poison is spent, and the other screens are told.
  const sent = [];
  const boar = { poisonT: 4, serverAuthoritative: true, serverId: 'b1', toldFx: { poison: 9 }, game: { mmo: { sendHunterFx: (fx) => sent.push(fx) } } };
  Monster.prototype.endAffliction.call(boar, 'poison');
  assert.equal(boar.poisonT, 0);
  assert.deepEqual(sent, [{ k: 'afflict', a: 'poison', m: 'b1', t: 0, s: 0 }]);
  assert.equal(boar.toldFx.poison, 0, 'a fresh poison later is told again');
  Monster.prototype.endAffliction.call(boar, 'poison');
  assert.equal(sent.length, 1, 'nothing to tell when it is already gone');
  // Another screen: the same boar stops bubbling there.
  const { remote, game } = setup('ranger');
  const theirs = { serverId: 'b1', x: 14, y: 0, z: 10, poisonT: 5, burnT: 2, dead: false, showAffliction: Monster.prototype.showAffliction };
  game.monsters.push(theirs);
  assert.ok(playRemoteFlourish(game, remote, { k: 'afflict', a: 'poison', m: 'b1', t: 0, s: 0 }));
  assert.equal(theirs.poisonT, ENDED_LINGER, 'it runs out after a short beat');
  assert.equal(theirs.burnT, 2, 'only that status');
  Monster.prototype.showAffliction.call(theirs, 'burn', 3, 0);
  assert.equal(theirs.burnT, 3, 'a status told with time still starts or lengthens it');
});

test('Venom Burst seen on another screen draws the burst but leaves the real monster\'s poison to the caster\'s word', () => {
  const { remote, game, rec } = setup('ranger');
  const foe = game.monsters[0];
  foe.poisonT = 4;
  foe.poisonDps = 2;
  let ended = 0;
  foe.endAffliction = () => { ended += 1; };
  rec.calls.length = 0;
  assert.ok(playRemoteSkillFx(game, remote, 'venomburst'), 'the burst plays');
  assert.ok(rec.calls.length > 0);
  assert.equal(ended, 0, 'this screen never tells anyone the poison ended');
  assert.equal(foe.poisonT, 4, 'the real monster keeps its poison until the caster\'s screen says otherwise');
});

test('Venom Burst told just after its poison ended still bursts on another screen', () => {
  // The caster's screen spends the poison (and says so) before it tells the cast: the watcher must still find it.
  const { remote, game, rec } = setup('ranger');
  const foe = game.monsters[0];
  foe.poisonT = 4;
  foe.poisonDps = 2;
  foe.serverId = 'b1';
  foe.showAffliction = Monster.prototype.showAffliction;
  assert.ok(playRemoteFlourish(game, remote, { k: 'afflict', a: 'poison', m: 'b1', t: 0, s: 0 }));
  rec.calls.length = 0;
  assert.ok(playRemoteSkillFx(game, remote, 'venomburst'), 'the burst plays');
  assert.ok(rec.calls.length > 0, 'and draws');
  assert.ok(foe.poisonT <= ENDED_LINGER, 'the poison still ends');
});
