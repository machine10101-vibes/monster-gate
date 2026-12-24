import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { QUAG, QUAGMAW_COOLDOWN, QUAGMAW_MIRE, QUAGMAW_RAGE, QUAGMAW_SKILLS, QUAGMAW_STATES, inQuagmawPool, pickQuagmawSkill, quagmawEruptAt, quagmawPools, quagmawSkillHits } from '../data/quagmaw.js';
import { QUAGMAW_DEN, inQuagmawDen } from '../data/quagmawDen.js';
import { QUAGMAW_VENTS_M } from './quagmawModel.js';
import { TAU, angDiff, ease3, stateClock } from './beastMove.js';
import { heldEvents, monsterDice, monsterEvents } from './monsterDice.js';
import { blaze, geyser, gust, later, scatter, shock, wave } from './impactFx.js';
import { soilOf } from './strikeFx.js';

/**
 * Quagmaw, the Mire Hydra, in the Drowned Fen. She keeps to the flooded cavern (QUAGMAW_DEN.ring), her three necks
 * never still, and strikes with attacks that hit everyone in their area at once (src/data/quagmaw.js): the three
 * heads snapping in turn across the water ahead of her (bite), the toad head lobbing toxic bog onto three marked
 * spots that linger as burning pools (spit), all three necks swung round her like a scythe through reeds (sweep),
 * a dive into the mire and a surge up under the hunter (submerge) and the eel head's breath of glowing marsh gas
 * that chokes and slows (gas). Below half health a head she has lost tears back out of its neck, the gas in her
 * vents catches fire, all three heads bite at once, and she can set every vent on her alight in a ring of
 * marsh-fire (ignite).
 *
 * Solo, `quagmawThink` runs her and hurts the hunter. On World 1 the server runs her and hurts every hunter in the
 * area; the client only shows the windups and the strikes (`quagmawState`).
 */
const TOXIC = 0x9cff3a;
const WISP = [QUAG.wisp, QUAG.wispHi, QUAG.wispLo, 0xffffff];
const FLAME = [QUAG.flame, QUAG.flameHi, QUAG.flameLo, 0xfff4c0];
const SPIT = [QUAG.toxic, QUAG.toxicHi, QUAG.toxicLo, QUAG.muckHi];
const MUD = [QUAG.peat, QUAG.peatMid, QUAG.muckHi, QUAG.moss];
const SPLASH = [0x2a3a2a, 0x46604a, 0x8aa890, QUAG.wispLo];
const ORDER = ['gator', 'toad', 'eel'];

export const FX = {
  spark: [QUAG.toxicHi, QUAG.wispHi, 0xffffff],
  burst: [QUAG.hide, QUAG.peat, QUAG.moss],
  death: [QUAG.hide, QUAG.peat, QUAG.moss, QUAG.reed, QUAG.wisp],
  tele: TOXIC,
  accel: 6,
  accelFn: (m) => (m.state === 'submerge' ? 40 : 6),
  knock: 0,
  stun: 0,
  plateY: 9.5,
  deathDur: 3.8,
  heavy: true,
  rage: 0.5,
  rageText: 'The Mire Hydra’s vents catch fire!',
  slowmo: true,
  lift: 0,
};

export const busy = (m) => QUAGMAW_STATES.has(m.state);
export const holdsWarn = (m) => QUAGMAW_STATES.has(m.state) && m.state.endsWith('wind');

const rand = ([a, b]) => a + Math.random() * (b - a);
const raging = (m) => m.enraged || m.hp < m.maxHp / 2;
const safe = (fn) => {
  try {
    fn();
  } catch { /* node tests stub fx */ }
};

/** The ground she keeps to: the cavern's ring in the fen, or a ring round her post anywhere else. */
function ringOf(m) {
  const home = m.home || { x: m.x, z: m.z };
  return inQuagmawDen(home.x, home.z) ? QUAGMAW_DEN.ring : { x: home.x, z: home.z, r: QUAGMAW_DEN.ring.r };
}

// --------------------------------------------------------------------------------------------- decals

/** Where her ground markings and pools are drawn: the fen's own group (hidden with it), or the scene. */
const decalParent = (g) => g.world?.quagmawDen?.group || g.fx?.scene || null;

/** The gas cone's ground marking: a fan that fills from her toward its edge as the breath comes. */
function coneMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    uniforms: { uProg: { value: 0 }, uA: { value: 0 }, uHalf: { value: QUAGMAW_SKILLS.gas.a }, uCol: { value: new THREE.Color(TOXIC) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uProg; uniform float uA; uniform float uHalf; uniform vec3 uCol; varying vec2 vP;
      void main(){
        float r = length(vP);
        float ang = abs(atan(vP.x, vP.y));
        float edge = max(smoothstep(0.9, 0.96, r), smoothstep(uHalf - 0.06, uHalf - 0.015, ang));
        float fill = step(r, uProg) * 0.3;
        gl_FragColor = vec4(uCol, max(edge * 0.9, fill) * uA);
      }`,
  });
}

/** A lingering pool of toxic bog: acid green, bubbling, its edge eaten ragged, fading as it soaks away. */
function poolMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uTime: { value: 0 }, uA: { value: 0 }, uFire: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uA; uniform float uFire; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float rag = 0.86 + n(vec2(ang * 2.5, 3.0)) * 0.14;
        if (r > rag) discard;
        float bub = n(p * 5.0 + vec2(uTime * 0.6, -uTime * 0.4));
        float spot = smoothstep(0.72, 0.8, n(p * 7.0 - vec2(0.0, uTime * 0.9)));
        vec3 col = mix(vec3(0.16, 0.3, 0.05), vec3(0.55, 0.85, 0.2), bub);
        col = mix(col, vec3(0.85, 1.0, 0.55), spot);
        col = mix(col, vec3(1.0, 0.55, 0.12), uFire * bub);
        float rim = smoothstep(rag - 0.12, rag, r);
        gl_FragColor = vec4(col + rim * 0.25, (0.62 + rim * 0.3) * uA);
      }`,
  });
}

/** Her decals, made on first use: the cone, six pools, three gobbets in flight. */
function decals(m) {
  if (m.qd) return m.qd;
  const g = m.game;
  const parent = decalParent(g);
  if (!parent) return null;
  const s = QUAGMAW_SKILLS.gas;
  const cgeo = new THREE.CircleGeometry(1, 28, -Math.PI / 2 - s.a, s.a * 2);
  cgeo.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(cgeo, coneMaterial());
  cone.visible = false;
  cone.renderOrder = 5;
  parent.add(cone);
  const pgeo = new THREE.PlaneGeometry(QUAGMAW_MIRE.r * 2, QUAGMAW_MIRE.r * 2);
  pgeo.rotateX(-Math.PI / 2);
  const pools = [];
  for (let i = 0; i < 6; i++) {
    const mesh = new THREE.Mesh(pgeo, poolMaterial());
    mesh.visible = false;
    mesh.renderOrder = 4;
    parent.add(mesh);
    pools.push({ mesh, x: 0, z: 0, until: 0, age: 0 });
  }
  const globGeo = new THREE.IcosahedronGeometry(0.55, 0);
  const globMat = new THREE.MeshBasicMaterial({ color: QUAG.toxic });
  const globs = [0, 1, 2].map(() => {
    const mesh = new THREE.Mesh(globGeo, globMat);
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, from: null, to: null, t: 0, dur: 1 };
  });
  m.qd = { cone, pools, globs, slots: [], clock: 0 };
  return m.qd;
}

