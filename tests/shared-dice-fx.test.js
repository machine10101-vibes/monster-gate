// Two screens, one world: the effects of a hunter, a skill, an enchantment, a monster's status and the lake's fish
// must come out the same on every screen that runs them, never rolled by each screen's own Math.random.
// Each "screen" here is an independent run of the same code with its own recorder, at the same World 1 time and with
// the same World 1 ids; the hunter's own screen knows the hunter by its own id, the other by the figure's netId.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RemoteHunter } from '../src/entities/remote.js';
import { playRemoteSkillFx, playRemoteSwingFx, remoteFxGame } from '../src/net/remoteFx.js';
import { castSkillVisual } from '../src/systems/skillcast.js';
import { meleeSwing, statusFx, tickProjectile, fireExplosion } from '../src/systems/skillfx.js';
import { tickEnchantAura } from '../src/systems/enchantFx.js';
import { ENCHANT_BY_ID } from '../src/data/enchanting.js';
import { FISH_JUMP_SLOT, fishJumpAt, updateGatherSites } from '../src/world/gatherSite.js';
import { levelUpFx } from '../src/systems/gatherFx.js';
import { SKILLS } from '../src/data/skills.js';

const T0 = 1_800_000_000_000;

/** Run fn on a fixed World 1 clock (Date.now): step(ms) moves it on, at(ms) sets it to ms after the start. */
function onClock(fn, start = T0) {
  const real = Date.now;
  let now = start;
  Date.now = () => now;
  try {
    const step = (ms) => {
      now += ms;
    };
    step.at = (ms) => {
      now = start + ms;
    };
    return fn(step);
  } finally {
    Date.now = real;
  }
}

/** Effects that write down every call; the steady ones they are handed (vfx.add) can be stepped. */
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

