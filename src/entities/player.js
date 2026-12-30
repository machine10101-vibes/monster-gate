import { RigGroup } from '../engine/rigPass.js';
import { onEnchantHurt, phoenixRebirth } from '../systems/enchanting.js';
import { ROLL_STAMINA, rollXp, runXp, staminaXp } from '../data/skillXp.js';
import * as THREE from 'three';
import { lamp } from '../engine/lamps.js';
import { buildHumanoid, buildHeld, buildOffhand, syncCarriedWeapon, carriedGrip, POTION_HELD, S } from './humanoid.js';
import { BOW_READY_PITCH, DUAL_KINDS, gripRoll, swingRoll, bendBowString } from './weaponModels.js';
import { clamp, lerp } from '../engine/voxel.js';
import { MAX_WADE_DEPTH } from '../world/terrain.js';
import { WeaponTrail } from '../engine/trail.js';
import { SpringSet, smooth01 } from '../engine/motion.js';
import { applyPoison, skillMods } from '../systems/skillcast.js';
import { SKILLFX, meleeSwing, skillColor } from '../systems/skillfx.js';
import { GREAT_MELEE, greatSwing } from '../systems/greatBolts.js';
import { actorEvents } from '../engine/sparkDice.js';
import { armGripOffset, bowCarryDip, braceCrossbow, braceSpear, carryAxe, carryBow, carryScythe, carryStaff, clearAttackGrip, clearFreeHand, clearStaffShaft, guardLongWeapon, haftSlide, pullLeadGrip, reachCarried, seatCarried, settleCarried, solveArm, supportGripZ, bladeProfile, trailGreatsword, workAxe, CROSSBOW_STANCE_YAW, SCYTHE_CARRY_GRIP, STAFF_CARRY_GRIP, STAFF_CAST_GRIP, GREATSWORD_STANCE_YAW, SPEAR_STANCE_YAW, SUPPORT_FAMILIES } from './hunterArms.js';
import { haftCarry, weaponFamily, isTwoHandedFamily, swingReaches } from './weaponCombat.js';
import { rollMeleeDamage } from './combatMath.js';
import { comboStyle, comboStep, sampleStep, stepLunge, lungeLeft } from './attackCombos.js';
import { skillPose, performPose, castBeat, sampleCycle } from './skillPoses.js';
import { ARROW_TAIL, COCK_FEATHER, buildArrowMesh } from '../systems/arrowMesh.js';
import { WORK_HOLD_S, WORK_REFRESH_S, aimWork, isWorkAnim, tickWorkFx } from '../systems/craftWork.js';
import { disenchantGradeOf, tickDisenchantFx } from '../systems/disenchantFx.js';
import { gait, gaitRate, steerLegs } from './hunterGait.js';
import { THIGH_LEVEL, footBox, legDrop, plantFeet, standAnkle } from './hunterFeet.js';
import { FootSteps } from './hunterSteps.js';
import { READY_ELBOW, RELAXED_ELBOW, standingCrouch, swingElbowFloor, swingExtension, supportReach } from './hunterElbows.js';
import { IdleLife } from './hunterIdle.js';
import { agilitySpeed, mitigatedDamage } from '../data/combatStats.js';
import { EVEN_LEVEL } from '../data/evenFooting.js';
import { scaleHeal } from '../data/healing.js';
import { chainAttack, landPunch, staminaDeny, swingBufferReady } from '../systems/huntFeel.js';
import { LEGEND_SWORDS } from '../data/legendSwords.js';
import { BURY_AT, buryStage, tickBury } from '../systems/buryFx.js';
import { STRIKE_AT, tickStation } from '../systems/stationFx.js';
import { minePose } from './minePose.js';
import { bagOut, catchPose, reachCatch, tickCatch } from '../systems/catchHaul.js';
import { cookPose, reachSpit, servePose, tickSpit } from '../systems/cookSpit.js';
import { chopPose } from './chopPose.js';
import { animateHorse, buildHorseModel, disposeHorseModel, hoofFalls, layReins, whose } from '../world/horseModels.js';
import { strikeLight } from '../world/horseLights.js';
import { MOUNTS, isMountKind } from '../data/mounts.js';
import { worldSeconds } from '../world/worldClock.js';
import { ROGUE_TIMERS, SMOKE_REVEAL, STEALTH_PACE, isHidden } from '../systems/rogue.js';

const R = 0.32;
/**
 * In the saddle: the hunter's reach against walls is the horse's chest, the hip joint rides this far above the
 * saddle's seat, and the top of a stirrup iron's tread is this far above the iron's mark (horseModels.js STIRRUP).
 */
const MOUNT_R = 0.55;
const SEAT_LIFT = 0.075;
const TREAD_UP = 0.012;
/** How far the head turns on the shoulders to keep the eyes on something (radians). */
const NECK_TURN = 1.2;

/** A hunter's own idle rhythm (hunterIdle.js), from what they look like: the same habits on every screen that shows them. */
function lifeSeed(player) {
  const key = JSON.stringify(player.lookOpts || {}) + (player.game.progress?.classId || '');
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return (h % 9973) / 9973 + 0.01;
}
const TAU = Math.PI * 2;

function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
function ease(t) {
  return t * t * (3 - 2 * t);
}

const mix3 = (wr, wt, wo, r, t, o) => r * wr + t * wt + o * wo;

/**
 * The dodge roll's pose at u (0..1 of the roll), in three beats:
 *  - reach (to ~0.25): the arms are thrown forward and up, nearly straight, the body dives forward off the front foot;
 *  - tuck (~0.2 to ~0.8): chin to the chest, knees pulled up, forearms wrapped in; the body turns over;
 *  - open (from ~0.75): the legs come down to plant, the arms out a little for balance, the hunter rises.
 * Angles: shoulder (upper arm forward is negative), elbow bend, legs (thigh forward is negative), knee bend,
 * lean forward and head down positive; spin is the fraction of the forward turn.
 */
export function rollPose(u) {
  const t = clamp(u, 0, 1);
  // Launch (first third): both arms thrown straight out in front of the chest as the hunter dives forward. They
  // hold there long enough to be seen at game speed (about 0.14 s of a 0.42 s roll), then are pulled down and in.
  const reach = 1 - ease(clamp((t - 0.34) / 0.14, 0, 1));
  const tuckIn = ease(clamp((t - 0.32) / 0.14, 0, 1));
  const tuckOut = ease(clamp((t - 0.74) / 0.2, 0, 1));
  const wr = reach;
  const wt = Math.max(0, tuckIn * (1 - tuckOut) * (1 - wr));
  const wo = Math.max(0, 1 - wr - wt);
  const tuck = wt;
  return {
    reach: wr,
    tuck,
    // A slight forward pitch with the dive, then the whole turn while tucked.
    spin: 0.04 * ease(clamp(t / 0.32, 0, 1)) + 0.96 * ease(clamp((t - 0.32) / 0.56, 0, 1)),
    shoulder: mix3(wr, wt, wo, -1.95, -0.85, -0.55),
    elbow: mix3(wr, wt, wo, 0, 2.05, 0.55),
    spread: mix3(wr, wt, wo, 0.04, 0.3, 0.22),
    legL: mix3(wr, wt, wo, -0.75, -1.75, -0.45),
    legR: mix3(wr, wt, wo, 0.6, -1.6, -0.2),
    kneeL: mix3(wr, wt, wo, 0.55, 2.3, 0.95),
    kneeR: mix3(wr, wt, wo, 0.2, 2.2, 0.7),
    lean: mix3(wr, wt, wo, 0.5, 0.65, 0.15),
    head: mix3(wr, wt, wo, -0.05, 0.65, 0.05),
    crouch: mix3(wr, wt, wo, 0.06, 0.3, 0.16),
  };
}

/** The see-through copy of a material that a hidden hunter's meshes wear (Player.veil), one per material. */
const SHADES = new WeakMap();
const SHADE_OPACITY = 0.3;
function shadeOf(mat) {
  let shade = SHADES.get(mat);
  if (!shade) {
    shade = mat.clone();
    shade.transparent = true;
    shade.opacity = (mat.transparent ? mat.opacity : 1) * SHADE_OPACITY;
    shade.depthWrite = false;
    SHADES.set(mat, shade);
  }
  return shade;
}

/** The meshes whose see-through copy has been asked for (Player.shades), by material and shape. */
const SHADED = new WeakMap();
/** How often a rogue in plain sight is looked over for something new to wear, in seconds. */
const SHADE_LOOK = 1;

export class Player {
  constructor(game, initial = null) {
    this.game = game;
    this.tavern = !!initial;
    this.model = initial?.model || buildHumanoid({ hd: true });
    this.obj = new THREE.Group();
    this.pivot = game.mmoFigure ? new RigGroup() : new THREE.Group();
    this.pivot.position.y = 0.55;
    this.model.root.position.y = -0.55;
    this.pivot.add(this.model.root);
    this.obj.add(this.pivot);
    game.scene.add(this.obj);

    this.shadowBlob = null;
    // No selection/ground ring: the hunter's feet and soft shadow define its ground contact.
    this.groundRing = null;
    this._modelReady = false;

    this.pos = new THREE.Vector3(72, 3, 72.5);
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.yaw = 0;
    this.maxHp = 20;
    this.reduction = 0;
    this.armorKey = '{}';
    this.hp = 20;
    this.maxStamina = 100;
    this.stamina = 100;
    this.maxMana = 50;
    this.mana = 32;
    this.fury = 100;

    this.state = 'idle';
    this.stateT = 0;
    this.stateDur = 0;
    this.combo = 0;
    this.comboT = 0;
    this.attackHit = false;
    this.attackItem = null;
    this.attackStep = null;
    this.attackHitFrac = 0.5;
    this.bufferedAttack = null;
    this.rollAttack = null;
    this.atkPose = {};
    this.cycle = 0;
    this.moveAmt = 0;
    // Which way the legs are travelling against the facing (hunterGait.js steerLegs).
    this.way = { ahead: 1, across: 0, back: false, turn: 0 };
    this.wayAt = null;
    this.legYaw = 0;
    this.speed = 0;
    this.invuln = 0;
    this.chillT = 0;
    this.hurtT = 0;
    this.knock = new THREE.Vector3();
    this.stamDelay = 0;
    this.shielding = false;
    this.rollDir = new THREE.Vector3(0, 0, 1);
    this.dead = false;
    this.wading = false;
    this.wadeDepth = 0;
    this.inOpenWater = false;
    this.aimYaw = 0;
    this.heldKind = null;
    this.sheathKind = null;
    this.sipping = false;
    this.sipFrom = null;
    this.idleArm = 0;
    this.stow = null;
    this.torchLight = lamp(0xffa850, 0, 10, 1.6);
    this.torchLight.position.set(0, 1.6, 0.4);
    this.obj.add(this.torchLight);
    this.mv = new THREE.Vector3();
    this.accSm = 0;
    this.yawRate = 0;
    this.footIdx = 0;
    this.rollPuff = 0;
    this.deadFx = false;
    this.bank = 0;
    this.trail = new WeaponTrail(game.scene);
    this.tA = new THREE.Vector3();
    this.tB = new THREE.Vector3();
    this.cds = {};
    this.stillT = 0;
    this.bulwarkT = 0;
    this.warcryT = 0;
    this.packT = 0;
    this.leapT = 0;
    this.leapArm = false;
    this.leapLand = false;
    this.leapPower = 14;
    this.leapRadius = 2.4;
    this.leapDir = new THREE.Vector3(0, 0, 1);
    this.castT = 0;
    this.castAnim = '';
    this.ironHits = 0;
    this.ironT = 0;
    this.faithT = 0;
    this.faithDr = 0;
    this.faithHeal = 0;
    // The Rogue's short buffs (src/systems/rogue.js); stealthBreak ends hiding once this frame's blows have landed.
    for (const key of ROGUE_TIMERS) this[key] = 0;
    this.stealthBreak = false;
    this.openerUsed = false;
    this.sureCrit = false;
    this.landed = 0;
    this.deathMark = null;
    // The horse ridden (src/data/mounts.js), its model under this.obj, and how much higher the saddle sets the body.
    this.mountKind = null;
    this.mountModel = null;
    this.mountLift = 0;
    this.rideV = 0;
    this.setHeld(initial?.held || 'blade');
    this.syncObj();
  }

  /** Body, hair and tunic picked when the character was made. */
  setLook(opts) {
    this.lookOpts = opts || {};
    this.armorKey = null;
    this.setArmor(this.armorWorn || {});
  }

