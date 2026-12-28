import * as THREE from 'three';
import { SKILLS } from '../data/skills.js';
import { castSkillVisual, clearSkillWorld, updateSkillWorld } from '../systems/skillcast.js';
import { ELEMENTALS } from '../data/elementals.js';
import { keepElemental } from '../systems/elementals.js';
import { FORM_S, LEAVE_S } from '../world/elementalModels.js';
import { orderElemental } from '../world/elementalShop.js';
import { endProjectile, tickProjectile } from '../systems/skillfx.js';
import { attachPetFx } from '../world/petFx.js';
import { PET_KINDS, buildPetModel } from '../world/petModels.js';
import { remoteFxGame } from '../net/remoteFx.js';
import { FX } from './fx.js';
import { VFX } from './vfx.js';
import { prepare } from './shaderWatch.js';

/**
 * Every skill, cast once, every pet, and every elemental with its attacks, on a stage nobody sees, so the graphics
 * card has made what they are drawn with before the hunt.
 *
 * The skills' own code runs, for the same looks-only stand-in that shows another hunter's casts (net/remoteFx.js), in
 * a scene of its own: nothing is heard, hurt or told, and a skill added later is rehearsed without a word here. It runs
 * a little per frame while the hunter signs in and picks a character, and stops for good once it is through.
 *
 * After that the elementals' own models are sent to be carved (world/elementalShop.js).
 */

/** Longest the rehearsal holds a frame, in ms. A skill is never cut in two, so one may run over. */
const SLICE = 6;
/** How a cast is stepped: long enough for a wind-up, a flight and a landing. */
const STEPS = 12;
const STEP = 0.12;
const QUIET = new Proxy({}, { get: () => () => {} });

/** Somebody to aim at: a few skills do nothing without one. */
function dummy(stage) {
  const obj = new THREE.Group();
  stage.add(obj);
  const pos = new THREE.Vector3(2, 0, 0);
  return {
    type: 'slime', name: '', obj, model: obj, pos, x: pos.x, y: 0, z: 0, home: { x: 2, z: 0 }, radius: 0.5, size: 1, height: 1.4,
    hp: 1, maxHp: 10, dead: false, def: {}, poisonT: 1, burnT: 1, slowT: 1, markT: 1, stun: 0, status: {},
  };
}

export class Rehearsal {
  constructor(game) {
    this.real = game;
    const skills = Object.keys(SKILLS).filter((id) => SKILLS[id].kind !== 'passive');
    /** What is still to come: [name, the act that puts it on the stage]. */
    this.left = [...skills.map((id) => [id, () => this.cast(id)]), ...PET_KINDS.map((kind) => [kind, () => this.pet(kind)]), ...Object.keys(ELEMENTALS).map((kind) => [kind, () => this.elemental(kind)])];
    this.failed = [];
    this.seen = new Set();
    this.ready = new WeakSet();
    this.stage = new THREE.Scene();
    const set = (value) => ({ value, writable: true });
    const base = Object.create(game, {
      scene: set(this.stage), mmo: set(null), hud: set(QUIET), audio: set(QUIET), projectiles: set([]), monsters: set([dummy(this.stage)]),
      vfxAuras: set({}), skillState: set(undefined), shake: set(() => {}), punch: set(() => {}), hitstop: set(() => {}), time: set(0),
      // Elementals come uncarved (systems/elementals.js).
      rehearsing: set(true),
    });
    base.fx = new FX(this.stage, game.quality);
    base.vfx = new VFX(base);
    const obj = new THREE.Group();
    this.stage.add(obj);
    this.actor = { id: 'rehearsal', x: 0, y: 0, z: 0, yaw: 0, obj, model: obj, look: {}, castDur: 0.3 };
    this.game = base;
    this.stand = Object.create(remoteFxGame(base, this.actor), { audio: { value: QUIET } });
  }

  /** Another hunter's pet waits unseen for its owner's word, so a cast alone shows none: put one up as it walks. */
  pet(kind) {
    const model = buildPetModel(kind, { scale: 1.12 });
    this.stage.add(model.root);
    const fx = attachPetFx(this.game, { kind, model, mesh: model.root, x: 0, y: 0, z: 0, yaw: 0, legPh: 0, spd: 0, atk: 0 });
    this.note();
    // The model's shape and coat are shared by every pet of its kind; the rest is this one's own.
    this.stage.remove(model.root);
    fx.dispose();
  }

  /** Another mage's elemental, as their screen would tell of it: it takes shape, makes each attack, and goes. */
  elemental(kind) {
    let count = 0;
    const tell = (act, t, age, left) => {
      keepElemental(this.stand, [kind, 0, 0, 0, 0, 0, 0, act, t, count, 3, 0, 3, age, left, 0], STEP);
      this.pass();
    };
    for (let age = 0; age < FORM_S + STEP; age += STEP) tell(-1, 0, age, 30);
    const { basic, skills } = ELEMENTALS[kind];
    [basic, ...skills].forEach((attack, act) => {
      count++;
      for (let t = 0; t < attack.dur + 1; t += STEP) tell(t < attack.dur ? act : -1, t, 5, 20);
    });
    for (let left = LEAVE_S; left > 0; left -= STEP) tell(-1, 0, 30, left);
    keepElemental(this.stand, null, STEP);
    this.pass();
  }

  /** A moment goes by on the stage. */
  pass() {
    this.game.time += STEP;
    this.game.vfx.update(STEP, this.real.camera);
    updateSkillWorld(this.stand, STEP);
    this.note();
  }

  /** Cast one skill and see it through: wind-up, flight and landing. */
  cast(id) {
    const { game, stand } = this;
    this.actor.look.cls = SKILLS[id].classId;
    stand.player.sync();
    castSkillVisual(stand, id);
    this.note();
    for (let i = 0; i < STEPS; i++) {
      this.pass();
      // Every shot flies two steps and lands.
      for (const p of game.projectiles.filter((shot) => (shot.steps = (shot.steps || 0) + 1) > 2)) this.land(p);
      for (const p of game.projectiles) tickProjectile(game, p, STEP);
      this.note();
    }
    for (const p of [...game.projectiles]) this.land(p);
    this.note();
  }

  land(p) {
    this.game.projectiles.splice(this.game.projectiles.indexOf(p), 1);
    this.stage.remove(p.mesh);
    endProjectile(this.game, p, true);
  }

  /** Remember everything on the stage: an effect may be gone again by the end of its cast. */
  note() {
    this.stage.traverse((o) => { if (o.material) this.seen.add(o); });
  }

  /** The next act, and the programs of whatever was new in it. */
  next() {
    const [name, act] = this.left.shift();
    this.seen = new Set();
    try {
      act();
    } catch (err) {
      this.failed.push(`${name}: ${err.message}`);
    }
    // Most of the stage is there in every act: only what has not been made ready yet is.
    const fresh = [...this.seen].filter((o) => !this.ready.has(o));
    fresh.forEach((o) => this.ready.add(o));
    if (fresh.length) prepare(this.real.renderer, fresh, this.real.camera, this.real.scene);
  }

  /** Call once a frame. Returns true when there is nothing left to do. */
  step(now = () => performance.now()) {
    const until = now() + SLICE;
    while (this.left.length && now() < until) this.next();
    if (this.left.length) return false;
    this.end();
    return true;
  }

  end() {
    clearSkillWorld(this.stand);
    this.game.vfx.clear();
    this.stage.clear();
    // 8 MB each: a device that draws Low waits until one is called for.
    if (this.real.quality?.id !== 'low') Object.keys(ELEMENTALS).forEach(orderElemental);
  }
}
