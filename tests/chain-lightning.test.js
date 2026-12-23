import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS } from '../src/data/skills.js';
import { castSkill } from '../src/systems/skillcast.js';

const NOOP = () => {};
const quiet = (extra = {}) => new Proxy(extra, { get: (t, k) => (k in t ? t[k] : NOOP) });

/** What each foe in a row takes from one cast, nearest first. */
function hits(id, { spent = 0, has = [], foes = 8, later = [], must = true, fury = 60, stillT = 0 } = {}) {
  const monsters = Array.from({ length: foes }, (_, i) => ({ x: 0, y: 0, z: 3 + i * 2, yaw: 0, radius: 0.5, hp: 1e6, maxHp: 1e6, dead: false, level: 1, afflict: NOOP }));
  const took = [];
  const game = {
    monsters, items: [], sel: 0, time: 0, scene: { add: NOOP, remove: NOOP }, screenOf: () => [0, 0], shake: NOOP, hitstop: NOOP,
    player: { pos: { x: 0, y: 0, z: 0 }, yaw: 0, facing: { x: 0, z: 1 }, cds: {}, state: 'idle', hp: 20, maxHp: 20, mana: 999, maxMana: 999, stamina: 99, maxStamina: 99, fury, stillT, leapDir: quiet(), moveBy: NOOP, playCast: NOOP, spend: NOOP },
    vfx: quiet({ density: 1, n: (c) => c, add: (o) => { later.push(o); return o; }, trail: () => ({ add: NOOP, end: NOOP }) }), fx: quiet(), audio: quiet(), hud: quiet(),
    world: { heightAt: () => 0 },
    progress: {
      classId: 'mage', data: { skills: { learned: {} } }, hasSkill: (x) => x === id || has.includes(x), level: () => 1, attrRank: () => 0, weaponRank: () => 0,
      skillPoints: () => ({ spent }), gearBonus: { stamina: 0, spell: 0, melee: 0, ranged: 0, crit: 0, hp: 0, mana: 0 }, wornEnchants: { all: [] },
    },
    spawnProjectile(p) { took.push([0, p.dmg]); return p; },
    strikeMonster(m, dmg) { took.push([monsters.indexOf(m), dmg]); return true; },
  };
  const did = castSkill(game, id);
  if (must) assert.equal(did, true, `${id} was cast`);
  return took;
}

test('Chain Lightning grows with talent points at the rate every other skill does', () => {
  assert.deepEqual(hits('chainlightning'), [[0, 11], [1, 8], [2, 6], [3, 5]], 'as before with none spent');
  assert.deepEqual(hits('chainlightning', { spent: 40 }), [[0, 33], [1, 24], [2, 18], [3, 15]], 'three times as hard at forty');
  const storm = (spent) => hits('stormcall', { spent })[0][1];
  for (const spent of [5, 10, 20, 40, 60]) {
    const chain = hits('chainlightning', { spent })[0][1];
    assert.ok(Math.abs(chain / 11 - storm(spent) / storm(0)) < 0.06, `${spent} points: ${chain}, Storm Call ${storm(spent)}`);
  }
});

test('Conductor still jumps to six foes, Overcharge still adds its three', () => {
  assert.deepEqual(hits('chainlightning', { spent: 20, has: ['conductor'] }).map((h) => h[1]), [22, 18, 14, 12, 10, 10]);
  assert.deepEqual(hits('chainlightning', { spent: 20, has: ['overcharge'] }).map((h) => h[1]), [25, 19, 15, 13]);
});

/** The first foe's share of a cast, once it has landed: Meteor falls and an arrow leaves the string a moment later. */
function blow(id, opts) {
  const later = [];
  const took = hits(id, { ...opts, foes: 1, later });
  for (let i = 0; i < 200 && later.length; i++) for (const o of later.splice(0)) {
    o.t = (o.t || 0) + 0.05;
    if (o.update?.(0.05, o)) later.push(o);
  }
  return took[0]?.[1];
}

test('the skills whose damage stood in the code grow with talent points too, and start where they were', () => {
  const were = { meteor: 24, glacier: 11, thunderclap: 13, earthquake: 16, howl: 8, snipe: 18, plaguearrow: 12 };
  for (const [id, base] of Object.entries(were)) {
    assert.equal(blow(id), base, `${id} with none spent`);
    for (const spent of [5, 20, 40, 63]) assert.equal(blow(id, { spent }), Math.round(base * (1 + spent * 0.05)), `${id} at ${spent}`);
  }
  assert.equal(blow('meteor', { spent: 20, has: ['immolate'] }), 54, 'Immolate still adds its six');
});

test('a full bar of Fury makes Bloodstorm as much harder at every number of points', () => {
  assert.deepEqual([20, 40, 100].map((fury) => blow('bloodstorm', { fury })), [11, 13, 21], 'as before with none spent');
  assert.deepEqual([20, 40, 100].map((fury) => blow('bloodstorm', { fury, spent: 40 })), [32, 39, 62]);
});

test('no skill deals damage that talent points cannot raise', () => {
  for (const s of Object.values(SKILLS)) {
    if (s.kind !== 'special' || s.power || s.dps) continue;
    const before = blow(s.id, { must: false });
    if (before) assert.ok(blow(s.id, { spent: 40 }) >= before * 2.5, `${s.id} deals ${before} whatever is spent`);
  }
});
