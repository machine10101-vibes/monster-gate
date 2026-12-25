import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaBlocked, arenaCrosses, arenaInside, arenaSight, obstacleDistance } from '../src/data/arenas.js';
import {
  ALL_FEATS, CAMPS, COMPANIES, FIELD, FIELD_CENTRE, FIELD_HALF, FIELD_MODES, FIELD_TITLES, MOAT, RAMPS, STANDARD_REACH, WAYS, WAY_NODES, WORKS,
  YIELD, campClosed, fieldGround, fieldPay, fieldRise, fieldStart, fireOf, fold, freshWorks, holdings, normalizeFieldRecord, raiseColours,
  recordFieldDay, riseAt, settleClaims, standingOf, titleOpen, weatherOn,
} from '../src/data/battlefield.js';

const world = (p) => [FIELD_CENTRE.x + p.x, FIELD_CENTRE.z + p.z];
const blocked = (p, pad = 0.45) => arenaBlocked(FIELD, ...world(p), pad);

test('the vale is the same folded over: every obstacle has its twin, or lies on the fold', () => {
  for (let lx = -FIELD_HALF + 1; lx < FIELD_HALF; lx += 1.5) for (let lz = -FIELD_HALF + 1; lz < FIELD_HALF; lz += 1.5) {
    const a = { x: lx, z: lz };
    const b = fold(a);
    assert.equal(blocked(a, 0.3), blocked(b, 0.3), `open ground differs at ${lx}, ${lz}`);
    assert.ok(Math.abs(fieldRise(a.x, a.z) - fieldRise(b.x, b.z)) < 1e-6, `ground differs at ${lx}, ${lz}`);
  }
});

test('five works, two of them home works, each with a standard and a hearthfire on open ground', () => {
  assert.equal(WORKS.length, 5);
  assert.deepEqual(WORKS.map((w) => w.home), [0, 1, null, null, null]);
  for (const w of WORKS) {
    assert.ok(!blocked(w, 0.9), `${w.id}: something stands on the standard`);
    for (const team of [0, 1]) {
      const fire = fireOf(w, team);
      assert.ok(!blocked(fire, 2.6), `${w.id}: the hearthfire is crowded`);
      for (let i = 0; i < 10; i++) {
        const at = riseAt(team, w, i);
        assert.ok(!arenaBlocked(FIELD, at.x, at.z, 0.45), `${w.id}: nobody can rise in spot ${i}`);
        assert.ok(Math.abs(at.y - fieldGround(at.x, at.z)) < 1e-9);
      }
      assert.ok(Math.abs(fieldRise(fire.x, fire.z) - fieldRise(w.x, w.z)) < 0.6, `${w.id}: the fire is not on the works' own level`);
    }
  }
  // Each company is as far from every works as the other is from its twin.
  const far = (camp, w) => Math.hypot(camp.x - w.x, camp.z - w.z);
  const [kilns, pans, gate, crag, delve] = WORKS;
  assert.ok(Math.abs(far(CAMPS[0], kilns) - far(CAMPS[1], pans)) < 1e-9);
  for (const w of [gate, crag, delve]) assert.ok(Math.abs(far(CAMPS[0], w) - far(CAMPS[1], w)) < 1e-9, w.id);
  assert.ok(far(CAMPS[0], kilns) < far(CAMPS[0], gate) && far(CAMPS[0], gate) < far(CAMPS[0], crag));
});

