import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { JELLY, U, WARPS, faceAt, jellyForm, warped } from './jellyForm.js';
import { hangForm } from './formRig.js';
import { blowShape, clamp, lerp, ramp, soon, spring } from './beastMoves.js';
import { hash3 } from '../engine/voxel.js';
import { ownPhase } from './monsterDice.js';

/**
 * The slimes: how their pieces (src/entities/jellyForm.js) hang together, and how they go. There is not a bone in them:
 * they get about by flattening and flinging themselves on, and everything that happens to them runs through them as a
 * wave and comes back. They blink, and look about them, and what grows out of them nods along behind.
 */
const { sin, cos, max, min, PI, abs, floor } = Math;
const TAU = PI * 2;
const STARS = new THREE.MeshBasicMaterial({ vertexColors: true });

export function buildSlime(kind = 'green') {
  const form = jellyForm(kind);
  const { high, eye, mouth, brow } = JELLY[kind];
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000), transparent: true, opacity: kind === 'green' ? 0.7 : 0.8 });
  // Its skin is see-through and its eyes are not, but a blow lights them up together.
  const { joint, mat: inner } = hangForm(form, U);
  inner.emissive = mat.emissive;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = new THREE.Mesh(form.geos.skin.solid, mat);
  skin.castShadow = true;
  // What is inside it is drawn first.
  skin.renderOrder = 1;
  body.add(skin);
  const skins = [skin];
  if (form.geos.skin.glow) {
    const stars = new THREE.Mesh(form.geos.skin.glow, STARS);
    body.add(stars);
    skins.push(stars);
  }
  for (const s of skins) s.userData.sharedGeo = true;
  /** Things that ride on the skin: where each is, in units, when it stands at rest. */
  const riders = [];
  const ride = (at, id, o = {}) => {
    const g = joint(body, at, id);
    riders.push({ g, at, ...o });
    return g;
  };
  const face = (x, y, id, out = 0) => ride([x, y, faceAt(kind, x, y) + out], id);
  const eyes = [1, -1].map((side) => {
    const g = face(eye[0] * side, eye[1], side > 0 ? 'eyeL' : 'eyeR', -0.1);
    g.rotation.set(-brow, side * 0.36, 0, 'YXZ');
    const pupil = joint(g, [0, 0, kind === 'green' ? 0.8 : 0.72], 'pupil');
    return { g, pupil, side };
  });
  const maw = face(0, mouth + (kind === 'green' ? 1.2 : 1), 'maw', kind === 'green' ? 0.1 : 0.2);
  const teeth = joint(maw, [0, 0, kind === 'green' ? 0.1 : 0.2], 'teeth');
  const under = kind === 'purple' ? joint(maw, [0, -2.6, 0.1], 'under') : null;
  const heart = ride([0, 6.2, -0.4], 'heart', { deep: true });
  const grown = [];
  if (kind === 'green') {
    const stem = ride([0.2, high - 0.9, 0], 'stalk');
    const top = joint(stem, [0.2, 4.7, 0]);
    const leaves = [[0.35, 1, 0.42], [PI + 0.2, 0.84, 0.6]].map(([turn, size, up]) => {
      const g = joint(top, [0, 0, 0]);
      g.rotation.y = turn;
      const l = joint(g, [0, 0, 0], 'blade');
      l.scale.setScalar(size);
      return { l, up };
    });
    joint(top, [0, 0.1, 0.1], 'bud');
    grown.push({ g: stem, tilt: [0, 0], x: { x: 0, v: 0 }, z: { x: 0, v: 0 }, leaves, stiff: 70, damp: 5, far: 0.055 });
  } else {
    for (const [i, [id, x, y, z, tx, tz]] of [['shardA', -0.4, 12.8, -3.2, -0.4, 0.08], ['shardB', 4.2, 11, -2.2, -0.16, -0.6], ['shardB', -4.4, 10.8, -2.6, -0.24, 0.62], ['shardC', 1.4, 10.4, -7.2, -0.95, -0.12], ['shardC', -6.8, 8.2, -4.2, -0.5, 1.05], ['shardC', 6.8, 7.8, -5, -0.62, -1]].entries())
      grown.push({ g: ride([x, y, z], id), tilt: [tx, tz], x: { x: 0, v: 0 }, z: { x: 0, v: 0 }, stiff: 190 - i * 12, damp: 9, far: 0.022 });
  }
  const model = { root, body, mat, parts: { body, heart, eyes, maw, teeth, under, grown }, jelly: { kind, skins, riders, by: WARPS.map(() => 0) } };
  bendTo(model, model.jelly.by);
  for (const w of grown) w.g.rotation.set(w.tilt[0], 0, w.tilt[1]);
  maw.scale.y = 0.72;
  return model;
}

