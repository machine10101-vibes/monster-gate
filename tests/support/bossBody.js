import { after } from 'node:test';
import * as THREE from 'three';
import { glance } from '../../src/entities/beastMoves.js';
import { Monster } from '../../src/entities/monsters.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
export const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
export const box = (o) => new THREE.Box3().setFromObject(o, true);
/** Which way (x, y, z) of `o` points. */
export const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
/** How bright a light is that has a material of its own. */
export const bright = (mat) => Math.max(mat.color.r, mat.color.g, mat.color.b);

/**
 * A boss as World 1 drives it, for tests of its body: nothing round it but flat ground and a hunter nine metres off, and the clock runs with
 * the frames. `type`, its `skills`, how big a unit of its form is (`unit`) and its `kind`.
 */
export function bossBody(type, skills, unit, kind, DT = 1 / 60) {
  const real = Date.now;
  let clock = 1e9;
  Date.now = () => clock;
  after(() => { Date.now = real; });
  function boss(state = 'chase', { hp = 1, id = 'm1' } = {}) {
    const m = new Monster({
      scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
      shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
      player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
    }, type, 0, 0);
    Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, y: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
    m.hp = m.maxHp * hp;
    m.applyServerAnimState(state);
    return m;
  }
  /** `secs` of it, walking on at `speed` or turning at `spin`: `seen(m, seconds in)` after every frame. */
  function run(m, secs, { speed = 0, spin = 0, seen = () => {} } = {}) {
    for (let i = 0; i < Math.round(secs / DT); i++) {
      clock += DT * 1000;
      m.z += speed * DT;
      m.yaw += spin * DT;
      if (m.dead) m.deadAnim(DT);
      else {
        m.t += DT;
        m.animate(DT, 9);
      }
      m.obj.updateMatrixWorld(true);
      seen(m, (i + 1) * DT);
    }
    return m;
  }
  /** One of its attacks from its first moment until it is itself again: `seen(m, s)`, s seconds from the landing. World 1 takes it `lunge` metres on in the first of the strike. */
  function attack(name, seen, { rest = 1.2, lunge = 0, ...how } = {}) {
    const m = boss('chase', how);
    run(m, 0.9);
    let s = -skills[name].wind;
    for (const [state, secs] of [[`${name}wind`, skills[name].wind], [name, skills[name].strike], ['recover', 0.55], ['chase', rest]]) {
      m.stateN++;
      m.applyServerAnimState(state);
      const z0 = m.z;
      run(m, secs, { seen: (_, t) => {
        if (state === name && lunge) m.z = z0 + lunge * Math.min(1, t / (secs * 0.8));
        seen(m, (s += DT));
      } });
    }
    return m;
  }
  /** Runs it on to the next stretch in which the habit `n` is what it does, by the dice every screen throws; and through it: `seen(m, u)`. */
  function habit(m, n, seen) {
    const { every } = kind.beat;
    let from = every * Math.ceil((m.t + 0.01) / every);
    while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (kind.habits.length + 1)) !== n) from += every;
    run(m, from - m.t);
    run(m, every, { seen: (_, t) => seen(m, t / every) });
    return m;
  }
  /** It is struck dead, and that is what `secs` of it are: `seen(m, u)`. */
  function dies(m, secs, seen) {
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1], keepBody: true });
    return run(m, secs, { seen });
  }
  /** The point (x, y, z) of `o`, in its form's units, from where it stands. */
  const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(unit)).sub(m.obj.position);
  const low = (m, o) => box(o).min.y - m.obj.position.y;
  return { boss, run, attack, habit, dies, at, low };
}