/** What was drawn, as text: functions and the effect handles left out, numbers to a millionth. */
const drawn = (calls) => JSON.stringify(calls, (k, v) => (typeof v === 'function' ? 'fn' : typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
/**
 * The particles drawn, whatever order a screen's frames gave them in: steady emitters on one screen may interleave
 * differently frame by frame, but each particle is the same particle.
 */
const particles = (calls) => calls.map((c) => drawn(c)).sort();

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

/** The hunter's own screen: the same figure, known by the hunter's own World 1 id rather than a netId. */
function ownScreen(id = 'wv:bea') {
  const s = screen(id);
  const g = remoteFxGame(s.game, s.remote);
  g.player.netId = undefined;
  g.player.game = { worldView: { localPlayerId: () => id } };
  return { ...s, g };
}

test('a skill cast throws the same sparks, pillars and motes on the caster\'s screen and on a watcher\'s', () => {
  const skills = ['icenova', 'earthquake', 'thunderclap', 'flamewave', 'glacier', 'bloodstorm', 'warcry'];
  for (const id of skills) {
    const cls = SKILLS[id].classId;
    const own = onClock((step) => {
      const s = ownScreen();
      s.remote.look = { ...s.remote.look, cls };
      s.g.player.sync();
      s.g.player.fxSeq = 7;
      castSkillVisual(s.g, id);
      for (let i = 0; i < 40; i++) {
        step(1000 / 60);
        s.rec.step(1 / 60);
      }
      return s.rec.calls;
    });
    const seen = onClock((step) => {
      const s = screen();
      s.remote.look = { ...s.remote.look, cls };
      assert.ok(playRemoteSkillFx(s.game, s.remote, id, 7));
      for (let i = 0; i < 40; i++) {
        step(1000 / 60);
        s.rec.step(1 / 60);
      }
      return s.rec.calls;
    });
    assert.ok(own.length > 10, `${id} draws`);
    assert.equal(drawn(seen), drawn(own), `${id}: the watcher sees exactly what the caster sees`);
  }
  // The next cast is a fresh roll, told with its own number.
  const roll = (n) => onClock(() => {
    const s = screen();
    playRemoteSkillFx(s.game, s.remote, 'icenova', n);
    return drawn(s.rec.calls);
  });
  assert.notEqual(roll(7), roll(8));
});

test('a swing throws the same sparks off the blade on both screens, by its swing number', () => {
  const it = { kind: 'melee', held: 'blade', style: 'swordshield', reach: 2.4, arc: 2, dur: 0.4 };
  const own = onClock(() => {
    const s = ownScreen();
    s.g.player.sync();
    s.g.player.attackId = 12;
    meleeSwing(s.g, s.g.player, it, 2, 2.88);
    return drawn(s.rec.calls);
  });
  const seen = onClock(() => {
    const s = screen();
    s.remote.swingN = 12;
    playRemoteSwingFx(s.game, s.remote, it, 2, null);
    return drawn(s.rec.calls.filter(([o, k]) => !(o === 'fx' && k === 'shockwave')));
  });
  assert.ok(own.length > 100);
  assert.equal(seen, own);
});

test('a burning, poisoned, slowed monster smokes the same on a fast screen and a slow one', () => {
  const run = (fps) => onClock((step) => {
    const rec = recorder();
    const game = { vfx: rec.vfx, fx: rec.fx };
    const mon = { serverId: 'field_slime_3', x: 4, y: 0, z: 9, radius: 0.6, burnT: 5, poisonT: 5, slowT: 5, dead: false };
    for (let f = 0; f <= 2 * fps; f++) {
      step.at((f * 1000) / fps);
      statusFx(game, mon, 1 / fps);
    }
    return rec.calls;
  });
  const fast = run(144);
  const slow = run(30);
  assert.ok(fast.length > 60, `the statuses smoke (${fast.length})`);
  assert.deepEqual(particles(slow), particles(fast));
});

test('an enchanted hunter\'s aura is the same motes on their own screen and on another\'s', () => {
  const ench = { weapon: null, armor: [ENCHANT_BY_ID.regeneration, ENCHANT_BY_ID.thorns] };
  const run = (who, fps) => onClock((step) => {
    const rec = recorder();
    const player = { pos: new THREE.Vector3(5, 0, 7), dead: false, ...who };
    const game = { player, vfx: rec.vfx, fx: rec.fx };
    const state = {};
    for (let f = 0; f <= 2 * fps; f++) {
      step.at((f * 1000) / fps);
      tickEnchantAura(game, 1 / fps, ench, state);
    }
    return rec.calls;
  });
  const own = run({ game: { worldView: { localPlayerId: () => '42' } } }, 60);
  const seen = run({ netId: '42' }, 45);
  assert.ok(own.length > 10, `the aura is drawn (${own.length})`);
  assert.deepEqual(particles(seen), particles(own));
  assert.notDeepEqual(particles(run({ netId: '43' }, 60)), particles(own), 'another hunter\'s aura is their own');
});

test('a spell in flight trails the same sparks and smoke on two screens', () => {
  const run = (fps) => onClock((step) => {
    const rec = recorder();
    const game = { vfx: rec.vfx, fx: rec.fx };
    const p = { skill: 'fireball', kind: 'bolt', vx: 10, vz: 0, age: 0, mesh: { position: new THREE.Vector3(0, 1, 0) }, fxStyle: { rate: 40, sparks: [1, 2, 3], smoke: true, zap: true } };
    for (let f = 0; f <= fps; f++) {
      step.at((f * 1000) / fps);
      tickProjectile(game, p, 1 / fps);
    }
    return rec.calls.filter(([, k]) => k !== 'glowNow' && k !== 'flash');
  });
  const a = run(120);
  assert.ok(a.length > 30);
  // Relative to the spell: the same sparks leave it at the same moments (it is at the same place at the same time).
  assert.deepEqual(particles(run(40)), particles(a));
});

test('a blast at a spot is the same blast on every screen', () => {
  const run = () => {
    const rec = recorder();
    fireExplosion({ vfx: rec.vfx, fx: rec.fx, world: { heightAt: () => 0 } }, 3.2, 1, -8.6, 2.2);
    return drawn(rec.calls);
  };
  assert.equal(run(), run());
});

test('a chilled hunter\'s frost rises the same on their own screen and on another\'s', () => {
  const run = (own, fps) => onClock((step) => {
    const s = screen('wv:ann');
    const b = s.remote.body;
    if (own) {
      b.netId = undefined;
      b.game.worldView = { localPlayerId: () => 'wv:ann' };
    }
    s.rec.calls.length = 0;
    for (let f = 0; f <= 2 * fps; f++) {
      step.at((f * 1000) / fps);
      b.chillFx();
    }
    return s.rec.calls;
  });
  const own = run(true, 60);
  assert.ok(own.length > 15);
  assert.deepEqual(particles(run(false, 25)), particles(own));
});

test('a level-up sparkles in the same places on every screen', () => {
  const real = globalThis.setTimeout;
  const later = [];
  globalThis.setTimeout = (fn) => later.push(fn);
  try {
    const run = () => {
      const rec = recorder();
      levelUpFx({ fx: rec.fx, vfx: rec.vfx }, { x: 3, y: 0, z: 4 }, 0x44ff88);
      while (later.length) later.shift()();
      return drawn(rec.calls);
    };
    assert.equal(run(), run());
  } finally {
    globalThis.setTimeout = real;
  }
});

/** A lake with two fishing spots as World 1 builds it, for one screen. */
function lake() {
  const group = new THREE.Group();
  const jumpers = {};
  for (const id of ['trout', 'shrimp', 'salmon']) {
    jumpers[id] = new THREE.Object3D();
    jumpers[id].visible = false;
    group.add(jumpers[id]);
  }
  const spot = (id, x, z, catches) => ({ id, serverId: `fish_lake_${id}`, kind: 'rod', site: 'lake', x, z, y: 0, catches, jump: null, run: 0.9, from: 0 });
  // Two spots sharing a catch: each must have its own leaping fish.
  return { group, jumpers, fishSpots: [spot('a', 50, 100, ['trout']), spot('b', 54, 102, ['trout', 'salmon', 'shrimp'])] };
}

test('the lake\'s fish leap at the same world moments, the same way, on every screen', () => {
  const span = 40;
  const sample = (fps, from = 0) => onClock((step) => {
    const world = lake();
    const rec = recorder();
    const game = { player: { pos: new THREE.Vector3(52, 0, 101) }, fx: rec.fx };
    const seen = [];
    const frames = Math.round(span * fps);
    for (let f = 0; f <= frames; f++) {
      step.at((f * 1000) / fps);
      const T = Date.now() / 1000;
      if (f / fps >= from) updateGatherSites(world, 1 / fps, f / fps, game, T);
      // Compare on the tenths of a second both frame rates land on.
      if (Math.abs(f / fps * 10 - Math.round(f / fps * 10)) < 1e-6 && f / fps >= from) {
        const t = Math.round(f / fps * 10) / 10;
        for (const s of world.fishSpots) {
          const m = s.jump?.model;
          seen.push([t, s.id, m && m.visible ? [m.position.x, m.position.y, m.position.z, m.rotation.y].map((v) => Math.round(v * 1e3) / 1e3) : null]);
        }
      }
    }
    return { seen, splashes: rec.calls.filter(([, k]) => k === 'ring').map(([, , a]) => a) };
  });
  const a = sample(60);
  const b = sample(20);
  const leaps = a.seen.filter(([, , m]) => m).length;
  assert.ok(leaps > 20, `fish leap within ${span} s (${leaps} samples in the air)`);
  assert.deepEqual(b.seen, a.seen, 'the same fish in the same place at the same moment');
  assert.deepEqual(b.splashes, a.splashes, 'the same splashes where they land');
  assert.ok(a.splashes.length >= 2 * Math.floor(span / FISH_JUMP_SLOT) - 2, 'both spots leap about once a slot');
  // A hunter who walks up later sees the very same leaps from then on.
  const late = sample(30, 17);
  assert.deepEqual(late.seen, a.seen.filter(([t]) => t >= 17));
  // Both spots catch trout: each leaps its own copy, so both can be in the air at once on every screen.
  const w = lake();
  const both = onClock(() => {
    for (let T = T0 / 1000; T < T0 / 1000 + 400; T += 0.05) {
      const ja = fishJumpAt(w.fishSpots[0], T);
      const jb = fishJumpAt(w.fishSpots[1], T);
      if (ja && jb && ja.id === jb.id) return true;
    }
    return false;
  });
  if (both) {
    const rec = recorder();
    const game = { player: { pos: new THREE.Vector3(52, 0, 101) }, fx: rec.fx };
    for (let T = T0 / 1000; T < T0 / 1000 + 400; T += 0.05) {
      updateGatherSites(w, 0.05, 0, game, T);
      const up = w.fishSpots.filter((s) => s.jump?.model.visible);
      if (up.length === 2) {
        assert.notEqual(up[0].jump.model, up[1].jump.model);
        break;
      }
    }
  }
});
