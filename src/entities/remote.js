import * as THREE from 'three';
import { buildHumanoid, buildHeld, buildOffhand, syncCarriedWeapon, S } from './humanoid.js';
import { BOW_READY_PITCH, DUAL_KINDS, gripRoll } from './weaponModels.js';
import { braceCrossbow, braceSpear, clearAttackGrip, guardLongWeapon, supportGripZ, supportWeapon, CROSSBOW_STANCE_YAW, SPEAR_STANCE_YAW, SUPPORT_FAMILIES } from './hunterArms.js';
import { weaponFamily } from './weaponCombat.js';
import { comboStep, sampleStep } from './attackCombos.js';
import { lookOptions } from '../systems/roster.js';
import { SKILL_POSES, samplePose } from './skillPoses.js';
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
    if (pose.hp != null) this.hp = pose.hp;
    this.dead = this.hp <= 0 || this.state === 3;
    this.ready = true;
    this.obj.visible = true;
    this.obj.position.set(this.x, this.y, this.z);
    this.obj.rotation.y = this.yaw;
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
    // Each arm swings against the leg on its own side.
    let armR = (guarding ? -1.08 : -0.85) + armSwing * 0.45;
    let armL = (dual ? -0.97 : 0) - armSwing * (dual ? 0.5 : 1.25);
    if (this.castT > 0) {
      this.castT = Math.max(0, this.castT - dt);
      const pose = SKILL_POSES[this.castSkill];
      if (pose) {
        const { v } = samplePose(pose, 1 - this.castT / Math.max(0.01, this.castDur));
        if (v.armR != null) armR = v.armR;
        if (v.armL != null) armL = v.armL;
      } else {
        armR = -1.65;
        armL = -1.35;
      }
    } else if (this.state === 1) {
      const swing = remoteAttackU(this.state, this.attackU, dt, this.attackClock || 0);
      this.attackClock = swing.clock;
      const u = Math.min(1, Math.max(0, swing.u));
      if (spear) spearPose = sampleStep(comboStep(REMOTE_MELEE, this.heldKind, this.combo), u);
      if (this.heldFamily === 'crossbow') crossbowPose = sampleStep(comboStep(REMOTE_CROSSBOW, this.heldKind, this.combo), u);
      const windup = Math.min(1, u / 0.36);
      const strike = Math.min(1, Math.max(0, (u - 0.36) / 0.26));
      const recover = Math.min(1, Math.max(0, (u - 0.62) / 0.38));
      const side = this.combo === 1 ? -1 : 1;
      const ranged = /bow|crossbow|wand|staff/.test(this.heldKind || '');
      armR = ranged ? -1.35 - 0.35 * windup + 0.3 * recover
        : -0.85 - 1.6 * windup + 2.1 * strike - 0.5 * recover;
      armL = ranged ? -1.25 : -0.4 - 0.75 * windup + 0.6 * strike;
      this.pivot.rotation.y += ((ranged || spear ? 0 : side * (0.32 * windup - 0.65 * strike + 0.33 * recover))
        - this.pivot.rotation.y) * Math.min(1, dt * 16);
    } else this.pivot.rotation.y += (0 - this.pivot.rotation.y) * Math.min(1, dt * 12);
    if (this.state === 2) this.pivot.rotation.x += (Math.PI - this.pivot.rotation.x) * Math.min(1, dt * 8);
    else this.pivot.rotation.x += (0 - this.pivot.rotation.x) * Math.min(1, dt * 8);
    if (this.state === 3) this.pivot.rotation.x = -1.2;
    const s = Math.min(1, dt * 14);
    const elbowR = guarding ? 0.72 : this.state === 1 ? 0.38 : 0.14;
    const elbowL = dual ? 0.65 : 0.14 + step.amount * (0.12 + 0.5 * step.run + 0.5 * Math.max(0, step.arm));
    m.armR.rotation.set(m.armR.rotation.x + (armR + elbowR - m.armR.rotation.x) * s, 0, guarding ? 0.21 : 0);
    m.armL.rotation.set(m.armL.rotation.x + (armL + elbowL - m.armL.rotation.x) * s, 0, dual ? -0.22 : -0.04);
    m.elbowR.rotation.x += (-elbowR - m.elbowR.rotation.x) * s;
    m.elbowL.rotation.x += (-elbowL - m.elbowL.rotation.x) * s;
    // The stride follows its curve closely so the planted foot keeps pace with the ground.
    const ls = Math.min(1, dt * 40);
    m.legL.rotation.x += (step.legL - m.legL.rotation.x) * ls;
    m.legR.rotation.x += (step.legR - m.legR.rotation.x) * ls;
    if (m.kneeL) {
      m.kneeL.rotation.x += (step.kneeL - m.kneeL.rotation.x) * ls;
      m.kneeR.rotation.x += (step.kneeR - m.kneeR.rotation.x) * ls;
    }
    if (m.ankleL) {
      m.ankleL.rotation.x = -(m.legL.rotation.x + m.kneeL.rotation.x) + m.kneeL.rotation.x * 0.45;
      m.ankleR.rotation.x = -(m.legR.rotation.x + m.kneeR.rotation.x) + m.kneeR.rotation.x * 0.45;
    }
    if (m.wristL) m.wristL.rotation.x += (-m.armL.rotation.x * 0.3 - m.wristL.rotation.x) * Math.min(1, dt * 8);
    // The hips ride on whichever leg reaches the ground, turn with the stride and dip toward the swinging leg.
    const depth = (leg, knee) => m.thigh * Math.cos(leg.rotation.x) + m.shin * Math.cos(leg.rotation.x + knee.rotation.x);
    m.hip.position.y = (m.kneeL ? Math.max(depth(m.legL, m.kneeL), depth(m.legR, m.kneeR)) : m.hipY) + step.flight;
    m.hip.position.x = step.sway;
    m.hip.rotation.y += (step.pelvisYaw - m.hip.rotation.y) * s;
    m.hip.rotation.z += (step.pelvisList - m.hip.rotation.z) * s;
    m.upper.rotation.z = -m.hip.rotation.z * 1.3;
    const guardYaw = (spear ? SPEAR_STANCE_YAW + (spearPose?.ty || 0) * 0.28
      : CROSSBOW_STANCE_YAW * (crossbowPose?.aim || 0)) + step.arm * (0.1 + 0.1 * step.run) - step.pelvisYaw;
    m.upper.rotation.y += (guardYaw - m.upper.rotation.y) * s;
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
    } else if (this.state === 1 && this.heldKind && !(this.castT > 0)) {
      clearAttackGrip(m, this.gripZ, false);
    }
    if (this.driven) return;
    const [sx, sy, vis] = this.game.screenOf(this.x, this.y + 2.15, this.z, true);
    const d = Math.hypot(this.x - this.game.player.pos.x, this.z - this.game.player.pos.z);
    const mate = this.game.social?.isPartyMember?.(this.id, this.name);
    const plate = this.game.hud.plate(this.id, `${this.name}<small>hunter</small>`, mate ? 'hunter party' : 'hunter');
    if (plate) plate.dataset.pname = this.name;
    this.game.hud.placePlate(this.id, sx, sy, vis && d < 24);
  }

  dispose() {
    this.game.scene.remove(this.obj);
    this.game.hud.removePlate(this.id);
    disposeModel(this.model);
  }
}
