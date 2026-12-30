import * as THREE from 'three';
import { hireLevel, hireLooks, hirelingById, newHire } from '../data/hirelings.js';
import { NPC_TALK_RANGE, nearestHunter } from './ambient.js';
import { lookFrom, RemoteHunter } from './remote.js';
import { buildHumanoid, primeTownWeapon } from './humanoid.js';
import { townQueue } from './townQueue.js';

/** How near somebody must be for the body to be made, and how far they go before it is let go again. */
const MADE = 34;
const GONE = 46;
const APPROACH = 110;
const TAU = Math.PI * 2;
const angDiff = (a, b) => { const d = (((b - a) % TAU) + TAU) % TAU; return d > Math.PI ? d - TAU : d; };

/**
 * A hunter for hire, standing in the tavern (src/data/hirelings.js). One of the townsfolk to talk to, with a hunter's own
 * body: the same figure, armor and weapon other hunters are drawn with. Each player sees their own: what they have given
 * them, or what the hunter would come in when nobody has hired them yet.
 */
export class HirelingNPC {
  constructor(game, def) {
    this.game = game;
    this.def = def;
    this.name = def.name;
    this.id = 'npc-' + def.id;
    this.spec = hirelingById(def.hire);
    const spot = game.world.npcSpots[def.spot];
    this.x = spot.x;
    this.z = spot.z;
    this.y = game.world.heightAt(this.x, this.z);
    this.yaw = this.baseYaw = def.yaw;
    this.height = 1.9;
    this.line = 0;
    this.hunter = null;
    this.obj = new THREE.Group();
    game.world.circle(this.x, this.z, 0.4);
  }

  /** Their record with this hunter, or how they would come. */
  get record() {
    const { game } = this;
    return game.mmo?.hirelings?.of?.(this.spec.id) || newHire(game.progress?.hunterLevel);
  }

  // Pick the same wardrobe as dress(). A pending result can never overwrite a later gear change.
  prepare(d) {
    const queue = townQueue(this.game);
    if (d > APPROACH) {
      queue?.forget(this);
      return;
    }
    if (d > MADE && (!queue?.create || queue.job || queue.ready.has(this))) return;
    const { record, spec } = this;
    const key = this.outfitKey(record);
    const { held, armor } = hireLooks(spec, record);
    const look = lookFrom(this.id, { ...spec.look, cls: spec.cls });
    const options = { ...look, armor, hd: true, style: 'real', kit: spec.cls };
    if (d > 9 && queue?.canBuild(this, key)) queue.warm(this, key, { ...options, townWeapon: held });
    if (d > MADE) return;
    const prepared = queue?.take(this, key);
    if (!prepared && queue?.canBuild(this, key) && d > 9) return;
    // An arrival beside the bar or a blocked worker must never leave an invisible talk target.
    queue?.forget(this);
    if (prepared) primeTownWeapon(held, prepared.heldSlot.children[0]);
    const model = prepared || buildHumanoid(options);
    this.hunter = new RemoteHunter(this.game, this.id, this.name, { model, held, armor, look });
    this.hunter.driven = true;
    this.obj = this.hunter.obj;
    this.dressed = key;
  }

  outfitKey(record) {
    return `${hireLevel(record)}:${Object.entries(record.gear).map(([slot, g]) => slot + g.id).join()}`;
  }

  dress() {
    const { record, spec } = this;
    const key = this.outfitKey(record);
    if (key === this.dressed) return;
    this.dressed = key;
    const { held, armor } = hireLooks(spec, record);
    this.hunter.setAppearance({ name: this.name, look: { ...spec.look, cls: spec.cls }, armor, held, sheath: held });
  }

  update(dt) {
    const P = this.game.player.pos;
    const d = Math.hypot(P.x - this.x, P.z - this.z);
    this.near = d < NPC_TALK_RANGE;
    if (this.hunter && d > GONE) this.drop();
    if (!this.hunter) this.prepare(d);
    if (!this.hunter) {
      this.game.hud.placePlate(this.id, 0, 0, false, { dist: d });
      return;
    }
    this.dress();
    // They turn to whoever is nearest, on every screen alike, as the rest of the town does.
    const near = nearestHunter(this.game, this.x, this.z);
    const target = near && near.d < 5 ? Math.atan2(near.x - this.x, near.z - this.z) : this.baseYaw;
    this.yaw += angDiff(this.yaw, target) * Math.min(1, dt * 4);
    this.hunter.present({ x: this.x, y: this.y, z: this.z, yaw: this.yaw, move: 0, anim: 0, hp: 20 });
    this.hunter.update(dt);
    const [sx, sy, vis] = this.game.screenOf(this.x, this.y + this.height + 0.4, this.z, true);
    const mine = this.game.mmo?.hirelings?.of?.(this.spec.id);
    const hint = this.near && this.game.talkTarget?.() === this ? `<small>F · ${mine ? 'Gear' : 'Hire'}</small>` : '';
    this.game.hud.plate(this.id, `${this.name}<small>${mine ? `Your ${this.spec.cls}, level ${hireLevel(mine)}` : this.def.title}</small>${hint}`);
    this.game.hud.placePlate(this.id, sx, sy, vis && d < 9, { dist: d });
  }

  drop() {
    this.hunter.dispose();
    this.hunter = null;
    this.dressed = null;
    this.obj = new THREE.Group();
  }
}