const _p = new THREE.Vector3();
/** Bends the skin, and carries everything that rides on it along. */
function bendTo(model, by) {
  const { kind, skins, riders } = model.jelly;
  for (const s of skins) for (let i = 0; i < by.length; i++) s.morphTargetInfluences[i] = by[i];
  for (const { g, at } of riders) {
    warped(kind, at[0], at[1], at[2], by, _p);
    g.position.set(_p.x * U, _p.y * U, _p.z * U);
  }
}

/** Its springs, and what is running through it. */
const jellyOf = (m) => (m.jel ||= {
  leanX: { x: 0, v: 0 }, leanZ: { x: 0, v: 0 }, squat: { x: 0, v: 0 }, eggA: { x: 0, v: 0 }, eggB: { x: 0, v: 0 },
  wave: 0, hop: 0, look: [0, 0], gape: 0, hitWas: 0, landWas: 0, airWas: false, vx: 0, vz: 0, shut: 0,
});

/** Its pose this frame: { hop, how high it is off the ground by its own bounding; forward, how far before or behind its place }. */
export function poseSlime(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, jelly } = m.model;
  const J = jellyOf(m);
  const green = jelly.kind === 'green';
  const S = blowShape(m, { swing: 0.2, hold: 0.1, back: 0.45, coilBy: 0.5 });
  const [s, c] = [sin(m.yaw), cos(m.yaw)];
  const fore = (m.avx || 0) * s + (m.avz || 0) * c;
  const side = (m.avx || 0) * c - (m.avz || 0) * s;
  const v = Math.hypot(fore, side);
  const leaping = m.air || (m.hover || 0) > 0.02;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const ph = ownPhase(m) * TAU;

  /* Going along: flat on the ground, then flung on. While it is down it stays where it is. */
  const going = v > 0.25 && !leaping && !S.on;
  const beat = clamp(1.15 + v * 0.22, 1.2, 2.1);
  let squat = 0;
  let hop = 0;
  let along = 0;
  const DOWN = 0.46;
  if (going) {
    const was = J.hop;
    J.hop = (J.hop + dt * beat) % 1;
    const h = J.hop;
    const step = v / beat;
    along = h < DOWN ? step * DOWN * (0.5 - h / DOWN) : step * DOWN * ((h - DOWN) / (1 - DOWN) - 0.5);
    if (h < DOWN) squat = 0.34 * sin((h / DOWN) * PI) ** 0.8 - 0.3 * ramp(0.7, 1, h / DOWN);
    else {
      const u = (h - DOWN) / (1 - DOWN);
      hop = sin(u * PI) * (0.1 + 0.07 * min(v, 4));
      squat = -0.3 * (1 - ramp(0, 0.5, u)) - 0.08 * sin(u * PI);
    }
    if (was > h) {
      J.wave = max(J.wave, 0.5);
      J.squat.v += 1.4;
      if (v > 1) m.game?.fx?.dust?.(m.x, m.y, m.z, 1, 0.5, green ? 0xa4f58f : 0xc99aff);
    }
  } else J.hop += (0 - J.hop) * soon(dt, 8);
  J.along = (J.along || 0) + (along - (J.along || 0)) * soon(dt, going ? 60 : 12);
  J.up = (J.up || 0) + (hop - (J.up || 0)) * soon(dt, 60);

  /* The leap at a hunter: right down, eyes narrowed; long in the air, its mouth wide; and splashed out as it lands. */
  const gather = m.pend ? 1 : S.on ? S.coil : 0;
  if (gather) squat = 0.5 * gather + sin(t * 44) * 0.012 * gather;
  if (leaping) squat = -0.34 * clamp((m.vy || 0) / 6, -0.15, 1);
  if (m.landT > J.landWas + 0.05) {
    J.squat.v += 11;
    J.wave = 1.4;
    J.eggA.v += 3;
  }
  J.landWas = m.landT || 0;
  if (!going && !gather && !leaping) squat += sin(t * 2.4 + ph) * 0.035;

  /* A blow dents it where it lands and runs through it. */
  if ((m.hitT || 0) > J.hitWas + 0.01) {
    const d = m.flashDir || { x: 0, z: 0 };
    const [hx, hz] = [d.x * c - d.z * s, d.x * s + d.z * c];
    J.leanX.v += hx * 46;
    J.leanZ.v += hz * 46;
    J.eggA.v += (hx * hx - hz * hz) * -7;
    J.eggB.v += hx * hz * 9;
    J.squat.v += 3;
    J.wave = 1.6;
  }
  J.hitWas = m.hitT || 0;

  /* What pulls at it: how its speed changes, and where it means to go. */
  const ax = (side - J.vx) / max(dt, 1e-3);
  const az = (fore - J.vz) / max(dt, 1e-3);
  J.vx = side;
  J.vz = fore;
  const eye = calm ? sin(t * 0.7 + ph) * 0.9 : 0;
  spring(J.leanX, clamp(-ax * 0.16, -2.4, 2.4) + eye * 0.7 + (m.yawRate || 0) * -0.35, 120, 7, dt);
  spring(J.leanZ, clamp(-az * 0.16, -2.6, 2.6) + clamp(fore * 0.45, -1, 1.6) - 3.4 * gather + 3.2 * S.hit + (calm ? 0.5 * sin(t * 0.9 + ph) : 0), 120, 7, dt);
  spring(J.squat, clamp(squat, -0.4, 0.62), 320, going ? 26 : 15, dt);
  spring(J.eggA, sin(t * 1.3 + ph) * 0.03, 150, 6, dt);
  spring(J.eggB, cos(t * 1.1 + ph) * 0.03, 150, 6, dt);
  J.wave += (0.16 - J.wave) * soon(dt, 2.6);
  J.run = (J.run || 0) + dt * (5 + J.wave * 5);
  const by = jelly.by;
  by[0] = J.leanX.x;
  by[1] = J.leanZ.x;
  by[2] = clamp(J.squat.x, -0.45, 0.72);
  by[3] = J.wave * cos(J.run) * 0.75;
  by[4] = -J.wave * sin(J.run) * 0.75;
  by[5] = clamp(J.eggA.x, -0.4, 0.4);
  by[6] = clamp(J.eggB.x, -0.4, 0.4);
  bendTo(m.model, by);
  p.body.position.set(0, J.up / m.baseScale, (J.along + 0.55 * S.hit) / m.baseScale);

  /* Its face. */
  const n = floor(t * 0.42 + ph);
  const into = t * 0.42 + ph - n;
  const r = (k) => hash3(n, floor(ph * 91), k, 93);
  J.look[0] += ((calm ? (r(1) - 0.5) * 1.5 : look) - J.look[0]) * soon(dt, 12);
  J.look[1] += ((calm ? (r(2) - 0.45) * 1.2 : 0) - J.look[1]) * soon(dt, 12);
  const blink = into > 0.9 && into < 0.96 ? 1 : r(3) > 0.7 && into > 0.98 ? 1 : 0;
  const shut = max(blink, hk > 0.35 ? 0.9 : 0, gather * (green ? 0.4 : 0.35));
  J.shut += (shut - J.shut) * soon(dt, 34);
  for (const e of p.eyes) {
    e.g.scale.y = max(0.08, 1 - J.shut + (leaping || S.hit > 0.3 ? 0.14 : 0));
    e.pupil.position.x = clamp(J.look[0], -1, 1) * (green ? 0.6 : 1.1) * U;
    e.pupil.position.y = (clamp(J.look[1], -1, 1) * (green ? 0.5 : 0.1) + (green ? 0 : e.pupil.position.x / U * e.side * 0.42)) * U;
    e.g.rotation.x = -JELLY[jelly.kind].brow + by[1] * -0.02;
  }
  const gape = leaping ? 1 : max(S.hit * 0.9, gather * 0.1, hk * 0.8, calm ? 0.1 * max(0, sin(t * 0.8 + ph)) : 0.24 + 0.12 * sin(t * 7));
  J.gape += (gape - J.gape) * soon(dt, 20);
  // Pressed flat, there is less room for a mouth, and for what is inside.
  const room = 1 - 0.9 * clamp(by[2], 0, 0.8);
  p.maw.scale.set(1 + 0.12 * J.gape, lerp(green ? 0.6 : 0.5, green ? 1.7 : 1.75, J.gape) * room, 1);
  p.teeth.scale.y = room / p.maw.scale.y;
  if (p.under) {
    p.under.scale.y = room / p.maw.scale.y;
    p.under.position.y = lerp(-1.9, -2.7, J.gape) * U;
  }
  // The heart of it hangs back, and turns.
  const h = p.heart;
  h.position.x -= by[0] * 0.5 * U;
  h.position.z -= by[1] * 0.5 * U;
  if (green) {
    h.rotation.set(sin(t * 0.7 + ph) * 0.3 * room, t * 0.35 + ph, cos(t * 0.6) * 0.2 * room);
    h.scale.set(1, room, 1);
  } else {
    h.rotation.set((0.45 + sin(t * 0.5) * 0.15) * room * room, t * (1.1 + 2.5 * gather), 0.2 * room);
    h.scale.setScalar((1 + 0.12 * sin(t * 3.1) + 0.3 * gather) * (0.6 + 0.4 * room));
  }
  grow(p.grown, m, dt, by, t, going || leaping ? J.up * 6 : 0);
}

