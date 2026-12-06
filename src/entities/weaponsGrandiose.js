/**
 * Maelstrom of Grandiose: the tide dragon's rare staff, sculpted by hand. It cannot be forged; only Grandiose
 * drops it.
 *
 * The haft is Grandiose's own spine: vertebrae of pale nacre bone with short dorsal spurs, tide scale between
 * them, silver bands, and pink coral grown over the joints. The grip is wrapped in abyssal hide. At the head,
 * a silver and coral collar holds two of his wing fins, which cup forward around a glowing spiral whirlpool, and
 * in the eye of the whirlpool floats a glowing abyssal pearl. A crown of curved nacre spikes rises over it, as
 * on his back, and the foot of the staff is his tail fluke with a smaller pearl.
 *
 * Built with the weapon voxel kit (src/entities/weaponModels.js ctx), haft along +z.
 */
import { J, lerp, mix, clamp01, hash3 } from './monsterKit.js';
import { ramp } from './greatswordKit.js';
import { orb, motes } from './staffKit.js';
import { TIDE as P } from './weaponsGrand.js';

/**
 * The staff is drawn at GRANDIOSE_SCALE of the weapon voxel, so a fist is wider in its voxels than on the other
 * staffs: the right closes on the origin and the left on HAND, and the hide grip runs under both.
 */
export const GRANDIOSE_SCALE = 0.76;
const HAND = Math.round(0.36 / (0.015 * GRANDIOSE_SCALE));
const GRIP = [-8, HAND + 8];
const FIRST = GRIP[1] + 7;
const COLLAR = FIRST + 7 * 10 + 1;
const EYE = COLLAR + 28;
const FOOT = -20;

/** A tapered line of balls; `col(t, x, y, z, d)` colours it and `glow(t)` lights it. */
function bone(K, c, a, b, r0, r1, col, glow = () => false) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    K.ball(c, lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(r0, r1, t), (x, y, z, d) => col(t, x, y, z, d), glow(t));
  }
}

function coralTuft(K, c, x, y, z, s, seed) {
  const arms = [[1, 0.3, 1.4], [-0.8, 0.9, 1.6], [0.3, -1.1, 1.9], [-0.5, -0.4, 0.9], [1.2, 1, 0.8]];
  for (const [dx, dy, dz] of arms) {
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      K.ball(c, x + dx * s * t * 2.2, y + dy * s * t * 2.2, z + dz * s * t * 2.2, lerp(1.3, 0.6, t) * s, (xx, yy, zz) =>
        J(t > 0.8 ? P.coralHi : (k & 1) ? P.coralLo : P.coral, xx, yy, zz, seed, 0.06));
    }
  }
}

/** The spine: vertebrae, spurs, scale between, silver bands, coral. */
function spine(K, c) {
  // Core of tide scale.
  K.rod(c, FOOT, COLLAR, 2.2, (x, y, z) => J((z & 1) ? P.scale : P.scaleLo, x, y, z, 400, 0.05));
  // Grip of abyssal hide, wound in a spiral under both fists, between silver bands with a riser between them.
  K.rod(c, GRIP[0], GRIP[1], 2.7, (x, y, z) => {
    const a = Math.atan2(y + 0.5, x + 0.5);
    return J((Math.floor(z * 0.6 + a * 1.1) & 1) ? P.hide : P.deep, x, y, z, 401, 0.05);
  });
  for (const z of [GRIP[0] - 1, GRIP[1] + 1]) {
    K.ringAt(c, z, 3, P.silverHi, 2);
    for (let i = 0; i < 4; i++) c.set(Math.floor(Math.cos(i * 1.571 + 0.785) * 3.9), Math.floor(Math.sin(i * 1.571 + 0.785) * 3.9), z, P.pearl, true);
  }
  K.ringAt(c, HAND >> 1, 2.8, P.silver, 3);
  K.ringAt(c, (HAND >> 1) + 1, 2.8, P.silverHi, 4);
  // Vertebrae from the grip to the collar.
  for (let z = FIRST; z < COLLAR - 2; z += 7) {
    const big = ((z - FIRST) / 7) % 3 === 0;
    K.ball(c, 0, 0, z, big ? 3.6 : 3.2, (x, y, zz, d) => J(d > 0.85 ? P.nacreLo : P.nacre, x, y, zz, 402, 0.04), false, 0.6);
    // Transverse processes and a dorsal spur.
    for (const d of [-1, 1]) bone(K, c, [d * 2, 0, z], [d * 5, 0, z + 1.5], 1.1, 0.6, () => P.nacreLo);
    bone(K, c, [0, 2, z], [0, 5.5, z + 3], 1.2, 0.5, (t, x, y, zz) => J(t > 0.75 ? P.silverHi : P.nacre, x, y, zz, 403, 0.03));
    if (big) K.ringAt(c, z + 3, 2.6, P.silver, 1);
  }
  // A glowing water channel running up the front of the spine.
  for (let z = FIRST; z < COLLAR; z++) if ((z - FIRST) % 7 > 1) c.set(0, -3, z, (z & 3) === 0 ? P.glowHi : P.glow, true);
  // Coral grown over the joints.
  coralTuft(K, c, -2, -1, FIRST + 18, 0.7, 404);
  coralTuft(K, c, 2, 1, FIRST + 39, 0.6, 405);
  coralTuft(K, c, -1, 2, FIRST + 60, 0.5, 406);
}

