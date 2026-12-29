import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Quaternion, Vector3 } from 'three';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { ASKS, CUPS, DONE, LANDS, LORD_KIND, MIST, MOVES, NEWS, NIGHT, STOPS, beatAt, bodyOf, steps } from '../src/entities/grand/sangrave.js';
import { BLADE, CUP, HEART, LORD_U as U } from '../src/entities/grand/sangraveForm.js';
import { bossBody } from './support/bossBody.js';

const TYPE = 'undyinglord';
const SK = GRAND_KITS[TYPE].kit.skills;
const { boss, run, attack, habit, dies } = bossBody(TYPE, SK, U, LORD_KIND);
const SIZE = 2.6;
const V = (o, x = 0, y = 0, z = 0) => o.localToWorld(new Vector3(x * U, y * U, z * U));
const upOf = (o) => new Vector3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new Quaternion()));
const quiet = (f) => (m, s) => { m.obj.updateMatrixWorld(true); return f(m, s); };
/** The lowest of what of him is to be seen, over the floor. */
function low(m, skip = []) {
  let y = 9;
  const v = new Vector3();
  m.model.root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    for (let q = o; q; q = q.parent) if (!q.visible || skip.includes(q)) return;
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i += 5) y = Math.min(y, v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).y);
  });
  return y - m.y;
}
/** Where those of his are, that are out. */
function bats(m) {
  const [mesh] = m.model.parts.bats[0];
  const out = [];
  const a = mesh.instanceMatrix.array;
  for (let i = 0; i < mesh.count; i++) {
    const size = Math.hypot(a[i * 16], a[i * 16 + 1], a[i * 16 + 2]);
    if (size > 0.05) out.push({ i, size, at: mesh.localToWorld(new Vector3(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14])) });
  }
  return out;
}
/** How far apart the ends of the foremost two bones of his cloak are, and how far forward of him, in metres. */
const ends = (m) => ['L', 'R'].map((k) => V(m.model.parts[`gore${k}`][4], 0, -42, 0));
const spread = (m) => { const [a, b] = ends(m); return a.distanceTo(b); };

test('he is a tall man in a cloak of ten wings, and he stands on the floor', () => {
  const m = boss('idle');
  run(m, 1.5);
  assert.ok(Math.abs(low(m)) < 0.12, `${low(m)}`);
  const head = V(m.model.parts.head, 0, 8).y;
  assert.ok(head > 5 && head < 6.8, `${head}`);
  assert.equal(m.model.parts.goreL.length + m.model.parts.goreR.length, 10);
  let [meshes, tris] = [0, 0];
  m.model.root.traverse((o) => { if (o.isMesh) { meshes++; tris += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); } });
  assert.ok(meshes < 60, `${meshes}`);
  assert.ok(tris < 170000, `${tris}`);
});

test('nothing of him goes through the floor, but the sword when he plants it', () => {
  const seen = (what, most = -0.06) => quiet((m, s) => { const y = low(m, [m.model.parts.pole]); assert.ok(y > most, `${what} at ${s.toFixed(2)}: ${y}`); });
  for (const k of Object.keys(SK)) {
    let n = 0;
    const f = seen(k);
    attack(k, (m, s) => { if (n++ % 6 === 0) f(m, s); if (n % 6 === 0) { const p = m.model.parts.pole; if (p.visible) for (const y of [BLADE.tip, BLADE.foot]) assert.ok(V(p, 0, y).y - m.y > -0.06, `${k}: his sword at ${s.toFixed(2)}`); } }, { lunge: k === 'throughmist' ? SK[k].lunge : 0 });
  }
  let n = 0;
  const m = boss('chase');
  run(m, 0.6);
  const f = seen('dying', -0.14);
  dies(m, 4.8, (q, u) => { if (n++ % 6 === 0) f(q, u); });
});

test('his sword is up at his shoulder as he stands and before him as he comes on, and never points at the floor', () => {
  for (const [state, how] of [['idle', {}], ['idle', { speed: 1.4 }], ['chase', {}], ['chase', { speed: 3.5 }]]) {
    const m = boss(state);
    run(m, 1.2, how);
    run(m, 2, { ...how, seen: quiet((q) => {
      const up = upOf(q.model.parts.pole).y;
      assert.ok(up > 0.3, `${state}: ${up}`);
      const hand = V(q.model.parts.handR).distanceTo(V(q.model.parts.pole));
      assert.ok(hand < 0.35, `${state}: his hand is ${hand} from it`);
    }) });
  }
});

