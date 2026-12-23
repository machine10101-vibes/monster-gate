// The Ranger pet's finishing touches, laid over the pet as it already is (petModels.js), never changing it:
//  - a soft contact shadow on the ground under it, that thins and shrinks as it leaves the ground on a pounce;
//  - a faint companion ring in the pet's own colour, turning slowly, brighter while it bites or the pack howls;
//  - eyeshine: its eyes catch the light at night and in dens, with a blink now and then;
//  - paw prints (cloven hoof prints for the boar) left where each foot comes down, fading after a few seconds.
//
// All of it is drawn from what every screen already shares: the pet's pose and stride (sharePet / posePet in
// skillcast.js) and World 1's clock (sceneClock). An owner's screen and every other screen place the same prints at
// the same footfalls and blink the same eyes at the same moment. Nothing here touches the pet's AI, stats or model.
import * as THREE from 'three';
import { sceneClock } from './worldClock.js';
import { petStrideRate, petLegPhase } from './petModels.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Each kind's look: shadow size (length, width, m), ring colour, eyeshine colour, print size and shape. */
export const PET_FX = {
  wolf: { shadow: [1.05, 0.5], ring: 0x9fd2ff, eye: 0xd8ff9a, print: 0.24, paw: 'claw' },
  boar: { shadow: [1.0, 0.58], ring: 0xffb46e, eye: 0xffc46a, print: 0.2, paw: 'hoof' },
  cheetah: { shadow: [1.1, 0.44], ring: 0xffe27a, eye: 0xe0ff80, print: 0.23, paw: 'cat' },
};

/** How long a print stays (s) and how long of that it spends fading out. */
export const PRINT_LIFE = 7;
const PRINT_FADE = 3;
const PRINT_ALPHA = 0.72;
const PRINTS = 32;
/** The eyeshine glow's size (m) per kind. */
const EYE_SIZE = { wolf: 0.1, boar: 0.11, cheetah: 0.095 };

/* ------------------------------------------------------------------ */
/* Textures: drawn once in code (no canvas), shared by every pet.      */
/* ------------------------------------------------------------------ */

const N = 64;
const texCache = {};

function alphaTex(key, fn) {
  if (texCache[key]) return texCache[key];
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const v = (j + 0.5) / N;
      const a = clamp(fn(u, v), 0, 1);
      const o = (j * N + i) * 4;
      data[o] = data[o + 1] = data[o + 2] = 255;
      data[o + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  texCache[key] = tex;
  return tex;
}

/** A soft dark oval, darkest under the body. */
const shadowTex = () =>
  alphaTex('shadow', (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    return Math.pow(1 - smooth(0.15, 1, d), 1.6);
  });

/** A thin ring broken into eight dashes, with a faint wash inside. */
const ringTex = () =>
  alphaTex('ring', (u, v) => {
    const x = u - 0.5;
    const y = v - 0.5;
    const d = Math.hypot(x, y) * 2;
    const band = smooth(0.78, 0.86, d) * (1 - smooth(0.9, 0.97, d));
    const ang = Math.atan2(y, x);
    const dash = smooth(-0.25, 0.25, Math.cos(ang * 8));
    const wash = smooth(0.35, 0.86, d) * (1 - smooth(0.86, 0.9, d)) * 0.18;
    return band * (0.35 + 0.65 * dash) + wash;
  });

/** A round soft glow for the eyes. */
const glowTex = () =>
  alphaTex('glow', (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    return Math.pow(1 - smooth(0, 1, d), 2.2) + (1 - smooth(0, 0.22, d)) * 0.6;
  });

const ell = (u, v, cx, cy, rx, ry) => 1 - smooth(0.75, 1.05, Math.hypot((u - cx) / rx, (v - cy) / ry));

/**
 * Prints, toes towards low v (the plane is laid so low v points the way the pet walks).
 * claw: a wolf's four oval toes with claw marks; cat: rounder toes, set wider; hoof: two cloven halves and dew claws.
 */
const printTex = (shape) =>
  alphaTex(`print-${shape}`, (u, v) => {
    let a = 0;
    if (shape === 'hoof') {
      for (const s of [-1, 1]) {
        a = Math.max(a, ell(u, v, 0.5 + s * 0.15, 0.42, 0.13, 0.3) * (1 - ell(u, v, 0.5 + s * 0.15, 0.48, 0.06, 0.18) * 0.5));
        a = Math.max(a, ell(u, v, 0.5 + s * 0.3, 0.88, 0.06, 0.06) * 0.75);
      }
      return a;
    }
    const cat = shape === 'cat';
    // Main pad: wider than tall, a little lobed at the back.
    a = Math.max(a, ell(u, v, 0.5, 0.66, cat ? 0.22 : 0.2, cat ? 0.17 : 0.18));
    a = Math.max(a, ell(u, v, 0.5, 0.78, 0.13, 0.08) * 0.9);
    const toes = cat ? [-0.24, -0.09, 0.09, 0.24] : [-0.2, -0.075, 0.075, 0.2];
    toes.forEach((x, k) => {
      const outer = k === 0 || k === 3;
      const ty = (outer ? 0.4 : 0.3) + (cat ? 0.02 : 0);
      a = Math.max(a, ell(u, v, 0.5 + x, ty, cat ? 0.085 : 0.075, cat ? 0.085 : 0.1));
      // Claws: a wolf's always show; a cheetah's never fully retract, so a fainter tip.
      a = Math.max(a, ell(u, v, 0.5 + x * 1.08, ty - (cat ? 0.12 : 0.15), 0.025, 0.035) * (cat ? 0.55 : 0.85));
    });
    return a;
  });

/* ------------------------------------------------------------------ */
/* Footfalls                                                           */
/* ------------------------------------------------------------------ */

/**
 * Whether a leg's foot came down as the stride went from `prev` to `cur` (radians, either may wrap): how far the stride
 * has run since it landed (radians), or -1. A foot is lifted while cos(stride + leg phase) > 0 (animatePet), so it lands
 * as that angle passes π/2. A jump of maxStep or more is not a step: for another hunter's pet, half a turn (a late
 * pose can run its stride back a little); its owner's screen, whose stride only runs forward, takes up to a whole turn,
 * so a slow frame there still leaves its prints.
 */
export function footfall(prev, cur, legPhase, maxStep = Math.PI) {
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return -1;
  const d = (((cur - prev) % TAU) + TAU) % TAU;
  if (d <= 0 || d >= maxStep) return -1;
  const to = (((Math.PI / 2 - legPhase - prev) % TAU) + TAU) % TAU;
  return to > 0 && to <= d ? d - to : -1;
}

/** How dark it is for eyeshine: World 1's night, or the gloom of a den or hall. */
export function eyeshineLevel(game) {
  const sky = game?.sky;
  const dark = Math.max(Number(sky?.night) || 0, sky?.indoors || game?.world?.realm === 'cave' ? 0.85 : 0);
  return smooth(0.2, 0.85, dark);
}

/** Whether the eyes are mid-blink at world time t: about every four seconds, for a tenth of one. */
export function blinking(t, seed) {
  const f = (((t + seed * 1.37) / 4.3) % 1 + 1) % 1;
  return f < 0.028;
}

/* ------------------------------------------------------------------ */
/* The layer                                                           */
/* ------------------------------------------------------------------ */

function fadeMaterial(map, color) {
  const mat = new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade;');
  };
  mat.customProgramCacheKey = () => 'pet-print-fade';
  return mat;
}

