import * as THREE from 'three';
import { blaze, crater, geyser, gust, later, rupture, shock, upheaval, wave } from './impactFx.js';
import { monsterEvents } from './monsterDice.js';
import { soilOf } from './strikeFx.js';
import * as WYRM from './grand/specials/sunwyrm.js';
import * as LORD from './grand/specials/undyinglord.js';
import * as FARROWS from './grand/specials/farrows.js';
import * as BOLO from './grand/specials/strongman.js';
import * as BLOT from './grand/specials/inkblot.js';
import * as CREASE from './grand/specials/foldedknight.js';
import * as MATE from './grand/specials/paperqueen.js';
import * as CRANES from './grand/specials/cranewyrm.js';
import * as END from './grand/specials/unfinished.js';
import * as MIDNIGHT from './grand/specials/ringmaster.js';
import * as CAROUSEL from './grand/specials/dapplegrin.js';
import * as SEER from './grand/specials/pennyseer.js';
import { show as vaelith } from './gidra/specials/vaelith.js';
import { show as oruyen } from './gidra/specials/oruyen.js';
import { show as karthoum } from './gidra/specials/karthoum.js';

/**
 * What is seen and heard of each boss's signature attack (src/data/bossSpecials.js): the light it draws in as it winds
 * up, whatever it throws, and what each mark does to the ground as it lands.
 *
 *   color, flare   its marks' colour, and the light in the boss as it winds up
 *   start(c)       once, as the cast begins to show; tick(c, dt) every frame; land(c, mark, i) as each mark lands
 *
 * `c` is the cast (src/entities/bossSpecials.js): `c.s` seconds from the start of the strike, `c.b` where the boss stood,
 * faced and aimed, `c.y` the floor. All dice are the cast's own, so every screen throws the same stones.
 */
const TAU = Math.PI * 2;
const { sin, cos, min, max, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => u * u * (3 - 2 * u);
const off = (x, z, yaw, fwd, side = 0) => [x + sin(yaw) * fwd + cos(yaw) * side, z + cos(yaw) * fwd - sin(yaw) * side];

const tone = (c, ...a) => c.g.audio.tone(...a);
const shake = (c, amt) => {
  const P = c.g.player?.pos;
  if (P && Math.hypot(P.x - c.m.x, P.z - c.m.z) < 40) c.g.shake(amt);
};
/** Once in a cast, at `s`. */
const once = (c, name, s, fn) => {
  if (c.s < s || c[name]) return;
  c[name] = true;
  if (c.s < s + 0.4) fn();
};
const wpos = (o) => o.getWorldPosition(new THREE.Vector3());

/** Motes drawn in to a point through the windup, faster as it fills. */
function gather(c, at, colors, { rate = 40, r = 3.4, size = 0.12, glow = 0, from = 0 } = {}) {
  const u = 1 + c.s / c.wind;
  if (c.phase !== 'wind' || u < from) return;
  for (const { R } of monsterEvents(c.m, 'specialgather', rate)) {
    const a = R() * TAU;
    const el = (R() - 0.35) * 1.6;
    const d = r * (0.7 + R() * 0.6);
    const life = 0.34 + R() * 0.16;
    const [dx, dy, dz] = [cos(a) * cos(el) * d, sin(el) * d, sin(a) * cos(el) * d];
    c.g.vfx.spark(at.x + dx, at.y + dy, at.z + dz, -dx / life, -dy / life, -dz / life, colors[(R() * colors.length) | 0], size, life, 0);
  }
  if (glow) c.g.vfx.glowNow(at.x, at.y, at.z, colors[0], glow * (0.4 + u), 0.35 + u * 0.55);
}

/** Things welling up out of the marks before they land. */
function simmer(c, colors, { rate = 30, up = 1.6, size = 0.1, g = -0.6, only = null } = {}) {
  if (c.phase !== 'wind' && c.s > 1) return;
  const live = c.marks.filter((k) => !k.landed && (!only || only(k.mark)));
  if (!live.length) return;
  for (const { R } of monsterEvents(c.m, 'specialsimmer', rate)) {
    const [x, z] = inside(live[(R() * live.length) | 0].mark, R);
    c.g.fx.emit(x, c.y + 0.1, z, (R() - 0.5) * 0.6, up * (0.6 + R() * 0.8), (R() - 0.5) * 0.6, colors[(R() * colors.length) | 0], size, 0.6, g);
  }
}

/** A spot somewhere in a mark. */
function inside(k, R) {
  if (k.shape === 'line') return off(k.x, k.z, k.yaw, R() * k.l, (R() - 0.5) * k.w * 0.9);
  const r = Math.sqrt(k.r0 * k.r0 + R() * (k.r * k.r - k.r0 * k.r0));
  return off(k.x, k.z, (k.yaw || 0) + (k.shape === 'cone' ? (R() - 0.5) * 2 * k.a : R() * TAU), r);
}

// ------------------------------------------------------------------------------------------------ things thrown

const GHOST_VERT = 'varying vec3 vN, vV; varying float vH; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vH = w.y; gl_Position = projectionMatrix * viewMatrix * w; }';
const GHOST_FRAG = `uniform vec3 uCol, uHot; uniform float uA, uT, uBody; varying vec3 vN, vV; varying float vH;
  void main(){
    float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.7);
    float wisp = 0.75 + 0.25 * sin(vH * 3.1 - uT * 7.0);
    gl_FragColor = vec4(mix(uCol, uHot, rim * 0.8), clamp(uBody + rim, 0.0, 1.0) * wisp * uA);
    #include <colorspace_fragment>
  }`;
const newGhostMat = (color, hot, light, body) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: GHOST_VERT, fragmentShader: GHOST_FRAG,
  uniforms: { uCol: { value: new THREE.Color(color) }, uHot: { value: new THREE.Color(hot) }, uA: { value: 0 }, uT: { value: 0 }, uBody: { value: body } },
});

const ghostMats = new Map();
/**
 * A ghost's look, kept and used again once `free()` gives it back. `light`: it is made of light, and brightens what is
 * behind it; otherwise of shadow, and hides it.
 */
function ghostMat(color, hot, light = true, body = light ? 0.3 : 0.62) {
  const key = `${color}:${hot}:${light}:${body}`;
  const idle = ghostMats.get(key) || ghostMats.set(key, []).get(key);
  const mat = idle.pop() || newGhostMat(color, hot, light, body);
  mat.uniforms.uA.value = 0;
  mat.free = () => idle.push(mat);
  return mat;
}

/** A see-through copy of a body or a weapon, as it stands now. It shares the shapes of what it copies. */
function ghostOf(source, mat) {
  source.updateWorldMatrix(true, true);
  const copy = source.clone(true);
  const drop = [];
  copy.traverse((o) => {
    if (o.isLight || o.isSprite || o.isPoints || o.visible === false) drop.push(o);
    else if (o.isMesh) {
      o.material = mat;
      o.castShadow = o.receiveShadow = false;
      o.renderOrder = 6;
    }
  });
  for (const o of drop) o.parent?.remove(o);
  source.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
  return copy;
}

/** The thing itself (a weapon out of its owner's hand), in its own colours, free to be moved about. */
function loose(source) {
  source.updateWorldMatrix(true, true);
  const copy = source.clone(true);
  source.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
  return copy;
}

/** Put a thing in the world until `run(s, o)` says it is done. `s` is the cast's own clock. */
function prop(c, o, run, done = null) {
  const { scene } = c.g;
  scene.add(o);
  const end = () => {
    scene.remove(o);
    done?.();
  };
  return c.g.vfx.add({
    s: c.s,
    update(dt) {
      this.s += dt;
      // Broken off or cleared with the boss: it goes too.
      return c.m.special === c && !c.broken && run(this.s, o, dt) !== false;
    },
    dispose: end,
  });
}

