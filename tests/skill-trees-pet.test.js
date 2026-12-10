import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLASS_LIST, SKILLS, TIER_POINTS, rivalOf } from '../src/data/skills.js';
import { PET_REACH, petSkill, petStatus, petTarget, setPetMode } from '../src/systems/skillcast.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('every path is a talent tree: four tiers of passives and one capstone skill at the end', () => {
  for (const cls of CLASS_LIST) {
    assert.ok(cls.trainer.length >= 12, `${cls.id} trainer`);
    for (const path of cls.paths) {
      const tiers = path.skills.map((s) => s.tier);
      assert.deepEqual([...tiers].sort(), tiers, `${cls.id}/${path.id} tiers in order`);
      const cap = path.skills.at(-1);
      assert.equal(cap.tier, 5);
      assert.equal(SKILLS[cap.id].source, 'capstone');
      assert.notEqual(SKILLS[cap.id].kind, 'passive');
      assert.ok(SKILLS[cap.id].look && SKILLS[SKILLS[cap.id].look[0]], `${cap.id} borrows art from a real skill`);
      for (const t of path.skills.slice(0, -1)) assert.equal(SKILLS[t.id].kind, 'passive', t.id);
      // Every tier can be opened with ranks from the tiers below it.
      for (const t of [2, 3, 4, 5]) {
        const below = path.skills.filter((s) => s.tier < t && s.tier < 5).reduce((n, s) => n + s.max, 0);
        assert.ok(below >= TIER_POINTS[t], `${cls.id}/${path.id} tier ${t}: ${below} ranks below, needs ${TIER_POINTS[t]}`);
      }
      assert.equal(rivalOf(cap.id), null);
    }
  }
});

test('every trainer skill and capstone has a cast effect', () => {
  const cast = src('../src/systems/skillcast.js');
  for (const cls of CLASS_LIST) {
    const casts = [...cls.trainer, ...cls.paths.map((p) => p.skills.at(-1))];
    for (const raw of casts) {
      if (SKILLS[raw.id].kind === 'passive') continue;
      assert.match(cast, new RegExp(`case '${raw.id}':`), raw.id);
    }
  }
});

function fakeProgress(classId, learned = {}) {
  return { classId, learned, hasSkill: (id) => !!learned[id] };
}

test('talent tiers open with points spent in the path, and the capstone needs twelve', async () => {
  const store = new Map();
  globalThis.localStorage ??= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const { Progress } = await import('../src/systems/progress.js');
  const pr = new Progress();
  pr.setClass('warrior');
  pr.skillPoints = () => ({ left: 99 });
  const tank = CLASS_LIST.find((c) => c.id === 'warrior').paths[0];
  assert.equal(pr.learn('brace'), false, 'tier 2 waits for three points in the path');
  assert.equal(pr.learn('titansguard'), false, 'capstone waits for twelve');
  for (const t of tank.skills.slice(0, -1)) for (let r = 0; r < t.max; r++) pr.learn(t.id);
  assert.ok(pr.pathPoints('tank') >= 12);
  assert.ok(pr.learn('titansguard'));
  assert.ok(pr.hasSkill('titansguard'));
  assert.equal(pr.learn('ironskin'), false, 'a full rank cannot be bought again');
});

test('trainer skills cost gold and need the hunter level', async () => {
  const { Progress } = await import('../src/systems/progress.js');
  const pr = new Progress();
  pr.setClass('warrior');
  assert.equal(pr.hasSkill('whirlwind'), false);
  pr.data.gold = 0;
  assert.ok(pr.trainBlock('whirlwind'), 'no gold, no lesson');
  pr.data.gold = 10000;
  Object.defineProperty(pr, 'hunterLevel', { value: 1, configurable: true });
  assert.ok(pr.trainBlock('rallyingcry'), 'level gate');
  Object.defineProperty(pr, 'hunterLevel', { value: 99, configurable: true });
  assert.equal(pr.trainBlock('whirlwind'), null);
  assert.ok(pr.train('whirlwind'));
  assert.ok(pr.hasSkill('whirlwind'));
  assert.equal(pr.data.gold, 10000 - SKILLS.whirlwind.gold);
  assert.ok(pr.trainBlock('fireball'), 'another class cannot learn it');
});

function petGame(mode) {
  const monsters = [
    { x: 3, z: 0, dead: false, def: { aggro: 10, dmg: 4 } }, // hostile, close
    { x: 1, z: 0, dead: false, def: { aggro: 0, dmg: 0 } }, // harmless critter
    { x: PET_REACH + 5, z: 0, dead: false, def: { aggro: 10, dmg: 4 } }, // hostile, out of reach
  ];
  const game = { monsters, player: { pos: { x: 0, y: 0, z: 0 }, attackedBy: null }, progress: fakeProgress('ranger', { callwolf: true }), hud: { toast() {} } };
  game.skillState = { wolf: { x: 0, y: 0, z: 0, life: 30, prey: null, guard: null }, clouds: [], arcs: [], petMode: mode, petCd: 0 };
  return game;
}

test('aggressive pet bites the nearest hostile monster within the hunter reach', () => {
  const g = petGame('aggressive');
  assert.equal(petTarget(g, g.skillState.wolf), g.monsters[0]);
  g.monsters[0].dead = true;
  assert.equal(petTarget(g, g.skillState.wolf), null, 'ignores critters and far monsters');
});

test('defensive pet only answers monsters that strike the hunter', () => {
  const g = petGame('defensive');
  const w = g.skillState.wolf;
  assert.equal(petTarget(g, w), null);
  g.player.attackedBy = { x: 3, z: 0, t: 6 };
  assert.equal(petTarget(g, w), g.monsters[0]);
});

test('pet commands: modes, status and the Pounce skill cooldown', () => {
  const g = petGame('aggressive');
  assert.equal(setPetMode(g, 'defensive'), true);
  assert.equal(setPetMode(g, 'sleepy'), false);
  const st = petStatus(g);
  assert.equal(st.mode, 'defensive');
  assert.equal(st.skillCd, 0);
  assert.equal(petSkill(g), true);
  assert.ok(petStatus(g).skillCd > 0);
  assert.equal(petSkill(g), false, 'Pounce waits for its cooldown');
  g.skillState.wolf = null;
  assert.equal(petStatus(g), null, 'bar hides with no companion');
});

test('pet command bar sits above the stamina line', () => {
  const html = src('../play/index.html');
  assert.ok(html.indexOf('id="pet-bar"') < html.indexOf('id="stamina"'));
  for (const what of ['aggressive', 'defensive', 'skill']) assert.match(html, new RegExp(`data-pet="${what}"`));
});