test('the heart beats twice and rests, and is quicker when he is angry', () => {
  assert.ok(beatAt(0.1) > 0.99 && beatAt(0.3) > 0.69 && beatAt(0.3) < beatAt(0.1));
  for (let v = 0.45; v < 0.98; v += 0.05) assert.equal(beatAt(v), 0);
  const beats = (enraged) => {
    const m = boss('chase', { hp: enraged ? 0.3 : 1 });
    m.raging = enraged;
    m.enraged = enraged;
    run(m, 0.5);
    let [n, was, up] = [0, 0, false];
    run(m, 4, { seen: (q) => { const s = q.model.parts.heart.scale.x; if (s > was + 1e-4 && !up && s > 0.95) { n++; up = true; } if (s < 0.9) up = false; was = s; } });
    return n;
  };
  const [slow, quick] = [beats(false), beats(true)];
  assert.ok(slow >= 5 && slow <= 9, `${slow}`);
  assert.ok(quick > slow, `${quick} and ${slow}`);
});

test('left alone he has a cup brought him, noses it, and pours it away beside him', () => {
  let [had, nose, poured, inHand] = [0, 9, 0, 0];
  habit(boss('idle'), 0, quiet((m, u) => {
    const { cup, head, handL, drops } = m.model.parts;
    if (u < CUPS.takes[0]) assert.equal(cup.visible, false);
    if (u > CUPS.out[1] && u < CUPS.home[0]) { assert.ok(cup.visible, `${u}`); had++; inHand = Math.max(inHand, V(cup).distanceTo(V(handL))); }
    if (u > CUPS.sniffs[1] && u < CUPS.sniffs[2]) nose = Math.min(nose, V(cup, 0, CUP.lip).distanceTo(V(head, 0, 3.4, 5)));
    if (drops[0].visible) {
      poured++;
      const a = drops[0].instanceMatrix.array;
      for (let i = 0; i < drops[0].count; i++) if (a[i * 16 + 13] < 5) assert.ok(drops[0].localToWorld(new Vector3(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14])).y > m.y - 0.05);
      assert.ok(upOf(cup).y < 0.9);
    }
  }));
  assert.ok(had > 60 && poured > 10, `${had} ${poured}`);
  assert.ok(inHand < 0.2, `${inHand}`);
  assert.ok(nose < 0.7, `${nose}`);
});

test('one of them comes to his finger, hangs there, and goes home', () => {
  let [hung, off] = [0, 0];
  habit(boss('idle'), 1, quiet((m, u) => {
    const one = bats(m).find((b) => b.i === 0);
    const hand = V(m.model.parts.handL);
    if (u > NEWS.hangs[0] + 0.04 && u < NEWS.hangs[1] - 0.04) {
      hung++;
      off = Math.max(off, one.at.distanceTo(hand));
      assert.ok(one.at.y < V(m.model.parts.handL, 1.1, -5.6, -0.4).y, 'it hangs');
      assert.ok(hand.y > V(m.model.parts.body, 0, 14).y, 'he holds it up');
    }
  }));
  assert.ok(hung > 100, `${hung}`);
  assert.ok(off < 0.95, `${off}`);
});

test('the heart stops; he raps on the glass three times; and it goes', () => {
  const at = [];
  let [still, was, near] = [0, 9, []];
  habit(boss('idle'), 2, quiet((m, u) => {
    const { heart, claw, body } = m.model.parts;
    if (u > STOPS.at + 0.07 && u < STOPS.again - 0.01) { still++; at.push(heart.scale.x); }
    const d = new Box3().setFromObject(claw, true).distanceToPoint(V(body, HEART[0], HEART[1], HEART[2] + 2));
    if (u > STOPS.raps[0] - 0.03 && u < STOPS.raps[2] + 0.03) near.push([u, V(m.model.parts.handL).distanceTo(V(body, ...HEART))]);
    was = Math.min(was, d);
  }));
  assert.ok(still > 200);
  assert.ok(Math.max(...at) - Math.min(...at) < 1e-6, 'it does not beat');
  assert.ok(was < 0.1, `${was}`);
  let knocks = 0;
  for (let i = 1; i < near.length - 1; i++) if (near[i][1] < near[i - 1][1] && near[i][1] <= near[i + 1][1]) knocks++;
  assert.equal(knocks, 3);
});

