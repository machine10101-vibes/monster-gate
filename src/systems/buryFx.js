/**
 * Burying bones, as it looks: the hunter kneels, scoops a hole with their hands, lays the bone in it, sweeps the
 * spoil back over and pats the grave down, and a faint spirit rises from it. One bone is one turn of `u` (0..1)
 * over BURY_SECONDS, the same time the burial bar in src/main.js (buryBones) takes for each bone.
 *
 * Drawn from the hunter's gather animation ('bury'), which World 1 passes on like any other stroke
 * (src/net/hunterAct.js), and run from Player.presentBody: every screen draws the same hole, bone, mound and dirt
 * for every hunter. Looks only: the bone leaves the bag and the Spirit experience is given in src/main.js.
 */
import * as THREE from 'three';
import { SMITHING_UNIT_MS } from '../ui/smithingQueue.js';

export const BURY_SECONDS = SMITHING_UNIT_MS / 1000;

/** Moments of each bone: the three scoops, laying the bone, two sweeps, two pats and the spirit rising. */
export const BURY_AT = { scoops: [0.2, 0.32, 0.44], lay: 0.56, sweeps: [0.68, 0.78], pats: [0.88, 0.95], spirit: 0.97 };

const DIRT = [0x5a3f26, 0x6e4f30, 0x7d5c38];
const BONE = 0xeae0c8;
const crossed = (a, b, at) => a < at && b >= at;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);

/** How far along each part of the burial is at `u`, for the pose and for the hole, heap, bone and mound. */
export function buryStage(u) {
  return {
    dig: ease(clamp01((u - 0.1) / 0.4)),
    bone: u >= BURY_AT.lay - 0.04 && u < 0.84,
    cover: ease(clamp01((u - 0.62) / 0.24)),
    pat: ease(clamp01((u - 0.86) / 0.14)),
  };
}

let mats = null;
function materials() {
  mats ||= {
    hole: new THREE.MeshLambertMaterial({ color: 0x2e2013 }),
    dirt: new THREE.MeshLambertMaterial({ color: 0x6a4a2c }),
    dark: new THREE.MeshLambertMaterial({ color: 0x4e3620 }),
    bone: new THREE.MeshLambertMaterial({ color: BONE }),
  };
  return mats;
}

const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

/** The hole, the heap of spoil beside it, the bone and the mound that covers it, in front of the kneeling hunter. */
function buildProp() {
  const m = materials();
  const g = new THREE.Group();
  g.name = 'bury-site';
  const hole = box(0.46, 0.02, 0.34, m.hole);
  hole.position.y = 0.012;
  const heap = new THREE.Group();
  for (const [x, z, s, mat] of [[0, 0, 0.2, m.dirt], [0.09, 0.06, 0.13, m.dark], [-0.07, 0.07, 0.12, m.dirt], [0.03, -0.08, 0.1, m.dark]]) {
    const c = box(s, s * 0.7, s, mat);
    c.position.set(x, s * 0.3, z);
    c.rotation.y = x * 7;
    heap.add(c);
  }
  heap.position.set(0.42, 0, 0.04);
  const bone = new THREE.Group();
  bone.add(box(0.38, 0.07, 0.07, m.bone));
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const knob = box(0.08, 0.08, 0.07, m.bone);
    knob.position.set(s * 0.2, 0, k * 0.045);
    bone.add(knob);
  }
  bone.rotation.y = 0.5;
  const mound = new THREE.Group();
  for (const [x, z, w, h, d, mat] of [[0, 0, 0.5, 0.07, 0.38, m.dirt], [0, 0, 0.34, 0.11, 0.26, m.dark], [0.06, -0.04, 0.16, 0.14, 0.14, m.dirt]]) {
    const c = box(w, h, d, mat);
    c.position.set(x, h / 2, z);
    mound.add(c);
  }
  g.add(hole, heap, bone, mound);
  g.userData = { hole, heap, bone, mound };
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

/** Fresh graves left behind, fading into the ground: { obj, t }. */
const graves = new Set();

function leaveGrave(scene, at, rotY) {
  if (!scene) return;
  const m = materials();
  const obj = new THREE.Group();
  obj.name = 'bury-grave';
  for (const [w, h, d, mat] of [[0.5, 0.06, 0.38, m.dirt], [0.32, 0.1, 0.24, m.dark]]) {
    const c = box(w, h, d, mat);
    c.position.y = h / 2;
    obj.add(c);
  }
  obj.position.copy(at);
  obj.rotation.y = rotY;
  scene.add(obj);
  graves.add({ obj, scene, t: 0 });
}

/** Ages the graves left by any hunter: they settle into the ground over a few seconds. */
export function tickBuryGraves(dt) {
  for (const gr of graves) {
    gr.t += dt;
    const k = clamp01((gr.t - 5) / 3);
    gr.obj.scale.set(1, Math.max(0.05, 1 - k), 1);
    if (k >= 1) {
      gr.scene.remove(gr.obj);
      gr.obj.traverse((o) => o.geometry?.dispose());
      graves.delete(gr);
    }
  }
}

