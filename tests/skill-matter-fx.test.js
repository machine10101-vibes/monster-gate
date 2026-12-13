// The matter of a hunter's skills: the dust a blow throws, the earth and ice it breaks off, the smoke off fire, the
// mist off frost and the gas off poison. Like every effect it must come out the same on every screen (World 1 dice,
// never a screen's own Math.random), and no class skill may throw while drawing it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { playRemoteSkillFx, remoteFxGame } from '../src/net/remoteFx.js';
import { castSkillVisual } from '../src/systems/skillcast.js';
import { initProjectile, tickProjectile, endProjectile } from '../src/systems/skillfx.js';
import { VFX } from '../src/engine/vfx.js';
import { SKILLS } from '../src/data/skills.js';

const T0 = 1_800_000_000_000;

function onClock(fn, start = T0) {
  const real = Date.now;
  let now = start;
  Date.now = () => now;
  try {
    return fn((ms) => {
      now += ms;
    });
  } finally {
    Date.now = real;
  }
}

/** Effects that write down every call; the steady ones they are handed (vfx.add) are stepped. */
function recorder() {
  const calls = [];
  const live = [];
  const make = (name) => new Proxy({ density: 1 }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'n') return (x) => Math.round(x);
      if (typeof key !== 'string') return undefined;
      return (...args) => {
        if (key === 'add') {
          const e = args[0];
          e.t = 0;
          live.push(e);
          return e;
        }
        calls.push([name, key, args]);
        return { dead: false, t: 0, add() {}, end() {} };
      };
    },
  });
  const step = (dt) => {
    for (const e of [...live]) {
      if (e.gone) continue;
      e.t += dt;
      if (e.update(dt, e) === false) e.gone = true;
    }
  };
  return { calls, vfx: make('vfx'), fx: make('fx'), step };
}

const drawn = (calls) => JSON.stringify(calls, (k, v) => (typeof v === 'function' ? 'fn' : typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));

function screen(id = 'wv:bea') {
  const rec = recorder();
  const game = {
    scene: new THREE.Scene(),
    monsters: [],
    time: 0,
    vfx: rec.vfx,
    fx: rec.fx,
    world: { heightAt: () => 0 },
    projectiles: [],
    spawnProjectile(o) { this.projectiles.push(o); },
    screenOf: () => [0, 0, true],
  };
  const remote = new RemoteHunter(game, id, 'Bea');
  remote.driven = true;
  remote.setAppearance({ held: 'blade', sheath: 'blade', armor: {}, look: { skin: 1, hair: 1, style: 0, tunic: 0, cls: 'warrior' } });
  remote.present({ x: 10, y: 0, z: 10, yaw: 0.4, move: 0, anim: 0, hp: 20, act: { s: 'idle', t: 0, d: 0, c: 0, hk: 'blade' } });
  remote.update(1 / 60);
  rec.calls.length = 0;
  return { game, remote, rec };
}

/** Cast a skill on the hunter's own screen, unguarded, so an effect that throws fails the test. */
function castOwn(id) {
  return onClock((step) => {
    const s = screen();
    s.remote.look = { ...s.remote.look, cls: SKILLS[id].classId };
    const g = remoteFxGame(s.game, s.remote);
    g.player.netId = undefined;
    g.player.game = { worldView: { localPlayerId: () => 'wv:bea' } };
    g.player.sync();
    g.player.fxSeq = 3;
    castSkillVisual(g, id);
    for (let i = 0; i < 150; i++) {
      step(1000 / 60);
      s.rec.step(1 / 60);
    }
    return s.rec.calls;
  });
}

function castSeen(id) {
  return onClock((step) => {
    const s = screen();
    s.remote.look = { ...s.remote.look, cls: SKILLS[id].classId };
    playRemoteSkillFx(s.game, s.remote, id, 3);
    for (let i = 0; i < 150; i++) {
      step(1000 / 60);
      s.rec.step(1 / 60);
    }
    return s.rec.calls;
  });
}

const MATTER = new Set(['plume', 'debris', 'puff']);

test('every class skill draws without throwing, its dust, chunks, smoke and mist the same on caster and watcher', () => {
  const ids = Object.keys(SKILLS).filter((id) => ['warrior', 'ranger', 'mage', 'paladin'].includes(SKILLS[id].classId));
  assert.ok(ids.length > 30, 'the four classes have their skills');
  let withMatter = 0;
  for (const id of ids) {
    const own = castOwn(id);
    const seen = castSeen(id);
    assert.equal(drawn(seen), drawn(own), `${id}: the watcher sees exactly what the caster sees`);
    if (own.some(([, k]) => MATTER.has(k))) withMatter++;
  }
  // Most skills now throw real matter about, not light alone.
  assert.ok(withMatter >= 25, `skills with dust, debris, smoke, mist or gas: ${withMatter}`);
});