function flatPlane() {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

/**
 * The layer for one pet: w is skillcast's pet record (model, mesh, x, y, z, yaw, legPh, atk). Call update each frame
 * after the pet is posed; dispose when it is sent home.
 */
export function attachPetFx(game, w) {
  const kind = w.model?.kind;
  const look = PET_FX[kind] || PET_FX.wolf;
  const scale = w.model?.root?.scale?.x || 1;
  const group = new THREE.Group();
  group.name = `pet-fx-${kind}`;
  game.scene?.add(group);

  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex(), color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const shadow = new THREE.Mesh(flatPlane(), shadowMat);
  shadow.renderOrder = 1;
  group.add(shadow);

  const ringMat = new THREE.MeshBasicMaterial({ map: ringTex(), color: look.ring, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const ring = new THREE.Mesh(flatPlane(), ringMat);
  ring.renderOrder = 2;
  group.add(ring);

  // Paw prints: one instanced draw, its own small pool, each print fading on its own.
  const printGeo = flatPlane();
  const fades = new Float32Array(PRINTS);
  printGeo.setAttribute('aFade', new THREE.InstancedBufferAttribute(fades, 1));
  const prints = new THREE.InstancedMesh(printGeo, fadeMaterial(printTex(look.paw), 0x1e1710), PRINTS);
  prints.frustumCulled = false;
  prints.renderOrder = 1;
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < PRINTS; i++) prints.setMatrixAt(i, hide);
  prints.instanceMatrix.needsUpdate = true;
  game.scene?.add(prints);
  const stamps = new Array(PRINTS).fill(null);
  let next = 0;

  // Eyeshine: two soft glows riding the head joint, so they follow every turn and lunge of the head.
  const eyeMat = new THREE.SpriteMaterial({ map: glowTex(), color: look.eye, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const eyes = (w.model?.eyes || []).map((p) => {
    const s = new THREE.Sprite(eyeMat);
    s.position.copy(p);
    s.position.z += 0.012;
    s.scale.setScalar(EYE_SIZE[kind] || 0.1);
    s.renderOrder = 3;
    s.visible = false;
    w.model.parts.head.add(s);
    return s;
  });
  const seed = (kind || 'wolf').length * 1.7;
  // Where each foot sits under the pet at rest (pet space, m): a print goes there, from the pose every screen shares.
  const feet = (w.model?.parts?.legs || []).map((leg) => {
    const body = w.model.parts.body.position;
    return {
      leg,
      x: (body.x + leg.up.position.x + leg.low.position.x) * scale,
      z: (w.model.rest.bodyZ + leg.up.position.z + leg.low.position.z) * scale,
    };
  });

  const tmp = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let lastStride = null;

  const groundAt = (x, z, near) => {
    const h = game.world?.heightAt?.(x, z);
    // Beyond a pounce's height off the ground (1.6 m) it is standing on something the terrain does not know of.
    return Number.isFinite(h) && Math.abs(h - near) < 2 ? h : near;
  };
  const wet = (x, z) => !!game.world?.isWater?.(x, z);

  function stamp(x, z, y, yaw, t) {
    const i = next;
    next = (next + 1) % PRINTS;
    stamps[i] = { x, y, z, yaw, t };
    q.setFromAxisAngle(up, yaw);
    const s = look.print * scale;
    m4.compose(tmp.set(x, y + 0.025, z), q, new THREE.Vector3(s, 1, s));
    prints.setMatrixAt(i, m4);
    prints.instanceMatrix.needsUpdate = true;
  }

  const fx = {
    group,
    shadow,
    ring,
    prints,
    eyes,
    stamps,
    /** Places everything for this frame. t: World 1's clock (s), shared by every screen. */
    update(_game, pet, dt, t = sceneClock()) {
      const shown = pet.mesh?.visible !== false;
      group.visible = shown;
      const x = pet.x;
      const z = pet.z;
      const ground = groundAt(x, z, pet.y);
      const air = Math.max(0, pet.y - ground);
      const inWater = wet(x, z);

      // Contact shadow: thinner and smaller as it leaves the ground; none on water.
      const lift = clamp(1 - air / 1.6, 0, 1);
      shadow.visible = !inWater;
      shadow.position.set(x, ground + 0.03, z);
      shadow.rotation.y = pet.yaw;
      shadow.scale.set(look.shadow[1] * scale * (0.7 + 0.3 * lift), 1, look.shadow[0] * scale * (0.7 + 0.3 * lift));
      shadowMat.opacity = 0.34 * (0.35 + 0.65 * lift);

      // Companion ring: turns on the world clock, swells a little and brightens on a bite and under the pack howl.
      const atk = clamp(Number(pet.atk) || 0, 0, 1);
      const pack = game.player?.packT > 0 ? 1 : 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + seed);
      ring.position.set(x, (inWater ? pet.y : ground) + 0.04, z);
      ring.rotation.y = t * 0.35 + seed;
      ring.scale.setScalar((1.35 + atk * 0.25 + pack * 0.1) * scale);
      ringMat.opacity = 0.2 + pulse * 0.06 + atk * 0.35 + pack * 0.2;

      // Eyeshine: grows with the dark, shuts for a blink, flares a touch when it lunges.
      const glow = eyeshineLevel(game) * (blinking(t, seed) ? 0 : 1);
      eyeMat.opacity = glow * (0.75 + 0.25 * atk);
      for (const e of eyes) e.visible = glow > 0.01;

      // Paw prints, stamped where a foot came down while it walks on dry ground. A screen that is told the stride only
      // now and then (another hunter's pet) sees the landing late: the print goes back along the pet's path to where
      // the foot fell, so every screen puts it on the same spot at the same moment.
      const stride = Number(pet.legPh);
      const spd = Number(pet.spd) || 0;
      const pace = Math.min(1.6, spd / 6);
      if (shown && pace > 0.15 && air < 0.25 && (!pet.pounce || kind === 'boar') && lastStride != null) {
        const rate = petStrideRate(kind, pace);
        const sy = Math.sin(pet.yaw);
        const cy = Math.cos(pet.yaw);
        for (const foot of feet) {
          const since = footfall(lastStride, stride, petLegPhase(kind, pace, foot.leg), pet.puppet ? Math.PI : TAU);
          if (since < 0) continue;
          const ago = since / rate;
          const back = spd * ago;
          const px = x + foot.x * cy + foot.z * sy - sy * back;
          const pz = z - foot.x * sy + foot.z * cy - cy * back;
          if (wet(px, pz)) continue;
          stamp(px, pz, groundAt(px, pz, pet.y), pet.yaw, t - ago);
        }
      }
      lastStride = Number.isFinite(stride) ? stride : null;

      let any = false;
      for (let i = 0; i < PRINTS; i++) {
        const s = stamps[i];
        const age = s ? t - s.t : Infinity;
        const f = age >= 0 && age < PRINT_LIFE ? clamp((PRINT_LIFE - age) / PRINT_FADE, 0, 1) * PRINT_ALPHA : 0;
        if (!f && s) {
          stamps[i] = null;
          prints.setMatrixAt(i, hide);
          prints.instanceMatrix.needsUpdate = true;
        }
        if (fades[i] !== f) {
          fades[i] = f;
          any = true;
        }
      }
      if (any) printGeo.attributes.aFade.needsUpdate = true;
    },
    dispose() {
      game.scene?.remove(group);
      game.scene?.remove(prints);
      for (const e of eyes) e.parent?.remove(e);
      shadow.geometry.dispose();
      ring.geometry.dispose();
      printGeo.dispose();
      shadowMat.dispose();
      ringMat.dispose();
      prints.material.dispose();
      eyeMat.dispose();
    },
  };
  return fx;
}
