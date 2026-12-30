import * as THREE from 'three';
import { Player } from './player.js';
import { comboStep } from './attackCombos.js';
import { lookOptions } from '../systems/roster.js';
import { applyAct, WARP_JUMP } from '../net/hunterAct.js';
import { tickDisenchantFx } from '../systems/disenchantFx.js';
import { tickWorkFx } from '../systems/craftWork.js';
import { dropRemoteFx, playRemoteSwingFx, remoteWeapon, tickRemoteFx } from '../net/remoteFx.js';
import { dropRemoteGather, tickRemoteGather } from '../systems/gatherFx.js';
import { dropBury } from '../systems/buryFx.js';
import { dropCatch } from '../systems/catchHaul.js';
import { dropSpit } from '../systems/cookSpit.js';
import { cleanWornEnchants, wornEnchantDefs } from '../net/hunterFx.js';
import { hunterVoice } from '../net/hunterSound.js';
import { weaponFamily } from './weaponCombat.js';
import { horseReady, warmHorse } from '../world/horseModels.js';

/*
 * Another hunter on World 1. The figure is a real Player, drawn by the very methods that draw the local hunter
 * (stride, dressHands, presentBody: pose, draw and sheath, trail, hurt flush), and driven by the state its owner
 * sends (src/net/hunterAct.js). Nothing here plays its own version of an animation, so whatever the local hunter
 * shows, other screens show too. Looks only: the figure never fights, takes damage or saves anything.
 */

const LOOKS = [
  { tunic: 0x2c3d4a, hair: 0x1c140e, hairStyle: 'messy' },
  { tunic: 0x4a2c2c, hair: 0xc8a15a, hairStyle: 'messy' },
  { tunic: 0x2c4a38, hair: 0x3a281c, hairStyle: 'messy' },
  { tunic: 0x3a3058, hair: 0x6a3a1c, hairStyle: 'messy' },
  { tunic: 0x4a3d2c, hair: 0x222228, hairStyle: 'messy' },
];

function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Swing clock when the server pose has anim=1 but no attack_u (older clients). */
export const REMOTE_ATTACK_S = 0.45;

export function remoteAttackU(state, attackU, dt = 0, clock = 0) {
  if (state !== 1) return { u: 0, clock: 0 };
  if (Number(attackU) > 0) return { u: Math.min(1, Number(attackU)), clock: 0 };
  const next = Math.min(1, (Number(clock) || 0) + Math.max(0, dt) / REMOTE_ATTACK_S);
  return { u: next, clock: next * REMOTE_ATTACK_S };
}

const KITS = new Set(['warrior', 'ranger', 'mage', 'paladin', 'rogue']);
/** The class kit another hunter wears over the realistic body (older clients send none). */
const kitOf = (look) => (KITS.has(look?.cls) ? look.cls : 'warrior');

export function lookFrom(id, look) {
  if (look?.resolved) {
    return {
      skin: look.skin,
      hair: look.hair,
      hairStyle: look.hairStyle || 'messy',
      tunic: look.tunic,
      tunicLight: look.tunicLight,
      beard: !!look.beard,
      hero: true,
      seed: look.seed ?? 4,
      cls: kitOf(look),
    };
  }
  if (look && look.skin != null) return { ...lookOptions(look), cls: kitOf(look) };
  let n = 0;
  const key = String(id || '');
  for (let i = 0; i < key.length; i++) n = (n + key.charCodeAt(i) * (i + 3)) % LOOKS.length;
  return { ...LOOKS[n], hero: true, seed: n + 4 };
}

const NOOP = () => {};
/** Stands in for the HUD and the audio of a figure: every call is accepted and ignored. */
const QUIET = new Proxy({}, { get: () => NOOP });
const ANIM_STATE = ['idle', 'attack', 'roll', 'dead', 'stagger', 'use'];

/**
 * The game as another hunter's figure sees it: the real scene, effects and monsters; no HUD, input or saves. Its
 * sound is the hunter's voice: what their own screen plays (steps, a drink), heard here by distance (hunterSound.js).
 */