  setArmor(look) {
    // Hunters wear the realistic body (hunterReal.js), dressed for their class.
    const style = 'real';
    const kit = this.game.progress?.classId || 'warrior';
    const key = JSON.stringify(look || {}) + kit;
    this.armorWorn = look || {};
    if (this.armorKey === key) return;
    this.armorKey = key;
    const old = this.model;
    const next = buildHumanoid({ ...(this.lookOpts || {}), armor: look || {}, hd: true, style, kit });
    next.root.position.copy(old.root.position);
    this.pivot.remove(old.root);
    old.root.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
    });
    this.model = next;
    this.pivot.add(next.root);
    this.heldKind = null;
    this.stow = null;
    const kind = this.wantHeld;
    this.setHeld(kind);
    this.syncSheath();
  }

  /** Equipped weapon to carry when it is not in the hand. */
  setSheath(kind) {
    if (this.stow && this.stow.kind !== (kind || null)) this.endStow();
    this.sheathKind = kind || null;
    this.syncSheath();
  }

  syncSheath() {
    syncCarriedWeapon(this.model, this.sheathKind === this.heldKind ? null : this.sheathKind);
  }

  /** Put the equipped weapon back in the hand and restart the sheath timer. */
  drawWeapon() {
    if (!this.wantHeld || !this.sheathKind || this.wantHeld !== this.sheathKind) return;
    this.idleArm = 0;
    const st = this.stow;
    if (this.heldKind !== this.wantHeld) {
      // The hand starts at the scabbard and comes away with the weapon.
      const resume = st && st.kind === this.wantHeld ? st : null;
      const grip = resume?.grip || carriedGrip(this.model, this.wantHeld);
      const from = resume ? resume.w : 1;
      this.showHeld(this.wantHeld);
      this.syncSheath();
      this.stow = grip ? { phase: 'out', t: 0, dur: DRAW_TIME, from, w: from, kind: this.wantHeld, grip } : null;
    } else if (st && st.phase === 'in') {
      this.cancelStow();
    }
  }

  /** Let go of the scabbard: the hand eases back from wherever the reach had got to. */
  cancelStow() {
    const st = this.stow;
    if (!st || st.phase === 'out') return;
    st.phase = 'out';
    st.t = 0;
    st.dur = DRAW_TIME * 0.7;
    st.from = st.w;
  }

  /**
   * Sheathing and drawing. Putting a weapon away, the hand carries it to the
   * hip or over the shoulder, leaves it there and comes back empty; a draw
   * runs the other way. `stow.w` is how far the hand has gone to the carry.
   */
  tickStow(dt) {
    const st = this.stow;
    if (!st) return;
    if (this.dead || this.state === 'roll') {
      // No time for ceremony: finish the swap at once.
      if (st.phase === 'in' && !st.done && this.heldKind === st.kind) this.showHeld(null);
      this.endStow();
      return;
    }
    if (st.phase === 'in') {
      const interrupted = !st.done && (this.idleArm < 5 || this.shielding || this.sipping || this.heldKind !== st.kind);
      if (interrupted) {
        this.cancelStow();
      } else {
        st.t += dt;
        const u = st.t / st.dur;
        if (!st.done && u >= STOW_SEAT) {
          st.done = true;
          seatCarried(this.model, st.grip);
          this.showHeld(null);
        }
        st.w = u < STOW_SEAT ? smooth01(u / (STOW_SEAT - 0.06)) : 1 - smooth01((u - STOW_SEAT - 0.06) / (1 - STOW_SEAT - 0.06));
        if (u >= 1) this.endStow();
        return;
      }
    }
    // An attack does not wait for the draw. From the hip the hand whips out of the
    // scabbard into the swing; from the back the wind-up itself is the draw, since
    // easing a hand from behind the shoulder mid-swing would pass through the body.
    if (this.state === 'attack' && st.grip.slot === this.model.backSlot) {
      this.endStow();
      return;
    }
    st.t += dt * (this.state === 'attack' ? 2.2 : 1);
    st.w = st.from * (1 - smooth01(st.t / st.dur));
    if (st.t >= st.dur) this.endStow();
  }

  endStow() {
    settleCarried(this.stow?.grip);
    this.stow = null;
  }

  /** After five quiet seconds the equipped weapon returns to the back. */
  tickSheath(dt) {
    const weapon = this.wantHeld;
    if (!this.sheathKind || weapon !== this.sheathKind) {
      this.idleArm = 0;
      return;
    }
    if (this.state === 'attack' || this.state === 'use') {
      this.idleArm = 0;
      if (this.state === 'attack' && this.heldKind !== weapon) this.showHeld(weapon);
      return;
    }
    // Hands busy at crafting: the weapon stays put (out of sight) until the work ends.
    if (this.shielding || (this.castT > 0 && isWorkAnim(this.castAnim))) return;
    this.idleArm += dt;
    if (this.idleArm >= 5 && this.heldKind && !this.stow) this.beginStow();
  }

  /** Tops up the crafting pose while Game.work runs; walking, fighting or rolling lets it fade until the hunter stops. */
  keepWork(g) {
    const anim = g.work.anim;
    const busy = this.dead || this.moveAmt > 0.3 || this.state === 'attack' || this.state === 'roll' || this.state === 'stagger' || this.state === 'use';
    const mine = this.castAnim === anim;
    if (busy) {
      if (mine && this.castT > 0.3) {
        this.castT = 0.3;
        g.mmo?.sendCombatPose?.();
      }
      return;
    }
    // Another cast (a skill) keeps the body until it ends.
    if (!mine && this.castT > 0) return;
    if (mine && this.castT > WORK_REFRESH_S) return;
    this.castAnim = anim;
    this.castT = WORK_HOLD_S;
    this.castDur = WORK_HOLD_S;
    this.idleArm = 0;
    g.mmo?.sendCombatPose?.();
  }

  /** The hand carries the equipped weapon back to the hip or the back. */
  beginStow() {
    const weapon = this.wantHeld;
    const grip = carriedGrip(this.model, weapon);
    this.syncSheath();
    if (grip) this.stow = { phase: 'in', t: 0, dur: STOW_TIME, w: 0, kind: weapon, grip };
    else this.showHeld(null);
  }

  setHeld(kind) {
    if (kind === 'blade' && this.sheathKind && this.sheathKind !== 'blade') kind = this.sheathKind;
    this.wantHeld = kind;
    this.idleArm = 0;
    this.showHeld(kind);
  }

  showHeld(kind) {
    // In the saddle both hands are on the reins.
    if (kind && this.mountKind) kind = null;
    if (this.heldKind === kind) {
      if (!this.sipping) this.syncSheath();
      return;
    }
    this.heldKind = kind;
    const slot = this.model.heldSlot;
    while (slot.children.length) slot.remove(slot.children[0]);
    if (kind) {
      const g = buildHeld(kind);
      g.traverse((o) => (o.castShadow = !o.userData.noShadow));
      // Measure in the model's own frame, before it joins the hand.
      gripBox.setFromObject(g);
      this.heldBox = gripBox.clone();
      this.gripZ = supportGripZ(weaponFamily({ kind: 'melee' }, kind), gripBox);
      this.heldTipZ = gripBox.max.z;
      this.heldFootZ = gripBox.min.z;
      // Which way the head spreads across the shaft: a carried axe or hammer stands that way up.
      this.heldWideX = gripBox.max.x - gripBox.min.x > gripBox.max.y - gripBox.min.y;
      // How far a bow's limbs reach from the grip: a carried bow dips its front limb only as far as this clears the ground.
      this.heldLimbY = Math.max(gripBox.max.y, -gripBox.min.y);
      this.heldProfile = comboStyle({}, kind) === 'greatsword' ? bladeProfile(g, gripBox.max.z) : null;
      slot.add(g);
    }
    this.bowStr = kind ? slot.getObjectByName('bowString') || null : null;
    this.nockArrow = null;
    if (this.bowStr && !this.tavern) {
      this.nockArrow = buildArrow();
      this.nockArrow.visible = false;
      slot.add(this.nockArrow);
    }
    const off = this.model.offhand;
    if (off) {
      while (off.children.length) off.remove(off.children[0]);
      if (DUAL_KINDS.has(kind)) {
        off.add(buildOffhand(kind));
      }
    }
    if (!this.sipping) this.syncSheath();
  }

  /**
   * Up into the saddle of a mount (src/data/mounts.js), or with null down out of it. Looks only: when a hunter may
   * ride is Game's call (Game.toggleMount); other hunters on World 1 are put up by their act (hunterAct.js).
   * `quiet` skips the cloud of dust (a rider just coming into view, a figure being cleared away).
   */
  setMount(kind, quiet = false) {
    kind = isMountKind(kind) ? kind : null;
    if (kind === this.mountKind) return;
    const m = this.model;
    const sp = this.sp;
    if (this.mountModel) {
      disposeHorseModel(this.mountModel);
      this.mountModel = null;
    }
    this.mountKind = kind;
    this.lastHoofPh = null;
    this.riderNo = null;
    // The horse is called up and sent off in a cloud of dust.
    if (!quiet) this.game.fx?.burst?.(this.pos.x, this.pos.y + 0.5, this.pos.z, [0xc9b68e, 0xa8916a, 0xd9c9a0], 16, 2.2, 0.11, 0.6, 1.2, 0.5);
    if (kind) {
      const horse = buildHorseModel(kind);
      horse.root.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      this.obj.add(horse.root);
      this.mountModel = horse;
      // Both hands go to the reins: the weapon goes back on its carry at once, the shield comes down.
      if (this.stow) this.endStow();
      this.showHeld(null);
      this.shielding = false;
      this.rideV = Math.hypot(this.mv.x, this.mv.z);
      return;
    }
    this.mountLift = 0;
    this.rideV = 0;
    // On foot again: the saddle's twist comes out of the legs and feet, the seat's tilt out of the body, and the
    // joints spring back to standing from where the saddle had them.
    for (const [leg, knee, ankle, key] of [[m.legL, m.kneeL, m.ankleL, 'L'], [m.legR, m.kneeR, m.ankleR, 'R']]) {
      const lx = leg.rotation.x;
      const lz = leg.rotation.z;
      leg.rotation.set(lx, 0, lz);
      ankle?.rotation.set(ankle.rotation.x, 0, 0);
      sp?.get('leg' + key).snap(lx);
      sp?.get('leg' + key + 'z').snap(lz);
      sp?.get('k' + key).snap(knee.rotation.x);
    }
    this.pivot.position.set(0, 0.55, 0);
    this.pivot.rotation.set(0, 0, 0);
    m.hip.position.y = m.hipY;
    this.torchLight.position.y = 1.6;
    // A tool or torch comes back to the hand; the weapon stays on its carry until it is wanted.
    if (this.wantHeld && this.wantHeld !== this.sheathKind) this.showHeld(this.wantHeld);
  }

  get facing() {
    return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  syncObj() {
    this.obj.position.copy(this.pos);
    this.obj.rotation.y = this.yaw;

  }

  /** Frost slows the hunter for a few seconds. */
  chill(t) {
    if (this.dead) return;
    if (!(this.chillT > 0)) this.game.hud.floatText(...this.game.screenOf(this.pos.x, this.pos.y + 2.3, this.pos.z), 'Chilled', 'gold');
    this.chillT = Math.max(this.chillT || 0, t);
  }

  heal(n) {
    // Nothing mends in the Colosseum: World 1 alone counts the health there.
    if (this.dead || !(n > 0) || this.game.mmo?.pvpMatchId) return;
    this.hp = Math.min(this.maxHp, this.hp + n);
  }

  /** returns true if damage was applied; dir is from attacker toward player */
  hurt(dmg, fromX, fromZ, knock = 4) {
    if (this.dead || this.invuln > 0 || this.state === 'roll' || this.blurT > 0) return false;
    const g = this.game;
    // A blow that finds a hidden hunter shows them (Shadow Dance keeps its dancer hidden).
    if (this.stealthT > 0) this.endStealth();
    // Silver and gold upgrades on the armor worn: 1% a step that the blow misses outright (World 1 rolls its own).
    const evade = g.progress?.gearBonus?.evade || 0;
    if (evade > 0 && Math.random() < evade) {
      this.invuln = 0.2;
      g.hud?.floatText?.(...g.screenOf(this.pos.x, this.pos.y + 1.9, this.pos.z), 'Evaded', 'gold');
      return false;
    }
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    const f = this.facing;
    const blocked = this.shielding && this.state !== 'attack' && (f.x * -dx + f.z * -dz) / d > 0.25 && this.stamina > 0;
    if (blocked) {
      this.spend(14 + dmg * 3);
      this.stamDelay = 0.9;
      this.knock.set((dx / d) * knock * 0.5, 0, (dz / d) * knock * 0.5);
      this.hurtFx(fromX, fromZ, true);
      g.punch(0.12);
      g.audio.block();
      g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 1.9, this.pos.z), 'Blocked', 'gold');
      this.noteAttacker(fromX, fromZ);
      if (g.progress.hasSkill('retaliation')) g.retaliate?.(fromX, fromZ, 6, 'melee');
      if (this.titanT > 0) {
        const before = this.hp;
        this.heal(Math.max(2, Math.round(this.maxHp * 0.04)));
        const got = Math.round(this.hp - before);
        if (got > 0) g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 2.3, this.pos.z), '+' + got, 'gold');
      }
      if (g.progress.hasSkill('sanctuary')) {
        const before = this.hp;
        this.heal(Math.max(1, Math.round(scaleHeal(3, this.maxHp) * (skillMods(g).spell || 1))));
        const got = Math.round(this.hp - before);
        if (got > 0) g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 2.3, this.pos.z), '+' + got, 'gold');
      }
      g.shake(0.08);
      this.invuln = 0.15;
      if (this.stamina <= 0) {
        this.stagger(0.6);
        g.hud.toast('Guard broken!', 1200);
      }
      return false;
    }
    const mods = skillMods(g);
    if (this.ironHits > 0 && this.ironT > 0) {
      this.ironHits--;
      dmg = 1;
    } else {
      const faith = this.faithT > 0 ? this.faithDr || 0 : 0;
      // Titan's Guard and Guardian of Light lift the usual ceiling on damage reduction.
      const cap = this.titanT > 0 || this.guardianT > 0 ? 0.82 : 0.72;
      const dr = Math.min(cap, this.reduction + (mods.dr || 0) + (this.shielding ? mods.blockDr || 0 : 0) + (this.bulwarkT > 0 ? 0.45 : 0) + (this.evasionT > 0 ? 0.5 : 0) + (this.enchBarrierT > 0 ? 0.3 : 0) + faith);
      dmg = mitigatedDamage(dmg, g.progress?.level?.('defense') || 1, dr);
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.invuln = 0.9;
    this.noteAttacker(fromX, fromZ);
    // Capstones and auras that answer a blow.
    if (this.retribT > 0) g.retaliate?.(fromX, fromZ, this.retribPower || 8, 'spell');
    if (this.guardianT > 0 && !(this.retribT > 0)) g.retaliate?.(fromX, fromZ, this.guardianPower || 10, 'spell');
    if (g.progress?.hasSkill?.('icebarrier')) g.retaliate?.(fromX, fromZ, 0, 'chill');
    // Armor enchantments that answer a blow (thorns, wards, barriers).
    if (this.hp > 0) onEnchantHurt(g, fromX, fromZ);
    this.hurtT = 0.4;
    const auto = !!g.debug?.autoAttack;
    this.knock.set((dx / d) * (auto ? 0 : knock), 0, (dz / d) * (auto ? 0 : knock));
    this.hurtFx(fromX, fromZ, false);
    g.punch(auto ? 0.1 : 0.28);
    g.audio.hurt();
    g.hud.hurtFlash();
    g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 1.9, this.pos.z), '-' + dmg, 'hurt');
    if (this.faithT > 0 && this.faithHeal > 0 && this.hp > 0) {
      const before = this.hp;
      this.heal(scaleHeal(this.faithHeal, this.maxHp));
      const got = Math.round(this.hp - before);
      if (got > 0) g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 2.35, this.pos.z), '+' + got, 'gold');
    }
    g.shake(auto ? 0.08 : 0.25);
    g.hitstop(0.07);
    if (this.state === 'gather') g.gather.cancel();
    if (!auto && (this.state === 'attack' || this.state === 'use')) this.setState('idle');
    // Phoenix: a killing blow leaves the hunter standing, once in a while.
    if (this.hp <= 0 && phoenixRebirth(g)) return true;
    if (this.hp <= 0) this.die();
    return true;
  }

  /**
   * The burst of a blow taken (red) or caught on the shield (white and gold) from (fromX, fromZ). Every screen
   * draws it: the hunter's own tells the world, and another hunter's figure plays it when told (src/net/hunterFx.js).
   */
  hurtFx(fromX, fromZ, blocked = false) {
    const g = this.game;
    if (!g?.fx) return;
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    if (blocked) {
      const f = this.facing;
      g.fx.impact(this.pos.x + f.x * 0.6, this.pos.y + 1, this.pos.z + f.z * 0.6, -dx / d, -dz / d, [0xffffff, 0xffe27a, 0x9fd8ff], 0.9);
    } else {
      g.fx.impact(this.pos.x, this.pos.y + 1.1, this.pos.z, dx / d, dz / d, [0xff4d5a, 0xffa0a8, 0xffffff], 0.22);
      g.fx.burst(this.pos.x, this.pos.y + 1.15, this.pos.z, [0xff4d5a, 0xffa0a8], 3, 1.05, 0.045, 0.22);
    }
    if (Number.isFinite(fromX) && Number.isFinite(fromZ)) {
      g.mmo?.sendHunterFx?.({ k: 'hurt', p: [Math.round(fromX * 100) / 100, 0, Math.round(fromZ * 100) / 100], ...(blocked ? { b: 1 } : {}) });
    }
  }

  /** Remembers where the last blow came from, for a companion on guard (it answers whoever hit you). */
  noteAttacker(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    this.attackedBy = { x, z, t: 6 };
  }

  stagger(t) {
    this.setState('stagger', t);
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.setState('dead', 9);
    this.deadFx = false;
    this.game.slowmo(0.7, 0.35);
    this.game.onPlayerDeath();
  }

  /** The flash of a hunter arriving by waygate, tome or ship, at their feet. */
  arriveFx() {
    const p = this.pos;
    this.game.fx.burst(p.x, p.y + 1.2, p.z, [0xd6f3ff, 0xffffff, 0x6fd6ff], 18, 2.6, 0.1, 0.5);
  }

  /** The character camp reuses the player object. Stop any action belonging to the old hunter. */
  leaveHunt() {
    this.setState('idle');
    this.dead = this.deadFx = this.shielding = false;
    this.pivot.rotation.set(0, 0, 0);
    this.vel.set(0, 0, 0);
    this.knock.set(0, 0, 0);
    this.vy = this.invuln = this.hurtT = this.chillT = this.stamDelay = 0;
    this.fury = 100;
    this.combo = this.comboT = this.castT = this.leapT = 0;
    this.leapLand = this.leapArm = this.stealthBreak = this.openerUsed = this.sureCrit = false;
    this.attackedBy = this.deathMark = this.attackItem = this.attackStep = null;
    this.bulwarkT = this.warcryT = this.packT = this.retribT = this.ironHits = this.ironT = 0;
    this.enchBarrierT = this.faithT = this.faithDr = this.faithHeal = 0;
    this.titanT = this.avatarT = this.guardianT = this.ascendT = this.mightT = 0;
    for (const key of ROGUE_TIMERS) this[key] = 0;
  }

  respawn(x, z) {
    this.dead = false;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.pos.set(x, this.game.world.heightAt(x, z), z);
    this.pivot.rotation.set(0, 0, 0);
    this.setState('idle');
    this.invuln = 2;
    this.syncObj();
  }

  setState(s, dur = 0) {
    if (this.state === 'roll' && s !== 'roll') this.rollAttack = null;
    const leavingDrink = this.sipping && !(s === 'use' && this.state !== 'use');
    if (leavingDrink) this.endSip();
    if (leavingDrink || (this.state === 'use' && s !== 'use')) this.potionDone = false;
    if (s !== 'attack') this.bufferedAttack = null;
    this.state = s;
    this.stateT = 0;
    this.stateDur = dur;
  }

  /** Show the bottle for a drink without forgetting the weapon in hand. */
  beginSip(kind) {
    this.sipping = true;
    this.sipFrom = this.heldKind || null;
    this.showHeld(POTION_HELD.has(kind) ? kind : 'potion');
  }

  /** The gulp lands. Safe to call twice. */
  grantDrink() {
    if (this.potionDone) return;
    this.potionDone = true;
    const g = this.game;
    const fx = this.useFx || { heal: 0, mana: 0 };
    if (fx.eat) g.audio.tone(320, 0.06, 'square', 0.1, 120);
    else g.audio.potion();
    if (fx.heal) {
      const before = this.hp;
      this.heal(fx.heal);
      const got = g.mmoFigure ? fx.heal : Math.round(this.hp - before);
      g.fx.burst(this.pos.x, this.pos.y + 1.3, this.pos.z, [0xff6a8a, 0xffc0cc, 0xffffff], 14, 1.8, 0.08, 0.9, -1.5, 0.6);
      if (got > 0) g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 2, this.pos.z), '+' + got, 'heal');
    }
    if (fx.mana || fx.manaOn) {
      const before = this.mana;
      this.mana = Math.min(this.maxMana, this.mana + fx.mana);
      // Another hunter's figure is told what their screen showed (their spirit is theirs).
      const got = g.mmoFigure ? fx.mana : Math.round(this.mana - before);
      g.fx.burst(this.pos.x, this.pos.y + 1.3, this.pos.z, [0x4ec8ff, 0xb8f0ff, 0xffffff], 14, 1.8, 0.08, 0.9, -1.5, 0.6);
      g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 2.3, this.pos.z), '+' + got, 'mana');
    }
  }

  /** Put back whatever the hand held before the drink. */
  endSip() {
    if (!this.sipping) return;
    this.grantDrink();
    this.sipping = false;
    const back = this.sipFrom;
    this.sipFrom = null;
    const bottle = POTION_HELD.has(this.heldKind);
    if (bottle) {
      if (this.heldKind !== back) this.showHeld(back);
    } else this.syncSheath();
  }

  /** Step back into sight: a blow given or taken. Shadow Dance keeps its dancer hidden until it ends. */
  endStealth() {
    this.stealthBreak = false;
    if (!(this.stealthT > 0)) return;
    this.stealthT = 0;
    this.sureCrit = false;
  }

  /** How fast this hunter runs just now, against their plain pace: Sprint, a creeping stealth, talents. */
  paceMul(g) {
    let mul = skillMods(g).run || 1;
    if (this.sprintT > 0) mul *= 1.5;
    // A Shrine of Haste (src/data/arenaSkills.js); World 1 lets nobody run faster than this.
    if (g.mmo?.pvpMatchId) mul = Math.min(1.75, mul * (1 + (g.mmo.coliseum?.skills?.rush || 0)));
    if (this.stealthT > 0 && !(this.danceT > 0) && !g.progress?.hasSkill?.('shadowcloak')) mul *= STEALTH_PACE;
    return mul;
  }

  /**
   * A hidden hunter is drawn as a faint shade of themselves, on their own screen and on everyone else's: each mesh
   * wears a see-through copy of its own material until they step back into sight.
   */
  veil(on) {
    if (!on && !this._veiled) return;
    this._veiled = on;
    this.obj.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
      if (on) {
        if (o.userData.unveiled) return;
        o.userData.unveiled = o.material;
        o.material = shadeOf(o.material);
      } else if (o.userData.unveiled) {
        o.material = o.userData.unveiled;
        o.userData.unveiled = null;
      }
    });
  }

  /** What this figure wears, in the copies it would wear hidden: only what has not been given out before. */
  shades() {
    const list = [];
    this.obj.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.userData.unveiled) return;
      if (!SHADED.has(o.material)) SHADED.set(o.material, new WeakSet());
      const given = SHADED.get(o.material);
      if (given.has(o.geometry)) return;
      given.add(o.geometry);
      list.push(Object.create(o, { material: { value: shadeOf(o.material) }, children: { value: [] } }));
    });
    return list;
  }

  /** A rogue's shade is made ready while they are in plain sight, so that slipping away costs no pause on any screen. */
  readyShades(dt) {
    const cls = this.game.player === this ? this.game.progress?.classId : this.lookOpts?.cls;
    if (this._veiled || cls !== 'rogue') return;
    this._shadeT = (this._shadeT || 0) - dt;
    if (this._shadeT > 0) return;
    this._shadeT = SHADE_LOOK;
    const list = this.shades();
    if (list.length) this.game.readyLook?.(list);
  }

  spend(n) {
    const used = Math.min(this.stamina, n);
    this.stamina = Math.max(0, this.stamina - n);
    if (used > 0) this.game.gather.train('stamina', staminaXp(used, this.game.progress?.level?.('stamina')));
  }

  beginGather(kind, x, z, face) {
    this.gatherKind = kind;
    this.gatherGo = { x, z };
    this.gatherFace = face;
    this.gatherReady = false;
    this.gAnim = null;
    this.setState('gather', 1e9);
  }

  endGather() {
    if (this.state === 'gather') this.setState('idle');
    this.gatherGo = null;
    this.gatherReady = false;
    this.gAnim = null;
  }

  /** Eat a gathered good from the bag. */
  tryEat(good) {
    if (this.dead || this.state === 'roll' || this.state === 'stagger' || this.state === 'attack' || this.state === 'use') return false;
    if (this.game.mmo?.pvpMatchId) {
      this.game.hud.toast('Consumables are disabled in the Colosseum', 1400);
      return false;
    }
    if (this.hp >= this.maxHp) {
      this.game.hud.toast('Already at full health', 1200);
      return false;
    }
    if (this.state === 'gather') this.game.gather.cancel();
    if (good.drink) {
      // A potion is drunk from a bottle held in the free hand, like the hotbar potions.
      this.useFx = { heal: scaleHeal(good.heal, this.maxHp), mana: 0 };
      this.beginSip(good.id);
    } else this.useFx = { heal: scaleHeal(good.heal, this.maxHp), mana: 0, eat: true };
    this.setState('use', 0.6);
    return true;
  }

  /** A refused swing, dodge or block says why, and not again for a couple of seconds. */
  tellNeed(kind) {
    const msg = staminaDeny(kind, this.stamina);
    if (!msg) return false;
    const now = this.game?.time || 0;
    if (this.needTold === kind && now - (this.needToldAt || 0) < 2.2) return true;
    this.needTold = kind;
    this.needToldAt = now;
    this.game?.hud?.toast?.(msg, 1100);
    return true;
  }

  tryAttack(item) {
    if (this.state === 'gather') this.game.gather.cancel();
    if (this.dead || this.state === 'stagger') return false;
    if (this.state === 'roll') {
      if (item?.kind === 'melee') {
        this.rollAttack = item;
        return true;
      }
      return false;
    }
    if (this.state === 'attack') return this.bufferAttack(item);
    // A drink plays in the free hand. Swinging still uses the weapon already selected.
    if (this.state === 'use' && !(this.sipping && item.kind !== 'use' && item.kind !== 'light' && item.kind !== 'none')) {
      return false;
    }
    if (item.kind === 'use' && this.game.mmo?.pvpMatchId) {
      this.game.hud.toast('Consumables are disabled in the Colosseum', 1400);
      return false;
    }
    if (item.kind === 'use') {
      // Health potions grow with the hunter's max health (src/data/healing.js); spirit potions do not.
      const heal = scaleHeal(item.heal || 0, this.maxHp);
      const mana = item.mana || 0;
      if (item.count <= 0) {
        this.game.hud.toast('Out of potions', 1200);
        return false;
      }
      if (heal && !mana && this.hp >= this.maxHp) {
        this.game.hud.toast('Already at full health', 1200);
        return false;
      }
      if (mana && !heal && this.mana >= this.maxMana) {
        this.game.hud.toast('Spirit already full', 1200);
        return false;
      }
      item.count--;
      this.useFx = { heal, mana };
      this.game.progress.setStock(item.id, item.count);
      this.beginSip(item.held);
      this.setState('use', 0.6);
      this.game.itemsChanged();
      return true;
    }
    if (item.kind === 'light' || item.kind === 'none') return false;
    // The Colosseum gives an archer their arrows: a match costs nobody their own, and no quiver runs dry in one.
    if (item.kind === 'ranged' && !item.proj && !item.spell && !this.game.mmo?.pvpMatchId) {
      if (!this.game.progress.hasArrow()) {
        this.game.hud.toast(this.game.progress.data.armor.quiver ? 'The quiver is empty' : 'Equip a quiver of arrows', 1400);
        return false;
      }
    }
    if (this.game.mmo?.pvpMatchId && (item.kind === 'melee' || item.kind === 'ranged')) {
      if (this.stamina < 3) return this.tellNeed('attack') && false;
      const { combat } = this.game.mmo.coliseum;
      // Too soon by a little is kept, and goes out the moment the weapon is ready.
      if (!combat.ready(item)) { combat.early(item); return false; }
      const met = this.game.mmo.pvpAttackNearest(combat.reach(item));
      if (!met && item.kind === 'ranged') return this.tellNoFoe();
      // Which of the weapon's three it is, World 1 and this screen count alike. A blade may swing at air, but not its finisher.
      const plain = item.kind === 'melee' && this.comboT > 0 ? (this.combo + 1) % 3 : 0;
      this.beginAttack(item, item.kind === 'ranged' ? 0 : !combat.on ? plain : met ? combat.chain.step : combat.swungAir(), false);
      return true;
    }
    if (this.stamina < 3) return this.tellNeed('attack') && false;
    this.beginAttack(item, this.comboT > 0 ? (this.combo + 1) % 3 : 0, false);
    return true;
  }

  /** An archer or caster in the Colosseum with nobody in reach or in sight. */
  tellNoFoe() {
    const t = this.game.time || 0;
    if (t - (this.noFoeAt ?? -9) > 1.6) {
      this.noFoeAt = t;
      this.game.hud.toast('No opponent in reach and in sight', 1100);
    }
    return false;
  }

  /**
   * Start one swing. Melee weapons pick the step of their own three-hit
   * combo; each step carries its own tempo, contact frame and footwork.
   */
  beginAttack(item, combo, hitDone) {
    this.drawWeapon();
    this.attackItem = item;
    this.attackId = (this.attackId || 0) + 1;
    this.combo = combo;
    this.attackHit = hitDone;
    this.bufferedAttack = null;
    this.spend(item.stam);
    this.stamDelay = 0.7;
    const mods = skillMods(this.game);
    const swing = (mods.speed ?? 1) * (this.game.mmo?.pvpMatchId ? 1 - (this.game.mmo.coliseum?.skills?.rush || 0) : 1);
    const melee = item.kind === 'melee';
    const step = melee || item.kind === 'ranged' ? comboStep(item, item.held || this.heldKind, combo) : null;
    this.attackStep = step;
    this.attackHitFrac = step ? step.hit : clamp((item.hit ?? item.dur * 0.6) / item.dur, 0.05, 0.9);
    // In a match the blade is there when World 1 says it is (src/data/arenaBlows.js).
    const due = this.game.mmo?.pvpMatchId ? this.game.mmo.coliseum?.combat?.swingFor(item, melee ? combo : 0, this.attackHitFrac) : 0;
    this.setState('attack', due || item.dur * swing * (step ? step.dur : 1));
    this.game.mmo?.sendCombatPose?.();
    // Whether its shot flies on through the first foe, so other screens' arrows stop where this one's does.
    const focus = item.style === 'staff' || item.style === 'wand' || item.style === 'tome';
    const pierce = item.kind === 'ranged' && !!((item.style === 'crossbow' && mods.pierce) || item.proj === 'crescent' || (mods.allPierce && !focus));
    // n: this swing's number, so other screens throw the same sparks off it (skillfx.js meleeSwing).
    this.game.mmo?.sendSwing?.({ combo, dur: this.stateDur, n: this.attackId & 0xffff, ...(pierce ? { pierce } : {}) });
    this.game.audio.swing(weaponFamily(item, item.held || this.heldKind));
  }

  /** A press during a swing's follow-through is held and chains into the next step. */
  bufferAttack(item) {
    const cur = this.attackItem;
    if (!cur || cur.kind !== 'melee' || item.kind !== 'melee') return false;
    if (!swingBufferReady(this.stateT, this.stateDur)) return false;
    this.bufferedAttack = item;
    return true;
  }

  tryRoll(dir) {
    if (this.state === 'gather' && !this.dead) this.game.gather.cancel();
    if (this.dead || this.state === 'roll' || this.state === 'stagger') return false;
    if (this.stamina < 18) return this.tellNeed('evade') && false;
    // In the Colosseum World 1 shields the roll, once in so long: a roll it would not shield is not made.
    if (this.game.mmo?.pvpMatchId) {
      if (!this.game.mmo.coliseum.evadeReady() || !this.game.mmo.sendPvp('pvp_roll')) return false;
      this.game.mmo.coliseum.evaded();
    }
    this.spend(Math.round(ROLL_STAMINA * (skillMods(this.game).rollCost || 1)));
    this.game.gather.train('agility', rollXp(this.game.progress?.level?.('agility')).agility);
    this.stamDelay = 0.8;
    this.rollDir.copy(dir.lengthSq() > 0.01 ? dir.clone().normalize() : this.facing);
    this.yaw = Math.atan2(this.rollDir.x, this.rollDir.z);
    this.setState('roll', 0.42);
    this.invuln = 0.38;
    this.rollPuff = 0;
    this.game.audio.evade();
    this.game.fx.dust(this.pos.x, this.pos.y, this.pos.z, 7, 1.8);
    return true;
  }

  /** In a match, before anything else in a frame: a strike pressed a little too soon goes out, or a guard follows a swing that has landed. */
  duelBeat(duel, inp) {
    duel.key(inp.shieldHeld);
    if (this.dead || this.game.uiBlocking) return;
    const done = this.state === 'idle' || (this.state === 'attack' && this.attackHit);
    if (!done) return;
    if (inp.shieldHeld && duel.mayGuard()) {
      duel.press = null;
      if (this.state === 'attack') this.setState('idle');
      return;
    }
    const item = duel.due();
    if (!item) return;
    this.setState('idle');
    this.game.faceForAction?.();
    this.tryAttack(item);
  }

  /** The guard as this hunter holds it, told to World 1 when it changes, and turned at once to whoever it is for. */
  duelGuard(duel) {
    this.guardYaw = this.shielding ? duel.facing() : null;
    if (this.shielding && !duel.holding && Number.isFinite(this.guardYaw)) this.yaw = this.guardYaw;
    duel.hold(this.shielding, this.yaw);
  }

  update(dt) {
    const g = this.game;
    const inp = g.input;
    const world = g.world;
    this.stateT += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.chillT > 0) {
      this.chillT = Math.max(0, this.chillT - dt);
      this.chillFx(dt);
    }
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    this.stamDelay = Math.max(0, this.stamDelay - dt);
    this.castT = Math.max(0, this.castT - dt);
    // Essence motes drawn out of a piece being disenchanted (the same code draws them on other screens).
    tickDisenchantFx(g, this, dt);
    // Carving, fletching and stringing: the local hunter keeps the work's pose going while its bar runs and lets it
    // go while walking or fighting; tickWorkFx (on every screen) holds the props and throws the shavings.
    if (g.player === this && g.work) this.keepWork(g);
    tickWorkFx(g, this, dt);
    // Walking off, swinging or rolling stops a disenchant and keeps the piece (Game.disenchantPiece).
    if (g.disenchanting && g.player === this && this.castT > 0 && disenchantGradeOf(this.castAnim) && (this.dead || this.moveAmt > 0.3 || this.state === 'attack' || this.state === 'roll')) g.cancelDisenchant?.('Disenchanting stopped. The piece is kept.');
    this.bulwarkT = Math.max(0, this.bulwarkT - dt);
    this.ironT = Math.max(0, this.ironT - dt);
    if (this.ironT <= 0) this.ironHits = 0;
    this.faithT = Math.max(0, (this.faithT || 0) - dt);
    if (this.faithT <= 0) {
      this.faithDr = 0;
      this.faithHeal = 0;
    }
    this.warcryT = Math.max(0, this.warcryT - dt);
    this.packT = Math.max(0, this.packT - dt);
    // Blows struck out of hiding this frame have all landed: now the hunter is seen.
    if (this.stealthBreak) {
      this.endStealth();
      this.revealT = SMOKE_REVEAL;
    }
    for (const key of ROGUE_TIMERS) if (this[key] > 0) this[key] = Math.max(0, this[key] - dt);
    if (this.deathMark && ((this.deathMark.t -= dt) <= 0 || this.deathMark.mon?.dead)) this.deathMark = null;
    this.retribT = Math.max(0, (this.retribT || 0) - dt);
    if (this.attackedBy && (this.attackedBy.t -= dt) <= 0) this.attackedBy = null;
    for (const k of Object.keys(this.cds)) {
      this.cds[k] -= dt;
      if (this.cds[k] <= 0) delete this.cds[k];
    }
    // A swing, a roll, a cast, gathering, a fall or the shield brings a rider down first (Game.dismount); drinking
    // from the bag can be done in the saddle.
    if (this.mountKind && (this.dead || (this.state !== 'idle' && this.state !== 'use') || this.castT > 0 || this.leapArm || this.leapT > 0 || (inp.shieldHeld && !g.uiBlocking))) g.dismount?.();

    if (!this.dead) {
      if (this.stamDelay <= 0 && !(this.shielding && this.state === 'idle')) this.stamina = Math.min(this.maxStamina, this.stamina + 34 * (skillMods(g).staminaRegen || 1) * dt);
      this.mana = Math.min(this.maxMana, this.mana + 1.6 * (skillMods(g).manaRegen || 1) * dt);
      this.fury = Math.min(100, this.fury + (1.2 + (skillMods(g).furyRegen || 0)) * dt);
    }

    const cy = g.cam.yaw;
    // Movement stays camera-relative in both modes. Strafing changes facing, not controls.
    const moveYaw = cy;
    const right = new THREE.Vector3(Math.cos(moveYaw), 0, -Math.sin(moveYaw));
    const fwd = new THREE.Vector3(-Math.sin(moveYaw), 0, -Math.cos(moveYaw));
    const want = new THREE.Vector3();
    if (!this.dead && !g.uiBlocking) want.addScaledVector(right, inp.moveX).addScaledVector(fwd, -inp.moveY);
    const inputMag = Math.min(1, want.length());

    // In a match a guard is worn down by blows and not by stamina, and may follow a swing as soon as it has landed.
    const duel = g.mmo?.pvpMatchId && g.mmo.coliseum?.combat?.on ? g.mmo.coliseum.combat : null;
    if (duel) this.duelBeat(duel, inp);
    const canGuard = !this.dead && (this.state === 'idle' || this.state === 'shield') && !g.uiBlocking;
    if (inp.shieldHeld && canGuard && !duel && this.stamina <= 4) this.tellNeed('block');
    const wantShield = inp.shieldHeld && canGuard && (duel ? duel.mayGuard() : this.stamina > 4);
    this.shielding = wantShield;
    if (duel) this.duelGuard(duel);
    if (wantShield && this.state === 'idle') this.state = 'idle';
    this.dressHands();

    let speed = 0;
    const moveDir = new THREE.Vector3();
    // Agility, and enchantments of swiftness (src/systems/enchanting.js keeps g.enchantState fresh).
    // On even footing everybody runs as fast as everybody else (src/data/evenFooting.js).
    const agi = g.evenFooting ? agilitySpeed(EVEN_LEVEL) : agilitySpeed(g.progress.level('agility')) * (1 + (g.enchantState?.mods?.speed || 0));
    switch (this.state) {
      case 'roll': {
        const t = this.stateT / this.stateDur;
        speed = 9.5 * agi * (1 - t * 0.55);
        moveDir.copy(this.rollDir);
        if (this.stateT >= this.stateDur) {
          const held = inp.attackHeld ? g.items?.[g.sel] : null;
          const next = this.rollAttack || (held?.kind === 'melee' ? held : null);
          this.setState('idle');
          if (next?.kind === 'melee') {
            this.game.faceForAction?.();
            this.tryAttack(next);
          }
        }
        break;
      }
      case 'attack': {
        const it = this.attackItem;
        const step = this.attackStep;
        const t = this.stateT / this.stateDur;
        const hitT = this.attackHitFrac;
        if (!this.attackHit && t >= hitT) {
          this.attackHit = true;
          this.doAttackHit(it);
        }
        // Footwork belongs to the step: jabs skip in, finishers drive through.
        const lunge = step ? stepLunge(step, t) * (inputMag > 0.1 ? 1.1 : 1) : 0;
        speed = lunge + inputMag * 1.3;
        moveDir.copy(this.facing);
        if (lunge < 0.05 && inputMag > 0.1) {
          moveDir.copy(want).normalize();
          speed = inputMag * (t > hitT ? 1.6 : 1.1);
        }
        const next = chainAttack({
          buffered: this.bufferedAttack,
          held: inp.attackHeld,
          item: it,
          hit: this.attackHit,
          t,
          cancel: step?.cancel,
          blocked: g.uiBlocking,
        });
        if (next || this.stateT >= this.stateDur) {
          this.comboT = step ? step.window : 0.45;
          this.bufferedAttack = null;
          this.setState('idle');
          if (next) {
            this.game.faceForAction?.();
            this.tryAttack(next);
          }
        }
        break;
      }
      case 'use': {
        speed = inputMag * 1.4;
        moveDir.copy(want);
        if (this.mountKind) speed = this.rideSpeed(want, inputMag, moveDir);
        if (!this.potionDone && this.stateT > 0.3) this.grantDrink();
        if (this.stateT >= this.stateDur) this.setState('idle');
        break;
      }
      case 'gather': {
        if (inputMag > 0.35 || this.hurtT > 0.3) {
          g.gather.cancel();
          break;
        }
        const go = this.gatherGo;
        if (go && !this.gatherReady) {
          const dx = go.x - this.pos.x;
          const dz = go.z - this.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.16 && this.stateT < 4.5) {
            moveDir.set(dx / d, 0, dz / d);
            speed = Math.min(3.8, 0.9 + d * 5);
          } else this.gatherReady = true;
        }
        break;
      }
      case 'stagger':
        if (this.stateT >= this.stateDur) this.setState('idle');
        break;
      case 'dead':
        break;
      default: {
        if (this.mountKind) speed = this.rideSpeed(want, inputMag, moveDir);
        else if (inputMag > 0.05) {
          moveDir.copy(want).normalize();
          speed = 4.7 * agi * inputMag * (this.shielding ? 0.5 : 1) * this.paceMul(g);
        }
      }
    }

    if (this.state !== 'roll') speed *= this.wadePace();
    if (this.chillT > 0 && this.state !== 'roll') speed *= 0.6;
    if (this.leapT > 0) {
      this.leapT -= dt;
      speed = 13;
      moveDir.copy(this.leapDir);
    }

    const prevAlong = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw);
    const rate = this.state === 'roll' ? 45 : this.state === 'attack' ? 26 : speed > 0 ? 15 : 12;
    if (this.mountKind) {
      // A horse gathers pace and pulls up over a second or so, and carries it along its own heading.
      this.rideV += (speed - this.rideV) * Math.min(1, dt * (speed > this.rideV ? 1.8 : 2.6));
      this.mv.set(moveDir.x * this.rideV, 0, moveDir.z * this.rideV);
    } else {
      this.mv.x += (moveDir.x * speed - this.mv.x) * Math.min(1, dt * rate);
      this.mv.z += (moveDir.z * speed - this.mv.z) * Math.min(1, dt * rate);
    }
    this.vel.copy(this.mv).add(this.knock);
    this.knock.multiplyScalar(Math.max(0, 1 - dt * 9));
    this.moveBy(this.vel.x * dt, this.vel.z * dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    if (!this.dead && this.speed < 0.35 && this.state !== 'roll') this.stillT = Math.min(2.5, this.stillT + dt);
    else this.stillT = 0;
    if (dt > 1e-4) {
      const along = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw);
      this.accSm += ((along - prevAlong) / dt - this.accSm) * Math.min(1, dt * 9);
    }
    const yawBefore = this.yaw;

    if (!this.dead && this.state !== 'roll' && this.state !== 'attack') {
      let target = this.yaw;
      if (this.mountKind) {
        // The horse turns to the way wanted, more slowly than a hunter on foot; mouse aim does not swing it about.
        if (inputMag > 0.1) target = Math.atan2(want.x, want.z);
      } else if (this.state === 'gather') {
        if (this.gatherReady) target = this.gatherFace;
        else if (speed > 0.2) target = Math.atan2(moveDir.x, moveDir.z);
      } else if (duel && this.shielding && Number.isFinite(this.guardYaw)) {
        // Behind a raised guard a hunter faces whoever it is raised against.
        target = this.guardYaw;
      } else if (!inp.touch && inp.strafe && !inp.aim?.has) {
        // Strafe input never changes heading; mouse movement can still aim the hunter.
        target = this.yaw;
      } else if (!inp.touch && inp.aim?.has && this.aimDir) {
        // Desktop mouse-look continuously controls character facing, including while strafing.
        target = Math.atan2(this.aimDir.x, this.aimDir.z);
      } else if (this.shielding || (inp.attackHeld && !inp.touch)) {
        if (this.aimDir) target = Math.atan2(this.aimDir.x, this.aimDir.z);
      } else if (inputMag > 0.1) target = Math.atan2(moveDir.x, moveDir.z);
      this.yaw += angDiff(this.yaw, target) * Math.min(1, dt * (this.mountKind ? 6 : 16));
    }
    if (dt > 1e-4) this.yawRate += (clamp(angDiff(yawBefore, this.yaw) / dt, -14, 14) - this.yawRate) * Math.min(1, dt * 8);

    this.updateGround(dt);

    if (this.state === 'idle' && this.speed > 3.4 && !this.inOpenWater && !this.mountKind) {
      this.runAcc = (this.runAcc || 0) + this.speed * dt;
      if (this.runAcc >= 12) {
        this.runAcc -= 12;
        g.gather.train('agility', runXp(g.progress?.level?.('agility')));
      }
    }
    this.stride(dt);
    this.tickSheath(dt);
    this.torchOn = g.items[g.sel].id === 'torch';
    this.presentBody(dt);
  }

  /*
   * From here to moveBy: how the hunter LOOKS, and nothing else. Other hunters on World 1 are drawn by these same
   * methods (src/entities/remote.js drives a Player with the state its owner sends), so whatever is added here shows
   * on every screen. Keep game rules out of them.
   */

  /** Shield, off-hand weapon and book: on the arm, on the back or hidden, from what is held. */
  dressHands() {
    const dualHeld = DUAL_KINDS.has(this.heldKind);
    const heldFamily = weaponFamily({ kind: 'melee' }, this.heldKind);
    const twoHandHeld = isTwoHandedFamily(heldFamily);
    // The shield goes on the arm with the weapon: while blocking, and whenever a one-handed weapon is drawn
    // (attacking or walking with it out). When the weapon goes back on the back, so does the shield.
    const weaponOut = !!this.heldKind && this.heldKind === this.sheathKind;
    const shieldOnArm = this.shielding || (!!this.armorWorn?.shield && weaponOut && !dualHeld && !twoHandHeld);
    if (this.model.shieldG) this.model.shieldG.visible = shieldOnArm;
    if (this.model.shieldBack) this.model.shieldBack.visible = !shieldOnArm;
    if (this.model.offhand) this.model.offhand.visible = dualHeld && !this.shielding;
    if (this.model.bookG) this.model.bookG.visible = !dualHeld && !twoHandHeld && !this.shielding && !bagOut(this);
  }

  /** Frost rising off a chilled hunter. */
  chillFx() {
    // On World 1's clock with this hunter's dice: the same frost off the same hunter on every screen.
    for (const { R } of actorEvents(this, (this.chillEv = this.chillEv || {}), 14, 'chill')) {
      this.game.fx.emit(this.pos.x + (R() - 0.5) * 0.7, this.pos.y + 0.3 + R() * 1.4, this.pos.z + (R() - 0.5) * 0.7, 0, 0.5, 0, R() < 0.5 ? 0xbfeaff : 0xffffff, 0.07, 0.5, -0.3);
    }
  }

  /** The stride from the hunter's speed, with footfall and roll dust. */
  stride(dt) {
    const g = this.game;
    const moving = this.speed > 0.4 && this.state !== 'dead';
    this.moveAmt = lerp(this.moveAmt, moving ? clamp(this.speed / 4.7, 0.3, 1.4) : 0, Math.min(1, dt * 12));
    this.cycle += dt * (this.speed * gaitRate(this.moveAmt) + 0.01);
    // The way travelled, from where the hunter really went (the same on every screen); a step across the map is none.
    const at = this.wayAt || (this.wayAt = { x: this.pos.x, z: this.pos.z });
    const gx = this.pos.x - at.x;
    const gz = this.pos.z - at.z;
    at.x = this.pos.x;
    at.z = this.pos.z;
    if (dt > 1e-4) {
      const own = moving && this.state !== 'roll' && !this.mountModel && gx * gx + gz * gz < 4;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      steerLegs(this.way, own ? (gx * cos - gz * sin) / dt : 0, own ? (gx * sin + gz * cos) / dt : 0, dt);
    }
    if (this.mountModel) {
      this.hoofBeats();
      return;
    }
    const foot = Math.floor(this.cycle / Math.PI);
    if (foot !== this.footIdx) {
      this.footIdx = foot;
      if (moving && (this.state === 'idle' || this.state === 'use' || this.state === 'gather') && this.speed > 1.2) {
        if (this.wading) g.audio.splash?.();
        else {
          g.audio.step();
          if (this.speed > 3) g.fx.dust(this.pos.x - Math.sin(this.yaw) * 0.1, this.pos.y, this.pos.z - Math.cos(this.yaw) * 0.1, 2, 0.7);
        }
      }
    }
    // Skid dust on a hard stop, puffed on World 1's clock (FX.dust throws the same dust at the same spot everywhere).
    if (this.state === 'idle' && this.accSm < -22 && this.speed > 2.4 && !this.wading) {
      for (const _ of actorEvents(this, (this.skidEv = this.skidEv || {}), 40, 'skid')) g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 2, 1.2);
    }
    if (this.state === 'roll') {
      this.rollPuff -= dt;
      if (this.rollPuff <= 0) {
        this.rollPuff = 0.06;
        g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 2, 0.8);
      }
    }
  }

  /** In the saddle the horse's own stride (posed in poseRider) sets the beat: a knock for each hoof, dust at a run. */
  hoofBeats() {
    const h = this.mountModel;
    const ph = h.phase;
    const from = this.lastHoofPh ?? ph;
    this.lastHoofPh = ph;
    if (this.state === 'dead') return;
    if (this.speed < 0.6) this.horseWaits(h);
    if (this.speed < 0.6 || !hoofFalls(h, from, ph)) return;
    const g = this.game;
    if (this.wading) {
      g.audio.splash?.();
      return;
    }
    g.audio.hoof?.();
    // The dust goes up from the hoof that came down, or from behind a mount that does not say which.
    const [x, y, z] = h.gone ? h.gone.at.toArray() : [this.pos.x - Math.sin(this.yaw) * 0.8, this.pos.y, this.pos.z - Math.cos(this.yaw) * 0.8];
    if (this.speed > 5) g.fx.dust(x, y, z, 2, 0.9);
    // A token warhorse at a run (the same pace that raises the dust, so every screen agrees) strikes motes of its token's colours from the ground, one colour to a hoof.
    const sparks = MOUNTS[this.mountKind]?.sparks;
    if (sparks && this.speed > 5) {
      this.hoofN = ((this.hoofN || 0) + 1) % sparks.length;
      strikeLight(this.mountKind, g.fx, { x, y, z }, this.yaw, this.hoofN, sparks);
    }
  }

  /** A horse that stands about: a knock when it stamps, more when it comes down from rearing, and its breath as it snorts. */
  horseWaits({ gone, parts, nose }) {
    if (!gone) return;
    const g = this.game;
    if (gone.thud) {
      if (this.wading) g.audio.splash?.();
      else {
        g.audio.hoof?.();
        const hard = gone.thud > 0.5;
        g.fx.dust(gone.at.x, gone.at.y, gone.at.z, hard ? 7 : 2, hard ? 1.8 : 0.7);
      }
      gone.thud = 0;
    }
    if (gone.snort) {
      const at = parts.head.localToWorld(RIG_V1.copy(nose));
      g.fx.dust(at.x, at.y - 0.05, at.z, 5, 0.6, 0xc9d2dc);
      gone.snort = false;
    }
    gone.fell = 0;
  }

  /** Draw and sheath, the body pose, the weapon trail, the hurt flush, the blink of a hunter just hit, the torch. */
  presentBody(dt) {
    this.tickStow(dt);
    tickBury(this, dt);
    tickStation(this, dt);
    this.pose(dt);
    // Crafting props follow the body as just posed (src/systems/craftWork.js).
    if (this._workHeld) aimWork(this);
    if (this.game.started) this._modelReady = true;
    this.syncObj();
    // The rotisserie, the bag at the side and the fish in the hand follow the body where it now stands.
    tickSpit(this, dt);
    tickCatch(this, dt);
    this.updateTrail(dt);

    if (this.hurtT > 0) {
      const k = Math.min(1, this.hurtT / 0.4);
      this.model.mat.emissive.setRGB(0.26 * k, 0.04 * k, 0.03 * k);
    } else this.model.mat.emissive.setRGB(0, 0, 0);
    if (this.invuln > 0 && this.hurtT <= 0 && this.state !== 'roll') {
      this.obj.visible = Math.floor(this.invuln * 18) % 2 === 0 || this.invuln > 1.4;
    } else this.obj.visible = true;
    // Whoever watches a match in the Colosseum is not on the sand (src/systems/coliseum.js).
    if (this.game.mmo?.coliseum?.spectating) this.obj.visible = false;
    this.veil(isHidden(this));
    this.readyShades(dt);

    this.torchLight.intensity = this.torchOn ? 2.4 + Math.sin(this.game.time * 14) * 0.25 : 0;
  }

  /**
   * Pace in the saddle for the keys or stick held: the mount's own speed (agility and swiftness help a hunter on
   * foot only), eased while the horse swings round to a new heading. A horse runs the way it faces: moveDir is set
   * to that.
   */
  rideSpeed(want, inputMag, moveDir) {
    moveDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    if (inputMag <= 0.05) return 0;
    const off = Math.abs(angDiff(this.yaw, Math.atan2(want.x, want.z)));
    return (MOUNTS[this.mountKind]?.speed || 0) * inputMag * clamp(1.25 - off * 0.45, 0.35, 1);
  }

  moveBy(dx, dz) {
    const w = this.game.world;
    const r = this.mountKind ? MOUNT_R : R;
    const tryAxis = (nx, nz, y = this.pos.y) =>
      w.canStep(nx, nz, y) && w.canStep(nx + r, nz, y) && w.canStep(nx - r, nz, y)
      && w.canStep(nx, nz + r, y) && w.canStep(nx, nz - r, y);
    // A save from before the depth limit may start in the middle of a lake.
    // Only search on an invalid start, and keep the move local to this shoreline.
    if (w.waterDepthAt?.(this.pos.x, this.pos.z) > MAX_WADE_DEPTH) {
      search: for (let d = 0.5; d <= 16; d += 0.5) {
        const samples = Math.ceil(2 * Math.PI * d / 0.6);
        for (let j = 0; j < samples; j++) {
          const a = j * 2 * Math.PI / samples;
          const x = this.pos.x + Math.cos(a) * d;
          const z = this.pos.z + Math.sin(a) * d;
          const y = w.heightAt(x, z);
          if (!tryAxis(x, z, y) || w.resolve({ x, z }, r)) continue;
          Object.assign(this.pos, { x, y, z });
          this.vy = 0;
          break search;
        }
      }
    }
    // A roll, knockback or long frame must not jump over a narrow channel.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4));
    for (let i = 0; i < steps; i++) {
      const { x, z } = this.pos;
      // Feet on a sloping beach stand under the plan's own height there. What can be climbed goes by the plan.
      const y = this.pos.y + Math.max(0, w.heightAt(x, z) - (w.footAt?.(x, z) ?? Infinity));
      const nx = x + dx / steps;
      const nz = z + dz / steps;
      if (tryAxis(nx, nz, y)) {
        this.pos.x = nx;
        this.pos.z = nz;
      } else if (tryAxis(nx, z, y)) this.pos.x = nx;
      else if (tryAxis(x, nz, y)) this.pos.z = nz;
      // A shore prop can push the hunter sideways off a valid step.
      if (w.resolve(this.pos, r) && !tryAxis(this.pos.x, this.pos.z, y) && w.isWater?.(this.pos.x, this.pos.z)) {
        this.pos.x = x;
        this.pos.z = z;
        break;
      }
    }
  }

  /** Both the local hunter and remote figures splash at the local waterline. */
  updateWading(h) {
    const depth = this.game.world?.waterDepthAt?.(this.pos.x, this.pos.z, h) ?? 0;
    this.wadeSurface = h + depth;
    this.wadeDepth = clamp(this.wadeSurface - this.pos.y, 0, Math.min(depth, MAX_WADE_DEPTH));
    this.wading = this.wadeDepth > 0.01;
    this.inOpenWater = this.wading && !!this.game.world.landAt?.(this.pos.x, this.pos.z);
  }

  /**
   * How much of a hunter's pace is left in water: less, the deeper it is. Only out in the open lands: the water on a
   * den's floor ripples and splashes, and a fight in it goes as it would on dry stone.
   */
  wadePace() {
    return this.inOpenWater ? 1 - 0.52 * this.wadeDepth / MAX_WADE_DEPTH : 1;
  }

  updateGround(dt) {
    const w = this.game.world;
    const target = (w.footAt || w.heightAt).call(w, this.pos.x, this.pos.z);
    if (target > this.pos.y) {
      this.pos.y += (target - this.pos.y) * Math.min(1, dt * 20);
      if (target - this.pos.y < 0.01) this.pos.y = target;
      this.vy = 0;
    } else {
      this.vy -= 26 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= target) {
        if (this.leapArm && this.vy < 0) {
          this.leapArm = false;
          this.leapT = 0;
          this.leapLand = true;
        }
        if (this.vy < -4.5) this.landT = clamp(-this.vy * 0.012, 0.04, 0.16);
        const landed = landPunch(this.vy);
        if (landed) this.game.punch?.(landed);
        if (this.vy < -7) {
          this.game.fx.burst(this.pos.x, target + 0.1, this.pos.z, [0xd9c9a0, 0x9bd06a], 8, 2, 0.1, 0.4);
        }
        this.pos.y = target;
        this.vy = 0;
      }
    }
    this.updateWading(target);
    this.wadeFx(dt);
  }

  /** Ripples round a hunter wading. */
  wadeFx(dt) {
    // Ripples on World 1's clock: the same rings round the same wading hunter on every screen.
    if (this.wading && this.speed > 1) {
      for (const _ of actorEvents(this, (this.wadeEv = this.wadeEv || {}), 14, 'wade')) this.game.fx.ring(this.pos.x, this.wadeSurface + 0.025, this.pos.z, 0xbfeaff, 6, 1.3, 0.07, 0.45);
    }
  }

  doAttackHit(it) {
    // World 1 counts a swing once on each foe by its number, so only the swing's own contact is sent with it
    // (src/net/mmo.js attackMonster): a skill cast beside it is a blow of its own.
    this.swingContact = it.kind === 'melee' ? this.attackId : null;
    try {
      this.landAttack(it);
    } finally {
      this.swingContact = null;
    }
  }

  landAttack(it) {
    const g = this.game;
    const f = this.facing;
    const mods = skillMods(g);
    // A swing or a shot gives a hidden hunter away, hit or miss, once this frame's blows have been counted.
    if (this.stealthT > 0) this.stealthBreak = true;
    if (it.kind === 'melee') {
      const step = this.attackStep;
      const knockMult = step?.knock ?? (this.combo === 2 ? 1.5 : 1);
      const reach = it.reach * (step?.reach ?? (this.combo === 2 ? 1.2 : 1));
      const around = step?.arc === 'full';
      meleeSwing(g, this, it, this.combo, reach, step?.fx);
      let hits = 0;
      let first = null;
      for (const m of g.monsters) {
        if (!swingReaches(m, this.pos, f, it, reach, around)) continue;
        const dx = m.x - this.pos.x;
        const dz = m.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        const { damage: dmgOut, crit } = rollMeleeDamage(it, this.combo, mods);
        g.strikeMonster(m, dmgOut, dx / (d || 1), dz / (d || 1), it.knock * (mods.knock || 1) * knockMult, crit);
        // Venom Coating goes through applyPoison, so Paralytic Toxin slows on blade hits too.
        if (mods.poison && !m.dead) applyPoison(g, m, 4, 4);
        // Crippling Poison on the blade: the wound festers and the foe drags.
        if (this.cripT > 0 && !m.dead) {
          m.afflict('poison', 4 + (mods.poisonTime || 0), (this.cripDps || 5) + (mods.poisonBonus || 0));
          m.afflict('slow', 3, this.cripSlow || 0.6);
        }
        hits++;
        first ||= { m, dmgOut, crit };
      }
      // Blade Flurry: the same cut carries on into a second foe beside the first.
      if (first && this.flurryT > 0) {
        let near = null;
        let nd = 3.2;
        for (const m of g.monsters) {
          if (!m || m.dead || m === first.m || swingReaches(m, this.pos, f, it, reach, around)) continue;
          const d = Math.hypot(m.x - first.m.x, m.z - first.m.z);
          if (d < nd) {
            nd = d;
            near = m;
          }
        }
        if (near) {
          const dx = near.x - this.pos.x;
          const dz = near.z - this.pos.z;
          const d = Math.hypot(dx, dz) || 1;
          g.strikeMonster(near, Math.max(1, Math.round(first.dmgOut * 0.6)), dx / d, dz / d, it.knock * 0.5, false);
          SKILLFX.flurryCut(g, this, first.m, near);
          const at = (m) => [m.x, m.y + (m.hover || 0) + 1, m.z].map((v) => Math.round(v * 100) / 100);
          g.mmo?.sendHunterFx?.({ k: 'flurry', p: at(first.m), q: at(near) });
        }
      }
      // Relentless Strikes: every third blow that lands gives a little breath back.
      if (hits && g.progress?.hasSkill?.('relentless')) {
        this.landed = (this.landed || 0) + 1;
        if (this.landed % 3 === 0) this.stamina = Math.min(this.maxStamina, this.stamina + 8);
      }
      if (this.combo === 2) {
        const sx = this.pos.x + f.x * reach * 0.75;
        const sz = this.pos.z + f.z * reach * 0.75;
        g.fx.shockwave(sx, this.pos.y, sz, 0xd9c9a0, 1.6);
        g.shake(0.2);
        g.punch(0.2);
      }
      if (!hits) {
        g.fx?.dust?.(this.pos.x + f.x * reach * 0.65, this.pos.y + 0.15, this.pos.z + f.z * reach * 0.65, 4, 1.1);
      }
      if (hits) {
        g.hitstop(0.05 + Math.min(0.06, hits * 0.02) + (this.combo === 2 ? 0.04 : 0));
        g.shake(this.combo === 2 ? 0.3 : 0.18);
        g.punch(this.combo === 2 ? 0.34 : 0.16);
        this.fury = Math.min(100, this.fury + Math.round(7 * mods.furyGain) * hits);
        g.audio.hit(weaponFamily(it, it.held || this.heldKind));
      }
    } else if (it.kind === 'ranged') {
      const focus = it.style === 'staff' || it.style === 'wand' || it.style === 'tome';
      let dmg = it.dmg + (it.style === 'crossbow' ? mods.flatRanged || 0 : 0);
      let aimed = false;
      if (mods.deadeye && this.stillT > (mods.deadeyeTime || 0.7) && !focus) {
        dmg = Math.round(dmg * 1.8);
        aimed = true;
        this.stillT = 0;
        g.hud.floatText(...g.screenOf(this.pos.x, this.pos.y + 2.2, this.pos.z), 'Aimed', 'crit');
      }
      const pierce = (it.style === 'crossbow' && mods.pierce) || it.proj === 'crescent' || (mods.allPierce && !focus);
      if (it.proj) {
        g.spawnProjectile({ owner: 'player', ...this.shotOf(it, f), dmg, pierce, crit: aimed });
        g.audio.release(weaponFamily(it, it.held || this.heldKind));
      } else {
        // In the Colosseum the arrow is not the hunter's own.
        const arena = !!g.mmo?.pvpMatchId;
        const arrow = arena || g.progress.drawArrow();
        if (!arrow) return;
        const shot = { owner: 'player', ...this.shotOf(it, f), dmg, crit: aimed, pierce };
        if (!arena) g.arrowShot?.(shot, arrow);
        g.spawnProjectile(shot);
        g.audio.release(weaponFamily(it, it.held || this.heldKind));
      }
    } else if (it.kind === 'throw') {
      if (it.count <= 0) return;
      it.count--;
      g.itemsChanged();
      g.spawnProjectile({ owner: 'player', kind: 'stone', x: this.pos.x + f.x * 0.5, y: this.pos.y + 1.3, z: this.pos.z + f.z * 0.5, vx: f.x * 12, vz: f.z * 12, vy: 3.5, dmg: it.dmg, life: 1.4, r: 0.4, gravity: 12 });
    }
  }

  /**
   * The flight of a shot from a ranged weapon in this hunter's hand: what flies, from where, how fast, how it arcs
   * and homes. Damage is the caller's. Another hunter's figure looses the very same shot (src/net/remoteFx.js).
   */
  shotOf(it, f) {
    if (it.proj) {
      const focus = it.style === 'staff' || it.style === 'wand' || it.style === 'tome';
      const sp = it.proj === 'gloom' ? 12 : it.proj === 'bolt' ? 16 : 18;
      const lava = it.proj === 'lavabolt' || it.proj === 'waterbolt' || it.proj === 'sapbolt' || it.proj === 'wickerbolt';
      const mz = this.muzzle(f, 0.6, 1.2);
      return { kind: it.proj, spell: focus, x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * (lava ? sp * 0.72 : sp), vz: mz.dz * (lava ? sp * 0.72 : sp), vy: lava ? 4.2 : 0, gravity: lava ? 14 : 0, life: it.proj === 'gloom' ? 2.6 : lava ? 1.8 : 1.5, r: lava ? 0.58 : 0.5, homing: it.proj === 'gloom' ? 3.2 : it.proj === 'wispbolt' ? 1.4 : 0 };
    }
    const mz = this.muzzle(f, 0.5, 1.15);
    return { kind: 'arrow', x: mz.x, y: mz.y, z: mz.z, vx: mz.dx * (it.style === 'crossbow' ? 26 : 20), vz: mz.dz * (it.style === 'crossbow' ? 26 : 20), life: 1.3, r: 0.35 };
  }

  /** The bare-handed spirit bolt (castBolt), from this hunter. */
  boltShot() {
    const f = this.facing;
    return { kind: 'bolt', spell: true, x: this.pos.x + f.x * 0.6, y: this.pos.y + 1.15, z: this.pos.z + f.z * 0.6, vx: f.x * 15, vz: f.z * 15, life: 1.2, r: 0.5, pierce: true };
  }

  /** The bare-handed fury: a war cry and a whirlwind round this hunter. */
  furyFx() {
    SKILLFX.warcry(this.game, this, 5.5, 0);
    SKILLFX.whirlwind(this.game, this, 4.6, 0xffb347, 0xfff0b0);
  }

  /**
   * Where a shot leaves the weapon: the arrow rest of a bow, the nose of a
   * crossbow, the head of a staff or the tip of a wand. The flight converges on
   * the hunter's line of fire, so aim at range is exactly as before. Falls back
   * to the old chest point if the pose is unusable.
   */
  muzzle(f, ahead, height) {
    const out = MUZZLE;
    out.x = this.pos.x + f.x * ahead;
    out.y = this.pos.y + height;
    out.z = this.pos.z + f.z * ahead;
    out.dx = f.x;
    out.dz = f.z;
    const m = this.model;
    if (!this.heldKind || !m?.heldSlot) return out;
    this.obj.updateMatrixWorld(true);
    // A staff or scythe can sit slid along its shaft in the fist; the head is where the model puts it.
    const slid = m.heldSlot.children[0]?.position.z || 0;
    const p = this.bowStr ? RIG_V1.set(0.03, NOCK_RISE, 0.14) : RIG_V1.set(0, 0, (this.heldTipZ || 0.5) * 0.96 + slid);
    m.heldSlot.localToWorld(p);
    const rx = p.x - this.pos.x;
    const rz = p.z - this.pos.z;
    const along = rx * f.x + rz * f.z;
    const side = Math.abs(rx * f.z - rz * f.x);
    const up = p.y - this.pos.y;
    if (!Number.isFinite(along + side + up) || along < 0.15 || along > 2.6 || side > 0.8 || up < 0.5 || up > 2.2) return out;
    out.x = p.x;
    out.y = p.y;
    out.z = p.z;
    const tx = this.pos.x + f.x * 14 - p.x;
    const tz = this.pos.z + f.z * 14 - p.z;
    const d = Math.hypot(tx, tz) || 1;
    out.dx = tx / d;
    out.dz = tz / d;
    return out;
  }

  castBolt() {
    const g = this.game;
    const cost = Math.max(1, Math.round(8 * (skillMods(g).manaCost ?? 1)));
    if (this.dead || this.mana < cost || this.state === 'roll' || this.state === 'stagger') return;
    this.mana -= cost;
    this.setState('use', 0.32);
    this.potionDone = true;
    g.audio.bolt();
    g.spawnProjectile({ owner: 'player', ...this.boltShot(), dmg: 11 });
    g.mmo?.sendHunterFx?.({ k: 'bolt', w: Math.round(this.yaw * 1000) / 1000 });
  }

  playCast(kind, dur = 0.34) {
    if (this.dead) return;
    this.drawWeapon();
    this.castAnim = kind || 'cast';
    this.castT = dur;
    // A class skill plays its own keyed body animation; gameplay timing below is unchanged.
    const keyed = this.castSkillId && skillPose(this.castSkillId, this.heldKind);
    if (keyed) {
      this.castAnim = this.castSkillId;
      this.castT = keyed.dur;
    }
    this.castDur = this.castT;
    if (this.state !== 'roll' && this.state !== 'attack' && this.state !== 'dead' && this.state !== 'stagger') {
      this.setState('use', Math.max(0.24, Math.min(0.4, dur)));
      this.game.mmo?.sendCombatPose?.();
      this.potionDone = true;
    }
  }

  castFury() {
    const g = this.game;
    if (this.dead || this.fury < 100 || this.state === 'roll' || this.state === 'stagger') return;
    this.fury = 0;
    this.setState('use', 0.5);
    this.potionDone = true;
    this.invuln = 0.6;
    g.audio.fury();
    g.shake(0.6);
    g.hitstop(0.1);
    this.furyFx();
    // With the cast number its dice came from, so every screen throws the same sparks.
    g.mmo?.sendHunterFx?.({ k: 'fury', ...(Number.isInteger(this.fxSeq) ? { n: this.fxSeq } : {}) });
    for (const m of g.monsters) {
      if (m.dead) continue;
      const dx = m.x - this.pos.x;
      const dz = m.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 5.5) g.strikeMonster(m, 22, dx / (d || 1), dz / (d || 1), 11, true);
    }
  }

  /** The height of the lowest corner of either boot, as posed. */
  lowestSole() {
    const m = this.model;
    this.obj.updateWorldMatrix(true, false);
    m.hip.updateWorldMatrix(true, false);
    let low = Infinity;
    for (const [side, ankle] of [[-1, m.ankleL], [1, m.ankleR]]) {
      ankle.updateWorldMatrix(true, false);
      const f = footBox(m, side);
      const e = ankle.matrixWorld.elements;
      for (const y of [f.y0, f.y1]) for (const z of [f.z0, f.z1]) low = Math.min(low, e[5] * y + e[9] * z + e[13]);
    }
    return low;
  }

  /**
   * Wrists and ankles. A planted foot stays flat, the toe lifts as the heel
   * strikes and points through the swing. The weapon hand turns with the grip;
   * a free hand trails the arm swing a beat late and settles when still.
   */
  poseHandsAndFeet(dt, moving) {
    const m = this.model;
    if (!m.wristR || !m.ankleL) return;
    const sp = this.sp;
    const busy = this.state === 'roll' || this.state === 'dead';
    const plantW = this.plantW || 0;
    const foot = (leg, knee, key) => {
      if (busy) return sp.step(key, this.state === 'roll' ? 0.45 : 0.2, dt, 18, 0.8);
      const flat = -(leg.rotation.x + knee.rotation.x);
      const lift = Math.max(0, knee.rotation.x - 0.25);
      const reach = moving ? Math.max(0, -leg.rotation.x) : 0;
      const stride = clamp(flat + lift * 0.45 - reach * 0.35, -0.75, 0.9);
      // Planted, the sole stays flat on the floor and only a shin leaning far over the foot lifts the heel. The thigh
      // and knee are already smoothed, so a planted ankle follows them exactly and the sole never lags off the floor.
      const stand = standAnkle(leg.rotation.x, knee.rotation.x);
      return lerp(sp.step(key, lerp(stride, stand, plantW), dt, 26, 0.8), stand, plantW);
    };
    m.ankleL.rotation.x = foot(m.legL, m.kneeL, 'ankleL');
    m.ankleR.rotation.x = foot(m.legR, m.kneeR, 'ankleR');

    const t = this.game?.time ?? performance.now() / 1000;
    const free = (arm, elbow, key, phase) => {
      const trail = -arm.rotation.x * 0.3 + elbow.rotation.x * 0.12 + Math.sin(t * 1.6 + phase) * 0.04;
      return sp.step(key, clamp(trail, -0.6, 0.6), dt, 9, 0.7);
    };
    if (m.heldSlot.children.length) {
      // The fist follows the grip: pitch, a little yaw, and whatever roll the swing adds.
      m.wristR.rotation.x = sp.step('wristRx', clamp(m.heldSlot.rotation.x * 0.55, -0.7, 0.7), dt, 30, 0.85);
      m.wristR.rotation.y = sp.step('wristRy', clamp(m.heldSlot.rotation.y * 0.4, -0.5, 0.5), dt, 30, 0.85);
      m.wristR.rotation.z = sp.step('wristRz', clamp((m.heldSlot.rotation.z - gripRoll(this.heldKind)) * 0.3, -0.4, 0.4), dt, 30, 0.85);
    } else {
      m.wristR.rotation.x = free(m.armR, m.elbowR, 'wristRx', 0);
      m.wristR.rotation.y = sp.step('wristRy', 0, dt, 12, 0.8);
      m.wristR.rotation.z = sp.step('wristRz', 0.08, dt, 12, 0.8);
    }
    const offBusy = (m.shieldG?.visible && m.shieldG.children.length) || (m.bookG?.children.length && m.bookG.visible);
    if (m.offhand?.children.length) {
      m.wristL.rotation.x = sp.step('wristLx', clamp(m.offhand.rotation.x * 0.55, -0.7, 0.7), dt, 30, 0.85);
      m.wristL.rotation.z = sp.step('wristLz', 0, dt, 20, 0.8);
    } else if (this.ikW > 0.01) {
      const supportFlex = clamp(m.heldSlot.rotation.x * 0.38 - 0.15, -0.55, 0.45);
      m.wristL.rotation.x = sp.step('wristLx', supportFlex, dt, 26, 0.85);
      m.wristL.rotation.z = sp.step('wristLz', -0.12, dt, 20, 0.8);
    } else if (offBusy) {
      m.wristL.rotation.x = sp.step('wristLx', 0, dt, 20, 0.8);
      m.wristL.rotation.z = sp.step('wristLz', 0, dt, 20, 0.8);
    } else {
      m.wristL.rotation.x = free(m.armL, m.elbowL, 'wristLx', 1.7);
      m.wristL.rotation.z = sp.step('wristLz', -0.08, dt, 12, 0.8);
    }
    this.poseCastHands(!m.offhand?.children.length && !offBusy && !(this.ikW > 0.5), !m.heldSlot.children.length);
  }

  /**
   * A spell's hand work (skillPoses.js): a free hand opens, turns and bends at the wrist through the cast, then
   * closes again as the pose hands back. Only a free hand: one on a staff, a shield or a book keeps its grip.
   */
  poseCastHands(freeL, freeR) {
    const m = this.model;
    // A wand's own chain keys the free hand too (attackCombos.js); a skill's keyed pose otherwise.
    const ak = this.state === 'attack' && this.attackStep?.hands ? this.atkPose : null;
    const cp = ak || (this.castT > 0 && this.state !== 'dead' && this.state !== 'roll' && skillPose(this.castAnim, this.heldKind) ? this.castPose : null);
    const hand = (side, wrist, free, open, fist) => {
      const L = side < 0;
      // A chain step opens the hand and lets it go again in its own keys, so the hand work follows the opening.
      const w = cp && free ? (ak ? clamp((ak[L ? 'oL' : 'oR'] || 0) * 1.6, 0, 1) : cp.w) : 0;
      const ext = cp?.[L ? 'xL' : 'xR'];
      const twist = cp?.[L ? 'tL' : 'tR'];
      const dev = cp?.[L ? 'uL' : 'uR'];
      // The keys are already eased between (samplePose); the pose weight eases the hand in and back out.
      // Mirrored arms: bending back and turning the palm down are the opposite rotations on the left.
      if (w > 0.001 && ext !== undefined) wrist.rotation.z = lerp(wrist.rotation.z, side * ext, w);
      if (w > 0.001 && twist !== undefined) wrist.rotation.y = lerp(wrist.rotation.y, -side * twist, w);
      if (w > 0.001 && dev !== undefined) wrist.rotation.x = lerp(wrist.rotation.x, dev, w);
      if (!open || !fist) return;
      const shown = (ak ? 1 : w) * (cp?.[L ? 'oL' : 'oR'] || 0) > 0.5 && w > 0;
      open.visible = shown;
      fist.visible = !shown;
    };
    hand(-1, m.wristL, freeL, m.openL, m.fistL);
    hand(1, m.wristR, freeR, m.openR, m.fistR);
  }

  armRig(dt) {
    const m = this.model;
    const fam = weaponFamily({ kind: 'melee' }, this.heldKind);
    // A two-handed axe or hammer (not a pickaxe) is carried in one hand like a scythe.
    const haft = haftCarry(this.heldKind);
    const oneHandCarry = fam === 'scythe' || fam === 'staff' || !!haft;
    const step = this.state === 'attack' ? this.attackStep : null;
    const ranged = !!step && this.attackItem?.kind === 'ranged';
    const k = step ? this.atkPose : null;
    const busy = this.state === 'roll' || this.state === 'dead' || this.state === 'stagger' || this.state === 'use' || this.state === 'gather';
    const free = !busy && !this.shielding && !this.sipping && !(this.stow?.w > 0.05) && !(this.castT > 0) && !this.leapArm && !(this.leapT > 0) && !(this.hurtT > 0.15);
    let want = 0;
    if (free) {
      if (ranged) want = clamp(k.two || 0, 0, 1);
      // A scythe, staff, two-handed axe or hammer is carried in one hand; the second hand comes onto the shaft only for the swing.
      else if (oneHandCarry) want = this.state === 'attack' && this.attackItem?.kind === 'melee' ? 1 : 0;
      else if (SUPPORT_FAMILIES.has(fam) && (this.state !== 'attack' || this.attackItem?.kind === 'melee')) want = 1;
    }
    // Mining: both hands work the pickaxe, the left pinned to the haft below the right.
    if (this.state === 'gather' && this.gatherReady && this.gAnim?.name === 'mine' && /pick/.test(this.heldKind || '')) want = 1;
    // A skill keyed for two hands keeps the support hand on the staff or two-hander through the cast.
    const cast = this.castT > 0 && this.state !== 'roll' && this.state !== 'dead' && this.state !== 'stagger' && skillPose(this.castAnim, this.heldKind) ? this.castPose : null;
    if (cast && (fam === 'staff' || fam === 'heavy' || fam === 'scythe') && !this.shielding && !(this.stow?.w > 0.05)) want = clamp((cast.two || 0) * cast.w, 0, 1);
    // A skill keyed for a bow or crossbow works the weapon itself: the bow arm comes onto the line, the string
    // hand draws and looses, the arrow sits nocked until the release (see the bow timelines in skillPoses.js).
    const shot = cast && cast.aim !== undefined && (fam === 'bow' || fam === 'crossbow') && !this.shielding && !this.sipping && !(this.stow?.w > 0.05) ? cast : null;
    if (shot && fam === 'crossbow') want = clamp((shot.two || 0) * shot.w, 0, 1);
    this.ikW = (this.ikW || 0) + (want - (this.ikW || 0)) * Math.min(1, dt * (ranged ? 24 : 14));
    const bowK = shot ? shot : free && ranged ? k : null;
    // Aiming up for a lobbed shot raises the bow arm with the bow.
    const bowStep = shot ? { aimMode: 'dir', drawLen: shot.dl || 0.55, aimRise: 0.06 - (this.levelPitch || 0) } : step;
    const aimW = shot ? clamp((shot.aim || 0) * shot.w, 0, 1) : free && ranged ? clamp(k.aim || 0, 0, 1) : 0;
    const drawW = shot ? clamp((shot.dw || 0) * shot.w, 0, 1) : free && ranged ? clamp(k.dw || 0, 0, 1) : 0;
    this.pivot.updateMatrixWorld(true);
    if (aimW > 0.01 && fam !== 'crossbow') this.aimArm(bowStep, aimW);
    // A skill worked with anything but a bow or crossbow (which keep their own line, above).
    const castWork = !!cast && !shot && fam !== 'bow' && fam !== 'crossbow';
    if (fam === 'spear' && free) {
      const extension = k ? clamp((-k.aR - 0.65) / 0.93, 0, 1) : 0;
      braceSpear(m, this.levelPitch + (k ? 0 : 0.27), extension, this.ikW);
    } else {
      // A greatsword at rest trails low at the sword-hand side; every other long weapon comes to a guard.
      const trailing = free && this.state === 'idle' && fam === 'heavy' && comboStyle({}, this.heldKind) === 'greatsword';
      this.trailW = trailing ? Math.min(1, (this.trailW || 0) + dt * 4.5) : 0;
      const carrying = free && this.state === 'idle' && oneHandCarry;
      this.carryW = carrying ? Math.min(1, (this.carryW || 0) + dt * 4.5) : 0;
      if (carrying) {
        const sway = Math.sin(this.cycle) * this.moveAmt * 0.018;
        this.levelWeapon();
        if (fam === 'staff') carryStaff(m, gripRoll(this.heldKind), sway, ease(this.carryW));
        else if (haft) carryAxe(m, this.heldWideX ? Math.PI / 2 : 0, sway, ease(this.carryW));
        else carryScythe(m, sway, ease(this.carryW));
      } else if (trailing) {
        const sway = Math.sin(this.cycle) * this.moveAmt * 0.014;
        this.levelWeapon();
        trailGreatsword(m, this.gripZ ?? -0.18, this.heldTipZ || 1.4, this.heldProfile, m.hipY, sway, ease(this.trailW), this.ikW);
      } else if (free && this.state === 'idle' && SUPPORT_FAMILIES.has(fam)) {
        const sway = Math.sin(this.cycle) * this.moveAmt * 0.018;
        guardLongWeapon(m, fam, this.gripZ ?? -0.18, gripRoll(this.heldKind), sway);
      } else {
        if ((shot || (free && ranged)) && fam === 'crossbow') {
          braceCrossbow(m, this.levelPitch, aimW);
        } else {
          this.levelWeapon();
          if (this.ikW > 0.01) this.pullLeadArm();
          // A spell is worked out in front of the body, so the weapon fist is kept out of the chest as in a swing.
          const staffWork = fam === 'staff' && (castWork || (free && step)) && m.heldSlot.children[0];
          if ((free && step) || castWork) {
            // For a spell the staff's line is kept by clearStaffShaft below, which holds its head up; only the fist is moved here.
            const twoGrips = this.ikW > 0.6 && !(staffWork && castWork);
            clearAttackGrip(m, this.gripZ ?? -0.18, twoGrips);
            // Clearing the chest can carry the second grip back out of reach; draw it in again so the support elbow stays bent.
            if (this.ikW > 0.01) {
              this.pullLeadArm();
              clearAttackGrip(m, this.gripZ ?? -0.18, twoGrips);
            }
          }
          // ...and the shaft below the fist goes past the hip, not back through the body.
          if (staffWork) {
            const slid = staffWork.position.z;
            clearStaffShaft(m, (this.heldFootZ ?? 0) + slid, (this.heldTipZ || 1.9) + slid, this.ikW > 0.6 ? this.gripZ ?? null : null);
          }
        }
      }
      if (fam === 'bow') this.carryBowAtRest(dt, free);
      if (SHOOTER_FAMILIES.has(fam)) this.settleWeapon(dt, ranged || !!cast);
      if (!trailing && this.ikW > 0.01) this.placeSupportHand(this.ikW);
      // The off hand, free through a cast or a swing (guarding, working a trick, drawing the cloak), keeps out of it too.
      if ((castWork || (free && step)) && this.ikW < 0.05 && fam !== 'bow' && fam !== 'crossbow' && !this.shielding) clearFreeHand(m);
    }
    // A carried scythe slides through the fist to its middle; for a swing the hands go back to the foot of the haft.
    const scythe = fam === 'scythe' ? m.heldSlot.children[0] : null;
    this.slideW = this.carryW > 0 ? ease(this.carryW) : Math.max(0, (this.slideW || 0) - dt * (this.castT > 0 ? 24 : 8));
    if (scythe) scythe.position.z = -SCYTHE_CARRY_GRIP * (this.heldTipZ || 1.4) * this.slideW;
    // A two-handed axe or hammer slides the same way, to about halfway down its haft.
    const hafted = haft ? m.heldSlot.children[0] : null;
    if (hafted) hafted.position.z = haftSlide(haft, this.heldFootZ ?? 0, this.heldTipZ || 1.4) * this.slideW;
    // A staff slides the same way: by the middle while carried, down to its lower third to work a spell.
    const staff = fam === 'staff' ? m.heldSlot.children[0] : null;
    if (staff) {
      const foot = this.heldFootZ ?? 0;
      staff.position.z = -(foot + ((this.heldTipZ || 1.9) - foot) * lerp(STAFF_CAST_GRIP, STAFF_CARRY_GRIP, this.slideW));
      // Struck down or held low, the foot meets the ground and the shaft rides up through the hands instead of sinking.
      m.heldSlot.updateWorldMatrix(true, false);
      const footAt = m.heldSlot.localToWorld(RIG_V1.set(0, 0, foot + staff.position.z));
      const rise = RIG_V2.set(0, 0, 1).transformDirection(m.heldSlot.matrixWorld).y;
      const floor = this.obj.position.y + STAFF_FOOT_CLEAR;
      if (footAt.y < floor && rise > 0.2) staff.position.z = Math.min(-foot, staff.position.z + (floor - footAt.y) / rise);
    }
    // Any other weapon swung or worked through a skill meets the ground instead of sinking into it.
    if ((step || castWork) && !staff && fam !== 'bow' && fam !== 'crossbow' && !this.mountModel && this.keepHeldOffFloor() && this.ikW > 0.01) this.placeSupportHand(this.ikW);
    if (drawW > 0.01) this.placeDrawHand(bowK, bowStep, drawW);
    const short = SHOOTER_FAMILIES.has(fam) ? this.settleFreeHand(dt) : 0;
    // The string is only in the fingers once they have reached it.
    this.updateBowRig(shot || (ranged ? k : null), bowStep, drawW * (1 - smooth01(short / 0.1)), dt);
    this.workFellingAxe(dt, !!haft);
    if (this.stow) reachCarried(m, this.stow.grip, this.stow.w);
    reachCatch(this);
    reachSpit(this, dt);
  }

  /** Both hands on the axe for a woodcutting stroke, eased in as the hunter sets to and out as they stop. */
  workFellingAxe(dt, slides) {
    const on = this.state === 'gather' && this.chopKeys && AXE_KIND.test(this.heldKind || '') && !(this.stow?.w > 0.05);
    const was = this.chopW || 0;
    this.chopW = on ? Math.min(1, was + dt * 5) : Math.max(0, was - dt * 6);
    if (on) this.chopLast = this.chopKeys;
    const axe = this.model.heldSlot.children[0];
    if (!axe || !AXE_KIND.test(this.heldKind || '')) this.chopW = 0;
    if (this.chopW > 0 && this.chopLast) {
      this.pivot.updateMatrixWorld(true);
      workAxe(this.model, this.pivot, this.chopLast, this.heldFootZ ?? 0, ease(this.chopW));
    } else if (was > 0 && axe && !slides) axe.position.z = 0;
  }

  /**
   * A shot or a spell is quick, but a fist and what it holds still travel there: no further in a frame than an arm can
   * throw them. Without this a staff could stand up straight in one frame and lie on the line in the next. Measured in the
   * hunter's own frame, so a turn or a whirl of the whole body is not held back.
   */
  settleWeapon(dt, acting) {
    const m = this.model;
    const s = this.settle || (this.settle = { t: 0, kind: null, at: new THREE.Vector3(), q: new THREE.Quaternion(), hand: new THREE.Vector3(), ok: false, handOk: false });
    s.t = acting ? 0.35 : Math.max(0, s.t - dt);
    this.pivot.updateMatrixWorld(true);
    const body = this.pivot.getWorldQuaternion(LV_Q2);
    const held = m.heldSlot.getWorldQuaternion(SETTLE_Q);
    const want = LV_Q3.copy(body).invert().multiply(held);
    const at = this.pivot.worldToLocal(m.hand.getWorldPosition(SETTLE_AT));
    const fresh = !s.ok || s.kind !== this.heldKind || s.t <= 0 || dt <= 0 || this.stow?.w > 0.05;
    s.ok = true;
    s.kind = this.heldKind;
    if (fresh) {
      s.handOk = false;
      s.at.copy(at);
      s.q.copy(want);
      return;
    }
    const far = at.distanceTo(s.at);
    const reach = HAND_SPEED * dt;
    const moved = far > reach;
    s.at.lerp(at, moved ? reach / far : 1);
    const turned = s.q.angleTo(want) > WEAPON_TURN * dt;
    s.q.rotateTowards(want, WEAPON_TURN * dt);
    if (!moved && !turned) return;
    if (moved) {
      m.upper.worldToLocal(this.pivot.localToWorld(SETTLE_AT.copy(s.at))).sub(m.armR.position);
      solveArm(m.armR, m.elbowR, m.hand, SETTLE_AT, 1, 1);
    }
    held.copy(body).multiply(s.q);
    m.heldSlot.quaternion.copy(m.hand.getWorldQuaternion(LV_Q1).invert().multiply(held));
    m.armR.updateMatrixWorld(true);
    // The short way from one side to the other can lie through the chest: the fist goes round it.
    if (moved) {
      clearAttackGrip(m, this.gripZ ?? -0.18, false);
      m.armR.updateMatrixWorld(true);
      this.pivot.worldToLocal(m.hand.getWorldPosition(s.at));
    }
  }

  /** The same for the other hand (drawing, letting go of the string, a gesture). Returns how far short it still is. */
  settleFreeHand(dt) {
    const s = this.settle;
    const m = this.model;
    if (!s) return 0;
    const at = this.pivot.worldToLocal(m.offhand.getWorldPosition(SETTLE_AT));
    const fresh = !s.handOk || s.t <= 0 || this.ikW > 0.97;
    s.handOk = true;
    const far = at.distanceTo(s.hand);
    const reach = HAND_SPEED * dt;
    if (fresh || far <= reach) {
      s.hand.copy(at);
      return 0;
    }
    s.hand.lerp(at, reach / far);
    m.upper.worldToLocal(this.pivot.localToWorld(SETTLE_AT.copy(s.hand))).sub(m.armL.position);
    solveArm(m.armL, m.elbowL, m.offhand, SETTLE_AT, 1, -1);
    m.armL.updateMatrixWorld(true);
    return far - reach;
  }

  /**
   * A bow at rest is carried in the bow hand alone, low at that side, string up and facing the ground (carryBow).
   * It stays up on the line for a moment after a shot, so a run of shots is not lowered between them, then
   * goes down; it comes straight back up for the next shot or skill.
   */
  carryBowAtRest(dt, free) {
    const rest = free && this.state === 'idle';
    this.bowRestT = rest ? (this.bowRestT || 0) + dt : 0;
    const lower = rest && this.bowRestT > BOW_LOWER_AFTER;
    const w = this.bowCarryW || 0;
    this.bowCarryW = lower ? Math.min(1, w + dt * BOW_LOWER_RATE) : Math.max(0, w - dt * BOW_RAISE_RATE);
    if (this.bowCarryW < 0.005) return;
    const m = this.model;
    const swing = Math.sin(this.cycle) * this.moveAmt * 0.05;
    carryBow(m, bowCarryDip(this.heldLimbY, this.bowGripH), swing, ease(this.bowCarryW));
    // Where the fist hangs above the ground, for the next frame's dip.
    m.hand.getWorldPosition(RIG_V1);
    this.bowGripH = RIG_V1.y - this.obj.position.y;
  }

  /** Bring the weapon arm onto the line of fire (straight arm), or the grip to a point by the shoulder. */
  aimArm(step, w) {
    const m = this.model;
    const L1 = Math.abs(m.elbowR.position.y);
    const L2 = armGripOffset(m.hand).length();
    const t = RIG_V1;
    if (step.aimMode === 'pt') {
      const [x, y, z] = step.aimPt || [0.1, 0, 0.3];
      m.armR.getWorldPosition(t);
      this.pivot.worldToLocal(t);
      t.x -= x * Math.sign(m.armR.position.x || 1);
      t.y += y;
      t.z += z;
      this.pivot.localToWorld(t);
      m.upper.worldToLocal(t);
      t.sub(m.armR.position);
    } else {
      // Straight down the facing, a touch above level, expressed in the torso's frame.
      const up = m.upper.getWorldQuaternion(RIG_Q1).invert();
      const rise = step.aimRise ?? 0.06;
      t.set(0, Math.sin(rise), Math.cos(rise)).applyQuaternion(this.pivot.getWorldQuaternion(RIG_Q2)).applyQuaternion(up).normalize().multiplyScalar(L1 + L2);
    }
    solveArm(m.armR, m.elbowR, m.hand, t, w);
    m.armR.updateMatrixWorld(true);
  }

  /** Weapon grip point in the torso's frame, relative to the left shoulder. */
  gripFromLeftShoulder(out, z) {
    const m = this.model;
    m.heldSlot.localToWorld(out.set(0, 0, z));
    return m.upper.worldToLocal(out).sub(m.armL.position);
  }

  /** Bring the support grip into reach while preserving the direction of the strike. */
  pullLeadArm() {
    pullLeadGrip(this.model, this.gripZ ?? -0.18, this.ikW, this.leadReach ?? 0.99);
  }

  /**
   * Level-held weapons (spears, aimed bows, crossbows, casting wands) point
   * along the hunter's facing in body space, whatever the torso and arms are
   * doing, so the weapon stays on the line while the arms supply the motion.
   */
  levelWeapon() {
    const w = this.levelW || 0;
    if (w < 0.01) return;
    const m = this.model;
    m.hand.updateWorldMatrix(true, false);
    const parent = m.hand.getWorldQuaternion(LV_Q1).invert();
    const want = this.pivot.getWorldQuaternion(LV_Q2).multiply(LV_Q3.setFromEuler(LV_E.set(this.levelPitch || 0, this.levelYaw || 0, gripRoll(this.heldKind) + (this.levelRoll || 0), 'YXZ')));
    m.heldSlot.quaternion.slerp(parent.multiply(want), Math.min(1, w));
    m.heldSlot.updateMatrixWorld(true);
  }

  /**
   * Turn the held weapon up at the wrist, as little as it takes, so its lowest corner stays above the ground under
   * the hunter: a blade or hammer driven down stops on the ground. Returns whether it turned.
   */
  keepHeldOffFloor() {
    const box = this.heldBox;
    const m = this.model;
    if (!box || !m.heldSlot.children.length) return false;
    const floor = this.obj.position.y + HELD_FLOOR_CLEAR;
    let turned = false;
    for (let pass = 0; pass < 3; pass++) {
      m.heldSlot.updateWorldMatrix(true, false);
      const grip = m.heldSlot.getWorldPosition(FLOOR_GRIP);
      let low = floor;
      for (let i = 0; i < 8; i++) {
        const c = m.heldSlot.localToWorld(FLOOR_CORNER.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
        if (c.y < low) {
          low = c.y;
          FLOOR_LOW.copy(c);
        }
      }
      if (low >= floor) break;
      // About the level line square to the weapon, so it only ever tips up or down on the wrist: turning each corner by
      // its own line walks a broad head sideways. One pointed straight down (or a little past it) lies out in front.
      const r = FLOOR_LOW.sub(grip);
      const along = FLOOR_ALONG.set(0, 0, 1).transformDirection(m.heldSlot.matrixWorld);
      const end = r.dot(along) < 0 ? -1 : 1;
      if (Math.abs(along.y) > 0.9) along.set(0, 0, end * -Math.sign(along.y)).transformDirection(this.pivot.matrixWorld);
      FLOOR_AXIS.set(-along.z, 0, along.x).normalize();
      const ahead = end * (r.x * FLOOR_AXIS.z - r.z * FLOOR_AXIS.x);
      const len = Math.hypot(ahead, r.y);
      if (len < 1e-4) break;
      const rise = Math.asin(clamp((floor - grip.y) / len, -1, 1)) - Math.atan2(r.y, ahead);
      if (rise <= 0) break;
      const lift = end * (rise + 0.005);
      FLOOR_TURN.setFromAxisAngle(FLOOR_AXIS, lift);
      m.heldSlot.getWorldQuaternion(FLOOR_ROT).premultiply(FLOOR_TURN);
      m.heldSlot.quaternion.copy(m.hand.getWorldQuaternion(LV_Q1).invert().multiply(FLOOR_ROT));
      turned = true;
    }
    if (turned) m.heldSlot.updateMatrixWorld(true);
    return turned;
  }

  /** Pin the left hand to the weapon's second grip. */
  placeSupportHand(w) {
    const m = this.model;
    const t = this.gripFromLeftShoulder(RIG_V2, this.gripZ ?? -0.18);
    solveArm(m.armL, m.elbowL, m.offhand, t, w, -1);
  }

  /** Pin the draw hand to the bowstring, drawn back `pull` of the bow's draw length. */
  placeDrawHand(k, step, w) {
    const m = this.model;
    const s = this.bowStr;
    if (!s) return;
    const [tx, ty, tz] = s.userData.top;
    const [, by] = s.userData.bottom;
    // The nock sits above the grip, so the anchor lands at the chin, above the bow arm.
    const t = RIG_V2.set(tx, (ty + by) / 2 + NOCK_RISE, tz - clamp(k.pull || 0, 0, 1.1) * (step.drawLen || 0.55));
    m.heldSlot.localToWorld(t);
    m.upper.worldToLocal(t);
    t.sub(m.armL.position);
    solveArm(m.armL, m.elbowL, m.offhand, t, w);
  }

  /** Bend the string to the draw hand and keep a nocked arrow on it until the release. */
  updateBowRig(k, step, drawW, dt = 0) {
    const s = this.bowStr;
    if (!s) return;
    const m = this.model;
    const [tx, ty, tz] = s.userData.top;
    const [, by] = s.userData.bottom;
    // The limbs bend with the draw and spring straight at the release.
    const pull = k ? clamp(k.pull || 0, 0, 1.1) * clamp(drawW, 0, 1) : 0;
    const bent = this.bowBend || 0;
    this.bowBend = pull > bent ? pull : Math.max(pull, bent - dt * 14);
    if (bent > 0.5 && pull < 0.1 && !(this.twangT < 0.05)) this.twangT = 0;
    const limbs = s.parent;
    limbs.scale.set(1, 1 - 0.055 * this.bowBend, 1 + 0.07 * this.bowBend);
    const mid = RIG_V3.set(tx, (ty + by) / 2 + NOCK_RISE, tz);
    let nock = null;
    if (k && drawW > 0.05) {
      m.armL.updateMatrixWorld(true);
      const hand = m.offhand.getWorldPosition(RIG_V1);
      limbs.updateWorldMatrix(true, false);
      limbs.worldToLocal(hand);
      // The string never pushes forward of rest; it follows the hand back and sideways.
      hand.z = Math.min(hand.z, tz);
      nock = mid.clone().lerp(hand, clamp(drawW, 0, 1));
    } else if (this.twangT < TWANG_S) {
      // Let go, it hums to rest.
      this.twangT += dt;
      nock = mid.clone();
      nock.z += TWANG * Math.exp(-this.twangT * 13) * Math.cos(this.twangT * 95);
    }
    bendBowString(s, nock);
    // An idle tavern archer never draws. Avoid sculpting an invisible arrow on city entry.
    const show = !!k && (k.arw || 0) > 0.5 && drawW > 0.4;
    if (show && !this.nockArrow && this.tavern) {
      this.nockArrow = buildArrow();
      this.model.heldSlot.add(this.nockArrow);
    }
    const arrow = this.nockArrow;
    if (!arrow) return;
    arrow.visible = show;
    if (!show) return;
    const tail = (nock || mid).multiply(limbs.scale);
    arrow.position.copy(tail);
    // The shaft runs from the nock to the arrow rest just above the grip, on the riser's side.
    const dir = RIG_V1.set(0.03 - tail.x, (ty + by) / 2 + NOCK_RISE - 0.02 - tail.y, 0.05 - tail.z).normalize();
    arrow.quaternion.setFromUnitVectors(RIG_Z, dir);
  }

  /**
   * The ribbon of cut air behind the weapon: in a swing around its blow, and through a skill struck with a blade. It
   * shows as the edge gathers speed past the body and thins as it slows, so a wind-up or a carried blade leaves none.
   */
  updateTrail(dt) {
    const tr = this.trail;
    const it = this.attackItem;
    const m = this.model;
    const swing = this.state === 'attack' && it && it.kind === 'melee';
    const skill = !swing && this.castT > 0 && (TRAIL_SPEC[this.heldKind] || BLADES.has(this.heldKind));
    let on = false;
    if ((swing || skill) && !this.dead && dt > 0 && m.heldSlot.children.length) {
      const tt = this.stateT / this.stateDur;
      const hitT = this.attackHitFrac;
      on = !!skill || (tt > hitT - 0.24 && tt < hitT + (1 - hitT) * 0.5);
      const spec = TRAIL_SPEC[this.heldKind] || bladeEdge(this.heldTipZ, this.heldKind);
      if (swing) tr.setStyle(this.combo === 2 ? spec.hot : spec.col, this.combo === 2 ? 0.28 : 0.22, this.combo === 2 ? 0xffffff : spec.hot);
      else tr.setStyle(skillColor(this.castAnim) ?? spec.col, 0.28, 0xffffff);
      this.obj.updateMatrixWorld(true);
      this.cutAir(tr, m.heldSlot, spec, dt, on);
      if (m.offhand?.children.length && m.offhand.visible) {
        const two = tr.twin();
        two.setStyle(tr.mat.uniforms.uCol.value, tr.life, tr.mat.uniforms.uHot.value);
        this.cutAir(two, m.offhand, spec, dt, on);
      }
    } else {
      tr.tipWas = null;
      if (tr.pair) tr.pair.tipWas = null;
    }
    tr.update(dt);
  }

  /** One blade's edge this frame, added to its ribbon as strongly as its tip is moving past the body. */
  cutAir(tr, slot, spec, dt, on) {
    // A scythe or spear sits slid along its shaft in the fist: measure from where the model actually is.
    const slide = slot.children[0].position.z || 0;
    slot.localToWorld(this.tA.set(spec.b[0], spec.b[1], spec.b[2] + slide));
    slot.localToWorld(this.tB.set(spec.t[0], spec.t[1], spec.t[2] + slide));
    const was = tr.tipWas;
    const v = was ? Math.hypot(this.tB.x - this.pos.x - was.x, this.tB.y - this.pos.y - was.y, this.tB.z - this.pos.z - was.z) / dt : 0;
    tr.tipWas = (was || new THREE.Vector3()).copy(this.tB).sub(this.pos);
    if (on && was) tr.add(this.tA, this.tB, smooth01((v - 4) / 9));
  }

  pose(dt) {
    const m = this.model;
    const t = this.game.time;
    // In the saddle the body is posed as standing at rest, then poseRider seats it and holdReins puts the hands out.
    const riding = !!this.mountModel;
    const mv = riding ? 0 : this.moveAmt;
    const run = Math.min(1.1, mv);
    // Seen from the hips, which are themselves turned part of the way toward the travel.
    const way = this.way;
    const hipCos = Math.cos(this.legYaw);
    const hipSin = Math.sin(this.legYaw);
    const step0 = gait(this.cycle, mv, undefined, way.ahead * hipCos + way.across * hipSin, way.across * hipCos - way.ahead * hipSin);
    // Shooting or casting on the move the legs walk on under the aim; standing, they take the stance the move is keyed for.
    const walkW = riding ? 0 : smooth01((mv - 0.1) / 0.2);
    let stepW = 0;
    let keyLegs = null;
    let acting = false;
    const step = step0;
    const armSwing = step.arm * (0.38 + 0.24 * step.run);
    const heldBlade = BLADES.has(this.heldKind);
    const heldFamily = weaponFamily({ kind: 'melee' }, this.heldKind);
    let armR = heldBlade ? -1.09 : -0.25;
    let armL = 0;
    let armRz = 0;
    let armLz = 0;
    let torsoYaw = 0;
    let lean = 0;
    let crouch = 0;
    let pivotX = 0;
    let pivotY = 0.55;
    let atkHop = 0;
    let headPitch = 0;
    let headYaw = 0;
    let tilt = 0;
    let hipX = 0;
    let legLz = 0;
    let legRz = 0;
    let rate = 22;
    // The mining stroke's elbow and pick angle (minePose.js), applied with the joints below.
    let mineKeys = null;
    let rodYaw = 0;
    // The woodcutting stroke (chopPose.js): the arms follow the axe, in armRig.
    let chopKeys = null;

    const idle = 1 - Math.min(1, mv * 2);
    // A carried scythe or staff leaves the other arm free until the swing (or, for a staff, the spell).
    // A bow at rest hangs in the bow hand (carryBowAtRest), the other arm swinging free; it is raised in both for a shot.
    const bowCarried = heldFamily === 'bow' && (this.bowCarryW || 0) > 0.5;
    const oneHandCarry = (heldFamily === 'scythe' || (heldFamily === 'staff' && !(this.castT > 0)) || bowCarried) && this.state !== 'attack';
    const supportHeld = SUPPORT_FAMILIES.has(heldFamily) && !oneHandCarry;
    const twoHandHeld = isTwoHandedFamily(heldFamily) && !oneHandCarry;
    const guardingWeapon = this.heldKind && heldFamily !== 'tool' && heldFamily !== 'throw';
    // A free arm hangs with a soft bend that breathes; a held weapon is carried with the elbow bent.
    const breath = Math.sin(t * 1.7) * 0.05 * idle;
    const idleElbowR = guardingWeapon ? 0.48 : RELAXED_ELBOW - 0.14 + breath;
    // A spell book rides in the crook of the off arm beside a drawn wand, held up where it can be read.
    const bookOut = !!this.heldKind && !!this.model.bookG?.visible && this.model.bookG.children.length > 0 && !this.shielding;
    const idleElbowL = twoHandHeld || heldFamily === 'dual' ? 0.43 : bookOut ? 1.2 : RELAXED_ELBOW - 0.14 - breath;
    if (supportHeld) {
      // Two-handed melee rests in a low middle guard; the support hand is pinned to the grip.
      armR = -0.99;
      armL = -0.97;
      armLz = -0.22;
    } else if (twoHandHeld) {
      // Keep both hands on long hafts, stocks and two-handed grips while moving.
      armR = -0.92;
      armL = heldFamily === 'bow' || heldFamily === 'crossbow' ? -0.38 : -0.78;
      armLz = -0.12;
    } else if (heldFamily === 'dual') {
      armR = -0.99;
      armL = -0.97;
    } else if (heldFamily === 'magic') {
      armR = -0.88;
      armL = -0.18;
    }
    // A weapon carried in one fist: the arm swings less than a free one, and the wrist gives so the weapon rides steady.
    const guardedBlade = guardingWeapon && heldBlade && !twoHandHeld && !supportHeld && !oneHandCarry && heldFamily !== 'dual';
    const carriedOneHand = guardingWeapon && !heldBlade && !twoHandHeld && !supportHeld && !oneHandCarry && (heldFamily === 'sword' || heldFamily === 'hammer' || heldFamily === 'magic');
    // At a run the elbows fold and the forearms come up in front, so the upper arms work about the shoulder and are
    // not left trailing behind the back.
    const tuck = step.amount * step.run * 0.42;
    if (!twoHandHeld && !supportHeld && heldFamily !== 'dual') {
      // A blade held up at guard keeps its own carriage; the free arm beside it runs like any other.
      if (!heldBlade) armR -= tuck * (heldFamily === 'magic' ? 0.3 : 1);
      if (!bookOut) armL -= tuck;
    }
    const armRRest = armR;
    armR += armSwing * (heldBlade ? 0.45 : carriedOneHand ? 0.7 : 1);
    armL += twoHandHeld ? armSwing * 0.3 : heldFamily === 'dual' ? -armSwing * 0.5 : -armSwing * 1.25;
    const bothArms = twoHandHeld || heldFamily === 'dual';
    armLz = bothArms ? -0.23 - run * 0.025 : -0.05 + run * 0.06;
    armRz = guardingWeapon ? 0.21 + run * 0.05 : 0.05;
    let legL = step.legL;
    let legR = step.legR;
    // Shoulders turn against the hips, in time with the arms.
    torsoYaw = step.arm * (0.1 + 0.1 * step.run);
    lean = run * 0.1 * way.ahead + clamp(this.accSm * 0.0055, -0.14, 0.2);
    tilt = clamp(-this.yawRate * 0.012, -0.16, 0.16) * Math.min(1, run + 0.2);
    tilt -= run * 0.12 * way.across;
    // Standing, the weight goes slowly from one leg to the other over feet that stay put (hunterSteps.js), one foot a
    // little ahead of the other.
    const shift = (Math.sin(t * 0.52) * 0.02 + Math.sin(t * 0.83 + 1) * 0.008) * idle;
    hipX = step.sway + shift;
    const stood = 1 - Math.min(1, mv * 5);
    legL += 0.07 * stood;
    legR -= 0.07 * stood;
    tilt += hipX * -1.5;
    armR += Math.sin(t * 2.2) * 0.03 * idle;
    armL += Math.sin(t * 2.2 + 1) * 0.04 * idle;
    armLz += Math.sin(t * 1.6) * 0.02 * idle;
    // Standing, the hunter is alive (hunterIdle.js): the eyes go from one thing to another and rest there, the chest
    // and shoulders rise with the breath, and now and then the neck is stretched or the shoulders rolled.
    const life = (this.life ||= new IdleLife(lifeSeed(this))).update(dt, t, !!this.heldKind);
    const breathing = Math.sin(t * 1.55 + this.life.phase);
    // Only at ease: a hunter at work keeps their eyes on it.
    const calm = (this.state === 'idle' || this.state === 'move') && !(this.castT > 0) && !this.shielding && !riding ? idle : 0;
    const glanceYaw = life.headYaw * 0.8 * calm;
    const glancePitch = life.headPitch * 0.7 * calm;
    headYaw = glanceYaw;
    headPitch = -lean * 0.6 + glancePitch;
    let headRoll = life.headRoll * calm;
    // The breath is in the chest and shoulders of a hunter standing easy; a swing keeps the reach it was keyed with.
    const easy = this.state === 'attack' ? 0 : idle;
    lean += life.chestX * 0.8 * easy;
    armRz += (breathing * 0.02 + life.shrug * 0.08 * calm) * easy;
    armLz -= (breathing * 0.02 + life.shrug * 0.08 * calm) * easy;
    let bobExtra = Math.sin(t * 2.2) * 0.012 * idle;
    // What of the chest's turn is the stride's own, which the head does not follow: the eyes stay on the way ahead.
    const strideTwist = torsoYaw;

    const flinch = this.hurtT > 0 ? Math.min(1, this.hurtT / 0.4) : 0;
    // Reaching for the carry: the shoulder follows the hand and the eyes drop to a hip scabbard.
    const stowW = this.stow?.w || 0;
    const stowHip = stowW > 0 && !!this.stow.grip.meet;
    if (bookOut) {
      armL = -0.5 + armL * 0.2;
      armLz += 0.05;
    }
    if (this.shielding && this.state !== 'attack') {
      armL = -1.15;
      armLz = 0.34;
      armR = heldBlade ? -1.05 : armR;
      torsoYaw = -0.2;
      crouch += 0.025;
    }

    switch (this.state) {
      case 'attack': {
        const it = this.attackItem;
        const tt = clamp(this.stateT / this.stateDur, 0, 1);
        const hitT = this.attackHitFrac;
        rate = 30;
        const family = weaponFamily(it, it.held || this.heldKind);
        const step = this.attackStep;
        if (step) {
          // Each weapon class plays its own keyed three-step chain (attackCombos.js).
          const k = sampleStep(step, tt, this.atkPose);
          atkHop = k.hop || 0;
          rate = it.kind === 'melee' ? 44 : 34;
          armR = k.aR;
          armRz = k.aRz;
          armL = k.aL;
          armLz = k.aLz;
          if (family === 'hammer') {
            // A one-handed hammer uses the free arm to balance the blow.
            armL = -0.32 + 0.3 * Math.sin(Math.PI * tt) * step.side;
            armLz = -0.12 - 0.22 * Math.sin(Math.PI * tt);
          }
          torsoYaw = k.ty;
          lean = k.ln;
          crouch = k.cr;
          tilt = k.tl;
          legL = k.lL;
          legR = k.lR;
          headPitch = k.hp;
          if (it.kind === 'ranged') {
            // The step's own drive (a lunge, a leap) keeps its stance; any other travel is walked.
            stepW = walkW * (1 - Math.min(1, Math.abs(stepLunge(step, tt)) * 1.6)) * (1 - smooth01(atkHop / 0.08));
            keyLegs = [legL, legR];
            legL = lerp(legL, step0.legL, stepW);
            legR = lerp(legR, step0.legR, stepW);
            crouch *= 1 - stepW * 0.4;
            // Shooters keep their eyes on the line of fire while the torso turns side-on,
            // and the shot gives a small kick back through the shoulders.
            const kick = Math.exp(-Math.pow((tt - hitT) / 0.06, 2)) * (tt > hitT - 0.02 ? 1 : 0);
            headPitch -= lean * 0.4;
            lean -= kick * (family === 'crossbow' ? 0.07 : 0.035);
            torsoYaw += kick * (family === 'bow' ? 0.06 : 0.03);
            break;
          }
          // Whole-body follow-through: hips and head counter-rotate, then recover
          // after the weapon has passed the target.
          const bodySide = step.side;
          const impactPulse = Math.exp(-Math.pow((tt - hitT) / 0.09, 2));
          const recovery = ease(clamp((tt - hitT) / Math.max(0.08, 1 - hitT), 0, 1));
          const followThrough = Math.sin(Math.PI * clamp(recovery, 0, 1));
          const mass = family === 'heavy' ? 1.3 : family === 'scythe' ? 1.15 : family === 'spear' ? 0.85 : family === 'dual' ? 0.75 : 0.9;
          hipX += bodySide * (0.016 + impactPulse * 0.025) * followThrough * mass;
          tilt += bodySide * impactPulse * 0.04 * mass;
          headPitch -= lean * 0.45;
          lean += impactPulse * 0.09 * mass;
          headPitch -= impactPulse * 0.03 * mass;
          if (family !== 'dual') armLz += bodySide * impactPulse * 0.06;
          // Plant the lead foot and turn the rear foot through the cut.
          legLz = -bodySide * (family === 'dual' ? 0.05 : 0.1) * (0.35 + impactPulse);
          legRz = bodySide * (family === 'heavy' || family === 'scythe' ? 0.13 : 0.08) * (0.3 + impactPulse);
        } else if (it.kind === 'melee') {
          const p = tt < hitT ? ease(tt / hitT) : 1 - ease((tt - hitT) / (1 - hitT));
          armR = lerp(-0.8, -2.5, p);
          torsoYaw = 0.5 * p;
        } else if (it.kind === 'ranged') {
          const releaseT = Number.isFinite(hitT) ? clamp(hitT, 0.2, 0.85) : 0.68;
          const p = tt < releaseT ? ease(tt / releaseT) : 1 - ease((tt - releaseT) / (1 - releaseT));
          const rel = tt > releaseT ? Math.max(0, 1 - (tt - releaseT) / 0.14) : 0;
          if (family === 'bow') {
            // Bow arm points at the target; draw hand travels back to the cheek.
            armR = lerp(-0.35, -1.72, p);
            armL = lerp(-0.1, -1.55, p);
            armRz = -0.16 * p;
            armLz = 0.12 * p;
            torsoYaw = -0.34 * p;
            lean = -0.04 * p - rel * 0.06;
          } else if (family === 'crossbow') {
            // Stock braced at the shoulder; lead hand supports the fore-end.
            armR = lerp(-0.5, -1.42, p);
            armL = lerp(-0.15, -1.2, p);
            armRz = -0.06 * p;
            armLz = 0.08 * p;
            torsoYaw = -0.18 * p;
            lean = -0.08 * p - rel * 0.04;
          } else {
            // Focus weapons rise into a controlled casting line rather than mimicking a bow draw.
            armR = lerp(-0.35, -1.85, p);
            armL = lerp(0, -1.05, p);
            armRz = -0.12 * p;
            torsoYaw = -0.12 * p;
            lean = -0.08 * p;
            headPitch = -0.12 * p;
          }
          // A shot has a small release recoil and a controlled return to aim.
          lean -= rel * (family === 'crossbow' ? 0.075 : 0.045);
          torsoYaw += rel * (family === 'bow' ? 0.09 : 0.045);
          headPitch += rel * 0.045;
          crouch = 0.025 * p;
          legL = lerp(legL, 0.2, p);
          legR = lerp(legR, -0.18, p);
          headPitch += -0.04 * p;
        } else {
          const p = tt < hitT / it.dur ? ease(tt / (hitT / it.dur)) : 1;
          armR = tt < 0.5 ? lerp(-0.6, -2.4, p) : lerp(-2.4, -0.4, ease((tt - 0.5) / 0.5));
          torsoYaw = tt < 0.5 ? 0.4 * p : -0.3;
          lean = tt < 0.5 ? -0.1 * p : 0.2 * (1 - ease((tt - 0.5) / 0.5));
        }
        break;
      }
      case 'use': {
        const tt = clamp(this.stateT / this.stateDur, 0, 1);
        const sw = Math.sin(tt * Math.PI);
        if (this.sipping) {
          armR = lerp(-0.45, -2.55, sw);
          armRz = -0.15 * sw;
          headPitch = -0.7 * sw;
          lean = -0.16 * sw;
        } else {
          armR = -1.6 + sw * -0.6;
          armL = -1.2;
          headPitch = -0.14 * sw;
          lean = -0.06 * sw;
        }
        break;
      }
      case 'roll': {
        // A dodge roll in three beats: the arms are thrown forward as the hunter dives, then chin down, knees to
        // the chest and arms wrapped in for the tumble, then the legs plant and the hunter comes up (rollPose).
        const r = rollPose(clamp(this.stateT / this.stateDur, 0, 1));
        this.rollJoint = r;
        pivotX = r.spin * TAU;
        // The shoulder lands on armR + eR (the elbow override below), so the elbow is taken back out here.
        armR = r.shoulder - r.elbow;
        armL = r.shoulder - r.elbow;
        armRz = -r.spread;
        armLz = r.spread;
        legL = r.legL;
        legR = r.legR;
        crouch = r.crouch;
        lean = r.lean;
        headPitch = r.head;
        tilt = 0;
        torsoYaw = 0;
        pivotY = 0.55 - 0.16 * r.tuck;
        rate = 64;
        break;
      }
      case 'stagger': {
        const wob = Math.sin(this.stateT * 22) * 0.08;
        armR = -0.1 + wob;
        armL = 0.3 - wob;
        armRz = -0.5;
        armLz = 0.5;
        lean = -0.4;
        headPitch = -0.3;
        crouch = 0.06;
        legL = 0.4;
        legR = -0.35;
        torsoYaw = wob;
        break;
      }
      case 'dead': {
        const u = this.stateT;
        const kneel = ease(clamp(u / 0.35, 0, 1));
        const fall = clamp((u - 0.3) / 0.75, 0, 1);
        const bounce = fall > 0 ? 1 - Math.exp(-5.5 * fall) * Math.cos(9 * fall) : 0;
        crouch = 0.16 * kneel;
        legL = 0.9 * kneel;
        legR = -0.5 * kneel;
        lean = -0.2 * kneel;
        pivotX = -bounce * 1.52;
        pivotY = 0.55 - 0.27 * ease(fall);
        armR = 0.5 - kneel * 0.6;
        armL = 0.4 - kneel * 0.5;
        armRz = -0.9 * ease(fall);
        armLz = 0.9 * ease(fall);
        headPitch = -0.3 * kneel;
        tilt = 0;
        torsoYaw = 0;
        rate = 16;
        if (!this.deadFx && fall > 0.5) {
          this.deadFx = true;
          this.game.fx.shockwave(this.pos.x, this.pos.y, this.pos.z, 0xd9c9a0, 1.2);
          this.game.shake(0.25);
        }
        break;
      }
      case 'gather': {
        const a = this.gAnim;
        if (!a || !this.gatherReady) break;
        const u = a.u;
        rate = 28;
        if (a.name === 'smith') {
          // At the anvil: the left hand holds the work on the face, the right lifts the hammer high and brings it
          // down on the strike, rings off it and lifts again (src/systems/stationFx.js times the sparks).
          const v = this.stationPhase ?? 0;
          rate = 26;
          legL = 0.28;
          legR = -0.28;
          crouch = 0.07;
          lean = 0.24;
          headPitch = 0.32;
          armL = -1.0;
          armLz = 0.12;
          if (v < 0.42) {
            const k = ease(v / 0.42);
            armR = lerp(-1.0, -2.55, k);
            armRz = lerp(-0.05, -0.22, k);
            lean = lerp(0.24, 0.08, k);
            torsoYaw = lerp(0, 0.16, k);
          } else if (v < STRIKE_AT) {
            const k = clamp((v - 0.42) / (STRIKE_AT - 0.42), 0, 1);
            armR = lerp(-2.55, -0.82, k * k);
            armRz = lerp(-0.22, 0.04, k);
            lean = lerp(0.08, 0.32, k);
            torsoYaw = lerp(0.16, -0.06, k);
          } else {
            const k = ease((v - STRIKE_AT) / (1 - STRIKE_AT));
            armR = lerp(-0.82, -1.0, k) - Math.sin(k * Math.PI) * 0.18;
            armRz = lerp(0.04, -0.05, k);
            lean = lerp(0.32, 0.24, k);
            torsoYaw = lerp(-0.06, 0, k);
          }
        } else if (a.name === 'smelt') {
          // At the forge: both hands on the bellows' handles, pressed down and drawn up again.
          const v = this.stationPhase ?? 0;
          const k = Math.sin(v * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
          rate = 20;
          legL = 0.32;
          legR = -0.3;
          crouch = 0.05 + 0.08 * k;
          lean = 0.28 + 0.16 * k;
          armR = lerp(-1.55, -0.95, k);
          armL = lerp(-1.5, -0.9, k);
          armRz = 0.08;
          armLz = -0.08;
          headPitch = 0.22;
        } else if (a.name === 'bury') {
          // Down on one knee over the grave: three scoops of earth, the bone laid in with both hands, two sweeps
          // of the spoil back over it and two pats (src/systems/buryFx.js draws the hole, bone and mound).
          const v = this.buryU ?? u;
          const s = buryStage(v);
          const kneel = ease(clamp(this.stateT / 0.35, 0, 1));
          rate = 18;
          crouch = 0.42 * kneel;
          legL = 0.95 * kneel;
          legR = -0.55 * kneel;
          lean = 0.5 * kneel;
          headPitch = 0.42 * kneel;
          armL = -0.55;
          armLz = 0.18;
          armR = -0.7;
          armRz = -0.1;
          if (v >= 0.1 && v < 0.5) {
            // Scoop: the right hand digs in and down, then throws the earth out to the side onto the heap.
            const ph = ((v - 0.1) / 0.4) * BURY_AT.scoops.length;
            const k = ph % 1;
            const dig = k < 0.55 ? ease(k / 0.55) : 1 - ease((k - 0.55) / 0.45);
            armR = lerp(-0.55, -1.15, dig);
            armRz = lerp(-0.55, 0.05, dig);
            torsoYaw = lerp(-0.18, 0.08, dig);
            lean = 0.5 + 0.12 * dig;
            armL = -0.75;
          } else if (v >= 0.5 && v < 0.62) {
            // Lay the bone in with both hands.
            const k = Math.sin(((v - 0.5) / 0.12) * Math.PI);
            armR = lerp(-0.8, -1.15, k);
            armL = lerp(-0.7, -1.15, k);
            armRz = 0.1;
            armLz = -0.1;
            lean = 0.5 + 0.2 * k;
            headPitch = 0.42 + 0.15 * k;
          } else if (v >= 0.62 && v < 0.86) {
            // Sweep the heap back in: both arms gather inward across the hole.
            const k = Math.sin(((v - 0.62) / 0.24) * Math.PI * BURY_AT.sweeps.length) * 0.5 + 0.5;
            armR = -1.1;
            armL = -1.05;
            armRz = lerp(-0.6, 0.18, k);
            armLz = lerp(0.6, -0.12, k);
            torsoYaw = lerp(-0.12, 0.08, k);
            lean = 0.62;
          } else if (v >= 0.86) {
            // Pat the mound down twice with the flat of both hands.
            const k = Math.abs(Math.sin(((v - 0.86) / 0.14) * Math.PI * BURY_AT.pats.length));
            armR = lerp(-1.15, -0.8, k);
            armL = lerp(-1.1, -0.78, k);
            armRz = 0.05;
            armLz = -0.05;
            lean = 0.58 - 0.06 * k * (1 - s.pat);
          }
          armR *= 0.6 + 0.4 * kneel;
          armL *= 0.6 + 0.4 * kneel;
        } else if (a.name === 'mine') {
          // Both hands on the haft: up over the right shoulder and slammed onto the ore; every other swing
          // swoops down and up the right side first (minePose.js). The swing parity rides in `dip`, so every
          // screen shows the same stroke.
          const k = minePose(u, (a.dip || 0) >= 0.5 ? 1 : 0);
          mineKeys = k;
          armR = k.armR;
          armRz = k.armRz;
          armL = k.armR * 0.92;
          armLz = -0.1;
          torsoYaw = k.torsoYaw;
          lean = k.lean;
          crouch = k.crouch;
          headPitch = k.headPitch;
          legL = k.legL;
          legR = k.legR;
        } else if (a.name === 'chop') {
          // Side cuts into the trunk, one side then the other (chopPose.js). Which side rides in `dip`, as for the
          // pick, so every screen shows the same swing. The arms are brought to the axe in armRig.
          const k = chopPose(u, a.dip);
          chopKeys = k;
          // Knees soft, feet planted well apart.
          legL = 0.34;
          legR = -0.3;
          legLz = 0.1;
          legRz = -0.1;
          armR = -1.1;
          armL = -1.1;
          torsoYaw = k.yaw;
          lean = k.lean;
          crouch = k.crouch;
          tilt = k.tilt;
          hipX = k.hipX;
          headYaw = k.headYaw;
          headPitch = k.headPitch;
        } else if (a.name === 'shear') {
          // Down on one knee against the sheep: the left hand holds it by the wool, the right runs the shears along
          // its side in two long closing strokes (gatherFx.js SNIP_AT) and draws back for the next.
          const kneel = ease(clamp(this.stateT / 0.35, 0, 1));
          const push = Math.sin(clamp(u / 0.8, 0, 1) * Math.PI);
          const snip = Math.max(0, Math.sin(u * Math.PI * 2 * 3)) * (u < 0.8 ? 1 : 0);
          crouch = 0.3 * kneel;
          legL = 0.85 * kneel;
          legR = -0.5 * kneel;
          lean = (0.3 + 0.12 * push) * kneel;
          headPitch = 0.3 * kneel;
          headYaw = lerp(-0.12, 0.12, push);
          armL = -1.25;
          armLz = 0.3;
          armR = lerp(-0.95, -1.4, push) + snip * 0.07;
          armRz = lerp(-0.45, 0.12, push);
          torsoYaw = lerp(-0.18, 0.14, push);
        } else if (a.name === 'cast') {
          const back = ease(clamp(u / 0.5, 0, 1));
          const fwd = ease(clamp((u - 0.5) / 0.16, 0, 1));
          const settle = ease(clamp((u - 0.72) / 0.28, 0, 1));
          armR = lerp(lerp(-0.8, -2.7, back), -1.0, fwd);
          armL = lerp(-0.4, -0.9, back) * (1 - fwd * 0.4);
          lean = lerp(lerp(0.04, -0.22, back), 0.2, fwd) * (1 - settle * 0.7);
          torsoYaw = lerp(0.2 * back, -0.15, fwd) * (1 - settle);
          legL = 0.3;
          legR = -0.3;
          headPitch = lerp(0, 0.1, settle);
        } else if (a.name === 'wait') {
          const sway = Math.sin(t * 1.3) * 0.02;
          armR = -1.05 + sway - a.dip * 0.22;
          armL = -0.62 + sway * 0.5;
          armLz = 0.12;
          lean = 0.07;
          torsoYaw = -0.12;
          legL = 0.28;
          legR = -0.28;
          headPitch = 0.14 + a.dip * 0.12;
          headYaw = Math.sin(t * 0.7) * 0.12;
        } else if (a.name === 'bite') {
          const y1 = ease(clamp(u / 0.3, 0, 1));
          // The strike throws the rod back, then the hunter leans against the fish and it pulls (`dip`) until it gives.
          const y2 = ease(clamp((u - 0.35) / 0.4, 0, 1));
          const pull = a.dip || 0;
          armR = lerp(lerp(-1.05, -2.3, y1), -1.72 + pull * 0.2, y2);
          armL = lerp(lerp(-0.62, -1.5, y1), -1.2 + pull * 0.14, y2);
          armLz = 0.16 * y1;
          lean = lerp(lerp(0.07, -0.34, y1), -0.2 + pull * 0.07, y2);
          torsoYaw = -0.12 + pull * 0.05 * y2;
          legL = lerp(0.28, 0.42, y1);
          legR = -lerp(0.28, 0.42, y1);
          crouch = 0.05 * y1;
          headPitch = lerp(lerp(0.14, -0.2, y1), 0.12, y2);
        } else if (a.name === 'catch') {
          const k = catchPose(u, a.dip > 0.5);
          rate = 16;
          armR = k.armR;
          armRz = k.armRz;
          armL = -0.62;
          armLz = 0.12;
          lean = k.lean;
          torsoYaw = k.torsoYaw;
          legL = k.legL;
          legR = k.legR;
          crouch = k.crouch;
          headPitch = k.headPitch;
          headYaw = k.headYaw;
          rodYaw = k.rodYaw;
        } else if (a.name === 'net') {
          const rise = ease(clamp(u / 0.22, 0, 1));
          const dip = ease(clamp((u - 0.22) / 0.26, 0, 1));
          const lift = ease(clamp((u - 0.58) / 0.28, 0, 1));
          const rest = ease(clamp((u - 0.86) / 0.14, 0, 1));
          armR = -0.6 - rise * 0.5;
          armR = lerp(armR, 0.2, dip);
          armR = lerp(armR, -1.5, lift);
          armR = lerp(armR, -0.7, rest);
          armL = lerp(-0.3, -0.8, rise) * (1 - dip) + lerp(0.1, -1.1, lift) * dip;
          lean = lerp(0.1 * rise, 0.65, dip);
          lean = lerp(lean, 0.15, lift);
          lean = lerp(lean, 0.06, rest);
          crouch = 0.1 * dip * (1 - lift);
          legL = 0.55 * dip * (1 - lift) + 0.2;
          legR = -0.35 * dip * (1 - lift) - 0.2;
          torsoYaw = -0.1;
          headPitch = 0.2 * dip * (1 - lift);
        } else if (a.name === 'cook' || a.name === 'serve') {
          // At the rotisserie (cookSpit.js), then taking the fish off it. The hands are brought to it in reachSpit.
          const k = a.name === 'cook' ? cookPose(u) : servePose(u, a.dip > 0.5);
          rate = 16;
          armR = k.armR;
          armRz = k.armRz;
          armL = k.armL;
          armLz = k.armLz;
          lean = k.lean;
          torsoYaw = k.torsoYaw;
          legL = k.legL;
          legR = k.legR;
          crouch = k.crouch;
          headPitch = k.headPitch;
          headYaw = k.headYaw;
        } else if (a.name === 'light') {
          const rise = ease(clamp(u / 0.4, 0, 1));
          const strike = ease(clamp((u - 0.48) / 0.16, 0, 1));
          const back = ease(clamp((u - 0.7) / 0.3, 0, 1));
          crouch = 0.22 * rise * (1 - back * 0.35);
          lean = lerp(0.4 * rise, 0.55, strike) * (1 - back * 0.7);
          armR = lerp(lerp(-0.35, -1.7, rise), 0.35, strike);
          armR = lerp(armR, -0.45, back);
          armL = lerp(-0.2, -0.7, rise) * (1 - back);
          legL = 0.15 + crouch * 2.2;
          legR = -0.1 - crouch;
          headPitch = 0.4 * rise * (1 - back * 0.5);
          torsoYaw = 0.05;
        }
        break;
      }
      default:
    }

    // A leaping skill is keyed from take-off to landing; any other leap flies arms-high.
    const inAir = this.leapArm || this.leapT > 0;
    const castKeys = this.castT > 0 ? skillPose(this.castAnim, this.heldKind) : null;
    if (inAir && !castKeys?.land) {
      const rising = this.vy > 0;
      armR = rising ? -2.6 : -0.4;
      armL = rising ? -2.6 : -0.2;
      legL = rising ? -0.9 : 0.6;
      legR = rising ? 0.2 : 0.7;
      lean = rising ? 0.45 : 0.15;
      torsoYaw = 0;
    } else if (castKeys) {
      const keyedPose = castKeys;
      if (keyedPose.land) {
        // Flown until the feet touch down, however far the ground falls away, then on from the landing.
        const e = this.castDur - this.castT;
        if (e < 0.05) this.castFlown = false;
        if (this.leapArm) {
          this.castFlown = true;
          if (e > keyedPose.land - 0.02) this.castT = this.castDur - keyedPose.land + 0.02;
        } else if (this.castFlown && e < keyedPose.land) this.castT = this.castDur - keyedPose.land;
      }
      // Crafting loops its stroke for as long as the work runs (src/systems/craftWork.js).
      const { v, w } = keyedPose.cycle ? sampleCycle(keyedPose, this._workT || 0, this.castT) : performPose(keyedPose, clamp(1 - this.castT / (this.castDur || 1), 0, 1));
      // Walking keeps the legs; the upper body still plays the skill.
      const legW = w * (inAir ? 1 : 1 - walkW);
      acting = true;
      const mix = (cur, key, k) => (key === undefined ? cur : lerp(cur, key, k));
      armR = mix(armR, v.armR, w);
      armL = mix(armL, v.armL, w);
      armRz = mix(armRz, v.armRz, w);
      armLz = mix(armLz, v.armLz, w);
      lean = mix(lean, v.lean, w);
      torsoYaw = mix(torsoYaw, v.yaw, w);
      tilt = mix(tilt, v.tilt, w);
      headPitch = mix(headPitch, v.head, w);
      headYaw = mix(headYaw, v.headYaw, w);
      if (!keyedPose.cycle && v.aim === undefined) {
        // Nobody holds power still: the raised arms float and the chest breathes with it, and an arm braced behind a
        // weapon or a shield gives a little. By the cast's own clock, so it is the same on every screen.
        const e = (this.castDur || 1) - this.castT;
        const live = w * smooth01((e - castBeat(keyedPose)) / 0.2) * (SPELL_FAMILIES.has(heldFamily) ? 1 : 0.6);
        armR += Math.sin(e * 10.5) * 0.035 * live;
        armL += Math.sin(e * 9.3 + 1.9) * 0.055 * live;
        armLz += Math.sin(e * 7.1) * 0.04 * live;
        lean += Math.sin(e * 8.2 + 0.6) * 0.018 * live;
        torsoYaw += Math.sin(e * 5.4) * 0.03 * live;
      }
      crouch = mix(crouch, v.crouch, legW);
      if (!keyedPose.cycle) {
        // The body goes into it: the knees gather under the wind-up, and as the skill leaves the weight drives on after
        // it, the longer skills the harder. A shot is only sunk into, so the line of fire holds.
        const e = (this.castDur || 1) - this.castT;
        const beat = castBeat(keyedPose);
        const mass = clamp((keyedPose.dur || 0.7) / 0.75, 0.75, 1.35);
        const gather = beat > 0.08 && e < beat ? Math.sin(Math.PI * Math.pow(clamp(e / beat, 0, 1), 1.6)) : 0;
        const x = (e - beat) / 0.075;
        const drive = x > 0 ? x * Math.exp(1 - x) : 0;
        // Feet turning under a whirl keep their own height.
        if (!v.spin) crouch += (gather * 0.022 + drive * 0.03) * mass * legW;
        if (v.aim === undefined) {
          lean += (drive * 0.075 - gather * 0.03) * mass * w;
          headPitch -= (drive * 0.06 - gather * 0.03) * mass * w;
          armLz += drive * 0.07 * mass * w;
        }
      }
      legL = mix(legL, v.legL, legW);
      legR = mix(legR, v.legR, legW);
      // The legs are on the sides their names say: the right one spreads to +z, the left one to -z.
      legRz = mix(legRz, v.wide === undefined ? undefined : v.wide, legW);
      legLz = mix(legLz, v.wide === undefined ? undefined : -v.wide, legW);
      pivotY += (v.hop || 0) * legW;
      this.castPose = { py: keyedPose.cycle ? undefined : v.py, eR: v.eR, eL: v.eL, w, spin: v.spin, lv: v.lv, wp: v.wp, wr: v.wr, wy: v.wy, two: v.two, aim: v.aim, dw: v.dw, pull: v.pull, arw: v.arw, dl: v.dl, oL: v.oL, oR: v.oR, xL: v.xL, xR: v.xR, tL: v.tL, tR: v.tR, uL: v.uL, uR: v.uR };
    } else if (this.castT > 0) {
      if (this.castAnim === 'spin') {
        armR = -1.6;
        armL = -1.6;
        torsoYaw = Math.sin(this.castT * 32) * 1.15;
        lean = 0.08;
      } else if (this.castAnim === 'bash') {
        armL = -1.9;
        torsoYaw = 0.7;
        lean = 0.12;
      } else if (this.castAnim === 'slam') {
        armR = -2.5;
        armL = -2.5;
        lean = 0.35;
      } else if (this.castAnim === 'heal') {
        const tt = clamp(this.stateT / Math.max(0.2, this.stateDur), 0, 1);
        const sw = Math.sin(Math.min(1, tt) * Math.PI);
        armR = -2.35 * sw;
        armL = -2.15 * sw;
        lean = -0.22 * sw;
        headPitch = -0.38 * sw;
        torsoYaw = 0;
        legL = 0.15 * sw;
        legR = -0.12 * sw;
      } else if (this.castAnim === 'smite') {
        const tt = clamp(this.stateT / Math.max(0.2, this.stateDur), 0, 1);
        const wind = ease(clamp(tt / 0.38, 0, 1));
        const strike = ease(clamp((tt - 0.38) / 0.22, 0, 1));
        const settle = ease(clamp((tt - 0.68) / 0.32, 0, 1));
        armR = lerp(lerp(-0.45, -2.55, wind), -0.55, strike);
        armR = lerp(armR, -0.7, settle);
        armL = lerp(-0.25, -1.05, wind) * (1 - strike * 0.45);
        lean = lerp(lerp(0.02, -0.28, wind), 0.32, strike) * (1 - settle * 0.75);
        torsoYaw = lerp(0.18 * wind, -0.22, strike) * (1 - settle);
        headPitch = lerp(-0.12 * wind, 0.16, strike);
      } else if (this.castAnim === 'cleave') {
        const tt = clamp(this.stateT / Math.max(0.2, this.stateDur), 0, 1);
        const wind = ease(clamp(tt / 0.42, 0, 1));
        const strike = ease(clamp((tt - 0.42) / 0.2, 0, 1));
        const settle = ease(clamp((tt - 0.7) / 0.3, 0, 1));
        armR = lerp(lerp(-0.4, -2.9, wind), 0.25, strike);
        armL = lerp(lerp(-0.3, -2.4, wind), -0.15, strike);
        armR = lerp(armR, -0.55, settle);
        armL = lerp(armL, -0.35, settle);
        torsoYaw = lerp(0.35 * wind, -0.7, strike) * (1 - settle);
        lean = lerp(lerp(0, -0.16, wind), 0.22, strike) * (1 - settle * 0.8);
        crouch = 0.03 * strike * (1 - settle);
        legL = 0.28 * strike;
        legR = -0.16 * strike;
        headPitch = 0.1 * strike * (1 - settle);
      } else if (this.castAnim === 'guard') {
        const tt = clamp(this.stateT / Math.max(0.2, this.stateDur), 0, 1);
        const up = ease(clamp(tt / 0.35, 0, 1));
        armL = lerp(-0.3, -1.85, up);
        armR = lerp(-0.2, -0.7, up);
        torsoYaw = 0.4 * up;
        lean = 0.12 * up;
        crouch = 0.07 * up;
        headPitch = 0.08 * up;
      }
    }

    if (stowW > 0 && this.state !== 'attack') {
      torsoYaw += stowHip ? -0.42 * stowW : 0.22 * stowW;
      lean += stowHip ? 0.1 * stowW : -0.05 * stowW;
      headPitch += stowHip ? 0.22 * stowW : 0;
      headYaw += stowHip ? 0.25 * stowW : -0.2 * stowW;
    }

    if (flinch > 0 && this.state !== 'dead' && this.state !== 'roll') {
      const f2 = flinch * flinch;
      lean = lerp(lean, -0.42, f2);
      headPitch = lerp(headPitch, -0.4, f2);
      armRz = lerp(armRz, -0.7, f2);
      armLz = lerp(armLz, 0.7, f2);
      armL = lerp(armL, 0.3, f2);
      torsoYaw += Math.sin(this.hurtT * 50) * 0.08 * flinch;
      crouch += 0.05 * f2;
    }

    dt = Math.min(dt, 0.05);
    const sp = this.sp || (this.sp = new SpringSet());
    if (this.landT > 0) {
      crouch += this.landT;
      this.landT = Math.max(0, this.landT - dt * 0.6);
    }
    const airborne = this.leapArm || this.leapT > 0;
    const locomoting = this.state !== 'attack' && this.state !== 'roll' && this.state !== 'dead' && !airborne;
    if (locomoting) stepW = 1;
    const rangedAim = this.state === 'attack' && this.attackItem?.kind === 'ranged';

    const flexOf = (total) => 0.14 + clamp(-total - 0.5, 0, 2.6) * 0.3;
    let eR = flexOf(armR) + (this.state === 'attack' ? 0 : idleElbowR);
    if (mineKeys) eR = mineKeys.eR;
    this.chopKeys = chopKeys;
    let eL = flexOf(armL) + (this.state === 'attack' ? 0 : idleElbowL);
    const cp = this.castT > 0 && skillPose(this.castAnim, this.heldKind) ? this.castPose : null;
    if (cp) {
      if (cp.eR !== undefined) eR = lerp(eR, cp.eR, cp.w);
      if (cp.eL !== undefined) eL = lerp(eL, cp.eL, cp.w);
    }
    // Elbows fold as an arm swings forward and open as it trails; a run carries them bent.
    const swingR = Math.max(0, -step.arm);
    const swingL = Math.max(0, step.arm);
    if (locomoting) {
      const carry = step.amount * (0.12 + 0.5 * step.run);
      eR += (carry + step.amount * 0.5 * swingR) * (heldBlade ? 0.65 : 1);
      eL += carry + step.amount * 0.5 * swingL;
    }
    if (this.state === 'attack' && this.attackStep) {
      // Elbows come from the step's keys: loaded on the wind-up, snapping
      // straight through contact, with a brief compression as the blow lands.
      const k = this.atkPose;
      const tt = clamp(this.stateT / this.stateDur, 0, 1);
      const impact = Math.exp(-Math.pow((tt - this.attackHitFrac) / 0.08, 2));
      const ranged = this.attackItem?.kind === 'ranged';
      eR = Math.max(0.04, eR + (k.eR || 0) + impact * (ranged ? 0.02 : 0.1));
      const oneHandedHammer = weaponFamily(this.attackItem, this.heldKind) === 'hammer';
      eL = Math.max(0.04, eL + (oneHandedHammer ? 0 : k.eL || 0) + impact * (ranged ? 0 : 0.06));
      if (!ranged) {
        // Loaded through the wind-up and the recovery: an arm only reaches straight as the blow lands.
        eR = Math.max(eR, swingElbowFloor(tt, this.attackHitFrac));
        eL = Math.max(eL, swingElbowFloor(tt, this.attackHitFrac, oneHandedHammer ? READY_ELBOW + 0.15 : READY_ELBOW));
      }
    } else if (rangedAim) {
      eR = heldFamily === 'bow' || heldFamily === 'crossbow' ? 0.1 : eR;
    }
    if (this.state === 'roll') {
      eR = this.rollJoint?.elbow ?? 1.6;
      eL = eR;
    } else if (this.state === 'dead') {
      eR = 0.5;
      eL = 0.5;
    } else if (this.state === 'stagger') {
      eR += 0.35;
      eL += 0.35;
    }
    if (airborne) {
      eR = this.vy > 0 ? 0.3 : 0.7;
      eL = eR;
    }
    if (this.shielding && this.state !== 'attack') eL = 0.72;
    // The second hand on a long grip keeps its elbow bent, reaching full length only at a swing's furthest reach.
    this.leadReach = supportReach(this.state === 'attack' && this.attackItem?.kind === 'melee'
      ? swingExtension(clamp(this.stateT / this.stateDur, 0, 1), this.attackHitFrac) : 0);

    let kL = step.kneeL;
    let kR = step.kneeR;
    if (this.state === 'attack') {
      kL = lerp(0.1 + Math.abs(keyLegs ? keyLegs[0] : legL) * 0.45, step.kneeL, stepW);
      kR = lerp(0.1 + Math.abs(keyLegs ? keyLegs[1] : legR) * 0.45, step.kneeR, stepW);
    }
    if (airborne) {
      kL = this.vy > 0 ? 0.9 : 0.35;
      kR = this.vy > 0 ? 0.25 : 0.45;
    }
    let flex = 0;
    if (this.state === 'roll') {
      kL = this.rollJoint?.kneeL ?? 1.5;
      kR = this.rollJoint?.kneeR ?? 1.5;
    } else if (this.state === 'dead') {
      kL = 1.3 * (crouch / 0.16 || 0);
      kR = 0.6 * (crouch / 0.16 || 0);
    } else {
      const ready = this.state === 'idle' || this.state === 'move' ? standingCrouch(guardingWeapon && this.heldKind, idle) : 0;
      const cs2 = sp.step('crouch', crouch + ready, dt, 18, 0.55);
      flex = Math.acos(clamp(1 - Math.max(0, cs2) / 0.72, 0.2, 1));
      legL -= flex;
      legR -= flex;
      kL += flex * 2;
      kR += flex * 2;
    }

    let near = null;
    let nd = 8;
    for (const mon of this.game.monsters) {
      if (mon.dead) continue;
      const d = Math.hypot(mon.x - this.pos.x, mon.z - this.pos.z);
      if (d < nd) {
        nd = d;
        near = mon;
      }
    }
    if (near && this.state !== 'dead' && this.state !== 'roll') {
      const want = angDiff(this.yaw, Math.atan2(near.x - this.pos.x, near.z - this.pos.z));
      // The eyes are on the monster, not wandering.
      headYaw -= glanceYaw * 0.85;
      headPitch -= glancePitch * 0.85;
      headRoll *= 0.3;
      headYaw += clamp(want, -0.85, 0.85) * (this.state === 'attack' ? 0.8 : 0.65);
      headPitch += clamp(((near.y + 1.1) - (this.pos.y + 1.6)) / Math.max(1.5, nd), -0.25, 0.25) * -0.6;
    }

    if (heldFamily === 'spear' && (this.state === 'idle' || this.state === 'move' || this.state === 'attack') && !this.shielding) {
      // Turn side-on so the shaft can point forward while passing outside the ribs.
      torsoYaw = SPEAR_STANCE_YAW + torsoYaw * (this.attackStep?.fx?.thrust && this.state === 'attack' ? 0.2 : 0.55);
    }
    // Trailing a greatsword, the torso turns toward it so the far hand can reach the hilt.
    if (this.trailW > 0 && this.state === 'idle') {
      const turn = GREATSWORD_STANCE_YAW * ease(this.trailW);
      torsoYaw += turn;
      // The eyes stay on the way ahead.
      headYaw -= turn * 0.45;
    }
    if (heldFamily === 'crossbow' && rangedAim && this.attackStep) {
      torsoYaw = torsoYaw * 0.2 + CROSSBOW_STANCE_YAW * this.atkPose.aim;
    }
    // The hips turn toward the way travelled, no further than the waist can twist under the aim.
    const hipTurn = clamp(way.turn * stepW, torsoYaw * 0.7 - 1.15, torsoYaw * 0.7 + 1.15);
    const keyed = this.state === 'attack' && this.attackStep;
    // A swing turns the hips first and further, over the planted feet; the chest unwinds on top of them.
    // A cast does the same, its hips on their own time ahead of the chest.
    const castPy = acting && !keyed ? this.castPose.py : undefined;
    const hipKey = keyed ? this.atkPose.py * (this.attackItem?.kind === 'melee' ? 0.45 : 0.34)
      : castPy !== undefined ? lerp(torsoYaw * 0.3, castPy * (this.castPose.aim === undefined ? 0.42 : 0.32), this.castPose.w)
        : torsoYaw * 0.3;
    const pelvis = clamp(hipKey, torsoYaw - 0.8, torsoYaw + 0.8) + hipTurn + step.pelvisYaw * stepW;
    // The hip rides up over the leg that carries the weight.
    const list = step.pelvisList * stepW + (locomoting ? shift * 1.5 * stood : 0);
    legLz += step.legLz * stepW;
    legRz += step.legRz * stepW;
    const shoulderTargetR = armR + eR;
    const shoulderTargetL = armL + eL;
    const wA = rate;
    // A cast is eased into from wherever the arms were, and is on its keys by the beat its blow or bolt leaves on;
    // afterwards the arms loosen and swing through the rest with some give.
    const sinceBeat = acting ? this.castDur - this.castT - castBeat(castKeys) : 0;
    const castOn = acting && !castKeys.cycle && !(flinch > 0) && this.state !== 'attack' && this.state !== 'roll' && this.state !== 'dead' && this.state !== 'stagger';
    const keyBlend = keyed ? ease(clamp(this.stateT / (0.18 * this.stateDur), 0, 1))
      : castOn ? ease(clamp((this.castDur - this.castT) / clamp(castBeat(castKeys) * 1.25, 0.12, 0.2), 0, 1)) * (1 - 0.6 * smooth01((sinceBeat - 0.02) / 0.1)) : 0;
    // Blend into the clip, then follow its timing so the hands arrive on
    // the contact frame. The key easing supplies the swing's acceleration.
    const jointPose = (key, target, frequency, damping) => {
      if (keyBlend === 1) {
        sp.get(key).snap(target);
        return target;
      }
      return lerp(sp.step(key, target, dt, frequency, damping), target, keyBlend);
    };
    const jR = jointPose('armRx', shoulderTargetR, wA, 0.78);
    m.armR.rotation.set(jR, 0, m.armR.rotation.z);
    m.armR.rotation.z = jointPose('armRz', armRz, wA * 0.8, 0.8);
    m.armL.rotation.set(jointPose('armLx', shoulderTargetL, wA, 0.78), 0, m.armL.rotation.z);
    m.armL.rotation.z = jointPose('armLz', armLz, wA * 0.8, 0.8);
    m.elbowR.rotation.x = -jointPose('elR', eR, wA * 0.75, 0.55);
    m.elbowL.rotation.x = -jointPose('elL', eL, wA * 0.75, 0.55);
    // The shoulder goes with the arm: up as it is raised overhead, forward as it reaches, and it lifts with a breath.
    const girdle = (arm, x) => {
      const rest = arm.userData.rest || (arm.userData.rest = arm.position.clone());
      const up = smooth01((-x - 1.2) / 1.7);
      const out = Math.sin(clamp(-x, 0, Math.PI));
      arm.position.set(rest.x * (1 - 0.06 * up), rest.y + 0.035 * up + (breathing * 0.006 + life.shrug * 0.02 * calm) * easy, rest.z + 0.022 * out);
    };
    girdle(m.armR, m.armR.rotation.x);
    girdle(m.armL, m.armL.rotation.x);
    const aimed = heldFamily === 'bow' || heldFamily === 'crossbow';
    let weaponPitch = 0;
    let weaponYaw = 0;
    let weaponRollLag = 0;
    // A spear rests level along the forearm with its point slightly raised.
    // Bows and crossbows stay upright and level with the body the same way.
    let level = (heldFamily === 'spear' || aimed) && this.state !== 'roll' && this.state !== 'dead' && !this.sipping ? 1 : 0;
    if (level) weaponPitch = heldFamily === 'bow' ? BOW_READY_PITCH : -0.4;
    // A carried staff rides head forward and up (carryStaff); keep it there while the carry eases back in after a cast.
    if (heldFamily === 'staff' && this.state === 'idle' && !this.sipping) {
      level = 1;
      weaponPitch = -0.6;
    }
    if (heldBlade && locomoting && step.amount > 0) {
      // The wrist gives as the arm swings, so a blade carried at a run rides steady instead of waving with the fist.
      weaponPitch -= (m.armR.rotation.x + m.elbowR.rotation.x + 1.09) * 0.6 * Math.min(1, step.amount);
    }
    // Any other weapon carried in one fist rides steady the same way, about where the forearm rests at this pace. The
    // give follows the arm as it is this frame, not a beat behind it.
    const giving = (carriedOneHand || guardedBlade) && locomoting && step.amount > 0 && this.state !== 'attack' && !cp && !this.sipping;
    this.giveW = (this.giveW || 0) + ((giving ? 1 : 0) - (this.giveW || 0)) * Math.min(1, dt * 12);
    const wristGive = this.giveW > 0.001 ? -(m.armR.rotation.x + m.elbowR.rotation.x - armRRest) * 0.85 * this.giveW * Math.min(1, step.amount) : 0;
    this.levelRoll = 0;
    this.levelYaw = 0;
    if (this.state === 'attack' && this.attackItem?.kind === 'ranged' && this.attackStep) {
      // Shots and casts aim the weapon down the line of fire; a brief kick follows the release.
      const k = this.atkPose;
      level = aimed ? 1 : k.lv || 0;
      const tt = clamp(this.stateT / this.stateDur, 0, 1);
      const kick = Math.exp(-Math.pow((tt - this.attackHitFrac) / 0.05, 2)) * (tt > this.attackHitFrac - 0.01 ? 1 : 0);
      const family = weaponFamily(this.attackItem, this.attackItem.held || this.heldKind);
      weaponPitch = (k.wp || 0) - kick * (family === 'crossbow' ? 0.14 : family === 'bow' ? 0.05 : 0.09);
      this.levelRoll = k.wr || 0;
    } else if (this.state === 'attack' && this.attackItem?.kind === 'melee' && this.attackStep) {
      const k = this.atkPose;
      level = k.lv || 0;
      const tt = clamp(this.stateT / this.stateDur, 0, 1);
      const hitT = this.attackHitFrac;
      const impact = Math.exp(-Math.pow((tt - hitT) / 0.08, 2));
      const recover = ease(clamp((tt - hitT) / Math.max(0.08, 1 - hitT), 0, 1));
      const side = this.attackStep.side;
      const family = weaponFamily(this.attackItem, this.attackItem.held || this.heldKind);
      const weight = family === 'heavy' ? 1.3 : family === 'scythe' ? 1.15 : family === 'spear' ? 0.6 : family === 'dual' ? 0.75 : 0.7;
      // The wrist is keyed per step and trails the forearm a little after contact.
      // (Driven into the ground, it stays down until it is heaved out again.)
      const down = this.attackStep.ground || hitT;
      const reach = Math.exp(-Math.pow((tt - clamp(tt, hitT, down)) / 0.14, 2));
      // Let the wrists drive the head or edge through the target as the
      // shoulders come forward. Thrusts already have a level weapon track.
      weaponPitch = (k.wp || 0) + (family === 'spear' ? 0 : reach * -k.aR * 0.68) + impact * 0.06 * weight;
      weaponYaw = (k.wy || 0) + side * (impact * 0.08 + Math.sin(recover * Math.PI) * 0.1) * weight;
      weaponRollLag = (k.wr || 0) + side * (impact * 0.06 + Math.sin(recover * Math.PI) * 0.08) * weight;
    }
    if (cp && this.state !== 'attack' && this.state !== 'roll' && this.state !== 'dead') {
      // A skill's own keys aim the focus: the staff head or wand tip goes where the spell does.
      level = Math.max(level, (cp.lv || 0) * cp.w);
      weaponPitch = lerp(weaponPitch, cp.wp || 0, cp.w);
      this.levelRoll = (cp.wr || 0) * cp.w;
      // Whole turns of the focus end where they began, so the blend out never unwinds one.
      const wy = cp.wy || 0;
      this.levelYaw = (wy - Math.round(wy / (Math.PI * 2)) * Math.PI * 2) * cp.w;
    }
    this.levelW = sp.step('weaponLevel', level, dt, rate * 0.8, 0.9);
    if (cp && (cp.lv || 0) > 0 && this.state !== 'attack') {
      // Cast keys are already eased: follow them exactly so the focus is on the line when the spell leaves it.
      sp.get('weaponLevel').snap(level);
      this.levelW = level;
    }
    if (this.state === 'attack' && this.attackItem?.kind === 'ranged' && this.attackStep) {
      // Shot and cast keys are already eased; follow them exactly so a snap cast lands on the line.
      sp.get('weaponLevel').snap(level);
      this.levelW = level;
    }
    if (mineKeys) weaponPitch = mineKeys.wp;
    if (rodYaw) weaponYaw = rodYaw;
    this.levelPitch = weaponPitch;
    m.heldSlot.rotation.x = aimed ? -(m.armR.rotation.x + m.elbowR.rotation.x) : jointPose('weaponPitch', weaponPitch, rate * 0.72, 0.8) + wristGive;
    m.heldSlot.rotation.y = jointPose('weaponYaw', weaponYaw, rate * 0.68, 0.8);
    let roll = gripRoll(this.heldKind);
    if (swingRoll(this.heldKind) && !aimed && this.state === 'attack' && this.attackItem?.kind === 'melee' && this.attackStep) {
      // Flat blades roll edge-first for side cuts; the step keys say how far.
      roll = lerp(roll, roll - Math.PI / 2, clamp(this.atkPose.rl || 0, 0, 1));
    }
    m.heldSlot.rotation.z = roll + jointPose('weaponRollLag', weaponRollLag, rate * 0.62, 0.78);
    if (m.offhand) {
      const dual = DUAL_KINDS.has(this.heldKind);
      let offPitch = 0;
      let offYaw = 0;
      let offRoll = 0;
      if (dual && this.state === 'attack' && this.attackItem?.kind === 'melee') {
        const tt = clamp(this.stateT / this.stateDur, 0, 1);
        const hitT = this.attackHitFrac;
        const pulse = Math.exp(-Math.pow((tt - hitT) / 0.1, 2));
        const lead = this.attackStep?.side ?? (this.combo === 1 ? -1 : 1);
        offPitch = pulse * (this.combo === 2 ? -0.13 : 0.08);
        offYaw = -lead * pulse * 0.12;
        offRoll = -lead * pulse * 0.07;
      }
      m.offhand.rotation.x = sp.step('offhandPitch', offPitch, dt, rate * 0.65, 0.8);
      m.offhand.rotation.y = sp.step('offhandYaw', offYaw, dt, rate * 0.65, 0.8);
      m.offhand.rotation.z = (dual ? roll : 0) + sp.step('offhandRoll', offRoll, dt, rate * 0.65, 0.8);
    }

    // The stride is already a smooth curve; a stiff spring keeps the planted foot under the ground speed.
    const striding = stepW > 0.5 && mv > 0.2;
    const rolling = this.state === 'roll';
    const legW = striding ? 70 : rolling ? 48 : this.state === 'attack' ? 30 : 26;
    const kneeW = striding ? 70 : rolling ? 48 : 30;
    m.legL.rotation.x = sp.step('legL', legL, dt, legW, striding ? 1 : 0.85);
    m.legR.rotation.x = sp.step('legR', legR, dt, legW, striding ? 1 : 0.85);
    m.kneeL.rotation.x = sp.step('kL', kL, dt, kneeW, striding ? 1 : 0.8);
    m.kneeR.rotation.x = sp.step('kR', kR, dt, kneeW, striding ? 1 : 0.8);
    m.legL.rotation.z = sp.step('legLz', legLz, dt, striding ? legW : legW * 0.7, striding ? 1 : 0.8);
    m.legR.rotation.z = sp.step('legRz', legRz, dt, striding ? legW : legW * 0.7, striding ? 1 : 0.8);
    m.legL.position.y = 0;
    m.legR.position.y = 0;
    // Standing, casting or swinging, both feet stay on the floor whatever the stance (hunterFeet.js): the hip stands on
    // the longer leg and the other knee straightens or bends until its foot is down too. Walking keeps its gait; a
    // hop, a leap or a roll leaves the ground.
    const bodyRoll = this.pivot.rotation.z + (tilt * 0.4 - this.pivot.rotation.z) * Math.min(1, dt * 10);
    const hopNow = pivotY - 0.55 + atkHop;
    const grounded = !riding && !airborne && this.state !== 'roll' && this.state !== 'dead';
    const plantW = grounded ? (this.state === 'attack' ? 1 - stepW : acting ? 1 - walkW : 1 - Math.min(1, mv * 1.5)) * (1 - smooth01(clamp((hopNow - 0.015) / 0.08, 0, 1))) : 0;
    const rollTan = Math.tan(bodyRoll);
    const floorOff = (leg) => (leg.position.x + m.hip.position.x) * rollTan;
    if (plantW > 0.001) {
      // A deep crouch on top of a lunge would swing the front thigh up past level, the knee at the chest: standing,
      // a thigh comes no higher than level with the hip, and the knees are worked out from the floor.
      m.legL.rotation.x = lerp(m.legL.rotation.x, Math.max(m.legL.rotation.x, THIGH_LEVEL), plantW);
      m.legR.rotation.x = lerp(m.legR.rotation.x, Math.max(m.legR.rotation.x, THIGH_LEVEL), plantW);
      // The idle breath is taken in the knees, not by lifting the feet off the floor.
      const dip = Math.max(0, 0.012 * idle - bobExtra) * 0.5;
      const sol = plantFeet(m, [
        { th: m.legL.rotation.x, k: m.kneeL.rotation.x, z: m.legL.rotation.z, off: floorOff(m.legL) },
        { th: m.legR.rotation.x, k: m.kneeR.rotation.x, z: m.legR.rotation.z, off: floorOff(m.legR) },
      ], dip);
      m.kneeL.rotation.x = lerp(m.kneeL.rotation.x, sol.kL, plantW);
      m.kneeR.rotation.x = lerp(m.kneeR.rotation.x, sol.kR, plantW);
    }
    this.plantW = plantW;
    this.poseHandsAndFeet(dt, stepW > 0.5);
    // Articulate the wrist without applying the keyed weapon rotation twice.
    m.heldSlot.quaternion.premultiply(WRIST_Q.copy(m.wristR.quaternion).invert());
    if (DUAL_KINDS.has(this.heldKind)) {
      m.offhand.quaternion.premultiply(WRIST_Q.copy(m.wristL.quaternion).invert());
    }
    if (m.shieldG?.visible) {
      // The wrist carries the shield while the face remains upright and aimed
      // forward. Compensate for the shoulder and elbow bending into the block.
      m.shieldG.rotation.x = Math.PI / 2 - m.armL.rotation.x - m.elbowL.rotation.x - m.wristL.rotation.x;
      m.shieldG.rotation.z = -m.armL.rotation.z - m.elbowL.rotation.z - m.wristL.rotation.z;
    }

    m.hip.rotation.y = jointPose('pelvis', pelvis, 18, 0.8);
    this.legYaw = m.hip.rotation.y - step.pelvisYaw * stepW - (acting || rangedAim ? 0 : keyed ? hipKey : torsoYaw * 0.3);
    m.upper.rotation.y = jointPose('torsoY', torsoYaw - pelvis, rate * 0.75, 0.7);
    const meleeSwingOn = this.state === 'attack' && this.attackItem?.kind === 'melee';
    m.upper.rotation.x = jointPose('lean', lean, meleeSwingOn ? 24 : 16, 0.7);
    // The pelvis dips toward the swinging leg; the shoulders stay level over it.
    m.hip.rotation.z = sp.step('pelvisList', list, dt, 20, 0.8);
    m.upper.rotation.z = jointPose('tiltZ', tilt * 0.6, meleeSwingOn ? 18 : 12, 0.9) - m.hip.rotation.z * 1.3;
    m.head.rotation.x = sp.step('headX', headPitch, dt, rolling ? 40 : lerp(14, 26, this.gazeW || 0), rolling ? 0.85 : 0.7);
    const torsoWorld = m.hip.rotation.y + m.upper.rotation.y;
    // The eyes stay on the target while the shoulders turn under them, as far as the neck goes.
    this.gazeW = lerp(this.gazeW || 0, this.state === 'attack' || acting ? 1 : 0, Math.min(1, dt * 18));
    // The head rides level and looks ahead over shoulders that turn with every step: the rest of the stride's twist is
    // taken out at the neck, and the chest's and hips' roll with it.
    const steady = locomoting ? stepW * Math.min(1, step.amount * 2) * (1 - this.gazeW) : 0;
    const neck = clamp(headYaw - torsoWorld * lerp(0.55, 1, this.gazeW) - strideTwist * 0.4 * steady, -NECK_TURN, NECK_TURN);
    m.head.rotation.y = sp.step('headY', neck, dt, lerp(12, acting ? 52 : 34, this.gazeW) + 18 * steady, 0.85);
    const headLevel = locomoting ? -(m.upper.rotation.z + m.hip.rotation.z) * 0.7 * stepW : 0;
    m.head.rotation.z = sp.step('headZ', headRoll + headLevel, dt, 12, 0.85);
    m.upper.position.y = breathing * 0.006 * easy;

    const depth = (th, k) => m.thigh * Math.cos(th) + m.shin * Math.cos(th + k);
    if (this.state === 'roll' || this.state === 'dead') {
      m.hip.position.y = m.hipY - crouch + bobExtra;
    } else {
      const d = Math.max(depth(m.legL.rotation.x, m.kneeL.rotation.x) * Math.cos(m.legL.rotation.z), depth(m.legR.rotation.x, m.kneeR.rotation.x) * Math.cos(m.legR.rotation.z));
      let hipY = d + bobExtra + step.flight * stepW;
      // The planted height from the feet as they now are, ankles and all: the lower foot's sole on the floor.
      const reach = (leg, knee, ankle, side) => legDrop(footBox(m, side), leg.rotation.x, knee.rotation.x, ankle.rotation.x, leg.rotation.z) - floorOff(leg);
      const planted = grounded ? Math.max(reach(m.legL, m.kneeL, m.ankleL, -1), reach(m.legR, m.kneeR, m.ankleR, 1)) - 0.55 * (1 - Math.cos(bodyRoll)) / Math.cos(bodyRoll) : 0;
      if (plantW > 0.001) hipY = lerp(hipY, planted, plantW);
      // On the ground, standing, casting, swinging or walking, no sole goes through the floor: the leg depth above
      // stops at the ankle, so a heel strike or a toe-off would dip the foot under it. A run's flight phase and a
      // hop only raise the hip, and coming down out of a hop the feet meet the floor rather than pass through it.
      if (grounded) hipY = Math.max(hipY, planted - Math.max(0, hopNow));
      m.hip.position.y = hipY;
    }
    m.hip.position.x += (hipX - m.hip.position.x) * Math.min(1, dt * 14);
    this.pivot.rotation.x = pivotX;
    // Spinning steps turn the whole body; the turn ends on a full circle so it hands back cleanly.
    this.pivot.rotation.y = this.state === 'attack' && this.attackStep ? this.atkPose.spin || 0 : cp?.spin || 0;
    this.pivot.rotation.z = bodyRoll;
    this.pivot.position.y = pivotY + atkHop;
    // Striding across the facing, a turned hip and a leaning body swing a foot lower than its joint angles say.
    if (!riding) {
      // A leg reaching out to the side sets its foot down flat, not on its edge.
      m.ankleL.rotation.z = -(m.legL.rotation.z + m.hip.rotation.z) * 0.85 * stepW;
      m.ankleR.rotation.z = -(m.legR.rotation.z + m.hip.rotation.z) * 0.85 * stepW;
    }
    if (grounded && stepW > 0.01) {
      const under = this.obj.position.y + Math.max(0, hopNow) - this.lowestSole();
      if (under > 0) m.hip.position.y += under;
    }
    if (riding) this.steps = null;
    else {
      // The feet hold their ground while the body moves over them, and step to a new stance (hunterSteps.js).
      const swinging = this.state === 'attack' && this.attackStep;
      (this.steps || (this.steps = new FootSteps())).update(this, dt, plantW, {
        quick: this.state === 'attack' || acting,
        // The foot comes down with the blow, or as the bolt leaves the hand.
        to: swinging ? this.attackHitFrac * this.stateDur - this.stateT : acting && !castKeys.cycle ? castBeat(castKeys) - (this.castDur - this.castT) : 0,
        // A cast that turns the whole body is stepped round; only a swing's quicker whirl carries the feet with it.
        turn: acting ? 21 : 5.4,
        ahead: swinging ? lungeLeft(this.attackStep, this.stateT / this.stateDur) * this.stateDur * 0.75 : 0,
      });
    }
    if (m.capeG) {
      // The cape flares out behind a running hunter and settles when they stop. Under a quiver it stays strapped
      // to the back and only stirs.
      const strapped = m.quiverG?.children.length > 0;
      const flare = strapped ? 0 : Math.min(0.55, Math.max(0, (this.speed || 0) * 0.07)) + (this.state === 'roll' ? 0.3 : 0) + (this.vy > 1 ? 0.2 : 0);
      m.capeG.rotation.x += (flare + Math.sin(t * 2.3) * 0.015 - m.capeG.rotation.x) * Math.min(1, dt * 6);
    }
    if (riding) this.poseRider(dt);
    this.armRig(dt);
    if (riding) this.holdReins();
  }

  /**
   * The hunter in the saddle. The horse is posed for the pace; the body rides its seat (lifted onto it, pitched and
   * rolled with the saddle), sits deep at a walk and leans up over the withers at a gallop, and the legs reach down
   * round the barrel to the stirrup irons.
   */
  poseRider(dt) {
    const m = this.model;
    const horse = this.mountModel;
    const sc = horse.scale;
    // Its hooves stand on the ground where they came down, and what it does as it waits is the same on every screen.
    const seat = animateHorse(horse, this.game.time, dt, this.speed, {
      turn: this.yawRate, clock: worldSeconds(), ridden: true,
      who: (this.riderNo ??= whose(this.riderName ?? this.game.character?.name)),
      at: Object.assign((this.rideAt ??= {}), { x: this.pos.x, y: this.pos.y, z: this.pos.z, yaw: this.yaw }),
      ground: (this.rideGround ??= (x, z) => {
        const w = this.game.world;
        return (w?.footAt || w?.heightAt)?.call(w, x, z);
      }),
    });
    const p = seat.pitch;
    const r = seat.roll;
    // The hip joint SEAT_LIFT above the seat, with the body tilted as the saddle is.
    const e = SEAT_LIFT - (m.hipY - 0.55);
    const cr = Math.cos(r);
    this.pivot.rotation.set(p, 0, r);
    this.pivot.position.set(-(horse.seatLocal.y * sc + e) * Math.sin(r), seat.y * sc + e * cr * Math.cos(p), seat.z * sc + e * cr * Math.sin(p));
    this.mountLift = this.pivot.position.y - 0.55;
    this.torchLight.position.y = 1.6 + this.mountLift;
    m.hip.position.set(0, m.hipY, 0);
    m.hip.rotation.set(0, 0, 0);
    // The back stays level while the horse rocks under it.
    const pace = clamp(this.speed / 15, 0, 1);
    const lean = this.sp.step('rideLean', 0.05 + pace * 0.34 - p * 0.8, dt, 7, 0.8);
    m.upper.rotation.set(lean, 0, -r * 0.6);
    m.head.rotation.x -= lean * 0.7;
    this.legToStirrup(m.legL, m.kneeL, m.ankleL, horse);
    this.legToStirrup(m.legR, m.kneeR, m.ankleR, horse);
  }

  /** A leg in the saddle: the thigh down and out round the barrel, the knee forward, the foot heel-down in its iron. */
  legToStirrup(leg, knee, ankle, horse) {
    const sc = horse.scale;
    const s = Math.sign(leg.position.x) || 1;
    const a = Math.abs(knee.position.y);
    const b = Math.abs(ankle.position.y);
    const foot = this.footShape || (this.footShape = measureFoot(ankle));
    const st = horse.stirrups[s > 0 ? 1 : 0];
    // Where the ankle goes, from the leg's root: the ball of the foot on the tread.
    const D = RIDE_D.set(
      (st.x - horse.seat.x) * sc - leg.position.x,
      (st.y + TREAD_UP - horse.seat.y) * sc - SEAT_LIFT + foot.up - leg.position.y,
      (st.z - horse.seat.z) * sc - foot.back - leg.position.z,
    );
    let d = D.length();
    const reach = a + b - 0.004;
    const near = Math.abs(a - b) + 0.02;
    if (d > reach || d < near) {
      D.multiplyScalar((d > reach ? reach : near) / d);
      d = d > reach ? reach : near;
    }
    // The knee: on the circle of places a thigh and a shin can meet, the one forward and out round the shoulder.
    const n = RIDE_N.copy(D).divideScalar(d);
    const c = (a * a - b * b + d * d) / (2 * d);
    const rr = Math.sqrt(Math.max(0, a * a - c * c));
    const pole = RIDE_P.set(s * KNEE_OUT, 0, 1);
    pole.addScaledVector(n, -pole.dot(n)).normalize();
    const K = RIDE_K.copy(n).multiplyScalar(c).addScaledVector(pole, rr);
    const thigh = RIDE_T.copy(K).divideScalar(a);
    const shin = RIDE_S.copy(D).sub(K).divideScalar(b);
    const cosk = clamp(thigh.dot(shin), -1, 1);
    const k = Math.acos(cosk);
    const sink = Math.sin(k);
    // The leg's frame: down the thigh, the knee hinging on its x axis so the shin folds back (-z).
    const ey = RIDE_Y.copy(thigh).negate();
    const ez = sink > 1e-3 ? RIDE_Z.copy(thigh).multiplyScalar(cosk).sub(shin).divideScalar(sink) : RIDE_Z.copy(pole);
    const ex = RIDE_X.crossVectors(ey, ez);
    leg.quaternion.setFromRotationMatrix(RIDE_M.makeBasis(ex, ey, ez));
    knee.rotation.set(k, 0, 0);
    // The foot level in the iron, heel down and toe turned out a little.
    RIDE_Q.copy(leg.quaternion).multiply(knee.quaternion).invert();
    ankle.quaternion.copy(RIDE_Q).multiply(RIDE_Q2.setFromEuler(RIDE_E.set(-0.18, s * 0.22, 0)));
  }

  /** Both fists forward over the withers on the reins (the right one comes off them to drink); the reins run to them. */
  holdReins() {
    const m = this.model;
    const lean = this.sp.get('rideLean').x;
    this.pivot.updateMatrixWorld(true);
    const hands = this.rideHands || (this.rideHands = [new THREE.Vector3(), new THREE.Vector3()]);
    const grip = [null, null];
    for (const [arm, elbow, socket] of [[m.armR, m.elbowR, m.hand], [m.armL, m.elbowL, m.offhand]]) {
      const s = Math.sign(arm.position.x) || 1;
      // Reins: the hand on the horse's left (+x) holds the left rein.
      const i = s > 0 ? 0 : 1;
      if (this.sipping && arm === m.armR) continue;
      const t = RIG_V1.set(s * REIN_HAND.x, m.hipY - 0.55 + REIN_HAND.y, REIN_HAND.z + lean * 0.22);
      this.pivot.localToWorld(t);
      m.upper.worldToLocal(t).sub(arm.position);
      solveArm(arm, elbow, socket, t, 1, s);
      arm.updateMatrixWorld(true);
      grip[i] = socket.getWorldPosition(hands[i]);
    }
    layReins(this.mountModel, grip);
  }
}

/** The ankle's height above the sole and how far it sits behind the ball of the foot, measured off the model. */
function measureFoot(ankle) {
  const box = new THREE.Box3();
  ankle.updateWorldMatrix(true, true);
  const inv = RIDE_M.copy(ankle.matrixWorld).invert();
  const part = new THREE.Box3();
  ankle.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.visible) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    part.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    box.union(part);
  });
  if (box.isEmpty()) return { up: 0.12, back: 0.06 };
  return { up: clamp(-box.min.y, 0.04, 0.2), back: clamp(box.max.z * 0.55, 0, 0.14) };
}