/** What grows out of it goes the way the skin under it does, a little after. */
function grow(grown, m, dt, by, t, lift) {
  const high = JELLY[m.model.jelly.kind].high;
  for (const [i, w] of grown.entries()) {
    const x = spring(w.x, clamp((by[1] / high) * 1.6, -0.9, 0.9), w.stiff, w.damp, dt);
    const z = spring(w.z, clamp((-by[0] / high) * 1.6, -0.9, 0.9), w.stiff, w.damp, dt);
    // Past where the skin has got to, or not there yet.
    const over = w.leaves ? 2.2 : 1.2;
    w.g.rotation.set(w.tilt[0] + x * over, 0, w.tilt[1] * (1 + by[2] * 0.6) + z * over);
    const pulse = w.leaves ? 1 : 1 + 0.03 * sin(t * 4 - i);
    w.g.scale.set(pulse, pulse * (1 - by[2] * 0.12), pulse);
    w.leaves?.forEach((l, j) => {
      l.l.rotation.z = l.up - clamp(lift, 0, 1) * 0.9 + sin(t * 2.6 + j * 2) * 0.09 + by[2] * 0.8 + abs(x) * 0.3;
      l.l.rotation.x = z * 0.8 + sin(t * 1.9 + j) * 0.06;
    });
  }
}