/** Hides every marking and pool (death, despawn). */
function clearDecals(m) {
  const d = m.qd;
  if (!d) return;
  d.cone.visible = false;
  for (const p of d.pools) {
    p.mesh.visible = false;
    p.until = 0;
  }
  for (const b of d.globs) b.mesh.visible = false;
  clearSlots(m);
}

/** Off this screen with its pools still out (the hunter went far away): they are hers, so they go with her. */
export function gone(m) {
  if (!m.qd) return;
  clearDecals(m);
  for (const mesh of [m.qd.cone, ...m.qd.pools.map((p) => p.mesh), ...m.qd.globs.map((b) => b.mesh)]) mesh.parent?.remove(mesh);
  m.qd = null;
}

function clearSlots(m) {
  const d = m.qd;
  if (!d) return;
  for (const s of d.slots) safe(() => m.game.fx.cancelTelegraph(s));
  d.slots = [];
}

/** Lays the three toxic pools where the gobbets landed. */
function layPools(m, spots) {
  const d = decals(m);
  if (!d) return;
  const g = m.game;
  const now = d.clock;
  for (const p of spots) {
    const slot = d.pools.reduce((a, b) => (b.until < a.until ? b : a));
    slot.x = p.x;
    slot.z = p.z;
    slot.until = now + QUAGMAW_MIRE.life;
    slot.age = 0;
    slot._emitters = null;
    const y = safeHeight(g, p.x, p.z);
    slot.mesh.position.set(p.x, y + 0.24, p.z);
    slot.mesh.visible = true;
  }
  m.mirePools = d.pools.filter((p) => p.until > now).map((p) => ({ x: p.x, z: p.z }));
}

function safeHeight(g, x, z) {
  try {
    const y = g.world.heightAt(x, z);
    const den = g.world?.quagmawDen;
    // Over the fen's black water, on its surface.
    return den?.contains?.(x, z) ? Math.max(y, QUAGMAW_DEN.water) : y;
  } catch {
    return 0;
  }
}

// ------------------------------------------------------------------------------------------- positions

const tmp = new THREE.Vector3();
/** World position of a head's mouth (kind: gator, toad, eel), from the posed model. */
function mouthOf(m, kind) {
  const n = m.model?.parts?.necks?.find((k) => k.kind === kind);
  if (!n) return { x: m.x, y: m.y + 7, z: m.z };
  try {
    n.head.updateWorldMatrix(true, false);
    const reach = kind === 'gator' ? 22 : kind === 'toad' ? 12 : 18;
    n.head.localToWorld(tmp.set(0, -0.1, reach * 0.05));
    return { x: tmp.x, y: tmp.y, z: tmp.z };
  } catch {
    return { x: m.x, y: m.y + 7, z: m.z };
  }
}

/** World position of vent i, from her root (no neck motion to follow). */
function ventAt(m, i, rootY = 0) {
  const [lx, ly, lz] = QUAGMAW_VENTS_M[i];
  const s = (m.baseScale || 2) / 2;
  const c = Math.cos(m.yaw);
  const sn = Math.sin(m.yaw);
  return { x: m.x + (lx * c + lz * sn) * s, y: m.y + (ly + rootY) * s, z: m.z + (-lx * sn + lz * c) * s, side: Math.sign(lx), lx, lz };
}

// -------------------------------------------------------------------------------------------- telegraphs

/** The ground marking for an attack's windup. */
function telegraph(m, skill, dur) {
  const s = QUAGMAW_SKILLS[skill];
  if (!s) return;
  const g = m.game;
  m.windAt = { x: m.x, z: m.z };
  m.spat = false;
  clearSlots(m);
  if (s.shape === 'erupt') {
    const at = quagmawEruptAt(m.x, m.z, m.yaw, ringOf(m));
    m.eruptTo = at;
    const d = decals(m);
    safe(() => d?.slots.push(g.fx.telegraph(at.x, safeHeight(g, at.x, at.z), at.z, 0, 'circle', s.r, s.r, TOXIC, dur)));
  } else if (s.shape === 'pools') {
    m.spitTo = quagmawPools(m.x, m.z, m.yaw);
    const d = decals(m);
    for (const p of m.spitTo) safe(() => d?.slots.push(g.fx.telegraph(p.x, safeHeight(g, p.x, p.z), p.z, 0, 'circle', s.r, s.r, TOXIC, dur)));
  } else if (s.shape === 'cone') {
    const d = decals(m);
    if (d) {
      d.cone.position.set(m.x, safeHeight(g, m.x, m.z) + 0.12, m.z);
      d.cone.rotation.set(0, m.yaw, 0);
      d.cone.scale.set(s.l, 1, s.l);
      d.cone.visible = true;
      d.coneT = 0;
      d.coneDur = dur;
    }
  } else if (s.shape === 'circle') m.warn('circle', s.r, s.r, dur, true);
  else m.warn('line', s.w, s.l, dur);
}

// ------------------------------------------------------------------------------------------------ strikes

/** One head's snap: jaws slam shut on the water ahead with a spray of spit and splinters. */
function snap(m, kind, k) {
  const g = m.game;
  const at = mouthOf(m, kind);
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  const gy = safeHeight(g, at.x, at.z);
  geyser(g, at.x, gy, at.z, 1.3, { color: kind === 'eel' ? QUAG.wispLo : kind === 'toad' ? QUAG.toxicLo : 0x46604a, foam: kind === 'eel' ? QUAG.wispHi : kind === 'toad' ? QUAG.toxicHi : 0xa8c0a8, tall: 0.55 });
  g.vfx.sparks(at.x, Math.max(gy + 0.6, at.y - 1), at.z, kind === 'eel' ? WISP : kind === 'toad' ? SPIT : [QUAG.toothHi, QUAG.tooth, 0xffffff], 8, 5, 0.08, 0.3);
  scatter(g, at.x, gy + 0.3, at.z, SPLASH, 8, 3.5, 0.12, 0.5, 8, 2.2);
  g.audio.tone(kind === 'gator' ? 120 : kind === 'toad' ? 170 : 230, 0.12, 'square', 0.1, -80);
}