/** Riding: how far the knees turn out round the horse, and where the fists hold the reins (hip-joint frame). */
const KNEE_OUT = 0.9;
const REIN_HAND = { x: 0.1, y: 0.2, z: 0.3 };
const RIDE_D = new THREE.Vector3();
const RIDE_N = new THREE.Vector3();
const RIDE_P = new THREE.Vector3();
const RIDE_K = new THREE.Vector3();
const RIDE_T = new THREE.Vector3();
const RIDE_S = new THREE.Vector3();
const RIDE_X = new THREE.Vector3();
const RIDE_Y = new THREE.Vector3();
const RIDE_Z = new THREE.Vector3();
const RIDE_M = new THREE.Matrix4();
const RIDE_Q = new THREE.Quaternion();
const RIDE_Q2 = new THREE.Quaternion();
const RIDE_E = new THREE.Euler();

/** Seconds to put a weapon away, the point in that at which it seats, and seconds to draw. */
const STOW_TIME = 0.85;
const STOW_SEAT = 0.5;
const DRAW_TIME = 0.32;

/** Weapons shot or cast with, whose hands are kept to a speed an arm can reach (Player.settleWeapon). */
const SHOOTER_FAMILIES = new Set(['bow', 'crossbow', 'staff', 'magic']);
/** What a hunter may hold (or nothing) while working a spell or a call. */
const SPELL_FAMILIES = new Set(['bow', 'crossbow', 'staff', 'magic', '']);
const HAND_SPEED = 11;
const WEAPON_TURN = 24;
const SETTLE_AT = new THREE.Vector3();
const SETTLE_Q = new THREE.Quaternion();
/** How far a loosed bowstring overshoots, and for how long it hums. */
const TWANG = 0.05;
const TWANG_S = 0.3;
const RIG_V1 = new THREE.Vector3();
const RIG_V2 = new THREE.Vector3();
const RIG_V3 = new THREE.Vector3();
const RIG_Z = new THREE.Vector3(0, 0, 1);
const NOCK_RISE = 0.1;
/** Seconds a bow stays up after a shot before it is lowered to the carry, and how fast it goes down and comes up. */
const BOW_LOWER_AFTER = 0.4;
const BOW_LOWER_RATE = 2.6;
const BOW_RAISE_RATE = 9;
const MUZZLE = { x: 0, y: 0, z: 0, dx: 0, dz: 1 };
const RIG_Q1 = new THREE.Quaternion();
const RIG_Q2 = new THREE.Quaternion();
const WRIST_Q = new THREE.Quaternion();
const gripBox = new THREE.Box3();

