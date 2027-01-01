import test from 'node:test';
import assert from 'node:assert/strict';
import { startWorld, once, open, hello, waitUntil } from './lib/helpers.js';
import { encode } from '../protocol.js';
import { CLASSES, SKILLS } from '../../src/data/skills.js';
import { COMBAT_STATS, mitigatedDamage, monsterHitDamage } from '../../src/data/combatStats.js';
import { xpForLevel, MAX_LEVEL } from '../../src/data/gathering.js';
import { refreshDefense, startGuard, monsterDefense } from '../monsterDefense.js';

function hunter(classId, full = true) {
  const c = CLASSES[classId];
  const learned = full ? Object.fromEntries(c.paths.flatMap(p => p.skills.map(s => [s.id, s.max || 1]))) : {};
  const trained = Object.fromEntries(c.trainer.map(s => [s.id, true]));
  const skills = { v: 2, classId, learned, trained };
  const player = { hp: 500, maxHp: 500, classId };
  for (const stat of COMBAT_STATS) player[stat + 'Xp'] = xpForLevel(MAX_LEVEL, stat);
  refreshDefense(player, { skills });
  return { player, skills };
}
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-9, a + ' expected ' + b);

test('all five builds apply ranked mitigation, low-health checks, and undo it on respec', () => {
  for (const [cls,flat,low] of [['warrior',0.16,0.25],['mage',0.1,0],['ranger',0,0],['paladin',0.12,0],['rogue',0.05,0.2]]) {
    const { player, skills } = hunter(cls);
    const ranked = Object.entries(skills.learned).reduce((n,[id,r]) => n + (SKILLS[id].mods?.dr || 0)*r, 0);
    assert.ok(ranked > 0);
    close(monsterDefense(player, 1, 0), flat + ranked);
    player.hp = 120;
    close(monsterDefense(player, 1, 0), flat + ranked + low);
    refreshDefense(player, { skills: { ...skills, learned: {} } });
    close(monsterDefense(player, 1, 0), 0);
  }
});

test('wrong class, locked tiers, untrained skills, visual buffs and PvP cannot grant monster defenses', () => {
  const { player, skills } = hunter('rogue', false);
  refreshDefense(player, { skills: { ...skills, trained: {}, learned: { fortify: 1, cheatdeath: 1 } } });
  player.hp = 1;
  player.act = { bf: { ti: 8 } };
  for (const id of ['evasion','ironcitadel','titansguard','missing']) startGuard(player,id,1);
  close(monsterDefense(player, 2, 0), 0);
  refreshDefense(player, { skills });
  player.pvpMatchId = 'match';
  startGuard(player,'evasion',3);
  player.pvpMatchId = null;
  close(monsterDefense(player, 4, 0), 0);
  startGuard(player,'evasion',5);
  close(monsterDefense(player, 6, 0), 0.5);
  close(monsterDefense(player, 4005, 0), 0);
});

test('guard timers, ceilings, overlapping wards and three-hit Iron Citadel', () => {
  const { player: w } = hunter('warrior');
  startGuard(w, 'ironcitadel', 1);
  assert.deepEqual([2,3,4].map(t => monsterDefense(w,t,0)), [1,1,1]);
  startGuard(w, 'ironcitadel', 5);
  assert.ok(monsterDefense(w,6,0) < 1);
  startGuard(w, 'avatarofrage', 6);
  startGuard(w, 'shieldslam', 7);
  close(w.guardReady.shieldslam - 7, 11000 * 0.6 * 0.7);
  close(monsterDefense(w,8,0) - monsterDefense(w,3007,0), 0.33);
  startGuard(w, 'titansguard', 4000);
  close(monsterDefense(w,4001,0.6), 0.82);
  close(monsterDefense(w,12000,0.6), 0.72);
  const { player: p } = hunter('paladin');
  const base = monsterDefense(p,1,0);
  startGuard(p, 'divineprotection', 100);
  startGuard(p, 'faithshield', 2100);
  close(monsterDefense(p,8099,0), base + 0.4);
  close(monsterDefense(p,8100,0), base + 0.28);
  close(monsterDefense(p,9100,0), base);
  startGuard(p,'guardianoflight',9200);
  close(monsterDefense(p,9201,0.4), 0.82);
});

test('World 1 over two sockets settles a roster-backed guard only for the caster', async t => {
  const srv = await startWorld({ monsters: [] });
  t.after(() => { for (const socket of srv.wss.clients) socket.terminate(); return srv.close(); });
  const a = await open(srv.url);
  const b = await open(srv.url);
  await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  const world = srv.world;
  const [ann,bea] = ['Ann','Bea'].map(name => [...world.players.values()].find(p => p.name === name));
  const xp = Object.fromEntries(COMBAT_STATS.map(stat => [stat,xpForLevel(20,stat)]));
  const skills = { ...hunter('warrior',false).skills, learned: { fortify: 1 }, attrs: { guard: 1 } };
  srv.persist.adapter.loadRoster = async () => ({ chars: [{ name: 'Ann', hunt: { xp, skills } }, { name: 'Bea', hunt: { xp } }] });
  for (const p of [ann,bea]) {
    await world.refreshAppearance(p);
    p.hp = p.maxHp = 500;
    p.arrivingUntil = 0;
  }
  const seen = once(b,'skill_cast');
  a.send(encode('skill_cast',{skill:'bulwark'}));
  await seen;
  assert.equal(ann.guards?.bulwark, undefined);
  a.send(encode('pve_guard',{skill:'bulwark'}));
  await waitUntil(() => ann.guards?.bulwark);
  const now = ann.guards.bulwark - 1000;
  for (const [p,ws,dr] of [[ann,a,0.58],[bea,b,0]]) {
    const result = once(ws,'monster_hit');
    world.hurtByMonster({ id: 'foe', level: 1 },p,100,now);
    const hit = await result;
    assert.equal(hit.damage, mitigatedDamage(monsterHitDamage(100,1),20,dr));
    assert.equal(hit.hp, 500 - hit.damage);
  }
  a.close();
  b.close();
});
