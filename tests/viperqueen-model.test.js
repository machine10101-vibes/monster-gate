import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, LONG, NAZRETH_KIND, thick } from '../src/entities/grand/nazreth.js';
import { LINK, NAZRETH_U as U } from '../src/entities/grand/nazrethForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright } from './support/bossBody.js';

/** Nazreth's body (src/entities/grand/nazrethForm.js) and how she goes about it (src/entities/grand/nazreth.js). */
const TYPE = 'viperqueen';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, NAZRETH_KIND);
const parts = (m) => m.model.parts;
const M = new Matrix4();
/** Every link of her from the girdle down, where it is: metres, from where she stands. */
function links(m) {
  const { links: L } = parts(m);
  const n = { linkA: 0, linkB: 0, slightA: 0, slightB: 0 };
  return Array.from({ length: Math.floor(LONG.all / LINK.step) }, (_, i) => {
    const id = (thick(i * LINK.step) > 3.9 ? 'link' : 'slight') + (i & 1 ? 'A' : 'B');
    L[id].getMatrixAt(n[id]++, M);
    return new Vector3().setFromMatrixPosition(M).applyMatrix4(L[id].matrixWorld).sub(m.obj.position);
  });
}
const lowest = (m) => Math.min(...[parts(m).head, parts(m).sting, ...parts(m).moons, ...parts(m).arms.map((a) => a.hand)].map((o) => low(m, o)), ...links(m).map((v, i) => v.y - thick(i * LINK.step) * 0.8 * U * m.baseScale));
const flat = (v) => Math.hypot(v.x, v.z);

test('she is a queen as far as her girdle and a snake from there: four arms, two moons, and no legs', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'she has her own limbs');
  assert.equal(p.arms.length, 4);
  assert.equal(p.moons.length, 2);
  assert.equal(p.legs.length, 0);
  assert.ok(box(root).max.y > 2.9);
  assert.ok(LONG.all * U > 2.3 * box(root).max.y, 'and there is a lot of her');
});