test('the Crag stands over the vale, the Delve is cut under it, and the moat is under water', () => {
  const [, , gate, crag, delve] = WORKS;
  assert.equal(fieldRise(crag.x, crag.z), 6);
  assert.equal(fieldRise(delve.x, delve.z), -5);
  assert.ok(fieldRise(gate.x, gate.z) > 0);
  assert.ok(fieldRise(20, 0) < MOAT.level, 'the moat is not deep enough to hold its water');
  assert.ok(blocked({ x: 20, z: 0 }), 'the moat can be walked');
  // A shot crosses the moat and the cliff; nothing sees through a kiln.
  assert.ok(arenaSight(FIELD, ...world({ x: 12, z: 0 }), ...world({ x: 28, z: 0 })));
  const kiln = FIELD.obstacles.find((o) => o.piece === 'kiln');
  assert.ok(!arenaSight(FIELD, ...world({ x: kiln.x - 4, z: kiln.z }), ...world({ x: kiln.x + 4, z: kiln.z })));
  // Every ramp is a clear walk from end to end, and climbs steadily.
  for (const r of RAMPS) {
    let last = null;
    for (let d = r.a; d <= r.b; d += 0.5) {
      const p = { x: r.x + r.ux * d, z: r.z + r.uz * d };
      assert.ok(!blocked(p), `a ramp is blocked ${d} m along`);
      const h = fieldRise(p.x, p.z);
      if (last != null) assert.ok(Math.abs(h - last) < 0.35, 'a ramp has a step in it');
      last = h;
    }
    // Off the side of it, half way, there is no way on.
    const mid = (r.a + r.b) / 2 - 2;
    assert.ok(blocked({ x: r.x + r.ux * mid - r.uz * (r.hw + 0.8), z: r.z + r.uz * mid + r.ux * (r.hw + 0.8) }), 'a ramp can be climbed from the side');
  }
});

test('nobody can walk up a cliff: wherever a step is open, the ground under it does not jump', () => {
  const step = 0.5;
  for (let lx = -FIELD_HALF + 1; lx < FIELD_HALF - 1; lx += step) for (let lz = -FIELD_HALF + 1; lz < FIELD_HALF - 1; lz += step) {
    if (blocked({ x: lx, z: lz }, 0.3)) continue;
    const h = fieldRise(lx, lz);
    for (const [dx, dz] of [[step, 0], [0, step]]) {
      if (blocked({ x: lx + dx, z: lz + dz }, 0.3)) continue;
      assert.ok(Math.abs(fieldRise(lx + dx, lz + dz) - h) < 0.8, `a ${(fieldRise(lx + dx, lz + dz) - h).toFixed(2)} m step at ${lx}, ${lz}`);
    }
  }
});

