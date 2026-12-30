import * as THREE from 'three';
import { lamp } from '../engine/lamps.js';
import { buildHumanoid, buildHeld, buildOffhand, syncCarriedWeapon } from '../entities/humanoid.js';
import { DUAL_KINDS, gripRoll } from '../entities/weaponModels.js';
import { IdleLife } from '../entities/hunterIdle.js';
import { SCYTHE_CARRY_GRIP, STAFF_CARRY_GRIP, bowCarryDip, carryAxe, carryBow, carryScythe, carryStaff, haftSlide } from '../entities/hunterArms.js';
import { haftCarry, weaponFamily } from '../entities/weaponCombat.js';
import { buildTent } from './models.js';
import { addFlame, addWoodFire } from './woodFire.js';
import { buildAura, buildMark, markColor } from './campMark.js';
import { toonMaterial } from '../engine/materials.js';
import { lookOptions } from '../systems/roster.js';
import { placeRuneGate } from './runeGate.js';
import {
  CLIFF, GATE_Z, POND,
  buildBedroll, buildBrazier, buildCampGrass, buildCampPeaks, buildCampTerrain, buildCampWater,
  buildFireRing, buildLantern, buildLogBench, buildPondRock, buildRuneStone, campHeight, campSurface, peakMaterial,
} from './campScenery.js';
import { groundMaterial } from './campGround.js';

const SPACING = 2.1;
/** Where the new hunter stands while being made: in front of the fire, so the flames light them from behind. */
const PREVIEW_Z = 2.9;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fireflyVert = `
attribute float phase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  vec3 p = position;
  p.x += sin(uTime * 0.55 + phase * 6.0) * 0.9;
  p.y += sin(uTime * 0.8 + phase * 3.0) * 0.45;
  p.z += cos(uTime * 0.45 + phase * 4.0) * 0.9;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float blink = 0.5 + 0.5 * sin(uTime * 2.1 + phase * 12.0);
  vA = smoothstep(0.25, 1.0, blink);
  gl_PointSize = min((0.1 + 0.2 * vA) / -mv.z, 0.03) * uScale;
  gl_Position = projectionMatrix * mv;
}`;
const fireflyFrag = `
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = step(d, 0.26);
  float a = (core + pow(max(0.0, 1.0 - d), 2.2) * 0.55) * vA;
  gl_FragColor = vec4(mix(vec3(0.78, 1.0, 0.36), vec3(1.0, 1.0, 0.8), core) * a, a);
}`;
const smokeVert = `
attribute float phase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  float life = fract(uTime * 0.11 + phase);
  vec3 p = position;
  p.x += sin(phase * 20.0 + uTime * 0.6) * 0.35 * life + life * life * 1.6;
  p.y += life * 7.0;
  p.z += cos(phase * 13.0) * 0.35 * life;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = (1.0 - life) * smoothstep(0.0, 0.12, life) * 0.2;
  gl_PointSize = (0.35 + 1.5 * life) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const smokeFrag = `
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.2, d) * vA;
  gl_FragColor = vec4(0.52, 0.5, 0.56, a);
}`;
const petalVert = `
attribute float phase;
attribute vec3 color;
uniform float uTime;
uniform float uScale;
varying vec3 vCol;
varying float vA;
void main(){
  float fall = fract(uTime * 0.045 + phase);
  vec3 p = position;
  p.y = 9.0 - fall * 9.0;
  p.x += sin(uTime * 0.8 + phase * 7.0) * 0.9 + fall * 2.5;
  p.z += cos(uTime * 0.6 + phase * 5.0) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vCol = color;
  vA = smoothstep(0.0, 0.08, fall) * smoothstep(1.0, 0.9, fall);
  gl_PointSize = min(0.075 * uScale / -mv.z, uScale * 0.012);
  gl_Position = projectionMatrix * mv;
}`;
const petalFrag = `
varying vec3 vCol;
varying float vA;
void main(){
  if (vA < 0.05) discard;
  gl_FragColor = vec4(vCol, vA);
}`;

const mistVert = `
attribute float phase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  vec3 p = position;
  p.x += sin(uTime * 0.07 + phase * 20.0) * 2.4;
  p.z += cos(uTime * 0.05 + phase * 14.0) * 1.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = 0.05 + 0.04 * sin(uTime * 0.3 + phase * 9.0);
  gl_PointSize = (5.0 + phase * 4.0) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const mistFrag = `
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, d) * vA;
  gl_FragColor = vec4(0.62, 0.7, 0.9, a);
}`;
const emberVert = `
attribute float phase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  float life = fract(uTime * (0.16 + phase * 0.12) + phase * 7.0);
  vec3 p = position;
  p.y += life * (3.0 + phase * 3.5);
  p.x += sin(uTime * 1.3 + phase * 30.0) * 0.5 * life + life * 0.8;
  p.z += cos(uTime * 1.1 + phase * 22.0) * 0.5 * life;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = (1.0 - life) * smoothstep(0.0, 0.08, life);
  gl_PointSize = min(0.05 * uScale / -mv.z, uScale * 0.01);
  gl_Position = projectionMatrix * mv;
}`;
const emberFrag = `
varying float vA;
void main(){
  gl_FragColor = vec4(vec3(1.0, 0.62, 0.2) * vA, vA);
}`;

const sprayVert = `
attribute float phase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  float life = fract(uTime * (0.45 + phase * 0.35) + phase * 5.0);
  vec3 p = position;
  p.x += (fract(phase * 7.0) - 0.5) * 2.6 * life;
  p.y += sin(life * 3.14159) * (0.5 + phase * 0.9);
  p.z += life * (0.6 + phase * 1.2);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = (1.0 - life) * 0.42;
  gl_PointSize = (0.22 + 0.55 * life) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const sprayFrag = `
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.1, d) * vA;
  gl_FragColor = vec4(0.9, 0.97, 1.0, a);
}`;

// Soft light standing round a lamp or a flame.
const haloVert = `
attribute float phase;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vA = 0.3 + 0.05 * sin(uTime * 7.0 + phase * 40.0) + 0.03 * sin(uTime * 17.0 + phase * 90.0);
  gl_PointSize = (phase > 0.5 ? 2.6 : 1.35) * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const haloFrag = `
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.4) * vA;
  gl_FragColor = vec4(vec3(1.0, 0.6, 0.24) * a, a);
}`;