test('she is always all of a piece and always as long; and she is on the floor and not in it', () => {
  let [gap, near, under] = [[0], [9], [9]];
  const see = (m, what) => {
    const line = links(m);
    const step = LINK.step * U * m.baseScale;
    for (let i = 1; i < line.length; i++) { const d = line[i].distanceTo(line[i - 1]) / step; if (d > gap[0]) gap = [d, i, what]; if (d < near[0]) near = [d, i, what]; }
    const g = line[0].distanceTo(at(m, parts(m).hips)) / step;
    if (g > gap[0]) gap = [g, 'girdle', what];
    const y = lowest(m);
    if (y < under[0]) under = [y, what];
  };
  for (const [speed, spin] of [[0, 0], [1.2, 0], [3.6, 0], [0, 1.4], [2, 1]]) run(boss('chase'), 3, { speed, spin, seen: (m) => see(m, `${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  dies(run(boss('chase'), 1), DONE.gone - 0.05, (m, u) => see(m, `dying at ${u.toFixed(2)}`));
  assert.ok(gap[0] < 1.15, `a gap: ${gap}`);
  assert.ok(near[0] > 0.7, `shut up on itself: ${near}`);
  assert.ok(under[0] > -0.2, `in the floor: ${under}`);
});

test('she goes as a snake does: what is on the floor goes along itself, and not sideways', () => {
  let [was, z, worst, wide] = [null, 0, 0, [9, -9]];
  run(boss('chase'), 6, { speed: 3, seen: (m, t) => {
    const line = links(m).map((v) => v.clone().setZ(v.z + m.z));
    if (was && t > 4) {
      for (let i = 16; i < 38; i++) {
        const along = V().copy(line[i - 1]).sub(line[i + 1]).setY(0).normalize();
        const d = V().copy(line[i]).sub(was[i]).setY(0);
        worst = Math.max(worst, Math.abs(d.x * along.z - d.z * along.x) * 60);
        wide = [Math.min(wide[0], line[i].x), Math.max(wide[1], line[i].x)];
      }
    }
    was = line;
    z = m.z;
  } });
  assert.ok(z > 15);
  assert.ok(wide[1] - wide[0] > 1, `${(wide[1] - wide[0]).toFixed(1)} m from side to side`);
  assert.ok(worst < 0.9, `${worst.toFixed(2)} m/s sideways`);
});

test('her coils are thrown open and drawn shut; her tail goes right round the ring, by the floor, and no further than it', () => {
  let [open, shut, far, high] = [0, 99, 0, 0];
  attack('viperhug', (m, s) => { const r = Math.max(...links(m).slice(10).map((v) => flat(v))); if (s < 0) open = Math.max(open, r); if (s > 0.2 && s < 0.5) shut = Math.min(shut, r); });
  const round = new Set();
  attack('tailscythe', (m, s) => {
    if (s < 0 || s > 0.4) return;
    const v = at(m, parts(m).sting, 0, 0, -12);
    far = Math.max(far, flat(v));
    high = Math.max(high, v.y);
    round.add(Math.floor((Math.atan2(v.x, v.z) + Math.PI) / (Math.PI / 3)) % 6);
  });
  assert.ok(open > shut + 0.8 && open < SK.viperhug.r + 0.6, `${open.toFixed(1)}, ${shut.toFixed(1)}`);
  assert.equal(round.size, 6, `${[...round]}`);
  assert.ok(far > SK.tailscythe.r - 2 && far < SK.tailscythe.r + 1.2, `${far.toFixed(1)} m out`);
  assert.ok(high < 1.4, `${high.toFixed(1)} m up`);
});

test('both moons cut across before her; and in the dart they are ahead of her, side by side, at the end of the line', () => {
  let [wide, close, out] = [0, 99, 0];
  const hands = (m) => parts(m).moons.map((g) => at(m, g, 0, -10, 0));
  attack('crescents', (m, s) => { const [a, b] = hands(m); if (s > 0 && s < 0.2) wide = Math.max(wide, a.distanceTo(b)); if (s > 0.2 && s < 0.5) close = Math.min(close, a.distanceTo(b)); });
  let aside = 0;
  attack('serpentdart', (m, s) => { if (s > 0.3 && s < 0.45) for (const v of hands(m)) { out = Math.max(out, v.z + m.z); aside = Math.max(aside, Math.abs(v.x)); } }, { lunge: SK.serpentdart.lunge });
  assert.ok(wide > 3.4 && close < 1.6, `${wide.toFixed(1)}, ${close.toFixed(1)}`);
  assert.ok(out > SK.serpentdart.l - 3 && out < SK.serpentdart.l + 1.2, `${out.toFixed(1)} of ${SK.serpentdart.l}`);
  assert.ok(aside < SK.serpentdart.w, `${aside.toFixed(1)}`);
});

test('she puts her head back and spits; it goes up and comes down on every mark, and lies there', () => {
  const marks = kit.spots('venomrain', 0, 0, 0);
  const [seen, pools] = [new Map(), new Set()];
  let [top, back] = [0, 9];
  const m = attack('venomrain', (q, s) => {
    if (s < 0) back = Math.min(back, parts(q).head.rotation.x);
    for (const [k, t] of q.stage?.things || []) if (t.o.visible) { if (k.startsWith('pool')) pools.add(k); else { seen.set(k, t.o.position.clone()); top = Math.max(top, t.o.position.y); } }
  });
  assert.ok(back < -0.5, `${back.toFixed(2)}`);
  assert.equal(seen.size, marks.length);
  assert.equal(pools.size, marks.length);
  assert.ok(top > 6);
  marks.forEach((c, i) => { const v = seen.get(`glob${i}`); assert.ok(Math.hypot(v.x - c.x, v.z - c.z) < 0.6 && v.y < 1.4, `${i}: ${v.toArray().map((n) => n.toFixed(1))}`); });
  assert.ok([...(m.stage?.things || [])].every(([, t]) => !t.o.visible), 'and dries up');
});

test('below half her strength her hood is open and lit; left alone she dances, tastes the floor, and looks at herself', () => {
  const [a, b] = [1, 0.4].map((hp) => run(boss('chase', { hp }), 2));
  assert.ok(parts(b).hood.scale.x > parts(a).hood.scale.x + 0.05, `${parts(a).hood.scale.x.toFixed(2)}, ${parts(b).hood.scale.x.toFixed(2)}`);
  assert.ok(bright(parts(b).venom) > bright(parts(a).venom) + 0.3);
  let [left, right, face, glass] = [0, 0, 9, 9];
  habit(boss('idle'), 0, (m) => { const { x } = at(m, parts(m).head); left = Math.max(left, x); right = Math.min(right, x); });
  habit(boss('idle'), 1, (m) => { face = Math.min(face, at(m, parts(m).head).y); });
  habit(boss('idle'), 2, (m) => { glass = Math.min(glass, at(m, parts(m).moons[1]).distanceTo(at(m, parts(m).head, 0, 3, 4))); });
  assert.ok(left > 0.8 && right < -0.8, `${left.toFixed(1)}, ${right.toFixed(1)}`);
  assert.ok(face < 3, `${face.toFixed(1)}`);
  assert.ok(glass < 1.3, `${glass.toFixed(1)}`);
});

test('struck down she sinks into her own coils, her hood shuts, and the lights in it go out', () => {
  const m = dies(run(boss('chase'), 1), DONE.gone - 0.05, () => {});
  const p = parts(m);
  assert.ok(at(m, p.head).y < 1.7, `${at(m, p.head).y.toFixed(1)}`);
  assert.ok(p.hood.scale.x < 0.4);
  assert.ok(bright(p.venom) < 0.3 && bright(p.eyes) < 0.2);
});