/** A ring of water and torn reeds thrown up round her by the sweep. */
function sweepFx(m) {
  const R = monsterDice(m, 'sweep');
  const g = m.game;
  const s = QUAGMAW_SKILLS.sweep;
  const y = safeHeight(g, m.x, m.z);
  // The tail drives a wall of bog water round with it.
  for (const half of [0, Math.PI]) gust(g, m.x, y, m.z, m.yaw + half, s.r * 1.15, soilOf(m.type), { wide: Math.PI / 2, flip: 1, secs: 0.24 });
  for (let i = 0; i < 9; i++) {
    const a = m.yaw + (i / 9) * TAU;
    later(g, (i / 9) * 0.26, () => g.vfx.plume(m.x + Math.sin(a) * s.r * 0.75, y + 0.3, m.z + Math.cos(a) * s.r * 0.75, { color: [0x46604a, 0x6a8468, 0x9ab49a], count: 4, spread: 0.8, out: 1, up: 3.6, size: 0.95, life: 0.75, grow: 1.7, alpha: 0.6, lift: -3.4, drag: 1.2, dir: { x: Math.sin(a) * 4, z: Math.cos(a) * 4 } }));
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const x = m.x + Math.cos(a) * s.r * 0.8;
    const z = m.z + Math.sin(a) * s.r * 0.8;
    g.fx.emit(x, y + 0.3, z, Math.cos(a) * 4, 4 + R() * 3, Math.sin(a) * 4, SPLASH[i % 4], 0.16, 0.7, 9);
  }
  g.audio.tone(90, 0.5, 'sawtooth', 0.14, 40);
}

/** Where she comes up: a geyser of black water, peat and reeds, a shockwave and a ring of wisp-light. */
function eruptFx(m) {
  const g = m.game;
  const s = QUAGMAW_SKILLS.submerge;
  const at = m.eruptTo || { x: m.x, z: m.z };
  const y = safeHeight(g, at.x, at.z);
  geyser(g, at.x, y, at.z, s.r * 0.75, { color: 0x3a4a34, foam: 0x9ab49a, tall: 1.4 });
  for (let k = 0; k < 6; k++) wave(g, at.x, y, at.z, (k / 6) * TAU, 1.4, s.r, { w: 2.6, color: 0x46604a, foam: 0xa8c0a8, secs: 0.16, tall: 0.75 });
  g.vfx.ring(at.x, y + 0.15, at.z, { color: TOXIC, r0: 0.6, r1: s.r * 1.05, life: 0.55, thick: 0.3, gain: 0.85 });
  scatter(g, at.x, y + 0.4, at.z, [...SPLASH, ...MUD], 44, 8, 0.18, 1, 8, 6);
  g.vfx.flash(at.x, y + 2, at.z, QUAG.wisp, 4, 0.25);
  g.audio.tone(50, 0.8, 'sawtooth', 0.2, -20);
  const P = g.player?.pos;
  if (P && Math.hypot(P.x - at.x, P.z - at.z) < 30) g.shake(0.65);
}

/** What the attack looks and sounds like as it lands. */
function strikeFx(m, skill) {
  const R = monsterDice(m, 'strike');
  const g = m.game;
  const s = QUAGMAW_SKILLS[skill];
  if (!g || !s) return;
  safe(() => {
    const y = safeHeight(g, m.x, m.z);
    if (skill === 'bite') {
      m.snaps = 0;
    } else if (skill === 'spit') {
      const spots = m.spitTo || quagmawPools(m.windAt?.x ?? m.x, m.windAt?.z ?? m.z, m.yaw);
      for (const p of spots) {
        const py = safeHeight(g, p.x, p.z);
        scatter(g, p.x, py + 0.3, p.z, SPIT, 16, 5, 0.14, 0.7, 8, 3);
        g.vfx.ring(p.x, py + 0.15, p.z, { color: TOXIC, r0: 0.3, r1: s.r, life: 0.4, thick: 0.24, gain: 0.8 });
      }
      layPools(m, spots);
      g.audio.tone(140, 0.35, 'square', 0.1, -60);
    } else if (skill === 'sweep') {
      sweepFx(m);
    } else if (skill === 'submerge') {
      m.erupted = false;
    } else if (skill === 'gas') {
      m.gasT = 0;
      const at = mouthOf(m, 'eel');
      // The breath itself: marsh gas rolling out over the cone, thick at the mouth and spreading as it goes.
      const fx = Math.sin(m.yaw);
      const fz = Math.cos(m.yaw);
      for (let k = 0; k < 6; k++) {
        const d = 2.5 + k * 1.7;
        later(g, 0.05 + k * 0.11, () => g.vfx.plume(m.x + fx * d, y + 1.1, m.z + fz * d, { color: [QUAG.wispLo, QUAG.toxicLo, 0x9ab86a, 0xc8d8a0], count: 8, spread: d * 0.42, out: 0.6, up: 0.5, size: 1.1 + k * 0.14, life: 1.7, grow: 2, alpha: 0.5, lift: 0.35, drag: 1.1, stagger: 0.15, dir: { x: fx * 5, z: fz * 5 } }));
      }
      g.vfx.glow(at.x, at.y, at.z, QUAG.wispHi, 3, 0.4, { grow: 1 });
      g.audio.tone(200, 0.9, 'triangle', 0.1, -120);
    } else if (skill === 'ignite') {
      for (const [rad, n] of [[3, 10], [6.5, 18], [s.r - 0.6, 28]]) {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + rad;
          const x = m.x + Math.cos(a) * rad;
          const z = m.z + Math.sin(a) * rad;
          g.fx.emit(x, safeHeight(g, x, z) + 0.2, z, Math.cos(a) * 1.5, 5 + R() * 4, Math.sin(a) * 1.5, FLAME[i % 4], 0.22, 0.7 + R() * 0.3, -2);
        }
      }
      for (const [rad, n] of [[3.2, 6], [6.2, 10], [s.r - 0.8, 14]]) later(g, rad * 0.022, () => blaze(g, m.x, y, m.z, rad, [QUAG.flameHi, QUAG.flame], { n, turn: rad, tall: 1.15, size: 1.25 }));
      g.vfx.ring(m.x, y + 0.2, m.z, { color: QUAG.flame, r0: 0.8, r1: s.r * 1.05, life: 0.5, thick: 0.24, gain: 0.6 });
      g.vfx.flash(m.x, y + 4, m.z, QUAG.flameHi, 6, 0.35);
      for (let i = 0; i < QUAGMAW_VENTS_M.length; i++) {
        const v = ventAt(m, i);
        scatter(g, v.x, v.y, v.z, FLAME, 8, 5, 0.16, 0.7, -3, 4);
      }
      g.audio.tone(55, 1, 'sawtooth', 0.2, 60);
    }
    const P = g.player?.pos;
    if (P && Math.hypot(P.x - m.x, P.z - m.z) < 30) g.shake(skill === 'ignite' ? 0.7 : skill === 'sweep' ? 0.4 : skill === 'spit' ? 0.25 : 0.15);
  });
}

/** Marsh gas and toxic bog leave a hunter choking and slow. */
function choke(P, s, text = 'Choking on marsh gas') {
  if (!s.slow || P.dead) return;
  try {
    if (!(P.chillT > 0)) P.game.hud.floatText(...P.game.screenOf(P.pos.x, P.pos.y + 2.3, P.pos.z), text, 'gold');
  } catch { /* node tests stub the hud */ }
  P.chillT = Math.max(P.chillT || 0, s.slow);
}