const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(shapes.box, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
};
const shapes = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.IcosahedronGeometry(1, 1),
  // A spine or a feather, point first along +z.
  dart: new THREE.ConeGeometry(0.5, 1, 5).rotateX(PI / 2),
};
const mats = new Map();
const solid = (color, glow = 0) => {
  const key = `${color}:${glow}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, emissive: glow || 0x000000 }));
  return mats.get(key);
};

/** Something flying in an arc to (x, z), there at `at`; it sticks in the floor a while, then sinks. */
function dart(c, from, x, z, at, { fly = 0.4, high = 3, color = 0xffffff, glow = 0, w = 0.3, len = 1.5, flat = 1, stay = 0.7, trail = 0 } = {}) {
  const o = new THREE.Mesh(shapes.dart, solid(color, glow));
  o.scale.set(w, w * flat, len);
  o.visible = false;
  const to = new THREE.Vector3(x, c.y + len * 0.3, z);
  const a = new THREE.Vector3(from.x, from.y, from.z);
  const tail = trail ? c.g.vfx.trail(trail, { width: w * 0.8, life: 0.2, step: 0.15 }) : null;
  prop(c, o, (s) => {
    const u = (s - at) / fly + 1;
    if (u < 0) return true;
    if (u < 1) {
      o.visible = true;
      o.position.lerpVectors(a, to, u);
      o.position.y += sin(u * PI) * high;
      const e = min(1, u + 0.02);
      const ahead = a.clone().lerp(to, e);
      ahead.y += sin(e * PI) * high;
      o.lookAt(ahead);
      tail?.add(o.position.x, o.position.y, o.position.z);
      return true;
    }
    o.position.copy(to);
    o.position.y -= max(0, (s - at - stay) / 0.35) * len;
    return s < at + stay + 0.35;
  }, () => tail?.end());
}

const CORNERS = [0, PI / 2, PI, PI * 1.5];

// ------------------------------------------------------------------------------------------------ the shows

const LAVA = [0xffe08a, 0xff8a24, 0xe23a08];
const ICE = [0xe9fbff, 0x9fe0ff, 0x5aa8e8];
const WATER = [0xe8fbff, 0x8adcee, 0x3f9cc4];
const DUSK = [0xf0dcff, 0xb06aff, 0x6a2ad8];
const GOLD = [0xfff6d0, 0xffd45a, 0xf0a020];
const SHADE = [0xe0c8ff, 0x8a4ae0, 0x2c1048];
const WISP = [0xeafff2, 0x7dffc0, 0x2fae88];
const STORM = [0xffffff, 0xb8e4ff, 0x5a9cff];
const HELL = [0xffe0a0, 0xff5a24, 0xb01020];

/** A hot column out of the ground: lava. */
function spout(c, x, z, r) {
  const { g } = c;
  crater(g, x, c.y, z, r * 0.9, { chips: [0x3a2a24, 0x57382c], dust: 0x6a4a3c, hot: 0xff6a1a });
  g.vfx.prism(x, c.y, z, { color: 0xff5a12, core: 0xffe08a, w: r * 0.85, h: 6.5, taper: 0.5, rise: 0.1, hold: 0.34, fall: 0.4, flicker: true, alpha: 0.95 });
  g.vfx.plume(x, c.y + 0.4, z, { color: [LAVA[1], LAVA[0]], count: 9, spread: r * 0.3, out: 1, up: 9, size: 0.8 + r * 0.2, life: 0.7, grow: 1.5, alpha: 0.9, lift: -5, drag: 0.7, hot: 1, tall: 3 });
  g.vfx.plume(x, c.y + 3, z, { color: [0x2a2422, 0x3c302c], count: 5, spread: r * 0.4, out: 0.9, up: 4, size: 1.1, life: 1.5, grow: 2.4, alpha: 0.4, lift: 1.2, stagger: 0.2 });
  g.vfx.sparks(x, c.y + 0.8, z, LAVA, 26, 4, 0.15, 1.1, 11, 9);
  g.vfx.scorch(x, z, r, 0xff5a12, 0.6, 3);
  g.vfx.flash(x, c.y + 2, z, 0xff7a24, 4, 0.3, 14);
}

/** A row of ice breaking up through the floor. */
function iceSpike(c, x, z, h, lean, w = 0.9) {
  const { g } = c;
  g.vfx.prism(x, c.y - 0.1, z, {
    solid: true, kind: 'ice', color: 0x7cc8f2, core: 0xf2fdff, w, h, tilt: lean, rise: 0.09, hold: 0.75, fall: 0.35, glow: true,
    onShatter: (px, py, pz) => g.vfx.debris(px, py, pz, { color: ICE, count: 6, speed: 3, size: [0.08, 0.26], up: 2.6, life: 1 }),
  });
}

/** Fire standing along a line on the ground. */
function fireLine(c, k, [core, flame, smoke], { n = 6, tall = 1, secs = 0.14 } = {}) {
  for (let i = 0; i < n; i++) {
    later(c.g, (i / n) * secs, () => {
      const [x, z] = off(k.x, k.z, k.yaw, ((i + 0.5) / n) * k.l);
      c.g.vfx.plume(x, c.y + 0.3, z, { color: [flame, core], count: 4, spread: k.w * 0.32, out: 0.6, up: 5 * tall, size: 1.1, life: 0.6, grow: 1.5, alpha: 0.88, lift: 2.4, drag: 1.1, hot: 1 });
      if (i % 2) c.g.vfx.plume(x, c.y + 1.6, z, { color: [smoke], count: 2, spread: 0.5, out: 0.5, up: 2.6, size: 1, life: 1.3, grow: 2.2, alpha: 0.32, lift: 1.4 });
      c.g.vfx.sparks(x, c.y + 0.4, z, [core, flame], 7, 2, 0.11, 0.8, -1, 4.6 * tall);
    });
  }
}

export const SHOWS = {
  giantrat: {
    color: 0xb3ef48, flare: [0.14, 0.23, 0.02], plate: 3.5,
    land(c, mark, i) {
      const { g, y } = c;
      const { x, z, r } = mark;
      const n = i ? 14 : 1;
      for (let j = 0; j < n; j++) {
        const a = j * 2 * PI / n;
        column(c, x + Math.cos(a) * (i ? 3.9 : 0), z + Math.sin(a) * (i ? 3.9 : 0), i ? 0.78 : r, i ? 2 : 3, 0x98dc3d);
      }
      g.vfx.ring(x, y + 0.12, z, { color: 0xd5ff88, r0: i ? mark.r0 : 0.1, r1: r, life: 0.4, thick: 0.14 });
      tone(c, i ? 86 : 140, 0.45, 'sawtooth', 0.1, -65);
    },
  },
  ...(WYRM.show && { sunwyrm: WYRM.show }),
  ...(LORD.show && { undyinglord: LORD.show }),
  pennyseer: SEER.show,
  dapplegrin: CAROUSEL.show,
  farrows: FARROWS.show,
  ringmaster: MIDNIGHT.show,
  strongman: BOLO.show,
  inkblot: BLOT.show,
  foldedknight: CREASE.show,
  paperqueen: MATE.show,
  cranewyrm: CRANES.show,
  unfinished: END.show,
  vaelith, oruyen, karthoum,
  giantbudgedragon: {
    color: 0xff9a3a, flare: [0.32, 0.14, 0.02], plate: 7,
    tick(c) {
      const { g, m, b } = c;
      once(c, 'up', 0.03, () => {
        shock(g, b.x, c.y, b.z, 0xd9c9a0, 3);
        gust(g, b.x, c.y, b.z, b.yaw + PI, 3, soilOf(m.type), { wide: 1.4 });
        tone(c, 130, 0.5, 'square', 0.12, 260);
      });
      // His shadow closes on the mark.
      if (c.s > 0.1 && c.s < 0.8) {
        for (const { R } of monsterEvents(m, 'whistle', 50)) g.vfx.spark(m.x + (R() - 0.5) * 4, c.y + 3 + R() * 5, m.z + (R() - 0.5) * 4, 0, 6, 0, 0xffe6b0, 0.09, 0.25, 0);
      }
    },
    land(c, k, i) {
      const { g, m } = c;
      const soil = soilOf(m.type);
      if (!i) {
        crater(g, k.x, c.y, k.z, k.r, soil);
        shock(g, k.x, c.y, k.z, 0xffc070, k.r);
        g.vfx.ring(k.x, c.y + 0.2, k.z, { color: 0xfff0c8, r0: 1, r1: k.r * 1.25, life: 0.4, thick: 0.3, gain: 0.8 });
        g.vfx.flash(k.x, c.y + 2, k.z, 0xffb050, 3, 0.25, 16);
        tone(c, 42, 0.6, 'square', 0.22, -14);
        shake(c, 0.9);
      } else {
        upheaval(g, k.x, c.y, k.z, k.r0, k.r, soil, { n: 14, secs: 0.16 });
        g.vfx.ring(k.x, c.y + 0.15, k.z, { color: 0xffc070, r0: k.r0, r1: k.r * 1.1, life: 0.45, thick: 0.18, gain: 0.7 });
        tone(c, 70, 0.4, 'sawtooth', 0.12, -30);
        shake(c, 0.4);
      }
    },
  },

  darksycledragon: {
    color: 0xb25cff, flare: [0.22, 0.05, 0.42], plate: 7,
    tick(c) {
      gather(c, { x: c.b.ax, y: c.y + 0.6, z: c.b.az }, DUSK, { rate: 46, r: 5.4, glow: 1.4 });
      simmer(c, DUSK, { rate: 34, only: (k) => k.r0 > 0 });
    },
    land(c, k, i) {
      const { g } = c;
      if (!i) {
        // The cage: two rows of crystal leaning in over the hunter.
        for (let n = 0; n < 16; n++) {
          const a = (n / 16) * TAU + 0.1;
          const r = n % 2 ? 4.9 : 3.8;
          const [x, z] = [k.x + cos(a) * r, k.z + sin(a) * r];
          g.vfx.prism(x, c.y - 0.1, z, {
            solid: true, kind: 'ice', color: 0x7a3cff, core: 0xf0dcff, w: n % 2 ? 0.8 : 1.05, h: n % 2 ? 2.4 : 4.2, tilt: 0.2, rise: 0.1, hold: 0.82, fall: 0.16, glow: true, delay: (n % 4) * 0.02,
            onShatter: (px, py, pz) => {
              g.vfx.debris(px, py, pz, { color: DUSK, count: 5, speed: 6, size: [0.1, 0.34], up: 2.5, life: 1.1, dir: { x: k.x - px, z: k.z - pz } });
              g.vfx.sparks(px, py, pz, DUSK, 5, 4, 0.12, 0.5, 5, 1);
            },
          });
          if (n % 2 === 0) g.vfx.plume(x, c.y + 0.1, z, { color: [0x5a4a78], count: 2, spread: 0.6, out: 1.2, up: 1.4, size: 0.8, life: 0.9, grow: 2, alpha: 0.34 });
        }
        g.vfx.ring(k.x, c.y + 0.1, k.z, { color: 0xb25cff, r0: k.r0, r1: k.r * 1.2, life: 0.5, thick: 0.25, gain: 0.8 });
        g.vfx.flash(k.x, c.y + 2, k.z, 0xb25cff, 4, 0.3, 16);
        tone(c, 420, 0.5, 'triangle', 0.14, 380);
        shake(c, 0.45);
      } else {
        g.vfx.glow(k.x, c.y + 1.4, k.z, 0xe0b8ff, 5.5, 0.35, { grow: 0.8 });
        for (let n = 0; n < 7; n++) {
          const a = (n / 7) * TAU + 0.4;
          g.vfx.bolt({ x: k.x + cos(a) * 4.4, y: c.y + 2.6, z: k.z + sin(a) * 4.4 }, { x: k.x, y: c.y + 0.5, z: k.z }, { color: 0xc890ff, width: 0.2, seg: 7, life: 0.26 });
        }
        shock(g, k.x, c.y, k.z, 0xb25cff, k.r * 1.2);
        g.vfx.sparks(k.x, c.y + 0.8, k.z, DUSK, 34, 8, 0.15, 0.7, 6, 3);
        g.vfx.flash(k.x, c.y + 2, k.z, 0xe0b8ff, 6, 0.3, 18);
        tone(c, 900, 0.35, 'square', 0.1, -700);
        shake(c, 0.6);
      }
    },
  },

  volcanum: {
    color: 0xff5a12, flare: [0.42, 0.12, 0.01], plate: 9,
    tick(c) {
      simmer(c, LAVA, { rate: 60, up: 2.6, size: 0.14 });
    },
    land(c, k, i) {
      if (!i) {
        const [x, z] = off(c.b.x, c.b.z, c.b.yaw, 3.6);
        crater(c.g, x, c.y, z, 3, soilOf(c.m.type));
        rupture(c.g, x, c.y, z, Math.atan2(k.x - x, k.z - z), 0, Math.hypot(k.x - x, k.z - z), soilOf(c.m.type), { w: 1.8, secs: 0.05 });
      }
      spout(c, k.x, k.z, k.r);
      tone(c, 60 + i * 5, 0.5, 'sawtooth', 0.16, 40);
      shake(c, i ? 0.25 : 0.6);
    },
  },

  yetiking: {
    color: 0x7fd4ff, flare: [0.08, 0.26, 0.42], plate: 14,
    tick(c) {
      gather(c, wpos(c.m.model.parts.head).setY(c.y + 11), ICE, { rate: 44, r: 4.5, size: 0.16, glow: 2 });
      simmer(c, ICE, { rate: 30, up: 1.2 });
    },
    land(c, k, i) {
      const { g } = c;
      if (!i) {
        const [x, z] = off(k.x, k.z, k.yaw, 3);
        crater(g, x, c.y, z, 3.2, { chips: ICE, dust: 0xe4f2fa });
      }
      const n = 5 + i * 2;
      const mid = (k.r0 + k.r) / 2;
      for (let j = 0; j < n; j++) {
        const a = k.yaw + ((j + 0.5) / n - 0.5) * 2 * k.a * 0.94;
        const r = mid + (j % 2 ? 1.5 : -1.3);
        const [x, z] = off(k.x, k.z, a, r);
        iceSpike(c, x, z, (3.4 + i * 0.7) * (j % 2 ? 0.75 : 1.1), 0.24, 1 + i * 0.12);
        if (j % 2 === 0) g.vfx.crack(x, z, 1.7, { hot: 0x7fd4ff, life: 3 });
        g.vfx.plume(x, c.y + 0.2, z, { color: [0xf2f9ff, 0xcfe6f4], count: 3, spread: 0.8, out: 1.6, up: 3.2, size: 1.1, life: 1.1, grow: 2.2, alpha: 0.5, lift: -0.8, drag: 1.4, dir: { x: sin(a) * 3, z: cos(a) * 3 } });
      }
      const [fx, fz] = off(k.x, k.z, k.yaw, mid);
      g.vfx.debris(fx, c.y + 0.4, fz, { color: ICE, count: 12, speed: 6, size: [0.12, 0.42], up: 6.5, spread: 2, life: 1.8 });
      g.vfx.flash(fx, c.y + 2, fz, 0x9fe0ff, 4, 0.25, 16);
      tone(c, 180 - i * 25, 0.4, 'square', 0.14, -90);
      tone(c, 1200, 0.2, 'triangle', 0.05, -500);
      shake(c, 0.55);
    },
  },

  grandiose: {
    color: 0x3fd0ff, flare: [0.02, 0.18, 0.26], plate: 10,
    tick(c) {
      const { g, b, m } = c;
      // The water boils where he went under.
      if (c.s > -c.wind * 0.55 && c.s < 0.1) {
        for (const { R } of monsterEvents(m, 'boil', 40)) {
          const [x, z] = off(b.x, b.z, R() * TAU, R() * 6);
          g.vfx.spark(x, m.y + 0.3, z, 0, 2.5 + R() * 3, 0, WATER[(R() * 3) | 0], 0.14, 0.6, 9);
        }
      }
      once(c, 'under', -c.wind * 0.42, () => {
        g.vfx.ring(b.x, m.y + 0.3, b.z, { color: WATER[0], r0: 1, r1: 9, life: 0.8, thick: 0.2, gain: 0.5 });
        geyser(g, b.x, m.y, b.z, 3, { tall: 0.5 });
        tone(c, 90, 0.7, 'sine', 0.16, -50);
      });
      once(c, 'breach', 0.12, () => {
        for (let n = 0; n < 6; n++) geyser(g, ...pt(b.x, m.y, b.z, (n / 6) * TAU, 3.4), 2.2, { tall: 0.9 });
        column(c, b.x, b.z, 4.5, 11);
        g.vfx.flash(b.x, m.y + 4, b.z, 0x8adcee, 4, 0.3, 20);
        tone(c, 70, 0.9, 'sawtooth', 0.2, 60);
        shake(c, 0.6);
      });
      // Water streams off him while he is in the air.
      if (c.s > 0.15 && c.s < 0.75) {
        for (const { R } of monsterEvents(m, 'streams', 60)) {
          const [x, z] = off(m.x, m.z, m.yaw, (R() - 0.4) * 9, (R() - 0.5) * 3);
          g.vfx.spark(x, m.y + 4 + R() * 5, z, 0, -2, 0, WATER[(R() * 3) | 0], 0.16, 0.6, 12);
        }
      }
    },
    land(c, k, i) {
      const { g, m } = c;
      wave(g, k.x, c.y, k.z, k.yaw, 5, k.r, { w: i ? 5.5 : 7.5, color: 0x3f9cc4, tall: i ? 1.2 : 1.9, secs: 0.28 });
      for (const side of [-1, 1]) wave(g, k.x, c.y, k.z, k.yaw + side * k.a * 0.62, 7, k.r - 2, { w: 4, color: 0x5ab8d8, tall: i ? 0.8 : 1.2, secs: 0.28 });
      if (!i) {
        crater(g, ...at3(off(k.x, k.z, k.yaw, 6), c.y), 4, { chips: WATER, dust: 0xcfeaf2 });
        for (let n = 0; n < 5; n++) column(c, ...off(k.x, k.z, k.yaw + (n - 2) * 0.5, 7), 2.6, 7);
        g.vfx.flash(k.x, c.y + 3, k.z, 0x8adcee, 5, 0.35, 24);
        tone(c, 38, 1, 'square', 0.24, -8);
        shake(c, 1);
      } else {
        tone(c, 120, 0.7, 'sawtooth', 0.09, -60);
        shake(c, 0.35);
      }
    },
  },

  sobekar: {
    color: 0x4fd0b0, flare: [0.05, 0.2, 0.15], plate: 11,
    tick(c) {
      const { g, m } = c;
      simmer(c, [0x9ad8c8, 0x6a5a3c, 0xe8fbff], { rate: 26, up: 1.4 });
      if (c.s < 0 || c.s > 0.95) return;
      // Water and mud flung round him as he turns over.
      for (const { R } of monsterEvents(m, 'roll', 90)) {
        const a = R() * TAU;
        const [x, z] = off(m.x, m.z, c.b.yaw, (R() - 0.4) * 7);
        const [px, pz] = [cos(c.b.yaw), -sin(c.b.yaw)];
        g.vfx.spark(x + px * cos(a) * 2, c.y + 1.6 + sin(a) * 1.6, z + pz * cos(a) * 2, px * -sin(a) * 9, cos(a) * 9 + 2, pz * -sin(a) * 9, [0xe8fbff, 0x8adcd0, 0x6a5a3c][(R() * 3) | 0], 0.17, 0.6, 12);
      }
    },
    land(c, k, i) {
      const { g } = c;
      const soil = soilOf(c.m.type);
      wave(g, k.x, c.y, k.z, k.yaw, 0, k.l, { w: 5, color: 0x5aa898, foam: 0xe4f8f0, tall: 1, secs: 0.16 });
      rupture(g, k.x, c.y, k.z, k.yaw, 0, k.l, soil, { w: 3, secs: 0.16 });
      for (const side of [-1, 1]) {
        const [x, z] = off(k.x, k.z, k.yaw + side * 0.15, k.l * 0.6, side * 1.8);
        geyser(g, x, c.y, z, 1.3, { color: 0x5aa898, tall: 0.6 });
      }
      tone(c, 64, 0.35, 'square', 0.18, -20 + i * 6);
      shake(c, 0.5);
    },
  },

  pirateking: {
    color: 0x5fe0c8, flare: [0.04, 0.24, 0.2], plate: 6,
    start(c) {
      // The ghost of his ship lies off to one side, over the rail, her guns run out.
      const { g, b } = c;
      const mat = ghostMat(0x1f9c88, 0x9ff0dc, true, 0.13);
      const ship = new THREE.Group();
      const hull = new THREE.Group();
      // The hull in strakes, wider as they rise and drawn in at the bow; the castles, the rail, the bowsprit.
      for (const [y, w, l, z] of [[-0.9, 1.3, 10.5, 0], [-0.2, 2.1, 12, 0.2], [0.5, 2.7, 13, 0.4], [1.2, 3, 13.6, 0.5]]) hull.add(box(w, 0.66, l, mat, 0, y, z), box(w * 0.6, 0.66, 1.3, mat, 0, y, z + l / 2 + 0.6), box(w * 0.26, 0.6, 0.9, mat, 0, y, z + l / 2 + 1.6));
      hull.add(box(2.9, 1.3, 3.2, mat, 0, 2.2, -4.8), box(2.6, 1, 2, mat, 0, 3.3, -5.4), box(2.2, 0.8, 2.2, mat, 0, 2, 6.4), box(0.28, 0.28, 5.4, mat, 0, 2.9, 10.6));
      for (const side of [-1, 1]) for (let i = 0; i < 9; i++) hull.add(box(0.12, 0.6, 0.12, mat, side * 1.45, 1.85, -2.8 + i * 1.05));
      for (const [z, tall] of [[-3.4, 8], [0.8, 10.5], [4.8, 8.4]]) {
        hull.add(box(0.3, tall, 0.3, mat, 0, 1.5 + tall / 2, z), box(0.9, 0.5, 0.9, mat, 0, 1.2 + tall * 0.9, z));
        // Three sails to a mast, bellied out, their foot ragged.
        for (const [at, w, h] of [[0.36, 5, 2.4], [0.64, 4, 2], [0.86, 2.8, 1.4]]) {
          const y = 1.5 + tall * at;
          hull.add(box(0.18, 0.18, w + 0.5, mat, 0, y + h / 2, z));
          for (let q = 0; q < 5; q++) hull.add(box(0.1, h - (q % 2) * 0.35, w / 5 - 0.05, mat, 0.35 + sin(((q + 0.5) / 5) * PI) * 0.5, y + (q % 2) * 0.17, z + ((q + 0.5) / 5 - 0.5) * w));
        }
      }
      const guns = [];
      for (let i = 0; i < 6; i++) {
        const gun = box(1.5, 0.36, 0.36, mat, 1.7, 0.6, -4.2 + i * 1.8);
        guns.push(gun);
        hull.add(gun);
      }
      ship.add(hull);
      ship.position.set(...at3(off(b.x, b.z, b.yaw, 4, -13), c.y + 2.6));
      // Broadside on, her guns toward the deck.
      ship.rotation.y = b.yaw;
      c.ship = { ship, guns };
      prop(c, ship, (s) => {
        const come = smooth(clamp((s + c.wind) / (c.wind * 0.7), 0, 1));
        const go = clamp((s - 1.15) / 0.6, 0, 1);
        mat.uniforms.uA.value = 0.85 * come * (1 - go);
        mat.uniforms.uT.value = s;
        hull.position.set(-5 * (1 - come), sin(s * 1.7) * 0.3, 0);
        hull.rotation.z = sin(s * 1.3) * 0.05;
        [0, 0.42, 0.84].forEach((at, row) => {
          const kick = s > at - 0.3 && s < at + 0.1 ? 1 - (s - at + 0.3) / 0.4 : 0;
          for (const i of [row * 2, row * 2 + 1]) guns[i].position.x = 1.7 - kick * 0.8;
        });
        return go < 1;
      }, () => mat.free());
      tone(c, 60, 1.2, 'sine', 0.14, 20);
    },
    tick(c) {
      const { g } = c;
      // Each row is fired a moment before it lands: a flash at the ports, and the shot across the deck.
      [0, 0.42, 0.84].forEach((at, row) => once(c, `fire${row}`, at - 0.3, () => {
        for (const i of [row * 2, row * 2 + 1]) {
          const gun = c.ship && wpos(c.ship.guns[i]);
          if (!gun) continue;
          g.vfx.flash(gun.x, gun.y, gun.z, 0x7dffe0, 4, 0.2, 14);
          g.vfx.plume(gun.x, gun.y, gun.z, { color: [0xbfeee2, 0x6a8a84], count: 6, spread: 0.3, out: 1.6, up: 0.8, size: 0.8, life: 1.1, grow: 2.4, alpha: 0.5 });
          g.vfx.sparks(gun.x, gun.y, gun.z, [0xeafff8, 0x5fe0c8], 9, 6, 0.12, 0.4, 3, 0.5);
        }
        c.marks.slice(row * 4, row * 4 + 4).forEach(({ mark }, n) => {
          const gun = c.ship ? wpos(c.ship.guns[row * 2 + (n >> 1)]) : { x: c.b.x, y: c.y + 4, z: c.b.z };
          ball(c, gun, mark, { r: 0.42, color: 0x123a36, glow: 0x2fae98, fly: mark.at - at + 0.3, high: 3.2, trail: 0x7dffe0 });
        });
        tone(c, 54, 0.4, 'square', 0.2, -24);
      }));
    },
    land(c, k, i) {
      const { g } = c;
      crater(g, k.x, c.y, k.z, k.r * 0.85, { chips: [0x6a4a30, 0x8a6440, 0x4a3220], dust: 0x9a8a74 });
      g.vfx.plume(k.x, c.y + 0.4, k.z, { color: [0x7dffe0, 0xeafff8], count: 5, spread: 0.5, out: 2, up: 4.6, size: 0.9, life: 0.6, grow: 1.7, alpha: 0.75, lift: 0.6, hot: 0.6 });
      g.vfx.sparks(k.x, c.y + 0.4, k.z, [0xeafff8, 0x5fe0c8], 14, 6, 0.12, 0.5, 8, 4);
      g.vfx.ring(k.x, c.y + 0.1, k.z, { color: 0x7dffe0, r0: 0.3, r1: k.r * 1.3, life: 0.35, thick: 0.2, gain: 0.7 });
      if (i % 4 === 0) {
        g.vfx.flash(k.x, c.y + 1, k.z, 0x7dffe0, 3, 0.2, 14);
        tone(c, 74, 0.35, 'square', 0.16, -30);
        shake(c, 0.4);
      }
    },
  },

  darkprince: {
    color: 0x9a5cff, flare: [0.16, 0.04, 0.32], plate: 6,
    tick(c) {
      const { g, m, b } = c;
      gather(c, wpos(m.model.parts.orb), SHADE.slice(0, 2), { rate: 40, r: 4, glow: 1.6 });
      // A shadow of him leaves along each line just before it is cut.
      c.marks.forEach(({ mark, i }) => once(c, `shade${i}`, mark.at - 0.12, () => {
        const mat = ghostMat(0x4a1c90, 0xe0c0ff, false);
        const body = ghostOf(m.obj, mat);
        body.rotation.set(0, mark.yaw, 0);
        prop(c, body, (s) => {
          const u = clamp((s - mark.at + 0.12) / 0.26, 0, 1);
          const d = smooth(u) * (mark.l - 1.5);
          [body.position.x, body.position.z] = off(b.x, b.z, mark.yaw, d);
          const go = clamp((s - mark.at - 0.14) / 0.45, 0, 1);
          mat.uniforms.uA.value = 0.95 * min(1, u * 5) * (1 - go);
          mat.uniforms.uT.value = s;
          return go < 1;
        }, () => mat.free());
      }));
    },
    land(c, k, i) {
      const { g } = c;
      const [x1, z1] = off(k.x, k.z, k.yaw, k.l);
      for (const [y, w, color, life] of [[1.3, 1.1, 0x7a34e8, 0.4], [1.35, 0.34, 0xc89aff, 0.26]]) g.vfx.streak({ x: k.x, y: c.y + y, z: k.z }, { x: x1, y: c.y + y * 0.7, z: z1 }, { color, width: w, life, white: 0.12 });
      rupture(g, k.x, c.y, k.z, k.yaw, 1.5, k.l, { chips: [0x2c2438, 0x4a3a60], dust: 0x4a3a66, hot: 0x9a5cff }, { w: 1.5, secs: 0.1, up: 0.7 });
      const [mx, mz] = off(k.x, k.z, k.yaw, k.l * 0.6);
      g.vfx.sparks(mx, c.y + 1.2, mz, SHADE.slice(0, 2), 16, 5, 0.12, 0.5, 2, 1);
      g.vfx.plume(mx, c.y + 0.6, mz, { color: [0x2c1048, 0x4a2a78], count: 6, spread: 1.6, out: 1, up: 1, size: 1, life: 0.9, grow: 2, alpha: 0.5, dir: { x: sin(k.yaw) * 4, z: cos(k.yaw) * 4 } });
      tone(c, 520 - i * 60, 0.18, 'sawtooth', 0.12, -320);
      shake(c, 0.25);
    },
  },

  blackrockking: {
    color: 0xff7a2a, flare: [0.12, 0.04, 0.004], plate: 6,
    tick(c) {
      const { g, m, b } = c;
      const held = m.model.parts.sword;
      gather(c, wpos(held), LAVA, { rate: 34, r: 2.6, glow: 1.3 });
      once(c, 'throw', 0.05, () => {
        const hammer = loose(held);
        held.visible = false;
        c.end = () => { held.visible = true; };
        const size = hammer.scale.x;
        const tail = g.vfx.trail(0xff8a3a, { width: 1.5, life: 0.3, step: 0.2, pts: 26 });
        prop(c, hammer, (s) => {
          // Out in a flat, spinning flight to the far end of the line, a moment there, and home.
          const u = s < 0.5 ? (s - 0.05) / 0.45 : s < 0.95 ? 1 : 1 - (s - 0.95) / 0.45;
          const d = 1.6 + (1 - (1 - clamp(u, 0, 1)) ** 1.35) * 14.4;
          [hammer.position.x, hammer.position.z] = off(b.x, b.z, b.yaw, d);
          hammer.position.y = c.y + 1.5 + (s > 0.5 && s < 0.95 ? sin(((s - 0.5) / 0.45) * PI) * 1.4 : 0);
          hammer.rotation.set(0, b.yaw, 0);
          hammer.rotateX(s * 26);
          hammer.scale.setScalar(size * 1.35);
          const now = hammer.position;
          tail.add(now.x, now.y, now.z);
          g.vfx.glowNow(now.x, now.y, now.z, 0xff8a3a, 2.4, 0.7);
          return s < 1.4;
        }, () => {
          tail.end();
          held.visible = true;
          c.end = null;
        });
        tone(c, 150, 0.6, 'sawtooth', 0.14, 160);
      });
      once(c, 'catch', 1.4, () => {
        const at = wpos(held);
        g.vfx.sparks(at.x, at.y, at.z, LAVA, 20, 5, 0.12, 0.5, 5, 2);
        g.vfx.flash(at.x, at.y, at.z, 0xffa04a, 3, 0.2, 12);
        tone(c, 240, 0.25, 'square', 0.16, -120);
        shake(c, 0.3);
      });
    },
    land(c, k, i) {
      const { g } = c;
      const soil = soilOf(c.m.type);
      rupture(g, k.x, c.y, k.z, k.yaw, 0, k.l, { ...soil, hot: 0xff7a2a }, { w: 2.4, secs: i === 3 ? 0.3 : 0.1, up: i === 3 ? 0.8 : 1 });
      if (i === 2) {
        const [x, z] = off(k.x, k.z, k.yaw, k.l);
        crater(g, x, c.y, z, 2.6, { ...soil, hot: 0xff7a2a });
        g.vfx.sparks(x, c.y + 1, z, LAVA, 24, 7, 0.14, 0.7, 8, 4);
        g.vfx.flash(x, c.y + 1, z, 0xff8a3a, 4, 0.25, 14);
      }
      tone(c, 80, 0.2, 'square', 0.14, -30);
      shake(c, 0.35);
    },
  },

  cyclopsking: {
    color: 0xff8a3a, flare: [0.3, 0.12, 0.03], plate: 10,
    tick(c) {
      const { g, m } = c;
      if (c.phase !== 'wind') return;
      for (const { R } of monsterEvents(m, 'snort', 16)) {
        const h = wpos(m.model.parts.head);
        g.vfx.puff(h.x + sin(m.yaw) * 1.4, h.y, h.z + cos(m.yaw) * 1.4, sin(m.yaw) * 3 + (R() - 0.5), 0.6, cos(m.yaw) * 3 + (R() - 0.5), 0xe8dcc8, 0.5, 0.7, { alpha: 0.4 });
      }
    },
    land(c, k, i) {
      const { g } = c;
      const soil = soilOf(c.m.type);
      crater(g, k.x, c.y, k.z, k.r, soil);
      shock(g, k.x, c.y, k.z, 0xe8c89a, k.r * 0.9);
      if (i === 3) {
        upheaval(g, k.x, c.y, k.z, 2.5, k.r, soil, { n: 14, secs: 0.14 });
        for (const a of CORNERS) rupture(g, k.x, c.y, k.z, c.b.yaw + a + 0.6, 1, k.r + 1.5, soil, { w: 2, secs: 0.12, up: 1.2 });
        g.vfx.flash(k.x, c.y + 2, k.z, 0xffb060, 4, 0.3, 20);
      }
      tone(c, i === 3 ? 34 : 56, i === 3 ? 0.9 : 0.4, 'square', i === 3 ? 0.26 : 0.18, -14);
      shake(c, i === 3 ? 1.1 : 0.55);
    },
  },

  magmalord: {
    color: 0xff5a12, flare: [0.06, 0.02, 0], plate: 11,
    tick(c) {
      const { m, g } = c;
      const at = wpos(m.model.parts.body);
      gather(c, at, LAVA, { rate: 80, r: 7, size: 0.18, glow: 3.4 });
      // It goes on burning in him between the two.
      if (c.s > 0.15 && c.s < 0.85) g.vfx.glowNow(at.x, at.y, at.z, 0xffa040, 4 + c.s * 4, 0.6 + c.s * 0.5);
    },
    land(c, k, i) {
      const { g } = c;
      const soil = { chips: [0x2a2422, 0x4a342c], dust: 0x5a4038, hot: 0xff6a1a };
      if (!i) {
        for (const [n, r] of [[14, 6], [20, 9], [26, 11.8]]) later(g, (r - 6) * 0.03, () => blaze(g, k.x, c.y, k.z, r, [LAVA[0], LAVA[1]], { n, turn: r, tall: 1.2, size: 1.3 }));
        upheaval(g, k.x, c.y, k.z, k.r0, k.r, soil, { n: 16, secs: 0.2 });
        for (const [r1, life] of [[k.r, 0.5], [k.r * 1.15, 0.75]]) g.vfx.ring(k.x, c.y + 0.25, k.z, { color: 0xff7a24, r0: 2, r1, life, thick: 0.3, gain: 0.9 });
        g.vfx.scorch(k.x, k.z, k.r, 0xff5a12, 0.5, 3);
        g.vfx.flash(k.x, c.y + 4, k.z, 0xff7a24, 7, 0.4, 28);
        tone(c, 46, 1, 'sawtooth', 0.24, 30);
        shake(c, 0.9);
      } else {
        crater(g, k.x, c.y, k.z, k.r, soil);
        for (let n = 0; n < 6; n++) spoutSmall(c, ...off(k.x, k.z, (n / 6) * TAU, k.r * 0.72));
        g.vfx.glow(k.x, c.y + 2.5, k.z, 0xffd070, 9, 0.4, { grow: 0.9 });
        g.vfx.flash(k.x, c.y + 3, k.z, 0xffc060, 8, 0.4, 26);
        tone(c, 32, 1.1, 'square', 0.26, -6);
        shake(c, 1.1);
      }
    },
  },

  pittyrant: {
    color: 0xff3a24, flare: [0.12, 0.012, 0.01], plate: 13,
    tick(c) {
      const { g, m, b } = c;
      once(c, 'up', 0.04, () => {
        shock(g, b.x, c.y, b.z, 0xd9a080, 4);
        gust(g, b.x, c.y, b.z, b.yaw, 5, soilOf(m.type), { wide: PI, secs: 0.05 });
        tone(c, 110, 0.6, 'sawtooth', 0.16, 200);
      });
      if (c.s > 0.1 && c.s < 0.85) {
        for (const { R } of monsterEvents(m, 'hellfall', 90)) g.vfx.spark(m.x + (R() - 0.5) * 6, c.y + 4 + R() * 8, m.z + (R() - 0.5) * 6, 0, 5, 0, HELL[(R() * 3) | 0], 0.2, 0.4, 0);
      }
      simmer(c, HELL, { rate: 34, up: 2.2, size: 0.13, only: (k) => k.shape === 'line' });
    },
    land(c, k, i) {
      const { g } = c;
      const soil = { ...soilOf(c.m.type), hot: 0xff4a1a };
      if (!i) {
        crater(g, k.x, c.y, k.z, k.r, soil);
        blaze(g, k.x, c.y, k.z, k.r * 0.8, HELL.slice(0, 2), { n: 18, tall: 1, size: 1.3 });
        shock(g, k.x, c.y, k.z, 0xff5a24, k.r);
        g.vfx.flash(k.x, c.y + 3, k.z, 0xff5a24, 7, 0.35, 26);
        tone(c, 36, 0.9, 'square', 0.26, -10);
        shake(c, 1.1);
      } else {
        fireLine(c, k, [HELL[0], HELL[1], 0x2a1a1e], { n: 7, tall: 1.4, secs: 0.12 });
        rupture(g, k.x, c.y, k.z, k.yaw, 0, k.l, soil, { w: 1.8, secs: 0.12 });
        if (i === 1) {
          tone(c, 90, 0.7, 'sawtooth', 0.16, 60);
          shake(c, 0.5);
        }
      }
    },
  },

  greatsphinx: {
    color: 0xffcc4a, flare: [0.3, 0.22, 0.05], plate: 13,
    tick(c) {
      const { m, g, b } = c;
      const sun = { x: b.x, y: c.y + 13, z: b.z };
      if (c.s < 1) {
        // A small sun over her back, and the spokes of it.
        const u = clamp((c.s + c.wind) / c.wind, 0, 1) * clamp((1.05 - c.s) / 0.2, 0, 1);
        g.vfx.glowNow(sun.x, sun.y, sun.z, 0xffd45a, 5.5 * u, 0.9);
        g.vfx.glowNow(sun.x, sun.y, sun.z, 0xfffbe8, 2.6 * u, 1);
      }
      gather(c, sun, GOLD, { rate: 70, r: 5, size: 0.17 });
      simmer(c, GOLD, { rate: 40, up: 2 });
    },
    land(c, k, i) {
      const { g, b } = c;
      const sun = { x: b.x, y: c.y + 13, z: b.z };
      for (let n = 0; n < 5; n++) {
        const [x, z] = off(k.x, k.z, k.yaw + (n % 2 ? 0.16 : -0.14), 3 + n * 2.6);
        g.vfx.prism(x, c.y, z, { kind: 'light', color: 0xffc23a, core: 0xfffbe0, w: 0.75 + n * 0.12, h: 6.5 - n * 0.5, taper: 0.8, rise: 0.07, hold: 0.24, fall: 0.36, alpha: 0.85, delay: n * 0.025 });
        if (n % 2) g.vfx.sparks(x, c.y + 0.5, z, GOLD, 8, 3.4, 0.13, 0.8, -1, 3.6);
      }
      const [ex, ez] = off(k.x, k.z, k.yaw, k.r * 0.8);
      g.vfx.streak(sun, { x: ex, y: c.y + 0.4, z: ez }, { color: 0xffe08a, width: 0.9, life: 0.36 });
      rupture(g, k.x, c.y, k.z, k.yaw, 3, k.r, { chips: [0xc8a468, 0xe0c890], dust: 0xd8bc84, hot: 0xffcc4a }, { w: 2, secs: 0.12, up: 0.8 });
      if (i < 2) {
        g.vfx.ring(b.x, c.y + 0.2, b.z, { color: 0xffd45a, r0: 2, r1: k.r, life: 0.45, thick: 0.14, gain: 0.8 });
        g.vfx.flash(b.x, c.y + 5, b.z, 0xffd45a, 6, 0.35, 28);
        tone(c, 330 + i * 110, 0.8, 'triangle', 0.18, 220);
        tone(c, 50, 0.5, 'square', 0.18, -12);
        shake(c, 0.6);
      }
    },
  },

  holyjuggernaut: {
    color: 0xffd45a, flare: [0.3, 0.24, 0.08], plate: 7,
    start(c) {
      // The hammer hangs over the mark, turning, filling with light; and then it comes down.
      const { b } = c;
      const mat = ghostMat(0xf0a81e, 0xfffbe4);
      const hammer = new THREE.Group();
      hammer.add(
        box(4.6, 2.6, 2.6, mat, 0, 0), box(0.5, 3.1, 3.1, mat, -2.1, 0), box(0.5, 3.1, 3.1, mat, 2.1, 0), box(1.2, 3, 3, mat, 0, 0),
        box(0.55, 8, 0.55, mat, 0, 5.2), box(0.95, 0.5, 0.95, mat, 0, 9.3), box(0.85, 0.35, 0.85, mat, 0, 1.9), box(0.85, 0.35, 0.85, mat, 0, 5.2),
      );
      prop(c, hammer, (s) => {
        const come = smooth(clamp((s + c.wind) / (c.wind * 0.6), 0, 1));
        const u = clamp((s + 0.16) / 0.26, 0, 1);
        const go = clamp((s - 0.5) / 0.45, 0, 1);
        hammer.position.set(b.ax, c.y + 1.5 + (1 - u * u) * (9.5 + come * 2), b.az);
        hammer.rotation.set(0, b.yaw + PI / 4 + (1 - u) * (0.4 + s * 0.5), 0);
        hammer.scale.setScalar(0.55 + 0.45 * come);
        mat.uniforms.uA.value = 0.95 * come * (1 - go);
        mat.uniforms.uT.value = s;
        c.g.vfx.glowNow(hammer.position.x, hammer.position.y, hammer.position.z, 0xffd45a, 5 * come * (1 - go), 0.6);
        return go < 1;
      }, () => mat.free());
      tone(c, 440, 1.1, 'triangle', 0.1, 220);
    },
    tick(c) {
      const { b } = c;
      gather(c, { x: b.ax, y: c.y + 11, z: b.az }, GOLD, { rate: 60, r: 5, size: 0.15 });
      simmer(c, GOLD, { rate: 26, up: 2 });
    },
    land(c, k, i) {
      const { g } = c;
      const soil = { chips: [0xd8d0c0, 0xb8ae9a, 0xe8dcc0], dust: 0xe0d4b8, hot: 0xffd45a };
      if (!i) {
        crater(g, k.x, c.y, k.z, k.r, soil);
        shock(g, k.x, c.y, k.z, 0xffe08a, k.r);
        g.vfx.sigil?.(k.x, c.y + 0.06, k.z, { kind: 'paladin', radius: k.r, color: 0xffd45a, life: 1.1 });
        g.vfx.sparks(k.x, c.y + 1, k.z, GOLD, 40, 9, 0.16, 0.9, 5, 4);
        g.vfx.flash(k.x, c.y + 3, k.z, 0xfff0b0, 8, 0.35, 26);
        tone(c, 40, 0.9, 'square', 0.24, -10);
        tone(c, 660, 0.9, 'triangle', 0.12, -200);
        shake(c, 1);
      } else {
        for (let n = 0; n < 4; n++) {
          const [x, z] = off(k.x, k.z, k.yaw, ((n + 0.5) / 4) * k.l);
          g.vfx.prism(x, c.y, z, { kind: 'light', color: 0xffcc4a, core: 0xfffdf0, w: 1.5, h: 6 - n * 0.7, taper: 0.9, rise: 0.06, hold: 0.24, fall: 0.36, alpha: 0.9, delay: n * 0.03 });
          g.vfx.sparks(x, c.y + 0.4, z, GOLD, 8, 3, 0.12, 0.8, -1, 4);
        }
        rupture(g, k.x, c.y, k.z, k.yaw, 0, k.l, soil, { w: 1.9, secs: 0.12, up: 0.8 });
        if (i === 1) {
          tone(c, 520, 0.7, 'triangle', 0.16, 260);
          shake(c, 0.5);
        }
      }
    },
  },

  shadowking: {
    color: 0x8a4ae0, flare: [0.14, 0.04, 0.3], plate: 7,
    tick(c) {
      const { m } = c;
      gather(c, { x: m.x, y: c.y + 0.5, z: m.z }, SHADE.slice(0, 2), { rate: 44, r: 5 });
      simmer(c, [0x8a4ae0, 0x2c1048, 0x1a0a2c], { rate: 60, up: 1.6, size: 0.14 });
    },
    land(c, k, i) {
      const { g } = c;
      for (let n = 0; n < 6; n++) {
        const [x, z] = off(k.x, k.z, k.yaw, 0.9 + n * 2.1, (n % 2 ? 0.45 : -0.45));
        blade(c, x, z, k.yaw + (n % 2 ? 0.7 : -0.5), 3.1 + (n % 3) * 0.7, n * 0.022);
      }
      rupture(g, k.x, c.y, k.z, k.yaw, 0, k.l, { chips: [0x241a34, 0x3a2a52], dust: 0x3a2c54, hot: 0x8a4ae0 }, { w: 1.6, secs: 0.12, up: 0.7 });
      if (i < 2) {
        g.vfx.ring(c.b.x, c.y + 0.15, c.b.z, { color: 0x8a4ae0, r0: 1, r1: 13, life: 0.45, thick: 0.16, gain: 0.8 });
        g.vfx.flash(c.b.x, c.y + 2, c.b.z, 0x9a5cff, 5, 0.3, 22);
        tone(c, 260 - i * 70, 0.35, 'sawtooth', 0.16, -180);
        tone(c, 48, 0.5, 'square', 0.16, -12);
        shake(c, 0.55);
      }
    },
  },

  varkarn: {
    color: 0xe8b04a, flare: [0.2, 0.12, 0.03], plate: 9,
    tick(c) {
      const { g, m } = c;
      simmer(c, [0xd8c49a, 0x8a7450], { rate: 24, up: 1.2 });
      if (c.phase === 'wind') {
        for (const { R } of monsterEvents(m, 'rattle', 26)) {
          const [x, z] = off(m.x, m.z, m.yaw, (R() - 0.6) * 5, (R() - 0.5) * 3);
          g.vfx.spark(x, c.y + 5 + R() * 1.5, z, (R() - 0.5) * 3, 2 + R() * 3, (R() - 0.5) * 3, 0xe8d8b0, 0.1, 0.4, 7);
        }
      }
      once(c, 'loose', 0.02, () => {
        c.marks.forEach(({ mark, i }) => {
          const [x, z] = off(m.x, m.z, m.yaw, -1.5 + (i % 3) * 0.9, ((i % 4) - 1.5) * 0.8);
          dart(c, { x, y: c.y + 5.6, z }, mark.x, mark.z, mark.at, { fly: mark.at - 0.02, high: 5 + (i % 3) * 1.2, color: 0xe4d4a8, w: 0.62, len: 3, trail: 0xf0e0b8, stay: 0.8 });
          // Smaller ones with it.
          for (const q of [-1, 1]) dart(c, { x, y: c.y + 5.2, z }, mark.x + q * 0.9, mark.z + ((i % 2) - 0.5) * 1.5, mark.at + 0.03, { fly: mark.at, high: 4.4, color: 0x8a6a48, w: 0.34, len: 1.7, stay: 0.7 });
        });
        g.vfx.plume(m.x, c.y + 5, m.z, { color: [0xb8a47c], count: 10, spread: 1.8, out: 2, up: 3, size: 0.9, life: 0.9, grow: 2, alpha: 0.4 });
        tone(c, 300, 0.4, 'sawtooth', 0.14, 260);
        shake(c, 0.4);
      });
    },
    land(c, k, i) {
      const { g } = c;
      crater(g, k.x, c.y, k.z, k.r * 0.75, soilOf(c.m.type));
      tone(c, 120 - i * 5, 0.16, 'square', 0.12, -50);
      if (i % 3 === 0) shake(c, 0.3);
    },
  },

  morrowgaunt: {
    color: 0x5fe0b0, flare: [0.012, 0.07, 0.045], plate: 13,
    tick(c) {
      const { g, m } = c;
      gather(c, { x: m.x + sin(m.yaw) * 3, y: c.y + 8, z: m.z + cos(m.yaw) * 3 }, WISP, { rate: 40, r: 4, glow: 1.8 });
      simmer(c, WISP, { rate: 34, up: 1.3 });
      // A stag of cold light down each lane, its forefeet on the middle of it as the lane lands.
      c.marks.forEach(({ mark, i }) => once(c, `stag${i}`, mark.at - 0.32, () => {
        const mat = ghostMat(0x1f9c78, 0xe4fff2);
        const stag = ghostOf(m.obj, mat);
        const size = stag.scale.x * 0.62;
        let step = 0;
        prop(c, stag, (s) => {
          const u = (s - mark.at + 0.32) / 0.72;
          const d = u * (mark.l + 4) - 3;
          [stag.position.x, stag.position.z] = off(mark.x, mark.z, mark.yaw, d);
          // It bounds: up, over and down, twice.
          stag.position.y = c.y + Math.abs(sin(u * PI * 2.5)) * 1.3;
          stag.rotation.set(-cos(u * PI * 5) * 0.16, mark.yaw, 0, 'YXZ');
          stag.scale.setScalar(size);
          mat.uniforms.uA.value = 0.9 * clamp(u * 5, 0, 1) * clamp((1 - u) * 4, 0, 1);
          mat.uniforms.uT.value = s;
          if (d > step * 3) {
            step++;
            const [x, z] = off(mark.x, mark.z, mark.yaw, d);
            g.vfx.plume(x, c.y + 0.3, z, { color: [0x3fae90, 0xbff4e0], count: 4, spread: 1, out: 1, up: 1.2, size: 0.9, life: 0.9, grow: 2, alpha: 0.45, dir: { x: -sin(mark.yaw) * 2, z: -cos(mark.yaw) * 2 } });
            g.vfx.sparks(x, c.y + 0.4, z, WISP, 6, 3, 0.12, 0.6, 3, 2.4);
          }
          return u < 1;
        }, () => mat.free());
        tone(c, 180, 0.5, 'triangle', 0.14, 120);
      }));
    },
    land(c, k, i) {
      const { g } = c;
      rupture(g, k.x, c.y, k.z, k.yaw, 2, k.l, { ...soilOf(c.m.type), hot: 0x5fe0b0 }, { w: 2.4, secs: 0.26 });
      const [x, z] = off(k.x, k.z, k.yaw, k.l * 0.5);
      g.vfx.flash(x, c.y + 2, z, 0x7dffc0, 4, 0.3, 20);
      tone(c, 60, 0.45, 'square', 0.18, -18);
      shake(c, 0.5);
    },
  },

  bellwarden: {
    color: 0x5fd8d0, flare: [0.03, 0.18, 0.18], plate: 11,
    tick(c) {
      simmer(c, WATER, { rate: 50, up: 2.4, size: 0.13, g: 5 });
      for (const [name, at] of [['ding', -c.wind * 0.55], ['dong', 0], ['dang', 0.6]]) {
        once(c, name, at, () => {
          c.g.vfx.ring(c.m.x, c.y + 6, c.m.z, { color: 0xbff4f0, r0: 1, r1: 9, life: 0.7, thick: 0.1, gain: 0.45 });
          tone(c, 196, 1.4, 'triangle', 0.18, -6);
          tone(c, 98, 1.6, 'sine', 0.16, -3);
        });
      }
    },
    land(c, k, i) {
      const { g } = c;
      column(c, k.x, k.z, k.r, i < 5 ? 7.5 : 6, 0x4fc0bc);
      crater(g, k.x, c.y, k.z, k.r * 0.7, { chips: [0x5a5a52, 0x7a7466, 0x3f6a60], dust: 0xb8d8d0 });
      if (i === 0 || i === 5) {
        g.vfx.flash(c.b.x, c.y + 3, c.b.z, 0x7de8e0, 4, 0.3, 22);
        g.vfx.ring(c.b.x, c.y + 0.12, c.b.z, { color: 0xbff4f0, r0: i ? 6 : 1, r1: i ? 11.5 : 7, life: 0.5, thick: 0.16, gain: 0.6 });
        tone(c, 70, 0.7, 'sawtooth', 0.16, 50);
        shake(c, 0.6);
      }
    },
  },

  velthra: {
    color: 0xff5a7a, flare: [0.26, 0.05, 0.08], plate: 9,
    tick(c) {
      const { g, m } = c;
      if (c.phase === 'wind') {
        // Light runs along both blades.
        for (const { R } of monsterEvents(m, 'edge', 50)) {
          const A = m.model.parts.arms[(R() * 2) | 0];
          const at = wpos(A.c);
          g.vfx.spark(at.x + (R() - 0.5), at.y - R() * 2, at.z + (R() - 0.5), 0, 1, 0, [0xffd0dc, 0xff5a7a, 0xa8e070][(R() * 3) | 0], 0.12, 0.4, 0);
        }
      }
      simmer(c, [0xff8aa4, 0xa8e070], { rate: 22, up: 1.2 });
    },
    land(c, k, i) {
      const { g } = c;
      const [mx, mz] = off(k.x, k.z, k.yaw, k.l / 2);
      const [x1, z1] = off(k.x, k.z, k.yaw, k.l);
      // The edge of it, hanging in the air a moment.
      for (const [w, color, life] of [[1.5, 0xff4a70, 0.42], [0.55, 0xffe4ea, 0.34]]) g.vfx.streak({ x: k.x, y: c.y + 1.1, z: k.z }, { x: x1, y: c.y + 1.1, z: z1 }, { color, width: w, life, white: 0.2 });
      rupture(g, k.x, c.y, k.z, k.yaw, 0, k.l, { ...soilOf(c.m.type), hot: 0xff5a7a }, { w: 1.7, secs: 0.08 });
      for (let n = 0; n < 6; n++) {
        const [x, z] = off(k.x, k.z, k.yaw, ((n + 0.5) / 6) * k.l);
        g.vfx.prism(x, c.y - 0.1, z, { solid: true, kind: 'rock', color: 0x4a3226, core: 0x7a9a4a, w: 0.42, h: 1.3 + (n % 3) * 0.5, tilt: 0.5, rise: 0.09, hold: 0.45, fall: 0.35, delay: n * 0.014 });
        g.vfx.debris(x, c.y + 0.6, z, { color: [0xff8aa4, 0xffc0d0, 0x7a9a4a], count: 4, speed: 4, size: [0.06, 0.18], up: 4, life: 1.6 });
      }
      g.vfx.flash(mx, c.y + 1.5, mz, 0xff6a8a, 4, 0.22, 16);
      tone(c, 700 - i * 120, 0.2, 'sawtooth', 0.14, -500);
      shake(c, 0.45);
    },
  },

  skyrend: {
    color: 0x6ab8ff, flare: [0.1, 0.22, 0.4], plate: 12,
    tick(c) {
      const { g, m } = c;
      gather(c, { x: m.x, y: c.y + 9, z: m.z }, STORM, { rate: 50, r: 6, size: 0.14, glow: 1.8 });
      if (c.phase === 'wind') {
        for (const { R } of monsterEvents(m, 'arc', 12)) {
          const W = m.model.parts.wings[(R() * 2) | 0];
          g.vfx.bolt(wpos(W.wrist), wpos(W.tip), { color: 0xb8e4ff, width: 0.16, seg: 7, life: 0.16 });
        }
      }
      once(c, 'loose', 0.0, () => {
        c.marks.forEach(({ mark, i }) => {
          const W = m.model.parts.wings[i % 2];
          const from = wpos(W.wrist);
          // Five to a line, one behind the other: the far one lands first.
          for (let n = 0; n < 5; n++) {
            const [x, z] = off(mark.x, mark.z, mark.yaw, 1.8 + n * 3.8, (n % 2 ? 0.45 : -0.45));
            dart(c, from, x, z, mark.at + 0.02 + (4 - n) * 0.012, { fly: 0.16 + mark.at * 0.9, high: 0.6, color: 0xd8ecff, glow: 0x2a64b0, w: 0.72, flat: 0.22, len: 2.6, trail: n % 2 ? 0 : 0x8accff, stay: 0.55 });
          }
        });
        gust(g, m.x, c.y, m.z, m.yaw, 8, soilOf(m.type), { wide: 0.9 });
        tone(c, 240, 0.5, 'sawtooth', 0.16, 300);
        shake(c, 0.4);
      });
    },
    land(c, k, i) {
      const { g } = c;
      for (let n = 0; n < 5; n++) {
        const [x, z] = off(k.x, k.z, k.yaw, 1.8 + n * 3.8, (n % 2 ? 0.45 : -0.45));
        g.vfx.sparks(x, c.y + 0.3, z, STORM, 7, 4.5, 0.12, 0.45, 6, 2.6);
        if (n % 2 === 0) g.vfx.crack(x, z, 1.1, { hot: 0x6ab8ff, life: 2.6 });
        if (n < 4) {
          const [nx, nz] = off(k.x, k.z, k.yaw, 1.8 + (n + 1) * 3.8, (n % 2 ? -0.45 : 0.45));
          g.vfx.bolt({ x, y: c.y + 1.2, z }, { x: nx, y: c.y + 1.2, z: nz }, { color: 0x9fd8ff, width: 0.2, seg: 6, life: 0.32, branches: 1 });
        }
      }
      const [mx, mz] = off(k.x, k.z, k.yaw, 9);
      g.vfx.flash(mx, c.y + 2, mz, 0x8accff, 4, 0.22, 18);
      tone(c, 900 - i * 80, 0.14, 'square', 0.08, -600);
      shake(c, 0.25);
    },
  },

  quagmaw: {
    color: 0x9ade4a, flare: [0.08, 0.2, 0.05], plate: 11,
    tick(c) {
      const { g, m } = c;
      for (const [kind, i] of [['eel', 0], ['toad', 1], ['gator', 2]]) {
        const n = m.model.parts.necks.find((q) => q.kind === kind);
        const at = wpos(n.jaw);
        const cols = BREATH[i];
        const start = c.marks[i].mark.at;
        if (c.s < start) {
          // It fills each throat in turn.
          const u = clamp((c.s + c.wind) / (c.wind + start), 0, 1);
          g.vfx.glowNow(at.x + sin(m.yaw) * 0.8, at.y, at.z + cos(m.yaw) * 0.8, cols[1], 0.6 + u * 1.7, 0.3 + u * 0.6);
        } else if (c.s < start + 0.42) {
          const k = c.marks[i].mark;
          for (const { R } of monsterEvents(m, `breath${i}`, 130)) {
            const a = k.yaw + (R() - 0.5) * 2 * k.a * 0.9;
            const v = 15 + R() * 9;
            g.vfx.puff(at.x, at.y - 0.3, at.z, sin(a) * v, (c.y - at.y) * 1.7, cos(a) * v, cols[(R() * 3) | 0], 0.8 + R() * 0.5, 0.75, { grow: 3, alpha: 0.62, drag: 0.9, lift: 0.3, hot: i === 2 ? 0.9 : 0.25 });
            if (R() < 0.6) g.vfx.spark(at.x, at.y - 0.3, at.z, sin(a) * v * 1.1, (c.y - at.y) * 1.5, cos(a) * v * 1.1, cols[0], 0.15, 0.7, 1);
          }
        }
      }
    },
    land(c, k, i) {
      const { g } = c;
      const cols = BREATH[i];
      for (let n = 0; n < 5; n++) {
        later(g, n * 0.035, () => {
          const [x, z] = off(k.x, k.z, k.yaw + (n % 2 ? 0.12 : -0.1), 4 + n * 2.5);
          g.vfx.plume(x, c.y + 0.4, z, { color: cols, count: 6, spread: 0.7 + n * 0.3, out: 1.4, up: i === 2 ? 4.4 : 2, size: 1.2 + n * 0.12, life: i === 2 ? 0.7 : 1.4, grow: 2, alpha: i === 2 ? 0.85 : 0.6, lift: i === 2 ? 2 : 0.5, hot: i === 2 ? 1 : 0.2 });
          g.vfx.sparks(x, c.y + 0.3, z, cols.slice(0, 2), 7, 3, 0.12, 0.8, i === 2 ? -1 : 2, 2.8);
        });
      }
      const [mx, mz] = off(k.x, k.z, k.yaw, 8);
      g.vfx.scorch(mx, mz, 4, cols[1], 0.4, 3.4);
      g.vfx.flash(mx, c.y + 2, mz, cols[1], 4, 0.4, 18);
      tone(c, [150, 110, 70][i], 0.6, 'sawtooth', 0.16, [80, -30, 40][i]);
      shake(c, 0.4);
    },
  },

  grimthresh: {
    color: 0xffa030, flare: [0.1, 0.045, 0.01], plate: 12,
    tick(c) {
      const { g, m, b } = c;
      const held = m.model.parts.scythe;
      gather(c, wpos(held), [0xffe0a0, 0xffa030, 0xc86414], { rate: 40, r: 3, glow: 1.6 });
      once(c, 'throw', 0.06, () => {
        const flier = new THREE.Group();
        const scythe = loose(held);
        // Laid flat, turning about the middle of its shaft.
        const span = new THREE.Box3().setFromObject(held);
        const mid = span.getCenter(new THREE.Vector3());
        scythe.position.sub(mid);
        const tilt = new THREE.Group();
        tilt.add(scythe);
        flier.add(tilt);
        held.visible = false;
        c.end = () => { held.visible = true; };
        const flat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0).applyQuaternion(scythe.quaternion), new THREE.Vector3(1, 0, 0));
        const tails = [[3, 0xff8a1e, 0.34], [0.9, 0xfff0c0, 0.24]].map(([width, color, life]) => g.vfx.trail(color, { width, life, step: 0.2, pts: 40 }));
        prop(c, flier, (s) => {
          tilt.quaternion.copy(flat);
          // Out, once round close in, once round wide, and home to his hand.
          const u = s - 0.06;
          const r = u < 0.1 ? 1.5 + (u / 0.1) * 4.2 : u < 0.5 ? 5.7 : u < 0.72 ? 5.7 + smooth((u - 0.5) / 0.22) * 4.7 : u < 1.18 ? 10.4 : 10.4 * (1 - smooth(clamp((u - 1.18) / 0.26, 0, 1))) + 1.2;
          const a = b.yaw + 0.5 + (u < 0.5 ? u * 11.5 : 5.75 + (u - 0.5) * 9.4);
          [flier.position.x, flier.position.z] = off(b.x, b.z, a, r);
          flier.position.y = c.y + 1.7;
          flier.rotation.y = -s * 19;
          flier.scale.setScalar(1.15);
          const now = flier.position;
          for (const tail of tails) tail.add(now.x, now.y, now.z);
          g.vfx.glowNow(now.x, now.y, now.z, 0xffa030, 3, 0.5);
          for (const { R } of monsterEvents(m, 'chaff', 60)) g.vfx.spark(now.x + (R() - 0.5) * 3, now.y, now.z + (R() - 0.5) * 3, (R() - 0.5) * 4, 1.5 + R() * 2, (R() - 0.5) * 4, [0xffe0a0, 0xffa030, 0xd8b45a][(R() * 3) | 0], 0.12, 0.6, 3);
          return u < 1.44;
        }, () => {
          for (const tail of tails) tail.end();
          held.visible = true;
          c.end = null;
        });
        tone(c, 180, 1.4, 'sawtooth', 0.12, 120);
      });
    },
    land(c, k) {
      const { g } = c;
      const soil = soilOf(c.m.type);
      const mid = (k.r0 + k.r) / 2;
      upheaval(g, k.x, c.y, k.z, k.r0, k.r, { ...soil, hot: 0xffa030 }, { n: 12, secs: 0.12 });
      g.vfx.ring(k.x, c.y + 1.2, k.z, { color: 0xffa030, r0: mid - 0.6, r1: mid + 1.4, life: 0.42, thick: 0.16, gain: 0.9 });
      g.vfx.ring(k.x, c.y + 0.15, k.z, { color: 0xffe0a0, r0: k.r0, r1: k.r, life: 0.5, thick: 0.1, gain: 0.7 });
      g.vfx.flash(k.x, c.y + 3, k.z, 0xffa030, 4, 0.3, 24);
      tone(c, 420, 0.3, 'sawtooth', 0.14, -260);
      shake(c, 0.5);
    },
  },
};

const BREATH = [
  [0xd8fff0, 0x5fe0b0, 0x2a8a78],
  [0xeaff9a, 0x9ade4a, 0x4a7a24],
  [0xffe08a, 0xff8a24, 0xd83a10],
];

const at3 = ([x, z], y) => [x, y, z];
const pt = (x, y, z, a, r) => [x + sin(a) * r, y, z + cos(a) * r];

/** A small vent of lava, for the many. */
function spoutSmall(c, x, z) {
  const { g } = c;
  g.vfx.prism(x, c.y, z, { color: 0xff5a12, core: 0xffe08a, w: 1.1, h: 5, taper: 0.5, rise: 0.08, hold: 0.26, fall: 0.34, flicker: true, alpha: 0.9 });
  g.vfx.sparks(x, c.y + 0.6, z, LAVA, 12, 4, 0.14, 0.9, 10, 7);
}

/** A column of water out of the floor, with the spray it falls back in. */
function column(c, x, z, r, h, color = 0x4aa8d0) {
  const { g } = c;
  g.vfx.prism(x, c.y - 0.2, z, { segs: 7, color, core: 0xeffcff, w: r * 0.7, h, taper: 0.72, rise: 0.12, hold: 0.24, fall: 0.42, flicker: true, alpha: 0.72 });
  geyser(g, x, c.y, z, r, { color, foam: 0xe8fbff, tall: h / 7 });
}

/** A round shot from a gun to its mark. */
function ball(c, from, k, { r = 0.4, color, glow, fly = 0.3, high = 3, trail = 0 }) {
  const o = new THREE.Mesh(shapes.ball, solid(color, glow));
  o.scale.setScalar(r);
  const a = new THREE.Vector3(from.x, from.y, from.z);
  const to = new THREE.Vector3(k.x, c.y + 0.3, k.z);
  const tail = c.g.vfx.trail(trail || color, { width: r * 1.7, life: 0.26, step: 0.1 });
  prop(c, o, (s) => {
    const u = clamp((s - k.at) / fly + 1, 0, 1);
    o.position.lerpVectors(a, to, u);
    o.position.y += sin(u * PI) * high;
    const now = o.position;
    tail.add(now.x, now.y, now.z);
    c.g.vfx.glowNow(now.x, now.y, now.z, trail || color, r * 2.4, 0.7);
    return s < k.at;
  }, () => tail.end());
}

/** A sword of shadow standing up out of the floor, and gone down into it again. */
function blade(c, x, z, turn, h, delay) {
  const o = new THREE.Group();
  const dark = solid(0x1c1228, 0x120622);
  const lit = solid(0x9a5cff, 0x8a4ae0);
  o.add(box(0.62, h, 0.16, dark, 0, h / 2), box(0.14, h * 0.94, 0.2, lit, 0, h * 0.47), box(0.36, 0.5, 0.15, dark, 0, h + 0.2), box(0.16, 0.42, 0.14, dark, 0, h + 0.6));
  o.rotation.set(0.12 * sin(turn * 7), turn, 0.16 * cos(turn * 5));
  const at = c.s + delay;
  prop(c, o, (s) => {
    const up = clamp((s - at) / 0.09, 0, 1);
    const down = clamp((s - at - 0.5) / 0.28, 0, 1);
    o.visible = up > 0;
    o.position.set(x, c.y - (h + 1) * (1 - up * (2 - up) + down * down), z);
    return down < 1;
  });
  c.g.vfx.sparks(x, c.y + 0.4, z, SHADE.slice(0, 2), 5, 3, 0.11, 0.5, 4, 3.4);
}