function points(count, fill, vert, frag, opts = {}) {
  const pos = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  const col = opts.colors ? new Float32Array(count * 3) : null;
  for (let i = 0; i < count; i++) fill(i, pos, phase, col);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 } },
    vertexShader: vert,
    fragmentShader: frag,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

function ease(k, dt) {
  return 1 - Math.exp(-k * dt);
}

function turn(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** One hunter standing in the camp. Holds the model, the weapon on the back or in hand, and an idle pose. */
const CAM_LOCAL = new THREE.Vector3();
const CARRY_BOX = new THREE.Box3();
const BOW_GROUND = new THREE.Vector3();

/**
 * How a weapon in hand is carried, as the hunter carries it in the world (src/entities/player.js): a staff, a
 * scythe or a two-handed axe or hammer (not a pickaxe) rides in one hand by the middle of its haft, and a bow hangs in
 * the bow hand at the side, string up and facing the ground (carryBow). Null for the rest.
 */
/** How far the creation preview turns from face-on for a carried bow (radians; bow side toward the camera). */
export const PREVIEW_BOW_YAW = -0.8;

/** The creation preview's resting yaw for what it carries: a quarter turn of a bow, face-on for the rest. */
export function previewYaw(carry) {
  return carry === 'bow' ? PREVIEW_BOW_YAW : 0;
}

export function campCarry(held) {
  const fam = weaponFamily({ kind: 'melee' }, held);
  if (fam === 'staff' || fam === 'scythe' || fam === 'bow') return fam;
  return haftCarry(held);
}

class CampFigure {
  constructor(id, look, armor, held, hd = true, kit = null, shade = 0.3) {
    this.id = id;
    this.hd = hd;
    this.obj = new THREE.Group();
    this.pivot = new THREE.Group();
    this.pivot.position.y = 0.55;
    this.obj.add(this.pivot);
    this.model = null;
    this.drawn = false;
    this.phase = Math.random() * 6;
    // Breathing, weight shifts, glances and fidgets, each hunter on its own rhythm.
    this.life = new IdleLife(Math.random());
    this.spin = 0;
    this.spinV = 0;
    this.yaw = 0;
    this.x = 0;
    this.z = 0;
    this.tx = 0;
    this.tz = 0;
    this.tyaw = 0;
    this.scale = 1;
    this.tscale = 1;
    this.held = held;
    // Their mark on the ground: faint while they wait, a rune circle once chosen.
    this.on = 0;
    this.mark = buildMark(kit, shade);
    this.obj.add(this.mark);
    this.rebuild(look, armor, held, kit);
  }

  rebuild(look, armor, held, kit = null) {
    if (this.model) {
      this.pivot.remove(this.model.root);
      this.model.root.traverse((o) => {
        if (o.isMesh && o.geometry) o.geometry.dispose();
      });
    }
    this.held = held || 'blade';
    this.mark.material.uniforms.uColor.value.set(markColor(kit));
    this.model = buildHumanoid({ ...lookOptions(look), armor: armor || {}, hd: this.hd, style: 'real', kit: kit || 'warrior' });
    this.model.root.position.y = -0.55;
    this.model.root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.pivot.add(this.model.root);
    this.setDrawn(this.drawn, true);
  }

  setDrawn(on, force = false) {
    if (!force && on === this.drawn) return;
    this.drawn = on;
    const m = this.model;
    m.heldSlot.clear();
    m.offhand.clear();
    syncCarriedWeapon(m, on ? null : this.held);
    if (!on) return;

    const weapon = buildHeld(this.held);
    weapon.traverse((object) => { object.castShadow = true; });
    // A staff, scythe, two-handed axe or hammer slides through the fist to its middle, as in the world.
    this.carry = campCarry(this.held);
    const hafted = this.carry === 'axe' || this.carry === 'hammer';
    this.bowGripH = 0;
    if (this.carry === 'bow') {
      // How far the limbs reach from the grip, so the front limb dips only as far as it clears the ground.
      CARRY_BOX.setFromObject(weapon);
      this.limbY = Math.max(CARRY_BOX.max.y, -CARRY_BOX.min.y);
    } else if (this.carry) {
      CARRY_BOX.setFromObject(weapon);
      const foot = CARRY_BOX.min.z;
      const tip = CARRY_BOX.max.z;
      // A head that spreads along X stands on its edge when carried (the player's heldWideX).
      this.carryRoll = this.carry === 'staff' ? gripRoll(this.held)
        : hafted && CARRY_BOX.max.x - CARRY_BOX.min.x > CARRY_BOX.max.y - CARRY_BOX.min.y ? Math.PI / 2 : 0;
      weapon.position.z = this.carry === 'scythe' ? -SCYTHE_CARRY_GRIP * tip
        : hafted ? haftSlide(this.carry, foot, tip) : -(foot + (tip - foot) * STAFF_CARRY_GRIP);
    }
    m.heldSlot.rotation.z = gripRoll(this.held);
    m.heldSlot.add(weapon);
    if (DUAL_KINDS.has(this.held)) m.offhand.add(buildOffhand(this.held));
  }

  update(dt, t, selected, camera = null) {
    this.x += (this.tx - this.x) * ease(7, dt);
    this.z += (this.tz - this.z) * ease(7, dt);
    this.scale += (this.tscale - this.scale) * ease(8, dt);
    this.spin += this.spinV * dt;
    if (!selected) this.spin += (0 - this.spin) * ease(4, dt);
    this.yaw += turn(this.yaw, this.tyaw) * ease(8, dt);
    this.obj.position.set(this.x, 0, this.z);
    this.obj.rotation.y = this.yaw + this.spin;
    this.obj.scale.setScalar(this.scale);
    this.on += ((selected ? 1 : 0) - this.on) * ease(6, dt);
    this.mark.material.uniforms.uTime.value = t;
    this.mark.material.uniforms.uOn.value = this.on;
    // Where the camera is from this hunter's point of view, so a glance can meet it.
    let camYaw = null;
    let camPitch = 0;
    if (camera) {
      this.obj.updateMatrixWorld();
      const v = this.obj.worldToLocal(CAM_LOCAL.copy(camera.position));
      camYaw = Math.atan2(v.x, v.z);
      camPitch = Math.atan2(1.55 - v.y, Math.hypot(v.x, v.z));
    }
    const p = this.life.update(dt, t, this.drawn, camYaw, camPitch);
    const m = this.model;
    const k = ease(9, dt);
    const to = (joint, axis, value) => { joint.rotation[axis] += (value - joint.rotation[axis]) * k; };
    // Arms: the elbow flex rides on the shoulder and comes off at the elbow, so the forearm keeps its angle.
    to(m.armR, 'x', p.armR + p.elbowR);
    to(m.armL, 'x', p.armL + p.elbowL);
    to(m.armR, 'z', p.armRz);
    to(m.armL, 'z', p.armLz);
    to(m.elbowR, 'x', -p.elbowR);
    to(m.elbowL, 'x', -p.elbowL);
    if (m.wristL) {
      m.wristL.rotation.x = p.wristL;
      m.wristL.rotation.z = -0.1;
      m.wristR.rotation.x = p.wristR;
    }
    // Legs and pelvis: weight on one leg, the other knee soft; the feet stay on the ground.
    to(m.legL, 'x', p.legL);
    to(m.legR, 'x', p.legR);
    if (m.kneeL) {
      to(m.kneeL, 'x', p.kneeL);
      to(m.kneeR, 'x', p.kneeR);
      const depth = (leg, knee) => m.thigh * Math.cos(leg.rotation.x) + m.shin * Math.cos(leg.rotation.x + knee.rotation.x);
      m.hip.position.y = Math.max(depth(m.legL, m.kneeL), depth(m.legR, m.kneeR));
      if (m.ankleL) {
        m.ankleL.rotation.x = -(m.legL.rotation.x + m.kneeL.rotation.x) + p.heelL;
        m.ankleR.rotation.x = -(m.legR.rotation.x + m.kneeR.rotation.x) + p.heelR;
      }
    } else {
      m.hip.position.y = m.hipY;
    }
    m.hip.position.x = p.hipX;
    to(m.hip, 'z', p.hipZ);
    to(m.hip, 'y', p.hipYaw);
    to(m.upper, 'x', p.chestX);
    to(m.upper, 'y', p.chestYaw);
    to(m.upper, 'z', p.chestZ - m.hip.rotation.z);
    if (m.head) {
      m.head.rotation.x = p.headPitch;
      m.head.rotation.y = p.headYaw;
      m.head.rotation.z = p.headRoll;
    }
    // A carried staff, scythe, two-handed axe or hammer: one fist round the middle of the haft at the side, as in the world.
    if (this.drawn && this.carry) {
      this.obj.updateMatrixWorld(true);
      const sway = p.chestX * 0.05;
      if (this.carry === 'staff') carryStaff(m, this.carryRoll, sway, 1);
      else if (this.carry === 'axe' || this.carry === 'hammer') carryAxe(m, this.carryRoll, sway, 1);
      else if (this.carry === 'bow') {
        carryBow(m, bowCarryDip(this.limbY, this.bowGripH), sway, 1);
        // Where the fist hangs above the ground, for the next frame's dip (as Player.carryBowAtRest).
        m.hand.getWorldPosition(CAM_LOCAL);
        this.bowGripH = CAM_LOCAL.y - this.obj.getWorldPosition(BOW_GROUND).y;
      } else carryScythe(m, sway, 1);
    }
  }

  dispose() {
    this.model.root.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
    });
    this.mark.material.dispose();
    this.obj.removeFromParent();
  }
}

