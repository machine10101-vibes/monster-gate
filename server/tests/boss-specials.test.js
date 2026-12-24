import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsterView } from '../protocol.js';
import { createMonsters } from '../content.js';
import { BOSS_SPECIALS, SPECIAL_COOLDOWN, inMark, specialIn, specialWind } from '../../src/data/bossSpecials.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** Every instance boss's signature attack on World 1 (src/data/bossSpecials.js, tickBossSpecial in server/world.js). */

const TICK = 50;
const bossOf = (type) => createMonsters().find((m) => m.type === type && !m.passive);

async function fight(t, type, { dist = null, names = ['ann'] } = {}) {
  const sp = BOSS_SPECIALS[type];
  const boss = bossOf(type);
  let clock = 1_000_000;
  const srv = await startWorld({ monsters: [boss], now: () => clock, specialRandom: () => 0 });
  const sockets = [];
  const hunters = [];
  t.after(async () => { for (const ws of sockets) ws.close(); await srv.close(); });
  for (const name of names) {
    const ws = await open(srv.url);
    sockets.push(ws);
    const you = await hello(ws, name, { name });
    hunters.push(srv.world.players.get(you.you.id));
  }
  const away = dist ?? Math.min(sp.range[1] - 1, Math.max(sp.range[0] + 1, 6));
  const place = (h, x, z) => Object.assign(h, { x, z, y: boss.y, hp: 1e6, maxHp: 1e6, zone: boss.zone || h.zone, realm: boss.realm || h.realm, gone: false });
  for (const h of hunters) place(h, boss.x, boss.z + away);
  const step = () => {
    clock += TICK;
    srv.world.tickUncontrolledMonsters(clock);
  };
  const until = (state, secs) => {
    for (let i = 0; i < (secs * 1000) / TICK; i++) {
      if (boss.state === state) return true;
      step();
    }
    return boss.state === state;
  };
  return { sp, boss, hunters, srv, step, until, place, away, now: () => clock };
}

/** The hunter keeps by the boss until it begins its signature attack. */
function lure(f) {
  const { boss, hunters, sp } = f;
  for (let i = 0; i < 60_000 / TICK; i++) {
    if (boss.state === `${sp.name}wind`) return;
    // Each time it walks, the hunter stands off from it again.
    // Now on one side of it, now on the other, so the chase stays about its home.
    const side = boss.z > (boss.homeZ ?? 0) ? -1 : 1;
    if (boss.state === 'chase' || boss.state === 'idle') for (const h of hunters) f.place(h, boss.homeX ?? boss.x, boss.z + side * f.away);
    f.step();
  }
  assert.fail(`${boss.type} never used ${sp.name} (state ${boss.state})`);
}

for (const type of Object.keys(BOSS_SPECIALS)) {
  test(`${type}: ${BOSS_SPECIALS[type].title} winds up, lands on whoever stands in it once, and every screen is told where`, async (t) => {
    const f = await fight(t, type);
    const { sp, boss, hunters: [hunter] } = f;
    const began = f.now();
    lure(f);
    assert.ok(f.now() - began >= SPECIAL_COOLDOWN.first[0] * 1000 - TICK, 'not in the first moments of a fight');
    const view = monsterView(boss);
    assert.equal(view.state, `${sp.name}wind`);
    assert.equal(view.sp.length, 6);
    assert.ok(view.sp.every(Number.isFinite));
    const [x, z, yaw, ax, az] = view.sp;
    const marks = sp.marks({ x, z, yaw, ax, az });
    // Stand on the last mark to land, where no other reaches if there is such a spot.
    const last = marks.reduce((a, b) => (b.at > a.at ? b : a));
    const spot = middle(last);
    assert.ok(inMark(last, ...spot));
    f.place(hunter, ...spot);
    const woundAt = f.now();
    assert.ok(f.until(sp.name, 3), 'it strikes');
    assert.ok(Math.abs(f.now() - woundAt - specialWind(sp, false) * 1000) <= TICK * 2, 'after the windup every screen shows');
    const struckAt = f.now();
    // A mark that lands with the strike itself has landed already.
    let hits = hunter.hp < 1e6 ? 1 : 0;
    let hp = hunter.hp;
    const due = marks.filter((k) => inMark(k, ...spot)).reduce((a, b) => (b.at < a.at ? b : a)).at;
    let hitAt = hits ? 0 : null;
    while (boss.state === sp.name) {
      f.step();
      if (hunter.hp < hp) {
        hits++;
        hitAt = (f.now() - struckAt) / 1000;
        hp = hunter.hp;
      }
      // Knocked back or not, the hunter stays on the mark.
      Object.assign(hunter, { x: spot[0], z: spot[1] });
    }
    assert.equal(hits, 1, 'one attack hurts a hunter once');
    assert.ok(Math.abs(hitAt - due) <= (TICK * 1.5) / 1000, `as the mark lands (${hitAt} for ${due})`);
    assert.equal(boss.state, 'recover');
    assert.ok(Math.abs((f.now() - struckAt) / 1000 - sp.strike) <= (TICK * 1.5) / 1000);
    assert.equal(monsterView(boss).sp, undefined, 'and it is over');
    const home = [boss.homeX ?? boss.x, boss.homeZ ?? boss.z];
    assert.ok(Math.hypot(boss.x - home[0], boss.z - home[1]) < 34, 'still in its own ring');
  });
}

/** A spot in the middle of a mark. */
function middle(k) {
  if (k.shape === 'line') return [k.x + Math.sin(k.yaw) * k.l * 0.5, k.z + Math.cos(k.yaw) * k.l * 0.5];
  if (k.shape === 'cone' || k.r0) {
    const r = (k.r0 + k.r) / 2;
    return [k.x + Math.sin(k.yaw || 0) * r, k.z + Math.cos(k.yaw || 0) * r];
  }
  return [k.x, k.z];
}

test('a hunter who steps off the marks is not touched, and one who stays is', async (t) => {
  const f = await fight(t, 'yetiking', { names: ['ann', 'bea'] });
  const { sp, boss, hunters: [ann, bea] } = f;
  lure(f);
  const [x, z, yaw] = monsterView(boss).sp;
  // Ann goes round behind him; Bea stands before him.
  f.place(ann, x - Math.sin(yaw) * 6, z - Math.cos(yaw) * 6);
  f.place(bea, x + Math.sin(yaw) * 5, z + Math.cos(yaw) * 5);
  f.until(sp.name, 3);
  while (boss.state === sp.name) f.step();
  assert.equal(ann.hp, 1e6);
  assert.ok(bea.hp < 1e6);
});

test('a stun breaks it off, and nothing lands', async (t) => {
  const f = await fight(t, 'grimthresh');
  const { sp, boss, hunters: [hunter] } = f;
  lure(f);
  boss.stunUntil = f.now() + 1500;
  f.step();
  assert.equal(boss.state, 'recover');
  assert.equal(specialIn(boss.type, boss.state), null);
  const before = hunter.hp;
  for (let i = 0; i < 1500 / TICK - 2; i++) f.step();
  assert.equal(hunter.hp, before);
  assert.notEqual(boss.state, sp.name);
});

test('enraged it winds up faster and comes round sooner', async (t) => {
  const f = await fight(t, 'magmalord');
  const { sp, boss } = f;
  boss.hp = Math.floor(boss.maxHp * 0.4);
  lure(f);
  const at = f.now();
  f.until(sp.name, 3);
  assert.ok(Math.abs(f.now() - at - specialWind(sp, true) * 1000) <= TICK * 2);
  assert.ok(specialWind(sp, true) < sp.wind);
});