test('the heavy blows throw earth, frost pours mist and fire smokes', () => {
  for (const [id, color] of [['earthquake', 0x6e5a42], ['execute', 0x6e5a42], ['thunderclap', 0x6e5a42], ['meteor', 0x2a1e16]]) {
    if (!SKILLS[id]) continue;
    const calls = castOwn(id);
    const chunks = calls.filter(([, k, a]) => k === 'debris' && [].concat(a[3].color)[0] === color);
    assert.ok(chunks.length > 0, `${id} throws chunks`);
  }
  // The nova's ice spikes break into shards as they fall (their onShatter); the nova itself pours cold mist.
  assert.ok(castOwn('icenova').some(([, k, a]) => k === 'plume' && [].concat(a[3].color)[0] === 0xf2fbff), 'icenova pours mist');
  const fire = castOwn('flamewave');
  assert.ok(fire.some(([, k, a]) => k === 'plume' && a[3].hot > 0), 'fire throws hot smoke');
});

test('a projectile hit throws the same matter on two screens, and a fire bolt leaves a wake of smoke', () => {
  const kinds = ['fireball', 'frostbolt', 'iceboulder', 'spark', 'gloom', 'plaguearrow', 'hammerofwrath', 'stone', 'mudspit', 'lavabolt', 'arrow'];
  const run = () => onClock((step) => {
    const rec = recorder();
    const game = { vfx: rec.vfx, fx: rec.fx, world: { heightAt: () => 0 }, sky: { night: 0 } };
    for (const kind of kinds) {
      const p = { kind, skill: kind, id: `p:${kind}`, mesh: new THREE.Object3D(), vx: 9, vy: 0, vz: 3, age: 0 };
      p.mesh.position.set(5, 1, 7);
      initProjectile(game, p);
      for (let i = 0; i < 30; i++) {
        step(1000 / 60);
        p.age += 1 / 60;
        p.mesh.position.x += p.vx / 60;
        tickProjectile(game, p, 1 / 60);
      }
      endProjectile(game, p, true);
    }
    return rec.calls;
  });
  const a = run();
  const b = run();
  assert.equal(drawn(a), drawn(b));
  assert.ok(a.some(([, k, args]) => k === 'puff' && args[9]?.hot > 0), 'a fireball trails lit smoke');
  assert.ok(a.some(([, k]) => k === 'debris'), 'some hits throw chunks');
});

/** The VFX's own matter, run on a bare object: no canvas or GPU needed. */
function bareVfx() {
  const v = Object.create(VFX.prototype);
  Object.assign(v, { puffs: [], chunks: [], c: new THREE.Color(), density: 1, game: { world: { heightAt: () => 0 } } });
  v.n = (x) => Math.round(x * v.density);
  return v;
}

test('a plume and a burst of debris are fixed by their spot: the same on every screen, whatever ran before', () => {
  const a = bareVfx();
  const b = bareVfx();
  // Screen b has drawn other matter first: its spot's dice must not care.
  b.plume(1, 0, 1, { count: 5 });
  b.debris(-3, 0, 2, { count: 4 });
  b.puffs.length = 0;
  b.chunks.length = 0;
  for (const v of [a, b]) {
    v.plume(12, 0.2, -4, { color: [0xc2b294, 0xa89878], count: 9, ring: true, out: 3 });
    v.debris(12, 0.2, -4, { color: [0x6e5a42, 0x7a6248], count: 7, speed: 5, dir: { x: 1, z: 0 } });
  }
  assert.equal(drawn(a.puffs), drawn(b.puffs));
  assert.equal(drawn(a.chunks), drawn(b.chunks));
  assert.equal(a.puffs.length, 9);
  assert.equal(a.chunks.length, 7);
  // Thrown that way: the chunks fly mostly along +x.
  assert.ok(a.chunks.every((c) => c.vx > 0));
  // A different spot is a different billow.
  const c = bareVfx();
  c.plume(13, 0.2, -4, { color: [0xc2b294, 0xa89878], count: 9, ring: true, out: 3 });
  assert.notEqual(drawn(c.puffs), drawn(a.puffs));
  // Every number is finite: nothing NaN reaches the GPU.
  for (const p of [...a.puffs, ...a.chunks]) for (const val of Object.values(p)) if (typeof val === 'number') assert.ok(Number.isFinite(val) || val === -Infinity);
});