/** The tail fluke at the foot of the staff, with a small pearl. */
function fluke(K, c) {
  K.ringAt(c, FOOT, 2.8, P.silver, 1);
  for (const d of [-1, 1]) {
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const x = d * (1 + t * 10);
      const z = FOOT - 2 - Math.sin(t * Math.PI * 0.8) * 7 + t * t * 4;
      const w = lerp(2.6, 0.6, t);
      for (let s = -w; s <= w; s += 0.5) {
        const zz = Math.round(z + s);
        const xx = Math.round(x);
        const rim = Math.abs(s) > w - 0.6;
        c.set(xx, 0, zz, J(rim ? P.silverHi : t > 0.6 ? P.scaleHi : P.scale, xx, 0, zz, 407, 0.04));
        c.set(xx, -1, zz, J(rim ? P.silver : P.scaleLo, xx, -1, zz, 408, 0.04));
      }
    }
  }
  K.ball(c, 0, 0, FOOT - 4, 2.2, (x, y, z, d) => (d < 0.5 ? P.pearl : P.glow), true);
}

/** Collar: a silver cup ringed with coral, where the fins and spikes are seated. */
function collar(K, c) {
  for (let z = COLLAR; z <= COLLAR + 8; z++) {
    const t = (z - COLLAR) / 8;
    const r = lerp(3, 6.5, t);
    K.ringAt(c, z, r, z === COLLAR + 8 ? P.silverHi : (z & 1) ? P.silver : P.steel, 1);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    coralTuft(K, c, Math.cos(a) * 5, Math.sin(a) * 5, COLLAR + 3, 0.45, 410 + i);
  }
}

/**
 * Two wing fins rising from the collar and cupping forward round the whirlpool. Each fin is a fan of bony rays
 * (nacre, silver tipped) with sea-green membrane between them, bending toward -y (the front) as it rises.
 */
function wingFins(K, c) {
  const rays = 6;
  for (const d of [-1, 1]) {
    const ray = (r, t) => {
      // Fan angle from near-vertical to outward-low.
      const fan = lerp(0.15, 1.2, r / (rays - 1));
      const len = lerp(40, 24, r / (rays - 1));
      const L = t * len;
      const x = d * (5 + Math.sin(fan) * L * 1.05);
      const z = COLLAR + 6 + Math.cos(fan) * L;
      // Cup forward: the farther from the haft, the more toward -y.
      const y = -Math.pow(Math.abs(x) / 18, 2) * 9 - t * 2;
      return [x, y, z];
    };
    // Membrane between neighbouring rays.
    for (let r = 0; r < rays - 1; r++) {
      for (let s = 0; s <= 60; s++) {
        const t = s / 60;
        const a = ray(r, t);
        const b = ray(r + 1, t);
        for (let v = 0; v <= 1; v += 0.05) {
          // Scalloped trailing edge between rays.
          if (t > 1 - 0.14 * Math.sin(v * Math.PI)) continue;
          const x = Math.round(lerp(a[0], b[0], v));
          const y = Math.round(lerp(a[1], b[1], v));
          const z = Math.round(lerp(a[2], b[2], v));
          const vein = Math.abs(v - 0.5) < 0.05 && (s & 1);
          const col = vein ? P.memHi : mix(P.mem, P.memHi, t * 0.55);
          c.set(x, y, z, J(col, x, y, z, 420 + r, 0.05), vein && t > 0.4);
        }
      }
    }
    // The rays themselves, over the membrane.
    for (let r = 0; r < rays; r++) {
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const [x, y, z] = ray(r, t);
        K.ball(c, x, y, z, lerp(1.5, 0.55, t), (xx, yy, zz) => J(t > 0.88 ? P.silverHi : (i % 5) === 4 ? P.nacreLo : P.nacre, xx, yy, zz, 430, 0.03));
      }
    }
  }
}

