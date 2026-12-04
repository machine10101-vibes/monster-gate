// What another hunter's attacks and skills look like on this screen.
//
// A remote hunter's blows are settled by their own client and the world server, so everything here is looks only.
// Rather than keep a second, thinner copy of every effect, the real skill and swing code runs against a stand-in
// game: it shares the scene, effects and terrain, but its player is the remote hunter, its monsters cannot be
// touched, and anything that would hurt, heal, cost, shake the camera, make a sound or talk to the server does nothing.
import * as THREE from 'three';
import { GEAR } from '../data/catalog.js';
import { castSkillVisual, clearSkillWorld, updateSkillWorld } from '../systems/skillcast.js';
import { meleeSwing } from '../systems/skillfx.js';

const NOOP = () => {};
/** Stands in for the HUD and the audio: every call is accepted and ignored. */
const QUIET = new Proxy({}, { get: () => NOOP });

const BY_HELD = new Map();
for (const g of GEAR) if (g.type === 'weapon' && g.item && g.held && !BY_HELD.has(g.held)) BY_HELD.set(g.held, g.item);

/** The weapon another hunter holds, found by its in-hand model. Unknown models get a plain weapon of the right family. */
export function remoteWeapon(kind) {
  const k = String(kind || 'blade');
  let it = BY_HELD.get(k);
  if (!it) {
    const crossbow = /crossbow|gun/.test(k);
    const bow = !crossbow && /bow/.test(k);
    const focus = /wand|staff|tome/.test(k);
    it = crossbow || bow || focus
      ? { kind: 'ranged', held: k, style: crossbow ? 'crossbow' : bow ? 'bow' : /staff/.test(k) ? 'staff' : 'wand', proj: focus ? 'bolt' : null, dur: 0.5 }
      : { kind: 'melee', held: k, style: /dual|claws/.test(k) ? 'dual' : 'swordshield', reach: 2.4, arc: 2, dur: 0.4 };
    BY_HELD.set(k, it);
  }
  return it;
}

const GHOSTS = new WeakMap();
/** A monster the stand-in game may look at but never change. */
function ghostMonster(mon) {
  let g = GHOSTS.get(mon);
  if (!g) {
    g = Object.create(mon);
    g.afflict = NOOP;
    GHOSTS.set(mon, g);
  }
  return g;
}

function progressStub(remote) {
  return new Proxy({}, {
    get(_, key) {
      if (key === 'classId') return remote.look?.cls || 'warrior';
      if (key === 'data' || key === 'activePet') return undefined;
      if (key === 'drawArrow') return () => true;
      if (key === 'skillPoints') return () => ({ spent: 0, total: 0 });
      return () => false;
    },
  });
}

/** The stand-in game of one remote hunter, made the first time they do something worth showing. */
export function remoteFxGame(game, remote) {
  if (remote.fxGame) return remote.fxGame;
  const actor = {
    remote: true,
    pos: new THREE.Vector3(),
    facing: new THREE.Vector3(0, 0, 1),
    leapDir: new THREE.Vector3(),
    cds: {},
    hp: 100, maxHp: 100, fury: 0, mana: 0, stamina: 0, maxStamina: 100,
    castDur: 0.5,
    state: 'idle',
    attackStep: null,
    get yaw() { return remote.yaw; },
    get model() { return remote.model; },
    get obj() { return remote.obj; },
    get dead() { return !!remote.dead; },
    playCast(_kind, dur) { this.castDur = remote.castDur || dur || 0.4; },
    heal: NOOP,
    spend: NOOP,
    moveBy: NOOP,
    sync() {
      this.pos.set(remote.x, remote.y, remote.z);
      this.facing.set(Math.sin(remote.yaw), 0, Math.cos(remote.yaw));
    },
  };
  const g = Object.create(game);
  Object.defineProperties(g, {
    player: { value: actor },
    monsters: { get: () => (game.monsters || []).map(ghostMonster) },
    progress: { value: progressStub(remote) },
    hud: { value: QUIET },
    audio: { value: QUIET },
    mmo: { value: null },
    items: { value: null },
    sel: { value: null },
    targeting: { value: null },
    skillState: { value: undefined, writable: true },
    shake: { value: NOOP },
    punch: { value: NOOP },
    hitstop: { value: NOOP },
    strikeMonster: { value: NOOP },
    spawnProjectile: { value: (o) => game.spawnProjectile({ ...o, owner: 'remote', cosmetic: true, dmg: 0, homing: 0 }) },
  });
  remote.fxGame = g;
  return g;
}

