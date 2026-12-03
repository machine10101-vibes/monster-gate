import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLASS_LIST, SKILLS, rivalOf } from '../src/data/skills.js';
import { PET_REACH, petSkill, petStatus, petTarget, setPetMode } from '../src/systems/skillcast.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('every path has five core skills, a tier-6 trunk and two rival capstones', () => {
  for (const cls of CLASS_LIST) {
    for (const path of cls.paths) {
      const ids = path.skills.map((s) => s.id);
      assert.equal(ids.length, 8, `${cls.id}/${path.id}`);
      const [trunk, a, b] = ids.slice(5);
      assert.equal(SKILLS[trunk].req, ids[4]);
      assert.equal(SKILLS[a].req, trunk);
      assert.equal(SKILLS[b].req, trunk);
      assert.equal(rivalOf(a), b);
      assert.equal(rivalOf(b), a);
      assert.equal(rivalOf(trunk), null);
      for (const id of ids.slice(5)) {
        const s = SKILLS[id];
        assert.ok(s.look && SKILLS[s.look[0]], `${id} borrows art from a real skill`);
        if (s.power) assert.ok(s.power <= 18, `${id} power stays under the server hit cap`);
      }
    }
  }
});

test('every new active or special skill has a cast effect', () => {
  const cast = src('../src/systems/skillcast.js');
  for (const cls of CLASS_LIST) {
    for (const path of cls.paths) {
      for (const raw of path.skills.slice(5)) {
        if (SKILLS[raw.id].kind === 'passive') continue;
        assert.match(cast, new RegExp(`case '${raw.id}':`), raw.id);
      }
    }
  }
});

function fakeProgress(classId, learned = {}) {
  return { classId, learned, hasSkill: (id) => !!learned[id] };
}

test('learning a capstone locks its rival', async () => {
  const store = new Map();
  globalThis.localStorage ??= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const { Progress } = await import('../src/systems/progress.js');
  const pr = new Progress();
  pr.setClass('warrior');
  pr.skillPoints = () => ({ left: 99 });
  for (const s of CLASS_LIST.find((c) => c.id === 'warrior').paths[0].skills.slice(0, 6)) assert.ok(pr.learn(s.id), s.id);
  assert.ok(pr.learn('unbreakable'));
  assert.equal(pr.learn('retaliation'), false, 'rival capstone stays locked');
  assert.equal(pr.hasSkill('retaliation'), false);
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
  const html = src('../index.html');
  assert.ok(html.indexOf('id="pet-bar"') < html.indexOf('id="stamina"'));
  for (const what of ['aggressive', 'defensive', 'skill']) assert.match(html, new RegExp(`data-pet="${what}"`));
});
