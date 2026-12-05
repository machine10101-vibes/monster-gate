import * as THREE from 'three';
import { buildHumanoid, buildHeld, buildOffhand, syncCarriedWeapon, S } from './humanoid.js';
import { BOW_READY_PITCH, DUAL_KINDS, gripRoll, swingRoll } from './weaponModels.js';
import { braceCrossbow, braceSpear, clearAttackGrip, guardLongWeapon, supportGripZ, supportWeapon, CROSSBOW_STANCE_YAW, SPEAR_STANCE_YAW, SUPPORT_FAMILIES } from './hunterArms.js';
import { isTwoHandedFamily, weaponFamily } from './weaponCombat.js';
import { comboStep, sampleStep } from './attackCombos.js';
import { lookOptions } from '../systems/roster.js';
import { SKILL_POSES, samplePose } from './skillPoses.js';
import { dropRemoteFx, playRemoteSwingFx, remoteWeapon, tickRemoteFx } from '../net/remoteFx.js';
import { gait, gaitRate } from './hunterGait.js';

const REMOTE_MELEE = { kind: 'melee' };
const REMOTE_BOW_PARENT = new THREE.Quaternion();
const REMOTE_BOW_FACING = new THREE.Quaternion();
const REMOTE_BOW_PITCH = new THREE.Quaternion();
const REMOTE_BOW_X = new THREE.Vector3(1, 0, 0);
const REMOTE_CROSSBOW = { kind: 'ranged', style: 'crossbow' };
const HELD_BOUNDS = new THREE.Box3();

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

/** Swing clock when the server pose has anim=1 but no attack_u (mmo.sendMove used to drop it). */
export const REMOTE_ATTACK_S = 0.45;

export function remoteAttackU(state, attackU, dt = 0, clock = 0) {
  if (state !== 1) return { u: 0, clock: 0 };
  if (Number(attackU) > 0) return { u: Math.min(1, Number(attackU)), clock: 0 };
  const next = Math.min(1, (Number(clock) || 0) + Math.max(0, dt) / REMOTE_ATTACK_S);
  return { u: next, clock: next * REMOTE_ATTACK_S };
}

const KITS = new Set(['warrior', 'ranger', 'mage', 'paladin']);
/** The class kit another hunter wears over the realistic body (older clients send none). */
const kitOf = (look) => (KITS.has(look?.cls) ? look.cls : 'warrior');
/** Other hunters share the player's realistic body, at the lighter voxel resolution. */
const bodyOf = (look) => ({ ...look, hero: true, hd: false, style: 'real', kit: look.cls || 'warrior' });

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

function disposeModel(model) {
  model?.root?.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
  });
}

export class RemoteHunter {
  constructor(game, id, name) {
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
    this.state = 0;
    this.attackClock = 0;
    this.atkPose = {};
    this.swingU = 0;
    this.swingDone = false;
    this.hp = 20;
    this.dead = false;
    this.ready = false;
    this.driven = false;
    this.cycle = Math.random() * 6;
    this.appearKey = '';
    this.heldKind = null;
    this.sheathKind = null;
    this.look = lookFrom(id, null);
    this.model = buildHumanoid(bodyOf(this.look));
    this.obj = new THREE.Group();
    this.pivot = new THREE.Group();
    this.pivot.position.y = 0.55;
    this.model.root.position.y = -0.55;
    this.pivot.add(this.model.root);
    this.obj.add(this.pivot);
    this.obj.visible = false;
    this.setHeld('blade');
    game.scene.add(this.obj);
  }

  setAppearance({ name, look, armor, held, sheath } = {}) {
    if (name) this.name = name;
    const nextLook = lookFrom(this.id, look);
    const armorKey = JSON.stringify(armor || {});
    const lookKey = JSON.stringify({
      skin: nextLook.skin, hair: nextLook.hair, hairStyle: nextLook.hairStyle,
      tunic: nextLook.tunic, beard: !!nextLook.beard, cls: nextLook.cls, armor: armorKey,
    });
    if (lookKey !== this.appearKey) {
      this.appearKey = lookKey;
      this.look = nextLook;
      this.portraitArmor = armor || {};
      const old = this.model;
      const next = buildHumanoid({ ...bodyOf(nextLook), armor: armor || {} });
      next.root.position.copy(old.root.position);
      this.pivot.remove(old.root);
      disposeModel(old);
      this.model = next;
      this.pivot.add(next.root);
      this.heldKind = null;
      this.sheathKind = null;
    }
    this.setHeld(held || this.heldKind || 'blade');
    this.setSheath(sheath || null);
  }