/** The local hunter is thrown back (and choked) by an attack the World 1 server landed. */
function shove(m, skill) {
  const P = m.game?.player;
  const s = QUAGMAW_SKILLS[skill];
  if (!P || P.dead || !s || !P.knock) return;
  // Judged from where she stood as she wound up (the server may already have carried her forward).
  const x = m.windAt?.x ?? m.x;
  const z = m.windAt?.z ?? m.z;
  if (!quagmawSkillHits(skill, x, z, m.yaw, P.pos.x, P.pos.z, 0.4, ringOf(m))) return;
  const at = s.shape === 'erupt' ? m.eruptTo || quagmawEruptAt(x, z, m.yaw, ringOf(m)) : s.shape === 'pools' ? nearest(m.spitTo || quagmawPools(x, z, m.yaw), P.pos) : { x, z };
  const dx = P.pos.x - at.x;
  const dz = P.pos.z - at.z;
  const d = Math.hypot(dx, dz) || 1;
  const k = s.knock * 0.6;
  if (s.shape === 'line' || s.shape === 'cone') P.knock.set(Math.sin(m.yaw) * k, 0, Math.cos(m.yaw) * k);
  else P.knock.set((dx / d) * k, 0, (dz / d) * k);
  choke(P, s, skill === 'spit' ? 'Burned by bog venom' : undefined);
}

const nearest = (list, p) => list.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));

/**
 * A World 1 state change from the server: mark the windup on the ground, or show the strike landing and push the
 * hunter back if they were in it.
 */
export function quagmawState(m, state) {
  const skill = state.endsWith('wind') ? state.slice(0, -4) : null;
  if (skill && QUAGMAW_SKILLS[skill]) {
    m.atk = skill;
    const rage = raging(m) ? QUAGMAW_RAGE : 1;
    telegraph(m, skill, QUAGMAW_SKILLS[skill].wind / rage);
  } else if (QUAGMAW_SKILLS[state]) {
    m.atk = state;
    m.clearWarn();
    clearSlots(m);
    m.kick = 1;
    strikeFx(m, state);
    shove(m, state);
  } else clearSlots(m);
}

// ------------------------------------------------------------------------------------------------ the brain

/** The solo brain. Returns the move this frame, like the other brains. */
export function quagmawThink(m, dt, { g, P, dist, sees, toP }) {
  let mvx = 0;
  let mvz = 0;
  const rage = m.enraged ? QUAGMAW_RAGE : 1;
  const R = ringOf(m);
  const home = m.home || R;
  m.skillCd = (m.skillCd ?? 1.4) - dt;

  const toward = (tx, tz, speed, stop) => {
    const ddx = tx - m.x;
    const ddz = tz - m.z;
    const d = Math.hypot(ddx, ddz);
    if (d <= stop) return;
    m.yaw += angDiff(m.yaw, Math.atan2(ddx, ddz)) * Math.min(1, dt * 2.6);
    const k = clamp(1 - Math.abs(angDiff(m.yaw, Math.atan2(ddx, ddz))) / 1.2, 0, 1);
    mvx = Math.sin(m.yaw) * speed * k;
    mvz = Math.cos(m.yaw) * speed * k;
  };
  const huntIn = Math.hypot(P.pos.x - R.x, P.pos.z - R.z) < R.r + 4;
  const st = m.state;

  // Her pools burn a hunter standing in them, a little every second.
  if (m.mirePools?.length && !P.dead && inQuagmawPool(m.mirePools, P.pos.x, P.pos.z)) {
    m.mireCd = (m.mireCd ?? 0) - dt;
    if (m.mireCd <= 0) {
      m.mireCd = QUAGMAW_MIRE.tick;
      if (P.hurt(QUAGMAW_MIRE.dmg, P.pos.x, P.pos.z, 0)) choke(P, { slow: QUAGMAW_MIRE.slow }, 'Burned by bog venom');
    }
  } else m.mireCd = 0;

  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.state = 'chase';
      g.audio.tone(110, 0.9, 'sawtooth', 0.12, -40);
      g.shake(0.25);
    } else {
      m.wanderT = (m.wanderT ?? 0) - dt;
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 4 + Math.random() * 4;
        const a = Math.random() * TAU;
        m.target = { x: home.x + Math.cos(a) * 3, z: home.z + Math.sin(a) * 3 };
      }
      toward(m.target.x, m.target.z, m.def.speed * 0.35, 0.9);
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.4) m.state = 'idle';
    m.yaw += angDiff(m.yaw, toP) * Math.min(1, dt * 3);
    const facing = Math.abs(angDiff(m.yaw, toP)) < 0.5;
    const skill = m.skillCd <= 0 && facing && huntIn ? pickQuagmawSkill(dist, Math.random(), m.lastSkill, !!m.enraged) : null;
    if (skill) {
      m.state = `${skill}wind`;
      m.atk = skill;
      m.lastSkill = skill;
      m.t = 0;
      m.yaw = toP;
      telegraph(m, skill, QUAGMAW_SKILLS[skill].wind / rage);
      g.audio.tone(skill === 'ignite' ? 70 : skill === 'submerge' ? 60 : skill === 'gas' ? 260 : 150, 0.45, 'triangle', 0.08, -50);
    } else if (huntIn) {
      toward(P.pos.x, P.pos.z, m.def.speed * (m.enraged ? 1.25 : 1), 5);
    } else {
      toward(home.x, home.z, m.def.speed * 0.7, 1);
    }
  } else if (st.endsWith('wind') && QUAGMAW_SKILLS[st.slice(0, -4)]) {
    const skill = st.slice(0, -4);
    const s = QUAGMAW_SKILLS[skill];
    if (m.t > s.wind / rage) {
      m.state = skill;
      m.t = 0;
      m.kick = 1;
      m.clearWarn();
      clearSlots(m);
      m.lungeTo = skill === 'submerge' ? m.eruptTo || quagmawEruptAt(m.x, m.z, m.yaw, R) : null;
      strikeFx(m, skill);
      if (quagmawSkillHits(skill, m.x, m.z, m.yaw, P.pos.x, P.pos.z, 0.4, R)) {
        // The surge and the spit throw a hunter out from where they land; the bite and the breath down their line.
        const at = skill === 'submerge' ? m.lungeTo : s.shape === 'pools' ? nearest(m.spitTo || quagmawPools(m.x, m.z, m.yaw), P.pos) : null;
        const back = s.shape === 'line' || s.shape === 'cone' ? 3 : 0;
        const fx = at ? at.x : m.x - Math.sin(m.yaw) * back;
        const fz = at ? at.z : m.z - Math.cos(m.yaw) * back;
        if (P.hurt(s.dmg, fx, fz, s.knock)) choke(P, s, skill === 'spit' ? 'Burned by bog venom' : undefined);
      }
    }
  } else if (QUAGMAW_SKILLS[st]) {
    const s = QUAGMAW_SKILLS[st];
    // Under the mire she swims to where she comes up (never out of the ring: the spot was worked out inside it).
    if (m.lungeTo && m.t < s.strike * 0.3) {
      mvx = (m.lungeTo.x - m.x) * 14;
      mvz = (m.lungeTo.z - m.z) * 14;
    }
    if (m.t > s.strike) {
      m.state = 'recover';
      m.t = 0;
      m.lungeTo = null;
      m.skillCd = rand(m.enraged ? QUAGMAW_COOLDOWN.enraged : QUAGMAW_COOLDOWN.calm);
    }
  } else if (st === 'recover') {
    if (m.t > 0.5 / rage) m.state = 'chase';
  } else {
    m.state = 'chase';
  }
  // Keep inside the cavern's ring: a step that would leave it is not taken (a step back toward it always is).
  const nd = Math.hypot(m.x + mvx * dt - R.x, m.z + mvz * dt - R.z);
  if (nd > R.r - 2 && nd > Math.hypot(m.x - R.x, m.z - R.z)) {
    mvx = 0;
    mvz = 0;
  }
  return [mvx, mvz];
}