let nockMat = null;
/** A nocked arrow: the same arrow that will fly (src/systems/arrowMesh.js), tail at the origin, pointing along +z. */
function buildArrow() {
  nockMat ||= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const g = new THREE.Group();
  g.name = 'nockArrow';
  const arrow = buildArrowMesh({ fletch: COCK_FEATHER }, nockMat);
  arrow.position.z = ARROW_TAIL;
  g.add(arrow);
  return g;
}

const LV_Q1 = new THREE.Quaternion();
const LV_Q2 = new THREE.Quaternion();
const LV_Q3 = new THREE.Quaternion();
const LV_E = new THREE.Euler();

/** A staff's foot stays at least this far above the ground under the hunter's feet. */
const STAFF_FOOT_CLEAR = 0.02;
/** ...and so does any weapon struck down in a swing or a skill (keepHeldOffFloor). */
const HELD_FLOOR_CLEAR = 0.015;
const FLOOR_GRIP = new THREE.Vector3();
const FLOOR_CORNER = new THREE.Vector3();
const FLOOR_LOW = new THREE.Vector3();
const FLOOR_AXIS = new THREE.Vector3();
const FLOOR_ALONG = new THREE.Vector3();
const FLOOR_TURN = new THREE.Quaternion();
const FLOOR_ROT = new THREE.Quaternion();
import { RELIC_GEAR } from '../data/instanceRelics.js';
import { grandHeld } from '../data/grandGear.js';
import { GRAND_TRAILS } from './grand/wardrobe.js';
const relicMelee = RELIC_GEAR.filter(g => g.item?.kind === 'melee');
const BLADES = new Set([...relicMelee.map(g => g.id), ...GREAT_MELEE, ...grandHeld('onesword', 'twosword', 'dual', 'dagger', 'hammer', 'twohammer'), 'hellsword', 'hellhammer', 'hellhammer_twohand', 'helldagger', 'malzagothgreatsword', 'malzagothmaul', 'malzagothdagger', 'sphinxsword', 'sphinxhammer', 'sphinxhammer_twohand', 'sphinxdagger', 'ankharetgreatsword', 'ankharetmaul', 'ankharetdagger', 'juggernautmaul', 'shadowkinggreatsword', 'malgrathdagger', 'gorrimaxe', 'gorrimhammer', 'gorrimdagger', 'blackrockaxe', 'blackrockmaul', 'blackrockhammer', 'vaelsaber', 'vaelgreatsword', 'vaeldagger', 'noctyrdual', 'noctyrgreatsword', 'noctyrblade', 'rexblade', 'rexgreatsword', 'rexhammer', 'rexspear', 'blade', 'axe', 'pick', 'hammer', 'budgeblade', 'budgemaul', 'darkscythe', 'darksword', 'budgegreatsword', 'darkgreatsword', 'budgedual', 'darkdual', 'darkhammer', 'budgespear', 'darkspear', 'volcsword', 'volcgreatsword', 'volcdual', 'volchammer', 'volcspear', 'volcscythe', 'yetisword', 'yetigreatsword', 'yetidual', 'yetihammer', 'yetispear', 'yetiscythe', 'yetikingaxe', 'volcanumwing', 'grandsword', 'grandgreatsword', 'granddual', 'grandhammer', 'grandspear', 'grandscythe', 'varksword', 'varkgreatsword', 'varkdual', 'varkhammer', 'varkarnhammer', 'varkspear', 'varkscythe', 'morrowsword', 'morrowgreatsword', 'morrowdual', 'morrowhammer', 'morrowspear', 'morrowscythe', 'morrowgauntscythe', 'bellsword', 'bellgreatsword', 'belldual', 'bellhammer', 'bellspear', 'bellscythe', 'bellwardenclaw', 'velthsword', 'velthgreatsword', 'velthdual', 'velthhammer', 'velthspear', 'velthscythe', 'velthrascythe', 'skyrsword', 'skyrgreatsword', 'skyrdual', 'skyrhammer', 'skyrspear', 'skyrscythe', 'skyrendglaive', 'quagsword', 'quaggreatsword', 'quagdual', 'quaghammer', 'quagspear', 'quagscythe', 'quagmawspear', 'grimsword', 'grimgreatsword', 'grimdual', 'grimhammer', 'grimspear', 'grimscythe', 'grimthreshscythe', 'sobeksword', 'sobekgreatsword', 'sobekdual', 'sobekhammer', 'sobekspear', 'sobekscythe', 'sobekarfangdagger', 'sobekdagger', 'cycdagger', 'magmadagger', 'cycsword', 'cychammer', 'urgothmaul', 'brakkscythe', 'magmasword', 'magmahammer', 'kharzulmaul', 'demonsword', 'holyhammer', 'tigerclaws', 'tigerspear', 'raptorsaber', 'raptorscythe', 'piratecutlass', 'piratedual', 'piratecleaver', 'cursedblade', ...LEGEND_SWORDS.map((w) => w.id)]);