test('he bows to a chair that is empty, and offers it, and waits', () => {
  const heads = [];
  const out = [];
  habit(boss('idle'), 3, quiet((m, u) => {
    const { head, handL, body } = m.model.parts;
    heads.push([u, V(head).y]);
    if (u > ASKS.waits[0] + 0.09 && u < ASKS.waits[1]) out.push(V(handL).distanceTo(V(body, 0, 10)));
  }));
  const mean = (a, b) => { const l = heads.filter(([u]) => u > a && u < b); return l.reduce((s, [, y]) => s + y, 0) / l.length; };
  assert.ok(mean(0, 0.06) - mean(ASKS.bows[1], ASKS.rises[0]) > 0.35, `${mean(0, 0.06)} ${mean(ASKS.bows[1], ASKS.rises[0])}`);
  assert.ok(Math.min(...out) > 1, `${Math.min(...out)}`);
});

test('the courtesy: the blade before his face, and a bow that goes with it from his right to his left', () => {
  const tip = {};
  attack('courtesy', quiet((m, s) => {
    const at = V(m.model.parts.pole, 0, BLADE.tip).sub(m.obj.position);
    if (s > -0.5 && s < -0.42) assert.ok(upOf(m.model.parts.pole).y > 0.97, 'the salute');
    if (s > -0.14 && !tip.from) tip.from = at;
    if (s > 0.24 && !tip.to) { tip.to = at; tip.head = V(m.model.parts.head, 0, 4).y; }
  }));
  assert.ok(tip.from.x > 2 && tip.to.x < -2, `${tip.from.x} ${tip.to.x}`);
  assert.ok(tip.head < 4.6, `he bows: ${tip.head}`);
});

test('through mist: the cloak shuts, there is nobody, and he is there with the point of it, on his feet', () => {
  let [gone, most, feet] = [0, 0, null];
  // (As far as World 1 lets it take him in the ring he has here.)
  const far = steps(boss('chase'));
  assert.ok(far > 4 && far <= SK.throughmist.lunge, `${far}`);
  attack('throughmist', quiet((m, s) => {
    const p = m.model.parts;
    if (s > -0.1 && s < 0) assert.ok(spread(m) < 2.2, `it is shut: ${spread(m)}`);
    if (s > MIST[0] + 0.02 && s < MIST[1] - 0.02) { gone++; assert.equal(p.hip.visible || p.cloak.visible || p.pole.visible, false); most = Math.max(most, bats(m).length); }
    if (s > MIST[1] + 0.02) assert.ok(p.hip.visible && p.cloak.visible && p.pole.visible);
    // He is where he comes out, however far behind World 1 has him.
    if (s > MIST[1] + 0.02 && s < 0.6) { const at = V(p.hip).z; feet ??= at; assert.ok(Math.abs(at - feet) < 1.6, `${at} ${feet} at ${s}`); }
    if (s > 0.56 && s < 0.7) assert.ok(V(p.pole, 0, BLADE.tip).z - V(p.hip).z > 3, 'and thrusts');
  }), { lunge: far });
  assert.ok(gone > 15 && most >= 25, `${gone} ${most}`);
});

test('the long table: up over his head in both hands, and down', () => {
  let [top, down] = [0, 0];
  attack('longtable', quiet((m, s) => {
    const p = m.model.parts;
    if (s > -0.2 && s < -0.05) {
      top = Math.max(top, V(p.handR).y);
      for (const [k, y] of [['R', 0], ['L', BLADE.left]]) assert.ok(V(p[`hand${k}`]).distanceTo(V(p.pole, 0, y)) < 0.4, `${k} ${s}`);
      assert.ok(spread(m) > 5, `he has thrown it open: ${spread(m)}`);
    }
    if (s > 0.1 && s < 0.4) down = Math.max(down, V(p.pole, 0, BLADE.tip).y);
  }));
  assert.ok(top > 5.6, `${top}`);
  assert.ok(down < 3, `${down}`);
});

