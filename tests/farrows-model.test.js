import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, FARROWS_KIND, TOSS } from '../src/entities/grand/farrows.js';
import { CLUB, FARROW_U as U, STANDS, TUMBLE } from '../src/entities/grand/farrowsForm.js';
import { GONE, LANDS } from '../src/entities/grand/specials/farrows.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, meshes, way } from './support/bossBody.js';
import { screen } from './support/monsterScreen.js';

/** The bodies of Tick and Tumble (src/entities/grand/farrowsForm.js) and how they go about it (src/entities/grand/farrows.js). */
const TYPE = 'farrows';
const SK = GRAND_KITS[TYPE].kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, FARROWS_KIND);
const parts = (m) => m.model.parts;
const S = 1.6 * U;
/** How far the sole of hers that is nearer is from his shoulders, in units; she goes up on her toes. */
const stood = (m) => Math.min(...[['L', -1], ['R', 1]].map(([k, s]) => at(m, parts(m)[`tFoot${k}`], 0, -TUMBLE.sole, 0).distanceTo(at(m, parts(m).body, s * STANDS[0], STANDS[1], STANDS[2])) / S));
const clubs = (m) => parts(m).clubs.filter((o) => o.visible);

test('there are two of them, and she stands on his shoulders; and six clubs, and all of them alight', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  for (const k of ['tHip', 'tBody', 'tHead', 'tArmL', 'tElbowR', 'tHandL', 'tLegR', 'tKneeL', 'tFootR']) assert.ok(p[k], k);
  assert.equal(p.clubs.length, 6);
  assert.ok(p.clubs.every((o) => o.userData.fire.visible));
  assert.ok(box(p.tHead).min.y > box(p.head).max.y + 0.6, 'her head is a long way over his');
});

test('whatever they do she is on him, his feet are on the floor, and no club goes into it or into either face', () => {
  const worst = { her: [0], feet: [9], clubs: [9], face: [99] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const see = (m, what) => {
    if (stood(m) > worst.her[0]) worst.her = [stood(m), what];
    least('feet', Math.min(low(m, parts(m).footL), low(m, parts(m).footR)), what);
    for (const o of clubs(m)) {
      least('clubs', Math.min(at(m, o, 0, CLUB.butt, 0).y, at(m, o, 0, CLUB.wick, 0).y), what);
      for (const h of ['head', 'tHead']) least('face', at(m, o, 0, CLUB.wick, 0).distanceTo(at(m, parts(m)[h], 0, 3, 0)) / S, what);
    }
  };
  for (const [speed, spin] of [[0, 0], [1.3, 0], [3.4, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 1.6, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < FARROWS_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.her[0] < 4, `she is off his shoulders: ${worst.her}`);
  assert.ok(worst.feet[0] > -0.16, `his feet: ${worst.feet}`);
  assert.ok(worst.clubs[0] > 0, `a club: ${worst.clubs}`);
  assert.ok(worst.face[0] > 5, `a face: ${worst.face}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, x: m.z, n: clubs(m).length, wide: Math.max(0, ...clubs(m).map((o) => { const q = at(m, o, 0, CLUB.wick, 0); return Math.hypot(q.x, q.z); })), up: way(parts(m).hip, 0, 1, 0).y, feet: Math.min(low(m, parts(m).footL), low(m, parts(m).footR)), at: at(m, parts(m).hip), mouth: at(m, parts(m).tHead, 0, 2, 4), fire: Math.min(9, ...clubs(m).map((o) => at(m, o, 0, CLUB.wick, 0).distanceTo(at(m, parts(m).tHead, 0, 2, 4)) / S)) }); }, { lunge: SK[name].lunge || 0 });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const wheel = Math.max(...when('pinwheel', 0, 0.5).map((o) => o.wide));
  assert.ok(wheel > 2 && wheel < SK.pinwheel.r, `a wheel of them, ${wheel.toFixed(2)} out`);
  assert.ok(when('clubtoss', TOSS.leaves + 0.05, TOSS.back - 0.05).every((o) => o.n === 2) && saw.clubtoss.at(-1).n === 6, 'four of them go, and come back');
  const turn = when('somersault', -0.34, -0.02);
  assert.ok(turn.some((o) => o.up < -0.7) && Math.max(...turn.map((o) => o.feet)) > 0.8, 'over, and off the floor');
  const landed = when('somersault', 0, 0.06);
  assert.ok(landed.every((o) => Math.abs(o.at.z + o.x - SK.somersault.off) < 1), `down on the mark: ${landed.map((o) => (o.at.z + o.x).toFixed(1))}`);
  assert.ok(Math.min(...when('firebreath', -0.5, 0.2).map((o) => o.fire)) < 16, 'a club before her mouth');
  assert.ok(when('tightrope', 0.05, 0.5).every((o) => o.up > 0.7), 'they run it upright');
});

test('in the Flying Finish she is gone into the dark, and is on his shoulders again as the mark lands', () => {
  const sp = BOSS_SPECIALS[TYPE];
  const [first] = sp.marks({ x: 0, z: 0, yaw: 0, ax: 0, az: 8 });
  assert.ok(Math.abs(first.at - LANDS) < 1e-6, 'it lands when she does');
  const s = screen(TYPE, 7);
  let T = 5000;
  const saw = [];
  for (const [told, secs, from] of [[{ state: 'idle' }, 0.5, -99], [{ state: `${sp.name}wind`, sp: [0, 0, 0, 0, 8, 1] }, sp.wind, -sp.wind], [{ state: sp.name, x: 0, z: 8 }, sp.strike, 0]]) {
    s.tell(T, told);
    for (let t = 1 / 60; t < secs; t += 1 / 60) { s.frame((T += 1 / 60), 1 / 60); s.m.obj.updateMatrixWorld(true); saw.push({ s: from + t, seen: parts(s.m).tHip.visible, off: stood(s.m), y: at(s.m, parts(s.m).tHip).y }); }
  }
  const when = (a, b) => saw.filter((o) => o.s >= a && o.s <= b);
  assert.ok(when(GONE[0], GONE[1] - 0.04).every((o) => !o.seen), 'gone');
  assert.ok(Math.max(...when(0.02, GONE[0] - 0.08).map((o) => o.y)) > 6, 'and up is where she went');
  assert.ok(when(LANDS + 0.03, LANDS + 0.4).every((o) => o.seen && o.off < 4), 'and there she is');
});

test('struck down he has her in his arms, on his knee, and the clubs lie on the floor and go out', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.2, () => {});
  const p = parts(m);
  const her = at(m, p.tBody);
  assert.ok(her.distanceTo(at(m, p.body, 0, 7, 9)) / S < 10 && her.y > 0.7 && Math.abs(way(p.tBody, 0, 1, 0).y) < 0.8, `she is at ${her.toArray().map((v) => v.toFixed(2))}`);
  for (const o of p.clubs) assert.ok(!o.userData.fire.visible && low(m, o) > -0.1 && box(o).max.y < 0.5, `${o.name}: ${low(m, o).toFixed(2)}`);
});
