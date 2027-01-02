/**
 * A raid from its door to its master on a real World 1: one hunter of level 99 at the front and nine champions of the Group Finder, who find their own way.
 * Says how long each boss stood, what it did, and who fell.   node agent-logs/gidra-raids/clear.mjs <prismvault|jadecourt|bonechoir> [times faster] [bosses already down]
 */
import { finderInstance } from '../../src/data/groupFinder.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { GRAND_BOSSES } from '../../src/data/grandBosses.js';
import { denFloor, heightAt } from '../../server/denPaths.js';
import { start } from '../../server/tests/lib/finderGroup.js';

const [raid = 'prismvault', speed = '6', skip = '0'] = process.argv.slice(2);
const FAST = Number(speed);
const w = await start(['ann']);
const [ann] = w.all;
const gear = { vaelith: 'vaelith', oruyen: 'ninefold', karthoum: 'karthoum' }[finderInstance(raid).boss];
const dress = (s) => {
  for (const k of ['strength', 'attack', 'defense']) s[`${k}Xp`] = xpForLevel(99, k);
  Object.assign(s, { maxHp: 1600, hp: Math.min(s.hp, 1600), classId: 'paladin', weapon: 'echosword', combatWeapon: 'echosword' });
  s.combatArmor = { ...Object.fromEntries(['helm', 'chest', 'arms', 'legs', 'boots'].map((k) => [k, gear + k])), shield: 'nautilusshield' };
};
dress(ann.session());
ann.session().hp = 1600;
const run = await w.group(ann, ['tank'], { instances: [raid] });
const t0 = w.srv.world.now();
const clock = () => (w.srv.world.now() - t0) / 1000;
console.log(raid, 'group', run.champions.length + 1, 'goal', run.goal.type, 'monsters', run.monsters.length);
/** What each of them has done to bosses. */
const dealt = new Map();
const strike = w.srv.world.combatLoot.strike.bind(w.srv.world.combatLoot);
w.srv.world.combatLoot.strike = async (who, m, ...rest) => { const was = m.hp; const r = await strike(who, m, ...rest); if (GRAND_BOSSES[m.type]) dealt.set(who, (dealt.get(who) || 0) + Math.max(0, was - m.hp)); return r; };
/** The first so many bosses, and the guards on the way to them, are felled at once: for looking at the end of a raid alone. */
if (Number(skip)) {
  const bosses = run.monsters.filter((m) => GRAND_BOSSES[m.type]);
  const last = run.monsters.indexOf(bosses[Number(skip) - 1]);
  console.log('down already:', bosses.slice(0, Number(skip)).map((m) => m.type).join(', '));
  for (const m of run.monsters.slice(0, last + 1)) for (let i = 0; i < 4000 && !m.dead; i++) { const s = ann.session(); const at = { x: s.x, z: s.z }; Object.assign(s, { x: m.x + 1.5, z: m.z }); await strike(s, m, 1e7, false); Object.assign(s, at); if (i % 40 === 39) await new Promise((r) => setTimeout(r, 30)); }
  // The group stands where the last of them stood.
  const at = run.monsters[last];
  for (const who of [ann.session(), ...run.champions]) Object.assign(who, { x: at.homeX, z: at.homeZ });
}
const ids = new Set(run.monsters.map((m) => m.id));
const fights = new Map();
const falls = new Map();
const floor = denFloor(finderInstance(raid).instance);
let down = 0;
/** What the hunter at the front has taken, and of it the worst at once: nothing mends here but what this program gives them. */
const took = { all: 0, worst: 0, was: 1600 };
let annDown = 0;
setInterval(() => w.skip(25 * (FAST - 1)), 25);
const began = Date.now();
let swung = 0;
let said = 0;
for (;;) {
  await new Promise((r) => setTimeout(r, 25));
  const s = ann.session();
  if (!s) { console.log('the hunter is gone', clock()); break; }
  const t = w.srv.world.now();
  // On the floor where they are, as their own game would have them: a blow passes over whoever is four metres under it.
  s.y = heightAt(floor, s.x, s.z) ?? run.champions[0].y;
  s.last = s.lastInput = t;
  s.maxHp = 1600;
  if (s.hp < took.was) { took.all += took.was - s.hp; took.worst = Math.max(took.worst, took.was - s.hp); }
  if (s.hp <= 0) { annDown++; s.hp = 1600; } else if (s.hp < 800 && t - (s.sip || 0) > 4000) { s.sip = t; s.hp += 500; }
  took.was = s.hp;
  for (const c of run.champions) { if (c.hp <= 0 && !falls.get(c)) { falls.set(c, true); down++; } else if (c.hp > 0) falls.delete(c); }
  for (const m of run.monsters) {
    if (!GRAND_BOSSES[m.type]) continue;
    let f = fights.get(m.type);
    if (!f && !m.dead && m.hp < m.maxHp) fights.set(m.type, f = { from: clock(), hp: m.maxHp, did: new Map(), seen: '', down, annDown }, Object.assign(took, { all: 0, worst: 0 }));
    if (!f || f.to) continue;
    if (m.state !== f.seen) { f.seen = m.state; if (!/wind$|idle|chase|recover|return/.test(m.state)) f.did.set(m.state, (f.did.get(m.state) || 0) + 1); }
    if (m.hp >= m.maxHp && clock() - f.from > 5 && !f.reset) { f.reset = true; console.log(`  ${m.type} went home and mended at ${clock().toFixed(0)} s`); f.reset = false; f.from = clock(); }
    if (m.dead) { f.to = clock(); console.log('  ', [...dealt].map(([c, n]) => `${c.name} ${c.role || ''} ${Math.round(n / (f.to - f.from))}`).join(', ')); dealt.clear(); Object.assign(took, { all: 0, worst: 0 }); console.log(`${m.type}: ${f.hp} health in ${(f.to - f.from).toFixed(0)} s (${Math.round(f.hp / (f.to - f.from))} a second), fell ${down - f.down} champions and the hunter ${annDown - f.annDown} times, who took ${Math.round(took.all / (f.to - f.from))} a second and ${Math.round(took.worst)} at the most; ${[...f.did].map(([k, n]) => `${k} ${n}`).join(', ')}`); }
  }
  // The hunter goes where the champion in front goes, and strikes what is near.
  const foe = run.monsters.filter((m) => !m.dead && m.hp > 0).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
  const lead = run.champions.filter((c) => c.hp > 0)[0];
  const near = foe && Math.hypot(foe.x - s.x, foe.z - s.z) < (foe.radius || 1) + 7;
  const to = near ? foe : lead;
  if (to) {
    const d = Math.hypot(to.x - s.x, to.z - s.z);
    const stop = near ? (to.radius || 1) + 1.5 : 3;
    if (d > stop) { const k = Math.min(d - stop, 5 * 0.025 * FAST) / d; s.x += (to.x - s.x) * k; s.z += (to.z - s.z) * k; w.srv.world.dirty.add(s.id); }
    if (near && d < (foe.radius || 1) + 4 && t - swung > 600) { swung = t; await w.srv.world.combatLoot.strike(s, foe, 700, false); }
  }
  const left = run.monsters.filter((m) => !m.dead).length;
  if (Date.now() - said > 15000) { said = Date.now(); console.log(`  ${clock().toFixed(0)} s: ${left} of ${ids.size} left; next ${run.next?.type} at ${run.next ? Math.hypot(run.next.x - s.x, run.next.z - s.z).toFixed(0) : ''} m; fallen ${down}`); }
  if (run.endedAt || !ann.run) { console.log(`over at ${clock().toFixed(0)} s: ${left} left, champions fell ${down}, the hunter ${annDown}`, JSON.stringify(ann.over || '').slice(0, 300)); break; }
  if (Date.now() - began > Number(process.env.LIMIT || 540) * 1000) { console.log('stopped at', clock()); break; }
}
process.exit(0);