test('let them out: shut up in it, then open, and fifty of them go down the five lanes', () => {
  const L = GRAND_KITS[TYPE].kit;
  let [most, wide, lanes] = [0, 0, new Set()];
  attack('letthemout', quiet((m, s) => {
    if (s > -0.3 && s < -0.02) assert.ok(spread(m) < 2.6, `${spread(m)} at ${s}`);
    if (s > 0.2 && s < 0.6) wide = Math.max(wide, spread(m));
    if (s < 0.1 || s > 0.8) return;
    const out = bats(m);
    most = Math.max(most, out.length);
    const at = m.windAt || m;
    for (const { at: b, i } of out) {
      const d = Math.hypot(b.x - at.x, b.z - at.z);
      if (d < 6 || d > 18) continue;
      const a = Math.atan2(b.x - at.x, b.z - at.z);
      const lane = L.lines('letthemout', at.yaw).findIndex((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * d < SK.letthemout.w);
      assert.ok(lane >= 0, `${i} is in none of them, ${d} out`);
      lanes.add(lane);
    }
  }));
  assert.ok(most > 30, `${most}`);
  assert.equal(lanes.size, 5);
  assert.ok(wide > 6, `${wide}`);
});

test('drink: it is held up to the hall, and then it is at his mouth and tipped', () => {
  let [up, lip] = [0, 9];
  attack('drink', quiet((m, s) => {
    const { cup, head } = m.model.parts;
    if (s > -0.4 && s < -0.16) up = Math.max(up, V(cup).y - V(head).y);
    if (s > 0.1 && s < 0.48) { assert.ok(cup.visible); lip = Math.min(lip, V(cup, 0, CUP.lip).distanceTo(V(head, 0, 1.4, 4.6))); assert.ok(upOf(cup).y < 0.7, `${upOf(cup).y}`); }
  }));
  assert.ok(up > 0.6, `${up}`);
  assert.ok(lip < 0.5, `${lip}`);
});

test('the night swallows: he is not in the hall while it goes round them, and he comes down behind his sword', () => {
  const sp = { ...BOSS_SPECIALS[TYPE], id: TYPE };
  const m = boss('chase');
  run(m, 0.6);
  const c = (m.special = { s: -sp.wind, wind: sp.wind, sp, show: {}, marks: [], broken: false, phase: 'wind', started: true, g: m.game, y: m.y, b: { x: m.x, z: m.z, yaw: m.yaw, ax: m.x, az: m.z + 9 } });
  let [most, planted] = [0, 9];
  for (let s = -sp.wind; s < 1.9; s += 1 / 60) {
    c.s = s;
    if (s > 0) c.phase = 'strike';
    run(m, 1 / 60);
    const p = m.model.parts;
    if (s > NIGHT[0] + 0.02 && s < NIGHT[1] - 0.02) {
      assert.equal(p.hip.visible || p.cloak.visible, false, `${s}`);
      const out = bats(m);
      most = Math.max(most, out.length);
      if (s > 0.9) for (const { at } of out) assert.ok(Math.hypot(at.x - c.b.ax, at.z - c.b.az) < 9, `${s}`);
    }
    if (s > LANDS + 0.08 && s < 1.48) { planted = Math.min(planted, V(p.pole, 0, BLADE.tip).y - m.y); assert.ok(upOf(p.pole).y < -0.95, 'point down'); }
  }
  assert.ok(most >= 30, `${most}`);
  assert.ok(planted < 0 && planted > -1.2, `${planted}`);
});

test('the last of him: his sword in the floor, a cloak with nobody in it, a crown, and all of them gone up', () => {
  const m = boss('chase');
  run(m, 0.6);
  let [most, high] = [0, 0];
  dies(m, DONE.gone, quiet((q, u) => {
    const p = q.model.parts;
    if (u > DONE.shuts[1] && u < DONE.falls[0]) assert.ok(p.hip.visible);
    if (u > DONE.falls[1]) { assert.equal(p.hip.visible, false); assert.ok(p.pole.visible && p.cloak.visible && p.crown.visible); }
    const out = bats(q);
    if (u > DONE.up + 0.6 && u < DONE.up + 1.2) most = Math.max(most, out.length);
    if (u > DONE.up + 1.4) high = Math.max(high, ...out.map((b) => b.at.y));
  }));
  const p = m.model.parts;
  assert.ok(upOf(p.pole).y < -0.98);
  assert.ok(V(p.pole, 0, BLADE.tip).y < 0 && V(p.pole, 0, BLADE.foot).y > 4);
  for (const k of ['L', 'R']) for (const o of p[`gore${k}`]) assert.ok(new Box3().setFromObject(o, true).max.y - m.y < 0.9);
  assert.ok(new Box3().setFromObject(p.crown, true).min.y - m.y < 0.2);
  assert.ok(most >= 45, `${most}`);
  assert.ok(high > 9, `${high}`);
  assert.equal(bats(m).length, 0);
});

test('he is the same on every screen', () => {
  const see = (seed) => {
    const real = Math.random;
    let r = seed;
    Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647;
    try {
      const m = boss('idle');
      const out = [];
      run(m, 12, { seen: quiet((q, s) => { if (Math.round(s * 60) % 45 === 0) { const p = q.model.parts; out.push([p.handL, p.handR, p.head, p.pole, p.goreL[4], p.goreR[2]].flatMap((o) => V(o).toArray()), bats(q).flatMap((b) => b.at.toArray())); } }) });
      return out.flat();
    } finally { Math.random = real; }
  };
  const [a, b] = [see(11), see(977)];
  assert.equal(a.length, b.length);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.02, `${i}: ${v} and ${b[i]}`));
});