export const think = quagmawThink;

// ------------------------------------------------------------------------------------------------ poses

const approach = (o, key, v, k) => {
  o[key] += (v - o[key]) * k;
};

/** Per-neck character for the idle sway: each neck keeps its own rhythm. */
const SWAY = {
  gator: { f: 0.9, ph: 0, amp: 1 },
  toad: { f: 1.25, ph: 2.1, amp: 0.8 },
  eel: { f: 1.6, ph: 4.2, amp: 1.25 },
};

/** Ticks the decals: the gas cone's fill, the gobbets in flight, the pools bubbling and fading. */
function tickDecals(m, dt, enraged) {
  const d = m.qd;
  if (!d) return;
  d.clock += dt;
  const g = m.game;
  if (d.cone.visible) {
    d.coneT += dt;
    const u = d.cone.material.uniforms;
    const k = clamp(d.coneT / (d.coneDur || 1), 0, 1);
    u.uProg.value = k;
    const gas = m.state === 'gas';
    u.uA.value = gas ? clamp(1 - (m._bt || 0) / QUAGMAW_SKILLS.gas.strike, 0, 1) : Math.min(1, d.coneT * 6);
    if (!gas && m.state !== 'gaswind') d.cone.visible = false;
  }
  for (const [gi, b] of d.globs.entries()) {
    const drips = heldEvents(m, b, `glob${gi}`, 40, b.mesh.visible);
    if (!b.mesh.visible) continue;
    b.t += dt;
    const k = clamp(b.t / b.dur, 0, 1);
    const x = b.from.x + (b.to.x - b.from.x) * k;
    const z = b.from.z + (b.to.z - b.from.z) * k;
    const y = b.from.y + (b.to.y - b.from.y) * k + Math.sin(k * Math.PI) * 5;
    b.mesh.position.set(x, y, z);
    b.mesh.rotation.set(b.t * 7, b.t * 5, 0);
    for (const { R } of drips) safe(() => g.fx.emit(x, y, z, 0, -0.5, 0, SPIT[(R() * 4) | 0], 0.14, 0.5, 2));
    if (k >= 1) b.mesh.visible = false;
  }
  const live = [];
  for (const p of d.pools) {
    if (!p.mesh.visible) continue;
    p.age += dt;
    const left = p.until - d.clock;
    const u = p.mesh.material.uniforms;
    u.uTime.value += dt;
    u.uA.value = clamp(Math.min(p.age * 4, left / 1.2), 0, 1);
    u.uFire.value += ((enraged ? 1 : 0) - u.uFire.value) * Math.min(1, dt * 3);
    if (left <= 0) {
      p.mesh.visible = false;
      continue;
    }
    live.push({ x: p.x, z: p.z });
    // Each pool bubbles on World 1's clock, its dice fixed by where it lies: the same bubbles on every screen.
    for (const { R } of heldEvents(m, p, `pool${Math.round(p.x * 2)}:${Math.round(p.z * 2)}`, 5)) {
      const a = R() * TAU;
      const r = R() * QUAGMAW_MIRE.r * 0.8;
      safe(() => g.fx.emit(p.x + Math.cos(a) * r, p.mesh.position.y, p.z + Math.sin(a) * r, 0, 1.2 + R(), 0, enraged && R() < 0.5 ? FLAME[(R() * 4) | 0] : SPIT[(R() * 4) | 0], 0.12, 0.6, -0.5));
    }
  }
  m.mirePools = live;
  // The pools slow the local hunter while they stand in them (the World 1 server does the burning).
  const P = g?.player;
  if (P && !P.dead && live.length && inQuagmawPool(live, P.pos.x, P.pos.z)) P.chillT = Math.max(P.chillT || 0, 0.4);
}