  setHeld(kind) {
    if (this.heldKind === kind) {
      this.syncSheath();
      return;
    }
    this.heldKind = kind;
    this.heldFamily = weaponFamily(REMOTE_MELEE, kind);
    const slot = this.model.heldSlot;
    while (slot.children.length) slot.remove(slot.children[0]);
    slot.rotation.z = 0;
    if (kind) {
      const g = buildHeld(kind);
      g.traverse((o) => (o.castShadow = true));
      this.gripZ = supportGripZ(this.heldFamily, HELD_BOUNDS.setFromObject(g));
      slot.rotation.z = gripRoll(kind);
      slot.add(g);
    }
    const off = this.model.offhand;
    if (off) {
      while (off.children.length) off.remove(off.children[0]);
      if (DUAL_KINDS.has(kind)) {
        off.add(buildOffhand(kind));
      }
    }
    this.syncSheath();
  }

  setSheath(kind) {
    this.sheathKind = kind || null;
    this.syncSheath();
  }

  syncSheath() {
    syncCarriedWeapon(this.model, this.sheathKind === this.heldKind ? null : this.sheathKind);
  }

  pushPose(data) {
    const [x, y, z, yaw, move, state, hp] = data;
    this.tx = x;
    this.ty = y;
    this.tz = z;
    this.tyaw = yaw;
    this.move = move || 0;
    this.state = state || 0;
    this.hp = hp ?? this.hp;
    this.dead = this.hp <= 0 || this.state === 3;
    if (!this.ready) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.yaw = yaw;
      this.ready = true;
      this.obj.visible = true;
    }
  }

  /** Authoritative interpolated pose from the world-view buffer. Skips local lerp. */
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
    this.combo = pose.combo || 0;
    const nextState = pose.anim ?? pose.state ?? 0;
    if (nextState !== 1) this.attackClock = 0;
    else if ((pose.attack_u || 0) <= 0 && this.state !== 1) this.attackClock = 0;
    this.state = nextState;
    this.attackU = pose.attack_u || 0;
    this.block = !!pose.block;
    if (pose.hp != null) this.hp = pose.hp;
    this.dead = this.hp <= 0 || this.state === 3;
    this.ready = true;
    this.obj.visible = true;
    this.obj.position.set(this.x, this.y, this.z);
    this.obj.rotation.y = this.yaw;
  }

  /**
   * A swing or shot the hunter started, told by the world the moment it began. It runs on its own clock for
   * its real length, so it is seen whole however few poses arrive. Once a hunter's swings arrive this way,
   * the pose stream no longer starts swings for them (it would play each one twice).
   */
  playSwing(combo, dur, held, yaw) {
    if (this.dead) return;
    if (typeof held === 'string' && held && held !== this.heldKind) this.setHeld(held);
    this.swing = { combo: Math.min(2, Math.max(0, Math.round(Number(combo) || 0))), t: 0, dur: Math.min(4, Math.max(0.05, Number(dur) || REMOTE_ATTACK_S)) };
    this.swingEvents = true;
    this.swingDone = false;
    this.swingU = 0;
    this.castT = 0;
    if (Number.isFinite(Number(yaw)) && !this.driven) this.tyaw = Number(yaw);
  }

  /** Puts a told swing in charge of the attack state for this frame. */
  tickSwing(dt) {
    const s = this.swing;
    if (s) {
      s.t += dt;
      if (s.t < s.dur && !this.dead && this.state !== 2 && this.state !== 4) {
        this.state = 1;
        this.combo = s.combo;
        this.attackU = Math.max(0.001, s.t / s.dur);
        return;
      }
      this.swing = null;
    }
    if (this.swingEvents && this.state === 1) this.state = 0;
  }

  playSkill(skill, yaw) {
    const id = typeof skill === 'string' ? skill : '';
    if (!id) return;
    const pose = SKILL_POSES[id];
    this.castSkill = id;
    this.castT = pose?.dur || 0.4;
    this.castDur = this.castT;
    this.state = 5;
    if (Number.isFinite(Number(yaw))) {
      this.yaw = Number(yaw);
      this.tyaw = this.yaw;
    }
  }

  update(dt) {
    if (!this.ready) return;
    this.tickSwing(dt);
    if (!this.driven) {
      const k = Math.min(1, dt * 12);
      this.x += (this.tx - this.x) * k;
      this.y += (this.ty - this.y) * k;
      this.z += (this.tz - this.z) * k;
      this.yaw += angDiff(this.yaw, this.tyaw) * Math.min(1, dt * 14);
      this.obj.position.set(this.x, this.y, this.z);
      this.obj.rotation.y = this.yaw;
    }
    // `move` is the sender's stride amount: 1 is a full run at 4.7 units a second.
    this.cycle += dt * (this.move * 4.7 * gaitRate(this.move) + 0.01);
    const m = this.model;
    const mv = this.state === 2 || this.state === 3 ? 0 : this.move;
    const step = gait(this.cycle, mv);
    const walk = step.arm;
    const armSwing = step.arm * (0.38 + 0.24 * step.run);
    const guarding = this.state === 0 && this.heldKind && !(this.castT > 0);
    const spear = this.heldFamily === 'spear' && (guarding || this.state === 1) && !(this.castT > 0);
    const dual = guarding && DUAL_KINDS.has(this.heldKind);
    let spearPose = null;
    let crossbowPose = null;
    // Extra keyed channels (elbows, torso, legs, weapon) of a skill's or a weapon combo's own animation.
    let kp = null;
    // Each arm swings against the leg on its own side.
    let armR = (guarding ? -1.08 : -0.85) + armSwing * 0.45;
    let armL = (dual ? -0.97 : 0) - armSwing * (dual ? 0.5 : 1.25);
    // Shield up, as the hunter's own screen shows it: the arm across the body and a slight turn behind it.
    const blocking = !!this.block && this.state !== 1 && !(this.castT > 0) && !this.dead && !!this.portraitArmor?.shield;
    if (blocking) {
      armL = -1.15;
      if (this.heldKind && !/bow|wand|staff|tome|gun/.test(this.heldKind)) armR = -1.05;
    }
    if (this.state !== 1) {
      this.swingU = 0;
      this.swingDone = false;
    }
    if (this.castT > 0) {
      this.castT = Math.max(0, this.castT - dt);
      const pose = SKILL_POSES[this.castSkill];
      if (pose) {
        const { v, w } = samplePose(pose, 1 - this.castT / Math.max(0.01, this.castDur));
        const mix = (cur, key, k = w) => (key === undefined ? cur : cur + (key - cur) * k);
        // Walking keeps the legs; the upper body still plays the skill.
        const legW = w * (1 - Math.min(1, mv * 1.5));
        armR = mix(armR, v.armR);
        armL = mix(armL, v.armL);
        kp = {
          armRz: mix(0, v.armRz), armLz: mix(-0.04, v.armLz),
          eR: mix(0.14, v.eR), eL: mix(0.14, v.eL),
          torso: mix(0, v.yaw), lean: mix(0, v.lean), tilt: mix(0, v.tilt),
          legL: mix(step.legL, v.legL, legW), legR: mix(step.legR, v.legR, legW),
          crouch: mix(0, v.crouch, legW), spin: v.spin || 0, hop: (v.hop || 0) * legW,
        };
      } else {
        armR = -1.65;
        armL = -1.35;
      }
    } else if (this.state === 1) {
      const swing = remoteAttackU(this.state, this.attackU, dt, this.attackClock || 0);
      this.attackClock = swing.clock;
      const u = Math.min(1, Math.max(0, swing.u));
      const item = remoteWeapon(this.heldKind);
      const step = comboStep(item, this.heldKind, this.combo);
      // A new swing starts when the clock runs back or the combo step changes; its effects fire on the contact frame.
      if (u < this.swingU - 0.2 || this.swingCombo !== this.combo) this.swingDone = false;
      this.swingU = u;
      this.swingCombo = this.combo;
      if (!this.swingDone && u >= (step?.hit ?? 0.4)) {
        this.swingDone = true;
        playRemoteSwingFx(this.game, this, item, this.combo, step);
      }
      if (spear) spearPose = sampleStep(comboStep(REMOTE_MELEE, this.heldKind, this.combo), u);
      if (this.heldFamily === 'crossbow') crossbowPose = sampleStep(comboStep(REMOTE_CROSSBOW, this.heldKind, this.combo), u);
      const ranged = item.kind === 'ranged' || /bow|crossbow|wand|staff/.test(this.heldKind || '');
      if (!ranged && !spear && step) {
        // The weapon's own three-step combo, keyed like the local hunter's.
        const k = sampleStep(step, u, this.atkPose);
        const hitT = step.hit ?? 0.4;
        const impact = Math.exp(-Math.pow((u - hitT) / 0.08, 2));
        const reach = Math.exp(-Math.pow((u - hitT) / 0.14, 2));
        const recover = Math.min(1, Math.max(0, (u - hitT) / Math.max(0.08, 1 - hitT)));
        const side = step.side ?? (this.combo === 1 ? -1 : 1);
        const family = weaponFamily(item, this.heldKind);
        const weight = family === 'heavy' ? 1.3 : family === 'scythe' ? 1.15 : family === 'dual' ? 0.75 : 0.7;
        const oneHammer = family === 'hammer';
        armR = k.aR;
        armL = oneHammer ? -0.32 + 0.3 * Math.sin(Math.PI * u) * side : k.aL;
        let roll = gripRoll(this.heldKind);
        if (swingRoll(this.heldKind)) roll += (-Math.PI / 2) * Math.min(1, Math.max(0, k.rl || 0));
        kp = {
          snap: true,
          armRz: k.aRz, armLz: oneHammer ? -0.12 - 0.22 * Math.sin(Math.PI * u) : k.aLz,
          eR: Math.max(0.04, 0.14 + (k.eR || 0) + impact * 0.1),
          eL: Math.max(0.04, 0.14 + (oneHammer ? 0 : k.eL || 0) + impact * 0.06),
          torso: k.ty, lean: k.ln, tilt: k.tl, legL: k.lL, legR: k.lR, crouch: k.cr, spin: k.spin || 0, hop: k.hop || 0,
          attack: true,
          weapon: {
            pitch: (k.wp || 0) + reach * -k.aR * 0.68 + impact * 0.06 * weight,
            yaw: (k.wy || 0) + side * (impact * 0.08 + Math.sin(recover * Math.PI) * 0.1) * weight,
            roll: roll + (k.wr || 0) + side * (impact * 0.06 + Math.sin(recover * Math.PI) * 0.08) * weight,
          },
        };
      } else {
        const windup = Math.min(1, u / 0.36);
        const recover = Math.min(1, Math.max(0, (u - 0.62) / 0.38));
        armR = -1.35 - 0.35 * windup + 0.3 * recover;
        armL = -1.25;
      }
    }
    // Spinning steps turn the whole body and end on a full circle, so the turn is followed exactly.
    if (kp) this.pivot.rotation.y = kp.spin || 0;
    else {
      if (Math.abs(this.pivot.rotation.y) > Math.PI) this.pivot.rotation.y = 0;
      this.pivot.rotation.y += (0 - this.pivot.rotation.y) * Math.min(1, dt * 12);
    }
    this.pivot.position.y = 0.55 + (kp?.hop || 0);
    if (this.state === 2) this.pivot.rotation.x += (Math.PI - this.pivot.rotation.x) * Math.min(1, dt * 8);
    else this.pivot.rotation.x += (0 - this.pivot.rotation.x) * Math.min(1, dt * 8);
    if (this.state === 3) this.pivot.rotation.x = -1.2;
    // A keyed swing follows its clip closely so the hands arrive on the contact frame.
    const s = Math.min(1, dt * (kp?.snap ? 30 : 14));
    const elbowR = kp?.eR ?? (guarding ? 0.72 : this.state === 1 ? 0.38 : 0.14);
    const elbowL = kp?.eL ?? (blocking ? 0.72 : dual ? 0.65 : 0.14 + step.amount * (0.12 + 0.5 * step.run + 0.5 * Math.max(0, step.arm)));
    const armRz = kp ? kp.armRz || 0 : guarding ? 0.21 : 0;
    const armLz = kp ? kp.armLz || 0 : blocking ? 0.34 : dual ? -0.22 : -0.04;
    m.armR.rotation.set(m.armR.rotation.x + (armR + elbowR - m.armR.rotation.x) * s, 0, m.armR.rotation.z + (armRz - m.armR.rotation.z) * s);
    m.armL.rotation.set(m.armL.rotation.x + (armL + elbowL - m.armL.rotation.x) * s, 0, m.armL.rotation.z + (armLz - m.armL.rotation.z) * s);
    m.elbowR.rotation.x += (-elbowR - m.elbowR.rotation.x) * s;
    m.elbowL.rotation.x += (-elbowL - m.elbowL.rotation.x) * s;
    // A crouch folds hips and knees together, as on the local hunter.
    const flex = kp?.crouch > 0 ? Math.acos(Math.min(1, Math.max(0.2, 1 - kp.crouch / 0.72))) : 0;
    // The stride follows its curve closely so the planted foot keeps pace with the ground; a keyed clip sets its own pace.
    const ls = kp ? s : Math.min(1, dt * 40);
    const legL = (kp?.legL ?? step.legL) - flex;
    const legR = (kp?.legR ?? step.legR) - flex;
    m.legL.rotation.x += (legL - m.legL.rotation.x) * ls;
    m.legR.rotation.x += (legR - m.legR.rotation.x) * ls;
    // Knees follow the stride, or bend through a keyed swing; feet stay flat, elbows and hands follow the arms.
    const knL = (kp?.attack ? 0.1 + Math.abs(kp.legL) * 0.45 : step.kneeL) + flex * 2;
    const knR = (kp?.attack ? 0.1 + Math.abs(kp.legR) * 0.45 : step.kneeR) + flex * 2;
    if (m.kneeL) {
      m.kneeL.rotation.x += (knL - m.kneeL.rotation.x) * ls;
      m.kneeR.rotation.x += (knR - m.kneeR.rotation.x) * ls;
    }
    if (m.ankleL) {
      m.ankleL.rotation.x = -(m.legL.rotation.x + m.kneeL.rotation.x) + m.kneeL.rotation.x * 0.45;
      m.ankleR.rotation.x = -(m.legR.rotation.x + m.kneeR.rotation.x) + m.kneeR.rotation.x * 0.45;
    }
    if (m.wristL) m.wristL.rotation.x += (-m.armL.rotation.x * 0.3 - m.wristL.rotation.x) * Math.min(1, dt * 8);
    // The hips ride on whichever leg reaches the ground, turn with the stride and dip toward the swinging leg;
    // a keyed clip drives its own torso and keeps only the ground contact.
    const depth = (leg, knee) => m.thigh * Math.cos(leg.rotation.x) + m.shin * Math.cos(leg.rotation.x + knee.rotation.x);
    const gk = kp ? 0 : 1;
    m.hip.position.y = (m.kneeL ? Math.max(depth(m.legL, m.kneeL), depth(m.legR, m.kneeR)) : m.hipY) + step.flight * gk;
    m.hip.position.x = step.sway * gk;
    m.hip.rotation.y += (step.pelvisYaw * gk - m.hip.rotation.y) * s;
    m.hip.rotation.z += (step.pelvisList * gk - m.hip.rotation.z) * s;
    const guardYaw = (spear ? SPEAR_STANCE_YAW + (spearPose?.ty || 0) * 0.28
      : crossbowPose ? CROSSBOW_STANCE_YAW * (crossbowPose.aim || 0)
        : kp?.torso || (blocking ? -0.2 : 0)) + (step.arm * (0.1 + 0.1 * step.run) - step.pelvisYaw) * gk;
    m.upper.rotation.y += (guardYaw - m.upper.rotation.y) * s;
    m.upper.rotation.x += ((kp?.lean || 0) - m.upper.rotation.x) * s;
    m.upper.rotation.z += ((kp?.tilt || 0) * 0.6 - m.hip.rotation.z * 1.3 - m.upper.rotation.z) * s;
    m.heldSlot.rotation.set(0, 0, gripRoll(this.heldKind));
    if (this.heldFamily === 'bow') {
      // Like the local bow, its string stays on the hunter side as arms bend.
      m.hand.updateWorldMatrix(true, false);
      const parent = m.hand.getWorldQuaternion(REMOTE_BOW_PARENT).invert();
      const facing = this.pivot.getWorldQuaternion(REMOTE_BOW_FACING);
      const pitch = this.state === 1 ? 0 : BOW_READY_PITCH;
      m.heldSlot.quaternion.copy(parent.multiply(facing.multiply(REMOTE_BOW_PITCH.setFromAxisAngle(REMOTE_BOW_X, pitch))));
    } else if (spear) {
      const extension = spearPose ? THREE.MathUtils.clamp((-spearPose.aR - 0.65) / 0.93, 0, 1) : 0;
      braceSpear(m, spearPose?.wp ?? -0.13, extension, 1);
    } else if (crossbowPose) {
      braceCrossbow(m, crossbowPose.wp, crossbowPose.aim);
      supportWeapon(m, this.gripZ, crossbowPose.two);
    } else if (guarding && SUPPORT_FAMILIES.has(this.heldFamily)) {
      guardLongWeapon(m, this.heldFamily, this.gripZ, gripRoll(this.heldKind), walk * mv * 0.018);
      supportWeapon(m, this.gripZ, 1);
    } else if (kp?.weapon) {
      // The wrist drives the head or edge through the target; long weapons keep both hands on the shaft.
      m.heldSlot.rotation.set(kp.weapon.pitch, kp.weapon.yaw, kp.weapon.roll);
      const twoHanded = SUPPORT_FAMILIES.has(this.heldFamily);
      if (twoHanded) supportWeapon(m, this.gripZ, 1);
      this.pivot.updateMatrixWorld(true);
      clearAttackGrip(m, this.gripZ, twoHanded);
    } else if (this.state === 1 && this.heldKind && !(this.castT > 0)) {
      clearAttackGrip(m, this.gripZ, false);
    }
    // As on the local hunter: a shield rides on the arm while a one-handed weapon is drawn, else on the back.
    const shieldOnArm = blocking || (!!this.portraitArmor?.shield && !!this.heldKind && this.sheathKind === this.heldKind && !DUAL_KINDS.has(this.heldKind)
      && !isTwoHandedFamily(this.heldFamily));
    if (m.shieldG && m.shieldG.children.length) {
      m.shieldG.visible = shieldOnArm;
      if (m.shieldBack) m.shieldBack.visible = !shieldOnArm;
      if (shieldOnArm && m.wristL) {
        m.shieldG.rotation.x = Math.PI / 2 - m.armL.rotation.x - m.elbowL.rotation.x - m.wristL.rotation.x;
        m.shieldG.rotation.z = -m.armL.rotation.z - m.elbowL.rotation.z - m.wristL.rotation.z;
      }
    }
    if (m.capeG) m.capeG.rotation.x += (Math.min(0.5, (this.move || 0) * 0.5) - m.capeG.rotation.x) * Math.min(1, dt * 6);
    tickRemoteFx(this, dt);
    if (this.driven) return;
    const [sx, sy, vis] = this.game.screenOf(this.x, this.y + 2.15, this.z, true);
    const d = Math.hypot(this.x - this.game.player.pos.x, this.z - this.game.player.pos.z);
    const mate = this.game.social?.isPartyMember?.(this.id, this.name);
    const plate = this.game.hud.plate(this.id, `${this.name}<small>hunter</small>`, mate ? 'hunter party' : 'hunter');
    if (plate) plate.dataset.pname = this.name;
    this.game.hud.placePlate(this.id, sx, sy, vis && d < 24);
  }

  dispose() {
    dropRemoteFx(this);
    this.game.scene.remove(this.obj);
    this.game.hud.removePlate(this.id);
    disposeModel(this.model);
  }
}
