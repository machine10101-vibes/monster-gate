import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FX } from '../../src/engine/fx.js';
import { Monster } from '../../src/entities/monsters.js';
import { syncWorldClock } from '../../src/world/worldClock.js';

const quiet = () => new Proxy({}, { get: () => () => {} });
/** What an effect was asked for, to compare: a body is a body, whichever screen built it. */
const plain = (v) => {
  if (typeof v === 'number') return Math.round(v * 1000) / 1000;
  if (typeof v === 'function') return 'function';
  if (!v || typeof v !== 'object') return v ?? null;
  if (v.isObject3D) return 'model';
  if (Array.isArray(v)) return v.map(plain);
  return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, plain(x)]));
};

/**
 * One hunter's screen with one monster on it, driven as World 1 drives it, for tests: `tell` says what the server says,
 * `frame` draws a frame at a moment of World 1's clock, `log` is every effect asked for, in order. `seed` is this
 * screen's own Math.random, which must not show.
 */
export function screen(type, seed) {
  const log = [];
  const actors = [];
  const fx = Object.assign(Object.create(FX.prototype), { particles: [] });
  fx.telegraph = () => ({ mesh: new THREE.Object3D(), active: true });
  fx.cancelTelegraph = () => {};
  const vfx = new Proxy({}, {
    get: (_, k) => {
      if (k === 'n') return (n) => n;
      if (k === 'add') return (a) => { a.t = 0; actors.push(a); return a; };
      if (k === 'trail') return () => ({ add() {}, end() {} });
      return (...a) => { log.push([k, plain(a)]); };
    },
  });
  fx.vfx = vfx;
  const game = {
    scene: new THREE.Scene(), fx, vfx, audio: quiet(), hud: quiet(), screenOf: () => [0, 0, false], shake() {}, punch() {}, slowmo() {}, hitstop() {}, onMonsterKilled() {}, strikeMonster() {},
    world: { heightAt: () => 0, groundAt: () => 0, waterAt: () => null, realm: 'over', playable: () => true, zoneAt: () => 0, onDock: () => false, resolve() {} },
    player: { pos: { x: 0, y: 0, z: 8 }, dead: false }, mmo: { entities: { monsters: [] } }, time: 0,
  };
  fx.scene = game.scene;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const at = (T, fn) => {
    const [now, random] = [Date.now, Math.random];
    Date.now = () => T * 1000;
    // Where World 1 has it is smoothed by the time since the last frame: this screen's, not the computer's.
    Object.defineProperty(performance, 'now', { value: () => T * 1000, configurable: true, writable: true });
    Math.random = rnd;
    try {
      return fn();
    } finally {
      [Date.now, Math.random] = [now, random];
      delete performance.now;
    }
  };
  // This screen's clock is World 1's.
  at(5000, () => syncWorldClock(5000_000, 5000_000, 5000_000));
  const m = at(5000, () => new Monster(game, type, 0, 0));
  Object.assign(m, { serverId: `boss_${type}`, serverAuthoritative: true });
  m.spawnT = 0;
  const row = { id: m.serverId, type, x: 0, y: 0, z: 0, yaw: 0, hp: m.maxHp, maxHp: m.maxHp, state: 'idle', sq: 1, sa: 5000_000 };
  game.mmo.entities.monsters = [row];
  return {
    game, m, log, row,
    tell(T, more) {
      Object.assign(row, { sq: row.sq + 1, sa: Math.round(T * 1000) }, more);
      at(T, () => m.applyServerState({ ...row }));
    },
    frame(T, dt = 1 / 60) {
      at(T, () => {
        m.update(dt);
        for (const a of [...actors]) {
          a.t += dt;
          if (a.update(dt, a) === false) {
            a.dispose?.();
            actors.splice(actors.indexOf(a), 1);
          }
        }
      });
    },
    actors,
    marks: () => game.scene.children.filter((o) => o.userData.busy && o.visible).length,
  };
}

export const joints = (m) => {
  const out = [];
  m.obj.traverse((o) => {
    out.push(o.rotation.x, o.rotation.y, o.rotation.z, o.position.x, o.position.y, o.position.z);
    // Feathers, each laid where it is.
    if (o.isInstancedMesh) out.push(...o.instanceMatrix.array);
  });
  return out;
};

/** Two screens' effects are the same; what comes off a moving hand may differ by the width of a finger, as its sway does. */
export function near(a, b, what) {
  if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) <= 0.12, `${what}: ${a} and ${b}`);
  if (a && typeof a === 'object') {
    assert.deepEqual(Object.keys(a), Object.keys(b || {}), what);
    for (const k of Object.keys(a)) near(a[k], b[k], `${what}.${k}`);
    return;
  }
  assert.equal(a, b, what);
}