function figureGame(game, remote) {
  const g = Object.create(game);
  Object.defineProperties(g, {
    // The words that rise over the hunter (a heal's "+N", "Chilled") rise here too; the rest of the HUD is theirs.
    hud: { value: new Proxy({}, { get: (_, k) => (k === 'floatText' ? (...a) => game.hud?.floatText?.(...a) : NOOP) }) },
    audio: { get: () => hunterVoice(game, remote) },
    mmo: { value: null },
    input: { value: null },
    started: { value: true },
    fx: { get: () => game.fx || QUIET },
    vfx: { get: () => game.vfx || null },
    time: { get: () => (Number.isFinite(game.time) ? game.time : remote.clock) },
    monsters: { get: () => game.monsters || [] },
    progress: { value: { get classId() { return remote.look?.cls || 'warrior'; }, level: () => 1, hasSkill: () => false } },
    gather: { value: { train: NOOP, cancel: NOOP } },
    shake: { value: NOOP },
    punch: { value: NOOP },
    hitstop: { value: NOOP },
    slowmo: { value: NOOP },
    onPlayerDeath: { value: NOOP },
    mmoFigure: { value: true },
  });
  return g;
}

function appearanceKey(look) {
  return JSON.stringify({
    skin: look.skin, hair: look.hair, hairStyle: look.hairStyle, hairLen: look.hairLen ?? null,
    tunic: look.tunic, beard: !!look.beard, cls: look.cls,
  });
}

export class RemoteHunter {
  constructor(game, id, name, initial = null) {
    this.game = game;
    this.id = id;
    this.name = name;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.tx = 0;
    this.ty = 0;
    this.tz = 0;
    this.yaw = 0;
    this.tyaw = 0;
    this.move = 0;
    this.combo = 0;
    this.attackU = 0;
    this.anim = 0;
    this.act = null;
    this.hp = 20;
    this.ready = false;
    this.driven = false;
    this.clock = 0;
    this.appearKey = '';
    this.sheathKind = null;
    this.swing = null;
    this.swingsTold = false;
    this.swingDone = false;
    this.look = initial?.look || lookFrom(id, null);
    this.body = new Player(figureGame(game, this), initial);
    // Its World 1 id, for the shared dice of its effects (src/engine/sparkDice.js actorId).
    this.body.netId = id;
    this.body.lookOpts = this.look;
    if (initial) {
      // Town hunters arrive with their actual class and gear. Skip both default outfits.
      this.appearKey = appearanceKey(this.look);
      this.portraitArmor = this.body.armorWorn = initial.armor;
      this.body.armorKey = JSON.stringify(initial.armor) + this.look.cls;
      this.setSheath(initial.held);
    } else {
      this.body.armorKey = null;
      this.body.setArmor({});
    }
    this.obj = this.body.obj;
    this.obj.visible = false;
    this.last = null;
  }

  get model() { return this.body.model; }
  get pivot() { return this.body.pivot; }
  get heldKind() { return this.body.heldKind; }
  get castDur() { return this.body.castDur || 0.4; }
  get dead() { return this.body.dead || this.hp <= 0; }
  /** The figure's state as the world counts it (0 idle, 1 attack, 2 roll, 3 dead, 4 stagger, 5 use). */
  get state() {
    const i = ANIM_STATE.indexOf(this.body.state);
    return i < 0 ? 0 : i;
  }
  get swingU() {
    const b = this.body;
    return b.state === 'attack' ? Math.min(1, b.stateT / Math.max(0.01, b.stateDur)) : 0;
  }

  setAppearance({ name, look, armor, held, sheath } = {}) {
    if (name) this.name = name;
    const b = this.body;
    const nextLook = lookFrom(this.id, look);
    const lookKey = appearanceKey(nextLook);
    if (lookKey !== this.appearKey) {
      this.appearKey = lookKey;
      this.look = nextLook;
      b.lookOpts = nextLook;
      b.armorKey = null;
    }
    this.portraitArmor = armor || {};
    // The weapon the hunter has equipped; what is in the hand right now comes with each act.
    const weapon = held || b.wantHeld || 'blade';
    this.sheathKind = sheath || null;
    if (b.wantHeld !== weapon) {
      b.wantHeld = weapon;
      if (!this.act) b.showHeld(weapon);
    }
    b.sheathKind = this.sheathKind;
    b.setArmor(this.portraitArmor);
    b.syncSheath();
  }