/** Throws the toad head's three gobbets toward the marked spots, to land as the strike does. */
function lob(m, flight) {
  const d = decals(m);
  if (!d) return;
  const g = m.game;
  const from = mouthOf(m, 'toad');
  const spots = m.spitTo || quagmawPools(m.x, m.z, m.yaw);
  spots.forEach((p, i) => {
    const b = d.globs[i];
    b.from = from;
    b.to = { x: p.x, y: safeHeight(g, p.x, p.z) + 0.3, z: p.z };
    b.t = -i * 0.06;
    b.dur = Math.max(0.2, flight - i * 0.06);
    b.mesh.visible = true;
    b.mesh.position.set(from.x, from.y, from.z);
  });
  safe(() => {
    scatter(g, from.x, from.y, from.z, SPIT, 14, 4, 0.12, 0.5, 6, 1);
    g.audio.tone(260, 0.2, 'square', 0.08, -160);
  });
}

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const t = ctx.t || 0;
  const bt = stateClock(m, dt);
  const g = m.game;
  const wind = QUAGMAW_STATES.has(st) && st.endsWith('wind') ? st.slice(0, -4) : null;
  const hit = !wind && QUAGMAW_SKILLS[st] ? st : null;
  const enraged = raging(m);
  const rage = enraged ? QUAGMAW_RAGE : 1;
  const windDur = wind ? QUAGMAW_SKILLS[wind].wind / rage : 1;
  const wk = wind ? clamp(bt / windDur, 0, 1) : 0;
  const sk = hit ? clamp(bt / QUAGMAW_SKILLS[hit].strike, 0, 1) : 0;
  const we = ease3(wk);
  const scale = m.baseScale || 1;
  const spd = (ctx.spd || 0) / scale;
  const walk = hit || wind ? 0 : clamp(spd / 0.5, 0, 1);
  m.step = (m.step || 0) + dt * (1.1 + clamp(spd, 0, 3) * 3.2);
  const k = Math.min(1, dt * 6);
  const kf = Math.min(1, dt * 22);
  if (g) safe(() => decals(m));
  if (!wind && !hit && m.qd?.slots.length) clearSlots(m);

  // A heavy beast settling in the mire: she breathes slow and deep, rolling a little with each step.
  const breathe = Math.sin(t * 1.1) * 0.05;
  let rootY = breathe + Math.abs(Math.sin(m.step)) * 0.06 * walk;
  let rootX = 0;
  let bodyX = Math.sin(t * 1.1 + 0.6) * 0.012;
  let bodyY = 0;
  let crouch = 0;
  let fast = k;
  const look = ctx.lookSm || 0;
  // Each neck: total forward pitch (spread down its segments), turn at the base, sideways lean, head pitch, jaw.
  const N = {
    gator: { ax: 0, ay: look * 0.35, az: 0, hx: 0, jaw: 0, fast: false },
    toad: { ax: 0, ay: look * 0.35, az: 0, hx: 0, jaw: 0, fast: false },
    eel: { ax: 0, ay: look * 0.35, az: 0, hx: 0, jaw: 0, fast: false },
  };
  let sac = 1;
  let vent = enraged ? 0.75 : 0.25;

  if (wind === 'bite') {
    // All three heads draw back, jaws gaping.
    for (const kd of ORDER) {
      N[kd].ax = -0.35 * we;
      N[kd].hx = -0.25 * we;
      N[kd].jaw = 0.55 * we;
    }
    bodyX = -0.06 * we;
  } else if (hit === 'bite') {
    // The heads snap in turn, gator, toad, eel; enraged, all three at once.
    ORDER.forEach((kd, i) => {
      const start = enraged ? 0 : i * 0.22;
      const u = clamp((sk - start) / 0.34, 0, 1);
      const out = Math.sin(u * Math.PI);
      N[kd].ax = -0.35 + 1.05 * out;
      N[kd].hx = -0.25 + 0.55 * out;
      N[kd].jaw = u < 0.42 ? 0.55 + u * 0.6 : Math.max(0, 0.8 * (1 - (u - 0.42) / 0.12));
      N[kd].fast = true;
      if (g && u >= 0.5 && (m.snaps || 0) === i) {
        m.snaps = i + 1;
        safe(() => snap(m, kd, i));
      }
    });
    bodyX = 0.05 * Math.sin(sk * Math.PI);
    fast = kf;
  } else if (wind === 'spit') {
    // The toad head rears back, its throat swelling, and lobs.
    const tk = N.toad;
    tk.ax = -0.5 * we + (wk > 0.45 ? 0.5 * ease3(clamp((wk - 0.45) / 0.15, 0, 1)) : 0);
    tk.hx = -0.45 * we;
    tk.jaw = wk > 0.42 ? 0.7 : 0.15 * we;
    sac = 1 + 0.7 * we * (wk > 0.45 ? 0.4 : 1);
    tk.fast = true;
    N.gator.ay -= 0.25 * we;
    N.eel.ay -= 0.2 * we;
    if (g && !m.spat && wk >= 0.45) {
      m.spat = true;
      safe(() => lob(m, (1 - wk) * windDur));
    }
  } else if (hit === 'spit') {
    const tk = N.toad;
    tk.ax = 0.2 * (1 - sk);
    tk.hx = 0.1;
    tk.jaw = 0.5 * (1 - sk);
    sac = 1.1 - 0.1 * sk;
    fast = kf;
  } else if (wind === 'sweep') {
    // All three necks wound back to her right, low.
    for (const kd of ORDER) {
      N[kd].ay = -1 * we;
      N[kd].ax = 0.25 * we;
      N[kd].az = 0.2 * we;
      N[kd].jaw = 0.3 * we;
    }
    bodyY = -0.2 * we;
    crouch = 0.3 * we;
  } else if (hit === 'sweep') {
    // ...and swung across in one great arc.
    const a = ease3(clamp(sk / 0.45, 0, 1));
    const back = ease3(clamp((sk - 0.6) / 0.4, 0, 1));
    for (const kd of ORDER) {
      N[kd].ay = -1 + 2.2 * a - 1.2 * back;
      N[kd].ax = 0.25 + 0.2 * Math.sin(a * Math.PI) - 0.45 * back;
      N[kd].az = 0.2 - 0.5 * a + 0.3 * back;
      N[kd].jaw = 0.3 + 0.3 * Math.sin(a * Math.PI);
      N[kd].fast = true;
    }
    bodyY = -0.2 + 0.4 * a - 0.2 * back;
    fast = kf;
  } else if (wind === 'submerge') {
    // She sinks into the mire, necks laid flat along the water, bubbles boiling up round her.
    rootY -= 2.4 * we;
    for (const kd of ORDER) {
      N[kd].ax = 0.7 * we;
      N[kd].hx = -0.5 * we;
    }
    crouch = 0.6 * we;
    for (const { R } of monsterEvents(m, 'sink', 40, g)) {
      safe(() => {
        const a = R() * TAU;
        const r = R() * 5;
        const x = m.x + Math.cos(a) * r;
        const z = m.z + Math.sin(a) * r;
        g.fx.emit(x, safeHeight(g, x, z) + 0.2, z, 0, 2 + R() * 2, 0, SPLASH[(R() * 4) | 0], 0.14, 0.5, 5);
        const at = m.eruptTo;
        if (at && R() < 0.6) {
          const b = R() * TAU;
          const rr = R() * QUAGMAW_SKILLS.submerge.r * wk;
          g.fx.emit(at.x + Math.cos(b) * rr, safeHeight(g, at.x, at.z) + 0.2, at.z + Math.sin(b) * rr, 0, 1.5 + R() * 2, 0, WISP[(R() * 4) | 0], 0.12, 0.6, 3);
        }
      });
    }
  } else if (hit === 'submerge') {
    // ...and bursts up under the hunter, all three heads thrown high.
    const up = ease3(clamp((sk - 0.12) / 0.3, 0, 1));
    rootY -= 2.4 * (1 - up) - Math.sin(up * Math.PI) * 0.5;
    for (const kd of ORDER) {
      N[kd].ax = 0.7 - 1.2 * up + 0.5 * clamp((sk - 0.6) / 0.4, 0, 1);
      N[kd].hx = -0.5 + 0.2 * up;
      N[kd].jaw = 0.8 * Math.sin(up * Math.PI);
      N[kd].fast = true;
    }
    fast = kf;
    if (g && !m.erupted && sk >= 0.12) {
      m.erupted = true;
      safe(() => eruptFx(m));
    }
  } else if (wind === 'gas') {
    // The eel head rears high and draws in, its lantern jaw gaping and glowing brighter.
    const ek = N.eel;
    ek.ax = -0.55 * we;
    ek.hx = -0.3 * we;
    ek.jaw = 0.9 * we;
    ek.ay += 0.25 * we;
    ek.fast = true;
    vent = Math.max(vent, 0.5 + 0.5 * we);
    for (const { R } of monsterEvents(m, 'gasbuild', 30, g)) {
      if (R() >= we) continue;
      safe(() => {
        const at = mouthOf(m, 'eel');
        g.fx.emit(at.x + (R() - 0.5) * 3, at.y + (R() - 0.5) * 2, at.z + (R() - 0.5) * 3, 0, 0, 0, WISP[(R() * 4) | 0], 0.1, 0.3, 0);
      });
    }
  } else if (hit === 'gas') {
    // ...and pours the breath out across the cone, sweeping a little side to side.
    const ek = N.eel;
    const a = ease3(clamp(sk / 0.2, 0, 1));
    ek.ax = -0.55 + 0.85 * a;
    ek.hx = -0.3 + 0.35 * a;
    ek.jaw = 0.95;
    ek.ay = look * 0.35 + 0.25 - 0.25 * a + Math.sin(sk * Math.PI * 3) * 0.25 * a;
    ek.fast = true;
    fast = kf;
    vent = 1;
    const breath = monsterEvents(m, 'gas', 120, !!g && sk < 0.85);
    if (breath.length) {
      safe(() => {
        const s = QUAGMAW_SKILLS.gas;
        const at = mouthOf(m, 'eel');
        for (const { R } of breath) {
          const ang = m.yaw + (R() - 0.5) * s.a * 1.8;
          const v = 8 + R() * 7;
          const gy = safeHeight(g, at.x, at.z);
          const drop = (at.y - gy - 1) * (v / s.l);
          const col = enraged && R() < 0.4 ? FLAME[(R() * 4) | 0] : WISP[(R() * 4) | 0];
          g.fx.emit(at.x, at.y, at.z, Math.sin(ang) * v, -drop, Math.cos(ang) * v, col, 0.18 + R() * 0.16, 0.9 + R() * 0.4, -0.4);
        }
      });
    }
  } else if (wind === 'ignite') {
    // Every neck thrown up and back, the vents roaring brighter and brighter.
    for (const kd of ORDER) {
      N[kd].ax = -0.5 * we;
      N[kd].hx = -0.5 * we;
      N[kd].jaw = 0.8 * we;
      N[kd].az = (kd === 'toad' ? 0.25 : kd === 'eel' ? -0.25 : 0) * we;
    }
    crouch = 0.4 * we;
    rootY -= 0.3 * we;
    vent = 1 + we * 0.6;
  } else if (hit === 'ignite') {
    const d = ease3(clamp(sk / 0.2, 0, 1));
    for (const kd of ORDER) {
      N[kd].ax = -0.5 + 0.7 * d;
      N[kd].hx = -0.5 + 0.4 * d;
      N[kd].jaw = 0.8 * (1 - sk);
      N[kd].az = (kd === 'toad' ? 0.25 : kd === 'eel' ? -0.25 : 0) * (1 - d);
      N[kd].fast = true;
    }
    rootY -= 0.3 * (1 - d);
    vent = 1.6 - 0.6 * sk;
    fast = kf;
  } else if (st === 'recover') {
    for (const kd of ORDER) N[kd].ax = 0.08;
  }

  // ---------------------------------------------------------------- the necks, each with a life of its own
  for (const n of p.necks) {
    const sw = SWAY[n.kind];
    const P = N[n.kind];
    const kk = P.fast ? kf : k;
    const idle = hit || wind ? 0.45 : 1;
    n.segs.forEach((sg, j) => {
      const w = 0.6 + j * 0.25;
      // Secondary motion: a wave travels up the neck, each segment a little behind the one below it.
      const wave = Math.sin(t * sw.f + sw.ph - j * 0.7) * 0.06 * sw.amp * idle * w;
      const roll = Math.sin(t * sw.f * 0.73 + sw.ph * 1.7 - j * 0.6) * 0.07 * sw.amp * idle * w;
      approach(sg.rotation, 'x', P.ax / 4 + wave + crouch * 0.05, kk);
      approach(sg.rotation, 'z', roll + P.az / 4, kk);
      approach(sg.rotation, 'y', (j === 0 ? P.ay * 0.6 : P.ay * 0.13) + Math.sin(t * sw.f * 0.5 + sw.ph + j) * 0.04 * idle, kk);
    });
    // The head keeps roughly level as the neck pitches, and twitches; the jaw works.
    const twitch = Math.sin(t * 2.7 + sw.ph * 3) * 0.05 + (Math.sin(t * 0.37 + sw.ph) > 0.93 ? 0.15 : 0);
    approach(n.head.rotation, 'x', -P.ax * 0.45 + P.hx + twitch * idle, kk);
    approach(n.head.rotation, 'y', Math.sin(t * 1.3 + sw.ph) * 0.12 * idle, kk);
    const chew = n.kind === 'gator' ? Math.max(0, Math.sin(t * 0.8 + 1)) ** 8 * 0.35 : n.kind === 'eel' ? 0.12 + Math.sin(t * 2.2) * 0.06 : Math.max(0, Math.sin(t * 1.4)) ** 6 * 0.2;
    approach(n.jaw.rotation, 'x', P.jaw + chew * idle, kk);
  }
  // The toad's throat sac swells with venom before it spits (and when it croaks).
  const toad = p.necks.find((n) => n.kind === 'toad');
  if (toad) {
    const croak = Math.max(0, Math.sin(t * 0.6)) ** 12 * 0.25;
    const s = toad.jaw.scale.y + (sac + croak * (wind || hit ? 0 : 1) - toad.jaw.scale.y) * k;
    toad.jaw.scale.set(1 + (s - 1) * 0.5, s, 1 + (s - 1) * 0.3);
  }

  // ---------------------------------------------------------------- enraged: the severed head grows back
  if (enraged && !m.regrow) m.regrow = { t: 0, fx: 0 };
  const gator = p.necks.find((n) => n.kind === 'gator');
  if (m.regrow && gator) {
    const r = m.regrow;
    r.t += dt;
    // Torn off at once, a stump that spurts wisp-gas, then the head heaves back out of it, too big, and settles.
    const cut = r.t < 0.15 ? 1 - r.t / 0.15 : 0;
    const grow = r.t < 1.1 ? 0 : clamp((r.t - 1.1) / 1.3, 0, 1);
    const sc = r.t < 0.15 ? cut : r.t < 1.1 ? 0.02 : grow < 1 ? 0.02 + ease3(grow) * 1.12 - Math.sin(grow * Math.PI) * 0.05 : 1.14 - 0.14 * clamp((r.t - 2.4) / 0.4, 0, 1);
    gator.head.scale.setScalar(Math.max(0.02, sc));
    if (g && r.fx === 0 && r.t > 0.05) {
      r.fx = 1;
      safe(() => {
        const at = mouthOf(m, 'gator');
        scatter(g, at.x, at.y, at.z, [QUAG.hideLo, QUAG.mouth, QUAG.peat, QUAG.moss, QUAG.toothHi], 40, 7, 0.2, 1.1, 9, 3);
        g.vfx.flash(at.x, at.y, at.z, QUAG.wisp, 3, 0.2);
        g.audio.tone(90, 0.6, 'sawtooth', 0.16, -40);
        g.shake(0.4);
      });
    }
    for (const { R } of monsterEvents(m, 'gatorbreath', 30, g && r.t > 0.15 && r.t < 2.4)) {
      safe(() => {
        const at = mouthOf(m, 'gator');
        const fire = r.t > 1.1;
        g.fx.emit(at.x, at.y, at.z, (R() - 0.5) * 3, 2 + R() * 3, (R() - 0.5) * 3, fire ? [QUAG.hideHi, QUAG.slick, QUAG.moss, QUAG.wisp][(R() * 4) | 0] : WISP[(R() * 4) | 0], 0.16, 0.6, 2);
      });
    }
    if (g && r.fx === 1 && r.t > 2.4) {
      r.fx = 2;
      safe(() => {
        const at = mouthOf(m, 'gator');
        scatter(g, at.x, at.y, at.z, FLAME, 30, 6, 0.18, 0.8, 4, 2);
        g.audio.tone(70, 1.1, 'sawtooth', 0.18, 50);
        g.shake(0.5);
      });
    }
  }

  // ---------------------------------------------------------------- body, tail, legs
  approach(p.body.rotation, 'x', bodyX, fast);
  approach(p.body.rotation, 'y', bodyY, fast);
  p.body.rotation.z = Math.sin(m.step) * 0.025 * walk + Math.sin(t * 0.7) * 0.01;
  p.tail.forEach((sg, i) => {
    approach(sg.rotation, 'y', Math.sin(t * 0.9 - i * 0.8) * 0.09 * (1 + i * 0.5) + Math.sin(m.step) * 0.1 * walk - bodyY * 0.6, k);
    approach(sg.rotation, 'x', Math.sin(t * 0.6 - i * 0.6) * 0.02 + (hit === 'submerge' || wind === 'submerge' ? -0.12 : 0), k);
  });
  // Four gator legs, diagonal pairs together; they splay when she crouches or sinks.
  p.legs.forEach((L) => {
    const pair = (L.row + (L.side > 0 ? 0 : 1)) % 2 === 0;
    const ph = m.step + (pair ? 0 : Math.PI);
    const lift = Math.max(0, Math.cos(ph));
    approach(L.u.rotation, 'x', -Math.sin(ph) * 0.3 * walk, k);
    approach(L.u.rotation, 'z', L.side * (lift * 0.18 * walk + crouch * 0.35), k);
    approach(L.l.rotation, 'z', -L.side * crouch * 0.3, k);
  });

  // ---------------------------------------------------------------- the vents: wisp green, fire when she rages
  const vm = p.ventMat;
  if (vm) {
    const flick = 0.85 + Math.sin(t * 13) * 0.08 + Math.sin(t * 29) * 0.06;
    const target = enraged ? QUAG.flame : QUAG.wisp;
    m._ventCol = m._ventCol || new THREE.Color(QUAG.wisp);
    m._ventCol.lerp(new THREE.Color(target), Math.min(1, dt * 2));
    vm.color.copy(m._ventCol).multiplyScalar(Math.min(1.6, (0.75 + vent * 0.35) * flick));
  }
  for (const { R } of monsterEvents(m, 'vent', 20, !!g)) {
    if (R() >= (6 + vent * 14) / 20) continue;
    safe(() => {
      const i = (R() * QUAGMAW_VENTS_M.length) | 0;
      const v = ventAt(m, i, rootY);
      const side = v.side;
      const c = Math.cos(m.yaw);
      const sn = Math.sin(m.yaw);
      const out = side ? [side * c * 1.2, side * -sn * 1.2] : [0, 0];
      const fire = enraged && R() < 0.8;
      g.fx.emit(v.x, v.y, v.z, out[0] + (R() - 0.5) * 0.6, (fire ? 3 : 1.2) + R() * 1.5, out[1] + (R() - 0.5) * 0.6, fire ? FLAME[(R() * 4) | 0] : WISP[(R() * 4) | 0], fire ? 0.2 : 0.14, fire ? 0.7 : 1.2, fire ? -3 : -0.6);
    });
  }
  if (wind) {
    const pulse = 0.05 + Math.sin(bt * 22) * 0.025 + wk * 0.05;
    if (enraged) m.model.mat.emissive.setRGB(pulse * 0.45, pulse * 0.18, pulse * 0.05);
    else m.model.mat.emissive.setRGB(pulse * 0.12, pulse * 0.4, pulse * 0.24);
  }
  // The fen's water itself catches the fire's light.
  safe(() => g?.world?.quagmawDen?.setRage?.(enraged ? 0.6 + Math.sin(t * 3) * 0.2 : 0));
  if (g) tickDecals(m, dt, enraged);
  return { rootY, rootX };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  const root = m.model.root;
  clearDecals(m);
  // She founders: the legs give, the body settles into the mire, and the three necks fall one after another and
  // lie across the water, jaws hanging open; the light in her vents gutters out.
  const k1 = ease(clamp(u / 1.2, 0, 1));
  const k2 = ease(clamp((u - 0.8) / 1.4, 0, 1));
  const tremor = Math.sin(u * 28) * 0.012 * (1 - k2) * Math.min(1, u * 3);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, side * 0.12 * k2 + tremor);
  root.position.y = -1.1 * k1;
  p.legs.forEach((L) => {
    L.u.rotation.x *= Math.max(0, 1 - dt * 5);
    L.u.rotation.z = L.side * 0.6 * k1;
    L.l.rotation.z = -L.side * 0.4 * k1;
  });
  p.necks.forEach((n, i) => {
    const f = ease(clamp((u - 0.3 - i * 0.35) / 0.9, 0, 1));
    const lean = n.kind === 'toad' ? 1 : n.kind === 'eel' ? -1 : side;
    n.segs.forEach((sg, j) => {
      sg.rotation.x = (0.38 + j * 0.05) * f;
      sg.rotation.z = lean * 0.18 * f;
      sg.rotation.y *= Math.max(0, 1 - dt * 4);
    });
    n.head.rotation.x = -0.3 * f;
    n.jaw.rotation.x = 0.45 * f;
    n.head.scale.setScalar(1);
  });
  p.tail.forEach((sg, i) => {
    sg.rotation.x = 0.06 * k1 * (i + 1);
    sg.rotation.y = side * 0.12 * k2;
  });
  if (p.ventMat) p.ventMat.color.setRGB(0.3 * (1 - k2) + 0.05, 0.9 * (1 - k2) + 0.05, 0.75 * (1 - k2) + 0.05);
  const fl = c.fl || {};
  if (!fl.land && u > 1.7) {
    fl.land = true;
    safe(() => {
      const g = m.game;
      // Off the top of the water and out past her own bulk, or she hides it.
      const y = safeHeight(g, m.x, m.z);
      shock(g, m.x, y, m.z, 0x3a4a34, 12);
      for (let k = 0; k < 8; k++) wave(g, m.x, y, m.z, m.yaw + (k / 8) * TAU, 5, 12, { w: 4.5, color: 0x46604a, foam: 0xa8c0a8, secs: 0.3, tall: 1.2 });
      scatter(g, m.x, y + 2.5, m.z, [...SPLASH, ...MUD, QUAG.reed], 60, 11, 0.22, 1.6, 8, 7);
      g.world?.quagmawDen?.setRage?.(0);
      g.shake(0.6);
      g.punch?.(0.4);
    });
  }
  const k3 = dissolve(2.8, 1.0, FX.death, 8);
  o.scale.setScalar(bs * (1 - k3 * k3));
}
