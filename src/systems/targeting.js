import * as THREE from 'three';

/**
 * Targeting. Clicking a monster, a townsperson or another hunter makes it the target: it gets a portrait and health
 * bar next to the hunter's own. Attacks and skills then aim at a hostile target, and a heal lands on a targeted
 * hunter. Escape (or the target dying or leaving) clears it. A hunter can also be followed.
 */

/** A hostile target within this many units is what attacks and skills face. */
export const AUTO_AIM_RANGE = 22;
/** A target farther than this is dropped. */
export const TARGET_LOSE_RANGE = 70;
/** A heal reaches a targeted hunter this far. */
export const HEAL_REACH = 24;
/** Following stops this close to the hunter being followed, and gives up this far away. */
const FOLLOW_STOP = 2.6;
const FOLLOW_GIVE_UP = 90;

const tmp = new THREE.Vector3();

export class Targeting {
  constructor(game) {
    this.game = game;
    /** { kind: 'monster' | 'hunter' | 'npc', ref } or null. */
    this.current = null;
    this.followId = null;
    this.frame = null;
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.current);
  }

  get monster() {
    const t = this.current;
    return t?.kind === 'monster' && !t.ref.dead ? t.ref : null;
  }

  get hunter() {
    const t = this.current;
    return t?.kind === 'hunter' && !t.ref.dead ? t.ref : null;
  }

  select(kind, ref) {
    if (!ref) return this.clear();
    if (this.current?.ref === ref) return;
    this.current = { kind, ref };
    this.emit();
  }

  clear() {
    if (!this.current) return;
    this.current = null;
    this.emit();
  }

  /** The entity under the cursor: a monster, a townsperson or another hunter. */
  pick(clientX, clientY) {
    const g = this.game;
    if (!g.camera || !g.ray) return null;
    g.ray.setFromCamera({ x: (clientX / window.innerWidth) * 2 - 1, y: -(clientY / window.innerHeight) * 2 + 1 }, g.camera);
    let best = null;
    let bestScore = Infinity;
    const consider = (kind, ref, radius) => {
      const obj = ref.obj;
      if (!obj || !obj.visible) return;
      const hits = g.ray.intersectObject(obj, true);
      let score;
      if (hits.length) score = hits[0].distance;
      else {
        // A near miss still counts: the closest point of the body to the cursor ray, within the entity's radius.
        tmp.set(ref.x, (ref.y ?? 0) + 0.9, ref.z);
        const gap = g.ray.ray.distanceToPoint(tmp);
        if (gap > radius) return;
        score = 1e4 + gap * 50 + g.ray.ray.origin.distanceTo(tmp) * 0.01;
      }
      if (score < bestScore) {
        bestScore = score;
        best = { kind, ref, direct: hits.length > 0 };
      }
    };
    for (const m of g.monsters || []) if (!m.dead) consider('monster', m, (m.radius || 0.6) + 1);
    for (const r of g.remotes?.values?.() || []) if (!r.dead && r.ready) consider('hunter', r, 1.5);
    for (const n of g.ambient?.npcs || []) consider('npc', n, 1.3);
    return best;
  }

  /** A left click: whatever is under the cursor becomes the target. Clicking empty ground leaves the target alone. */
  clickSelect(clientX, clientY) {
    const hit = this.pick(clientX, clientY);
    if (!hit) return false;
    this.select(hit.kind, hit.ref);
    return true;
  }

  /**
   * A right click on a hunter selects them and opens their menu (trade, inspect, follow, party and so on). Not while
   * the hunter has a battle to fight in the Colosseum: there it is the evade, wherever it lands.
   */
  rightClick(clientX, clientY) {
    if (this.game.mmo?.coliseum?.inBattle) return false;
    const hit = this.pick(clientX, clientY);
    if (!hit || hit.kind !== 'hunter') return false;
    this.select('hunter', hit.ref);
    this.game.social?.openHunterMenu?.({ id: hit.ref.id, name: hit.ref.name }, { clientX, clientY });
    return true;
  }

  /** A hostile target that attacks and skills should face, or null. */
  attackTarget() {
    const m = this.monster;
    const P = this.game.player?.pos;
    if (!m || !P) return null;
    return Math.hypot(m.x - P.x, m.z - P.z) <= AUTO_AIM_RANGE ? m : null;
  }

  /** A targeted hunter a heal can reach, or null. */
  healTarget() {
    const h = this.hunter;
    const P = this.game.player?.pos;
    if (!h || !P) return null;
    return Math.hypot(h.x - P.x, h.z - P.z) <= HEAL_REACH ? h : null;
  }

  /** Fighting something with no target picks it up, so the next swings aim at it. */
  autoAcquire(monster) {
    if (!this.current && monster && !monster.dead) this.select('monster', monster);
  }

  follow(id) {
    const r = this.game.remotes?.get?.(id);
    if (!r) {
      this.game.hud?.toast('That hunter is out of sight.', 1400);
      return false;
    }
    this.followId = id;
    this.select('hunter', r);
    this.game.hud?.toast(`Following ${r.name}. Move or attack to stop.`, 1800);
    return true;
  }

  stopFollow(silent = false) {
    if (!this.followId) return;
    this.followId = null;
    if (!silent) this.game.hud?.toast('You stop following.', 1000);
  }

  /** Walks the hunter after the followed hunter by steering the movement input, until the player moves. */
  steer(input) {
    if (!this.followId) return;
    const g = this.game;
    const r = g.remotes?.get?.(this.followId);
    const P = g.player;
    if (!r || !P || P.dead || r.dead || g.uiBlocking) {
      this.stopFollow(true);
      return;
    }
    if (input.moveX || input.moveY || input.attackHeld) {
      this.stopFollow();
      return;
    }
    const dx = r.x - P.pos.x;
    const dz = r.z - P.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > FOLLOW_GIVE_UP) {
      this.stopFollow();
      g.hud?.toast('You lost sight of them.', 1400);
      return;
    }
    if (d <= FOLLOW_STOP) return;
    // The player moves camera-relative: turn the wanted world direction back into stick input.
    const cy = g.cam.yaw;
    const rightX = Math.cos(cy);
    const rightZ = -Math.sin(cy);
    const fwdX = -Math.sin(cy);
    const fwdZ = -Math.cos(cy);
    const wx = dx / d;
    const wz = dz / d;
    input.moveX = wx * rightX + wz * rightZ;
    input.moveY = -(wx * fwdX + wz * fwdZ);
    // Walk, not sprint, when nearly there.
    if (d < FOLLOW_STOP + 2) {
      input.moveX *= 0.6;
      input.moveY *= 0.6;
    }
  }

  /** Per-frame upkeep: drop a target that died, left, or went out of range. */
  update() {
    const t = this.current;
    if (!t) {
      if (this.followId) this.stopFollow(true);
      return;
    }
    const g = this.game;
    const P = g.player?.pos;
    let gone = false;
    if (t.kind === 'monster') gone = t.ref.dead || !(g.monsters || []).includes(t.ref);
    else if (t.kind === 'hunter') gone = t.ref.dead || g.remotes?.get?.(t.ref.id) !== t.ref;
    else gone = !(g.ambient?.npcs || []).includes(t.ref);
    if (!gone && P && Math.hypot(t.ref.x - P.x, t.ref.z - P.z) > TARGET_LOSE_RANGE) gone = true;
    if (gone) this.clear();
  }
}