  /** The enchantments the hunter wears (ids from their gear report): their aura is drawn by tickRemoteFx. */
  setEnchants(ench) {
    const key = JSON.stringify(cleanWornEnchants(ench));
    if (key === this.enchKey) return;
    this.enchKey = key;
    this.ench = wornEnchantDefs(ench);
  }

  /** Older name for setAppearance's weapon part, kept for callers and tests. */
  setHeld(kind) {
    this.setAppearance({ look: this.look, armor: this.portraitArmor, held: kind, sheath: this.sheathKind });
  }

  setSheath(kind) {
    this.sheathKind = kind || null;
    this.body.setSheath(this.sheathKind);
  }

  pushPose(data) {
    const [x, y, z, yaw, move, state, hp] = data;
    this.tx = x;
    this.ty = y;
    this.tz = z;
    this.tyaw = yaw;
    this.move = move || 0;
    this.anim = state || 0;
    this.hp = hp ?? this.hp;
    if (!this.ready) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.yaw = yaw;
      this.ready = true;
      this.obj.visible = true;
    }
  }

  /** The interpolated pose from the world-view buffer, with the hunter's act. */
  present(pose) {
    if (!pose) return;
    this.x = pose.x;
    this.y = pose.y;
    this.z = pose.z;
    this.yaw = pose.yaw;
    this.tx = pose.x;
    this.ty = pose.y;
    this.tz = pose.z;
    this.tyaw = pose.yaw;
    this.move = pose.move || 0;
    this.anim = pose.anim ?? pose.state ?? 0;
    this.combo = pose.combo || 0;
    this.attackU = pose.attack_u || 0;
    this.block = !!pose.block;
    this.act = pose.act || null;
    if (pose.hp != null) this.hp = pose.hp;
    if (!this.ready) {
      this.body.pos.set(this.x, this.y, this.z);
      this.body.yaw = this.yaw;
    }
    this.ready = true;
    this.obj.visible = true;
  }

  /** Start a swing on the figure, as Player.beginAttack starts one on the local hunter. */
  startSwing(combo, dur, held, sound = true) {
    const b = this.body;
    if (b.dead) return;
    const kind = held || b.wantHeld || 'blade';
    if (b.stow) b.endStow();
    if (b.sipping) b.endSip();
    b.showHeld(kind);
    const item = remoteWeapon(kind);
    const step = item.kind === 'melee' || item.kind === 'ranged' ? comboStep(item, item.held || kind, combo) : null;
    b.attackItem = item;
    b.combo = combo;
    b.attackStep = step;
    b.attackHitFrac = step ? step.hit : Math.min(0.9, Math.max(0.05, (item.hit ?? item.dur * 0.6) / item.dur));
    b.state = 'attack';
    b.stateT = 0;
    b.stateDur = dur;
    b.idleArm = 0;
    this.swingDone = false;
    // The whoosh Player.beginAttack plays, from where the hunter stands.
    if (sound) b.game.audio.swing(weaponFamily(item, item.held || kind));
  }

  /**
   * A swing or shot the hunter started, told by the world the moment it began. It plays whole on its own clock,
   * so it is seen however few poses arrive; from then on the pose stream does not start swings for this hunter.
   */
  playSwing(combo, dur, held, yaw) {
    const c = Math.min(2, Math.max(0, Math.round(Number(combo) || 0)));
    const d = Math.min(4, Math.max(0.05, Number(dur) || REMOTE_ATTACK_S));
    if (typeof held === 'string' && held) this.body.wantHeld = held;
    // The very first swing may already have been started by the pose stream a moment ago: heard once.
    const echo = this.body.state === 'attack' && this.clock - (this.actSwingAt ?? -9) < 0.3;
    this.swing = { t: 0, dur: d };
    this.swingsTold = true;
    this.startSwing(c, d, held, !echo);
    if (Number.isFinite(Number(yaw)) && !this.driven) this.tyaw = Number(yaw);
  }

  playSkill(skill, yaw) {
    const id = typeof skill === 'string' ? skill : '';
    if (!id) return;
    const b = this.body;
    // The same keyed body animation the caster sees (Player.playCast reads castSkillId).
    b.castSkillId = id;
    b.playCast('cast', 0.34);
    b.castSkillId = null;
    if (Number.isFinite(Number(yaw))) {
      this.yaw = Number(yaw);
      this.tyaw = this.yaw;
    }
  }

  /** The hand: a tool, nothing, or the weapon drawn from or put back on its carry. */
  hand(hk, stow) {
    const b = this.body;
    const weapon = b.wantHeld;
    if (stow === 'in') {
      b.idleArm = 99;
      if (!b.stow && b.heldKind && b.heldKind === weapon) b.beginStow();
      return;
    }
    b.idleArm = 0;
    if (stow === 'out' && b.heldKind !== weapon && weapon && weapon === b.sheathKind) {
      b.drawWeapon();
      return;
    }
    if (b.stow) {
      if (b.stow.phase === 'in' && hk === weapon) b.cancelStow();
      return;
    }
    if (hk !== b.heldKind) b.showHeld(hk);
  }

  /**
   * Their horse, from their act. A kind of horse not yet built here is built while the browser is idle and the
   * rider is put up on it then, so another hunter riding into view never stalls this screen.
   */
  mount(kind) {
    const b = this.body;
    kind = kind || null;
    if (kind === b.mountKind) return;
    if (kind && !horseReady(kind)) {
      if (this.horseWait !== kind) {
        this.horseWait = kind;
        warmHorse(kind, () => {
          this.horseWait = null;
        });
      }
      return;
    }
    b.riderName = this.name;
    b.setMount(kind, this.clock < 0.5);
  }

  /** Without an act (an older world server): the anim number alone. */
  fallbackAct() {
    const s = ANIM_STATE[this.anim] || 'idle';
    const act = { s, t: 0, d: 0, c: this.combo, hk: this.body.wantHeld || null, sh: this.block ? 1 : 0 };
    if (s === 'attack') {
      act.d = REMOTE_ATTACK_S;
      act.t = Math.min(1, this.attackU || 0) * REMOTE_ATTACK_S;
    }
    return act;
  }

  update(dt) {
    if (!this.ready) return;
    this.clock += dt;
    if (!this.driven) {
      const k = Math.min(1, dt * 12);
      this.x += (this.tx - this.x) * k;
      this.y += (this.ty - this.y) * k;
      this.z += (this.tz - this.z) * k;
      this.yaw += angDiff(this.yaw, this.tyaw) * Math.min(1, dt * 14);
    }
    const b = this.body;
    const step = Math.max(1e-4, dt);
    // A jump across the map (a waygate, a den door, a respawn) is a step, not a sprint: no stride, no fall.
    if (Math.hypot(this.x - b.pos.x, this.z - b.pos.z) > WARP_JUMP) {
      b.pos.set(this.x, this.y, this.z);
      b.speed = 0;
      b.accSm = 0;
      b.vy = 0;
      b.trail?.clear?.();
    }
    // Speed, turn and fall from how the figure actually moves, as Player.update measures them for the local hunter.
    const sp = Math.hypot(this.x - b.pos.x, this.z - b.pos.z) / step;
    const prevSpeed = b.speed;
    // Up to the fastest a hunter can go (the alpha warhorse's gallop, under World 1's SPEED_MAX).
    b.speed += (Math.min(16, sp) - b.speed) * Math.min(1, dt * 10);
    b.accSm += ((b.speed - prevSpeed) / step - b.accSm) * Math.min(1, dt * 9);
    b.yawRate += (Math.max(-14, Math.min(14, angDiff(b.yaw, this.yaw) / step)) - b.yawRate) * Math.min(1, dt * 8);
    const fall = (this.y - b.pos.y) / step;
    b.pos.set(this.x, this.y, this.z);
    b.yaw = this.yaw;
    const w = this.game.world;
    const h = (w?.footAt || w?.heightAt)?.call(w, this.x, this.z);
    b.updateWading(Number.isFinite(h) ? h : this.y);
    // The timers Player.update runs down.
    b.stateT += dt;
    b.hurtT = Math.max(0, (b.hurtT || 0) - dt);
    b.invuln = Math.max(0, (b.invuln || 0) - dt);
    b.castT = Math.max(0, (b.castT || 0) - dt);
    // A told swing owns the figure until it ends.
    if (this.swing) {
      this.swing.t += dt;
      if (this.swing.t >= this.swing.dur || b.state !== 'attack') {
        this.swing = null;
        if (b.state === 'attack') {
          b.state = 'idle';
          b.stateT = 0;
        }
      }
    }
    const act = this.act || this.fallbackAct();
    const was = b.state;
    applyAct(b, act, {
      swingOwned: () => !!this.swing,
      swingsTold: this.swingsTold,
      onAttack: (a) => {
        this.startSwing(a.c, a.d || REMOTE_ATTACK_S, b.wantHeld);
        this.actSwingAt = this.clock;
        b.stateT = a.t;
      },
      hand: (hk, stow) => this.hand(hk, stow),
      mount: (kind) => this.mount(kind),
      // The arrival flash and the portal hum the traveller hears (Game.travelTo).
      onWarp: () => {
        b.arriveFx();
        b.game.audio.portal();
      },
    });
    // World 1 told of their guard ahead of their pose (Coliseum.onGuard).
    if (this.guardTold) {
      b.shielding = this.guardTold.up;
      this.guardTold.left -= dt;
      if (!(this.guardTold.left > 0)) this.guardTold = null;
    }
    // A swing told for a figure that counts as fallen never started: there is no weapon to pose with.
    if (b.state === 'attack' && !b.attackItem) b.state = 'idle';
    // The roll's rush of air (Player.tryRoll) and the cry of a fall (Game.onPlayerDeath), as their screen plays them.
    if (b.state !== was && this.clock > 0.5) {
      if (b.state === 'roll') b.game.audio.evade();
      else if (b.state === 'dead') b.game.audio.hurt();
    }
    if (act.vy == null && Math.abs(fall) > 3) b.vy = fall;
    // The gulp lands at the moment Player.update lands it on the hunter's own screen (its burst of red or blue).
    if (b.state === 'use' && (b.sipping || b.useFx?.eat) && !b.potionDone && b.stateT > 0.3) b.grantDrink();
    b.dead = act.s === 'dead' || this.hp <= 0;
    // The contact frame of a swing or shot: the slash, the sparks, the arrow or bolt.
    if (b.state === 'attack' && b.attackItem) {
      if (!this.swingDone && b.stateT / Math.max(0.01, b.stateDur) >= b.attackHitFrac) {
        this.swingDone = true;
        playRemoteSwingFx(this.game, this, b.attackItem, b.combo, b.attackStep);
      }
    } else this.swingDone = false;
    if (b.chillT > 0) b.chillFx(dt);
    // A piece being disenchanted: the motes their own screen draws (src/systems/disenchantFx.js).
    tickDisenchantFx(b.game, b, dt);
    tickWorkFx(b.game, b, dt);
    b.wadeFx(dt);
    b.stride(dt);
    b.dressHands();
    b.presentBody(dt);
    tickRemoteFx(this, dt);
    // Their fishing line, and the chips, sparks and splashes of each stroke, as their own screen plays them.
    tickRemoteGather(this.game, this);
    if (this.driven) return;
    const [sx, sy, vis] = this.game.screenOf(this.x, this.y + 2.15 + (b.mountLift || 0), this.z, true);
    const d = Math.hypot(this.x - this.game.player.pos.x, this.z - this.game.player.pos.z);
    const mate = this.game.social?.isPartyMember?.(this.id, this.name);
    const plate = this.game.hud.plate(this.id, `${this.name}<small>hunter</small>`, mate ? 'hunter party' : 'hunter');
    if (plate) plate.dataset.pname = this.name;
    this.game.hud.placePlate(this.id, sx, sy, vis && d < 24);
  }

  dispose() {
    dropRemoteFx(this);
    dropRemoteGather(this);
    dropBury(this.body);
    dropCatch(this.body);
    dropSpit(this.body);
    const b = this.body;
    // Their horse's geometry is shared by every horse of its kind: only the horse itself is let go.
    b.setMount(null, true);
    this.game.scene.remove(b.obj);
    b.trail?.dispose?.();
    this.game.hud?.removePlate?.(this.id);
    b.model?.root?.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
    });
  }
}