/** Take away everything a remote hunter's effects left in the world (pet, clouds, arcs). */
export function dropRemoteFx(remote) {
  const g = remote.fxGame;
  if (!g) return;
  remote.fxGame = null;
  try {
    clearSkillWorld(g);
  } catch {
    /* nothing left to clear */
  }
}

function guard(remote, what, fn) {
  try {
    return fn();
  } catch (err) {
    // A looks-only effect must never break the frame: drop this hunter's effects and carry on.
    if (!remote.fxWarned) {
      remote.fxWarned = true;
      console.warn(`[remote fx] ${what} failed`, err);
    }
    dropRemoteFx(remote);
    return false;
  }
}

/** Show another hunter's skill with its real effects. Returns false when there was nothing to show. */
export function playRemoteSkillFx(game, remote, skillId) {
  if (!game?.vfx || !remote?.model) return false;
  return guard(remote, `skill ${skillId}`, () => {
    const g = remoteFxGame(game, remote);
    g.player.sync();
    g.player.castDur = remote.castDur || 0.5;
    return !!castSkillVisual(g, skillId);
  });
}

/** The contact frame of another hunter's weapon swing or shot: the slash, the sparks, the arrow or bolt. */
export function playRemoteSwingFx(game, remote, item, combo, step) {
  if (!game?.vfx || !remote?.model || !item) return false;
  return guard(remote, 'swing', () => {
    const g = remoteFxGame(game, remote);
    const p = g.player;
    p.sync();
    p.attackStep = step || null;
    const f = p.facing;
    if (item.kind === 'melee') {
      const reach = (item.reach || 2.4) * (step?.reach ?? (combo === 2 ? 1.2 : 1));
      meleeSwing(g, p, item, combo, reach, step?.fx);
      if (combo === 2) game.fx?.shockwave?.(p.pos.x + f.x * reach * 0.75, p.pos.y, p.pos.z + f.z * reach * 0.75, 0xd9c9a0, 1.6);
    } else if (item.kind === 'ranged') {
      const focus = item.style === 'staff' || item.style === 'wand' || item.style === 'tome';
      const x = p.pos.x + f.x * 0.6;
      const y = p.pos.y + 1.2;
      const z = p.pos.z + f.z * 0.6;
      if (item.proj) {
        const lava = item.proj === 'lavabolt' || item.proj === 'waterbolt';
        const sp = (item.proj === 'gloom' ? 12 : item.proj === 'bolt' ? 16 : 18) * (lava ? 0.72 : 1);
        g.spawnProjectile({ kind: item.proj, spell: focus, x, y, z, vx: f.x * sp, vz: f.z * sp, vy: lava ? 4.2 : 0, gravity: lava ? 14 : 0, life: item.proj === 'gloom' ? 2.6 : lava ? 1.8 : 1.5, r: lava ? 0.58 : 0.5 });
      } else {
        const sp = item.style === 'crossbow' ? 26 : 20;
        g.spawnProjectile({ kind: 'arrow', x, y: y - 0.05, z, vx: f.x * sp, vz: f.z * sp, life: 1.3, r: 0.35 });
      }
    }
    return true;
  });
}

/** Keep a remote hunter's lasting effects (pet, clouds, a leap about to land) moving. */
export function tickRemoteFx(remote, dt) {
  const g = remote.fxGame;
  if (!g) return;
  guard(remote, 'tick', () => {
    const p = g.player;
    p.sync();
    if (p.leapArm) {
      p.leapT = (p.leapT || 0) - dt;
      if (p.leapT <= 0) {
        p.leapArm = false;
        p.leapLand = true;
      }
    }
    for (const key of ['faithT', 'warcryT', 'packT', 'bulwarkT', 'ironT', 'retribT']) if (p[key] > 0) p[key] = Math.max(0, p[key] - dt);
    updateSkillWorld(g, dt);
  });
}