/** Where the grave goes: a short reach in front of the kneeling hunter, on the ground. */
function siteOf(actor, out) {
  const f = actor.facing;
  const x = actor.pos.x + f.x * 0.95;
  const z = actor.pos.z + f.z * 0.95;
  const y = actor.game?.world?.heightAt?.(x, z);
  out.set(x, Number.isFinite(y) && Math.abs(y - actor.pos.y) < 0.6 ? y : actor.pos.y, z);
  return out;
}

/**
 * One frame of a hunter's burial (their own or another's): keeps their smooth `buryU`, places and shapes the grave,
 * and plays the dirt, thuds and spirit at each moment. Clears up when the burial stops.
 */
export function tickBury(actor, dt) {
  const a = actor.state === 'gather' && actor.gatherReady && actor.gAnim?.name === 'bury' ? actor.gAnim : null;
  const st = actor.buryLook || (actor.buryLook = { u: 0, prev: 0, prop: null, at: new THREE.Vector3() });
  const scene = actor.game?.scene;
  if (!a) {
    if (st.prop) {
      st.prop.parent?.remove(st.prop);
      st.prop = null;
    }
    actor.buryU = null;
    st.prev = 0;
    return;
  }
  // Another hunter's u arrives with each pose, a few times a second: run it smoothly between them.
  const told = clamp01(a.u || 0);
  let u = st.u + dt / BURY_SECONDS;
  if (actor.buryU == null || Math.abs(told - u) > 0.18 || told < st.u - 0.5) u = told;
  u = Math.min(0.999, u);
  const prev = st.prev;
  const fresh = actor.buryU == null || u < prev - 0.5;
  st.u = u;
  actor.buryU = u;

  if (!st.prop && scene) {
    st.prop = buildProp();
    scene.add(st.prop);
  }
  if (fresh && st.prop) {
    siteOf(actor, st.at);
    st.prop.position.copy(st.at);
    st.prop.rotation.y = actor.yaw || 0;
  }
  const p = st.prop?.userData;
  if (p) {
    const s = buryStage(u);
    const open = s.dig * (1 - s.cover);
    p.hole.visible = s.dig > 0.02;
    p.hole.scale.set(0.3 + 0.7 * s.dig, 1, 0.3 + 0.7 * s.dig);
    p.heap.visible = open > 0.03;
    p.heap.scale.setScalar(Math.max(0.05, open));
    p.bone.visible = s.bone;
    p.bone.position.y = 0.05 - 0.08 * s.cover;
    p.mound.visible = s.cover > 0.02;
    p.mound.scale.set(0.6 + 0.4 * s.cover, Math.max(0.05, s.cover * (1 - 0.35 * s.pat)), 0.6 + 0.4 * s.cover);
  }

  const fx = actor.game?.fx;
  const audio = actor.game?.audio;
  const at = st.at;
  if (fx && !fresh) {
    const side = actor.facing;
    for (const k of BURY_AT.scoops) {
      if (!crossed(prev, u, k)) continue;
      // A handful of earth thrown to the hunter's right, onto the heap.
      fx.burst(at.x - side.z * 0.3, at.y + 0.12, at.z + side.x * 0.3, DIRT, 7, 1.8, 0.06, 0.45, 9, 1.4);
      audio?.noise?.(0.08, 0.1, 700, 0.6);
    }
    if (crossed(prev, u, BURY_AT.lay)) {
      fx.burst(at.x, at.y + 0.05, at.z, [BONE, 0xc8b890], 4, 0.8, 0.05, 0.35, 6, 0.6);
      audio?.tone?.(320, 0.06, 'triangle', 0.08, -60);
    }
    for (const k of BURY_AT.sweeps) {
      if (!crossed(prev, u, k)) continue;
      fx.burst(at.x, at.y + 0.08, at.z, DIRT, 8, 1.2, 0.06, 0.4, 9, 0.8);
      audio?.noise?.(0.14, 0.08, 500, 0.7);
    }
    for (const k of BURY_AT.pats) {
      if (!crossed(prev, u, k)) continue;
      fx.burst(at.x, at.y + 0.1, at.z, DIRT, 4, 0.9, 0.05, 0.3, 8, 0.5);
      audio?.tone?.(120, 0.05, 'sine', 0.12, -40);
    }
    if (crossed(prev, u, BURY_AT.spirit)) {
      // The spirit the bone gives up, rising pale from the grave.
      fx.burst(at.x, at.y + 0.2, at.z, [0xcfe8ff, 0x9fd0ff, 0xffffff], 10, 0.6, 0.07, 1.1, -1.6, 1.2);
      leaveGrave(scene, at, actor.yaw || 0);
    }
  }
  st.prev = u;
}

/** Takes away a hunter's half-dug grave (they left the world). */
export function dropBury(actor) {
  const st = actor?.buryLook;
  if (st?.prop) st.prop.parent?.remove(st.prop);
  if (actor) {
    actor.buryLook = null;
    actor.buryU = null;
  }
}