/** Every axe a tree is felled with: the plain axe and the smithed hatchets. */
const AXE_KIND = /hatchet$|^axe$/;

/** The edge of a blade with no line of its own below, from how far its point reaches out of the hand. */
const EDGES = new Map();
function bladeEdge(tip, held) {
  const t = Math.max(0.4, tip || 1.25), key = `${held}${t}`;
  if (EDGES.has(key)) return EDGES.get(key);
  // What is forged of the great instances' bosses cuts in the light of its house, a maul only where its head is.
  const own = greatSwing(held);
  EDGES.set(key, { b: [0, 0, t * (own && held.endsWith('maul') ? 0.72 : 0.3)], t: [0, 0, t], col: own ? own.c : 0xfff2c0, hot: own ? own.h : 0xffd27a });
  return EDGES.get(key);
}

const TRAIL_SPEC = {
  ...Object.fromEntries(relicMelee.map(g => [g.id, {
    b: [0, 0, g.wtype === 'hammer' ? 0.43 : 0.16],
    t: [0, 0, { hammer: 0.75, dagger: 0.54, onesword: 1 }[g.wtype]],
    col: 0xffc576, hot: 0xfff3c8,
  }])),
  blade: { b: [0, 0, 0.35], t: [0, 0, 1.25], col: 0xfff2c0, hot: 0xffd27a },
  axe: { b: [0, 0, 0.5], t: [0, 0, 1.1], col: 0xfff2c0, hot: 0xffd27a },
  pick: { b: [0, 0, 0.5], t: [0, 0, 1.1], col: 0xe6e0d0, hot: 0xffd27a },
  hammer: { b: [0, 0, 0.6], t: [0, 0, 1.2], col: 0xe6e0d0, hot: 0xffd27a },
  budgeblade: { b: [-0.02, 0, 0.4], t: [-0.12, 0, 1.42], col: 0xb8ff8a, hot: 0xfff09a },
  budgemaul: { b: [0, 0, 0.85], t: [0, 0, 1.54], col: 0xb8ff8a, hot: 0xfff09a },
  darkscythe: { b: [-0.1, 0, 1.4], t: [-0.8, 0, 1.07], col: 0xc78bff, hot: 0xe6c8ff },
  darksword: { b: [0.03, 0, 0.41], t: [0.19, 0, 1.46], col: 0xc78bff, hot: 0xe6c8ff },
  budgegreatsword: { b: [0, 0, 0.36], t: [0.04, 0, 1.84], col: 0xb8ff8a, hot: 0xfff09a },
  darkgreatsword: { b: [0, 0, 0.24], t: [0.38, 0, 1.84], col: 0xc78bff, hot: 0xe6c8ff },
  budgedual: { b: [0.03, 0, 0.27], t: [0.21, 0, 0.98], col: 0xb8ff8a, hot: 0xfff09a },
  darkdual: { b: [0.09, 0, 0.25], t: [0.62, 0, 0.57], col: 0xc78bff, hot: 0xe6c8ff },
  darkhammer: { b: [0, 0, 0.83], t: [0.03, 0, 1.5], col: 0xc78bff, hot: 0xe6c8ff },
  budgespear: { b: [0, 0, 1.6], t: [-0.06, 0, 2.3], col: 0xb8ff8a, hot: 0xfff09a },
  darkspear: { b: [0, 0, 1.6], t: [0, 0, 2.3], col: 0xc78bff, hot: 0xe6c8ff },
  volcsword: { b: [0.02, 0, 0.41], t: [0.14, 0, 1.46], col: 0xff6a12, hot: 0xffe08a },
  volcgreatsword: { b: [0, 0, 0.24], t: [0.03, 0, 1.89], col: 0xff6a12, hot: 0xffe08a },
  volcdual: { b: [0.08, 0, 0.25], t: [0.52, 0, 0.78], col: 0xff6a12, hot: 0xffe08a },
  volchammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0xff6a12, hot: 0xffe08a },
  volcspear: { b: [0, 0, 1.6], t: [0.01, 0, 2.28], col: 0xff6a12, hot: 0xffe08a },
  volcscythe: { b: [-0.1, 0, 1.4], t: [-0.69, 0, 1.05], col: 0xff6a12, hot: 0xffe08a },
  yetisword: { b: [0.02, 0, 0.4], t: [0.15, 0, 1.44], col: 0x9fdcff, hot: 0xf2fbff },
  yetigreatsword: { b: [0, 0, 0.27], t: [-0.03, 0, 1.86], col: 0x9fdcff, hot: 0xf2fbff },
  yetidual: { b: [0.07, 0, 0.25], t: [0.47, 0, 0.8], col: 0x9fdcff, hot: 0xf2fbff },
  yetihammer: { b: [0, 0, 0.81], t: [0, 0, 1.47], col: 0x9fdcff, hot: 0xf2fbff },
  yetispear: { b: [0, 0, 1.6], t: [0, 0, 2.23], col: 0x9fdcff, hot: 0xf2fbff },
  yetiscythe: { b: [-0.1, 0, 1.4], t: [-0.72, 0, 1.05], col: 0x9fdcff, hot: 0xf2fbff },
  yetikingaxe: { b: [0, 0, 1.15], t: [0, 0.4, 1.6], col: 0x9fdcff, hot: 0xf2fbff },
  orcgreataxe: { b: [0, 0, 1.05], t: [0, 0.42, 1.5], col: 0xfff2c0, hot: 0xffd27a },
  volcanumwing: { b: [0, 0, 1.1], t: [0, 0.45, 1.62], col: 0xff5a12, hot: 0xffe08a },
  grandsword: { b: [0.02, 0, 0.41], t: [0.14, 0, 1.46], col: 0x28e0ff, hot: 0xd8fdff },
  grandgreatsword: { b: [0, 0, 0.24], t: [0.07, 0, 1.89], col: 0x28e0ff, hot: 0xd8fdff },
  granddual: { b: [0.08, 0, 0.25], t: [0.52, 0, 0.78], col: 0x28e0ff, hot: 0xd8fdff },
  grandhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0x28e0ff, hot: 0xd8fdff },
  grandspear: { b: [0, 0, 1.6], t: [0, 0, 2.3], col: 0x28e0ff, hot: 0xd8fdff },
  grandscythe: { b: [-0.1, 0, 1.4], t: [-0.69, 0, 1.05], col: 0x28e0ff, hot: 0xd8fdff },
  varksword: { b: [0.02, 0, 0.41], t: [0.15, 0, 1.47], col: 0xffb040, hot: 0xffe6a0 },
  varkgreatsword: { b: [0, 0, 0.24], t: [0.03, 0, 1.92], col: 0xffb040, hot: 0xffe6a0 },
  varkdual: { b: [0.08, 0, 0.25], t: [0.5, 0, 0.8], col: 0xffb040, hot: 0xffe6a0 },
  varkhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0xffb040, hot: 0xffe6a0 },
  varkarnhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.6], col: 0xffb040, hot: 0xfff6d8 },
  varkspear: { b: [0, 0, 1.6], t: [0, 0, 2.36], col: 0xffb040, hot: 0xffe6a0 },
  varkscythe: { b: [-0.1, 0, 1.4], t: [-0.69, 0, 1.05], col: 0xffb040, hot: 0xffe6a0 },
  morrowsword: { b: [0.02, 0, 0.41], t: [0.1, 0, 1.47], col: 0x3cff8a, hot: 0xc8ffd8 },
  morrowgreatsword: { b: [0, 0, 0.53], t: [0, 0, 1.9], col: 0x3cff8a, hot: 0xc8ffd8 },
  morrowdual: { b: [0.08, 0, 0.25], t: [0.5, 0, 0.8], col: 0x3cff8a, hot: 0xc8ffd8 },
  morrowhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0x3cff8a, hot: 0xc8ffd8 },
  morrowspear: { b: [0, 0, 1.6], t: [0, 0, 2.3], col: 0x3cff8a, hot: 0xc8ffd8 },
  morrowscythe: { b: [-0.1, 0, 1.4], t: [-0.69, 0, 1.05], col: 0x3cff8a, hot: 0xc8ffd8 },
  morrowgauntscythe: { b: [-0.1, 0, 1.5], t: [-0.8, 0, 1.15], col: 0x3cff8a, hot: 0xc8ffd8 },
  bellsword: { b: [-0.02, 0, 0.41], t: [-0.14, 0, 1.47], col: 0x46f0c0, hot: 0xc8fff0 },
  bellgreatsword: { b: [0, 0, 0.53], t: [-0.06, 0, 1.92], col: 0x46f0c0, hot: 0xc8fff0 },
  belldual: { b: [-0.02, 0, 0.25], t: [-0.45, 0, 0.8], col: 0x46f0c0, hot: 0xc8fff0 },
  bellhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0x46f0c0, hot: 0xc8fff0 },
  bellspear: { b: [0, 0, 1.6], t: [-0.05, 0, 2.32], col: 0x46f0c0, hot: 0xc8fff0 },
  bellscythe: { b: [-0.1, 0, 1.4], t: [-0.69, 0, 1.05], col: 0x46f0c0, hot: 0xc8fff0 },
  bellwardenclaw: { b: [0, 0, 0.8], t: [-0.04, 0, 1.99], col: 0x46f0c0, hot: 0xc8fff0 },
  velthsword: { b: [0.02, 0, 0.41], t: [0.14, 0, 1.46], col: 0xff3a5a, hot: 0xffd0b0 },
  velthgreatsword: { b: [0, 0, 0.53], t: [0, 0, 1.9], col: 0xff3a5a, hot: 0xffd0b0 },
  velthdual: { b: [0.08, 0, 0.25], t: [0.5, 0, 0.8], col: 0xff3a5a, hot: 0xffd0b0 },
  velthhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0xff3a5a, hot: 0xffd0b0 },
  velthspear: { b: [0, 0, 1.6], t: [0, 0, 2.4], col: 0xff3a5a, hot: 0xffd0b0 },
  velthscythe: { b: [-0.1, 0, 1.4], t: [-0.69, 0, 1.05], col: 0xff3a5a, hot: 0xffd0b0 },
  velthrascythe: { b: [-0.1, 0, 1.4], t: [-0.7, 0, 1.03], col: 0xd01020, hot: 0xffe28c },
  skyrsword: { b: [0.02, 0, 0.41], t: [0.16, 0, 1.46], col: 0x8ac8ff, hot: 0xeaf6ff },
  skyrgreatsword: { b: [0, 0, 0.53], t: [0, 0, 1.875], col: 0x8ac8ff, hot: 0xeaf6ff },
  skyrdual: { b: [0.08, 0, 0.25], t: [0.5, 0, 0.56], col: 0x8ac8ff, hot: 0xeaf6ff },
  skyrhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0x8ac8ff, hot: 0xeaf6ff },
  skyrspear: { b: [0, 0, 1.6], t: [-0.1, 0, 2.35], col: 0x8ac8ff, hot: 0xeaf6ff },
  skyrscythe: { b: [-0.1, 0, 1.4], t: [-0.7, 0, 1.05], col: 0x8ac8ff, hot: 0xeaf6ff },
  skyrendglaive: { b: [0.05, 0, 1.75], t: [0.12, 0, 2.42], col: 0x3a7cff, hot: 0xfff6c0 },
  quagsword: { b: [0, 0, 0.41], t: [0, 0, 1.47], col: 0x4af0c4, hot: 0xe8fff6 },
  quaggreatsword: { b: [0, 0, 0.53], t: [0, 0, 1.91], col: 0x4af0c4, hot: 0xe8fff6 },
  quagdual: { b: [0.08, 0, 0.25], t: [0.48, 0, 0.77], col: 0x4af0c4, hot: 0xe8fff6 },
  quaghammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0x4af0c4, hot: 0xe8fff6 },
  quagspear: { b: [0, 0, 1.6], t: [0, 0, 2.4], col: 0x4af0c4, hot: 0xe8fff6 },
  quagscythe: { b: [-0.1, 0, 1.4], t: [-0.69, 0, 1.05], col: 0x4af0c4, hot: 0xe8fff6 },
  quagmawspear: { b: [0, 0, 1.7], t: [0, 0, 2.57], col: 0x8ed636, hot: 0xd6ff7a },
  grimsword: { b: [0.02, 0, 0.41], t: [0.2, 0, 1.45], col: 0xff7a1e, hot: 0xffe6a0 },
  grimgreatsword: { b: [0, 0, 0.53], t: [-0.03, 0, 1.875], col: 0xff7a1e, hot: 0xffe6a0 },
  grimdual: { b: [0.08, 0, 0.25], t: [0.45, 0, 0.5], col: 0xff7a1e, hot: 0xffe6a0 },
  grimhammer: { b: [0, 0, 0.85], t: [0.05, 0, 1.54], col: 0xff7a1e, hot: 0xffe6a0 },
  grimspear: { b: [0, 0, 1.6], t: [0, 0, 2.31], col: 0xff7a1e, hot: 0xffe6a0 },
  grimscythe: { b: [-0.1, 0, 1.45], t: [-0.69, 0, 1.08], col: 0xff7a1e, hot: 0xffe6a0 },
  grimthreshscythe: { b: [-0.1, 0, 1.4], t: [-0.72, 0, 1.02], col: 0xff5a12, hot: 0xfff2c0 },
  sobeksword: { b: [0.02, 0, 0.36], t: [0.08, 0, 1.45], col: 0x4fc0c8, hot: 0xeaf6f2 },
  sobekgreatsword: { b: [0, 0, 0.5], t: [0.03, 0, 1.84], col: 0xe0623a, hot: 0xffe2c0 },
  sobekdual: { b: [0.06, 0, 0.24], t: [0.4, 0, 0.72], col: 0x4fc0c8, hot: 0xeaf6f2 },
  sobekhammer: { b: [0, 0, 0.5], t: [0.05, 0, 0.92], col: 0xe0623a, hot: 0xffe2c0 },
  sobekspear: { b: [0, 0, 1.75], t: [0, 0, 2.35], col: 0x4fc0c8, hot: 0xeaf6f2 },
  sobekscythe: { b: [-0.1, 0, 1.5], t: [-0.6, 0, 1.2], col: 0x4fc0c8, hot: 0xeaf6f2 },
  sobekarfangdagger: { b: [0.02, 0, 0.3], t: [0.06, 0, 0.84], col: 0x6fd6ff, hot: 0xf2fbff },
  // The Titan's Fold: ivory and the amber of the one eye. The Emberdeep: molten rock.
  cycsword: { b: [0.02, 0, 0.3], t: [0.17, 0, 1.42], col: 0xfff2c0, hot: 0xffc83a },
  cycdagger: { b: [0, 0, 0.2], t: [0.08, 0, 0.76], col: 0xfff2c0, hot: 0xffc83a },
  magmadagger: { b: [0, 0, 0.2], t: [0, 0, 0.75], col: 0xff6a12, hot: 0xffd66a },
  cychammer: { b: [0, 0, 0.52], t: [0, 0, 0.98], col: 0xfff2c0, hot: 0xffc83a },
  urgothmaul: { b: [0, 0, 0.6], t: [0, 0, 1.6], col: 0xffc83a, hot: 0xfff2b0 },
  brakkscythe: { b: [-0.05, 0, 1.5], t: [-0.5, 0, 1.3], col: 0xfff2c0, hot: 0xffc83a },
  magmasword: { b: [0, 0, 0.3], t: [0, 0, 1.44], col: 0xff6a12, hot: 0xffd66a },
  magmahammer: { b: [0, 0, 0.5], t: [0, 0, 0.9], col: 0xff6a12, hot: 0xffd66a },
  kharzulmaul: { b: [0, 0, 0.95], t: [0, 0, 1.5], col: 0xff6a12, hot: 0xfff4c8 },
  // The Sunless Court's rare blades: night-glass, with a violet trail.
  vaelsaber: { b: [0, 0, 0.18], t: [-0.165, 0, 1.455], col: 0x9a5cff, hot: 0xe8dcff },
  vaelgreatsword: { b: [0, 0, 0.195], t: [0, 0, 1.89], col: 0x9a5cff, hot: 0xe8dcff },
  vaeldagger: { b: [0, 0, 0.15], t: [0, 0, 0.81], col: 0x9a5cff, hot: 0xe8dcff },
  noctyrdual: { b: [0, 0, 0.15], t: [0, 0, 0.9], col: 0x9a5cff, hot: 0xe8dcff },
  noctyrgreatsword: { b: [0, 0, 0.285], t: [0, 0, 1.92], col: 0x9a5cff, hot: 0xe8dcff },
  noctyrblade: { b: [0, 0, 0.225], t: [0, 0, 1.5], col: 0x9a5cff, hot: 0xe8dcff },
  // The Blackrock Delve's: black iron, with a trail the colour of the forge along the striking edge.
  gorrimaxe: { b: [0.4, 0, 1.037], t: [0.389, 0, 1.642], col: 0xf25c0a, hot: 0xffb648 },
  gorrimhammer: { b: [0, 0, 0.45], t: [0, 0, 0.735], col: 0xf25c0a, hot: 0xffb648 },
  gorrimdagger: { b: [0.09, 0, 0.21], t: [0, 0, 0.825], col: 0xf25c0a, hot: 0xffb648 },
  blackrockaxe: { b: [0.259, 0, 0.983], t: [0.259, 0, 1.739], col: 0xff8a2a, hot: 0xffd98a },
  blackrockmaul: { b: [0, 0, 0.969], t: [0, 0, 1.326], col: 0xff8a2a, hot: 0xffd98a },
  blackrockhammer: { b: [0, 0, 0.435], t: [0, 0, 0.78], col: 0xff8a2a, hot: 0xffd98a },
  // The Starfall Orrery's and Castle Sangrave's are kept with their sculpts (grand/wardrobe.js).
  ...GRAND_TRAILS,
  // The Hellmaw's blades leave hellfire behind them, the Tomb of Riddles' sunlight.
  hellsword: { b: [0, 0, 0.3], t: [0.08, 0, 1.4], col: 0xff2a3c, hot: 0xffe4d4 },
  hellhammer: { b: [0, 0, 0.48], t: [0, 0, 0.86], col: 0xff2a3c, hot: 0xffe4d4 },
  hellhammer_twohand: { b: [0, 0, 0.98], t: [0, 0, 1.34], col: 0xff2a3c, hot: 0xffe4d4 },
  helldagger: { b: [0, 0, 0.16], t: [0.12, 0, 0.74], col: 0xff2a3c, hot: 0xffe4d4 },
  malzagothgreatsword: { b: [0.1, 0, 0.32], t: [0.08, 0, 1.88], col: 0xff2a3c, hot: 0xffe4d4 },
  malzagothmaul: { b: [0, 0, 1.02], t: [0, 0, 1.4], col: 0xff2a3c, hot: 0xffe4d4 },
  malzagothdagger: { b: [0, 0, 0.16], t: [0.1, 0, 0.8], col: 0xff2a3c, hot: 0xffe4d4 },
  sphinxsword: { b: [0.08, 0, 0.68], t: [0.02, 0, 1.44], col: 0xffc84a, hot: 0xfffae0 },
  sphinxhammer: { b: [0, 0, 0.46], t: [0, 0, 1.02], col: 0xffc84a, hot: 0xfffae0 },
  sphinxhammer_twohand: { b: [0, 0, 0.98], t: [0, 0, 1.36], col: 0xffc84a, hot: 0xfffae0 },
  sphinxdagger: { b: [0, 0, 0.2], t: [0.09, 0, 0.75], col: 0xffc84a, hot: 0xfffae0 },
  ankharetgreatsword: { b: [0.16, 0, 0.95], t: [-0.02, 0, 1.84], col: 0xffc84a, hot: 0xfffae0 },
  ankharetmaul: { b: [0, 0, 1.1], t: [0, 0, 1.38], col: 0xffc84a, hot: 0xfffae0 },
  ankharetdagger: { b: [0, 0, 0.2], t: [0.12, 0, 0.76], col: 0xffc84a, hot: 0xfffae0 },
  // The throne instances': the Juggernaut's dawn, the Shadow King's violet dark and Malgrath's hellfire.
  juggernautmaul: { b: [0, 0, 1.0], t: [0, 0, 1.5], col: 0xffd66a, hot: 0xeaf6ff },
  shadowkinggreatsword: { b: [0, 0, 0.42], t: [0, 0, 1.87], col: 0x7a2ae0, hot: 0xe0b8ff },
  malgrathdagger: { b: [0, 0, 0.15], t: [0, 0, 0.82], col: 0xff3a1a, hot: 0xffc27a },
  tigerclaws: { b: [0, 0, 0.25], t: [-0.3, 0, 1.05], col: 0xff9a3a, hot: 0xfff0c0 },
  tigerspear: { b: [0, 0, 1.6], t: [-0.1, 0, 2.35], col: 0xff9a3a, hot: 0xfff0c0 },
  raptorsaber: { b: [0, 0, 0.35], t: [-0.33, 0, 1.42], col: 0xd2da72, hot: 0xfff6d0 },
  raptorscythe: { b: [-0.1, 0, 1.35], t: [-0.6, 0, 1.15], col: 0xd2da72, hot: 0xfff6d0 },
  rexblade: { b: [0, 0, 0.4], t: [-0.09, 0, 1.44], col: 0xf0e6cc, hot: 0xffa818 },
  rexgreatsword: { b: [0, 0, 0.24], t: [0.04, 0, 1.89], col: 0xf0e6cc, hot: 0xffa818 },
  rexhammer: { b: [0, 0, 0.85], t: [0, 0, 1.25], col: 0xdccfac, hot: 0xffa818 },
  rexspear: { b: [0, 0, 1.6], t: [0, 0, 2.25], col: 0xf0e6cc, hot: 0xffa818 },
  piratecutlass: { b: [0, 0, 0.3], t: [-0.18, 0, 1.3], col: 0xdfe8f5, hot: 0xffd95a },
  piratedual: { b: [0, 0, 0.2], t: [-0.24, 0, 1.05], col: 0xdfe8f5, hot: 0xffd95a },
  piratecleaver: { b: [0, 0, 0.24], t: [-0.16, 0, 1.84], col: 0xdfe8f5, hot: 0xffd95a },
  cursedblade: { b: [0, 0, 0.3], t: [-0.15, 0, 1.38], col: 0x5cff9a, hot: 0xd8ffe4 },
  demonsword: { b: [0, 0, 0.55], t: [0, 0, 2.2], col: 0xff3a1a, hot: 0xffb070 },
  holyhammer: { b: [0, 0, 1.0], t: [0, 0, 1.7], col: 0x9fd0ff, hot: 0xffffff },
  // The smithed greatswords: each trail runs the length of its own blade, in the colour of its metal.
  coppergreatsword: { b: [0, 0, 0.22], t: [0, 0, 1.67], col: 0xffc890, hot: 0xffe8c8 },
  irongreatsword: { b: [0, 0, 0.22], t: [0, 0, 1.72], col: 0xe6edf5, hot: 0xffd27a },
  steelgreatsword: { b: [0, 0, 0.22], t: [0, 0, 1.78], col: 0xdde8f5, hot: 0xffffff },
  mithrilgreatsword: { b: [0, 0, 0.22], t: [0, 0, 1.81], col: 0xa8d8ff, hot: 0xf0faff },
  adamitegreatsword: { b: [0, 0, 0.22], t: [0.07, 0, 1.78], col: 0x9ae6a8, hot: 0xe6ffe8 },
  titaniumgreatsword: { b: [0, 0, 0.22], t: [0.09, 0, 1.81], col: 0xf2f6fb, hot: 0x9fc4ff },
  platinumgreatsword: { b: [0, 0, 0.22], t: [0, 0, 1.84], col: 0xfff0c0, hot: 0xffd95a },
  runegreatsword: { b: [0, 0, 0.22], t: [0, 0, 1.88], col: 0x8fd8ff, hot: 0xd8c8ff },
  dragonitegreatsword: { b: [0, 0, 0.22], t: [0, 0, 1.91], col: 0xff7a30, hot: 0xffd166 },
  // The legendary greatswords: from the root of the blade to its point, in each sword's own colours.
  ...Object.fromEntries(LEGEND_SWORDS.map((w) => [w.id, { b: [0, 0, 0.22], t: [w.tip[0], 0, w.tip[1]], col: w.col, hot: w.hot }])),
};
