import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, CLASS_LIST } from '../../src/data/skills.js';
import { strengthMultiplier } from '../../src/data/combatStats.js';
import { budgetFor, checkClientHit, DOT_CAP, hitCap, MAX_HIT } from '../damageCheck.js';
import { hardestProcs, hardestSkills, hardestSwings } from './hardestHits.js';

const ids = CLASS_LIST.map((c) => c.id || c);
const most = (list, f) => list.reduce((a, b) => (f(b) > f(a) ? b : a));

for (const classId of ids) test(`World 1 takes every honest hit of a ${classId}, at every number of talent points`, () => {
  const seen = new Set();
  const honest = (hits, points, level) => {
    const grown = { points, strength: strengthMultiplier(level) };
    for (const { name, kind, damage, weapon } of hits) {
      const r = checkClientHit({ kind, damage, weaponDmg: weapon, classId, grown, dist: 2 });
      assert.equal(r.ok, true, `${name} (${kind}, weapon ${weapon}) at ${points} points, Strength ${level}: ${damage} (${r.reason})`);
      assert.equal(r.damage, Math.min(damage, hitCap(weapon, kind, classId, grown)));
      seen.add(name);
    }
  };
  const room = {};
  for (let points = 2; points <= 63; points++) for (const level of [1, ...([2, 14, 33, 63].includes(points) ? [40, 99] : [])]) {
    const skills = hardestSkills(classId, points, level);
    const swings = hardestSwings(classId, points, level);
    honest([...skills, ...swings], points, level);
    // The hardest skill, and the hardest swing for its weapon, each setting off everything a hit can.
    for (const hit of [skills.filter((h) => h.raw), swings]) if (hit.length) honest(hardestProcs(classId, points, most(hit, (h) => h.raw / (hit === swings ? Math.max(10, h.weapon) : 1))), points, level);
    if (level > 1) continue;
    // How much more than that a tampered hit could be.
    for (const kind of ['melee', 'ranged']) {
      const cap = hitCap(10, kind, classId, { points, strength: 1 });
      const top = Math.max(0, ...skills.filter((h) => h.kind === kind).map((h) => h.damage), ...swings.filter((h) => h.kind === kind).map((h) => h.damage * 10 / h.weapon));
      if (cap > 120 && cap < MAX_HIT) (room[kind] ||= []).push(cap / top);
    }
  }
  for (const [kind, list] of Object.entries(room)) {
    const mean = list.reduce((n, v) => n + v, 0) / list.length;
    assert.ok(mean < 1.6, `${kind}: the limit stays near the hardest honest hit (${mean.toFixed(2)} times it)`);
  }
  for (const s of CLASSES[classId].paths.map((p) => p.skills.at(-1).id)) if (!SELF.has(s)) assert.ok(seen.has(s), `${s} struck`);
  if (classId === 'mage') for (const kind of ['magma', 'frost', 'storm']) for (const n of [0, 1, 2, 3]) assert.ok(seen.has(`${kind} ${n}`), `the ${kind} elemental's attack ${n} struck`);
});
/** Capstones that strike nothing themselves. */
const SELF = new Set(['avatarofrage', 'shadowdance']);

test('the room follows the hunter\'s own class and level, and stops at the ceiling', () => {
  const full = { points: 63, strength: strengthMultiplier(99) };
  for (const c of ids) {
    const { paths, attributes, weapons } = CLASSES[c];
    assert.equal([...paths.flatMap((p) => p.skills), ...attributes, ...weapons].reduce((n, s) => n + (s.max || 1), 0), 63, `${c}: all there is to spend`);
    for (const kind of ['melee', 'ranged', 'spell', 'dot']) {
      assert.equal(hitCap(8, kind, c, { ...full, points: 100 }), hitCap(8, kind, c, full), 'a point that buys nothing gives no room');
      if (c !== 'rogue') assert.equal(hitCap(8, kind, c), hitCap(8, kind), 'nor does a level that is not known');
      assert.equal(hitCap(8, kind, 'nobody', full), hitCap(8, kind), 'nor a class that is not one');
      assert.ok(hitCap(500, kind, c, full) <= MAX_HIT);
      let last = 0;
      for (let points = 0; points <= 63; points++) {
        const cap = hitCap(8, kind, c, { points, strength: 1 });
        assert.ok(cap >= last, 'never less for a level more');
        last = cap;
      }
    }
    assert.ok(hitCap(8, 'dot', c, full) <= MAX_HIT * 0.06);
    assert.equal(hitCap(8, 'dot', c, { points: 2, strength: 1 }), DOT_CAP);
    const mid = { points: 5, strength: 1 };
    for (const kind of ['melee', 'spell', 'dot']) assert.equal(checkClientHit({ kind, damage: hitCap(8, kind, c, mid) + 1, weaponDmg: 8, classId: c, grown: mid, dist: 2 }).ok, false);
    for (const kind of ['melee', 'spell', 'dot']) assert.equal(checkClientHit({ kind, damage: 50000, weaponDmg: 8, classId: c, grown: full, dist: 2 }).ok, false, 'past anything honest');
    assert.equal(budgetFor(8, c, mid), Math.max(hitCap(8, 'melee', c, mid), hitCap(8, 'spell', c, mid)) * 6);
  }
});
