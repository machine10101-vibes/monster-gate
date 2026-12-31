import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, HRODVAR_KIND } from '../src/entities/grand/hrodvar.js';
import { AXE, HRODVAR_U as U } from '../src/entities/grand/hrodvarForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes } from './support/bossBody.js';

/** Jarl Hrodvar's body (src/entities/grand/hrodvarForm.js) and how he goes about it (src/entities/grand/hrodvar.js). */
const TYPE = 'rimejarl';
const { kit: KIT } = GRAND_KITS[TYPE];
const { skills: SK } = KIT;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, HRODVAR_KIND);
const parts = (m) => m.model.parts;
const blade = (m) => at(m, parts(m).pole, 0, AXE.blade, AXE.edge);
const fist = (m) => at(m, parts(m).handL);
/** How far his fist is off the haft, in units. */
const off = (m, k = 'R') => { const p = parts(m); const q = p.pole.worldToLocal(p[`hand${k}`].getWorldPosition(V())).divideScalar(U); return Math.hypot(q.x, q.z); };

test('he is twice as tall as a hunter, with a dragon on his helm, half of him in the ice, and an axe as long as himself', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['pole', 'ice', 'beard', 'sail', 'cracksA', 'cracksB', 'cracksC', 'chain']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const [axe, ice, head] = [p.pole, p.ice, p.head].map(box);
  assert.ok(axe.min.y < 0.05 && axe.max.y > 1.6 && head.max.y > 2.2, `the axe is on its foot, ${axe.max.y.toFixed(2)} m of it`);
  assert.ok(ice.max.x < 0.1 && ice.max.y > 1.9, 'the ice has his left shoulder');
  assert.ok(!p.cracksA.visible && !p.chain.visible, 'and it has not cracked yet');
});

test('the axe is in his hand and never in the floor, his feet are on it, and the haft goes nowhere near his face', () => {
  const worst = { off: [0], axe: [9], feet: [9], face: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  const see = (m, what) => {
    const p = parts(m);
    if (off(m) > worst.off[0]) worst.off = [off(m), what];
    least('axe', low(m, p.pole), what);
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    for (let y = AXE.butt; y < AXE.top; y += 4) least('face', at(m, p.pole, 0, y, 0).distanceTo(at(m, p.head, 0, 5, 0)) / U / m.baseScale - 5, what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [3.2, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.off[0] < 2, `his hand: ${worst.off}`);
  assert.ok(worst.axe[0] > -0.08, `the axe: ${worst.axe}`);
  assert.ok(worst.feet[0] > -0.18, `his feet: ${worst.feet}`);
  assert.ok(worst.face[0] > -0.6, `his face: ${worst.face}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, b: blade(m), l: fist(m), chain: parts(m).chain.visible, stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position)) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const most = (list, f) => Math.max(...list.map(f));
  const least = (list, f) => Math.min(...list.map(f));
  assert.ok(most(when('wakecleave', -0.4, -0.1), (o) => o.b.y) > 4, 'over his head');
  assert.ok(when('wakecleave', 0, 0.12).some((o) => o.b.y < 0.5 && Math.abs(o.b.z - SK.wakecleave.off) < SK.wakecleave.r), 'and down into the mark');
  assert.ok(least(when('frostwake', -0.5, -0.1), (o) => o.b.z) < -1 && least(when('frostwake', -0.5, 0.05), (o) => o.b.y) < 0.4 && most(when('frostwake', 0.1, 0.4), (o) => o.b.y) > 4, 'from the floor behind him to over his head');
  const wake = when('frostwake', 0.5, 0.52)[0].stage;
  assert.ok(wake.length === 10 && wake.every((v) => Math.abs(v.x) < SK.frostwake.w / 2) && most(wake, (v) => v.z) > SK.frostwake.l - 2, 'and the floor breaks all the way down the mark');
  const swept = when('oarsweep', -0.2, 0.3).map((o) => Math.atan2(o.b.x, o.b.z));
  assert.ok(Math.max(...swept) > 1 && Math.min(...swept) < -1, 'from the one side to the other');
  assert.equal(when('oarsweep', 0, 0.02)[0].stage.length, 3, 'with three oars');
  assert.ok(least(when('downdrag', -0.6, -0.2), (o) => o.l.y) < 0.5 && when('downdrag', 0.1, 0.4).every((o) => o.chain && o.l.y > 1.2), 'his fist is in the floor, and comes up with the chain in it');
  assert.ok(when('downdrag', -0.1, 0.4).every((o) => o.stage.every((v) => { const d = Math.hypot(v.x, v.z); return d > SK.downdrag.r0 && d < SK.downdrag.r; })), 'the hands are in the ring');
  const bergs = when('bergfall', 0.1, 0.12)[0].stage;
  for (const [i, q] of KIT.spots('bergfall', 0, 0, 0).entries()) assert.ok(Math.hypot(bergs[i].x - q.x, bergs[i].z - q.z) < 0.3 && bergs[i].y < 0.3, 'each on its mark');
});

test('when he is half gone the ice cracks and there is light in it', () => {
  const m = run(boss('chase', { hp: 0.4 }), 1);
  assert.ok(['cracksA', 'cracksB', 'cracksC'].every((k) => parts(m)[k].visible));
  assert.ok(bright(m.model.fire) > bright(run(boss('chase'), 1).model.fire) + 0.05);
});

test('struck down he is on his knee with his axe for an oar; the ice has let go of him, and lies there', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.2, () => {});
  const p = parts(m);
  assert.ok(at(m, p.head).y < 3.1 && off(m) < 2 && off(m, 'L') < 2, `both hands on it: ${off(m).toFixed(1)}, ${off(m, 'L').toFixed(1)}`);
  assert.ok(Math.abs(low(m, p.ice)) < 0.2 && Math.abs(low(m, p.pole)) < 0.2, `the ice is ${low(m, p.ice).toFixed(2)} m up`);
  assert.ok(bright(m.model.fire) < 0.1, `${bright(m.model.fire)}`);
});