/**
 * The whirlpool, seen as Grandiose's prey sees it: a disc of water turning in the cup of the fins, three arms
 * winding in to the eye, foam on their crests, the middle sunk away from you. Open water shows between the arms.
 */
function whirlpool(K, c) {
  const R = 16;
  const stops = [[0, P.glowHi], [0.3, P.glow], [0.65, P.water], [1, 0x0c82d0]];
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const r = Math.hypot(x + 0.5, z + 0.5);
      if (r < 4 || r > R) continue;
      const t = r / R;
      const band = 0.5 + 0.5 * Math.sin(3 * Math.atan2(z + 0.5, x + 0.5) + 6.2 * Math.log(r));
      if (band < 0.22 + 0.42 * t * t) continue;
      // The funnel: the eye lies deeper than the rim.
      const y0 = -4 + Math.round((1 - t) * 3);
      const foam = band > 0.93 && hash3(x, 0, z, 450) < 0.7;
      const col = foam ? P.pearl : ramp(stops, clamp01(t * 1.05 - (band - 0.5) * 0.3));
      for (let k = 0; k < (t < 0.55 ? 3 : 2); k++) c.set(x, y0 - k, EYE + z, col, true);
    }
  // Spray flung off the rim.
  motes(c, [0, -4, EYE], R, R + 4, 22, [P.glowHi, P.glow, P.pearl], 451, 0);
}

/** The abyssal pearl in the eye of it: white at the heart, a sheen of rose and sea-light turning on its skin. */
function abyssalPearl(K, c) {
  orb(c, [0, -4, EYE], 5.6, [P.pearl, 0xd4f6ff, P.nacreHi, P.glowHi, P.glow], { kind: 'swirl', arms: 2, twist: 3.2, seed: 452 });
}

/** Nacre crown spikes rising over the head, curving outward, as on Grandiose's back. */
function crown(K, c) {
  const spikes = [[0, 27, 2.6], [-1, 22, 2.2], [1, 22, 2.2], [-2, 16, 1.8], [2, 16, 1.8]];
  for (const [k, len, r0] of spikes) {
    const x0 = k * 4;
    const z0 = EYE + 6;
    const pts = [];
    for (let i = 0; i <= len; i++) {
      const t = i / len;
      pts.push([x0 + k * t * t * 9, 2 + t * 3, z0 + i * (1 - t * 0.25)]);
    }
    for (let i = 0; i < pts.length; i++) {
      const t = i / (pts.length - 1);
      const [x, y, z] = pts[i];
      K.ball(c, x, y, z, lerp(r0, 0.5, t ** 0.85), (xx, yy, zz) =>
        J(t > 0.84 ? P.silverHi : (i % 4) === 3 ? P.nacreLo : t > 0.45 ? P.nacreHi : P.nacre, xx, yy, zz, 440, 0.03));
    }
  }
  // A silver bar the spikes rise from, behind the pearl.
  bone(K, c, [-9, 2, EYE + 5], [9, 2, EYE + 5], 1.8, 1.8, (t, x, y, z) => J((Math.round(x) & 1) ? P.silver : P.silverHi, x, y, z, 441, 0.03));
}

export function grandioseStaffVoxels(K) {
  const c = K.ctx();
  spine(K, c);
  fluke(K, c);
  collar(K, c);
  wingFins(K, c);
  whirlpool(K, c);
  abyssalPearl(K, c);
  crown(K, c);
  return c.done();
}