/** Struck down: it swells, and then nothing holds it up. `u` seconds in. The puddle it leaves is a quarter as high as it was. */
export function fallSlime(m, dt, u) {
  const { parts: p, jelly } = m.model;
  const J = jellyOf(m);
  const swell = ramp(0, 0.12, u) * (1 - ramp(0.12, 0.2, u));
  spring(J.squat, u < 0.13 ? -0.3 : 0.8, u < 0.13 ? 500 : 190, 13, dt);
  spring(J.leanX, 0, 90, 8, dt);
  spring(J.leanZ, 0, 90, 8, dt);
  J.wave += ((u < 0.5 ? 1.6 : 0) - J.wave) * soon(dt, 6);
  J.run = (J.run || 0) + dt * 14;
  const by = jelly.by;
  by[0] = J.leanX.x;
  by[1] = J.leanZ.x;
  by[2] = clamp(J.squat.x, -0.4, 0.86);
  by[3] = J.wave * cos(J.run) * 0.75;
  by[4] = -J.wave * sin(J.run) * 0.75;
  by[5] = 0.12 * ramp(0.2, 0.7, u);
  by[6] = 0.06 * ramp(0.2, 0.7, u);
  bendTo(m.model, by);
  const k = soon(dt, 14);
  p.body.position.multiplyScalar(1 - k);
  p.body.scale.setScalar(1 + 0.16 * swell);
  const flat = ramp(0.16, 0.5, u);
  for (const e of p.eyes) {
    // Its eyes slide apart and up to look at the sky.
    e.g.rotation.x = lerp(-JELLY[jelly.kind].brow, -1.35, flat);
    e.g.position.y += (0.6 * flat) * U;
    e.g.scale.y = lerp(1, 0.55, flat);
  }
  p.maw.rotation.x = -1.2 * flat;
  p.maw.position.y += 0.8 * flat * U;
  p.maw.scale.y += (0.5 - p.maw.scale.y) * k;
  p.heart.scale.set(1, lerp(1, 0.3, flat), 1);
  p.heart.position.y = max(p.heart.position.y, 1.6 * U);
  for (const [i, w] of p.grown.entries()) {
    // The sprout goes over; the crystals fall out sideways.
    const side = w.leaves ? 1 : Math.sign(w.tilt[1] || 1);
    w.g.rotation.x += (w.tilt[0] * (1 - flat) - w.g.rotation.x) * k;
    w.g.rotation.z += (lerp(w.tilt[1], side * (w.leaves ? 1.25 : 1.35), ramp(0.2 + i * 0.03, 0.62, u)) - w.g.rotation.z) * k;
    w.leaves?.forEach((l) => (l.l.rotation.z += (-0.1 - l.l.rotation.z) * k));
  }
  return flat;
}