test('every way the companies know is a clear walk, and every works can be reached from either camp', () => {
  for (const [a, b] of WAYS) {
    assert.ok(WAY_NODES[a] && WAY_NODES[b], `${a} - ${b}`);
    const p = WAY_NODES[a], q = WAY_NODES[b];
    const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.4);
    for (let i = 0; i <= n; i++) {
      const at = { x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n };
      assert.ok(!blocked(at, 0.55), `${a} - ${b} is blocked at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
    }
  }
  const reach = new Set(['camp0']);
  for (let grew = true; grew;) {
    grew = false;
    for (const [a, b] of WAYS) for (const [from, to] of [[a, b], [b, a]]) if (reach.has(from) && !reach.has(to)) { reach.add(to); grew = true; }
  }
  for (const id of Object.keys(WAY_NODES)) assert.ok(reach.has(id), `${id} cannot be reached`);
  for (const w of WORKS) assert.ok(WAY_NODES[w.id], `no way leads to ${w.id}`);
  // The ways are folded too.
  for (const id of Object.keys(WAY_NODES)) {
    const p = fold(WAY_NODES[id]);
    assert.ok(Object.values(WAY_NODES).some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.05), `${id} has no twin`);
  }
});

test('the companies open in their camps, which the other may not enter', () => {
  for (const team of [0, 1]) {
    const seen = [];
    for (let i = 0; i < 10; i++) {
      const at = fieldStart(team, i);
      assert.ok(!arenaBlocked(FIELD, at.x, at.z, 0.45), `no room for fighter ${i}`);
      assert.ok(campClosed(1 - team, at.x, at.z) && !campClosed(team, at.x, at.z));
      for (const o of seen) assert.ok(Math.hypot(o.x - at.x, o.z - at.z) > 1.2, 'two fighters open on one spot');
      seen.push(at);
    }
    const gate = CAMPS[team].gate;
    assert.ok(!blocked(gate), 'the camp has no way out');
  }
  assert.equal(COMPANIES.length, 2);
  const inside = arenaInside(FIELD, FIELD_CENTRE.x + 500, FIELD_CENTRE.z - 3, 1);
  assert.deepEqual(inside, { x: FIELD_CENTRE.x + FIELD_HALF - 1, z: FIELD_CENTRE.z - 3 });
  assert.ok(!arenaCrosses(FIELD, ...world({ x: -60, z: -60 }), ...world({ x: -56, z: -56 })));
  assert.ok(FIELD.obstacles.every((o) => Number.isFinite(obstacleDistance(o, 0, 0))));
});

test('colours: a claim must fly its time, the owner can take it down, and sealed works cannot be claimed', () => {
  const mode = FIELD_MODES.battle;
  const works = freshWorks();
  const w = works[0];
  assert.equal(raiseColours(w, 0, 1000, mode), 'claimed');
  assert.equal(raiseColours(w, 0, 1500, mode), null, 'raised twice');
  assert.deepEqual(holdings(works), [0, 0]);
  assert.deepEqual(settleClaims(works, 1000 + mode.claimMs - 1, mode), []);
  assert.deepEqual(settleClaims(works, 1000 + mode.claimMs, mode).map((x) => x.id), ['kilns']);
  assert.deepEqual(holdings(works), [1, 0]);
  assert.equal(raiseColours(w, 0, 60_000, mode), null, 'raised over their own works');
  assert.equal(raiseColours(w, 1, 60_000, mode), 'claimed');
  assert.deepEqual(holdings(works), [0, 0], 'works under another company\'s colours still pay');
  assert.equal(raiseColours(w, 0, 61_000, mode), 'restored');
  assert.deepEqual(holdings(works), [1, 0]);
  // Nobody's works, claimed by one and then the other: the second claim starts its own count.
  const n = works[2];
  raiseColours(n, 0, 0, mode);
  assert.equal(raiseColours(n, 1, 30_000, mode), 'claimed');
  assert.deepEqual(settleClaims(works, 45_000, mode), []);
  assert.equal(settleClaims(works, 30_000 + mode.claimMs, mode)[0].owner, 1);
  // A Skirmish seals what is taken.
  const fast = FIELD_MODES.skirmish;
  const s = freshWorks()[0];
  raiseColours(s, 0, 0, fast);
  settleClaims([s], fast.claimMs, fast);
  assert.equal(raiseColours(s, 1, fast.claimMs + fast.sealMs - 1, fast), null);
  assert.equal(raiseColours(s, 1, fast.claimMs + fast.sealMs, fast), 'claimed');
  assert.ok(fast.raiseMs < mode.raiseMs && fast.goal < mode.goal && fast.size < mode.size);
});

test('gateglass comes in faster for every works held, and much faster for all five', () => {
  assert.equal(YIELD.length, 6);
  for (let i = 1; i < YIELD.length; i++) assert.ok(YIELD[i] - YIELD[i - 1] >= (i > 1 ? YIELD[i - 1] - YIELD[i - 2] : 1), `no gain at ${i}`);
  assert.ok(YIELD[5] >= YIELD[4] * 3);
  assert.equal(weatherOn(Date.UTC(2026, 11, 26, 12)), 'snow');
  assert.equal(weatherOn(Date.UTC(2026, 11, 25, 12)), 'clear');
  assert.ok(STANDARD_REACH > 2);
});

test('pay, standing, feats and titles', () => {
  const win = fieldPay({ mode: 'battle', won: true, deeds: { raised: 2, defended: 1, fells: 4 } });
  const loss = fieldPay({ mode: 'battle', won: false, deeds: {} });
  assert.ok(win.marks > loss.marks && loss.marks > 0 && win.renown > loss.renown && win.laurels === 0);
  assert.equal(fieldPay({ mode: 'skirmish', won: true }).laurels, 3);
  assert.equal(fieldPay({ mode: 'skirmish', won: true, drill: true }).laurels, 0);
  assert.ok(fieldPay({ mode: 'battle', won: true, drill: true }).marks < fieldPay({ mode: 'battle', won: true }).marks);
  assert.equal(fieldPay({ mode: 'battle', won: true, share: 0 }).marks, 0);
  assert.equal(standingOf(0).id, 'stranger');
  assert.equal(standingOf(6000).id, 'bannerkin');
  assert.equal(standingOf(6000).next, null);
  assert.equal(standingOf(500).next.id, 'trusted');

  const rec = normalizeFieldRecord({ marks: -4, renown: [1e9], feats: { nonsense: 5, firstcolours: 12 }, title: 'glasswarden' });
  assert.deepEqual(rec.renown, [9000, 0]);
  assert.equal(rec.marks, 0);
  assert.deepEqual(rec.feats, { firstcolours: 12 });
  assert.equal(rec.title, null, 'a title nobody earned was kept');
  const fresh = normalizeFieldRecord(null);
  const day = { mode: 'battle', won: true, drill: false, weather: 'snow', held: 5, raised: 4, defended: 3, fells: 10, surges: 2, behind: 450, margin: 600, ms: 400_000, falls: 0, share: 1 };
  const out = recordFieldDay(fresh, 1, day, 777);
  assert.deepEqual(out.feats.sort(), ['colourparty', 'firstcolours', 'fivefires', 'frombehind', 'holdtheline', 'longsnow', 'reaper', 'surgerider', 'unfallen'].sort());
  assert.equal(fresh.renown[1], out.pay.renown);
  assert.equal(fresh.renown[0], 0);
  assert.equal(fresh.wins, 1);
  assert.equal(recordFieldDay(fresh, 1, day, 800).feats.length, 0, 'a feat was earned twice');
  // A drill earns no feat of the day and counts for neither side of the record.
  const drilled = normalizeFieldRecord(null);
  assert.deepEqual(recordFieldDay(drilled, 0, { ...day, drill: true }, 1).feats, ['firstcolours']);
  assert.equal(drilled.wins + drilled.losses, 0);
  // The feat of feats.
  const all = normalizeFieldRecord(null);
  for (const id of ['firstcolours', 'fivefires', 'holdtheline', 'colourparty', 'frombehind', 'surgerider', 'longsnow', 'unfallen', 'reaper', 'veteran']) all.feats[id] = 1;
  const last = recordFieldDay(all, 0, { mode: 'skirmish', won: true, drill: false, ms: 200_000, raised: 0, defended: 0, fells: 0, surges: 0, behind: 0, falls: 1, held: 3, share: 1 }, 9);
  assert.deepEqual(last.feats, ['quickglass', 'master']);
  assert.ok(titleOpen(FIELD_TITLES.find((t) => t.id === 'glasswarden'), all.feats));
  assert.ok(!titleOpen(FIELD_TITLES.find((t) => t.id === 'twicesworn'), all.feats));
  assert.equal(new Set(ALL_FEATS.map((f) => f.id)).size, ALL_FEATS.length);
  for (const t of FIELD_TITLES) for (const id of t.feats || [t.feat]) assert.ok(ALL_FEATS.some((f) => f.id === id), `${t.id} asks for a feat that does not exist`);
});

test('what is called out agrees with the works it names: the Kilns are many, the Gate is one', async () => {
  const { eventCall } = await import('../src/systems/valeBattle.js');
  const call = (kind, work, team) => eventCall({ kind, work, team: 0, by: 'Edda' }, team);
  assert.deepEqual(call('taken', 'kilns', 0), { title: 'The Kilns are ours', line: 'We hold them now.' });
  assert.deepEqual(call('taken', 'gate', 1), { title: 'The Broken Gate is lost', line: 'The Cinderguard holds it now.' });
  assert.equal(call('claimed', 'saltpans', 0).title, 'Our colours are going up at the Saltpans');
  assert.equal(call('claimed', 'crag', 1).title, 'Beacon Crag is under claim');
  assert.equal(call('restored', 'kilns', 0).title, 'The Kilns hold');
  assert.equal(call('restored', 'delve', 1).title, 'Thrown off the Delve');
});