/**
 * The camp behind the character screen: a clearing in the woods with a fire,
 * a tent, and the account's hunters standing in an arc facing the camera.
 * It sits well outside the village so the lineup never overlaps a villager.
 */
export class CampStage {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.origin = new THREE.Vector3(72, 0, -190);
    this.group.position.copy(this.origin);
    this.figures = new Map();
    this.order = [];
    this.selectedId = null;
    this.mode = 'lineup';
    this.preview = null;
    this.lightSpots = [];
    this.built = false;
    this.cam = { x: 0, y: 2, z: 10, lx: 0, ly: 1.4, lz: -6 };
    this.sway = 0;
    this.fireT = 0;
    this.focusShift = 0;
    this.createZoom = 1;
    game.scene.add(this.group);
  }

  mesh(parts, x, z, rot = 0, scale = 1, y = campHeight(x, z)) {
    if (!parts) return null;
    const mats = this.game.world.mats;
    const g = new THREE.Group();
    for (const p of Array.isArray(parts) ? parts : [parts]) {
      if (!p?.geo) continue;
      const mat = p.kind === 'glow' ? mats.glow : p.kind === 'window' ? mats.window : p.kind === 'cover' ? mats.cover : mats.solid;
      if (!mat) continue;
      const mesh = new THREE.Mesh(p.geo, mat);
      if (p.kind === 'solid' && this.shadows) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      g.add(mesh);
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    this.group.add(g);
    return g;
  }

  build() {
    if (this.built) return;
    this.built = true;
    const M = this.game.world.models;
    const rand = rng(7041);
    const phone = !!(this.game.input?.touch || this.game.quality?.id === 'low');
    this.phone = phone;
    this.shadows = !phone;
    const grassCount = phone ? 420 : 3000;
    const treeCount = phone ? 16 : 46;
    const plantCount = phone ? 20 : 70;

    // The land: the eased clearing, a far range behind it, and grass that moves in the wind.
    const ground = new THREE.Mesh(buildCampTerrain(phone ? 0.6 : 0.3), groundMaterial());
    ground.receiveShadow = this.shadows;
    this.group.add(ground);
    const peaks = new THREE.Mesh(buildCampPeaks(phone ? 3 : 2), peakMaterial());
    this.group.add(peaks);
    this.wind = { uWind: { value: 0 } };
    const blades = buildCampGrass(grassCount, rand, this.wind);
    blades.receiveShadow = this.shadows;
    this.group.add(blades);

    // The stream off the cliff, its falls, and the pond below them.
    const water = buildCampWater();
    this.group.add(water.group);
    this.waterMats = water.materials;
    this.spray = points(phone ? 14 : 34, (i, pos, phase) => {
      pos.set([water.fallBase.x + (rand() - 0.5) * 1.6, water.fallBase.y + 0.1, water.fallBase.z], i * 3);
      phase[i] = rand();
    }, sprayVert, sprayFrag);
    this.group.add(this.spray);
    for (let i = 0; i < (phone ? 5 : 11); i++) {
      const a = -0.5 + (i / 10) * 4.2;
      const r = POND.r + 0.3 + rand() * 1.3;
      const x = POND.x + Math.cos(a) * r;
      const z = Math.max(CLIFF.z + 0.9, POND.z + Math.sin(a) * r);
      this.mesh(buildPondRock(i + 1), x, z, rand() * 6, 0.8 + rand() * 0.9, Math.max(POND.level - 0.15, campHeight(x, z) - 0.1));
    }
    for (let i = 0; i < (phone ? 4 : 10); i++) {
      const a = rand() * Math.PI * 2;
      const r = POND.r - 0.4 + rand() * 0.9;
      const x = POND.x + Math.cos(a) * r;
      const z = POND.z + Math.sin(a) * r;
      if (z < CLIFF.z + 1.2) continue;
      if (i % 3 === 0) this.mesh(M.lily?.[i % 3], POND.x + Math.cos(a) * r * 0.5, POND.z + 0.6 + Math.sin(a) * r * 0.45, rand() * 6, 1, POND.level + 0.02);
      else this.mesh(M.reeds?.[i % 3], x, z, rand() * 6, 1.1 + rand() * 0.5, Math.max(POND.level - 0.2, campHeight(x, z)));
    }

    this.mesh(buildFireRing(3), 0, 0, 0, 1, 0);
    const fire = addWoodFire(this.group, this.game.world.mats, 0, 0.09, 0, 0.5, 1.6);
    // The fire stands between the camera and the lineup: keep its flames below the hunters' faces.
    fire.children.at(-1).scale.setScalar(0.72);
    this.keyLight = lamp(0xfff0dc, 2.2, 26, 1.2);
    this.keyLight.position.set(2.5, 4.2, 10.5);
    this.group.add(this.keyLight);
    this.fireLight = lamp(0xff8a30, 5.5, 26, 1.3);
    this.fireLight.position.set(0, 1.3, 0);
    this.group.add(this.fireLight);

    this.mesh(buildTent(3, 0x2f9a8e), -13.5, -8.5, 0.5, 1.2);
    this.mesh(buildTent(4, 0x3c6fb5), 14.5, -10, -0.55, 1.2);

    const torches = [[-9.6, -2.6], [9.6, -2.6]];
    for (const [x, z] of torches) {
      this.mesh(M.torch, x, z, 0, 1.2);
      this.lightSpots.push({ x: this.origin.x + x, y: 1.9, z: this.origin.z + z, color: 0xffa040 });
    }
    this.lightSpots.push({ x: this.origin.x, y: 1.2, z: this.origin.z, color: 0xff8a30 });

    // Kept to the sides: nothing coarse stands between the camera and the hunters.
    for (const [x, z, r] of [[-8.6, 1.9, 0.7], [8.2, 1.3, -0.6]]) this.mesh(M.logs[Math.floor(rand() * 2)], x, z, r, 1.1);
    for (const [x, z] of [[-9, 3.4], [9.4, 2.2], [-11, -2], [11.5, -1.5]]) this.mesh(M.crate[Math.floor(rand() * 2)], x, z, rand() * 3, 1.2);
    this.mesh(M.barrel[0], 10.4, 3.6, 0.4, 1.2);

    this.trees = [];
    for (let i = 0; i < treeCount; i++) {
      const a = Math.PI * (0.05 + rand() * 0.9) * (rand() < 0.5 ? 1 : -1) + Math.PI;
      const r = 12 + rand() * 16;
      const x = Math.cos(a) * r;
      const z = -Math.abs(Math.sin(a)) * r - 2 + (rand() - 0.5) * 3;
      if (Math.hypot(x + 13.5, z + 8.5) < 6 || Math.hypot(x - 14.5, z + 10) < 6) continue;
      if (Math.abs(x) < 9 && z < -8 && z > GATE_Z - 8) continue;
      // Keep the pond and the face of the falls clear.
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 3) continue;
      if (x > CLIFF.x0 - 1 && x < CLIFF.x1 + 1.5 && z < CLIFF.z + 1.5 && z > CLIFF.z - 3.5) continue;
      const kind = rand();
      const pool = kind < 0.55 ? M.oaks : kind < 0.78 ? M.teal : kind < 0.9 ? M.blossoms : M.pines;
      const scale = (kind < 0.78 ? 1.35 : 1.05) + rand() * 0.55;
      const tree = this.mesh(pool[Math.floor(rand() * pool.length)], x, z, rand() * 6.28, scale);
      if (tree) this.trees.push({ g: tree, phase: rand() * 6, amp: kind < 0.9 ? 1 : 0.6 });
      if (kind < 0.7 && rand() < 0.55) {
        this.mesh(M.oaks[Math.floor(rand() * M.oaks.length)], x + (rand() - 0.5) * 1.4, z + (rand() - 0.5) * 1.4, rand() * 6.28, scale * 0.55);
      }
    }
    for (let i = 0; i < plantCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 5.5 + rand() * 20;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (z > 6.5) continue;
      const kind = campSurface(x, z, campHeight(x, z)).kind;
      if (kind === 'bed' || kind === 'sand' || kind === 'slab') continue;
      const k = rand();
      // Nothing grows where the lineup stands or right behind it, where a bush reads as part of a hunter.
      if (Math.abs(x) < 7.5 && z < -1 && r < 10.5) continue;
      const pool = k < 0.45 ? M.tufts : k < 0.62 ? M.ferns : k < 0.8 ? M.flowers : k < 0.9 ? M.bushes : M.rocks;
      this.mesh(pool[Math.floor(rand() * pool.length)], x, z, rand() * 6.28, 1 + rand() * 0.5);
    }

    this.aura = buildAura(phone ? 12 : 26);
    this.ring = this.aura.group;
    this.ring.visible = false;
    this.group.add(this.ring);

    this.buildBackdrop(rand, phone);
    this.buildScenery(rand, phone);
  }

  /** The gate, distant peaks, lanterns, and the drifting life around the fire. */
  buildBackdrop(rand, phone) {
    const world = this.game.world;
    if (world) {
      this.gate = placeRuneGate(world, { name: 'camp-gate', parent: this.group, x: 0, z: GATE_Z, y: 0, yaw: 0, collide: false, glow: 0.6 });
      this.gate.group.scale.setScalar(1.35);
    }

    // A string of lanterns between two posts behind the lineup, swaying in the breeze.
    const wood = toonMaterial({ color: 0x4a3322 });
    const ends = [[-10, -12], [10, -12]];
    for (const [x, z] of ends) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 0.3), wood);
      post.position.set(x, campHeight(x, z) + 1.9, z);
      post.castShadow = this.shadows;
      this.group.add(post);
    }
    const ropePts = [];
    const ropeL = campHeight(-10, -12);
    const ropeR = campHeight(10, -12);
    const sag = (k) => 5.0 + ropeL + (ropeR - ropeL) * k - Math.sin(k * Math.PI) * 1.1;
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      ropePts.push(new THREE.Vector3(-10 + k * 20, sag(k), -12));
    }
    this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts), 24, 0.028, 4), toonMaterial({ color: 0x4a3826 })));
    this.lanterns = [];
    // Where lamplight stands: [x, y, z, big].
    this.lamps = [];
    const lantern = buildLantern(3);
    for (let i = 1; i <= 7; i++) {
      const k = i / 8;
      const pivot = new THREE.Group();
      pivot.position.set(-10 + k * 20, sag(k), -12);
      pivot.add(this.mesh(lantern, 0, 0, 0, 1.15, 0));
      this.lamps.push([pivot.position.x, pivot.position.y - 0.52, -12, 0]);
      this.group.add(pivot);
      this.lanterns.push({ pivot, phase: rand() * 6 });
    }

    // Fireflies over the grass, smoke from the fire, and petals drifting down from the trees.
    const flies = phone ? 50 : 140;
    this.fireflies = points(flies, (i, pos, phase) => {
      const a = rand() * Math.PI * 2;
      const r = 4 + rand() * 18;
      pos.set([Math.cos(a) * r, 0.5 + rand() * 3, Math.sin(a) * r - 2], i * 3);
      phase[i] = rand();
    }, fireflyVert, fireflyFrag, { additive: true });
    this.group.add(this.fireflies);

    this.smoke = points(phone ? 18 : 36, (i, pos, phase) => {
      pos.set([(rand() - 0.5) * 0.5, 1.4, (rand() - 0.5) * 0.5], i * 3);
      phase[i] = i / (phone ? 18 : 36);
    }, smokeVert, smokeFrag);
    this.group.add(this.smoke);

    const petalTones = [[0.94, 0.62, 0.78], [0.98, 0.78, 0.86], [0.55, 0.78, 0.36], [0.92, 0.78, 0.36]];
    this.petals = points(phone ? 40 : 110, (i, pos, phase, col) => {
      const a = rand() * Math.PI * 2;
      const r = 3 + rand() * 20;
      pos.set([Math.cos(a) * r, 0, Math.sin(a) * r - 3], i * 3);
      phase[i] = rand();
      col.set(petalTones[Math.floor(rand() * petalTones.length)], i * 3);
    }, petalVert, petalFrag, { colors: true });
    this.group.add(this.petals);
  }

  /**
   * The dressing that makes the clearing a place: a paved way to the gate between braziers and
   * banners, rune stones glowing at the tree line, the camp's gear, and mist and embers in the air.
   */
  buildScenery(rand, phone) {
    const M = this.game.world.models;
    const g = this.group;
    const add = (geo, mat, x, y, z, ry = 0, parent = g) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.castShadow = this.shadows;
      m.receiveShadow = this.shadows;
      parent.add(m);
      return m;
    };

    // Light for faces: a warm key from the fire side and a cool rim from the moon behind.
    const key = lamp(0xffd8ac, 5.2, 30, 1.1);
    key.position.set(0.5, 3.1, 0);
    g.add(key);
    this.key = key;
    const rim = lamp(0x7fa8ff, 2.6, 60, 0.9);
    rim.position.set(-12, 11, -17);
    g.add(rim);

    // Braziers along the way.
    const brazier = buildBrazier(5);
    for (const [x, z] of [[-3.3, -10], [3.3, -10], [-5.4, -16.5], [5.4, -16.5]]) {
      const y = campHeight(x, z);
      const b = this.mesh(brazier, x, z, 0, 1, y);
      addFlame(b, 1.42, 0.95);
      this.lamps.push([x, y + 1.95, z, 1]);
      this.lightSpots.push({ x: this.origin.x + x, y: y + 2.3, z: this.origin.z + z, color: 0xff9440 });
    }

    // War banners on tall poles. The cloth hangs in hinged strips, so a wave runs down it.
    const wood = toonMaterial({ color: 0x3e2b1e });
    const gold = toonMaterial({ color: 0xd6a83a });
    const cloths = new Map();
    this.banners = [];
    for (const [x, z, hue] of [[-7.6, -13.5, 0x8e1f2a], [7.6, -13.5, 0x8e1f2a], [-10.5, -20, 0x1f3f8e], [10.5, -20, 0x1f3f8e]]) {
      const b = new THREE.Group();
      b.position.set(x, campHeight(x, z) - 0.2, z);
      g.add(b);
      add(new THREE.BoxGeometry(0.2, 7.2, 0.2), wood, 0, 3.6, 0, 0, b);
      add(new THREE.BoxGeometry(0.34, 0.5, 0.34), wood, 0, 0.25, 0, 0, b);
      add(new THREE.BoxGeometry(1.7, 0.16, 0.16), wood, 0, 6.8, 0.1, 0, b);
      add(new THREE.BoxGeometry(0.32, 0.32, 0.32), gold, 0, 7.3, 0, 0, b);
      for (const dx of [-0.85, 0.85]) add(new THREE.BoxGeometry(0.12, 0.26, 0.24), gold, dx, 6.8, 0.1, 0, b);
      if (!cloths.has(hue)) cloths.set(hue, [toonMaterial({ color: hue }), toonMaterial({ color: new THREE.Color(hue).multiplyScalar(0.72) })]);
      const [mat, matDk] = cloths.get(hue);
      const SEG = 6;
      const LEN = 3.3 / SEG;
      const segs = [];
      let parent = new THREE.Group();
      parent.position.set(0, 6.72, 0.2);
      b.add(parent);
      for (let i = 0; i < SEG; i++) {
        const seg = i ? new THREE.Group() : parent;
        if (i) {
          seg.position.y = -LEN;
          parent.add(seg);
        }
        add(new THREE.BoxGeometry(1.4, LEN + 0.02, 0.06), i % 2 ? matDk : mat, 0, -LEN / 2, 0, 0, seg);
        for (const dx of [-0.66, 0.66]) add(new THREE.BoxGeometry(0.08, LEN + 0.02, 0.08), gold, dx, -LEN / 2, 0, 0, seg);
        if (i === 0) add(new THREE.BoxGeometry(1.4, 0.14, 0.09), gold, 0, -0.1, 0, 0, seg);
        if (i === 2) {
          add(new THREE.BoxGeometry(0.62, 0.62, 0.09), gold, 0, -LEN, 0.01, 0, seg).rotation.z = Math.PI / 4;
          add(new THREE.BoxGeometry(0.3, 0.3, 0.11), mat, 0, -LEN, 0.02, 0, seg).rotation.z = Math.PI / 4;
        }
        if (i === SEG - 1) {
          add(new THREE.BoxGeometry(1.4, 0.14, 0.09), gold, 0, -LEN + 0.07, 0, 0, seg);
          for (const dx of [-0.47, 0, 0.47]) add(new THREE.BoxGeometry(0.46, 0.5, 0.06), mat, dx, -LEN - 0.2 - Math.abs(dx) * 0.4, 0, 0, seg);
        }
        segs.push(seg);
        parent = seg;
      }
      this.banners.push({ segs, phase: rand() * 6 });
    }

    // Rune stones at the tree line, their carvings alight.
    const runeStones = [buildRuneStone(1, 64), buildRuneStone(2, 78), buildRuneStone(3, 92)];
    for (const [x, z, k, lean] of [[-14.5, -5, 0, 0.08], [-12.2, -12.6, 1, -0.06], [12.8, -14, 1, 0.07], [15, -4.5, 0, -0.09], [-23.5, -11, 2, 0.04], [19, -18, 2, -0.05]]) {
      const s = this.mesh(runeStones[k], x, z, Math.atan2(-x, 4 - z), 1.05, campHeight(x, z) - 0.25);
      s.rotation.x = lean * 0.6;
      s.rotation.z = lean;
    }

    // The camp's gear, and the wood's own lights: glowing caps and crystal.
    const place = (m, x, z, r = 0, sc = 1.2) => m && this.mesh(m, x, z, r, sc);
    place(M.anvil, -8.4, -0.8, 0.6);
    place(M.chest, 8.5, -0.2, -0.7);
    place(M.cauldron, -5.4, 1.6, 0.3, 1.1);
    place(M.hay, -12.2, 1.2, 0.4);
    place(M.hay, -13.3, 2.3, 1.3, 1);
    place(M.well, 15.2, 2.2, 0.4);
    place(M.orcRack, 10.2, -5.2, -0.5, 1.1);
    place(M.scarecrow, -10.8, -5.2, 0.5);
    place(M.stumps?.[0], -7.4, 0.4, 0.4);
    place(M.stumps?.[1], 7.2, 0.9, 1.2);
    place(M.sign, 6.4, -7.6, -0.3);
    place(buildLogBench(1), -5.6, -1.2, 1.25, 1);
    place(buildLogBench(2), 5.7, -1.0, -1.2, 1);
    place(buildBedroll(1, 0x8e2f2a), -10.4, -7.2, 0.9, 1);
    place(buildBedroll(2, 0x2f5f8e), 11.4, -8.4, -0.8, 1);
    place(buildBedroll(3, 0x3f7a3a), 12.9, -6.6, -1.1, 1);
    for (let i = 0; i < 7; i++) place(M.fence?.[i % 3], -16.5 + i * 0.1, 4 + i * 1.9, Math.PI / 2 + 0.05, 1.15);
    for (let i = 0; i < (phone ? 2 : 4); i++) place(M.boulders?.[i % 2], (i % 2 ? 1 : -1) * (17 + rand() * 5), -8 - rand() * 12, rand() * 6, 1.2 + rand() * 0.8);
    const glowCount = phone ? 8 : 22;
    for (let i = 0; i < glowCount; i++) {
      const a = Math.PI * (1.05 + rand() * 0.9);
      const r = 9.5 + rand() * 11;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(x) < 6 && z < -7) continue;
      const crystal = rand() < 0.25;
      place(crystal ? M.crystals?.[Math.floor(rand() * 3)] : M.mushGlow?.[Math.floor(rand() * 2)], x, z, rand() * 6, crystal ? 0.9 + rand() * 0.6 : 0.8 + rand() * 0.5);
    }
    for (let i = 0; i < (phone ? 2 : 6); i++) {
      const a = Math.PI * (1.12 + (i / 5) * 0.76);
      place(M.giants?.[i % 2], Math.cos(a) * (33 + rand() * 4), Math.sin(a) * (30 + rand() * 4) - 3, rand() * 6, 1.1 + rand() * 0.4);
    }

    // Light standing round the lanterns and the braziers.
    this.halos = points(this.lamps.length, (i, pos, phase) => {
      const [x, y, z, big] = this.lamps[i];
      pos.set([x, y, z], i * 3);
      phase[i] = big * 0.5 + (i / this.lamps.length) * 0.49 + 0.005;
    }, haloVert, haloFrag, { additive: true });
    g.add(this.halos);

    // Mist lying in the trees, and embers climbing from the fire.
    this.mist = points(phone ? 24 : 60, (i, pos, phase) => {
      const a = Math.PI * (0.95 + rand() * 1.1);
      const r = 11 + rand() * 16;
      pos.set([Math.cos(a) * r, 0.5 + rand() * 1.4, Math.sin(a) * r], i * 3);
      phase[i] = rand();
    }, mistVert, mistFrag);
    g.add(this.mist);
    this.embers = points(phone ? 20 : 48, (i, pos, phase) => {
      pos.set([(rand() - 0.5) * 0.7, 1.0, (rand() - 0.5) * 0.7], i * 3);
      phase[i] = rand();
    }, emberVert, emberFrag, { additive: true });
    g.add(this.embers);
  }

  show() {
    this.build();
    this.group.visible = true;
  }

  hide() {
    this.group.visible = false;
    this.clear();
    this.ring && (this.ring.visible = false);
  }

  get active() {
    return this.group.visible;
  }

  clear() {
    for (const f of this.figures.values()) f.dispose();
    this.figures.clear();
    this.order = [];
    this.preview?.dispose();
    this.preview = null;
  }

  /** Fill the camp with one figure per character, in list order. */
  setLineup(entries, selectedId) {
    const keep = new Set(entries.map((e) => e.char.id));
    for (const [id, f] of this.figures) {
      if (!keep.has(id)) {
        f.dispose();
        this.figures.delete(id);
      }
    }
    this.preview?.dispose();
    this.preview = null;
    this.mode = 'lineup';
    this.order = entries.map((e) => e.char.id);
    const fresh = [];
    for (const e of entries) {
      let f = this.figures.get(e.char.id);
      if (!f) {
        // Every hunter is shown on the realistic hd body on every device: the same model the world draws them with.
        f = new CampFigure(e.char.id, e.char.look, e.info.armor, e.info.held, true, e.info.classId, this.shadows ? 0.3 : 0.62);
        this.group.add(f.obj);
        this.figures.set(e.char.id, f);
        fresh.push(f);
      } else {
        f.rebuild(e.char.look, e.info.armor, e.info.held, e.info.classId);
      }
      f.obj.visible = true;
    }
    this.layout();
    for (const f of fresh) {
      f.x = f.tx;
      f.z = f.tz;
      f.yaw = f.tyaw;
    }
    this.select(selectedId && this.figures.has(selectedId) ? selectedId : this.order[0] || null);
  }

  layout() {
    const n = this.order.length;
    const r = 6.4 + Math.max(0, n - 4) * 0.55;
    const step = SPACING / r;
    this.order.forEach((id, i) => {
      const f = this.figures.get(id);
      if (!f) return;
      const a = (i - (n - 1) / 2) * step;
      f.tx = Math.sin(a) * r;
      f.tz = -Math.cos(a) * r + 0.6;
      f.tyaw = Math.atan2(this.cam.x - f.tx, this.cam.z - f.tz);
    });
  }

  select(id) {
    this.selectedId = id;
    for (const [fid, f] of this.figures) {
      const on = fid === id;
      f.setDrawn(on);
      f.tscale = on ? 1.1 : 1;
      if (!on) f.spinV = 0;
    }
    this.layout();
    const sel = this.figures.get(id);
    if (sel) {
      sel.tz += 1.0;
      sel.spin = 0;
    }
  }

  spinSelected(dir) {
    const f = this.figures.get(this.selectedId);
    if (f) f.spinV = dir * 2.4;
  }

  nudgeSelected(rad) {
    const f = this.figures.get(this.selectedId);
    if (f) f.spin += rad;
  }

  /** Show one hunter large, for the creation screen. */
  setPreview(look, armor, held, kit = null) {
    for (const f of this.figures.values()) f.obj.visible = false;
    this.mode = 'create';
    this.createZoom = 1;
    if (!this.preview) {
      this.preview = new CampFigure('preview', look, armor, held, true, kit, this.shadows ? 0.3 : 0.62);
      this.group.add(this.preview.obj);
      this.preview.x = this.preview.tx = 0;
      this.preview.z = this.preview.tz = PREVIEW_Z;
      this.preview.tyaw = this.preview.yaw = 0;
      this.preview.tscale = 1.28;
      this.preview.scale = 1.28;
      this.preview.setDrawn(true);
    } else {
      this.preview.rebuild(look, armor, held, kit);
    }
    // A carried bow's limbs run fore and aft, so face-on it is a thin edge: turn a bow-carrying preview a little
    // toward its bow side so the whole bow reads. Every other weapon is shown straight on.
    this.preview.tyaw = previewYaw(this.preview.carry);
  }

  setCreateZoom(value) {
    this.createZoom = Math.max(0.72, Math.min(2.25, Number(value) || 1));
  }

  endPreview() {
    this.preview?.dispose();
    this.preview = null;
    this.mode = 'lineup';
    for (const f of this.figures.values()) f.obj.visible = true;
  }

  aspect() {
    return window.innerWidth / Math.max(1, window.innerHeight);
  }

  /** Screen position above or below a figure, or null when it is off screen. */
  screenAt(id, dy) {
    const f = id === 'preview' ? this.preview : this.figures.get(id);
    if (!f) return null;
    const p = this.origin;
    return this.game.screenOf(p.x + f.x, p.y + dy * f.scale, p.z + f.z, true);
  }

  pick(clientX, clientY) {
    const g = this.game;
    const rect = g.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
    g.ray.setFromCamera(v, g.camera);
    let best = null;
    let bestD = Infinity;
    for (const [id, f] of this.figures) {
      const hit = g.ray.intersectObject(f.obj, true)[0];
      if (hit && hit.distance < bestD) {
        bestD = hit.distance;
        best = id;
      }
    }
    return best;
  }

  /** Frame the lineup: every hunter on a wide screen, the chosen one and its neighbours on a narrow one. */
  placeCamera(dt) {
    const g = this.game;
    const c = this.cam;
    const asp = this.aspect();
    const tanV = Math.tan((g.camera.fov * Math.PI) / 360);
    const tanH = tanV * asp;
    let tx;
    let ty;
    let tz;
    let lx;
    let ly;
    let lz;
    if (this.mode === 'create') {
      // Stand the hunter in the middle of the screen space the panels leave open.
      const W = window.innerWidth;
      const H = Math.max(1, window.innerHeight);
      const f = this.frame || { l: 0, t: 0, r: W, b: H };
      const fw = Math.max(80, f.r - f.l);
      const fh = Math.max(80, f.b - f.t);
      const s = this.preview?.scale || 1.28;
      const body = 2.15 * s;
      const needH = ((body + 0.7) / 0.82) * (H / fh);
      const needW = ((1.7 * s) / 0.7) * (W / fw);
      const baseDist = Math.max(4.5, Math.min(18, Math.max(needH / (2 * tanV), needW / (2 * tanH))));
      const dist = Math.max(4.5, Math.min(36, baseDist * this.createZoom));
      const visH = 2 * tanV * dist;
      const visW = 2 * tanH * dist;
      const cx = (f.l + f.r) / 2;
      const cy = (f.t + f.b) / 2;
      lz = PREVIEW_Z;
      lx = -((cx - W / 2) / W) * visW;
      ly = body * 0.55 + ((cy - H / 2) / H) * visH;
      tx = lx;
      // Over the ground, however low the open space puts the hunter's middle.
      ty = Math.max(ly + 0.55, 1.4);
      tz = lz + dist;
    } else {
      const n = Math.max(1, this.order.length);
      const span = (n - 1) * SPACING * 0.92 + 3.6;
      const frame = this.lineupFrame;
      const narrow = !!frame || asp < 0.8;
      // Wide screens keep the right quarter for the list. A phone's list is wider than that: frame the
      // hunters in what it leaves, so neither the open list nor its folded tab covers a hunter or a name.
      const W = Math.max(1, window.innerWidth);
      const listFrac = this.listLeft > 0 ? Math.max(0.5, Math.min(1, this.listLeft / W - 0.03)) : 1;
      const usable = asp > 1.15 ? Math.min(0.74, listFrac) : 1;
      const H = Math.max(1, window.innerHeight);
      // On landscape phones the end nameplates need extra clearance at the screen and panel edges.
      const want = narrow ? Math.min(span, 5.8) : span + (this.listLeft && H < 600 ? 2.6 : 0);
      // Leave room above the tallest hunter for their plate and below the boots for the turn buttons.
      // At the near end of the arc the selection stands up to 1.65 units closer.
      const fit = frame ? 1.65 + (2.75 * H) / (2 * tanV * Math.max(56, frame.height - 100)) : 0;
      const dist = Math.max(7.4, fit, Math.min(want / (2 * tanH * usable), 30));
      const sel = this.figures.get(this.selectedId);
      const visible = 2 * tanH * dist;
      const free = Math.max(0, span - visible * usable) / 2;
      let focus = sel ? Math.max(-free, Math.min(free, sel.tx)) : 0;
      if (frame && sel) {
        // Keep the end hunters far enough from the edge for both turn buttons.
        const reach = Math.max(0, 0.5 - 92 / W) * visible;
        focus = Math.max(sel.tx - reach, Math.min(sel.tx + reach, focus));
      }
      const lift = frame ? 0.5 - (frame.top + frame.height * 0.44) / H : narrow ? 0.24 : H < 470 ? 0.14 : 0.06;
      const drop = lift * 2 * tanV * dist;
      lx = focus + (asp > 1.15 ? (0.51 - usable / 2) * visible : 0);
      ly = 1.45 - drop;
      lz = -5.2;
      tx = lx;
      ty = 2.3 + (narrow ? 1.2 : 0);
      tz = lz + dist;
    }
    this.sway += dt;
    tx += Math.sin(this.sway * 0.25) * 0.35;
    // A newly opened roster must not cover the previous framing while the camera catches up.
    const frame = this.mode === 'lineup' ? this.lineupFrame : null;
    const resized = frame && (frame.height !== this.lineupHeight || frame.top !== this.lineupTop);
    this.lineupHeight = frame?.height;
    this.lineupTop = frame?.top;
    const k = resized ? 1 : ease(4, dt || 1);
    c.x += (tx - c.x) * k;
    c.y += (ty - c.y) * k;
    c.z += (tz - c.z) * k;
    c.lx += (lx - c.lx) * k;
    c.ly += (ly - c.ly) * k;
    c.lz += (lz - c.lz) * k;
    const o = this.origin;
    g.camera.position.set(o.x + c.x, o.y + c.y, o.z + c.z);
    g.camera.lookAt(o.x + c.lx, o.y + c.ly, o.z + c.lz);
    g.camera.updateMatrixWorld();
    g.cam.look.set(o.x + c.lx, o.y + c.ly, o.z + c.lz);
  }

  pixelsPerMetre() {
    const g = this.game;
    const H = g?.renderer?.domElement?.height || 600;
    return H / (2 * Math.tan(((g?.camera?.fov || 50) * Math.PI) / 360));
  }

  update(dt, t) {
    if (!this.active) return;
    this.fireT += dt;
    if (this.fireLight) this.fireLight.intensity = 4.6 + Math.sin(this.fireT * 13) * 0.9 + Math.sin(this.fireT * 23) * 0.4;
    // Pixels one metre spans a metre away, so a spark keeps its size on every screen.
    const px = this.pixelsPerMetre();
    for (const pts of [this.fireflies, this.smoke, this.petals, this.mist, this.embers, this.spray, this.halos]) {
      if (!pts) continue;
      pts.material.uniforms.uTime.value = t;
      pts.material.uniforms.uScale.value = px;
    }
    for (const m of this.waterMats || []) m.uniforms.uTime.value = t;
    if (this.wind) this.wind.uWind.value = t;
    for (const tr of this.trees || []) {
      tr.g.rotation.z = Math.sin(t * 0.7 + tr.phase) * 0.013 * tr.amp;
      tr.g.rotation.x = Math.sin(t * 0.52 + tr.phase * 1.7) * 0.01 * tr.amp;
    }
    this.gate?.tick(t);
    for (const b of this.banners || []) {
      b.segs.forEach((seg, i) => {
        seg.rotation.x = Math.sin(t * 1.7 + b.phase - i * 0.8) * (0.05 + i * 0.022) + (i ? 0.015 : 0.06);
      });
      b.segs[0].rotation.z = Math.sin(t * 0.9 + b.phase * 1.7) * 0.04;
    }
    if (this.lanterns) {
      for (const l of this.lanterns) {
        l.pivot.rotation.z = Math.sin(t * 1.1 + l.phase) * 0.12;
        l.pivot.rotation.x = Math.sin(t * 0.8 + l.phase * 1.7) * 0.06;
      }
    }
    const camera = this.game?.camera || null;
    for (const [id, f] of this.figures) f.update(dt, t, id === this.selectedId, camera);
    if (this.preview) {
      // Beside a phone's sheet the hunter stands off to one side: turn them to face the camera there too.
      this.preview.tyaw = previewYaw(this.preview.carry) + Math.atan2(this.cam.x - this.preview.x, this.cam.z - this.preview.z);
      this.preview.update(dt, t, true, camera);
    }
    const sel = this.mode === 'lineup' ? this.figures.get(this.selectedId) : null;
    const front = sel || this.preview;
    this.ring.visible = !!front;
    if (front) {
      this.ring.position.set(front.x, 0, front.z);
      this.ring.scale.setScalar(front.scale);
      this.aura.time.value = t;
      this.aura.scale.value = px;
      this.aura.color.lerp(front.mark.material.uniforms.uColor.value, ease(6, dt));
      // The key light walks with whoever is chosen, so the eye finds them first.
      const k = ease(4, dt);
      this.key.position.x += (front.x + 0.9 - this.key.position.x) * k;
      this.key.position.z += (front.z + 3.4 - this.key.position.z) * k;
    }
  }
}
